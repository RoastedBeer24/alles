// 나이바라 전용 모델: 말수 적은 우드엘프 길잡이. 이끼빛 긴 머리와 잎 모양으로 마름질한 망토. 활은 게임이 손에 쥐여 준다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, R, ramp, silk } from "./kit";
import type { V3 } from "./types";

const C = {
  hair: ramp("#28483e", "#457360", "#74a584", "#a8d0a4", "#d8efc4", "#f8ffe8"),
  leaf: ramp("#16302c", "#234c3a", "#37704a", "#5c9a56", "#a0cc72"),
  cream: ramp("#827a78", "#b2a896", "#dad0b8", "#f2ecd8", "#fffdf2"),
  bark: ramp("#281a24", "#46302c", "#6e4c38", "#98704a", "#c8a06c"),
  gold: ramp("#6a4424", "#a2742e", "#d0a846", "#f0d67a", "#fff6c0"),
  feather: ramp("#243a5e", "#3a6a94", "#66a4c4", "#b0dcea", "#f0fcff"),
};
const mark = hex("#4c8c62");
const F = figure({
  hip: 13.6, neck: 24.6, hair: C.hair, skin: ramp("#7a4844", "#ae7862", "#d6a280", "#eec59e", "#ffe6c8"),
  face: { lash: hex("#22302c"), brow: hex("#4e7c62"), eyes: "sharp", iris: [hex("#7a4210"), hex("#bc781e"), hex("#f0b444"), hex("#fff2b0")], marks: [6, 7, 8, 9, 10, 29, 30, 31, 32, 33].map((x) => [x, 28, mark]).concat([[7, 30, mark], [8, 30, mark], [31, 30, mark], [32, 30, mark]]) },
});
const { add, pair, bar, lock, plait, H, N } = F;
const gold = mat(C.gold, { edge: 0.24, grain: 0 }), cream = (o = {}) => silk(C.cream, { fold: 0.06, ...o }), bark = (o: { lift?: number; stitch?: boolean } = {}) => leather(o);
/** 잎: 가운데에 잎맥이 지나고 가장자리가 밝다. */
const leaf = (lift = 0): Paint => (t) => {
  const p = on(t), c = Math.abs(p.u - p.w / 2);
  if (p.n === 1) return pick(C.leaf, 0.7 + lift);
  if (c < 0.2) return pick(C.leaf, 0.86 + lift);
  const vein = (p.v + c * 1.2) % 1.7 < 0.34;
  return pick(C.leaf, 0.44 + lift + 0.2 * (p.v / p.h - 0.4) + (vein ? 0.16 : 0) + (p.side < 0.34 || p.low < 0.34 ? 0.14 : 0));
};
const moss = (o: { lift?: number; fold?: number; trim?: number } = {}) => silk(C.leaf, { gold: C.gold, fold: 0.09, ...o });
const boot = (lift = 0) => silk(R.leather, { fold: 0.05, lift });
/** 끝이 뾰족한 잎 한 장: 넓은 몸과 좁은 끝. p는 매달린 자리. */
const drop = (bone: string, x: number, y: number, z: number, w: number, l: number, rot: V3, lift = 0) => {
  const piv: V3 = [x, y, z];
  add(bone, [x - w / 2, y - l * 0.68, z - 0.22], [x + w / 2, y, z + 0.22], leaf(lift), rot, piv);
  add(bone, [x - w * 0.3, y - l * 0.88, z - 0.2], [x + w * 0.3, y - l * 0.66, z + 0.2], leaf(lift + 0.05), rot, piv);
  add(bone, [x - w * 0.13, y - l, z - 0.18], [x + w * 0.13, y - l * 0.86, z + 0.18], () => C.leaf[4], rot, piv);
};

