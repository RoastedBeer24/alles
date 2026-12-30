// 어린 녹룡 이르사스. 말보다 조금 크다. 턱 밑으로 굽은 뿔과 뺨에서 목까지 이어진 볏이 녹룡의 표시다. 등과 날개에는 망루의 재가 앉아 있다.
// 날개는 두 마디다: 어깨(wing)와 손목(tip). 막은 얇은 판을 이어 붙이고 끝을 톱니로 자른다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, grow, hash, hex, on, type Paint, pick, ramp, sculpt, setDensity, visage } from "./kit";
import { type Pose, poses } from "./moves";
import { scowls } from "./scowl";
import type { AnimDef, BoneDef, ModelDef } from "./types";
import { legs } from "./wolf";

const HIDE = ramp("#0c2620", "#14443a", "#1f6a4c", "#349058", "#62b864", "#b0e08c"), BELLY = ramp("#4c5a30", "#7e8a44", "#b0b45c", "#dcd884", "#f6f2b8"), WEB = ramp("#2a4a20", "#4c7a2c", "#7ea83c", "#b4cc58", "#e2ec94"), HORN = ramp("#2a2430", "#54485a", "#8c7c86", "#c4b4b0", "#f0e4d4"), ASH = ramp("#7a7478", "#a8a2a4", "#cfc8c4", "#ece6de");
const { boxes, add, pair, bar, bars } = sculpt();
/** 비늘: 한 줄씩 어긋나게 겹친다. 윗면에는 재가 얼룩져 앉는다. */
const scale = (lift = 0, soot = 0.6): Paint => (t) => {
  const p = on(t);
  if (t.ny > 0.5 && hash(Math.floor(t.x / 1.7 + 30), Math.floor(t.z / 2.1 + 30), 4) > soot) return pick(ASH, 0.3 + 0.6 * hash(Math.floor(t.x * 2), Math.floor(t.z * 2), 8));
  const row = Math.floor(p.v / 1.35), u = (p.u + (row & 1) * 0.9 + 40) % 1.8, v = (p.v % 1.35) / 1.35;
  return pick(HIDE, 0.46 + lift + 0.17 * t.ny - 0.05 * t.nz + (p.n === 1 ? 0 : 0.16 * (p.v / p.h - 0.5)) + (v < 0.28 ? -0.2 : v > 0.74 && u > 0.5 && u < 1.3 ? 0.16 : 0) + (u < 0.24 ? -0.1 : 0) + (hash(Math.floor((p.u + (row & 1) * 0.9 + 40) / 1.8), row, t.nx + t.nz * 3) - 0.5) * 0.14);
};
/** 배와 목 밑: 가로로 이어진 넓은 판. */
const plate: Paint = (t) => { const p = on(t), v = (p.n === 1 ? t.z + 60 : p.v) % 1.9; return pick(BELLY, 0.6 + 0.12 * t.ny - 0.04 * t.nz + (v < 0.36 ? -0.3 : v > 1.5 ? 0.14 : 0)); };
const horn = (lift = 0): Paint => (t) => pick(HORN, 0.3 + lift + 0.5 * t.fz + 0.1 * t.ny - (Math.floor(t.fz * 9) % 3 === 0 ? 0.14 : 0));
/** 날개막: 뼈에서 멀수록 밝고, 뼈마디 사이로 핏줄이 비친다. */
const web = (s: number, lift = 0): Paint => (t) => {
  const v = noise(t.x * 0.35, t.z * 0.35), vein = Math.abs(((t.z * 0.8 + t.x * 0.5 * s + 60) % 4.6) - 2.3) < 0.24;
  if (t.ny > 0.5 && hash(Math.floor(t.x / 1.4 + 50), Math.floor(t.z / 1.4 + 50), 9) > 0.86) return pick(ASH, 0.5);
  return pick(WEB, 0.34 + lift + 0.4 * t.fz + v * 0.12 + 0.08 * t.ny - (vein ? 0.2 : 0));
};
const noise = (a: number, b: number) => hash(Math.floor(a), Math.floor(b), 2) - 0.5;

