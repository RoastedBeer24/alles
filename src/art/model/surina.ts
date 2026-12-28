// 수리나 전용 모델 (고품질 시안). 푸른 비늘의 드래곤본 호위대장.
// 다른 캐릭터는 마디를 켜고 끄는 주인공 모델(hero.ts)을 함께 쓰지만, 이것은 한 사람만을 위해 처음부터 깎는다.
// 텍스처는 1단위에 2픽셀이고, 팔꿈치와 무릎, 꼬리 세 마디, 망토 두 마디가 따로 움직인다. 뼈의 이름은 주인공과 같아서 동작을 물려받는다.

import { hero } from "./hero";
import type { AnimDef, BoneDef, BoxDef, Key, ModelDef, RGBA, Texel, V3 } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
/** 어두운 쪽은 보라로, 밝은 쪽은 노랑이나 하늘로 기우는 색띠. */
const ramp = (...c: string[]) => c.map(hex);
const R = {
  scale: ramp("#1a2350", "#263c74", "#355c98", "#4b82b8", "#72aed4", "#aee0ee"),
  belly: ramp("#5d4a52", "#8c7268", "#b99b80", "#dcc39c", "#f3e4bf"),
  steel: ramp("#232738", "#3d4559", "#626f85", "#91a1b4", "#c3d0dc", "#f4fafc"),
  gold: ramp("#4d2a1c", "#87521f", "#c18a2e", "#ecc052", "#fff0a4"),
  red: ramp("#3a1026", "#661a2c", "#962a30", "#c4443a", "#e67450"),
  leather: ramp("#241522", "#40261f", "#63402a", "#8c5f3a", "#b98a56"),
  horn: ramp("#33262e", "#5d4a46", "#8e7763", "#c3ac88", "#efe0bb"),
  mail: ramp("#1b1f2e", "#30384a", "#4c586c", "#76859a", "#aab8c6"),
  dark: ramp("#120d18", "#1d1624", "#2c2230", "#40323c"),
};
type Ramp = RGBA[];
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 색띠에서 v(0..1)의 자리를 고른다. 단계 사이는 바둑판 무늬로 섞는다. */
const pick = (r: Ramp, v: number, odd = 0): RGBA => r[Math.max(0, Math.min(r.length - 1, Math.floor(v * (r.length - 1) + 0.5 + (odd ? 0.16 : -0.16))))];

