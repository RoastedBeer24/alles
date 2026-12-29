// 크래그모 성의 돌과 쇠: 성벽과 방벽의 토막, 정문의 탑, 들어 올리는 다리, 쓰러진 탑, 투석기 따위.
// 약속은 props.ts와 같다. 성벽과 방벽은 두 칸(64)짜리 토막을 이어 세운다: 길이는 x 방향이고, 바깥이 +Z다.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { boards, box, plain, side, stones, wrap, type Paint } from "./places";
import { around, model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, V3 } from "./types";

/** 성벽의 돌: 크고 밝으며, 위에서 비가 흘러내린 자국과 이끼가 있다. */
const ashlar = (seed: number, l = 0.52, moss = 0.24): Paint => {
  const lay = stones(l, seed, 10, 20, C.rock, moss);
  return (t) => {
    const c = lay(t);
    if (Math.abs(t.ny) > 0.5) return c;
    const run = noise2(side(t) * 0.22, 3.1, seed + 9);
    return run > 0.32 && t.fy < 0.2 + run * 0.7 ? [c[0] * 0.84, c[1] * 0.86, c[2] * 0.9, 255] : c;
  };
};

/** 성벽 토막. tops는 왼쪽부터 네 칸의 높이. */
function wall(name: string, tops: number[], thick: number, seed: number, more: BoxDef[] = []): ModelDef {
  const n = tops.length, w = 64 / n, face = ashlar(seed);
  // 같은 높이로 이웃한 칸은 한 덩어리로 묶는다
  const out: BoxDef[] = [];
  for (let i = 0; i < n; ) {
    let j = i + 1;
    while (j < n && tops[j] === tops[i]) j++;
    out.push(box(`w${i}`, [(i ? -32 : -33.6) + i * w, -SINK * 3, -thick / 2], [(j < n ? -32 : -30.4) + j * w, tops[i], thick / 2], face));
    i = j;
  }
  return model(name, [...out, ...more]);
}
const merlons = (y: number, thick: number, seed: number): BoxDef[] => [-1, 1].map((q) => box(`m${q}`, [q * 16 - 8, y, thick / 2 - 8], [q * 16 + 8, y + 15, thick / 2 + 1], ashlar(seed, 0.56)));
const slit = (y: number, thick: number): BoxDef => box("slit", [-2.4, y, thick / 2], [2.4, y + 26, thick / 2 + 0.6], (t) => tone(C.char, Math.abs(t.x) > 1.4 ? 0.7 : 0.1));

/** 정문 옆의 둥근 탑. 꼭대기가 한쪽으로 허물어졌다. */
function turret(): ModelDef {
  const R = 66, H = 124, c: V3 = [0, H / 2 - 4, 0], lay = ashlar(711, 0.52, 0.2);
  const face: Paint = (t) => {
    const a = around(t, 1, c);
    if (a.cap) return stones(0.44, 712, 12, 16, C.rock, 0.3)(t);
    return lay({ ...t, x: a.ang * R, z: 0, nx: 0, nz: 1 });
  };
  return model("turret", [
    ...prism("body", "root", 1, c, R, H + 8, face), ...prism("belt", "root", 1, [0, 86, 0], R + 3, 7, (t) => tone(C.rock, 0.62 + noise2(t.x * 0.2, t.z * 0.2, 713) * 0.1)),
    ...[0, 1, 2, 3, 4, 6].map((i) => {
      const a = (i / 8) * Math.PI * 2 + 0.4, x = Math.cos(a) * (R - 8), z = Math.sin(a) * (R - 8);
      return box(`m${i}`, [x - 12, H, z - 6], [x + 12, H + 14 - (i % 3) * 4, z + 6], ashlar(714 + i, 0.56, 0.1), [0, 90 - (a * 180) / Math.PI, 0]);
    }),
    box("slit", [-2.4, 34, R + 0.1], [2.4, 62, R + 0.8], (t) => tone(C.char, Math.abs(t.x) > 1.4 ? 0.7 : 0.1)),
  ]);
}

