// 숲지기의 사슴 이끼. 왼쪽 뿔이 벼락에 부러졌고, 등과 뿔에 이끼가 자란다. 네 발 동작의 틀은 늑대의 것을 쓴다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, hash, hex, on, type Paint, pick, ramp, sculpt, setDensity } from "./kit";
import { type Pose, poses } from "./moves";
import type { AnimDef, BoneDef, ModelDef } from "./types";
import { legs } from "./wolf";

const COAT = ramp("#38241e", "#5e3c2a", "#8a5c3a", "#b48354", "#d6ac7a"), PALE = ramp("#7a6456", "#a89078", "#d2bc9c", "#efe0c4", "#fff8e6"), HORN = ramp("#4a3c38", "#7a6858", "#ac9880", "#d8c8a8", "#f4ead0"), MOSS = ramp("#1e3a24", "#2f5c30", "#4c8a3c", "#7cb850", "#b4e07c"), HOOF = ramp("#18141a", "#302a30", "#544a4c");
const { boxes, add, pair, bar, bars } = sculpt();
/** 털: 등은 짙고 배는 희다. 옆구리에 어린 시절의 흰 점이 남았다. */
const coat = (lift = 0, belly = 0): Paint => (t) => {
  const p = on(t);
  if (p.n !== 1 && belly && p.v < belly) return pick(PALE, 0.5 + 0.2 * (p.v / belly));
  const spot = Math.abs(t.nx) > 0.5 && p.v > p.h * 0.5 && hash(Math.floor(t.z / 2.2 + 40), Math.floor(t.y / 2.2), 3) > 0.72 && Math.hypot(((t.z + 88) % 2.2) - 1.1, ((t.y + 88) % 2.2) - 1.1) < 0.6;
  return spot ? PALE[3] : pick(COAT, 0.5 + lift + 0.16 * t.ny - 0.04 * t.nz + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5)) + (hash(Math.floor(t.z * 2), Math.floor(t.y * 1.4), 7) > 0.88 ? 0.1 : 0));
};
const moss = (lift = 0): Paint => (t) => pick(MOSS, 0.42 + lift + 0.2 * t.ny + (hash(Math.floor(t.x * 1.6), Math.floor(t.y * 1.6), Math.floor(t.z * 1.6)) - 0.5) * 0.5);
const pale = (lift = 0): Paint => (t) => pick(PALE, 0.6 + lift + 0.15 * t.ny);
const horn = (lift = 0): Paint => (t) => pick(HORN, 0.34 + lift + 0.42 * t.fz + 0.12 * t.ny - (Math.floor(on(t).u * 1.7) % 4 === 0 ? 0.12 : 0));

