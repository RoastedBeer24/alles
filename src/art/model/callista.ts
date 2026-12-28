// 칼리스타 전용 모델: 여관의 티플링 악사이자 하퍼즈의 요원. 포도주빛 연미복, 등에 멘 류트, 가슴의 은빛 하프 핀.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, ramp, silk } from "./kit";

const C = {
  hair: ramp("#1e1236", "#382258", "#5c3484", "#8c4cac", "#c87ccc", "#ffc4e6"),
  wine: ramp("#320c26", "#5c1634", "#922844", "#c84a5c", "#f28a86"),
  black: ramp("#120e1c", "#201a2e", "#322a46", "#4c4266", "#7a6e98"),
  white: ramp("#8a7e9c", "#b8aec4", "#ded6e2", "#f6f0f4", "#ffffff"),
  gold: ramp("#7a4220", "#b8782a", "#e8b048", "#fcdc80", "#fff6cc"),
  silver: ramp("#4a5274", "#8790b0", "#bcc8dc", "#e8f0f8", "#ffffff"),
  horn: ramp("#1c1426", "#34263e", "#574058", "#946a80", "#e0a8a8"),
  wood: ramp("#4a2018", "#7e3c1e", "#b4662a", "#de9a44", "#f8cc80"),
};
const F = figure({
  hip: 13.4, neck: 24.4, hair: C.hair, skin: ramp("#6c3a66", "#a46292", "#d294b4", "#eebed0", "#ffe4ec"),
  face: { lash: hex("#22102e"), brow: hex("#5a2c74"), eyes: "sleepy", fang: true, iris: [hex("#8a3a14"), hex("#d8801e"), hex("#ffc648"), hex("#fff4b4")], marks: [[32, 27, hex("#5a2c58")], [33, 27, hex("#5a2c58")]] },
});
const { add, pair, bar, bars, lock, H, N, skin } = F;
const gold = mat(C.gold, { edge: 0.24, grain: 0 }), silver = mat(C.silver, { edge: 0.22, grain: 0 });
const wine = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.wine, { gold: C.gold, fold: 0.09, ...o });
const black = (o: { trim?: number; lift?: number; fold?: number } = {}) => silk(C.black, { gold: C.gold, fold: 0.05, ...o });
const white = (o: { lift?: number; fold?: number } = {}) => silk(C.white, { fold: 0.12, ...o });
const horn = (lift: number): Paint => (t) => pick(C.horn, lift + 0.1 * t.ny + (Math.floor(t.fz * 5) % 2 ? 0.08 : -0.06));

