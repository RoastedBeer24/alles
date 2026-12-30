// 판달린: 저택을 올려다보는 비탈에 층층이 앉은 마을. 배치도는 docs/act1/phandalin.md의 "비탈 마을".
// 낮은 밭 → 광장 → 윗마을 → 저택 폐허의 네 층이고, 층 사이는 곡선 암벽과 비탈길이다 (계단처럼 각진 단은 만들지 않는다).
// 저택 밑의 굴에서 나온 물이 층을 깎아 골짜기를 내고 남쪽으로 빠진다.

import { fbm, noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap } from "../sim/map";
import { settle } from "./phandalin-folk";
import { FIELDS, HOUSES, MANOR, DIM, OWNERS, raise, ROOMS, within } from "./phandalin-places";
import { hem } from "./hem";
import { Planter } from "./plant";
import { curve, dist, inside, lengthOf, nearest, smooth, type Pt } from "./shape";

const W = 180, H = 136, WATER = -0.12, LOW = 0.4;
/** 층마다 돋은 높이: 광장, 윗마을, 저택. */
const RISE = [1.6, 1.6, 1.9];
/** 층의 윗면 높이 (낮은 밭이 0층). */
export const LEVEL = RISE.reduce((a, h) => [...a, a[a.length - 1] + h], [LOW]);

const TIERS: Pt[][] = [
  curve([[-20, 92], [-20, -20], [200, -20], [200, 92], [160, 94], [134, 99], [98, 95], [66, 97], [36, 92], [12, 95]], true, 8),
  curve([[-20, 58], [-20, -20], [200, -20], [200, 62], [170, 63], [140, 58], [112, 62], [80, 58], [46, 62], [18, 56]], true, 8),
  curve([[56, 24], [58, -20], [134, -20], [136, 18], [126, 31], [104, 34], [78, 34], [64, 32]], true, 8),
];
/** 층을 오르는 비탈길. tier층으로 올라서고, 선의 끝은 암벽선을 조금 지난 곳이다. */
const RAMPS: { tier: number; line: Pt[]; half: number; steep: number }[] = [
  { tier: 0, line: curve([[42, 112], [46, 102], [50, 92.6]]), half: 3.6, steep: 0.6 },
  { tier: 0, line: curve([[156, 107], [154.6, 100], [153.2, 92.4]]), half: 2.4, steep: 0.7 },
  { tier: 1, line: curve([[92, 74], [90.8, 66], [89.2, 57]]), half: 3.2, steep: 0.6 },
  { tier: 1, line: curve([[26, 72], [25.6, 64], [27, 55.4]]), half: 2.2, steep: 0.7 },
  { tier: 2, line: curve([[82, 47], [80.4, 40], [81.6, 31.4]]), half: 2.8, steep: 0.6 },
];
const STREAM = curve([[118, 33], [118.4, 42], [123, 57], [122, 74], [128, 88], [125, 105], [131, 118], [127, 134], [126, 144]]);
/** 길. 첫째는 서쪽 큰길에서 광장까지, 둘째는 동쪽 고갯길. */
const ROADS: { line: Pt[]; half: number }[] = [
  { line: curve([[-4, 116], [24, 116], [40, 112.6], [46, 102], [50.4, 91], [66, 84]]), half: 2.1 },
  { line: curve([[42, 113], [66, 115.4], [92, 116], [130, 118], [184, 120]]), half: 1.8 },
  { line: curve([[90, 80], [92, 72], [89.4, 56], [83, 48], [80.4, 40], [82, 30], [88, 22]]), half: 1.9 },
  { line: curve([[106, 84], [130, 86.4], [150, 86], [154, 96], [156, 106], [152, 118]]), half: 1.6 },
  { line: curve([[54, 53], [88, 52], [122, 54], [150, 53], [168, 51], [184, 46]]), half: 1.6 },
  { line: curve([[54, 53], [34, 50.6], [26, 58], [25.8, 70], [30, 79], [54, 85]]), half: 1.3 },
  // 집 앞으로 드는 샛길
  { line: curve([[168, 88], [160, 88.4], [150, 86]]), half: 0.9 },
  { line: curve([[30, 38], [33, 44], [34, 50.6]]), half: 0.9 },
  { line: curve([[14, 47], [22, 50.6], [32, 51]]), half: 0.9 },
  { line: curve([[157, 31], [150, 38], [148, 46], [150, 53]]), half: 0.9 },
  { line: curve([[92, 116], [97, 122], [102, 128]]), half: 0.9 },
  { line: curve([[66, 115.4], [67.6, 121], [75, 127.4]]), half: 0.9 },
  { line: curve([[42, 113], [48, 122], [44, 129.4]]), half: 0.9 },
  { line: curve([[152, 118], [160, 110], [169, 108]]), half: 1.2 },
  // 통나무에 막히기 전에 갈라져 황야로 가는 길
  { line: curve([[144, 118.2], [154, 121.4], [162, 126], [171, 128.4], [186, 129.4]]), half: 1.5 },
];

