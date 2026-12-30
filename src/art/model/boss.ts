// 고블린 우두머리. 졸개보다 머리 하나 크고 떡 벌어진 어깨에 주워 모은 쇠 갑옷을 겹쳐 걸쳤다.
// 휘어 오른 뿔과 붉은 볏, 톱니 선 대도와 망토가 멀리서도 눈에 띄게 한다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { cloth, flesh, flex, hex, horn, leather, mat, on, pick, R, ramp, sculpt, setDensity, silk, steel, type Paint, visage } from "./kit";
import { baseMoves } from "./strides";
import { fightMoves, merged } from "./moves";
import { scowls } from "./scowl";
import type { BoneDef, ModelDef, V3 } from "./types";
const HIP = 9, N = 18, X = 6.4, G = HIP - 0.3;
const C = {
  skin: ramp("#5a2a22", "#8e4a28", "#c47a34", "#e2a24c", "#f8cf84"), ear: ramp("#6a2a2c", "#a84c40", "#d87a5a"),
  iron: ramp("#20222e", "#3a3e50", "#5e6478", "#8c94a6", "#bec6d0", "#f0f4f6"), red: ramp("#3c0c20", "#6c1626", "#a42630", "#d24a3c", "#f68a5c"),
  hair: ramp("#120e18", "#241a28", "#3c2a38", "#5c4350", "#86646a"), bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"),
};
const { boxes, add, pair, bar, bars } = sculpt();
const skin = flesh(C.skin), gold = mat(R.gold, { edge: 0.26, grain: 0 }), iron = (o: { trim?: number; lift?: number; rivet?: boolean } = {}) => steel({ ramp: C.iron, ...o });
const red = (o = {}) => silk(C.red, { fold: 0.14, ...o });
// 얼굴: 굵은 눈썹뼈 아래 붉은 눈, 왼눈을 지나는 흉터, 아래로 뻗은 입과 엄니
const ink = { K: hex("#1a0f16"), Y: hex("#ff7a2a"), y: hex("#ffd45a"), P: hex("#2c0810"), W: hex("#fff2c8"), B: hex("#6a3420"), m: hex("#3a1418"), L: hex("#7a2030"), t: hex("#fff2d0"), c: hex("#f4b890"), d: hex("#a85c30") };
const EYE = ["KKKK.........", "KKKKKKKK.....", ".KKKKKKKKKKK.", ".KYYYYKKKKKKK", ".KYWWYPPYYKKK", "..KYWYPPYYYK.", "..KyyyPPyyyK.", "...KKyyyyKK..", ".....dddd...."];
const MOUTH = ["..mmmmmmmmmmmmmmmmmm..", ".mttttttttttttttttttm.", ".mttLtttLttttLtttLttm.", "mm..mmmmmmmmmmmmmm..mm", "m....................m"];
const SCAR = ["c..", "c..", "cc.", ".c.", ".c.", ".c.", ".cc", "..c", "..c", "..c", ".c.", "..c", "..c", "..c"];
const at = boxes.length, face = visage(5.4, N + 8.4, skin(), ink, [[EYE, 4, 11], [EYE, 26, 11, true], [MOUTH, 11, 25], [SCAR, 34, 9]]);
for (const [w, lo, hi, back] of [[5.4, 2.4, 8.4, 4.6], [5, 1.2, 2.4, 3.8], [4.2, 0.2, 1.2, 3]]) add("head", [-w, N + lo, -4.6], [w, N + hi, back], face);
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, N, 0], { half: 5.4, top: N + 8.4, skin: skin(), ink, eyes: [[EYE, 4, 11], [EYE, 26, 11, true]], open: "YyWP", mouth: [MOUTH, 11, 25] });
bar("head", [0, N + 4.6, -4.4], [0, N + 3.4, -6.4], 2.2, 2, skin(0.1));
bar("head", [0, N + 3.5, -6], [0, N + 2.7, -6.9], 1.5, 1.3, skin(-0.06));
pair("head", [0.8, N + 5.9, -5.3], [4.9, N + 6.8, -4.4], skin(0.06), [0, 0, 10]);
pair("head", [3, N + 0.9, -5.4], [3.9, N + 3.1, -4.5], () => C.bone[3], [0, 0, -6]);
for (const [p, q, h] of [[[4.8, N + 4.4, 0], [8.4, N + 5.2, 0.8], 3], [[7.8, N + 5.2, 0.7], [11.8, N + 6.6, 1.9], 1.8]] as [V3, V3, number][]) {
  bars("head", p, q, 1, h, skin());
  bars("head", [p[0] + 0.3, p[1] - 0.1, p[2] - 0.45], [q[0] - 0.4, q[1] - 0.1, q[2] - 0.45], 0.4, h * 0.5, (t) => pick(C.ear, 0.75 - t.fz * 0.4));
}
for (const x of [8.4, 9.6]) bar("head", [x, N + 4.7, 0.9], [x, N + 3.4, 0.9], 0.8, 0.8, gold);
// 투구: 겹친 쇠판, 금테, 가운데 볏, 크게 휘어 오른 뿔 한 쌍
add("head", [-5.8, N + 6.9, -5.1], [5.8, N + 9.4, 5.1], iron({ trim: 0.55, rivet: true }));
add("head", [-4.9, N + 9.4, -4.2], [4.9, N + 10.9, 4.2], iron({ lift: 0.05 }));
add("head", [-3.4, N + 10.9, -2.8], [3.4, N + 11.8, 3], iron({ lift: 0.1 }));
// 붉은 볏: 투구 가운데를 앞뒤로 가른다
for (const [z, h] of [[-3, 2.6], [-1.2, 3.6], [0.7, 4], [2.6, 3.4], [4.2, 2.2]]) add("head", [-0.8, N + 10.6, z - 0.95], [0.8, N + 11.4 + h, z + 0.95], (t) => pick(C.red, 0.35 + t.fy * 0.5 + 0.12 * t.ny - (Math.floor(t.y * 3) % 4 === 0 ? 0.14 : 0)), [10, 0, 0], [0, N + 11, z]);
add("head", [-0.75, N + 5.4, -5.7], [0.75, N + 11.4, -4.9], gold);
pair("head", [4.7, N + 1.4, -2.4], [5.8, N + 7, 2.6], iron({ trim: 0.5 }));
bars("head", [5.2, N + 8.6, 0], [8.4, N + 9.4, -0.4], 2.6, 2.6, horn(0.1, 0.25));
bars("head", [8, N + 9.2, -0.4], [10.2, N + 12, -1.2], 2.1, 2.1, horn(0.25, 0.45));
bars("head", [10.1, N + 11.7, -1.1], [10.2, N + 14.6, -2.2], 1.5, 1.5, horn(0.45, 0.68));
bars("head", [10.2, N + 14.3, -2.1], [9.2, N + 16.6, -3.2], 0.9, 0.9, horn(0.7, 0.95));
bars("head", [5.6, N + 8.7, 0], [6.5, N + 8.95, -0.1], 3, 3, gold);
// 투구 밑으로 삐져나온 갈기 머리
const mane: Paint = (t) => pick(C.hair, 0.45 + 0.2 * t.ny + (Math.floor((t.x + t.z) * 3) % 3 === 0 ? 0.14 : 0));
add("head", [-5, N + 0.4, 4.2], [5, N + 7.4, 5.8], mane);
for (const [x, low] of [[-4.2, -3], [-1.6, -4.6], [1.2, -3.8], [3.6, -2.6]]) add("cape", [x - 1.2, N + low, 4.9], [x + 1.3, N + 1.4, 6.3], mane, [-6, 0, 0], [0, N + 1, 5]);
// 몸통: 겹쳐 엮은 흉갑
add("body", [-4.4, HIP, -2.8], [4.4, N, 2.8], skin(-0.12));
add("body", [-5, HIP + 4.4, -3.7], [5, N - 0.4, 3.5], iron({ rivet: true }));
add("body", [-4.2, HIP + 5.2, -4.3], [4.2, N - 1.2, -3.6], iron({ trim: 0.5, lift: 0.06 }));
add("body", [-4.6, HIP + 2.2, -3.3], [4.6, HIP + 4.6, 3.2], iron({ trim: 0.45, lift: -0.08 }));
add("body", [-1.7, N - 4.8, -4.9], [1.7, N - 1.6, -4.2], gold);
add("body", [-0.9, N - 4, -5.2], [0.9, N - 2.4, -4.8], (t) => pick(C.red, 0.5 + t.fy * 0.5));
add("body", [-4.8, HIP - 0.2, -3.5], [4.8, HIP + 2.3, 3.4], leather({ stitch: true, lift: 0.06 }));
add("body", [-1.7, HIP - 0.4, -4.1], [1.7, HIP + 2.5, -3.4], gold);
// 해골 장식 하나
add("body", [2.6, HIP - 1.2, -4.3], [4.6, HIP + 0.8, -3], (t) => { const p = on(t); return t.nz < -0.5 && p.v > 0.7 && p.v < 1.4 && Math.abs(p.u - 1) > 0.25 && Math.abs(p.u - 1) < 0.8 ? C.hair[0] : pick(C.bone, 0.75 + 0.15 * t.ny); });
// 털가죽 깃: 삐죽한 조각들
const fur: Paint = (t) => pick(R.leather, 0.42 + 0.2 * t.ny + (Math.floor((t.x + t.z + t.y) * 2.4) % 3 === 0 ? 0.22 : 0));
add("body", [-5.4, N - 1.2, -3.2], [5.4, N + 0.6, 4.4], fur);
for (let k = 0; k < 6; k++) pair("body", [0.5 + k * 0.85, N - 2.2 - (k % 2) * 0.6, -4 + k * 0.25], [1.5 + k * 0.85, N - 0.2, -3 + k * 0.25], fur);
// 아랫자락과 망토
pair("body", [1.3, HIP - 4.4, -3.6], [4.4, HIP + 0.4, -3], iron({ trim: 0.5 }), [-8, 0, 7], [2.8, HIP + 0.4, -3.2]);
add("body", [-1.6, HIP - 5.4, -3.8], [1.6, HIP + 0.2, -3.2], red({ trim: 0.6 }));
pair("body", [4, HIP - 3.8, -2.8], [4.6, HIP + 0.4, 2.8], iron({ trim: 0.5 }), [0, 0, 13], [4.2, HIP + 0.4, 0]);
add("body", [-4, HIP - 2, -2.6], [4, HIP + 0.3, 2.8], () => C.hair[1]);
const torn = cloth({ ramp: C.red, torn: true, fold: 0.13 });
add("mantleA", [-5.6, HIP - 0.4, 4.1], [5.6, N, 4.7], torn, [-7, 0, 0], [0, N, 4.2]);
([[-5.8, -7.4], [-3.4, -8.2], [-0.9, -7.2], [1.5, -8.4], [3.7, -7]] as const).forEach(([x, low]) => add("mantleB", [x, HIP + low, 4.1], [x + 2.2, HIP + 0.2, 4.6], torn, [-7, 0, 0], [0, N, 4.2]));
// 팔: 굵은 팔, 세 겹 어깨판과 가시, 쇠 손목
pair("armR", [4.9, HIP + 3, -1.8], [8.1, N - 0.4, 1.8], skin());
pair("armR", [4.4, N - 4.4, -2.5], [9, N - 2.2, 2.5], iron({ trim: 0.45, lift: -0.06 }), [0, 0, -5]);
pair("armR", [4.2, N - 2.8, -2.9], [9.4, N - 0.2, 2.9], iron({ trim: 0.5, rivet: true }), [0, 0, -9]);
pair("armR", [4.4, N - 0.5, -2.4], [8.6, N + 1.1, 2.4], iron({ lift: 0.08 }), [0, 0, -9]);
bars("armR", [6.6, N + 0.6, 0], [8, N + 4.4, 0], 1.3, 1.3, horn(0.35, 0.9));
bars("armR", [8.6, N - 1.4, 0], [11, N + 0.6, 0], 1, 1, horn(0.35, 0.9));
pair("foreR", [4.7, HIP + 0.8, -2.1], [8.3, HIP + 4, 2.1], iron({ trim: 0.5, rivet: true }));
pair("foreR", [4.6, HIP + 3.4, -2.2], [8.4, HIP + 4.2, 2.2], gold);
pair("foreR", [5, HIP - 1.2, -1.6], [7.9, HIP + 1, 1.6], skin(0.05));
for (const z of [-1.1, 0, 1.1]) pair("foreR", [6.8, HIP - 2, z - 0.42], [7.7, HIP - 0.9, z + 0.42], (t) => (t.fy < 0.35 ? C.bone[3] : skin()(t)));
// 다리
pair("legR", [0.4, HIP - 4.6, -2], [4.3, HIP, 2], silk(C.hair, { lift: 0.06 }));
pair("shinR", [0.7, 1.4, -1.7], [4, HIP - 4, 1.8], leather());
pair("shinR", [0.6, 1.8, -2.3], [4.1, HIP - 3.6, -1.5], iron({ trim: 0.45 }));
pair("shinR", [1.2, HIP - 4.4, -2.8], [3.5, HIP - 2.4, -1.8], iron({ lift: 0.1 }));
pair("shinR", [0.3, 0, -3.6], [4.4, 1.9, 2.1], leather({ stitch: true, lift: 0.04 }));
pair("shinR", [0.5, 0, -4.3], [4.2, 1.3, -3.3], iron({ lift: 0.04 }));
// 대도: 톱니가 선 넓적한 날, 구멍에 꿴 고리
const edge: Paint = (t) => pick(C.iron, t.fy < 0.2 ? 0.98 : (t.z * 1.6 + t.y * 2.4) % 11 > -1.4 ? 0.7 : 0.5);
for (const [y0, y1, z0, z1] of [[-1.8, 1.3, -9, -2], [-2.1, 1.9, -15, -8.8], [-1.6, 2.7, -18.6, -14.8], [-0.4, 3, -20.6, -18.4], [1.2, 3.2, -22, -20.4]]) add("blade", [X - 0.5, G + y0, z0], [X + 0.5, G + y1, z1], edge);
for (const z of [-6.4, -10, -13.6]) add("blade", [X - 0.42, G + 1.2, z - 0.8], [X + 0.42, G + 2.9, z + 0.4], edge, [-28, 0, 0]);
for (const z of [-15.4, -17]) add("blade", [X - 0.8, G + 1.2, z - 0.5], [X + 0.8, G + 2.2, z + 0.5], gold);
add("blade", [X - 1.1, G - 2.2, -2.6], [X + 1.1, G + 1.9, -1.4], gold);
add("blade", [X - 0.65, G - 0.7, -1.5], [X + 0.65, G + 0.7, 3.4], (t) => R.leather[Math.floor(t.z * 2 + 40) % 2 ? 1 : 3]);
add("blade", [X - 1, G - 1, 3.4], [X + 1, G + 1, 5], (t) => pick(C.bone, 0.7 + 0.2 * t.ny));
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 12, 0] }, { name: "body", parent: "tumble", pivot: [0, HIP, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [X, N - 1.5, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 1.5, 0] }, { name: "foreR", parent: "armR", pivot: [X, HIP + 4, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, HIP + 4, 0.2] },
  { name: "legR", parent: "tumble", pivot: [2.4, HIP, 0] }, { name: "legL", parent: "tumble", pivot: [-2.4, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [2.4, HIP - 4.2, 0] }, { name: "shinL", parent: "legL", pivot: [-2.4, HIP - 4.2, 0] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] }, { name: "mantleA", parent: "body", pivot: [0, N, 4.2] }, { name: "mantleB", parent: "mantleA", pivot: [0, HIP, 5.3] }, { name: "cape", parent: "head", pivot: [0, N + 1, 5] }, ...moods,
];
export const boss: ModelDef = { name: "boss", bones, boxes, anims: merged(baseMoves, fightMoves({ weapon: "cleaver", lie: 8.8 })).map(flex(bones)), density: 3 };
