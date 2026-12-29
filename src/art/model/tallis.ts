// 탈리스 전용 모델: 저택 지하의 틈에 숨어 사는 드로우 워락. 한쪽으로 쓸어 넘긴 긴 백발과 뾰족한 귀, 이마로 올려 둔 검은 눈가리개.
// 두건 달린 긴 겉옷의 안감에는 별을 수놓았다. 하늘을 본 적이 없어서 별이 모두 같은 간격으로 줄지어 있다. 허리의 등불은 늘 꺼져 있다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, ramp, silk } from "./kit";

const C = {
  hair: ramp("#4a4470", "#7d78a4", "#b0b0d0", "#d8dcee", "#f4f8ff", "#ffffff"),
  night: ramp("#0c0a1c", "#17142e", "#262246", "#3c3866", "#625e92"),
  lining: ramp("#0e1c40", "#183062", "#264c8c", "#3e74b4"),
  ash: ramp("#2a2634", "#4a4456", "#746c80", "#a49cac", "#d6d0da"),
  silver: ramp("#3a3e56", "#666e8a", "#98a4bc", "#ccd8e6", "#ffffff"),
  violet: ramp("#2e1250", "#5a2490", "#9048d0", "#c88af4", "#f2dcff"),
};
const F = figure({
  hip: 14, neck: 25.2, hair: C.hair, skin: ramp("#2e2848", "#4a426a", "#6c628e", "#8e84ae", "#b8aed0"),
  face: { lash: hex("#e8ecfa"), brow: hex("#c4c8e0"), eyes: "sharp", iris: [hex("#5a1a5e"), hex("#a03a94"), hex("#e47cc4"), hex("#ffe0f4")], marks: [[8, 30, hex("#c4b8e4")], [8, 32, hex("#c4b8e4")], [8, 34, hex("#a89cc8")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const silver = mat(C.silver, { edge: 0.26, grain: 0.02 }), black = (o = {}) => silk(C.night, { fold: 0.09, gold: C.silver, ...o }), ash = (o = {}) => silk(C.ash, { fold: 0.06, ...o });
/** 안감의 별: 짜 맞춘 듯 같은 간격으로 놓여 있다. */
const stars = (lift = 0): Paint => (t) => {
  const p = on(t), u = ((p.u + 40) % 1.8) - 0.9, v = ((p.v + 40) % 1.8) - 0.9;
  if (p.n !== 1 && Math.abs(u) + Math.abs(v) < 0.34) return C.silver[4];
  return pick(C.lining, 0.42 + lift + 0.2 * (p.v / p.h - 0.4) + 0.06 * Math.sin(p.u * 1.4));
};

// ---- 머리: 왼쪽 이마를 덮고 오른쪽 귀 뒤로 넘긴 긴 백발
F.ears(true);
F.cap(0.8);
F.bangs([[4.4, 6.8, -10], [3, 8, -20], [1.3, 7.6, -26], [-0.6, 5.8, -20], [-2.2, 4, -12], [-3.6, 2.8, -4], [-4.6, 3.4, 2]]);
add("head", [-5.8, N + 1.4, -4.8], [-4.5, N + 9.2, -2.9], lock(0.04));
add("head", [-5.6, N - 3.4, -4.7], [-4.6, N + 1.8, -3.3], lock(0.1));
add("head", [-5.4, N - 6, -4.6], [-4.8, N - 3.2, -3.6], lock(0.18));
add("head", [4.5, N + 3.4, -4.5], [5.5, N + 9.2, -3], lock(0.03));
pair("head", [4.3, N + 0.4, 1.9], [5.5, N + 6.4, 4.6], lock(0.02));
// 은 핀 셋으로 넘긴 쪽을 고정했다
for (const [y, z] of [[8.4, -3.2], [7.6, -2.2], [6.8, -1.2]] as const) add("head", [5.3, N + y, z - 0.4], [6, N + y + 0.5, z + 1.2], silver, [0, 0, 0]);
// 눈가리개: 이마로 밀어 올린 검은 비단. 뒤에서 묶은 끈이 늘어진다
add("head", [-5.4, N + 9, -5.5], [5.4, N + 11, -4.7], black({ lift: 0.02, fold: 0.05 }));
pair("head", [4.8, N + 9.1, -5], [5.8, N + 10.8, 4.9], black({ lift: 0, fold: 0.04 }));
add("head", [-5.3, N + 9, 4.6], [5.3, N + 10.7, 5.2], black({ lift: -0.04 }));
add("head", [-0.7, N + 9.4, -5.8], [0.7, N + 10.6, -5.4], (t) => (Math.abs(t.fx - 0.5) + Math.abs(t.fy - 0.5) < 0.42 ? C.violet[3] : C.night[1]));
bar("hairA", [1.4, N + 9.8, 5.2], [3, N + 2.6, 6.4], 1.1, 0.4, black({ lift: 0.06 }));
bar("hairA", [0.4, N + 9.8, 5.2], [-0.6, N + 0.6, 6.2], 1.1, 0.4, black({ lift: 0.03 }));
// 등의 긴 머리
add("hairA", [-4.7, N - 4.4, 3.5], [4.7, N + 2, 5.2], lock(0.01));
add("hairB", [-4.2, N - 9.8, 3.7], [4.2, N - 4, 5.2], lock(0.04));
for (const [x, l] of [[-3.3, 3.4], [-1.2, 5.2], [1, 4], [3, 2.6]] as const) add("hairB", [x - 1, N - 9.8 - l, 3.9], [x + 1, N - 9.4, 5], lock(0.09)), add("hairB", [x - 0.45, N - 11 - l, 4], [x + 0.45, N - 9.6 - l, 4.9], lock(0.2));

// ---- 몸: 목을 감싼 잿빛 속옷, 허리를 조인 검은 겉옷. 앞섶이 비스듬히 여며진다
add("body", [-1.9, N - 1.4, -1.8], [1.9, N + 1, 1.9], ash({ lift: -0.06, fold: 0 }));
add("body", [-3, H + 4.6, -2], [3, N - 1, 2.1], ash({ lift: -0.02 }));
add("body", [-3.4, H + 5.4, -2.4], [1.2, N - 1, -1.6], black({ lift: 0.02 }), [0, 0, 6]);
pair("body", [1.4, H + 4.6, -2.3], [3.5, N - 0.6, 2.4], black());
add("body", [-3.4, H + 0.6, 1.6], [3.4, N - 0.8, 2.6], black({ lift: -0.05 }));
add("body", [-2.6, H + 0.8, -2.1], [2.6, H + 5, 2.1], black({ lift: 0.03, fold: 0.04 }));
for (const y of [1.4, 2.8, 4.2]) add("body", [-1.4, H + y, -2.45], [1.4, H + y + 0.4, -2], silver), add("body", [-0.4, H + y - 0.2, -2.6], [0.4, H + y + 0.6, -2.2], silver);
add("body", [-2.5, N - 2.6, -2.75], [0.2, N - 1.9, -2.2], silver, [0, 0, -24]);
// 목걸이: 눈꺼풀처럼 감긴 은판. 계약의 표시다
add("body", [-0.9, N - 3.6, -2.9], [0.9, N - 2.6, -2.4], silver);
add("body", [-0.6, N - 3.25, -3.05], [0.6, N - 2.95, -2.8], () => C.violet[2]);
// 젖힌 두건: 안감의 별이 보인다
add("body", [-4.6, N - 2.2, 1], [4.6, N + 0.6, 5.4], black({ lift: 0.04 }));
add("body", [-3.7, N + 0.2, 1.8], [3.7, N + 1.4, 4.8], stars(0.08));
bars("body", [3.4, N - 2.2, -2.4], [4.3, N + 0.4, 2.4], 1.5, 1.5, black({ lift: 0.08 }));
pair("body", [2.6, N - 2.6, -2.8], [4.2, N - 1.6, -1.8], black({ lift: 0.1, fold: 0 }), [0, 0, -14]);

// ---- 허리와 겉옷 자락: 앞은 갈라지고 뒤는 길다. 안쪽은 별이다
add("body", [-3, H - 0.3, -2.5], [3, H + 0.9, 2.5], leather({ lift: -0.08 }));
add("body", [-0.8, H - 0.5, -2.9], [0.8, H + 1.1, -2.4], silver);
add("body", [-2.7, H - 3.6, -1.9], [2.7, H, 1.9], black({ lift: -0.08 }));
pair("body", [1.5, H - 8.4, -2.5], [3.4, H + 0.2, -1.9], black({ trim: 0.5 }), [-5, 0, 10], [2.4, H, -2.2]);
pair("body", [1.4, H - 8, -1.9], [3.2, H, -1.6], stars(), [-5, 0, 10], [2.4, H, -2.2]);
pair("body", [2.9, H - 8.6, -2.1], [3.5, H + 0.2, 2.4], black({ trim: 0.5 }), [0, 0, 13], [3.1, H, 0]);
add("scarfTail", [-3.8, H - 6.6, 2.2], [3.8, H + 0.4, 2.8], black(), [7, 0, 0], [0, H, 2.4]);
add("cape", [-4.2, H - 11.6, 3], [-0.2, H - 6, 3.6], black({ trim: 0.6 }), [5, 0, -4], [-2, H - 6, 3.2]);
add("cape", [0.2, H - 11.2, 3], [4.2, H - 6, 3.6], black({ trim: 0.6 }), [5, 0, 4], [2, H - 6, 3.2]);
add("cape", [-3.4, H - 10.6, 2.7], [3.4, H - 6, 3], stars(-0.06), [5, 0, 0], [0, H - 6, 3]);
// 꺼진 등불: 덮개를 닫고 끈으로 묶었다
bar("body", [-3.6, H + 0.3, -1.6], [-4.3, H - 1.6, -1.8], 0.35, 0.35, silver);
add("body", [-5.4, H - 2.2, -2.8], [-3.2, H - 1.5, -0.8], silver);
add("body", [-5.2, H - 4.6, -2.6], [-3.4, H - 2.1, -1], (t) => { const p = on(t); return p.n !== 1 && p.side < 0.4 ? C.silver[1] : C.night[t.fy > 0.5 ? 1 : 0]; });
add("body", [-5.4, H - 5.1, -2.8], [-3.2, H - 4.5, -0.8], silver);
pair("body", [2.9, H - 2.1, -1.4], [4.4, H + 0.3, 1], leather({ lift: 0, stitch: true }), [0, 0, 8]);

// ---- 팔: 몸에 붙는 소매, 손등을 덮는 긴 장갑
pair("armR", [4, N - 5.8, -1.3], [6.3, N - 0.8, 1.4], black({ lift: 0.02 }));
pair("armR", [3.7, N - 2, -1.6], [6.7, N - 0.5, 1.7], black({ lift: 0.1, fold: 0 }), [0, 0, -8]);
pair("foreR", [4, H + 2.6, -1.3], [6.3, N - 5, 1.4], ash({ lift: -0.1 }));
pair("foreR", [3.8, H + 1, -1.7], [6.6, H + 4, 1.8], black({ trim: 0.45, lift: 0.04 }), [0, 0, 4]);
F.hands();
for (const s of [1, -1]) add(s > 0 ? "foreR" : "foreL", [s * 4.4 - (s > 0 ? 0 : 1.6), H + 0.3, -0.95], [s * 4.4 + (s > 0 ? 1.6 : 0), H + 1.4, 0.95], black({ lift: 0.1, fold: 0 }));

// ---- 다리
pair("legR", [0.45, H - 7.2, -1.4], [3.1, H, 1.4], ash({ lift: -0.16 }));
pair("shinR", [0.45, 1.4, -1.5], [3.15, H - 6.6, 1.5], leather({ lift: -0.14 }));
for (const y of [2.4, 4.2, 6]) pair("shinR", [0.35, y, -1.65], [3.25, y + 0.45, 1.65], silver);
pair("shinR", [0.4, 0.4, -3.1], [3.2, 1.9, 1.6], leather({ lift: -0.1 }));
pair("shinR", [0.9, 0.4, -3.8], [2.7, 1.2, -3], leather({ lift: -0.04 }));
pair("shinR", [0.4, 0, -3.2], [3.2, 0.5, 1.7], () => C.night[0]);

// ---- 마법봉: 굴의 뿌리를 깎은 자루에, 거미 다리 같은 은 집게가 자줏빛 수정을 물었다
const X = 5.2, G = H + 0.7, root: Paint = (t) => pick(C.ash, 0.24 + 0.14 * t.ny + (Math.floor(t.z * 1.1) % 4 === 0 ? 0.12 : 0));
add("blade", [X - 0.4, G - 0.4, -8.6], [X + 0.4, G + 0.4, 2.8], root);
for (const z of [-8, -2.4, 2.6]) add("blade", [X - 0.65, G - 0.65, z - 0.4], [X + 0.65, G + 0.65, z + 0.4], silver);
for (const a of [45, 135, 225, 315]) add("blade", [X - 0.25, G + 0.9, -11.8], [X + 0.25, G + 1.4, -8.2], silver, [0, 0, a], [X, G, -10]);
add("blade", [X - 0.85, G - 0.85, -12.4], [X + 0.85, G + 0.85, -9], (t) => pick(C.violet, 0.5 + 0.22 * t.ny + (t.fx + t.fz > 1.3 ? 0.28 : 0)), [0, 0, 45], [X, G, -10]);
bar("hilt", [4, H - 4, -1.4], [4.4, H + 3, -1.8], 0.8, 0.8, root);
bar("hilt", [4.4, H + 3, -1.8], [4.55, H + 5.4, -2], 1.5, 1.5, (t) => pick(C.violet, 0.5 + 0.24 * t.ny));

export const tallis = F.done("tallis", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4.2] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 4.2, 4.4] },
  { name: "scarfTail", parent: "body", pivot: [0, H, 2.4] },
  { name: "cape", parent: "scarfTail", pivot: [0, H - 6.2, 3.1] },
]);