// ---- 몸통: 깊은 가슴, 잘록한 허리
add("body", [-5.6, 11.4, -11], [5.6, 24, -1.4], scale()); add("body", [-4.7, 13, -1.8], [4.7, 23.2, 5.6], scale(-0.02)); add("body", [-5.1, 12.4, 5.2], [5.1, 23.6, 13], scale());
add("body", [-4, 10.2, -10.4], [4, 12, -1.6], plate); add("body", [-3.2, 12, -1.6], [3.2, 13.4, 6], plate); add("body", [-4.2, 13, -12.2], [4.2, 21, -10.6], plate);
add("body", [-3, 23.6, -9.8], [3, 25.4, 10], scale(-0.12));
// 등지느러미: 가시마다 막이 이어진다
for (let i = 0; i < 7; i++) { const z = -9 + i * 3.1, h = 4.4 - Math.abs(i - 1.6) * 0.5; add("body", [-0.5, 24.8, z - 0.9], [0.5, 25.4 + h, z + 0.7], (t) => pick(WEB, 0.2 + 0.7 * t.fy), [-16, 0, 0]); add("body", [-0.25, 24.8, z + 0.5], [0.25, 25.2 + h * 0.6, z + 2.6], (t) => pick(WEB, 0.5 + 0.3 * t.fy)); }
// 어깨와 엉덩이의 근육
pair("body", [4.4, 14.4, -10], [6.8, 23, -4], scale(0.05)); pair("body", [4.2, 14, 6], [6.4, 22.4, 12.4], scale(0.04));

// ---- 목: 활처럼 굽어 오른다
for (const [p, q, w, h] of [[[0, 20.4, -9.4], [0, 26.6, -15.4], 7.2, 7.4], [[0, 25.2, -14.4], [0, 32.6, -17.8], 5.8, 6]] as const) bar("neck", [...p], [...q], w, h, scale());
for (const [y, z, w] of [[17.8, -13.2, 5.6], [20.6, -15.2, 5.2], [23.4, -17.4, 4.6], [26.4, -19, 4.2], [29.2, -20.3, 3.8]] as const) add("neck", [-w / 2, y - 1.5, z - 0.9], [w / 2, y + 1.7, z + 1.4], plate, [24, 0, 0]);
for (let i = 0; i < 5; i++) add("neck", [-0.45, 25.6 + i * 2.1, -10.6 - i * 1.5], [0.45, 29.4 + i * 2, -8.8 - i * 1.5], (t) => pick(WEB, 0.2 + 0.7 * t.fy), [-34, 0, 0]);