// ---- 머리: 한쪽으로 크게 쓸어 넘겨 왼쪽 어깨로 물결치며 흘러내린다
F.ears(true);
F.cap(1.2);
F.bangs([[4.5, 5.4, 8], [3.1, 7.2, 20], [1.6, 7.4, -16], [-0.2, 6.6, -22], [-2, 5.6, -24], [-3.6, 4.4, -18], [-4.8, 3.4, -8]]);
add("head", [-1.4, N + 10.6, -4.7], [4.2, N + 12.6, -1], lock(0.1), [0, 0, -10]);
pair("head", [4.4, N + 3, -4.7], [5.6, N + 9.4, -2.9], lock(0.03));
add("head", [4.6, N + 0.2, -4.5], [5.4, N + 3.2, -3.4], lock(0.12));
pair("head", [4.3, N + 1.4, 1.6], [5.5, N + 6.4, 4.6], lock(0.02));
// 어깨 앞의 물결: 마디마다 좌우로 어긋난다
([[-5.4, 1.6, 3.4], [-6.1, -1.4, 3.6], [-5.2, -4.2, 3.2], [-6, -6.8, 2.7], [-5.3, -9.2, 2]] as const).forEach(([x, y, w], i) => {
  add("braidL", [x - w / 2, N + y - 1.6, -5 + (i % 2) * 0.3], [x + w / 2, N + y + 1.5, -2.2 + (i % 2) * 0.3], lock(0.02 + i * 0.03), [0, 0, i % 2 ? 14 : -14]);
});
add("braidL", [-6.1, N - 12, -4.4], [-5, N - 9.8, -3], lock(0.2), [0, 0, 10]);
// 뒤로 흐르는 머리
add("hairA", [-4.8, N - 4, 3.4], [4.8, N + 2, 5.4], lock(0.01));
([[-4.7, 3.2, 4.4], [-1.6, 3.2, 6], [1.5, 3.2, 4.8]] as const).forEach(([x, w, l], i) => {
  add("hairB", [x, N - 4 - l, 3.6 + (i % 2) * 0.2], [x + w, N - 3.8, 5.2 + (i % 2) * 0.2], lock(0.04), [0, 0, i % 2 ? 4 : -4]);
  add("hairB", [x + 0.7, N - 6.2 - l, 3.8], [x + w - 0.6, N - 3.8 - l, 4.9], lock(0.14), [0, 0, i % 2 ? -8 : 8]);
});
// ---- 뿔: 뒤로 넘어갔다가 뺨 옆에서 앞으로 되말린다. 금고리를 끼웠다
const curl = [[3.8, 9.6, -1.6], [5.6, 11.4, 0.6], [7, 10.6, 3], [7.7, 8, 3.8], [7.8, 5.6, 2.4], [7.6, 4.8, 0.2], [7.4, 5.8, -1.6]] as const;
for (let i = 0; i < curl.length - 1; i++) {
  const [p, q] = [curl[i], curl[i + 1]], w = 2.1 - i * 0.26;
  bars("head", [p[0], N + p[1], p[2]], [q[0], N + q[1], q[2]], w, w, horn(0.12 + i * 0.13));
}
bars("head", [5.3, N + 11.1, 0.2], [5.8, N + 11.4, 0.9], 2.25, 2.25, gold);
bars("head", [7.68, N + 7.2, 3.4], [7.75, N + 6.6, 3.05], 1.6, 1.6, gold);
bars("head", [6.4, N + 4, 0.2], [6.5, N + 1.6, 0.2], 0.4, 0.4, gold);
pair("head", [6, N + 0.6, -0.3], [6.9, N + 1.8, 0.7], (t) => hex(t.fy > 0.5 ? "#ffd0e4" : "#e0508a"), [0, 0, 45]);

// ---- 몸: 검은 조끼와 흰 레이스 깃, 금단을 두른 연미복
add("body", [-2.5, H + 0.5, -1.9], [2.5, H + 5.2, 1.9], (t) => (t.nz < -0.5 && Math.abs(t.x) < 0.3 && Math.floor(t.y * 1.4) % 2 ? C.gold[3] : black({ fold: 0 })(t)));
add("body", [-3.2, H + 4.8, -2.5], [3.2, N - 1.2, 2], black({ fold: 0, lift: 0.06 }));
pair("body", [2.1, H + 2.6, -2.8], [3.7, N - 1.2, -1.7], wine({ trim: 0 }), [0, 0, 5]);
pair("body", [1.6, H + 3, -2.95], [2.1, N - 1.6, -2.4], gold, [0, 0, 7]);
pair("body", [3, H + 0.8, -2.2], [3.7, N - 1.1, 2.4], wine({ lift: -0.04 }));
add("body", [-3.6, H + 0.8, 1.7], [3.6, N - 1, 2.6], wine({ lift: -0.02 }));
pair("body", [1.5, N - 4.4, -3.3], [3.5, N - 1.1, -2.7], wine({ lift: 0.14 }), [0, 0, 20]);
add("body", [-3.6, N - 1.8, -2.2], [3.6, N - 0.7, 3], wine({ lift: 0.04 }));
pair("body", [1.8, N - 1.2, -1.8], [3.2, N + 1.2, 3], wine({ lift: 0.08 }), [0, 0, -14]);
add("body", [-2.8, N - 1, 2.3], [2.8, N + 1.5, 3.1], wine({ lift: 0.04 }), [-8, 0, 0]);
// 겹겹의 레이스와 하프를 새긴 은빛 핀
add("body", [-1.7, N - 0.9, -2.2], [1.7, N + 0.1, 1.6], white());
add("body", [-1.5, N - 2.8, -3.3], [1.5, N - 0.8, -2.4], white({ lift: 0.06 }));
add("body", [-1.2, N - 4.4, -3.5], [1.2, N - 2.6, -2.7], white({ lift: 0.02 }));
add("body", [-0.8, N - 5.6, -3.4], [0.8, N - 4.2, -2.8], white());
const pin: Paint = (t) => {
  const p = on(t), x = p.u - p.w / 2, y = p.v - p.h / 2;
  return Math.abs(t.nz) < 0.5 ? C.silver[1] : Math.hypot(x, y) > 0.8 ? C.silver[3] : Math.abs(x) < 0.2 || Math.abs(Math.abs(x) - 0.55) < 0.12 ? C.silver[4] : hex("#2c4a90");
};
add("body", [-1.05, N - 2.5, -3.9], [1.05, N - 0.4, -3.3], pin);