// 몸통
add("body", [-4.6, 17.6, -10], [4.6, 28.6, -1], coat(0, 3)); add("body", [-4.1, 18.8, -1.4], [4.1, 28, 6], coat(-0.02, 2.6)); add("body", [-4.4, 18.2, 5.6], [4.4, 28.4, 12.4], coat(0.02, 2));
add("body", [-2.6, 28.2, -8.6], [2.6, 29.4, 9], coat(-0.14));
for (const [x, z, w, l] of [[-1.6, -7, 3.4, 5], [1.2, -2, 3, 4], [-0.6, 3.4, 4, 4.6], [2.2, 7.4, 2.4, 3]] as const) add("body", [x - w / 2, 28.6, z - l / 2], [x + w / 2, 30.1, z + l / 2], moss(0.08));
add("body", [-5, 24.4, -6.4], [-4.3, 28.8, -2.4], moss()); add("body", [-0.5, 29.8, -7.6], [0.5, 32, -6.8], (t) => (t.fy > 0.5 ? hex("#f4d8f0") : MOSS[2]));
// 목: 목털이 두툼하다
bar("neck", [0, 24.6, -7.6], [0, 34.4, -13.4], 6.2, 6.6, coat(-0.02)); bar("neck", [0, 22.4, -10.4], [0, 32, -15.6], 5, 3.4, pale(-0.06));
for (const [y, z, w] of [[21.4, -11.4, 4.6], [24.4, -12.8, 5.4], [27.4, -14.4, 4.8]] as const) add("neck", [-w / 2, y - 2.6, z - 1.2], [w / 2, y + 1.4, z + 1], pale(0.05), [14, 0, 0]);
// 머리
add("head", [-3.2, 32.4, -18.8], [3.2, 38.6, -11.6], coat(0.04)); bar("head", [0, 35, -17.8], [0, 32.9, -24.4], 4.2, 4, coat(0.08)); add("head", [-1.7, 31.4, -25.4], [1.7, 34.3, -23.4], (t) => (t.nz < -0.5 && t.fy > 0.42 ? HOOF[0] : PALE[2])); add("jaw", [-1.5, 30.6, -24.4], [1.5, 32.2, -17.4], pale(-0.1));
const at = boxes.length, EYE = hex("#140c12");
for (const s of [-1, 1]) add("head", s > 0 ? [2.9, 34.6, -18.4] : [-3.5, 34.6, -18.4], s > 0 ? [3.5, 37, -15.4] : [-2.9, 37, -15.4], (t) => (t.fy > 0.84 ? COAT[0] : t.fz > 0.62 && t.fy > 0.5 && t.fy < 0.8 ? hex("#fff4d8") : t.fy < 0.3 ? hex("#6a3c1c") : EYE));
setDensity(boxes, at, 4);
pair("head", [1.2, 37.2, -19.1], [2.8, 38, -18.5], pale(0.1)); bars("head", [2.8, 37.2, -13.4], [7.6, 38.8, -12.4], 1, 2.6, coat(0.02)); bars("head", [3.4, 37.3, -13.9], [6.8, 38.5, -13.2], 0.5, 1.6, pale(-0.1));
// 뿔: 오른쪽은 다섯 갈래, 왼쪽은 둘째 마디에서 부러졌다
const twig = (p: [number, number, number], q: [number, number, number], w: number, lift = 0) => bar("head", p, q, w, w, horn(lift));
twig([1.8, 38, -14.4], [4.2, 43.4, -12.6], 1.7); twig([4.1, 43, -12.8], [8.4, 48.6, -13.4], 1.5, 0.06); twig([8.2, 48.2, -13.4], [9.4, 55, -16], 1.2, 0.12); twig([3, 41, -13.6], [3.8, 43.6, -19], 1.1, 0.1); twig([5.8, 45.4, -13], [5.2, 51, -14.6], 1.1, 0.1); twig([8.2, 48.4, -13.4], [13, 51.4, -12.4], 1.1, 0.12); twig([7, 47, -13.2], [10.8, 46, -16.8], 0.95, 0.12);
twig([-1.8, 38, -14.4], [-4.2, 43.4, -12.6], 1.7); twig([-3, 41, -13.6], [-3.8, 43.6, -19], 1.1, 0.1); twig([-4, 43, -12.7], [-6, 45.4, -13], 1.5);
add("head", [-7, 44.6, -13.8], [-5.2, 46.2, -12.2], (t) => (hash(Math.floor(t.x * 3), Math.floor(t.z * 3)) > 0.4 ? hex("#2a2228") : hex("#4a3a40")), [0, 0, 30]);
// 뿔에 걸린 이끼와 덩굴꽃
bar("head", [6.2, 46, -13.4], [6.6, 42.4, -13.6], 1.8, 0.7, moss(0.04)); bar("head", [9.8, 49.4, -13], [10.2, 45.6, -13], 1.6, 0.6, moss(0.1)); add("head", [3.6, 43.4, -14], [5.6, 44.8, -11.8], moss(0.16)); add("head", [6.3, 46, -14.3], [7.3, 47, -13.6], () => hex("#f4d8f0"));
// 다리
for (const [b, x, z] of [["foreR", 2.8, -7.4], ["hindR", 2.9, 9]] as const) {
  const r = b === "hindR" ? 1.2 : 0;
  pair(b, [x - 1.7, 11.4, z - 2.2 - r], [x + 1.9, 19.4, z + 2.4 + r], coat(-0.03)); pair(b, [x - 1.1, 6, z - 1.2 + r], [x + 1.1, 12, z + 1.4 + r], coat(-0.12)); pair(b, [x - 1, 2, z - 1 + r], [x + 1, 6.4, z + 1 + r], pale(-0.14)); pair(b, [x - 1.35, 5.4, z - 1.4 + r], [x + 1.35, 6.8, z + 1.5 + r], coat(-0.04)); pair(b, [x - 1.3, 0, z - 1.8 + r], [x + 1.3, 2.2, z + 1.3 + r], (t) => pick(HOOF, 0.4 + 0.3 * t.ny + (Math.abs(t.x) - x > -0.15 && Math.abs(t.x) - x < 0.15 ? -0.5 : 0)));
}
bar("tail", [0, 26.6, 12], [0, 23, 15], 2.6, 1.8, coat()); bar("tail", [0, 25.4, 12.6], [0, 22, 14.8], 2, 1, pale(0.1));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 0] }, { name: "body", parent: "tumble", pivot: [0, 20, 7] }, { name: "neck", parent: "body", pivot: [0, 24.5, -8] }, { name: "head", parent: "neck", pivot: [0, 34, -13.4] }, { name: "jaw", parent: "head", pivot: [0, 32.2, -17.6] }, { name: "tail", parent: "body", pivot: [0, 26.6, 12] },
  { name: "foreR", parent: "body", pivot: [2.8, 18.4, -7.4] }, { name: "foreL", parent: "body", pivot: [-2.8, 18.4, -7.4] }, { name: "hindR", parent: "tumble", pivot: [2.9, 18.4, 9] }, { name: "hindL", parent: "tumble", pivot: [-2.9, 18.4, 9] },
];
type P = Pose[1];
const still: P = { ...legs(0, 0, 0, 0), body: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [0, 0, 0] };
// 고개를 숙여 풀을 뜯다가, 문득 들어 귀를 기울인다
const idle = poses("idle", 5.2, "loop", [[0, still], [1, { ...still, neck: [-62, 0, 0], head: [16, 0, 0] }], [1.5, { ...still, neck: [-66, 4, 0], head: [12, 0, 0], jaw: [-10, 0, 0] }], [2, { ...still, neck: [-62, -4, 0], head: [16, 0, 0] }], [2.7, { ...still, neck: [6, 0, 0], head: [-4, 0, 0], tail: [40, 0, 0] }], [3.6, { ...still, neck: [6, 22, 0], head: [-4, 14, 0], tail: [0, 0, 10] }], [5.2, still]]);
const walk = poses("walk", 0.86, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i] * 23; return [k * 0.86, { ...still, ...legs(s, -s, -s, s), neck: [-4 + (i % 2) * 6, 0, 0], tail: [0, s * 0.4, 0] }]; }));
const bound = (name: string, len: number, low = 0): AnimDef => poses(name, len, "loop", [
  [0, { ...still, ...legs(50, 38, -46, -36), body: [8, 0, 0], neck: [-12 - low, 0, 0], head: [2 - low * 0.4, 0, 0], tail: [50, 0, 0] }], [len / 2, { ...still, ...legs(-36, -48, 36, 48), body: [-8, 0, 0], neck: [8 - low, 0, 0], head: [-6 - low * 0.4, 0, 0], tail: [30, 0, 0] }], [len, { ...still, ...legs(50, 38, -46, -36), body: [8, 0, 0], neck: [-12 - low, 0, 0], head: [2 - low * 0.4, 0, 0], tail: [50, 0, 0] }],
], { tumble: [[0, 0, 3.4, 0], [len * 0.25, 0, -0.4, 0], [len * 0.5, 0, 1.4, 0], [len * 0.75, 0, -0.4, 0], [len, 0, 3.4, 0]] });
const air = (name: string, a: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...still, ...legs(a, a - 10, -a, 10 - a), body: [a * 0.2, 0, 0], tail: [46, 0, 0] }]));
/** 뿔을 낮추고 앞발로 땅을 긁는다. */
const LOW: P = { ...still, neck: [-44, 0, 0], head: [-34, 0, 0], tail: [30, 0, 0] };
const guard = poses("guard", 1.1, "loop", [0, 0.55, 1.1].map((t, i) => [t, { ...LOW, foreR: [(i % 2) * 30, 0, 0], neck: [-44, (i % 2) * 12 - 6, 0] }]));
const [b1, b2] = STATS.stag.blows, L1 = b1.len / TICK_HZ, K1 = b1.hit / TICK_HZ, L2 = b2.len / TICK_HZ, K2 = b2.hit / TICK_HZ, S = K1 - b1.leap!.air / TICK_HZ;
/** 뿔로 들이받는다: 뒤로 물러앉았다가 몸을 던지고, 고개를 쳐올린다. */
const gore = poses("attack1", L1, "hold", [
  [0, LOW], [S * 0.6, { ...LOW, ...legs(-24, -18, 26, 22), body: [-6, 0, 0], neck: [-56, 0, 0], head: [-40, 0, 0] }], [S, { ...LOW, ...legs(-10, -4, 40, 34), body: [-8, 0, 0], neck: [-60, 0, 0], head: [-42, 0, 0] }], [(S + K1) / 2, { ...LOW, ...legs(54, 44, -50, -42), body: [4, 0, 0], neck: [-58, 0, 0], head: [-42, 0, 0], tail: [50, 0, 0] }],
  [K1, { ...LOW, ...legs(20, 10, -20, -28), body: [-2, 0, 0], neck: [-40, 0, 0], head: [-30, 0, 0] }], [K1 + 0.12, { ...still, ...legs(10, 0, -10, -16), body: [6, 0, 0], neck: [16, 0, 0], head: [20, 0, 0] }], [K1 + 0.4, { ...still, neck: [6, 0, 0], head: [4, 0, 0] }], [L1, LOW],
]);
/** 앞발을 들고 일어섰다가 내려찍는다. */
const stamp = poses("attack2", L2, "hold", [[0, LOW], [K2 * 0.7, { ...still, ...legs(70, 96, 6, -4), body: [38, 0, 0], head: [-16, 0, 0] }], [K2 * 0.9, { ...still, ...legs(98, 74, 6, -4), body: [42, 0, 0], head: [-18, 0, 0] }], [K2, { ...still, ...legs(14, 4, 0, 0), body: [-8, 0, 0], neck: [-14, 0, 0] }], [L2, LOW]]);
const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.08, { ...still, ...legs(-14, 10, 12, -8), body: [8, 6, 0], neck: [16, 12, 0], head: [-10, 0, 0], jaw: [-22, 0, 0] }], [0.33, still]]);
const down = poses("down", 0.6, "hold", [[0, { ...still, tumble: [0, 0, 0] }], [0.36, { ...still, ...legs(40, 20, -30, -14), tumble: [0, 0, 70], neck: [-10, 0, 0] }], [0.6, { ...still, ...legs(26, 8, -22, -6), tumble: [0, 0, 88], neck: [-16, 0, 14], head: [-6, 0, 0] }]], { tumble: [[0, 0, 0, 0], [0.36, 0, -6, 0], [0.6, 0, -8.6, 0]] });
/** 다리를 접고 엎드려 쉰다 (다친 짐승의 자리에서). */
const rest = poses("rest", 4, "loop", [0, 2, 4].map((t, i) => [t, { ...still, ...legs(84, 78, 70, 76), neck: [-8 + (i % 2) * 4, 10, 0], head: [-6, 8, 0] }]), { tumble: [[0, 0, -13, 0], [4, 0, -13, 0]] });
export const stag: ModelDef = { name: "stag", bones, boxes, anims: [idle, walk, bound("run", 0.5), air("jump", 40), air("fall", 20), guard, { ...walk, name: "stalk" }, gore, stamp, hurt, down, rest].map(flex(bones)), density: 3 };