/** 면 위에서의 자리: 가로 u와 세로 v(단위), 네 가장자리까지의 거리. */
function on(t: Texel) {
  const f = [t.fx, t.fy, t.fz], size = [0, 1, 2].map((k) => t.box.to[k] - t.box.from[k]);
  const n = f.reduce((b, q, k) => (Math.abs(q - 0.5) > Math.abs(f[b] - 0.5) ? k : b), 0), a = n === 0 ? 2 : 0, b = n === 1 ? 2 : 1;
  const u = f[a] * size[a], v = f[b] * size[b];
  return { n, u, v, w: size[a], h: size[b], side: Math.min(u, size[a] - u), top: size[b] - v, low: v, odd: (Math.floor(u * 2) + Math.floor(v * 2)) & 1 };
}
/** 빛은 앞쪽 왼편 위에서 온다. 윗면과 윗모서리는 밝고 아랫모서리는 어둡다. */
function light(t: Texel, edge = 0.16): number {
  const o = on(t);
  let v = 0.5 + 0.2 * t.ny - 0.07 * t.nz + 0.05 * t.nx;
  if (o.n !== 1) v += 0.16 * (o.v / o.h - 0.5) + (o.top < 0.5 ? edge : 0) - (o.low < 0.5 ? edge : 0);
  else v += o.side < 0.5 || o.top < 0.5 || o.low < 0.5 ? edge * 0.6 : 0;
  return v - (o.side < 0.5 && o.w > 1.6 && o.n !== 1 ? edge * 0.35 : 0);
}
type Paint = BoxDef["paint"];
const mat = (r: Ramp, o: { edge?: number; grain?: number; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  return pick(r, light(t, o.edge) + (o.lift ?? 0) + (hash(Math.floor(t.x * 2) + t.nx * 9, Math.floor(t.y * 2), Math.floor(t.z * 2) + t.nz * 9) - 0.5) * (o.grain ?? 0.08), p.odd);
};
/** 비늘: 한 줄씩 어긋나게 겹친 조각. 조각의 위는 밝고 겹친 아래는 어둡다. */
const scaly = (r: Ramp = R.scale, lift = 0): Paint => (t) => {
  const p = on(t), row = Math.floor(p.v), x = p.u + (row & 1) * 1, near = Math.floor(x / 2), fu = (x / 2) % 1, fv = p.v % 1;
  let v = light(t, 0.1) + lift + (hash(near, row, t.nx * 3 + t.nz) - 0.5) * 0.16;
  if (fv < 0.5) v -= fu < 0.25 || fu >= 0.75 ? 0.22 : 0.04;
  else if (fu >= 0.25 && fu < 0.5) v += 0.13;
  return pick(r, v);
};
/** 배와 목의 넓은 비늘판. */
const plates: Paint = (t) => pick(R.belly, light(t, 0.06) + ((((on(t).v * 2) | 0) % 3) === 0 ? -0.26 : 0.06), on(t).odd);
/** 쇠판: 비스듬히 흐르는 윤, 잔흠집, 가장자리의 금테. trim은 테의 폭(단위). */
const steel = (o: { trim?: number; rivet?: boolean; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.trim && p.n !== 1 && p.low < o.trim) return pick(R.gold, light(t, 0.1) + 0.12, p.odd);
  if (o.rivet && p.n !== 1 && Math.abs(p.side - 1.25) < 0.26 && Math.abs(p.top - 1.25) < 0.26) return R.gold[3];
  // 판마다 빛줄기 하나. 위는 밝고 아래로 갈수록 가라앉는다
  const at = p.w * 0.3 + p.v * 0.5, d = p.u - at;
  let v = light(t, 0.14) - 0.02 + (o.lift ?? 0) + (p.n === 1 ? 0.08 : 0.2 * (p.v / p.h - 0.5));
  if (p.n !== 1 && p.w > 2.8 && p.h > 2 && d > 0 && d < 1) v += 0.2;
  return pick(R.steel, v);
};
const mail: Paint = (t) => {
  const p = on(t), a = Math.floor(p.u * 2), b = Math.floor(p.v * 2);
  return pick(R.mail, light(t, 0.08) + ((a + (b >> 1)) & 1 ? 0.14 : -0.1) - (b & 1 ? 0.12 : 0));
};
/** 천: 세로 주름과 아랫단의 줄무늬, 낡은 자리. */
const cloth = (o: { stripe?: boolean; torn?: boolean } = {}): Paint => (t) => {
  const p = on(t);
  if (o.stripe && p.n !== 1 && p.low > 0.5 && p.low < 1.5) return pick(R.gold, 0.55 + (p.low < 1 ? -0.14 : 0.1), p.odd);
  const fold = Math.sin(t.x * 1.5 + Math.sin(t.y * 0.45) * 0.8) * 0.17;
  return pick(R.red, light(t, 0.1) + fold - (o.torn && p.low < 2 ? 0.16 : 0), p.odd);
};
const leather = (o: { stitch?: boolean; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.stitch && p.n !== 1 && Math.abs(Math.min(p.top, p.low) - 0.75) < 0.26 && Math.floor(p.u * 2) % 3 === 0) return R.leather[4];
  return mat(R.leather, { grain: 0.18, lift: o.lift })(t);
};
const gold = mat(R.gold, { edge: 0.26 });
/** 뿔: 마디가 지고 끝으로 갈수록 밝다. */
const horn = (from: number, to: number): Paint => (t) => {
  const ring = Math.floor(t.fz * (t.box.to[2] - t.box.from[2]) * 2) % 3 === 0;
  return pick(R.horn, light(t, 0.1) * 0.5 + from + (to - from) * t.fz - (ring ? 0.17 : 0));
};

const HIP = 11, N = 21;
const boxes: BoxDef[] = [];
let count = 0;
const add = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) =>
  void boxes.push({ name: `${bone}_b${count++}`, bone, from, to, paint, ...(rot ? { rot, pivot: pivot ?? ([0, 1, 2].map((k) => (from[k] + to[k]) / 2) as V3) } : {}) });
