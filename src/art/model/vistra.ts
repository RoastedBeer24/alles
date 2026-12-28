// 비스트라 전용 모델 (고품질 시안 2: 서브컬처풍). 티모라를 모시는 붉은 머리의 드워프 사제. 키가 작을 뿐 어른이다.
// 블록은 각진 채로 두고 비율과 색으로 예쁘게 만든다: 크고 맑은 눈, 갸름한 턱, 결이 흐르는 긴 머리, 잘록한 허리와 퍼지는 치마.
// 1단위에 3픽셀을 쓰고, 얼굴만 4픽셀이다.

import { hero } from "./hero";
import { flex, hash, hex, leather, light, mat, on, type Paint, pick, R, ramp, scaly, sculpt } from "./kit";
import { placeFaces } from "./faces";
import type { BoneDef, ModelDef, RGBA, V3 } from "./types";

const HIP = 11.6, N = 21.4;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  skin: ramp("#a8605a", "#d98f7c", "#f2b79c", "#fdd9c0", "#ffeddd"),
  hair: ramp("#5a1730", "#8c2434", "#b93a38", "#dc5a42", "#f28658", "#ffc792"),
  white: ramp("#7f7c9c", "#aeaac4", "#d6d2e0", "#f3eef0", "#ffffff"),
  blue: ramp("#1a2560", "#263f94", "#3a68c4", "#5f98e4", "#a6d4f8"),
  gold: ramp("#7a4a24", "#b87a2c", "#e6b04a", "#f9d980", "#fff4c4"),
  silver: ramp("#4a5274", "#8790b0", "#bcc8dc", "#e8f0f8", "#ffffff"),
  green: ramp("#1d6a44", "#35a05a", "#6cd07a", "#b8f0a0"),
  navy: ramp("#171a38", "#232a54", "#343f74", "#4c5c98"),
};
/** 천: 위에서 아래로 가라앉는 명암에 부드러운 주름 몇 줄. 얼룩은 넣지 않는다. trim은 금단의 폭. */
const silk = (r: RGBA[], o: { trim?: number; fold?: number; lift?: number } = {}): Paint => (t) => {
  const p = on(t);
  if (o.trim && p.n !== 1 && p.low < o.trim) return pick(C.gold, p.low < o.trim / 2 ? 0.45 : 0.72);
  const fold = Math.sin(p.u * 2.1 + 0.6) * (o.fold ?? 0.07);
  return pick(r, 0.62 + 0.14 * t.ny - 0.06 * t.nz + 0.03 * t.nx + (o.lift ?? 0) + (p.n === 1 ? 0 : fold + 0.16 * (p.v / p.h - 0.6)));
};
/** 주름치마: 고른 간격의 접힌 줄. */
const pleats = (r: RGBA[]): Paint => (t) => {
  const p = on(t);
  if (p.n !== 1 && p.low < 0.7) return pick(C.white, 0.8);
  const k = ((p.u % 1.6) + 1.6) % 1.6;
  return pick(r, 0.5 + 0.14 * t.ny + (p.n === 1 ? 0 : (k < 0.4 ? -0.24 : k < 0.8 ? 0.16 : 0) + 0.12 * (p.v / p.h - 0.5)));
};
const boot = (lift: number) => silk(R.leather, { fold: 0.05, lift });
const gold = mat(C.gold, { edge: 0.22, grain: 0 }), silver = mat(C.silver, { edge: 0.22, grain: 0 });

// ---- 얼굴: 표정은 faces.ts가 그린 판을 앞에 붙인다
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], skin(-0.06));
const before = boxes.length;
const faces = placeFaces(add, N, -4.3, { skin: C.skin[3], shade: C.skin[2], lash: hex("#40172c"), brow: hex("#8e2c34"), freckle: hex("#f0a48c"), iris: [hex("#0f5a50"), hex("#1f9a66"), hex("#74e094"), hex("#d8ffc4")] });
for (const b of boxes.slice(before)) b.density = 4;
// 귀 끝과 은화 귀걸이
pair("head", [4.8, N + 3, -0.9], [5.5, N + 5, 0.4], skin(-0.02), [0, -18, 0], [4.8, N + 4, -0.9]);
pair("head", [5.2, N + 1.4, -0.7], [5.5, N + 2.8, 0.5], silver);

