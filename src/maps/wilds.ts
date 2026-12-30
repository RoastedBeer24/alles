// 트라이보어 길 외곽. 1막의 첫 지역 (360×225칸). 자리는 docs/act1/plans.js의 배치도를 따르고, 내용은 docs/act1/first-region.md에 있다.
// 호수를 끼고 길이 한 바퀴 돌고, 북쪽에는 크래그모 소굴이 든 높은 절벽이 서 있다.
// 습격 현장과 마찬가지로 곡선으로 지형을 정한다. 넓으므로 먼 선은 재지 않고 (nearest의 far), 암벽의 값은 그 둘레에만 적는다.

import { fbm, noise2, rand } from "pixelfx";
import { Field } from "../sim/field";
import { heightAt, touches, type Cliff, type GameMap } from "../sim/map";
import { hem } from "./hem";
import { Planter } from "./plant";
import { settle } from "./wilds-folk";
import { dress, type Span } from "./wilds-places";
import { boxOf, curve, dist, lengthOf, nearest, signedDist, smooth, type Pt } from "./shape";

export const W = 360, H = 225;
const WATER = -0.12;

// ---- 지형을 정하는 선들 (x는 동쪽, z는 남쪽)

/** 큰길: 서쪽 끝에서 습격 현장, 사당, 다리, 여관, 검문소를 지나 판달린으로 간다. */
export const ROAD = curve([[-6, 186], [24, 180], [51, 174], [87, 168], [138, 183], [204, 192], [240, 181], [264, 171], [288, 152], [306, 138], [333, 123], [366, 120]]);
/** 오솔길들. 첫째가 북쪽 숲길로, 소굴 앞을 지나 여관까지 이어진다. */
export const TRAILS = [
  curve([[87, 168], [81, 151], [78, 135], [78, 116], [79, 99], [80.5, 84], [87, 71], [101, 63], [120, 56.5], [138, 55], [158, 58], [174, 62], [190, 62], [206, 60], [222, 60], [242, 62], [262, 65], [278, 73], [290, 86], [298, 108], [311, 119], [316, 132]]),
  curve([[222, 60], [227, 55], [229, 49]]),
  curve([[78, 135], [60, 126], [48, 117], [38, 106], [33, 95]]),
  curve([[78, 135], [92, 133], [106, 129], [116, 126]]),
  curve([[118, 178], [122, 170], [121, 160]]),
  curve([[204, 192], [208, 177], [214, 164], [222, 153], [226, 144.4], [227.7, 139]]),
  curve([[214, 164], [203, 158], [195, 152], [193, 146]]),
  curve([[290, 86], [302, 81], [314, 80], [330, 76]]),
  curve([[330, 76], [337, 64], [338, 50], [334, 38], [326, 28], [314, 22], [300, 19], [282, 17], [264, 17], [250, 19], [239, 21]]),
  curve([[278, 160], [288, 168], [300, 177], [320, 180]]),
  // 수문을 건너 돌무더기 길표를 지나는 길
  curve([[232.2, 130.1], [236, 123], [246, 114], [258, 109], [272, 106], [286, 101], [296, 103]]),
  curve([[330, 76], [327, 70], [322, 64]]),
  // 방앗간과 밀밭
  curve([[252, 176.5], [257, 183], [260, 190], [254, 197], [247, 201], [247.4, 214]]),
  curve([[128, 56], [122, 48], [116, 39]]),
  // 남쪽 고개 너머 황야로 가는 몰이꾼의 길
  curve([[300, 177], [295.6, 188], [300.4, 200], [299, 212], [300, 230]]),
];
/** 물길: 소굴에서 나와 호수로 드는 시내와, 수문을 지나 남쪽으로 나가는 강. w는 반폭. */
export const RIVERS: { line: Pt[]; w: number }[] = [
  { line: curve([[200.4, 48.6], [199, 53], [194, 59], [185, 68], [179, 78], [177, 92]]), w: 1.9 },
  { line: curve([[212, 122], [222, 130], [240, 140], [258, 152], [268, 166], [276, 183], [282, 206], [286, 236]]), w: 3.6 },
];
export const LAKE = { x: 177, z: 111, rx: 61, rz: 34 };
export const ISLE = { x: 183, z: 107, rx: 16, rz: 10 };
/** 물이 빠지면 드러나는, 나루에서 섬으로 가는 돌길. */
export const CAUSEWAY = curve([[193, 146], [192, 138], [188.6, 130], [189.4, 123], [186, 116]]);
/** 물이 빠진 뒤의 수면. */
const EBB = -0.62;
/** 길 a가 물길 b를 건너는 자리와 그때의 방향. */
function crossing(a: Pt[], b: Pt[], half: number, wide: number): Span {
  let best = 1e9, i = 0;
  a.forEach(([x, z], k) => {
    const d = dist(b, x, z);
    if (d < best) (best = d), (i = k);
  });
  const [x0, z0] = a[Math.max(0, i - 1)], [x1, z1] = a[Math.min(a.length - 1, i + 1)];
  return { x: a[i][0], z: a[i][1], half, yaw: Math.atan2(z0 - z1, x1 - x0), wide };
}
export const BRIDGES = [crossing(TRAILS[0], RIVERS[0].line, 4, 1.35), crossing(ROAD, RIVERS[1].line, 6, 1.35)];
/** 나루의 널판. 깊은 물 위로 뻗는다. */
const PIER: Span = { x: 193, z: 144, half: 3, yaw: Math.PI / 2, wide: 0.7 };
/** 수문. 위로 건너다닐 수 있다. */
export const SLUICE: Span = { x: 229.9, z: 134.6, half: 4.5, yaw: Math.atan2(-4.6, -2.4), wide: 0.62 };