const flip = (b: string) => b.replace(/R$/, "L");
/** 오른쪽(+X)에 적으면 왼쪽에도 놓는다. */
const pair = (bone: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3) => {
  add(bone, from, to, paint, rot, pivot);
  add(flip(bone), [-to[0], from[1], from[2]], [-from[0], to[1], to[2]], paint, rot && [rot[0], -rot[1], -rot[2]], pivot && [-pivot[0], pivot[1], pivot[2]]);
};
/** 두 점을 잇는 막대. 블록의 +Z가 p에서 q로 간다. */
const bar = (bone: string, p: V3, q: V3, w: number, h: number, paint: Paint) => {
  const d = [0, 1, 2].map((k) => q[k] - p[k]), l = Math.hypot(...d), m = [0, 1, 2].map((k) => (p[k] + q[k]) / 2), deg = 180 / Math.PI;
  add(bone, [m[0] - w / 2, m[1] - h / 2, m[2] - l / 2], [m[0] + w / 2, m[1] + h / 2, m[2] + l / 2], paint, [-Math.asin(d[1] / l) * deg, Math.atan2(d[0], d[2]) * deg, 0], m as V3);
};
const bars = (bone: string, p: V3, q: V3, w: number, h: number, paint: Paint) => {
  bar(bone, p, q, w, h, paint);
  bar(flip(bone), [-p[0], p[1], p[2]], [-q[0], q[1], q[2]], w, h, paint);
};

// ---- 머리: 두개골, 주둥이, 턱을 따로 깎는다
const muzzle: Paint = (t) => {
  // 주둥이 옆은 입가로 갈수록 밝은 배비늘 색이 섞인다
  if (t.nz < -0.5 && Math.abs(t.x) > 0.9 && Math.abs(t.x) < 1.6 && t.y > N + 4 && t.y < N + 4.6) return R.dark[1];
  return scaly(R.scale, t.ny > 0.5 ? 0.06 : 0.02)(t);
};
add("head", [-3.6, N + 1.6, -2.4], [3.6, N + 8.6, 4], scaly());
add("head", [-4.4, N + 2.6, -2.7], [4.4, N + 7.6, 2.8], scaly());
add("head", [-3, N + 8.6, -2.2], [3, N + 9.5, 3.2], scaly(R.scale, 0.06));
add("head", [-3, N + 1, -1.6], [3, N + 2.8, 3.2], scaly(R.scale, -0.12));
// 볼과 턱관절
pair("head", [3.4, N + 1.4, -2.2], [4.7, N + 4, 1.2], scaly(R.scale, -0.03), [0, 0, 6]);
// 눈: 눈꺼풀, 호박빛 홍채, 세로 동공, 반짝임. 바깥 눈꼬리를 길게 뺀다
const eye: Paint = (t) => {
  const x = Math.abs(t.x) - 1.7, y = t.y - (N + 4.6);
  if (t.nz > -0.5) return R.scale[1];
  if (y > 2 || x > 2.4) return R.dark[0];
  if (x < 0.5) return y > 1.5 || y < 0.5 ? R.scale[1] : R.belly[4];
  if (x < 2) {
    if (x >= 1 && x < 1.5) return y > 1.5 ? R.dark[0] : R.dark[1];
    if (x < 1 && y > 1) return hex("#fffbe0");
    return y > 1.5 ? hex("#a8541c") : y > 0.5 ? hex("#f5a52a") : hex("#ffd86a");
  }
  return y > 1 ? R.dark[0] : R.belly[4];
};
pair("head", [1.7, N + 4.6, -3.1], [4.2, N + 7.1, -2.6], eye);
// 눈두덩: 안쪽이 낮아 매서운 눈매가 된다. 왼쪽 눈썹 위로 흉터가 지난다
const brow: Paint = (t) => (t.x < -2.4 && t.x > -3.1 ? R.belly[3] : scaly(R.scale, 0.12)(t));
pair("head", [1, N + 6.7, -3.9], [4.7, N + 7.9, -1.4], brow, [0, 0, 9]);
pair("head", [3.9, N + 7.2, -2.4], [5, N + 8.2, 0.4], scaly(R.scale, 0.16), [-14, 8, 9]);
add("head", [-3.05, N + 3.4, -2.95], [-2.65, N + 4.6, -2.65], () => R.belly[3], [0, 0, -8]);
// 콧등에서 코끝으로 좁아지는 주둥이
add("head", [-2.7, N + 2.5, -4.6], [2.7, N + 5.2, -2.4], muzzle);
add("head", [-2.3, N + 2.5, -6.4], [2.3, N + 4.7, -4.4], muzzle);
add("head", [-1.8, N + 2.6, -7.5], [1.8, N + 4.3, -6.2], muzzle);
add("head", [-1.1, N + 4.9, -4.8], [1.1, N + 6.4, -2.4], scaly(R.scale, 0.12), [-24, 0, 0]);
add("head", [-0.8, N + 4.5, -6.6], [0.8, N + 5.2, -4.2], scaly(R.scale, 0.14), [-10, 0, 0]);
pair("head", [0.8, N + 3.9, -7.4], [1.8, N + 4.7, -6.2], scaly(R.scale, 0.1));
// 아래턱과 이빨, 턱 가시
add("head", [-2.4, N + 1.5, -4.8], [2.4, N + 2.6, -1.6], plates);
add("head", [-1.9, N + 1.6, -6.8], [1.9, N + 2.5, -4.6], plates);
pair("head", [1.3, N + 2.1, -7.1], [1.7, N + 2.9, -6.7], () => R.horn[4]);
pair("head", [2.1, N + 2.2, -5.4], [2.5, N + 2.9, -5], () => R.horn[4]);
bar("head", [0, N + 1.7, -5.8], [0, N + 0.3, -5], 0.9, 0.8, horn(0.3, 0.5));
// 뿔: 세 마디로 뒤로 휘어 오른다. 오른쪽 뿔에는 금고리 둘
bars("head", [2.7, N + 8.2, 0], [3.9, N + 10.2, 3], 2, 2, horn(0.1, 0.3));
bars("head", [3.8, N + 9.9, 2.6], [4.9, N + 11.2, 6], 1.5, 1.5, horn(0.3, 0.5));
bars("head", [4.8, N + 11, 5.6], [5, N + 13, 8.2], 1, 1, horn(0.5, 0.75));
bar("head", [3.95, N + 10.1, 3.1], [4.2, N + 10.4, 3.9], 1.9, 1.9, gold);
bar("head", [4.35, N + 10.6, 4.4], [4.55, N + 10.8, 5], 1.7, 1.7, gold);
// 뺨의 지느러미: 뼈대 셋과 그 사이의 막
bars("head", [4.2, N + 5.8, 0.8], [7, N + 7.6, 4.2], 0.8, 0.9, horn(0.25, 0.6));
bars("head", [4.3, N + 4.3, 0.8], [6.8, N + 4.4, 4.6], 0.8, 0.9, horn(0.25, 0.6));
bars("head", [4.1, N + 2.6, 0.6], [5.9, N + 1.4, 3.8], 0.7, 0.8, horn(0.25, 0.6));
bars("head", [4.1, N + 5, 0.8], [6.3, N + 5.9, 3.8], 0.4, 1.9, mat(R.red, { lift: -0.04 }));
bars("head", [4.1, N + 3.4, 0.7], [5.9, N + 3, 3.6], 0.4, 1.7, mat(R.red, { lift: -0.1 }));
// 정수리에서 목덜미로 내려가는 가시
for (const [y, z, l] of [[9.3, -1.4, 1.5], [9.3, 0.6, 2], [8.9, 2.6, 2.1], [7.2, 3.8, 1.9], [5, 3.9, 1.7], [2.8, 3.6, 1.4]] as const) bar("head", [0, N + y, z], [0, N + y + l * (y > 8 ? 0.8 : 0.45), z + l * 0.9], 0.8, 1.2, scaly(R.scale, 0.2));

