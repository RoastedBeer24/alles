// 수리나 전용 모델 (고품질 시안 2: 서브컬처풍). 상단의 호위대장인 푸른 용인.
// 드래곤본은 용의 머리가 아니라 사람의 얼굴을 한 용인으로 그린다: 뿔, 지느러미 귀, 뺨과 목의 비늘, 비늘 덮인 손과 꼬리가 용의 자취다.
// 비스트라보다 다리가 길고 눈매가 날카롭다. 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { placeFaces } from "./faces";
import { heroAnims } from "./strides";
import { flex, hex, horn, leather, mail, mat, on, type Paint, pick, R, ramp, scaly, sculpt, silk, steel, strands } from "./kit";
import type { BoneDef, ModelDef, V3 } from "./types";

const HIP = 12.8, N = 23.6;
const { boxes, add, pair, bar, bars } = sculpt();
const C = {
  skin: ramp("#8f5f70", "#c98d8c", "#ecb9a8", "#fbdccb", "#fff0e6"),
  hair: ramp("#171c4c", "#25357c", "#3a5cae", "#5a8cd4", "#90c4f0", "#dcf6ff"),
  scale: ramp("#1c2a66", "#2c4c96", "#4478c0", "#6cabe0", "#a8e0f6"),
  fin: ramp("#2a3c8c", "#3f6fc4", "#64b4e6", "#b4f0f8"),
  plate: ramp("#3a4264", "#67749c", "#9fb0cc", "#d2deec", "#f4f9ff", "#ffffff"),
  navy: ramp("#12152e", "#1c2248", "#2a3466", "#3e4d8a", "#5e70b0"),
  red: ramp("#4e1230", "#8a1f38", "#c23440", "#e75a4e", "#ff9a78"),
};
const gold = mat(R.gold, { edge: 0.24, grain: 0 });
const plate = (o: { trim?: number; lift?: number } = {}) => steel({ ramp: C.plate, ...o });
const navy = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.navy, o);
const red = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.red, { fold: 0.12, ...o });
const scale = (lift = 0) => scaly(C.scale, lift);
const lock = strands(C.hair, N);
const skin = (lift = 0): Paint => (t) => pick(C.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);

// ---- 얼굴
for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], skin(-0.06));
const S = C.scale, scar = hex("#d98a86");
const before = boxes.length;
const faces = placeFaces(add, N, -4.3, {
  skin: C.skin[3], shade: C.skin[2], lash: hex("#1b1a40"), brow: hex("#2b3f8a"), eyes: "drake", fang: true,
  iris: [hex("#8e3f16"), hex("#dc7f1c"), hex("#ffc040"), hex("#fff0a0")],
  // 뺨의 비늘: 눈꼬리 아래로 흩어지는 옅은 조각 몇 개. 왼쪽 뺨에는 옛 흉터
  marks: [
    ...["..a..", ".aba.", "..b.a", "a..ab", "ba..b", ".b..."].flatMap((row, j) => [...row].flatMap((ch, i) => (ch === "." ? [] : [2 + i, 37 - i].map((x) => [x, 24 + j, S[ch === "a" ? 4 : 3]])))),
    [30, 25, scar], [30, 26, scar], [29, 27, scar], [29, 28, scar], [29, 29, scar], [28, 30, scar],
  ],
}, boxes);
for (const b of boxes.slice(before)) b.density = 4;

// ---- 지느러미 귀: 뼈대 셋과 물빛 막
const fin: Paint = (t) => pick(C.fin, 0.2 + 0.7 * t.fz + (on(t).low < 0.4 ? -0.2 : 0));
bars("head", [4.8, N + 5.6, 0], [8.6, N + 8.2, 3.4], 0.6, 0.7, scale(0.1));
bars("head", [4.8, N + 4.6, 0], [8, N + 5.2, 3.8], 0.55, 0.6, scale(0.1));
bars("head", [4.7, N + 3.6, 0], [6.6, N + 2.6, 3], 0.5, 0.6, scale(0.1));
bars("head", [4.8, N + 5.2, 0.1], [7.9, N + 6.6, 3.3], 0.3, 1.7, fin);
bars("head", [4.8, N + 4.1, 0.1], [6.9, N + 3.9, 3], 0.3, 1.3, fin);
bars("head", [5.4, N + 3.4, -0.1], [5.5, N + 1.8, 0.1], 0.5, 0.5, gold);

