// 네버윈터 숲과 선더트리. 배치도는 docs/act1/forest.md의 "두 숲": 남쪽은 살아 있는 숲, 북쪽으로 갈수록 색이 빠지고 재에 묻힌 마을이 나온다.
// 경계 한가운데에 벼락 맞은 천둥나무가 서 있고, 높은 땅은 북동쪽 끝의 탑 언덕 하나뿐이다.
// 마을의 종을 어떻게 했는지에 따라 같은 땅이 네 가지 모습을 띤다 (Mood). 저장에서는 모두 forest와 한자리를 쓴다.

import { fbm, noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap } from "../sim/map";
import { settle } from "./forest-folk";
import { GLADES, HUSKS, raise, SQUARE, THUNDER } from "./forest-places";
import { hem } from "./hem";
import { Planter } from "./plant";
import { curve, dist, inside, lengthOf, nearest, smooth, type Pt } from "./shape";

const W = 240, H = 165, WATER = -0.12, LOW = 0.4;
/** 탑 언덕의 높이. */
export const RISE = 5.4;
/** forest: 처음의 모습, meadow: 종을 울려 풀이 돋은 뒤, grove: 숲이 마을을 덮은 뒤, drift: 재가 남쪽으로 흘러내린 뒤. */
export type Mood = "forest" | "meadow" | "grove" | "drift";

/** 재가 덮은 자리의 테두리. */
const ASH = curve([[-20, 74], [-20, -20], [260, -20], [260, 50], [226, 62], [196, 78], [164, 80], [138, 94], [108, 90], [84, 96], [52, 88], [22, 84]], true, 8);
const HILL = curve([[158, 32], [162, -20], [260, -20], [260, 34], [236, 43], [204, 47], [176, 43]], true, 8);
const RAMP = { line: curve([[166, 61.6], [176, 54.6], [184.6, 43]]), half: 3, steep: 0.62 };
export const STREAM = curve([[250, 71], [218, 80], [190, 92], [156, 106], [124, 112], [92, 108], [62, 104], [32, 122], [-6, 130]]);
export const ROADS: { line: Pt[]; half: number }[] = [
  { line: curve([[112, 172], [108, 146], [118, 122], [116, 104], [96, 80], [84, 60]]), half: 1.9 },
  { line: curve([[-6, 98], [22, 108], [58, 120], [108, 130]]), half: 1.3 },
  { line: curve([[92, 53], [124, 56], [152, 62], [166, 61.4], [176, 54.4], [184.4, 43], [198, 33.6]]), half: 1.6 },
  { line: curve([[118, 124], [150, 122], [186, 104], [214, 92], [246, 84]]), half: 1 },
  { line: curve([[60, 120.6], [54, 134], [45, 141]]), half: 0.9 },
  // 천둥나무, 재꾼의 천막, 병든 골, 은신처로 드는 샛길
  { line: curve([[114, 101.6], [122, 100.4], [131, 101]]), half: 1 },
  { line: curve([[147, 61], [148, 54]]), half: 1.1 },
  { line: curve([[158, 119], [166, 125], [174, 130]]), half: 0.8 },
  { line: curve([[196, 99.6], [204, 108], [213, 114]]), half: 0.7 },
  { line: curve([[70, 60], [56, 63], [47, 60]]), half: 0.9 },
  { line: curve([[66, 50], [56, 48]]), half: 0.9 },
];

