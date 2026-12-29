// 파도 메아리 동굴의 소품: 광차와 레일, 봉인의 문, 별의 불이 타는 대장간, 풀무 바퀴, 별 조각, 죽은 광부들의 막사, 귀족의 무대.
// 약속은 props.ts와 같다: 원점은 바닥 한가운데, +Z가 화면의 앞면. 막는 범위는 블록에서 저절로 나온다.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { box, boards, plain, side, stones, wrap, type Paint } from "./places";
import { around, model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, RGBA, Texel, V3 } from "./types";

/** 별의 불. 어두운 쪽부터. */
const STAR: RGBA[] = [[16, 52, 84, 255], [26, 98, 140, 255], [52, 160, 196, 255], [111, 220, 255, 255], [196, 246, 255, 255], [246, 255, 255, 255]];
const glow = (k: number): RGBA => STAR[Math.max(0, Math.min(5, Math.round(k * 5)))];
const RUST = [C.wood[1], C.wood[2], C.wood[3], C.wood[4]];
/** 드워프의 돌. 띠처럼 새긴 지그재그 무늬를 넣을 수 있다. */
const dwarf = (l: number, seed: number, belt: [number, number] | null = null, h = 14, w = 22): Paint => (t) => {
  if (belt && Math.abs(t.ny) < 0.5 && t.y > belt[0] && t.y < belt[1]) {
    const a = side(t), m = (belt[0] + belt[1]) / 2, z = Math.abs(wrap(a, 12) - 6) - 3;
    if (Math.abs(t.y - m - z) < 1.1) return tone(C.gold, 0.5);
    return tone(C.slate, t.y < belt[0] + 1 || t.y > belt[1] - 1 ? 0.2 : 0.4);
  }
  return stones(l, seed, h, w, C.slate)(t);
};
const iron = (l: number, seed = 5): Paint => plain(C.iron, l, seed);

// ---- 광차의 길

