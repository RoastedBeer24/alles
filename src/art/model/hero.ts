// 주인공의 바탕 모델. 한 벌의 뼈대에 부품을 모두 달아 두고, 게임이 고른 외형과 장비대로 골라 입힌다 (src/render/looks.ts).
// 종족마다의 키와 체형도 게임이 마디의 크기를 바꿔 만든다. 여기서는 사람의 몸 하나만 적는다.
// 색은 자리마다의 바탕 색띠(dyes.ts)로 칠한다. 얼굴의 눈코입은 게임이 직접 그려 앞에 붙인다 (faces.ts).
// 모델은 -Z를 본다. 모델의 오른쪽은 +X이므로, 앞에서 보면 화면 왼쪽이 모델의 오른쪽이다. 텍스처는 1단위에 3픽셀.

import { DYED } from "./dyes";
import { flex, hex, leather, mail, mat, on, type Paint, pick, R, ramp, scaly, sculpt, silk, steel, strands } from "./kit";
import { heroAnims } from "./strides";
import type { BoneDef, ModelDef, RGBA, V3 } from "./types";

/** 골반과 목의 높이. */
const HIP = 12.4, N = 23;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  plate: ramp("#3a4264", "#67749c", "#9fb0cc", "#d2deec", "#f4f9ff", "#ffffff"),
  dark: ramp("#1c1a2c", "#2a2840", "#3b3a56", "#53526e", "#74738c"),
  linen: ramp("#8a7f92", "#b8aeb4", "#ddd3ce", "#f4ece0", "#fffaf0"),
  boot: ramp("#24161e", "#432a28", "#6a4430", "#93643f", "#c08e5c"),
  fur: ramp("#3c3038", "#66544e", "#94806e", "#c2ae92", "#e8dabe"),
  straw: ramp("#6a4428", "#a87a3c", "#d8ac58", "#f2d488", "#fff0c0"),
  wood: ramp("#38242a", "#5c3e34", "#865f42", "#ae8558", "#d8b47c"),
  ice: ramp("#2a5aa0", "#4c98dc", "#8cd4f8", "#d4f6ff", "#ffffff"),
};
const gold = mat(R.gold, { edge: 0.24, grain: 0 });
const main = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(DYED.main, { lift: -0.1, ...o });
const accent = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(DYED.accent, { lift: -0.08, fold: 0.12, ...o });
const plate = (o: { trim?: number; lift?: number } = {}) => steel({ ramp: C.plate, ...o });
const linen = (lift = 0) => silk(C.linen, { lift, fold: 0.05 });
/** 매끈한 가죽. 위아래에 박음질 자국이 한 줄씩 있다. */
const hide = (lift = 0): Paint => (t) => {
  const p = on(t);
  if (p.n !== 1 && Math.abs(Math.min(p.top, p.low) - 0.5) < 0.18 && Math.floor(p.u * 3) % 3 !== 0) return R.leather[4];
  return silk(R.leather, { fold: 0.05, lift: lift - 0.04 })(t);
};
const boot = (lift = 0) => silk(C.boot, { lift: -0.06 + lift, fold: 0.05 });
const dark = (lift = 0) => silk(C.dark, { lift: -0.08 + lift, fold: 0.05 });
const scale = (lift = 0) => scaly(DYED.scale, lift);
const skin = (lift = 0): Paint => (t) => pick(DYED.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);
const lock = strands(DYED.hair, N), tip = strands(DYED.tips, N);
const horn = (from: number, to: number): Paint => (t) => {
  const p = on(t), ring = Math.floor(t.fz * (t.box.to[2] - t.box.from[2]) * 2) % 3 === 0;
  return pick(DYED.horn, 0.2 + 0.1 * t.ny + from + (to - from) * t.fz + (p.n === 1 ? 0.06 : 0) - (ring ? 0.18 : 0));
};
const fur = (lift = 0): Paint => (t) => {
  const p = on(t), k = Math.floor(p.u * 1.5), h = Math.abs(Math.sin(k * 12.9 + t.nz * 3 + t.nx * 7));
  return pick(C.fur, 0.5 + lift + 0.14 * t.ny + (h - 0.5) * 0.3 + (p.n !== 1 && p.low < 0.4 + h * 0.6 ? -0.22 : 0));
};
const wood = mat(C.wood, { edge: 0.14, grain: 0.14 });
/** 땋은 마디: 마디 하나가 한 블록이고, 가운데에서 갈라진다. */
const plaited = (r: RGBA[]): Paint => (t) => {
  const p = on(t), c = Math.abs(p.u - p.w / 2);
  return pick(r, 0.52 + 0.14 * t.ny + (p.n === 1 ? 0 : p.v - c * 0.8 < 0.2 ? -0.26 : p.v - c * 0.8 > p.h - 1 ? 0.18 : 0.03));
};
const plait = plaited(DYED.hair), plaitTip = plaited(DYED.tips);

// ==== 머리
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], skin(-0.06));
// 민머리의 정수리
add("scalp", [-4.4, N + 10, -3.6], [4.4, N + 11, 3.4], skin());
add("scalp", [-3.2, N + 11, -2.4], [3.2, N + 11.5, 2.4], skin(0.05));
add("scalp", [-4.6, N + 3.6, 3.4], [4.6, N + 9.6, 4.3], skin(-0.1));

// ---- 귀
pair("ear_round", [4.8, N + 3.2, -0.9], [5.6, N + 5.3, 0.5], skin(-0.02), [0, -18, 0], [4.8, N + 4, -0.9]);
bars("ear_half", [4.6, N + 4.2, -0.5], [7.4, N + 5.4, 1], 0.7, 1.9, skin());
bars("ear_half", [6.6, N + 5.2, 0.5], [8.3, N + 6.1, 1.5], 0.5, 1, skin(0.05));
bars("ear_long", [4.6, N + 4.1, -0.6], [7.6, N + 5.4, 1], 0.75, 2.1, skin());
bars("ear_long", [7, N + 5.2, 0.7], [9.2, N + 6.5, 2.1], 0.6, 1.4, skin(0.03));
bars("ear_long", [8.8, N + 6.3, 1.8], [10.3, N + 7.3, 2.8], 0.45, 0.7, skin(0.08));
bars("ear_big", [4.6, N + 4.2, -0.4], [7.6, N + 5.2, 1.2], 0.8, 3.4, skin());
bars("ear_big", [7.2, N + 5.3, 0.9], [9, N + 6.2, 1.9], 0.6, 2, skin(0.05));
bars("ear_big", [5.4, N + 4.2, -0.8], [7.2, N + 4.8, 0.4], 0.5, 1.6, skin(-0.24));
/** 지느러미 귀: 뼈대 셋과 물빛 막. */
const fin: Paint = (t) => pick(DYED.scale, 0.42 + 0.55 * t.fz + (on(t).low < 0.4 ? -0.2 : 0));
bars("ear_fin", [4.8, N + 5.6, 0], [8.6, N + 8.2, 3.4], 0.6, 0.7, scale(0.1));
bars("ear_fin", [4.8, N + 4.6, 0], [8, N + 5.2, 3.8], 0.55, 0.6, scale(0.1));
bars("ear_fin", [4.7, N + 3.6, 0], [6.6, N + 2.6, 3], 0.5, 0.6, scale(0.1));
bars("ear_fin", [4.8, N + 5.2, 0.1], [7.9, N + 6.6, 3.3], 0.3, 1.7, fin);
bars("ear_fin", [4.8, N + 4.1, 0.1], [6.9, N + 3.9, 3], 0.3, 1.3, fin);

// ---- 뿔과 엄니
bars("horn_swept", [3.4, N + 9, -1.2], [4.8, N + 11.2, 1.6], 1.9, 1.9, horn(0.1, 0.22));
bars("horn_swept", [4.7, N + 11, 1.2], [5.7, N + 12.3, 4.6], 1.5, 1.5, horn(0.22, 0.38));
bars("horn_swept", [5.6, N + 12.2, 4.2], [5.6, N + 14, 7.2], 1.1, 1.1, horn(0.38, 0.58));
bars("horn_swept", [5.6, N + 13.8, 6.8], [5.1, N + 16, 8.6], 0.65, 0.65, horn(0.58, 0.8));
// 숫양처럼 뒤로 넘어갔다가 뺨 옆에서 앞으로 되말린다
([[[3.2, 9.6, -2.6], [4.8, 12, -1.2], 2.1], [[4.7, 11.8, -1.6], [6, 12.6, 1.6], 2], [[5.9, 12.6, 1.2], [6.9, 11.2, 3.8], 1.8], [[6.8, 11.6, 3.6], [7.4, 9, 4.2], 1.6], [[7.3, 9.4, 4.4], [7.7, 7.6, 2.4], 1.3], [[7.6, 7.7, 2.8], [8, 7.6, 0], 1], [[8, 7.4, 0.4], [8.4, 8.8, -1.4], 0.65]] as [V3, V3, number][]).forEach(([p, q, w], i) =>
  bars("horn_curl", [p[0], N + p[1], p[2]], [q[0], N + q[1], q[2]], w, w, horn(0.08 + i * 0.09, 0.16 + i * 0.09)));
