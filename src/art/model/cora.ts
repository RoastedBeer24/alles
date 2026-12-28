// 코라 전용 모델: 상단 짐칸에 숨어 탄 하플링 밀항자. 훔쳐 입은 커다란 외투에 납작모자를 눌러썼다. 작을 뿐 어른이다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, R, ramp, silk } from "./kit";

const C = {
  hair: ramp("#5c3420", "#946030", "#c98e3c", "#ecbc5a", "#fbe08c", "#fff6c8"),
  coat: ramp("#142832", "#1f4450", "#2f6670", "#4c8f92", "#86c2b8"),
  cream: ramp("#8a7a72", "#bba890", "#e0d2b4", "#f6ecd4", "#fffaf0"),
  must: ramp("#6e3a1c", "#a8641e", "#dc9a30", "#f6c858", "#ffe9a0"),
  brown: ramp("#2c1a22", "#4a2e2a", "#704a36", "#966a48", "#c09468"),
  rust: ramp("#4a1a24", "#7c2e2c", "#b04c38", "#d8764c", "#f2a878"),
};
const F = figure({
  hip: 11.2, neck: 20.8, hair: C.hair, skin: ramp("#9c5a50", "#d08c72", "#efb890", "#fbdab8", "#fff0dc"),
  face: { lash: hex("#3a2030"), brow: hex("#a06a30"), eyes: "round", iris: [hex("#3a2a86"), hex("#5a58cc"), hex("#92a0f4"), hex("#dfe6ff")], marks: [[5, 27], [7, 25], [9, 27], [11, 25], [28, 25], [30, 27], [32, 25], [34, 27], [19, 25], [21, 26]].map(([x, y]) => [x, y, hex("#dc9a74")]) },
});
const { add, pair, bar, lock, H, N } = F;
const gold = mat(C.must, { edge: 0.24, grain: 0 }), cream = (o = {}) => silk(C.cream, { fold: 0.05, ...o }), must = (o = {}) => silk(C.rust, { fold: 0.12, ...o });
/** 외투: 단에 박음질이 도드라진 두꺼운 천. */
const coat = (lift = 0): Paint => (t) => {
  const p = on(t);
  if (p.n !== 1 && Math.abs(p.low - 0.8) < 0.17 && Math.floor(p.u * 2) % 2) return C.coat[4];
  return silk(C.coat, { fold: 0.09, lift })(t);
};
/** 바둑판무늬 모자. */
const tweed = (lift = 0): Paint => (t) => {
  const p = on(t), a = Math.floor(p.u / 1.33) & 1, b = Math.floor(p.v / 1.33) & 1;
  return pick(C.brown, 0.55 + 0.16 * t.ny + lift + (a !== b ? 0.08 : a ? 0.18 : -0.08));
};
const boot = (lift = 0) => silk(R.leather, { fold: 0.05, lift });

