// 말. 저택 지하의 마구간에 매인 짐말로, 어깨 높이 30픽셀쯤이다. 밤색 몸에 검은 갈기, 이마의 흰 줄, 끈으로 묶은 굴레.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, hash, hex, leather, on, type Paint, pick, ramp, sculpt, setDensity, steel } from "./kit";
import { type Pose, poses } from "./moves";
import type { AnimDef, BoneDef, ModelDef } from "./types";
import { legs } from "./wolf";

const COAT = ramp("#2c1620", "#4e2a26", "#7c4630", "#a8683e", "#cc9058", "#ecbc82"), MANE = ramp("#0e0c18", "#1c1826", "#302a3a", "#4c4452"), SOCK = ramp("#7c6e74", "#b4a6a0", "#dcd2c4", "#f8f2e6"), HOOF = ramp("#1c1a20", "#3a363c", "#5e565a");
const { boxes, add, pair, bar, bars } = sculpt();
/** 털빛: 등과 다리는 짙고 배는 옅다. 짧은 결만 드문드문 있다. */
const coat = (lift = 0): Paint => (t) => {
  const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 2 + 90), g = hash(s, Math.floor(t.y * 0.9), t.nx * 3 + t.nz);
  return pick(COAT, 0.5 + lift + 0.15 * t.ny - 0.04 * t.nz + (g > 0.88 ? 0.1 : g < 0.1 ? -0.1 : 0) + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5)));
};
const mane = (lift = 0): Paint => (t) => pick(MANE, 0.45 + lift + 0.16 * t.ny + (hash(Math.floor((t.x + t.z) * 2), 3) > 0.6 ? 0.18 : 0));
// 몸통: 깊은 가슴, 살짝 처진 등, 둥근 엉덩이
add("body", [-5.2, 17, -12], [5.2, 29, -2], coat()); add("body", [-5, 17.6, -2.4], [5, 27.6, 6], coat(0.02)); add("body", [-5.6, 17.4, 5.4], [5.6, 29.4, 15], coat(-0.02));
add("body", [-4.2, 28.6, -10.6], [4.2, 30.2, -3], coat(0.04)); add("body", [-4.4, 29, 6.6], [4.4, 30.4, 13.6], coat(0.04)); add("body", [-4.2, 15.8, -10], [4.2, 17.6, 12], coat(0.1)); add("body", [-4.4, 18, -13.4], [4.4, 26.6, -11.6], coat(0.03));
// 목: 비스듬히 선 세 마디
bar("neck", [0, 24.4, -9], [0, 32, -14.4], 7, 9.6, coat()); bar("neck", [0, 30.6, -13.4], [0, 38, -17.4], 5.6, 7.8, coat(0.02));
for (let i = 0; i < 6; i++) { bar("neck", [0, 30 + i * 1.9, -6.6 - i * 1.7], [0, 32.4 + i * 1.9, -8.6 - i * 1.8], 1.8, 2.8, mane()); add("neck", [2, 26.4 + i * 1.9, -9.6 - i * 1.75], [3.9 - i * 0.12, 32 + i * 1.8, -7.2 - i * 1.7], mane(0.04), [0, 0, -5]); }
// 머리: 길고 곧다. 이마에서 콧등까지 흰 줄
const ink = { K: hex("#0e0a10"), W: hex("#ffffff"), b: hex("#5a3218") };
const blaze: Paint = (t) => (t.nz < -0.5 || t.ny > 0.5) && Math.abs(t.x) < 0.9 + (t.y > 38 ? 0.5 : 0) ? pick(SOCK, 0.8) : coat(0.02)(t);
add("head", [-3.6, 34, -21.4], [3.6, 41.4, -14.6], blaze); bar("head", [0, 37, -20.4], [0, 32, -27.4], 5, 5.6, blaze); bar("head", [0, 32.8, -26.4], [0, 30.6, -29.6], 4.6, 4.8, (t) => (t.ny > 0 && Math.abs(t.x) < 0.7 ? SOCK[2] : pick(MANE, 0.6 + 0.2 * t.ny)));
add("jaw", [-1.9, 29.4, -27.2], [1.9, 31.4, -20.6], coat(-0.12));
pair("head", [1.2, 31, -30.6], [2, 31.9, -29.6], () => ink.K, [0, 0, 0]);
const at = boxes.length;
for (const s of [-1, 1]) add("head", s > 0 ? [3.5, 36.8, -21] : [-3.9, 36.8, -21], s > 0 ? [3.9, 39.6, -17.6] : [-3.5, 39.6, -17.6], (t) => (Math.abs(t.nx) < 0.5 ? COAT[1] : t.fy > 0.86 || t.fz < 0.1 ? COAT[1] : t.fy > 0.62 && t.fz > 0.3 && t.fz < 0.52 ? ink.W : t.fy < 0.16 ? COAT[3] : t.fz > 0.86 ? ink.b : ink.K));
setDensity(boxes, at, 4);
bars("head", [2.2, 41, -16.4], [3, 45.4, -16.8], 1.9, 1.5, coat(0.04)); bars("head", [2.2, 41.6, -17], [2.9, 44.4, -17.3], 1.1, 0.7, () => hex("#c08a72"));
add("head", [-1.9, 40.6, -20.6], [1.9, 42.8, -15], mane(0.04)); bar("head", [0.5, 41.8, -20], [1, 38, -22.4], 2.2, 1, mane(0.1));
// 굴레: 끈과 고리, 늘어진 고삐
const strap = leather({ lift: 0.06 });
add("head", [-3.9, 35.4, -21.8], [3.9, 36.5, -14.4], strap); bar("head", [0, 34.9, -22.6], [0, 34.1, -23.8], 5.7, 6.4, strap); pair("head", [2.5, 33, -24.2], [3.2, 34.4, -22.8], steel({ lift: 0 }));
bars("neck", [3, 33.4, -23], [4.6, 27, -13], 0.5, 0.6, strap);
// 등의 담요와 복대
add("body", [-5.9, 22, -4], [5.9, 30.6, 5], (t) => (Math.abs(t.fz - 0.5) > 0.43 ? hex("#d8b46a") : pick(ramp("#2e2038", "#4a3454", "#6c5074", "#94769a"), 0.5 + 0.14 * t.ny + (Math.floor(t.z) % 3 === 0 ? -0.14 : 0)))); add("body", [-5.7, 15.4, -1], [5.7, 24, 1.4], strap);
// 다리
for (const [b, x, z, r] of [["foreR", 3, -8.6, 0], ["hindR", 3.2, 10.6, 1]] as const) {
  pair(b, [x - 2.1, 12.6, z - 2.8], [x + 2.4, 22, z + 3.2 + r], coat(-0.02)); pair(b, [x - 1.5, 6, z - 1.8 + r], [x + 1.5, 13.4, z + 1.8 + r], coat(-0.12)); pair(b, [x - 1.7, 5.4, z - 2 + r], [x + 1.7, 7.4, z + 2 + r], coat(-0.06));
  pair(b, [x - 1.4, 1.8, z - 1.6 + r], [x + 1.4, 5.8, z + 1.6 + r], (t) => (b === "hindR" ? pick(SOCK, 0.6 + 0.2 * t.ny) : coat(-0.2)(t))); pair(b, [x - 1.8, 0, z - 2.6 + r], [x + 1.8, 2.2, z + 1.9 + r], (t) => pick(HOOF, 0.5 + 0.3 * t.ny + 0.2 * t.fy));
}
// 꼬리
bar("tail", [0, 28, 14.6], [0, 25, 18], 2.4, 2.4, mane()); bar("tail", [0, 25.6, 17.2], [0, 15, 19.6], 3.2, 2.8, mane(0.03)); bar("tail", [0, 15.6, 19.4], [0, 10.6, 18.8], 2, 1.8, mane(0.08));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 15, 0] }, { name: "body", parent: "tumble", pivot: [0, 21, 8] }, { name: "neck", parent: "body", pivot: [0, 26, -9] }, { name: "head", parent: "neck", pivot: [0, 37, -16] }, { name: "jaw", parent: "head", pivot: [0, 31.4, -21] }, { name: "tail", parent: "body", pivot: [0, 28, 14.6] },
  { name: "foreR", parent: "body", pivot: [3, 20, -8.6] }, { name: "foreL", parent: "body", pivot: [-3, 20, -8.6] }, { name: "hindR", parent: "tumble", pivot: [3.2, 20, 10.6] }, { name: "hindL", parent: "tumble", pivot: [-3.2, 20, 10.6] },
];
type P = Pose[1];
const still: P = { ...legs(0, 0, 0, 0), body: [0, 0, 0], neck: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [0, 0, 0] };
// 고개를 숙였다 들고, 꼬리로 옆구리를 친다
const idle = poses("idle", 4, "loop", [[0, still], [0.8, { ...still, neck: [-10, 0, 0], tail: [0, 0, 14] }], [1.2, { ...still, neck: [-12, 6, 0], tail: [0, 0, -16] }], [2, { ...still, neck: [-6, 10, 0], head: [-4, 4, 0], foreR: [10, 0, 0] }], [2.4, { ...still, neck: [2, -8, 0], head: [4, 0, 0] }], [3.2, { ...still, neck: [0, -8, 0], tail: [0, 0, 12] }], [4, still]]);
const walk = poses("walk", 0.95, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i] * 22; return [k * 0.95, { ...legs(s, -s, -s, s), body: [0, 0, 0], neck: [-6 + (i % 2) * 6, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [6, s * 0.4, 0] }] as Pose; }));
const gallop = (name: string, len: number): AnimDef => poses(name, len, "loop", [
  [0, { ...legs(48, 34, -42, -30), body: [6, 0, 0], neck: [-16, 0, 0], head: [4, 0, 0], jaw: [0, 0, 0], tail: [46, 0, 0] }], [len / 2, { ...legs(-34, -46, 34, 46), body: [-7, 0, 0], neck: [6, 0, 0], head: [-4, 0, 0], jaw: [0, 0, 0], tail: [60, 0, 0] }], [len, { ...legs(48, 34, -42, -30), body: [6, 0, 0], neck: [-16, 0, 0], head: [4, 0, 0], jaw: [0, 0, 0], tail: [46, 0, 0] }],
], { tumble: [[0, 0, 2, 0], [len * 0.25, 0, -0.6, 0], [len * 0.5, 0, 1.2, 0], [len * 0.75, 0, -0.6, 0], [len, 0, 2, 0]] });
const air = (name: string, a: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...still, ...legs(a, a - 10, -a, 10 - a), body: [a * 0.2, 0, 0], tail: [40, 0, 0] }]));
/** 귀를 세우고 앞발을 구르며 버틴다. */
const guard = poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { ...still, foreR: [(i % 2) * 34, 0, 0], neck: [10, (i % 2) * 10 - 5, 0], head: [-8, 0, 0], jaw: [-8 * (i % 2), 0, 0], tail: [20, i % 2 ? 14 : -14, 0] }]));
const b = STATS.horse.blows[0], L = b.len / TICK_HZ, K = b.hit / TICK_HZ;
/** 앞발을 들고 일어섰다가 내려찍는다. */
const rear = poses("attack1", L, "hold", [[0, still], [K * 0.7, { ...legs(70, 96, 6, -4), body: [40, 0, 0], neck: [4, 0, 0], head: [-20, 0, 0], jaw: [-20, 0, 0], tail: [10, 0, 0] }], [K * 0.9, { ...legs(100, 74, 6, -4), body: [44, 0, 0], neck: [4, 0, 0], head: [-22, 0, 0], jaw: [-24, 0, 0], tail: [10, 0, 0] }], [K, { ...legs(20, 10, -6, 4), body: [-4, 0, 0], neck: [-20, 0, 0], head: [6, 0, 0], jaw: [0, 0, 0], tail: [30, 0, 0] }], [L, still]]);
const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.08, { ...still, ...legs(-14, 10, 12, -8), body: [8, 6, 0], neck: [18, 12, 0], head: [-14, 0, 0], jaw: [-26, 0, 0] }], [0.33, still]]);
const down = poses("down", 0.6, "hold", [[0, { ...still, tumble: [0, 0, 0] }], [0.36, { ...still, ...legs(40, 20, -30, -14), tumble: [0, 0, 70], neck: [-10, 0, 0] }], [0.6, { ...still, ...legs(26, 8, -22, -6), tumble: [0, 0, 88], neck: [-34, 0, 0], tail: [30, 0, 0] }]], { tumble: [[0, 0, 0, 0], [0.36, 0, -6, 0], [0.6, 0, -9, 0]] });
export const horse: ModelDef = { name: "horse", bones, boxes, anims: [idle, walk, gallop("run", 0.5), air("jump", 36), air("fall", 18), guard, { ...walk, name: "stalk" }, rear, hurt, down].map(flex(bones)), density: 3 };
