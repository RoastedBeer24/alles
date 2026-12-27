// 자연물의 블록형 3D 모델: 바위, 덤불, 소나무, 활엽수.
// 둥글고 자잘한 것을 블록으로 만들면 투박해지므로 두 가지로 누그러뜨린다:
//  - 블록을 제각각 돌려 겹쳐서 윤곽이 반듯한 상자로 읽히지 않게 한다.
//  - 잎 덩어리는 모서리의 픽셀을 군데군데 뚫어 윤곽을 들쭉날쭉하게 만든다.
// 약속은 props.ts와 같다: 원점은 밑동의 한가운데, +Z가 화면의 앞면.

import { clamp, noise2, rand } from "pixelfx";
import { C } from "../palette";
import { around, model, NONE, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, RGBA, Texel, V3 } from "./types";

type Paint = (t: Texel) => RGBA;
const fl = Math.floor;

/** 그 픽셀이 놓인 면에서: 가장 가까운 모서리까지의 거리(픽셀)와, 그 모서리를 알아보는 번호, 모서리를 따라 잰 자리. */
function rim(t: Texel) {
  const f = [t.fx, t.fy, t.fz], size = [0, 1, 2].map((i) => t.box.to[i] - t.box.from[i]);
  let axis = 0;
  for (let i = 1; i < 3; i++) if (Math.min(f[i], 1 - f[i]) < Math.min(f[axis], 1 - f[axis])) axis = i;
  let best = 1e9, edge = 0, along = 0;
  for (const i of [(axis + 1) % 3, (axis + 2) % 3]) {
    const j = 3 - axis - i, d = Math.min(f[i], 1 - f[i]) * size[i];
    // 모서리는 두 면이 함께 쓰므로, 어느 면에서 보든 같은 번호가 나와야 한다
    if (d < best) (best = d), (edge = j * 4 + (f[axis] > 0.5 ? 2 : 0) + (f[i] > 0.5 ? 1 : 0) + (i < axis ? 8 : 0) * 0), (along = f[j] * size[j]);
  }
  return { d: best, edge, along, axis, top: axis === 1 && f[1] > 0.5 };
}
/** 잎 덩어리의 모서리를 두 픽셀짜리 이빨로 군데군데 뚫는다. */
const ragged = (t: Texel, seed: number, rate = 0.5): boolean => {
  const r = rim(t);
  return r.d < 1 && rand(fl(r.along / 2), r.edge + seed * 13, 7) < rate;
};

// ---- 바위

/** 각진 바위. w, d는 바닥에 닿는 너비와 깊이, h는 올라설 수 있는 윗면의 높이 (부딪히는 모양과 같다). */
function rock(name: string, w: number, d: number, h: number, seed: number, mossy: boolean): ModelDef {
  const paint: Paint = (t) => {
    const r = rim(t), id = t.box.name.charCodeAt(t.box.name.length - 1);
    // 덩어리마다, 면마다 밝기가 다르다. 윗면은 밝고 밑동은 어둡다.
    let l = 0.4 + (rand(id, r.axis, seed) - 0.5) * 0.14 + noise2(t.x * 0.5 + seed, t.y * 0.5 + t.z * 0.37, seed) * 0.07;
    if (t.ny > 0.5) l += 0.14;
    else if (t.y < 1.5) l -= 0.14;
    // 모서리: 위쪽 모서리는 빛나고, 금이 간 자리는 어둡다
    if (r.d < 1 && t.ny < 0.5 && t.fy > 0.5 && r.axis !== 1 && t.fy * (t.box.to[1] - t.box.from[1]) > t.box.to[1] - t.box.from[1] - 1) l += 0.16;
    const crack = noise2(t.x * 0.23 + seed * 3, (t.y + t.z) * 0.23, seed + 9);
    if (Math.abs(crack) < 0.035) l -= 0.2;
    if (rand(fl(t.x * 3 + t.z * 5), fl(t.y * 3), seed) < 0.04) l -= 0.1;
    if (mossy && t.ny > 0.5 && noise2(t.x * 0.3 + seed, t.z * 0.3, seed + 4) > -0.15) return tone(C.moss, 0.45 + rand(fl(t.x), fl(t.z), seed) * 0.4);
    if (mossy && t.ny <= 0.5 && t.fy > 0.6 && rand(fl(t.x + t.z), fl(t.y), seed + 5) < (t.fy - 0.6) * 1.2) return tone(C.moss, 0.36 + rand(fl(t.x), fl(t.y), seed) * 0.3);
    return tone(C.rock, l);
  };
  const R = (i: number) => rand(seed, i, 51), a = (i: number, span: number) => (R(i) - 0.5) * 2 * span;
  const b = (tag: string, from: V3, to: V3, rot: V3): BoxDef => ({ name: `${name}_${tag}`, bone: "root", from, to, rot, paint });
  const boxes = [
    // 몸통: 조금 돌아앉았다
    b("a", [-w * 0.42, -SINK, -d * 0.42], [w * 0.36, h * 0.86, d * 0.4], [0, 12 + a(1, 16), 0]),
    // 어깨: 한쪽으로 기운 낮은 덩어리
    b("b", [w * 0.02, -SINK, -d * 0.3], [w * 0.5, h * 0.58, d * 0.46], [0, 0, -9 + a(2, 6)]),
    // 앞으로 떨어져 나온 조각
    b("c", [-w * 0.5, -SINK, d * 0.02], [-w * 0.02, h * 0.46, d * 0.5], [0, -24 + a(3, 14), 0]),
  ];
  // 큰 바위에는 꼭대기 덩어리가 얹힌다
  if (w > 14) boxes.push(b("d", [-w * 0.3, h * 0.5, -d * 0.3], [w * 0.16, h, d * 0.24], [a(4, 8), 0, 0]));
  return model(name, w > 14 ? boxes : boxes.slice(0, 2));
}

