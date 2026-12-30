// 올빼미곰. 곰의 몸에 올빼미의 머리. 어깨 높이 26픽셀. 네 발로 걷고, 싸울 때는 뒷발로 일어서 앞발을 휘두른다.
// 둥근 얼굴판과 큰 눈, 귀깃, 가슴을 덮은 깃털이 윤곽을 정한다. 갇혀 지내 한쪽 발목에 끊어진 사슬을 끌고 다닌다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, grow, hash, hex, on, pick, R, ramp, sculpt, setDensity, steel, type Paint, visage } from "./kit";
import { poses, type Pose } from "./moves";
import { scowls } from "./scowl";
import type { AnimDef, BoneDef, ModelDef } from "./types";
import { legs } from "./wolf";

const C = {
  fur: ramp("#1e1820", "#382a2c", "#5a4238", "#806248", "#a88a64", "#d0b68c"), feather: ramp("#3a2c34", "#64504a", "#94785c", "#c4a67c", "#e8d2a8", "#fff4d8"),
  disc: ramp("#7a6050", "#b09270", "#d8c09a", "#f2e4c4", "#fffaea"), beak: ramp("#1a1a24", "#383a48", "#666876", "#a6a4a6"),
};
const { boxes, add, pair, bar, bars } = sculpt();
/** 털: 등은 짙고 배는 옅다. 결이 짧게 그어진다. */
const fur = (lift = 0): Paint => (t) => {
  const s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 90), g = hash(Math.floor(s / 2), Math.floor(t.y * 1.1 + (s % 2) * 0.5), t.nx * 3 + t.nz), p = on(t);
  return pick(C.fur, 0.42 + lift + 0.15 * t.ny - 0.05 * t.nz + (g > 0.84 ? 0.15 : g < 0.14 ? -0.13 : 0) + (p.n === 1 ? 0 : 0.12 * (p.v / p.h - 0.5)));
};
/** 깃털: 줄마다 어긋나게 겹치고, 한 장마다 가운데 심이 짙고 끝이 밝다. */
const plume = (lift = 0): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v / 1.35), u = (p.u + (row & 1) * 0.85) % 1.7, v = (p.v % 1.35) / 1.35, tip = v < 0.3 + Math.abs(u - 0.85) * 0.25;
  return pick(C.feather, 0.46 + lift + 0.14 * t.ny + (p.n === 1 ? 0 : tip ? 0.2 : Math.abs(u - 0.85) < 0.18 ? -0.2 : 0));
};
// 몸통: 떡 벌어진 앞몸과 낮은 엉덩이
add("body", [-7.4, 12, -10], [7.4, 26, 2], fur());
add("body", [-6.6, 24.6, -9], [6.6, 28, 0], fur(0.06));
add("body", [-6.4, 11.6, 1], [6.4, 24.4, 9], fur(-0.02));
add("body", [-6.8, 11, 8], [6.8, 23, 15.4], fur(0.02));
add("body", [-3, 18, 15], [3, 21.4, 17.4], fur(0.08));
for (let i = 0; i < 5; i++) bar("body", [0, 26.8 - i * 0.7, -6 + i * 4], [0, 28.4 - i * 0.9, -2.6 + i * 4], 4 - i * 0.3, 1.4, fur(-0.1));
// 앞몸을 덮은 깃털 목도리
add("body", [-7.8, 14, -12.4], [7.8, 27.4, -6], plume());
add("body", [-6.2, 11.4, -12.8], [6.2, 15, -7.4], plume(0.12));
for (const [y, x, l] of [[25.4, 6, 6], [22.4, 7.2, 7], [19.2, 7.4, 6.4], [16.2, 7, 5.4]] as const) bars("body", [x, y, -10.6], [x + 1.6, y - 1.6, -10.6 + l], 1.6, 3, plume(y > 22 ? -0.06 : 0.04));
for (const [x, y] of [[0, 15], [3, 15.6], [-3, 15.6], [1.6, 12.8], [-1.6, 12.8]] as const) bar("body", [x, y + 2, -12.4], [x * 0.8, y - 2.4, -13.4], 2.6, 1.2, plume(0.2));
// 머리: 얼굴판이 둥근 큰 올빼미 머리
add("head", [-6.2, 20, -17.4], [6.2, 31, -9], plume(-0.04));
add("head", [-5, 30.8, -16.4], [5, 32.6, -10], plume(-0.1));
const ink = { K: hex("#120c12"), D: hex("#5a3c34"), O: hex("#e06a18"), Y: hex("#ffb82c"), y: hex("#ffe884"), P: hex("#100a10"), W: hex("#ffffff"), r: hex("#a8845c") };
const EYE = ["....KKKKKK....", "..KKOOOOOOKK..", ".KOOYYYYYYOOK.", ".KOYYPPPPYYOK.", "KOYYPPWWPPYYOK", "KOYYPPWWPPYYOK", "KOyYPPPPPPYyOK", "KOyyPPPPPPyyOK", ".KOyyPPPPyyOK.", ".KOOyyyyyyOOK.", "..KKOOOOOOKK..", "....KKKKKK...."];
const rim = Array.from({ length: 40 }, (_, y) => Array.from({ length: 48 }, (_, x) => { const d = Math.hypot((Math.abs(x - 23.5) - 10.5) / 13, (y - 18) / 17); return d > 0.92 && d < 1.06 ? "D" : d > 0.7 && d <= 0.92 && (x * 5 + y * 3) % 7 === 0 ? "r" : "."; }).join(""));
const at = boxes.length, dish: Paint = (t) => pick(C.disc, 0.7 + 0.1 * t.ny - Math.abs(t.x) * 0.02);
add("head", [-6, 20.6, -18.4], [6, 30.6, -17], visage(6, 30.6, dish, ink, [[rim, 0, 0], [EYE, 5, 12], [EYE, 29, 12, true]]));
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, 23, -10], { half: 6, top: 30.6, skin: dish, ink, eyes: [[EYE, 5, 12], [EYE, 29, 12, true]], open: "OYyWP", bare: true });
// 성난 눈썹깃이 가운데로 모이고, 귀깃이 뒤로 선다
pair("head", [0.4, 27.4, -19.3], [6.6, 29, -18.2], plume(-0.18), [0, 0, 20], [0.4, 28, -18.8]);
bars("head", [3.4, 30, -16.6], [7.2, 34.4, -13.6], 1.5, 2.6, plume(-0.12));
bars("head", [6.8, 33.8, -14], [8.6, 37.4, -11.4], 1, 1.6, plume(-0.22));
// 부리: 위는 굽어 내려오고 아래는 턱을 따라 벌어진다
const beak: Paint = (t) => pick(C.beak, 0.4 + 0.3 * t.ny + 0.2 * t.fy);
bar("head", [0, 25.6, -18], [0, 24.4, -21], 3, 3.2, beak);
bar("head", [0, 24.6, -20.6], [0, 21.8, -22.4], 2, 2, beak);
bar("head", [0, 22.4, -22.2], [0, 20.6, -22.2], 1.1, 1.1, beak);
add("jaw", [-1.2, 21.4, -21], [1.2, 22.8, -16.8], (t) => (t.ny > 0.5 ? hex("#9c3a44") : beak(t)));
// 앞다리: 굵은 기둥. 어깨에서 팔꿈치까지 깃털이 덮었다
pair("foreR", [3.2, 11, -10.6], [9, 23.4, -3.6], plume(-0.08));
pair("foreR", [3.6, 3, -9.8], [8.4, 12, -4.6], fur(-0.04));
pair("foreR", [3.1, 0, -11], [8.9, 3.6, -4.4], fur(-0.1));
pair("hindR", [2.6, 8.4, 5.4], [8.2, 19.4, 14.4], fur());
pair("hindR", [3, 2.6, 7.6], [7.4, 9.6, 13.4], fur(-0.06));
pair("hindR", [2.6, 0, 5.8], [7.8, 3.2, 13], fur(-0.1));
const claw: Paint = (t) => pick(C.beak, 0.2 + 0.7 * t.fz);
for (const d of [-2.1, -0.7, 0.7, 2.1]) {
  pair("foreR", [6 + d - 0.42, 0.4, -13.4], [6 + d + 0.42, 1.7, -10.6], claw, [-12, 0, 0]);
  if (Math.abs(d) < 2) pair("hindR", [5.2 + d * 1.5 - 0.45, 0, 4], [5.2 + d * 1.5 + 0.45, 1.3, 6.2], claw);
}
// 왼쪽 앞발목의 쇠고랑과 끊어진 사슬
add("foreL", [-8.9, 3.6, -10.4], [-3.1, 5.4, -4.2], steel({ ramp: R.steel, lift: -0.16, rivet: true }));
for (const [y, z] of [[3.2, -3.6], [1.8, -2.8], [0.5, -1.8]] as const) add("foreL", [-6.7, y, z - 0.4], [-5.5, y + 1.4, z + 0.5], steel({ lift: -0.14 }));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 8] }, { name: "body", parent: "tumble", pivot: [0, 16, 9] },
  { name: "head", parent: "body", pivot: [0, 23, -10] }, { name: "jaw", parent: "head", pivot: [0, 22.4, -16.6] },
  { name: "foreR", parent: "body", pivot: [6, 20, -7] }, { name: "foreL", parent: "body", pivot: [-6, 20, -7] }, { name: "hindR", parent: "tumble", pivot: [5.2, 16, 10] }, { name: "hindL", parent: "tumble", pivot: [-5.2, 16, 10] }, ...moods,
];
type P = Pose[1];
const still: P = { ...legs(0, 0, 0, 0), body: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0] };
const idle = poses("idle", 3, "loop", [
  [0, still], [0.7, { ...still, head: [0, 0, 24] }], [1.3, { ...still, head: [0, 0, 24] }], [1.6, { ...still, head: [-6, 26, 0], body: [-2, 0, 0] }], [2.3, { ...still, head: [-6, -26, 0], body: [-2, 0, 0] }], [3, still],
]);
const gait = (name: string, len: number, a: number, dip: number): AnimDef => poses(name, len, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => {
  const s = [1, 0, -1, 0, 1][i] * a;
  return [k * len, { ...legs(s, -s, -s, s), body: [0, 0, s * 0.16], head: [-6 + (i % 2) * 4, 0, -s * 0.16], jaw: [0, 0, 0] }] as Pose;
}), { tumble: [[0, 0, -dip, 0], [len * 0.25, 0, 0, 0], [len * 0.5, 0, -dip, 0], [len * 0.75, 0, 0, 0], [len, 0, -dip, 0]] });
const run = poses("run", 0.52, "loop", [
  [0, { ...legs(46, 34, -40, -30), body: [7, 0, 0], head: [-8, 0, 0], jaw: [-10, 0, 0] }],
  [0.26, { ...legs(-36, -46, 36, 46), body: [-8, 0, 0], head: [8, 0, 0], jaw: [-10, 0, 0] }],
  [0.52, { ...legs(46, 34, -40, -30), body: [7, 0, 0], head: [-8, 0, 0], jaw: [-10, 0, 0] }],
], { tumble: [[0, 0, 1.6, 0], [0.13, 0, -0.8, 0], [0.26, 0, 1, 0], [0.39, 0, -0.8, 0], [0.52, 0, 1.6, 0]] });
const air = (name: string, a: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...legs(a, a - 8, -a, 8 - a), body: [a * 0.2, 0, 0], head: [-a * 0.2, 0, 0], jaw: [0, 0, 0] }]));
/** 어깨를 낮추고 고개를 갸웃거리며 노려본다. */
const GUARD: P = { ...legs(-8, 10, 6, -6), body: [-8, 0, 0], head: [2, 0, 0], jaw: [-8, 0, 0] };
const guard = poses("guard", 1.4, "loop", [0, 0.7, 1.4].map((t, i) => [t, { ...GUARD, head: [2 + (i % 2) * 3, 0, i % 2 ? 12 : -12], jaw: [-8 - (i % 2) * 6, 0, 0] }]));
/** 뒷발로 일어선 자세. 몸을 a도 세우고 뒷다리는 그만큼 되돌려 딛는다. */
const stand = (a: number, fr: number, fl: number, yaw: number, head: number, jaw: number): P => ({ ...legs(fr, fl, 4, -4), body: [a, yaw, 0], head: [head, -yaw * 0.7, 0], jaw: [jaw, 0, 0] });
const [b1, b2, b3, b4] = STATS.owlbear.blows, T = (b: { len: number; hit: number }): [number, number] => [b.len / TICK_HZ, b.hit / TICK_HZ];
const swat = (name: string, b: { len: number; hit: number }, s: 1 | -1, from: P) => {
  const [L, H] = T(b), one = (a: number, up: number, off: number, yaw: number, head: number, jaw: number) => stand(a, s > 0 ? up : off, s > 0 ? off : up, yaw * s, head, jaw);
  return poses(name, L, "hold", [
    [0, from],
    [H * 0.55, one(44, 120, 40, -22, -26, -12)],
    [H * 0.85, one(48, 134, 44, -28, -28, -16)],
    [H, one(26, 48, 30, 24, -14, -26)],
    [H + 0.1, one(18, 14, 26, 34, -10, -22)],
    [L, name === "attack1" ? one(30, 50, 60, 10, -18, -10) : GUARD],
  ]);
};
const first = swat("attack1", b1, 1, GUARD), second = swat("attack2", b2, -1, stand(30, 50, 60, 10, -18, -10));
const [L3, H3] = T(b3), U3 = H3 - b3.leap!.air / TICK_HZ;
const pounce = poses("attack3", L3, "hold", [
  [0, GUARD],
  [U3 * 0.6, { ...legs(26, 30, 20, 16), body: [-20, 0, 0], head: [18, 0, 0], jaw: [-6, 0, 0] }],
  [U3, { ...legs(30, 34, 28, 24), body: [-22, 0, 0], head: [20, 0, 0], jaw: [-20, 0, 0] }],
  [(U3 + H3) / 2, { ...legs(96, 88, -46, -40), body: [26, 0, 0], head: [-14, 0, 0], jaw: [-34, 0, 0] }],
  [H3, { ...legs(26, 18, -20, -14), body: [-12, 0, 0], head: [-26, 0, 0], jaw: [0, 0, 0] }],
  [H3 + 0.14, { ...legs(18, 10, -10, -4), body: [-14, 0, 0], head: [-34, 0, 0], jaw: [-20, 0, 0] }],
  [H3 + 0.26, { ...legs(16, 10, -8, -4), body: [-14, 0, 0], head: [-10, 0, 0], jaw: [-6, 0, 0] }],
  [L3, GUARD],
], { tumble: [[0, 0, 0, 0], [U3, 0, -3.4, 3], [(U3 + H3) / 2, 0, 3, 0], [H3, 0, -1.6, -2], [L3, 0, 0, 0]] });
const [L4, H4] = T(b4);
const screech = poses("attack4", L4, "hold", [
  [0, GUARD], [H4 * 0.6, { ...legs(6, 6, 4, 4), body: [-12, 0, 0], head: [18, 0, 0], jaw: [0, 0, 0] }], [H4, stand(46, 84, 84, 0, -20, -44)],
  [H4 + 0.2, stand(48, 100, 96, 8, -16, -50)], [H4 + 0.4, stand(48, 96, 100, -8, -16, -46)], [H4 + 0.7, stand(46, 84, 84, 0, -20, -40)], [L4, GUARD],
]);
const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.07, { ...legs(-16, -8, 12, 8), body: [8, 8, 4], head: [20, 14, 0], jaw: [-26, 0, 0] }], [0.33, still]]);
const down = poses("down", 0.47, "hold", [
  [0, { ...still, tumble: [0, 0, 0] }], [0.3, { ...legs(30, 14, -26, -10), body: [0, 0, 0], tumble: [0, 0, 76], head: [16, 0, -10], jaw: [-22, 0, 0] }], [0.47, { ...legs(22, 4, -20, -4), body: [0, 0, 0], tumble: [0, 0, 88], head: [8, 0, -14], jaw: [-12, 0, 0] }],
], { tumble: [[0, 0, 0, 0], [0.3, 0, -4, 0], [0.47, 0, -6, 0]] });
export const owlbear: ModelDef = grow({ name: "owlbear", bones, boxes, anims: [idle, gait("walk", 0.9, 22, 0.7), run, air("jump", 36), air("fall", 16), guard, gait("stalk", 0.8, 24, 1.2), first, second, pounce, screech, hurt, down].map(flex(bones)), density: 3 }, 1.18);