// ---- 허리와 자락: 앞은 짧고 뒤는 긴 검은 겹치마, 길게 갈라진 연미복 꼬리
add("body", [-2.9, H + 0.2, -2.3], [2.9, H + 1.3, 2.3], leather({ lift: 0 }));
add("body", [-0.8, H - 0.1, -2.8], [0.8, H + 1.6, -2.2], gold);
add("body", [-3.2, H - 2.6, -2.4], [3.2, H + 0.4, 2.4], black({ lift: 0.02, fold: 0.14 }));
add("body", [-3.7, H - 4.6, -2.8], [3.7, H - 2.4, 2.8], black({ lift: 0.06, fold: 0.16 }));
add("body", [-3.9, H - 5.3, -3], [3.9, H - 4.4, 3], (t) => (on(t).n === 1 ? C.wine[2] : pick(C.wine, 0.5 + 0.3 * Math.sin(t.x * 3 + t.z * 3))));
pair("body", [2.9, H - 5.6, -2.2], [3.5, H + 0.7, 2.8], wine({ trim: 0.5 }), [0, 0, 14], [2.9, H + 0.7, 0]);
pair("scarfTail", [0.3, H - 6, 2.5], [3.9, H + 0.7, 3.1], wine({ trim: 0, lift: -0.02 }), [6, 0, 5], [2, H + 0.7, 2.6]);
pair("cape", [0.7, H - 10.4, 3.2], [4.5, H - 5.8, 3.8], wine({ trim: 0.7, lift: -0.02 }), [6, 0, 5], [2.4, H - 5.8, 3.3]);
// 악보를 말아 넣은 통
bar("body", [-4, H + 0.6, -1.6], [-4.6, H - 3.6, 0.4], 1.6, 1.6, leather({ stitch: true, lift: 0.08 }));
bar("body", [-3.9, H + 1.6, -2.1], [-4, H + 0.6, -1.6], 1.1, 1.1, white({ fold: 0 }));

// ---- 팔: 어깨가 봉긋한 소매, 손목의 레이스, 검은 장갑
pair("armR", [3.7, N - 3.4, -1.7], [6.7, N - 0.8, 1.7], wine({ lift: 0.06 }), [0, 0, -6]);
pair("armR", [4.1, N - 5.9, -1.2], [6.3, N - 3, 1.2], wine());
pair("armR", [4, N - 3.8, -1.35], [6.4, N - 3.2, 1.35], gold);
pair("foreR", [4.1, H + 2.8, -1.2], [6.3, N - 5.4, 1.2], wine());
pair("foreR", [3.8, H + 2.4, -1.6], [6.6, H + 4, 1.6], wine({ trim: 0.5, lift: 0.1 }));
pair("foreR", [3.9, H + 1.4, -1.5], [6.5, H + 2.6, 1.5], white({ lift: 0.06 }));
F.hands((lift = 0) => black({ lift: lift * 2, fold: 0 }));

// ---- 다리: 검은 긴 양말과 굽 높은 포도주빛 장화
pair("legR", [0.5, H - 6.8, -1.4], [3.1, H, 1.4], black({ fold: 0, lift: -0.08 }));
pair("shinR", [0.55, 6, -1.3], [3.05, H - 6.2, 1.3], black({ fold: 0, lift: -0.08 }));
pair("shinR", [0.45, 1.8, -1.55], [3.15, 6.4, 1.5], wine({ fold: 0.04, lift: -0.08 }));
pair("shinR", [0.3, 5.9, -1.8], [3.3, 6.9, 1.8], gold);
pair("shinR", [0.45, 0.6, -2.9], [3.15, 2.1, 1.4], wine({ fold: 0, lift: -0.02 }));
pair("shinR", [0.75, 0.5, -3.6], [2.85, 1.4, -2.8], wine({ fold: 0, lift: 0.06 }));
pair("shinR", [0.5, 0, -3.3], [3.1, 0.6, -0.7], () => C.black[0]);
pair("shinR", [1, 0, 0.3], [2.6, 1, 1.6], () => C.black[0]);