// ---- 몸통: 허리는 가늘고 가슴판이 앞으로 나온다
add("body", [-2, N - 1.6, -1.8], [2, N + 2.2, 2.2], (t) => (t.nz < -0.5 ? plates(t) : scaly(R.scale, -0.08)(t)));
add("body", [-2.7, HIP, -1.9], [2.7, HIP + 5, 1.9], mail);
add("body", [-4, HIP + 4.4, -2.4], [4, N - 0.6, 2.6], mail);
/** 가슴판: 가운데 능선, 금테, 상단의 문장(동전을 문 용). */
const breast: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (HIP + 4.6);
  if (t.nz < -0.5) {
    if (y < 0.5 || Math.abs(y - 1.2 - x * 0.45) < 0.25) return pick(R.gold, 0.62 + (t.x > 0 ? 0.12 : -0.05));
    if (Math.abs(x - 2.6) < 0.25 && Math.abs(y - 3.8) < 0.3) return R.steel[1];
    // 화살이 스친 자국
    if (t.x < -1.2 && t.x > -3 && Math.abs(y - 2.8 - (t.x + 2) * 0.6) < 0.27) return R.steel[1];
  }
  return steel()(t);
};
add("body", [-3.7, HIP + 4.6, -3.3], [3.7, N - 1.6, -2.2], breast);
pair("body", [0.4, HIP + 6, -4], [3.4, N - 2.2, -3.1], breast, [0, 5, 0]);
add("body", [-0.4, HIP + 5, -4], [0.4, N - 1.8, -3.2], gold);
add("body", [-3.5, HIP + 4.8, 2.2], [3.5, N - 1.4, 3], steel({ trim: 0.5 }));
add("body", [-2.5, HIP + 2.4, -2.6], [2.5, HIP + 4.8, -1.8], steel({ trim: 0.5, lift: -0.05 }));
pair("body", [3.5, HIP + 4.8, -2], [4.3, HIP + 6.6, 2], leather({ stitch: true }));
pair("body", [4.1, HIP + 5.4, -0.6], [4.5, HIP + 6.2, 0.4], gold);
// 습격 때 찢긴 옆구리: 사슬이 벌어진 자리를 붕대로 동여맸다
add("body", [-3, HIP + 2.2, -1.5], [-2.5, HIP + 4.6, 1.6], (t) => (Math.abs(t.z - (t.y - HIP - 3.4) * 0.6) < 0.45 ? R.red[2] : on(t).v % 1 < 0.5 ? R.belly[3] : R.belly[4]));
// 목가리개와 목도리
add("body", [-3.3, N - 1.8, -2.9], [3.3, N - 0.5, 2.9], steel({ trim: 0.5 }));
add("body", [-3.9, N - 0.9, -3.2], [3.9, N + 0.5, 3.4], cloth());
add("body", [-3, N - 0.1, -2.6], [3, N + 1.2, 2.9], cloth());
add("body", [-3.2, N - 3, -3.9], [0.6, N - 0.6, -3], cloth(), [0, 0, 18]);
add("body", [-3.8, N - 1.6, -4.2], [-2, N + 0, -3], gold, [0, 0, 45]);
add("body", [-3.3, N - 1.2, -4.45], [-2.5, N - 0.4, -4], () => hex("#7fe0ff"), [0, 0, 45]);
// 허리띠, 버클, 주머니, 물약, 단검
add("body", [-3.1, HIP + 0.6, -2.5], [3.1, HIP + 2.2, 2.5], leather({ stitch: true }));
add("body", [-1.1, HIP + 0.3, -3.1], [1.1, HIP + 2.5, -2.5], (t) => (Math.abs(t.x) < 0.5 && Math.abs(t.y - HIP - 1.4) < 0.5 ? R.leather[0] : gold(t)));
add("body", [1.5, HIP - 0.8, 2.3], [4.1, HIP + 1.8, 4.1], leather({ stitch: true, lift: 0.05 }));
add("body", [1.4, HIP + 1, 2.2], [4.2, HIP + 2, 4.3], leather({ lift: -0.12 }));
add("body", [2.5, HIP + 0.8, 4.2], [3.1, HIP + 1.4, 4.6], gold);
add("body", [2, HIP - 0.6, -3.7], [3.3, HIP + 1, -2.5], (t) => (t.nx + t.ny > 0.5 ? hex("#ff9a84") : pick(R.red, light(t) + 0.2)));
add("body", [2.3, HIP + 1, -3.4], [3, HIP + 1.8, -2.8], leather({ lift: 0.2 }));
bar("body", [-1.4, HIP + 1.2, 3], [-4, HIP - 0.4, 3.4], 1, 1.2, leather({ lift: -0.1 }));
bar("body", [-0.2, HIP + 1.9, 3], [-1.4, HIP + 1.2, 3], 0.8, 0.8, gold);
// 자락: 사슬 치마 위로 허벅지 판이 겹치고, 앞에는 상단의 문장을 단 붉은 천
add("body", [-3.9, HIP - 2, -2.5], [3.9, HIP + 0.8, 2.6], mail);
pair("body", [1.7, HIP - 2.2, -3.2], [4, HIP + 0.6, -2.4], steel(), [-7, 0, 5]);
pair("body", [1.9, HIP - 4, -3.4], [4, HIP - 1.8, -2.7], steel({ trim: 0.5 }), [-10, 0, 6]);
pair("body", [3.5, HIP - 2.4, -2], [4.3, HIP + 0.8, 1.8], steel(), [0, 0, 9]);
pair("body", [3.9, HIP - 4.2, -1.7], [4.6, HIP - 2, 1.5], steel({ trim: 0.5 }), [0, 0, 12]);
const tabard: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (HIP - 2.6);
  if (Math.abs(t.nz) > 0.5 && (Math.abs(x + Math.abs(y) - 1) < 0.27 || (x < 0.3 && Math.abs(y) < 0.3))) return R.gold[3];
  return cloth({ stripe: true })(t);
};
add("body", [-1.7, HIP - 5.6, -3.5], [1.7, HIP + 0.6, -3], tabard);