// ---- 머리: 제멋대로 뻗치는 단발. 모자 아래로 삐져나온다
F.ears(false);
F.cap(0.8, false);
F.bangs([[4.1, 5.6, 14], [2.6, 7.2, 10], [1.1, 7.6, -8], [-0.6, 6.7, 12], [-2.4, 7.1, -12], [-4, 5.4, -15]]);
pair("head", [4.4, N + 2.4, -4.6], [5.6, N + 9, -2.8], lock(0.04));
pair("head", [4.7, N + 0.6, -4.4], [5.7, N + 2.6, -3.2], lock(0.13), [0, 0, 12]);
pair("head", [4.4, N + 0.6, 1.4], [5.8, N + 6.6, 4.6], lock(0.02));
([[-4.3, -0.9, -16], [-2.2, -1.6, -5], [0, -1.2, 4], [2.2, -1.7, 8], [4.3, -0.8, 18]] as const).forEach(([x, low, a], i) => {
  add("head", [x - 1.2, N + low + 0.6, 3 + (i % 2) * 0.3], [x + 1.2, N + 2.4, 5 + (i % 2) * 0.3], lock(0.04), [6, 0, a]);
  add("head", [x - 0.6, N + low - 0.4, 3.6], [x + 0.6, N + low + 1, 5], lock(0.13), [10, 0, a]);
});
pair("head", [5.3, N + 0.2, 2.2], [6.5, N + 1.8, 4.2], lock(0.14), [0, 0, 30]);
// 왼쪽 귀 뒤에서 질끈 묶은 꽁지
bar("braidL", [-5.4, N + 3.4, 3.4], [-7.4, N + 2.8, 4.4], 1.7, 1.7, lock(0.05));
bar("braidL", [-5.7, N + 3.4, 3.5], [-6.2, N + 3.2, 3.8], 2.1, 2.1, must());
bar("braidL", [-7.2, N + 3, 4.2], [-8.6, N + 0.4, 5], 1.5, 1.6, lock(0.1));
bar("braidL", [-8.4, N + 0.8, 4.9], [-8.7, N - 1.2, 5.2], 0.9, 1, lock(0.18));
// 납작모자: 비스듬히 눌러쓰고 머리핀과 자물쇠 따개를 꽂아 두었다
add("head", [-5.8, N + 8.9, -5.6], [5.8, N + 10.2, 5], tweed(-0.12), [0, 0, -4]);
add("head", [-6.9, N + 9.9, -5.4], [7.1, N + 11.7, 6.2], tweed(), [3, 0, -6]);
add("head", [-5.2, N + 11.4, -4], [5.6, N + 12.6, 5], tweed(0.06), [3, 0, -7]);
add("head", [-0.6, N + 12.4, 0], [0.8, N + 13.2, 1.4], must());
add("head", [-4.4, N + 9.2, -8.4], [4.4, N + 9.9, -5.2], tweed(0.04), [-7, 0, -4], [0, N + 9.7, -5.3]);
add("head", [-3.4, N + 9.1, -9.1], [3.4, N + 9.75, -8.2], tweed(-0.04), [-7, 0, -4], [0, N + 9.7, -5.3]);
bar("head", [3.6, N + 9.3, -5.9], [6, N + 10.7, -5.3], 0.35, 0.35, () => R.steel[5]);
bar("head", [3.2, N + 9.6, -5.9], [5.4, N + 11.3, -5.5], 0.35, 0.35, gold);

// ---- 몸: 크림색 속옷 위에 몸보다 큰 청록 외투. 겨자색 목도리를 둘렀다
add("body", [-2.7, H + 0.4, -1.8], [2.7, N - 1, 1.9], cream());
pair("body", [0.9, H + 1.2, -2.7], [3.7, N - 1.4, -1.6], coat(), [0, 0, 3]);
pair("body", [3, H + 0.8, -2.2], [3.8, N - 1.2, 2.4], coat(-0.04));
add("body", [-3.7, H + 0.8, 1.7], [3.7, N - 1, 2.6], coat(-0.02));
pair("body", [1, N - 4.8, -3.1], [2.5, N - 1.4, -2.5], coat(0.12), [0, 0, 16]);
for (const y of [2.4, 4.2]) pair("body", [1.5, H + y, -3], [2.1, H + y + 0.6, -2.6], gold);
add("body", [-3.7, N - 2, -2.9], [3.7, N - 0.5, 3.2], must());
add("body", [-2.9, N - 0.8, -2.4], [2.9, N + 0.4, 2.8], must({ lift: 0.08 }));
add("body", [-1.4, N - 2.6, -3.6], [1.6, N - 0.8, -2.7], must({ lift: 0.04 }), [0, 0, -12]);
bar("scarfTail", [-2, N - 1.4, 2.9], [-3, N - 6.6, 4.2], 1.9, 0.5, must());
bar("cape", [-3, N - 6.4, 4.1], [-3.5, N - 10.4, 4.8], 2, 0.45, must({ lift: 0.06, trim: 0 }));
bar("cape", [-3.5, N - 10.2, 4.8], [-3.6, N - 11.2, 5], 1.9, 0.4, cream());
// 어깨에 비껴 멘 가방끈과 허리의 주머니, 열쇠 꾸러미
add("body", [-4, N - 6.6, -3.15], [4, N - 5.7, -2.6], leather({ stitch: true, lift: 0.06 }), [0, 0, 38]);
add("body", [-3.1, H + 0.1, -3], [3.1, H + 1.2, 2.8], leather({ lift: 0.02 }));
add("body", [-0.8, H - 0.1, -3.3], [0.8, H + 1.4, -2.7], gold);
pair("body", [3.3, H - 2.4, -1.6], [5, H + 0.4, 1.4], leather({ lift: 0.08, stitch: true }), [0, 0, 8]);
bar("body", [1.9, H + 0.2, -3.2], [2, H - 1.4, -3.6], 0.3, 0.3, gold);
add("body", [1.4, H - 2.6, -3.9], [2.6, H - 1.2, -3.5], (t) => (Math.hypot(t.x - 2, t.y - H + 1.9) > 0.35 ? C.must[3] : C.must[0]));
for (const a of [-20, 6, 28]) add("body", [1.85, H - 4.3, -3.8], [2.15, H - 2.4, -3.55], () => R.steel[a > 0 ? 4 : 5], [0, 0, a], [2, H - 2.4, -3.6]);
// 자락: 앞이 트이고 무릎까지 온다
pair("body", [1.2, H - 5, -2.9], [4, H + 0.6, -2.3], coat(0.02), [-8, 0, 10], [2.6, H + 0.6, -2.3]);
pair("body", [3.1, H - 5.6, -2.5], [3.7, H + 0.6, 2.6], coat(), [0, 0, 13], [3.1, H + 0.6, 0]);
pair("body", [0.1, H - 6, 2.3], [3.9, H + 0.6, 2.9], coat(-0.02), [10, 0, 5], [2.2, H + 0.6, 2.3]);