// ---- 머리: 가운데에서 갈라 양옆으로 흐르고, 등에서 느슨하게 묶었다
F.ears(true);
F.cap(1);
F.bangs([[4.5, 4.4, 6], [3.2, 5.6, 14], [1.8, 6.9, 22], [-1.2, 6.6, -20], [-2.7, 5.6, -14], [-4.3, 4.6, -6]]);
bar("head", [0.3, N + 12.1, -1.6], [0.3, N + 9.8, -5], 1.7, 0.9, lock(0.12));
pair("head", [4.4, N + 2.6, -4.7], [5.6, N + 9.4, -3], lock(0.03));
pair("head", [4.6, N - 1.6, -4.6], [5.4, N + 2.9, -3.5], lock(0.09));
pair("head", [4.75, N - 4.4, -4.4], [5.25, N - 1.4, -3.7], lock(0.17));
pair("head", [4.3, N + 0.6, 1.8], [5.5, N + 6.4, 4.6], lock(0.02));
// 관자놀이에서 뒤로 땋아 넘긴 머리와 푸른 깃털
for (let i = 0; i < 4; i++) pair("head", [5.3, N + 7.5 - i * 0.5, -2.8 + i * 1.7], [6.3, N + 9 - i * 0.5, -1.1 + i * 1.7], plait);
const plume: Paint = (t) => (Math.abs(on(t).u - on(t).w / 2) < 0.18 ? C.cream[4] : pick(C.feather, 0.3 + 0.6 * t.fz));
bar("head", [5.9, N + 8.2, -0.6], [8, N + 11.2, 4.6], 0.35, 1.5, plume);
bar("head", [6.1, N + 7.6, 0.2], [8.2, N + 8.6, 6], 0.35, 1.3, plume);
add("head", [5.6, N + 7.2, -1.5], [6.6, N + 8.6, -0.1], gold);
// 등의 긴 머리: 끈으로 묶은 자리에서 잘록해진다
add("hairA", [-4.6, N - 3.4, 3.6], [4.6, N + 2, 5.3], lock(0.01));
add("hairA", [-3.2, N - 5.2, 3.8], [3.2, N - 3, 5.4], lock(0.03));
add("hairA", [-2.3, N - 6.4, 3.7], [2.3, N - 5, 5.6], moss({ trim: 0.4, lift: 0.1 }));
add("hairB", [-2.9, N - 11, 3.9], [2.9, N - 6.2, 5.5], lock(0.04));
pair("hairB", [0.9, N - 14.4, 4], [2.6, N - 10.8, 5.3], lock(0.09));
add("hairB", [-1.1, N - 15.6, 4.1], [1, N - 10.8, 5.4], lock(0.06));
add("hairB", [-0.5, N - 17, 4.3], [0.5, N - 15.4, 5.2], lock(0.16));

// ---- 몸: 소매 없는 크림빛 윗옷, 끈으로 조인 가죽 허리옷
add("body", [-3.1, H + 4.8, -2], [3.1, N - 1, 2.1], cream());
add("body", [-1.6, N - 2.4, -2.3], [1.6, N - 0.7, -1.7], (t) => (Math.abs(t.x) < 0.3 ? C.leaf[2] : cream({ lift: 0.1 })(t)));
add("body", [-1.8, N - 1, -1.8], [1.8, N + 0.2, 1.9], moss({ lift: 0.06 }));
add("body", [-0.55, N - 1.1, -2.2], [0.55, N, -1.6], gold);
const stay: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - H;
  if (t.nz < -0.5 && x < 1 && Math.abs(((y * 0.8) % 1) - x) < 0.24) return C.gold[3];
  return pick(R.leather, 0.5 + 0.05 * t.nx + (t.nz < -0.5 && x > 1 && x < 1.4 ? -0.2 : 0) + (y - 3) * 0.03);
};
add("body", [-2.55, H + 0.6, -1.95], [2.55, H + 5, 2], stay);
add("body", [-3.2, H + 4.6, -2.5], [3.2, H + 6, 2.4], stay);
// 가슴을 가로지르는 화살통 끈
add("body", [-4.2, N - 5.4, -2.75], [4.2, N - 4.6, -2.2], bark({ stitch: true, lift: 0.08 }), [0, 0, -40]);
// 어깨 망토: 잎을 겹쳐 두른 짧은 깃. 왼쪽으로 길게 늘어진다
add("body", [-4, N - 2.2, -2.8], [4, N - 0.9, 3.2], moss({ lift: -0.04 }));
add("body", [-3.2, N - 1.1, -2.2], [3.2, N - 0.3, 2.9], moss({ lift: 0.04 }));
for (const [x, l, a] of [[-3.4, 5.6, -14], [-1.5, 3.4, -6], [1.6, 3, 8], [3.4, 3.8, 16]] as const) drop("body", x, N - 1.5, -3, 2.3, l, [-6, 0, a], x < 0 ? 0.04 : 0);
drop("armL", -5.3, N - 0.5, 0, 4, 6.4, [0, 90, 0], 0.06);
drop("armL", -6.6, N - 0.6, -0.4, 3.4, 5.6, [0, 90, -10], 0.12);
drop("armR", 6.4, N - 0.7, 0, 3.4, 3.8, [0, 90, 12], 0.06);
// 뒤로 젖힌 두건과 잎 끝이 갈라진 망토
add("body", [-3.6, N - 1.8, 2.4], [3.6, N + 1.2, 5], moss({ lift: -0.08 }));
add("scarfTail", [-4.2, N - 7.4, 2.9], [4.2, N - 1.4, 3.4], moss({ fold: 0.14, lift: -0.1 }));
for (const [x, l, a] of [[-3.4, 8.4, -5], [-1.2, 6.8, -1], [1.1, 7.6, 2], [3.3, 6, 6]] as const) drop("cape", x, N - 7, 3.1 + (x > 0 ? 0.12 : 0), 2.7, l, [0, 0, a], -0.04);
// 화살통: 오른쪽 어깨 위로 깃이 보인다
add("body", [1.6, N - 11, 5.2], [4.2, N - 1.6, 7.6], bark({ stitch: true, lift: 0.02 }), [0, 0, -18]);
add("body", [1.4, N - 3, 5], [4.4, N - 1.4, 7.8], moss({ trim: 0.4, lift: 0.08 }), [0, 0, -18], [2.9, N - 6.3, 6.4]);
for (const [x, y, z] of [[2.1, 1.4, 6], [2.9, 2.2, 6.8], [3.6, 1.6, 5.9]] as const) add("body", [x - 0.24, N - 2, z - 0.24], [x + 0.24, N + y, z + 0.24], (t) => (t.fy > 0.6 ? C.feather[t.fy > 0.8 ? 3 : 2] : C.bark[3]), [0, 0, -18], [2.9, N - 6.3, 6.4]);