const gap = (b: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

export function createForest(mood: Mood = "forest"): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn), near = { d: 0, side: 1, along: 0 };
  const flats = HUSKS.map((h) => h.box);
  const loose = F((x, z) => Math.min(1, ...flats.map((b) => smooth(0.4, 3.4, gap(b, x, z)))));
  const creek = F((x, z) => dist(STREAM, x, z, 14));
  const wet = F((x, z) => 2.1 * (1 + 0.24 * noise2(x * 0.24, z * 0.24, 21)) - creek.at(x, z));
  const road = F((x, z) => Math.min(9, ...ROADS.map((r) => dist(r.line, x, z, 11) - r.half)));
  const edge = F((x, z) => nearest(HILL, x, z, near, 14).d * (inside(HILL, x, z) ? 1 : -1) + 0.7 * noise2(x * 0.3, z * 0.3, 61) + 0.22 * noise2(x * 1.2, z * 1.2, 91));
  const span = lengthOf(RAMP.line);
  const climb = F((x, z) => {
    const n = nearest(RAMP.line, x, z, near, 14);
    return n.d < 14 ? Math.max(0, RISE * smooth(0, 1, (n.along / span) * 0.98 + 0.03) - RAMP.steep * Math.max(0, n.d - RAMP.half)) : 0;
  });
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) return WATER - 0.04 - 0.36 * smooth(0, 1.6, w);
    const calm = loose.at(x, z) * smooth(0, 5, road.at(x, z)) * smooth(0, 4, gap(SQUARE, x, z)), hill = smooth(-3, 3, edge.at(x, z));
    // 숲의 바닥은 느리게 굽이치고, 재가 덮은 데는 바람이 쌓은 둔덕이 진다
    const y = LOW + 0.05 * noise2(x * 0.3, z * 0.3, 51) * loose.at(x, z) + (0.55 * fbm(x * 0.04, z * 0.04, 5) + 0.22) * calm * (1 - hill * 0.6);
    return WATER + (y - WATER) * smooth(0, 2.6, -w) + 0.02 * smooth(0, 0.6, -w) + climb.at(x, z);
  });
  const all = { x0: 140, z0: -1, x1: W + 1, z1: 66 };
  const bench = F((x, z) => RISE - climb.at(x, z));
  const cliffs: Cliff[] = [{ f: edge, bench, rise: F((x, z) => (bench.at(x, z) < 0.12 ? 0 : bench.at(x, z))), reach: 1e6, box: all }];
  // 언덕의 벽 너머로는 걸어 나가지 않는다. 가장자리는 빽빽한 숲이다
  const bounds = F((x, z) => Math.min(x - 4.4, W - 4.4 - x, H - 4.6 - z, z - 4.4) + 0.9 * noise2(x * 0.2, z * 0.2, 11));

  // ---- 재
  const rim = F((x, z) => nearest(ASH, x, z, near, 40).d * (inside(ASH, x, z) ? 1 : -1));
  const ash = F((x, z) => {
    const d = rim.at(x, z) + 5 * noise2(x * 0.06, z * 0.06, 31) + 2 * noise2(x * 0.2, z * 0.2, 32), under = smooth(9, 4, Math.hypot(x - THUNDER.x + 3, z - THUNDER.z));
    if (mood === "drift") return smooth(-4, 7, d + 38 + 6 * noise2(x * 0.05, 3, 33));
    if (mood === "meadow") return smooth(0.02, 0.5, noise2(x * 0.09, z * 0.09, 34) - 0.1) * smooth(0, 16, d) * 0.62;
    if (mood === "grove") return smooth(6, 30, d) * smooth(-0.1, 0.4, noise2(x * 0.08, z * 0.08, 35)) * 0.5;
    // 천둥나무의 뿌리가 닿는 데까지는 넘어오지 못한다
    // 병든 골은 물이 막힌 뒤로 재가 스며든 자리가 얼룩진다
    const sick = 0.7 * smooth(15, 6, Math.hypot(x - 175, z - 131)) * smooth(-0.35, 0.25, noise2(x * 0.16, z * 0.16, 36));
    return Math.max(sick, smooth(-5, 7, d) * (1 - 0.85 * under * smooth(142, 134, x)));
  });

  // ---- 바닥 그림
  const path = F((x, z) => {
    let yard = -3;
    for (const [cx, cz, rx, rz] of [[SQUARE.x0 + 14, 53, 17, 8.4], [148, 48, 11, 7], [44, 140, 4.6, 3.4], [131, 101.6, 5, 3], [213, 114.6, 3, 2.2], [208, 30, 12, 5]]) yard = Math.max(yard, (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz) + 1.1 * noise2(x * 0.22, z * 0.22, 83));
    for (const h of HUSKS) yard = Math.max(yard, 1.6 - Math.hypot(x - h.door, (z - h.box.z1 - 0.8) * 0.8) + 0.3 * noise2(x * 0.6, z * 0.6, 84));
    // 파헤친 자리
    return Math.max(-3, yard, 0.4 * noise2(x * 0.26, z * 0.26, 82) - road.at(x, z));
  });
  const open = (x: number, z: number) => Math.min(...GLADES.map(([gx, gz, r]) => Math.hypot(x - gx, z - gz) - r));
  const forest = F((x, z) => {
    const side = Math.min(x, W - x, z, H - z), n = noise2(x * 0.08, z * 0.08, 25), town = mood === "grove" ? 1 : smooth(1, 12, gap({ x0: 28, z0: 20, x1: 126, z1: 72 }, x, z));
    const room = smooth(1.2, 4.6, road.at(x, z)) * smooth(-1, 3, open(x, z)) * smooth(1.4, 4, Math.min(...flats.map((b) => gap(b, x, z)))) * smooth(0, 2, gap(SQUARE, x, z));
    return Math.max(0, Math.min(1, 0.5 + 0.5 * smooth(18, 5, side) + 0.42 * n - 0.4 * (1 - town))) * room;
  });
  const map: GameMap = {
    id: mood, name: "네버윈터 숲", site: "forest", mark: "forest_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "wood",
    props: [], spawn: { x: 111, z: 157 }, ambient: [], lamps: [], houses: HUSKS.map((h) => ({ name: h.name, ...h.box })),
    paint: { path, road: Field.constant(W, H, 9), forest, rock: Field.constant(W, H, 0), ash, dusty: mood === "forest" || mood === "drift", flow: { along: F((x, z) => nearest(STREAM, x, z, near).along), across: F((x, z) => ((n) => n.d * n.side)(nearest(STREAM, x, z, near))) }, scorch: [], floors: [] },
    view: { x0: 12, x1: W - 12, z0: 12, z1: H - 10 },
  };
  const plant = new Planter(map, (x, z) => Math.min(road.at(x, z) - 0.7, -path.at(x, z) - 0.3, open(x, z), gap(SQUARE, x, z) - 0.8, Math.min(...HUSKS.map((h) => Math.min(gap(h.box, x, z) - 1.4, x > h.box.x0 - 1 && x < h.box.x1 + 1 && z > h.box.z1 ? z - h.box.z1 - 5 : 9)))));
  raise(map, plant, mood);
  plant.trees((x, z) => 0.3 + smooth(120, 160, z) * 0.3, 2);
  plant.cover();
  map.props = map.props.filter((p) => p.kind !== "tuft" || !HUSKS.some((h) => gap(h.box, p.x, p.z) < 0.3));
  settle(map, mood);
  hem(map, plant);
  return map;
}