// ---- 팔: 부푼 소매를 걷어 올려 안감이 보인다
pair("armR", [3.6, N - 6, -1.7], [6.8, N - 0.9, 1.7], coat(0.02), [0, 0, -4]);
pair("foreR", [3.7, H + 3.2, -1.8], [6.8, N - 5.2, 1.8], coat());
pair("foreR", [3.5, H + 1.8, -2], [7, H + 3.5, 2], cream({ lift: 0.04 }));
F.hands();
// 손가락 끝이 없는 장갑
pair("foreR", [4.35, H + 0.5, -0.9], [5.95, H + 1.9, 0.9], leather({ lift: 0.02 }));

// ---- 다리: 반바지, 줄무늬 긴 양말, 발보다 큰 장화
pair("legR", [0.3, H - 4.2, -1.8], [3.4, H + 0.2, 1.8], silk(C.brown, { fold: 0.06 }));
pair("legR", [0.2, H - 4.6, -1.95], [3.5, H - 3.8, 1.95], silk(C.brown, { lift: 0.16, fold: 0 }));
const stripe: Paint = (t) => pick(Math.floor(t.y / 0.9) & 1 ? C.rust : C.cream, 0.56 + 0.08 * t.nx - 0.05 * t.nz);
pair("legR", [0.6, H - 5.8, -1.3], [3, H - 4, 1.3], stripe);
pair("shinR", [0.6, 3.6, -1.3], [3, H - 5, 1.3], stripe);
pair("shinR", [0.3, 1.2, -1.8], [3.4, 4, 1.8], boot(0));
pair("shinR", [0.1, 3.5, -2], [3.6, 4.5, 2], boot(0.16));
pair("shinR", [0.2, 0.4, -3.5], [3.5, 2.1, 1.9], boot(0.06));
pair("shinR", [0.15, 0, -3.6], [3.55, 0.6, 2], () => R.leather[0]);
for (const y of [1.9, 2.9]) pair("shinR", [1, y, -2.15], [2.8, y + 0.35, -1.7], () => C.cream[3]);

// ---- 소검: 짧고 곧다. 손에 쥔 것과 허리 뒤에 가로로 꽂은 것
const { X, G } = F.blade(9.4, 0.72);
const grip: Paint = (t) => (Math.floor(t.fz * 9) % 2 ? C.rust[1] : C.rust[3]);
add("blade", [X - 0.6, G - 1.7, -2.7], [X + 0.6, G + 1.7, -1.8], gold);
add("blade", [X - 0.42, G - 0.45, -1.8], [X + 0.42, G + 0.45, 1.8], grip);
add("blade", [X - 0.65, G - 0.65, 1.8], [X + 0.65, G + 0.65, 2.8], gold);
bar("body", [4.6, H + 2.4, 3.5], [-4.2, H + 0.4, 3.5], 1.2, 1.5, leather({ stitch: true, lift: -0.08 }));
bar("hilt", [-4.1, H + 0.4, 3.5], [-4.8, H + 0.24, 3.5], 1.4, 2.6, gold);
bar("hilt", [-4.8, H + 0.24, 3.5], [-7.4, H - 0.36, 3.5], 0.85, 0.9, grip);
bar("hilt", [-7.4, H - 0.36, 3.5], [-8.2, H - 0.54, 3.5], 1.2, 1.2, gold);

export const cora = F.done("cora", [
  { name: "braidL", parent: "head", pivot: [-5.4, N + 3.4, 3.4] },
  { name: "scarfTail", parent: "body", pivot: [-2, N - 1.2, 2.9] },
  { name: "cape", parent: "scarfTail", pivot: [-3, N - 6.4, 4.1] },
]);