/** 두 칸짜리 레일. 길은 X를 따라간다. k가 1이면 녹벌레가 먹었다. */
function rail(k: number): ModelDef {
  const out: BoxDef[] = [];
  [-25, -9, 8, 24].forEach((x, i) => { if (!k || i !== 2) out.push(box(`tie${i}`, [x - 4, -SINK, -19 + rand(i, 1, k) * 2], [x + 4, 1.4, 19 - rand(i, 2, k) * 2], (t) => tone(C.wood, 0.3 + (rand(i, k, 3) - 0.5) * 0.14 + noise2(t.x * 0.4, t.z * 0.12, 1601 + i) * 0.12))); });
  const steel: Paint = (t) => (t.ny > 0.5 && Math.abs(Math.abs(t.z) - 12) < 0.8 ? tone(C.iron, 0.92) : noise2(t.x * 0.2, t.z, 1605) > 0.25 ? tone(RUST, 0.6) : tone(C.iron, 0.46));
  for (const q of [-1, 1]) {
    if (!k) out.push(box(`r${q}`, [-32.4, 1.2, q * 12 - 1.6], [32.4, 3.6, q * 12 + 1.6], steel));
    else out.push(box(`r${q}`, [-32, 1.2, q * 12 - 1.6], [-13 + q * 5, 3.2, q * 12 + 1.6], steel, [0, q * 3, 0]), box(`e${q}`, [13 + q * 4, 1.2, q * 12 - 1.6], [30, 3, q * 12 + 1.6], steel, [0, -q * 6, 0]));
  }
  return model(`rail-${k}`, out);
}
/** 길 끝의 막음대. +X에서 오는 광차를 막는다. */
const buffer = (): ModelDef => model("buffer", [
  ...[-1, 1].flatMap((q) => [box(`p${q}`, [-6, -SINK, q * 13 - 4], [2, 24, q * 13 + 4], boards(C.wood, 0.4, 1611, 5)), box(`s${q}`, [-20, 0, q * 13 - 3], [-14, 22, q * 13 + 3], boards(C.wood, 0.34, 1612, 5), [0, 0, -38])]),
  box("bar", [1, 12, -21], [8, 21, 21], (t) => (Math.abs(wrap(t.z, 14) - 7) < 1.4 ? tone(C.iron, 0.6) : boards(C.wood, 0.5, 1613, 5, false)(t))),
]);
/** 광차. 앞뒤는 X. load: 0 빈 것, 1 광석을 실은 것. */
function cart(load: number): ModelDef {
  const out: BoxDef[] = [], shell: Paint = (t) => {
    const a = side(t), rim = t.y > 23, strap = Math.abs(Math.abs(t.x) - 11) < 1.6 && Math.abs(t.nz) > 0.5;
    if (rim || strap) return wrap(a, 5) < 1.2 && t.y > 24 ? tone(C.iron, 0.84) : tone(C.iron, 0.42);
    return noise2(a * 0.14, t.y * 0.2, 1621) > 0.2 ? tone(RUST, 0.5 + noise2(a * 0.6, t.y * 0.6, 1622) * 0.2) : tone(C.iron, 0.32 + noise2(a * 0.2, t.y * 0.3, 1623) * 0.12);
  };
  out.push(box("floor", [-17, 8, -11], [17, 11, 11], boards(C.wood, 0.3, 1624, 6)), box("frame", [-20, 5.4, -8], [20, 8, 8], iron(0.24)));
  for (const q of [-1, 1]) {
    out.push(box(`side${q}`, [-19, 9, q * 13 - 1.4], [19, 26, q * 13 + 1.4], shell), box(`end${q}`, [q * 18.4 - 1.4, 9, -12], [q * 18.4 + 1.4, 26, 12], shell), box(`lip${q}`, [-20.6, 25.4, q * 13.2 - 2], [20.6, 27.6, q * 13.2 + 2], iron(0.56)), box(`hook${q}`, [q * 21.4 - 2.4, 7, -2], [q * 21.4 + 2.4, 10, 2], iron(0.6)));
    for (const x of [-11, 11]) out.push(...prism(`w${q}${x}`, "root", 2, [x, 6.6, q * 12.2], 4.8, 3, (t) => { const e = around(t, 2, [x, 6.6, 0]); return e.cap ? (e.rad < 1.4 ? tone(C.iron, 0.9) : e.rad > 3.6 ? tone(C.iron, 0.62) : tone(C.iron, 0.22)) : tone(C.iron, 0.7); }));
  }
  if (load) for (let i = 0; i < 7; i++) { const x = -13 + (i % 4) * 8.4 + (i > 3 ? 4 : 0), z = i > 3 ? 3 : -4, s = 5 + rand(i, 1631) * 2; out.push(box(`ore${i}`, [x - s, 18, z - s], [x + s, 26 + rand(i, 1632) * 6, z + s], (t) => (rand(Math.floor(t.x / 2), Math.floor(t.y / 2), Math.floor(t.z / 2) + 1633) > 0.86 ? tone(C.gold, 0.7) : stones(0.5, 1634 + i, 6, 7)(t)), [0, i * 34, 0])); }
  return model(`minecart-${load}`, out);
}
/** 갈림목의 손잡이. k마다 넘어간 쪽이 다르다. */
function lever(k: number): ModelDef {
  const a = k ? -32 : 32;
  return model(`lever-${k}`, [
    box("base", [-11, -SINK, -8], [11, 4, 8], stones(0.44, 1641, 5, 11, C.slate)), box("box", [-7, 4, -4], [7, 10, 4], iron(0.4)), box("slot", [-6, 10, -1.4], [6, 10.8, 1.4], () => tone(C.char, 0.1)),
    box("rod", [-1.5, 6, -1.5], [1.5, 36, 1.5], iron(0.66), [0, 0, a], [0, 7, 0]), box("grip", [-2.6, 34, -2.6], [2.6, 41, 2.6], plain(C.rug, 0.66), [0, 0, a], [0, 7, 0]),
    box("arrow", [-9, 4, 4], [9, 9, 5], (t) => { const u = k ? -t.x : t.x; return Math.abs(t.y - 6.5) < (u > 3 ? Math.max(0, 8 - u) * 0.6 : 0.7) ? tone(C.gold, 0.8) : tone(C.wood, 0.3); }),
  ]);
}

// ---- 봉인의 문

