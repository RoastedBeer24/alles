// 늑대. 어깨 높이 17픽셀, 코끝에서 꼬리까지 45픽셀쯤. 겹겹이 누운 목갈기와 낮게 늘어뜨린 꼬리가 윤곽을 정한다.
// 네 발로 걷는 몸이라 동작을 따로 적는다. 동작 이름은 다른 캐릭터와 같다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { hash, hex, on, pick, ramp, sculpt, setDensity, type Paint, visage } from "./kit";
import { type Pose, poses } from "./moves";
import { scowls } from "./scowl";
import type { AnimDef, BoneDef, ModelDef } from "./types";

const C = {
  back: ramp("#161827", "#262a40", "#3a4160", "#566084", "#8490b2"), mid: ramp("#3a3f58", "#5a627e", "#828ca6", "#aab4c6", "#d4dce4"), pale: ramp("#77748a", "#a6a3b2", "#d2cfd6", "#f0edec", "#ffffff"),
};
const { boxes, add, pair, bar, bars } = sculpt();
/** 털: 등은 짙푸르고 배는 희다. 두 색이 만나는 자리는 톱니로 엇갈리고, 누운 털의 결이 짧게 그어진다. */
const fur = (hi: number, lo: number, lift = 0): Paint => (t) => {
  const s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 90), tooth = Math.abs((s % 6) - 3) * 0.45, y = t.y - tooth;
  const r = t.ny > 0.6 && t.y > hi - 2 ? C.back : y > hi ? C.back : y > lo ? C.mid : C.pale, p = on(t);
  const grain = hash(Math.floor(s / 2), Math.floor(t.y * 1.2 + (s % 2) * 0.5), t.nx * 3 + t.nz);
  return pick(r, 0.56 + lift + 0.15 * t.ny - 0.05 * t.nz + (grain > 0.86 ? (r === C.pale ? 0.1 : 0.2) : grain < 0.12 ? (r === C.pale ? -0.07 : -0.17) : 0) + (p.n === 1 ? 0 : 0.12 * (p.v / p.h - 0.5)));
};
const tone = (r: typeof C.back, a = 0.35, b = 0.8): Paint => (t) => pick(r, a + (b - a) * t.fz + 0.1 * t.ny);
// 몸통: 두툼한 가슴에서 잘록한 허리로
add("body", [-4.4, 8, -8.8], [4.4, 17, 0], fur(14.6, 10.4));
add("body", [-3.6, 9.4, -0.4], [3.6, 16.4, 6], fur(14, 10.8));
add("body", [-3.9, 9.2, 5.6], [3.9, 16.2, 10.6], fur(14, 10.4));
// 등줄기를 따라 선 털
for (let i = 0; i < 7; i++) bar("body", [0, 16.2 - i * 0.12, -7 + i * 2.4], [0, 18.6 - i * 0.28, -4.6 + i * 2.5], 2.6 - i * 0.16, 1.1, tone(C.back, 0.25, 0.7));
for (let i = 0; i < 4; i++) bars("body", [2, 16, -6 + i * 3.4], [3.4, 17.2 - i * 0.2, -3.6 + i * 3.4], 1.4, 0.9, tone(C.back, 0.25, 0.6));
// 목갈기: 겹겹이 뒤로 누운 뾰족한 털
add("body", [-5, 9.2, -11.2], [5, 18.6, -5.4], fur(15.8, 12.4));
for (const [y, x, l] of [[17.2, 3.4, 5], [15.2, 4.7, 5.4], [13, 4.8, 5], [10.9, 4.5, 4.2]]) {
  bars("body", [x, y, -9.6], [x + 1.4, y - 0.7, -9.6 + l], 1.4, 2.2, tone(y > 15 ? C.back : y > 12 ? C.mid : C.pale));
  bars("body", [x, y - 1, -7], [x + 1.1, y - 2, -7 + l], 1.2, 1.9, tone(y > 16 ? C.back : y > 13 ? C.mid : C.pale));
}
// 가슴의 흰 털
for (const [x, y] of [[0, 11.4], [1.9, 12.4], [-1.9, 12.4], [0.9, 9.8], [-0.9, 9.8]]) bar("body", [x, y + 1.6, -10.8], [x * 0.7, y - 2, -11.8], 2, 1.2, tone(C.pale, 0.9, 0.55));
// 목과 머리
add("head", [-3.5, 12.6, -13], [3.5, 19.2, -8], fur(16.8, 14));
const ink = { K: hex("#0e0f1c"), Y: hex("#ffb21e"), y: hex("#fff08a"), P: hex("#241008"), W: hex("#ffffff"), w: C.pale[3], b: C.back[1] };
// 화면 왼쪽 눈: 치켜 올라간 호박빛 눈과 그 위의 흰 눈썹 점
const EYE = ["..www....", ".wwwww...", "KKK......", "KKKKKK...", ".KYYYKKK.", ".KYWWPPKK", "..KYWPPYK", "..KyyPPyK", "...KKKKK."];
const at = boxes.length, skull = visage(3.9, 21, fur(18, 16.2), ink, [[EYE, 0, 5], [EYE, 22, 5, true]]);
add("head", [-3.9, 15, -16], [3.9, 21, -10], skull);
setDensity(boxes, at, 4);
const moods = scowls(boxes, boxes.slice(at), [0, 15.5, -9], { half: 3.9, top: 21, skin: fur(18, 16.2), ink, eyes: [[EYE, 0, 5], [EYE, 22, 5, true]], open: "YyWP", bare: true });
add("head", [-3.1, 20.8, -15], [3.1, 21.7, -10.2], fur(10, 5));
add("head", [-1, 18.6, -16.5], [1, 21.2, -15.8], fur(10, 5, -0.05));
pair("head", [1, 19.5, -16.6], [3.6, 20.2, -15.8], fur(10, 5), [0, 0, 14]);
// 볼의 털
for (const [y, l] of [[17.6, 3.2], [16.2, 3.8], [14.9, 3]]) bars("head", [3.3, y, -14.4], [5, y - 0.9, -14.4 + l], 1.2, 1.5, tone(y > 17 ? C.mid : C.pale));
// 주둥이
const muzzle: Paint = (t) => { const p = on(t); if (Math.abs(t.nx) > 0.5 && p.low < 0.36) return ink.K; if (t.ny > 0.5) return pick(Math.abs(t.x) < 0.9 ? C.back : C.mid, 0.6); return pick(C.pale, 0.66 + 0.1 * t.ny + 0.1 * (p.v / p.h - 0.5)); };
add("head", [-1.9, 15.9, -19], [1.9, 18.2, -15.4], muzzle);
add("head", [-1.75, 15.9, -21.2], [1.75, 18.1, -18.8], muzzle);
add("head", [-1, 17.1, -21.9], [1, 18.5, -20.8], (t) => (t.ny > 0.5 && t.fx < 0.5 ? hex("#5c6078") : ink.K));
pair("head", [1.05, 14.9, -20.9], [1.6, 16.1, -20.3], () => C.pale[4]);
for (const z of [-19.6, -18.4, -17.2]) pair("head", [1.35, 15.4, z], [1.75, 16.1, z + 0.55], () => C.pale[3]);
add("jaw", [-1.55, 14.5, -20.3], [1.55, 15.7, -14.5], (t) => (t.ny > 0.5 ? (Math.abs(t.x) < 0.9 ? hex("#d8606a") : hex("#6a1c2c")) : pick(C.pale, 0.55 + 0.1 * t.ny)));
pair("jaw", [0.95, 15.5, -20.1], [1.4, 16.4, -19.6], () => C.pale[4]);
add("jaw", [-1.2, 13.6, -16.6], [1.2, 14.7, -13.6], fur(30, 20));
// 귀: 안쪽이 붉고 끝이 뾰족하다
const tilt: [number, number, number] = [0, 0, -12], root: [number, number, number] = [2.4, 20.6, -11.6];
pair("head", [0.6, 20.4, -12.5], [4.3, 22.4, -10.7], fur(10, 5), tilt, root);
pair("head", [0.95, 22.3, -12.4], [3.85, 24, -10.9], fur(10, 5, 0.04), tilt, root);
pair("head", [1.35, 23.9, -12.3], [3.3, 25.3, -11.1], fur(10, 5, 0.08), tilt, root);
pair("head", [1.8, 25.2, -12.1], [2.7, 26.3, -11.3], fur(10, 5, 0.12), tilt, root);
const rose: Paint = (t) => pick(ramp("#5c3448", "#a4626c", "#dc9a94"), 0.2 + t.fy * 0.6);
pair("head", [1.3, 20.8, -12.8], [3.6, 22.5, -12.4], rose, tilt, root);
pair("head", [1.7, 22.4, -12.7], [3.1, 24.2, -12.3], rose, tilt, root);
// 꼬리: 가운데가 부푼 붓 모양
add("tail", [-1.3, 13.7, 9.4], [1.3, 16.3, 13], fur(14.6, 5));
add("tail", [-2, 13.1, 12.4], [2, 17, 17.6], fur(15, 14));
add("tail", [-2.3, 12.7, 16.8], [2.3, 17.2, 21], fur(15.2, 13.8));
add("tail", [-1.6, 13.4, 20.6], [1.6, 16.6, 23.4], fur(5, 3));
add("tail", [-0.8, 14.2, 23], [0.8, 15.9, 25.2], tone(C.back, 0.4, 0.15));
bars("tail", [1.7, 15.4, 13], [3, 15.8, 16.4], 1, 1.8, tone(C.mid));
bars("tail", [2, 14.6, 16.6], [3.2, 14.6, 20.2], 1, 1.8, tone(C.mid));
// 다리: 위는 굵고 아래는 곧다. 발에는 발톱
const leg = fur(9.6, 6.2), paw: Paint = (t) => pick(C.pale, 0.62 + 0.14 * t.ny);
const claws = (bone: string, x: number, z: number) => { for (const d of [-0.95, 0, 0.95]) { pair(bone, [x + d - 0.42, 0, z - 0.9], [x + d + 0.42, 1.2, z + 0.2], paw); pair(bone, [x + d - 0.2, 0, z - 1.4], [x + d + 0.2, 0.5, z - 0.8], () => ink.K); } };
pair("foreR", [1.3, 7, -8.6], [4.7, 13, -4.2], fur(12.6, 9));
pair("foreR", [1.6, 1, -7.9], [4.1, 7.6, -5.4], leg);
bars("foreR", [3, 7.6, -5], [3, 5.8, -3.6], 1.4, 1.2, tone(C.mid));
pair("foreR", [1.4, 0, -8.8], [4.4, 1.6, -5.2], paw); claws("foreR", 2.9, -8.6);
pair("hindR", [1.2, 6.2, 4.4], [4.7, 13.6, 10.4], fur(12.8, 8.4));
pair("hindR", [1.5, 4, 7.4], [4.2, 7, 10.8], leg);
pair("hindR", [1.7, 1, 8], [4, 5, 10.2], leg);
bars("hindR", [2.9, 7.4, 10], [2.9, 5.6, 11.8], 1.4, 1.2, tone(C.mid));
pair("hindR", [1.4, 0, 6.6], [4.3, 1.6, 10.2], paw); claws("hindR", 2.85, 6.8);

