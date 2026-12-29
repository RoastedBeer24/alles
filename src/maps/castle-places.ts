// 크래그모 성에 세워진 것들. 땅의 모양은 castle.ts, 방마다의 내용은 docs/act1/castle.md에 있다.
// 카메라가 남쪽에서 내려다보므로, 방은 북쪽 벽만 높고 남쪽 벽은 허물어져 낮다. 지붕은 어디에도 남아 있지 않다.

import { rand } from "pixelfx";
import { heightAt, type Floor, type GameMap, type Lamp, type PropInst } from "../sim/map";
import type { Planter } from "./plant";
import type { Pt } from "./shape";
import { solidFor } from "./solids";

/** 바닥을 깐 방. open은 벽을 비우는 문의 자리 (벽을 따라 잰 좌표)와 벽의 쪽. */
export interface Room extends Floor { doors: { side: "n" | "s" | "e" | "w"; at: number; w?: number }[] }
export const ROOMS: Room[] = [
  { x0: 30, z0: 56, x1: 47, z1: 70, floor: "wood", doors: [{ side: "e", at: 64 }] },
  { x0: 74, z0: 59, x1: 101, z1: 73, floor: "red", doors: [{ side: "w", at: 66, w: 4 }, { side: "e", at: 69 }] },
  { x0: 106, z0: 65, x1: 121, z1: 77, floor: "wood", doors: [{ side: "w", at: 70 }] },
  { x0: 74, z0: 15, x1: 94, z1: 27, floor: "wood", doors: [{ side: "s", at: 84, w: 3 }] },
  { x0: 40, z0: 16, x1: 58, z1: 28, floor: "tile", doors: [{ side: "e", at: 23 }, { side: "s", at: 43, w: 3 }] },
  // 둥근 탑 둘의 안
  { x0: 104.6, z0: 21.6, x1: 115.4, z1: 32.4, floor: "stone", doors: [], round: true },
  { x0: 20.4, z0: 69.4, x1: 29.6, z1: 78.6, floor: "stone", doors: [], round: true },
];
/** 마당에 남은 옛 포석. */
export const PAVED: Floor[] = [
  { x0: 49, z0: 57, x1: 71, z1: 83, floor: "stone", worn: 0.5 },
  { x0: 62, z0: 28.6, x1: 101, z1: 36, floor: "stone", worn: 0.62 },
  { x0: 60, z0: 74, x1: 104, z1: 80, floor: "stone", worn: 0.66 },
];
/** 정문의 가운데, 들어 올리는 다리, 쓰러진 탑, 사다리의 자리. */
export const GATE = { x: 59, z: 90.6 }, BRIDGE = { x: 62, z0: 35.6, z1: 48 }, FALLEN = { x: 122, z0: 47, z1: 63 }, LADDER = 101.4;