/** 사람 키의 두 배쯤 되는 문. 너비 일곱 칸. 한가운데에 손바닥 자국, 둘레에 두 겹의 고리. 열리면 두 짝이 벽 속으로 물러난다. */
function sealdoor(open: boolean): ModelDef {
  const W = 112, T = 118, out: BoxDef[] = [], cy = 44;
  const leaf: Paint = (t) => {
    if (Math.abs(t.nz) < 0.5) return tone(C.slate, 0.3);
    const x = t.x, y = t.y - cy, d = Math.hypot(x, y), a = Math.atan2(y, x), ax = Math.abs(x);
    const palm = Math.hypot(x * 1.05, y + 1.6) < 5.4 || [[-4, 9, 1.2], [-1.3, 11, 1.2], [1.5, 10.6, 1.2], [4.1, 8.4, 1.1]].some(([fx, fy, w]) => Math.abs(x - fx * (0.8 + (y / 11) * 0.3)) < w && y > 0 && y < fy) || Math.hypot(x - 6.8, y - 0.5) < 1.9;
    if (palm) return open ? glow(0.8) : tone(C.slate, 0.06);
    if (ax < 0.8) return open ? glow(0.6) : tone(C.slate, 0.04);
    for (const r of [15, 26, 39]) if (Math.abs(d - r) < 1) return open ? glow(0.7) : [74, 128, 148, 255];
    if (d > 17 && d < 24) { const f = wrap((a / (Math.PI * 2)) * 30, 1), i = Math.floor((a / (Math.PI * 2)) * 30 + 30); return f > 0.2 && f < 0.8 && rand(i, Math.floor((d - 17) / 1.8), 1651) > 0.42 ? (open ? glow(0.9) : [92, 150, 170, 255]) : tone(C.slate, 0.28); }
    // 바깥 고리에는 밀려오는 물결을 새겼다
    if (d > 27 && d < 38) { const w = wrap((a / (Math.PI * 2)) * 16, 1); return Math.abs(d - 29 - Math.abs(Math.sin(w * Math.PI)) * 7) < 1 ? tone(C.gold, 0.56) : tone(C.slate, 0.36); }
    if (d > 41 && Math.abs(wrap(a + Math.PI / 12, Math.PI / 6) - Math.PI / 12) * d < 1.2) return tone(C.gold, 0.4);
    return tone(C.slate, 0.5 - (Math.abs(wrap(t.y, 30) - 1) < 0.8 ? 0.18 : 0) + noise2(x * 0.12, t.y * 0.12, 1652) * 0.1);
  };
  if (open) for (const q of [-1, 1]) out.push(box(`leaf${q}`, [q < 0 ? -W : W - 34, 0, -4], [q < 0 ? -W + 34 : W, 100, 4], (t) => leaf({ ...t, x: t.x - q * (W - 34) })));
  else out.push(box("leafL", [-W + 14, 0, -4], [0, 100, 4], leaf), box("leafR", [0, 0, -4], [W - 14, 100, 4], leaf));
  for (const q of [-1, 1]) out.push(box(`jamb${q}`, [q * (W - 6) - 12, -SINK * 2, -14], [q * (W - 6) + 12, T, 14], dwarf(0.58, 1653, [40, 52], 16, 20)), box(`cap${q}`, [q * (W - 6) - 15, T, -17], [q * (W - 6) + 15, T + 10, 17], dwarf(0.66, 1654)));
  out.push(box("lintel", [-W - 6, 100, -11], [W + 6, T, 11], (t) => { const u = wrap(t.x, 16); return t.nz > 0.5 && Math.abs(t.y - 109) < 5 && u > 3 && u < 13 && rand(Math.floor(t.x / 16), Math.floor(u / 2), Math.floor(t.y / 2) + 1655) > 0.45 ? (open ? glow(0.8) : [92, 150, 170, 255]) : tone(C.slate, 0.6 + noise2(t.x * 0.1, t.y * 0.2, 1656) * 0.1); }), box("crown", [-60, T, -9], [60, T + 9, 9], dwarf(0.68, 1657)));
  return model(open ? "sealdoor-1" : "sealdoor-0", out);
}

// ---- 별의 대장간

