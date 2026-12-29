// 레샤나 전용 모델: 네버윈터 숲을 혼자 지키는 하프엘프 드루이드. 이끼 빛 머리가 끝으로 갈수록 재처럼 하얗게 세었다.
// 재를 붙들고 있는 왼팔은 팔꿈치까지 잿빛으로 굳어 가고, 붕대로 감아 감췄다. 관은 떨어진 사슴뿔과 덩굴로 엮었고, 외투는 낙엽을 겹겹이 꿰맸다.

import { figure } from "./figure";
import { hash, hex, leather, mat, on, type Paint, pick, ramp, silk } from "./kit";

const C = {
  hair: ramp("#24402e", "#3c6846", "#5e9460", "#8cbc80", "#bcdca4", "#e8f6d0"), pale: ramp("#7c8a7c", "#a8b4a2", "#ccd4c2", "#e8ecdc", "#fbfcf2"),
  moss: ramp("#16281e", "#223e2a", "#335a36", "#4c7a42", "#74a054"), bark: ramp("#251a1c", "#3e2a26", "#5e4032", "#865c42", "#b08258"), linen: ramp("#6c6058", "#988a78", "#c4b69c", "#e4d8bc", "#f8f0dc"),
  leaf: ramp("#4a2418", "#7e3c1e", "#b45c24", "#dc8a34", "#f4bc5c"), horn: ramp("#5e5048", "#8e7c68", "#bca88a", "#e0d0ac", "#f8eed0"), ash: ramp("#3a3640", "#68626a", "#969094", "#c2bab8", "#e4dcd4"), spark: ramp("#1c5a6c", "#36a4b4", "#84e4e0", "#e4fff8"),
};
const F = figure({
  hip: 14.4, neck: 25.8, hair: C.hair, skin: ramp("#6a3e32", "#a06a50", "#d09a74", "#eec09a", "#fbdcbc"),
  face: { lash: hex("#22382a"), brow: hex("#3c6846"), eyes: "droop", iris: [hex("#7a3c10"), hex("#c8741c"), hex("#f4b43c"), hex("#fff0a8")], marks: [[7, 27, hex("#5c9a5c")], [8, 28, hex("#5c9a5c")], [9, 29, hex("#5c9a5c")], [31, 27, hex("#5c9a5c")], [30, 28, hex("#5c9a5c")], [29, 29, hex("#5c9a5c")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const moss = (o = {}) => silk(C.moss, { fold: 0.08, gold: C.leaf, ...o }), linen = (o = {}) => silk(C.linen, { fold: 0.07, ...o }), bark = mat(C.bark, { grain: 0.2 }), horn = (lift = 0): Paint => (t) => pick(C.horn, 0.34 + lift + 0.4 * t.fz + 0.12 * t.ny);
/** 끝으로 갈수록 하얗게 세는 머리카락. k는 이 가닥이 센 정도. */
const fade = (k: number, lift = 0): Paint => (t) => { const p = on(t); return p.n !== 1 && hash(Math.floor(p.u * 2.4 + 9), 3, t.nz) * 0.5 + (1 - p.v / p.h) * 0.8 < k ? pick(C.pale, 0.6 + 0.12 * t.ny + 0.16 * Math.sin(p.u * 4)) : lock(lift)(t); };
/** 겹겹이 꿰맨 낙엽: 잎마다 색이 다르다. */
const leaves = (lift = 0): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v / 1.5), u = p.u + (row & 1) * 0.9 + 30, i = Math.floor(u / 1.8), fu = (u % 1.8) / 1.8 - 0.5, fv = (p.v % 1.5) / 1.5, h = hash(i, row, 11);
  if (fv < 0.42 && Math.abs(fu) > fv * 1.1 + 0.06) return C.moss[0];
  return pick(h > 0.66 ? C.leaf : h > 0.58 ? C.pale : C.moss, 0.48 + lift + (h - 0.5) * 0.3 + (Math.abs(fu) < 0.07 ? 0.2 : 0) + fv * 0.14 + 0.1 * t.ny);
};

// ---- 머리: 앞가르마를 헐겁게 넘기고, 옆머리를 굵게 땋아 앞으로 늘어뜨렸다
F.ears(false);
F.cap(0.6);
F.bangs([[4.5, 4, -6], [3.4, 5, -16], [1.9, 6.6, -26], [0.3, 7.6, -12], [-1.2, 6.2, 18], [-2.8, 4.6, 14], [-4.3, 3.4, 6]]);
pair("head", [4.3, N + 1.2, -4.7], [5.5, N + 9.2, -2.9], lock(0.04)); pair("head", [4.5, N - 2.2, -4.5], [5.4, N + 1.6, -3.2], fade(0.4, 0.1)); pair("head", [4.3, N + 0.4, 1.8], [5.5, N + 6.4, 4.6], lock(0.02));
// 땋은 머리: 오른쪽 어깨 앞으로. 끝을 붉은 잎과 사슴 뼈로 묶었다
bar("scarf", [4.6, N + 0.6, 1.4], [5.2, N - 2.4, -2.6], 2, 2, F.plait);
for (const [y, w, k] of [[-3.4, 2.1, 0], [-5.2, 2, 0], [-7, 1.9, 0.2], [-8.7, 1.7, 0.6]] as const) add("scarf", [4.6 - w / 2, N + y - 1, -3.9], [4.6 + w / 2, N + y + 0.8, -2.2], k ? fade(k + 0.3, 0.06) : F.plait);
add("scarf", [3.5, N - 10.4, -4.1], [5.7, N - 9.6, -2], () => C.horn[3]); for (const x of [3.9, 4.6, 5.3]) add("scarf", [x - 0.42, N - 12.6 + Math.abs(x - 4.6), -3.6], [x + 0.42, N - 10.2, -2.6], fade(1)); add("scarf", [5, N - 10.8, -4.5], [6.8, N - 9, -4.1], (t) => pick(C.leaf, 0.4 + 0.5 * t.fy), [0, 0, -30]);
// 등으로 늘어뜨린 긴 머리
add("hairA", [-4.8, N - 5, 3.4], [4.8, N + 2, 5.3], lock(0.01)); add("hairB", [-4.4, N - 10.6, 3.6], [4.4, N - 4.6, 5.3], fade(0.5, 0.03));
for (const [x, l] of [[-3.5, 4.4], [-1.3, 6.2], [1, 5.2], [3.2, 3.4]] as const) add("hairB", [x - 1.05, N - 10.6 - l, 3.8], [x + 1.05, N - 10.2, 5.1], fade(0.95, 0.09)), add("hairB", [x - 0.5, N - 12 - l, 3.9], [x + 0.5, N - 10.4 - l, 5], () => C.pale[3]);
// 사슴뿔과 덩굴로 엮은 관
add("head", [-5.5, N + 8.7, -5.6], [5.5, N + 9.7, -4.9], bark); pair("head", [5, N + 8.6, -5.3], [5.9, N + 9.6, 4.9], bark); add("head", [-5.4, N + 8.6, 4.7], [5.4, N + 9.6, 5.4], bark);
bars("head", [4.6, N + 9.4, -2.6], [7, N + 13, -1.6], 1.1, 1.1, horn()); bars("head", [6.8, N + 12.6, -1.8], [8.8, N + 17, -3], 0.9, 0.9, horn(0.12)); bars("head", [5.8, N + 11.2, -2.2], [6, N + 14.4, -5], 0.75, 0.75, horn(0.14)); bars("head", [7.6, N + 14.2, -2.2], [10.4, N + 15.4, -0.8], 0.7, 0.7, horn(0.14));
for (const [x, y, a, k] of [[-3.6, 8.8, 24, 0], [-2, 9.4, -20, 1], [2.4, 9.2, 24, 1], [4, 8.7, -24, 0]] as const) add("head", [x - 0.9, N + y - 0.5, -6.1], [x + 0.9, N + y + 0.9, -5.5], (t) => pick(k ? C.leaf : C.moss, 0.55 + 0.35 * t.fy), [0, 0, a]);
add("head", [-0.7, N + 8.5, -6.1], [0.7, N + 9.9, -5.5], (t) => (Math.abs(t.fx - 0.5) + Math.abs(t.fy - 0.5) < 0.44 ? C.spark[2] : C.bark[1]));

// ---- 몸: 배를 드러내지 않는 아마포 속옷, 이끼 빛 조끼를 가죽끈으로 조였다
add("body", [-3.2, H + 4.6, -2.1], [3.2, N - 0.9, 2.2], linen()); add("body", [-1.9, N - 1.6, -1.8], [1.9, N + 0.2, 1.8], linen({ lift: 0.06 }));
pair("body", [0.9, H + 3.6, -2.6], [3.6, N - 1.4, 2.5], moss()); add("body", [-3.5, H + 1.2, 1.5], [3.5, N - 1.2, 2.7], moss({ lift: -0.04 })); add("body", [-2.7, H + 0.6, -2.2], [2.7, H + 4.8, 2.2], moss({ lift: 0.02 }));
for (const y of [2, 3.6, 5.2, 6.8]) add("body", [-1.3, H + y, -2.85], [1.3, H + y + 0.4, -2.4], leather({ lift: 0.14 }), [0, 0, y % 2 > 1 ? 14 : -14]);
// 목걸이: 짐승의 이빨과 벼락 맞은 나무 조각
for (const [x, y, k] of [[-1.7, -2.6, 0], [-0.9, -3.3, 0], [0.9, -3.3, 0], [1.7, -2.6, 0]] as const) add("body", [x - 0.28, N + y - 0.6 + k, -2.9], [x + 0.28, N + y + 0.6, -2.5], () => C.horn[4]); add("body", [-0.5, N - 4.8, -3.05], [0.5, N - 3, -2.55], (t) => (t.fy > 0.4 && t.fy < 0.6 ? C.spark[2] : C.bark[1]));
// 낙엽 외투: 어깨에 겹치고 등으로 늘어진다
pair("body", [2.8, N - 3.6, -3], [6.4, N - 0.6, 3.2], leaves(0.08), [0, 0, -14]); pair("body", [2, N - 1.8, -2.8], [5, N + 0.4, 3], leaves(0.14), [0, 0, -8]); add("body", [-4.6, N - 2.4, 1.6], [4.6, N + 0.4, 3.7], leaves(0.04));
add("cape", [-4.9, N - 10, 2.7], [4.9, N - 1.4, 3.6], leaves(), [3, 0, 0], [0, N - 1.6, 3]); add("capeB", [-5.4, H - 6.4, 3.1], [5.4, N - 9.6, 3.9], leaves(-0.03), [4, 0, 0], [0, N - 9.6, 3.4]);
for (const [x, l] of [[-4.2, 2.6], [-1.6, 3.8], [1.2, 2.8], [3.9, 4.2]] as const) add("capeB", [x - 1.2, H - 6.2 - l, 3.5], [x + 1.2, H - 6, 4.1], leaves(0.05), [4, 0, 0], [0, N - 9.6, 3.4]);

// ---- 허리: 덩굴 띠와 약초 주머니. 앞은 짧고 옆으로 갈라진 치마
add("body", [-3.1, H - 0.4, -2.6], [3.1, H + 1, 2.6], leather({ lift: -0.02, stitch: true })); for (const x of [-2.4, -0.6, 1.4]) add("body", [x - 0.6, H - 0.6, -3], [x + 0.6, H + 0.7, -2.5], (t) => pick(C.moss, 0.5 + 0.4 * t.fy), [0, 0, x * 12]);
add("body", [-2.8, H - 4, -2], [2.8, H, 2], moss({ lift: -0.08 })); add("body", [-1.7, H - 8.4, -2.7], [1.7, H + 0.2, -2.1], linen({ lift: 0.02 }), [-4, 0, 0], [0, H, -2.4]); add("body", [-1.2, H - 7.4, -2.95], [1.2, H - 5.8, -2.6], (t) => (Math.abs(Math.abs(t.fx - 0.5) * 2 - t.fy) < 0.3 ? C.moss[3] : C.linen[2]), [-4, 0, 0], [0, H, -2.4]);
pair("body", [1.8, H - 7, -2.5], [3.5, H + 0.2, -1.9], moss({ trim: 0.5 }), [-4, 0, 9], [2.6, H, -2.2]); pair("body", [2.9, H - 7.6, -2.1], [3.5, H + 0.2, 2.4], moss({ trim: 0.5 }), [0, 0, 11], [3.1, H, 0]); add("scarfTail", [-3.7, H - 7.8, 2.1], [3.7, H + 0.4, 2.7], moss({ trim: 0.6 }), [6, 0, 0], [0, H, 2.4]);
add("body", [-5.2, H - 2.8, -1.6], [-3.2, H + 0.2, 1], leather({ lift: 0.06, stitch: true }), [0, 0, -8]); bar("body", [-4.2, H - 0.2, -1.6], [-4.8, H + 1.6, -2.2], 0.6, 0.6, (t) => pick(C.moss, 0.5 + t.fz * 0.5)); bar("body", [-4.6, H - 0.2, -1], [-5.6, H + 1.4, -1], 0.5, 0.5, (t) => (t.fz > 0.6 ? hex("#c89ad8") : C.moss[3]));

// ---- 팔: 오른팔은 맨살에 가죽 토시, 왼팔은 붕대 밑으로 재가 번진다
pair("armR", [4, N - 5.8, -1.2], [6.2, N - 1, 1.3], F.skin()); pair("armR", [3.7, N - 3, -1.5], [6.5, N - 0.6, 1.6], linen({ lift: 0.04 }), [0, 0, -6]);
add("foreR", [4, H + 1.4, -1.2], [6.2, N - 5.2, 1.3], F.skin()); add("foreR", [3.8, H + 1.6, -1.5], [6.4, H + 4.6, 1.6], leather({ stitch: true })); add("foreR", [3.7, H + 4.2, -1.6], [6.5, H + 5, 1.7], (t) => pick(C.leaf, 0.5 + 0.2 * t.ny));
const cinder: Paint = (t) => { const p = on(t), c = Math.abs(((p.u + Math.sin(p.v * 1.4) * 0.8 + 30) % 2.3) - 1.1); return c < 0.2 && hash(Math.floor(p.v / 1.6), 4) > 0.4 ? C.ash[0] : pick(C.ash, 0.6 + 0.14 * t.ny + 0.1 * Math.sin(p.v * 2)); };
add("foreL", [-6.2, H + 1.4, -1.2], [-4, N - 5.2, 1.3], cinder);
for (const [y, a] of [[1.8, 8], [3.1, -7], [4.5, 9], [5.6, -5]] as const) add("foreL", [-6.45, H + y, -1.5], [-3.75, H + y + 0.9, 1.6], linen({ lift: 0.1, fold: 0 }), [0, 0, a]); bar("foreL", [-6.2, H + 2.2, 0.8], [-7, H - 0.6, 1.4], 0.9, 0.3, linen({ lift: 0.04 }));
F.hands();
add("foreL", [-6, H - 0.1, -0.95], [-4.3, H + 1.5, 0.95], cinder); for (const z of [-0.5, 0, 0.5]) add("foreL", [-5.95, H - 0.95, z - 0.3], [-5.05, H + 0.2, z + 0.3], cinder);

// ---- 다리: 맨무릎, 이끼를 덧댄 긴 가죽 장화
pair("legR", [0.5, H - 7.4, -1.35], [3, H, 1.35], F.skin(-0.04)); pair("legR", [0.35, H - 3.4, -1.5], [3.15, H - 0.6, 1.5], moss({ lift: -0.1 })); bar("legR", [0.4, H - 4.6, -1.6], [3.2, H - 4.2, -1.6], 0.5, 0.5, leather({ lift: 0.1 }));
pair("shinR", [0.4, 1.4, -1.5], [3.1, H - 7.8, 1.5], leather({ lift: -0.06 })); pair("shinR", [0.1, H - 8.8, -1.8], [3.4, H - 7.2, 1.8], leaves(0.04)); for (const y of [2.6, 4.2]) pair("shinR", [0.3, y, -1.65], [3.2, y + 0.45, 1.65], linen({ lift: -0.04 }));
pair("shinR", [0.4, 0.4, -3], [3.1, 2, 1.6], leather({ lift: -0.02 })); pair("shinR", [0.8, 0.4, -3.7], [2.7, 1.3, -2.9], leather({ lift: 0.06 })); pair("shinR", [0.35, 0, -3.1], [3.15, 0.5, 1.7], () => C.bark[0]);

// ---- 지팡이: 천둥나무의 가지. 벼락 자국이 아직 푸르게 비친다
const X = 5.2, G = H + 0.7, rod: Paint = (t) => (Math.abs(((t.z * 0.7 + t.y + 40) % 5) - 2.5) < 0.3 && t.nx > 0 ? C.spark[2] : pick(C.bark, 0.42 + 0.18 * t.ny + (Math.floor(t.z * 0.9) % 5 === 0 ? 0.14 : 0)));
add("blade", [X - 0.55, G - 0.55, -14], [X + 0.55, G + 0.55, 9.4], rod); bar("blade", [X, G, -13.6], [X + 1.6, G + 2.4, -18.4], 1, 1, rod); bar("blade", [X, G, -13.6], [X - 1.4, G - 1.6, -18.8], 0.9, 0.9, rod); bar("blade", [X + 1.5, G + 2.2, -18], [X + 0.3, G + 1.6, -21.4], 0.7, 0.7, rod);
add("blade", [X - 0.7, G - 0.4, -18.4], [X + 0.9, G + 1.2, -16.6], (t) => pick(C.spark, 0.5 + 0.2 * t.ny + (t.fx + t.fz > 1.2 ? 0.26 : 0)), [0, 0, 45], [X + 0.1, G + 0.4, -17.5]); for (const [z, a] of [[-13, 30], [-14.4, -40]] as const) add("blade", [X - 1.8, G + 0.3, z - 0.3], [X + 0.2, G + 1.3, z + 0.3], (t) => pick(C.moss, 0.6 + 0.3 * t.fy), [0, 0, a]);
bar("hilt", [4.2, H - 7, -1.6], [4.6, H + 10.6, 3.6], 1, 1, rod);

export const reshana = F.done("reshana", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4.2] }, { name: "hairB", parent: "hairA", pivot: [0, N - 4.8, 4.4] }, { name: "scarf", parent: "body", pivot: [4.8, N - 0.6, -1.4] },
  { name: "scarfTail", parent: "body", pivot: [0, H, 2.4] }, { name: "cape", parent: "body", pivot: [0, N - 1.6, 3] }, { name: "capeB", parent: "cape", pivot: [0, N - 9.8, 3.4] },
]);
