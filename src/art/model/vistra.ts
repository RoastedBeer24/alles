// 비스트라 전용 모델 (고품질 시안). 티모라를 모시는 붉은 머리의 드워프 사제.
// 멀리서도 읽히도록 큰 덩어리를 먼저 세운다: 붉은 머리와 땋은 머리, 푸른 어깨망토, 흰 사제복. 잔무늬는 얼굴과 장신구에만 둔다.

import { hero } from "./hero";
import { cloth, flex, gold, hash, hex, leather, light, mat, on, type Paint, pick, ramp, R, scaly, sculpt } from "./kit";
import type { BoneDef, ModelDef, V3 } from "./types";

const HIP = 10, N = 20;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  skin: ramp("#7d3f3a", "#b56f55", "#dc9d78", "#f3c49c", "#ffdfba"),
  hair: ramp("#3a0f22", "#621a28", "#8e2a28", "#b5402a", "#d65f34", "#f29a5a"),
  white: ramp("#6a627a", "#a096a4", "#d0c6c2", "#efe6d6", "#fffaf0"),
  blue: ramp("#16204a", "#20387a", "#2f5aa8", "#4a86cc", "#86bfe8"),
  silver: ramp("#3d4460", "#7682a0", "#b0bcd0", "#e2ebf2", "#ffffff"),
  green: ramp("#12402c", "#1f6b3c", "#3c9c4c", "#7fd068"),
  wood: ramp("#2c1a1c", "#4c2e22", "#74492c", "#a06e40"),
};
const linen = (o: { stripe?: boolean } = {}) => cloth({ ramp: C.white, fold: 0.1, ...o });
const mantle: Paint = (t) => {
  const p = on(t);
  if (p.n !== 1 && p.low < 1) return pick(R.gold, 0.6 + (p.low < 0.5 ? -0.12 : 0.12));
  return pick(C.blue, light(t, 0.1) + Math.sin(t.x * 1.1 + t.z * 1.1) * 0.09);
};
const wool = mat(R.belly, { grain: 0.2, lift: 0.14 });

// ---- 얼굴: 앞면은 한 픽셀씩 적는다. 화면의 왼쪽이 모델의 오른쪽(+X)이다
const FACE = [
  "ssssssssssssssssssss",
  "ssssssssssssssssssss",
  "ssssssssssssssssssss",
  "ssssssssssssssssssss",
  "ssssssssssssssssssss",
  "sss.bbbbssssbbbb.sss",
  "..bb............bb..",
  "....................",
  "..KKKKKK....KKKKKK..",
  "..KWHGGK....KHGGWK..",
  "...WHPGW....WHPGW...",
  "...WGPgW....WGPgW...",
  "...WgggW....WgggW...",
  "...kkkk......kkkk...",
  ".rrr.f...nn...f.rrr.",
  ".rrrf.m......m.frrr.",
  "......mttttttm......",
  ".......mmmmmm.......",
  "ssssssssssssssssssss",
];
const INK: Record<string, (v: number) => ReturnType<typeof hex>> = {
  ".": (v) => pick(C.skin, v), s: (v) => pick(C.skin, v - 0.2), b: () => C.hair[1], K: () => R.dark[1], k: () => hex("#d8906c"),
  W: () => hex("#fff6ea"), H: () => hex("#ffffff"), G: () => C.green[1], g: () => C.green[3], P: () => R.dark[0],
  r: () => hex("#f0a688"), f: () => hex("#d48a64"), n: () => C.skin[1], m: () => hex("#a04a44"), t: () => hex("#fff8ea"), l: () => hex("#d8685c"),
};
const skin = (lift = 0): Paint => (t) => pick(C.skin, light(t, 0.05) + 0.2 + lift);
const face: Paint = (t) => {
  if (t.nz > -0.5) return skin(-0.05)(t);
  const c = FACE[Math.floor((N + 9.5 - t.y) * 2)]?.[Math.floor((5 - t.x) * 2)] ?? ".";
  return INK[c](0.76);
};
add("head", [-5, N + 2.5, -4.4], [5, N + 9.5, 4], face);
add("head", [-4.5, N + 0.5, -4.4], [4.5, N + 2.5, 3.4], face);
add("head", [-3.5, N, -4.4], [3.5, N + 0.5, 2.6], face);
// 뭉툭한 드워프 코
add("head", [-0.9, N + 2.2, -5.2], [0.9, N + 3.7, -4.3], (t) => (t.ny < -0.5 || t.y < N + 2.7 ? hex("#e08a72") : t.x > 0.2 && t.y > N + 3.1 ? C.skin[4] : hex("#f3ae8c")));
// 귀와 금귀걸이
pair("head", [4.9, N + 2.6, -0.8], [5.8, N + 5.2, 0.9], skin(-0.08), [0, -16, 0], [4.9, N + 4, -0.8]);
pair("head", [5.1, N + 1.2, -0.5], [5.9, N + 2.6, 0.3], gold);

