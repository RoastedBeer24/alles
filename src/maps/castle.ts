// 크래그모 성: 땅이 꺼져 두 동강 난 폐허. 배치도는 docs/act1/castle.md의 "갈라진 성".
// 높은 대지(남쪽은 왕, 북쪽은 심부름꾼)를 깊은 틈이 가른다. 틈의 바닥은 바깥의 낮은 숲과 높이가 같고, 동쪽으로 물이 흘러 나간다.
// 대지의 가장자리와 틈의 벽은 한 선이다: 대지의 안쪽이면서 틈의 바깥인 곳이 높다.

import { fbm, noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap } from "../sim/map";
import { garrison } from "./castle-folk";
import { BRIDGE, FALLEN, PAVED, raise, ROOMS } from "./castle-places";
import { hem } from "./hem";
import { Planter } from "./plant";
import { curve, dist, inside, lengthOf, nearest, smooth, type Pt } from "./shape";

const W = 150, H = 110, WATER = -0.12;
/** 대지와 틈 바닥의 높이. */
export const TOP = 3.6, PIT = 0.16;

const PLATEAU = curve([[20, 62], [20, 28], [44, 11], [84, 7], [118, 9], [136, 26], [137, 62], [126, 84], [94, 94], [60, 95.4], [34, 90], [22, 78]], true, 8);
export const RIFT = curve([[8, 31], [28, 35.5], [48, 40], [70, 43], [92, 46], [116, 52.4], [134, 60], [152, 68]]);
const STREAM = curve([[30, 37], [48, 40.6], [70, 43.6], [92, 47], [116, 53.4], [134, 61.4], [152, 69]]);
/** 숲길. 정문의 비탈로 이어지는 것이 첫째다. */
const ROADS = [
  curve([[-4, 104], [20, 104], [44, 104.4], [54, 103], [58.4, 98], [59, 88], [60, 66], [62, 52]]),
  curve([[62, 35], [64, 30], [78, 33], [100, 34], [108, 32]]),
  curve([[60, 76], [88, 78], [103, 77], [106, 71]]),
  curve([[52, 103.6], [80, 103], [110, 100], [132, 92], [142, 80], [143, 70]]),
  curve([[30, 104], [16, 92], [11, 76], [10, 62], [14, 53]]),
  // 황야에서 올라오는 전쟁길
  curve([[10.4, 66], [6, 61], [-4, 58]]),
];
/** 비탈: 낮은 숲에서 대지로 오르는 길. 대지 쪽 끝에서 TOP에 닿는다. */
const RAMPS: { line: Pt[]; half: number; steep: number }[] = [
  { line: curve([[48, 104], [54, 103], [58.2, 99], [59, 93.4]]), half: 2.8, steep: 0.95 },
  // 무너진 서쪽 성벽의 돌더미
  { line: curve([[8.4, 54], [14, 52.4], [21.4, 51]]), half: 2.2, steep: 0.8 },
];

/** 틈의 반폭. 다리 곁은 좁고, 북쪽 벽에 감옥이 드러난 데는 북쪽으로 파였다. */
const riftHalf = (x: number, north: boolean) => 6.2 - 1.3 * Math.exp(-(((x - 62) / 7) ** 2)) + (north ? 3 * smooth(77, 80, x) * smooth(101, 98, x) : 0) + 1.6 * smooth(126, 142, x);

