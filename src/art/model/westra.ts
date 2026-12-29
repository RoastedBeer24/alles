// 웨스트라 전용 모델: 없어진 왕가의 근위대에 맹세한 하프엘프 팔라딘. 검게 그을린 옛 갑옷 위에 상아색 겉옷을 걸쳤고, 가슴의 왕관은 실이 바랬다.
// 한쪽으로 넘겨 땋은 금발, 어깨에만 걸친 짙은 청록 망토. 일행 가운데 가장 크다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, R, ramp, silk, steel } from "./kit";

const C = {
  hair: ramp("#5a4030", "#94704a", "#ccaa70", "#eed49a", "#fff0c4", "#fffdec"),
  iron: ramp("#10121c", "#1e2230", "#343a4c", "#525c72", "#8290a4", "#c4d0dc"),
  ivory: ramp("#746a6c", "#aaa094", "#d8ceb8", "#f2ead6", "#fffdf4"),
  teal: ramp("#081e28", "#0f3640", "#1c525a", "#327a7c", "#66aca4"),
  gold: ramp("#4c3218", "#86602a", "#b89244", "#dcc27a", "#f8ecc0"),
};
const F = figure({
  hip: 15, neck: 26.4, hair: C.hair, skin: ramp("#844c44", "#b87e68", "#e2b092", "#f6d6ba", "#fff0dc"),
  face: { lash: hex("#2e2024"), brow: hex("#94704a"), eyes: "keen", iris: [hex("#123c44"), hex("#24707a"), hex("#6cb8b4"), hex("#e4fff6")], marks: [[29, 25, hex("#c08474")], [30, 26, hex("#c08474")], [31, 27, hex("#b87868")], [32, 28, hex("#c08474")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const old = mat(C.gold, { edge: 0.22, grain: 0.05 }), ivory = (o = {}) => silk(C.ivory, { fold: 0.09, ...o }), teal = (o = {}) => silk(C.teal, { fold: 0.12, ...o });
const plate = (o: { trim?: number; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.trim && p.n !== 1 && p.low < o.trim) return pick(C.gold, 0.5 + 0.2 * t.ny);
  return steel({ ramp: C.iron, lift: o.lift })(t);
};
/** 겉옷 가슴의 왕관: 금실이 군데군데 풀렸다. */
const CROWN = ["#..#..#", "##.#.##", "#######", "#.###.#", "#######"];
const crest: Paint = (t) => {
  const p = on(t), x = Math.floor((p.u - p.w / 2) * 2 + 3.5), y = Math.floor((p.v - 1.2) * 2);
  return p.n === 2 ? (CROWN[y]?.[x] === "#" && (x * 3 + y * 5) % 11 !== 0 ? C.gold[2] : ivory({ fold: 0.04 })(t)) : ivory({ fold: 0.04 })(t);
};

// ---- 머리: 가르마를 한쪽으로 타서 넘기고, 땋아서 왼 어깨 앞으로 내렸다
F.ears(false);
F.cap(1.2);
F.bangs([[4.6, 5.4, 10], [3.2, 7, 20], [1.6, 7.9, 32], [-1, 6.6, -26], [-2.7, 5.4, -16], [-4.4, 3.6, -7]]);
bar("head", [1.4, N + 12.2, -2], [1.4, N + 10.2, -5], 1.2, 0.8, lock(0.12));
pair("head", [4.4, N + 2.8, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
add("head", [-5.6, N - 1.4, -4.7], [-4.6, N + 3, -3.4], lock(0.12));
pair("head", [4.4, N + 0.8, 1.4], [5.6, N + 6.4, 4.7], lock(0.02));
// 정수리를 감아 도는 땋은 띠
for (let i = 0; i < 6; i++) add("head", [-5.5 + (i % 2) * 0.1, N + 7.4, -3.6 + i * 1.4], [-4.5, N + 9, -2.1 + i * 1.4], F.plait, [i % 2 ? 8 : -8, 0, 0]);
add("hairA", [-4.6, N - 1.6, 1.6], [0, N + 2.6, 5], lock(0.02));
bar("hairA", [-3.6, N + 0.6, 2.6], [-4.8, N - 2.6, -2.4], 2.6, 2.4, lock(0.06));
for (let i = 0; i < 4; i++) add("hairB", [-6 + i * 0.12, N - 4.6 - i * 1.9, -4.4], [-3 - i * 0.08, N - 2.4 - i * 1.9, -2.2 - i * 0.05], F.plait, [0, 0, i % 2 ? 5 : -5]);
add("hairB", [-5.5, N - 11.2, -4.3], [-3.5, N - 10, -2.4], old);
add("hairB", [-5.2, N - 13.6, -4.1], [-3.8, N - 11, -2.6], lock(0.16), [0, 0, -3]);

// ---- 몸: 사슬 위에 흉갑, 그 위에 바랜 겉옷
add("body", [-2.7, H + 0.4, -2], [2.7, H + 5.2, 2], plate({ lift: -0.08 }));
add("body", [-3.5, H + 4.4, -2.7], [3.5, N - 1, 2.5], plate({ trim: 0.4 }));
add("body", [-2.7, H + 1, -3.15], [2.7, N - 1.7, -2.4], crest);
add("body", [-2.7, H + 1, 2.2], [2.7, N - 1.6, 2.9], ivory({ lift: -0.04 }));
add("body", [-2.3, N - 1.6, -2.2], [2.3, N + 0.9, 2.4], plate({ lift: 0.04, trim: 0 }));
add("body", [-2.5, N + 0.5, -2.4], [2.5, N + 1.1, 2.6], old);
// 허리: 두 겹 띠와 맹세를 적은 작은 두루마리들
add("body", [-3.2, H + 0.2, -3.3], [3.2, H + 1.6, 3], leather({ lift: 0.02, stitch: true }));
add("body", [-0.9, H - 0.1, -3.7], [0.9, H + 1.8, -3.1], old);
for (const [x, l] of [[-2.4, 3.2], [2.1, 2.5]] as const) add("body", [x - 0.5, H - l, -3.75], [x + 0.5, H + 0.6, -3.35], (t) => pick(C.ivory, 0.72 + (on(t).v * 2 % 1.5 < 0.5 && on(t).side > 0.2 ? -0.35 : 0)), [0, 0, x > 0 ? -4 : 3]);
// 자락: 겉옷 앞뒤와 옆의 쇠 자락
add("body", [-2.4, H - 7.6, -3.2], [2.4, H + 0.4, -2.6], ivory({ lift: 0.02, fold: 0.12 }), [-4, 0, 0], [0, H, -2.8]);
add("body", [-2.4, H - 7.9, -3.3], [2.4, H - 7.1, -2.5], old, [-4, 0, 0], [0, H, -2.8]);
add("body", [-2.8, H - 7.4, 2.3], [2.8, H + 0.4, 2.9], ivory({ lift: -0.05, fold: 0.12 }), [5, 0, 0], [0, H, 2.5]);
for (const y of [0, 1.9]) pair("body", [2.9, H - 2.2 - y, -2.1], [3.7, H + 0.8 - y, 2.1], plate({ trim: 0.45, lift: 0.03 }), [0, 0, 14 + y * 2], [2.9, H + 0.8, 0]);

// ---- 어깨와 팔: 겹친 견갑. 오른쪽에만 큰 것
pair("armR", [4, N - 5.9, -1.5], [6.5, N - 2.6, 1.5], plate({ lift: -0.06 }));
pair("armR", [3.8, N - 3.6, -1.9], [7, N - 0.8, 1.9], plate({ trim: 0.45 }), [0, 0, -8]);
add("armR", [3.7, N - 1.9, -2.3], [7.6, N + 0.4, 2.3], plate({ trim: 0.45, lift: 0.05 }), [0, 0, -12]);
add("armR", [4.9, N - 0.2, -1.2], [6.5, N + 1.2, 1.2], old, [0, 0, -12]);
pair("foreR", [4, H + 3.6, -1.5], [6.5, N - 5.5, 1.5], plate({ lift: -0.04 }));
F.hands((lift = 0) => mat(C.iron, { lift: 0.06 + lift, edge: 0.2, grain: 0 }));
pair("foreR", [3.9, H + 1, -1.6], [6.6, H + 4.4, 1.6], plate({ trim: 0.45, lift: 0.04 }));

// ---- 망토: 왼 어깨에 걸쳐 등으로 흐른다. 단이 해졌다
add("mantleA", [-6.9, N - 3, -1.9], [-2.4, N + 0.5, 3.4], teal({ lift: 0.04 }), [0, 0, 12]);
add("mantleA", [-3.6, N - 1.6, -3.2], [-2.2, N - 0.2, -2.5], old, [0, 0, 45]);
add("mantleA", [-5.2, H + 1, 3], [3.4, N - 0.4, 3.7], teal());
const ragged: Paint = (t) => { const p = on(t); return p.n !== 1 && p.low < 0.35 + (Math.floor(p.u * 2) % 3) * 0.3 ? C.teal[0] : teal({ lift: -0.02, fold: 0.15 })(t); };
add("mantleB", [-5.4, H - 9.8, 3.1], [-0.8, H + 1.4, 3.8], ragged, [0, 0, -2]);
add("mantleB", [-1, H - 8.8, 3.2], [3.7, H + 1.4, 3.9], ragged, [0, 0, 3]);

// ---- 다리: 무릎까지 오는 쇠 각반
pair("legR", [0.4, H - 7.4, -1.7], [3.4, H, 1.7], silk(C.iron, { fold: 0.05, lift: -0.1 }));
pair("legR", [0.5, H - 6, -2], [3.4, H - 1, -1.2], plate({ lift: 0 }));
pair("shinR", [0.4, 1.4, -1.7], [3.3, H - 6.6, 1.7], plate({ lift: -0.02 }));
pair("shinR", [0.7, H - 8, -2.4], [3, H - 5.6, -1.4], plate({ lift: 0.1, trim: 0.4 }));
pair("shinR", [0.3, 0.4, -3.1], [3.4, 2, 1.8], plate({ trim: 0.4 }));
pair("shinR", [0.8, 0.4, -3.8], [2.9, 1.4, -3], plate({ lift: 0.08 }));

// ---- 장검: 근위대의 것. 코등이가 왕관 모양이다. 칼집은 왼쪽 허리에
const { X, G } = F.blade(15.6, 0.95);
add("blade", [X - 0.6, G - 2.1, -2.9], [X + 0.6, G + 2.1, -1.9], old);
for (const s of [-1.8, 0, 1.8]) add("blade", [X - 0.5, G + s - 0.35, -3.7], [X + 0.5, G + s + 0.35, -2.7], old);
add("blade", [X - 0.45, G - 0.5, -1.9], [X + 0.45, G + 0.5, 2.4], (t) => (Math.floor(t.fz * 9) % 2 ? C.teal[1] : C.teal[3]));
add("blade", [X - 0.75, G - 0.75, 2.4], [X + 0.75, G + 0.75, 3.7], old);
bar("body", [-4.1, H + 1.4, -2.4], [-5.2, H - 5.4, 9.6], 0.9, 2, leather({ lift: -0.08 }));
bar("body", [-5.1, H - 4.9, 8.7], [-5.35, H - 6.2, 11], 1.1, 2.2, old);
bar("hilt", [-4.05, H + 1.6, -2.7], [-4, H + 2.1, -3.5], 1.2, 3.8, old);
bar("hilt", [-4, H + 2.1, -3.5], [-3.7, H + 4, -6.8], 0.9, 0.9, (t) => C.teal[Math.floor(t.fz * 9) % 2 ? 1 : 3]);
bar("hilt", [-3.7, H + 4, -6.8], [-3.6, H + 4.6, -7.8], 1.4, 1.4, () => R.gold?.[3] ?? C.gold[3]);
bars("body", [3.4, N - 6.4, -2.9], [3.4, N - 2, -2.9], 0.5, 0.4, leather({ lift: 0.04 }));

export const westra = F.done("westra", [
  { name: "hairA", parent: "head", pivot: [-3, N + 1.4, 3] },
  { name: "hairB", parent: "hairA", pivot: [-4.6, N - 2.6, -3] },
  { name: "mantleA", parent: "body", pivot: [0, N - 0.6, 3.1] },
  { name: "mantleB", parent: "mantleA", pivot: [0, H + 1.2, 3.4] },
]);