/** 별의 불이 타는 큰 화로. 너비 여섯 칸. k: 0 타는 것, 1 잠든 것, 2 크게 키운 것. */
function starforge(k: number): ModelDef {
  const lit = k !== 1, out: BoxDef[] = [];
  out.push(box("plinth", [-92, -SINK, -44], [92, 12, 44], dwarf(0.42, 1661, null, 12, 24)), box("hearth", [-62, 12, -32], [62, 34, 30], dwarf(0.52, 1662, [19, 29], 11, 20)));
  out.push(box("back", [-70, 12, -46], [70, 96, -30], dwarf(0.48, 1663, [70, 84], 14, 22)));
  for (const q of [-1, 1]) out.push(box(`horn${q}`, [q * 70 - 12, 12, -46], [q * 70 + 12, 112, -14], dwarf(0.56, 1664, [84, 98], 14, 18)), box(`horncap${q}`, [q * 70 - 15, 112, -49], [q * 70 + 15, 120, -11], dwarf(0.66, 1665)));
  out.push(box("hood", [-56, 96, -44], [56, 112, -20], dwarf(0.4, 1666)), box("flue", [-32, 112, -42], [32, 138, -22], dwarf(0.36, 1667)));
  // 불구덩이: 가운데에 별의 조각이 박혀 있다
  out.push(box("coals", [-52, 33, -26], [52, 37, 22], (t) => { const d = Math.hypot(t.x * 0.7, t.z) / 38, n = noise2(t.x * 0.14, t.z * 0.14, 1668) * 0.3; return lit ? glow(1.02 - d * 0.9 + n) : tone(C.ash, 0.4 + n); }));
  const gem = (x: number, z: number, h: number, w: number, r: V3, i: number) => out.push(box(`star${i}`, [x - w, 34, z - w], [x + w, 34 + h, z + w], (t) => (lit ? glow(0.55 + t.fy * 0.4 + (Math.abs(t.fx - 0.5) > 0.4 ? 0.14 : 0) + noise2(t.x * 0.3, t.y * 0.2, 1669 + i) * 0.12) : tone(C.slate, 0.5 + t.fy * 0.3)), r));
  gem(0, -6, k === 2 ? 58 : 40, 8, [6, 20, -5], 0); gem(-17, -2, k === 2 ? 38 : 24, 6, [0, 40, 22], 1); gem(16, -4, k === 2 ? 44 : 28, 6, [-4, 10, -20], 2);
  if (k === 2) gem(-31, 4, 26, 5, [0, 0, 30], 3), gem(32, 2, 24, 5, [8, 24, -30], 4);
  // 앞의 디딤돌과 물통
  out.push(box("step", [-40, 0, 44], [40, 6, 58], dwarf(0.56, 1674, null, 6, 20)));
  return model(`starforge-${k}`, out);
}
/** 벽의 별등: 쇠 테에 물린 푸른 조각. */
const starlamp = (): ModelDef => model("starlamp", [box("base", [-8, -SINK, -8], [8, 6, 8], dwarf(0.5, 1681, null, 6, 9)), box("post", [-3, 6, -3], [3, 40, 3], dwarf(0.6, 1682, null, 9, 8)), box("cup", [-6, 38, -6], [6, 42, 6], iron(0.6)), box("gem", [-3.6, 42, -3.6], [3.6, 55, 3.6], (t) => glow(0.6 + t.fy * 0.4), [0, 45, 0]), ...[-1, 1].map((q) => box(`h${q}`, [q * 5 - 1, 42, -1], [q * 5 + 1, 50, 1], iron(0.5)))]);
/** 땅에서 자라는 별의 조각. k가 1이면 떼어 간 그루터기만 남았다. */
function starshard(k: number): ModelDef {
  const out: BoxDef[] = [box("bed", [-30, -SINK * 2, -22], [30, 5, 22], stones(0.36, 1691, 8, 13, C.slate)), box("bed2", [-20, 5, -14], [21, 10, 13], stones(0.42, 1692, 7, 10, C.slate), [0, 14, 0])];
  const list: [number, number, number, number, V3][] = [[0, 0, 44, 7, [4, 30, -4]], [-14, 4, 28, 5, [0, 12, 24]], [13, -3, 32, 5.4, [-8, 50, -18]], [5, 11, 18, 4, [24, 8, -10]], [-22, -6, 14, 3.4, [-6, 0, 40]], [24, 6, 16, 3.6, [10, 20, -38]]];
  list.forEach(([x, z, h, w, r], i) => out.push(box(`s${i}`, [x - w, 4, z - w], [x + w, 4 + (k && i < 3 ? 9 : h), z + w], (t) => glow((k ? 0.3 : 0.46) + t.fy * 0.44 + (t.fx < 0.16 || t.fx > 0.84 ? 0.16 : 0) + noise2(t.x * 0.4, t.y * 0.24, 1693 + i) * 0.14), r)));
  return model(`starshard-${k}`, out);
}
/** 대장간에 바람을 넣는 날개바퀴. 길은 X로 지나가고, 바퀴가 길을 막는다. k: 0 도는 것(살이 배다), 1 멎은 것(살 사이로 기어 들어간다). */
function fan(k: number): ModelDef {
  const c: V3 = [0, 54, 0], out: BoxDef[] = [];
  for (const q of [-1, 1]) out.push(box(`post${q}`, [-13, -SINK, q * 62 - 7], [13, 116, q * 62 + 7], dwarf(0.52, 1701, [30, 42], 13, 16)));
  out.push(box("beam", [-13, 106, -55], [13, 118, 55], dwarf(0.58, 1702)));
  if (k) {
    // 넘어진 살 하나 때문에 북쪽 아래가 비었다
    [[-34, 54, 12, 88, 0], [0, 80, 9, 26, 0]].forEach(([z, y, w, h], i) => out.push(box(`v${i}`, [-4, y - h / 2, z - w], [4, y + h / 2, z + w], boards(C.wood, 0.4, 1703 + i, 6), [i ? 0 : 0, 0, 0])));
    out.push(box("hub", [-8, 46, -10], [8, 62, 8], iron(0.4)), box("fallen", [-22, 0, -20], [22, 4, -10], boards(C.wood, 0.36, 1706, 5, false), [0, 40, 0]));
  } else {
    const blade = (d: number, i: number) => out.push(box(`v${i}`, [-4, 3, -10], [4, 105, 10], (t) => { const r = Math.abs(t.y - 54); return r > 46 ? tone(C.iron, 0.56) : Math.abs(t.z) > 8.6 ? tone(C.iron, 0.4) : boards(C.wood, 0.46, 1707 + i, 7)(t); }, [d, 0, 0], c));
    [0, 45, 90, 135].forEach(blade);
    out.push(...prism("hub", "root", 0, c, 11, 14, (t) => (around(t, 0, c).rad < 4 ? tone(C.gold, 0.6) : iron(0.5)(t))));
  }
  return model(`fan-${k}`, out);
}
/** 돌고 있는 바퀴는 틀과 날개를 따로 세워 날개만 돌린다. 막는 모양은 fan-0에서 나온다. */
const fanParts = (): ModelDef[] => {
  const all = fan(0), frame = (b: BoxDef) => /^(post|beam)/.test(b.name);
  return [model("fan-frame", all.boxes.filter(frame)), model("fan-blades", all.boxes.filter((b) => !frame(b)))];
};
/** 물레방아에서 이어진 톱니와 굴대. */
const gearing = (): ModelDef => {
  const cog = (n: string, c: V3, r: number, teeth: number): BoxDef[] => prism(n, "root", 2, c, r, 7, (t) => { const e = around(t, 2, c), f = wrap((e.ang / (Math.PI * 2)) * teeth, 1); return e.cap ? (e.rad > r - 3 ? tone(C.iron, f < 0.5 ? 0.7 : 0.16) : e.rad < 4 ? tone(C.gold, 0.6) : Math.abs(wrap(e.ang, Math.PI / 2) - Math.PI / 4) * e.rad < 2.6 ? tone(C.iron, 0.5) : tone(C.iron, 0.26)) : tone(C.iron, f < 0.5 ? 0.6 : 0.2); });
  return model("gearing", [box("base", [-42, -SINK, -13], [42, 8, 13], dwarf(0.46, 1711, null, 8, 18)), ...[-34, 34].map((x) => box(`p${x}`, [x - 5, 8, -11], [x + 5, 66, -3], boards(C.wood, 0.34, 1712, 5))), box("shaft", [-46, 58, -9], [46, 65, -3], boards(C.wood, 0.42, 1713, 6, false)), ...cog("big", [-10, 36, 3], 25, 20), ...cog("small", [24, 24, 3], 12, 10)]);
};
/** 큰 물레바퀴. 길이는 X. */
function waterwheel(k: number): ModelDef {
  const c: V3 = [0, 44, 0], out: BoxDef[] = [];
  for (let i = 0; i < 4; i++) out.push(box(`v${i}`, [-13, -8, -6], [13, 96, 6], (t) => { const r = Math.abs(t.y - 44); return r > 42 ? (noise2(t.x * 0.2, t.z * 0.3, 1721) > 0.1 ? tone(C.moss, 0.4) : boards(C.wood, 0.34, 1722, 6)(t)) : r > 30 || Math.abs(t.x) > 10 ? boards(C.wood, 0.4, 1723 + i, 6)(t) : tone(C.wood, 0.24); }, [i * 45, 0, 0], c));
  out.push(...prism("hub", "root", 0, c, 8, 36, iron(0.4)));
  return model(`waterwheel-${k}`, k ? out.map((b) => ({ ...b, paint: (t: Texel) => { const p = b.paint(t); return rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) > 0.9 ? tone(C.moss, 0.3) : p; } })) : out);
}

