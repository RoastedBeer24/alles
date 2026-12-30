// 판달린의 집과 살림, 다리, 밭, 저택 폐허. 땅의 모양은 phandalin.ts, 집의 모델은 src/art/model/town.ts에 있다.

import { rand } from "pixelfx";
import { HOMES } from "../art/model/town";
import type { Box } from "../sim/field";
import { heightAt, type Floor, type GameMap, type Lamp } from "../sim/map";
import type { Npc } from "../story/types";
import type { Planter } from "./plant";
import { nearest, type Pt } from "./shape";
import { solidFor } from "./solids";

/** 집 하나: 앞문이 난 벽(남쪽)의 한가운데가 (x, z)다. */
interface Lot { id: string; name: string; kind: number; x: number; z: number; box: Box; /** 앞문의 x. */ door: number }
const lot = (id: string, name: string, model: string, x: number, z: number): Lot => {
  const kind = HOMES.findIndex((h) => h.name === model), h = HOMES[kind];
  return { id, name, kind, x, z, box: { x0: x - h.w / 64, x1: x + h.w / 64, z0: z - h.d / 32, z1: z }, door: x + (h.doors[0].at ?? 0) / 32 };
};
export const HOUSES: Lot[] = [
  lot("inn", "돌언덕 여관", "inn", 75.4, 76), lot("shop", "바르센네 잡화점", "shop", 47, 80), lot("smith", "대장간", "smith", 110.4, 77), lot("exchange", "광산 거래소", "exchange", 144, 81),
  lot("hall", "이장의 회관", "hall", 62, 48), lot("shrine", "행운의 성소", "shrine", 104, 49.4), lot("tavern", "잠든 거인", "tavern", 160, 48), lot("farm", "하플링 농장", "farm", 76, 125.6),
  lot("elder", "과수원집", "cot-0", 14, 45), lot("miner", "광부의 집", "cot-0", 36, 45), lot("widow", "베 짜는 집", "cot-1", 168, 86), lot("hut", "빈집", "cot-1", 104, 127), lot("hunter", "사냥꾼의 집", "cot-1", 30, 32), lot("ranger", "나무꾼의 집", "cot-0", 156, 30), lot("carter", "마부의 집", "cot-1", 44, 128),
];
/** 살림의 주인. 없는 집은 광산에 나가 비어 있거나, 떠난 사람의 집이다. */
/** 밤이면 불을 끄고 자는 집. */
export const DIM = (id: string) => !["inn", "tavern", "smith", "shrine"].includes(id);
export const OWNERS: Record<string, Npc> = { inn: "hilde", shop: "barsen", smith: "dagna", exchange: "mirna", hall: "harlan", shrine: "yeva", tavern: "idris", farm: "mila", elder: "edran" };
/** 한 집 안에 따로 임자가 있는 자리. */
export const ROOMS: Record<string, [x: number, z: number, r: number, own: Npc][]> = { inn: [[8, 3, 2.6, "roywyn"]], hall: [[5.6, -1.4, 3.2, "cedric"]] };
export const home = (id: string): Lot => HOUSES.find((h) => h.id === id)!;
/** 집의 한가운데에서 잰 자리를 맵의 자리로. */
export const within = (id: string, x: number, z: number): { x: number; z: number } => { const h = home(id); return { x: h.x + x, z: (h.box.z0 + h.box.z1) / 2 + z }; };

/** 저택 폐허의 바닥. */
export const MANOR: Box = { x0: 81, z0: 7, x1: 111, z1: 21 };
/** 밀밭, 갈아 둔 밭, 과수원, 묘지. */
export const FIELDS: Box[] = [{ x0: 58, z0: 103, x1: 84, z1: 111.4 }, { x0: 92, z0: 103, x1: 112, z1: 112 }, { x0: 6, z0: 66, x1: 20, z1: 88 }, { x0: 130, z0: 37, x1: 145, z1: 49.6 }];

