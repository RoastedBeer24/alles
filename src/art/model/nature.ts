// 자연물의 블록형 3D 모델: 바위, 덤불, 소나무, 활엽수.
// 블록을 제각각 돌려 겹쳐서 윤곽을 만든다. 잎에도 뚫린 픽셀을 두지 않는다 (구멍이 난 것처럼 보인다).
// 약속은 props.ts와 같다: 원점은 밑동의 한가운데, +Z가 화면의 앞면.

import { clamp, noise2, rand } from "pixelfx";
import { C } from "../palette";
import { around, model, prism, SINK, tone } from "./props";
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
// ---- 바위

/** 각진 바위. w, d는 바닥에 닿는 너비와 깊이, h는 높이. */
function rock(name: string, w: number, d: number, h: number, seed: number, mossy: boolean): ModelDef {
  const paint: Paint = (t) => {
    const r = rim(t), id = t.box.name.charCodeAt(t.box.name.length - 1);
    // 덩어리마다, 면마다 밝기가 다르다. 윗면은 밝고 밑동은 어둡다.
    let l = 0.52 + (rand(id, r.axis, seed) - 0.5) * 0.2 + noise2(t.x * 0.5 + seed, t.y * 0.5 + t.z * 0.37, seed) * 0.07;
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
  // 위로 갈수록 좁아지는 덩어리들을 저마다 다른 쪽으로 기울여 겹친다. 기운 면들이 만나 깎인 바위의 면처럼 보인다.
  const boxes = [
    b("a", [-w * 0.36, -SINK, -d * 0.4], [w * 0.34, h * 0.7, d * 0.4], [0, a(1, 12), 0]),
    b("b", [-w * 0.3, -SINK, -d * 0.34], [w * 0.22, h * 0.86, d * 0.3], [0, 0, 13 + a(2, 5)]),
    b("c", [-w * 0.14, -SINK, -d * 0.36], [w * 0.36, h * 0.66, d * 0.34], [0, 0, -20 + a(3, 5)]),
    b("d", [-w * 0.26, -SINK, -d * 0.1], [w * 0.24, h * 0.62, d * 0.42], [20 + a(4, 6), 0, 0]),
    b("e", [-w * 0.2, h * 0.2, -d * 0.24], [w * 0.12, h, d * 0.2], [0, 38 + a(5, 14), 0]),
  ];
  return model(name, w > 14 ? boxes : boxes.slice(0, 3));
}

// ---- 잎

/** 잎 덩어리의 칠. lo..hi는 수관의 아래와 위 높이: 위가 밝고 아래와 안쪽이 어둡다. */
export const leafy = (ramp: number[], seed: number, lo: number, hi: number, berries = false): Paint => (t) => {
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

/**
 * 잎 덩어리의 무리. 타원체의 겉을 따라 작은 블록들을 고르게 흩어 놓고 저마다 다른 축으로 돌려서, 둥근 뭉치로 보이게 한다.
 * c는 한가운데, r은 반지름, n은 덩어리 수, size는 덩어리의 반폭.
 */
export function clumps(name: string, c: V3, r: V3, n: number, size: number, seed: number, paint: Paint): BoxDef[] {
  const out: BoxDef[] = [{ name: `${name}_core`, bone: "root", from: [c[0] - r[0] * 0.72, c[1] - r[1] * 0.7, c[2] - r[2] * 0.72], to: [c[0] + r[0] * 0.72, c[1] + r[1] * 0.7, c[2] + r[2] * 0.72], rot: [0, 45, 0], paint }];
  for (let i = 0; i < n; i++) {
    // 황금각으로 겉면에 고르게 흩는다. 맨 아래는 줄기 자리라 비운다.
    const v = 1 - ((i + 0.5) / n) * 1.72, a = i * 2.39996 + seed, q = Math.sqrt(Math.max(0, 1 - v * v)), k = 0.74 + rand(seed, i, 91) * 0.16;
    const hs = size * (0.82 + rand(seed, i, 92) * 0.4), p: V3 = [c[0] + Math.cos(a) * q * r[0] * k, c[1] + v * r[1] * k, c[2] + Math.sin(a) * q * r[2] * k];
    const rot: V3 = [0, 0, 0];
    rot[i % 3] = (rand(seed, i, 93) < 0.5 ? -1 : 1) * (22 + rand(seed, i, 94) * 23);
    out.push({ name: `${name}_${i}`, bone: "root", from: [p[0] - hs, p[1] - hs * 0.86, p[2] - hs], to: [p[0] + hs, p[1] + hs * 0.86, p[2] + hs], rot, paint });
  }
  return out;
}

function bush(name: string, seed: number, berries = false): ModelDef {
  return model(name, clumps(name, [0, 5, 0], [14, 9.5, 9], 11, 4.6, seed, leafy(C.leaf, seed, -2, 15, berries)));
}

/** 활엽수. 줄기 위에 잎 덩어리들이 둥근 수관을 이룬다. */
function broadleaf(name: string, seed: number, autumn: boolean): ModelDef {
  const TRUNK = 58, paint = leafy(autumn ? C.autumn : C.leaf, seed, 50, 100);
  const root: Paint = (t) => tone(C.bark, 0.4 + (t.ny > 0.5 ? 0.12 : 0) + noise2(t.x * 0.6, t.z * 0.6, seed) * 0.1);
  return model(name, [
    ...prism("trunk", "root", 1, [0, (TRUNK - SINK) / 2, 0], 3.2, TRUNK + SINK, bark(seed)),
    ...[40, 165, 250, 320].map((deg, i): BoxDef => ({ name: `root_${i}`, bone: "root", from: [-1.3, -SINK, 2.4], to: [1.3, 2.6 - (i % 2), 5.6], rot: [0, deg, 0], pivot: [0, 0, 0], paint: root })),
    ...clumps(name, [0, 74, 0], [27, 23, 25], 22, 8.4, seed, paint),
  ]);
}

/** 소나무. 층마다 네모 판 둘을 45도 어긋나게 겹쳐 별 모양의 가지 층을 만들고, 위로 갈수록 좁힌다. */
function pine(name: string, seed: number): ModelDef {
  const TIERS = 5, Y0 = 20, RISE = 19, HW = [20, 16.5, 13, 9.5, 6].map((v, i) => v + (rand(seed, i, 81) - 0.5) * 2.4), TOP = Y0 + TIERS * RISE;
  const needles: Paint = (t) => {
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

/** 윗면에 재가 앉은 껍질. */
const cindered = (seed: number): Paint => (t) => {
  if (t.ny > 0.35 || (t.ny > -0.5 && t.fy > 0.8 && noise2(t.x * 0.5 + seed, t.z * 0.5, seed) > 0)) return tone(C.ash, 0.66 + noise2(t.x * 0.4, t.z * 0.4 + t.y * 0.2, seed) * 0.16);
  return tone(C.bark, 0.2 + noise2(t.x * 0.7 + t.z * 0.5, t.y * 0.14, seed) * 0.16 + (rand(fl(t.x + t.z), fl(t.y / 3), seed) > 0.86 ? 0.16 : 0));
};
/** 타고 남은 나무. 잎은 없고, 가지마다 재가 얹혀 있다. */
function snag(name: string, seed: number, tall: number): ModelDef {
  const paint = cindered(seed), R = (i: number, k: number) => rand(seed, i, k), out: BoxDef[] = [
    ...prism("trunk", "root", 1, [0, (tall * 0.6 - SINK) / 2, 0], 3.4, tall * 0.6 + SINK, paint),
    { name: "upper", bone: "root", from: [-2.3, tall * 0.58, -2.3], to: [2.3, tall * 0.9, 2.3], rot: [0, 0, seed % 2 ? 7 : -6], pivot: [0, tall * 0.58, 0], paint },
    { name: "spike", bone: "root", from: [-1.3, tall * 0.84, -1.2], to: [1.3, tall * 1.06, 1.2], rot: [0, 0, seed % 2 ? 13 : -12], pivot: [seed % 2 ? -2 : 2, tall * 0.84, 0], paint },
  ];
  for (let i = 0; i < 4; i++) out.push({ name: `root_${i}`, bone: "root", from: [-1.5, -SINK, 2.4], to: [1.5, 3 - (i % 2), 6.4], rot: [0, 40 + i * 88 + R(i, 70) * 20, 0], pivot: [0, 0, 0], paint });
  // 가지: 좌우와 앞뒤로 번갈아 뻗고, 끝에서 한 번 더 꺾인다
  for (let i = 0; i < 6; i++) {
    const y = tall * (0.36 + i * 0.1), len = (15 - i * 1.4) * (0.8 + R(i, 71) * 0.5), s = i % 2 ? 1 : -1, lift = 18 + R(i, 72) * 26, w = 1.5 - i * 0.12, side = i % 3 !== 2;
    const c = Math.cos((lift * Math.PI) / 180), n = Math.sin((lift * Math.PI) / 180);
    if (side) out.push({ name: `limb_${i}`, bone: "root", from: [s > 0 ? 0 : -len, y - w, -w], to: [s > 0 ? len : 0, y + w, w], rot: [0, 0, s * lift], pivot: [0, y, 0], paint }, { name: `twig_${i}`, bone: "root", from: [s * len * c - w * 0.6, y + len * n - w, -w * 0.6], to: [s * len * c + w * 0.6, y + len * n + len * 0.55, w * 0.6], rot: [0, 0, -s * (10 + R(i, 73) * 24)], pivot: [s * len * c, y + len * n, 0], paint });
    else out.push({ name: `limb_${i}`, bone: "root", from: [-w, y - w, s > 0 ? 0 : -len], to: [w, y + w, s > 0 ? len : 0], rot: [-s * lift, 0, 0], pivot: [0, y, 0], paint }, { name: `twig_${i}`, bone: "root", from: [-w * 0.6, y + len * n - w, s * len * c - w * 0.6], to: [w * 0.6, y + len * n + len * 0.5, s * len * c + w * 0.6], rot: [s * 14, 0, 0], pivot: [0, y + len * n, s * len * c], paint });
  }
  return model(name, out);
}
/** 재를 맞고 시드는 나무. 잎이 듬성하고 윗면마다 재가 앉아 있다. */
function fading(name: string, seed: number): ModelDef {
  const TRUNK = 58, leaf = leafy(C.fade, seed, 46, 100), paint: Paint = (t) => (t.ny > 0.5 && noise2(t.x * 0.3 + seed, t.z * 0.3 + t.y * 0.11, seed + 3) > -0.2 ? tone(C.ash, 0.72 + rand(fl(t.x), fl(t.z), seed) * 0.14) : leaf(t)), wood = cindered(seed);
  return model(name, [
    ...prism("trunk", "root", 1, [0, (TRUNK + 8 - SINK) / 2, 0], 3.1, TRUNK + 8 + SINK, wood),
    ...[30, 150, 245, 330].map((deg, i): BoxDef => ({ name: `root_${i}`, bone: "root", from: [-1.3, -SINK, 2.4], to: [1.3, 2.6 - (i % 2), 5.6], rot: [0, deg, 0], pivot: [0, 0, 0], paint: wood })),
    { name: "limb_a", bone: "root", from: [0, 44, -1.4], to: [22, 47, 1.4], rot: [0, 0, 34], pivot: [0, 45, 0], paint: wood },
    { name: "limb_b", bone: "root", from: [-20, 40, -1.3], to: [0, 43, 1.3], rot: [0, 0, -38], pivot: [0, 41, 0], paint: wood },
    ...clumps(`${name}_a`, [seed % 2 ? 10 : -9, 78, 2], [17, 14, 16], 10, 7.2, seed, paint),
    ...clumps(`${name}_b`, [seed % 2 ? -13 : 13, 66, -2], [13, 11, 13], 8, 6.2, seed + 7, paint),
  ]);
}
/** 재를 뒤집어쓴 마른 덤불. */
function cinderbush(name: string, seed: number): ModelDef {
  const leaf = leafy(C.fade, seed, -3, 13);
  return model(name, clumps(name, [0, 4, 0], [13, 7.6, 8.4], 9, 4.4, seed, (t) => (t.ny > 0.5 ? tone(C.ash, 0.7 + rand(fl(t.x), fl(t.z), seed) * 0.16) : leaf(t))));
}

// ---- 맵의 가장자리: 지나갈 수 없다는 것이 눈에 보이는 것들. 저마다 세 칸 남짓을 막는다 (놓는 곳은 src/maps/hem.ts)

/** 사람 키로 엉킨 가시덤불. */
function thicket(name: string, seed: number): ModelDef {
  const R = (i: number, k: number) => rand(seed, i, k), thorn: Paint = (t) => tone(C.bark, 0.24 + noise2(t.x * 0.2 + seed, t.y * 0.2 + t.z * 0.13, seed) * 0.16 + (t.ny > 0.4 ? 0.12 : 0) + (rand(fl(t.x + t.z), fl(t.y / 2), seed) > 0.9 ? 0.24 : 0)), out: BoxDef[] = [];
  // 줄기: 양쪽에서 휘어 나와 서로 걸린다
  for (let i = 0; i < 9; i++) {
    const x = -44 + i * 11 + (R(i, 201) - 0.5) * 6, h = 38 + R(i, 202) * 22, r = 1.7 + R(i, 203) * 1.1, z = (i % 3) * 7 - 7;
    out.push({ name: `cane_${i}`, bone: "root", from: [x - r, -SINK, z - r], to: [x + r, h, z + r], rot: [(R(i, 204) - 0.5) * 40, 0, (i % 2 ? -1 : 1) * (18 + R(i, 205) * 26)], pivot: [x, 0, z], paint: thorn });
  }
  const leaf = leafy(C.moss, seed, -6, 62), dark = leafy(C.pine, seed + 3, -8, 58, seed % 2 === 1);
  return model(name, [...out, ...clumps(`${name}_l`, [-27, 17, 2], [23, 20, 14], 9, 7, seed, leaf), ...clumps(`${name}_m`, [2, 24, -4], [25, 25, 14], 11, 7.6, seed + 1, dark), ...clumps(`${name}_r`, [29, 15, 3], [22, 19, 13], 9, 6.8, seed + 2, leaf)]);
}
/** 찍어 넘긴 나무: 줄기 셋이 얽혀 길을 막는다. */
function windfall(name: string, seed: number): ModelDef {
  const out: BoxDef[] = [], cut: Paint = (t) => (Math.abs(t.nx) > 0.6 ? tone(C.wood, 0.62 + (fl(Math.hypot(t.fy - 0.5, t.fz - 0.5) * 14) % 2 ? 0.1 : -0.06)) : tone(C.bark, 0.46 + noise2(t.x * 0.05 + seed, (t.y + t.z) * 0.3, seed) * 0.24 + (t.ny > 0.4 ? 0.12 : 0)));
  const log = (i: number, x: number, y: number, z: number, len: number, r: number, yaw: number, tilt: number) => {
    out.push({ name: `log_${i}`, bone: "root", from: [x - len, y - r, z - r], to: [x + len, y + r, z + r], rot: [0, yaw, tilt], paint: cut }, { name: `turn_${i}`, bone: "root", from: [x - len + 1, y - r * 0.93, z - r * 0.93], to: [x + len - 1, y + r * 0.93, z + r * 0.93], rot: [45, yaw, tilt], paint: cut });
  };
  log(0, -2, 8, 9, 54, 9, 4, 1); log(1, 4, 9, -11, 50, 8.4, -7, -3); log(2, 0, 25, 0, 46, 8, 13, 7);
  // 부러진 가지
  for (let i = 0; i < 7; i++) {
    const x = -40 + i * 13, z = i % 2 ? 8 : -9, h = 26 + rand(seed, i, 211) * 22;
    out.push({ name: `limb_${i}`, bone: "root", from: [x - 1.5, 8, z - 1.5], to: [x + 1.5, 8 + h, z + 1.5], rot: [(i % 2 ? 1 : -1) * (12 + rand(seed, i, 212) * 30), 0, (rand(seed, i, 213) - 0.5) * 60], pivot: [x, 8, z], paint: (t) => tone(C.bark, 0.36 + noise2(t.x, t.y * 0.2, seed) * 0.16) });
  }
  return model(name, [...out, ...clumps(`${name}_a`, [32, 34, 2], [19, 14, 17], 10, 6.4, seed, leafy(C.autumn, seed, 14, 52)), ...clumps(`${name}_b`, [46, 14, 12], [13, 13, 12], 7, 5.4, seed + 4, leafy(C.leaf, seed + 4, -2, 30))]);
}
/** 바람이 산처럼 쌓은 재. 삼켜진 나무의 끝이 삐져나와 있다. */
function ashbank(name: string, seed: number): ModelDef {
  const drift: Paint = (t) => tone(C.ash, 0.58 + (t.ny > 0.4 ? 0.1 : -0.08) + noise2(t.x * 0.06 + seed, t.z * 0.08 + t.y * 0.1, seed) * 0.16 + (Math.sin((t.x * 0.24 + t.y * 0.6 + t.z * 0.3) + noise2(t.x * 0.05, t.z * 0.05, seed) * 5) > 0.8 ? 0.08 : 0)), wood = cindered(seed);
  const b = (tag: string, from: V3, to: V3, rot: V3): BoxDef => ({ name: `${name}_${tag}`, bone: "root", from, to, rot, paint: drift });
  const out: BoxDef[] = [
    b("a", [-50, -SINK * 4, -15], [44, 25, 15], [0, 5, -4]), b("b", [-38, -SINK * 4, -13], [48, 30, 11], [6, -8, 5]), b("c", [-24, -SINK * 4, -12], [22, 42, 9], [-5, 12, 3]), b("d", [-52, -SINK * 6, 2], [50, 15, 25], [14, 3, 0]), b("e", [-20, 10, -8], [34, 37, 8], [4, 22, -9]),
  ];
  for (let i = 0; i < 4; i++) {
    const x = -34 + i * 22 + rand(seed, i, 221) * 8, h = 52 + rand(seed, i, 222) * 16;
    out.push({ name: `stick_${i}`, bone: "root", from: [x - 2, 6, -2], to: [x + 2, h, 2], rot: [(rand(seed, i, 223) - 0.5) * 30, 0, (rand(seed, i, 224) - 0.5) * 44], pivot: [x, 6, 0], paint: wood });
  }
  return model(name, out);
}

/** 허리까지 오는 마른 풀 한 무더기. 납작한 잎 다발을 저마다 다른 쪽으로 눕힌다. */
function tallgrass(name: string, seed: number): ModelDef {
  const R = (i: number, k: number) => rand(seed, i, k), out: BoxDef[] = [];
  const blade: Paint = (t) => {
    const up = clamp(t.y / 26), s = rand(fl(t.x * 1.0 + t.z * 1.7), 3, seed);
    return tone(C.straw, 0.2 + up * 0.5 + (s - 0.5) * 0.24 + (t.ny > 0.5 ? 0.14 : 0) + (t.fy > 0.82 && s > 0.5 ? 0.12 : 0));
  };
  for (let i = 0; i < 24; i++) {
    const a = i * 2.39996 + seed, r = Math.sqrt((i + 0.4) / 24), x = Math.cos(a) * r * 14, z = Math.sin(a) * r * 8.6, w = 1 + R(i, 231) * 0.9, h = (18 + R(i, 232) * 13) * (1.08 - r * 0.32);
    const lean = 7 + r * 20 + R(i, 233) * 7, side = Math.abs(Math.cos(a)) > 0.55;
    out.push({ name: `blade_${i}`, bone: "root", from: [x - w, -SINK, z - w * 0.7], to: [x + w, h, z + w * 0.7], rot: side ? [0, 0, Math.cos(a) > 0 ? -lean : lean] : [Math.sin(a) > 0 ? lean : -lean, 0, 0], pivot: [x, 0, z], paint: blade });
    if (i % 3 === 0) out.push({ name: `ear_${i}`, bone: "root", from: [x - w * 0.6, h - 1, z - w * 0.6], to: [x + w * 0.6, h + 5, z + w * 0.6], rot: side ? [0, 0, Math.cos(a) > 0 ? -lean : lean] : [Math.sin(a) > 0 ? lean : -lean, 0, 0], pivot: [x, 0, z], paint: (t) => tone(C.straw, 0.76 + rand(fl(t.y), i, seed) * 0.2) });
  }
  return model(name, out);
}

export const nature: ModelDef[] = [
  tallgrass("tallgrass-0", 5), tallgrass("tallgrass-1", 18),
  thicket("thicket-0", 21), thicket("thicket-1", 34), thicket("thicket-2", 47),
  windfall("windfall-0", 12), windfall("windfall-1", 29),
  ashbank("ashbank-0", 9), ashbank("ashbank-1", 23),
  // 굴러 내려와 박힌 큰 바위
  rock("crag-0", 88, 46, 50, 31, true), rock("crag-1", 74, 40, 62, 42, false),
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
  snag("snag-0", 1, 88),
  snag("snag-1", 4, 70),
  fading("fade-0", 3),
  fading("fade-1", 8),
  cinderbush("bush-3", 11),
  cinderbush("bush-4", 14),
];
