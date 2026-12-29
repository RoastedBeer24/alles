// 파도 메아리 동굴에 놓인 것들. 땅의 모양은 mine.ts, 장소마다의 내용은 docs/act1/mine.md에 있다.

import { rand } from "pixelfx";
import { waterDepth, type GameMap } from "../sim/map";
import type { Rail } from "./mine";
import type { Planter } from "./plant";
import { lengthOf, nearest, walk, type Pt } from "./shape";
import { solidFor } from "./solids";

const EAST = Math.PI / 2;
/** 광차가 처음 서 있는 자리: 길과, 그 길을 따라 잰 거리. */
export const CARTS: [rail: Rail, s: number][] = [["trunk", 6.6], ["west", 74], ["east", 145], ["north", 45.5]];

/** 길을 따라 s만큼 간 자리와 방향. */
export function onRail(line: Pt[], s: number): { x: number; z: number; dx: number; dz: number } {
  let left = Math.max(0, s);
  for (let i = 1; i < line.length; i++) {
    const [x0, z0] = line[i - 1], [x1, z1] = line[i], d = Math.hypot(x1 - x0, z1 - z0) || 1e-6;
    if (left <= d || i === line.length - 1) { const k = Math.min(1, left / d); return { x: x0 + (x1 - x0) * k, z: z0 + (z1 - z0) * k, dx: (x1 - x0) / d, dz: (z1 - z0) / d }; }
    left -= d;
  }
  return { x: line[0][0], z: line[0][1], dx: 1, dz: 0 };
}

