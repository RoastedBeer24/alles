// 트레센다 저택 지하: 남쪽으로 층층이 내려가는 집. 술 창고(벽돌), 납골당(판석), 드워프의 옛 광산길. 배치는 docs/act1/manor.md의 "내려가는 집".
// 사람이 쌓은 방은 네모로, 파낸 굴은 타원과 굽은 선으로 적는다. 벽과 높이는 거기서 저절로 나온다: 어느 방에도 들지 않는 곳이 흙과 바위다.
// 가운데 층의 높이가 바탕이다. 위층은 거기서 솟고 아래층은 거기서 꺼진다. 그래서 저수조의 물이 아래층까지 차지 않는다.

import { noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap, Lamp } from "../sim/map";
import { cellar } from "./manor-folk";
import { stock } from "./manor-places";
import { Planter } from "./plant";
import { curve, nearest, smooth, type Pt } from "./shape";

const W = 130, H = 96;
/** 세 층의 바닥과 저수조의 수면. */
export const HI = 5.7, MID = 2.9, LOW = 0.14;
const WATER = MID - 0.36;
/** 벽이 바닥에서 솟은 높이와, 남쪽을 막는 벽의 가장자리 높이, 거기서 남쪽으로 갈수록 높아지는 정도 (lair.ts와 같다). */
const WALL = 3.1, RIM = 0.55, RAMP = 0.52;
/** 두 턱이 지나는 z. 위턱은 흙 속에 묻혀 보이지 않고, 아래턱은 감방의 난간 밑에서 드러난다. */
const UPPER = 33.25, LOWER = 63.25;

/** 쌓은 방의 벽과 바닥: 1 벽돌, 2 판석, 3 드워프의 돌. 0은 파낸 굴이다. */
type Built = 0 | 1 | 2 | 3;
type Rect = [kind: Built, x0: number, z0: number, x1: number, z1: number];
export const ROOMS = {
  foot: [1, 56, 8, 69, 15], wine: [1, 12, 8, 46, 24], bunks: [1, 78, 8, 101, 23], study: [1, 109, 8, 126, 21],
  crypt: [2, 10, 36, 42, 53], cells: [2, 48, 38, 78, 64], cistern: [2, 86, 35, 118, 52],
  hall: [3, 40, 63.5, 86, 88], stable: [2, 107, 65, 124, 80],
} satisfies Record<string, Rect>;
const WAYS: Rect[] = [
  [1, 60, 1.5, 65, 9], [1, 60, 14, 65, 22], [1, 45, 16.5, 79, 21.5], [1, 100, 14, 110, 18],
  [2, 41, 44.5, 49, 49], [2, 77, 44.5, 87, 49], [2, 117, 45.5, 128.4, 48.5], [2, 100, 51, 102.5, 64],
  [2, 77, 55, 94.5, 60], [2, 33.5, 56, 49, 60], [3, 33.5, 70, 41, 75], [2, 98.5, 63.5, 104, 76],
];
/** 층과 층을 잇는 계단: 놓인 네모와, 내려가기 시작하는 z와 끝나는 z, 그 높이. */
interface Flight { at: Rect; z0: number; z1: number; from: number; to: number; dug?: boolean }
export const FLIGHTS: Flight[] = [
  { at: [1, 60, 1.5, 65, 9], z0: 2.6, z1: 8.6, from: HI + 2.1, to: HI },
  { at: [1, 60, 21, 65, 39], z0: 24, z1: 33, from: HI, to: MID },
  { at: [1, 26, 23, 30.5, 37], z0: 24.4, z1: 33, from: HI, to: MID },
  { at: [1, 111, 20, 115.5, 36], z0: 23, z1: 33, from: HI, to: MID },
  { at: [3, 89, 59, 94.5, 75], z0: 63.6, z1: 71.6, from: MID, to: LOW },
  { at: [3, 33.5, 59, 38, 75], z0: 63.6, z1: 71.6, from: MID, to: LOW },
];
/** 파낸 굴: 가운데와 반지름. */
const DUG = [{ x: 92, z: 81, rx: 14, rz: 8.4 }, { x: 17, z: 76, rx: 12, rz: 8 }, { x: 33.5, z: 80.5, rx: 11, rz: 6 }];
/** 굽은 굴: 반폭과 지나는 점. 납골당 뒤에서 탈리스의 틈으로 가는 샛길이 첫째다. */
const TUNNELS: { w: number; line: Pt[] }[] = [
  { w: 1.6, line: curve([[14.6, 51], [12.6, 57], [12, 64], [14.6, 72]]) },
  { w: 3, line: curve([[100, 80], [104.6, 77.4], [110, 75]]) },
  { w: 3.4, line: curve([[121, 73], [126, 73.4], [134, 73]]) },
];
export const POOL = { x0: 90, z0: 39, x1: 114, z1: 49.6 };
/** 저수조가 넘쳐 아래로 떨어지는 물길. */
const SPILL: Pt[] = curve([[101.2, 49], [101.2, 54], [101.2, 59], [101.2, 63.1]]);
/** 틈에서 흘러 나가는 물길: 마을의 개울로 이어진다. */
const DRAIN: Pt[] = [[112, 47], [130, 47]];

