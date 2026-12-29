// 구름 전용 모델: 연이도에서 건너온 인간 몽크. 하늘빛 저고리와 쪽빛 바지, 붉은 댕기를 드린 긴 땋은 머리. 등에는 삿갓을 졌다.
// 맨손으로 싸운다. 일행 가운데 키가 큰 편이다.

import { figure } from "./figure";
import { hex, leather, mat, on, type Paint, pick, ramp, silk } from "./kit";

const C = {
  hair: ramp("#0e1020", "#1a1e36", "#2a3150", "#435076", "#6f84a8", "#b4cce0"),
  sky: ramp("#4a6684", "#7596b4", "#a4c2d6", "#d0e4ec", "#f6fdff"),
  white: ramp("#7c8296", "#aab2c0", "#d6dce2", "#f0f4f4", "#ffffff"),
  indigo: ramp("#10142c", "#1c2448", "#2c3a6c", "#465a94", "#7088bc"),
  red: ramp("#4a0c20", "#861a2c", "#c03038", "#e85c4c", "#ffa684"),
  straw: ramp("#4a3020", "#7c5630", "#b08444", "#d8b468", "#f6e09c"),
  jade: ramp("#1e5a50", "#3c9478", "#84cca0", "#d8f6d4"),
};
const F = figure({
  hip: 14.7, neck: 26, hair: C.hair, skin: ramp("#8a5040", "#c08466", "#e8b690", "#f8d8b6", "#fff0d6"),
  face: { lash: hex("#12122a"), brow: hex("#262c48"), eyes: "sharp", iris: [hex("#18243e"), hex("#34507a"), hex("#6c9cc0"), hex("#e4f8ff")], marks: [[31, 27, hex("#7a4636")]] },
});
const { add, pair, bar, bars, lock, H, N } = F;
const sky = (o: { lift?: number; fold?: number } = {}) => silk(C.sky, { fold: 0.07, ...o }), white = (o: { lift?: number; fold?: number } = {}) => silk(C.white, { fold: 0.04, ...o });
const indigo = (o: { lift?: number; fold?: number } = {}) => silk(C.indigo, { fold: 0.11, ...o }), red = (o: { lift?: number; fold?: number } = {}) => silk(C.red, { fold: 0.06, ...o });
const jade = mat(C.jade, { edge: 0.26, grain: 0 });

// ---- 머리: 가운데 가르마로 곱게 빗어 넘겼고, 잔머리 몇 가닥만 이마에 남았다
F.ears("round");
F.cap(1.2);
F.bangs([[4.6, 4.2, 6], [3.5, 6.3, 18], [2.1, 7.7, 30], [-1.7, 7.5, -30], [-3.2, 6, -18], [-4.6, 3.6, -6]]);
bar("head", [0.2, N + 12.2, -2], [0.2, N + 10.2, -5], 1.2, 0.8, lock(0.1));
pair("head", [4.4, N + 3.4, -4.6], [5.5, N + 9.4, -2.9], lock(0.03));
pair("head", [4.65, N - 1.6, -4.5], [5.25, N + 3.6, -3.6], lock(0.12));
pair("head", [4.4, N + 1.4, 1.4], [5.5, N + 6.4, 4.6], lock(0.02));
// 이마를 두른 흰 띠
add("head", [-5.3, N + 8.7, -5.2], [5.3, N + 9.7, 4.9], white({ lift: -0.02 }));
// 등으로 내려뜨린 한 가닥 땋은 머리와 붉은 댕기
add("hairA", [-2, N - 1.4, 4], [2, N + 2.6, 6.4], lock(0.02));
for (let i = 0; i < 4; i++) add("hairA", [-1.75 + i * 0.08, N - 3.4 - i * 2, 4.2], [1.75 - i * 0.08, N - 1.3 - i * 2, 6.4 - i * 0.1], F.plait, [0, 0, i % 2 ? 5 : -5]);
for (let i = 0; i < 4; i++) add("hairB", [-1.45 + i * 0.1, N - 11.4 - i * 1.9, 4.3], [1.45 - i * 0.1, N - 9.3 - i * 1.9, 6 - i * 0.1], F.plait, [0, 0, i % 2 ? 5 : -5]);
add("hairB", [-1.5, N - 17.8, 4.1], [1.5, N - 16.4, 6], red({ lift: 0.06 }));
bars("hairB", [0.4, N - 16.8, 6], [2.9, N - 15.6, 6.3], 0.6, 1.5, red({ lift: 0.1 }));
add("hairB", [-1.4, N - 22.4, 5], [-0.1, N - 17.4, 5.5], (t) => (on(t).low < 0.6 && on(t).n !== 1 ? C.straw[4] : red()(t)), [0, 0, -5]);
add("hairB", [0.1, N - 21.4, 5.1], [1.4, N - 17.4, 5.6], (t) => (on(t).low < 0.6 && on(t).n !== 1 ? C.straw[4] : red({ lift: 0.05 })(t)), [0, 0, 5]);