// ---- 머리카락: 가르마에서 넘긴 앞머리, 크게 틀어 올린 땋은 머리, 앞으로 늘어뜨린 두 갈래
/** 가닥이 흐르고 윤기가 띠로 걸린다. along은 가닥이 흐르는 축. */
const hair = (lift = 0): Paint => (t) => {
  const p = on(t), strand = Math.floor(p.u * 2), s = hash(strand, t.nx * 3 + t.nz * 5, t.box.from[0]);
  let v = 0.5 + 0.18 * t.ny - 0.06 * t.nz + 0.04 * t.nx + lift + (s > 0.7 ? 0.17 : s < 0.25 ? -0.17 : 0);
  if (p.n !== 1) v += p.low < 0.5 ? -0.2 : p.low < 1.5 && p.h > 2 ? -0.08 : 0;
  if (p.n !== 1 && p.h > 2.4 && Math.abs(p.top - 1.3 - (strand % 3) * 0.25) < 0.4) v += 0.2;
  if (p.n === 1 && Math.abs(p.v / p.h - 0.36 - (strand % 2) * 0.05) < 0.11) v += 0.18;
  return pick(C.hair, v);
};
/** 땋은 마디: 가운데에서 갈라지는 꺾쇠 무늬. */
const braid: Paint = (t) => {
  const p = on(t), c = Math.floor(Math.abs(p.u - p.w / 2) * 2), k = (((Math.floor(p.v * 2) + c) % 4) + 4) % 4;
  return pick(C.hair, 0.5 + 0.12 * t.ny - 0.06 * t.nz + (k === 0 ? -0.24 : k === 2 ? 0.14 : 0));
};
add("head", [-5.2, N + 8.4, -4.6], [5.2, N + 10.8, 4.8], hair());
add("head", [-4.2, N + 10.8, -3.4], [4.4, N + 12, 4], hair(0.08));
add("head", [-5.1, N + 1.6, 3.6], [5.1, N + 8.6, 5.2], hair(-0.04));
add("head", [-4, N + 0.4, 3.2], [4, N + 1.8, 4.8], hair(-0.14));
pair("head", [4.8, N + 5, -1.4], [5.9, N + 9.8, 4.6], hair());
pair("head", [4.7, N + 5.6, -3.4], [5.6, N + 9.6, -1.2], hair(-0.05));
pair("head", [4.7, N + 3.4, 1], [5.7, N + 5.2, 4.6], hair(-0.08));
// 앞머리: 화면 오른쪽(-X)으로 크게 넘긴다
add("head", [2.6, N + 7, -5.4], [5.4, N + 10.4, -3.8], hair(0.06), [0, 0, 10]);
add("head", [-1, N + 7.6, -5.6], [2.8, N + 10.6, -3.9], hair(0.1), [0, 0, 16]);
add("head", [-4.2, N + 7.5, -5.5], [-0.2, N + 10.6, -3.8], hair(0.05), [0, 0, -9]);
add("head", [-5.7, N + 6, -5.2], [-3.6, N + 9.8, -3.6], hair(-0.02), [0, 0, -14]);
add("head", [4.7, N + 4.4, -4.9], [5.7, N + 8.4, -3.1], hair(0.02), [0, 0, 5]);
add("head", [-5.7, N + 4, -4.9], [-4.7, N + 8.4, -3.1], hair(0.02), [0, 0, -5]);
// 삐져나온 잔머리
bar("head", [1.4, N + 11.8, -2.6], [2.4, N + 13.2, -4], 0.8, 0.8, hair(0.2));
bar("head", [-2.4, N + 11.8, 1.6], [-4, N + 12.8, 2.6], 0.8, 0.8, hair(0.1));
// 틀어 올린 머리: 땋은 머리를 한 바퀴 두르고 푸른 띠로 묶었다
add("head", [-2.4, N + 11.6, 0.6], [2.4, N + 12.6, 5.4], cloth({ ramp: C.blue }));
add("head", [-3, N + 12.4, 0], [3, N + 14.8, 6], braid);
add("head", [-2.1, N + 14.6, 0.9], [2.1, N + 16.2, 5.1], hair(0.12));
add("head", [-2.6, N + 13.2, -0.6], [2.6, N + 14.2, 6.6], braid, [0, 45, 0]);
bar("head", [3.6, N + 12.2, 2], [-4, N + 15.8, 3.6], 0.6, 0.6, gold);
bar("head", [-3.9, N + 15.7, 3.6], [-4.7, N + 16.1, 3.8], 1.2, 1.2, mat(C.silver));
bars("head", [1.6, N + 12, 5.2], [3, N + 9, 6.4], 1.4, 0.5, cloth({ ramp: C.blue }));
// 네 잎 클로버 머리핀
const leaf: Paint = (t) => C.green[t.y > N + 9 ? 3 : 2];
for (const [x, y] of [[0, 0.75], [0, -0.75], [0.75, 0], [-0.75, 0]] as const) add("head", [3.6 + x - 0.55, N + 9 + y - 0.55, -5.9], [3.6 + x + 0.55, N + 9 + y + 0.55, -5.2], leaf);
add("head", [3.35, N + 8.75, -6.1], [3.85, N + 9.25, -5.8], () => R.gold[4]);
// 두 갈래 땋은 머리: 금고리 둘로 묶어 가슴 앞에 늘어뜨렸다
pair("braidR", [4, N - 0.6, -4.2], [6, N + 4, -2], braid, [0, 0, 4]);
pair("braidR", [3.9, N - 1.4, -4.5], [6, N - 0.4, -2.3], gold);
pair("braidR", [3.8, N - 4, -4.9], [5.9, N - 1.3, -2.8], braid);
pair("braidR", [3.95, N - 6, -5], [5.65, N - 3.9, -3.2], braid);
pair("braidR", [3.85, N - 6.8, -5.1], [5.75, N - 5.9, -3.1], gold);
pair("braidR", [4.2, N - 8.2, -4.9], [5.4, N - 6.7, -3.4], hair(0.12));