const bones: BoneDef[] = [
  ...moods,
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 11, 0] },
  { name: "body", parent: "tumble", pivot: [0, 11, 4] },
  { name: "head", parent: "body", pivot: [0, 15.5, -9] },
  { name: "jaw", parent: "head", pivot: [0, 15.8, -14.5] },
  { name: "tail", parent: "body", pivot: [0, 15, 10], rot: [42, 0, 0] },
  { name: "foreR", parent: "body", pivot: [2.8, 10.5, -6.5] },
  { name: "foreL", parent: "body", pivot: [-2.8, 10.5, -6.5] },
  { name: "hindR", parent: "tumble", pivot: [2.6, 10.5, 7.5] },
  { name: "hindL", parent: "tumble", pivot: [-2.6, 10.5, 7.5] },
];

export const legs = (fr: number, fl: number, hr: number, hl: number) => ({ foreR: [fr, 0, 0], foreL: [fl, 0, 0], hindR: [hr, 0, 0], hindL: [hl, 0, 0] }) as Record<string, [number, number, number]>;
const idle = poses("idle", 2.4, "loop", [0, 1.2, 2.4].map((t, i) => [t, { ...legs(0, 0, 0, 0), body: [0, 0, 0], head: [i % 2 ? -3 : 0, 0, 0], jaw: [0, 0, 0], tail: [0, i % 2 ? 9 : -9, 0] }]));
// 걷기는 대각선으로 두 발씩, 달리기는 앞발과 뒷발이 번갈아 몸을 접었다 편다
const walk = poses("walk", 0.7, "loop", [0, 0.175, 0.35, 0.525, 0.7].map((t, i) => {
  const s = [1, 0, -1, 0, 1][i] * 27;
  return [t, { ...legs(s, -s, -s, s), body: [0, 0, 0], head: [-5 + (i % 2) * 3, 0, 0], jaw: [0, 0, 0], tail: [-6, s * 0.3, 0] }];
}), { tumble: [[0, 0, -0.5, 0], [0.175, 0, 0.2, 0], [0.35, 0, -0.5, 0], [0.525, 0, 0.2, 0], [0.7, 0, -0.5, 0]] });
const run = poses("run", 0.42, "loop", [
  [0, { ...legs(52, 40, -46, -36), body: [5, 0, 0], head: [-10, 0, 0], jaw: [-8, 0, 0], tail: [-34, 0, 0] }],
  [0.21, { ...legs(-42, -52, 40, 52), body: [-9, 0, 0], head: [6, 0, 0], jaw: [-8, 0, 0], tail: [-48, 0, 0] }],
  [0.42, { ...legs(52, 40, -46, -36), body: [5, 0, 0], head: [-10, 0, 0], jaw: [-8, 0, 0], tail: [-34, 0, 0] }],
], { tumble: [[0, 0, 1.2, 0], [0.105, 0, -0.6, 0], [0.21, 0, 0.8, 0], [0.315, 0, -0.6, 0], [0.42, 0, 1.2, 0]] });
const air = (name: string, a: number): AnimDef => poses(name, 0.2, "hold", [0, 0.2].map((t) => [t, { ...legs(a, a - 8, -a, 8 - a), body: [a * 0.2, 0, 0], head: [-a * 0.2, 0, 0], jaw: [0, 0, 0], tail: [-30, 0, 0] }]));
/** 머리를 낮추고 이를 드러낸다. */
const guard = poses("guard", 1, "loop", [0, 0.5, 1].map((t, i) => [t, { ...legs(-10, 12, 8, -8), body: [-7, 0, 0], head: [-6 + (i % 2) * 4, 0, 0], jaw: [-14 - (i % 2) * 5, 0, 0], tail: [-14, i % 2 ? 6 : -6, 0] }]), { tumble: [[0, 0, -1, 0], [0.5, 0, -1.6, 0], [1, 0, -1, 0]] });
const GUARD = { ...legs(-10, 12, 8, -8), body: [-7, 0, 0], head: [-6, 0, 0], jaw: [-14, 0, 0], tail: [-14, 0, 0] } as Record<string, [number, number, number]>;
const [b1, b2, b3] = STATS.wolf.blows, L = b1.len / TICK_HZ, H = b1.hit / TICK_HZ, S = H - b1.leap!.air / TICK_HZ;
const bite = poses("attack1", L, "hold", [
  [0, GUARD],
  // 엉덩이를 치켜들고 앞몸을 바닥에 붙여 웅크린다. 꼬리가 바짝 선다
  [S * 0.6, { ...legs(34, 38, 30, 26), body: [-20, 0, 0], head: [16, 0, 0], jaw: [-20, 0, 0], tail: [-40, 0, 0] }],
  [S * 0.75, { ...legs(36, 40, 32, 28), body: [-22, 3, 0], head: [18, -3, 0], jaw: [-24, 0, 0], tail: [-44, 8, 0] }],
  [S * 0.9, { ...legs(36, 40, 32, 28), body: [-22, -3, 0], head: [18, 3, 0], jaw: [-24, 0, 0], tail: [-44, -8, 0] }],
  [S, { ...legs(30, 34, 40, 36), body: [-18, 0, 0], head: [14, 0, 0], jaw: [-12, 0, 0], tail: [-30, 0, 0] }],
  // 몸을 길게 뻗어 뛰어들며 입을 벌리고
  [(S + H) / 2, { ...legs(68, 60, -54, -48), body: [15, 0, 0], head: [0, 0, 0], jaw: [-46, 0, 0], tail: [-46, 0, 0] }],
  [H - 0.02, { ...legs(50, 42, -44, -38), body: [2, 0, 0], head: [-10, 0, 0], jaw: [-40, 0, 0], tail: [-40, 0, 0] }],
  // 다물며 고개를 턴다
  [H + 0.05, { ...legs(16, 8, -14, -20), body: [-9, 0, 0], head: [-10, 28, 16], jaw: [0, 0, 0], tail: [-26, 0, 0] }],
  [H + 0.15, { ...legs(8, 0, -4, -8), body: [-9, 0, 0], head: [-8, -28, -16], jaw: [0, 0, 0], tail: [-18, 0, 0] }],
  // 앞발로 버티며 미끄러지고, 몸을 부르르 턴 뒤 자세를 잡는다
  [H + 0.32, { ...legs(44, 38, 20, 26), body: [-13, 0, 4], head: [4, 14, 0], jaw: [-10, 0, 0], tail: [-34, 16, 0] }],
  [H + 0.5, { ...legs(10, 6, 0, 4), body: [-3, 0, 9], head: [2, 0, -14], jaw: [-4, 0, 0], tail: [-10, -24, 0] }],
  [H + 0.6, { ...legs(6, 10, 4, 0), body: [-3, 0, -9], head: [2, 0, 14], jaw: [-4, 0, 0], tail: [-10, 24, 0] }],
  [H + 0.7, { ...legs(4, 6, 2, 0), body: [-3, 0, 6], head: [0, 0, -8], jaw: [-4, 0, 0], tail: [-10, -12, 0] }],
  [L, GUARD],
], { tumble: [[0, 0, -1, 0], [S * 0.7, 0, -3.8, 2.5], [S, 0, -3.4, 2.5], [(S + H) / 2, 0, 5.4, -2], [H, 0, 1.6, -2], [H + 0.08, 0, -0.8, 0], [H + 0.32, 0, -1.8, 1], [L, 0, -1, 0]] });
const L2 = b2.len / TICK_HZ, H2 = b2.hit / TICK_HZ;
/** 할퀴기: 앞몸을 들어 올렸다가 앞발로 내리긋는다. */
const claw = poses("attack2", L2, "hold", [
  [0, GUARD],
  [H2 * 0.6, { ...legs(70, 30, 12, 6), body: [20, -8, 0], head: [-14, 8, 0], jaw: [-20, 0, 0], tail: [-6, 0, 0] }],
  [H2 * 0.85, { ...legs(96, 34, 14, 8), body: [25, -10, 0], head: [-16, 10, 0], jaw: [-26, 0, 0], tail: [-2, 0, 0] }],
  [H2, { ...legs(30, 20, 6, 0), body: [-8, 12, -6], head: [4, -10, 0], jaw: [-22, 0, 0], tail: [-20, 0, 0] }],
  [H2 + 0.12, { ...legs(-16, 16, 4, -4), body: [-14, 16, -8], head: [8, -14, 0], jaw: [-12, 0, 0], tail: [-20, 0, 0] }],
  [L2, GUARD],
], { tumble: [[0, 0, -1, 0], [H2 * 0.8, 0, 0.6, 1], [H2, 0, -1.6, -2], [L2, 0, -1, 0]] });
const L3 = b3.len / TICK_HZ, H3 = b3.hit / TICK_HZ;
/** 울음: 고개를 숙였다가 하늘로 젖히고 길게 운다. */
const howl = poses("attack3", L3, "hold", [
  [0, GUARD],
  [H3 * 0.6, { ...legs(6, 6, 4, 4), body: [-10, 0, 0], head: [-24, 0, 0], jaw: [0, 0, 0], tail: [4, 0, 0] }],
  [H3, { ...legs(-10, -10, 6, 6), body: [9, 0, 0], head: [56, 0, 0], jaw: [-20, 0, 0], tail: [0, 0, 0] }],
  [H3 + 0.35, { ...legs(-10, -10, 6, 6), body: [11, 0, 0], head: [62, 5, 0], jaw: [-26, 0, 0], tail: [0, 5, 0] }],
  [H3 + 0.75, { ...legs(-10, -10, 6, 6), body: [10, 0, 0], head: [58, -5, 0], jaw: [-16, 0, 0], tail: [0, -5, 0] }],
  [L3, GUARD],
], { tumble: [[0, 0, -1, 0], [H3, 0, 0, 0], [L3, 0, -1, 0]] });
/** 맴돌기: 머리를 낮추고 어깨를 들썩이며 살금살금 걷는다. */
const prowl = poses("stalk", 0.62, "loop", [0, 0.155, 0.31, 0.465, 0.62].map((t, i) => {
  const s = [1, 0, -1, 0, 1][i] * 30;
  return [t, { ...legs(s, -s, -s, s), body: [-8, 0, s * 0.14], head: [-4, 0, -s * 0.14], jaw: [-16, 0, 0], tail: [-8, s * 0.4, 0] }] as Pose;
}), { tumble: [[0, 0, -2, 0], [0.155, 0, -1.1, 0], [0.31, 0, -2, 0], [0.465, 0, -1.1, 0], [0.62, 0, -2, 0]] });
const hurt = poses("hurt", 0.33, "hold", [
  [0, { ...legs(0, 0, 0, 0), body: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0] }],
  [0.07, { ...legs(-24, -14, 20, 12), body: [10, 8, 6], head: [22, 18, 0], jaw: [-26, 0, 0] }],
  [0.33, { ...legs(0, 0, 0, 0), body: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0] }],
]);
const down = poses("down", 0.47, "hold", [
  [0, { ...legs(0, 0, 0, 0), tumble: [0, 0, 0], head: [0, 0, 0], jaw: [0, 0, 0], tail: [0, 0, 0] }],
  [0.3, { ...legs(30, 14, -26, -10), tumble: [0, 0, 78], head: [16, 0, -10], jaw: [-22, 0, 0], tail: [-20, 0, 0] }],
  [0.47, { ...legs(22, 4, -20, -4), tumble: [0, 0, 88], head: [8, 0, -14], jaw: [-12, 0, 0], tail: [-34, 0, 0] }],
], { tumble: [[0, 0, 0, 0], [0.3, 0, -5, 0], [0.47, 0, -6.3, 0]] });

export const wolf: ModelDef = { name: "wolf", bones, boxes, anims: [idle, walk, run, air("jump", 40), air("fall", 18), guard, prowl, bite, claw, howl, hurt, down], density: 3 };
