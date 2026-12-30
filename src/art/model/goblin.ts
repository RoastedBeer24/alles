// 크래그모 고블린: 근접병과 궁수. 키 24픽셀쯤으로 주인공의 어깨에 못 미친다. 큰 머리와 옆으로 뻗은 귀, 긴 코가 윤곽을 정한다.
// 근접병은 붉은 두건과 주워 온 어깨판, 궁수는 보랏빛 두건과 입을 가린 천으로 멀리서도 갈린다.
// 뼈 이름은 주인공과 같아서 걷기, 달리기 같은 동작을 함께 쓴다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { flesh, flex, hex, leather, mat, on, pick, R, ramp, sculpt, setDensity, silk, steel, straight, type Paint, visage } from "./kit";
import { baseMoves } from "./strides";
import { fightMoves, merged } from "./moves";
import { scowls } from "./scowl";
import type { BoneDef, ModelDef, V3 } from "./types";
const HIP = 7, N = 14, X = 4.7, G = HIP - 0.3;
const C = {
  skin: ramp("#3f4a24", "#6a7a2c", "#94a63a", "#b9c94e", "#dce67e"),
  ear: ramp("#7a4038", "#b8654e", "#e08e6a"),
  red: ramp("#4a1024", "#7e1c2c", "#b5333a", "#dc5a48", "#ff9a70"),
  hood: ramp("#231a3a", "#392b58", "#56447e", "#7a66a6", "#a896cc"),
  rag: ramp("#33262e", "#57424a", "#806560", "#a98a78", "#d0b496"),
  iron: ramp("#2a2c3a", "#4a4e60", "#737a8c", "#a2aab6", "#d2d8dc", "#fbfdfb"),
  wine: ramp("#260a1c", "#481430", "#742040", "#a03450", "#d86a6a"),
  night: ramp("#12141f", "#1f2535", "#343f54", "#52627a", "#8498aa"),
  moss: ramp("#1c2a2c", "#2c4640", "#466a56", "#6e9470", "#a8c69a"),
  bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"),
  wrap: ramp("#6a5a5c", "#978680", "#c2b3a2", "#e4d8c2", "#fbf4e2"),
};
const skin = flesh(C.skin), gold = mat(R.gold, { edge: 0.24, grain: 0 });
const ink = { K: hex("#1c1524"), Y: hex("#ffb52e"), y: hex("#ffe36e"), P: hex("#3a1016"), W: hex("#ffffff"), B: hex("#4c5a24"), m: hex("#3a2020"), L: hex("#7c2436"), t: hex("#fff4d8"), s: hex("#7f9032"), o: hex("#d98a58") };
const EYE = [
  "BBBB.........",
  ".BBBBBB......",
  "KK..BBBBBB...",
  "KKKKK..BBBBB.",
  ".KKKKKKK..BB.",
  ".KYYYYKKKKK..",
  ".KYWWPPYYKKK.",
  ".KYWWPPYYYYKK",
  "..KYYPPYYYYK.",
  "..KyyPPyyyyK.",
  "..KyyPPyyyK..",
  "...KKyyyKK...",
  ".....sss.....",
];
const GRIN = [
  "m......................m",
  "mm....................mm",
  ".mmtmmmmmmmmmmmmmmmmtmm.",
  "..mttttttttttttttttttm..",
  "...mttLttttttttttLttm...",
  "....mmmmmmmmmmmmmmmm....",
];
function make(name: string, as: "blade" | "bow" | "staff", vet = false): ModelDef {
  const archer = as === "bow", shaman = as === "staff";
  const { boxes, add, pair, bar, bars } = sculpt();
  // 노련한 자는 물들인 천부터 짙고, 주워 온 쇠를 제대로 갖춰 입었다
  const cloth = archer ? (vet ? C.night : C.hood) : shaman ? C.moss : vet ? C.wine : C.red;
  // 머리: 볼이 넓고 턱이 뾰족하다
  const at = boxes.length, face = visage(5, N + 8, skin(), ink, [[EYE, 4, 7], [EYE, 23, 7, true], ...(archer ? [] : [[GRIN, 8, 22] as [string[], number, number]])]);
  for (const [w, lo, hi, back] of [[5, 2.6, 8, 4], [4.4, 1.6, 2.6, 3.2], [3.3, 0.8, 1.6, 2.4], [2, 0.1, 0.8, 1.4]]) add("head", [-w, N + lo, -4.2], [w, N + hi, back], face);
  setDensity(boxes, at, 4);
  const moods = scowls(boxes, boxes.slice(at), [0, N, 0], { half: 5, top: N + 8, skin: skin(), ink, eyes: [[EYE, 4, 7], [EYE, 23, 7, true]], open: "YyWP", bare: true, ...(archer ? {} : { mouth: [GRIN, 8, 22] }) });
  add("head", [-4.4, N + 8, -3.5], [4.4, N + 8.8, 3.4], skin(0.06));
  // 휘어 내려온 긴 코
  bar("head", [0, N + 4.3, -4], [0, N + 3.6, -6.3], 1.7, 1.7, skin(0.12));
  bar("head", [0, N + 3.7, -5.9], [0, N + 2.7, -7.1], 1.2, 1.2, skin(-0.04));
  // 세 마디로 가늘어지는 귀
  const ears: [V3, V3, number][] = [[[4.4, N + 4.6, 0.3], [8, N + 5.7, 1], 3.3], [[7.4, N + 5.7, 0.9], [11, N + 6.9, 1.9], 2.4], [[10.6, N + 6.9, 1.8], [13.8, N + 8.3, 2.9], 1.2]];
  for (const [p, q, h] of ears) {
    bars("head", p, q, 1, h, skin(0.02));
    if (h > 2) bars("head", [p[0] + 0.3, p[1] - 0.1, p[2] - 0.45], [q[0], q[1] - 0.1, q[2] - 0.45], 0.4, h * 0.5, (t) => pick(C.ear, 0.75 - t.fz * 0.4));
  }
  bar("head", [9.4, N + 5.5, 1], [9.4, N + 3.9, 1], 1.1, 1.1, gold);
  // 몸통
  add("body", [-1.7, N - 1.2, -1.4], [1.7, N + 0.4, 1.5], skin(-0.2));
  add("body", [-3, HIP, -1.9], [3, N - 0.5, 1.9], skin(-0.08));
  pair("body", [0.6, HIP + 1.2, -2.6], [3.5, N - 0.4, -1.8], leather({ stitch: true, lift: 0.04 }), [0, 0, 5]);
  add("body", [-3.5, HIP + 1.2, -1.9], [3.5, N - 0.3, 2.5], leather({ stitch: true }));
  add("body", [-3.7, HIP + 0.2, -2.5], [3.7, HIP + 1.6, 2.6], leather({ lift: 0.14 }));
  add("body", [-1.1, HIP - 0.1, -3], [1.1, HIP + 1.9, -2.4], gold);
  add("body", [-3.9, HIP - 1.2, -3], [-2, HIP + 0.8, -1.6], leather({ lift: 0.22 }));
  // 아랫자락: 찢어진 천 조각들
  const flap = silk(cloth, { fold: 0.12 }), low = silk(C.rag, { fold: 0.14 });
  add("body", [-1.5, HIP - 3.6, -2.6], [1.5, HIP + 0.4, -2.1], flap);
  add("body", [-0.8, HIP - 4.5, -2.55], [0.5, HIP - 3.5, -2.15], flap);
  pair("body", [1.4, HIP - 2.8, -2.5], [3.5, HIP + 0.4, -2], low, [-8, 0, 7], [2.4, HIP + 0.4, -2.2]);
  pair("body", [2.9, HIP - 2.6, -2.1], [3.4, HIP + 0.4, 2.2], low, [0, 0, 14], [3, HIP + 0.4, 0]);
  add("body", [-3.1, HIP - 3.2, 2], [3.1, HIP + 0.4, 2.5], flap, [10, 0, 0], [0, HIP + 0.4, 2.2]);
  add("body", [-2.6, HIP - 1.4, -1.8], [2.6, HIP + 0.4, 1.8], () => C.rag[0]);
  // 팔: 가늘고 길며, 아래팔에 붕대를 감고 손톱이 날카롭다
  pair("armR", [3.7, HIP + 2.4, -1.15], [5.8, N - 0.2, 1.15], skin());
  const wrap: Paint = (t) => { const p = on(t); return pick(C.wrap, 0.55 + ((p.v + p.u * 0.35) % 1 < 0.34 ? -0.26 : 0.08) + 0.1 * t.ny); };
  pair("foreR", [3.5, HIP + 0.8, -1.35], [6, HIP + 3.2, 1.35], archer ? leather({ stitch: true, lift: 0.1 }) : wrap);
  pair("foreR", [3.7, HIP - 0.6, -1.2], [5.8, HIP + 0.9, 1.2], skin(0.08));
  for (const z of [-0.85, 0, 0.85]) pair("foreR", [4.9, HIP - 1.5, z - 0.32], [5.6, HIP - 0.4, z + 0.32], (t) => (t.fy < 0.34 ? C.wrap[3] : skin(0.02)(t)));
  // 다리와 큰 발
  pair("legR", [0.3, HIP - 3.6, -1.5], [3.1, HIP, 1.5], silk(C.rag, { lift: -0.12 }));
  pair("shinR", [0.55, 1, -1.2], [2.9, HIP - 3, 1.2], skin(-0.04));
  pair("shinR", [0.4, 1.6, -1.4], [3.05, 2.9, 1.4], wrap);
  pair("shinR", [0.3, 0, -2.9], [3.2, 1.4, 1.6], skin(0.04));
  for (const x of [0.8, 1.75, 2.7]) pair("shinR", [x - 0.4, 0, -3.8], [x + 0.4, 0.9, -2.8], (t) => (t.fz < 0.45 ? C.wrap[3] : skin(0.08)(t)));
  if (shaman) {
    // 사슴뿔을 단 짐승 머리뼈를 쓰고, 이끼빛 망토에 깃과 뼈를 주렁주렁 달았다
    const moss = silk(cloth, { fold: 0.12 }), bone = (lift = 0): Paint => (t) => pick(C.bone, 0.66 + 0.16 * t.ny + lift);
    add("head", [-4.6, N + 7.2, -4.9], [4.6, N + 10.2, 3.4], bone());
    add("head", [-3.6, N + 10, -4.2], [3.6, N + 11, 2.6], bone(0.08));
    bar("head", [0, N + 8.9, -4.4], [0, N + 7.8, -8.6], 4, 2.6, bone(0.04));
    bar("head", [0, N + 7.8, -8.2], [0, N + 7.3, -10], 2.8, 1.8, bone(-0.04));
    pair("head", [1.7, N + 8.4, -5.3], [3.7, N + 9.8, -4.6], () => ink.K);
    pair("head", [0.4, N + 7.5, -10.1], [1, N + 8.1, -9.8], () => ink.K);
    for (const z of [-9.4, -8.2, -7]) pair("head", [1, N + 6, z], [1.6, N + 7.2, z + 0.6], bone(0.16));
    bars("head", [3.2, N + 10.4, -0.6], [5.8, N + 14.4, 0.8], 1.1, 1.1, bone(-0.22));
    bars("head", [5.6, N + 14, 0.7], [5.4, N + 18, -0.6], 0.9, 0.9, bone(-0.1));
    bars("head", [5.6, N + 13.8, 0.7], [8.6, N + 15.6, 1.8], 0.8, 0.8, bone(-0.1));
    bars("head", [4.4, N + 12.2, 0], [4, N + 14.6, -2.6], 0.7, 0.7, bone(0.06));
    add("head", [-5.2, N + 1, 2.6], [5.2, N + 8, 4.6], moss);
    // 깃을 세운 망토
    add("body", [-4.2, N - 2, -2.8], [4.2, N + 0.2, 3.1], moss);
    for (const [x, a] of [[-3.6, 16], [-1.9, 7], [0, 0], [1.9, -7], [3.6, -16]] as const) add("body", [x - 0.7, N - 0.6, 2.8], [x + 0.7, N + 3.4, 3.2], (t) => (t.fy > 0.7 ? C.red[3] : pick(C.wrap, 0.4 + t.fy * 0.5)), [-14, 0, a], [x, N - 0.4, 3]);
    pair("armR", [3.3, N - 3.2, -1.8], [6.5, N + 0.1, 1.8], silk(cloth, { fold: 0.1, lift: 0.04 }), [0, 0, -8]);
    add("scarfTail", [-4, HIP - 3, 2.8], [4, N - 0.4, 3.3], moss, [-8, 0, 0], [0, N - 0.6, 3]);
    for (const [x, l] of [[-3.8, 2.4], [-1.6, 3.4], [0.6, 2.6], [2.6, 3.2]] as const) add("scarfTail", [x, HIP - 3 - l, 2.85], [x + 1.6, HIP - 2.6, 3.25], moss, [-8, 0, 0], [0, N - 0.6, 3]);
    // 목걸이의 작은 머리뼈와 허리의 약병
    for (const [x, y] of [[-2.2, 0], [2.2, 0], [-1.2, -0.8], [1.2, -0.8]] as const) add("body", [x - 0.4, N - 3 + y, -3.4], [x + 0.4, N - 1.6 + y, -2.7], bone());
    add("body", [-0.9, N - 5, -3.6], [0.9, N - 2.9, -2.7], (t) => { const p = on(t); return t.nz < -0.5 && p.v > 0.8 && p.v < 1.5 && Math.abs(Math.abs(p.u - 0.9) - 0.4) < 0.22 ? ink.K : bone(0.06)(t); });
    for (const [x, c] of [[2.4, "#58c08a"], [3.5, "#d8843c"]] as const) add("body", [x - 0.5, HIP - 1.1, -3.3], [x + 0.5, HIP + 0.4, -2.4], (t) => (t.fy > 0.78 ? R.leather[2] : hex(c)));
    // 지팡이: 옹이진 나무 끝에 새 머리뼈와 붉은 불씨
    const wood = mat(R.leather, { lift: 0.02, grain: 0.14 });
    bar("blade", [X, G, 6.5], [X, G, -7], 1, 1, wood);
    bar("blade", [X, G, -6.6], [X, G + 0.8, -11], 1.2, 1.2, wood);
    add("blade", [X - 1.3, G - 0.4, -13.8], [X + 1.3, G + 2.2, -11], bone());
    bar("blade", [X, G + 0.6, -13.4], [X, G - 0.6, -15.4], 1, 1, bone(0.1));
    add("blade", [X - 1.45, G + 0.7, -13.2], [X + 1.45, G + 1.5, -12.4], (t) => hex(t.fy > 0.5 ? "#ffd070" : "#ff6a2c"));
    for (const [x, z, l] of [[-0.9, -10, 3], [0.9, -9.4, 3.8]] as const) add("blade", [X + x - 0.5, G - l, z - 0.15], [X + x + 0.5, G, z + 0.15], (t) => (t.fy < 0.3 ? C.red[3] : C.wrap[2]));
  } else if (!archer && vet) {
    // 코가리개가 달린 뿔 투구: 이마와 뒤통수를 쇠로 덮고, 정수리에 붉은 갈기를 세웠다
    const plate = steel({ ramp: C.iron, trim: 0.5, rivet: true }), dome = steel({ ramp: C.iron, lift: 0.06 });
    add("head", [-5.4, N + 6.4, -4.7], [5.4, N + 8.2, 4.5], plate);
    add("head", [-5, N + 8, -4.2], [5, N + 9.6, 4], dome);
    add("head", [-3.6, N + 9.4, -3], [3.6, N + 10.6, 3], dome);
    add("head", [-0.7, N + 4.4, -5.3], [0.7, N + 8.2, -4.5], dome);
    add("head", [-5.2, N + 1.4, 3.2], [5.2, N + 6.6, 4.7], plate);
    for (const [z, h] of [[-2.6, 2.2], [-1, 3.4], [0.7, 3.8], [2.4, 3]] as const) add("head", [-0.6, N + 10.3, z - 0.7], [0.6, N + 10.8 + h, z + 0.9], (t) => pick(cloth, 0.35 + t.fy * 0.45 + 0.1 * t.ny), [18, 0, 0], [0, N + 10.4, z]);
    bars("head", [4.6, N + 8.2, 0], [7.4, N + 9.4, -0.8], 1.9, 1.9, (t) => pick(C.bone, 0.5 + 0.2 * t.ny));
    bars("head", [7.2, N + 9.2, -0.7], [8.4, N + 12, -1.8], 1.4, 1.4, (t) => pick(C.bone, 0.66 + 0.2 * t.ny));
    bars("head", [8.3, N + 11.8, -1.7], [7.9, N + 14, -2.6], 0.8, 0.8, (t) => pick(C.bone, 0.86 + 0.1 * t.ny));
    // 가슴판과 양어깨의 판, 무릎까지 오는 자락
    add("body", [-3.9, HIP + 3, -3.1], [3.9, N - 0.2, -2.4], plate);
    add("body", [-3.2, HIP + 1.4, -3], [3.2, HIP + 3.2, -2.5], steel({ ramp: C.iron, lift: -0.08 }));
    add("body", [-0.9, HIP + 4.1, -3.5], [0.9, HIP + 5.9, -3], (t) => pick(cloth, 0.6 + 0.2 * t.ny));
    pair("armR", [3.2, N - 2.6, -2.1], [7, N - 0.1, 2.1], plate, [0, 0, -10]);
    pair("armR", [3.4, N - 0.4, -1.8], [6.6, N + 0.9, 1.8], dome, [0, 0, -10]);
    for (const z of [-1, 0.6]) pair("armR", [4.9, N + 0.5, z - 0.4], [5.7, N + 2.6, z + 0.4], () => C.wrap[3], [0, 0, -14]);
    pair("shinR", [0.5, 2.7, -1.7], [2.95, HIP - 2.6, -1.1], plate);
    bar("scarfTail", [0.6, N + 7, 4.9], [2.8, N + 2, 7], 1.8, 0.45, flap);
    bar("scarfTail", [-0.6, N + 7, 4.9], [-2.2, N + 0.4, 6.4], 1.7, 0.45, flap);
    // 날이 넓고 끝이 갈라진 큰 칼
    const edge: Paint = (t) => pick(C.iron, t.fy < 0.24 ? 1 : (t.z * 2 + t.y * 3) % 9 > -1.2 ? 0.66 : 0.48);
    for (const [y0, y1, z0, z1] of [[-1.3, 1.1, -7, -1.8], [-1.6, 1.8, -11.4, -6.8], [-1.2, 2.7, -14.8, -11.2], [-0.2, 3.3, -17, -14.6], [1.7, 3.7, -18.8, -16.8]]) add("blade", [X - 0.38, G + y0, z0], [X + 0.38, G + y1, z1], edge);
    add("blade", [X - 0.32, G + 1.6, -10.4], [X + 0.32, G + 2.9, -9], edge);
    add("blade", [X - 0.8, G - 1.7, -2.3], [X + 0.8, G + 1.6, -1.3], gold);
    add("blade", [X - 0.5, G - 0.5, -1.4], [X + 0.5, G + 0.5, 2.4], leather({ lift: -0.05 }));
    add("blade", [X - 0.7, G - 0.75, 2.4], [X + 0.7, G + 0.75, 3.5], gold);
  } else if (!archer) {
    // 붉은 두건: 이마를 두르고 매듭과 두 가닥이 뒤로 날린다. 정수리에는 삐죽한 머리털
    add("head", [-5.25, N + 6.2, -4.5], [5.25, N + 7.9, 4.3], silk(cloth, { fold: 0.1, trim: 0.35 }));
    add("head", [-5.1, N + 7.7, -4.35], [5.1, N + 9, 4.15], silk(cloth, { fold: 0.12, lift: 0.08 }));
    add("head", [-1.2, N + 6.1, 4.1], [1.2, N + 8, 5.2], silk(cloth, { lift: 0.1 }));
    bar("scarfTail", [0.6, N + 7, 4.9], [2.6, N + 3, 7], 1.6, 0.45, flap);
    bar("scarfTail", [-0.6, N + 7, 4.9], [-2, N + 1.6, 6.4], 1.5, 0.45, flap);
    for (const [x, z, h, a] of [[0, -1.8, 2.6, -10], [0.3, 0, 3.2, 8], [-0.2, 1.8, 2.4, 26]] as const) add("head", [x - 0.6, N + 8.8, z - 0.7], [x + 0.6, N + 9 + h, z + 0.7], (t) => pick(ramp("#2c1424", "#542338", "#883a48", "#bc5c58"), 0.35 + t.fy * 0.4 + 0.15 * t.ny), [a, 0, 0], [x, N + 9, z]);
    // 한쪽 어깨에는 주워 온 쇠 어깨판과 털
    add("armR", [3.2, N - 2.4, -2], [6.8, N - 0.1, 2], steel({ ramp: C.iron, trim: 0.5, rivet: true }), [0, 0, -10]);
    add("armR", [3.4, N - 0.4, -1.7], [6.4, N + 0.7, 1.7], steel({ ramp: C.iron, lift: 0.05 }), [0, 0, -10]);
    add("armR", [4.6, N + 0.3, -0.5], [5.5, N + 2.4, 0.5], () => C.wrap[3], [0, 0, -14]);
    // 이빨 목걸이
    for (const [x, y] of [[-1.9, 0], [-0.7, -0.5], [0.6, -0.5], [1.8, 0]]) add("body", [x - 0.3, N - 2.2 + y, -3], [x + 0.35, N - 1 + y, -2.5], () => C.wrap[4]);
    add("body", [-2.6, N - 1.2, -2.9], [2.6, N - 0.8, -2.4], leather({ lift: -0.1 }));
    // 이 빠진 휜 칼
    const steelEdge: Paint = (t) => pick(C.iron, t.fy < 0.28 ? 0.95 : (t.z * 2 + t.y * 3) % 9 > -1.5 ? 0.62 : 0.45);
    for (const [y0, y1, z0, z1] of [[-1, 0.9, -6.4, -1.8], [-0.9, 1.4, -10, -6.2], [-0.4, 1.9, -12.8, -9.8], [0.3, 2.3, -14.8, -12.6], [1.3, 2.5, -16.2, -14.6]]) add("blade", [X - 0.32, G + y0, z0], [X + 0.32, G + y1, z1], steelEdge);
    add("blade", [X - 0.28, G + 1.2, -9.4], [X + 0.28, G + 2.2, -8.2], steelEdge);
    add("blade", [X - 0.7, G - 1.4, -2.2], [X + 0.7, G + 1.3, -1.3], gold);
    add("blade", [X - 0.5, G - 0.5, -1.4], [X + 0.5, G + 0.5, 2], leather({ lift: -0.05 }));
    add("blade", [X - 0.65, G - 0.7, 2], [X + 0.65, G + 0.7, 3], gold);
  } else {
    // 보랏빛 두건과 입을 가린 천: 노란 눈만 보인다
    const hood = silk(cloth, { fold: 0.08 }), lined = silk(cloth, { fold: 0.08, trim: 0.4 });
    add("head", [-5.5, N + 6.6, -4.8], [5.5, N + 9.2, 4.6], lined);
    add("head", [-4.4, N + 9, -3.4], [4.4, N + 10.4, 4.4], hood);
    add("head", [-2.6, N + 10.2, -1.6], [2.6, N + 11.4, 4.6], silk(cloth, { lift: 0.08 }));
    bar("head", [0, N + 10, 3.6], [0, N + 7.8, 7.6], 2.6, 2.2, hood);
    add("head", [-5.3, N + 0.4, 2.6], [5.3, N + 7, 4.8], hood);
    pair("head", [4.7, N + 6.9, -4.9], [5.6, N + 8.2, -1.4], hood);
    add("head", [-4.7, N + 0.7, -4.7], [4.7, N + 2.9, 3], silk(C.rag, { fold: 0.14 }));
    add("head", [-3.2, N - 0.5, -4.6], [3.2, N + 0.9, 1], silk(C.rag, { fold: 0.14, lift: -0.08 }));
    add("body", [-4, N - 2.4, -2.9], [4, N + 0.2, 3], lined);
    pair("armR", [3.3, N - 3, -1.8], [6.4, N + 0.1, 1.8], lined, [0, 0, -8]);
    add("scarfTail", [-3.6, HIP - 0.5, 2.8], [3.6, N - 0.6, 3.3], hood, [-8, 0, 0], [0, N - 0.6, 3]);
    pair("scarfTail", [0.8, HIP - 2, 2.8], [3.2, HIP, 3.25], hood, [-8, 0, 0], [0, N - 0.6, 3]);
    if (vet) {
      // 이마의 쇠띠, 양어깨의 판, 가슴을 가로지른 띠와 발목까지 오는 망토
      const plate = steel({ ramp: C.iron, trim: 0.5, rivet: true });
      add("head", [-5.7, N + 7.3, -5], [5.7, N + 8.6, 1.4], plate);
      add("head", [-0.9, N + 7, -5.4], [0.9, N + 9.1, -4.9], () => C.red[3]);
      pair("armR", [3, N - 1.6, -2.1], [6.9, N + 0.6, 2.1], plate, [0, 0, -8]);
      bar("body", [-3.4, N - 1.2, -3.2], [3.4, HIP + 1.6, -3.2], 1.3, 0.5, leather({ stitch: true, lift: 0.2 }));
      pair("foreR", [3.4, HIP + 1.2, -1.5], [6.1, HIP + 2.7, 1.5], plate);
      add("scarfTail", [-4, HIP - 4, 2.95], [4, HIP - 0.2, 3.45], hood, [-8, 0, 0], [0, N - 0.6, 3]);
    }
    // 화살통과 화살 다섯
    bar("body", [-1.6, HIP + 0.6, 4.6], [2.2, N + 0.6, 4.6], 2.4, 2.2, leather({ stitch: true, lift: 0.08 }));
    bar("body", [2, N + 0.2, 4.6], [2.5, N + 1.1, 4.6], 2.7, 2.5, gold);
    for (const [x, z, c] of [[-0.7, -0.5, C.red[3]], [0, 0.4, C.wrap[4]], [0.7, -0.4, C.red[3]], [0.1, -0.7, C.wrap[4]]] as const) bar("body", [2.4 + x, N + 0.8, 4.6 + z], [3.7 + x, N + 3.4, 4.6 + z], 0.55, 0.9, (t) => (t.fz < 0.35 ? R.leather[3] : c));
    // 뿔을 덧댄 활
    const wood = mat(R.leather, { lift: 0.18, grain: 0.04 }), Y = G, B = -X;
    add("bow", [B - 0.6, Y - 0.7, -1.6], [B + 0.6, Y + 0.7, 1.6], leather({ lift: -0.1 }));
    for (const s of [1, -1]) {
      bar("bow", [B, Y - 0.1, 1.4 * s], [B, Y + 0.5, 5 * s], 0.9, 1.1, wood);
      bar("bow", [B, Y + 0.4, 4.8 * s], [B, Y + 2.2, 8.2 * s], 0.8, 0.9, wood);
      bar("bow", [B, Y + 2.2, 8 * s], [B, Y + 1.8, 10 * s], 0.7, 0.7, () => C.wrap[3]);
      add("bow", [B - 0.6, Y + 0.1, 4.3 * s - 0.4], [B + 0.6, Y + 1.3, 4.3 * s + 0.4], silk(C.red));
    }
    add("bow", [B - 0.1, Y + 2.1, -8.8], [B + 0.1, Y + 2.35, 8.8], () => C.wrap[4]);
  }
  const bones: BoneDef[] = [
    { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 10, 0] }, { name: "body", parent: "tumble", pivot: [0, HIP, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
    { name: "armR", parent: "body", pivot: [X, N - 1, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 1, 0] }, { name: "foreR", parent: "armR", pivot: [X, HIP + 3, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, HIP + 3, 0.2] },
    { name: "legR", parent: "tumble", pivot: [1.7, HIP, 0] }, { name: "legL", parent: "tumble", pivot: [-1.7, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [1.7, HIP - 3.3, 0] }, { name: "shinL", parent: "legL", pivot: [-1.7, HIP - 3.3, 0] },
    { name: "scarfTail", parent: archer || shaman ? "body" : "head", pivot: archer || shaman ? [0, N - 0.6, 3] : [0, N + 7, 4.9] },
    archer ? { name: "bow", parent: "foreL", pivot: [-X, G, 0] } : { name: "blade", parent: "foreR", pivot: [X, G, 0] },
    ...moods,
  ];
  let anims = merged(baseMoves, fightMoves({ weapon: archer ? "bow" : shaman ? "staff" : "scimitar", lie: 7.6 })).map(flex(bones));
  if (archer) anims = anims.map(straight(["attack", "guard"], ["foreL"]));
  return { name, bones, boxes, anims, density: 3 };
}
export const goblins: ModelDef[] = [make("goblin", "blade"), make("archer", "bow"), make("shaman", "staff"), make("goblin-vet", "blade", true), make("archer-vet", "bow", true)];