/**
 * 암벽들. 선의 왼쪽(동쪽으로 가는 선이면 북쪽)이 높다. top이 있으면 그 너머가 그 높이의 고원으로 이어지고,
 * 없으면 reach만큼 물러난 곳에서 바탕 높이로 돌아간다. taper는 양 끝에서 벽이 낮아지며 땅에 묻히는 길이.
 */
const CRAGS: { line: Pt[]; peak: number; reach: number; taper: [number, number]; top?: boolean }[] = [
  // 북쪽의 큰 절벽. 서쪽 끝은 맵의 북쪽 끝까지 꺾여 올라가고, 동쪽 끝은 파수탑 비탈에 묻힌다.
  { line: curve([[171, -6], [170, 12], [170, 28], [175, 41], [187, 47], [203, 45.5], [217, 46.5], [229, 44.5], [244, 45.5], [262, 43.5], [281, 45], [299, 41], [317, 33]]), peak: 5.2, reach: 9, taper: [0, 16], top: true },
  // 늑대 골의 벽
  { line: curve([[6, 83], [16, 84.5], [28, 87.5], [40, 87], [52, 83], [66, 78]]), peak: 3.4, reach: 10, taper: [6, 9], top: true },
  // 검문소 북쪽의 벽. 길을 좁힌다.
  { line: curve([[320, 99], [332, 101.5], [346, 100], [366, 103]]), peak: 3.0, reach: 9, taper: [7, 0], top: true },
  // 망보는 바위. 뒤쪽 비탈로 오른다.
  { line: curve([[84.5, 82.5], [87.5, 85.5], [92, 86.4], [96.6, 85], [99, 81.5]]), peak: 2.7, reach: 6, taper: [3, 3] },
  // 야영지를 가리는 둔덕 둘
  { line: curve([[109, 153], [114, 151], [120, 151.6], [127, 150.4], [132, 152.4]]), peak: 1.7, reach: 5, taper: [3, 3] },
  { line: curve([[130, 162.6], [134, 165.8], [139, 166], [143.5, 163.4]]), peak: 1.4, reach: 4, taper: [2.4, 2.4] },
  // 숲 여기저기의 바위 턱
  { line: curve([[20, 139], [27, 141], [35, 140], [42, 142]]), peak: 2.1, reach: 6, taper: [3.4, 3.4] },
  { line: curve([[98, 110], [105, 112], [111, 110.6]]), peak: 1.7, reach: 5, taper: [3, 3] },
  { line: curve([[108, 31], [116, 28.6], [126, 30], [136, 28], [147, 30]]), peak: 2.4, reach: 7, taper: [4, 4] },
  { line: curve([[60, 52], [70, 55], [80, 53], [88, 55]]), peak: 2.3, reach: 7, taper: [4, 4] },
  { line: curve([[252, 98], [260, 96], [270, 98], [280, 96.4]]), peak: 2.0, reach: 6, taper: [3.6, 3.6] },
  { line: curve([[318, 52], [325, 54.4], [331, 53]]), peak: 1.6, reach: 5, taper: [2.8, 2.8] },
  { line: curve([[322, 163], [331, 165], [341, 163], [350, 165]]), peak: 2.2, reach: 6.5, taper: [3.8, 3.8] },
  { line: curve([[160, 205], [170, 207], [180, 205], [190, 206.6]]), peak: 1.6, reach: 5, taper: [3.4, 3.4] },
  { line: curve([[246, 124], [254, 126], [263, 124]]), peak: 1.6, reach: 5, taper: [3, 3] },
];

