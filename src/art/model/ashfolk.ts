// 네버윈터 숲의 재가 된 사람과 병든 골의 덤불 마물. 둘 다 사람의 뼈대를 쓰므로 걷기와 달리기는 주인공의 것을 함께 쓴다.
// 재가 된 사람은 쓰러지지 않는다. 무릎을 꿇고 앉아 그대로 굳는다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, grow, hash, hex, on, type Paint, pick, ramp, sculpt, setDensity, silk, visage } from "./kit";
import { fightMoves, merged, type Pose, poses } from "./moves";
import { baseMoves } from "./strides";
import type { AnimDef, BoneDef, ModelDef } from "./types";

type P = Pose[1];
const beatOf = (b: { len: number; hit: number }): [number, number] => [b.len / TICK_HZ, b.hit / TICK_HZ];
const frame = (H: number, N: number, X: number, L: number): BoneDef[] => [
  { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, H + 1.6, 0] }, { name: "body", parent: "tumble", pivot: [0, H, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [X, N - 1.2, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 1.2, 0] }, { name: "foreR", parent: "armR", pivot: [X, N - (N - H) * 0.52, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, N - (N - H) * 0.52, 0.2] },
  { name: "legR", parent: "tumble", pivot: [L, H, 0] }, { name: "legL", parent: "tumble", pivot: [-L, H, 0] }, { name: "shinR", parent: "legR", pivot: [L, H * 0.53, 0] }, { name: "shinL", parent: "legL", pivot: [-L, H * 0.53, 0] },
];