// ---- 몸: 짧은 저고리. 흰 동정과 자줏빛 깃, 길게 늘어뜨린 고름
add("body", [-2.6, H + 0.6, -1.9], [2.6, H + 5.4, 1.9], white({ lift: -0.04 }));
add("body", [-3.3, H + 4, -2.5], [3.3, N - 0.9, 2.2], sky());
add("body", [-3.1, H + 3, -2.3], [3.1, H + 4.4, 2.2], sky({ lift: -0.05 }));
const collar = (s: 1 | -1, w: number, z: number, paint: Paint) => add("body", [-w, N - 6.6, z], [w, N + 0.4, z + 0.5], paint, [0, 0, s * 27], [s * 0.4, N - 3.2, z]);
collar(-1, 0.75, -2.95, red({ lift: -0.05, fold: 0 }));
collar(1, 0.8, -3.15, red({ lift: 0, fold: 0 }));
collar(1, 0.32, -3.3, white({ lift: 0.1, fold: 0 }));
add("body", [-2.2, N - 1, -2.1], [2.2, N + 0.6, 2.3], white({ lift: 0.06, fold: 0 }));
add("body", [-2.5, N - 1.6, -2.3], [2.5, N - 0.2, 2.6], red({ lift: -0.06, fold: 0 }));
// 고름: 매듭과 두 가닥
add("body", [-2.2, N - 6.8, -3.5], [-0.9, N - 5.4, -2.8], red({ lift: 0.08, fold: 0 }));
bar("body", [-1.7, N - 6, -3.2], [0.5, N - 5.2, -3.2], 0.5, 1, red({ lift: 0.04 }));
add("body", [-2.2, H - 2.6, -3.35], [-1.2, N - 6.4, -2.95], red({ lift: 0.02 }), [0, 0, 3], [-1.7, N - 6.4, -3.1]);
add("body", [-1.3, H - 0.6, -3.45], [-0.3, N - 6.4, -3.05], red({ lift: 0.08 }), [0, 0, -5], [-0.9, N - 6.4, -3.2]);

// ---- 허리: 넓은 띠와 옥 노리개
add("body", [-2.95, H + 0.1, -2.35], [2.95, H + 2.3, 2.35], indigo({ lift: 0.04, fold: 0 }));
add("body", [-3.05, H + 0.8, -2.45], [3.05, H + 1.5, 2.45], white({ lift: 0, fold: 0 }));
add("body", [1.3, H - 0.8, -3.1], [2.7, H + 0.7, -2.4], jade, [0, 0, 45]);
add("body", [1.65, H - 4.4, -3], [2.35, H - 1.1, -2.6], (t) => (Math.floor(t.x * 6) % 2 ? C.jade[1] : C.jade[2]));
// 옆이 트인 겉자락 두 장
add("body", [-3, H - 2.6, -2.2], [3, H + 0.4, 2.2], indigo({ lift: -0.02 }));
add("body", [-2.9, H - 6.4, 2.2], [2.9, H + 0.4, 2.8], sky({ lift: -0.02, fold: 0.12 }), [5, 0, 0], [0, H + 0.4, 2.4]);
add("body", [-2.4, H - 5, -2.9], [0.8, H + 0.4, -2.3], sky({ lift: 0.03, fold: 0.12 }), [-5, 0, -4], [-1, H + 0.4, -2.5]);

