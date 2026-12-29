// 파도 메아리 동굴: 파도가 드나드는 홀을 갱도와 광차 길이 한 바퀴 감싼다. 배치는 docs/act1/mine.md의 "메아리 홀".
// 드워프가 쌓은 방은 네모로, 파낸 굴은 타원과 굽은 선으로 적는다. 벽과 높이는 거기서 저절로 나온다: 어느 방에도 들지 않는 곳이 바위다.
// 홀의 바닥은 얕은 사발이다. 평소의 물은 한가운데 못에만 있고, 파도가 밀려오면 수면이 올라 사발이 찬다 (src/sim/mine.ts).

import { noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap, Lamp } from "../sim/map";
import { crownOf, RIM } from "./crown";
import { crew } from "./mine-folk";
import { delve } from "./mine-places";
import { Planter } from "./plant";
import { curve, lengthOf, nearest, signedDist, smooth, type Pt } from "./shape";

const W = 180, H = 130, WATER = -0.12;
/** 갱도가 도는 바닥, 사발의 밑바닥, 문 앞의 단, 대장간의 높이. */
export const LOW = 0.95, BOWL = 0.1, UP = 4.2, TOP = 4.5;

/** 0 파낸 굴, 3 드워프가 쌓은 돌. */
type Built = 0 | 3;
/** 쌓은 방. 끝의 값은 바닥 높이. */
type Room = [x0: number, z0: number, x1: number, z1: number, y: number];
export const ROOMS = {
  forge: [70, 8, 110, 27, TOP], neck: [86.4, 25, 93.6, 36, TOP - 0.1],
  wizards: [36, 16, 56, 30, UP], wheel: [130, 16, 154, 32, UP], barracks: [24, 92, 50, 108, LOW],
  west: [54, 17.4, 71, 21.4, UP + 0.15], east: [109, 17.4, 131, 21.4, UP + 0.15],
} satisfies Record<string, Room>;
/** 파낸 굴. tier가 있으면 턱의 그쪽에만 든다. */
interface Den { x: number; z: number; rx: number; rz: number; y: number; tier?: "up" | "low" }
export const DENS = {
  hall: { x: 90, z: 67, rx: 45, rz: 22, y: LOW, tier: "low" },
  dais: { x: 90, z: 41.6, rx: 25, rz: 8.6, y: UP, tier: "up" },
  camp: { x: 90, z: 113, rx: 23, rz: 8, y: LOW },
  witness: { x: 54, z: 118, rx: 9, rz: 5.5, y: LOW },
  gas: { x: 148, z: 104, rx: 15, rz: 8, y: LOW },
  rust: { x: 161, z: 68, rx: 12, rz: 9, y: LOW },
  fork: { x: 21, z: 66, rx: 12, rz: 8, y: LOW },
  star: { x: 14, z: 24, rx: 9, rz: 7, y: UP },
} satisfies Record<string, Den>;