export function delve(map: GameMap, plant: Planter, rails: Record<Rail, Pt[]>): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  /** 부서지거나 열리면 깃발이 서는 붙박이. variant는 닫힌 모습이고, 열린 모습이 그다음이다. */
  const device = (x: number, z: number, flag: string, turn: number, variant: number) => {
    const p = put("door", x, z, turn, variant);
    p.flag = flag;
    p.ajar = solidFor("door", variant + 1, x, z, p.place)!.shape;
    return p;
  };
  const only = (p: ReturnType<typeof put>, when: { if?: string; not?: string }) => Object.assign(p, when);

  // ---- 횃불과 별등
  for (const l of map.cave!.lamps) {
    if (l.still || l.r > 17.5) continue;
    if (Math.hypot(l.x - 97, l.z - 116) < 1) continue;
    put("torch", l.x, l.z);
    map.ambient.push({ fx: "alles/flame", x: l.x, z: l.z, lift: 1.2, glow: 0 });
  }

  // ---- 광차의 길. 납작해서 걸리지 않는다
  for (const line of Object.values(rails)) {
    const len = lengthOf(line), n = Math.round(len / 1.98);
    for (let i = 0; i < n; i++) {
      const p = onRail(line, (len * (i + 0.5)) / n);
      plant.put("rail", p.x, p.z, 0, false, false, Math.atan2(-p.dz, p.dx));
    }
  }
  CARTS.forEach(([rail, s], i) => { const p = onRail(rails[rail], s); put("minecart", p.x, p.z, Math.atan2(-p.dz, p.dx), i === 1 ? 1 : 0); });
  put("buffer", 90, 127.6, -EAST);
  put("buffer", 69.6, 73.2, 2.6);
  // 갈림목의 손잡이
  only(put("lever", 92.9, 116.9, 0.2), { not: "sw_camp" });
  only(put("lever", 92.9, 116.9, 0.2, 1), { if: "sw_camp" });
  only(put("lever", 17.2, 65.2, 0.3), { not: "sw_fork" });
  only(put("lever", 17.2, 65.2, 0.3, 1), { if: "sw_fork" });

  // ---- 귀족의 야영지
  put("wagon", 80.6, 118.6, 0.3);
  put("tent", 74.6, 108.8, 0.2);
  put("tent", 79.6, 107.2, -0.1);
  put("tent", 101.4, 106.8, 0.1, 1);
  map.ambient.push({ fx: "fire/campfire", x: 97, z: 116, glow: 1.2 });
  put("cookpot", 97, 116);
  put("log", 94.8, 117.4, 0.5);
  put("log", 99.4, 117.2, -0.5);
  put("log", 97.2, 113.8, 0.05);
  put("crate", 106.4, 116.6, 0.2);
  put("crate", 107.8, 115.6, -0.2, 1);
  put("barrel", 105.4, 118);
  put("water", 107.2, 113.6);
  put("oil", 85.4, 119);
  put("oil", 84.4, 119.8);
  put("mirror", 83.8, 116.6, 0.5);
  put("rack", 107.6, 109.4, -0.2);
  put("bedroll", 72.6, 113.6, 0.4);
  put("bedroll", 72.4, 115.4, 0.6, 1);
  put("sack", 77.4, 110.6);
  put("sack", 103.6, 109.2);
  put("banner", 86, 107.4);
  put("banner", 94, 107.4);
  put("dice", 75.8, 113.6);

  // ---- 증인들의 천막
  put("tent", 50.4, 115.4, 0.25);
  put("witnessbench", 54.6, 119.4, 0.1);
  put("table", 58, 117, -0.2);
  put("chest", 48.4, 118.2, 0.5);

  // ---- 메아리 홀: 이백 년 전의 싸움이 남긴 것과, 못가의 바위 등
  for (const [x, z, t] of [[62, 64, 0.4], [114, 63.6, 1.2], [73, 85, 2], [109.4, 84.6, 0.7], [79, 60, 1.8], [102, 59.4, 0.2], [57, 76, 1], [123, 75.4, 2.4]]) put("bones", x, z, t);
  for (const [x, z, v] of [[50, 58, 1], [130.4, 58.8, 0], [54.4, 82, 2], [126.6, 81.6, 1], [47.4, 70.6, 0], [132.6, 71.4, 2], [68, 52.6, 0], [112.4, 52.8, 1]]) put("stalagmite", x, z, 0, v);
  put("column", 78, 56, 0, 1);
  put("column", 102, 56, 0, 1);
  // 못에 떠 있는 상자와 통. 파도가 밀려오면 함께 떠오른다
  put("crate", 96, 70.4, 0.4);
  put("barrel", 83, 75.6);
  put("crate", 105.4, 76, -0.3, 1);
  put("barrel", 71.6, 66.4);
  put("log", 98.6, 80.6, 0.2);
  put("boat-over", 60, 79.6, 0.8);

  // ---- 의식의 자리와 봉인의 문
  put("mockthrone", 90, 39.2);
  put("mirror", 85.2, 36.6, 0.7);
  put("mirror", 94.8, 36.6, -0.7);
  put("oil", 97.6, 36.4);
  put("oil", 82.4, 36.4);
  put("brazier", 82, 45.2);
  put("brazier", 98, 45.2);
  put("banner", 76.4, 37.6);
  put("banner", 103.6, 37.6);
  put("witnessbench", 79.4, 42.8, 0.7);
  put("table", 108.6, 40.4, 0.2);
  put("stool", 107, 41.6);
  only(put("sealdoor", 90, 30), { not: "seal_open" });
  only(put("sealdoor", 90, 30, 0, 1), { if: "seal_open" });

  // ---- 마법 대장간
  for (const [k, when] of [[0, { not: "star_turned" }], [1, { if: "star_slept" }], [2, { if: "star_fed" }]] as const) only(put("starforge", 90, 11.4, 0, k), when);
  put("anvil", 90, 17.4);
  put("anvil", 84.4, 18.2, 0.4);
  put("water", 95.6, 17.6);
  put("water", 96.8, 18.4);
  for (const x of [73, 81, 99, 107]) put("column", x, 22.4, 0, 1);
  for (const x of [77, 103]) put("starlamp", x, 24.8);
  put("rack", 73.6, 10.2);
  put("rack", 106.4, 10.2);
  put("bed", 74.6, 15.4, EAST);
  put("shelf", 79.4, 9.2, 0, 1);
  put("table", 104.6, 14.2, 0.1);
  put("stool", 103.4, 15.2);
  put("chest", 107.8, 16.4, -EAST);
  put("crate", 72.4, 18.8, 0.2);

  // ---- 마법사들의 방
  put("shelf", 39, 17.4, 0, 1);
  put("shelf", 42.4, 17.4, 0, 0);
  put("shelf", 50, 17.4, 0, 1);
  put("shelf", 53.4, 17.4, 0, 2);
  put("lectern", 46, 20.6);
  put("starlamp", 43, 19.4);
  put("starlamp", 49.2, 19.4);
  put("desk", 39.2, 23, 0.1);
  put("stool", 39.4, 24.6);
  put("table", 52.8, 26.6, -0.1);
  put("bones", 54, 24.2, 0.8);
  put("column", 45.4, 28.8, 0, 1);
  put("column", 54.4, 28.8, 0, 1);

  // ---- 서쪽 바람길의 금 간 벽, 동쪽 바람길의 풀무 바퀴, 배수로의 쇠격자
  // 비스듬히 세워 카메라에서 막힌 면이 보이게 한다
  device(59, 19.55, "crack_open", 0.42, 6);
  device(119.6, 19.55, "fan_stopped", -0.42, 8);
  device(66.6, 28.1, "drain_open", 0.52, 4);

  // ---- 물레방아
  put("waterwheel", 142, 18, EAST);
  put("gearing", 135.4, 18.6);
  put("gearing", 148.8, 18.6);
  put("barrel", 132.4, 29.6);
  put("crate", 133.8, 30.2, 0.2);
  put("rubble", 151, 25, 0.4);
  put("picks", 131.4, 24.4, EAST);

  // ---- 별이 박힌 자리
  only(put("starshard", 12.6, 21.8), { not: "shard_taken" });
  only(put("starshard", 12.6, 21.8, 0, 1), { if: "shard_taken" });
  put("spoil", 18.6, 27, 0.3);
  put("spoil", 8.8, 27.6, -0.3, 1);
  put("picks", 19.6, 20.8);
  put("bones", 9.4, 24.4, 1.4);

  // ---- 죽은 이들의 막사
  for (const x of [43, 47]) put("bed", x, 94);
  put("bed", 26.8, 103.6);
  put("bed", 30.4, 104.8);
  put("roster", 37, 93.4);
  put("shiftbell", 40.2, 94);
  put("helmrack", 34, 93.6);
  put("table", 34, 101.6, 0.05);
  put("stool", 32.2, 102.4);
  put("stool", 35.8, 102.6);
  put("barrel", 48.8, 106.4);
  put("crate", 45.6, 106.8, 0.3);
  for (const [x, z, t] of [[29.4, 99, 0.6], [42, 99.6, 2], [44.6, 104, 1.2], [35.6, 105.8, 2.6], [41, 105.8, 0.2]]) put("bones", x, z, t);

  // ---- 갈림목과 갱도
  for (const [rail, s] of [["west", 70], ["north", 16], ["east", 81], ["east", 116]] as [Rail, number][]) { const p = onRail(rails[rail], s); put("shoring", p.x, p.z, Math.atan2(-p.dz, p.dx) + EAST); }
  put("spoil", 28.4, 61.6, 0.2, 1);
  put("barrow", 26.6, 70.6, 0.9);
  put("crate", 13, 63.4, 0.2);
  put("barrel", 12.4, 70.4);
  put("water", 14, 71.2);

  // ---- 가스 찬 갱: 새장 하나와, 무너진 막장
  put("birdcage", 138.4, 101.6, 0.2);
  put("birdcage", 141, 110.4, -0.2);
  only(put("cavein", 157.4, 108.6, -0.9), { not: "gas_burnt" });
  only(put("rubble", 156.4, 107.4, 0.4), { if: "gas_burnt" });
  only(put("chest", 159.4, 109.4, -0.8), { if: "gas_burnt" });
  put("picks", 146.6, 97.8);
  put("bones", 151.6, 106.4, 0.4);
  put("bones", 143, 108.6, 1.8);

  // ---- 녹벌레 굴
  for (const [x, z, t] of [[166, 63.8, 0.4], [170, 70, 1.4], [165.4, 73.6, 2.4], [157, 74, 0.8]]) put("scrap", x, z, t);
  for (const [x, z, t] of [[168, 66, 0.5], [163, 74.4, 0.2]]) plant.put("rail", x, z, 1, false, false, t);
  put("bones", 171, 65.4, 0.4);
  put("bones", 168.4, 74.4, 1.2);

  // ---- 바깥으로 나가는 옛길
  put("shoring", 167, 9.4, 0.7);
  put("rubble", 160.4, 13.6, 0.4);
  put("shoring", 6.4, 11, -0.2);
  put("olddoor", 4.2, 66.2, 0.04, 1);

  // ---- 바닥에 쌓인 뼈와 돌, 푸르게 빛나는 버섯
  let i = 0;
  const offRail = (x: number, z: number) => Object.values(rails).every((l) => nearest(l, x, z, { d: 0, side: 1, along: 0 }).d > 1.4);
  for (const line of [rails.east, rails.west, rails.north]) walk(line, 7.3, (x, z, nx, nz) => {
    i++;
    const q = rand(i, 1851), s = rand(i, 1852) < 0.5 ? -1 : 1, d = 2.3 + rand(i, 1853) * 0.4, px = x + nx * d * s, pz = z + nz * d * s;
    if (q > 0.62 || !offRail(px, pz) || map.bounds.at(px, pz) < 0.5 || waterDepth(map, px, pz) > -0.1 || map.cave!.built!.at(px, pz) > 1) return;
    if (q < 0.34) plant.put("glowcap", px, pz, Math.floor(rand(i, 1854) * 2), false, true);
    else plant.put("rock", px, pz, 2 + Math.floor(rand(i, 1855) * 3), false, true);
  });
  for (const l of map.cave!.lamps) if (l.color === "#58d8b8" && l.r < 14.5) for (let k = 0, n = 0; k < 9 && n < 2; k++) {
    const a = rand(l.x, l.z, 1861 + k) * Math.PI * 2, far = 0.9 + k * 0.2, x = l.x + Math.cos(a) * far, z = l.z + Math.sin(a) * far * 0.8;
    if (offRail(x, z) && map.bounds.at(x, z) > 0.4 && map.cave!.built!.at(x, z) < 1) plant.put("glowcap", x, z, n++, false, true);
  }
}