// ---- 몸통: 다부지고 넓다. 비늘 갑옷 위에 흰 사제복을 걸쳤다
add("body", [-2, N - 1.4, -1.8], [2, N + 1, 2], skin(-0.14));
add("body", [-4.3, HIP, -2.7], [4.3, N - 0.8, 2.8], scaly(R.steel, 0.02));
/** 앞판: 가운데에 티모라의 은화가 수놓여 있다. */
const vest: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (HIP + 5.4);
  if (t.nz < -0.5 && x > 2 && x < 2.5) return pick(R.gold, 0.66);
  if (t.nz < -0.5 && (x < 0.5) !== (Math.abs(y) < 0.5) && x < 1.5 && Math.abs(y) < 1.5) return C.blue[2];
  return linen()(t);
};
add("body", [-2.5, HIP + 2, -3.4], [2.5, N - 1, -2.6], vest);
add("body", [-3.4, HIP + 2, 2.7], [3.4, N - 1, 3.4], linen());
// 어깨망토: 두 겹, 금단. 앞은 은화 브로치로 여몄다
add("body", [-5, N - 3, -3.3], [5, N - 0.9, 3.9], mantle);
add("body", [-3.9, N - 1.4, -3.5], [3.9, N + 0.3, 3.7], mantle);
add("body", [-4.6, N - 6.4, 3.1], [4.6, N - 2.4, 4.1], mantle);
pair("body", [0.5, N - 4.4, -3.9], [3.4, N - 1.4, -3.1], mantle, [0, 0, 8]);
const coin: Paint = (t) => {
  const p = on(t), c = Math.max(Math.abs(p.u - p.w / 2), Math.abs(p.v - p.h / 2));
  if (Math.abs(t.nz) < 0.5) return C.silver[2];
  // 테두리와 여신의 옆얼굴
  if (c > p.w / 2 - 0.5) return C.silver[p.v > p.h / 2 ? 4 : 2];
  return Math.abs(p.u - p.w / 2 + 0.1) < 0.5 && p.v > p.h * 0.28 ? C.silver[1] : C.silver[3];
};
add("body", [-1.4, N - 3.4, -4.7], [1.4, N - 0.6, -3.9], coin);
add("body", [-1, N - 3.8, -4.6], [1, N - 0.2, -4], mat(C.silver));
// 허리띠, 큰 버클, 동전 주머니, 작은 기도서, 행운의 주사위
add("body", [-4.6, HIP + 0.6, -3.1], [4.6, HIP + 2.4, 3.1], leather({ stitch: true }));
add("body", [-1.4, HIP + 0.2, -3.8], [1.4, HIP + 2.8, -3], (t) => (Math.abs(t.x) < 0.75 && Math.abs(t.y - HIP - 1.5) < 0.75 ? C.blue[3] : gold(t)));
add("body", [2, HIP - 1.8, -4.2], [4.2, HIP + 1, -2.8], (t) => (t.y > HIP + 0.2 && t.y < HIP + 0.7 ? R.gold[3] : leather({ lift: 0.16 })(t)));
add("body", [-4.4, HIP - 1.4, -4], [-2.2, HIP + 1.2, -2.9], (t) => (t.ny !== 0 || t.nx < -0.5 ? C.white[3] : Math.abs(t.x + 3.3) < 0.5 && Math.abs(t.y - HIP + 0.1) < 0.5 ? R.gold[4] : pick(C.green, light(t) - 0.12)));
const die: Paint = (t) => (on(t).side < 0.6 ? C.white[4] : R.red[2]);
add("body", [4.4, HIP - 1.6, -1.9], [5.4, HIP - 0.6, -0.9], die, [0, 20, 0]);
add("body", [4.5, HIP - 2.8, -1.2], [5.5, HIP - 1.8, -0.2], die, [0, -12, 0]);
add("body", [4.6, HIP - 0.8, -1.5], [4.9, HIP + 1, -1.2], () => R.leather[1]);
// 자락: 갑옷의 비늘 치마 위로 앞이 트인 흰 자락
add("body", [-4.4, HIP - 1.8, -2.9], [4.4, HIP + 0.8, 2.9], scaly(R.steel, -0.04));
const stole: Paint = (t) => {
  const x = Math.abs(t.x), y = Math.abs(t.y - (HIP - 3));
  if (t.nz < -0.5 && x < 1.1 && y < 1.1 && (x < 0.5 || y < 0.5)) return C.blue[x < 0.5 && y < 0.5 ? 4 : 2];
  return linen({ stripe: true })(t);
};
add("body", [-1.9, HIP - 6, -3.6], [1.9, HIP + 0.6, -3], stole);
pair("body", [2.2, HIP - 4.4, -3.2], [4.7, HIP + 0.4, -2.6], linen({ stripe: true }), [-5, 0, 4]);
pair("body", [4.2, HIP - 4.6, -2.8], [4.9, HIP + 0.4, 2.8], linen({ stripe: true }), [0, 0, 6]);
add("scarfTail", [-4.6, HIP - 3, 2.8], [4.6, HIP + 1, 3.5], linen());
add("cape", [-4.7, HIP - 6.6, 2.9], [4.7, HIP - 2.9, 3.6], linen({ stripe: true }));