// ---- 망토: 어깨에서 두 마디로 흔들린다. 끝은 찢겨 길이가 제각각이다
add("body", [-4.2, N - 1.6, 2.6], [4.2, N - 0.2, 4], cloth());
add("scarfTail", [-4.6, N - 8, 3.2], [4.6, N - 0.8, 4], cloth());
([[-4.8, 6.2], [-2.4, 7.2], [0, 5.6], [2.4, 6.8]] as const).forEach(([x, l]) => add("cape", [x, N - 8 - l, 3.3 + (x === 0 || x === -4.8 ? 0.15 : 0)], [x + 2.4, N - 8, 4 + (x === 0 || x === -4.8 ? 0.15 : 0)], cloth({ stripe: l > 6.5, torn: true })));

// ---- 팔: 어깨판 세 겹, 사슬 소매, 팔꿈치 판, 건틀릿, 발톱 난 손가락
pair("armR", [4.5, N - 5.6, -1.4], [7, N - 0.2, 1.4], mail);
pair("armR", [4.2, N - 1.6, -2.3], [7.9, N + 0.9, 2.3], steel({ trim: 0.5, lift: 0.05 }), [0, 0, -10]);
pair("armR", [4.8, N + 0.5, -1.7], [7, N + 1.5, 1.7], steel({ lift: 0.12 }), [0, 0, -10]);
pair("armR", [5, N - 3, -2.1], [8, N - 1.2, 2.1], steel(), [0, 0, -5]);
pair("armR", [5.1, N - 4.3, -1.8], [7.6, N - 2.7, 1.8], steel({ lift: -0.08 }));
// 오른쪽 어깨에만 대장의 뿔장식
bar("armR", [6.6, N + 1, -0.6], [8.2, N + 3, 0], 1, 1, horn(0.3, 0.7));
bar("armR", [7.2, N + 0.3, 0.9], [8.9, N + 1.7, 1.5], 0.9, 0.9, horn(0.3, 0.7));
pair("foreR", [4.7, N - 6.6, -1.6], [7, N - 4.8, 1.4], steel({ lift: 0.08 }));
pair("foreR", [6.9, N - 6.3, -0.7], [7.6, N - 5.1, 0.5], gold);
pair("foreR", [4.9, HIP + 1.8, -1.2], [6.7, N - 5.6, 1.2], leather({ stitch: true }));
pair("foreR", [4.7, HIP + 2.2, -1.6], [7, N - 6.6, 0.5], steel());
pair("foreR", [4.5, HIP + 1.3, -1.7], [7.2, HIP + 2.4, 1.5], steel({ trim: 0.5, lift: 0.05 }));
pair("foreR", [4.8, HIP - 0.2, -1.3], [6.9, HIP + 1.5, 1.3], scaly(R.scale, 0.06));
for (const z of [-0.9, 0, 0.9]) {
  pair("foreR", [6, HIP - 1, z - 0.38], [6.9, HIP + 0.2, z + 0.38], scaly(R.scale, 0.1));
  pair("foreR", [5.7, HIP - 1.5, z - 0.25], [6.3, HIP - 0.8, z + 0.25], () => R.horn[1]);
}
pair("foreR", [4.4, HIP - 0.4, -1.5], [5.2, HIP + 0.8, -0.7], scaly(R.scale, 0.1));

