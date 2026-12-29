// 볼라 전용 모델: 무리를 떠난 하프오크 바바리안. 일행 가운데 가장 크고 어깨가 넓다. 잿빛 도는 풀빛 살갗, 한쪽을 짧게 민 은회색 머리에 굵은 땋은 머리 하나, 작은 엄니.
// 어깨에는 털가죽과 감은 밧줄, 손바닥에는 밧줄에 쓸린 자리를 감은 붕대. 땋은 머리에는 죽은 열하나의 뼈 구슬을 하나씩 꿰었다.

import { figure } from "./figure";
import { cloth, grow, hash, hex, horn, leather, mat, on, type Paint, pick, R, ramp, silk, steel } from "./kit";

const C = {
  hair: ramp("#3c3a4a", "#646274", "#9290a0", "#bebcc6", "#e2e2e6", "#fafafa"), iron: ramp("#1c1e2a", "#343846", "#565c6e", "#848c9c", "#b8c0ca", "#eef2f4"),
  hide: ramp("#24181c", "#42302c", "#684a38", "#8e6a48", "#b69064", "#dab98a"), fur: ramp("#2c2224", "#4c3a32", "#765a42", "#a08058", "#c8a878", "#ead2a4"),
  wine: ramp("#2a0c1c", "#541428", "#862436", "#b44046", "#e07c62"), bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"), rope: ramp("#4e3824", "#7e5e3a", "#ae8a56", "#d6b67e", "#f2dcaa"),
};
const SKIN = ramp("#4a5648", "#74866a", "#a2b48c", "#c8d6ac", "#e6eec8");
const F = figure({
  hip: 15.6, neck: 27.2, hair: C.hair, skin: SKIN,
  face: { lash: hex("#1e1e28"), brow: hex("#5c5a6c"), eyes: "sharp", iris: [hex("#5c2a0c"), hex("#a85a14"), hex("#eca23a"), hex("#fff0b4")], marks: [[30, 8, hex("#8a9c78")], [30, 9, hex("#8a9c78")], [29, 10, hex("#8a9c78")], [29, 11, hex("#8a9c78")], [28, 26, hex("#8a9c78")], [28, 27, hex("#8a9c78")], [27, 28, hex("#8a9c78")], [27, 29, hex("#8a9c78")],
    // 두 뺨을 가로지른 붉은 전투 칠. 반쯤 지워졌다
    ...[5, 6, 7, 8, 9, 10].map((x) => [x, 28, hex("#b45a4c")] as [number, number, ReturnType<typeof hex>]), ...[6, 7, 9].map((x) => [x, 30, hex("#c07a64")] as [number, number, ReturnType<typeof hex>]), ...[31, 32, 33, 34].map((x) => [x, 28, hex("#b45a4c")] as [number, number, ReturnType<typeof hex>])] },
});
const { add, pair, bar, bars, lock, skin, H, N } = F;
const iron = (o: { trim?: number; lift?: number; rivet?: boolean } = {}) => steel({ ramp: C.iron, ...o }), wine = (o = {}) => silk(C.wine, { fold: 0.12, ...o }), bone = mat(C.bone, { edge: 0.2, grain: 0 });
const fur = (lift = 0): Paint => (t) => { const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 90), g = hash(Math.floor(s / 2), Math.floor(t.y * 1.1 + (s % 2) * 0.5), t.nx * 3 + t.nz); return pick(C.fur, 0.5 + lift + 0.16 * t.ny + (p.n === 1 ? 0 : 0.16 * (p.v / p.h - 0.5) - (p.low < Math.abs((s % 4) - 2) * 0.32 ? 0.24 : 0)) + (g > 0.8 ? 0.15 : g < 0.16 ? -0.14 : 0)); };
const hide = (lift = 0): Paint => (t) => { const p = on(t), seam = Math.abs(p.u - p.w * 0.4) < 0.2; return seam && Math.floor(p.v * 1.7) % 2 === 0 ? C.bone[2] : pick(C.hide, 0.46 + lift + 0.15 * t.ny + (seam ? -0.22 : 0) + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5) - (p.low < 0.36 ? 0.2 : 0))); };
const twist: Paint = (t) => pick(C.rope, 0.56 + 0.14 * t.ny + (Math.floor((t.x + t.y + t.z) * 1.7 + 60) % 3 === 0 ? -0.26 : 0)), wrap: Paint = (t) => pick(C.bone, 0.62 + 0.12 * t.ny + (Math.floor(t.y * 1.7 + t.z * 0.5 + 20) % 2 ? -0.16 : 0.04));

