// 크래그모 소굴: 못을 낀 아래층과, 폭포가 떨어지는 턱 위의 위층. 배치는 docs/act1/lair.md.
// 방과 굴의 모양을 먼저 적고, 바위벽과 바닥의 높이는 거기서 저절로 나온다: 어느 방에도 들지 않는 곳이 바위다.
// 카메라가 북쪽만 보므로, 방의 남쪽을 막는 바위는 낮게 깎아 안이 들여다보이게 한다.

import { noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap, Lamp } from "../sim/map";
import { furnish } from "./lair-places";
import { people } from "./lair-folk";
import { Planter } from "./plant";
import { curve, lengthOf, nearest, signedDist, smooth, type Pt } from "./shape";

const W = 120, H = 92, WATER = -0.12;
/** 아래층, 잔치 굴, 위층, 우두머리의 방이 있는 높이. */
const LOW = 0.14, MID = 1.7, UP = 3.4, TOP = 3.75;
/** 벽이 바닥에서 솟은 높이와, 남쪽을 막는 바위의 가장자리 높이, 거기서 남쪽으로 갈수록 높아지는 정도. */
const WALL = 3.1, RIM = 0.55, RAMP = 0.52;

/** 방: 가운데, 반지름, 바닥 높이. tier가 있으면 턱의 그쪽에만 든다. */
interface Room { x: number; z: number; rx: number; rz: number; y: number; tier?: "up" | "low" }
export const ROOMS = {
  boss: { x: 80, z: 14, rx: 19, rz: 9, y: TOP },
  loot: { x: 109, z: 19, rx: 8, rz: 6, y: TOP },
  dig: { x: 42, z: 9, rx: 9, rz: 5, y: TOP },
  deputy: { x: 18, z: 27, rx: 13, rz: 8, y: UP },
  terrace: { x: 60, z: 37, rx: 35, rz: 8, y: UP, tier: "up" },
  pond: { x: 60, z: 61, rx: 30, rz: 13, y: LOW, tier: "low" },
  captives: { x: 16, z: 63, rx: 12, rz: 8, y: LOW },
  feast: { x: 107, z: 43, rx: 11, rz: 9, y: MID },
  wolves: { x: 101, z: 73, rx: 10, rz: 7, y: LOW },
  guard: { x: 76, z: 79, rx: 11, rz: 6, y: LOW },
} satisfies Record<string, Room>;
/** 턱의 위아래를 한 공간으로 잇는 자리. */
const JOIN = { x: 60, z: 47, rx: 28, rz: 7 };

/** 굴: 반폭, 지나는 점, 양 끝의 높이. */
interface Hall { w: number; line: Pt[]; from: number; to: number }
const hall = (w: number, from: number, to: number, ...pts: Pt[]): Hall => ({ w: w / 2, from, to, line: curve(pts, false, 8) });
const HALLS: Hall[] = [
  hall(7, LOW, LOW, [76, 96], [76.6, 88], [76, 80]),
  hall(5, LOW, LOW, [82, 79], [90, 77.4], [98, 74]),
  hall(6, LOW, LOW, [74, 77], [71.4, 72.6], [70, 67]),
  hall(5, LOW, LOW, [24, 62], [32, 60.6], [39, 61]),
  hall(5.5, LOW, UP, [36, 59.4], [27.4, 51], [25, 42.6], [36, 37]),
  hall(5.5, LOW, UP, [84, 59.4], [94.6, 51], [95.4, 42], [84, 37]),
  hall(5, MID, MID, [95.4, 46.4], [100, 45.6], [106, 44]),
  hall(4.5, LOW, MID, [102, 70], [103.4, 60], [107, 48]),
  hall(5, UP, UP, [22, 29], [30, 32], [38, 36]),
  hall(6, UP, TOP, [70, 36], [70.6, 27], [75, 16]),
  hall(4, TOP, TOP, [94, 15], [101, 15.6], [107, 19]),
  hall(4, TOP, MID, [108.6, 21], [110, 29], [107, 38]),
  // 새로 판 굴로 가는 숨은 길
  hall(3, UP, TOP, [23, 23], [31, 13.4], [40, 9]),
  hall(3, TOP, TOP, [46, 9], [56, 10.4], [66, 13]),
  // 물길 굴
  hall(4, LOW, LOW, [16, 96], [19.4, 80], [17, 66]),
  hall(3.6, LOW, LOW, [19, 78], [34, 75.6], [46, 67]),
];