// ---- 다리: 허벅지, 무릎판, 정강이받이, 발톱 셋 난 발
pair("legR", [0.3, HIP - 5.6, -1.9], [3.7, HIP, 1.9], (t) => (t.nz < -0.5 && on(t).side < 0.5 ? R.leather[1] : mat(R.leather, { grain: 0.14, lift: -0.08 })(t)));
pair("legR", [0.1, HIP - 3.4, -2.1], [3.9, HIP - 2.5, 2.1], leather({ lift: 0.12 }));
pair("shinR", [0.2, HIP - 6.8, -2.6], [3.8, HIP - 4.2, -0.6], steel({ lift: 0.1 }));
pair("shinR", [1.3, HIP - 6.4, -3], [2.7, HIP - 4.6, -2.4], gold);
pair("shinR", [3.6, HIP - 6.6, -1.5], [4.2, HIP - 4.6, 0.4], steel());
pair("shinR", [0.4, 1.4, -1.6], [3.6, HIP - 5, 1.8], leather({ stitch: true, lift: -0.05 }));
pair("shinR", [0.3, 1.8, -2.2], [3.7, HIP - 6.4, -0.8], (t) => (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 2) < 0.3 ? R.steel[5] : steel()(t)));
pair("shinR", [0.2, 1.2, -2], [3.8, 2.4, 2], steel({ trim: 0.5 }));
pair("shinR", [0.2, 0, -3], [3.8, 1.6, 2], scaly(R.scale, 0.02));
for (const x of [0.7, 2, 3.3]) {
  pair("shinR", [x - 0.55, 0, -4.1], [x + 0.55, 1.2, -2.8], scaly(R.scale, 0.1));
  pair("shinR", [x - 0.3, 0, -4.9], [x + 0.3, 0.7, -4], () => R.horn[1]);
}
pair("shinR", [1.6, 0, 1.8], [2.4, 0.8, 2.9], () => R.horn[1]);

