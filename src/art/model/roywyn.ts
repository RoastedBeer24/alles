// 로이윈 전용 모델: 마법 대장간을 쫓는 노움 위저드. 높이 묶은 복숭앗빛 머리, 이마에 올린 보안경, 겨자색 겉옷 위의 그을린 앞치마.
// 등에는 도면통을 졌고, 지팡이는 스스로 깎고 조인 것이다. 일행 가운데 가장 작다. 작을 뿐 어른이다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, R, ramp, silk } from "./kit";

const C = {
  hair: ramp("#6a2848", "#a4486a", "#da7288", "#f49ca0", "#ffc8b8", "#fff0de"),
  must: ramp("#5e3a18", "#94601e", "#c8902e", "#ecbc50", "#ffe596"),
  cream: ramp("#80707a", "#b4a49c", "#dccfb8", "#f4ead4", "#fffcf2"),
  apron: ramp("#1c1822", "#302a34", "#4a4048", "#6a5a5c", "#8e7a74"),
  plum: ramp("#26163a", "#40265a", "#603c7c", "#8a5ca0", "#b88cc4"),
  brass: ramp("#4e2c18", "#8a5420", "#c88a34", "#f0c262", "#fff0b4"),
  glass: ramp("#12405a", "#2a7e94", "#66c4c4", "#c0f4e0", "#ffffff"),
  paper: ramp("#8a7054", "#c0a47c", "#e6d2a8", "#f8ecca"),
};
const F = figure({
  hip: 9.6, neck: 18.6, hair: C.hair, skin: ramp("#925444", "#c88668", "#ecb48e", "#fbd8b6", "#fff0da"),
  face: { lash: hex("#3c1a34"), brow: hex("#a4486a"), eyes: "round", iris: [hex("#0e4a4c"), hex("#1e8a80"), hex("#5cd0a8"), hex("#dcfff0")], marks: [[6, 29, hex("#7a6a64")], [7, 30, hex("#8c7a70")], [8, 29, hex("#a08c7e")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const brass = mat(C.brass, { edge: 0.26, grain: 0.03 }), cream = (o = {}) => silk(C.cream, { fold: 0.06, ...o }), must = (o = {}) => silk(C.must, { fold: 0.1, ...o }), plum = (o = {}) => silk(C.plum, { fold: 0.08, ...o });
/** 앞치마: 두꺼운 가죽. 단에 박음질이 있고 불똥 자국이 점점이 남았다. */
const apron = (lift = 0): Paint => (t) => {
  const p = on(t), spot = (Math.floor(p.u * 1.5) * 7 + Math.floor(p.v * 1.5) * 13) % 23;
  if (p.n !== 1 && Math.abs(Math.min(p.low, p.side) - 0.6) < 0.17 && Math.floor((p.u + p.v) * 2) % 2) return C.must[3];
  return spot === 0 && p.n !== 1 ? C.apron[0] : pick(C.apron, 0.42 + 0.16 * t.ny - 0.06 * t.nz + lift);
};

// ---- 머리: 높이 묶어 폭포처럼 갈라지는 머리. 연필을 꽂아 두고는 늘 찾는다
F.ears(false);
F.cap(1.6);
F.bangs([[4.4, 4.9, 12], [2.9, 6.6, 9], [1.2, 7.1, -9], [-0.6, 6.2, 8], [-2.3, 7, -10], [-4.1, 5, -13]]);
pair("head", [4.4, N + 2.2, -4.7], [5.6, N + 9.2, -2.9], lock(0.04));
pair("head", [4.7, N + 0.2, -4.5], [5.5, N + 2.5, -3.3], lock(0.14), [0, 0, 10]);
pair("head", [4.4, N + 1.4, 1.4], [5.7, N + 6.6, 4.6], lock(0.02));
add("head", [-1.9, N + 11.4, 0.8], [1.9, N + 13, 4.4], plum({ lift: 0.1, fold: 0 }));
bars("head", [1, N + 12.4, 2.4], [3.6, N + 14, 1.6], 0.7, 1.7, plum({ lift: 0.16 }));
add("hairA", [-2.6, N + 11.6, 2.6], [2.6, N + 15, 6.4], lock(0.08));
([[-3.4, 10, -14], [-1.2, 12.4, -4], [1.2, 12, 5], [3.4, 9.6, 15]] as const).forEach(([x, l, a], i) => {
  add("hairA", [x - 1.2, N + 14 - l * 0.55, 4.6 + (i % 2) * 0.4], [x + 1.2, N + 14.2, 6.8 + (i % 2) * 0.4], lock(0.03 + (i % 2) * 0.04), [8, 0, a], [x * 0.5, N + 14, 5.4]);
  add("hairB", [x - 1, N + 14 - l, 5.2 + (i % 2) * 0.4], [x + 1, N + 14.6 - l * 0.55, 7 + (i % 2) * 0.4], lock(0.09), [8, 0, a], [x * 0.5, N + 14, 5.4]);
  add("hairB", [x - 0.5, N + 12.8 - l, 5.5], [x + 0.5, N + 14.2 - l, 6.7], lock(0.2), [8, 0, a], [x * 0.5, N + 14, 5.4]);
});
bar("head", [-3, N + 11.6, 1.4], [3.8, N + 13.8, 3.2], 0.55, 0.55, (t) => (t.x > 2.8 ? C.apron[1] : C.must[3]));
// 보안경: 이마 위로 밀어 올린 놋쇠 테와 푸른 알
add("head", [-5.35, N + 8.9, -5.2], [5.35, N + 10, 4.9], leather({ lift: 0 }));
for (const s of [-1, 1]) {
  add("head", [s * 2.5 - 2.1, N + 7.9, -6.4], [s * 2.5 + 2.1, N + 11.6, -4.9], brass, [-10, 0, 0], [0, N + 9.4, -5]);
  add("head", [s * 2.5 - 1.4, N + 8.5, -6.75], [s * 2.5 + 1.4, N + 11, -6.3], (t) => { const p = on(t); return pick(C.glass, 0.32 + p.v * 0.08 + (Math.abs(p.u - p.v) < 0.45 ? 0.45 : 0)); }, [-10, 0, 0], [0, N + 9.4, -5]);
}
add("head", [-0.5, N + 9.2, -6.2], [0.5, N + 10.1, -5.2], brass);

// ---- 몸: 크림색 셔츠, 겨자색 겉옷, 목까지 오는 앞치마
add("body", [-2.7, H + 0.4, -1.8], [2.7, N - 1, 1.9], cream());
pair("body", [2.2, H + 0.8, -2.2], [3.6, N - 1.2, 2.3], must());
add("body", [-3.5, H + 0.8, 1.6], [3.5, N - 1, 2.4], must({ lift: -0.03 }));
add("body", [-2.5, H + 0.2, -2.8], [2.5, N - 2, -2], apron(0.04));
pair("body", [1.5, N - 2.4, -2.6], [2.4, N - 0.2, 1.8], apron(0.14), [0, 0, 10]);
add("body", [-2, N - 1.2, -2], [2, N + 0.3, 2], cream({ lift: 0.1, fold: 0 }));
pair("body", [0.2, N - 1.9, -2.5], [2.2, N - 0.7, -1.8], cream({ lift: 0.14, fold: 0 }), [0, 0, 20]);
add("body", [-0.55, N - 2.4, -2.95], [0.55, N - 1.4, -2.4], plum({ lift: 0.2, fold: 0 }), [0, 0, 45]);
// 앞주머니의 자와 접은 도면, 허리의 연장
add("body", [-1.6, H + 2.6, -3.1], [1.6, H + 4.6, -2.7], apron(0.16));
add("body", [-1.2, H + 4, -3.05], [0.2, H + 5.8, -2.8], (t) => pick(C.paper, 0.7 + (on(t).v * 3 % 1.6 < 0.5 ? -0.25 : 0)), [0, 0, 7]);
add("body", [0.6, H + 4, -3.05], [1.1, H + 6.2, -2.8], brass, [0, 0, -5]);
add("body", [-3.1, H - 0.1, -3], [3.1, H + 1, 2.6], leather({ lift: 0.04 }));
add("body", [-0.8, H - 0.2, -3.3], [0.8, H + 1.2, -2.8], brass);
pair("body", [3.1, H - 2.2, -1.5], [4.7, H + 0.5, 1.3], leather({ lift: 0.1, stitch: true }), [0, 0, 8]);
bar("body", [3.6, H + 0.4, -1.8], [3.9, H - 3.4, -2.2], 0.6, 0.6, brass);
add("body", [3.2, H - 4.4, -2.6], [4.7, H - 3.1, -1.8], brass);
// 앞치마 자락과 겉옷 자락
add("body", [-2.7, H - 4.8, -3], [2.7, H + 0.3, -2.4], apron(), [-5, 0, 0], [0, H, -2.5]);
pair("body", [2.3, H - 4.6, -2.4], [3.6, H + 0.4, 2.4], must({ lift: -0.02 }), [0, 0, 12], [3, H, 0]);
add("body", [-3.4, H - 5, 2], [3.4, H + 0.4, 2.6], must({ lift: -0.05 }), [8, 0, 0], [0, H, 2.2]);
// 등의 도면통: 말아 넣은 종이 끝이 비죽 나왔다
bar("scarfTail", [-4, H + 1, 4], [3, N + 1.4, 4], 3, 3, leather({ lift: 0.02, stitch: true }));
bar("scarfTail", [2.6, N + 0.9, 4], [3.6, N + 2, 4], 3.4, 3.4, brass);
for (const [d, l] of [[0, 2.6], [0.9, 1.7], [-0.8, 1.4]] as const) bar("scarfTail", [3.4 - d * 0.6, N + 1.6 + d * 0.6, 4 + d], [3.4 - d * 0.6 + l, N + 1.6 + d * 0.6 + l, 4 + d], 1, 1, (t) => pick(C.paper, 0.75 + 0.2 * t.ny));
add("body", [-4, N - 5.6, -3.15], [4, N - 4.8, -2.7], leather({ lift: 0.06 }), [0, 0, 40]);

// ---- 팔: 부푼 소매, 팔꿈치까지 오는 가죽 장갑
pair("armR", [3.7, N - 5.6, -1.6], [6.6, N - 0.9, 1.6], must({ lift: 0.03 }), [0, 0, -5]);
pair("foreR", [3.9, H + 2.6, -1.6], [6.6, N - 4.9, 1.6], cream({ lift: 0.04 }));
F.hands((lift = 0) => mat(C.apron, { lift: 0.12 + lift, grain: 0 }));
pair("foreR", [4, H + 0.7, -1.3], [6.3, H + 2.9, 1.3], apron(0.12));
pair("foreR", [3.8, H + 2.4, -1.5], [6.5, H + 3.1, 1.5], brass);

// ---- 다리: 자줏빛 바지와 앞코가 두툼한 작업화
pair("legR", [0.3, H - 4.4, -1.7], [3.3, H + 0.2, 1.7], plum());
pair("shinR", [0.4, 2.6, -1.5], [3.2, H - 4, 1.5], plum({ lift: -0.04 }));
pair("shinR", [0.3, 1, -1.7], [3.4, 3.6, 1.7], leather({ lift: 0.02 }));
pair("shinR", [0.2, 3.1, -1.9], [3.5, 4, 1.9], cream({ lift: 0, fold: 0 }));
pair("shinR", [0.2, 0.4, -3.4], [3.5, 2, 1.8], leather({ lift: 0.06 }));
pair("shinR", [0.3, 0.5, -3.7], [3.4, 1.7, -2.5], brass);
pair("shinR", [0.15, 0, -3.6], [3.55, 0.6, 1.9], () => R.leather[0]);

// ---- 지팡이: 참나무 자루에 놋쇠 고리를 물리고, 끝의 집게가 푸른 돌을 문다
const X = 5.2, G = H + 0.7, wood: Paint = (t) => pick(R.leather, 0.5 + 0.14 * t.ny + (Math.floor(t.z * 1.3) % 5 === 0 ? -0.16 : 0.04));
add("blade", [X - 0.45, G - 0.45, -11], [X + 0.45, G + 0.45, 8], wood);
for (const z of [-10.6, -3, 7.4]) add("blade", [X - 0.75, G - 0.75, z - 0.5], [X + 0.75, G + 0.75, z + 0.5], brass);
for (const a of [0, 90, 180, 270]) add("blade", [X - 0.4, G + 0.9, -14.6], [X + 0.4, G + 1.7, -10.9], brass, [0, 0, a], [X, G, -12]);
add("blade", [X - 1, G - 1, -14.4], [X + 1, G + 1, -12], (t) => pick(C.glass, 0.5 + 0.2 * t.ny + (t.fx + t.fy > 1.3 ? 0.3 : 0)), [0, 0, 45], [X, G, -13]);
bar("hilt", [-5, H - 5, 2.8], [-4.4, N + 4, 3.2], 0.9, 0.9, wood);
bar("hilt", [-4.4, N + 4, 3.2], [-4.2, N + 7, 3.4], 2, 2, brass);
bar("hilt", [-4.25, N + 6, 3.35], [-4.1, N + 8, 3.5], 1.5, 1.5, (t) => pick(C.glass, 0.55 + 0.3 * t.ny));

export const roywyn = F.done("roywyn", [
  { name: "hairA", parent: "head", pivot: [0, N + 13.4, 4.6] },
  { name: "hairB", parent: "hairA", pivot: [0, N + 8, 6] },
  { name: "scarfTail", parent: "body", pivot: [0, N - 3, 3] },
]);