/** 네모까지의 거리. 안쪽이 음수. */
const boxed = ([, x0, z0, x1, z1]: Rect, x: number, z: number) => {
  const dx = Math.max(x0 - 0.25 - x, x - x1 - 0.25), dz = Math.max(z0 - 0.25 - z, z - z1 - 0.25);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};
const oval = (o: { x: number; z: number; rx: number; rz: number }, x: number, z: number) => {
  const dx = x - o.x, dz = z - o.z, k = Math.hypot(dx / o.rx, dz / o.rz), g = Math.hypot(dx / (o.rx * o.rx), dz / (o.rz * o.rz));
  return g < 1e-6 ? -Math.min(o.rx, o.rz) : (k * (k - 1)) / g;
};
const clamp = (v: number) => Math.max(0, Math.min(1, v));

export function createManor(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 }, rects: Rect[] = [...Object.values(ROOMS) as Rect[], ...WAYS, ...FLIGHTS.map((f) => f.at)];

  // ---- 방에서 흙벽과 바닥의 종류를 구한다
  const rock = new Field(W, H), built = new Field(W, H), high = new Field(W, H), low = new Field(W, H);
  for (let j = 0, n = 0; j < rock.rows; j++)
    for (let i = 0; i < rock.cols; i++, n++) {
      const x = i * 0.5, z = j * 0.5, big = 0.8 * noise2(x * 0.17, z * 0.17, 31) + 0.4 * noise2(x * 0.42, z * 0.42, 32), small = 0.34 * noise2(x * 0.42, z * 0.42, 33);
      let s = 99, kind: Built = 0;
      for (const r of rects) { const d = boxed(r, x, z); if (d < s) (s = d), (kind = r[0]); }
      for (const o of DUG) { const d = oval(o, x, z) + big; if (d < s) (s = d), (kind = 0); }
      for (const t of TUNNELS) { const d = nearest(t.line, x, z, near).d - t.w + small; if (d < s) (s = d), (kind = 0); }
      rock.data[n] = s;
      built.data[n] = kind;
      // 층의 높이: 계단이 있는 데에서만 달라진다
      let hw = 1e-3, hy = HI * 1e-3, lw = 1e-3, ly = LOW * 1e-3;
      for (const f of FLIGHTS) {
        const w = Math.exp(-4 * Math.max(0, boxed(f.at, x, z))), y = f.from + (f.to - f.from) * clamp((z - f.z0) / (f.z1 - f.z0));
        if (f.to >= MID) (hw += w), (hy += w * y);
        else (lw += w), (ly += w * y);
      }
      const t = nearest(TUNNELS[0].line, x, z, near), w = Math.exp(-4 * Math.max(0, t.d - 1.9));
      (lw += w), (ly += w * (MID + (LOW - MID) * smooth(63.6, 72.4, z)));
      high.data[n] = hy / hw;
      low.data[n] = ly / lw;
    }
  const upper = F((_, z) => UPPER - z), lower = F((_, z) => LOWER - z);
  /** 그 자리의 바닥 높이 (흙 속이면 가까운 방의 것). */
  const ground = (x: number, z: number) => (z < UPPER ? high.at(x, z) : z < LOWER ? MID : low.at(x, z));

  // ---- 벽의 윗면. 북쪽에 바닥이 있으면 거기서 멀어질수록 높아진다
  const crown = new Field(W, H), C = crown.cols;
  for (let i = 0; i < C; i++) {
    let run = 1e3, y = 0;
    for (let j = 0; j < crown.rows; j++) {
      const n = j * C + i, x = i * 0.5, z = j * 0.5, g = ground(x, z), rough = built.data[n] ? 0 : 0.35 * noise2(x * 0.3, z * 0.3, 41);
      if (rock.data[n] <= 0) (run = 0), (y = g), (crown.data[n] = NaN);
      else (run += 0.5), (crown.data[n] = Math.max(g + RIM, Math.min(g + WALL + rough, y + RIM + RAMP * run)));
    }
  }
  for (let pass = 0; pass < 4; pass++) {
    const was = crown.data.slice();
    for (let n = 0; n < was.length; n++) {
      if (!Number.isNaN(was[n])) continue;
      let t = 0, k = 0;
      for (const d of [-1, 1, -C, C, -C - 1, -C + 1, C - 1, C + 1]) if (was[n + d] > -99) (t += was[n + d]), k++;
      if (k) crown.data[n] = t / k;
    }
  }
  for (let n = 0; n < crown.data.length; n++) if (Number.isNaN(crown.data[n])) crown.data[n] = ground((n % C) * 0.5, Math.floor(n / C) * 0.5) + RIM;
  const smoothed = F((x, z) => {
    let t = 0, k = 0;
    for (let d = -2; d <= 2; d++) {
      const i = Math.round(x / 0.5) + d, j = Math.round(z / 0.5);
      if (i < 0 || i >= C) continue;
      const w = 3 - Math.abs(d);
      (t += crown.data[j * C + i] * w), (k += w);
    }
    return t / k;
  });

  // ---- 물: 저수조와, 거기서 나가는 두 물길
  const wet = F((x, z) => Math.max(Math.min(x - POOL.x0, POOL.x1 - x, z - POOL.z0, POOL.z1 - z), z < 50 && x > 110 ? 0.85 - nearest(DRAIN, x, z, near).d : -9));
  const brook = F((x, z) => nearest(SPILL, x, z, near).d);
  const bumps = (x: number, z: number) => (built.at(x, z) >= 1 ? 0.012 : 0.05) * noise2(x * 0.5, z * 0.5, 51);
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) return WATER - 0.06 - 0.36 * smooth(0, 1, w);
    return MID + (w > -0.4 ? -0.02 : bumps(x, z)) - 0.13 * (1 - smooth(0.7, 1.1, brook.at(x, z))) * smooth(49.4, 50.2, z);
  });
  // 턱은 흙 속으로 들어가면서 사라진다
  const bury = (x: number, z: number) => 1 - smooth(0.05, 0.6, rock.at(x, z));
  const rise = F((x, z) => Math.max(0, high.at(x, z) - MID) * bury(x, z)), drop = F((x, z) => Math.max(0, MID - low.at(x, z)) * bury(x, z));
  // 층이 바뀌는 턱에서는 바위의 높이도 함께 끊어 적는다. 그러지 않으면 벽의 윗면에 뾰족한 조각이 선다
  const lift = Field.cut(W, H, [UPPER, LOWER], (x, z, tier) => Math.max(RIM * 0.6, smoothed.at(x, z) - base.at(x, z) - (tier === 0 ? rise.at(x, z) : tier === 2 ? -drop.at(x, z) : 0)));
  const FAR = 1e6, box = { x0: -1, z0: -1, x1: W + 1, z1: H + 1 }, none = Field.constant(W, H, 0);
  const cliffs: Cliff[] = [
    { f: lower, bench: none, rise: drop, reach: FAR, box: { ...box, z0: 55 } },
    { f: upper, bench: rise, rise, reach: FAR, box: { ...box, z1: 40 } },
    { f: rock, bench: lift, rise: lift, reach: FAR, box },
  ];

  const bounds = F((x, z) => Math.min(-rock.at(x, z), W - 1.6 - x, z - 2.2));
  // 파낸 굴과 마구간의 바닥에만 흙이 있다. 쌓은 바닥은 paintCave가 종류를 보고 깐다
  const path = F((x, z) => (built.at(x, z) < 0.5 ? (x > 78 ? 1 : -0.1) : x > 106 && z > 64 ? 0.35 : -3) + 0.5 * noise2(x * 0.3, z * 0.3, 82));
  const flow = { along: F((x) => x * 0.3), across: F((_, z) => z) };

  const fire = "#ff9a4a", cold = "#8fb4ff", old = "#5fd0e6", glow = "#58d8b8";
  const L = (x: number, z: number, color: string, power: number, r: number, y = 2.1): Lamp => ({ x, z, y, color, power: power * 1.7, r: r + 3, still: color !== fire });
  const map: GameMap = {
    id: "manor", name: "트레센다 저택 지하", mark: "manor_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "cave",
    props: [], spawn: { x: 62.5, z: 10 }, ambient: [],
    paint: { path, road: Field.constant(W, H, 9), forest: Field.constant(W, H, 0), rock: Field.constant(W, H, 1), flow, scorch: [{ x: 95, z: 85, r: 1.4 }] },
    cave: {
      rock, built,
      steps: FLIGHTS.map((f) => ({ x0: f.at[1] - 0.25, x1: f.at[3] + 0.25, z0: f.z0, z1: f.z1 })),
      stream: { line: [...SPILL, [101.2, 71]], w: 0.95, fall: { x: 101.2, z: 63.2 }, run: 8, flag: "spill_open" },
      lamps: [
        // 바깥 빛이 드는 세 입구
        L(62.5, 4, cold, 26, 13, 4.4), L(126, 47, cold, 18, 13, 3), L(127, 73, cold, 20, 14, 3.4),
        // 위층
        L(20, 9.6, fire, 15, 11), L(38, 9.6, fire, 15, 11), L(29, 21.6, fire, 11, 9), L(42, 21.6, fire, 12, 10), L(89.6, 18.6, fire, 28, 15), L(83, 9.6, fire, 12, 9), L(117, 9.6, fire, 15, 11), L(110.6, 19.6, fire, 10, 8), L(52, 17.6, fire, 11, 9), L(73, 17.6, fire, 11, 9),
        // 가운데 층
        L(26, 38, glow, 9, 12, 2.4), L(14, 46, glow, 8, 10, 1.7), L(38.6, 38, fire, 10, 9), L(56, 39.6, fire, 14, 11), L(70, 39.6, fire, 14, 11), L(51, 60.6, fire, 11, 9), L(75.4, 60.6, fire, 11, 9),
        L(94, 36.6, fire, 12, 10), L(110, 36.6, fire, 12, 10), L(102, 45, glow, 10, 13, 2.6), L(88, 57, fire, 9, 8),
        // 아래층
        { ...L(63, 67, old, 30, 17, 2), not: "door_buried" }, L(46.6, 66, fire, 13, 10), L(79.6, 66, fire, 13, 10), L(48.6, 82, fire, 13, 10), L(77.6, 84, fire, 13, 10), L(92.6, 76, fire, 14, 11), L(84.4, 85.4, fire, 10, 9), L(111, 66.6, fire, 13, 10), L(120.4, 78, fire, 12, 9),
        L(16, 75, glow, 11, 12, 1.8), L(31.4, 82, glow, 9, 10, 1.7),
      ],
    },
    view: { x0: 12, x1: W - 12, z0: 8, z1: H - 9 },
  };
  stock(map, new Planter(map, () => 1));
  cellar(map);
  return map;
}
