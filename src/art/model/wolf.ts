// 늑대. 어깨 높이 17픽셀, 코끝에서 꼬리까지 40픽셀쯤. 두툼한 목갈기와 낮게 늘어뜨린 꼬리가 윤곽을 정한다.
// 네 발로 걷는 몸이라 동작을 따로 적는다. 동작 이름은 다른 캐릭터와 같다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { type Pose, poses } from "./moves";
import type { AnimDef, BoneDef, BoxDef, ModelDef, RGBA, Texel } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mul = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 91.7 + b * 247.3 + c * 53.1) * 43758.5453;
  return s - Math.floor(s);
};
const facing = (t: Texel) => (t.ny > 0 ? 1.08 : t.ny < 0 ? 0.66 : t.nz > 0 ? 0.88 : t.nz < 0 ? 1 : 0.92);
const C = {
  back: hex("#4a4a58"), backLight: hex("#666674"), fur: hex("#85838a"), furLight: hex("#a5a2a2"), pale: hex("#cdc6b8"), paleDark: hex("#a89f92"),
  nose: hex("#1d181e"), eye: hex("#ffc23a"), pupil: hex("#22130c"), mouth: hex("#5e1f24"), tooth: hex("#f2ead2"), ear: hex("#8c6660"),
};

/** 등은 짙고 옆구리는 잿빛, 배는 희다. 경계는 앞뒤로 두 픽셀씩 묶여 들쭉날쭉하다. */
const fur = (dark: number, light: number) => (t: Texel): RGBA => {
  const z = Math.floor(t.z / 2), n = hash(Math.floor(t.x + t.nx), z), y = t.y + (hash(z, t.nx * 3 + t.nz) - 0.5) * 2.2;
  const c = t.ny > 0 && t.y > dark - 1.5 ? (n > 0.88 ? C.backLight : C.back) : y > dark ? C.back : y < light ? C.pale : hash(z, Math.floor(t.y / 2), 4) > 0.86 ? C.furLight : C.fur;
  return mul(c, facing(t));
};
const coat = fur(15, 9.5), ruff = fur(16.5, 11);
const skull = (t: Texel): RGBA => {
  const x = Math.abs(t.x), y = t.y - 15;
  if (t.nz < 0) {
    if (y > 2 && y < 4 && x > 1 && x < 3) return x < 2 && y < 3 ? C.pupil : C.eye;
    if (y > 4 && y < 5 && x > 0.8 && x < 3.4) return C.back;
    if (x < 1) return C.back;
  }
  return fur(18.6, 16)(t);
};
const snout = (t: Texel): RGBA => {
  if ((t.nz < 0 && t.fy > 0.45) || (t.ny > 0 && t.fz < 0.2)) return C.nose;
  if (t.ny > 0 && Math.abs(t.x) < 1) return C.back;
  if (t.ny === 0 && t.fy < 0.34) return Math.floor(t.z + 60) % 2 ? C.tooth : C.mouth;
  return mul(t.ny > 0 ? C.fur : C.pale, facing(t));
};
const jaw = (t: Texel): RGBA => (t.ny > 0 ? C.mouth : mul(C.paleDark, facing(t)));
const ear = (t: Texel): RGBA => (t.nz < 0 && t.fx > 0.25 && t.fx < 0.75 && t.fy < 0.7 ? C.ear : mul(C.back, facing(t)));
const leg = (t: Texel): RGBA => mul(t.y < 1.6 ? C.paleDark : t.y > 6 ? C.fur : C.pale, facing(t));
const tail = (t: Texel): RGBA => mul(t.fz > 0.75 ? C.back : t.ny > 0 ? C.back : C.fur, facing(t));

const bones: BoneDef[] = [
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
const side = (s: 1 | -1, b: Omit<BoxDef, "name">, name: string): BoxDef => ({ ...b, name: `${name}_${s > 0 ? "r" : "l"}`, bone: b.bone + (s > 0 ? "R" : "L"), from: [s > 0 ? b.from[0] : -b.to[0], b.from[1], b.from[2]], to: [s > 0 ? b.to[0] : -b.from[0], b.to[1], b.to[2]] });
const both = (name: string, b: Omit<BoxDef, "name">): BoxDef[] => [side(1, b, name), side(-1, b, name)];
const ears: BoxDef[] = [1, -1].map((s) => ({ name: `ear_${s}`, bone: "head", from: [s > 0 ? 1.2 : -3.6, 20.4, -11.6], to: [s > 0 ? 3.6 : -1.2, 24.4, -10.2], rot: [0, 0, -10 * s], pivot: [2.4 * s, 20.4, -11], paint: ear }));

const boxes: BoxDef[] = [
  { name: "chest", bone: "body", from: [-4.6, 7.6, -9], to: [4.6, 17.2, 1.5], paint: coat },
  { name: "loin", bone: "body", from: [-3.8, 8.8, 1], to: [3.8, 16.2, 10.5], paint: coat },
  { name: "ruff", bone: "body", from: [-5.2, 8.6, -11.5], to: [5.2, 18.8, -4.5], paint: ruff },
  { name: "neck", bone: "head", from: [-3.6, 12.2, -13], to: [3.6, 19.4, -8], paint: ruff },
  { name: "skull", bone: "head", from: [-3.8, 14.8, -16], to: [3.8, 21, -10], paint: skull },
  { name: "snout", bone: "head", from: [-2, 15.8, -21.5], to: [2, 18.4, -15.6], paint: snout },
  { name: "jaw", bone: "jaw", from: [-1.7, 14.5, -20.6], to: [1.7, 15.9, -14.5], paint: jaw },
  ...ears,
  { name: "tail_base", bone: "tail", from: [-1.6, 13.6, 9.5], to: [1.6, 16.6, 14.5], paint: tail },
  { name: "tail_end", bone: "tail", from: [-2.2, 13.1, 14], to: [2.2, 17.1, 22], paint: tail },
  ...both("fore", { bone: "fore", from: [1.5, 0, -8], to: [4.3, 11, -5], paint: leg }),
  ...both("fore_paw", { bone: "fore", from: [1.3, 0, -9.4], to: [4.5, 1.8, -5], inflate: 0.1, paint: leg }),
  ...both("thigh", { bone: "hind", from: [1.3, 5.5, 5], to: [4.5, 13, 10.4], paint: coat }),
  ...both("hind", { bone: "hind", from: [1.5, 0, 7.2], to: [4.2, 6.5, 9.9], paint: leg }),
  ...both("hind_paw", { bone: "hind", from: [1.3, 0, 5.8], to: [4.4, 1.8, 9.9], inflate: 0.1, paint: leg }),
];

const legs = (fr: number, fl: number, hr: number, hl: number) => ({ foreR: [fr, 0, 0], foreL: [fl, 0, 0], hindR: [hr, 0, 0], hindL: [hl, 0, 0] }) as Record<string, [number, number, number]>;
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

export const wolf: ModelDef = { name: "wolf", bones, boxes, anims: [idle, walk, run, air("jump", 40), air("fall", 18), guard, prowl, bite, claw, howl, hurt, down] };