// ---- 머리: 왼쪽 옆은 짧게 밀었고, 나머지는 오른쪽으로 넘겨 굵게 땋았다
bars("head", [4.7, N + 4.4, -0.4], [7.6, N + 5.6, 1], 0.8, 2.1, skin()); bars("head", [7, N + 5.4, 0.7], [9, N + 6.4, 1.8], 0.55, 1.1, skin(0.05));
bar("head", [7.2, N + 4.5, 0.7], [7.2, N + 3.3, 0.7], 0.7, 0.7, bone); bar("head", [-7.4, N + 4.6, 0.8], [-7.4, N + 3.5, 0.8], 0.7, 0.7, iron()); bar("head", [-8.2, N + 5.2, 1.2], [-8.2, N + 4.1, 1.2], 0.6, 0.6, iron());
add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock()); add("head", [-3.4, N + 10.6, -3.6], [4.5, N + 11.9, 3.8], lock(0.05)); add("head", [-1.6, N + 11.8, -2.8], [3.8, N + 12.7, 2.8], lock(0.1));
add("head", [4.6, N + 5, -3.4], [5.8, N + 9.6, 4.3], lock()); add("head", [-5.3, N + 5.6, -3], [-4.6, N + 9, 4.2], (t) => pick(C.hair, 0.22 + (hash(Math.floor(t.y * 3), Math.floor(t.z * 3)) > 0.6 ? 0.12 : 0))); add("head", [-5, N + 1.4, 3], [5, N + 9.4, 4.8], lock(-0.02));
F.bangs([[4.7, 3.4, 5], [3.5, 5.2, 13], [2.2, 6.4, 22], [0.7, 7.3, 32], [-1.2, 8, 42], [-3.4, 8.4, 52]]);
bar("head", [-1.4, N + 12.3, -2.6], [2.8, N + 10.2, -5.4], 1.4, 0.8, lock(0.14)); add("head", [4.5, N + 0.6, -4.6], [5.5, N + 6, -3.2], lock(0.12)); add("head", [4.4, N + 1, 0.6], [5.7, N + 6, 4.6], lock(0.03));
// 엄니: 입꼬리 옆으로 조금 솟았다
pair("head", [1.75, N + 2, -4.75], [2.35, N + 3.1, -4.2], (t) => pick(C.bone, 0.7 + 0.3 * t.fy), [0, 0, -5]);
// 땋은 머리와 뼈 구슬
add("hairA", [0.6, N - 1.4, 2.4], [5, N + 2.4, 5.4], lock(0.02)); bar("hairA", [4, N + 0.8, 3], [5.2, N - 2.8, -2.4], 3, 2.8, lock(0.06));
for (let i = 0; i < 6; i++) add("hairB", [3.4 + i * 0.1, N - 5 - i * 1.9, -4.7], [6.4 - i * 0.12, N - 2.8 - i * 1.9, -2.4 - i * 0.04], F.plait, [0, 0, i % 2 ? 5 : -5]);
for (const i of [0, 2, 4]) add("hairB", [3.3 + i * 0.1, N - 5.2 - i * 1.9, -4.9], [6.5 - i * 0.12, N - 4.6 - i * 1.9, -2.2], (t) => pick(C.bone, 0.56 + 0.2 * t.ny + (Math.floor(t.x * 2.4 + 40) % 2 ? 0.2 : -0.06)));
add("hairB", [4, N - 15.8, -4.4], [5.9, N - 14.2, -2.6], wine({ lift: 0.1 })); add("hairB", [4.3, N - 18.4, -4.2], [5.6, N - 15.4, -2.8], lock(0.16));