export function raise(map: GameMap, plant: Planter, land: { stream: Pt[]; level: number[] }): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  const lamp = (x: number, z: number, y: number, power: number, r: number, color = "#ffae5c") => map.lamps!.push({ x, z, y, color, power, r } satisfies Lamp);
  const fire = (x: number, z: number, glow = 1.6) => (map.ambient.push({ fx: "fire/campfire", x, z, glow: 0 }), lamp(x, z, 0.9, 26 * glow, 13, "#ff9a4a"));
  const post = (x: number, z: number, turn = 0) => (put("lamp", x, z, turn), lamp(x + Math.cos(turn) * 0.5, z - Math.sin(turn) * 0.5 + 0.2, 1.5, 15, 8));
  const run = (kind: string, pts: Pt[], pick: (j: number, x: number, z: number) => number = () => 0) => {
    let j = 0;
    pts.slice(1).forEach(([x1, z1], i) => {
      const [x0, z0] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let k = 0; k < n; k++, j++) {
        const x = x0 + ((x1 - x0) * (k + 0.5)) / n, z = z0 + ((z1 - z0) * (k + 0.5)) / n, v = pick(j, x, z), off = (j % 2) * 0.014;
        if (v >= 0) put(kind, x + off, z + off, Math.atan2(z0 - z1, x1 - x0), v, heightAt(map, x, z) + off);
      }
    });
  };
  const floor = (b: Box, floor: Floor["floor"], opt: Partial<Floor> = {}) => map.paint.floors!.push({ ...b, floor, ...opt });

  // ---- 집: 벽과 지붕을 따로 놓고 바닥을 깐다
  for (const h of HOUSES) {
    const z = (h.box.z0 + h.box.z1) / 2, y = heightAt(map, h.x, z);
    put("shell", h.x, z, 0, h.kind, y);
    put("lid", h.x, z, 0, h.kind, y);
    floor(h.box, h.id === "shrine" || h.id === "smith" ? "stone" : h.id === "exchange" ? "tile" : "wood", { neat: true });
    lamp(h.door + 1.5, h.z + 1, 1.7, 13, 7);
    const m = HOMES[h.kind];
    if (m.hearth !== undefined) lamp(h.x + m.hearth / 32, h.box.z0 + 1.4, 0.7, 24, 9, "#ff8a3a");
  }
  /** 여닫는 앞문. 낮에는 열어 두고 산다. */
  for (const h of HOUSES) {
    const m = HOMES[h.kind], g = m.doors[0];
    if (!m.hinge) continue;
    const v = (g.w ?? 52) > 56 ? 12 : 10, p = plant.put("door", h.door, h.z - 0.125, v, false, true, 0)!;
    p.hinge = true;
    p.ajar = solidFor("door", v + 1, h.door, h.z - 0.125, p.place)!.shape;
  }
  /** 집 안의 살림. 자리는 집의 한가운데에서 잰다. */
  const inside = (id: string, list: [kind: string, x: number, z: number, turn?: number, variant?: number][], lights: [number, number][] = []) => {
    for (const [kind, x, z, turn = 0, variant = 0] of list) { const p = within(id, x, z); put(kind, p.x, p.z, turn, variant); }
    for (const [x, z] of lights) { const p = within(id, x, z); lamp(p.x, p.z, 1.9, 20, 9); }
  };
  const E = -Math.PI / 2, WEST = Math.PI / 2;
  // 여관: 서쪽은 부엌과 술청, 동쪽은 방 둘
  inside("inn", [
    ["counter", -2.6, -2.2], ["shelf", -3.6, -4.95, 0, 2], ["shelf", -1.9, -4.95, 0, 0], ["oven", -7.4, -4.5], ["table", -7.8, -1.6, 0.05], ["barrel", -8.8, 0.2], ["barrel", -8.2, 0.5], ["sack", -6.2, -4.6],
    ["table", -6.6, 3.4, 0.04], ["stool", -8, 3.5], ["stool", -5.2, 3.3], ["stool", -6.6, 4.5], ["table", 2.3, 4.3, -0.06], ["stool", 1, 4.3], ["stool", 3.6, 4.4], ["table", 2.7, -1, 0], ["stool", 1.4, -1.2], ["stool", 3.9, -2.3],
    ["bed", 6, -3.7], ["bed", 8.4, -3.7], ["chest", 8, -0.4, 0.1], ["bed", 8.4, 4], ["desk", 6, 4.5, Math.PI], ["stool", 6, 3.7], ["shelf", 8.96, 1.8, E, 1],
  ], [[-3, 1.6], [-7.4, -2.2], [6.8, -2], [6.8, 3]]);
  // 잡화점
  inside("shop", [
    ["counter", -1.6, -1.6, 0, 1], ["counter", 0.6, -1.6, 0, 0], ["shelf", -4.9, -3.95, 0, 0], ["shelf", -2.4, -3.95, 0, 0], ["shelf", 1.6, -3.95, 0, 1], ["shelf", -5.98, -1.4, WEST, 0], ["shelf", -5.98, 1.2, WEST, 0],
    ["crate", 1.9, 3.8, 0.2], ["crate", 1.1, 3.9, -0.1, 1], ["barrel", -5.8, 3.6], ["sack", -5, 3.8], ["crate", 5.6, -3.6, 0.1], ["crate", 4.8, -3.7, -0.2], ["barrel", 5.9, -2.4], ["barrel", 5.9, -1.7], ["bed", 5.5, 2.8], ["chest", 4, 0, 0.1],
  ], [[-1.6, 0.6], [4.6, -0.6]]);
  // 대장간
  inside("smith", [
    ["forge", -4.2, -1.6, 0], ["anvil", -1.6, -0.6, 0.3], ["water", -5.2, 1.2], ["rack", -0.6, -3.9], ["rack", 0.96, 1.4, E], ["crate", -5.2, 3.2, 0.2], ["crate", -4.5, 3.4, -0.3, 1], ["counter", -0.6, 1.8, 0, 1],
    ["bed", 5, -2.9], ["chest", 3.4, -3.4, 0.1], ["table", 4, 2.2, 0.05], ["stool", 2.8, 2.4],
  ], [[-2, 1], [4, 0]]);
  // 광산 거래소. 동쪽은 잠긴 금고방
  inside("exchange", [
    ["counter", -4.4, -0.6, 0, 1], ["counter", -2.3, -0.6, 0, 1], ["shelf", -6.6, -3.95, 0, 1], ["shelf", -4.7, -3.95, 0, 1], ["shelf", -2.4, -3.95, 0, 1], ["desk", -4.6, -2.7], ["stool", -4.6, -3.4], ["pew", -6.9, 2.6, WEST], ["table", 1.4, 1.6, 0.04], ["stool", 0.1, 1.6],
    ["shelf", 6.96, -2.4, E, 1], ["desk", 5, -3.6], ["chest", 5.6, 0.2, -0.1], ["crate", 6.8, 3.4, 0.1], ["crate", 6, 3.6, -0.2],
  ], [[-3, 1.4], [5.2, -1]]);
  // 이장의 회관: 서쪽은 감옥, 동쪽은 관리가 묵는 방
  inside("hall", [
    ["table", -0.6, 0.4, 0], ["table", 1.2, 0.4, 0], ["pew", 0.2, 1.8, Math.PI], ["pew", -2.4, 0.4, WEST], ["desk", 0.4, -3], ["stool", 0.4, -3.8], ["shelf", 2.7, -4.2, 0, 1], ["shelf", -2.3, -4.2, 0, 1], ["flag", 1.7, -4.2, 0, 1],
    ["bedroll", -7, -3.4], ["bedroll", -5, -3.4, 0, 1], ["bones", -7, 1.6],
    ["bed", 7, -3], ["desk", 5, -3.9], ["stool", 5, -3.1], ["chest", 6.7, 1.2, -0.1], ["rack", 7.7, 3, E],
  ], [[0.4, -1.4], [-5.8, 0.6], [6, -1]]);
  // 성소
  inside("shrine", [["fortune", 0, -3.6], ["pew", -2.4, 0, Math.PI], ["pew", 2.4, 0, Math.PI], ["pew", -2.4, 1.6, Math.PI], ["pew", 2.4, 1.6, Math.PI], ["brazier", -3.6, -3.4], ["brazier", 3.6, -3.4], ["bed", -3.9, 3.3], ["shelf", 4.4, 3, E, 1], ["water", 4, -0.8]], [[-3.6, -3], [3.6, -3], [0, 1.6]]);
  for (const x of [-3.6, 3.6]) { const p = within("shrine", x, -3.4); map.ambient.push({ fx: "alles/flame", x: p.x, z: p.z, lift: 0.8, glow: 0 }); }
  // 선술집
  inside("tavern", [
    ["counter", 0.6, -2.2, 0, 0], ["counter", 2.7, -2.2, 0, 0], ["shelf", 0.6, -3.95, 0, 2], ["shelf", 2.4, -3.95, 0, 2], ["table", -5.4, -1.4, 0.1], ["stool", -6.7, -1.4], ["stool", -4, -1.6], ["dice", -4.8, 2.2, 0.1], ["stool", -5.9, 2.2], ["stool", -3.7, 2.3], ["stool", -4.8, 3.2], ["table", 2.4, 2.2, -0.08], ["stool", 1.1, 2.2], ["stool", 2.4, 3.3],
    ["barrel", 7.2, -3.6], ["barrel", 6.6, -3.8], ["barrel", 7.3, -2.9], ["oil", 5.6, -3.8], ["bed", 7, 0], ["chest", 5.6, 2.8, 0.1], ["bedroll", 7, 3.2, 0.2, 1], ["flag", -5.2, -4.02],
  ], [[-4, 0.6], [1.6, 0], [6, 0.4]]);
  // 농장
  inside("farm", [["table", -2.4, 0.6, 0.05], ["stool", -3.8, 0.6], ["stool", -1, 0.5], ["stool", -2.4, 1.7], ["shelf", 1.2, -3.2, 0, 0], ["oven", -4.2, -2.8], ["sack", -5, 2.6], ["sack", 1.6, 2.8], ["barrel", -5, 1.6], ["bed", 3.6, -2.3], ["bed", 4.9, 2.3], ["bedroll", 3.4, 2.4, 0.1]], [[-1.6, 1], [4, 0]]);
  // 오두막들
  for (const [id, seed] of [["elder", 1], ["miner", 2], ["ranger", 3]] as const)
    inside(id, [["bed", 3.7, -2, 0], ["table", 1, 0.6, 0.06 * seed], ["stool", 2.4, 0.6], ["stool", -0.4, 0.8], ["shelf", 0.6, -2.95, 0, seed % 2 ? 1 : 0], ["chest", 3.2, 2, 0.1], [seed === 3 ? "rack" : "barrel", -3.8, seed === 3 ? -2.9 : 2.6]], [[0.6, 1.4]]);
  for (const [id, seed] of [["widow", 1], ["hut", 2], ["hunter", 3], ["carter", 4]] as const)
    inside(id, seed === 2 ? [["bedroll", -2.6, -1.6, 0.3], ["bones", 2.4, 2], ["crate", -3, 2.4, 0.3], ["barrelDown", 2.8, -1, 0.4]] : [["bed", -3.2, -2, 0], ["table", -1.6, 1.4, 0.06 * seed], ["stool", -0.2, 1.4], ["shelf", -1.2, -2.95, 0, seed === 1 ? 0 : 1], ["chest", 2.9, -0.4, -0.1], [seed === 3 ? "rack" : "sack", 3.2, seed === 3 ? -2.9 : 2.6]], seed === 2 ? [] : [[0, 0.8]]);

  // ---- 골짜기를 건너는 다리 셋: 윗마을, 광장, 남쪽 길
  for (const [z, y, half] of [[54, land.level[2] + 0.04, 5], [86.2, land.level[1] + 0.04, 4], [117.7, land.level[0] + 0.14, 3]] as const) {
    let x = 122;
    for (let q = 112; q < 140; q += 0.1) if (nearest(land.stream, q, z).d < nearest(land.stream, x, z).d) x = q;
    for (let i = 0; i < half; i++) put("bridge", x + (i - (half - 1) / 2) * 2, z, 0, half > 3 ? 1 : 0, y);
    if (half > 3) for (const u of [-2.6, 2.6]) put("stilt", x + u, z, 0, 0, y);
  }
  // 저택 밑의 물 나오는 굴
  { let z = 40; while (z > 28 && heightAt(map, 118, z) < 1.2) z -= 0.1; put("culvert", 118, z + 0.5, 0, 0, -0.1); }

  // 개울로 내려가는 밧줄. 다리 밑으로는 지나갈 수 없어서, 골짜기 위쪽에는 여기로만 내려간다
  put("rope", 113.95, 42, WEST, 0, heightAt(map, 112.6, 42));

  // ---- 광장
  put("well", 84, 86.4);
  put("bell", 90, 82.4, 0.05);
  put("notice", 70.6, 80.6, 0.06);
  put("stall", 98.6, 87.6, -0.06, 0);
  put("stall", 66.6, 87.6, 0.05, 1);
  put("crate", 96.4, 88.2, 0.3);
  put("barrel", 100.8, 88);
  put("crate", 64, 88.2, -0.2, 1);
  put("wagon", 57.6, 88.6);
  put("log", 78.4, 88.8, 0.1);
  for (const [x, z, t] of [[88.2, 88.2, 0], [74, 87.4, 0], [61, 81.4, 0], [103, 86, Math.PI], [132.2, 83.8, Math.PI], [92.6, 50, 0], [72.6, 50, 0], [114, 51.6, Math.PI], [148.4, 50.6, Math.PI], [45, 53.8, 0], [36.8, 109.6, 0], [150.8, 99, 0], [100, 119, 0]] as const) post(x, z, t);
  put("signpost", 38.8, 118);
  put("signpost", 146.8, 116.2);
  put("signpost", 78, 54.6);
  // 북쪽 숲길의 어귀: 나섰다가 돌아오지 못한 사람들
  put("grave", 165, 53, 0.1); put("grave", 167.2, 53.4, -0.14); put("spoil", 169.6, 53.8, 0.4, 1); put("bones", 171.8, 52, 0.7);
  put("hay", 60, 129, 0.3); put("hay", 61.2, 129.6, 0.8); put("hay", 66.8, 122, 0.2);
  put("crate", 101.6, 79.4, 0.2); put("barrel", 117.8, 75.6); put("log", 116.9, 73.2, 0.3);
  put("barrel", 169.6, 49.2); put("barrel", 170.2, 48.6); put("crate", 150.6, 48.8, 0.3);
  put("crate", 135, 82, 0.2); put("crate", 134.2, 81.4, -0.2, 1);
  put("bush", 58.2, 50, 0);

  // ---- 밭
  const [wheat, plowed, orchard, graves] = FIELDS;
  for (let j = 0; j < 8; j++) for (let i = 0; i < 25; i++) if (i % 13 !== 12) plant.put("wheat", wheat.x0 + 1 + i * 1.02 + rand(i, j, 5) * 0.2, wheat.z0 + 0.7 + j * 1.02 + rand(i, j, 6) * 0.2, i + j);
  put("scarecrow", 70.4, 106.6);
  put("scarecrow", 102, 107.6, 0.2);
  run("fence", [[wheat.x0 - 1, wheat.z1 + 0.6], [wheat.x0 - 1, wheat.z0 - 0.8], [wheat.x1 + 1, wheat.z0 - 0.8], [wheat.x1 + 1, wheat.z1 + 0.6]]);
  run("fence", [[plowed.x0 - 1, plowed.z1], [plowed.x0 - 1, plowed.z0 - 0.8], [plowed.x1 + 1, plowed.z0 - 0.8]]);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) plant.put(rand(i, j, 7) < 0.3 ? "autumn" : "broadleaf", orchard.x0 + 2.4 + i * 4.6 + rand(i, j, 8), orchard.z0 + 3 + j * 5.4 + rand(i, j, 9), i + j);
  run("fence", [[20.8, 87], [20.8, 67]], (j) => (j === 5 ? -1 : 0));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 5; i++) if (i + j * 5 !== 7) put("grave", graves.x0 + 2 + i * 2.8, graves.z0 + 3.4 + j * 3.6, (rand(i, j, 10) - 0.5) * 0.24);
  put("cairn", 135.8, 44.2, 0.4);
  run("fence", [[129.4, 50], [129.4, 37], [145.6, 37], [145.6, 46]]);
  run("fence", [[133, 50.4], [145.6, 50.4]], (j) => (j === 2 ? -1 : 0));

  // ---- 천막촌
  for (const [x, z, v, t] of [[163, 103.6, 0, 0.2], [173.4, 107, 0, -0.5], [162.6, 113, 0, 0.6], [171.4, 114, 1, -0.2]] as const) put("tent", x, z, t, v);
  put("cookpot", 168, 109); fire(168, 109);
  put("log", 165.6, 110.4, 0.8); put("log", 170.6, 109.8, -0.9);
  put("wagon", 158.6, 116); put("crate", 160, 105.4, 0.3); put("sack", 165.4, 105);
  put("bedroll", 166.6, 104.6, 0.4); put("bedroll", 169, 104.4, -0.3, 1);

  // ---- 들머리: 붉은 망토가 막은 길
  put("barrier", 34, 112.4, 0.3 + WEST); put("barrier", 34.6, 119.6, WEST - 0.2);
  put("flag", 36, 111.4); put("flag", 36.4, 120.4);
  put("brazier", 38, 119.6, 0.3); map.ambient.push({ fx: "alles/flame", x: 38, z: 119.6, lift: 0.8, glow: 0 }); lamp(38, 119.8, 1.3, 20, 9);

  // ---- 트레센다 저택: 앞이 무너져 안이 들여다보인다
  const m = MANOR, roll = (x: number, z: number, k: number) => rand(Math.round(x * 3), Math.round(z * 3), k);
  floor(m, "tile", { worn: 0.42 });
  floor({ x0: 92, z0: 21, x1: 100, z1: 27 }, "stone", { worn: 0.55 });
  run("cwall", [[m.x1, m.z0], [m.x0, m.z0]], (_, x, z) => (roll(x, z, 401) < 0.6 ? 0 : roll(x, z, 401) < 0.85 ? 2 : 3));
  run("cwall", [[m.x0, m.z0], [m.x0, m.z1]], (_, x, z) => (z < 12 ? 1 : z < 16 ? 3 : 4 + Math.floor(roll(x, z, 402) * 2)));
  run("cwall", [[m.x1, m.z1], [m.x1, m.z0]], (_, x, z) => (z < 12 ? 2 : z < 16 ? 3 : 4 + Math.floor(roll(x, z, 403) * 2)));
  run("cwall", [[m.x0, m.z1], [m.x1, m.z1]], (j, x, z) => (Math.abs(x - 96) < 3 || roll(x, z, 404) < 0.24 ? -1 : 4 + (j % 2)));
  run("rwall", [[89, 7.6], [89, 13.6]], (j) => j);
  run("rwall", [[103, 7.6], [103, 13.6]], (j) => j);
  for (const [x, z, v] of [[92.4, 21.4, 0], [99.6, 21.4, 1], [92.6, 15.4, 1], [99.4, 15.4, 0], [92.6, 10.6, 2], [99.4, 10.6, 1]] as const) put("pillar", x, z, x, v);
  put("hatch", 96, 9.6);
  put("heap", 85, 18, 0.4, 0); put("heap", 107.6, 17, 1.2, 1); put("heap", 79, 23.4, 2, 0); put("heap", 113, 22, 0.6, 1);
  put("tent", 107, 11, -0.2, 1); put("bedroll", 104.8, 12.6, 0.3, 1); put("table", 84.6, 11, 0.1); put("stool", 86.2, 11.2); put("chest", 104.8, 8.6, 0.1); put("crate", 86.8, 8.6, 0.2); put("barrel", 109.6, 14.2);
  fire(96, 17.6, 1.4); put("log", 93.8, 18.4, 0.7); put("log", 98.4, 18.2, -0.6);
  put("flag", 90.4, 21.8); put("flag", 101.6, 21.8);
  // 저택 지하의 옛 문을 묻으면 안마당의 한쪽이 내려앉는다
  for (const [kind, x, z, t, v] of [["cavein", 109, 19.6, 0.2, 0], ["heap", 105.4, 20.4, 0.9, 1], ["cavein", 80.4, 19.6, -0.3, 0]] as const) put(kind, x, z, t, v).if = "door_buried";
  // 산길을 막은 통나무와, 굴에서 실어 낸 흙
  put("logjam", 173.6, 119.6).not = "logs_open";
  put("log", 170.6, 125.4, 0.3).if = "logs_open";
  // 통나무 밑에 깔려 있던 광산 옛길의 레일
  for (const x of [171.2, 173.2, 175.2]) plant.put("rail", x, 123.4, x > 172 ? 0 : 1, false, false, 0);
  put("shoring", 175.6, 123.4, Math.PI / 2);
  put("spoil", 170.4, 116.4, 0.4, 1); put("spoil", 173.4, 116.2, -0.3, 0);
  // 밤이면 여관과 선술집, 대장간, 성소만 불을 켜 둔다
  for (const l of map.lamps!) {
    const h = HOUSES.find((q) => (l.x > q.box.x0 && l.x < q.box.x1 && l.z > q.box.z0 && l.z < q.box.z1) || (l.x === q.door + 1.5 && l.z === q.z + 1));
    if (h && DIM(h.id)) l.not = "dark";
  }
}
/** 잠그고 여는 문. */
export const doorAt = (map: GameMap, plant: Planter, x: number, z: number, turn: number, flag: string): void => {
  const p = plant.put("door", x, z, 0, false, true, turn)!;
  p.flag = flag;
  p.ajar = solidFor("door", 1, x, z, p.place)!.shape;
};