// ---- 여행 보따리: 둘둘 만 담요와 말굽
add("body", [-2.9, HIP + 1.8, 4], [2.9, HIP + 6.4, 6.8], leather({ stitch: true, lift: 0.03 }));
add("body", [-3.1, HIP + 4.8, 3.9], [3.1, HIP + 6.8, 7.1], leather({ lift: 0.18 }));
const roll: Paint = (t) => {
  if (Math.abs(t.nx) > 0.5) return on(t).side < 0.6 || Math.abs(on(t).v - on(t).h / 2) < 0.4 ? C.green[2] : C.green[0];
  return Math.abs(Math.abs(t.x) - 2.4) < 0.5 ? R.leather[1] : pick(C.green, light(t, 0.12) - 0.05 + (Math.abs(Math.abs(t.x) - 4) < 0.3 ? 0.5 : 0));
};
add("body", [-5, HIP + 6.6, 4.2], [5, HIP + 9.2, 6.8], roll);
add("body", [-4.8, HIP + 6.9, 3.9], [4.8, HIP + 8.9, 7.1], roll);
pair("body", [0.9, HIP + 2.3, 6.7], [1.6, HIP + 4.4, 7.3], mat(C.silver, { lift: -0.1 }));
add("body", [-1.6, HIP + 1.7, 6.7], [1.6, HIP + 2.5, 7.3], mat(C.silver, { lift: -0.1 }));

