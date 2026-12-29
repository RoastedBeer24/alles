// 트레센다 저택 지하에 놓인 것들. 방의 모양은 manor.ts, 방마다의 내용은 docs/act1/manor.md에 있다.

import { rand } from "pixelfx";
import { waterDepth, type GameMap } from "../sim/map";
import type { Planter } from "./plant";
import type { Pt } from "./shape";
import { solidFor } from "./solids";

const EAST = Math.PI / 2;

export function stock(map: GameMap, plant: Planter): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  /** 선을 따라 두 칸짜리 토막을 이어 놓는다. */
  const line = (kind: string, pts: Pt[], pick = (_: number) => 0) => pts.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
    for (let j = 0; j < n; j++) if (pick(j) >= 0) put(kind, x0 + ((x1 - x0) * (j + 0.5)) / n, z0 + ((z1 - z0) * (j + 0.5)) / n, Math.atan2(z0 - z1, x1 - x0), pick(j));
  });
  /** 부서지거나 열리면 깃발이 서는 붙박이. variant는 닫힌 모습이고, 열린 모습이 그다음이다. */
  const device = (kind: string, x: number, z: number, flag: string, turn = 0, variant = 0) => {
    const p = put(kind, x, z, turn, variant);
    p.flag = flag;
    if (kind === "door") p.ajar = solidFor(kind, variant + 1, x, z, p.place)!.shape;
    return p;
  };
  const only = (p: ReturnType<typeof put>, when: { if?: string; not?: string }) => Object.assign(p, when);

  // ---- 횃불: 흔들리는 불빛이 있는 자리마다 선다. 넓은 불빛은 모닥불이다
  for (const l of map.cave!.lamps) {
    if (l.still || l.r > 17) continue;
    put("torch", l.x, l.z);
    map.ambient.push({ fx: "alles/flame", x: l.x, z: l.z, lift: 1.2, glow: 0 });
  }

  // ---- 열세 계단 아래
  put("barrel", 57.2, 9.6);
  put("crate", 57.4, 11.2, 0.2);
  put("rubble", 67.4, 9.4, 0.3);
  put("bones", 66.6, 12.8, 0.5);
  put("crate", 67.6, 13.8, -0.2, 1);

  // ---- 술 창고
  [14.6, 17, 23, 25.4, 27.8].forEach((x, i) => put("winerack", x, 9, 0, i % 3 === 1 ? 1 : 0));
  [32.4, 34.6, 42].forEach((x) => put("bottles", x, 8.7));
  put("casks", 44.4, 13, -EAST);
  put("casks", 13.6, 15.4, EAST);
  put("table", 34.6, 15.4, 0.1);
  put("barrel", 16, 20.2);
  put("barrel", 17.2, 21.2);
  put("barrel", 40, 20.8);
  put("oil", 43.8, 20.2);
  put("crate", 14, 22, 0.2);
  put("crate", 44.4, 22.4, -0.1, 1);
  // 계단 머리의 술통들. 밀면 납골당까지 굴러 내려간다
  put("barrelDown", 25.2, 23.2);
  put("barrel", 31.6, 23.2);
  put("barrel", 32.6, 22.4);

  // ---- 붉은 망토의 숙소
  for (const x of [82.1, 87.4, 92.2]) put("bed", x, 10.4);
  put("cloakrack", 79.7, 9.2);
  put("rack", 97.2, 9.2);
  put("chest", 85, 9.4);
  put("chest", 99.6, 10.4, -0.3);
  map.ambient.push({ fx: "fire/campfire", x: 89.6, z: 18.6, glow: 1.2 });
  put("cookpot", 89.6, 18.6);
  put("log", 86.8, 19.8, 0.4);
  put("log", 92.6, 19.6, -0.5);
  put("dice", 82, 16.4);
  put("stool", 80.8, 17.2);
  put("stool", 83.2, 15.8);
  put("flag", 79.4, 13, 0.4);
  put("barrel", 99.6, 21);
  put("barrel", 98.4, 21.8);
  put("sack", 80.2, 21.4);
  put("crate", 96.4, 21.8, 0.3);

  // ---- 측량사의 방
  put("drafting", 117.6, 12.8);
  put("stool", 117.2, 11.2);
  put("chartboard", 113.4, 9.2, 0.12);
  put("shelf", 121.6, 8.8, 0, 1);
  put("transit", 122.8, 14.4, 0.6);
  put("bed", 124.4, 17.4, 0.1);
  put("chest", 124.6, 11, -EAST);
  put("crate", 110.6, 10.4, 0.2);

  // ---- 납골당
  const TOMBS: Pt[] = [[16.6, 40.8], [22, 40.8], [35, 40.8], [16.6, 49.6], [22, 49.6], [35, 49.6]];
  TOMBS.forEach(([x, z], i) => put("coffin", x, z, i % 2 ? Math.PI : 0, i === 1 || i === 5 ? 1 : 0));
  for (const x of [20, 22.4, 34, 36.4]) put("ossuary", x, 36.9);
  put("plaque", 12.8, 37.2);
  put("altar", 28.4, 47.6);
  for (const [x, z] of [[25.2, 43.4], [39.4, 43], [13, 45.4]]) put("bones", x, z, x);
  put("rubble", 40.6, 51.6, 1.8);

  // ---- 감방: 창살로 막은 방 셋. 문은 부수거나 딸 수 있다
  line("ironbars", [[48.2, 43.4], [50.2, 43.4]]);
  line("ironbars", [[52.2, 43.4], [56.2, 43.4]]);
  line("ironbars", [[56.2, 43.4], [56.2, 37.6]]);
  device("door", 51.2, 43.4, "cell_hurt", 0, 2);
  line("ironbars", [[69.8, 37.6], [69.8, 43.4]]);
  line("ironbars", [[69.8, 43.4], [73.8, 43.4]]);
  line("ironbars", [[75.8, 43.4], [77.8, 43.4]]);
  device("door", 74.8, 43.4, "cell_east", 0, 2);
  put("bedroll", 53.6, 39.6, 0.3);
  put("water", 49.4, 39.6);
  put("hay", 72.2, 39.8, 0.4);
  put("bones", 75.6, 40.4, 1);
  put("table", 62.4, 57.6, 0.05);
  put("rack", 76.8, 52.4, -EAST);
  put("barrel", 49.4, 53.2);
  put("crate", 49.6, 51.6, 0.3);
  put("chest", 67.6, 57.4, 0.2);
  // 난간: 한 군데가 무너졌고, 한 군데는 비었다
  line("balustrade", [[48.4, 62.5], [78.4, 62.5]], (i) => (i === 9 ? -1 : i === 3 ? 1 : 0));

  // ---- 저수조
  for (const [x, z] of [[96, 42], [108, 42], [96, 47.6], [108, 47.6]]) put("column", x, z, 0, 0);
  put("valve", 98.4, 37.2);
  only(put("weir", 101.2, 51.2), { not: "spill_open" });
  only(put("weir", 101.2, 51.2, 0, 1), { if: "spill_open" });
  put("barrel", 88, 50.4);
  put("boat-over", 88.4, 40.6, 1.2);
  put("crate", 116.4, 37, 0.2);
  put("rubble", 116.4, 51, 0.6);

  // ---- 옛 문과 그 앞의 버팀목
  only(put("olddoor", 63, 63.85), { not: "door_lit" });
  only(put("olddoor", 63, 63.85, 0, 1), { if: "door_lit" });
  device("shoring", 58.2, 65.6, "shore_w");
  device("shoring", 67.8, 65.6, "shore_e");
  for (const [x, z, t] of [[63, 65.2, 0], [60, 66.4, 0.3], [66.2, 66.4, -0.34]] as const) only(put("cavein", x, z, t), { if: "door_buried" });
  put("oil", 54.4, 66.6);
  put("oil", 71.6, 66.4);
  for (const [x, z] of [[51.6, 73], [74.4, 73], [51.6, 83], [74.4, 83]]) put("column", x, z, 0, 1);
  put("spoil", 47, 69.6, 0.3);
  put("spoil", 82.4, 68.6, -0.4, 1);
  put("spoil", 84, 84.6, 0.2);
  put("spoil", 43.4, 85.4, -0.2, 1);
  put("barrow", 69.6, 79.6, 0.8);
  put("barrow", 56, 84.6, -0.5);
  put("picks", 73.6, 64.6);
  put("picks", 49.6, 64.6);
  put("table", 60, 81.4, 0.1);
  put("water", 64.8, 83.4);
  put("crate", 41.8, 66.6, 0.2);
  put("crate", 41.8, 68, -0.1, 1);
  put("ladder", 76.8, 63.9);

  // ---- 파다 만 굴과 불기름
  put("shoring", 88.6, 78.6, EAST);
  put("shoring", 98.6, 79.4, EAST + 0.2);
  put("oil", 95, 85);
  put("oil", 96.2, 85.8);
  put("oil", 91, 86.2);
  put("spoil", 93.4, 75.4, 0.1);
  put("picks", 86.8, 73.6);
  put("barrow", 91.8, 82, 1.2);
  put("rubble", 103, 82.2, 0.5);

  // ---- 마구간
  for (const x of [111.6, 116, 120.4]) line("stallrail", [[x, 65.4], [x, 69.4]]);
  for (const x of [109.4, 113.8, 118.2]) put("manger", x, 66);
  put("hay", 122.4, 66.8, 0.3);
  put("hay", 109, 78.4, -0.3);
  put("hay", 111.4, 78.6, 0.5);
  put("barrow", 118.8, 77.6, 1.9);
  put("spoil", 122, 78.2, 0.2, 1);
  put("sack", 114.4, 78.4);
  put("barrel", 108.2, 71);
  put("crate", 115.8, 78.8, 0.1);

  // ---- 탈리스의 틈
  put("bedroll", 11.4, 73.6, 0.8);
  put("sack", 12.8, 72.4);
  put("rubble", 24.4, 80.4, 0.7);
  put("bones", 21.4, 79.6, 0.8);
  put("stalagmite", 23, 71.6, 0, 1);
  put("stalagmite", 8, 77.4, 0, 0);
  put("stalagmite", 34.4, 84.4, 0, 1);
  put("stalagmite", 28.4, 78, 0, 0);

  // ---- 푸르게 빛나는 버섯: 젖은 구석마다
  const caps: Pt[] = [[26, 37.6], [24.6, 38], [13.6, 45.8], [14.6, 47], [100.4, 38], [115.6, 40], [91.2, 51], [9, 74.6], [16, 82], [18.6, 69.8], [26, 76.4], [31.4, 83.4], [30, 84], [12.4, 60.4], [40, 82.6], [104, 87]];
  caps.forEach(([x, z], i) => waterDepth(map, x, z) < 0 && plant.put("glowcap", x, z, Math.floor(rand(i, 301) * 2), false, true));
}