// ---- 잎

/** 잎 덩어리의 칠. lo..hi는 수관의 아래와 위 높이: 위가 밝고 아래와 안쪽이 어둡다. */
const leafy = (ramp: number[], seed: number, lo: number, hi: number, berries = false): Paint => (t) => {
  if (ragged(t, seed)) return NONE;
  const up = clamp((t.y - lo) / (hi - lo));
  let l = 0.24 + up * 0.34 - t.x * 0.004 + noise2(t.x * 0.17 + seed, t.y * 0.21 + t.z * 0.15, seed) * 0.2;
  if (t.ny > 0.5) l += 0.1;
  else if (t.ny < -0.5) l -= 0.24;
  // 잎: 두 픽셀짜리 밝은 점과 어두운 점
  const s = rand(fl((t.x + t.z * 0.7) / 2), fl(t.y), seed);
  if (s > 0.84) l += 0.15;
  else if (s < 0.14) l -= 0.13;
  if (berries && rand(fl(t.x + t.z * 3), fl(t.y), seed + 2) < 0.035) return rand(fl(t.x), fl(t.y), 3) < 0.5 ? [200, 56, 74, 255] : [232, 106, 90, 255];
  return tone(ramp, l);
};
const bark = (seed: number): Paint => (t) => {
  const q = around(t, 1, [0, 0, 0]);
  return tone(C.bark, 0.5 + noise2(q.ang * 2.6 + seed, t.y * 0.14, seed) * 0.22 - (t.x > 0 ? 0.08 : 0) - (t.y < 2 ? 0.12 : 0));
};

function bush(name: string, seed: number, berries = false): ModelDef {
  const paint = leafy(C.leaf, seed, 0, 15, berries), j = (i: number, s: number) => (rand(seed, i, 61) - 0.5) * 2 * s;
  const b = (tag: string, from: V3, to: V3, deg: number): BoxDef => ({ name: `${name}_${tag}`, bone: "root", from, to, rot: [0, deg, 0], paint });
  return model(name, [
    b("a", [-8 + j(1, 2), -SINK, -6], [6 + j(2, 2), 12 + j(3, 1.5), 6], 15 + j(4, 20)),
    b("b", [-13, -SINK, -3 + j(5, 2)], [-3, 8 + j(6, 1.5), 5], -20 + j(7, 15)),
    b("c", [2, -SINK, -5], [13 + j(8, 1.5), 9 + j(9, 2), 4 + j(10, 2)], 30 + j(11, 15)),
    b("d", [-5 + j(12, 3), 8, -4], [5 + j(12, 3), 15 + j(13, 1.5), 4], 40 + j(14, 25)),
  ]);
}

/** 활엽수. 줄기 위에 잎 덩어리 일곱 개가 제각각 돌아앉아 수관을 이룬다. */
function broadleaf(name: string, seed: number, autumn: boolean): ModelDef {
  const TRUNK = 54, lo = 50, hi = 95, paint = leafy(autumn ? C.autumn : C.leaf, seed, lo, hi), j = (i: number, s: number) => Math.round((rand(seed, i, 71) - 0.5) * 2 * s);
  const b = (tag: string, from: V3, to: V3, rot: V3): BoxDef => {
    const dx = j(tag.charCodeAt(0), 3), dy = j(tag.charCodeAt(0) + 20, 2), dz = j(tag.charCodeAt(0) + 40, 3);
    return { name: `${name}_${tag}`, bone: "root", from: [from[0] + dx, from[1] + dy, from[2] + dz], to: [to[0] + dx, to[1] + dy, to[2] + dz], rot, paint };
  };
  const root: Paint = (t) => tone(C.bark, 0.4 + (t.ny > 0.5 ? 0.12 : 0) + noise2(t.x * 0.6, t.z * 0.6, seed) * 0.1);
  return model(name, [
    ...prism("trunk", "root", 1, [0, (TRUNK - SINK) / 2, 0], 3.2, TRUNK + SINK, bark(seed)),
    ...[40, 165, 250, 320].map((deg, i): BoxDef => ({ name: `root_${i}`, bone: "root", from: [-1.3, -SINK, 2.4], to: [1.3, 2.6 - (i % 2), 5.6], rot: [0, deg, 0], pivot: [0, 0, 0], paint: root })),
    b("a", [-15, 56, -12], [15, 84, 13], [0, 8, 0]),
    b("b", [-27, 58, -8], [-9, 76, 8], [0, 25, 0]),
    b("c", [9, 60, -9], [27, 79, 8], [0, -20, 0]),
    b("d", [-10, 80, -9], [9, 94, 8], [0, 40, 0]),
    b("e", [-12, 49, 6], [6, 66, 21], [0, 15, 0]),
    b("f", [0, 54, -20], [16, 72, -6], [0, 30, 0]),
    b("g", [-21, 73, -6], [-4, 88, 10], [0, 0, 12]),
  ]);
}