// ---- 막힌 데와 뚫린 데

/** 서쪽 바람길을 막은 금 간 벽. 너비(Z) 네 칸 반. k가 1이면 무너졌다. */
function crackwall(k: number): ModelDef {
  if (k) return model("crackwall-1", [0, 1, 2, 3, 4, 5].map((i) => box(`r${i}`, [-26 + i * 8, -SINK, -58 + (i % 3) * 46 - 9], [-10 + i * 8, 5 + (i % 2) * 2, -58 + (i % 3) * 46 + 11], dwarf(0.44, 1731 + i, null, 9, 12), [0, i * 27, 0])).concat([-1, 1].map((q) => box(`edge${q}`, [-10, -SINK, q * 68 - 9], [10, 92 - q * 14, q * 68 + 9], dwarf(0.48, 1737, null, 13, 18)))));
  const crack = (t: Texel) => { const u = t.z + noise2(t.y * 0.1, 3, 1741) * 16; return Math.abs(u - (t.y - 40) * 0.24) < 1.6 || (Math.abs(u - 14 + (t.y - 50) * 0.5) < 1.2 && t.y > 34) || (Math.abs(u + 20 - (t.y - 30) * 0.4) < 1.2 && t.y < 62); };
  return model("crackwall-0", [box("wall", [-10, -SINK, -76], [10, 98, 76], (t) => (Math.abs(t.nx) > 0.5 && crack(t) ? tone(C.char, 0.1) : dwarf(0.5, 1742, [64, 76], 13, 20)(t))), box("b1", [8, 20, -26], [13, 33, -8], dwarf(0.56, 1743), [0, 8, 4]), box("b2", [8, 44, 6], [14, 56, 22], dwarf(0.46, 1744), [0, -10, -5])]);
}
/** 배수로의 쇠격자. 길은 X. k가 1이면 떨어져 누웠다. */
function drain(k: number): ModelDef {
  const bars: Paint = (t) => (noise2(t.z * 0.2, t.y * 0.2, 1751) > 0.1 ? tone(RUST, 0.6) : tone(C.iron, 0.44));
  const jambs = [-1, 1].map((q) => box(`j${q}`, [-7, -SINK, q * 60 - 6], [7, 84, q * 60 + 6], dwarf(0.44, 1752, null, 13, 12)));
  if (k) return model("drain-1", [...jambs, ...[-26, -13, 0, 13, 26].map((x) => box(`b${x}`, [-18 + Math.abs(x) * 0.3, 0.4, x - 1.6], [20 + x * 0.2, 2.4, x + 1.6], bars, [0, x * 0.3, 0])), box("r", [-4, 1.4, -30], [0, 3.4, 30], bars)]);
  return model("drain-0", [...jambs, ...[-46, -34.5, -23, -11.5, 0, 11.5, 23, 34.5, 46].map((z) => box(`b${z}`, [-1.7, -SINK, z - 1.7], [1.7, 80, z + 1.7], bars)), ...[14, 46, 76].map((y) => box(`r${y}`, [-2.6, y, -54], [2.6, y + 4, 54], bars)), box("lock", [2, 40, -6], [6, 54, 6], (t) => (t.nx > 0.5 && Math.hypot(t.z, t.y - 46) < 1.6 ? tone(C.char, 0.1) : tone(C.iron, 0.7)))]);
}