// ---- 몸: 가슴을 감은 천 위에 가죽 갑옷, 드러난 배에는 근육이 섰다
add("body", [-2.9, H + 0.4, -2], [2.9, H + 5.6, 2], skin(-0.04)); for (const y of [1.6, 3.4]) pair("body", [0.2, H + y, -2.35], [1.9, H + y + 1.3, -1.9], skin(0.03)); add("body", [-3.7, H + 5, -2.6], [3.7, N - 1, 2.4], wine({ lift: -0.05 }));
pair("body", [0.15, N - 5.8, -3.4], [3.5, N - 1.9, -2.3], hide(0.04)); add("body", [-3.9, H + 4.8, -3], [3.9, H + 6.2, 2.8], leather({ stitch: true, lift: 0.04 })); add("body", [-3.6, H + 6, 2.2], [3.6, N - 1.2, 3], hide(-0.04));
bar("body", [3.6, N - 1.2, -3.3], [-3.2, H + 5.4, -3.4], 1.1, 0.4, leather({ stitch: true, lift: 0.1 })); add("body", [-0.9, N - 5, -4], [0.9, N - 3.2, -3.3], iron({ rivet: true, lift: 0.08 }), [0, 0, 45]);
// 이빨 목걸이
for (const [x, y] of [[-2, -1.7], [-0.7, -2.3], [0.7, -2.3], [2, -1.7]] as const) add("body", [x - 0.32, N + y - 1.4, -3.3], [x + 0.32, N + y, -2.8], (t) => (t.fy > 0.76 ? C.hide[1] : pick(C.bone, 0.9 - 0.3 * t.fy)));
// 어깨의 털가죽: 왼쪽이 크게 부푼다
add("body", [-5.2, N - 1.8, -2.7], [4.4, N + 0.5, 3.4], fur(0.04)); add("armL", [-8, N - 3.6, -2.6], [-3.6, N + 0.6, 2.7], fur(), [0, 0, 8]); add("armL", [-8.4, N - 5.2, -2], [-5, N - 2.8, 2.1], fur(-0.06), [0, 0, 8]);
for (const z of [-1.6, 0, 1.6]) bar("armL", [-6.6, N + 0.2, z], [-8, N + 2, z * 1.2], 0.8, 0.8, horn(0.3, 0.95));
// 감은 밧줄: 오른 어깨에서 왼 허리로 비스듬히
for (let i = 0; i < 3; i++) bar("body", [4.3 - i * 0.5, N - 0.4 - i * 0.5, -3.6 - i * 0.1], [-3.7 - i * 0.2, H + 1.6 + i * 0.5, -3.3 - i * 0.12], 0.85, 0.85, twist), bar("body", [4.3 - i * 0.5, N - 0.4 - i * 0.5, 3.5 + i * 0.1], [-3.7 - i * 0.2, H + 1.6 + i * 0.5, 3.1 + i * 0.12], 0.85, 0.85, twist);
bar("body", [4.2, N - 0.2, -3.6], [4.2, N - 0.2, 3.6], 1.7, 1.2, twist); bar("body", [-3.9, H + 1.9, -3.2], [-3.9, H + 1.9, 3.2], 0.9, 1.9, twist);
// ---- 허리: 굵은 띠와 털가죽 자락
add("body", [-3.3, H - 0.4, -2.8], [3.3, H + 1.4, 2.8], leather({ stitch: true, lift: 0.05 })); add("body", [-1.2, H - 0.7, -3.4], [1.2, H + 1.7, -2.7], iron({ trim: 0.4, lift: 0.06 }));
add("body", [-1.6, H - 7.6, -3], [1.6, H, -2.4], wine({ trim: 0.5, lift: 0.04, gold: C.rope }), [-4, 0, 0], [0, H, -2.7]); add("body", [-2.7, H - 8, 2.3], [2.7, H, 2.9], wine({ lift: -0.04 }), [6, 0, 0], [0, H, 2.6]);
for (const [z, l] of [[-1.5, 5.6], [0.9, 6.4]] as const) pair("body", [2.9, H - l, z - 1.3], [3.8, H + 0.2, z + 1.3], fur(z > 0 ? -0.05 : 0.02), [0, 0, 13], [3, H, 0]);
add("body", [-5, H - 2.6, -2.4], [-3.4, H + 0.6, -0.2], leather({ stitch: true, lift: 0.1 }));
// ---- 팔: 드러난 팔. 팔뚝에 가죽끈, 손에 붕대
pair("armR", [4, N - 5.9, -1.6], [6.7, N - 0.6, 1.6], skin()); pair("armR", [4, N - 3.4, -1.85], [7, N - 0.3, 1.85], skin(0.03)); add("armR", [3.9, N - 4.8, -1.8], [6.9, N - 4, 1.8], () => C.wine[2]);
pair("foreR", [4.1, H + 1, -1.45], [6.5, N - 5.5, 1.45], skin()); pair("foreR", [3.9, H + 2.6, -1.7], [6.7, H + 5.4, 1.7], hide(0.08)); pair("foreR", [4, H + 0.9, -1.55], [6.6, H + 2.4, 1.55], wrap); F.hands((lift = 0) => (t) => (t.fy > 0.45 ? wrap(t) : skin(lift)(t)));
// ---- 다리: 가죽 바지와 털 장화
pair("legR", [0.4, H - 7.8, -1.9], [3.7, H, 1.9], hide(-0.12)); pair("shinR", [0.6, 1.4, -1.6], [3.4, H - 6.8, 1.7], leather({ lift: -0.04 })); pair("shinR", [0.3, H - 9.6, -2], [3.7, H - 6.6, 2.1], fur(0.02)); for (const y of [2.8, 4.6]) pair("shinR", [0.4, y, -1.8], [3.6, y + 0.7, 1.9], () => C.rope[2]); pair("shinR", [0.3, 0.2, -3.2], [3.6, 2, 1.9], leather({ stitch: true, lift: 0.02 })); pair("shinR", [0.6, 0.2, -3.7], [3.3, 1.3, -3], iron({ lift: 0.02 }));