/** 소나무. 층마다 네모 판 둘을 45도 어긋나게 겹쳐 별 모양의 가지 층을 만들고, 위로 갈수록 좁힌다. */
function pine(name: string, seed: number): ModelDef {
  const TIERS = 5, Y0 = 20, RISE = 19, HW = [20, 16.5, 13, 9.5, 6].map((v, i) => v + (rand(seed, i, 81) - 0.5) * 2.4), TOP = Y0 + TIERS * RISE;
  const needles: Paint = (t) => {
    if (ragged(t, seed, 0.55)) return NONE;
    const k = clamp(fl((t.y - Y0) / RISE), 0, TIERS - 1) | 0, inTier = (t.y - Y0 - k * RISE) / RISE, rad = Math.hypot(t.x, t.z);
    let l = 0.34 + (k / TIERS) * 0.12 + noise2(t.x * 0.3 + seed, t.z * 0.3 + t.y * 0.2, seed + k) * 0.14 - t.x * 0.005;
    if (t.ny > 0.5) {
      // 윗면: 위층이 드리우는 그늘과, 가지 끝의 밝은 잎
      l += 0.1;
      const above = inTier < 0.6 ? HW[k] * 0.62 : (HW[k + 1] ?? 0);
      if (rad < above + 2.5) l -= 0.3;
      else if (rad > HW[k] * (inTier < 0.6 ? 1 : 0.62) - 2.5) l += 0.1;
    } else if (t.ny < -0.5) l -= 0.3;
    else if (t.fy < 0.22) l += 0.12; // 늘어진 가지 끝
    const s = rand(fl(t.x + t.z * 0.6), fl(t.y / 2), seed);
    if (s > 0.86) l += 0.12;
    else if (s < 0.14) l -= 0.12;
    return tone(C.pine, l);
  };
  const boxes: BoxDef[] = [...prism("trunk", "root", 1, [0, (Y0 + 6 - SINK) / 2, 0], 2.4, Y0 + 6 + SINK, bark(seed + 40))];
  for (let k = 0; k < TIERS; k++) {
    const y = Y0 + k * RISE, hw = HW[k], up = hw * 0.62, turn = rand(seed, k, 82) * 30;
    const slab = (tag: string, r: number, y0: number, y1: number, deg: number): BoxDef => ({ name: `tier${k}_${tag}`, bone: "root", from: [-r, y0, -r], to: [r, y1, r], rot: [0, deg, 0], pivot: [0, 0, 0], paint: needles });
    // 윗면이 겹쳐 깜빡이지 않게, 돌린 판은 조금 작고 낮다
    boxes.push(slab("a", hw, y, y + 10, turn), slab("b", hw * 0.93, y + 0.8, y + 9.3, turn + 45), slab("c", up, y + 10, y + RISE + 1, turn + 20), slab("d", up * 0.93, y + 10.8, y + RISE + 0.3, turn + 65));
  }
  boxes.push({ name: "tip", bone: "root", from: [-2.2, TOP, -2.2], to: [2.2, TOP + 9, 2.2], rot: [0, 45, 0], paint: needles });
  return model(name, boxes);
}

export const nature: ModelDef[] = [
  // 바위: 크기는 부딪히는 모양(src/maps/solids.ts)과 같다
  rock("rock-0", 30, 18, 13, 1, true),
  rock("rock-1", 38, 22, 16, 2, false),
  rock("rock-2", 26, 16, 11, 3, true),
  rock("rock-3", 18, 11, 8, 4, false),
  rock("rock-4", 12, 7, 4, 5, false),
  bush("bush-0", 1),
  bush("bush-1", 2, true),
  bush("bush-2", 3),
  pine("pine-0", 1),
  pine("pine-1", 2),
  broadleaf("leaf-0", 1, false),
  broadleaf("leaf-1", 2, false),
  broadleaf("autumn-0", 5, true),
  broadleaf("autumn-1", 6, true),
];