/** 숲: [x, z, 반지름 둘, 짙기]. */
const WOODS = [[66, 82, 46, 38, 1], [124, 22, 58, 22, 1], [26, 136, 32, 21, 0.9], [262, 88, 28, 16, 0.8], [336, 60, 28, 24, 0.85], [326, 196, 42, 26, 0.9], [100, 214, 88, 12, 0.85], [38, 28, 46, 27, 1], [240, 8, 66, 9, 0.85], [238, 114, 13, 11, 0.6], [340, 158, 22, 12, 0.75], [349, 136, 13, 9, 1], [348, 108, 13, 6, 0.9], [150, 150, 16, 9, 0.5], [216, 206, 15, 8, 0.6], [62, 158, 16, 7, 0.7], [160, 72, 12, 6, 0.5]];
/** 비워 두는 자리: 사람이 살거나 일이 벌어지는 곳. [x, z, 반지름]. */
export const GLADES: [number, number, number][] = [
  [50, 175, 9], [77, 142, 7], [117, 125, 5], [92, 80, 5], [134, 183, 7], [121, 157, 7.5], [33, 93, 7], [140, 50, 11], [259, 188, 13], [226.4, 142, 5], [183, 107, 8], [302, 136, 13], [336, 121, 9], [322, 61, 8],
  [314, 21, 8], [229, 50, 7], [201, 51, 5], [237, 20, 6], [24, 196, 4], [50, 128, 5], [116, 36, 7], [246, 207, 12], [322, 178, 7.5], [268, 108, 5], [172, 62, 4],
];

/** 발에 밟혀 흙이 드러난 마당: [x, z, 반지름 둘]. */
const YARDS = [[302, 137.4, 10, 3.6], [260, 187.4, 7.4, 3], [140, 51.5, 8, 6], [336.5, 119, 5, 3.6], [121.6, 157.6, 3.2, 2.4], [134, 182.4, 3.4, 2.2], [314, 23.8, 3.6, 2.2], [322, 180, 4, 2], [229.4, 50.4, 4, 2.4], [193, 147.6, 2, 1.6], [322, 61, 2.6, 2]];

/** 호수의 물가까지의 거리쯤 되는 값 (안쪽이 양수). 섬은 뺀다. */
function lakeIn(x: number, z: number): number {
  const wob = 0.09 * noise2(x * 0.05, z * 0.05, 21) + 0.04 * noise2(x * 0.16, z * 0.16, 22);
  const a = (1 - Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + wob) * 38;
  const b = (Math.hypot((x - ISLE.x) / ISLE.rx, (z - ISLE.z) / ISLE.rz) - 1 + wob) * 12;
  return Math.min(a, b);
}