// ---- 도끼: 외날의 큰 도끼. 자루에 밧줄을 감았다
const X = 5.2, G = H + 0.7, edge: Paint = (t) => pick(C.iron, t.y < G - 5.6 ? 0.98 : hash(Math.floor(t.z * 1.3), Math.floor(t.y * 1.3), 3) > 0.86 ? 0.36 : 0.54 + 0.1 * t.ny);
bar("blade", [X, G, 4.6], [X, G, -16.6], 1.05, 1.05, leather({ lift: 0.02 })); for (const [z0, z1] of [[-1.8, 2], [-9.4, -6.6]]) add("blade", [X - 0.72, G - 0.72, z0], [X + 0.72, G + 0.72, z1], twist);
for (const [y0, y1, z0, z1] of [[-3.2, -0.4, -15.8, -11.8], [-5.2, -3, -17, -10.8], [-6.6, -5, -18, -9.8]]) add("blade", [X - 0.4, G + y0, z0], [X + 0.4, G + y1, z1], edge); add("blade", [X - 0.8, G - 1.1, -16.2], [X + 0.8, G + 1.1, -11.4], iron({ rivet: true })); add("blade", [X - 0.4, G + 0.9, -15], [X + 0.4, G + 3.2, -12.8], horn(0.2, 0.7));
add("blade", [X - 0.8, G - 0.8, 4.4], [X + 0.8, G + 0.8, 5.8], bone); add("blade", [X - 0.3, G - 4, 4.4], [X + 0.3, G - 0.6, 5], cloth({ ramp: C.wine, torn: true }));
// 등에 멘 자리: 칼자루 대신 끈으로 묶은 고리
bar("hilt", [-4.05, H + 1.6, -2.6], [-4, H + 2, -3.4], 1, 2.4, iron()); add("body", [-1.2, N - 4, 2.8], [1.2, N - 2, 3.7], iron({ rivet: true })); add("hilt", [-4.3, H + 0.4, -3.6], [-3.6, H + 3.2, -3], () => R.leather[2]);

export const vola = grow(F.done("vola", [{ name: "hairA", parent: "head", pivot: [3, N + 1.4, 3] }, { name: "hairB", parent: "hairA", pivot: [4.9, N - 2.8, -3.2] }]), 1.07);