/** 두 탑 사이의 문루. 사람은 그 밑으로 지나간다. */
function gatearch(): ModelDef {
  const st = ashlar(721);
  return model("gatearch", [
    box("lintel", [-86, 92, -20], [86, 124, 20], st), ...[-1, 1].map((q) => box(`corbel${q}`, [q * 70 - 14, 74, -18], [q * 70 + 14, 92, 18], ashlar(722))),
    ...[-3, -1, 1].map((i) => box(`m${i}`, [i * 20 - 9, 124, 11], [i * 20 + 9, 138, 20.6], ashlar(723, 0.56))),
    // 끌어 올린 쇠창살의 끝
    ...[-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map((i) => box(`p${i}`, [i * 10 - 1.4, 78 + ((i * 7) & 3), -2], [i * 10 + 1.4, 93, 1], plain(C.iron, 0.36))),
    box("pbar", [-56, 86, -2.6], [56, 89, 1.6], plain(C.iron, 0.42)),
  ]);
}
/** 문루에 그물로 매단 돌무더기. 밧줄을 끊으면 쏟아진다. */
function rocknet(): ModelDef {
  const rope: Paint = (t) => tone(C.cloth, 0.4 + (wrap(t.x + t.y, 4) < 1.4 ? -0.14 : 0.06)), out: BoxDef[] = [];
  for (let i = 0; i < 9; i++) {
    const s = 8 + rand(731, i) * 6, x = -26 + (i % 5) * 13, y = 66 + Math.floor(i / 5) * 12 + rand(732, i) * 3;
    out.push(box(`r${i}`, [x - s, y - s * 0.7, -s + 2], [x + s, y + s * 0.7, s - 2], stones(0.5, 733 + i, 9, 11), [rand(734, i) * 20, rand(735, i) * 90, 0]));
  }
  for (const x of [-34, -17, 0, 17, 34]) out.push(box(`n${x}`, [x - 1, 56, 12.4], [x + 1, 98, 14.2], rope), box(`u${x}`, [x - 1, 55, -13], [x + 1, 57, 14.2], rope), box(`b${x}`, [x - 1, 55, -14.2], [x + 1, 98, -12.4], rope));
  for (const y of [60, 71, 82]) out.push(box(`h${y}`, [-37, y, 12.2], [37, y + 1.8, 14], rope));
  return model("rocknet", out);
}

/** 들어 올리는 다리의 널 토막: 길이는 x. */
function deck(): ModelDef {
  const half = 52, out: BoxDef[] = [];
  for (let i = 0; i < 8; i++) out.push(box(`p${i}`, [-32 + i * 8 + 0.3, -6, -half + rand(741, i) * 2], [-32 + i * 8 + 7.7, -rand(741, i, 2) * 0.6, half - rand(741, i, 3) * 2], (t) => tone(C.wood, 0.44 + (rand(741, i, 4) - 0.5) * 0.2 + noise2(t.z * 0.08, i * 5, 741) * 0.12 - (Math.abs(Math.abs(t.z) - 40) < 1.2 && wrap(t.x, 8) > 3 && wrap(t.x, 8) < 5 ? 0.25 : 0))));
  for (const q of [-1, 1]) out.push(box(`beam${q}`, [-32, -13, q * 40 - 5], [32, -5.6, q * 40 + 5], boards(C.wood, 0.3, 742, 8, false)), box(`curb${q}`, [-32, -0.4, q * 49 - 3], [32, 4, q * 49 + 3], boards(C.wood, 0.5, 743, 8, false)));
  return model("deck", out);
}
/** 다리의 틀: 두 기둥과 가로대, 도르래. 올린 다리(up)는 그 앞에 선다. */
function bridgeframe(up: boolean): ModelDef {
  const chain: Paint = (t) => tone(C.iron, 0.4 + (wrap(t.y + t.x + t.z, 5) < 2 ? 0.2 : 0)), out: BoxDef[] = [];
  for (const q of [-1, 1]) out.push(box(`foot${q}`, [q * 66 - 12, -SINK * 3, -12], [q * 66 + 12, 20, 12], ashlar(751)), box(`post${q}`, [q * 66 - 6, 20, -6], [q * 66 + 6, 112, 6], boards(C.wood, 0.36, 752, 6)), box(`wheel${q}`, [q * 54 - 3, 92, -7], [q * 54 + 3, 106, 7], plain(C.iron, 0.44)));
  out.push(box("beam", [-74, 104, -6], [74, 116, 6], boards(C.wood, 0.42, 753, 6, false)));
  if (up) {
    for (let i = 0; i < 13; i++) out.push(box(`p${i}`, [-52 + i * 8 + 0.3, 1, -16], [-52 + i * 8 + 7.7, 122 - rand(754, i) * 3, -10], (t) => tone(C.wood, 0.42 + (rand(754, i, 4) - 0.5) * 0.2 + noise2(t.y * 0.08, i * 5, 754) * 0.12)));
    for (const y of [22, 88]) out.push(box(`b${y}`, [-52, y, -10], [52, y + 9, -7], boards(C.wood, 0.3, 755, 8, false)));
  } else for (const q of [-1, 1]) out.push(box(`chain${q}`, [q * 54 - 1.4, 4, -8], [q * 54 + 1.4, 96, -5.4], chain, [-52, 0, 0], [q * 54, 98, -6]));
  return model(up ? "bridge-up" : "bridge-down", out);
}
/** 다리를 감는 물레. */
function winch(): ModelDef {
  const c: V3 = [0, 22, 0];
  return model("winch", [
    ...[-1, 1].flatMap((q) => [box(`leg${q}`, [q * 20 - 3, -SINK, -9], [q * 20 + 3, 30, 9], boards(C.wood, 0.4, 761, 6)), box(`h${q}`, [q * 27 - 1.6, 8, -1.6], [q * 27 + 1.6, 36, 1.6], plain(C.iron, 0.5)), box(`k${q}`, [q * 27 - 1.5, 20.4, -14], [q * 27 + 1.5, 23.6, 14], plain(C.iron, 0.44))]),
    ...prism("drum", "root", 0, c, 8, 34, (t) => (around(t, 0, c).cap ? tone(C.wood, 0.56) : tone(C.iron, 0.34 + (wrap(t.x, 4) < 2 ? 0.2 : 0)))), box("axle", [-29, 20.4, -1.6], [29, 23.6, 1.6], plain(C.iron, 0.4)), box("sill", [-24, -SINK, -11], [24, 3, 11], boards(C.wood, 0.34, 762, 6, false)),
  ]);
}

/** 틈에 가로로 쓰러진 탑의 토막: 둥근 등을 딛고 건넌다. 길이는 x. */
function toppled(k: number): ModelDef {
  const st = ashlar(771 + k, 0.54, 0.4), out: BoxDef[] = [box("back", [-32, -30, -30], [32, k ? -2 : 0, 30], st)];
  for (const q of [-1, 1]) out.push(box(`s${q}`, [-32, -40, q * 38 - 11], [32, -9 - k * 2, q * 38 + 11], st), box(`e${q}`, [-31.6, -60, q * 50 - 9], [31.6, -24, q * 50 + 9], st));
  if (k) out.push(box("lump", [-14, -4, -26], [10, 5, -8], ashlar(775, 0.58, 0.3), [0, 24, 0]), box("lump2", [6, -4, 10], [22, 3, 24], ashlar(776, 0.5, 0.3), [0, -14, 0]));
  return model(`toppled-${k}`, out);
}
/** 무너진 성벽의 돌 더미. */
function heap(k: number): ModelDef {
  const out: BoxDef[] = [];
  for (let i = 0; i < 9; i++) {
    const a = i * 2.4 + k, r = 6 + i * 4.2, s = 15 - i * 0.9 + rand(781 + k, i) * 5, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.8;
    out.push(box(`h${i}`, [x - s, -SINK * 2, z - s * 0.7], [x + s, 22 - i * 1.9 + rand(782 + k, i) * 5, z + s * 0.7], ashlar(783 + i, 0.5 + rand(784, i) * 0.08, 0.3), [(rand(785 + k, i) - 0.5) * 22, rand(786 + k, i) * 90, (rand(787 + k, i) - 0.5) * 22]));
  }
  return model(`heap-${k}`, out);
}
/** 감옥의 쇠창살. 두 칸짜리 토막. */
function ironbars(): ModelDef {
  return model("ironbars", [
    ...[-28, -20, -12, -4, 4, 12, 20, 28].map((x) => box(`b${x}`, [x - 1.5, -SINK, -1.5], [x + 1.5, 56, 1.5], plain(C.iron, 0.4 + ((x >> 2) & 1) * 0.06))),
    ...[8, 48].map((y) => box(`r${y}`, [-32, y, -2.2], [32, y + 3.6, 2.2], plain(C.iron, 0.34))),
  ]);
}
/** 바위벽에 기댄 사다리. 밑동이 원점이고 벽은 -Z 쪽이다. */
function ladder(): ModelDef {
  const L = 128, wood = plain(C.wood, 0.5), out: BoxDef[] = [-1, 1].map((q) => box(`s${q}`, [q * 11 - 1.8, -SINK * 2, -1.8], [q * 11 + 1.8, L, 1.8], wood, [-12, 0, 0], [0, 0, 0]));
  for (let y = 6; y < L - 4; y += 11) out.push(box(`r${y}`, [-10, y, -1.3], [10, y + 2.8, 1.3], plain(C.wood, 0.6), [-12, 0, 0], [0, 0, 0]));
  return model("ladder", out);
}

/** 투석기. 앞(+Z)으로 던진다. */
function catapult(): ModelDef {
  const w = (l: number, s: number) => boards(C.wood, l, s, 8, false), out: BoxDef[] = [];
  for (const q of [-1, 1]) {
    out.push(box(`rail${q}`, [q * 22 - 5, 6, -44], [q * 22 + 5, 18, 44], w(0.42, 801)), box(`post${q}`, [q * 22 - 4, 18, -2], [q * 22 + 4, 62, 8], boards(C.wood, 0.46, 802, 5)), box(`brace${q}`, [q * 22 - 3, 16, -4], [q * 22 + 3, 58, 3], plain(C.wood, 0.36), [-34, 0, 0], [q * 22, 56, 3]));
    for (const z of [-32, 32]) out.push(...prism(`wheel${q}${z}`, "root", 0, [q * 31, 10, z], 11, 6, (t) => { const a = around(t, 0, [q * 31, 10, z]); return a.cap ? tone(C.wood, a.rad < 3 ? 0.2 : a.rad > 9 ? 0.34 : 0.54) : tone(C.iron, 0.36); }));
  }
  for (const z of [-32, 32]) out.push(box(`axle${z}`, [-34.6, 8, z - 2], [34.6, 12, z + 2], plain(C.wood, 0.26)));
  out.push(box("cross", [-30, 56, -1], [30, 64, 9], w(0.5, 803)), box("sillf", [-22, 7, 34], [22, 16, 42], w(0.38, 804)), box("sillb", [-22, 7, -42], [22, 16, -34], w(0.38, 805)),
    ...prism("skein", "root", 0, [0, 22, 3], 7, 40, (t) => tone(C.cloth, 0.4 + (wrap(t.x, 4) < 2 ? 0.14 : 0))),
    box("arm", [-3.6, 20, -62], [3.6, 27, 6], boards(C.wood, 0.56, 806, 5), [14, 0, 0], [0, 23, 3]), box("cup", [-10, 24, -74], [10, 32, -56], plain(C.wood, 0.4), [14, 0, 0], [0, 23, 3]), box("shot", [-7, 30, -71], [7, 42, -58], stones(0.5, 807, 6, 8), [14, 0, 0], [0, 23, 3]));
  return model("catapult", out);
}
/** 무너진 예배당의 제단. 고블린이 뼈와 넝마로 꾸몄다. */
function altar(): ModelDef {
  return model("altar", [
    box("step", [-40, -SINK, -20], [40, 7, 24], stones(0.5, 811, 7, 20)), box("block", [-28, 7, -12], [28, 32, 12], ashlar(812, 0.6, 0.1)), box("slab", [-31, 32, -14], [31, 38, 14], stones(0.66, 813, 6, 30)),
    box("rag", [-12, 12, 12], [13, 38.6, 13.6], (t) => (t.y < 16 + rand(Math.floor(t.x / 3), 814) * 8 ? tone(C.mud, 0.2) : tone(C.autumn, 0.32 + noise2(t.x * 0.3, t.y * 0.2, 815) * 0.14))),
    ...[-20, 16].map((x) => box(`skull${x}`, [x - 4, 38, 0], [x + 4, 45, 8], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x - x) - 2) < 1.1 && Math.abs(t.y - 42) < 1.2 ? tone(C.char, 0.2) : tone(C.cloth, 0.78)))),
    ...[-27, 26].map((x) => box(`candle${x}`, [x - 1.6, 38, -6], [x + 1.6, 46, -2.8], (t) => (t.y > 44.6 ? [255, 214, 120, 255] : tone(C.cloth, 0.84)))),
    // 등 뒤에 부러진 성상
    box("idol", [-9, 7, -20], [9, 62, -12.4], ashlar(816, 0.56, 0.3)), box("arm", [9, 38, -19], [19, 46, -13], ashlar(817, 0.56, 0.3)),
  ]);
}
/** 깃대와 찢어진 깃발. 왕의 표시는 부러진 이빨 셋. */
function banner(): ModelDef {
  return model("banner", [
    box("pole", [-1.8, -SINK * 2, -1.8], [1.8, 92, 1.8], plain(C.wood, 0.4)), box("bar", [-17, 82, -1.4], [17, 85, 1.4], plain(C.wood, 0.46)),
    box("cloth", [-15, 40, 1.4], [15, 83, 2.8], (t) => {
      const y = 83 - t.y, tooth = [-8, 0, 8].some((x, i) => Math.abs(t.x - x) < 3.2 - (y - 10) * 0.2 && y > 10 && y < 24 - (i % 2) * 5);
      if (tooth && Math.abs(t.nz) > 0.5) return tone(C.cloth, 0.8);
      if (y > 36 + rand(Math.floor(t.x / 4), 821) * 7) return tone(C.autumn, 0.1);
      return tone(C.autumn, 0.3 + noise2(t.x * 0.2, t.y * 0.12, 822) * 0.12 - (Math.abs(t.x) > 13.4 ? 0.1 : 0));
    }),
    box("spike", [-1.2, 92, -1.2], [1.2, 99, 1.2], plain(C.iron, 0.6)),
  ]);
}
/** 화로: 쇠 받침에 숯불. */
function brazier(): ModelDef {
  return model("brazier", [
    ...[[-7, -7], [7, -7], [-7, 7], [7, 7]].map(([x, z], i) => box(`l${i}`, [x - 1.4, -SINK, z - 1.4], [x + 1.4, 20, z + 1.4], plain(C.iron, 0.34))),
    box("bowl", [-10, 18, -10], [10, 26, 10], (t) => (t.ny > 0.5 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 8 ? (rand(Math.floor(t.x / 2), Math.floor(t.z / 2), 831) < 0.6 ? [240, 110, 40, 255] : tone(C.char, 0.5)) : tone(C.iron, 0.42 + (t.y > 24 ? 0.14 : 0)))),
  ]);
}
/** 벽난로를 겸한 큰 화덕. */
function oven(): ModelDef {
  return model("oven", [
    box("body", [-34, -SINK, -18], [34, 40, 16], (t) => {
      const a = Math.abs(t.x), arch = Math.max(a - 15, t.y < 16 ? -9 : Math.hypot(a, t.y - 16) - 15);
      if (t.nz > 0.5 && arch < 0) return arch < -3 && t.y < 9 + rand(Math.floor(t.x / 2), 841) * 5 ? [246, 126 + ((t.x * 7) & 31), 44, 255] : tone(C.char, 0.16);
      if (t.nz > 0.5 && arch < 4) return tone(C.dirt, 0.6 + (wrap(Math.atan2(t.y - 16, t.x) * 6, 1) < 0.2 ? -0.2 : 0));
      return stones(0.46, 842, 7, 12)(t);
    }),
    box("shelf", [-37, 40, -19], [37, 45, 19], stones(0.58, 843, 5, 20)), box("flue", [-16, 45, -17], [16, 84, 3], stones(0.44, 844, 8, 11)),
    ...[-26, 24].map((x, i) => box(`pot${x}`, [x - 5, 45, 2], [x + 5, 53 + i * 2, 12], (t) => (t.ny > 0.5 ? tone(C.char, 0.2) : tone(i ? C.iron : C.dirt, 0.46)))),
  ]);
}
/** 손님방의 침대. */
function bed(): ModelDef {
  return model("bed", [
    box("frame", [-19, -SINK, -34], [19, 11, 34], boards(C.wood, 0.42, 851, 6, false)), box("mat", [-17, 11, -31], [17, 17, 32], plain(C.cloth, 0.7)),
    box("cover", [-18, 10, -12], [18, 18.4, 33], (t) => [58 + noise2(t.x * 0.2, t.z * 0.2, 852) * 16, 44, 74 + (Math.abs(t.x) > 15 ? 30 : 0), 255]), box("pillow", [-11, 16, -29], [11, 22, -17], plain(C.cloth, 0.86)),
    box("head", [-20, 0, -37], [20, 36, -33], boards(C.wood, 0.36, 853, 7)), box("foot", [-20, 0, 33], [20, 20, 36], boards(C.wood, 0.4, 854, 7)),
  ]);
}
/** 부러진 돌기둥. */
function pillar(k: number): ModelDef {
  const H = [78, 40, 22][k], c: V3 = [0, H / 2, 0];
  return model(`pillar-${k}`, [
    box("base", [-13, -SINK, -13], [13, 7, 13], stones(0.56, 861, 7, 14)),
    ...prism("shaft", "root", 1, c, 9, H, (t) => { const a = around(t, 1, c); return a.cap ? tone(C.rock, 0.6 + noise2(t.x * 0.4, t.z * 0.4, 862) * 0.14) : tone(C.rock, 0.58 - (wrap(a.ang * 5, 1) < 0.25 ? 0.14 : 0) - (wrap(t.y, 22) < 1 ? 0.2 : 0) + noise2(a.ang * 3, t.y * 0.1, 863) * 0.1); }),
    ...(k ? [] : [box("cap", [-13, H - 2, -13], [13, H + 6, 13], stones(0.62, 864, 8, 16))]),
  ]);
}
/** 방문. 닫힌 것(shut)에는 밖에서 지르는 빗장이 있다. 너비 두 칸. */
function door(shut: boolean): ModelDef {
  const wood = boards(C.wood, 0.42, 871, 7), out: BoxDef[] = [-1, 1].map((q) => box(`j${q}`, [q * 30 - 4, -SINK, -7], [q * 30 + 4, 58, 7], boards(C.wood, 0.3, 872, 5)));
  if (shut) out.push(box("leaf", [-26, 0, -2.6], [26, 52, 2.6], wood), box("bar", [-32, 26, 7], [32, 32, 11], boards(C.wood, 0.58, 873, 6, false)), ...[-1, 1].map((q) => box(`hook${q}`, [q * 27 - 2.4, 22, 6], [q * 27 + 2.4, 34, 9], plain(C.iron, 0.5))));
  else out.push(box("leaf", [-28, 0, -54], [-23, 52, -6], wood));
  return model(shut ? "door-shut" : "door-open", out);
}

export const castle: ModelDef[] = [
  wall("cwall-0", [88, 88, 88, 88], 22, 701, merlons(88, 22, 706)), wall("cwall-1", [88, 88, 76, 58], 22, 702, [box("m", [-30, 88, 3], [-14, 102, 12], ashlar(707, 0.56))]), wall("cwall-2", [88, 88, 88, 88], 22, 703, [...merlons(88, 22, 708), slit(36, 22)]),
  wall("cwall-3", [44, 58, 40, 30], 22, 704), wall("cwall-4", [26, 34, 28, 20], 22, 705), wall("cwall-5", [14, 20, 10, 5], 22, 709),
  wall("rwall-0", [68, 68, 68, 68], 13, 691), wall("rwall-1", [68, 60, 46, 52], 13, 692), wall("rwall-2", [24, 24, 20, 24], 13, 693), wall("rwall-3", [16, 9, 6, 12], 13, 694),
  turret(), gatearch(), rocknet(), deck(), bridgeframe(false), bridgeframe(true), winch(), toppled(0), toppled(1), heap(0), heap(1), ironbars(), ladder(), catapult(), altar(), banner(), brazier(), oven(), bed(), pillar(0), pillar(1), pillar(2), door(false), door(true),
];
