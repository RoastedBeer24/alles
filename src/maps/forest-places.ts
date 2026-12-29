// 네버윈터 숲과 선더트리의 건물과 소품. 땅의 모양은 forest.ts, 집의 모델은 src/art/model/town.ts, 나머지 모델은 ash.ts에 있다.

import { rand } from "pixelfx";
import { HOMES } from "../art/model/town";
import type { Box } from "../sim/field";
import { heightAt, type Floor, type GameMap, type Lamp } from "../sim/map";
import type { Mood } from "./forest";
import type { Planter } from "./plant";
import type { Pt } from "./shape";

/** 들어갈 수 있는 집: 앞벽(남쪽)의 한가운데가 (x, z)다. */
interface Husk { id: string; name: string; kind: number; x: number; z: number; box: Box; door: number }
const husk = (id: string, name: string, model: string, x: number, z: number): Husk => {
  const kind = HOMES.findIndex((h) => h.name === model), h = HOMES[kind];
  return { id, name, kind, x, z, box: { x0: x - h.w / 64, x1: x + h.w / 64, z0: z - h.d / 32, z1: z }, door: x + h.doors[0].at / 32 };
};
export const HUSKS: Husk[] = [
  husk("midwife", "산파의 집", "husk-0", 54, 44), husk("horse", "밤색 말 여관", "husk-1", 106, 48), husk("wheel", "수레 고치는 집", "husk-2", 52, 68), husk("bakery", "빵집", "husk-3", 100, 72),
  husk("herbs", "약초꾼의 집", "husk-3", 116, 36), husk("warden", "사당지기의 집", "husk-0", 72, 30), husk("burrow", "숲지기의 움막", "burrow", 44, 138),
];
export const within = (id: string, x: number, z: number): { x: number; z: number } => { const h = HUSKS.find((q) => q.id === id)!; return { x: h.x + x, z: (h.box.z0 + h.box.z1) / 2 + z }; };

export const SQUARE: Box = { x0: 66, z0: 46, x1: 94, z1: 60 };
export const THUNDER = { x: 138, z: 97 };
export const TOLL = { x: 88, z: 46.6 };
export const SPIRE = { x: 202, z: 27 };
/** 나무를 심지 않는 빈터: [x, z, 반지름]. */
export const GLADES: [number, number, number][] = [[44, 142, 8], [54, 145, 4.4], [126, 103, 8], [176, 131, 11], [213, 114, 6], [147, 46, 12], [138, 98, 12], [112, 104, 6], [202, 28, 9], [213, 32, 8], [34, 56, 6], [30, 30, 6]];