// 이마에서 곧게 솟아 끝이 살짝 안으로 굽는다
bars("horn_spire", [2.6, N + 9.6, -3.2], [3.7, N + 12.8, -3], 1.8, 1.8, horn(0.1, 0.24));
bars("horn_spire", [3.6, N + 12.6, -3], [4.2, N + 15.4, -2], 1.35, 1.35, horn(0.24, 0.42));
bars("horn_spire", [4.2, N + 15.2, -2.1], [3.8, N + 17.8, -0.6], 0.95, 0.95, horn(0.42, 0.64));
bars("horn_spire", [3.8, N + 17.6, -0.7], [3.1, N + 19.4, 0.8], 0.55, 0.55, horn(0.64, 0.86));
bars("horn_stub", [3, N + 9.8, -3], [3.9, N + 12.4, -2.6], 1.7, 1.7, horn(0.12, 0.4));
bars("horn_stub", [3.8, N + 12.2, -2.7], [4.1, N + 13.7, -2.1], 1.05, 1.05, horn(0.42, 0.75));
pair("tusks", [1.15, N + 1.5, -4.75], [1.65, N + 2.5, -4.3], () => hex("#fff6e0"));
pair("tusks", [1.22, N + 2.4, -4.72], [1.58, N + 2.9, -4.35], () => hex("#ffffff"));