// ---- 뿔: 관자놀이 위에서 뒤로 미끈하게 휘어 오른다
bars("head", [3.4, N + 9, -1.2], [4.8, N + 11.2, 1.6], 1.9, 1.9, horn(0.02, 0.15));
bars("head", [4.7, N + 11, 1.2], [5.7, N + 12.3, 4.6], 1.5, 1.5, horn(0.15, 0.35));
bars("head", [5.6, N + 12.2, 4.2], [5.6, N + 14, 7.2], 1.1, 1.1, horn(0.35, 0.6));
bars("head", [5.6, N + 13.8, 6.8], [5.1, N + 16, 8.6], 0.65, 0.65, horn(0.6, 0.9));
bars("head", [4.8, N + 11.1, 1.5], [5.05, N + 11.4, 2.3], 1.85, 1.85, gold);

// ---- 머리카락: 한쪽으로 쓸어 넘긴 앞머리와 높이 묶어 길게 늘어뜨린 머리
add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04));
add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
pair("head", [4.6, N + 6, -3.2], [5.7, N + 9.4, 4.2], lock());
add("head", [-5, N + 1.4, 3], [5, N + 9.4, 4.7], lock(-0.02));
pair("head", [4.3, N + 2.4, 1.6], [5.4, N + 6.2, 4.4], lock(0.02));
pair("head", [4.5, N + 0.6, 2.4], [5.2, N + 2.6, 4.2], lock(0.08));
([[-4.4, -1.4], [-1.6, -2.6], [1.4, -1.8]] as const).forEach(([x, low]) => add("head", [x, N + low, 3.1], [x + 3, N + 1.6, 4.5], lock(0.05)));
// 앞머리 가닥: 가르마(화면 왼쪽)에서 오른쪽으로 쓸려 내려온다
([[4.4, 5.4, 10], [3, 7.4, 16], [1.5, 7.6, -14], [-0.2, 7, -18], [-1.9, 6.3, -20], [-3.5, 5.6, -17], [-4.6, 4.6, -8]] as const).forEach(([x, low, a], i) => {
  const z = -5.05 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
  add("head", [x - 0.95, N + 7.9, z], [x + 0.95, N + 10.4, z + 1.1], lock(0.05), [0, 0, a], piv);
  add("head", [x - 0.65, N + low + 0.7, z + 0.04], [x + 0.65, N + Math.max(8, low + 0.9), z + 0.9], lock(0.1), [0, 0, a], piv);
  add("head", [x - 0.32, N + low - 0.1, z + 0.08], [x + 0.32, N + low + 0.8, z + 0.8], lock(0.17), [0, 0, a], piv);
});
// 옆머리는 턱 아래까지 가늘어진다
pair("head", [4.4, N + 3, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
pair("head", [4.6, N + 0.2, -4.6], [5.45, N + 3.1, -3.3], lock(0.1));
pair("head", [4.8, N - 2, -4.5], [5.3, N + 0.4, -3.6], lock(0.18));
// 정수리의 삐친 가닥
bar("head", [-0.6, N + 12, -1.4], [-1.8, N + 13.4, -2.8], 0.6, 0.6, lock(0.16));
// 높이 묶은 머리: 금빛 고리와 붉은 끈, 두 마디로 흔들리는 긴 가닥
add("head", [-1.9, N + 9, 3.6], [1.9, N + 12.6, 5], lock(0.05));
bar("head", [0, N + 10.9, 4.4], [0, N + 11.3, 5.7], 2.6, 2.6, gold);
bars("head", [0.8, N + 11.2, 5.4], [3.4, N + 9, 6.4], 0.4, 1.1, red({ trim: 0.3 }));
add("hairA", [-2, N + 8.4, 4.9], [2, N + 12.4, 7.3], lock(0.06));
add("hairA", [-2.6, N + 1, 5.3], [2.6, N + 9, 7.6], lock(0.03));
add("hairA", [-1.6, N + 2, 7.3], [1.6, N + 10.4, 8.2], lock(0.1));
add("hairB", [-2.3, N - 5.6, 5.5], [2.3, N + 1.2, 7.4], lock(0.03));
add("hairB", [-2.9, N - 3.4, 5.9], [-1.9, N + 1, 7.1], lock(0.1));
add("hairB", [1.9, N - 4.4, 5.9], [2.9, N + 1, 7.1], lock(0.1));
add("hairB", [-1.5, N - 8.2, 5.8], [0.4, N - 5.4, 7.2], lock(0.08));
add("hairB", [0.3, N - 7.2, 5.7], [1.6, N - 5.4, 7.1], lock(0.12));
add("hairB", [-1, N - 9.8, 6.1], [-0.1, N - 8, 6.9], lock(0.16));

// ---- 몸통: 남색 옷 위에 매끈한 흉갑
add("body", [-1.4, N - 1.6, -1.3], [1.4, N + 0.6, 1.4], (t) => (Math.abs(t.nx) > 0.5 || Math.abs(t.x) > 1 ? scale(0.1)(t) : skin(-0.12)(t)));
add("body", [-2.6, HIP + 0.4, -1.9], [2.6, HIP + 5.4, 1.9], navy({ fold: 0 }));
add("body", [-3.3, HIP + 4.8, -2.1], [3.3, N - 1, 2.2], navy({ fold: 0 }));
/** 흉갑: 가운데 능선과 금테, 상단의 문장. */
const breast: Paint = (t) => {
  const x = Math.abs(t.x), y = t.y - (HIP + 5);
  if (t.nz < -0.5 && (y < 0.4 || Math.abs(y - 0.9 - x * 0.55) < 0.2)) return R.gold[x < 1.6 ? 4 : 3];
  return plate()(t);
};
add("body", [-3.2, HIP + 5, -2.9], [3.2, N - 1.5, -2], breast);
add("body", [-2.5, HIP + 6, -3.4], [2.5, N - 2, -2.8], breast);
add("body", [-2.4, HIP + 3, -2.4], [2.4, HIP + 5.1, -1.8], plate({ trim: 0.4, lift: -0.06 }));
add("body", [-3.1, HIP + 5, 2], [3.1, N - 1.4, 2.7], plate({ trim: 0.4 }));
pair("body", [3.1, HIP + 5.2, -1.6], [3.6, HIP + 6.8, 1.6], leather({ lift: 0.06 }));
// 붉은 목도리: 목을 두르고 두 갈래가 등 뒤로 날린다
add("body", [-3.5, N - 1.9, -2.9], [3.5, N - 0.6, 3.1], red());
add("body", [-2.7, N - 0.9, -2.3], [2.7, N + 0.2, 2.6], red({ lift: 0.1 }));
add("body", [-2.9, N - 2.7, -3.6], [0.8, N - 1.1, -2.7], red({ lift: 0.06 }), [0, 0, 14]);
add("body", [1, N - 2.7, -3.9], [2.4, N - 1.3, -3.1], gold, [0, 0, 45]);
add("body", [1.35, N - 2.35, -4.15], [2.05, N - 1.65, -3.7], (t) => hex(t.fy > 0.5 ? "#d8fbff" : "#5cc4f0"), [0, 0, 45]);
bar("scarfTail", [2.4, N - 1.2, 2.8], [3.4, N - 7.4, 4.4], 1.9, 0.5, red({ lift: 0.04 }));
bar("scarfTail", [-2.4, N - 1.2, 2.8], [-3.6, N - 6.2, 4.2], 1.7, 0.5, red({ lift: 0.04 }));
bar("cape", [3.4, N - 7.2, 4.3], [4, N - 12.6, 5.2], 2.1, 0.45, red({ lift: 0.1 }));
bar("cape", [-3.6, N - 6, 4.1], [-4.2, N - 10.6, 5], 1.9, 0.45, red({ lift: 0.1 }));
bar("cape", [4, N - 12.4, 5.2], [4.1, N - 13.6, 5.4], 1.5, 0.4, gold);
bar("cape", [-4.2, N - 10.4, 5], [-4.3, N - 11.6, 5.2], 1.4, 0.4, gold);
// 허리띠와 물약, 주머니
add("body", [-2.9, HIP + 0.4, -2.3], [2.9, HIP + 1.6, 2.3], leather({ lift: 0.04 }));
add("body", [-1, HIP + 0.1, -2.9], [1, HIP + 1.9, -2.2], (t) => (Math.abs(t.x) < 0.45 && Math.abs(t.y - HIP - 1) < 0.45 ? C.fin[2] : gold(t)));
add("body", [1.8, HIP - 0.8, -3.2], [2.9, HIP + 0.6, -2.2], (t) => pick(C.red, 0.55 + 0.25 * t.ny + 0.3 * (t.fy - 0.5)));
add("body", [2, HIP + 0.6, -3], [2.7, HIP + 1.2, -2.4], leather({ lift: 0.2 }));
// 자락: 앞이 트인 남색 겉옷이 금단을 두르고 퍼진다. 가운데에는 문장을 단 붉은 천
add("body", [-3.1, HIP - 2, -2.2], [3.1, HIP + 0.6, 2.2], mail);
const coat = navy({ trim: 0.6, fold: 0.12, lift: 0.04 });
pair("body", [1.5, HIP - 6.2, -2.7], [3.7, HIP + 0.5, -2.2], coat, [-8, 0, 9], [2.6, HIP + 0.5, -2.2]);
pair("body", [2.9, HIP - 7, -2.3], [3.4, HIP + 0.5, 2.4], coat, [0, 0, 12], [2.9, HIP + 0.5, 0]);
pair("body", [0.7, HIP - 7.6, 2.2], [3.7, HIP + 0.5, 2.7], coat, [10, 0, 7], [2.2, HIP + 0.5, 2.2]);
pair("body", [3.1, HIP - 2.6, -1.9], [3.8, HIP + 0.7, 1.9], plate({ trim: 0.5 }), [0, 0, 15], [3.1, HIP + 0.7, 0]);
add("body", [-1.4, HIP - 5.4, -2.95], [1.4, HIP + 0.4, -2.5], (t) => {
  const d = Math.abs(t.x) + Math.abs(t.y - (HIP - 2.6));
  return Math.abs(t.nz) > 0.5 && ((d > 0.7 && d < 1.1) || d < 0.35) ? R.gold[4] : red({ trim: 0.6 })(t);
});

// ---- 팔: 남색 소매, 겹친 어깨판, 손목 갑옷, 비늘 덮인 손
pair("armR", [4, N - 5.8, -1.2], [6.3, N - 1, 1.2], navy({ fold: 0.04, lift: 0.04 }));
pair("armR", [3.7, N - 3.2, -1.8], [6.9, N - 0.8, 1.8], plate({ trim: 0.4 }), [0, 0, -9]);
pair("armR", [4, N - 4.4, -1.6], [6.9, N - 3, 1.6], plate({ trim: 0.4, lift: -0.06 }), [0, 0, -5]);
// 오른쪽 어깨에는 대장의 큰 어깨판
add("armR", [3.8, N - 1.5, -2.1], [7.4, N + 0.1, 2.1], plate({ trim: 0.45, lift: 0.04 }), [0, 0, -12]);
add("armR", [4.9, N - 1.9, -2.6], [6.5, N - 0.4, -2], gold, [0, 0, 33]);
pair("foreR", [4.1, HIP + 3.6, -1.1], [6.2, N - 5.4, 1.1], navy({ fold: 0.04 }));
pair("foreR", [3.9, HIP + 1.4, -1.45], [6.4, HIP + 4.4, 1.45], plate({ trim: 0.45 }));
pair("foreR", [3.8, HIP + 3.9, -1.55], [6.5, HIP + 4.5, 1.55], gold);
pair("foreR", [4.5, HIP, -0.8], [5.9, HIP + 1.5, 0.8], scale(0.08));
for (const z of [-0.52, 0, 0.52]) {
  pair("foreR", [5.2, HIP - 0.8, z - 0.25], [5.85, HIP + 0.1, z + 0.25], scale(0.12));
  pair("foreR", [5.15, HIP - 1.25, z - 0.17], [5.6, HIP - 0.7, z + 0.17], () => R.horn[1]);
}
pair("foreR", [4.2, HIP - 0.2, -1], [4.75, HIP + 0.9, -0.45], scale(0.12));

// ---- 다리: 짙은 바지와 무릎까지 오는 은빛 장화
pair("legR", [0.4, HIP - 6.4, -1.5], [3.2, HIP, 1.5], navy({ fold: 0, lift: -0.06 }));
pair("legR", [0.3, HIP - 4.4, -1.6], [3.3, HIP - 3.7, 1.6], leather({ lift: 0.1 }));
pair("shinR", [0.55, 4, -1.35], [3.05, HIP - 5.8, 1.35], navy({ fold: 0, lift: -0.06 }));
pair("shinR", [0.4, 1.6, -1.6], [3.2, HIP - 6.8, 1.6], plate({ lift: -0.02 }));
pair("shinR", [0.3, HIP - 7.2, -1.9], [3.3, HIP - 6.4, 1.8], gold);
pair("shinR", [0.9, HIP - 7, -2.2], [2.7, HIP - 4.8, -1.3], plate({ lift: 0.1 }));
pair("shinR", [0.35, 0.4, -3], [3.25, 1.9, 1.7], plate({ trim: 0.4 }));
pair("shinR", [0.8, 0.4, -3.7], [2.8, 1.4, -2.9], plate({ lift: 0.08 }));
pair("shinR", [0.35, 0, -3.1], [3.25, 0.5, -0.8], () => C.navy[0]);
pair("shinR", [0.6, 0, 0.2], [3, 0.5, 1.8], () => C.navy[0]);

// ---- 꼬리: 겉옷의 트임으로 나와 세 마디로 흔들리고, 끝에 지느러미가 달렸다
const tail: Paint = (t) => (t.ny < -0.5 ? pick(R.belly, 0.7) : scale()(t));
bar("tail1", [0, HIP + 0.6, 1.4], [0, HIP - 4.6, 5.6], 2.6, 2.5, tail);
bar("tail2", [0, HIP - 4.2, 5], [0, HIP - 8, 9.6], 2.1, 2, tail);
bar("tail3", [0, HIP - 7.8, 9], [0, HIP - 8.6, 13.4], 1.5, 1.5, tail);
bar("tail3", [0, HIP - 8.6, 13], [0, HIP - 7.2, 16.4], 0.9, 0.9, tail);
bar("tail3", [0, HIP - 7.6, 14.6], [0, HIP - 4.4, 18.6], 0.35, 2.2, fin);
bar("tail3", [0, HIP - 8.4, 14.6], [0, HIP - 8, 18], 0.35, 1.5, fin);

// ---- 검: 피홈이 파인 칼날, 날개꼴 코등이, 푸른 보석. 손에 쥔 것과 허리에 찬 것
const edge: Paint = (t) => {
  const v = t.fy;
  if (Math.abs(t.nx) > 0.5 && v > 0.36 && v < 0.64 && t.z > -14) return R.steel[t.z % 1 > -0.5 ? 1 : 2];
  return R.steel[v > 0.8 || v < 0.2 ? 5 : (t.z * 2 + t.y * 2) % 7 > -1.5 ? 4 : 3];
};
const G = HIP + 0.7, X = 5.2;
add("blade", [X - 0.35, G - 1.05, -15.4], [X + 0.35, G + 1.05, -2.6], edge);
add("blade", [X - 0.3, G - 0.7, -17], [X + 0.3, G + 0.7, -15.4], edge);
add("blade", [X - 0.25, G - 0.35, -18.2], [X + 0.25, G + 0.35, -17], () => R.steel[5]);
const gem: Paint = (t) => (t.fy > 0.5 ? hex("#c8f6ff") : hex("#3fa6e0"));
const grip: Paint = (t) => (Math.floor(on(t).n === 2 ? 0 : (t.box.to[2] - t.box.from[2]) * t.fz * 2) % 2 ? R.red[1] : R.red[3]);
add("blade", [X - 0.7, G - 1.5, -2.9], [X + 0.7, G + 1.5, -1.8], gold);
add("blade", [X - 0.55, G + 1.2, -3.6], [X + 0.55, G + 3, -2.4], gold, [18, 0, 0]);
add("blade", [X - 0.55, G - 3, -3.6], [X + 0.55, G - 1.2, -2.4], gold, [-18, 0, 0]);
add("blade", [X - 0.85, G - 0.5, -2.8], [X + 0.85, G + 0.5, -1.9], gem);
add("blade", [X - 0.45, G - 0.5, -1.8], [X + 0.45, G + 0.5, 2.4], grip);
add("blade", [X - 0.75, G - 0.8, 2.4], [X + 0.75, G + 0.8, 3.8], gold);
// 칼집은 왼쪽 허리에서 뒤로 비스듬히
const A: V3 = [-4.7, HIP + 1.4, -1.4], D = [-0.08, -0.52, 0.85], along = (k: number): V3 => [A[0] + D[0] * k, A[1] + D[1] * k, A[2] + D[2] * k];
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
  ...faces.map((name): BoneDef => ({ name, parent: "head", pivot: [0, N, 0] })),
  { name: "hairA", parent: "head", pivot: [0, N + 11, 5.3] },
  { name: "hairB", parent: "hairA", pivot: [0, N + 1, 6.4] },
  { name: "armR", parent: "body", pivot: [5.2, N - 1.4, 0] },
  { name: "armL", parent: "body", pivot: [-5.2, N - 1.4, 0] },
  { name: "foreR", parent: "armR", pivot: [5.2, N - 5.7, 0.3] },
  { name: "foreL", parent: "armL", pivot: [-5.2, N - 5.7, 0.3] },
  { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  { name: "scarfTail", parent: "body", pivot: [0, N - 1, 2.8] },
  { name: "cape", parent: "scarfTail", pivot: [0, N - 6.8, 4.2] },
  { name: "sheath", parent: "body", pivot: [0, HIP, 0] },
  { name: "hilt", parent: "body", pivot: [0, HIP, 0] },
  { name: "tail1", parent: "body", pivot: [0, HIP + 0.4, 1.6] },
  { name: "tail2", parent: "tail1", pivot: [0, HIP - 4.4, 5.3] },
  { name: "tail3", parent: "tail2", pivot: [0, HIP - 7.9, 9.3] },
  { name: "legR", parent: "tumble", pivot: [1.8, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.8, HIP, 0] },
  { name: "shinR", parent: "legR", pivot: [1.8, HIP - 6, 0] },
  { name: "shinL", parent: "legL", pivot: [-1.8, HIP - 6, 0] },
];

export const surina: ModelDef = { name: "surina", bones, boxes, anims: heroAnims.map(flex(bones)), density: 3 };