// ---- 팔: 배래가 둥근 넓은 소매를 팔꿈치에서 질끈 묶고, 아래팔에는 흰 천을 감았다
pair("armR", [3.9, N - 3.4, -1.6], [6.6, N - 0.8, 1.6], sky({ lift: 0.05 }), [0, 0, -6]);
pair("armR", [3.8, N - 6.2, -1.7], [6.7, N - 2.8, 1.7], sky({ fold: 0.12 }));
pair("armR", [4.1, N - 6.5, -1.45], [6.4, N - 5.8, 1.45], red({ fold: 0 }));
const wrap: Paint = (t) => { const p = on(t); return pick(C.white, 0.5 + ((p.v + p.u * 0.35) % 1.1 < 0.34 ? -0.22 : 0.06) + 0.12 * t.ny); };
pair("foreR", [4.2, H + 1.2, -1.1], [6.2, N - 5.6, 1.1], wrap);
F.hands();
pair("foreR", [4.35, H + 0.4, -0.9], [5.95, H + 1.5, 0.9], wrap);

// ---- 다리: 통 넓은 바지를 행전으로 조여 매고 검은 신을 신었다
pair("legR", [0.2, H - 7.2, -1.9], [3.6, H, 1.9], indigo());
pair("shinR", [0.2, H - 10, -1.95], [3.6, H - 6.4, 1.95], indigo({ lift: -0.04 }));
pair("shinR", [0.5, 1.5, -1.45], [3.1, H - 9.6, 1.45], white({ lift: -0.03 }));
for (const y of [2.6, H - 10]) pair("shinR", [0.4, y, -1.58], [3.2, y + 0.55, 1.58], red({ fold: 0 }));
pair("shinR", [0.5, 0.4, -2.9], [3.1, 1.7, 1.5], silk(C.hair, { fold: 0, lift: -0.1 }));
pair("shinR", [0.9, 0.9, -3.5], [2.7, 1.9, -2.6], silk(C.hair, { fold: 0, lift: 0.06 }));
pair("shinR", [0.4, 0, -3.1], [3.2, 0.5, 1.7], white({ lift: -0.1, fold: 0 }));

// ---- 등에 진 삿갓: 겹겹이 엮은 짚. 가운데가 솟았다
const weave: Paint = (t) => { const p = on(t); return pick(C.straw, 0.52 + 0.14 * t.ny + ((Math.floor(p.u * 1.5) + Math.floor(p.v * 1.5)) % 2 ? 0.1 : -0.08) - (p.side < 0.4 ? 0.12 : 0)); };
const tilt: [number, number, number] = [-6, 0, 14], hub: [number, number, number] = [0, H + 4.4, 7];
for (const [r, z] of [[6.6, 6.7], [5, 7.4], [3.2, 8.1], [1.4, 8.8]] as const) {
  add("cape", [-r, H + 4.4 - r * 0.62, z], [r, H + 4.4 + r * 0.62, z + 0.8], weave, tilt, hub);
  add("cape", [-r * 0.62, H + 4.4 - r, z], [r * 0.62, H + 4.4 + r, z + 0.8], weave, tilt, hub);
}
add("body", [-4.2, N - 5.6, -2.8], [4.2, N - 5, -2.35], leather({ lift: 0.02 }), [0, 0, -42]);

export const gureum = F.done("gureum", [
  { name: "hairA", parent: "head", pivot: [0, N + 1.4, 5] },
  { name: "hairB", parent: "hairA", pivot: [0, N - 9.4, 5.2] },
  { name: "cape", parent: "body", pivot: [0, N - 2, 5.6] },
]);