// ---------------------------------------------------------------- 재가 된 사람
function ashen(): ModelDef {
  const H = 12.6, N = 23.4, X = 4.9, { boxes, add, pair, bar, bars } = sculpt();
  const ASH = ramp("#2c2830", "#5a545c", "#8c858a", "#b8b0b0", "#dcd4ce", "#f2ece4"), SOOT = ramp("#1a171e", "#322d36", "#4e4852", "#716a72", "#989096"), CLOTH = ramp("#38343e", "#5a5460", "#7f7882", "#a49ca2", "#c6bec0");
  /** 살갗: 재가 마르며 갈라졌다. 갈라진 금은 검다. */
  const skin = (lift = 0): Paint => (t) => {
    const p = on(t), c = Math.abs(((p.u + Math.sin(p.v * 1.3 + t.x) * 0.9 + 30) % 3.1) - 1.5);
    return hash(Math.floor(p.u / 3.1 + 9), Math.floor(p.v / 2.4), t.nx * 3 + t.nz) > 0.5 && c < 0.2 ? SOOT[1] : pick(ASH, 0.6 + lift + 0.14 * t.ny - 0.05 * t.nz + (hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z * 2)) > 0.88 ? -0.14 : 0));
  };
  const wool = (lift = 0): Paint => silk(CLOTH, { fold: 0.15, lift: lift - 0.04 }), dark = (lift = 0): Paint => silk(SOOT, { fold: 0.12, lift });
  // 얼굴: 눈은 감겨 있거나 비어 있다. 눈 밑으로 재가 눈물처럼 흘러내린 자국
  const ink = { K: hex("#17131a"), k: SOOT[1], W: ASH[4], w: ASH[1], g: hex("#e8a868") };
  const EYE = ["kkkkkkkk", ".KKKKKKK", "KKKKKKKK", "KKKKggKK", "KKKKggKK", ".KKKKKK.", "..kkkk..", "...w....", "...w....", "....w..."], MOUTH = [".kKKKk.", "..KKK.."];
  const at = boxes.length;
  add("head", [-4.7, N + 2.6, -4.2], [4.7, N + 10.4, 3.8], visage(4.7, N + 10.4, skin(0.06), ink, [[EYE, 6, 12], [EYE, 24, 12, true], [MOUTH, 15, 26]]));
  setDensity(boxes, at, 4);
  add("head", [-4.1, N + 1.4, -3.9], [4.1, N + 2.8, 3], skin()); add("head", [-3, N + 0.4, -3.4], [3, N + 1.5, 1.6], skin(-0.06));
  // 머릿수건: 그날 아침에 묶은 그대로 굳었다
  add("head", [-5.2, N + 7.8, -4.7], [5.2, N + 11.4, 4.4], wool(0.06)); add("head", [-4.2, N + 11.2, -3.4], [4.2, N + 12.2, 3.6], wool(0.12)); add("head", [-4.8, N + 2, 3], [4.8, N + 9, 4.9], wool());
  pair("head", [4.3, N + 3.4, -3.4], [5.4, N + 8.6, 4.2], wool(0.02));
  bars("head", [1, N + 2.2, 4.6], [2.6, N - 1.4, 5.6], 1.8, 0.7, wool(0.04)); add("head", [-1, N + 1.6, 4.6], [1, N + 3.4, 5.8], wool(0.1));
  // 바스러져 나간 정수리에 재가 앉았다
  add("head", [1.4, N + 11.6, -2.6], [4.6, N + 12.6, 1.4], skin(0.16));
  // 몸: 저고리와 앞치마. 가슴의 갈라진 틈에 그날의 불씨가 남아 있다
  add("body", [-1.6, N - 1.6, -1.6], [1.6, N + 1, 1.5], skin(-0.12));
  const crack = (t: { x: number; y: number }) => Math.abs(t.x - 0.9 - Math.sin(t.y * 1.1) * 0.7);
  add("body", [-3.9, H + 4.4, -2.4], [3.9, N - 0.6, 2.4], (t) => (t.nz < -0.5 && t.y > H + 5 && crack(t) < 0.75 ? (crack(t) < 0.3 ? (Math.floor(t.y * 2) % 3 ? hex("#f0a050") : hex("#c8602c")) : SOOT[0]) : wool(0.02)(t)));
  add("body", [-3.3, H, -2.1], [3.3, H + 4.8, 2.1], dark(0.06)); pair("body", [2.9, N - 2.6, -2.6], [5, N - 0.4, 2.6], wool(0.1), [0, 0, -10]);
  add("body", [-3.5, H + 0.4, -2.5], [3.5, H + 1.8, 2.5], wool(0.14)); add("body", [-2.8, H + 1.4, -2.7], [2.2, H + 5, -2.2], wool(0.12));
  // 자락: 바닥에 끌리는 데서 재로 흩어진다
  const hem: Paint = (t) => (t.y < H - 7 && hash(Math.floor(t.x * 2), Math.floor(t.y * 2), 5) > 0.4 + (t.y - H + 9) * 0.2 ? ASH[hash(Math.floor(t.x * 3), Math.floor(t.z * 3), 6) > 0.5 ? 4 : 3] : wool()(t));
  add("body", [-3.7, H - 5, -2.5], [3.7, H + 0.8, 2.5], dark(0.02)); add("body", [-2.9, H - 7.4, -3], [2.6, H + 0.9, -2.4], hem, [-4, 0, 0], [0, H, -2.6]);
  add("scarfTail", [-3.9, H - 8.6, 2], [3.9, H + 0.6, 2.9], hem, [6, 0, 0], [0, H, 2.4]); pair("body", [3.2, H - 7.6, -2.3], [4, H + 0.6, 2.5], hem, [0, 0, 8], [3.6, H, 0]);
  // 팔: 헐렁한 소매, 끝이 바스러진 손
  pair("armR", [X - 1.4, N - 6.2, -1.5], [X + 1.4, N - 0.8, 1.6], wool(0.04)); pair("foreR", [X - 1.7, H + 2, -1.8], [X + 1.7, N - 5.4, 1.9], wool()); pair("foreR", [X - 0.85, H + 0.2, -0.85], [X + 0.85, H + 2.4, 0.85], skin(0.06));
  for (const z of [-0.7, 0, 0.7]) pair("foreR", [X - 0.2, H - 1.7 + Math.abs(z) * 0.6, z - 0.28], [X + 0.45, H + 0.4, z + 0.28], (t) => (t.fy < 0.4 ? SOOT[2] : skin(0.1)(t)));
  add("foreL", [-X - 1.9, H + 1.6, -2], [-X + 1.9, H + 3, 2.1], skin(0.1));
  // 다리: 나막신
  pair("legR", [0.5, H - 6.6, -1.4], [3.2, H, 1.4], dark(-0.02)); pair("shinR", [0.7, 1.2, -1.2], [3, H - 5.8, 1.3], dark(0.04)); pair("shinR", [0.4, 0, -3], [3.2, 1.6, 1.6], skin(-0.1));
  bar("body", [-2.4, H + 1.4, -2.8], [-3.4, H - 3, -3], 1.6, 0.4, wool(0.16));

  const bones: BoneDef[] = [...frame(H, N, X, 1.85), { name: "scarfTail", parent: "body", pivot: [0, H, 2.4] }];
  const [b1, b2] = STATS.ashen.blows, READY: P = { armR: [48, 0, 6], armL: [38, 0, -6], body: [-6, 0, 0], head: [6, 0, 0], legR: [-8, 0, 0], legL: [10, 0, 0] };
  const still: P = { armR: [4, 0, 5], armL: [4, 0, -5], body: [-3, 0, 0], head: [-6, 0, 0], legR: [0, 0, 0], legL: [0, 0, 0] };
  // 하늘을 올려다보다가 고개를 떨군다
  const idle = poses("idle", 5, "loop", [[0, still], [1.4, { ...still, head: [22, 8, 0], body: [2, 0, 0] }], [2.4, { ...still, head: [26, -6, 0], body: [3, 0, 0], armR: [18, 0, 5] }], [3.6, { ...still, head: [-14, 0, 4], body: [-6, 0, 0] }], [5, still]]);
  const walk = poses("walk", 0.96, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i]; return [k * 0.96, { legR: [s * 19, 0, 0], legL: [-s * 19, 0, 0], armR: [6 - s * 9, 0, 4], armL: [6 + s * 9, 0, -4], body: [-5, s * 3, s * 2.4], head: [-4, -s * 3, -s * 3] }] as Pose; }));
  const lurch = poses("run", 0.62, "loop", [0, 0.25, 0.5, 0.75, 1].map((k, i) => { const s = [1, 0, -1, 0, 1][i]; return [k * 0.62, { legR: [s * 32, 0, 0], legL: [-s * 32, 0, 0], armR: [66 + s * 8, 0, 8], armL: [58 - s * 8, 0, -8], body: [-16, s * 5, s * 3], head: [12, 0, -s * 4] }] as Pose; }));
  const guard = poses("guard", 1.6, "loop", [0, 0.8, 1.6].map((t, i) => [t, { ...READY, armR: [48 + (i % 2) * 10, 0, 6], armL: [38 + (i % 2) * 12, 0, -6], head: [6, i % 2 ? 7 : -7, 0] }]));
  const [L1, K1] = beatOf(b1), [L2, K2] = beatOf(b2);
  // 두 팔을 벌렸다가 끌어안으려 든다
  const clutch = poses("attack1", L1, "hold", [
    [0, READY], [K1 * 0.6, { armR: [76, 0, 52], armL: [76, 0, -52], body: [10, 0, 0], head: [16, 0, 0], legR: [-10, 0, 0], legL: [14, 0, 0] }], [K1 * 0.88, { armR: [80, 0, 60], armL: [80, 0, -60], body: [13, 0, 0], head: [20, 0, 0], legR: [-10, 0, 0], legL: [14, 0, 0] }],
    [K1, { armR: [84, 0, -26], armL: [84, 0, 26], body: [-18, 0, 0], head: [2, 0, 0], legR: [26, 0, 0], legL: [-18, 0, 0] }], [K1 + 0.2, { armR: [70, 0, -34], armL: [70, 0, 34], body: [-24, 0, 0], head: [-4, 0, 0], legR: [28, 0, 0], legL: [-20, 0, 0] }], [L1, READY],
  ]);
  // 재 한 움큼을 쥔 팔을 크게 휘두른다
  const fling = poses("attack2", L2, "hold", [
    [0, READY], [K2 * 0.7, { ...READY, armR: [150, 30, 20], body: [8, -24, 0], head: [0, 20, 0] }], [K2 * 0.9, { ...READY, armR: [160, 34, 16], body: [10, -28, 0], head: [0, 24, 0] }], [K2, { ...READY, armR: [66, -20, 0], body: [-14, 16, 0], head: [8, -10, 0], legR: [20, 0, 0], legL: [-16, 0, 0] }], [K2 + 0.16, { ...READY, armR: [24, -40, 0], body: [-18, 26, 0], head: [10, -18, 0], legR: [20, 0, 0], legL: [-16, 0, 0] }], [L2, READY],
  ]);
  const hurt = poses("hurt", 0.33, "hold", [[0, still], [0.08, { ...still, body: [16, 10, 0], head: [20, 0, 8], armR: [-14, 0, 24], armL: [-10, 0, -20] }], [0.33, still]]);
  // 무릎을 꿇고 앉아, 고개를 숙인 채로 굳는다
  const kneel: P = { legR: [58, 0, 6], legL: [58, 0, -6], shinR: [-142, 0, 0], shinL: [-142, 0, 0], armR: [28, 0, -10], armL: [28, 0, 10], foreR: [34, 0, 0], foreL: [34, 0, 0], body: [-10, 0, 0], head: [-28, 0, 0], scarfTail: [30, 0, 0] };
  const zero: P = { ...still, shinR: [0, 0, 0], shinL: [0, 0, 0], foreR: [0, 0, 0], foreL: [0, 0, 0], scarfTail: [0, 0, 0] };
  const down = poses("down", 0.8, "hold", [[0, zero], [0.3, { ...zero, legR: [40, 0, 4], legL: [34, 0, -4], shinR: [-90, 0, 0], shinL: [-80, 0, 0], body: [8, 0, 0], head: [24, 0, 0] }], [0.62, { ...kneel, head: [10, 0, 0] }], [0.8, kneel]], { tumble: [[0, 0, 0, 0], [0.3, 0, -3.6, 0], [0.62, 0, -8, 1], [0.8, 0, -8, 1]] });
  const keep: AnimDef[] = [clutch, fling, hurt];
  return { name: "ashen", bones, boxes, anims: [...merged(baseMoves, [idle, walk, lurch, guard, { ...walk, name: "stalk" }, ...keep]).map(flex(bones)), down], density: 3 };
}