// ---- 머리: 넓은 이마, 치켜 올라간 눈, 짧고 뭉툭한 주둥이
const ink = { K: hex("#07140f"), Y: hex("#f2c01e"), y: hex("#fff29a"), O: hex("#c8741a"), P: hex("#160a08"), W: hex("#ffffff"), l: HIDE[1], g: HIDE[4] };
const EYE = ["ll...........", "KKKll........", "KKKKKKl......", ".KOOOKKKK....", ".KOYYYWWKKK..", "..KYYPPWyYKK.", "..KOYPPyyYYK.", "...KOPPyyYK..", "....KKyyKK...", "......KK....."];
const at = boxes.length;
add("head", [-5, 32, -22.4], [5, 40, -14.4], visage(5, 40, scale(0.04), ink, [[EYE, 1, 8], [EYE, 26, 8, true]]));
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, 33, -17.4], { half: 5, top: 40, skin: scale(0.04), ink, eyes: [[EYE, 1, 8], [EYE, 26, 8, true]], open: "OYyWP", bare: true });
add("head", [-4.3, 39.6, -21.2], [4.3, 41, -14.8], scale(-0.02)); add("head", [-4, 31, -21.6], [4, 32.4, -15], scale(-0.1));
pair("head", [0.8, 38.2, -23.4], [5.6, 39.8, -21.8], scale(-0.12, 9), [0, 0, 20], [0.8, 39, -22.6]);
// 주둥이: 콧등에 작은 뿔 하나
add("head", [-3.1, 32.2, -27.4], [3.1, 36.6, -21.6], scale(0.06)); add("head", [-2.7, 32.4, -30.4], [2.7, 35.8, -27], scale(0.1)); add("head", [-1.9, 35.4, -29.4], [1.9, 37, -22.4], scale(0));
pair("head", [1.1, 34.6, -30.8], [2.2, 35.5, -30.1], () => ink.K); bar("head", [0, 35.6, -28.6], [0, 38.6, -27], 1.3, 1.3, horn(0.2));
for (const z of [-29.6, -27.4, -25.2, -23.4]) pair("head", [2.2, 31.2, z - 0.45], [2.9, 32.6, z + 0.45], () => HORN[4]);
add("jaw", [-2.6, 30.2, -29.6], [2.6, 32, -21], (t) => (t.ny > 0.5 ? (Math.abs(t.x) < 1.3 ? hex("#c86a8c") : hex("#4a1c34")) : t.ny < -0.5 ? plate(t) : scale(0.02)(t))); add("jaw", [-3.4, 30, -22], [3.4, 32, -17.4], scale(-0.06)); pair("jaw", [1.8, 31.8, -29.2], [2.4, 33, -28.5], () => HORN[4]);
// 턱 밑의 굽은 뿔: 녹룡의 표시
bar("jaw", [0, 30.4, -27.6], [0, 27.4, -28.6], 1.7, 1.7, horn(0.06)); bar("jaw", [0, 27.8, -28.6], [0, 25.6, -27.2], 1.1, 1.1, horn(0.24));
// 뒤로 뻗은 뿔과 뺨의 볏
bars("head", [3, 39.8, -17], [4.8, 43.4, -11], 2, 2, horn()); bars("head", [4.7, 43, -11.6], [4.4, 44.4, -6.6], 1.4, 1.4, horn(0.14)); bars("head", [4.6, 36.8, -16], [7.4, 38, -11.4], 1.1, 1.1, horn(0.06));
for (const [y, y2, z] of [[36.6, 38, -9.6], [34.4, 34, -9], [32.4, 30.6, -10.4]] as const) bars("head", [4.6, y, -16.4], [8.2, y2, z], 0.6, 0.6, horn(0.1)), bars("head", [4.7, y - 0.8, -16], [7.4, y2 - 0.6, z - 1], 0.3, 2.2, web(1, 0.1));

// ---- 날개: 어깨에서 옆으로 펼친 모양으로 적는다. 접는 것은 동작이 한다
for (const s of [1, -1] as const) {
  const W = s > 0 ? "wingR" : "wingL", T = s > 0 ? "tipR" : "tipL", X = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
  const slab = (bone: string, x0: number, x1: number, y: number, z0: number, z1: number, lift = 0) => { const [a, b] = X(x0, x1); add(bone, [a, y - 0.2, z0], [b, y + 0.2, z1], web(s, lift)); };
  bar(W, [s * 4.6, 23, -6.6], [s * 12.6, 23.4, -9.4], 2.2, 2.4, scale(0.04)); bar(W, [s * 12, 23.4, -9.2], [s * 20.6, 23.6, -10.8], 1.7, 1.8, scale(0.06));
  [[4.8, 7.6, 7], [7.6, 10.4, 9.4], [10.4, 13.2, 10.6], [13.2, 16, 10], [16, 18.6, 11.4], [18.6, 21, 10.4]].forEach(([a, b, d], i) => slab(W, a, b, 23.1 + (i % 2) * 0.12, -7.4 - i * 0.6, d - 4 - i * 0.2));
  bar(W, [s * 13.2, 23.4, -8.6], [s * 13.8, 23.3, 7], 0.8, 0.8, scale(-0.1, 9));
  // 손목: 발톱 하나와 손가락 셋
  bar(T, [s * 20.4, 23.6, -10.8], [s * 21.4, 24.8, -14.2], 1.1, 1.1, horn(0.2)); add(T, [s * 20.4 - 1.2, 22.5, -12], [s * 20.4 + 1.2, 24.7, -9.4], scale(0.1));
  const fingers: [number, number][] = [[37.4, -8.6], [34, 3.6], [27.6, 11]];
  for (const [x, z] of fingers) bar(T, [s * 20.6, 23.6, -10.6], [s * x, 23.3, z], 0.85, 0.85, scale(0, 9));
  [[20.8, 23.4, -9.6, 7.6], [23.4, 26, -9.6, 9.6], [26, 28.6, -9.4, 9.4], [28.6, 31.2, -9.2, 5.4], [31.2, 33.8, -9, 3.6], [33.8, 35.8, -8.8, -0.8], [35.8, 37.4, -8.7, -4.8]].forEach(([a, b, z0, z1], i) => slab(T, a, b, 23.2 + (i % 2) * 0.12, z0, z1, 0.05));
}