// ---- 팔: 망토 자락이 덮은 어깨, 부푼 흰 소매, 가죽 팔목싸개, 손가락
pair("armR", [4.4, N - 2.4, -2.5], [8, N + 0.1, 2.6], mantle, [0, 0, -9]);
pair("armR", [4.5, N - 5.4, -1.9], [7.7, N - 1.8, 1.9], linen());
pair("foreR", [4.4, N - 7, -2], [7.8, N - 5, 1.9], linen());
pair("foreR", [4.7, HIP + 1.4, -1.6], [7.4, N - 6.8, 1.6], leather({ stitch: true }));
pair("foreR", [4.6, HIP + 1.2, -1.8], [7.5, HIP + 2, 1.7], gold);
pair("foreR", [4.9, HIP - 0.4, -1.4], [7.1, HIP + 1.4, 1.3], skin());
for (const z of [-0.95, 0, 0.95]) pair("foreR", [6.1, HIP - 1.3, z - 0.4], [7.1, HIP, z + 0.4], skin(0.05));
pair("foreR", [4.5, HIP - 0.5, -1.7], [5.4, HIP + 0.8, -0.8], skin(0.05));
// 왼손에는 늘 만지작거리는 은화
add("foreL", [-7.6, HIP - 2, -1.3], [-7, HIP + 0.6, 1.3], (t) => (Math.abs(t.nx) < 0.5 ? C.silver[4] : on(t).side < 0.5 || on(t).top < 0.5 || on(t).low < 0.5 ? C.silver[2] : Math.abs(t.z) < 0.5 ? C.silver[1] : C.silver[3]));

// ---- 다리: 짧고 굵은 바지, 털을 댄 장화
pair("legR", [0.2, HIP - 5.4, -2.1], [4.1, HIP, 2.1], mat(R.leather, { grain: 0.06, lift: -0.1 }));
pair("shinR", [0.4, 1.6, -1.9], [3.9, HIP - 4.8, 2], leather({ lift: -0.02 }));
pair("shinR", [0, 3.8, -2.4], [4.3, 5.6, 2.5], wool);
pair("shinR", [0.1, 0.6, -3], [4.2, 2.4, 2.2], leather({ lift: 0.06 }));
pair("shinR", [0.2, 0.6, -3.9], [4.1, 1.9, -2.9], leather({ lift: 0.2 }));
pair("shinR", [0.1, 0, -3.8], [4.2, 0.7, 2.3], () => R.dark[2]);
pair("shinR", [0.3, 2.7, -2.3], [4, 3.3, -1.7], gold);