// ---- 머리카락
/** 결이 흐르는 머리카락: 뿌리는 짙고 끝은 밝다. 정수리 둘레에 윤기가 톱니처럼 한 줄 걸린다. */
const lock = (lift = 0): Paint => (t) => {
  const p = on(t), s = Math.floor((t.nx !== 0 && p.n === 0 ? t.z : t.x) * 3 + 40), h = hash(s, Math.round(t.nx * 3 + t.nz * 5), 7);
  let v = 0.5 + 0.16 * t.ny + lift + (h > 0.8 ? 0.1 : h < 0.16 ? -0.15 : 0);
  if (p.n !== 1) {
    v += Math.max(0, N + 3 - t.y) * 0.022;
    const ring = t.y - (N + 8.9) - Math.abs((s % 6) - 3) * 0.2;
    if (ring > -0.5 && ring < 0.35) v += 0.27;
    if (p.low < 0.34) v -= 0.14;
  }
  return pick(C.hair, v);
};
/** 땋은 마디: 마디 하나가 한 블록이고, 가운데에서 갈라진다. */
const plait: Paint = (t) => {
  const p = on(t), c = Math.abs(p.u - p.w / 2);
  return pick(C.hair, 0.52 + 0.14 * t.ny + (p.n === 1 ? 0 : (p.v - c * 0.8 < 0.2 ? -0.26 : p.v - c * 0.8 > p.h - 1 ? 0.18 : 0.03)));
};
add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
pair("head", [4.6, N + 3.4, -3.2], [5.7, N + 9.4, 4.2], lock());
add("head", [-5, N + 1, 3.4], [5, N + 9.4, 4.9], lock(-0.02));
pair("head", [5.5, N + 4.8, -2], [6.2, N + 9, 0.4], lock(0.06), [0, 0, 3]);
pair("head", [5.5, N + 4, 0.8], [6.1, N + 8.7, 3], lock(0.02), [0, 0, 4]);
// 귀 뒤로 넘어가 등의 긴 머리로 이어지는 층: 앞은 짧고 뒤로 갈수록 길다
([[-1.9, 0.1, 2.6], [0, 1.6, 0.6], [1.5, 3, -1.4], [2.9, 4.6, -3.2]] as const).forEach(([z0, z1, low], i) => {
  const out = 5.5 - (i % 2) * 0.15;
  pair("head", [4.3, N + low + 1, z0], [out, N + 3.8, z1], lock(0.03));
  pair("head", [4.6, N + low, z0 + 0.35], [out - 0.15, N + low + 1.1, z1 - 0.3], lock(0.1));
});
// 앞머리: 끝이 뾰족해지는 가닥 여섯. 길이와 기울기가 저마다 다르다
([[4.2, 5.2, 7], [2.6, 6.9, 9], [0.9, 7.3, 12], [-0.7, 6.3, -4], [-2.5, 7, -10], [-4.2, 5, -8]] as const).forEach(([x, low, a], i) => {
  const z = -5 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
  add("head", [x - 1, N + 7.8, z], [x + 1, N + 10.3, z + 1.1], lock(0.05), [0, 0, a], piv);
  add("head", [x - 0.7, N + low + 0.7, z + 0.04], [x + 0.7, N + Math.max(7.9, low + 0.9), z + 0.9], lock(0.09), [0, 0, a], piv);
  add("head", [x - 0.34, N + low, z + 0.08], [x + 0.34, N + low + 0.8, z + 0.8], lock(0.15), [0, 0, a], piv);
});
// 귀 앞으로 내려온 옆머리. 오른쪽은 길게 늘어뜨리고 왼쪽은 땋은 머리로 이어진다
pair("head", [4.3, N + 3.2, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
pair("head", [4.45, N + 0.4, -4.6], [5.45, N + 3.3, -3.2], lock(0.08));
add("head", [4.6, N - 2, -4.5], [5.3, N + 0.5, -3.5], lock(0.12));
// 정수리를 두르는 땋은 머리띠
for (let i = 0; i < 6; i++) add("head", [-4.5 + i * 1.5, N + 11.1, -2.6], [-3 + i * 1.5, N + 12.3, -1.1], plait, [0, i % 2 ? 14 : -14, 0]);
pair("head", [4.9, N + 7.6, -2.6], [5.9, N + 9.4, -1.1], plait);
pair("head", [4.6, N + 9.4, -2.6], [5.6, N + 11.4, -1.1], plait);
// 뒤통수에 틀어 올린 머리와 커다란 푸른 리본
add("head", [-2.3, N + 11.6, 1.6], [2.3, N + 14, 5.8], plait);
add("head", [-1.7, N + 13.8, 2.1], [1.7, N + 15, 5.3], lock(0.12));
add("head", [-2.8, N + 12.2, 2.2], [2.8, N + 13.4, 5.2], plait, [0, 45, 0]);
const ribbon = silk(C.blue, { fold: 0.12, lift: 0.04 });
bars("head", [0.5, N + 11.6, 5.6], [4.6, N + 13.4, 5.9], 0.7, 2.6, ribbon);
bars("head", [3.6, N + 12.9, 5.8], [5.6, N + 13.7, 6], 0.6, 1.5, silk(C.blue, { lift: 0.2 }));
bars("head", [0.6, N + 11.2, 5.8], [2.6, N + 6.4, 6.6], 1.4, 0.4, ribbon);
add("head", [-0.8, N + 10.9, 5.3], [0.8, N + 12.4, 6.5], gold);
// 삐친 머리 한 가닥
bar("head", [0.4, N + 12, -0.8], [1.2, N + 13.9, -1.8], 0.6, 0.6, lock(0.14));
bar("head", [1.2, N + 13.8, -1.7], [2.8, N + 14.2, -2.9], 0.5, 0.5, lock(0.22));
// 네 잎 클로버 머리핀
const leaf: Paint = (t) => C.green[t.y > N + 9.1 ? 2 : 1];
for (const [x, y] of [[0.62, 0.62], [0.62, -0.62], [-0.62, 0.62], [-0.62, -0.62]] as const) add("head", [3.9 + x - 0.46, N + 9 + y - 0.46, -5.7], [3.9 + x + 0.46, N + 9 + y + 0.46, -5.1], leaf);
add("head", [3.65, N + 8.75, -5.95], [4.15, N + 9.25, -5.6], () => C.gold[3]);
// 등으로 흐르는 긴 머리: 두 마디로 흔들리고 끝이 갈라진다
add("hairA", [-4.7, N - 4.4, 3.5], [4.7, N + 2, 5.2], lock(0.01));
([[-4.5, 3, 4], [-1.6, 3.2, 5.4], [1.5, 3, 3.6]] as const).forEach(([x, w, l], i) => {
  add("hairB", [x, N - 4.4 - l, 3.6 + (i % 2) * 0.15], [x + w, N - 4.3, 5 + (i % 2) * 0.15], lock(0.03));
  add("hairB", [x + 0.7, N - 6 - l, 3.8], [x + w - 0.7, N - 4.3 - l, 4.8], lock(0.08));
});
// 왼쪽 어깨 앞으로 늘어뜨린 굵은 땋은 머리
for (let i = 0; i < 5; i++) {
  const w = 1.35 - i * 0.1, y = N + 0.6 - i * 1.7;
  add("braidL", [-5 - w, y - 1.8, -4.7 - i * 0.05 - w * 0.4], [-5 + w, y, -3.6 + w * 0.5], plait);
}
add("braidL", [-5.9, N - 8.7, -5], [-4.1, N - 7.8, -3.2], gold);
bar("braidL", [-5, N - 8.2, -5], [-6.8, N - 7.4, -5.2], 0.4, 1.3, ribbon);
bar("braidL", [-5, N - 8.2, -5], [-3.2, N - 7.4, -5.2], 0.4, 1.3, ribbon);
add("braidL", [-5.6, N - 10.4, -4.7], [-4.4, N - 8.6, -3.5], lock(0.14));

// ---- 몸통: 잘록한 허리, 비늘 흉갑, 어깨를 덮는 짧은 망토
add("body", [-1.3, N - 1.4, -1.3], [1.3, N + 0.6, 1.3], skin(-0.12));
add("body", [-3.2, HIP + 4.4, -2], [3.2, N - 0.8, 2], silk(C.white));
add("body", [-3, HIP + 4.8, -2.8], [3, N - 2.2, -1.8], scaly(C.silver, 0.06));
add("body", [-3.1, HIP + 4.4, -2.9], [3.1, HIP + 5, -1.8], gold);
// 푸른 허리옷: 앞에 금빛 끈
const corset: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - HIP;
  if (t.nz < -0.5 && x < 1.2 && Math.abs(((y * 0.75) % 1) - x / 1.2) < 0.24) return C.gold[3];
  return pick(C.blue, 0.45 + 0.05 * t.nx + (t.nz < -0.5 && x > 1.2 && x < 1.6 ? -0.2 : 0) + (y - 2.5) * 0.04);
};
add("body", [-2.5, HIP + 0.6, -1.9], [2.5, HIP + 4.8, 1.9], corset);
add("body", [-4, N - 3.2, -2.9], [4, N - 2.5, 3], silk(C.white, { fold: 0.16, lift: 0.1 }));
add("body", [-3.8, N - 2.6, -2.7], [3.8, N - 0.8, 2.8], silk(C.blue, { trim: 0.5 }));
add("body", [-2.7, N - 1.1, -2.2], [2.7, N - 0.5, 2.4], silk(C.blue, { lift: 0.08 }));
add("body", [-1.9, N - 0.9, -1.8], [1.9, N - 0.15, 1.8], silk(C.white, { lift: 0.08 }));
// 가슴의 리본과 티모라의 은화
bars("body", [0.5, N - 1.9, -3.2], [3.4, N - 1.2, -3.3], 0.5, 1.9, ribbon);
bars("body", [0.5, N - 2.4, -3.3], [1.7, N - 5.6, -3.5], 1, 0.4, silk(C.blue, { trim: 0.4 }));
const coin: Paint = (t) => {
  const p = on(t), a = Math.abs(p.u - p.w / 2), b = Math.abs(p.v - p.h / 2);
  if (Math.abs(t.nz) < 0.5) return C.silver[2];
  if (Math.max(a, b) > p.w / 2 - 0.4) return C.silver[p.v > p.h / 2 ? 4 : 2];
  return a + b < 0.6 ? C.blue[3] : C.silver[3];
};
add("body", [-1, N - 2.9, -4], [1, N - 0.9, -3.3], coin);
// 허리띠와 장신구: 작은 기도서, 말굽 부적, 주사위
add("body", [-2.9, HIP + 0.2, -2.3], [2.9, HIP + 1.3, 2.3], leather({ lift: 0.06 }));
add("body", [-0.8, HIP - 0.1, -2.8], [0.8, HIP + 1.6, -2.1], (t) => (Math.abs(t.x) < 0.4 && Math.abs(t.y - HIP - 0.75) < 0.4 ? C.blue[3] : gold(t)));
add("body", [-3.9, HIP - 2, -3.6], [-2.3, HIP + 0.3, -2.7], (t) => (t.ny !== 0 ? C.white[3] : Math.abs(t.x + 3.1) < 0.35 && Math.abs(t.y - HIP + 0.8) < 0.35 ? C.gold[3] : pick(C.green, 0.2)));
bar("body", [2.5, HIP + 0.4, -2.7], [2.5, HIP - 1.4, -3.2], 0.4, 0.4, gold);
add("body", [2, HIP - 2.4, -3.7], [3, HIP - 1.4, -2.7], (t) => (on(t).side < 0.36 ? C.white[4] : R.red[3]), [0, 24, 0]);

// ---- 치마: 푸른 주름치마 위로 앞이 트인 흰 겉치마가 퍼진다
add("body", [-3.3, HIP - 2.6, -2.4], [3.3, HIP + 0.4, 2.4], pleats(C.blue));
add("body", [-3.9, HIP - 5, -2.9], [3.9, HIP - 2.5, 2.9], pleats(C.blue));
const over = silk(C.white, { trim: 0.7, fold: 0.1, lift: 0.06 });
pair("body", [1.3, HIP - 5.2, -2.9], [3.7, HIP + 0.4, -2.4], over, [-10, 0, 9], [2.6, HIP + 0.4, -2.4]);
pair("body", [2.9, HIP - 5.4, -2.5], [3.4, HIP + 0.4, 2.7], over, [0, 0, 14], [2.9, HIP + 0.4, 0]);
add("scarfTail", [-3.9, HIP - 3.4, 2.4], [3.9, HIP + 0.5, 2.9], silk(C.white, { fold: 0.1, lift: 0.06 }));
add("cape", [-4.4, HIP - 7.4, 2.45], [4.4, HIP - 3.3, 3], over);

// ---- 팔: 부푼 어깨, 가는 팔, 손목에서 퍼지는 소매
pair("armR", [3.6, N - 3.6, -1.7], [6.4, N - 0.9, 1.7], silk(C.white, { fold: 0.12, lift: 0.05 }), [0, 0, -6]);
pair("armR", [3.9, N - 4.1, -1.45], [6.2, N - 3.4, 1.45], gold);
pair("armR", [4.2, N - 6, -1.1], [6.2, N - 4, 1.1], silk(C.white, { lift: -0.04 }));
pair("foreR", [4, HIP + 3.4, -1.4], [6.4, N - 5.2, 1.4], silk(C.white));
pair("foreR", [3.7, HIP + 1.6, -1.9], [6.8, HIP + 3.6, 1.9], silk(C.white, { trim: 0.7, lift: 0.06 }));
pair("foreR", [4, HIP + 1.3, -1.6], [6.5, HIP + 1.7, 1.6], () => C.blue[1]);
pair("foreR", [4.5, HIP, -0.75], [5.8, HIP + 1.6, 0.75], skin());
for (const z of [-0.5, 0, 0.5]) pair("foreR", [5.2, HIP - 0.8, z - 0.24], [5.8, HIP + 0.1, z + 0.24], skin(0.04));
pair("foreR", [4.25, HIP - 0.2, -0.95], [4.75, HIP + 0.9, -0.4], skin(0.04));
// 왼손에는 늘 만지작거리는 은화
add("foreL", [-6.5, HIP - 1.8, -1], [-6.05, HIP + 0.2, 1], (t) => (Math.abs(t.nx) < 0.5 ? C.silver[4] : on(t).side < 0.4 || on(t).top < 0.4 || on(t).low < 0.4 ? C.silver[2] : Math.abs(t.z) < 0.35 ? C.blue[3] : C.silver[3]));

// ---- 다리: 남색 타이츠와 금단을 두른 갈색 장화
pair("legR", [0.5, HIP - 5.6, -1.4], [3.3, HIP, 1.4], silk(C.navy, { fold: 0 }));
pair("shinR", [0.6, 4.6, -1.3], [3.2, HIP - 5, 1.3], silk(C.navy, { fold: 0 }));
pair("shinR", [0.4, 1.4, -1.6], [3.4, 4.9, 1.7], boot(0));
pair("shinR", [0.2, 4.5, -1.9], [3.6, 5.5, 2], silk(C.white, { trim: 0.34, lift: 0.08 }));
pair("shinR", [0.4, 0.4, -3], [3.4, 1.8, 1.7], boot(0.1));
pair("shinR", [0.35, 0, -3.1], [3.45, 0.5, -0.9], () => R.leather[0]);
pair("shinR", [0.6, 0, 0.2], [3.2, 0.5, 1.8], () => R.leather[0]);
pair("shinR", [1.4, 2.4, -2.1], [2.4, 3.3, -1.5], gold);

// ---- 철퇴: 은빛 여섯 날과 금테. 몸집에 견주어 큼직하다
const G = HIP + 0.6, X = 5.2;
add("blade", [X - 0.5, G - 0.5, -10.4], [X + 0.5, G + 0.5, 3], silk(C.white, { fold: 0 }));
add("blade", [X - 0.65, G - 0.65, -1.4], [X + 0.65, G + 0.65, 1.6], (t) => C.blue[Math.floor(t.z * 1.5 + 9) % 2 ? 1 : 3]);
add("blade", [X - 0.9, G - 0.9, 2.8], [X + 0.9, G + 0.9, 4], gold);
add("blade", [X - 1, G - 1, -10.6], [X + 1, G + 1, -9.6], gold);
add("blade", [X - 1.4, G - 1.4, -15], [X + 1.4, G + 1.4, -10.4], mat(C.silver, { lift: -0.12, grain: 0 }));
for (const a of [0, 60, 120]) {
  add("blade", [X - 0.4, G - 3.1, -14.4], [X + 0.4, G + 3.1, -11], silver, [0, 0, a], [X, G, -12.7]);
  add("blade", [X - 0.45, G - 2.3, -15], [X + 0.45, G + 2.3, -14.3], gold, [0, 0, a], [X, G, -14.6]);
}
add("blade", [X - 0.7, G - 0.7, -16.2], [X + 0.7, G + 0.7, -14.9], (t) => C.blue[t.y > G ? 4 : 2]);
const A: V3 = [-4.4, HIP + 1.6, 1.6], D = [-0.2, -0.9, 0.39], at = (k: number): V3 => [A[0] + D[0] * k, A[1] + D[1] * k, A[2] + D[2] * k];
bar("hilt", at(-1), at(6), 0.8, 0.8, silk(C.white, { fold: 0 }));
bar("hilt", at(-1.8), at(-0.8), 1.3, 1.3, gold);
bar("hilt", at(5.2), at(8), 1.7, 1.7, mat(C.silver, { lift: -0.12, grain: 0 }));
bar("hilt", at(5.4), at(7.7), 0.6, 3.6, silver);
bar("hilt", at(5.4), at(7.7), 3.2, 0.6, silver);

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  ...faces.map((name): BoneDef => ({ name, parent: "head", pivot: [0, N, 0] })),
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 4.2, 4.2] },
  { name: "braidL", parent: "head", pivot: [-5, N + 0.8, -3.8] },
  { name: "armR", parent: "body", pivot: [5.2, N - 1.4, 0] },
  { name: "armL", parent: "body", pivot: [-5.2, N - 1.4, 0] },
  { name: "foreR", parent: "armR", pivot: [5.2, N - 5.6, 0.3] },
  { name: "foreL", parent: "armL", pivot: [-5.2, N - 5.6, 0.3] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "hilt", parent: "body", pivot: [0, HIP, 0] },
  { name: "scarfTail", parent: "body", pivot: [0, HIP + 0.4, 2.5] },
  { name: "cape", parent: "scarfTail", pivot: [0, HIP - 3.3, 2.7] },
  { name: "legR", parent: "tumble", pivot: [1.9, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.9, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.9, HIP - 5.3, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.9, HIP - 5.3, 0] },
];

export const vistra: ModelDef = { name: "vistra", bones, boxes, anims: hero.anims.map(flex(bones)), density: 3 };