/** low면 수문을 연 뒤의 모습이다: 수면이 내려가고 호수 바닥과 섬으로 가는 돌길이 드러난다. */
export function createWilds(low = false): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 };

  // ---- 물: 가장 가까운 물가까지의 거리 (물속이 양수)
  const wet = F((x, z) => {
    let v = Math.abs(x - LAKE.x) < LAKE.rx + 24 && Math.abs(z - LAKE.z) < LAKE.rz + 24 ? lakeIn(x, z) : -9;
    for (const r of RIVERS) {
      const n = nearest(r.line, x, z, near, 14);
      if (n.d < 14) v = Math.max(v, r.w * (1 + 0.16 * noise2(n.along * 0.22, 0, 9)) - n.d);
    }
    return Math.max(-9, v);
  });

  // ---- 암벽
  const lens = CRAGS.map((c) => lengthOf(c.line));
  const cliffs: Cliff[] = CRAGS.map(({ line, peak, reach, taper }, k) => {
    const box = boxOf(line, reach + 0.6), G = (fn: (x: number, z: number) => number) => Field.over(box, fn);
    const tall = (x: number, z: number) => peak * (1 + 0.12 * noise2(x * 0.16, z * 0.16, 30 + k));
    const ends = (along: number) => (taper[0] ? smooth(0, taper[0], along) : 1) * (taper[1] ? smooth(0, taper[1], lens[k] - along) : 1);
    return {
      f: G((x, z) => signedDist(line, x, z).f + 0.34 * noise2(x * 0.5, z * 0.5, 60 + k) + 0.14 * noise2(x * 1.25, z * 1.25, 90 + k)),
      rise: G((x, z) => tall(x, z) * ends(nearest(line, x, z, near).along) - 0.06),
      bench: G((x, z) => tall(x, z) * ends(nearest(line, x, z, near).along)),
      reach,
      box,
    };
  });

  const tops = CRAGS.map((c, k) => ({ ...c, k, box: boxOf(c.line, k ? 16 : 24) }));
  /** 고원: 절벽 너머가 바탕 높이로 돌아가지 않고 그 높이로 이어진다. */
  const plateau = (x: number, z: number) => {
    let y = 0;
    for (const c of tops) {
      const k = c.k;
      if (!c.top || z > c.box.z1) continue;
      if (k === 0) {
        // 큰 절벽 위의 고원. 동쪽 끝에서는 파수탑 비탈이 남쪽으로 길게 내려온다.
        const east = smooth(296, 322, x), s = signedDist(c.line, x, z).f;
        const up = smooth(0, c.reach, s), slope = smooth(64, 26, z + 3 * noise2(x * 0.05, z * 0.05, 14)) * smooth(362, 340, x);
        y = Math.max(y, c.peak * (up * (1 - east) + slope * east));
      } else {
        if (x < c.box.x0 || x > c.box.x1) continue;
        const s = signedDist(c.line, x, z);
        if (s.f <= 0 || s.f > 60) continue;
        // 끝은 넓고 고르지 않은 비탈로 풀어진다
        s.along += 5 * noise2(x * 0.07, z * 0.07, 15) + 0.22 * s.f * (s.along > lens[k] / 2 ? 1 : -1);
        const ends = (c.taper[0] ? smooth(0, c.taper[0] + 13, s.along) * smooth(24, 0, s.along <= 0 ? s.beyond : 0) : 1) * (c.taper[1] ? smooth(0, c.taper[1] + 13, lens[k] - s.along) * smooth(24, 0, s.along > 0 ? s.beyond : 0) : 1);
        // 물러날수록 천천히 낮아진다
        y = Math.max(y, c.peak * smooth(0, c.reach, s.f) * smooth(k === 1 ? 46 : 24, 12, s.f) * ends);
      }
    }
    return y;
  };
  const inGlade = (x: number, z: number) => {
    let g = 0;
    for (const [gx, gz, r] of GLADES) if (Math.abs(x - gx) < r + 4 && Math.abs(z - gz) < r + 4) g = Math.max(g, 1 - smooth(r - 1, r + 4, Math.hypot(x - gx, z - gz) + 2.6 * noise2(x * 0.16, z * 0.16, 26)));
    return g;
  };
  const glade = F(inGlade);
  const road = F((x, z) => dist(ROAD, x, z, 9));
  const trail = F((x, z) => {
    let d = 6;
    for (const t of TRAILS) d = nearest(t, x, z, near, d).d;
    return d;
  });

  // ---- 높이: 골짜기의 굽이침과 둔덕 위에 고원을 얹고, 물가로 갈수록 낮춘다
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) {
      if (!low) return WATER - 0.62 * smooth(0, 4.5, w) - 0.04;
      // 남쪽으로 나가는 강에는 물이 남는다. 호수는 바닥이 완만하게 드러나고, 돌길은 등성이가 된다
      const river = Math.max(0, RIVERS[1].w - nearest(RIVERS[1].line, x, z, near, 8).d);
      return WATER - 0.04 - Math.max(0.66 * smooth(1, 10.5, w) * smooth(0.9, 3, dist(CAUSEWAY, x, z, 4)), 0.95 * smooth(0, 3.4, river) * smooth(136, 142, z));
    }
    // 길과 빈터는 고르고, 그 사이의 숲은 울퉁불퉁하다
    const calm = Math.max(glade.at(x, z), 1 - smooth(1.5, 9, road.at(x, z)), 0.7 * (1 - smooth(1, 6, trail.at(x, z))));
    const roll = Math.max(0, fbm(x * 0.022, z * 0.022, 5) + 0.12) * 3.4 * (1 - 0.8 * calm);
    const land = 0.42 + roll + 0.1 * (1 - calm) * noise2(x * 0.23, z * 0.23, 6) + plateau(x, z);
    return WATER + (land - WATER) * smooth(0, 5, -w) + 0.03 * smooth(0, 1, -w);
  });

  // ---- 걸어 다닐 수 있는 범위. 가장자리는 빽빽한 숲이고, 깊은 물에는 들어가지 못한다.
  const bounds = F((x, z) => {
    const edge = Math.min(x - 7, W - 5 - x, z - 5, H - 9 - z) + 1.4 * noise2(x * 0.2, z * 0.2, 11);
    let deep = low ? Math.max(9.5 - wet.at(x, z), 2.4 - dist(CAUSEWAY, x, z, 5)) : 2.6 - wet.at(x, z);
    for (const b of [...BRIDGES, SLUICE, PIER]) {
      const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw), u = dx * c - dz * s, v = dx * s + dz * c;
      deep = Math.max(deep, Math.min(b.half + (b === PIER ? 0 : 1) - Math.abs(u), b.wide + 0.3 - Math.abs(v)));
    }
    return Math.min(edge, deep);
  });

  // ---- 바닥 그림을 정하는 값
  const path = F((x, z) => {
    const r = road.at(x, z), t = trail.at(x, z);
    let yard = -3;
    for (const [yx, yz, rx, rz] of YARDS) if (Math.abs(x - yx) < rx + 3 && Math.abs(z - yz) < rz + 3) yard = Math.max(yard, (1 - Math.hypot((x - yx) / rx, (z - yz) / rz)) * Math.min(rx, rz) + 0.7 * noise2(x * 0.35, z * 0.35, 83));
    // 물이 빠진 바닥은 진흙이다
    if (low) yard = Math.max(yard, Math.min(2, wet.at(x, z) * 0.8 - 0.3 + 0.4 * noise2(x * 0.4, z * 0.4, 84)));
    if (r > 3 && t > 2 && yard <= -3) return Math.max(-3, -Math.min(r - 1.4, t - 0.6));
    return Math.max(yard, 1.42 + 0.24 * noise2(x * 0.3, z * 0.3, 82) - r, 0.56 + 0.16 * noise2(x * 0.5, z * 0.5, 81) - t);
  });
  const forest = F((x, z) => {
    let f = 0;
    for (const [wx, wz, rx, rz, d] of WOODS) if (Math.abs(x - wx) < rx * 1.3 && Math.abs(z - wz) < rz * 1.3) f = Math.max(f, d * (1 - smooth(0.72, 1.12, Math.hypot((x - wx) / rx, (z - wz) / rz) + 0.34 * noise2(x * 0.07, z * 0.07, 25) + 0.14 * noise2(x * 0.2, z * 0.2, 27))));
    f *= 1 - glade.at(x, z);
    const edge = Math.min(x - 7, W - 5 - x, z - 5, H - 9 - z);
    return Math.max(0, Math.min(1, Math.max(f, 1 - (edge + 1.4) / 4)));
  });
  const flow = {
    along: F((x, z) => {
      let d = 16, a = x * 0.5;
      for (const r of RIVERS) {
        const n = nearest(r.line, x, z, near, d);
        if (n.d < d) (d = n.d), (a = n.along);
      }
      return a;
    }),
    across: F((x, z) => {
      let d = 16, a = z;
      for (const r of RIVERS) {
        const n = nearest(r.line, x, z, near, d);
        if (n.d < d) (d = n.d), (a = n.d * n.side);
      }
      return a;
    }),
  };

  const map: GameMap = {
    id: low ? "low" : "wilds",
    name: "트라이보어 길 외곽",
    site: "wilds",
    rev: 1,
    mark: "wilds",
    ...(low ? { dry: true } : { shift: [{ flag: "sluice_open", gate: 0 }] }),
    w: W, h: H, base, cliffs, bounds,
    waterLevel: low ? EBB : WATER,
    props: [],
    spawn: { x: 52, z: 176.5 },
    ambient: [],
    paint: { path, road, forest, rock: Field.constant(W, H, 0), flow, scorch: [] },
    view: { x0: 14, x1: W - 12, z0: 10, z1: H - 13 },
  };
  // 길, 빈터, 시작하는 자리의 앞은 비워 둔다
  const plant = new Planter(map, (x, z) => Math.min(road.at(x, z) - 2.6, trail.at(x, z) - 1.6, 0.5 - glade.at(x, z)));
  dress(map, plant, BRIDGES, SLUICE, low);
  plant.trees((x, z) => smooth(1.5, 5, heightAt(map, x, z)) * 0.8 + smooth(70, 30, z) * 0.4, 2.05);
  plant.scree(CRAGS.map((c) => c.line));
  plant.cover();
  // 좁은 시내는 부들이 물길을 메우지 않게 솎는다
  const creek = RIVERS[0].line;
  map.props = map.props.filter((p, i) => p.kind !== "reed" || rand(i, 3, 41) < 0.4 || dist(creek, p.x, p.z, 4) >= 4);
  // 수문을 열면 이 문으로 저절로 옮긴다. 걸어서 나가는 문은 아직 없다 (소굴과 판달린은 다음 맵이다)
  if (!low) map.gates = [{ x: 227.4, z: 139.8, r: 0, to: "low", at: { x: 227.4, z: 139.8, yaw: 0 }, label: "호수의 물이 빠진다", stay: true }];
  settle(map, low);
  // 습격자들이 상단의 뒤를 끊으려고 길에 넘긴 나무들
  for (const [x, z, v, t] of [[11.4, 182.6, 0, 1.4], [11, 185.6, 1, 1.75], [8.4, 184, 0, 1.2], [6.4, 183, 1, 1.7], [5.8, 186, 0, 1.35]] as const) plant.put("windfall", x, z, v, false, true, t);
  // 그 둘레에 서 있던 나무는 그루터기만 남았다. 번호가 밀리지 않게 제자리에서 바꾼다
  map.props.forEach((p, i) => {
    if (!["pine", "broadleaf", "autumn"].includes(p.kind) || p.x < 7 || p.x > 20 || p.z < 180 || p.z > 192) return;
    const cut = plant.put("stump", p.x, p.z, 0, false, true, rand(i, 5, 43) * 6);
    if (cut) map.props.pop(), (map.props[i] = cut);
  });
  hem(map, plant);
  // 숲지기의 옛 쉼터: 북서쪽 깊은 숲. 나중에 더한 것이라 번호가 밀리지 않게 맨 뒤에 놓는다
  for (const [kind, x, z, t] of [["tent", 21, 54.8, 0.1], ["bedroll", 23.4, 56.4, 1.3], ["bedroll", 18.4, 56.6, -0.4], ["log", 20.8, 59.6, 0.2], ["cairn", 24, 59, 0]] as const) plant.put(kind, x, z, 0, false, true, t);
  if (!Number.isFinite(heightAt(map, map.spawn.x, map.spawn.z)) || !touches(cliffs[0], 200, 45)) throw new Error("맵의 높이를 구할 수 없다");
  return map;
}