// ---- 허리: 겹친 가죽끈, 약초 주머니, 잎을 엮은 짧은 치마
add("body", [-2.9, H + 0.2, -2.3], [2.9, H + 1.3, 2.3], bark({ lift: 0.06 }));
add("body", [-3.1, H - 0.7, -2.5], [3.1, H + 0.2, 2.5], bark({ lift: -0.04 }), [0, 0, -7]);
add("body", [-0.8, H + 0, -2.8], [0.8, H + 1.6, -2.2], gold);
add("body", [-4.2, H - 2, -2], [-2.8, H + 0.3, 0.4], bark({ stitch: true, lift: 0.12 }));
bar("body", [-3.5, H + 0.2, -2.3], [-3.7, H + 1.8, -2.6], 0.5, 0.5, () => C.leaf[4]);
add("body", [-3, H - 3.4, -2.2], [3, H + 0.4, 2.2], cream({ lift: -0.1 }));
for (const [x, z, l, a, ry] of [[-2.2, -2.5, 5, -10, 0], [0, -2.7, 4.4, 0, 0], [2.2, -2.5, 5.4, 10, 0], [-2.2, 2.5, 6, -9, 0], [0, 2.7, 6.6, 0, 0], [2.2, 2.5, 6, 9, 0]] as const) drop("body", x, H + 0.5, z, 2.9, l, [z < 0 ? -9 : 9, ry, a], x ? 0 : 0.08);
for (const s of [-1, 1]) for (const z of [-1.1, 1.2]) drop("body", s * 3.1, H + 0.5, z, 2.7, 5.4, [0, 90, s * 12], 0.05);

// ---- 팔: 드러난 위팔, 활 쥔 팔의 긴 보호대와 시위 당기는 손의 장갑
pair("armR", [4.2, N - 5.9, -1.1], [6.2, N - 1, 1.1], F.skin(-0.03));
pair("armR", [4.05, N - 5.2, -1.25], [6.35, N - 4.4, 1.25], gold);
pair("foreR", [4.25, H + 1.4, -1], [6.15, N - 5.4, 1], F.skin(-0.03));
add("foreL", [-6.45, H + 1.5, -1.35], [-3.95, H + 5, 1.35], bark({ stitch: true, lift: 0.04 }));
for (const y of [2, 3.2, 4.3]) add("foreL", [-6.5, H + y, -1.42], [-3.9, H + y + 0.35, 1.42], () => C.gold[2]);
add("foreR", [4.05, H + 1.4, -1.25], [6.35, H + 3.6, 1.25], moss({ trim: 0.4 }));
F.hands();
add("foreR", [4.4, H + 0.2, -0.9], [5.95, H + 1.6, 0.9], bark({ lift: 0.02 }));

// ---- 다리: 무릎 위까지 올라오는 가죽 장화
pair("legR", [0.5, H - 6.8, -1.4], [3.1, H, 1.4], silk(C.bark, { fold: 0, lift: -0.06 }));
pair("legR", [0.35, H - 7, -1.6], [3.25, H - 4.6, 1.6], boot(0.02));
pair("legR", [0.25, H - 5, -1.75], [3.35, H - 4.2, 1.75], moss({ lift: 0.14, fold: 0 }));
pair("shinR", [0.45, 1.4, -1.5], [3.15, H - 6.4, 1.5], boot());
for (const y of [2.6, 4.4]) pair("shinR", [0.35, y, -1.62], [3.25, y + 0.6, 1.62], bark({ lift: 0.18 }));
pair("shinR", [0.4, 0.4, -3], [3.2, 1.8, 1.6], boot(0.08));
pair("shinR", [0.7, 0.4, -3.6], [2.9, 1.3, -2.9], boot(0.12));
pair("shinR", [0.4, 0, -3.1], [3.2, 0.5, 1.7], () => R.leather[0]);

export const naivara = F.done("naivara", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4.2] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 5.6, 4.6] },
  { name: "scarfTail", parent: "body", pivot: [0, N - 1.4, 3] },
  { name: "cape", parent: "scarfTail", pivot: [0, N - 7.2, 3.1] },
]);