export function raise(map: GameMap, plant: Planter): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  const lamp = (x: number, z: number, y: number, power: number, r: number, color = "#ff9a4a") => map.lamps!.push({ x, z, y, color, power, r } satisfies Lamp);
  /** 선을 따라 두 칸짜리 토막을 이어 세운다. 바깥(+Z)은 가는 방향의 오른쪽이다. pick이 음수를 주면 비운다. */
  const run = (kind: string, pts: Pt[], pick: (j: number, x: number, z: number) => number) => {
    let j = 0;
    pts.slice(1).forEach(([x1, z1], i) => {
      const [x0, z0] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
      for (let k = 0; k < n; k++, j++) {
        // 맞닿은 면이 겹쳐 떨리지 않게 한 토막씩 아주 조금 어긋나게 놓는다
        const x = x0 + ((x1 - x0) * (k + 0.5)) / n, z = z0 + ((z1 - z0) * (k + 0.5)) / n, v = pick(j, x, z), off = (j % 2) * 0.014;
        if (v >= 0) put(kind, x + off, z + off, Math.atan2(z0 - z1, x1 - x0), v, heightAt(map, x, z) + off);
      }
    });
  };
  const roll = (x: number, z: number, k: number) => rand(Math.round(x * 3), Math.round(z * 3), k);
  /** 높은 성벽, 허물어진 성벽. */
  const tall = (_: number, x: number, z: number) => (roll(x, z, 301) < 0.5 ? 0 : roll(x, z, 301) < 0.72 ? 2 : roll(x, z, 301) < 0.94 ? 1 : 3), worn = (_: number, x: number, z: number) => [3, 4, 5, 4, -1, 5, 3][Math.floor(roll(x, z, 302) * 7)];
  /** 둥근 탑: gap 쪽을 비우고, 남쪽은 낮게 허문다. */
  const ring = (cx: number, cz: number, r: number, gap: number, wide: number) => {
    const n = Math.round((Math.PI * 2 * r) / 1.94);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, s = Math.sin(a), off = Math.abs(((a - gap + Math.PI * 3) % (Math.PI * 2)) - Math.PI), x = cx + Math.cos(a) * r, z = cz + s * r;
      if (off < wide) continue;
      put("cwall", x, z, Math.PI / 2 - a, s > 0.35 ? (i % 2 ? 5 : 4) : s > -0.1 ? 3 : s > -0.4 ? 1 : i % 3 ? 0 : 2, heightAt(map, cx, cz) + (i % 2) * 0.014);
    }
  };
  const fire = (x: number, z: number, glow = 1.6) => (map.ambient.push({ fx: "fire/campfire", x, z, glow: 0 }), lamp(x, z, 0.9, 26 * glow, 13));
  const torch = (x: number, z: number) => (put("torch", x, z), map.ambient.push({ fx: "alles/flame", x, z, lift: 1.2, glow: 0 }), lamp(x, z, 1.5, 18, 9));
  const coals = (x: number, z: number) => (put("brazier", x, z, 0.3), map.ambient.push({ fx: "alles/flame", x, z, lift: 0.8, glow: 0 }), lamp(x, z, 1.3, 22, 10));
  /** 부서지거나 열리면 깃발이 서는 붙박이. */
  const device = (kind: string, x: number, z: number, flag: string, turn = 0) => {
    const p = put(kind, x, z, turn);
    p.flag = flag;
    p.ajar = solidFor(kind, 1, x, z, p.place)!.shape;
    return p;
  };

  /** 깃발에 따라 있다가 없는 붙박이. 부서지지 않는다. */
  const gatepost = (p: PropInst, on: string, off = "") => ((p.loose = false), on && (p.if = on), off && (p.not = off));

  // ---- 성벽. 남쪽은 정문에서 양쪽으로, 북쪽은 반원으로 두른다
  put("turret", GATE.x - 4.2, GATE.z, 0.2);
  put("turret", GATE.x + 4.2, GATE.z, 2.1);
  put("gatearch", GATE.x, GATE.z);
  run("cwall", [[GATE.x - 5.8, 89.6], [46, 88.4], [36, 85.4], [28.4, 79.6]], tall);
  run("cwall", [[21.8, 69.4], [22.4, 60], [22.8, 54]], tall);
  run("cwall", [[24, 47.6], [23.6, 42.4], [23, 39.6]], worn);
  run("cwall", [[64.8, 90.2], [80, 91.4], [96, 90.4], [110, 86.4], [121, 80.6], [125.4, 72], [127, 64.6]], tall);
  run("cwall", [[23.4, 31.8], [27, 26.4], [33, 20.6], [46, 13.6], [64, 11], [84, 10], [104, 10.6], [116, 12], [128, 21], [132.6, 30], [133, 42]].reverse() as Pt[], (j, x, z) => (x < 36 ? worn(j, x, z) : tall(j, x, z)));
  // 무너진 서쪽 성벽의 돌 더미: 여기로도 기어오를 수 있다
  for (const [x, z, k] of [[23.4, 53, 0], [24.2, 48.6, 1], [20.4, 47.6, 0], [19.4, 54.4, 1], [27, 45, 0]]) put("heap", x, z, x, k);

  // ---- 방벽
  for (const r of ROOMS) {
    if (r.round) continue;
    const gap = (side: string, at: number) => r.doors.some((d) => d.side === side && Math.abs(d.at - at) < (d.w ?? 2.4) / 2);
    run("rwall", [[r.x1, r.z0], [r.x0, r.z0]], (_, x, z) => (gap("n", x) ? -1 : roll(x, z, 303) < 0.72 ? 0 : 1));
    run("rwall", [[r.x0, r.z1], [r.x1, r.z1]], (_, x, z) => (gap("s", x) ? -1 : roll(x, z, 304) < 0.62 || (r.x0 === 30 && r.z1 === 70) ? 2 : 3));
    run("rwall", [[r.x0, r.z0], [r.x0, r.z1]], (_, x, z) => (gap("w", z) ? -1 : z < r.z0 + 5 ? 1 : 2));
    run("rwall", [[r.x1, r.z1], [r.x1, r.z0]], (_, x, z) => (gap("e", z) ? -1 : z < r.z0 + 5 ? 1 : 2));
  }

  // ---- 틈을 건너는 길
  const n = Math.round((BRIDGE.z1 - BRIDGE.z0) / 2), top = heightAt(map, BRIDGE.x, BRIDGE.z1 + 1) + 0.04;
  for (let i = 0; i < n; i++) put("deck", BRIDGE.x, BRIDGE.z0 + ((BRIDGE.z1 - BRIDGE.z0) * (i + 0.5)) / n, Math.PI / 2, 0, top).if = "bridge_down";
  put("bridge-down", BRIDGE.x, BRIDGE.z1 + 0.6, Math.PI, 0).if = "bridge_down";
  put("bridge-up", BRIDGE.x, BRIDGE.z1 + 0.6, Math.PI, 0).not = "bridge_down";
  put("winch", 57, 51.4, 0.1);
  const m = Math.round((FALLEN.z1 - FALLEN.z0) / 2), back = heightAt(map, FALLEN.x, FALLEN.z1 + 1);
  for (let i = 0; i < m; i++) put("toppled", FALLEN.x + (i % 2) * 0.03, FALLEN.z0 + ((FALLEN.z1 - FALLEN.z0) * (i + 0.5)) / m, Math.PI / 2 + (i % 2) * 0.02, i % 3 === 1 ? 1 : 0, back + 0.05 - (i % 2) * 0.03);
  put("heap", 119.4, 64, 0.4, 0);
  put("heap", 125, 63.4, 1.6, 1);
  put("heap", 124.6, 46, 2.2, 0);
  // 북쪽 벽에 기댄 사다리: 벽의 끝을 찾아 세운다
  let edge = 46;
  while (edge > 30 && heightAt(map, LADDER, edge) < 2.6) edge -= 0.1;
  put("ladder", LADDER, edge + 1, 0, 0, heightAt(map, LADDER, edge + 1.6));
  // 서쪽으로 떨어진 이가 나오는 밧줄
  let lip = 44;
  while (lip < 56 && heightAt(map, 47, lip) < 2.6) lip += 0.1;
  put("rope", 47, lip - 0.35, Math.PI, 0, heightAt(map, 47, lip + 0.8));

  // ---- 바깥뜰
  put("tent", 51, 73.4, 0.3, 1);
  put("bedroll", 48.6, 77.4, 0.7, 1);
  fire(60, 74, 1.5);
  put("log", 57.4, 75.4, 0.9);
  put("log", 62.6, 72.6, -0.5);
  put("barrel", 65.8, 86.4);
  put("barrel", 67, 85.8);
  put("oil", 68.2, 86.6);
  put("crate", 50.8, 85.6, 0.3);
  put("crate", 49.2, 84.8, -0.2, 1);
  put("banner", 55.6, 85.4);
  put("banner", 63, 85.4);
  put("catapult", 38, 78.6, -0.5);
  put("heap", 33.4, 80.6, 0.3, 1);
  put("pillar", 53.4, 60.4, 0.4, 1);
  put("pillar", 53.8, 66.2, 0.1, 2);
  put("pillar", 70, 60.2, 0.2, 0);
  put("pillar", 70.2, 72, 0.7, 1);
  torch(57.6, 54.4);
  torch(66.6, 51.4);
  torch(54.8, 86.6);
  torch(63.2, 86.8);
  put("palisade", 67.6, 55.6, 0.5);
  put("well", 67.4, 78, 0.3);
  put("pillar", 58, 60.6, 0.2, 1);
  put("pillar", 63.6, 60.4, 0.5, 2);
  put("heap", 72, 81, 0.8, 1);
  put("wagon", 73.8, 52.6);
  put("totem", 53.6, 63.4, 0.2);
  put("bones", 61.6, 76.6, 0.4);
  put("crate", 64.4, 63.4, 0.4);
  put("barrel", 65.4, 64.2);

  // ---- 막사
  for (const [x, z, v] of [[33, 58.6, 0], [36.2, 58.4, 1], [39.4, 58.7, 0], [33, 66.6, 1], [36.4, 67, 0]]) put("bedroll", x, z, (v - 0.5) * 0.4, v);
  put("table", 41.4, 63.6, 0.1);
  put("crate", 44.6, 58.4, 0.2);
  put("barrel", 45.2, 60);
  put("sack", 32, 63);
  // 문설주와 벽 사이로 새지 않게 벽을 한 겹 덧댄다
  put("rwall", 47.03, 61.65, Math.PI / 2, 0);
  put("rwall", 47.03, 66.3, Math.PI / 2, 1);
  // 막사의 문은 밖에서 빗장을 지를 수 있다
  gatepost(put("door", 47, 64, Math.PI / 2, 1), "", "barracks_shut");
  gatepost(put("door", 47, 64, Math.PI / 2, 0), "barracks_shut");
  torch(43.6, 57.6);

  // ---- 늑대 우리
  const pen = (pts: Pt[]) => run("fence", pts, () => 0);
  pen([[77, 81.4], [77, 87.4], [91, 87.6], [91, 85]]);
  pen([[91, 81.2], [84, 80.2]]);
  put("cage", 88.6, 85.6, 0.2);
  put("hay", 79.6, 86, 0.4);
  put("bones", 83.4, 82.4, 0.5);
  put("bones", 86.4, 84.8, 2);
  torch(92.8, 82.4);

  // ---- 왕의 홀
  put("throne", 88, 61.2, 0, 0);
  for (const [x, v] of [[79, 0], [84, 1], [92, 0], [97, 2]]) put("pillar", x, 62.6, x, v), put("pillar", x + (v === 1 ? 0.6 : 0), 69.8, x * 2, v ? 0 : 1);
  put("banner", 85, 60.6);
  put("banner", 91, 60.6);
  put("table", 80, 66.4, 0.05);
  put("table", 95.6, 66.4, -0.05);
  put("coffer", 91.6, 62.4, -0.5);
  coals(84.6, 64);
  coals(91.4, 64.4);
  put("totem", 76, 61.4, 0.3);
  put("casks", 98.8, 61.4, 0);
  put("bones", 87, 67.6, 0.8);

  // ---- 부엌
  put("oven", 113.4, 66.6);
  lamp(113.4, 68, 0.6, 20, 8, "#ff7a32");
  put("cookpot", 109.6, 73.8, 0);
  fire(109.6, 73.8, 0.8);
  put("table", 116, 71.4, 0);
  put("barrel", 119, 67);
  put("water", 119.4, 68.4);
  put("sack", 107.8, 67);
  put("sack", 108.8, 66.8);
  put("crate", 118.8, 74.8, 0.2);

  // ---- 손님방 (심부름꾼 일행)
  put("bed", 77, 18.4, 0);
  put("bed", 81, 18.3, 0);
  put("table", 87.4, 20.6, 0);
  put("coffer", 91.4, 17.4, -0.3);
  put("crate", 91.6, 24, 0.1);
  coals(84, 17.2);
  put("tent", 68, 27, -0.3);
  put("bedroll", 65, 24.6, 0.4);
  fire(70.6, 30.8, 1);
  put("log", 73, 31.4, 1.2);
  put("barrier", 66.4, 36, 0.2);
  put("barrier", 57.8, 35.8, -0.2);
  torch(67.6, 33);
  torch(82, 29.4);
  torch(103, 33.6);

  // ---- 예배당
  put("altar", 48, 18.6);
  for (const [x, z, t] of [[44.4, 22.6, 0.1], [51.8, 22.4, -0.2], [44, 25, 0.3], [52.4, 25.2, 0]]) put("log", x, z, t);
  put("pillar", 42.4, 18.4, 0, 0);
  put("pillar", 55.4, 18.6, 1, 1);
  put("totem", 53.6, 19.4, -0.3);
  coals(45, 19.8);

  // ---- 드러난 감옥
  run("ironbars", [[80, 40.4], [98, 41.4]], (j) => (j === 3 || j === 7 ? -1 : 0));
  run("ironbars", [[86.4, 40.4], [86.4, 37]], () => 0);
  run("ironbars", [[93, 40.8], [93, 37.6]], () => 0);
  put("bones", 82.4, 38.6, 0.4);
  put("bedroll", 90, 38.6, 1.4);
  torch(95.4, 43.4);

  // ---- 두 탑
  ring(110, 27, 5.6, Math.PI * 0.86, 0.2);
  device("door", 110 + Math.cos(Math.PI * 0.86) * 5.6, 27 + Math.sin(Math.PI * 0.86) * 5.6, "rowan_door", Math.PI / 2 - Math.PI * 0.86);
  put("bed", 112.4, 24.4, -0.6);
  put("table", 108, 24, 0.5);
  torch(113.6, 29.6);
  ring(25, 74, 4.9, 0, 0.23);
  device("door", 29.9, 74, "beast_out", Math.PI / 2);
  put("bones", 23.4, 72, 0.3);
  put("bones", 26.6, 76.2, 2);
  put("hay", 22.6, 75.4, 0.8);

  // ---- 정문의 매단 돌무더기. 떨어지면 길가에 쌓인다
  put("rocknet", GATE.x, GATE.z - 1.4).not = "rocks_fell";
  const pile = put("heap", GATE.x - 1.7, GATE.z - 1.8, 0.5, 1);
  pile.if = "rocks_fell";
  put("heap", GATE.x + 1.6, GATE.z - 1.2, 2, 0).if = "rocks_fell";

  // ---- 성 밖
  put("signpost", 49, 101.4);
  put("log", 141.6, 78.6, 0.3);
  put("stump", 139.4, 76);
  put("tent", 145, 79, -0.5);
  fire(142, 76.4, 0.6);
}