export function createPhandalin(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 };
  /** 집과 저택의 바닥은 판판하다: 집에서 떨어진 정도 (0..1). */
  const flats = [...HOUSES.map((h) => h.box), MANOR];
  const loose = F((x, z) => Math.min(1, ...flats.map((b) => smooth(0.4, 3.4, Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1))))));
  const wobble = (x: number, z: number, k: number) => 0.42 * noise2(x * 0.4, z * 0.4, 61 + k) + 0.16 * noise2(x * 1.2, z * 1.2, 91 + k);

  const creek = F((x, z) => dist(STREAM, x, z, 14));
  const wet = F((x, z) => 1.3 * (1 + 0.22 * noise2(x * 0.3, z * 0.3, 21)) - creek.at(x, z));
  // 높은 쪽이 양수. 위층일수록 골짜기를 넓게 깎아, 두 층의 벽이 한 선에 겹치지 않는다
  const edges = TIERS.map((loop, k) => F((x, z) => {
    const f = nearest(loop, x, z, near, 14).d * (inside(loop, x, z) ? 1 : -1), gully = k < 2 ? creek.at(x, z) - (2.7 + k * 1.15 + 0.4 * noise2(z * 0.12, k * 9, 33)) : 99;
    return Math.min(f, gully) + wobble(x, z, k);
  }));
  const climbs = RISE.map((h, k) => {
    const mine = RAMPS.filter((r) => r.tier === k), lens = mine.map((r) => lengthOf(r.line));
    return F((x, z) => Math.min(h, Math.max(0, ...mine.map((r, i) => {
      const n = nearest(r.line, x, z, near, 12);
      return n.d < 12 ? h * smooth(0, 1, (n.along / lens[i]) * 0.96 + 0.05) - r.steep * Math.max(0, n.d - r.half) : 0;
    }))));
  });
  const road = F((x, z) => Math.min(9, ...ROADS.map((r) => dist(r.line, x, z, 9) - r.half)));
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) return WATER - 0.04 - 0.3 * smooth(0, 1.2, w);
    const calm = loose.at(x, z) * smooth(0, 5, road.at(x, z));
    let y = LOW + 0.05 * noise2(x * 0.3, z * 0.3, 51) * loose.at(x, z) + (0.34 * fbm(x * 0.05, z * 0.05, 5)) * calm;
    // 골짜기의 바닥은 물가까지 낮다
    y += (0.14 + 0.05 * noise2(x * 0.5, z * 0.5, 52) - y) * smooth(4.4, 1.6, creek.at(x, z));
    return WATER + (y - WATER) * smooth(0, 1.5, -w) + 0.02 * smooth(0, 0.6, -w) + climbs.reduce((s, c) => s + c.at(x, z), 0);
  });
  const all = { x0: -1, z0: -1, x1: W + 1, z1: H + 1 };
  const cliffs: Cliff[] = edges.map((f, k) => {
    const bench = F((x, z) => RISE[k] - climbs[k].at(x, z));
    return { f, bench, rise: F((x, z) => (bench.at(x, z) < 0.12 ? 0 : bench.at(x, z))), reach: 1e6, box: all };
  });

  const bounds = F((x, z) => Math.min(x - 4.4, W - 4.4 - x, H - 4.6 - z, z - 4) + 0.9 * noise2(x * 0.2, z * 0.2, 11));

  // ---- 바닥 그림
  const PLAZA: Pt = [84, 84];
  const path = F((x, z) => {
    let yard = -3;
    for (const [cx, cz, rx, rz] of [[...PLAZA, 25, 6.4], [74, 52, 25, 3.8], [98, 19, 17, 8], [168, 109, 9, 6], [104, 80.6, 9, 3]]) yard = Math.max(yard, (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz) + 1.1 * noise2(x * 0.22, z * 0.22, 83));
    // 집 문 앞은 밟혀서 맨땅이다
    for (const h of HOUSES) yard = Math.max(yard, 1.7 - Math.hypot(x - h.door, (z - h.box.z1 - 0.6) * 0.9) + 0.3 * noise2(x * 0.6, z * 0.6, 84));
    return Math.max(-3, yard, 0.3 * noise2(x * 0.3, z * 0.3, 82) - road.at(x, z), plow(x, z));
  });
  const forest = F((x, z) => {
    const rim = Math.min(x, W - x, z, H - z), n = noise2(x * 0.09, z * 0.09, 25), room = smooth(1.5, 5, road.at(x, z)) * smooth(2, 7, Math.min(...HOUSES.map((h) => gap(h.box, x, z))));
    return Math.max(0, Math.min(1, smooth(17, 5, rim) * 1.1 + 0.1 + 0.4 * n)) * room * (FIELDS.some((f) => gap(f, x, z) < 1.4) ? 0 : 1);
  });
  const rock = F((x, z) => 0.9 * smooth(3.6, 2.2, creek.at(x, z)) * smooth(99, 92, z) + 0.7 * smooth(4, 0, gap(MANOR, x, z)) * (0.5 + 0.5 * noise2(x * 0.3, z * 0.3, 71)));

  const map: GameMap = {
    id: "phandalin", name: "판달린", mark: "phandalin_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "late",
    props: [], spawn: { x: 9, z: 116 }, ambient: [], lamps: [], houses: HOUSES.map((h) => ({ name: h.name, dim: DIM(h.id), ...h.box, own: OWNERS[h.id], part: ROOMS[h.id]?.map(([x, z, r, own]) => ({ ...within(h.id, x, z), r, own })) })),
    paint: { path, road: Field.constant(W, H, 9), forest, rock, flow: { along: F((x, z) => nearest(STREAM, x, z, near).along), across: F((x, z) => ((n) => n.d * n.side)(nearest(STREAM, x, z, near))) }, scorch: [], floors: [] },
    view: { x0: 13, x1: W - 11.6, z0: 12, z1: H - 9 },
  };
  const plant = new Planter(map, (x, z) => Math.min(road.at(x, z) - 0.8, -path.at(x, z) - 0.3, Math.min(...HOUSES.map((h) => Math.min(gap(h.box, x, z) - 1.2, x > h.box.x0 - 1 && x < h.box.x1 + 1 && z > h.box.z1 ? z - h.box.z1 - 5 : 9))), gap(MANOR, x, z) - 0.5, z > 86 && z < 94.5 && x > 58 && x < 108 ? -1 : 9, ...FIELDS.map((f) => gap(f, x, z) - 1), creek.at(x, z) - 4.6 * smooth(99, 92, z)));
  raise(map, plant, { stream: STREAM, level: LEVEL });
  plant.trees((x, z) => (z < 36 ? 0.8 : 0.2), 2);
  plant.cover();
  // 집 안에는 풀이 나지 않는다
  map.props = map.props.filter((p) => p.kind !== "tuft" || !HOUSES.some((h) => gap(h.box, p.x, p.z) < 0.3));
  settle(map);
  hem(map, plant, (x, z) => (z < 34 ? 0.5 : 0));
  return map;
}
/** (x, z)에서 네모까지의 거리. 안이면 0. */
const gap = (b: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));
/** 갈아 놓은 밭의 고랑. */
const plow = (x: number, z: number) => (gap(FIELDS[1], x, z) > 0 ? -3 : Math.sin(z * 3.2) * 0.5 + 0.16);