// ---- 꼬리: 세 마디, 등가시
const tail: Paint = (t) => (t.ny < -0.5 ? plates(t) : scaly()(t));
bar("tail1", [0, HIP + 0.8, 1.2], [0, HIP - 4.2, 5.4], 3.6, 3.4, tail);
bar("tail2", [0, HIP - 3.8, 4.8], [0, HIP - 7.2, 9.6], 2.8, 2.6, tail);
bar("tail3", [0, HIP - 7, 9], [0, HIP - 7.6, 13.6], 2, 1.9, tail);
bar("tail3", [0, HIP - 7.5, 13.2], [0, HIP - 6.6, 16.8], 1.2, 1.2, tail);
bar("tail3", [0, HIP - 6.8, 16.2], [0, HIP - 5.4, 18.4], 0.6, 1.8, horn(0.3, 0.6));
bar("tail2", [0, HIP - 3.4, 6.6], [0, HIP - 3.2, 8.4], 0.7, 1.1, scaly(R.scale, 0.2));
bar("tail2", [0, HIP - 5, 8.8], [0, HIP - 4.8, 10.4], 0.7, 1, scaly(R.scale, 0.2));
bar("tail3", [0, HIP - 6, 11], [0, HIP - 5.4, 12.6], 0.6, 0.9, scaly(R.scale, 0.2));

// ---- 검: 피홈이 파인 칼날, 날개꼴 코등이, 푸른 보석. 손에 쥔 것과 허리에 찬 것
const edge: Paint = (t) => {
  const v = t.fy;
  if (Math.abs(t.nx) > 0.5 && v > 0.36 && v < 0.64 && t.z > -14) return R.steel[t.z % 1 > -0.5 ? 1 : 2];
  return R.steel[v > 0.8 || v < 0.2 ? 5 : (t.z * 2 + t.y * 2) % 7 > -1.5 ? 4 : 3];
};
const G = HIP + 0.9;
add("blade", [5.35, G - 1.05, -15.4], [6.05, G + 1.05, -2.6], edge);
add("blade", [5.4, G - 0.7, -17], [6, G + 0.7, -15.4], edge);
add("blade", [5.45, G - 0.35, -18.2], [5.95, G + 0.35, -17], () => R.steel[5]);
const gem: Paint = (t) => (t.fy > 0.5 ? hex("#c8f6ff") : hex("#3fa6e0"));
const grip: Paint = (t) => (Math.floor(on(t).n === 2 ? 0 : (t.box.to[2] - t.box.from[2]) * t.fz * 2) % 2 ? R.red[1] : R.red[3]);
add("blade", [5, G - 1.5, -2.9], [6.4, G + 1.5, -1.8], gold);
add("blade", [5.15, G + 1.2, -3.6], [6.25, G + 3, -2.4], gold, [18, 0, 0]);
add("blade", [5.15, G - 3, -3.6], [6.25, G - 1.2, -2.4], gold, [-18, 0, 0]);
add("blade", [4.85, G - 0.5, -2.8], [6.55, G + 0.5, -1.9], gem);
add("blade", [5.25, G - 0.5, -1.8], [6.15, G + 0.5, 2.4], grip);
add("blade", [4.95, G - 0.8, 2.4], [6.45, G + 0.8, 3.8], gold);
// 칼집은 왼쪽 허리에서 뒤로 비스듬히
const A: V3 = [-5, HIP + 1.6, -1.6], D = [-0.08, -0.52, 0.85], along = (k: number): V3 => [A[0] + D[0] * k, A[1] + D[1] * k, A[2] + D[2] * k];
bar("sheath", along(0), along(13), 1.1, 2.2, leather({ stitch: true, lift: -0.1 }));
bar("sheath", along(-0.2), along(1.6), 1.4, 2.5, gold);
bar("sheath", along(6), along(6.8), 1.3, 2.4, gold);
bar("sheath", along(11.8), along(13.8), 1.4, 2.4, gold);
bar("hilt", along(-1.3), along(-0.2), 1.2, 3.6, gold);
bar("hilt", along(-5), along(-1.3), 0.9, 1, grip);
bar("hilt", along(-6.2), along(-5), 1.4, 1.5, gold);

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [5.75, N - 1, 0] },
  { name: "armL", parent: "body", pivot: [-5.75, N - 1, 0] },
  { name: "foreR", parent: "armR", pivot: [5.75, N - 5.6, 0.4] },
  { name: "foreL", parent: "armL", pivot: [-5.75, N - 5.6, 0.4] },
  { name: "blade", parent: "foreR", pivot: [5.75, HIP + 0.8, 0] },
  { name: "scarfTail", parent: "body", pivot: [0, N - 1, 3.2] },
  { name: "cape", parent: "scarfTail", pivot: [0, N - 8, 3.5] },
  { name: "sheath", parent: "body", pivot: [0, HIP, 0] },
  { name: "hilt", parent: "body", pivot: [0, HIP, 0] },
  { name: "tail1", parent: "body", pivot: [0, HIP + 0.5, 1.6] },
  { name: "tail2", parent: "tail1", pivot: [0, HIP - 4, 5.2] },
  { name: "tail3", parent: "tail2", pivot: [0, HIP - 7, 9.3] },
  { name: "legR", parent: "tumble", pivot: [2, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-2, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [2, HIP - 5.4, 0] },
  { name: "shinL", parent: "legL", pivot: [-2, HIP - 5.4, 0] },
];

