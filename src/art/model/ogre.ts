// 오거 뭉. 오크 셋을 쌓은 키에 산 같은 배. 목에는 쇠고리, 한 손에는 뿌리째 뽑은 나무. 작은 눈이 늘 조금 놀란 듯하다.
// 옆구리의 자루에는 아끼는 양 인형 대신 진짜 양의 방울이 달려 있다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { flesh, flex, grow, hash, hex, leather, on, pick, ramp, sculpt, setDensity, steel, type Paint, visage } from "./kit";
import { fightMoves, merged } from "./moves";
import { baseMoves } from "./strides";
import { scowls } from "./scowl";
import type { BoneDef, ModelDef } from "./types";

const HIP = 11, N = 23, X = 9.4, G = HIP - 1.6;
const C = {
  skin: ramp("#4a3230", "#74503e", "#a0744e", "#c89a68", "#e6c08c", "#fae0b4"), iron: ramp("#1c1e2a", "#343846", "#565c6e", "#848c9c", "#b8c0ca", "#eef2f4"), hair: ramp("#241418", "#40241e", "#663a26", "#8e5834", "#b87c4a"),
  bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"), hide: ramp("#2a1c1e", "#48322a", "#6c4c38", "#927050", "#b8966c", "#dabe90"), bark: ramp("#1e1618", "#3a2822", "#5a4030", "#7e5e42", "#a88460"), leaf: ramp("#1e3a24", "#2f5c30", "#4c8a3c", "#7cb450"),
};
const { boxes, add, pair, bar, bars } = sculpt();
const skin = flesh(C.skin), iron = (o = {}) => steel({ ramp: C.iron, ...o });
const fur = (lift = 0): Paint => (t) => { const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 2.4 + 90), g = hash(Math.floor(s / 2), Math.floor(t.y), t.nx * 3 + t.nz); return pick(C.hide, 0.42 + lift + 0.15 * t.ny + (p.n !== 1 && p.low < Math.abs((s % 4) - 2) * 0.4 ? -0.24 : 0) + (g > 0.8 ? 0.14 : g < 0.14 ? -0.12 : 0)); };
// 얼굴: 넓은 턱, 작은 눈, 두툼한 아랫입술과 비뚤어진 이 하나
const ink = { K: hex("#1a0f12"), B: hex("#5a3a1c"), b: hex("#a8783a"), W: hex("#ffffff"), P: hex("#140a0a"), m: hex("#3a1a1c"), L: hex("#a85848"), t: hex("#fff2d0"), d: C.skin[1], r: hex("#d8806a") };
const EYE = [".hhhhhhhhh.", "hhhhhhhhhhh", "..KKKKKK...", ".KWWBBWWK..", ".KWBPPbWK..", ".KWBPPbWK..", "..KKKKKK...", "...dddd...."].map((s) => s.replace(/h/g, "H"));
const MOUTH = ["mm....................mm", ".mmmmmmmmmmmmmmmmmmmmmm.", "..mtttLLLLLLLLLLLLLttm..", "...tttLLLLLLLLLLLLLtt...", "...tt..dddddddddd......."];
const at = boxes.length, face = visage(5.6, N + 8.6, skin(), { ...ink, H: C.hair[1] }, [[EYE, 8, 9], [EYE, 26, 9, true], [MOUTH, 10, 25]]);
for (const [w, lo, hi, back] of [[5.6, 3, 8.6, 4.6], [6.4, 0.4, 3, 4.4], [5.6, -1, 0.4, 3.6]]) add("head", [-w, N + lo, -5], [w, N + hi, back], face);
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, N - 0.6, 0], { half: 5.6, top: N + 8.6, skin: skin(), ink: { ...ink, H: C.hair[1] }, eyes: [[EYE, 8, 9], [EYE, 26, 9, true]], open: "WBbP", mouth: [MOUTH, 10, 25] });
add("head", [-1.9, N + 3, -6.6], [1.9, N + 5.4, -4.8], (t) => (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 1) < 0.45 && on(t).v < 1 ? C.skin[0] : pick([...C.skin.slice(0, 4), ink.r, C.skin[5]], 0.62 + 0.14 * t.ny)));
bars("head", [5.2, N + 4, 0], [8, N + 5, 1], 1.1, 3, skin(-0.04));
add("head", [-6.4, N + 3, 0.6], [-5.2, N + 4, 1.6], iron());
// 정수리에 한 줌 묶은 머리
add("head", [-4.6, N + 8, -3.6], [4.6, N + 9.4, 4], skin(0.06)); add("head", [-3, N + 9, 0], [3, N + 10, 4], (t) => pick(C.hair, 0.4 + 0.2 * t.ny)); bar("head", [0, N + 9.6, 2], [0, N + 13.6, 3], 2, 2, (t) => pick(C.hair, 0.4 + 0.4 * t.fz)); for (const x of [-1.4, 0, 1.4]) bar("head", [x * 0.5, N + 13, 2.8], [x * 2, N + 16, 4.4], 1, 1, (t) => pick(C.hair, 0.5 + 0.4 * t.fz));
bar("head", [0, N + 10.4, 2.2], [0, N + 11.4, 2.4], 2.6, 2.6, () => hex("#a42630"));
// 목의 쇠고리와 끊긴 사슬
add("body", [-5.4, N - 2.4, -5], [5.4, N - 0.4, 5], iron({ rivet: true, trim: 0.4 })); for (let i = 0; i < 3; i++) add("body", [1.8 + (i % 2) * 0.4, N - 5 - i * 1.7, -6.6], [2.9 + (i % 2) * 0.4, N - 3.2 - i * 1.7, -5.8], iron({ lift: 0.06 }));
// 몸통: 배가 산처럼 나왔다
add("body", [-7.6, N - 7.4, -5], [7.6, N - 0.8, 5.4], skin()); add("body", [-7.8, HIP + 0.4, -7.6], [7.8, N - 6, 4.8], skin(0.03)); add("body", [-6.4, HIP + 1.4, -8.8], [6.4, N - 7.4, -6.8], skin(0.08)); add("body", [-0.6, HIP + 3.4, -9], [0.6, HIP + 4.6, -8.6], () => C.skin[1]);
pair("body", [0.6, N - 6, -5.9], [6.6, N - 2, -4.6], skin(0.07));
bar("body", [-6.4, N - 1.4, -5.6], [6.4, HIP + 1.6, -8.4], 2.2, 0.6, leather({ stitch: true, lift: 0.04 })); bar("body", [-6.4, N - 1.4, 5.8], [6.4, HIP + 1.6, 5.2], 2.2, 0.6, leather({ lift: 0 }));
// 허리: 가죽 치마와 자루, 양의 방울
add("body", [-7.6, HIP - 1.6, -7], [7.6, HIP + 1.6, 5.2], leather({ stitch: true, lift: 0.05 }));
for (const [x, l] of [[-5, 6], [-1.7, 7.4], [1.7, 6.6], [5, 6]] as const) add("body", [x - 1.75, HIP - l, -7.2], [x + 1.75, HIP, -6.2], fur(0.04), [-4, 0, 0], [x, HIP, -6.6]);
for (const [x, l] of [[-5, 6.4], [-1.7, 7], [1.7, 7.6], [5, 6]] as const) add("body", [x - 1.75, HIP - l, 4.2], [x + 1.75, HIP, 5.1], fur(-0.04), [5, 0, 0], [x, HIP, 4.6]);
for (const [z, l] of [[-4.2, 5.4], [-0.8, 6.4], [2.6, 5.8]] as const) pair("body", [7, HIP - l, z - 1.7], [7.8, HIP, z + 1.7], fur(0), [0, 0, 6], [7.4, HIP, z]);
add("body", [-7, HIP - 3, -6], [7, HIP - 0.4, 4.2], () => C.hide[0]);
add("body", [-10.4, HIP - 5, -4.4], [-7.6, HIP - 0.4, -0.2], leather({ stitch: true, lift: 0.1 })); add("body", [-9.8, HIP - 7, -5.4], [-8, HIP - 5.2, -3.6], (t) => (t.fy < 0.24 ? hex("#6a4a1c") : hex("#e0b040")));
// 팔: 통나무 같다
pair("armR", [7, N - 9, -3.2], [12, N - 0.8, 3.4], skin()); pair("armR", [6.6, N - 5, -3.8], [12.6, N - 0.6, 4], skin(0.05)); pair("foreR", [7, G + 2, -3], [12, N - 8.4, 3.2], skin(-0.02)); pair("foreR", [6.8, G + 3, -3.3], [12.2, G + 5.4, 3.5], (t) => (Math.floor(t.y * 1.3) % 2 ? C.hide[3] : C.hide[1]));
pair("foreR", [7.2, G - 1.6, -2.4], [11.6, G + 2.4, 2.4], skin(-0.06)); for (const z of [-1.7, 0, 1.7]) pair("foreR", [10, G - 3, z - 0.7], [11.6, G - 1.2, z + 0.7], (t) => (t.fy < 0.3 ? C.hide[1] : skin()(t)));
add("foreL", [-12.4, G + 1.4, -3.4], [-6.6, G + 3, 3.6], iron({ rivet: true }));
// 다리: 짧고 굵은 맨다리
pair("legR", [0.8, HIP - 6, -3.8], [7, HIP, 3.8], skin(-0.08)); pair("shinR", [1.2, 1.8, -3.2], [6.6, HIP - 5, 3.2], skin(-0.04)); pair("shinR", [0.8, 0, -5.6], [7, 2.6, 3.4], skin(-0.02)); for (const x of [1.8, 3.4, 5, 6.3]) pair("shinR", [x - 0.65, 0, -6.6], [x + 0.65, 1.5, -5.2], (t) => (t.fz < 0.4 && t.ny > 0 ? C.bone[1] : skin(0.02)(t)));
// 무기: 뿌리째 뽑은 어린 나무. 끝에 뿌리와 흙이 엉겼다
const bark: Paint = (t) => pick(C.bark, 0.44 + 0.16 * t.ny + (hash(Math.floor((t.x + t.y) * 2), Math.floor(t.z * 0.7), 3) > 0.74 ? -0.2 : 0));
bar("blade", [X, G, 8], [X, G, -12], 2.4, 2.4, bark); bar("blade", [X, G, -11], [X, G, -21], 4, 4, bark); bar("blade", [X, G, -20], [X, G, -27], 5.6, 5.6, bark);
for (const [a, b, z, l] of [[1, 0.3, -24, 4.6], [-1, -0.2, -25, 4.4], [0.2, 1, -23, 4], [-0.3, -1, -25.6, 5], [0.7, -0.7, -21, 3], [-0.7, 0.7, -20.6, 3.2]] as const) bar("blade", [X + a * 2.4, G + b * 2.4, z], [X + a * (2.4 + l), G + b * (2.4 + l), z - l * 0.7], 1.3, 1.3, bark);
bar("blade", [X, G + 1, 7.4], [X, G + 3.6, 11], 1, 1, bark); add("blade", [X - 1.8, G + 2.6, 9.4], [X + 1.6, G + 4.8, 12], (t) => pick(C.leaf, 0.4 + 0.4 * t.fy));
const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 15, 0] }, { name: "body", parent: "tumble", pivot: [0, HIP, 0] }, { name: "head", parent: "body", pivot: [0, N - 0.6, 0] },
  { name: "armR", parent: "body", pivot: [X, N - 2.4, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 2.4, 0] }, { name: "foreR", parent: "armR", pivot: [X, N - 8.8, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, N - 8.8, 0.2] },
  { name: "legR", parent: "tumble", pivot: [3.9, HIP, 0] }, { name: "legL", parent: "tumble", pivot: [-3.9, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [3.9, HIP - 5.4, 0] }, { name: "shinL", parent: "legL", pivot: [-3.9, HIP - 5.4, 0] }, { name: "blade", parent: "foreR", pivot: [X, G, 0] }, ...moods,
];
export const ogre: ModelDef = grow({ name: "ogre", bones, boxes, anims: merged(baseMoves, fightMoves({ weapon: "cleaver", by: "ogre", lie: 12 })).map(flex(bones)), density: 3 }, 1.5);