/** 턱. 동쪽으로 가는 선이라 왼쪽(북쪽)이 높다. */
const LEDGE = curve([[28, 44.6], [44, 47], [60, 45.5], [78, 47], [92, 44.8]]);
export const POND = { x: 60, z: 61.5, rx: 17, rz: 6.5 };
/** 위층을 가로질러 턱에서 떨어지는 냇물. 바위틈에서 나와 못으로 든다. */
export const STREAM = curve([[54.6, 27.6], [55.4, 33], [56.4, 39.5], [55.8, 46.2]]);
/** 못을 가로지르는 흔들다리: 남북으로 놓였다. */
export const BRIDGE = { x: 66, z: 61.4, half: 8.4, wide: 0.9 };

/** 타원까지의 거리. 안쪽이 음수. */
const oval = (o: { x: number; z: number; rx: number; rz: number }, x: number, z: number) => {
  const dx = x - o.x, dz = z - o.z, k = Math.hypot(dx / o.rx, dz / o.rz), g = Math.hypot(dx / (o.rx * o.rx), dz / (o.rz * o.rz));
  return g < 1e-6 ? -Math.min(o.rx, o.rz) : (k * (k - 1)) / g;
};

export function createLair(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 }, rooms: Room[] = Object.values(ROOMS);

  // ---- 방과 굴에서 바위와 두 층의 바닥을 구한다
  const rock = new Field(W, H), high = new Field(W, H), low = new Field(W, H);
  for (let j = 0, n = 0; j < rock.rows; j++)
    for (let i = 0; i < rock.cols; i++, n++) {
      const x = i * 0.5, z = j * 0.5;
      // 모양의 가장자리를 흔들어 둔다. 방은 크게, 굴은 작게 흔들린다
      const big = 0.95 * noise2(x * 0.16, z * 0.16, 31) + 0.42 * noise2(x * 0.42, z * 0.42, 32), small = 0.34 * noise2(x * 0.42, z * 0.42, 33);
      let s = 99, hw = 0, hy = 0, lw = 0, ly = 0;
      const add = (d: number, y: number, tier?: "up" | "low") => {
        s = Math.min(s, d);
        const w = Math.exp(-1.1 * Math.max(-8, Math.min(40, d)));
        if (tier !== "low") (hw += w), (hy += w * y);
        if (tier !== "up") (lw += w), (ly += w * y);
      };
      for (const r of rooms) add(oval(r, x, z) + big, r.y, r.tier);
      const join = oval(JOIN, x, z) + big;
      add(join, UP, "up");
      add(join, LOW, "low");
      for (const h of HALLS) {
        const q = nearest(h.line, x, z, near);
        add(q.d - h.w + small, h.from + (h.to - h.from) * smooth(0.14, 0.86, q.along / lengthOf(h.line)));
      }
      rock.data[n] = s;
      high.data[n] = hy / hw;
      low.data[n] = ly / lw;
    }
  const above = F((x, z) => signedDist(LEDGE, x, z).f + 0.34 * noise2(x * 0.5, z * 0.5, 61) + 0.14 * noise2(x * 1.25, z * 1.25, 91));
  /** 그 자리의 바닥 높이 (바위 속이면 가장 가까운 방의 것). */
  const ground = (x: number, z: number) => (above.at(x, z) > 0 ? high : low).at(x, z);

  // ---- 바위의 윗면. 북쪽에 바닥이 있으면 거기서 멀어질수록 높아진다
  const crown = new Field(W, H), C = crown.cols;
  for (let i = 0; i < C; i++) {
    let run = 1e3, y = 0;
    for (let j = 0; j < crown.rows; j++) {
      const n = j * C + i, x = i * 0.5, z = j * 0.5, g = ground(x, z);
      if (rock.data[n] <= 0) (run = 0), (y = g), (crown.data[n] = NaN);
      else (run += 0.5), (crown.data[n] = Math.max(g + RIM, Math.min(g + WALL + 0.35 * noise2(x * 0.3, z * 0.3, 41), y + RIM + RAMP * run)));
    }
  }
  // 바닥 쪽에는 곁에 있는 바위의 높이를 두어 칸 번져 둔다. 벽선에서 읽는 값이 바위 쪽과 같아야 벽이 제 높이로 선다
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
  // 줄마다 따로 구했으므로 옆으로 고른다
  const smoothed = F((x, z) => {
    let t = 0, k = 0;
    for (let d = -3; d <= 3; d++) {
      const i = Math.round(x / 0.5) + d, j = Math.round(z / 0.5);
      if (i < 0 || i >= C) continue;
      const w = 4 - Math.abs(d);
      (t += crown.data[j * C + i] * w), (k += w);
    }
    return t / k;
  });

  // ---- 물: 못과, 위층의 얕은 냇물
  const wet = F((x, z) => -oval(POND, x, z) + 0.7 * noise2(x * 0.3, z * 0.3, 21));
  const brook = F((x, z) => nearest(STREAM, x, z, near, 8).d);
  const bumps = (x: number, z: number) => 0.05 * noise2(x * 0.5, z * 0.5, 51) + 0.1 * noise2(x * 0.13, z * 0.13, 52);
  const base = F((x, z) => {
    const w = wet.at(x, z), y = low.at(x, z);
    if (w > 0) return WATER - 0.05 - 0.75 * smooth(0, 3.2, w);
    return WATER + (y + Math.max(-0.06, bumps(x, z)) - WATER) * smooth(0, 2.2, -w) + 0.03 * smooth(0, 0.6, -w);
  });
  // 턱은 바위 속으로 들어가면서 사라진다
  const step = F((x, z) => Math.max(0, high.at(x, z) - low.at(x, z)) * (1 - smooth(0.05, 0.6, rock.at(x, z))) - 0.16 * (1 - smooth(0.7, 1.7, brook.at(x, z))) * smooth(-1.9, -0.8, above.at(x, z)));
  const box = { x0: -1, z0: -1, x1: W + 1, z1: H + 1 }, FAR = 1e6;
  // 턱과 벽이 만나는 구석에서는 낮은 쪽에 맞춘다. 높은 쪽에 맞추면 바위가 가시처럼 솟는다
  const lift = F((x, z) => Math.max(RIM * 0.6, smoothed.at(x, z) - base.at(x, z) - (above.at(x, z) > -0.35 ? step.at(x, z) : 0)));
  const cliffs: Cliff[] = [
    { f: above, bench: step, rise: F((x, z) => (step.at(x, z) < 0.08 ? 0 : step.at(x, z))), reach: FAR, box },
    { f: rock, bench: lift, rise: lift, reach: FAR, box },
  ];

  const bounds = F((x, z) => {
    const dx = x - BRIDGE.x, dz = z - BRIDGE.z, span = Math.min(BRIDGE.half + 1 - Math.abs(dz), BRIDGE.wide + 0.3 - Math.abs(dx));
    return Math.min(-rock.at(x, z), H - 1.4 - z, Math.max(1.7 - wet.at(x, z), span));
  });

  // ---- 바닥 그림: 자주 다니는 길은 흙이 다져져 있다
  const TRODDEN = [HALLS[0], HALLS[1], HALLS[2], HALLS[3], HALLS[4], HALLS[5], HALLS[6], HALLS[8], HALLS[9], HALLS[10], HALLS[11]].map((h) => h.line);
  const worn = curve([[36, 37], [48, 39.6], [70, 37], [84, 38]]), shore = curve([[38, 61], [44, 69.4], [58, 71.4], [70, 69.4], [82, 64], [85, 59]]);
  const path = F((x, z) => {
    let d = 9;
    for (const l of [...TRODDEN, worn, shore]) d = Math.min(d, nearest(l, x, z, near, 6).d);
    let yard = -3;
    for (const r of [ROOMS.feast, ROOMS.guard, ROOMS.boss, ROOMS.deputy, ROOMS.captives]) yard = Math.max(yard, -oval({ ...r, rx: r.rx * 0.62, rz: r.rz * 0.62 }, x, z) + 0.9 * noise2(x * 0.3, z * 0.3, 83));
    return Math.max(-3, Math.max(yard, 1.25 + 0.4 * noise2(x * 0.3, z * 0.3, 82) - d));
  });
  const flow = { along: F((x, z) => x * 0.35 + z * 0.12), across: F((x, z) => z) };

  const fire = "#ff9a4a", cold = "#7fa8ff", glow = "#58d8b8";
  const L = (x: number, z: number, color: string, power: number, r: number, y = 2.1): Lamp => ({ x, z, y, color, power: power * 1.7, r: r + 3, still: color !== fire });
  const map: GameMap = {
    id: "lair", name: "크래그모 소굴", mark: "lair", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "cave",
    props: [], spawn: { x: 76.4, z: 87.4 }, ambient: [],
    paint: { path, road: Field.constant(W, H, 9), forest: Field.constant(W, H, 0), rock: Field.constant(W, H, 1), flow, scorch: [] },
    cave: {
      rock,
      stream: { line: STREAM, w: 1.15, fall: { x: 55.8, z: 46.2 } },
      lamps: [
        L(76.4, 91, cold, 26, 17, 4), L(16.6, 91, cold, 20, 15, 4), L(89, 8, cold, 24, 14, 5),
        L(107, 44, fire, 30, 15), L(18.6, 28.4, fire, 24, 14), L(82, 14, fire, 30, 17),
        L(68.4, 77.2, fire, 14, 10), L(84, 82, fire, 14, 10), L(101, 68.4, fire, 12, 10), L(24, 58.6, fire, 14, 10), L(13.6, 57, fire, 12, 9), L(41, 55.4, fire, 14, 11), L(82, 56, fire, 14, 11),
        L(44, 33.4, fire, 15, 12), L(80, 33.4, fire, 15, 12), L(64.6, 31.4, fire, 12, 10), L(109, 15.4, fire, 14, 10), L(43, 6.6, fire, 12, 9),
        L(26.4, 46, fire, 12, 9), L(94.4, 48, fire, 12, 9), L(72, 22, fire, 10, 9),
        L(47, 67.6, glow, 7, 9, 1.7), L(60.6, 53.4, glow, 7, 9, 1.7), L(77.6, 63, glow, 7, 9, 1.7),
      ],
    },
    works: {
      drum: { band: "guard", flag: "lair_alarm", calls: { patrol: [[72.4, 74]], cooks: [[104, 56], [103, 67], [94, 77.6], [77, 79]] } },
      post: { band: "guard", z: 80.6 },
      flood: { line: STREAM.filter(([, z]) => z > 32), pool: { x: POND.x, z: POND.z + 0.4, rx: POND.rx + 3, rz: POND.rz + 4.6 } },
      nap: { band: "feast", flag: "feast_asleep", near: 20, ticks: 60 * 30 },
      kennel: "kennel",
    },
    view: { x0: 12, x1: W - 12, z0: 9, z1: H - 8 },
  };
  // 턱의 가장자리와 못은 비워 둔다
  furnish(map, new Planter(map, () => 1), { bridge: BRIDGE, ledge: LEDGE });
  people(map);
  return map;
}