interface Hall { w: number; line: Pt[]; from: number; to: number }
const hall = (w: number, from: number, to: number, ...pts: Pt[]): Hall => ({ w: w / 2, from, to, line: curve(pts, false, 8) });
const HALLS: Hall[] = [
  hall(8, LOW, LOW, [90, 136], [90, 113]),
  hall(6, LOW, LOW, [90, 110], [90, 97], [90, 84]),
  // 서쪽으로 도는 갱도
  hall(6, LOW, LOW, [70, 111], [58, 106.6], [48, 102]),
  hall(6, LOW, LOW, [30, 95], [22, 84], [20, 66]),
  hall(6, LOW, UP, [22, 61], [25, 48], [34, 34], [40, 28]),
  hall(5.4, LOW, LOW, [30, 66], [40, 66.6], [50, 66]),
  hall(5.4, LOW, LOW, [-6, 70], [8, 69], [20, 66]),
  // 동쪽으로 도는 갱도
  hall(6, LOW, LOW, [110, 111], [128, 108], [142, 105]),
  hall(6, LOW, LOW, [154, 99], [162, 86], [162, 70]),
  hall(6, LOW, UP, [162, 63], [160, 48], [153, 36], [147, 28]),
  hall(5.4, LOW, LOW, [130, 66], [142, 66.6], [154, 67]),
  // 바깥으로 나가는 두 옛길
  hall(5, UP, UP, [180, -6], [168, 8], [151, 21]),
  hall(4.6, UP, UP, [4, -6], [6, 10], [14, 24]),
  // 좁은 샛길: 마법사들의 방 ↔ 별이 박힌 자리, 배수로, 단으로 오르는 옆굴
  hall(3.4, UP, UP, [38, 24], [28, 25.4], [18, 24]),
  hall(3.4, LOW, TOP, [61.6, 55], [57.4, 47], [58.2, 37], [64, 29.6], [72, 25]),
  hall(3.4, LOW, UP, [126, 60], [129.6, 52], [124, 43.4], [112, 41]),
  hall(4.6, LOW, LOW, [74, 114], [64, 117], [54, 118]),
];
/** 턱. 동쪽으로 가는 선이라 왼쪽(북쪽)이 높다. */
const LEDGE = curve([[56, 49.2], [72, 47.6], [90, 48.6], [108, 47.6], [124, 49]]);
/** 단에서 홀로 내려오는 계단: 놓인 네모와 양 끝의 z. */
export const STAIR = { x0: 86.6, x1: 93.4, z0: 44.4, z1: 55.6 };
/** 늘 물이 있는 못과, 파도가 칠 때 잠기는 자리. */
export const POND = { x: 90, z: 73, rx: 25, rz: 6 }, TIDE = { x: 90, z: 68.5, rx: 41, rz: 17 };
/** 사발 안에서 솟은 바위 등. 파도가 와도 잠기지 않는다. */
export const ISLES = [{ x: 65, z: 62.4, r: 3.4 }, { x: 113.6, z: 61.4, r: 3.2 }, { x: 74, z: 83.6, r: 2.8 }, { x: 108, z: 83, r: 3 }];
/** 광차의 길. 어귀에서 들어온 줄기가 야영지에서 동서로 갈리고, 서쪽 길은 갈림목에서 다시 마법사들의 방과 홀의 못가로 갈린다. */
export const RAILS = {
  trunk: curve([[90, 126.4], [90.4, 121], [90.2, 116]], false, 12),
  east: curve([[90.2, 116], [93.6, 112.6], [103, 111.2], [112, 111], [128, 108], [143, 104.6], [155, 98], [161.6, 86], [161.4, 68], [160, 48], [153, 36], [146, 27], [138.6, 21], [130, 19.4], [122.2, 19.4]], false, 12),
  west: curve([[90.2, 116], [86.6, 112.8], [78, 112], [70, 111], [58, 106.6], [46, 101], [30, 95], [22, 84], [20, 66]], false, 12),
  north: curve([[20, 66], [22, 56], [25, 48], [34, 34], [41, 26.4], [47, 21], [52, 19.6], [58, 19.4]], false, 12),
  hall: curve([[20, 66], [21.4, 63.6], [25, 64.2], [30, 66], [40, 66.6], [50, 66], [58, 66.4], [64, 69.4], [68.6, 72.6]], false, 12),
};
export type Rail = keyof typeof RAILS;

const oval = (o: { x: number; z: number; rx: number; rz: number }, x: number, z: number) => {
  const dx = x - o.x, dz = z - o.z, k = Math.hypot(dx / o.rx, dz / o.rz), g = Math.hypot(dx / (o.rx * o.rx), dz / (o.rz * o.rz));
  return g < 1e-6 ? -Math.min(o.rx, o.rz) : (k * (k - 1)) / g;
};
const boxed = (x0: number, z0: number, x1: number, z1: number, x: number, z: number) => {
  const dx = Math.max(x0 - 0.25 - x, x - x1 - 0.25), dz = Math.max(z0 - 0.25 - z, z - z1 - 0.25);
  return dx > 0 && dz > 0 ? Math.hypot(dx, dz) : Math.max(dx, dz);
};

