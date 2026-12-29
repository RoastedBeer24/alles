// 와이번 토르의 짐승 떼: 오크의 털소(rothe)와 이소의 양(sheep). 네 발 동작의 틀은 늑대의 것을 쓴다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, grow, hash, hex, on, type Paint, pick, ramp, sculpt, setDensity } from "./kit";
import { type Pose, poses } from "./moves";
import type { AnimDef, BoneDef, ModelDef } from "./types";
import { legs } from "./wolf";

type P = Pose[1];
const HORN = ramp("#4a3c38", "#7a6858", "#ac9880", "#d8c8a8", "#f4ead0"), HOOF = ramp("#1c1a20", "#3a363c", "#5e565a");
/** 두 짐승이 함께 쓰는 동작: 풀을 뜯고, 걷고, 놀라 뛰고, 들이받는다. low는 풀을 뜯을 때 목을 숙이는 각도. */
function herdMoves(kind: "rothe" | "sheep" | "rust", low: number, bones: BoneDef[], sink: number): AnimDef[] {
  const still: P = { ...legs(0, 0, 0, 0), body: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [0, 0, 0] }, B = STATS[kind].blows, sheep = kind !== "rothe", stride = sheep ? 0.66 : 1;
  const idle = poses("idle", 5.6, "loop", [[0, still], [0.9, { ...still, neck: [-low, 0, 0], head: [8, 0, 0] }], [1.4, { ...still, neck: [-low - 3, 5, 0], head: [6, 0, 0], jaw: [-9, 4, 0] }], [1.9, { ...still, neck: [-low, -5, 0], head: [8, 0, 0], jaw: [0, -4, 0], tail: [0, 0, 18] }], [2.4, { ...still, neck: [-low - 3, 0, 0], head: [6, 0, 0], jaw: [-9, 4, 0], tail: [0, 0, -18] }], [3.3, { ...still, neck: [2, 14, 0], head: [2, 8, 0], jaw: [-5, 0, 0] }], [4.4, { ...still, neck: [2, -10, 0], jaw: [0, 0, 0] }], [5.6, still]]);
  const walk = poses("walk", stride, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i] * 20; return [k * stride, { ...still, ...legs(s, -s, -s, s), neck: [-6 + (i % 2) * 5, 0, 0], tail: [0, 0, s * 0.5] }]; }));
  const run = (name: string, len: number, dip: number): AnimDef => poses(name, len, "loop", [[0, { ...still, ...legs(46, 34, -42, -32), body: [6, 0, 0], neck: [-14 - dip, 0, 0], head: [-6, 0, 0], tail: [44, 0, 0] }], [len / 2, { ...still, ...legs(-32, -44, 34, 44), body: [-7, 0, 0], neck: [2 - dip, 0, 0], head: [-6, 0, 0], tail: [30, 0, 0] }], [len, { ...still, ...legs(46, 34, -42, -32), body: [6, 0, 0], neck: [-14 - dip, 0, 0], head: [-6, 0, 0], tail: [44, 0, 0] }]], { tumble: [[0, 0, sheep ? 3 : 1.8, 0], [len * 0.25, 0, -0.5, 0], [len * 0.5, 0, 1.2, 0], [len * 0.75, 0, -0.5, 0], [len, 0, sheep ? 3 : 1.8, 0]] });
  const air = (name: string, a: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...still, ...legs(a, a - 10, -a, 10 - a), body: [a * 0.2, 0, 0], tail: [40, 0, 0] }]));
  const LOW: P = { ...still, neck: [-24, 0, 0], head: [-26, 0, 0], tail: [26, 0, 0] };
  const guard = poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { ...LOW, foreR: [(i % 2) * 32, 0, 0], neck: [-24, (i % 2) * 10 - 5, 0] }]));
  const butt = (name: string, L: number, K: number, back: number) => poses(name, L, "hold", [[0, LOW], [K * 0.65, { ...LOW, ...legs(-22, -16, 24, 20), body: [back, 0, 0], neck: [-6, 0, 0], head: [-30, 0, 0] }], [K, { ...LOW, ...legs(30, 20, -28, -34), body: [-6, 0, 0], neck: [-36, 0, 0], head: [-34, 0, 0] }], [K + 0.14, { ...still, ...legs(12, 4, -12, -16), body: [4, 0, 0], neck: [18, 0, 0], head: [16, 0, 0] }], [L, LOW]]);
  const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.08, { ...still, ...legs(-14, 10, 12, -8), body: [6, 6, 0], neck: [16, 12, 0], head: [-10, 0, 0], jaw: [-22, 0, 0] }], [0.33, still]]);
  const down = poses("down", 0.6, "hold", [[0, { ...still, tumble: [0, 0, 0] }], [0.36, { ...still, ...legs(40, 20, -30, -14), tumble: [0, 0, 70], neck: [-10, 0, 0] }], [0.6, { ...still, ...legs(26, 8, -22, -6), tumble: [0, 0, 88], neck: [-14, 0, 10], head: [-6, 0, 0], jaw: [-12, 0, 0] }]], { tumble: [[0, 0, 0, 0], [0.36, 0, -sink * 0.7, 0], [0.6, 0, -sink, 0]] });
  const rest = poses("rest", 4, "loop", [0, 2, 4].map((t, i) => [t, { ...still, ...legs(82, 78, 72, 76), neck: [-6 + (i % 2) * 4, 8, 0], jaw: [-(i % 2) * 8, 0, 0] }]), { tumble: [[0, 0, -sink, 0], [4, 0, -sink, 0]] });
  const T = (n: number): [number, number] => [B[n].len / TICK_HZ, B[n].hit / TICK_HZ];
  return [idle, walk, run("run", sheep ? 0.4 : 0.54, sheep ? 0 : 12), air("jump", 36), air("fall", 18), guard, { ...walk, name: "stalk" }, butt("attack1", ...T(0), 6), ...(B[1] ? [butt("attack2", ...T(1), 10)] : []), hurt, down, rest].map(flex(bones));
}
const quad = (h: number, z0: number, z1: number, neck: [number, number], head: [number, number], jaw: [number, number], tail: [number, number], x: number): BoneDef[] => [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, h * 0.7, 0] }, { name: "body", parent: "tumble", pivot: [0, h, z1 * 0.6] }, { name: "neck", parent: "body", pivot: [0, ...neck] }, { name: "head", parent: "neck", pivot: [0, ...head] }, { name: "jaw", parent: "head", pivot: [0, ...jaw] }, { name: "tail", parent: "body", pivot: [0, ...tail] },
  { name: "foreR", parent: "body", pivot: [x, h, z0] }, { name: "foreL", parent: "body", pivot: [-x, h, z0] }, { name: "hindR", parent: "tumble", pivot: [x, h, z1] }, { name: "hindL", parent: "tumble", pivot: [-x, h, z1] },
];
function rothe(): ModelDef {
  const COAT = ramp("#1c1216", "#38221e", "#5c3626", "#845030", "#ac7442", "#d4a064"), { boxes, add, pair, bar, bars } = sculpt();
  /** 땅에 끌릴 듯 길게 늘어진 털: 끝이 톱니로 갈라진다. */
  const shag = (lift = 0): Paint => (t) => { const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 2.6 + 90), g = hash(Math.floor(s / 2), Math.floor(t.y * 0.6 + (s % 2) * 0.5), t.nx * 3 + t.nz); return pick(COAT, 0.46 + lift + 0.17 * t.ny - 0.04 * t.nz + (p.n === 1 ? 0 : 0.18 * (p.v / p.h - 0.4) - (p.low < Math.abs((s % 4) - 2) * 0.55 ? 0.24 : 0)) + (g > 0.8 ? 0.15 : g < 0.16 ? -0.14 : 0)); };
  add("body", [-7, 14, -13], [7, 29.4, -1], shag()); add("body", [-5.6, 28, -11.4], [5.6, 32.4, -2], shag(0.06)); add("body", [-6.4, 14, -2], [6.4, 27.4, 13], shag(-0.02)); add("body", [-5.2, 26.4, 0], [5.2, 28.6, 12], shag(0.04));
  for (const [z, w, l] of [[-11, 3.6, 9], [-7, 3.6, 7.6], [-3, 3.6, 9], [1, 3.6, 7.6], [5, 3.6, 8.6], [9.4, 3.6, 7.4]] as const) pair("body", [6.2, l, z - w / 2], [7.8, 21, z + w / 2], shag(0.03), [0, 0, 5]);
  bar("neck", [0, 23, -11], [0, 21.4, -18.4], 9.6, 11, shag(0.02)); add("neck", [-3.4, 9.4, -17.6], [3.4, 18, -11.4], shag(0.08));
  add("head", [-4.6, 15.6, -25], [4.6, 25, -17], shag(0.04)); add("head", [-4.9, 21.4, -26], [4.9, 27.4, -18.6], shag(0.14)); for (const [x, y] of [[-3.2, 18.6], [-1, 17.4], [1.2, 18], [3.4, 19]] as const) add("head", [x - 1.1, y, -26.6], [x + 1.1, 25.6, -25.2], shag(0.2));
  add("head", [-3.2, 12.6, -28.4], [3.2, 18, -22], (t) => (t.nz < -0.5 && t.fy < 0.62 ? (Math.abs(Math.abs(t.x) - 1.5) < 0.6 && t.fy > 0.24 ? hex("#120c10") : hex("#7a5a58")) : shag(0.1)(t))); add("jaw", [-2.6, 11, -27.4], [2.6, 13, -20.6], shag(-0.1));
  const at = boxes.length; pair("head", [4.5, 19.6, -24], [5, 21.8, -21.6], (t) => (t.fz > 0.5 && t.fy > 0.5 && t.fz < 0.8 ? hex("#ffffff") : hex("#140c10"))); setDensity(boxes, at, 4);
  bars("head", [4, 24.4, -20.4], [9.6, 24, -20.8], 3, 3, (t) => pick(HORN, 0.24 + 0.3 * t.fz)); bars("head", [9.2, 23.8, -20.8], [12.4, 27.4, -22.6], 2.2, 2.2, (t) => pick(HORN, 0.5 + 0.3 * t.fz)); bars("head", [12.3, 27, -22.4], [12, 30.6, -25], 1.3, 1.3, (t) => pick(HORN, 0.8 + 0.2 * t.fz)); bars("head", [4.4, 21.6, -18.6], [8, 19.6, -17.4], 1.4, 2.8, shag(-0.04));
  // 귀에 찍은 오크의 낙인 대신, 뿔에 붉은 끈을 감았다
  add("head", [6.4, 22.3, -22.4], [7.8, 25.8, -19], () => hex("#a42630"));
  for (const [b, z] of [["foreR", -8], ["hindR", 8.6]] as const) pair(b, [1.6, 6, z - 2.8], [6.2, 17, z + 2.8], shag(-0.08)), pair(b, [2.2, 1.6, z - 1.9], [5.6, 7, z + 1.9], shag(-0.14)), pair(b, [1.9, 0, z - 2.6], [5.9, 2.2, z + 2.2], (t) => pick(HOOF, 0.5 + 0.3 * t.ny + (Math.abs(t.x) > 3.8 && Math.abs(t.x) < 4.1 ? -0.4 : 0)));
  bar("tail", [0, 26, 12.6], [0, 15, 15], 1.6, 1.6, shag(-0.06)); bar("tail", [0, 16, 14.8], [0, 9, 15.2], 2.8, 2.6, shag(0.1));
  const bones = quad(17, -8, 8.6, [23, -11], [21.6, -17.6], [13.4, -21], [26, 12.4], 3.9);
  return { name: "rothe", bones, boxes, anims: herdMoves("rothe", 22, bones, 9.4), density: 3 };
}
function sheep(): ModelDef {
  const WOOL = ramp("#7a6c74", "#a89c98", "#d2c8ba", "#ece4d4", "#fffaf0"), FACE = ramp("#18121a", "#2c222c", "#463a44", "#6a5a62"), { boxes, add, pair, bar, bars } = sculpt();
  const wool = (lift = 0): Paint => (t) => { const a = Math.floor(t.x * 0.8 + 30), b = Math.floor(t.y * 0.8), c = Math.floor(t.z * 0.8 + 30), g = hash(a + c * 7, b, 3), e = Math.min(((t.x * 0.8 + 30) % 1), ((t.z * 0.8 + 30) % 1), ((t.y * 0.8) % 1)); return pick(WOOL, 0.66 + lift + 0.14 * t.ny - (t.fy < 0.2 ? 0.16 : 0) + (g - 0.5) * 0.26 - (e < 0.24 ? 0.12 : 0)); };
  const face: Paint = (t) => pick(FACE, 0.5 + 0.16 * t.ny);
  add("body", [-5, 8.6, -8], [5, 18.6, 8], wool()); add("body", [-4, 18, -6.6], [4, 20, 6.6], wool(0.06)); pair("body", [4.4, 10, -6.4], [6, 17, 6.4], wool(-0.03)); add("body", [-3.8, 10, 7.6], [3.8, 17.4, 9.6], wool(-0.03)); add("body", [-3.8, 7.4, -6], [3.8, 9, 6], wool(-0.16));
  bar("neck", [0, 16, -6.6], [0, 19.6, -10.6], 6, 6.4, wool(0.03));
  add("head", [-2.8, 17, -15.4], [2.8, 22.4, -9.4], face); add("head", [-2.1, 16, -18], [2.1, 20.4, -14.8], (t) => (t.nz < -0.5 && t.fy > 0.5 && Math.abs(Math.abs(t.x) - 0.9) < 0.4 ? FACE[0] : t.nz < -0.5 && t.fy < 0.3 ? hex("#a07078") : face(t))); add("jaw", [-1.7, 15, -17.4], [1.7, 16.4, -13], face); add("head", [-3.2, 21.4, -14.6], [3.2, 24, -9], wool(0.08));
  const at = boxes.length; pair("head", [2.7, 18.9, -14.8], [3.1, 20.9, -12.8], (t) => (t.fy > 0.34 && t.fy < 0.66 && t.fz > 0.2 && t.fz < 0.8 ? hex("#141014") : hex("#e8c060"))); setDensity(boxes, at, 4);
  bars("head", [2.6, 20.8, -11.6], [6.4, 19.4, -11], 0.9, 1.8, face);
  // 목의 방울
  add("neck", [-3.3, 13.4, -10], [3.3, 14.4, -6], () => hex("#7a3a24")); add("neck", [-1, 11.6, -10.8], [1, 13.6, -9], (t) => (t.fy < 0.24 ? hex("#6a4a1c") : hex("#e0b040")));
  for (const [b, z] of [["foreR", -5], ["hindR", 5.4]] as const) pair(b, [1.4, 5, z - 1.7], [4.4, 10, z + 1.7], wool(-0.1)), pair(b, [2, 1.2, z - 1], [3.9, 6, z + 1], face), pair(b, [1.8, 0, z - 1.4], [4.1, 1.5, z + 1.2], (t) => pick(HOOF, 0.4 + 0.3 * t.ny));
  bar("tail", [0, 16, 9], [0, 11.6, 11], 2.2, 2, wool(0.04));
  const bones = quad(10, -5, 5.4, [15.6, -6.6], [19.6, -10], [16.4, -13], [16, 9], 2.9);
  return grow({ name: "sheep", bones, boxes, anims: herdMoves("sheep", 58, bones, 6), density: 3 }, 0.94);
}
/** 녹벌레: 갑옷 같은 등딱지, 쇠 냄새를 맡는 두 더듬이, 끝이 부채처럼 갈라진 꼬리. 배와 다리는 무르다. */
function rustling(): ModelDef {
  const SHELL = ramp("#2e1618", "#5a2a1c", "#8e4622", "#c26c2c", "#e69a48", "#f8cc84"), SOFT = ramp("#3e2a2c", "#6e4a40", "#a07860", "#ccaa88", "#ecd4b0"), { boxes, add, pair, bar, bars } = sculpt();
  /** 등딱지: 뒤 가장자리가 밝고, 가운데에 녹이 앉았다. */
  const plate = (lift = 0): Paint => (t) => { const p = on(t); return pick(SHELL, 0.42 + lift + 0.2 * t.ny + (t.fz > 0.82 ? 0.24 : 0) + (p.n === 1 ? 0 : 0.1 * (p.v / p.h - 0.5)) - (hash(Math.floor(t.x * 1.4), Math.floor(t.y * 1.4), Math.floor(t.z * 1.4)) > 0.84 ? 0.16 : 0)); };
  const soft = (lift = 0): Paint => (t) => pick(SOFT, 0.5 + lift + 0.14 * t.ny + (Math.floor(t.z * 1.2 + 40) % 3 === 0 ? -0.12 : 0));
  add("body", [-4.8, 7.4, -9], [4.8, 13.6, 9], soft());
  // 겹쳐 덮은 등딱지 다섯 장: 가운데가 가장 높다
  for (const [z, w, h] of [[-8, 5.6, 16.4], [-4, 6.6, 18.4], [0.4, 7, 19.2], [4.8, 6.4, 18], [8.8, 5.2, 15.8]] as const) {
    add("body", [-w, h - 5, z - 2.8], [w, h - 1.2, z + 2.8], plate()); add("body", [-w + 1.6, h - 1.4, z - 2.4], [w - 1.6, h, z + 2.9], plate(0.08)); pair("body", [w - 0.4, h - 7.4, z - 2.2], [w + 0.7, h - 3.4, z + 2.5], plate(-0.06));
    bar("body", [0, h - 0.4, z - 0.4], [0, h + 1.6, z + 2.4], 1.8, 1.5, plate(0.22));
  }
  bar("neck", [0, 12, -8.4], [0, 12.6, -13], 6.6, 6, soft(-0.04)); add("neck", [-4, 13.6, -13], [4, 16.2, -8.6], plate(0.02));
  // 머리: 넓은 이마판, 앵무새 같은 부리
  add("head", [-3.7, 9.8, -19.4], [3.7, 15.6, -12.6], plate(0.04)); add("head", [-4.3, 14.6, -18.6], [4.3, 17, -12], plate(0.14)); add("head", [-2.2, 9.6, -22.4], [2.2, 13.6, -19], (t) => pick(SOFT, 0.86 - 0.5 * t.fz * 0 + 0.12 * t.ny - (t.fy < 0.2 ? 0.3 : 0))); add("head", [-1.3, 8.4, -23.2], [1.3, 12.2, -21.8], (t) => pick(SOFT, 0.5 + 0.4 * t.fy));
  add("jaw", [-2, 8, -20.8], [2, 9.8, -14], soft(0.1));
  const at = boxes.length; pair("head", [3.6, 12, -18.4], [4.2, 14.4, -16], (t) => (t.fz < 0.7 && t.fz > 0.3 && t.fy > 0.2 && t.fy < 0.86 ? hex("#120a0c") : hex(t.fy > 0.6 ? "#ffe06a" : "#e8a828"))); setDensity(boxes, at, 4);
  // 더듬이: 앞으로 길게 뻗고 깃처럼 갈라진다
  bars("head", [2.4, 16, -17.6], [5.4, 22, -22.4], 1.3, 1.3, plate(0.1)); bars("head", [5.3, 21.8, -22.2], [7.2, 21.2, -30], 1.05, 1.05, plate(0.24));
  for (const [z, l] of [[-24.4, 2.6], [-26.6, 2.2], [-28.8, 1.6]] as const) bars("head", [6.4, 21.6, z], [6.4 + l, 23, z - 1.6], 0.7, 0.7, plate(0.36)), bars("head", [6.2, 21.5, z], [6.2 - l, 22.6, z - 1.6], 0.7, 0.7, plate(0.36));
  // 다리: 가늘고 마디가 굵다
  for (const [b, z] of [["foreR", -6], ["hindR", 6]] as const) pair(b, [3, 6, z - 1.8], [6.6, 11.6, z + 1.8], soft(-0.06)), pair(b, [4.4, 1.6, z - 1.1], [6.8, 7, z + 1.1], soft(-0.12)), pair(b, [3.8, 5, z - 1.7], [7.4, 7.2, z + 1.5], plate(0.06)), pair(b, [3.8, 0, z - 2.8], [7.2, 1.8, z + 1.4], plate(-0.1)), pair(b, [4.6, 0, z - 3.9], [6.4, 1, z - 2.6], () => SOFT[3]);
  // 꼬리: 끝의 판이 두 갈래로 벌어진다
  bar("tail", [0, 12.4, 9.6], [0, 11.4, 16.6], 4, 3.6, plate()); bar("tail", [0, 11.6, 16], [0, 13.4, 22], 2.6, 2.4, plate(0.08)); bars("tail", [0.4, 13.2, 21.4], [4.4, 15.6, 26], 1.2, 3.4, plate(0.2)); bars("tail", [0.4, 13.2, 21.4], [3.6, 11.6, 25.6], 1.2, 2.8, plate(0.12));
  const bones = quad(11, -6, 6, [12, -8.6], [12.6, -12.8], [9.4, -14.6], [12.6, 9.4], 5);
  return { name: "rust", bones, boxes, anims: herdMoves("rust", 26, bones, 5), density: 3 };
}
export const herd: ModelDef[] = [rothe(), sheep(), rustling()];