// ---- 다리와 발톱
const claw: Paint = (t) => pick(HORN, 0.5 + 0.5 * (1 - t.fz));
for (const [b, x, z, w] of [["foreR", 5, -7.4, 2.4], ["hindR", 4.8, 9.4, 2.7]] as const) {
  pair(b, [x - w, 9, z - w - 0.4], [x + w, 18.6, z + w + 0.6], scale(-0.02, 9)); pair(b, [x - w + 0.5, 2.4, z - w + 0.6], [x + w - 0.5, 10, z + w - 0.4], scale(0.02, 9)); pair(b, [x - w - 0.2, 0, z - w - 1.4], [x + w + 0.2, 3, z + w], scale(0.06));
  for (const d of [-1.7, 0, 1.7]) pair(b, [x + d - 0.5, 0, z - w - 3.6], [x + d + 0.5, 1.5, z - w - 1], claw);
  bars(b, [x + w - 0.3, 11.6, z + w - 0.4], [x + w + 0.8, 14, z + w + 1.8], 0.8, 0.8, horn(0.1));
}
// ---- 꼬리: 끝에 잎사귀 같은 지느러미
bar("tail", [0, 18.6, 11.6], [0, 16.6, 20], 6.6, 6.8, scale(0, 0.8)); bar("tail", [0, 16.8, 19], [0, 13.6, 27.4], 4.8, 5, scale(0, 0.8)); bar("tailB", [0, 13.8, 26.4], [0, 11, 35], 3.4, 3.6, scale(0.02, 9)); bar("tailB", [0, 11.2, 34], [0, 10.6, 42], 2.2, 2.4, scale(0.06, 9));
for (let i = 0; i < 4; i++) add(i < 2 ? "tail" : "tailB", [-0.4, [20.4, 18.6, 15.4, 13][i], 14 + i * 6], [0.4, [23.8, 21.6, 18, 15.2][i], 16 + i * 6], (t) => pick(WEB, 0.2 + 0.7 * t.fy), [-40, 0, 0]);
for (const s of [1, -1]) bar("tailB", [0, 10.7, 40], [s * 3.8, 11, 45], 0.5, 0.5, horn()); add("tailB", [-3.2, 10.5, 39.4], [3.2, 11, 44], web(1, 0.06)); add("tailB", [-1.7, 10.6, 44], [1.7, 10.9, 47], web(1, 0.18));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 0] }, { name: "body", parent: "tumble", pivot: [0, 17, 6] }, { name: "neck", parent: "body", pivot: [0, 21, -9.6] }, { name: "head", parent: "neck", pivot: [0, 33, -17.4] }, { name: "jaw", parent: "head", pivot: [0, 32.2, -18.4] },
  { name: "wingR", parent: "body", pivot: [4.6, 23, -6.6] }, { name: "wingL", parent: "body", pivot: [-4.6, 23, -6.6] }, { name: "tipR", parent: "wingR", pivot: [20.4, 23.6, -10.8] }, { name: "tipL", parent: "wingL", pivot: [-20.4, 23.6, -10.8] },
  { name: "tail", parent: "body", pivot: [0, 18, 12] }, { name: "tailB", parent: "tail", pivot: [0, 13.8, 26.6] },
  { name: "foreR", parent: "body", pivot: [5, 17, -7.4] }, { name: "foreL", parent: "body", pivot: [-5, 17, -7.4] }, { name: "hindR", parent: "tumble", pivot: [4.8, 17, 9.4] }, { name: "hindL", parent: "tumble", pivot: [-4.8, 17, 9.4] }, ...moods,
];
type P = Pose[1];
/** 날개: up은 위로 드는 각도, sweep은 뒤로 젖히는 각도, tip은 손목을 접는 각도. */
const wings = (up: number, sweep: number, tip: number, tilt = 0): P => ({ wingR: [tilt, -sweep, up], wingL: [tilt, sweep, -up], tipR: [0, -tip, 0], tipL: [0, tip, 0] });
const FOLD = wings(34, 52, 104), HALF = wings(46, 30, 62), WIDE = wings(38, 4, 6);
const still: P = { ...legs(0, 0, 0, 0), ...FOLD, body: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [0, 0, 0], tailB: [0, 0, 0] };
// 고개를 갸웃거리며 듣는다. 남의 목소리를 고르는 버릇이다
const idle = poses("idle", 4.4, "loop", [[0, { ...still, tail: [0, -10, 0], tailB: [0, -14, 0] }], [1.1, { ...still, neck: [-6, 8, 0], head: [2, 6, 16], tail: [0, 6, 0], tailB: [0, 4, 0] }], [2, { ...still, neck: [-6, 8, 0], head: [0, 6, 18], jaw: [-6, 0, 0], tail: [0, 12, 0], tailB: [0, 18, 0] }], [3.1, { ...still, ...wings(40, 46, 96), neck: [4, -12, 0], head: [-4, -8, -8], tail: [0, 2, 0], tailB: [0, -4, 0] }], [4.4, { ...still, tail: [0, -10, 0], tailB: [0, -14, 0] }]]);
const walk = poses("walk", 0.9, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i] * 24; return [k * 0.9, { ...still, ...legs(s, -s, -s, s), body: [0, 0, s * 0.1], neck: [-6 + (i % 2) * 5, -s * 0.2, 0], tail: [0, s * 0.4, 0], tailB: [0, s * 0.6, 0] }]; }));
// 달릴 때는 날개를 반쯤 펴 땅을 친다
const run = poses("run", 0.6, "loop", [
  [0, { ...still, ...legs(48, 36, -44, -34), ...wings(58, 14, 24), body: [6, 0, 0], neck: [-20, 0, 0], head: [12, 0, 0], jaw: [-10, 0, 0], tail: [14, 0, 0], tailB: [8, 0, 0] }], [0.3, { ...still, ...legs(-36, -48, 36, 48), ...wings(8, 20, 34), body: [-7, 0, 0], neck: [-10, 0, 0], head: [8, 0, 0], jaw: [-10, 0, 0], tail: [4, 0, 0], tailB: [-6, 0, 0] }], [0.6, { ...still, ...legs(48, 36, -44, -34), ...wings(58, 14, 24), body: [6, 0, 0], neck: [-20, 0, 0], head: [12, 0, 0], jaw: [-10, 0, 0], tail: [14, 0, 0], tailB: [8, 0, 0] }],
], { tumble: [[0, 0, 2.4, 0], [0.15, 0, -0.6, 0], [0.3, 0, 1, 0], [0.45, 0, -0.6, 0], [0.6, 0, 2.4, 0]] });
const air = (name: string, a: number, up: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...still, ...legs(a, a - 10, -a, 10 - a), ...wings(up, 2, 6), body: [a * 0.2, 0, 0], tail: [-10, 0, 0] }]));
/** 날개를 들어 몸을 부풀리고, 목을 뒤로 당겨 으른다. */
const GUARD: P = { ...still, ...legs(-8, 10, 8, -8), ...HALF, body: [4, 0, 0], neck: [18, 0, 0], head: [-16, 0, 0], jaw: [-16, 0, 0], tail: [6, 0, 0] };
const guard = poses("guard", 1.4, "loop", [0, 0.7, 1.4].map((t, i) => [t, { ...GUARD, ...wings(46 + (i % 2) * 8, 30, 62 - (i % 2) * 14), neck: [18, (i % 2) * 14 - 7, 0], jaw: [-16 - (i % 2) * 8, 0, 0], tail: [6, i % 2 ? 16 : -16, 0], tailB: [0, i % 2 ? 24 : -24, 0] }]));
const T = (b: { len: number; hit: number }): [number, number] => [b.len / TICK_HZ, b.hit / TICK_HZ], [b1, b2, b3, b4, b5] = STATS.drake.blows, [L1, K1] = T(b1), [L2, K2] = T(b2), [L3, K3] = T(b3), [L4, K4] = T(b4), [L5, K5] = T(b5);
/** 물기: 목을 뒤로 말았다가 뻗는다. */
const bite = poses("attack1", L1, "hold", [[0, GUARD], [K1 * 0.7, { ...GUARD, body: [8, 0, 0], neck: [40, 0, 0], head: [-30, 0, 0], jaw: [-34, 0, 0] }], [K1 * 0.9, { ...GUARD, body: [10, 0, 0], neck: [44, 0, 0], head: [-34, 0, 0], jaw: [-44, 0, 0] }], [K1, { ...GUARD, ...legs(20, 8, -14, -22), body: [-10, 0, 0], neck: [-52, 0, 0], head: [34, 0, 0], jaw: [-20, 0, 0] }], [K1 + 0.08, { ...GUARD, ...legs(20, 8, -14, -22), body: [-12, 0, 0], neck: [-54, 0, 0], head: [32, 0, 14], jaw: [0, 0, 0] }], [K1 + 0.2, { ...GUARD, body: [-8, 0, 0], neck: [-38, 10, 0], head: [24, 0, -14], jaw: [0, 0, 0] }], [L1, GUARD]]);
/** 앞발로 후려친다. */
const swipe = poses("attack2", L2, "hold", [[0, GUARD], [K2 * 0.7, { ...GUARD, foreR: [104, 0, 24], body: [20, -12, 0], neck: [6, 10, 0], head: [-14, 8, 0] }], [K2 * 0.9, { ...GUARD, foreR: [116, 0, 28], body: [24, -14, 0], neck: [6, 12, 0], head: [-14, 8, 0] }], [K2, { ...GUARD, foreR: [30, 0, -10], body: [-6, 12, -6], neck: [0, -8, 0], jaw: [-26, 0, 0] }], [K2 + 0.14, { ...GUARD, foreR: [-14, 0, -18], body: [-10, 18, -8], neck: [0, -12, 0] }], [L2, GUARD]]);
/** 독의 숨결: 날개를 활짝 펴고 숨을 들이켰다가, 목을 휘두르며 뿜는다. */
const breath = poses("attack3", L3, "hold", [
  [0, GUARD], [K3 * 0.55, { ...GUARD, ...WIDE, ...wings(56, 4, 10), body: [16, 0, 0], neck: [46, 0, 0], head: [-24, 0, 0], jaw: [-4, 0, 0] }], [K3 * 0.9, { ...GUARD, ...wings(64, 0, 4), body: [20, 0, 0], neck: [52, 0, 0], head: [-26, 0, 0], jaw: [-6, 0, 0] }],
  [K3, { ...GUARD, ...wings(24, 12, 20), ...legs(16, 10, -10, -16), body: [-10, 0, 0], neck: [-34, -18, 0], head: [22, -10, 0], jaw: [-46, 0, 0], tail: [16, 0, 0] }], [K3 + 0.24, { ...GUARD, ...wings(20, 14, 22), ...legs(16, 10, -10, -16), body: [-12, 0, 0], neck: [-38, 6, 0], head: [24, 4, 0], jaw: [-50, 0, 0], tail: [16, 0, 0] }], [K3 + 0.46, { ...GUARD, ...wings(24, 14, 24), ...legs(16, 10, -10, -16), body: [-10, 0, 0], neck: [-34, 24, 0], head: [22, 14, 0], jaw: [-44, 0, 0] }], [L3, GUARD],
]);
const S4 = K4 - b4.leap!.air / TICK_HZ;
/** 덮치기: 날개를 쳐 떠올랐다가 네 발로 내려찍는다. */
const pounce = poses("attack4", L4, "hold", [[0, GUARD], [S4 * 0.8, { ...GUARD, ...legs(36, 40, 30, 26), ...wings(74, 6, 8), body: [-14, 0, 0], neck: [20, 0, 0] }], [S4, { ...GUARD, ...legs(20, 24, 40, 36), ...wings(-10, 10, 16), body: [6, 0, 0] }], [(S4 + K4) / 2, { ...GUARD, ...legs(76, 66, -40, -32), ...wings(66, 2, 4), body: [20, 0, 0], neck: [-10, 0, 0], head: [-8, 0, 0], jaw: [-34, 0, 0], tail: [-20, 0, 0] }], [K4, { ...GUARD, ...legs(26, 18, 10, 4), ...wings(-14, 8, 10), body: [-12, 0, 0], neck: [-24, 0, 0], head: [14, 0, 0], jaw: [-40, 0, 0], tail: [20, 0, 0] }], [K4 + 0.3, { ...GUARD, ...legs(14, 10, 6, 0), ...wings(6, 20, 40), body: [-8, 0, 0] }], [L4, GUARD]]);
/** 꼬리와 날개로 한 바퀴 휩쓴다. */
const whirl = poses("attack5", L5, "hold", [[0, GUARD], [K5 * 0.7, { ...GUARD, ...wings(20, 0, 10), body: [-6, 26, 0], neck: [-14, 20, 0], tail: [0, 46, 0], tailB: [0, 30, 0] }], [K5, { ...GUARD, ...wings(4, 0, 6), tumble: [0, -170, 0], body: [-8, -10, 0], neck: [-10, -20, 0], tail: [0, -50, 0], tailB: [0, -40, 0] }], [K5 + 0.2, { ...GUARD, ...wings(20, 10, 30), tumble: [0, -340, 0], tail: [0, -40, 0], tailB: [0, -30, 0] }], [K5 + 0.3, { ...GUARD, tumble: [0, -360, 0] }], [L5, { ...GUARD, tumble: [0, -360, 0] }]]);
const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.08, { ...still, ...HALF, ...legs(-14, 10, 12, -8), body: [8, 6, 0], neck: [26, 16, 0], head: [-10, 0, 14], jaw: [-30, 0, 0] }], [0.33, still]]);
// 주저앉아 날개로 몸을 덮는다. 죽었다기보다는 항복한 모양이다
const down = poses("down", 0.8, "hold", [[0, still], [0.4, { ...still, ...legs(50, 44, -40, -48), ...wings(-6, 30, 40), neck: [-30, 0, 0], head: [10, 0, 20] }], [0.8, { ...still, ...legs(80, 74, -64, -70), ...wings(-26, 34, 50), body: [0, 0, 6], neck: [-66, 14, 0], head: [34, 0, 30], jaw: [-10, 0, 0], tail: [6, 20, 0], tailB: [0, 30, 0] }]], { tumble: [[0, 0, 0, 0], [0.4, 0, -4, 0], [0.8, 0, -9.6, 0]] });
export const drake: ModelDef = grow({ name: "drake", bones, boxes, anims: [idle, walk, run, air("jump", 30, 60), air("fall", 16, 40), guard, { ...walk, name: "stalk" }, bite, swipe, breath, pounce, whirl, hurt, down].map(flex(bones)), density: 3 }, 1.12);
