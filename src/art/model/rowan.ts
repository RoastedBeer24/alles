// 로완 전용 모델: 수도원에서 자란 소서러. 왕가의 후계자라며 입혀 둔 붉은 망토 밑에 물들이지 않은 수도복이 그대로다.
// 잿빛 흰 머리는 끝으로 갈수록 불씨처럼 붉다. 소맷부리는 제 마법에 그을렸고, 손목에는 끊어진 쇠고랑이 남았다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, R, ramp, silk } from "./kit";

const C = {
  hair: ramp("#4c4c6c", "#7c80a0", "#acb2c8", "#d4dae6", "#f0f4f6", "#ffffff"),
  ember: ramp("#e6e2e4", "#f2b8a0", "#ee7c5c", "#d8403c", "#9c1e34"),
  cream: ramp("#786a68", "#a89a8c", "#d2c6b0", "#ece4d0", "#fffcf0"),
  red: ramp("#30081c", "#5e0f26", "#94202e", "#c63c38", "#ee7a50"),
  soot: ramp("#1c1620", "#38303a", "#5e5254", "#8c7e76"),
  gold: ramp("#6a4424", "#a2742e", "#d8a83e", "#f4d878", "#fff8cc"),
  berry: ramp("#6a0f1e", "#b4202c", "#ec5040", "#ffa878"),
  leaf: ramp("#1f3a34", "#3c6a4a", "#74a45a"),
};
const F = figure({
  hip: 12.9, neck: 23.6, hair: C.hair, skin: ramp("#8a5450", "#c48a78", "#ecbea0", "#fbdfc6", "#fff2e2"),
  face: { lash: hex("#3a2434"), brow: hex("#9a8890"), eyes: "round", iris: [hex("#6a1020"), hex("#c03428"), hex("#f48a3c"), hex("#ffe6a0")], iris2: [hex("#6a4410"), hex("#c88a1e"), hex("#f6cc4c"), hex("#fff8c0")], marks: [[7, 28, hex("#c8a096")], [8, 28, hex("#c8a096")], [7, 29, hex("#d8b4a4")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const gold = mat(C.gold, { edge: 0.24, grain: 0 }), iron = mat(R.steel, { edge: 0.2, grain: 0.04, lift: -0.16 });
const cream = (o: { lift?: number; fold?: number } = {}) => silk(C.cream, { fold: 0.08, ...o });
const red = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.red, { gold: C.gold, fold: 0.1, ...o });
/** 끝으로 갈수록 붉어지는 머리카락. from은 붉어지기 시작하는 높이, to는 다 붉어진 높이. */
const ember = (from: number, to: number, lift = 0): Paint => (t) => {
  const s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 40), k = (from - t.y + ((s * 7) % 5) * 0.35) / (from - to);
  return k < 0.08 ? lock(lift)(t) : pick(C.ember, Math.min(1, k) * 0.92 + 0.05 * t.ny + ((s * 5) % 7 === 0 ? 0.12 : 0));
};
/** 그을린 단: 아래로 갈수록 까맣게 타들었고, 경계에 불씨가 남았다. */
const scorched = (lift = 0): Paint => (t) => {
  const p = on(t), burn = p.low - Math.abs((Math.floor(p.u * 3) % 5) - 2) * 0.28;
  if (p.n === 1 && t.ny < 0) return C.soot[0];
  return p.n !== 1 && burn < 0.5 ? C.soot[burn < 0.1 ? 0 : 1] : p.n !== 1 && burn < 0.78 ? C.ember[3] : cream({ lift })(t);
};

// ---- 머리: 곧고 긴 머리. 앞머리는 눈썹에 닿고, 옆은 가슴까지 내려온다
F.ears("round");
F.cap(1);
F.bangs([[4.4, 4.6, 6], [2.9, 6.2, 5], [1.3, 6.7, -3], [-0.4, 6.3, 4], [-2, 6.8, -5], [-3.5, 5.8, -8], [-4.7, 4.4, -5]]);
pair("head", [4.4, N + 2.4, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
pair("head", [4.6, N - 2.2, -4.7], [5.5, N + 2.6, -3.3], lock(0.08));
pair("head", [4.65, N - 6.2, -4.6], [5.3, N - 2, -3.5], ember(N - 2.6, N - 6));
pair("head", [4.3, N + 0.4, 1.4], [5.6, N + 6.4, 4.7], lock(0.02));
add("hairA", [-5, N - 4.6, 3.5], [5, N + 2, 5.4], lock(0.01));
pair("hairA", [3.8, N - 6, 2.6], [5.6, N + 1.2, 4.6], ember(N - 2.6, N - 6.2));
([[-4.9, 3.4, 5.8], [-1.7, 3.3, 7.4], [1.4, 3.4, 6.4]] as const).forEach(([x, w, l], i) => {
  add("hairB", [x, N - 4.6 - l, 3.7 + (i % 2) * 0.2], [x + w, N - 4.2, 5.3 + (i % 2) * 0.2], ember(N - 6.4, N - 4.8 - l, 0.03), [0, 0, i - 1]);
  add("hairB", [x + 0.7, N - 7.2 - l, 3.9], [x + w - 0.7, N - 4.6 - l, 5], (t) => pick(C.ember, 0.76 + 0.24 * (1 - t.fy)), [0, 0, (i - 1) * 3]);
});
// 왼쪽 귀 위의 마가목 가지: 붉은 열매 셋과 잎. 이름을 준 나무다
bar("head", [-5.2, N + 6.6, -3.6], [-6.3, N + 9.6, 0.6], 0.4, 0.4, () => C.soot[1]);
for (const [y, z, a] of [[7.4, -4.2, 20], [9.7, -2.6, -30], [9.6, 0.4, 24]] as const) add("head", [-6.5, N + y - 0.5, z - 1.4], [-6.1, N + y + 0.5, z + 1.4], (t) => pick(C.leaf, 0.5 + t.fz * 0.5), [a, 0, 10]);
for (const [y, z] of [[7.7, -3], [8.7, -1.9], [7.5, -1.6]] as const) add("head", [-6.9, N + y - 0.62, z - 0.62], [-5.7, N + y + 0.62, z + 0.62], (t) => pick(C.berry, 0.5 + 0.3 * t.ny + (t.fy > 0.6 && t.fz < 0.4 ? 0.3 : 0)));

// ---- 몸: 물들이지 않은 수도복. 앞섶을 여미고 굵은 끈으로 맸다
add("body", [-2.6, H + 0.6, -1.9], [2.6, H + 5, 1.9], cream({ lift: -0.02 }));
add("body", [-3.2, H + 4.6, -2.5], [3.2, N - 1, 2.1], cream());
add("body", [-0.9, H + 1.4, -2.85], [0.7, N - 1.2, -2.2], cream({ lift: 0.1, fold: 0 }), [0, 0, -16]);
add("body", [-1.9, N - 1.2, -1.9], [1.9, N + 0.1, 1.9], cream({ lift: 0.08, fold: 0 }));
const rope: Paint = (t) => pick(C.gold, Math.floor((on(t).u + on(t).v) * 1.6) % 2 ? 0.3 : 0.52);
add("body", [-2.95, H + 0.3, -2.3], [2.95, H + 1.4, 2.3], rope);
bar("body", [-1.5, H + 0.6, -2.7], [-1.9, H - 5, -3.5], 0.6, 0.6, rope);
bar("body", [-0.8, H + 0.6, -2.7], [-0.9, H - 3.6, -3.4], 0.6, 0.6, rope);
add("body", [-2.3, H - 6, -3.95], [-1.5, H - 4.8, -3.15], rope);
// 억지로 입힌 왕가의 망토: 가슴의 금사슬, 넓은 깃, 어깨를 덮은 겹자락. 왼쪽 자락은 타서 짧다
pair("body", [1.4, N - 2.4, -2.9], [4.2, N - 0.6, 2.8], red({ lift: 0.02 }), [0, 0, -10]);
pair("body", [2.2, N - 1.2, -1.6], [3.9, N + 2, 3.2], red({ lift: 0.06, trim: 0 }), [0, 0, -16]);
add("body", [-3, N - 1, 2.4], [3, N + 2.2, 3.3], red({ lift: 0.02 }), [-8, 0, 0]);
pair("body", [2.4, N - 2.7, -3.3], [3.7, N - 1.4, -2.7], gold);
for (const [x, y] of [[-1.9, -2.8], [-0.95, -3.3], [0, -3.5], [0.95, -3.3], [1.9, -2.8]] as const) add("body", [x - 0.42, N + y, -3.15], [x + 0.42, N + y + 0.6, -2.7], gold);
pair("armR", [3.8, N - 4.4, -1.9], [6.9, N - 0.7, 2.2], red({ trim: 0.6, lift: 0.03 }), [0, 0, -7]);
add("mantleA", [-4.4, H + 0.4, 2.9], [4.4, N - 0.8, 3.5], red({ fold: 0.15 }));
add("mantleB", [0.1, H - 9.6, 3], [4.9, H + 0.6, 3.6], red({ fold: 0.15, trim: 0.7, lift: -0.02 }), [0, 0, 2]);
add("mantleB", [-4.9, H - 6, 3], [0.2, H + 0.6, 3.6], (t) => { const p = on(t), b = p.low - Math.abs((Math.floor(p.u * 3) % 7) - 3) * 0.34; return p.n !== 1 && b < 0.3 ? C.soot[0] : p.n !== 1 && b < 0.62 ? C.ember[3] : red({ fold: 0.15, lift: -0.02 })(t); }, [0, 0, -2]);

// ---- 치마: 무릎 아래까지 오는 겹자락. 옆이 트여 걸음이 편하다
add("body", [-3.1, H - 3, -2.3], [3.1, H + 0.5, 2.3], cream({ lift: -0.04 }));
add("body", [-1.7, H - 8, -2.9], [1.7, H - 0.2, -2.3], cream({ lift: 0.05, fold: 0.1 }), [-4, 0, 0], [0, H, -2.5]);
pair("body", [1.4, H - 7.4, -2.7], [3.9, H - 0.2, -2.1], cream({ fold: 0.12 }), [-5, 0, 8], [2.4, H, -2.4]);
pair("body", [2.9, H - 7, -2.2], [3.5, H + 0.2, 2.4], cream({ lift: -0.04, fold: 0.12 }), [0, 0, 12], [3, H, 0]);
add("body", [-3.4, H - 7.6, 2.1], [3.4, H + 0.2, 2.7], cream({ lift: -0.06, fold: 0.12 }), [6, 0, 0], [0, H, 2.4]);

// ---- 팔: 소매가 넓고 끝이 그을렸다. 끊어진 쇠고랑
pair("armR", [4.1, N - 5.8, -1.2], [6.3, N - 2.8, 1.2], cream());
pair("foreR", [4, H + 2.4, -1.3], [6.4, N - 5.3, 1.3], cream({ lift: 0.02 }));
pair("foreR", [3.6, H + 0.9, -1.8], [6.8, H + 3.6, 1.8], scorched(0.04));
F.hands();
pair("foreR", [4.2, H + 0.7, -1.15], [6.1, H + 1.6, 1.15], iron);
for (const [y, z] of [[-0.1, -1.3], [-0.9, -1.45]] as const) add("foreL", [-5.5, H + y, z - 0.3], [-4.7, H + y + 0.7, z + 0.3], iron, [0, 0, y * 40]);

// ---- 다리: 감은 천과 짚신에 가까운 가죽 샌들
pair("legR", [0.5, H - 6.6, -1.35], [3.1, H, 1.35], silk(C.soot, { fold: 0, lift: -0.05 }));
const wrap: Paint = (t) => { const p = on(t); return pick(C.cream, 0.42 + ((p.v + p.u * 0.3) % 1.2 < 0.34 ? -0.2 : 0.06) + 0.1 * t.ny); };
pair("shinR", [0.6, 1.2, -1.35], [3, H - 6.2, 1.35], wrap);
pair("shinR", [0.5, 0.3, -2.9], [3.1, 1.5, 1.5], F.skin(-0.02));
pair("shinR", [0.4, 0, -3.1], [3.2, 0.5, 1.7], leather({ lift: 0.02 }));
pair("shinR", [0.42, 0.9, -1.9], [3.18, 1.75, -1], leather({ lift: 0.12 }));
bars("shinR", [0.6, 1.9, -1.5], [3, 2.6, -1.5], 0.4, 0.6, leather({ lift: 0.1 }));

export const rowan = F.done("rowan", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4.2] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 4.4, 4.6] },
  { name: "mantleA", parent: "body", pivot: [0, N - 0.8, 3.1] },
  { name: "mantleB", parent: "mantleA", pivot: [0, H + 0.5, 3.2] },
]);