export function createMine(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 }, rooms: Room[] = Object.values(ROOMS) as Room[], dens: Den[] = Object.values(DENS);

  // ---- 방과 굴에서 바위와 두 층의 바닥을 구한다
  const rock = new Field(W, H), built = new Field(W, H), high = new Field(W, H), low = new Field(W, H);
  for (let j = 0, n = 0; j < rock.rows; j++)
    for (let i = 0; i < rock.cols; i++, n++) {
      const x = i * 0.5, z = j * 0.5, stair = boxed(STAIR.x0, STAIR.z0, STAIR.x1, STAIR.z1, x, z) < 0;
      const big = 0.95 * noise2(x * 0.16, z * 0.16, 31) + 0.42 * noise2(x * 0.42, z * 0.42, 32), small = 0.34 * noise2(x * 0.42, z * 0.42, 33);
      let s = 99, kind: Built = 0, hw = 0, hy = 0, lw = 0, ly = 0;
      const add = (d: number, y: number, made: Built, tier?: "up" | "low") => {
        if (d < s) (s = d), (kind = made);
        const w = Math.exp(-1.1 * Math.max(-8, Math.min(40, d)));
        if (tier !== "low") (hw += w), (hy += w * y);
        if (tier !== "up") (lw += w), (ly += w * y);
      };
      for (const [x0, z0, x1, z1, y] of rooms) add(boxed(x0, z0, x1, z1, x, z), y, 3);
      for (const d of dens) add(oval(d, x, z) + big, d.y, 0, d.tier);
      for (const h of HALLS) {
        const q = nearest(h.line, x, z, near);
        add(q.d - h.w + small, h.from + (h.to - h.from) * smooth(0.1, 0.9, q.along / lengthOf(h.line)), 0);
      }
      rock.data[n] = s;
      built.data[n] = stair ? 3 : kind;
      high.data[n] = hy / hw;
      low.data[n] = ly / lw;
    }
  const above = F((x, z) => signedDist(LEDGE, x, z).f + 0.34 * noise2(x * 0.5, z * 0.5, 61) + 0.14 * noise2(x * 1.25, z * 1.25, 91));

  // ---- 사발과 계단
  const bowl = (x: number, z: number) => {
    const e = Math.hypot((x - TIDE.x) / TIDE.rx, (z - TIDE.z) / TIDE.rz);
    let dip = (LOW - BOWL) * (1 - smooth(0.58, 1.02, e));
    for (const o of ISLES) dip *= smooth(0.45, 1.35, Math.hypot(x - o.x, z - o.z) / o.r);
    return dip;
  };
  const foot = LOW - bowl((STAIR.x0 + STAIR.x1) / 2, STAIR.z1 + 0.4);
  const flight = (z: number) => UP + (foot - UP) * Math.max(0, Math.min(1, (z - STAIR.z0) / (STAIR.z1 - STAIR.z0)));
  const onStair = (x: number, z: number) => 1 - smooth(0.1, 0.7, boxed(STAIR.x0, STAIR.z0, STAIR.x1, STAIR.z1, x, z));
  const floorLow = F((x, z) => { const k = onStair(x, z); return (low.at(x, z) - bowl(x, z)) * (1 - k) + flight(z) * k; });
  const floorHigh = F((x, z) => { const k = onStair(x, z); return high.at(x, z) * (1 - k) + flight(z) * k; });
  /** 그 자리의 바닥 높이 (바위 속이면 가장 가까운 방의 것). */
  const ground = (x: number, z: number) => (above.at(x, z) > 0 ? floorHigh : floorLow).at(x, z);
  const smoothed = crownOf(rock, ground, (x, z, n) => (built.data[n] ? 0 : 0.35 * noise2(x * 0.3, z * 0.3, 41)), 3);

  // ---- 못
  const wet = F((x, z) => -oval(POND, x, z) + 0.7 * noise2(x * 0.3, z * 0.3, 21));
  const bumps = (x: number, z: number) => (built.at(x, z) > 1.5 || onStair(x, z) > 0 ? 0.012 * noise2(x * 0.5, z * 0.5, 51) : 0.05 * noise2(x * 0.5, z * 0.5, 51) + 0.07 * noise2(x * 0.13, z * 0.13, 52));
  const base = F((x, z) => {
    const w = wet.at(x, z), y = floorLow.at(x, z);
    if (w > 0) return WATER - 0.05 - 0.75 * smooth(0, 3.2, w);
    return WATER + (y + Math.max(-0.06, bumps(x, z)) - WATER) * smooth(0, 2.2, -w) + 0.03 * smooth(0, 0.6, -w);
  });
  // 턱은 바위 속으로 들어가면서 사라진다
  const step = F((x, z) => Math.max(0, floorHigh.at(x, z) - floorLow.at(x, z)) * (1 - smooth(0.05, 0.6, rock.at(x, z))));
  const box = { x0: -1, z0: -1, x1: W + 1, z1: H + 1 }, FAR = 1e6;
  const lift = F((x, z) => Math.max(RIM * 0.6, smoothed.at(x, z) - base.at(x, z) - (above.at(x, z) > -0.35 ? step.at(x, z) : 0)));
  const cliffs: Cliff[] = [
    { f: above, bench: step, rise: F((x, z) => (step.at(x, z) < 0.08 ? 0 : step.at(x, z))), reach: FAR, box },
    { f: rock, bench: lift, rise: lift, reach: FAR, box },
  ];
  const bounds = F((x, z) => Math.min(-rock.at(x, z), H - 1.4 - z, z - 1.4, x - 1.4, W - 1.4 - x, 1.7 - wet.at(x, z)));

  // ---- 바닥 그림: 광차 길과 자주 다니는 길은 흙이 다져져 있다
  const trod = [...Object.values(RAILS), HALLS[1].line, HALLS[5].line, HALLS[6].line, HALLS[10].line, HALLS[11].line, curve([[90, 86], [70, 83], [55, 74], [56, 64], [66, 58], [84, 57]]), curve([[90, 86], [112, 83], [126, 73], [124, 62], [112, 58], [96, 57]])];
  const path = F((x, z) => {
    if (built.at(x, z) > 1.5) return -3;
    let d = 9;
    for (const l of trod) d = Math.min(d, nearest(l, x, z, near, 6).d);
    let yard = -3;
    for (const r of [DENS.camp, DENS.fork, DENS.witness, DENS.dais]) yard = Math.max(yard, -oval({ ...r, rx: r.rx * 0.62, rz: r.rz * 0.62 }, x, z) + 0.9 * noise2(x * 0.3, z * 0.3, 83));
    return Math.max(-3, Math.max(yard, 1.25 + 0.4 * noise2(x * 0.3, z * 0.3, 82) - d));
  });
  const flow = { along: F((x, z) => x * 0.3 + z * 0.1), across: F((_, z) => z) };

  const fire = "#ff9a4a", cold = "#7fa8ff", glow = "#58d8b8", star = "#6fdcff";
  const L = (x: number, z: number, color: string, power: number, r: number, y = 2.1): Lamp => ({ x, z, y, color, power: power * 1.7, r: r + 3, still: color !== fire });
  const map: GameMap = {
    id: "mine", name: "파도 메아리 동굴", mark: "mine_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, surge: 0.84, sky: "cave",
    props: [], spawn: { x: 90, z: 125 }, ambient: [],
    paint: { path, road: Field.constant(W, H, 9), forest: Field.constant(W, H, 0), rock: Field.constant(W, H, 1), flow, scorch: [] },
    cave: {
      rock, built, steps: [STAIR],
      lamps: [
        // 바깥 빛이 드는 네 어귀
        L(90, 128, cold, 26, 16, 4), L(3, 69.6, cold, 16, 13, 3), L(173, 3, cold, 20, 14, 4), L(5, 4, cold, 20, 14, 4),
        // 귀족의 야영지와 증인들
        L(97, 116, fire, 30, 15), L(77.6, 107.4, fire, 14, 11), L(105, 107, fire, 14, 11), L(54, 114.4, fire, 14, 10), L(66, 108.4, fire, 10, 9),
        // 홀: 못에서 푸른빛이 올라오고, 못가에 횃불이 선다
        L(76, 73, star, 11, 16, 1.6), L(104, 73, star, 11, 16, 1.6), L(65, 61, fire, 15, 12), L(113.6, 60, fire, 15, 12), L(74, 82.4, fire, 12, 11), L(108, 81.6, fire, 12, 11), L(48.6, 63, fire, 12, 10), L(131.4, 63, fire, 12, 10),
        // 단과 문
        L(80, 37.6, fire, 15, 11), L(100, 37.6, fire, 15, 11), L(90, 33, star, 26, 17, 2.6), L(70, 42, fire, 10, 9), L(111, 42, fire, 10, 9),
        // 대장간: 별의 불
        { ...L(90, 15.6, star, 46, 22, 2.4), not: "star_slept" }, { ...L(76, 12, star, 14, 12, 2.6), not: "star_slept" }, { ...L(104, 12, star, 14, 12, 2.6), not: "star_slept" }, L(98, 23, fire, 14, 10),
        // 마법사들의 방, 별이 박힌 자리, 물레방아
        L(46, 18.6, star, 13, 12, 2.4), L(51, 27, glow, 9, 9, 1.8), L(13, 21.4, star, 20, 13, 1.6), L(142, 19, glow, 10, 11, 2.2), L(150, 29, glow, 9, 10, 1.8), L(136, 30, glow, 8, 9, 1.8),
        // 갱도
        L(18, 60.4, glow, 10, 11, 1.8), L(25, 71, glow, 8, 9, 1.8), L(24.6, 48, glow, 8, 9, 1.8), L(21, 84, glow, 8, 9, 1.8), L(33, 96, glow, 9, 10, 2), L(44, 95, glow, 9, 10, 2),
        L(161, 62, glow, 9, 11, 1.8), L(168, 72, glow, 8, 9, 1.8), L(159, 46, glow, 8, 9, 1.8), L(162, 86, glow, 8, 9, 1.8), L(141, 101, glow, 8, 10, 1.8), L(154, 108, glow, 7, 9, 1.8), L(126, 106, glow, 7, 9, 1.8), L(58, 38, glow, 6, 8, 1.6), L(127, 46, glow, 6, 8, 1.6),
      ],
    },
    view: { x0: 12, x1: W - 12, z0: 9, z1: H - 8 },
  };
  delve(map, new Planter(map, () => 1), RAILS);
  crew(map, RAILS);
  return map;
}