export function raise(map: GameMap, plant: Planter, mood: Mood): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  const lamp = (x: number, z: number, y: number, power: number, r: number, color = "#ffae5c") => map.lamps!.push({ x, z, y, color, power, r } satisfies Lamp);
  const floor = (b: Box, kind: Floor["floor"], opt: Partial<Floor> = {}) => map.paint.floors!.push({ ...b, floor: kind, ...opt });
  const run = (kind: string, pts: Pt[], pick: (j: number) => number = () => 0) => {
    let j = 0;
    pts.slice(1).forEach(([x1, z1], i) => {
      const [x0, z0] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let k = 0; k < n; k++, j++) {
        const x = x0 + ((x1 - x0) * (k + 0.5)) / n, z = z0 + ((z1 - z0) * (k + 0.5)) / n, v = pick(j), off = (j % 2) * 0.014;
        if (v >= 0) put(kind, x + off, z + off, Math.atan2(z0 - z1, x1 - x0), v, heightAt(map, x, z) + off);
      }
    });
  };
  const dusty = mood === "forest" || mood === "drift", E = -Math.PI / 2, W = Math.PI / 2;

  // ---- 집
  for (const h of HUSKS) {
    const z = (h.box.z0 + h.box.z1) / 2, y = heightAt(map, h.x, z);
    put("shell", h.x, z, 0, h.kind, y);
    put("lid", h.x, z, 0, h.kind, y);
    floor(h.box, "wood", { neat: h.id === "burrow", ...(h.id === "burrow" ? {} : { worn: 0.3 }) });
    if (h.id === "burrow") lamp(h.x + 50 / 32, h.box.z0 + 1.4, 0.7, 24, 9, "#ff8a3a"), lamp(h.door + 1.5, h.z + 1, 1.7, 13, 7);
  }
  const inside = (id: string, list: [kind: string, x: number, z: number, turn?: number, variant?: number][], lights: [number, number][] = []) => {
    for (const [kind, x, z, turn = 0, variant = 0] of list) { const p = within(id, x, z); put(kind, p.x, p.z, turn, variant); }
    // 재를 거쳐 든 잿빛 볕
    for (const [x, z] of lights) { const p = within(id, x, z); lamp(p.x, p.z, 2.1, 17, 8, id === "burrow" ? "#ffc07a" : "#b9bccb"); }
  };
  // 산파의 집: 동쪽 방의 침대 밑에 함이 있다
  inside("midwife", [
    ["table", -4.4, 1.1, 0.05], ["stool", -5.8, 1.1], ["stool", -3, 1.3], ["shelf", -4.9, -3.45, 0, 0], ["shelf", 1.4, -3.45, 0, 1], ["bed", -6, -2.2], ["water", -2.6, -2.9], ["desk", 0.9, 1.8, Math.PI], ["stool", 0.9, 0.9],
    ["bed", 5.6, -2.3], ["chest", 4, 2.4, 0.1], ["shelf", 6.46, 1, E, 0], ["dune", -5.6, 3, 0.3, 2],
  ], [[-3, 0], [1, 1], [5, 0]]);
  // 여관: 저녁상이 차려진 채다
  inside("horse", [
    ["counter", -5.6, -2, 0, 0], ["counter", -3.5, -2, 0, 0], ["shelf", -6.2, -3.95, 0, 2], ["shelf", -4.4, -3.95, 0, 2], ["table", -5, 1.6, 0.05], ["stool", -6.4, 1.6], ["stool", -3.6, 1.7], ["table", 1.6, -0.6, -0.04], ["stool", 0.2, -0.6], ["stool", 3, -0.5], ["table", -2.2, 3.1, 0.02], ["stool", -3.6, 3.2],
    ["barrel", -6.8, -3], ["barrel", 0.4, -3.8], ["stillfolk", 1.6, 0.9, Math.PI, 0], ["stillfolk", -5, 2.9, Math.PI, 0], ["bed", 6.4, -3], ["bed", 6.4, 3], ["chest", 4.8, -3.8, 0.1], ["dune", 5, 0.6, 0.5, 2],
  ], [[-4, 0.6], [1.6, 1], [5.6, 0]]);
  inside("wheel", [["anvil", -4.6, -0.4, 0.3], ["rack", -0.4, -3.4], ["millstone", -2.4, 1.6, 0.4], ["wagon", -3.4, -1.9, 0.2], ["crate", -5.6, 2.6, 0.2], ["bed", 4.9, -2.4], ["chest", 3.4, 2.4, 0.1], ["dune", 5, 2.2, 0.4, 2]].filter(([k]) => k !== "millstone" && k !== "wagon") as [string, number, number][], [[-2.6, 0.6], [4.2, 0]]);
  inside("bakery", [["oven", -4.6, -2.2], ["counter", -0.6, -0.6, 0, 1], ["shelf", 1.2, -2.95, 0, 0], ["shelf", 3.2, -2.95, 0, 0], ["sack", -5, 1.6], ["sack", -4.4, 2], ["table", -2.6, 1.4, 0.04], ["bed", 5, -1.9], ["stillfolk", 4.4, 1.4, 0.4, 1], ["barrel", -5.2, 0.4]], [[-1.6, 0.8], [3.6, 0]]);
  inside("herbs", [["shelf", -4.6, -2.95, 0, 0], ["shelf", 0.8, -2.95, 0, 2], ["shelf", 2.8, -2.95, 0, 0], ["table", -3, 1, 0.06], ["stool", -4.4, 1], ["desk", 3.6, 0.6, Math.PI], ["bed", -5, -0.4], ["water", 5.2, -2.6], ["water", 5.2, -1.7], ["chest", 4.6, 2.2, 0.1]], [[-2, 0.4], [3, 1.4]]);
  inside("warden", [["pew", -3.4, 0.4, Math.PI], ["pew", -3.4, 2, Math.PI], ["brazier", -5.8, -3], ["shelf", 1.6, -3.45, 0, 1], ["desk", 0.6, 1.4, Math.PI], ["stool", 0.6, 0.6], ["bed", 5.6, -2.3], ["chest", 4, 2.4, -0.1], ["stillfolk", -3.4, -1, 0, 0]], [[-3, 0], [1, 0], [5, 0]]);
  inside("burrow", [["bedroll", -2.6, -1.8, 0.2], ["hay", 3, 2.2, 0.4], ["hay", -3.4, 2, 1], ["shelf", -0.8, -2.95, 0, 0], ["table", -0.2, 0.2, 0.06], ["stool", -1.6, 0.3], ["water", 3.8, -0.4]], [[0, 0.8]]);
  put("hay", 38.2, 141.4, 0.3); put("hay", 49.8, 143, 1.1); put("water", 48.6, 139.6); put("log", 41, 145.6, 0.3); put("crate", 38.6, 139.2, 0.2);
  for (const [x, z] of [[36.6, 146], [52.4, 146.4]]) put("menhir", x, z, 0.4, 1);

  // ---- 재에 묻혀 지붕만 남은 집들과 둔덕
  if (mood !== "meadow") for (const [x, z, t, v] of [[34, 56, 0.08, 0], [30, 30, -0.12, 1]] as const) put("buried", x, z, t, v);
  else for (const [x, z, t] of [[34, 56, 0.3], [30, 30, 1.2]]) put("heap", x, z, t, 0), put("heap", x + 3, z + 1.2, t + 1, 1);
  if (dusty) for (const [x, z, t, v] of [[63.6, 52, 0.4, 1], [97, 56.8, -0.3, 0], [79, 63.2, 0.1, 1], [44, 50.4, 0.8, 0], [120, 46, -0.5, 1], [88, 38, 0.2, 0], [62, 34, 0.6, 1], [110, 60.6, 0.1, 1], [70, 72, -0.4, 0], [128, 64, 0.5, 1], [40, 72, 0, 1], [170, 48, 0.4, 0], [186, 66, 0.2, 1], [84, 82, 0.3, 0]] as const) put("dune", x, z, t, v);

  // ---- 마을 광장
  floor(SQUARE, "stone", { worn: 0.5 });
  floor({ x0: 82, z0: 43, x1: 94, z1: 50 }, "stone", { worn: 0.3 });
  put("toll", TOLL.x, TOLL.z, 0, 0).not = "bell_clear";
  put("toll", TOLL.x, TOLL.z, 0, 1).if = "bell_clear";
  put("well", 75, 56);
  put("stall", 83, 58, 0.05, 1); put("stall", 69.4, 50.4, W + 0.04, 0);
  put("crate", 85.4, 58.4, 0.3); put("barrel", 80.6, 58.6); put("water", 72.4, 57.2); put("water", 77.8, 55.6); put("sack", 70.8, 52.4);
  put("wagon", 62.8, 58.4, 0.1); put("signpost", 91.4, 61.6);
  for (const [x, z, v, t] of [[78.4, 61.6, 0, 0.2], [96.4, 50.4, 2, 0.4], [60.4, 47.2, 1, 0], [110.6, 51.6, 2, -0.4], [68.6, 33, 0, 0], [121.6, 39, 0, 0.6]] as const) if (mood !== "drift") put("stillfolk", x, z, t, v);
  run("fence", [[44, 34.6], [44, 45]], (j) => (j === 3 ? -1 : 0));
  run("fence", [[64, 72], [64, 63]], (j) => (j === 1 ? -1 : 0));
  run("fence", [[122, 27], [108, 27]], (j) => (j === 4 ? -1 : 0));
  // 사당 뒤의 무덤
  for (let i = 0; i < 6; i++) put("grave", 80.4 + (i % 3) * 2.6, 24.6 + Math.floor(i / 3) * 3.2, (rand(i, 7) - 0.5) * 0.3);
  if (mood === "grove") for (let i = 0; i < 26; i++) {
    // 뿌리가 마을을 덮었다
    const x = 40 + rand(i, 21) * 84, z = 26 + rand(i, 22) * 50;
    if (!HUSKS.some((h) => x > h.box.x0 - 3 && x < h.box.x1 + 3 && z > h.box.z0 - 3 && z < h.box.z1 + 6) && Math.hypot(x - TOLL.x, z - TOLL.z) > 4) put("bramble", x, z, rand(i, 23) * 3, i % 2);
  }

  // ---- 재꾼의 천막
  const camp = mood === "forest";
  if (camp) {
    for (const [x, z, v, t] of [[142, 41, 0, 0.3], [155, 44.6, 0, -0.5], [149.4, 38.6, 1, 0]] as const) put("tent", x, z, t, v);
    put("cookpot", 148, 49.6); map.ambient.push({ fx: "fire/campfire", x: 148, z: 49.6, glow: 0 }); lamp(148, 49.6, 0.9, 40, 13, "#ff9a4a");
    put("log", 145.4, 50.6, 0.7); put("log", 150.6, 50.4, -0.7); put("bedroll", 143.4, 45.4, 0.3); put("bedroll", 152.6, 47.8, -0.3, 1);
    put("wagon", 158.4, 50); put("table", 146.6, 43.6, 0.1); put("stool", 148.2, 43.8); put("chest", 150.8, 42.2, 0.1); put("rack", 139.2, 44.6, W * 0.8);
    put("crate", 157, 47.4, 0.2); put("crate", 158, 47, -0.2, 1); put("barrel", 140.4, 50.6); put("water", 153.4, 51.4); put("water", 154.2, 51); put("oil", 144, 39.4);
  }
  for (const [x, z, t, v] of [[136.4, 47.4, 0.3, 0], [160.4, 55.8, 1.1, 1], [133, 41.4, 2, 0], [128.6, 51, 0.6, 1], [62.4, 38.4, 0.4, 0], [48.4, 47.6, 1.4, 1]] as const) put("spoil", x, z, t, v);

  // ---- 용의 탑
  put("spire", SPIRE.x, SPIRE.z, 0, 0).not = "tower_down";
  put("spire", SPIRE.x, SPIRE.z, 0, 1).if = "tower_down";
  put("voices", 207.6, 33.4, 0.3); put("voices", 217.4, 27.4, -0.5); put("bones", 211, 27, 0.6); put("bones", 216.6, 35, 2); put("rubble", 208, 24.4, 0.8); put("rubble", 220.6, 31.6, 0.2);
  for (const [x, z, v] of [[193.8, 38.6, 0], [189.6, 32.4, 2], [220.4, 22, 1]] as const) put("menhir", x, z, 0.5, v);

  // ---- 천둥나무
  put("thunder", THUNDER.x, THUNDER.z, 0, mood === "meadow" || mood === "grove" ? 1 : mood === "drift" ? 2 : 0);
  put("bedroll", 130, 98.6, 0.5); put("water", 127.6, 98.2); put("menhir", 124.4, 104.8, 0.2, 0); put("menhir", 145.8, 104.6, 1.4, 2);

  // ---- 개울을 건너는 다리, 병든 골, 은신처, 숲지기의 길
  for (const [x, z, t] of BRIDGES) for (const k of [-1, 0, 1]) put("bridge", x + Math.cos(t) * k * 2, z - Math.sin(t) * k * 2, t, 0, 0.46);
  if (mood !== "meadow") for (const [x, z, v] of [[169, 127, 0], [183.6, 133, 1], [175, 139, 0], [167, 136.4, 1]] as const) put("snag", x, z, 0, v);
  put("cairn", 181.4, 125, 0.3); put("bones", 173.4, 134.4, 0.5); put("bones", 179.6, 136.6, 1.7);
  put("rock", 210, 111.2, 0.2, 0); put("rock", 211.6, 110.2, 1.2, 1); put("rock", 216.6, 111, 2, 0); put("rock", 218, 112.8, 0.6, 1); put("bedroll", 214, 112.6, 0.2); put("cookpot", 212.4, 115);
  for (const [x, z, t, v] of [[235.2, 86.2, W + 0.2, 0], [235.6, 89, W - 0.2, 1]] as const) put("bramble", x, z, t, v).not = "warden_way";
  put("menhir", 233.4, 91.4, 0.6, 1);

  // ---- 어귀: 재 묻은 이정표와 버리고 간 짐수레
  // 골짜기 어귀의 뼈
  put("bones", 167.4, 126.4, 0.5); put("bones", 169.2, 123.4, 2.1);
  put("signpost", 114.4, 154.6); put("wagon", 104.4, 149.6, 0.4); put("crate", 106.6, 151, 0.4); put("sack", 103, 152); put("barrelDown", 107, 147.8, 0.6);
  // 재에 묻힌 옛 갱도의 어귀
  put("shoring", 6, 18, Math.PI / 2); put("picks", 8.4, 15.4, 0.4); put("spoil", 8.6, 21, 0.6, 0);
  put("signpost", 12.4, 102.6); put("deadtree", 9.6, 94.4);
}
/** 다리의 가운데와 뻗은 방향. */
export const BRIDGES: [number, number, number][] = [[118.7, 111.9, 1.69], [43.1, 115.6, -0.32]];