// ---- 꼬리: 가늘고 길며 끝이 하트꼴이다. 가운데에 리본을 묶었다
bar("tail1", [0, H + 0.4, 1.6], [0, H - 4.6, 5.5], 1.3, 1.3, skin(-0.14));
bar("tail2", [0, H - 4.4, 5.1], [0, H - 6.6, 10], 1, 1, skin(-0.12));
bar("tail3", [0, H - 6.6, 9.7], [0, H - 3.4, 14], 0.8, 0.8, skin(-0.1));
bars("tail3", [0.1, H - 3.8, 13.6], [1.4, H - 1.6, 14.6], 1.2, 0.8, skin(-0.24));
bars("tail3", [1.2, H - 2, 14.4], [0, H + 0.2, 16.2], 1.1, 0.8, skin(-0.24));
bars("tail2", [0.4, H - 5.6, 7.6], [2.4, H - 4.6, 7.8], 0.5, 1.5, wine({ lift: 0.1 }));
add("tail2", [-0.7, H - 6.3, 7], [0.7, H - 4.9, 8.4], gold);

// ---- 류트: 등에 비스듬히 멨다
const wood: Paint = (t) => pick(C.wood, 0.56 + 0.12 * t.ny + (Math.floor(on(t).u * 1.2) % 2 ? 0.08 : -0.06));
const tilt: [number, number, number] = [0, 0, 32], hub: [number, number, number] = [0, N - 7, 6.6];
add("body", [-3.2, N - 12.4, 5.5], [3.2, N - 6.4, 8.2], wood, tilt, hub);
add("body", [-2.5, N - 13.4, 5.6], [2.5, N - 5, 7.8], wood, tilt, hub);
add("body", [-1.6, N - 5.4, 5.7], [1.6, N - 3.6, 7.2], wood, tilt, hub);
add("body", [-0.65, N - 4, 5.7], [0.65, N + 4.4, 6.7], () => C.wood[0], tilt, hub);
add("body", [-1, N + 4, 5.8], [1, N + 6.6, 7], wood, tilt, hub);
for (const y of [4.6, 5.6]) for (const s of [-1, 1]) add("body", [s * 1.4 - 0.5, N + y, 6.1], [s * 1.4 + 0.5, N + y + 0.5, 6.6], gold, tilt, hub);
add("body", [-3.9, N - 6, -2.9], [3.9, N - 5.2, -2.45], leather({ stitch: true, lift: 0.1 }), [0, 0, 40]);

// ---- 레이피어: 가는 날과 손을 감싸는 금빛 둥근 코등이
const { X, G } = F.blade(15.6, 0.42);
bar("blade", [X, G + 1.7, -2.3], [X, G + 1.5, 2], 0.35, 0.35, gold);
add("blade", [X - 1.2, G - 1.3, -2.9], [X + 1.2, G + 1.3, -2.1], gold);
add("blade", [X - 0.4, G - 2.4, -2.4], [X + 0.4, G - 1.2, -1.6], gold);
add("blade", [X - 0.42, G - 0.45, -2.1], [X + 0.42, G + 0.45, 2], (t) => C.black[Math.floor(t.fz * 9) % 2 ? 1 : 3]);
add("blade", [X - 0.65, G - 0.65, 2], [X + 0.65, G + 0.65, 3], gold);
bar("body", [-4.3, H + 1.1, -1], [-5, H - 5.4, 9], 0.7, 1.1, leather({ stitch: true, lift: -0.16 }));
bar("hilt", [-4.28, H + 1.25, -1.2], [-4.2, H + 1.7, -1.9], 1.4, 2.2, gold);
bar("hilt", [-4.2, H + 1.7, -1.9], [-4, H + 3.4, -4.4], 0.8, 0.8, black());
bar("hilt", [-4, H + 3.4, -4.4], [-3.95, H + 3.9, -5.2], 1.2, 1.2, silver);

export const callista = F.done("callista", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.6, 4] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 3.8, 4.4] },
  { name: "braidL", parent: "head", pivot: [-5.2, N + 2.6, -3.4] },
  { name: "scarfTail", parent: "body", pivot: [0, H + 0.6, 2.5] },
  { name: "cape", parent: "scarfTail", pivot: [0, H - 5.8, 3.2] },
  { name: "tail1", parent: "body", pivot: [0, H + 0.4, 1.6] },
  { name: "tail2", parent: "tail1", pivot: [0, H - 4.4, 5.3] },
  { name: "tail3", parent: "tail2", pivot: [0, H - 6.6, 9.8] },
]);