// ---- 머리카락의 바탕: 정수리와 옆, 뒤통수
add("hair_cap", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
add("hair_cap", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
add("hair_cap", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
// 귀 위로 머리선이 올라간다
pair("hair_cap", [4.6, N + 7, -3.2], [5.6, N + 9.4, 1.2], lock());
pair("hair_cap", [4.6, N + 6.2, 1.1], [5.6, N + 9.4, 4.2], lock());
add("hair_cap", [-5, N + 3.6, 3], [5, N + 9.4, 4.7], lock(-0.02));
bar("tuft", [-0.6, N + 12, -1.4], [-1.8, N + 13.4, -2.8], 0.6, 0.6, lock(0.16));

/** 앞머리 한 가닥: 이마에서 내려와 끝이 뾰족해진다. [x, 끝의 높이, 기울기, 너비] */
const strand = (bone: string, x: number, low: number, a: number, i: number, w = 1) => {
  const z = -5.05 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
  add(bone, [x - 0.95 * w, N + 7.9, z], [x + 0.95 * w, N + 10.4, z + 1.1], lock(0.05), [0, 0, a], piv);
  add(bone, [x - 0.65 * w, N + low + 0.7, z + 0.04], [x + 0.65 * w, N + Math.max(8, low + 0.9), z + 0.9], lock(0.1), [0, 0, a], piv);
  add(bone, [x - 0.32 * w, N + low - 0.1, z + 0.08], [x + 0.32 * w, N + low + 0.8, z + 0.8], tip(0.12), [0, 0, a], piv);
};
const BANGS: Record<string, [number, number, number, number?][]> = {
  swept: [[4.4, 5.4, 10], [3, 7.4, 16], [1.5, 7.6, -14], [-0.2, 7, -18], [-1.9, 6.3, -20], [-3.5, 5.6, -17], [-4.6, 4.6, -8]],
  even: [[4.5, 5.2, 4], [3, 6.2, 2, 1.1], [1.3, 6.5, 1, 1.1], [-0.4, 6.3, 0, 1.1], [-2, 6.5, -1, 1.1], [-3.5, 6.1, -2, 1.1], [-4.7, 5.1, -4]],
  parted: [[0.7, 8.3, 42], [1.8, 7.4, 30], [3.1, 6.2, 17], [4.6, 4.2, 7], [-0.7, 8.3, -42], [-1.8, 7.4, -30], [-3.1, 6.2, -17], [-4.6, 4.2, -7]],
  veil: [[4.4, 5.6, 8], [3, 7.3, 15], [1.5, 7.6, -14], [0, 6.2, -20], [-1.5, 4.2, -17, 1.1], [-3, 2.6, -9, 1.15], [-4.4, 2, -3, 1.1]],
  wild: [[4.6, 5.6, 15], [3.1, 7.2, -14], [1.7, 6.2, 12], [0, 7.3, -18], [-1.6, 6.1, 9], [-3.1, 7, -18], [-4.5, 5.4, -8]],
  back: [[3.9, 5.9, 12, 0.7]],
};
for (const [id, list] of Object.entries(BANGS)) list.forEach(([x, low, a, w], i) => strand(`bang_${id}`, x, low, a, i, w));
// 넘긴 머리: 이마 위의 머리선이 뒤로 솟는다
([[-3.6, 9.4], [-1.2, 9.7], [1.2, 9.6], [3.6, 9.3]] as const).forEach(([x, y], i) => add("bang_back", [x - 1.35, N + y - 0.9, -4.9], [x + 1.35, N + y + 2.4, -3.1], lock(0.06 + (i % 2) * 0.05), [-24, 0, x * -2]));
// 삐죽 머리의 정수리
([[-3, 11, -1.6, 24], [-0.4, 11.8, -0.6, -8], [2.6, 11.2, 0.6, -26], [-1.8, 11.4, 2, 14], [1.4, 11.6, 2.6, -14]] as const).forEach(([x, y, z, a], i) => {
  add("tuft_wild", [x - 0.95, N + y - 0.6, z - 0.95], [x + 0.95, N + y + 1.5, z + 0.95], lock(0.08), [i % 2 ? 16 : -12, 0, a], [x, N + y - 0.6, z]);
  add("tuft_wild", [x - 0.5, N + y + 1.3, z - 0.5], [x + 0.5, N + y + 2.6, z + 0.5], tip(0.12), [i % 2 ? 16 : -12, 0, a], [x, N + y - 0.6, z]);
});
// 귀 앞의 옆머리: 긴 것과 짧은 것. 뺨의 앞쪽은 비워 둔다 (여기까지 덮으면 옆에서 볼 때 얼굴이 없는 상자로 보인다)
for (const side of ["side_long", "side_short"]) pair(side, [4.45, N + 7.2, -4.65], [5.55, N + 9.4, -2.5], lock(0.02));
pair("side_long", [4.4, N + 3, -2.9], [5.6, N + 7.4, -1], lock(0.03));
pair("side_long", [4.6, N + 0.2, -2.8], [5.45, N + 3.1, -1.4], lock(0.1));
pair("side_long", [4.8, N - 2, -2.7], [5.3, N + 0.4, -1.7], tip(0.12));
pair("side_short", [4.5, N + 4.6, -2.8], [5.55, N + 7.4, -1.1], lock(0.03));
pair("side_short", [4.65, N + 3.2, -2.7], [5.35, N + 4.8, -1.5], tip(0.08));

// ---- 뒷머리
// 짧은 머리: 목덜미로 갈수록 좁아지고 끝이 뻗친다
add("hair_short", [-4.6, N + 1.8, 2.6], [4.6, N + 4, 4.6], lock(-0.02));
pair("hair_short", [4.4, N + 3.4, 1], [5.4, N + 6.4, 4.4], lock(0.02));
([[-3.4, 0.9, 12], [-1.1, 0.3, 4], [1.2, 0.5, -5], [3.4, 1, -13]] as const).forEach(([x, low, a]) => add("hair_short", [x - 1.15, N + low, 2.9], [x + 1.15, N + 2.4, 4.4], tip(0.02), [16, 0, a], [x, N + 2.4, 3.6]));
// 단발: 턱 높이에서 가지런하고 끝이 안으로 말린다
add("hair_bob", [-5, N + 0.4, 2.6], [5, N + 4, 5], lock());
pair("hair_bob", [4.4, N + 1, -1.8], [5.9, N + 6.6, 4.6], lock(0.02));
pair("hair_bob", [4.2, N - 0.4, -2.2], [5.7, N + 1.2, 4.4], tip(0.04));
add("hair_bob", [-4.7, N - 0.6, 2.4], [4.7, N + 0.6, 4.8], tip(0.02));
// 긴 머리와 땋은 머리가 함께 쓰는 옆: 귀 뒤로 갈수록 길어지는 층
for (const id of ["long", "mane"])
  ([[0.4, 1.8, 0.8], [1.7, 3.2, -1.2], [3.1, 4.7, -3]] as const).forEach(([z0, z1, low], i) => {
    const out = 5.6 - (i % 2) * 0.15;
    pair(`hair_${id}`, [4.3, N + low + 1, z0], [out, N + 6.4, z1], lock(0.03));
    pair(`hair_${id}`, [4.6, N + low, z0 + 0.35], [out - 0.15, N + low + 1.1, z1 - 0.3], tip(0.05));
  });
add("hair_long", [-5, N, 3.2], [5, N + 4, 5], lock(-0.02));
add("long_a", [-4.8, N - 5, 3.5], [4.8, N + 1, 5.3], lock(0.01));
add("long_a", [-3.4, N - 4.4, 5.1], [3.4, N + 0.6, 5.8], lock(0.06));
([[-4.7, 3.1, 3.6], [-1.6, 3.2, 5], [1.6, 3.1, 3.2]] as const).forEach(([x, w, l], i) => {
  add("long_b", [x, N - 5 - l, 3.6 + (i % 2) * 0.2], [x + w, N - 4.8, 5.2 + (i % 2) * 0.2], lock(0.03));
  add("long_b", [x + 0.7, N - 6.8 - l, 3.8], [x + w - 0.7, N - 4.8 - l, 4.9], tip(0.05));
});
// 높이 묶은 머리: 고리와 끈, 두 마디로 흔들리는 가닥
pair("hair_tail", [4.3, N + 2.8, 1.8], [5.3, N + 6.4, 4.3], lock(0.02));
add("hair_tail", [-4.6, N + 2.2, 3], [4.6, N + 3.8, 4.5], lock(0.04));
add("hair_tail", [-1.9, N + 9, 3.6], [1.9, N + 12.6, 5], lock(0.05));
bar("hair_tail", [0, N + 10.9, 4.4], [0, N + 11.3, 5.7], 2.6, 2.6, gold);
bars("hair_tail", [0.8, N + 11.2, 5.4], [3.4, N + 9, 6.4], 0.4, 1.1, accent({ trim: 0.3 }));
add("tail_a", [-2, N + 8.4, 4.9], [2, N + 12.4, 7.3], lock(0.06));
add("tail_a", [-2.6, N + 1, 5.3], [2.6, N + 9, 7.6], lock(0.03));
add("tail_a", [-1.6, N + 2, 7.3], [1.6, N + 10.4, 8.2], lock(0.1));
add("tail_b", [-2.3, N - 4.6, 5.5], [2.3, N + 1.2, 7.4], lock(0.03));
pair("tail_b", [1.9, N - 3.6, 5.9], [2.9, N + 1, 7.1], lock(0.1));
add("tail_b", [-1.5, N - 7.2, 5.8], [0.4, N - 4.4, 7.2], tip(0.08));
add("tail_b", [0.3, N - 6.2, 5.7], [1.6, N - 4.4, 7.1], tip(0.12));
// 양 갈래: 귀 위에서 묶어 늘어뜨린다
pair("hair_twin", [4.3, N + 2.8, 1.8], [5.3, N + 6.4, 4.3], lock(0.02));
add("hair_twin", [-4.6, N + 2.2, 3], [4.6, N + 3.8, 4.5], lock(0.04));
pair("hair_twin", [5, N + 7.2, 1.4], [6.8, N + 9.8, 4], accent({ trim: 0.5 }));
bars("hair_twin", [6.2, N + 9.2, 2.6], [8.6, N + 11.6, 2.8], 1.6, 0.6, accent({ lift: 0.06 }));
bars("hair_twin", [6.4, N + 9, 2.8], [9.4, N + 9.2, 3.2], 1.4, 0.6, accent({ lift: 0.02 }));
bars("twinR", [6.3, N + 9.4, 2.7], [8.5, N + 2.4, 3], 2.9, 2.9, lock(0.04));
bars("twinR", [8.3, N + 3.4, 3], [8.9, N - 2.6, 3.1], 2.4, 2.5, lock(0.07));
bars("twinR", [7.4, N + 5, 3.4], [7.7, N - 3.4, 3.6], 1.3, 1.6, lock(0.12));
bars("twinR", [8.9, N - 2, 3], [8.4, N - 5.2, 3.2], 1.6, 1.7, tip(0.06));
bars("twinR", [8.5, N - 4.6, 3.1], [7.9, N - 6.8, 3.4], 0.9, 1, tip(0.12));
// 땋은 머리: 목덜미에서 한 갈래로 굵게
add("hair_braid", [-4.7, N + 1.2, 3], [4.7, N + 3.8, 4.8], lock());
pair("hair_braid", [4.3, N + 2, 0.8], [5.4, N + 6.4, 4.4], lock(0.02));
add("hair_braid", [-2.6, N - 0.6, 3.4], [2.6, N + 1.6, 5.4], lock(0.04));
for (let i = 0; i < 3; i++) add("braid_a", [-1.9 + i * 0.1, N - 2.6 - i * 2, 3.6], [1.9 - i * 0.1, N - 0.4 - i * 2, 6 - i * 0.1], plait);
for (let i = 3; i < 6; i++) add("braid_b", [-1.9 + i * 0.14, N - 2.6 - i * 2, 3.7], [1.9 - i * 0.14, N - 0.4 - i * 2, 5.9 - i * 0.14], i === 5 ? plaitTip : plait);
add("braid_b", [-1.3, N - 13.4, 3.7], [1.3, N - 12.4, 5.3], gold);
bars("braid_b", [0, N - 12.8, 5.2], [2.4, N - 11.8, 5.7], 0.4, 1.4, accent());
add("braid_b", [-0.9, N - 15.6, 3.9], [0.9, N - 13.3, 5.1], tip(0.1));
// 올림머리
pair("hair_bun", [4.3, N + 2.8, 1.8], [5.3, N + 6.4, 4.3], lock(0.02));
add("hair_bun", [-4.5, N + 2.4, 3], [4.5, N + 3.8, 4.5], lock(0.04));
add("bun", [-2.4, N + 10.4, 2.2], [2.4, N + 14, 6.8], plait);
add("bun", [-1.8, N + 13.8, 2.8], [1.8, N + 14.8, 6.2], lock(0.12));
add("bun", [-2.9, N + 11, 3], [2.9, N + 13.2, 6], plait, [0, 45, 0]);
add("bun", [-2.7, N + 10.2, 2], [2.7, N + 10.9, 6.9], accent({ trim: 0.3 }));
// 갈기머리: 사방으로 뻗친 굵은 가닥
add("hair_mane", [-5, N, 3], [5, N + 4, 5.2], lock(-0.02));
([[4.6, 8, 1.4, 7.6, 5.8, 3.6], [4.6, 5.4, 2, 7.8, 2.6, 4], [4.2, 2.6, 2.6, 7, -1, 4.8]] as const).forEach(([x, y, z, x1, y1, z1], i) => bars("hair_mane", [x, N + y, z], [x1, N + y1, z1], 1.8, 1.9 - i * 0.1, i === 2 ? tip(0.04) : lock(0.06)));
([[-3, 9, 25], [0, 10, 0], [3, 9, -25]] as const).forEach(([x, y, a]) => add("hair_mane", [x - 1.4, N + y - 5, 4.4], [x + 1.4, N + y, 6.4], lock(0.04), [18, 0, a * 0.4], [x, N + y, 4.4]));
add("mane_a", [-4.6, N - 4, 3.6], [4.6, N + 1, 6], lock(0.02));
([[-3.9, -3.4, 16], [-1.4, -5.4, 5], [1.3, -4.8, -6], [3.9, -3.2, -17]] as const).forEach(([x, low, a]) => {
  add("mane_a", [x - 1.3, N + low - 1.4, 3.9], [x + 1.3, N - 1, 6.2], lock(0.05), [8, 0, a], [x, N - 1, 5]);
  add("mane_a", [x - 0.7, N + low - 3, 4.3], [x + 0.7, N + low - 1.2, 5.7], tip(0.06), [8, 0, a], [x, N - 1, 5]);
});
// 바짝 깎은 머리: 옆은 까끌하게, 위만 조금 길다
const shaved: Paint = (t) => pick(DYED.hair, 0.2 + ((Math.floor(t.x * 3 + 60) + Math.floor(t.y * 3) + Math.floor(t.z * 3 + 60)) & 1 ? 0.1 : -0.06));
pair("hair_crop", [4.7, N + 5, -2.6], [5.15, N + 9.2, 3.8], shaved);
pair("hair_crop", [4.7, N + 7.4, -3.9], [5.13, N + 9.2, -2.6], shaved);
add("hair_crop", [-4.9, N + 3.4, 3.4], [4.9, N + 9.2, 4.05], shaved);
add("hair_crop", [-5.2, N + 9, -4.6], [5.2, N + 10.8, 4.1], lock(-0.02));
add("hair_crop", [-3.8, N + 10.8, -3.4], [3.8, N + 11.6, 3.2], lock(0.05));

// ---- 수염
add("beard_goatee", [-1.6, N - 0.8, -4.9], [1.6, N + 1, -3.6], lock(0.02));
add("beard_goatee", [-0.9, N - 2.4, -4.8], [0.9, N - 0.6, -3.8], tip(0.06));
const chin = (bone: string) => {
  pair(bone, [3.4, N + 1.6, -4.8], [5.2, N + 6, -2.4], lock(0.02));
  add(bone, [-4.3, N - 0.6, -5], [4.3, N + 1.6, -2.6], lock(0.02));
  pair(bone, [0.05, N + 2.5, -5.05], [2.4, N + 3.5, -4.35], lock(0.12), [0, 0, -14]);
  pair(bone, [2, N + 1.4, -5], [3.5, N + 2.9, -4.35], lock(0.08), [0, 0, -30]);
};
chin("beard_full");
add("beard_full", [-3.3, N - 3, -4.9], [3.3, N - 0.4, -3], lock(0.04));
add("beard_full", [-1.9, N - 4.8, -4.8], [1.9, N - 2.8, -3.3], tip(0.06));
chin("beard_braided");
add("beard_braided", [-3, N - 2.4, -4.9], [3, N - 0.4, -3], lock(0.04));
pair("beard_braided", [0.5, N - 4.6, -5], [2.5, N - 2.2, -3.3], plait);
pair("beard_braided", [0.6, N - 6.6, -5], [2.4, N - 4.5, -3.4], plait);
pair("beard_braided", [0.7, N - 7.4, -5.05], [2.3, N - 6.5, -3.4], gold);
pair("beard_braided", [0.95, N - 8.6, -4.8], [2.05, N - 7.3, -3.7], tip(0.1));

// ---- 장신구
const rim = () => R.gold[2];
for (const s of [1, -1]) {
  const x = s * 2.55;
  add("charm_glasses", [x - 2, N + 6.1, -5.5], [x + 2, N + 6.5, -5.15], rim);
  add("charm_glasses", [x - 2, N + 2.9, -5.5], [x + 2, N + 3.3, -5.15], rim);
  for (const e of [-1, 1]) add("charm_glasses", [x + e * 2 - 0.2, N + 3.1, -5.5], [x + e * 2 + 0.2, N + 6.3, -5.15], rim);
}
add("charm_glasses", [-0.6, N + 4.9, -5.5], [0.6, N + 5.3, -5.15], rim);
pair("charm_glasses", [4.6, N + 4.9, -5.3], [5, N + 5.3, 0], rim);
add("charm_patch", [-4.3, N + 3, -5.3], [-0.9, N + 6.8, -4.5], (t) => (on(t).side < 0.4 || on(t).top < 0.4 || on(t).low < 0.4 ? C.dark[2] : C.dark[1]));
add("charm_patch", [-3.6, N + 2.4, -5.2], [-1.6, N + 3.1, -4.5], () => C.dark[1]);
add("charm_patch", [-5.2, N + 6.8, -5.15], [5.2, N + 7.4, -4.4], () => C.dark[1], [0, 0, 12]);
add("charm_earring", [5.2, N + 1.2, -0.8], [5.6, N + 3, -0.2], gold);
add("charm_earring", [5, N + 0.2, -1], [5.8, N + 1.3, 0], (t) => pick(DYED.accent, 0.55 + 0.3 * (t.fy - 0.3)));
add("charm_earring", [-5.6, N + 1.2, -0.8], [-5.2, N + 3, -0.2], gold);
add("charm_earring", [-5.8, N + 0.2, -1], [-5, N + 1.3, 0], (t) => pick(DYED.accent, 0.55 + 0.3 * (t.fy - 0.3)));
bars("charm_ribbon", [0.4, N + 12.4, -1.4], [3.6, N + 14.4, -1.2], 0.7, 2.2, accent({ lift: 0.04 }));
bars("charm_ribbon", [0.4, N + 12, -1.2], [3, N + 11.8, 0.6], 1.6, 0.5, accent({ lift: 0.1 }));
add("charm_ribbon", [-0.8, N + 11.8, -2], [0.8, N + 13.2, -0.6], accent({ lift: 0.16 }));
for (let i = 0; i < 5; i++) {
  const a = (i / 5) * Math.PI * 2 + 0.3, x = 4.3 + Math.cos(a) * 0.95, y = N + 9 + Math.sin(a) * 0.95;
  add("charm_flower", [x - 0.55, y - 0.55, -5.75], [x + 0.55, y + 0.55, -5.15], (t) => pick(DYED.accent, 0.62 + 0.3 * t.fy));
}
add("charm_flower", [3.85, N + 8.55, -6], [4.75, N + 9.45, -5.6], () => R.gold[4]);
add("charm_flower", [4.8, N + 7.2, -5.6], [5.9, N + 8, -5.2], () => hex("#5cae5a"), [0, 0, -30]);
add("charm_band", [-5.3, N + 7.6, -5.35], [5.3, N + 8.8, 4.9], (t) => (t.nz < -0.5 && Math.abs(t.x) < 0.9 ? R.gold[Math.abs(t.x) < 0.4 ? 4 : 3] : accent({ fold: 0 })(t)));
bars("charm_band", [0.4, N + 8.2, 4.8], [2.2, N + 4.8, 6.6], 1.1, 0.4, accent());

// ---- 모자: 위저드의 뾰족 모자, 바드의 깃털 베레모
add("hat", [-7.6, N + 9.4, -7.2], [7.6, N + 10.2, 7.6], main({ trim: 0.3, fold: 0 }));
add("hat", [-6.4, N + 9.9, -6.2], [6.4, N + 10.6, 6.4], main({ fold: 0, lift: -0.02 }));
add("hat", [-5.3, N + 10.4, -5.2], [5.3, N + 13.4, 5.2], main());
add("hat", [-5.6, N + 10.5, -5.6], [5.6, N + 11.9, 5.5], accent({ trim: 0.35, fold: 0 }));
add("hat", [-3.6, N + 13.2, -2.8], [3.6, N + 16.6, 4], main({ lift: -0.02 }), [-8, 0, 4]);
add("hat", [-2.2, N + 16, -0.2], [2.4, N + 19.6, 4], main({ lift: 0.02 }), [-24, 0, 8]);
add("hat", [-1, N + 18.4, 2.8], [1.4, N + 21, 5.4], main({ lift: 0.08 }), [-50, 0, 8]);
add("hat", [-1, N + 10.3, -6.1], [1, N + 12.1, -5.5], gold);
add("beret", [-5.4, N + 9.8, -4.6], [5.4, N + 11, 5], main({ trim: 0.4, fold: 0 }));
add("beret", [-5, N + 10.6, -4.6], [6.8, N + 13, 5.4], main(), [0, 0, -9]);
bar("beret", [4.6, N + 11.4, -3], [7.4, N + 15, 1.4], 0.5, 1.6, linen(0.1));
bar("beret", [7.2, N + 14.6, 1], [8, N + 15.8, 4.4], 0.4, 1.2, linen(0.18));
add("beret", [3.9, N + 10.6, -4.2], [5.3, N + 12, -2.8], gold);

// ---- 마을 사람과 무뢰배의 차림: 밀짚모자, 머릿수건, 복면, 붕대
const straw: Paint = (t) => {
  const p = on(t), k = (Math.floor(p.u * 1.5) + Math.floor(p.v * 1.5)) % 3;
  return pick(C.straw, 0.56 + 0.14 * t.ny + (k === 0 ? -0.18 : k === 1 ? 0.08 : 0) - (p.n === 1 && p.side < 0.4 ? 0.2 : 0));
};
add("straw", [-7.8, N + 9.5, -7.4], [7.8, N + 10.2, 7.8], straw);
add("straw", [-8.4, N + 9.2, -4], [8.4, N + 9.8, 4.6], straw);
add("straw", [-5.2, N + 10, -4.9], [5.2, N + 12.4, 5.1], straw);
add("straw", [-3.9, N + 12.2, -3.7], [3.9, N + 13.4, 4], straw);
add("straw", [-5.45, N + 10.1, -5.15], [5.45, N + 11.2, 5.35], accent({ fold: 0 }));
add("kerchief", [-5.7, N + 8.4, -4.6], [5.7, N + 10.9, 5], accent({ fold: 0.05, lift: -0.02 }));
add("kerchief", [-4.8, N + 10.7, -3.8], [4.8, N + 12, 4.4], accent({ fold: 0.05, lift: 0.02 }));
add("kerchief", [-3.4, N + 11.8, -2.6], [3.4, N + 12.6, 3.4], accent({ fold: 0, lift: 0.06 }));
add("kerchief", [-5.3, N + 4.6, 3.4], [5.3, N + 9.6, 5.2], accent({ lift: -0.06 }));
bars("kerchief", [0.4, N + 5.4, 5.2], [2.6, N + 3, 6.2], 1.5, 0.5, accent({ lift: 0.02 }));
add("mask", [-5.25, N + 0.4, -4.95], [5.25, N + 3.5, 3.9], accent({ lift: -0.04 }));
add("mask", [-4.3, N - 0.6, -4.9], [4.3, N + 0.7, 2.4], accent({ lift: -0.1 }));
add("mask", [-2.6, N - 1.6, -4.7], [2.6, N - 0.3, -2.6], accent({ lift: -0.14 }));
bars("mask", [0.4, N + 2.2, 5], [2.4, N - 0.4, 6.2], 1.2, 0.45, accent({ lift: 0.02 }));
add("bandage", [-5.75, N + 7.8, -5.45], [5.75, N + 9.3, 5.1], linen(0.02), [0, 0, 5]);
add("bandage", [-5.7, N + 8.5, -5.4], [5.7, N + 9.9, 5], linen(-0.06), [0, 0, -7]);
add("bandage", [2.4, N + 8.5, -5.65], [4.2, N + 9.7, -5.3], () => R.red[2], [0, 0, 8]);

// ==== 몸통
add("neck", [-1.4, N - 1.6, -1.3], [1.4, N + 0.6, 1.4], skin(-0.12));
add("neck_scale", [-1.55, N - 1.4, -0.9], [1.55, N + 0.5, 1.55], scale(0.1));
add("waist", [-2.6, HIP + 0.4, -1.9], [2.6, HIP + 5.4, 1.9], main({ fold: 0, lift: -0.16 }));
/** 윗옷: 목 아래로 파인 깃과 금단, 가운데 여밈. */
const tunic: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (N - 1);
  if (t.nz < -0.5 && y > -2.6 + x * 1.5) return y > -1.9 + x * 1.5 ? pick(C.linen, 0.8) : R.gold[3];
  if (t.nz < -0.5 && x < 0.34) return DYED.main[1];
  return main({ fold: 0.03 })(t);
};
add("chest", [-3.3, HIP + 4.8, -2.1], [3.3, N - 1, 2.2], tunic);
add("belt", [-2.9, HIP + 0.4, -2.3], [2.9, HIP + 1.6, 2.3], boot(0.02));
add("belt", [-0.95, HIP + 0.1, -2.8], [0.95, HIP + 1.9, -2.2], (t) => (Math.abs(t.x) < 0.42 && Math.abs(t.y - HIP - 1) < 0.42 ? DYED.accent[3] : gold(t)));
add("belt", [1.9, HIP - 1, -3.1], [3.3, HIP + 0.7, -2], leather({ lift: 0.1, stitch: true }));
// 골반: 바지의 윗부분
add("hips", [-2.8, HIP - 1.4, -1.9], [2.8, HIP + 0.6, 1.9], dark());

// ---- 목도리: 목을 두르고 두 갈래가 등 뒤로 날린다
add("scarf", [-3.5, N - 1.9, -2.9], [3.5, N - 0.6, 3.1], accent());
add("scarf", [-2.7, N - 0.9, -2.3], [2.7, N + 0.2, 2.6], accent({ lift: 0 }));
add("scarf", [-2.9, N - 2.7, -3.6], [0.8, N - 1.1, -2.7], accent({ lift: -0.02 }), [0, 0, 14]);
bar("scarf_tail", [2.4, N - 1.2, 2.8], [3.4, N - 7.4, 4.4], 1.9, 0.5, accent());
bar("scarf_tail", [-2.4, N - 1.2, 2.8], [-3.6, N - 6.2, 4.2], 1.7, 0.5, accent());
bar("scarf_end", [3.4, N - 7.2, 4.3], [4, N - 12.6, 5.2], 2.1, 0.45, accent({ lift: 0 }));
bar("scarf_end", [-3.6, N - 6, 4.1], [-4.2, N - 10.6, 5], 1.9, 0.45, accent({ lift: 0 }));
bar("scarf_end", [4, N - 12.4, 5.2], [4.1, N - 13.6, 5.4], 1.5, 0.4, gold);
bar("scarf_end", [-4.2, N - 10.4, 5], [-4.3, N - 11.6, 5.2], 1.4, 0.4, gold);

// ---- 가죽: 조끼와 어깨끈
const vest: Paint = (t) => {
  const p = on(t);
  if (t.nz < -0.5 && Math.abs(t.x) < 0.8 && Math.floor(t.y * 1.5) % 2) return R.gold[2];
  if (p.n !== 1 && (p.low < 0.4 || p.side < 0.34)) return R.leather[p.low < 0.4 ? 1 : 3];
  return silk(R.leather, { fold: 0.04, lift: -0.06 })(t);
};
add("vest", [-3.5, HIP + 4.6, -2.5], [3.5, N - 2.2, 2.6], vest);
add("vest", [-2.85, HIP + 1.4, -2.2], [2.85, HIP + 4.8, 2.2], vest);
pair("vest", [2, N - 2.8, -2.6], [3.4, N - 0.8, 2.7], leather({ lift: 0.06 }));
add("vest", [-3.7, HIP + 7, -2.85], [3.7, HIP + 8.1, -2.3], leather({ stitch: true, lift: -0.1 }), [0, 0, -32]);
add("vest", [-0.6, HIP + 6.8, -3.1], [0.6, HIP + 8, -2.6], gold, [0, 0, -32]);

// ---- 비늘 갑옷
add("scales", [-3.5, HIP + 4.6, -2.6], [3.5, N - 1.7, 2.7], scaly(C.plate, -0.04));
add("scales", [-2.9, HIP + 1.4, -2.2], [2.9, HIP + 4.8, 2.2], scaly(C.plate, -0.12));
add("scales", [-3.6, N - 2.5, -2.8], [3.6, N - 1.4, 2.9], gold);
// ---- 흉갑: 가운데 능선과 금테
const breast: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (HIP + 5);
  if (t.nz < -0.5 && (y < 0.4 || Math.abs(y - 0.9 - x * 0.55) < 0.2)) return R.gold[x < 1.6 ? 4 : 3];
  return plate()(t);
};
add("breast", [-3.4, HIP + 5, -2.9], [3.4, N - 1.4, -1.9], breast);
add("breast", [-2.6, HIP + 6, -3.4], [2.6, N - 2, -2.8], breast);
add("breast", [-2.7, HIP + 1.6, -2.4], [2.7, HIP + 5.1, -1.7], plate({ trim: 0.4, lift: -0.06 }));
add("breast", [-3.3, HIP + 5, 2], [3.3, N - 1.4, 2.8], plate({ trim: 0.4 }));
pair("breast", [3.2, HIP + 5.2, -2], [3.6, HIP + 7.4, 2.2], leather({ lift: 0.06 }));
// 허리 아래의 사슬과 옆구리의 판
add("tasset", [-3.1, HIP - 2, -2.2], [3.1, HIP + 0.6, 2.2], mail);
pair("tasset", [3.1, HIP - 2.8, -1.9], [3.8, HIP + 0.7, 1.9], plate({ trim: 0.5 }), [0, 0, 15], [3.1, HIP + 0.7, 0]);
pair("tasset", [1.1, HIP - 2.6, -2.9], [3.2, HIP + 0.6, -2.3], plate({ trim: 0.5 }), [-10, 0, 6], [2, HIP + 0.6, -2.3]);

// ---- 아랫자락. 앞이 트인 겉옷
const coat = (o = {}) => main({ trim: 0.6, fold: 0.1, ...o });
const V = (x: number, y: number, z: number): V3 => [x, y, z];
pair("coat", [1.5, HIP - 6.2, -2.7], [3.7, HIP + 0.5, -2.2], coat(), [-8, 0, 9], V(2.6, HIP + 0.5, -2.2));
pair("coat", [2.9, HIP - 7, -2.3], [3.4, HIP + 0.5, 2.4], coat(), [0, 0, 12], V(2.9, HIP + 0.5, 0));
pair("coat", [0.4, HIP - 7.6, 2.2], [3.7, HIP + 0.5, 2.7], coat(), [10, 0, 5], V(2.2, HIP + 0.5, 2.2));
// 짧은 치마: 주름 잡힌 옷단
const pleat: Paint = (t) => {
  const p = on(t), k = ((p.u % 1.6) + 1.6) % 1.6;
  if (p.n !== 1 && p.low < 0.6) return R.gold[p.low < 0.3 ? 2 : 3];
  return pick(DYED.main, 0.5 + (p.n === 1 ? 0 : (k < 0.4 ? -0.24 : k < 0.8 ? 0.14 : 0) + 0.14 * (p.v / p.h - 0.5)));
};
add("kilt", [-3.35, HIP - 2.2, -2.4], [3.35, HIP + 0.8, 2.4], pleat);
add("kilt", [-3.8, HIP - 4.6, -2.9], [3.8, HIP - 2, 2.9], pleat);
// 긴 로브: 앞이 트이고 바닥 가까이까지 퍼진다. 가운데에는 밝은 속자락
add("robe", [-3, HIP - 5, -2.2], [3, HIP + 0.8, 2.2], main({ fold: 0.06, lift: -0.18 }));
add("robe", [-2.9, 2.6, -2.6], [2.9, HIP - 4.6, 2.6], main({ fold: 0.08, lift: -0.22 }));
pair("robe", [1, 1.6, -3.1], [3.9, HIP + 0.6, -2.5], coat({ trim: 0.9 }), [-7, 0, 6], V(2.4, HIP + 0.6, -2.5));
pair("robe", [2.9, 1.5, -2.7], [3.5, HIP + 0.6, 2.7], coat({ trim: 0.9 }), [0, 0, 9], V(2.9, HIP + 0.6, 0));
pair("robe", [0, 1.5, 2.4], [3.9, HIP + 0.6, 3], coat({ trim: 0.9 }), [8, 0, 4], V(1.8, HIP + 0.6, 2.4));
add("robe", [-1.5, 3.4, -3.3], [1.5, HIP + 0.4, -2.8], accent({ trim: 0.8, fold: 0.06 }), [-6, 0, 0], V(0, HIP + 0.4, -2.8));
// 로브의 가슴: 넓은 깃이 겹쳐 내려온다
pair("robe_top", [0.5, HIP + 4.4, -2.75], [2.2, N - 0.8, -2.1], coat({ trim: 0, lift: 0 }), [0, 0, 11]);
pair("robe_top", [0, HIP + 4.8, -2.9], [0.6, N - 0.9, -2.3], gold, [0, 0, 11]);
add("robe_top", [-3.5, N - 1.8, -2.4], [3.5, N - 0.7, 2.7], main({ lift: 0, fold: 0 }));
add("robe_top", [-3, HIP + 1.4, -2.3], [3, HIP + 3, 2.3], accent({ fold: 0 }));
// 앞치마 천: 문장을 단 긴 천이 앞뒤로 늘어진다
const banner: Paint = (t) => {
  const d = Math.abs(t.x) + Math.abs(t.y - (HIP - 2.6));
  return Math.abs(t.nz) > 0.5 && ((d > 0.7 && d < 1.1) || d < 0.35) ? R.gold[4] : accent({ trim: 0.6 })(t);
};
add("tabard", [-1.5, HIP - 6.4, -3.05], [1.5, HIP + 0.4, -2.55], banner, [-4, 0, 0], V(0, HIP + 0.4, -2.6));
add("tabard", [-1.7, HIP - 6.8, 2.6], [1.7, HIP + 0.4, 3.1], banner, [5, 0, 0], V(0, HIP + 0.4, 2.6));
// 신의 문장을 건 어깨띠
add("stole", [-3.6, N - 1.8, -2.7], [3.6, N - 0.5, 2.9], linen());
pair("stole", [1.2, HIP + 2, -3.7], [2.7, N - 0.6, -3], (t) => (on(t).low < 0.8 ? R.gold[3] : on(t).side < 0.3 ? R.gold[3] : linen()(t)));
add("stole", [-0.9, N - 4.4, -3.9], [0.9, N - 2.6, -3.3], gold, [0, 0, 45]);
add("stole", [-0.45, N - 3.95, -4.1], [0.45, N - 3.05, -3.8], () => R.gold[4]);
// 넓은 허리띠와 늘어뜨린 매듭
add("sash", [-3, HIP + 0.2, -2.45], [3, HIP + 2.6, 2.45], accent({ fold: 0 }));
add("sash", [1, HIP + 0.4, -3], [2.6, HIP + 2.2, -2.3], accent({ lift: 0.04 }), [0, 0, 20]);
add("sash", [0.9, HIP - 5.4, -3], [2.1, HIP + 0.8, -2.55], accent({ trim: 0.5 }), [-6, 0, 5], V(1.5, HIP + 0.8, -2.6));
add("sash", [2, HIP - 4.2, -2.95], [3, HIP + 0.8, -2.5], accent({ trim: 0.5 }), [-6, 0, 12], V(2.4, HIP + 0.8, -2.6));

// ---- 앞치마, 긴 치마, 등짐, 젠타림의 겉옷
add("apron", [-2.5, HIP + 1.2, -2.95], [2.5, N - 2.4, -2.35], linen(-0.04));
pair("apron", [1.7, N - 2.8, -2.75], [2.5, N - 0.7, -2.2], linen(-0.1));
add("apron", [-3, HIP + 1, -3.05], [3, HIP + 1.9, 2.55], linen(-0.14));
add("apron", [-3.2, HIP - 6.2, -3.35], [3.2, HIP + 1.4, -2.85], (t) => (on(t).low < 0.7 ? C.linen[1] : linen(-0.02)(t)), [-7, 0, 0], V(0, HIP + 1.4, -2.9));
add("apron", [-1.7, HIP - 2.8, -3.6], [1.7, HIP - 0.6, -3.2], linen(-0.12), [-7, 0, 0], V(0, HIP + 1.4, -2.9));
bars("apron", [0.3, HIP + 1.5, 2.7], [2, HIP + 0.4, 3.2], 1.2, 0.4, linen(-0.08));
add("skirt", [-3.4, HIP - 3, -2.5], [3.4, HIP + 0.8, 2.5], main({ fold: 0.13, lift: -0.08 }));
add("skirt", [-4, HIP - 6.4, -3], [4, HIP - 2.8, 3], main({ fold: 0.15, lift: -0.06 }));
add("skirt", [-4.6, 2.8, -3.5], [4.6, HIP - 6.2, 3.5], main({ fold: 0.17, lift: -0.04 }));
add("skirt", [-4.75, 2.6, -3.65], [4.75, 3.7, 3.65], accent({ fold: 0.05 }));
add("pack", [-3.9, N - 10.4, 2.9], [3.9, N - 2.4, 7.4], hide(0.02));
add("pack", [-4.1, N - 4.4, 2.8], [4.1, N - 1.8, 7.9], hide(0.1));
add("pack", [-2.6, N - 9.8, 7.2], [2.6, N - 5.8, 8.7], hide(0.06));
bar("pack", [-5.2, N - 0.6, 5.2], [5.2, N - 0.6, 5.2], 3, 3, accent({ fold: 0.04 }));
bar("pack", [-5.6, N - 11.4, 5.2], [4.6, N - 11.4, 5.2], 2.2, 2.2, wood);
pair("pack", [1.9, N - 2.4, -2.9], [2.9, N - 0.6, 2.9], leather({ lift: 0.1 }));
pair("pack", [1.9, N - 6.6, -2.85], [2.9, N - 2.2, -2.35], leather({ lift: 0.1 }));
add("pack", [4.1, N - 9.4, 4.2], [5.7, N - 6.2, 6], gold);
/** 날개 달린 검은 뱀. 검은 천에 금실로 수놓았다. */
const SNAKE = ["....###....", "...#...#...", "...#..##...", "#...#.....#", "##...##..##", "###....#.##", ".###...###.", "..##..#.#..", "....##.....", "...#.......", "...#...#...", "....###...."];
const serpent: Paint = (t) => {
  const i = Math.floor((t.x + 1.84) * 3), j = Math.floor((N - 4.4 - t.y) * 3);
  if (t.nz < -0.5 && SNAKE[j]?.[10 - i] === "#") return R.gold[j < 7 ? 4 : 3];
  return on(t).side < 0.34 || on(t).low < 0.5 ? R.gold[2] : silk(C.dark, { lift: -0.16, fold: 0.05 })(t);
};
add("serpent", [-2.3, HIP + 1.2, -3.75], [2.3, N - 2.6, -3.2], serpent);
add("serpent", [-2.1, HIP - 5.6, -3.45], [2.1, HIP + 1.4, -2.95], serpent, [-5, 0, 0], V(0, HIP + 1.4, -3));

// ---- 어깨에 두르는 것
add("hood", [-3.9, N - 2.2, -2.9], [3.9, N - 0.6, 3.4], accent({ lift: -0.12 }));
add("hood", [-3.2, N - 1.1, -2.4], [3.2, N + 0.4, 2.8], accent({ lift: -0.08 }));
add("hood", [-3.8, N - 1.8, 2.6], [3.8, N + 1.6, 5.4], accent({ lift: -0.1 }));
add("hood", [-2.6, N - 4.6, 3], [2.6, N - 1.6, 5], accent({ lift: -0.12 }));
add("hood", [-0.8, N - 2.6, -3.5], [0.8, N - 1, -2.8], gold, [0, 0, 45]);
add("fur", [-4.4, N - 2.3, -3.3], [4.4, N - 0.4, 3.6], fur());
add("fur", [-3.4, N - 0.9, -2.6], [3.4, N + 0.3, 3], fur(0.08));
pair("fur", [3.4, N - 2.9, -2.7], [6.6, N - 0.6, 2.8], fur(0.03), [0, 0, -14]);
add("fur", [-4, N - 5, 2.6], [4, N - 2, 4], fur(-0.04));
add("fur", [-2.6, N - 7.4, 2.7], [2.6, N - 4.8, 3.9], fur(-0.08));
bar("fur", [-2.4, N - 1.6, -3.4], [2.4, N - 2, -3.4], 0.7, 0.7, leather({ lift: 0.1 }));
for (const x of [-1.4, 0, 1.4]) add("fur", [x - 0.3, N - 3.4, -3.8], [x + 0.3, N - 1.8, -3.3], () => C.linen[3]);
add("collar", [-3.7, N - 1.8, -2.6], [3.7, N - 0.6, 3], accent({ lift: -0.04 }));
pair("collar", [2.6, N - 1.4, -1.6], [3.6, N + 2.4, 3.2], accent({ trim: 0, lift: 0 }), [0, 0, -16]);
add("collar", [-3.4, N - 1.4, 2.6], [3.4, N + 2.6, 3.4], accent({ lift: -0.02 }), [-12, 0, 0], V(0, N - 1.4, 3));
add("collar", [-0.7, N - 2.4, -3.2], [0.7, N - 1, -2.5], gold, [0, 0, 45]);
// 망토: 두 마디
const cape = accent({ fold: 0.1, lift: -0.12 });
add("cape_a", [-4, N - 8, 3], [4, N - 1.2, 3.6], cape);
add("cape_b", [-4.6, N - 15.4, 3.05], [4.6, N - 7.8, 3.65], accent({ fold: 0.1, lift: -0.12, trim: 0.8 }));
pair("cape_top", [2.6, N - 1.9, -2.5], [3.8, N - 0.6, -1.7], gold);
add("cape_top", [-3.8, N - 1.7, -2.3], [3.8, N - 0.7, 3.4], accent({ lift: -0.06, fold: 0 }));

// ==== 팔
pair("sleeveR", [4.1, N - 5.8, -1.2], [6.3, N - 1, 1.2], main({ fold: 0.04, lift: -0.02 }));
pair("bareR", [4.1, N - 5.8, -1.2], [6.3, N - 1, 1.2], skin(-0.04));
pair("bareR", [4, N - 1.9, -1.35], [6.45, N - 0.8, 1.35], main({ trim: 0.35, fold: 0 }));
pair("bareR", [4.05, N - 4.9, -1.3], [6.4, N - 4.1, 1.3], leather({ lift: 0.1 }));
pair("cuffR", [4.1, HIP + 1.9, -1.1], [6.2, N - 5.4, 1.1], main({ fold: 0.04, lift: -0.04 }));
pair("cuffR", [4, HIP + 1.5, -1.25], [6.3, HIP + 2.6, 1.25], gold);
pair("wideR", [4, HIP + 3.6, -1.3], [6.4, N - 5.2, 1.3], main({ fold: 0.05 }));
pair("wideR", [3.8, HIP + 1.4, -1.9], [6.6, HIP + 4, 1.9], main({ trim: 0.7, fold: 0.06 }));
pair("wrapR", [4.15, HIP + 1.4, -1.1], [6.15, N - 5.4, 1.1], (t) => (((t.y + (t.nx ? t.z : t.x) * 0.35) * 1.4 + 40) % 2 < 0.5 ? C.linen[1] : linen(-0.02)(t)));
pair("braceR", [4.1, HIP + 1.9, -1.1], [6.2, N - 5.4, 1.1], main({ fold: 0.04, lift: -0.1 }));
pair("braceR", [3.95, HIP + 1.4, -1.35], [6.35, HIP + 4.6, 1.35], hide());
pair("braceR", [3.9, HIP + 2.6, -1.42], [6.4, HIP + 3.2, 1.42], () => R.gold[2]);
pair("gauntR", [4.1, HIP + 3.6, -1.1], [6.2, N - 5.4, 1.1], main({ fold: 0.04, lift: -0.1 }));
pair("gauntR", [3.9, HIP + 1.4, -1.45], [6.4, HIP + 4.4, 1.45], plate({ trim: 0.45 }));
pair("gauntR", [3.8, HIP + 3.9, -1.55], [6.5, HIP + 4.5, 1.55], gold);
pair("handR", [4.45, HIP - 0.8, -0.95], [5.95, HIP + 1.6, 0.85], skin(-0.02));
pair("handR", [4.15, HIP - 0.1, -1.15], [4.75, HIP + 1, -0.5], skin(0.02));
pair("gloveR", [4.4, HIP - 0.85, -1], [6, HIP + 1.6, 0.9], boot(0.02));
pair("gloveR", [4.1, HIP - 0.1, -1.2], [4.75, HIP + 1, -0.5], boot(0.06));
pair("clawR", [4.5, HIP, -0.85], [5.9, HIP + 1.6, 0.85], scale(0.08));
for (const z of [-0.52, 0, 0.52]) {
  pair("clawR", [5.2, HIP - 0.8, z - 0.25], [5.85, HIP + 0.1, z + 0.25], scale(0.12));
  pair("clawR", [5.15, HIP - 1.25, z - 0.17], [5.6, HIP - 0.7, z + 0.17], () => DYED.horn[1]);
}
pair("clawR", [4.2, HIP - 0.2, -1], [4.75, HIP + 0.9, -0.45], scale(0.12));
// 어깨: 가죽과 겹친 쇠판
pair("padR", [3.9, N - 2.8, -1.7], [6.8, N - 0.7, 1.7], hide(0.04), [0, 0, -10]);
pair("padR", [4.1, N - 3.8, -1.5], [6.7, N - 2.6, 1.5], hide(-0.08), [0, 0, -5]);
pair("pauldR", [3.7, N - 3.2, -1.8], [6.9, N - 0.8, 1.8], plate({ trim: 0.4 }), [0, 0, -9]);
pair("pauldR", [4, N - 4.4, -1.6], [6.9, N - 3, 1.6], plate({ trim: 0.4, lift: -0.06 }), [0, 0, -5]);
pair("pauldR", [3.8, N - 1.5, -2.1], [7.3, N, 2.1], plate({ trim: 0.45, lift: 0.04 }), [0, 0, -12]);

// ==== 다리
pair("thighR", [0.4, HIP - 6.4, -1.5], [3.2, HIP, 1.5], dark());
pair("strapR", [0.3, HIP - 4.4, -1.6], [3.3, HIP - 3.7, 1.6], leather({ lift: 0.1 }));
pair("calfR", [0.55, 3.4, -1.35], [3.05, HIP - 5.6, 1.35], dark());
pair("shoeR", [0.4, 1.2, -1.6], [3.2, HIP - 7, 1.6], boot());
pair("shoeR", [0.25, HIP - 7.7, -1.85], [3.35, HIP - 6.7, 1.8], boot(0.14));
pair("shoeR", [0.3, 2.8, -1.75], [3.3, 3.5, 1.75], leather({ lift: 0.16 }));
pair("shoeR", [0.35, 0.4, -3], [3.25, 1.9, 1.7], boot(0.02));
pair("shoeR", [0.7, 0.4, -3.5], [2.9, 1.4, -2.9], boot(0.06));
pair("greaveR", [0.4, 1.6, -1.6], [3.2, HIP - 6.6, 1.6], plate({ lift: -0.02 }));
pair("greaveR", [0.3, HIP - 7, -1.9], [3.3, HIP - 6.2, 1.8], gold);
pair("greaveR", [0.9, HIP - 6.8, -2.2], [2.7, HIP - 4.6, -1.3], plate({ lift: 0.1 }));
pair("greaveR", [0.35, 0.4, -3], [3.25, 1.9, 1.7], plate({ trim: 0.4 }));
pair("greaveR", [0.8, 0.4, -3.7], [2.8, 1.4, -2.9], plate({ lift: 0.08 }));
pair("soleR", [0.35, 0, -3.1], [3.25, 0.5, -0.8], () => C.dark[0]);
pair("soleR", [0.6, 0, 0.2], [3, 0.5, 1.8], () => C.dark[0]);

// ==== 꼬리
const under: Paint = (t) => (t.ny < -0.5 ? pick(R.belly, 0.7) : scale()(t));
bar("drake_1", [0, HIP + 0.6, 1.4], [0, HIP - 4.6, 5.6], 2.6, 2.5, under);
bar("drake_2", [0, HIP - 4.2, 5], [0, HIP - 8, 9.6], 2.1, 2, under);
bar("drake_3", [0, HIP - 7.8, 9], [0, HIP - 8.6, 13.4], 1.5, 1.5, under);
bar("drake_3", [0, HIP - 8.6, 13], [0, HIP - 7.2, 16.4], 0.9, 0.9, under);
bar("drake_3", [0, HIP - 7.6, 14.6], [0, HIP - 4.4, 18.6], 0.35, 2.2, fin);
bar("drake_3", [0, HIP - 8.4, 14.6], [0, HIP - 8, 18], 0.35, 1.5, fin);
bar("imp_1", [0, HIP + 0.4, 1.6], [0, HIP - 4.6, 5.5], 1.3, 1.3, skin(-0.1));
bar("imp_2", [0, HIP - 4.4, 5.1], [0, HIP - 6.4, 10], 1, 1, skin(-0.08));
bar("imp_3", [0, HIP - 6.4, 9.7], [0, HIP - 3.4, 14], 0.8, 0.8, skin(-0.06));
bar("imp_3", [0, HIP - 3.6, 13.6], [0, HIP - 1.6, 15.6], 2.4, 0.7, skin(-0.24));
bar("imp_3", [0, HIP - 1.9, 15.3], [0, HIP - 0.6, 16.7], 1.2, 0.6, skin(-0.24));

// ==== 무기. 손에서 앞(-Z)으로 뻗는다. 칼, 도끼, 철퇴, 지팡이는 같은 마디(blade)에 달려 같은 동작으로 휘둘린다
const G = HIP + 0.7, X = 5.2;
const edge: Paint = (t) => {
  const v = t.fy;
  if (Math.abs(t.nx) > 0.5 && v > 0.36 && v < 0.64 && t.z > -13) return R.steel[t.z % 1 > -0.5 ? 1 : 2];
  return R.steel[v > 0.8 || v < 0.2 ? 5 : (t.z * 2 + t.y * 2) % 7 > -1.5 ? 4 : 3];
};
const grip: Paint = (t) => (Math.floor((t.box.to[2] - t.box.from[2]) * t.fz * 2) % 2 ? R.leather[1] : R.leather[3]);
const gem: Paint = (t) => pick(DYED.accent, t.fy > 0.5 ? 0.95 : 0.6);
// 칼날은 길이와 너비를 무기마다 바꾸므로 따로 둔다
add("edge", [X - 0.35, G - 1.05, -15.4], [X + 0.35, G + 1.05, -2.6], edge);
add("edge", [X - 0.3, G - 0.7, -17], [X + 0.3, G + 0.7, -15.4], edge);
add("edge", [X - 0.25, G - 0.35, -18.2], [X + 0.25, G + 0.35, -17], () => R.steel[5]);
add("sword", [X - 0.7, G - 1.5, -2.9], [X + 0.7, G + 1.5, -1.8], gold);
add("sword", [X - 0.55, G + 1.2, -3.4], [X + 0.55, G + 2.8, -2.3], gold, [18, 0, 0]);
add("sword", [X - 0.55, G - 2.8, -3.4], [X + 0.55, G - 1.2, -2.3], gold, [-18, 0, 0]);
add("sword", [X - 0.85, G - 0.5, -2.8], [X + 0.85, G + 0.5, -1.9], gem);
add("sword", [X - 0.45, G - 0.5, -1.8], [X + 0.45, G + 0.5, 2.4], grip);
add("sword", [X - 0.75, G - 0.8, 2.4], [X + 0.75, G + 0.8, 3.8], gold);
const iron = steel({}), bright: Paint = (t) => R.steel[t.fy < 0.25 || t.fy > 0.8 ? 5 : 3];
add("axe", [X - 0.5, G - 0.55, -16.4], [X + 0.5, G + 0.55, 5], wood);
add("axe", [X - 0.6, G - 0.65, -2], [X + 0.6, G + 0.65, 1.6], grip);
add("axe", [X - 0.7, G - 0.9, -16.6], [X + 0.7, G + 1.1, -11.6], iron);
add("axe", [X - 0.45, G - 3.6, -17], [X + 0.45, G - 0.8, -11.2], iron);
add("axe", [X - 0.3, G - 5.2, -18.4], [X + 0.3, G - 3.4, -9.8], bright);
add("axe", [X - 0.4, G + 1, -15.6], [X + 0.4, G + 3, -12.8], iron);
add("axe", [X - 0.25, G + 2.8, -14.8], [X + 0.25, G + 4.2, -13.6], bright);
add("axe", [X - 0.75, G - 0.8, -11.6], [X + 0.75, G + 0.8, -10.8], gold);
add("mace", [X - 0.5, G - 0.55, -10], [X + 0.5, G + 0.55, 3.4], wood);
add("mace", [X - 0.6, G - 0.65, -1.8], [X + 0.6, G + 0.65, 2], grip);
add("mace", [X - 0.7, G - 0.75, 3], [X + 0.7, G + 0.75, 4], gold);
add("mace", [X - 0.8, G - 0.9, -10.4], [X + 0.8, G + 0.9, -9.4], gold);
add("mace", [X - 1.4, G - 1.4, -14], [X + 1.4, G + 1.4, -10.2], iron);
for (const a of [0, 90]) add("mace", [X - 0.4, G - 2.5, -13.4], [X + 0.4, G + 2.5, -10.8], plate({ lift: 0.06 }), [0, 0, a]);
for (const a of [45, -45]) add("mace", [X - 0.4, G - 2.4, -13.2], [X + 0.4, G + 2.4, -11], gold, [0, 0, a]);
add("mace", [X - 0.6, G - 0.6, -15], [X + 0.6, G + 0.6, -13.8], () => R.gold[4]);
add("staff", [X - 0.5, G - 0.55, -15], [X + 0.5, G + 0.55, 13], wood);
add("staff", [X - 0.65, G - 0.7, -2.4], [X + 0.65, G + 0.7, 2.4], leather({ lift: 0.06 }));
add("staff", [X - 1, G - 1.05, -17.4], [X + 1, G + 1.05, -14.8], wood);
add("staff", [X - 0.7, G - 0.75, 11.6], [X + 0.7, G + 0.75, 13.4], iron);
add("staff", [X - 0.75, G - 0.8, -14.8], [X + 0.75, G + 0.8, -14], gold);
const crystal: Paint = (t) => pick(C.ice, 0.5 + 0.3 * t.ny + 0.35 * (t.fy - 0.5) - 0.2 * t.fz);
add("rod", [X - 0.45, G - 0.5, -10], [X + 0.45, G + 0.5, 3], wood);
add("rod", [X - 0.55, G - 0.6, -1.6], [X + 0.55, G + 0.6, 1.8], grip);
add("rod", [X - 0.9, G - 0.95, -10.8], [X + 0.9, G + 0.95, -9.8], gold);
pair("rod", [X + 0.7, G - 0.4, -13], [X + 1.3, G + 0.4, -10.4], gold);
boxes.pop();
add("rod", [X - 1.3, G - 0.4, -13], [X - 0.7, G + 0.4, -10.4], gold);
add("rod", [X - 0.9, G - 0.95, -13.4], [X + 0.9, G + 0.95, -11], crystal, [0, 0, 45]);
add("rod", [X - 0.5, G - 0.55, -14.6], [X + 0.5, G + 0.55, -13.3], crystal, [0, 0, 45]);
// 활: 왼손에 쥔다. 휘어진 네 마디와 시위
const limb = (bone: string, at: (d: number, k: number) => V3, w: number) => {
  for (const s of [1, -1]) {
    bar(bone, at(s * 1.8, 0), at(s * 6.4, 0.9), w, 1, wood);
    bar(bone, at(s * 6.2, 0.8), at(s * 10.2, 3), w * 0.85, 0.8, wood);
    bar(bone, at(s * 10, 2.9), at(s * 11.6, 2.4), w * 0.8, 0.7, gold);
    bar(bone, at(s * 11, 2.7), at(0, 2.7), 0.22, 0.22, () => C.linen[4]);
  }
  bar(bone, at(-2, 0), at(2, 0), w * 1.15, 1.2, leather({ lift: 0.06 }));
};
limb("long_bow", (d, k) => [-X, G + k, d], 1.1);
// ---- 메고 있는 것
limb("back_bow", (d, k) => [d * 0.64, N - 5.4 + d * 0.77, 4.6 + k * 0.35], 1);
add("quiver", [-4.4, N - 10.5, 2.9], [-1.6, N - 1.2, 5.3], leather({ stitch: true }), [0, 0, 16]);
add("quiver", [-4.6, N - 2.6, 2.8], [-1.4, N - 1, 5.5], leather({ lift: 0.16 }), [0, 0, 16], V(-3, N - 5.8, 4));
for (const [x, y, z] of [[-4.9, 1.6, 3.5], [-4, 2.2, 4.4], [-3.3, 1.5, 3.4]] as const) add("quiver", [x - 0.2, N - 1.6, z - 0.2], [x + 0.2, N + y, z + 0.2], (t) => (t.fy > 0.55 ? C.linen[3] : C.wood[3]), [0, 0, 14]);
bar("back_axe", [-4.4, N - 13, 4.2], [4.6, N + 2, 4.2], 1, 1, wood);
add("back_axe", [2, N - 1.6, 3.6], [7.4, N + 3.2, 4.8], (t) => (t.x + t.y > N + 7 ? R.steel[5] : iron(t)), [0, 0, 8]);
bar("back_staff", [-5, N - 15, 4.4], [5.4, N + 6, 4.4], 1, 1, wood);
bar("back_staff", [5, N + 5.2, 4.4], [6, N + 7.2, 4.4], 1.9, 1.9, wood);
const A: V3 = [-4.5, HIP + 1.4, -1.4], D = [-0.08, -0.52, 0.85], along = (k: number): V3 => [A[0] + D[0] * k, A[1] + D[1] * k, A[2] + D[2] * k];
bar("sheath", along(0), along(13), 1.1, 2.2, leather({ stitch: true, lift: -0.1 }));
bar("sheath", along(-0.2), along(1.6), 1.4, 2.5, gold);
bar("sheath", along(6), along(6.8), 1.3, 2.4, gold);
bar("sheath", along(11.8), along(13.8), 1.4, 2.4, gold);
bar("hilt", along(-1.3), along(-0.2), 1.2, 3.6, gold);
bar("hilt", along(-5), along(-1.3), 0.9, 1, grip);
bar("hilt", along(-6.2), along(-5), 1.4, 1.5, gold);
bar("back_mace", along(-4), along(5), 0.9, 1, wood);
bar("back_mace", along(-6.4), along(-3.6), 2.6, 2.6, iron);
bar("back_mace", along(-5.6), along(-4.4), 3.6, 1, gold);

// ==== 뼈대. 관절은 움직이는 마디이고, 나머지는 관절에 붙은 부품이다
const mirror = (list: BoneDef[]): BoneDef[] => list.flatMap((b) => [b, { name: b.name.replace(/R$/, "L"), parent: b.parent!.replace(/R$/, "L"), pivot: [-b.pivot[0], b.pivot[1], b.pivot[2]] as V3 }]);
const joints: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "hairA", parent: "head", pivot: [0, N + 11, 5.3] },
  { name: "hairB", parent: "hairA", pivot: [0, N + 1, 6.4] },
  { name: "locksA", parent: "head", pivot: [0, N + 0.6, 4.2] },
  { name: "locksB", parent: "locksA", pivot: [0, N - 5, 4.6] },
  ...mirror([{ name: "braidR", parent: "head", pivot: [6.4, N + 8.6, 2.7] }, { name: "armR", parent: "body", pivot: [5.2, N - 1.4, 0] }, { name: "foreR", parent: "armR", pivot: [5.2, N - 5.7, 0.3] }, { name: "legR", parent: "tumble", pivot: [1.8, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [1.8, HIP - 6, 0] }]),
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "wand", parent: "foreR", pivot: [X, G, 0] },
  { name: "bow", parent: "foreL", pivot: [-X, G, 0] },
  // 메고 있는 무기. 손에 쥐면 숨는다
  { name: "stow", parent: "body", pivot: [0, HIP, 0] },
  { name: "scarfTail", parent: "body", pivot: [0, N - 1, 2.8] },
  { name: "cape", parent: "scarfTail", pivot: [0, N - 6.8, 4.2] },
  { name: "mantleA", parent: "body", pivot: [0, N - 1.2, 3.2] },
  { name: "mantleB", parent: "mantleA", pivot: [0, N - 7.9, 3.3] },
  { name: "tail1", parent: "body", pivot: [0, HIP + 0.4, 1.6] },
  { name: "tail2", parent: "tail1", pivot: [0, HIP - 4.4, 5.3] },
  { name: "tail3", parent: "tail2", pivot: [0, HIP - 7.9, 9.3] },
];
/** 관절마다 붙는 부품. 자리는 그 관절과 같다. */
const WORN: Record<string, string[]> = {
  head: ["scalp", "ear_round", "ear_half", "ear_long", "ear_big", "ear_fin", "horn_swept", "horn_curl", "horn_spire", "horn_stub", "tusks", "hair_cap", "tuft", "tuft_wild", ...Object.keys(BANGS).map((b) => `bang_${b}`), "side_long", "side_short", "hair_short", "hair_bob", "hair_long", "hair_tail", "hair_twin", "hair_braid", "hair_bun", "bun", "hair_mane", "hair_crop", "beard_goatee", "beard_full", "beard_braided", "charm_glasses", "charm_patch", "charm_earring", "charm_ribbon", "charm_flower", "charm_band", "hat", "beret", "straw", "kerchief", "mask", "bandage"],
  hairA: ["tail_a"], hairB: ["tail_b"], locksA: ["long_a", "braid_a", "mane_a"], locksB: ["long_b", "braid_b"], braidR: ["twinR"],
  body: ["neck", "neck_scale", "waist", "chest", "belt", "hips", "scarf", "vest", "scales", "breast", "tasset", "coat", "kilt", "robe", "robe_top", "tabard", "stole", "sash", "hood", "fur", "collar", "cape_top", "quiver", "sheath", "apron", "skirt", "pack", "serpent"],
  armR: ["sleeveR", "bareR", "padR", "pauldR"], foreR: ["cuffR", "wideR", "wrapR", "braceR", "gauntR", "handR", "gloveR", "clawR"], legR: ["thighR", "strapR"], shinR: ["calfR", "shoeR", "greaveR", "soleR"],
  scarfTail: ["scarf_tail"], cape: ["scarf_end"], mantleA: ["cape_a"], mantleB: ["cape_b"], tail1: ["drake_1", "imp_1"], tail2: ["drake_2", "imp_2"], tail3: ["drake_3", "imp_3"], blade: ["edge", "sword", "axe", "mace", "staff"], wand: ["rod"], bow: ["long_bow"], stow: ["back_bow", "back_axe", "back_staff", "back_mace", "hilt"],
};
const worn = Object.entries(WORN).flatMap(([joint, names]) => {
  const at = joints.find((j) => j.name === joint)!.pivot, list = names.map((name): BoneDef => ({ name, parent: joint, pivot: at }));
  return names.every((n) => /R$/.test(n)) ? mirror(list) : list;
});
const bones = [...joints, ...worn];

export const hero: ModelDef = { name: "hero", bones, boxes, anims: heroAnims.map(flex(joints)), density: 3 };
