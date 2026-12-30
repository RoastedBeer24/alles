// 와이번 토르의 와이번. 앞다리가 없고, 접은 날개의 손목으로 땅을 짚어 걷는다. 황토빛 비늘에 재빛 등, 전갈처럼 등 너머로 말린 꼬리 끝에 독침이 있다.
// 왼쪽 날개의 막에는 부러진 창끝이 박혀 있다 (뽑아 주면 spear 마디가 사라진다: 카르가의 창이다).
// 날개는 두 마디다: 어깨(wing)와 손목(tip). 동작은 녹룡의 것과 같은 방식으로 적는다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, grow, hash, hex, on, type Paint, pick, ramp, sculpt, setDensity, steel, visage } from "./kit";
import { type Pose, poses } from "./moves";
import { scowls } from "./scowl";
import type { AnimDef, BoneDef, ModelDef, V3 } from "./types";

const HIDE = ramp("#2a1a22", "#4a2e30", "#7a4c38", "#a87444", "#d0a05c", "#eccc88"), BACK = ramp("#1e1a26", "#342e3c", "#524858", "#766a74", "#a0948e"), BELLY = ramp("#6e5038", "#a07c50", "#ceac74", "#ecd6a0", "#fcf2cc");
const WEB = ramp("#4a1e28", "#7a3430", "#a8543c", "#cc7c4c", "#e8ac70"), HORN = ramp("#2a2430", "#54485a", "#8c7c86", "#c4b4b0", "#f0e4d4"), STING = ramp("#141018", "#2c1c30", "#543050", "#8a4a70");
const S = sculpt(), { boxes, add, pair, bar, bars } = S;
const scale = (lift = 0, dorsal = 0.5): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v / 1.5), u = (p.u + (row & 1) + 40) % 2, v = (p.v % 1.5) / 1.5, top = t.ny > 0.5 || (p.n !== 1 && p.v / p.h > 1 - dorsal * 0.4 + 0.1 * Math.sin(p.u * 1.3));
  return pick(top ? BACK : HIDE, 0.48 + lift + 0.15 * t.ny - 0.05 * t.nz + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5)) + (v < 0.26 ? -0.18 : v > 0.74 && u > 0.5 && u < 1.5 ? 0.14 : 0) + (hash(Math.floor((p.u + (row & 1) + 40) / 2), row, t.nx + t.nz * 3) - 0.5) * 0.14);
};
const plate: Paint = (t) => { const p = on(t), v = (p.n === 1 ? t.z + 60 : p.v) % 2; return pick(BELLY, 0.6 + 0.12 * t.ny - 0.04 * t.nz + (v < 0.4 ? -0.3 : v > 1.5 ? 0.12 : 0)); };
const horn = (lift = 0): Paint => (t) => pick(HORN, 0.3 + lift + 0.5 * t.fz + 0.1 * t.ny - (Math.floor(t.fz * 8) % 3 === 0 ? 0.14 : 0));
const web = (s: number, lift = 0): Paint => (t) => {
  const vein = Math.abs(((t.z * 0.9 + t.x * 0.42 * s + 60) % 5) - 2.5) < 0.26;
  return pick(WEB, 0.4 + lift + 0.32 * t.fz + (hash(Math.floor(t.x * 0.4), Math.floor(t.z * 0.4), 2) - 0.5) * 0.12 + 0.08 * t.ny - (vein ? 0.22 : 0));
};
// ---- 몸통: 새처럼 앞으로 기운 깊은 가슴, 가는 허리
add("body", [-6, 15.4, -11], [6, 28, 0], scale()); add("body", [-4.8, 17, -0.6], [4.8, 26.6, 7], scale(-0.02)); add("body", [-5.2, 16, 6.4], [5.2, 26, 13], scale());
add("body", [-4.4, 14, -10.4], [4.4, 16, -0.4], plate); add("body", [-3.4, 15.8, -0.6], [3.4, 17.4, 7], plate); add("body", [-4.6, 16.4, -12.4], [4.6, 24.6, -10.6], plate); add("body", [-3.2, 27.4, -9.6], [3.2, 29.2, 8], scale(-0.1, 2));
for (let i = 0; i < 6; i++) add("body", [-0.7, 28.4, -8.4 + i * 3.2], [0.7, 32 - Math.abs(i - 1.4) * 0.5, -6.6 + i * 3.2], (t) => pick(HORN, 0.2 + 0.7 * t.fy), [-26, 0, 0]);
pair("body", [4.6, 18, -9.6], [7.4, 27, -3], scale(0.04));
// ---- 목과 머리: 길고 납작한 악어 주둥이, 뒤로 젖힌 뿔 두 쌍, 작은 노란 눈
bar("neck", [0, 24, -9.6], [0, 30.6, -17], 7.4, 7.6, scale()); bar("neck", [0, 29.4, -16], [0, 36.4, -21], 5.8, 6, scale());
for (const [y, z, w] of [[21, -13.4, 6], [24, -16, 5.4], [27.2, -18.6, 4.8], [30.4, -20.8, 4.4]] as const) add("neck", [-w / 2, y - 1.8, z - 1], [w / 2, y + 2, z + 1.4], plate, [30, 0, 0]);
for (let i = 0; i < 5; i++) add("neck", [-0.6, 28.6 + i * 2, -10.4 - i * 2.1], [0.6, 32 + i * 1.9, -8.8 - i * 2.1], (t) => pick(HORN, 0.2 + 0.7 * t.fy), [-40, 0, 0]);
const ink = { K: hex("#120a0c"), Y: hex("#f4c430"), y: hex("#fff0a0"), O: hex("#b0641c"), W: hex("#ffffff"), l: HIDE[1] };
const EYE = ["ll..........", "KKKKl.......", "KKKKKKKl....", ".KOYYKKKKKl.", ".KYYKWYYOKK.", "..KYKKYYK...", "...KKKKK...."];
const at = boxes.length;
add("head", [-4.6, 34.6, -26], [4.6, 41, -18], visage(4.6, 41, scale(0.04, 0.6), ink, [[EYE, 0, 7], [EYE, 24, 7, true]])); setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, 36.4, -20.4], { half: 4.6, top: 41, skin: scale(0.04, 0.6), ink, eyes: [[EYE, 0, 7], [EYE, 24, 7, true]], open: "OYyW", bare: true });
pair("head", [0.8, 39.4, -27], [5.4, 41, -25.2], scale(-0.12, 2), [0, 0, 16]); add("head", [-3.8, 40.6, -25], [3.8, 42, -18.6], scale(-0.04, 2));
add("head", [-3.4, 34.6, -32], [3.4, 38.6, -25.4], scale(0.04)); add("head", [-2.8, 34.8, -36.6], [2.8, 37.6, -31.6], scale(0.07)); add("head", [-1.4, 37.2, -35.4], [1.4, 39.6, -25.6], scale(-0.04, 2)); pair("head", [0.9, 37.2, -36.4], [2.2, 38.4, -34.8], () => ink.K);
for (let i = 0; i < 6; i++) pair("head", [2.4 + (i > 2 ? 0.5 : 0), 33.2 - (i % 2) * 0.5, -36.2 + i * 1.9], [3 + (i > 2 ? 0.5 : 0), 35, -35.4 + i * 1.9], () => HORN[4]);
add("jaw", [-2.8, 32.2, -35.6], [2.8, 34.2, -25], (t) => (t.ny > 0.5 ? (Math.abs(t.x) < 1.3 ? hex("#c0586c") : hex("#461a30")) : t.ny < -0.5 ? plate(t) : scale(0.02, 0)(t))); add("jaw", [-3.8, 32, -26], [3.8, 34.6, -20], scale(-0.06, 0)); for (const z of [-34.8, -32.4, -30]) pair("jaw", [2, 34, z], [2.6, 35.2, z + 0.8], () => HORN[4]);
bars("head", [2.8, 41, -20.4], [4.6, 45, -13.6], 2, 2, horn()); bars("head", [4.5, 44.6, -14.2], [4.2, 45, -8], 1.3, 1.3, horn(0.16)); bars("head", [4.2, 37.6, -20], [7, 38.6, -14.4], 1.3, 1.3, horn(0.06)); bars("jaw", [3.4, 33.4, -21.6], [5.4, 32, -17], 1, 1, horn(0.1));
// ---- 날개: 어깨에서 옆으로 펼친 모양으로 적는다
for (const s of [1, -1] as const) {
  const W = s > 0 ? "wingR" : "wingL", T = s > 0 ? "tipR" : "tipL", X = (a: number, b: number): [number, number] => (s > 0 ? [a, b] : [-b, -a]);
  const slab = (bone: string, x0: number, x1: number, y: number, z0: number, z1: number, lift = 0) => { const [a, b] = X(x0, x1); add(bone, [a, y - 0.22, z0], [b, y + 0.22, z1], web(s, lift)); };
  bar(W, [s * 5, 25.6, -6.4], [s * 14.6, 26, -9], 3.2, 3.4, scale(0.04)); bar(W, [s * 13.6, 26, -8.8], [s * 24.6, 26.2, -10.6], 2.4, 2.6, scale(0.06)); add(W, [Math.min(s * 12.6, s * 15.6), 24.2, -11], [Math.max(s * 12.6, s * 15.6), 27.8, -7], scale(0.1));
  [[5.4, 8.6, 9], [8.6, 11.8, 11.4], [11.8, 15, 13], [15, 18.2, 12], [18.2, 21.4, 13.6], [21.4, 24.6, 12.4]].forEach(([a, b, d], i) => slab(W, a, b, 25.6 + (i % 2) * 0.14, -7.2 - i * 0.5, d - 4.4));
  bar(W, [s * 16, 26, -8.4], [s * 16.6, 25.8, 8], 0.9, 0.9, scale(-0.1, 9));
  // 손목: 땅을 짚는 굵은 발톱 셋
  add(T, [s * 24.6 - 1.9, 24.4, -12.4], [s * 24.6 + 1.9, 27.9, -8.6], scale(0.08)); for (const o of [-1.5, 0, 1.5]) bar(T, [s * 24.6 + o, 25.8, -11.8], [s * 24.6 + o * 1.4, 25, -16], 1, 1, horn(0.2));
  const fingers: [number, number][] = [[47, -8.4], [43, 5.6], [34, 14.6]];
  for (const [x, z] of fingers) bar(T, [s * 24.8, 26.2, -10.2], [s * x, 25.8, z], 1.05, 1.05, scale(0, 9));
  [[25, 28.4, -9.6, 11], [28.4, 31.8, -9.4, 12.8], [31.8, 35.2, -9.3, 12.4], [35.2, 38.6, -9.1, 7.6], [38.6, 42, -8.9, 5.6], [42, 44.6, -8.7, 0], [44.6, 47, -8.6, -4.6]].forEach(([a, b, z0, z1], i) => slab(T, a, b, 25.7 + (i % 2) * 0.14, z0, z1, 0.05));
}
// 박힌 창끝: 부러진 자루에 붉은 끈이 매였다
bar("spear", [-19, 31.5, 2], [-20, 22.5, -1], 0.9, 0.9, (t) => pick(ramp("#3a2420", "#6a4632", "#9a6c46"), 0.5 + 0.2 * t.ny)); add("spear", [-20.6, 29, 0.6], [-18.2, 30.6, 2.6], () => hex("#a42630")); bar("spear", [-20, 23.4, -0.7], [-20.4, 20, -1.8], 1.8, 0.8, steel({ lift: 0.1 }));
for (const [x, z] of [[-18.6, 0.8], [-20.8, -0.6], [-19.6, 2]] as const) add("wingL", [x - 0.9, 25.1, z - 0.8], [x + 0.9, 26.3, z + 0.8], () => hex("#5c1420"));
// ---- 뒷다리: 새의 다리
const claw: Paint = (t) => pick(HORN, 0.5 + 0.5 * (1 - t.fz));
pair("hindR", [2.8, 11.4, 1.4], [8, 23, 9.6], scale(-0.02, 0.2)); pair("hindR", [3.6, 5, 5.4], [7, 12.6, 10], scale(0.02, 0)); pair("hindR", [3.8, 1, 4.4], [6.8, 6.4, 7.6], scale(-0.04, 0)); pair("hindR", [3, 0, 0], [7.6, 2.6, 8], scale(0.06, 0));
for (const x of [3.6, 5.3, 7]) pair("hindR", [x - 0.6, 0, -2.8], [x + 0.6, 1.7, 0.6], claw); pair("hindR", [4.8, 0.4, 7.6], [5.9, 1.8, 10], claw);
// ---- 꼬리: 세 마디로 길고, 끝의 혹에서 침이 나온다
bar("tail", [0, 21, 11.6], [0, 19.6, 22], 6.4, 6.6, scale(0, 0.8)); bar("tail", [0, 19.8, 21], [0, 17.4, 31], 5, 5, scale(0, 0.8)); bar("tailB", [0, 17.6, 30], [0, 15.6, 41], 3.8, 4, scale(0.02, 0.8)); bar("tailB", [0, 15.8, 40], [0, 15, 50], 2.8, 3, scale(0.04, 0.8)); bar("tailC", [0, 15, 49], [0, 15.4, 58], 2.2, 2.4, scale(0.04, 0.8));
for (let i = 0; i < 6; i++) add(i < 3 ? "tail" : "tailB", [-0.5, 23 - i * 1.3, 14 + i * 5.6], [0.5, 26 - i * 1.4, 16 + i * 5.6], (t) => pick(HORN, 0.2 + 0.6 * t.fy), [-36, 0, 0]);
add("tailC", [-2.4, 13.2, 56.6], [2.4, 18, 62], (t) => pick(STING, 0.5 + 0.2 * t.ny)); bar("tailC", [0, 15.8, 61.4], [0, 13.8, 66.6], 2, 2, (t) => pick(STING, 0.4 - 0.3 * t.fz)); bar("tailC", [0, 14.2, 66], [0, 11.2, 69], 1, 1, (t) => (t.fz > 0.7 ? hex("#b8f070") : STING[0])); for (const s of [-1, 1]) bar("tailC", [s * 2, 15.6, 58], [s * 4.6, 16.4, 62], 0.8, 0.8, horn(0.1));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 16, 0] }, { name: "body", parent: "tumble", pivot: [0, 20, 6] }, { name: "neck", parent: "body", pivot: [0, 25, -10] }, { name: "head", parent: "neck", pivot: [0, 36.4, -20.4] }, { name: "jaw", parent: "head", pivot: [0, 34.4, -21.6] },
  { name: "wingR", parent: "body", pivot: [5, 25.6, -6.4] }, { name: "wingL", parent: "body", pivot: [-5, 25.6, -6.4] }, { name: "tipR", parent: "wingR", pivot: [24.6, 26.2, -10.4] }, { name: "tipL", parent: "wingL", pivot: [-24.6, 26.2, -10.4] }, { name: "spear", parent: "wingL", pivot: [-19.8, 26, 0] },
  { name: "tail", parent: "body", pivot: [0, 21, 12] }, { name: "tailB", parent: "tail", pivot: [0, 17.6, 30.6] }, { name: "tailC", parent: "tailB", pivot: [0, 15, 49.4] },
  { name: "hindR", parent: "tumble", pivot: [5.4, 21, 5.6] }, { name: "hindL", parent: "tumble", pivot: [-5.4, 21, 5.6] }, ...moods,
];
type P = Pose[1];
const feet = (r: number, l: number): P => ({ hindR: [r, 0, 0], hindL: [l, 0, 0] });
/** 날개: up은 위로 드는 각도, sweep은 뒤로 젖히는 각도, tip은 손목을 접는 각도. */
const wings = (up: number, sweep: number, tip: number, tilt = 0): P => ({ wingR: [tilt, -sweep, up], wingL: [tilt, sweep, -up], tipR: [0, -tip, 0], tipL: [0, tip, 0] });
/** 접은 날개의 손목으로 땅을 짚는다. a와 b는 오른쪽과 왼쪽이 앞으로 나온 각도. */
const knuckle = (a = 0, b = 0): P => ({ wingR: [0, 16 + a, -50], wingL: [0, -16 - b, 50], tipR: [0, -112, 52], tipL: [0, 112, -52] });
const HALF = wings(38, 18, 50), CURL = (a = 0): P => ({ tail: [58, a, 0], tailB: [66, a * 0.6, 0], tailC: [52, 0, 0] });
const still: P = { ...feet(0, 0), ...knuckle(), body: [-8, 0, 0], neck: [8, 0, 0], head: [2, 0, 0], jaw: [0, 0, 0], tail: [10, 0, 0], tailB: [8, 0, 0], tailC: [10, 0, 0] };
const SPEAR: P = { spear: [0, 0, 0] as V3 };
// 숨을 고르다가 왼쪽 날개를 핥으려 든다. 창끝이 아파서다
const idle = poses("idle", 5, "loop", [[0, { ...still, ...SPEAR, tail: [10, -8, 0], tailB: [8, -10, 0] }], [1.2, { ...still, neck: [4, 6, 0], jaw: [-5, 0, 0], tail: [10, 6, 0], tailB: [8, 8, 0] }], [2.2, { ...still, neck: [-6, 46, 0], head: [-14, 34, 0], tail: [10, 12, 0], tailB: [8, 14, 0] }], [2.7, { ...still, neck: [-10, 50, 0], head: [-18, 38, 0], jaw: [-14, 0, 0], tail: [10, 12, 0], tailB: [8, 14, 0] }], [3.6, { ...still, neck: [8, -8, 0], head: [4, -6, 0], tail: [10, 0, 0] }], [5, { ...still, tail: [10, -8, 0], tailB: [8, -10, 0] }]]);
const walk = poses("walk", 1, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i]; return [k, { ...still, ...feet(s * 24, -s * 24), ...knuckle(-s * 22, s * 22), body: [-8, 0, s * 4], neck: [6 + (i % 2) * 5, -s * 5, 0], tail: [10, s * 9, 0], tailB: [8, s * 12, 0], tailC: [10, s * 12, 0] }]; }));
const run = poses("run", 0.62, "loop", [
  [0, { ...still, ...feet(44, 36), ...wings(56, 10, 20), body: [4, 0, 0], neck: [-16, 0, 0], head: [12, 0, 0], jaw: [-12, 0, 0], tail: [16, 0, 0] }], [0.31, { ...still, ...feet(-34, -42), ...wings(2, 18, 30), body: [-10, 0, 0], neck: [-8, 0, 0], head: [8, 0, 0], jaw: [-6, 0, 0], tail: [6, 0, 0] }], [0.62, { ...still, ...feet(44, 36), ...wings(56, 10, 20), body: [4, 0, 0], neck: [-16, 0, 0], head: [12, 0, 0], jaw: [-12, 0, 0], tail: [16, 0, 0] }],
], { tumble: [[0, 0, 2.6, 0], [0.15, 0, -0.6, 0], [0.31, 0, 1, 0], [0.46, 0, -0.6, 0], [0.62, 0, 2.6, 0]] });
const air = (name: string, a: number, up: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...still, ...feet(-a - 20, -a - 26), ...wings(up, 0, 4), body: [a * 0.2, 0, 0], neck: [-14, 0, 0], head: [10, 0, 0], tail: [-8, 0, 0], tailB: [-4, 0, 0], tailC: [6, 0, 0] }]));
/** 난다: 두 번 치고, 날개를 편 채 미끄러진다. 꼬리는 뒤로 길게 끌린다. */
const soar = poses("soar", 2.6, "loop", ([[0, 46, 0], [0.24, -20, 1], [0.52, 50, 0], [0.76, -22, 1], [1.05, 26, 0], [1.6, 14, 0.4], [2.2, 20, 0.2], [2.6, 46, 0]] as const).map(([t, up, k]) => [t, { ...still, ...feet(-46, -52), ...wings(up, 0, up > 30 ? 14 : 2), body: [6 - k * 10, 0, 0], neck: [-18 + k * 8, 0, 0], head: [16 - k * 6, 0, 0], tail: [-14 + k * 8, 0, 0], tailB: [-8 + k * 6, Math.sin(t * 2.4) * 6, 0], tailC: [2, Math.sin(t * 2.4 + 1) * 9, 0] }]), { tumble: [[0, 0, 0, 0], [0.24, 0, 3, 0], [0.52, 0, 0, 0], [0.76, 0, 3, 0], [1.05, 0, 1.5, 0], [2.2, 0, 0, 0], [2.6, 0, 0, 0]] });
/** 날개를 반쯤 펴 몸을 부풀리고, 꼬리를 등 너머로 말아 침을 겨눈다. */
const GUARD: P = { ...still, ...feet(-6, 8), ...HALF, ...CURL(), body: [6, 0, 0], neck: [10, 0, 0], head: [-12, 0, 0], jaw: [-18, 0, 0] };
const guard = poses("guard", 1.3, "loop", [0, 0.65, 1.3].map((t, i) => [t, { ...GUARD, ...wings(38 + (i % 2) * 8, 18, 50 - (i % 2) * 12), ...CURL(i % 2 ? 9 : -9), neck: [10, (i % 2) * 12 - 6, 0], jaw: [-18 - (i % 2) * 8, 0, 0] }]));
const T = (n: number): [number, number] => [STATS.wyvern.blows[n].len / TICK_HZ, STATS.wyvern.blows[n].hit / TICK_HZ], [L1, K1] = T(0), [L2, K2] = T(1), [L3, K3] = T(2), [L4, K4] = T(3), [L5, K5] = T(4);
const bite = poses("attack1", L1, "hold", [[0, GUARD], [K1 * 0.7, { ...GUARD, body: [12, 0, 0], neck: [40, 0, 0], head: [-32, 0, 0], jaw: [-36, 0, 0] }], [K1 * 0.9, { ...GUARD, body: [14, 0, 0], neck: [44, 0, 0], head: [-36, 0, 0], jaw: [-46, 0, 0] }], [K1, { ...GUARD, ...feet(24, -20), body: [-12, 0, 0], neck: [-50, 0, 0], head: [30, 0, 0], jaw: [-4, 0, 0] }], [K1 + 0.14, { ...GUARD, ...feet(24, -20), body: [-14, 0, 0], neck: [-52, 8, 0], head: [32, 10, 12], jaw: [0, 0, 0] }], [L1, GUARD]]);
/** 독침: 꼬리를 뒤로 한껏 젖혔다가 머리 위로 내리꽂는다. */
const sting = poses("attack2", L2, "hold", [
  [0, GUARD], [K2 * 0.5, { ...GUARD, ...wings(52, 10, 24), body: [-4, 0, 0], neck: [-24, 0, 0], head: [6, 0, 0], tail: [34, 0, 0], tailB: [40, 0, 0], tailC: [64, 0, 0] }], [K2 * 0.88, { ...GUARD, ...wings(56, 6, 18), body: [-10, 0, 0], neck: [-34, 0, 0], head: [12, 0, 0], tail: [40, 0, 0], tailB: [36, 0, 0], tailC: [70, 0, 0] }],
  [K2, { ...GUARD, ...wings(20, 14, 30), ...feet(16, 10), body: [-30, 0, 0], neck: [-20, 0, 0], head: [10, 0, 0], tail: [128, 0, 0], tailB: [58, 0, 0], tailC: [6, 0, 0] }], [K2 + 0.2, { ...GUARD, ...wings(20, 14, 30), ...feet(16, 10), body: [-32, 0, 0], neck: [-18, 0, 0], head: [8, 0, 0], tail: [130, 0, 0], tailB: [58, 0, 0], tailC: [10, 0, 0] }], [L2, GUARD],
]);
const U3 = K3 - STATS.wyvern.blows[2].leap!.air / TICK_HZ;
/** 날개를 쳐 떠올랐다가 발톱으로 덮친다. */
const swoop = poses("attack3", L3, "hold", [
  [0, GUARD], [U3 * 0.5, { ...GUARD, ...feet(26, 22), ...wings(70, 4, 6), body: [-14, 0, 0], neck: [14, 0, 0] }], [U3, { ...GUARD, ...feet(30, 26), ...wings(-16, 6, 14), body: [10, 0, 0], neck: [4, 0, 0], tail: [10, 0, 0], tailB: [6, 0, 0] }], [(U3 + K3) / 2, { ...GUARD, ...feet(60, 54), ...wings(66, 0, 2), body: [30, 0, 0], neck: [-24, 0, 0], jaw: [-44, 0, 0], tail: [-10, 0, 0], tailB: [6, 0, 0] }],
  [K3, { ...GUARD, ...feet(4, -4), ...wings(-6, 10, 16), body: [-16, 0, 0], neck: [-30, 0, 0], head: [18, 0, 0], tail: [30, 0, 0] }], [K3 + 0.4, { ...GUARD, ...feet(4, -4), body: [-10, 0, 0], neck: [-20, 0, 0] }], [L3, GUARD],
]);
/** 날개로 둘레를 쳐 낸다. */
const buffet = poses("attack4", L4, "hold", [[0, GUARD], [K4 * 0.7, { ...GUARD, ...wings(74, -6, 0), body: [18, 0, 0], neck: [20, 0, 0], jaw: [-30, 0, 0] }], [K4, { ...GUARD, ...wings(-22, 26, 10), body: [-14, 0, 0], neck: [-20, 0, 0], jaw: [-40, 0, 0] }], [K4 + 0.2, { ...GUARD, ...wings(-18, 30, 16), body: [-12, 0, 0], neck: [-16, 0, 0], jaw: [-30, 0, 0] }], [L4, GUARD]]);
const scream = poses("attack5", L5, "hold", [[0, GUARD], [K5 * 0.6, { ...GUARD, body: [-6, 0, 0], neck: [-24, 0, 0], jaw: [-6, 0, 0] }], [K5, { ...GUARD, ...wings(62, 0, 4), body: [18, 0, 0], neck: [26, 0, 0], head: [14, 0, 0], jaw: [-52, 0, 0] }], [K5 + 0.7, { ...GUARD, ...wings(66, 0, 4), body: [20, 0, 0], neck: [28, 8, 0], head: [16, 0, 0], jaw: [-50, 0, 0] }], [L5, GUARD]]);
const hurt = poses("hurt", 0.33, "hold", [[0, GUARD], [0.08, { ...GUARD, ...wings(56, 24, 40), body: [14, 8, 0], neck: [26, 18, 0], head: [-8, 0, 16], jaw: [-34, 0, 0] }], [0.33, GUARD]]);
const down = poses("down", 0.8, "hold", [[0, { ...still, tumble: [0, 0, 0] }], [0.4, { ...still, ...feet(40, 34), ...wings(20, 20, 30), body: [-6, 0, 16], neck: [-30, 0, 0], jaw: [-30, 0, 0], tail: [-6, 0, 0] }], [0.8, { ...still, ...feet(70, 64), ...wings(-16, 16, 20), body: [0, 0, 8], neck: [-52, 24, 0], head: [30, 0, 30], jaw: [-16, 0, 0], tail: [-8, 20, 0], tailB: [-4, 18, 0], tailC: [0, 20, 0] }]], { tumble: [[0, 0, 0, 0], [0.4, 0, -6, 0], [0.8, 0, -13, 0]] });
/** 둥지에 엎드려 알을 품는다. */
const rest = poses("rest", 4.4, "loop", [0, 2.2, 4.4].map((t, i) => [t, { ...still, ...feet(74, 70), ...wings(-14, 40, 70), body: [-2, 0, 0], neck: [-20 + (i % 2) * 5, 30, 0], head: [6, 20, 0], tail: [-4, 34, 0], tailB: [-4, 40, 0], tailC: [0, 40, 0] }]), { tumble: [[0, 0, -12, 0], [4.4, 0, -12, 0]] });
export const wyvern: ModelDef = grow({ name: "wyvern", bones, boxes, anims: [idle, walk, run, air("jump", 24, 62), air("fall", 12, 36), soar, guard, { ...walk, name: "stalk" }, bite, sting, swoop, buffet, scream, hurt, down, rest].map(flex(bones)), density: 3 }, 1.16);