// ---- 동작: 주인공의 것에 팔꿈치, 무릎, 망토, 꼬리를 얹는다
/** 한 바퀴 도는 동안 물결치는 값. shift는 늦게 따라오는 정도(바퀴의 몇 분의 몇). */
const wave = (len: number, base: V3, amp: V3, shift = 0, times = 1): Key[] =>
  Array.from({ length: 9 }, (_, i) => {
    const s = Math.sin((i / 8 * times - shift) * 2 * Math.PI);
    return [(i / 8) * len, base[0] + amp[0] * s, base[1] + amp[1] * s, base[2] + amp[2] * s];
  });
const held = (len: number, r: V3): Key[] => [[0, ...r], [len, ...r]];
const known = new Set(bones.map((b) => b.name));
const flex = (a: AnimDef): AnimDef => {
  const L = a.length, tracks: AnimDef["tracks"] = Object.fromEntries(Object.entries(a.tracks).filter(([b]) => known.has(b))), go = a.name === "run" ? 1.6 : 1, set = (b: string, rot: Key[]) => void (tracks[b] = { rot });
  if (["walk", "run", "stalk", "sneak"].includes(a.name)) {
    // 다리가 앞으로 나올 때 무릎을 굽힌다
    set("shinR", wave(L, [-20 * go, 0, 0], [18 * go, 0, 0], 0));
    set("shinL", wave(L, [-20 * go, 0, 0], [18 * go, 0, 0], 0.5));
    set("foreR", wave(L, [22 * go, 0, 0], [8 * go, 0, 0], 0.25));
    set("foreL", wave(L, [22 * go, 0, 0], [8 * go, 0, 0], 0.75));
    set("scarfTail", wave(L, [-14 * go, 0, 0], [5, 3, 0], 0.1, 2));
    set("cape", wave(L, [-9 * go, 0, 0], [7, 0, 0], 0.35, 2));
    set("tail1", wave(L, [-5, 0, 0], [0, 9, 0], 0.1));
    set("tail2", wave(L, [-6, 0, 0], [0, 13, 0], 0.25));
    set("tail3", wave(L, [-6, 0, 0], [0, 17, 0], 0.4));
  } else {
    const calm = a.loop === "loop", w = calm ? 1 : 0.3;
    set("foreR", held(L, [a.name === "idle" ? 14 : a.name.startsWith("attack") ? 6 : 16, 0, 0]));
    set("foreL", held(L, [a.name === "idle" ? 14 : 28, 0, 0]));
    if (a.name === "guard") set("shinR", held(L, [-10, 0, 0])), set("shinL", held(L, [-14, 0, 0]));
    set("scarfTail", wave(L, [-4, 0, 0], [2 * w, 0, 0]));
    set("cape", wave(L, [-3, 0, 0], [3 * w, 0, 0], 0.2));
    set("tail1", wave(L, [0, 0, 0], [0, 7 * w, 0]));
    set("tail2", wave(L, [0, 0, 0], [0, 11 * w, 0], 0.18));
    set("tail3", wave(L, [0, 0, 0], [3 * w, 15 * w, 0], 0.36));
  }
  return { ...a, tracks };
};

export const surina: ModelDef = { name: "surina", bones, boxes, anims: hero.anims.map(flex), density: 2 };