// ---- 광부의 막사

/** 교대표: 이름을 새긴 돌판과 못에 걸린 패. */
const roster = (): ModelDef => model("roster", [box("foot", [-26, -SINK, -7], [26, 5, 7], dwarf(0.44, 1761, null, 6, 18)), box("slab", [-23, 5, -4], [23, 66, 3], (t) => {
  if (t.nz < 0.5) return tone(C.slate, 0.42);
  const row = Math.floor((60 - t.y) / 5), v = wrap(60 - t.y, 5);
  if (row < 0 || row > 10) return tone(C.slate, 0.6);
  if (row === 0) return Math.abs(t.x) < 14 && v < 3 && wrap(t.x, 4) < 2.6 ? tone(C.gold, 0.6) : tone(C.slate, 0.4);
  if (t.x > 12) return v < 3.4 && t.x < 18 ? (row < 8 ? tone(C.gold, 0.74) : tone(C.char, 0.2)) : tone(C.slate, 0.5);
  return v > 0.8 && v < 3 && t.x > -19 && t.x < -14 + rand(row, 1762) * 22 && rand(Math.floor(t.x), row, Math.floor(v)) > 0.32 ? tone(C.slate, 0.16) : tone(C.slate, 0.54);
}), box("cap", [-26, 66, -6], [26, 71, 5], dwarf(0.68, 1763))]);
/** 교대를 알리는 종. */
const shiftbell = (): ModelDef => {
  const c: V3 = [0, 40, 0];
  return model("shiftbell", [box("foot", [-17, -SINK, -9], [17, 5, 9], dwarf(0.46, 1771, null, 6, 12)), ...[-14, 14].map((x) => box(`p${x}`, [x - 2.6, 5, -2.6], [x + 2.6, 60, 2.6], boards(C.wood, 0.4, 1772, 4))), box("bar", [-19, 60, -3.4], [19, 65, 3.4], boards(C.wood, 0.5, 1773, 5, false)), ...prism("bell", "root", 1, c, 8.4, 14, (t) => (t.y < 36 ? tone(C.gold, 0.46) : tone(C.gold, 0.62 + noise2(t.x * 0.3, t.y * 0.3, 1774) * 0.2))), ...prism("crown", "root", 1, [0, 49, 0], 5.4, 5, () => tone(C.gold, 0.56)), box("yoke", [-1.6, 51, -1.6], [1.6, 60, 1.6], iron(0.4)), box("tongue", [-1.6, 28, -1.6], [1.6, 34, 1.6], iron(0.24)), box("cord", [-0.7, 12, 0], [0.7, 28, 1.4], (t) => tone(C.cloth, wrap(t.y, 3) < 1 ? 0.4 : 0.7))]);
};
/** 못에 건 광부의 투구들. */
const helmrack = (): ModelDef => {
  const helm = (x: number, y: number, i: number): BoxDef[] => [box(`h${i}`, [x - 6, y, -3], [x + 6, y + 7, 7], (t) => (Math.abs(t.x - x) < 1.2 ? tone(C.gold, 0.5) : tone(C.iron, 0.5 + noise2(t.x * 0.3, t.y * 0.3, 1781 + i) * 0.16))), box(`hb${i}`, [x - 7.4, y - 1.4, -4], [x + 7.4, y + 0.8, 8.6], iron(0.36)), box(`l${i}`, [x - 2.2, y + 1, 7], [x + 2.2, y + 5.4, 10], () => (i === 1 ? glow(0.7) : tone(C.cloth, 0.5)))];
  return model("helmrack", [...[-25, 25].map((x) => box(`p${x}`, [x - 2, -SINK, -6], [x + 2, 56, -2], boards(C.wood, 0.36, 1785, 4))), ...[18, 42].map((y) => box(`r${y}`, [-28, y, -5], [28, y + 4, -1], boards(C.wood, 0.46, 1786, 4, false))), ...helm(-15, 44, 0), ...helm(2, 44, 1), ...helm(18, 44, 2), ...helm(-8, 20, 3)]);
};
/** 갱에 걸어 둔 새장. 가스를 알리던 새는 이제 없다. */
const birdcage = (): ModelDef => model("birdcage", [box("post", [-2, -SINK, -8], [2, 58, -4], boards(C.wood, 0.4, 1791, 4)), box("arm", [-1.6, 52, -6], [1.6, 55.4, 10], plain(C.wood, 0.5)), box("hook", [-0.7, 44, 6], [0.7, 52, 7.4], iron(0.5)), box("top", [-6, 42, 1], [6, 44, 12.6], iron(0.6)), box("bottom", [-6.4, 26, 0.6], [6.4, 28.4, 13], iron(0.5)), ...[-5, -2.5, 0, 2.5, 5].flatMap((x) => [box(`f${x}`, [x - 0.5, 28.4, 11.6], [x + 0.5, 42, 12.6], iron(0.7)), box(`k${x}`, [x - 0.5, 28.4, 1], [x + 0.5, 42, 2], iron(0.5))]), ...[-5, 5].flatMap((x) => [4.6, 8.4].map((z) => box(`s${x}${z}`, [x - 0.5, 28.4, z], [x + 0.5, 42, z + 1], iron(0.6)))), box("perch", [-5, 33, 6], [5, 34, 7], plain(C.wood, 0.6)), box("feather", [-1, 28.4, 5], [3, 29, 7], () => tone(C.gold, 0.8), [0, 24, 0])]);
/** 녹벌레가 갉은 쇠붙이 더미. */
const scrap = (): ModelDef => {
  const eaten: Paint = (t) => (noise2(t.x * 0.3, t.y * 0.3 + t.z * 0.3, 1801) > -0.1 ? tone(RUST, 0.62 + noise2(t.x * 0.6, t.z * 0.6, 1802) * 0.2) : tone(C.iron, 0.4));
  return model("scrap", [box("dust", [-26, -SINK, -18], [26, 2, 18], (t) => tone(RUST, 0.44 + noise2(t.x * 0.3, t.z * 0.3, 1803) * 0.3)), box("dust2", [-16, 2, -11], [17, 5, 10], (t) => tone(RUST, 0.6 + noise2(t.x * 0.3, t.z * 0.3, 1804) * 0.3), [0, 12, 0]), box("rail", [-24, 5, -3], [19, 8, 0], eaten, [0, 24, 8]), box("rail2", [-13, 6, 4], [24, 9, 7], eaten, [0, -30, -5]), box("helm", [-15, 4, -9], [-5, 12, 1], eaten, [10, 20, 8]), box("wheel", [6, 4, -13], [16, 14, -10], eaten, [-20, 0, 0])]);
};

