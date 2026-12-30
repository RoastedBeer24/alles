// 버그베어 왕. 고블린들이 "왕"이라 부르는 덩치다. 털북숭이 큰 몸에 상단에서 빼앗은 것들을 걸쳤다: 커튼으로 지은 망토, 은접시 가슴받이, 촛대를 오려 만든 관.
// 구부정한 등과 무릎까지 내려오는 팔이 윤곽을 정한다. 가시 박힌 철퇴를 든다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { flesh, flex, grow, hash, hex, horn, leather, mat, on, pick, R, ramp, sculpt, setDensity, silk, steel, type Paint, visage } from "./kit";
import { baseMoves } from "./strides";
import { fightMoves, merged } from "./moves";
import { scowls } from "./scowl";
import type { BoneDef, ModelDef, V3 } from "./types";
const HIP = 10.5, N = 23, X = 8.2, G = HIP - 2.6;
const C = {
  fur: ramp("#2a1620", "#4a2a28", "#74462e", "#a0683c", "#cc965a", "#ecc68a"), skin: ramp("#5c3830", "#8e5e44", "#bc8a60", "#dcb286", "#f4d8b0"),
  red: ramp("#30081e", "#5e1026", "#941e30", "#c43a3c", "#ee7450"), gold: ramp("#5e3818", "#9c6a20", "#d4a236", "#f6d468", "#fff8c0"),
  silver: ramp("#3a4056", "#6a7288", "#a0a8b8", "#d2d8e0", "#ffffff"), iron: ramp("#1c1e2a", "#343846", "#565c6e", "#848c9c", "#b8c0ca", "#eef2f4"), bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"),
};
const { boxes, add, pair, bar, bars } = sculpt();
const skin = flesh(C.skin), gold = mat(C.gold, { edge: 0.26, grain: 0 }), silver = mat(C.silver, { edge: 0.24, grain: 0 });
const red = (o = {}) => silk(C.red, { gold: C.gold, fold: 0.13, ...o });
/** 털: 아래로 누운 결. 끝단은 톱니로 갈라져 어둡다. */
const fur = (lift = 0): Paint => (t) => {
  const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 90), tooth = Math.abs((s % 4) - 2) * 0.35, g = hash(Math.floor(s / 2), Math.floor(t.y * 0.9 + (s % 2) * 0.5), t.nx * 3 + t.nz);
  return pick(C.fur, 0.5 + lift + 0.15 * t.ny - 0.05 * t.nz + (p.n === 1 ? 0 : 0.16 * (p.v / p.h - 0.5) - (p.low < tooth ? 0.24 : 0)) + (g > 0.82 ? 0.15 : g < 0.14 ? -0.15 : 0));
};
// 얼굴: 좁은 이마, 처진 노란 눈, 납작한 코, 아래턱의 엄니 둘
const ink = { K: hex("#160c12"), Y: hex("#f0b020"), y: hex("#ffe27a"), P: hex("#1c0a08"), W: hex("#fffbe0"), m: hex("#3a1418"), L: hex("#7a2630"), t: hex("#fff2d0"), n: hex("#3a2020"), d: hex("#8a5a40") };
const EYE = ["KKKKK........", ".KKKKKKKKK...", "..KKKKKKKKKK.", "..KYYWWPPYKK.", "..KyYWPPPYyK.", "...KyyPPyyK..", "....KKKKKK...", ".....ddd....."];
const MOUTH = [".m..................m.", ".mm................mm.", "..mmmmmmmmmmmmmmmmmm..", "..mttLLttLLLLttLLttm..", "...mmmmmmmmmmmmmmmm..."];
const at = boxes.length, face = visage(5.6, N + 8.4, skin(), ink, [[EYE, 5, 9], [EYE, 27, 9, true], [MOUTH, 12, 25]]);
for (const [w, lo, hi, back] of [[5.6, 2, 8.4, 4.8], [5.2, 0.8, 2, 4], [4.4, -0.2, 0.8, 3]]) add("head", [-w, N + lo, -4.8], [w, N + hi, back], face);
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, N, 0], { half: 5.6, top: N + 8.4, skin: skin(), ink, eyes: [[EYE, 5, 9], [EYE, 27, 9, true]], open: "YyWP", mouth: [MOUTH, 12, 25] });
// 털이 얼굴을 액자처럼 두른다
pair("head", [4.6, N - 0.6, -5.2], [6.8, N + 8.8, -2.2], fur(0.05));
pair("head", [5, N - 1.4, -2.6], [7, N + 8.6, 4.4], fur());
add("head", [-6, N + 7.6, -5.5], [6, N + 10.4, 5.2], fur(0.04));
add("head", [-6, N - 1, 3.8], [6, N + 8.4, 6.2], fur(-0.05));
add("head", [-3.4, N - 2.4, -5.3], [3.4, N + 0.4, -2.4], fur(0.1));
add("head", [-1.7, N - 4.2, -5.2], [1.7, N - 2, -3], fur(0.2));
pair("head", [0.8, N + 5.6, -5.7], [5.2, N + 7, -4.6], fur(-0.12), [0, 0, 9]);
// 넓적한 코, 엄니
add("head", [-2.3, N + 2.9, -6.6], [2.3, N + 4.8, -4.6], (t) => (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 1.1) < 0.5 && on(t).v < 1.1 ? ink.n : pick(C.skin, 0.5 + 0.2 * t.ny)));
pair("head", [2.6, N + 0.4, -5.8], [3.6, N + 3.2, -4.7], (t) => pick(C.bone, 0.6 + 0.4 * t.fy), [0, 0, -8]);
// 큰 귀: 털이 났고 금고리를 달았다
for (const [p, q, h] of [[[6, N + 5.6, -0.4], [9.2, N + 7.4, 0.8], 3.6], [[8.8, N + 7.2, 0.6], [11.4, N + 9.4, 1.8], 2.2]] as [V3, V3, number][]) {
  bars("head", p, q, 1.2, h, fur(0.04));
  bars("head", [p[0] + 0.3, p[1] - 0.1, p[2] - 0.6], [q[0] - 0.4, q[1] - 0.1, q[2] - 0.6], 0.4, h * 0.5, (t) => pick(C.skin, 0.55 - t.fz * 0.2));
}
bar("head", [-9.2, N + 6, 0.6], [-9.2, N + 4, 0.6], 1.3, 1.3, gold);
// 관: 촛대와 접시를 오려 만든 금테에 뾰족한 살. 하나는 부러졌고 가운데에 붉은 돌이 박혔다
add("head", [-5.2, N + 9.8, -4.9], [5.2, N + 11.6, 4.5], gold, [0, 0, 5]);
for (const [x, z, h] of [[-4.6, -4.4, 3], [-2.3, -4.7, 3.8], [0, -4.8, 4.8], [2.3, -4.7, 1.2], [4.6, -4.4, 3], [-4.8, 0, 3], [4.8, 0, 3.2], [-4.5, 3.8, 2.8], [0, 4.2, 3.6], [4.5, 3.8, 2.8]] as const) {
  add("head", [x - 0.8, N + 11.2, z - 0.4], [x + 0.8, N + 11.4 + h * 0.6, z + 0.4], gold, [0, 0, 5], [0, N + 10.6, 0]);
  if (h > 2) add("head", [x - 0.42, N + 11.4 + h * 0.6, z - 0.35], [x + 0.42, N + 11.4 + h, z + 0.35], gold, [0, 0, 5], [0, N + 10.6, 0]);
}
add("head", [-0.9, N + 9.9, -5.5], [0.9, N + 11.7, -4.8], (t) => pick(C.red, 0.55 + t.fy * 0.5), [0, 0, 5], [0, N + 10.6, 0]);
// 몸통: 구부정한 큰 등과 배
add("body", [-5.8, HIP - 0.4, -4], [5.8, HIP + 6.4, 4.2], fur(0.04));
add("body", [-7, HIP + 5.4, -4.4], [7, N - 0.6, 5.4], fur());
add("body", [-5.6, N - 4, 3.6], [5.6, N + 0.8, 7], fur(-0.08));
add("body", [-3.6, HIP + 0.6, -4.7], [3.6, HIP + 5.6, -3.8], skin(0.02));
// 가슴받이: 은접시 셋을 쇠사슬로 엮었다. 가장자리가 물결친다
const plate: Paint = (t) => { const p = on(t), x = p.u - p.w / 2, y = p.v - p.h / 2, r = Math.max(Math.abs(x), Math.abs(y)) / (p.w / 2); return Math.abs(t.nz) < 0.5 ? C.silver[1] : pick(C.silver, r > 0.8 ? 0.55 : r > 0.62 ? 0.3 : 0.66 + 0.14 * (y - x * 0.6)); };
pair("body", [0.4, N - 7.4, -5.6], [5.6, N - 2.2, -4.7], plate, [0, 0, 6]);
add("body", [-2.2, HIP + 3.6, -5.8], [2.2, HIP + 8, -4.9], plate);
for (const [p, q] of [[[-5.6, N - 1.4, -4.8], [-3.6, N - 2.6, -5.4]], [[5.6, N - 1.4, -4.8], [3.6, N - 2.6, -5.4]]] as [V3, V3][]) bar("body", p, q, 0.8, 0.8, steel({ ramp: C.iron }));
// 굵은 금사슬과 상단의 봉랍 도장
for (const [x, y] of [[-4.4, -1.4], [-3, -2.8], [-1.5, -3.6], [0, -3.9], [1.5, -3.6], [3, -2.8], [4.4, -1.4]] as const) add("body", [x - 0.85, N + y - 0.5, -6], [x + 0.85, N + y + 0.6, -5.2], gold);
add("body", [-1.2, N - 6.4, -6.3], [1.2, N - 4.2, -5.5], (t) => pick(C.red, 0.5 + 0.4 * t.fy));
// 망토: 붉은 커튼. 금술이 그대로 달렸고, 어깨에는 흰 털 대신 양털 방석을 둘렀다
const fleece: Paint = (t) => pick(C.silver, 0.72 + 0.14 * t.ny + ((Math.floor(t.x * 1.7) + Math.floor(t.y * 1.7) + Math.floor(t.z * 1.7)) % 3 === 0 ? -0.22 : 0.04));
add("body", [-7.4, N - 1.8, -4.2], [7.4, N + 0.8, 6.2], fleece);
pair("body", [5.6, N - 3.2, -4.6], [8, N - 0.4, 5.6], fleece);
for (const [x, z] of [[-6, -3], [-3, 6.4], [0.6, 6.6], [4, 6.4], [6.8, 1]] as const) add("body", [x - 0.4, N - 2.4, z - 0.3], [x + 0.4, N - 0.9, z + 0.3], () => C.iron[1]);
add("mantleA", [-7, HIP - 0.4, 6.2], [7, N - 0.8, 6.9], red(), [-5, 0, 0], [0, N, 6.4]);
for (const [x, low] of [[-7.2, -9], [-4.3, -9.8], [-1.4, -9.2], [1.4, -9.9], [4.3, -8.8]] as const) {
  add("mantleB", [x, HIP + low, 6.2], [x + 2.95, HIP + 0.2, 6.9], red({ trim: 0.7 }), [-5, 0, 0], [0, N, 6.4]);
  for (const k of [0.6, 1.5, 2.4]) add("mantleB", [x + k - 0.25, HIP + low - 1, 6.3], [x + k + 0.25, HIP + low, 6.8], gold, [-5, 0, 0], [0, N, 6.4]);
}
// 허리: 굵은 띠, 열쇠 꾸러미, 가죽 치마
add("body", [-6.1, HIP - 0.6, -4.4], [6.1, HIP + 1.8, 4.5], leather({ stitch: true, lift: 0.04 }));
add("body", [-2, HIP - 1, -5.1], [2, HIP + 2.2, -4.2], gold);
bar("body", [-4.6, HIP - 0.4, -4.9], [-4.6, HIP - 2.2, -5], 1.6, 0.5, steel({ ramp: C.iron }));
for (const [x, a] of [[-5.3, 14], [-4.6, 0], [-3.9, -14]] as const) add("body", [x - 0.3, HIP - 5, -5.3], [x + 0.3, HIP - 2, -4.9], steel({ ramp: C.iron, lift: 0.1 }), [0, 0, a], [-4.6, HIP - 2, -5.1]);
for (const [x, w, l] of [[-3.4, 2.6, 4.6], [0, 3.2, 5.6], [3.4, 2.6, 4.6]] as const) add("body", [x - w / 2, HIP - l, -4.7], [x + w / 2, HIP, -4.1], x ? leather({ stitch: true, lift: -0.04 }) : red({ trim: 0.6 }), [-6, 0, -x], [x, HIP, -4.4]);
pair("body", [5.2, HIP - 4.2, -3.4], [5.9, HIP, 3.8], leather({ lift: -0.06 }), [0, 0, 10], [5.4, HIP, 0]);
add("body", [-5, HIP - 2.4, -3.6], [5, HIP, 3.8], () => C.fur[0]);
// 팔: 길고 굵다. 어깨가 불룩하고 손이 무릎에 닿는다
pair("armR", [6, N - 8, -2.6], [10.6, N - 0.4, 2.8], fur(0.03));
pair("armR", [5.6, N - 4.6, -3.1], [11.2, N - 0.2, 3.3], fur(0.07));
pair("foreR", [6.1, G + 2, -2.3], [10.3, N - 7.4, 2.5], fur());
pair("foreR", [5.9, G + 2.8, -2.6], [10.5, G + 6, 2.8], steel({ ramp: C.iron, trim: 0.5, rivet: true }));
pair("foreR", [6.4, G - 1, -1.9], [10, G + 2.2, 1.9], skin(-0.1));
for (const z of [-1.3, 0, 1.3]) pair("foreR", [8.8, G - 2.2, z - 0.55], [9.9, G - 0.6, z + 0.55], (t) => (t.fy < 0.3 ? C.iron[0] : skin(-0.1)(t)));
add("foreR", [6.2, G - 0.2, -2.1], [7, G + 0.6, -1.2], gold);
// 다리: 짧고 굵다. 맨발에 발톱
pair("legR", [0.8, HIP - 5.6, -2.6], [5.6, HIP, 2.8], fur(-0.1));
pair("shinR", [1.1, 1.6, -2.2], [5.3, HIP - 5, 2.4], fur(-0.02));
pair("shinR", [0.7, 0, -4.2], [5.7, 2.2, 2.6], fur(-0.06));
for (const x of [1.6, 3.2, 4.8]) pair("shinR", [x - 0.6, 0, -5.3], [x + 0.6, 1.2, -4], (t) => (t.fz < 0.5 ? C.iron[0] : skin(-0.1)(t)));
// 철퇴: 쇠를 두른 통나무 자루에 가시 박힌 머리. 상단 마차의 바퀴통이다
bar("blade", [X, G, 5.4], [X, G, -13], 1.6, 1.6, mat(R.leather, { grain: 0.14 }));
for (const z of [4.6, -4, -8]) add("blade", [X - 1.1, G - 1.1, z - 0.5], [X + 1.1, G + 1.1, z + 0.5], steel({ ramp: C.iron }));
add("blade", [X - 2.5, G - 2.5, -19.4], [X + 2.5, G + 2.5, -12.6], steel({ ramp: C.iron, rivet: true }));
for (const z of [-19, -13.4]) add("blade", [X - 2.9, G - 2.9, z - 0.5], [X + 2.9, G + 2.9, z + 0.7], steel({ ramp: C.iron, lift: 0.08 }));
const spike = horn(0.45, 0.98);
for (const z of [-17.4, -14.9]) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) bar("blade", [X + a * 2.4, G + b * 2.4, z], [X + a * 5, G + b * 5, z - 0.4], 1.1, 1.1, spike);
bar("blade", [X, G, -19.3], [X, G, -22.2], 1.3, 1.3, spike);
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 0] }, { name: "body", parent: "tumble", pivot: [0, HIP, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [X, N - 2, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 2, 0] }, { name: "foreR", parent: "armR", pivot: [X, N - 7.6, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, N - 7.6, 0.2] },
  { name: "legR", parent: "tumble", pivot: [3.2, HIP, 0] }, { name: "legL", parent: "tumble", pivot: [-3.2, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [3.2, HIP - 5, 0] }, { name: "shinL", parent: "legL", pivot: [-3.2, HIP - 5, 0] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] }, { name: "mantleA", parent: "body", pivot: [0, N, 6.4] }, { name: "mantleB", parent: "mantleA", pivot: [0, HIP, 7.4] }, ...moods,
];
export const king: ModelDef = grow({ name: "king", bones, boxes, anims: merged(baseMoves, fightMoves({ weapon: "cleaver", by: "king", lie: 10 })).map(flex(bones)), density: 3 }, 1.2);