// ---------------------------------------------------------------- 덤불 마물: 재를 먹고 비틀린 가지 뭉치
function blight(): ModelDef {
  const H = 8.4, N = 15.4, X = 4.4, { boxes, add, pair, bar, bars } = sculpt();
  const TWIG = ramp("#1c141c", "#3a2a30", "#5e4440", "#86644e", "#b08c68"), LEAF = ramp("#2e2c30", "#54504e", "#7c7768", "#a39c80", "#c8bf9c"), SAP = ramp("#4a1c5a", "#8a34a0", "#cc6ce0", "#f4c4ff");
  const twig = (lift = 0): Paint => (t) => { const p = on(t); return pick(TWIG, 0.46 + lift + 0.18 * t.ny - 0.05 * t.nz + (Math.floor(p.u * 1.6 + Math.sin(p.v * 0.7) * 0.6) % 3 === 0 ? -0.2 : 0.02) + (p.v % 3.4 < 0.4 ? 0.14 : 0)); };
  const leaf = (lift = 0): Paint => (t) => { const p = on(t), h = hash(Math.floor(p.u / 1.3 + 20), Math.floor(p.v / 1.1), t.nx * 3 + t.nz); return h < 0.18 ? TWIG[1] : pick(LEAF, 0.34 + lift + h * 0.4 + 0.16 * t.ny); };
  const ink = { K: hex("#0e0a12"), P: SAP[1], p: SAP[2], w: SAP[3] };
  // 얼굴: 옹이 둘에 자줏빛 진이 고였다. 하나는 크고 하나는 작다
  const BIG = ["..KKKKK..", ".KKPPPKK.", "KKPppppKK", "KPpwwppPK", "KPpwwppPK", "KKPppppKK", ".KKPPPKK.", "..KKKKK.."], SMALL = [".KKKK.", "KKPPKK", "KPpwPK", "KPppPK", "KKPPKK", ".KKKK."], MAW = ["K.........K", "KKK.K.K.KKK", ".KKKKKKKKK.", "..KK.K.KK.."];
  const at = boxes.length;
  add("head", [-4.4, N + 0.6, -4], [4.4, N + 7.8, 3.4], visage(4.4, N + 7.8, twig(0.06), ink, [[BIG, 4, 7], [SMALL, 23, 9], [MAW, 12, 21]]));
  setDensity(boxes, at, 4);
  add("head", [-3.4, N - 0.6, -3.2], [3.4, N + 0.8, 2.4], twig(-0.06)); add("head", [-5, N + 6.8, -4.2], [5, N + 9.4, 4.2], leaf(0.04)); add("head", [-3.6, N + 9, -3], [3.8, N + 11, 3.4], leaf(0.14)); add("head", [-4.6, N + 2.4, 2.8], [4.6, N + 7.4, 4.8], leaf(-0.06));
  // 뿔처럼 뻗은 가지
  for (const [x, x2, y, z, w] of [[2.6, 6.4, 6.6, -1, 1.3], [-2.4, -5.4, 7.6, 0, 1.3], [0.4, 1.4, 6.2, 1.4, 1.1]] as const) bar("head", [x, N + 9.6, z], [x2, N + 9.6 + y * 0.6, z + 1], w, w, twig(0.08)), bar("head", [x2, N + 9.4 + y * 0.6, z + 1], [x2 * 0.92, N + 10 + y, z - 0.4], w * 0.7, w * 0.7, twig(0.16));
  bar("head", [5, N + 11.8, -0.4], [7.6, N + 12.6, -1.4], 0.8, 0.8, twig(0.14)); add("head", [6.4, N + 12, -2.4], [9, N + 13.6, 0.2], leaf(0.2));
  // 몸: 가슴에 재 덩이를 품고 가지가 얽혔다
  add("body", [-2.8, H + 2.4, -2.2], [2.8, N - 0.4, 2.2], (t) => (Math.hypot(t.x, t.y - H - 4.6) < 1.7 && t.nz < -0.5 ? pick(SAP, 0.3 + 0.4 * hash(Math.floor(t.x * 3), Math.floor(t.y * 3))) : twig()(t)));
  add("body", [-2, H - 0.6, -1.7], [2, H + 2.8, 1.7], twig(-0.08));
  for (const [y, a] of [[2.2, 22], [4, -18], [5.6, 14]] as const) add("body", [-3.6, H + y, -2.7], [3.6, H + y + 0.9, -1.9], twig(0.12), [0, 0, a]);
  pair("body", [2, N - 2.4, -2], [5, N + 0.2, 2.2], leaf(), [0, 0, -14]); bars("body", [2.6, N - 1, 0.6], [5.4, N + 2.6, 2.2], 0.9, 0.9, twig(0.14)); add("body", [-3, H - 2.4, 1.2], [3, H + 2.4, 2.8], leaf(-0.08)); add("body", [-2.6, H - 1.8, -2.4], [2.6, H + 0.6, -1.6], leaf(0.02));
  // 팔: 길고, 끝이 가시 셋으로 갈라진다
  const mid = N - (N - H) * 0.52;
  pair("armR", [X - 0.9, mid, -0.9], [X + 0.9, N - 0.6, 0.9], twig(0.04)); pair("foreR", [X - 1.3, H - 1.8, -1.3], [X + 1.3, mid + 0.4, 1.3], twig(0.08));
  for (const z of [-1, 0, 1]) pair("foreR", [X - 0.4, H - 5.4 + Math.abs(z), z - 0.36], [X + 0.4, H - 1.4, z + 0.36], (t) => pick(TWIG, 0.95 - t.fy * 0.6), [z * 14, 0, 0], [X, H - 1.6, z]);
  bars("armR", [X, mid + 1.6, 0.6], [X + 2.4, mid + 3.4, 1.8], 0.7, 0.7, twig(0.16));
  pair("legR", [0.8, H * 0.5, -1], [2.8, H, 1.1], twig(-0.04)); pair("shinR", [0.9, 0.8, -0.9], [2.7, H * 0.56, 0.9], twig(0.04));
  for (const [x, z, y] of [[0.4, -2.6, 0], [2.6, -2.2, 0], [1.6, 1.4, 0]] as const) pair("shinR", [x - 0.1, y, z - 0.8], [x + 0.9, y + 1.2, z + 1.8], twig(0.1));

  const bones = frame(H, N, X, 1.8), [b1, b2, b3] = STATS.blight.blows, READY: P = { armR: [70, 0, 20], armL: [70, 0, -20], body: [-14, 0, 0], head: [14, 0, 0], legR: [-14, 0, 0], legL: [18, 0, 0] };
  const idle = poses("idle", 2, "loop", [0, 0.5, 0.6, 1.4, 1.5, 2].map((t, i) => [t, { armR: [10, 0, 8 + (i % 2) * 6], armL: [10, 0, -8 - (i % 2) * 6], body: [-6, 0, 0], head: [6, 0, i === 2 || i === 3 ? 18 : -6], legR: [0, 0, 0], legL: [0, 0, 0] }]));
  const guard = poses("guard", 0.7, "loop", [0, 0.35, 0.7].map((t, i) => [t, { ...READY, armR: [70 + (i % 2) * 20, 0, 20], armL: [90 - (i % 2) * 20, 0, -20], head: [14, 0, i % 2 ? 10 : -10] }]));
  const [L1, K1] = beatOf(b1), [L2, K2] = beatOf(b2), [L3, K3] = beatOf(b3);
  const rake = (name: string, L: number, K: number, s: 1 | -1) => {
    const arm = (a: number, y: number): P => ({ [s > 0 ? "armR" : "armL"]: [a, y * s, 0], [s > 0 ? "armL" : "armR"]: [40, 0, -24 * s] });
    return poses(name, L, "hold", [[0, READY], [K * 0.7, { ...READY, ...arm(156, 30), body: [8, -22 * s, 0] }], [K, { ...READY, ...arm(60, -16), body: [-22, 16 * s, 0], legR: [22, 0, 0], legL: [-20, 0, 0] }], [K + 0.12, { ...READY, ...arm(26, -40), body: [-26, 28 * s, 0], legR: [22, 0, 0], legL: [-20, 0, 0] }], [L, READY]]);
  };
  // 몸을 말았다가 가시를 앞세워 튀어 오른다
  const pounce = poses("attack3", L3, "hold", [[0, READY], [K3 * 0.6, { ...READY, armR: [20, 0, 40], armL: [20, 0, -40], body: [-44, 0, 0], head: [30, 0, 0], legR: [50, 0, 0], legL: [44, 0, 0] }], [K3 * 0.85, { ...READY, armR: [150, 0, 20], armL: [150, 0, -20], body: [-20, 0, 0], legR: [-40, 0, 0], legL: [-30, 0, 0] }], [K3, { ...READY, armR: [80, 0, -10], armL: [80, 0, 10], body: [-40, 0, 0], head: [30, 0, 0], legR: [20, 0, 0], legL: [30, 0, 0] }], [K3 + 0.3, { ...READY, armR: [40, 0, 30], armL: [30, 0, -30], body: [-50, 0, 8], head: [20, 0, 0], legR: [50, 0, 0], legL: [30, 0, 0] }], [L3, READY]]);
  const rest = fightMoves({ weapon: "scimitar", lie: 6 }).filter((a) => a.name === "hurt" || a.name === "down");
  return grow({ name: "blight", bones, boxes, anims: merged(baseMoves, [idle, guard, rake("attack1", L1, K1, 1), rake("attack2", L2, K2, -1), pounce, { ...guard, name: "stalk" }, ...rest]).map(flex(bones)), density: 3 }, 1.08);
}
export const ashfolk: ModelDef[] = [ashen(), blight()];