// ---- 철퇴: 여섯 날 머리에 금테, 마른 핏자국. 손에 쥔 것과 허리에 찬 것
const G = HIP + 0.6;
const shaft: Paint = (t) => pick(C.wood, light(t) + (hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z)) > 0.7 ? 0.2 : 0));
const flange: Paint = (t) => (t.y < G - 0.9 && t.z < -11.5 && hash(Math.floor(t.z * 2), Math.floor(t.y * 2)) > 0.35 ? R.red[1] : pick(C.silver, light(t, 0.24) + 0.06));
add("blade", [5.4, G - 0.6, -10], [6.6, G + 0.6, 3], shaft);
add("blade", [5.2, G - 0.8, -1.6], [6.8, G + 0.8, 2], (t) => R.red[Math.floor(t.z * 2) % 2 ? 1 : 3]);
add("blade", [4.9, G - 1.1, 2.8], [7.1, G + 1.1, 4.2], gold);
add("blade", [4.9, G - 1.1, -10], [7.1, G + 1.1, -9], gold);
add("blade", [4.7, G - 1.3, -13.6], [7.3, G + 1.3, -9.8], mat(C.silver, { lift: -0.16 }));
for (const a of [0, 60, 120]) add("blade", [5.55, G - 2.7, -13.2], [6.45, G + 2.7, -10.2], flange, [0, 0, a], [6, G, -11.7]);
add("blade", [5.1, G - 0.9, -14.6], [6.9, G + 0.9, -13.4], gold);
add("blade", [5.6, G - 0.4, -15.4], [6.4, G + 0.4, -14.5], mat(C.silver, { lift: 0.2 }));
const A: V3 = [-5.6, HIP + 2.6, 0.8], D = [-0.1, -0.93, 0.36], at = (k: number): V3 => [A[0] + D[0] * k, A[1] + D[1] * k, A[2] + D[2] * k];
bar("hilt", at(0), at(9), 0.9, 0.9, shaft);
bar("hilt", at(-1), at(0.2), 1.6, 1.6, gold);
bar("hilt", at(3.4), at(4.4), 1.5, 1.5, leather({ lift: 0.1 }));
bar("hilt", at(6.2), at(9), 1.8, 1.8, mat(C.silver, { lift: -0.12 }));
bar("hilt", at(6.5), at(8.8), 0.7, 3.8, mat(C.silver, { edge: 0.24 }));
bar("hilt", at(6.5), at(8.8), 3.2, 0.7, mat(C.silver, { edge: 0.24 }));
bar("hilt", at(8.9), at(9.6), 1.2, 1.2, gold);

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "braidR", parent: "head", pivot: [5, N + 3.6, -3] },
  { name: "braidL", parent: "head", pivot: [-5, N + 3.6, -3] },
  { name: "armR", parent: "body", pivot: [6, N - 1, 0] },
  { name: "armL", parent: "body", pivot: [-6, N - 1, 0] },
  { name: "foreR", parent: "armR", pivot: [6, N - 5.6, 0.4] },
  { name: "foreL", parent: "armL", pivot: [-6, N - 5.6, 0.4] },
  { name: "blade", parent: "foreR", pivot: [6, G, 0] },
  { name: "hilt", parent: "body", pivot: [0, HIP, 0] },
  { name: "scarfTail", parent: "body", pivot: [0, HIP + 1, 3] },
  { name: "cape", parent: "scarfTail", pivot: [0, HIP - 3, 3.2] },
  { name: "legR", parent: "tumble", pivot: [2.1, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-2.1, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [2.1, HIP - 5, 0] },
  { name: "shinL", parent: "legL", pivot: [-2.1, HIP - 5, 0] },
];

export const vistra: ModelDef = { name: "vistra", bones, boxes, anims: hero.anims.map(flex(bones)), density: 2 };