export function createCastle(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 };

  const land = F((x, z) => nearest(PLATEAU, x, z, near).d * (inside(PLATEAU, x, z) ? 1 : -1));
  const rift = F((x, z) => {
    const n = nearest(RIFT, x, z, near);
    return riftHalf(x, n.side > 0) - n.d;
  });
  // 높은 쪽이 양수. 곧은 데가 없게 흔든다
  const edge = F((x, z) => Math.min(land.at(x, z), -rift.at(x, z)) + 0.42 * noise2(x * 0.42, z * 0.42, 61) + 0.16 * noise2(x * 1.2, z * 1.2, 91));

  const lens = RAMPS.map((r) => lengthOf(r.line));
  const wet = F((x, z) => 1.25 * (1 + 0.2 * noise2(x * 0.3, z * 0.3, 21)) * smooth(29, 36, x) - dist(STREAM, x, z));
  /** 낮은 쪽의 땅: 숲과 틈의 바닥, 거기서 솟는 비탈. */
  const base = F((x, z) => {
    const w = wet.at(x, z), pit = smooth(-3, 1.5, rift.at(x, z)) * smooth(-6, 0, land.at(x, z));
    if (w > 0) return WATER - 0.04 - 0.3 * smooth(0, 1.3, w);
    const calm = 1 - smooth(1.6, 7, Math.min(...ROADS.map((r) => dist(r, x, z, 9))));
    let y = 0.36 + Math.max(0, fbm(x * 0.03, z * 0.03, 5) + 0.1) * 1.5 * (1 - 0.85 * calm);
    // 틈의 서쪽 끝은 무너져 내린 돌로 막혀 간다
    y += (PIT + 0.07 * noise2(x * 0.4, z * 0.4, 52) + 2.4 * smooth(40, 27, x) - y) * pit;
    RAMPS.forEach((r, k) => {
      const n = nearest(r.line, x, z, near, 12);
      if (n.d < 12) y = Math.max(y, TOP * smooth(0, 1, (n.along / lens[k]) * 0.94 + 0.03) - r.steep * Math.max(0, n.d - r.half));
    });
    return WATER + (y - WATER) * smooth(0, 1.6, -w) + 0.02 * smooth(0, 0.6, -w);
  });
  // 대지의 윗면은 고르다. 마당은 거의 평평하고 구석만 조금 굽이친다
  const crown = (x: number, z: number) => TOP + 0.05 * noise2(x * 0.3, z * 0.3, 51) + 0.1 * noise2(x * 0.09, z * 0.09, 52);
  const bench = F((x, z) => Math.max(0, crown(x, z) - base.at(x, z)));
  const cliffs: Cliff[] = [{ f: edge, bench, rise: F((x, z) => (bench.at(x, z) < 0.09 ? 0 : bench.at(x, z))), reach: 1e6, box: { x0: -1, z0: -1, x1: W + 1, z1: H + 1 } }];

  // ---- 갈 수 있는 곳: 대지 위, 틈의 바닥, 남쪽의 숲. 북쪽과 서북쪽의 숲에는 들어가지 못한다
  const bounds = F((x, z) => {
    const wood = Math.min(x - 6, W - 6 - x, H - 4.6 - z, z - 47.6 - 10 * smooth(70, 136, x)) + 1.1 * noise2(x * 0.2, z * 0.2, 11);
    return Math.max(edge.at(x, z), wood, Math.min(rift.at(x, z) + 0.4, x - 35, W - 6 - x));
  });

  // ---- 바닥 그림
  const road = F((x, z) => Math.min(...ROADS.map((r) => dist(r, x, z, 9))));
  const path = F((x, z) => {
    const r = road.at(x, z), up = land.at(x, z) > 0;
    let yard = -3;
    for (const [cx, cz, rx, rz] of [[60, 72, 13, 12], [84, 33, 23, 4.6], [84, 83, 9, 4], [38, 79, 6, 4], [142, 75, 4, 3]]) yard = Math.max(yard, (1 - Math.hypot((x - cx) / rx, (z - cz) / rz)) * Math.min(rx, rz) + 1.2 * noise2(x * 0.22, z * 0.22, 83));
    return Math.max(-3, yard, (up ? 1.7 : 1.35) + 0.35 * noise2(x * 0.3, z * 0.3, 82) - r);
  });
  const forest = F((x, z) => {
    const l = land.at(x, z), n = noise2(x * 0.09, z * 0.09, 25);
    if (l > -0.5) return Math.max(0, 0.16 + 0.4 * n) * smooth(4, 7, road.at(x, z));
    return rift.at(x, z) > -1 && x < 138 ? 0 : Math.max(0, Math.min(1, 0.85 + 0.4 * n)) * smooth(2.4, 6, road.at(x, z)) * smooth(-0.5, -3.5, l);
  });
  /** 다리가 닿는 벼랑 끝에는 돌을 깔아 풀이 자라지 않는다. */
  const sill = (x: number, z: number) => Math.max(smooth(3, 1.6, Math.abs(x - BRIDGE.x)) * smooth(3, 1, Math.min(Math.abs(z - BRIDGE.z0 - 1), Math.abs(z - BRIDGE.z1 + 1))), smooth(3, 1.6, Math.abs(x - FALLEN.x)) * smooth(4, 2, Math.min(Math.abs(z - FALLEN.z0 - 1), Math.abs(z - FALLEN.z1 + 1))));
  const rock = F((x, z) => Math.max(sill(x, z), 0.95 * smooth(-0.6, 0.8, rift.at(x, z)) * smooth(-7, -1, land.at(x, z))));

  const map: GameMap = {
    id: "castle", name: "크래그모 성", mark: "castle_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "eve",
    props: [], spawn: { x: 15, z: 104 }, ambient: [], lamps: [],
    paint: { path, road: Field.constant(W, H, 9), forest, rock, flow: { along: F((x, z) => nearest(STREAM, x, z, near).along), across: F((x, z) => ((n) => n.d * n.side)(nearest(STREAM, x, z, near))) }, scorch: [{ x: 60, z: 74, r: 1.6 }], floors: [...ROOMS, ...PAVED] },
    view: { x0: 13, x1: W - 10, z0: 12, z1: H - 9 },
  };
  // 길과 성 안, 틈 바닥에는 숲이 자라지 않는다
  const built = (x: number, z: number) => ROOMS.some((r) => x > r.x0 - 1.4 && x < r.x1 + 1.4 && z > r.z0 - 1.4 && z < r.z1 + 1.8);
  const plant = new Planter(map, (x, z) => (built(x, z) || (rift.at(x, z) > -1 && land.at(x, z) > -1) ? -1 : Math.min(road.at(x, z) - 2.6, land.at(x, z) > 0 ? -path.at(x, z) - 0.4 : 9)));
  raise(map, plant);
  const wild = (x: number, z: number) => (land.at(x, z) > -1.5 ? 0 : 0.7);
  plant.trees(wild, 2.1);
  plant.cover();
  // 성 안에는 나무가 드물다: 벽을 뚫고 자란 몇 그루만 남긴다
  map.props = map.props.filter((p, i) => !["pine", "broadleaf", "autumn"].includes(p.kind) || land.at(p.x, p.z) < -0.4 || (i % 3 === 0 && land.at(p.x, p.z) < 6 && p.z < 60));
  // 마루와 포석에는 풀이 드물다
  const laid = (x: number, z: number, worn: boolean) => map.paint.floors!.some((r) => !!r.worn === worn && x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  map.props = map.props.filter((p, i) => p.kind !== "tuft" || !(laid(p.x, p.z, false) ? i % 13 : laid(p.x, p.z, true) ? i % 3 : 0));
  garrison(map);
  hem(map, plant, () => 0.42);
  return map;
}