// ---- 귀족의 무대

/** 문 뒤에 놓으려던 거울과 등잔: 빛나는 문처럼 보이게 한다. */
const mirror = (): ModelDef => model("mirror", [...[-20, 20].map((x) => box(`l${x}`, [x - 2, -SINK, -6], [x + 2, 60, -2], boards(C.wood, 0.36, 1811, 4))), box("frame", [-20, 14, -5], [20, 62, -1], (t) => tone(C.gold, 0.36 + noise2(t.x * 0.4, t.y * 0.4, 1812) * 0.2), [-10, 0, 0]), box("glass", [-16, 18, -1.6], [16, 58, 0.4], (t) => (Math.abs(t.x - (t.y - 38) * 0.6) < 2.4 || Math.abs(t.x - 8 - (t.y - 38) * 0.6) < 1 ? [226, 240, 244, 255] : tone(C.water, 0.6 + t.fy * 0.24)), [-10, 0, 0]), box("lamp", [-5, -SINK, 8], [5, 9, 17], iron(0.44)), box("wick", [-2.4, 9, 10.4], [2.4, 14, 15], () => [255, 214, 110, 255])]);
/** 단 위의 의자: 새로 금칠한 왕의 자리. 뒤에서 보면 널빤지다. */
const mockthrone = (): ModelDef => {
  const gilt: Paint = (t) => (t.nz < -0.5 ? boards(C.wood, 0.6, 1821, 7)(t) : tone(C.gold, 0.56 + noise2(t.x * 0.2, t.y * 0.2, 1822) * 0.16 + (t.ny > 0.5 ? 0.14 : 0)));
  return model("mockthrone", [box("dais", [-26, -SINK, -20], [26, 6, 22], (t) => (t.ny > 0.5 && Math.abs(t.x) < 14 ? tone(C.rug, 0.7) : boards(C.wood, 0.5, 1823, 8, false)(t))), box("seat", [-15, 6, -12], [15, 21, 10], gilt), box("pad", [-12, 21, -8], [12, 24, 9], plain(C.rug, 0.74)), box("back", [-16, 21, -15], [16, 66, -11], (t) => (t.nz > 0.5 && Math.abs(t.x) < 11 && t.y > 27 && t.y < 56 ? (Math.hypot(t.x, t.y - 42) < 6 && Math.abs(t.x) + Math.abs(t.y - 42) < 7 ? tone(C.gold, 0.9) : tone(C.rug, 0.6)) : gilt(t))), ...[-1, 1].map((q) => box(`arm${q}`, [q * 15 - 2.6, 21, -11], [q * 15 + 2.6, 32, 11], gilt)), ...[-13, 0, 13].map((x, i) => box(`fin${x}`, [x - 3, 66, -15], [x + 3, 73 + (i === 1 ? 6 : 0), -11], gilt))]);
};
/** 세 사람 몫의 걸상과 눈가리개, 필기 상자. */
const witnessbench = (): ModelDef => model("witnessbench", [box("seat", [-34, 13, -7], [34, 16, 7], boards(C.wood, 0.5, 1831, 7, false)), ...[-28, 28].map((x) => box(`l${x}`, [x - 2.4, -SINK, -6], [x + 2.4, 13, 6], boards(C.wood, 0.36, 1832, 5))), ...[-20, 3, 22].map((x, i) => box(`b${i}`, [x - 6, 16, -3 + i], [x + 6, 17, 0 + i], (t) => tone(C.char, 0.7 + (wrap(t.x, 3) < 1 ? 0.2 : 0)), [0, i * 20 - 14, 0]))]);
/** 마법사들의 독서대: 문에 적힐 말의 초안. */
const lectern = (): ModelDef => model("lectern", [box("foot", [-13, -SINK, -10], [13, 4, 10], dwarf(0.44, 1841, null, 5, 12)), box("post", [-4, 4, -4], [4, 32, 4], dwarf(0.56, 1842, [14, 24], 9, 9)), box("desk", [-17, 31, -9], [17, 34, 12], boards(C.wood, 0.42, 1843, 7, false), [20, 0, 0], [0, 32, 0]), box("page", [-13, 34, -7], [13, 35, 9], (t) => { if (t.ny < 0.5) return tone(C.cloth, 0.8); const r = Math.floor((t.z + 6) / 2.4); return Math.abs(t.x) < 0.6 ? tone(C.cloth, 0.5) : wrap(t.z + 6, 2.4) < 1 && Math.abs(t.x) > 2 && Math.abs(t.x) < 7 + rand(r, 1844) * 4 && rand(Math.floor(t.x), r, 1845) > 0.3 ? (r === 3 ? [170, 52, 46, 255] : tone(C.char, 0.7)) : tone(C.cloth, 0.94); }, [20, 0, 0], [0, 32, 0])]);

export const forge: ModelDef[] = [
  rail(0), rail(1), buffer(), cart(0), cart(1), lever(0), lever(1), sealdoor(false), sealdoor(true), starforge(0), starforge(1), starforge(2), starlamp(), starshard(0), starshard(1), fan(0), fan(1), ...fanParts(), gearing(), waterwheel(0), waterwheel(1),
  crackwall(0), crackwall(1), drain(0), drain(1), roster(), shiftbell(), helmrack(), birdcage(), scrap(), mirror(), mockthrone(), witnessbench(), lectern(),
];
