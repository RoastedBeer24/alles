// 트레센다 저택 지하의 소품: 술통 선반, 석관과 납골 벽감, 감방의 쇠문, 수문, 난간과 기둥, 버팀목과 무너진 돌더미, 옛 문, 측량사의 방, 마구간의 칸막이.
// 약속은 props.ts와 같다. 난간, 칸막이, 벽감은 두 칸(64)짜리 토막이고 길이는 x 방향이다.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { boards, box, plain, side, stones, wrap, type Paint } from "./places";
import { around, model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, RGBA, V3 } from "./types";

const pale = (l: number): RGBA => tone(C.cloth, l);
const GLOW: RGBA = [150, 236, 255, 255];

// ---- 술 창고

/** 누운 술통을 층층이 얹은 선반. k마다 비거나 새는 통이 다르다. */
function winerack(k: number): ModelDef {
  const out: BoxDef[] = [...[-31, 0, 31].flatMap((x) => [box(`pf${x}`, [x - 2, -SINK, 11], [x + 2, 66, 15], boards(C.wood, 0.32, 1401, 4)), box(`pb${x}`, [x - 2, -SINK, -15], [x + 2, 66, -11], plain(C.wood, 0.24))]), box("top", [-34, 64, -16], [34, 67, 16], boards(C.wood, 0.4, 1402, 6, false))];
  for (const [r, y] of [3, 34].entries()) {
    out.push(box(`rail${r}`, [-33, y - 3, 10.4], [33, y, 15.6], plain(C.wood, 0.42)), box(`railb${r}`, [-33, y - 3, -15.6], [33, y, -10.4], plain(C.wood, 0.3)));
    for (const q of [-1, 1]) {
      const n = r * 2 + (q > 0 ? 1 : 0), c: V3 = [q * 15.6, y + 13.4, 0];
      if (k === 1 && n === 3) continue;
      out.push(...prism(`tub${n}`, "root", 2, c, 13.4, 29, (t) => {
        const e = around(t, 2, c);
        if (e.cap) return e.rad > 11.4 ? tone(C.iron, 0.4) : Math.hypot(t.x - c[0], t.y - c[1] + 6) < 1.8 ? tone(C.rug, 0.5) : tone(C.wood, 0.48 - (wrap(t.x - c[0], 5) < 1 ? 0.18 : 0) + noise2(t.x * 0.2, t.y * 0.06, 1403 + n) * 0.1);
        return Math.abs(Math.abs(t.z) - 9) < 1.6 ? tone(C.iron, 0.42) : tone(C.wood, 0.4 - (wrap(e.ang * 5, 1) < 0.14 ? 0.16 : 0) + noise2(e.ang * 3, t.z * 0.1, 1403 + n) * 0.1);
      }));
    }
  }
  return model(`winerack-${k}`, out);
}
/** 벽에 붙은 병 선반: 마름모꼴 칸마다 병 밑이 보인다. */
const bottles = (): ModelDef => model("bottles", [
  box("back", [-32, -SINK, -8], [32, 62, -5], boards(C.wood, 0.22, 1411, 7)), ...[-33, 30].map((x) => box(`s${x}`, [x, -SINK, -8], [x + 3, 64, 7], plain(C.wood, 0.36))), box("top", [-34, 62, -9], [34, 65, 8], plain(C.wood, 0.46)),
  box("cells", [-30, 0, -5], [30, 62, 4], (t) => {
    if (Math.abs(t.nz) < 0.5) return tone(C.wood, 0.3);
    const u = (t.x + t.y) / 12, v = (t.x - t.y) / 12, fu = wrap(u, 1) - 0.5, fv = wrap(v, 1) - 0.5, r = Math.hypot(fu, fv);
    if (Math.max(Math.abs(fu), Math.abs(fv)) > 0.42) return tone(C.wood, 0.46);
    const has = rand(Math.floor(u) + 40, Math.floor(v) + 40, 1412) > 0.3, c = [C.pine, C.moss, C.autumn][Math.floor(rand(Math.floor(u) + 40, Math.floor(v) + 40, 1413) * 3)];
    return has && r < 0.3 ? tone(c, r < 0.12 ? 0.2 : fv > 0.08 ? 0.75 : 0.48) : tone(C.char, 0.3);
  }),
]);

// ---- 납골당

/** 석관. 뚜껑에 누운 사람을 새겼다. open이면 뚜껑이 비껴 있고 속이 비었다. */
function coffin(open: boolean): ModelDef {
  const st = stones(0.5, 1421, 40, 60, C.rock, 0.12), trim = stones(0.62, 1422, 30, 50);
  const out: BoxDef[] = [box("foot", [-16, -SINK, -32], [16, 4, 32], stones(0.4, 1423, 6, 20))];
  const panel: Paint = (t) => { const a = side(t), n = wrap(a + 9, 18), y = t.y; return y > 8 && y < 20 && n > 3 && n < 15 ? tone(C.rock, y > 18.6 || n < 4.2 ? 0.22 : 0.4) : st(t); };
  if (open) {
    out.push(box("floor", [-13, 4, -29], [13, 7, 29], plain(C.char, 0.3)), box("l", [-14, 4, -30], [-10, 24, 30], panel), box("r", [10, 4, -30], [14, 24, 30], panel), box("n", [-10, 4, -30], [10, 24, -26], panel), box("s", [-10, 4, 26], [10, 24, 30], panel));
    out.push(box("lid", [9, -2, -29], [14.6, 32, 31], (t) => (Math.abs(t.nx) > 0.5 && Math.abs(t.z) < 26 && t.fy > 0.16 && t.fy < 0.84 ? tone(C.rock, 0.56) : trim(t)), [0, 0, -34], [14, 0, 0]));
  } else {
    out.push(box("body", [-14, 4, -30], [14, 24, 30], panel), box("lid", [-16, 24, -32], [16, 28, 32], trim));
    // 새긴 사람: 베개, 얼굴, 모은 손, 옷자락
    out.push(box("pillow", [-9, 28, -29], [9, 30.4, -17], trim), box("face", [-4.4, 30, -26], [4.4, 34.4, -17.6], (t) => (t.ny > 0.5 && Math.abs(t.z + 21.4) < 0.7 && Math.abs(Math.abs(t.x) - 2) < 1 ? tone(C.rock, 0.3) : tone(C.rock, 0.7))), box("robe", [-8, 28, -17], [8, 32, 25], (t) => tone(C.rock, 0.6 - (t.ny > 0.5 && t.z > -2 && wrap(t.x + 1.2, 4) < 1.2 ? 0.16 : 0) + noise2(t.x * 0.3, t.z * 0.2, 1424) * 0.08)), box("hands", [-3, 32, -10], [3, 34, -4], () => tone(C.rock, 0.72)), box("feet", [-6, 28, 25], [6, 33.4, 29], trim));
  }
  return model(open ? "coffin-1" : "coffin-0", out);
}
/** 뼈를 모아 둔 벽감. 칸마다 두개골이 이쪽을 본다. */
const ossuary = (): ModelDef => {
  const out: BoxDef[] = [box("back", [-32, -SINK, -10], [32, 66, -6], stones(0.3, 1431, 9, 15))];
  for (const x of [-32, -2, 28]) out.push(box(`p${x}`, [x, -SINK, -7], [x + 4, 64, 7], stones(0.46, 1432 + x, 10, 8, C.rock, 0.1)));
  [0, 21, 42, 63].forEach((y, r) => {
    out.push(box(`s${r}`, [-33, y - 3, -8], [33, y, 8], stones(0.54, 1435, 5, 21)));
    if (r === 3) return;
    for (let i = 0; i < 6; i++) {
      const x = -24 + i * 9.6 + (i > 2 ? 2 : 0), s = 3.6 + rand(r, i, 1436) * 0.7, z = 1 + rand(r, i, 1437) * 2;
      if (rand(r, i, 1438) < 0.24) { out.push(...[0, 1, 2].map((q) => box(`b${r}${i}${q}`, [x - 3.6, y + q * 2.2, -4], [x + 3.6 - q, y + q * 2.2 + 2.2, 4], plain(C.cloth, 0.56 + q * 0.06)))); continue; }
      out.push(box(`k${r}${i}`, [x - s, y + 2, z - 4], [x + s, y + 9.6, z + 3.4], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x - x) - 1.7) < 1.1 && Math.abs(t.y - y - 5.6) < 1.3 ? tone(C.char, 0.1) : t.nz > 0.5 && Math.abs(t.x - x) < 0.6 && Math.abs(t.y - y - 3.4) < 0.8 ? tone(C.char, 0.3) : tone(C.cloth, 0.66 + noise2(t.x * 0.4, t.y * 0.4, 1439) * 0.14))), box(`j${r}${i}`, [x - s + 0.9, y, z - 2], [x + s - 0.9, y + 2, z + 3], (t) => tone(C.cloth, wrap(t.x, 1.6) < 0.6 ? 0.36 : 0.62)));
    }
  });
  return model("ossuary", out);
};
/** 이름을 새긴 벽판. 열세 줄 가운데 하나만 비어 있다. */
const plaque = (): ModelDef => model("plaque", [
  box("frame", [-26, -SINK, -8], [26, 62, 2], stones(0.42, 1441, 12, 18, C.rock, 0.16)), box("cap", [-29, 62, -9], [29, 68, 5], stones(0.58, 1442, 6, 29)),
  box("slab", [-21, 8, 2], [21, 58, 4], (t) => {
    if (t.nz < 0.5) return tone(C.rock, 0.6);
    const row = Math.floor((57 - t.y) / 3.7), a = t.x, w = 5 + rand(row, 1443) * 9;
    if (row < 1 && Math.abs(a) < 4 && wrap(a, 2) < 1.2) return tone(C.gold, 0.55);
    return row > 0 && row < 13 && row !== 12 && wrap(57 - t.y, 3.7) > 1 && wrap(57 - t.y, 3.7) < 3 && Math.abs(a) < w && rand(Math.floor(a), row, Math.floor(wrap(57 - t.y, 3.7))) > 0.34 ? tone(C.rock, 0.3) : tone(C.rock, 0.68 + noise2(a * 0.2, t.y * 0.2, 1444) * 0.08);
  }),
]);

// ---- 감방과 저수조

/** 쇠창살문. 옆의 창살(ironbars)과 이어진다. */
function grille(shut: boolean): ModelDef {
  const bars = (at: (u: number) => [V3, V3], y: number): BoxDef[] => [-22, -13.2, -4.4, 4.4, 13.2, 22].map((u) => { const [a, b] = at(u); return box(`b${u}`, [a[0], y, a[2]], [b[0], 52, b[2]], plain(C.iron, 0.46)); });
  const out: BoxDef[] = [-1, 1].map((q) => box(`j${q}`, [q * 29 - 3, -SINK, -3], [q * 29 + 3, 58, 3], plain(C.iron, 0.34)));
  out.push(box("head", [-32, 54, -3], [32, 58, 3], plain(C.iron, 0.32)));
  if (shut) out.push(...bars((u) => [[u - 1.4, 0, -1.4], [u + 1.4, 0, 1.4]], 1), ...[6, 28, 47].map((y) => box(`r${y}`, [-26, y, -2], [26, y + 3.6, 2], plain(C.iron, 0.38))), box("lock", [15, 24, 1.6], [25, 35, 5], (t) => (t.nz > 0.5 && Math.hypot(t.x - 20, t.y - 30) < 1.5 ? tone(C.char, 0.1) : tone(C.iron, 0.66))));
  else out.push(...bars((u) => [[-27.4, 0, u - 29.4], [-24.6, 0, u - 26.6]], 1), ...[6, 28, 47].map((y) => box(`r${y}`, [-28, y, -54], [-24, y + 3.6, -3], plain(C.iron, 0.38))));
  return model(shut ? "grille-shut" : "grille-open", out);
}
/** 저수조의 수문을 올리는 큰 손바퀴. 앞을 보고 선다. */
const valve = (): ModelDef => {
  const c: V3 = [0, 36, 7];
  return model("valve", [
    box("base", [-15, -SINK, -11], [15, 6, 13], stones(0.5, 1451, 6, 15)), box("post", [-6, 6, -8], [6, 48, 2], stones(0.56, 1452, 11, 12, C.rock, 0.2)), box("axle", [-2.4, 33.6, 2], [2.4, 38.4, 11], plain(C.iron, 0.3)),
    ...prism("rim", "root", 2, c, 17, 3.4, (t) => { const q = around(t, 2, c), sp = Math.abs(wrap(q.ang + 0.1, Math.PI / 3) - Math.PI / 6) * q.rad; return q.rad > 13.4 ? tone(C.rug, 0.62 + noise2(t.x * 0.3, t.y * 0.3, 1453) * 0.16) : q.rad < 4.4 || sp > q.rad * (Math.PI / 6) - 1.8 ? tone(C.iron, 0.5 + noise2(t.x * 0.2, t.y * 0.2, 1454) * 0.16) : tone(C.char, 0.24); }),
    box("rod", [-1.6, 48, -4.6], [1.6, 72, -1.4], (t) => tone(C.iron, wrap(t.y, 3) < 1.2 ? 0.7 : 0.4)), box("arm", [-1.6, 69, -30], [1.6, 73, -1.4], plain(C.iron, 0.4)),
  ]);
};
/** 물길을 막는 수문. 너비 두 칸 남짓이고, 물은 -Z에서 +Z로 흐른다. */
function weir(open: boolean): ModelDef {
  const up = open ? 34 : 0;
  return model(open ? "weir-1" : "weir-0", [
    ...[-1, 1].map((q) => box(`p${q}`, [q * 38 - 7, -20, -8], [q * 38 + 7, 46, 8], stones(0.5, 1461, 9, 14, C.rock, 0.34))), box("top", [-46, 46, -7], [46, 54, 7], stones(0.58, 1462, 8, 22)),
    box("gate", [-31, -16 + up, -2.4], [31, 16 + up, 2.4], (t) => { const y = t.y - up; return Math.abs(wrap(y, 16) - 6) < 1.8 ? tone(C.iron, 0.42 + noise2(t.x * 0.1, t.y * 0.1, 1463) * 0.12) : y < 3 && noise2(t.x * 0.2, t.y * 0.2, 1464) > -0.1 ? tone(C.moss, 0.4) : boards(C.wood, 0.34, 1465, 8)(t); }),
    ...[-14, 14].map((x) => box(`c${x}`, [x - 1.2, 16 + up, -1.2], [x + 1.2, 47 + (open ? 4 : 0), 1.2], (t) => tone(C.iron, Math.floor(t.y) % 3 ? 0.62 : 0.3))),
  ]);
}

// ---- 난간과 기둥

/** 돌난간 두 칸. k가 1이면 가운데가 무너졌다. */
function balustrade(k: number): ModelDef {
  const st = stones(0.58, 1471 + k, 10, 32, C.rock, 0.12), out: BoxDef[] = [box("sill", [-32, -SINK, -6], [32, 4, 6], stones(0.48, 1473, 6, 16, C.rock, 0.2))];
  for (const x of [-24, -12, 0, 12, 24]) {
    if (k && Math.abs(x) < 13) { if (x) out.push(box(`s${x}`, [x - 3, 4, -3], [x + 3, 9 + x * 0.2, 3], st)); continue; }
    out.push(box(`b${x}`, [x - 3.4, 4, -3.4], [x + 3.4, 11, 3.4], st), box(`n${x}`, [x - 2.2, 11, -2.2], [x + 2.2, 17, 2.2], st), box(`c${x}`, [x - 3.4, 17, -3.4], [x + 3.4, 21, 3.4], st));
  }
  if (k) out.push(box("r0", [-32, 21, -5.4], [-17, 27, 5.4], st), box("r1", [18, 21, -5.4], [32, 27, 5.4], st), box("fall", [-9, 2, 0], [9, 8, 10], st, [0, 28, 0]));
  else out.push(box("rail", [-32, 21, -5.4], [32, 27, 5.4], st));
  return model(`balustrade-${k}`, out);
}
/** 천장을 받치는 기둥: 저수조의 이끼 낀 판석, 드워프의 각진 푸른 돌. */
function column(k: number): ModelDef {
  if (!k) {
    const c: V3 = [0, 58, 0];
    return model("column-0", [box("base", [-15, -26, -15], [15, 9, 15], stones(0.46, 1481, 8, 15, C.rock, 0.4)), ...prism("shaft", "root", 1, c, 11, 100, (t) => { const a = around(t, 1, c); return a.cap ? tone(C.rock, 0.5) : t.y < 26 && noise2(a.ang * 2, t.y * 0.12, 1482) > -0.05 ? tone(C.moss, 0.42) : tone(C.rock, 0.52 - (wrap(t.y, 17) < 1 ? 0.2 : 0) + noise2(a.ang * 3, t.y * 0.1, 1483) * 0.14); }), box("cap", [-16, 104, -16], [16, 114, 16], stones(0.6, 1484, 10, 16))]);
  }
  const face: Paint = (t) => {
    const a = side(t), y = t.y, zig = Math.abs(wrap(a + 100, 10) - 5) * 0.9, belt = y > 62 && y < 74 ? Math.abs(y - 65 - zig) : 9;
    return tone(C.slate, belt < 1.2 ? 0.86 : 0.5 - (wrap(y, 21) < 1 ? 0.2 : 0) - (Math.abs(Math.abs(a) - 9) < 0.7 ? 0.16 : 0) + noise2(a * 0.2, y * 0.12, 1485) * 0.12 + (t.ny > 0.5 ? 0.14 : 0));
  };
  return model("column-1", [box("base", [-18, -SINK, -18], [18, 10, 18], stones(0.44, 1486, 10, 18, C.slate)), box("shaft", [-13, 10, -13], [13, 96, 13], face), box("cap", [-17, 96, -17], [17, 106, 17], stones(0.6, 1487, 10, 17, C.slate)), box("cap2", [-21, 106, -21], [21, 114, 21], stones(0.54, 1488, 8, 21, C.slate))]);
}

// ---- 옛 광산길

/** 굴을 받치는 버팀목: 두 기둥과 가로대, 빗댄 나무. 사람은 그 밑으로 지난다. */
const shoring = (): ModelDef => model("shoring", [
  ...[-1, 1].flatMap((q) => [box(`p${q}`, [q * 50 - 5, -SINK * 2, -5], [q * 50 + 5, 82, 5], boards(C.wood, 0.42, 1491, 5)), box(`f${q}`, [q * 50 - 9, -SINK, -8], [q * 50 + 9, 4, 8], plain(C.wood, 0.3)), box(`d${q}`, [q * 34 - 3, 50, -3], [q * 34 + 3, 86, 3], boards(C.wood, 0.5, 1492, 6), [0, 0, q * 42]), box(`w${q}`, [q * 50 - 6, 60, -6], [q * 50 + 6, 65, 6], (t) => tone(C.cloth, wrap(t.y, 2) < 0.8 ? 0.36 : 0.6))]),
  box("beam", [-64, 82, -7], [64, 93, 7], boards(C.wood, 0.46, 1493, 5, false)), ...[-40, -14, 13, 38].map((x, i) => box(`l${i}`, [x - 11, 93, -13 + (i % 2) * 3], [x + 11, 97, 14 - (i % 2) * 4], boards(C.wood, 0.36, 1494 + i, 7))),
]);
/** 무너져 내린 돌과 부러진 버팀목. 너비 여섯 칸. */
const cavein = (): ModelDef => {
  const out: BoxDef[] = [];
  for (let i = 0; i < 22; i++) {
    const u = (rand(1501, i) - 0.5) * 2, back = rand(1502, i), s = 13 + rand(1503, i) * 15, x = u * 84, z = -34 + back * 62, h = 78 * (1 - back) * (1 - Math.abs(u) * 0.35) + 12, seed = 1504 + i;
    out.push(box(`r${i}`, [x - s, -SINK * 3, z - s * 0.8], [x + s, h, z + s * 0.8], stones(0.42 + rand(1505, i) * 0.14, seed, 13, 17, i % 3 ? C.rock : C.slate), [0, rand(1506, i) * 70 - 35, 0]));
  }
  for (const [x, y, z, r] of [[-46, 40, 22, 52], [30, 34, 28, -38], [66, 22, 20, 64]] as const) out.push(box(`w${x}`, [x - 4, y - 34, z - 4], [x + 4, y + 34, z + 4], boards(C.wood, 0.46, 1507, 4), [0, 0, r]));
  return model("cavein", out);
};
/**
 * 드워프가 만든 옛 문. 마법 대장간의 문을 본뜬 작은 것이라 사람 키 남짓이다. 한가운데에 손바닥 자국이 있다.
 * 불이 들어오면(lit) 룬이 빛난다. 턱의 벽에 등을 붙여 세운다.
 */
function olddoor(lit: boolean): ModelDef {
  const rune = (on: boolean): RGBA => (on ? (lit ? GLOW : [92, 150, 170, 255]) : tone(C.slate, 0.4));
  const ring = (t: { x: number; y: number }, r: number, w: number) => Math.abs(Math.hypot(t.x, t.y - 35) - r) < w;
  const leaf: Paint = (t) => {
    if (t.nz < 0.5) return tone(C.slate, 0.4);
    const x = Math.abs(t.x), y = t.y - 35, a = Math.atan2(y, t.x);
    // 손바닥: 손바닥과 다섯 손가락
    const palm = Math.hypot(t.x * 1.05, y + 1.4) < 4.6 || [[-3.4, 7.6, 1], [-1.1, 9.2, 1], [1.2, 8.8, 1], [3.4, 7, 0.95]].some(([fx, fy, w]) => Math.abs(t.x - fx * (0.8 + (y / 9) * 0.3)) < w && y > 0 && y < fy) || (Math.hypot(t.x - 5.6, y - 0.4) < 1.6) || (t.x > 3 && t.x < 6 && Math.abs(y + 0.6) < 1.4);
    if (palm) return lit ? [214, 250, 255, 255] : tone(C.slate, 0.08);
    if (ring(t, 13, 0.8) || ring(t, 21, 0.8)) return rune(true);
    // 두 고리 사이의 룬
    const d = Math.hypot(t.x, y);
    if (d > 14.6 && d < 19.4) { const i = Math.floor((a / (Math.PI * 2)) * 24 + 24), f = wrap((a / (Math.PI * 2)) * 24, 1); return f > 0.2 && f < 0.8 && rand(i, Math.floor((d - 14.6) / 1.6), 1521) > 0.42 ? rune(true) : tone(C.slate, 0.34); }
    if (x < 0.7) return tone(C.slate, 0.06);
    const spoke = Math.abs(wrap(a + Math.PI / 8, Math.PI / 4) - Math.PI / 8) * d;
    if (d > 23 && spoke < 1) return tone(C.gold, 0.42);
    return tone(C.slate, 0.52 - (Math.abs(x - 24) < 0.7 ? 0.2 : 0) + noise2(t.x * 0.16, t.y * 0.16, 1522) * 0.1);
  };
  const jamb: Paint = (t) => { const a = side(t), zig = Math.abs(wrap(t.y, 14) - 7) * 0.7; return t.nz > 0.5 && Math.abs(Math.abs(a) - 36 - zig * 0.6) < 0.9 ? rune(true) : tone(C.slate, 0.6 - (wrap(t.y, 20) < 1 ? 0.2 : 0) + noise2(a * 0.2, t.y * 0.2, 1523) * 0.1); };
  return model(lit ? "olddoor-1" : "olddoor-0", [
    box("back", [-40, -SINK * 2, -16], [40, 74, -4], stones(0.4, 1524, 14, 22, C.slate)), box("leaf", [-28, 0, -4], [28, 68, 1], leaf),
    ...[-1, 1].map((q) => box(`j${q}`, [q * 36 - 8, -SINK * 2, -8], [q * 36 + 8, 74, 8], jamb)), box("lintel", [-48, 70, -10], [48, 84, 10], (t) => (t.nz > 0.5 && Math.abs(t.y - 77 - Math.abs(wrap(t.x + 6, 12) - 6) * 0.6 + 1.6) < 0.9 ? rune(true) : tone(C.slate, 0.62 + noise2(t.x * 0.2, t.y * 0.2, 1525) * 0.1))), box("crown", [-34, 84, -8], [34, 90, 8], stones(0.66, 1526, 6, 34, C.slate)),
    box("step", [-40, -SINK, 8], [40, 4, 22], stones(0.54, 1527, 14, 20, C.slate)),
  ]);
}
/** 파낸 흙더미. */
function spoil(k: number): ModelDef {
  const dirt: Paint = (t) => tone(C.dirt, 0.4 + noise2(t.x * 0.24, t.z * 0.24 + t.y * 0.2, 1531) * 0.18 + (t.ny > 0.5 ? 0.08 : 0) - (rand(Math.floor(t.x), Math.floor(t.z + t.y), 1532) > 0.93 ? 0.16 : 0));
  return model(`spoil-${k}`, [...[0, 1, 2, 3].map((i) => box(`m${i}`, [-27 + i * 6 + k * 3, i ? i * 6 : -SINK * 2, -20 + i * 5], [27 - i * 6, i * 6 + 6, 20 - i * 4.4], dirt, [0, i * 9 - 12, 0])), box("s1", [-22, -1, 13], [-13, 6, 22], stones(0.5, 1533, 9, 9), [0, 24, 0]), box("s2", [15, -1, 10], [22, 5, 18], stones(0.44, 1534, 9, 9), [0, -18, 0]),
    ...(k ? [] : [box("haft", [-1.3, 12, -1.3], [1.3, 46, 1.3], plain(C.wood, 0.56), [14, 0, 0]), box("grip", [-4, 45, 2.4], [4, 48, 5], plain(C.wood, 0.5), [14, 0, 0])])]);
}
/** 길을 가로막아 쌓고 사슬로 엮은 통나무 여섯. 길이는 z 방향이다. */
const logjam = (): ModelDef => model("logjam", [
  ...[[-17, 8], [0, 8], [17, 8], [-8.5, 22.4], [8.5, 22.4], [0, 36.8]].flatMap(([x, y], i) => {
    const c: V3 = [x, y, (rand(i, 3, 1551) - 0.5) * 9];
    return prism(`log${i}`, "root", 2, c, 8.2, 142, (t) => {
      const e = around(t, 2, c);
      if (e.cap) return tone(C.wood, wrap(e.rad, 2.6) < 1 ? 0.42 : 0.66);
      return Math.abs(Math.abs(t.z) - 40) < 2 ? tone(C.iron, wrap(e.ang * 6, 1) < 0.4 ? 0.3 : 0.62) : tone(C.dirt, 0.34 + noise2(e.ang * 4, t.z * 0.08, 1552 + i) * 0.16 - (wrap(e.ang * 9 + noise2(t.z * 0.1, i, 1553), 1) < 0.2 ? 0.12 : 0));
    });
  }),
]);
/** 흙을 나르는 손수레. */
const barrow = (): ModelDef => {
  const c: V3 = [0, 8, -24];
  return model("barrow", [box("bed", [-13, 12, -17], [13, 16, 15], boards(C.wood, 0.36, 1541, 6)), ...[-1, 1].map((q) => box(`s${q}`, [q * 13 - 1.4, 14, -19], [q * 13 + 1.4, 26, 16], boards(C.wood, 0.46, 1542, 6, false))), box("n", [-12, 14, -20], [12, 26, -17], boards(C.wood, 0.4, 1543, 6, false)), box("dirt", [-11, 16, -17], [11, 25, 12], (t) => tone(C.dirt, 0.42 + noise2(t.x * 0.3, t.z * 0.3, 1544) * 0.2)), box("dirt2", [-7, 25, -12], [7, 29, 6], (t) => tone(C.dirt, 0.5 + noise2(t.x * 0.3, t.z * 0.3, 1545) * 0.2)),
    ...[-1, 1].map((q) => box(`h${q}`, [q * 9 - 1.4, 13, 12], [q * 9 + 1.4, 16, 42], plain(C.wood, 0.54))), ...[-1, 1].map((q) => box(`l${q}`, [q * 9 - 1.6, -SINK, 12], [q * 9 + 1.6, 14, 15], plain(C.wood, 0.34))), ...prism("wheel", "root", 0, c, 8, 4, (t) => (around(t, 0, c).rad > 6.2 ? tone(C.iron, 0.42) : tone(C.wood, 0.46)))]);
};
/** 벽에 기대 세운 곡괭이와 삽. */
const picks = (): ModelDef => model("picks", [
  ...[[-19, 5, 0], [0, -4, 1], [19, 3, 0]].flatMap(([x, r, spade], i) => [box(`h${i}`, [x - 1.3, 0, 2], [x + 1.3, 44, 4.6], plain(C.wood, 0.54), [-10, 0, 0]), spade ? box(`s${i}`, [x - 5, 40, -4], [x + 5, 54, -2], plain(C.iron, 0.6), [-10, 0, 0]) : box(`p${i}`, [x - 10, 41 + r * 0.4, -5], [x + 10, 45 + r * 0.4, -1.6], (t) => tone(C.iron, Math.abs(t.x - x) > 7 ? 0.9 : 0.5), [0, 0, r])]),
  box("coil", [-15, -SINK, 6], [-3, 4, 18], (t) => tone(C.cloth, wrap(Math.hypot(t.x + 9, t.z - 12), 2.4) < 1 ? 0.34 : 0.58)),
]);

// ---- 측량사의 방

/** 도면이 펼쳐진 책상. 사과 껍질이 한 줄로 길게 늘어져 있다. */
const drafting = (): ModelDef => model("drafting", [
  box("top", [-36, 23, -16], [36, 26, 16], boards(C.wood, 0.42, 1551, 8, false)), ...[[-32, -12], [32, -12], [-32, 12], [32, 12]].map(([x, z], i) => box(`l${i}`, [x - 2.4, -SINK, z - 2.4], [x + 2.4, 23, z + 2.4], plain(C.wood, 0.3))), ...[-32, 32].map((x) => box(`tie${x}`, [x - 1.6, 7, -12], [x + 1.6, 10, 12], plain(C.wood, 0.32))), box("bar", [-32, 7, -1.6], [32, 10, 1.6], plain(C.wood, 0.34)),
  // 도면: 문 하나를 그린 큰 종이
  box("plan", [-26, 26, -12], [14, 26.7, 13], (t) => { if (t.ny < 0.5) return pale(0.8); const x = t.x + 6, z = t.z, r = Math.hypot(x, z); return Math.abs(r - 8) < 0.5 || Math.abs(r - 4.4) < 0.45 || (Math.abs(Math.abs(x) - 11) < 0.5 && Math.abs(z) < 10) || (Math.abs(z + 10) < 0.5 && Math.abs(x) < 11) || (wrap(x, 6) < 0.6 && Math.abs(z - 11) < 0.7) ? tone(C.water, 0.4) : pale(0.9 + noise2(t.x * 0.1, t.z * 0.1, 1552) * 0.05); }),
  box("ruler", [-22, 26.7, 6], [12, 27.6, 8.4], (t) => tone(C.gold, wrap(t.x, 2) < 0.6 ? 0.3 : 0.7), [0, 12, 0]), box("lens", [17, 26, -11], [25, 27.6, -3], (t) => (Math.hypot(t.x - 21, t.z + 7) < 3 ? tone(C.water, 0.9) : tone(C.gold, 0.6))), box("candle", [28, 26, -11], [32, 34, -7], (t) => (t.y > 32.4 ? [255, 220, 130, 255] : pale(0.86))),
  ...[0, 1, 2, 3, 4].map((i) => box(`peel${i}`, [17 + i * 2.8, 26 - (i > 3 ? 3 : 0), 5 + Math.sin(i * 1.7) * 2.4], [20 + i * 2.8, 27.2 + (i % 2) * 0.6, 7.4 + Math.sin(i * 1.7) * 2.4], (t) => (t.ny > 0.5 ? [186, 52, 44, 255] : [240, 222, 170, 255]))),
]);
/** 세 다리 위의 측량 기구. */
const transit = (): ModelDef => {
  const c: V3 = [0, 47, 0];
  return model("transit", [...[[-9, 5], [9, 5], [0, -10]].map(([x, z], i) => box(`l${i}`, [x * 0.55 - 1.2, -SINK, z * 0.55 - 1.2], [x * 0.55 + 1.2, 39, z * 0.55 + 1.2], plain(C.wood, 0.46), i === 2 ? [15, 0, 0] : [0, 0, x > 0 ? 14 : -14])), box("plate", [-5, 37, -5], [5, 40, 5], plain(C.gold, 0.5)), box("yoke", [-1.4, 40, -1.4], [1.4, 45, 1.4], plain(C.gold, 0.4)), ...prism("tube", "root", 2, c, 3.2, 20, (t) => (around(t, 2, c).cap ? tone(C.water, 0.8) : tone(C.gold, 0.66 - (Math.abs(Math.abs(t.z) - 7) < 1 ? 0.24 : 0)))), box("bob", [-0.8, 14, -0.8], [0.8, 37, 0.8], plain(C.cloth, 0.6)), box("lead", [-2, 9, -2], [2, 14, 2], plain(C.gold, 0.6))]);
};
/** 벽에 세운 도면판: 저택 밑의 층을 자른 그림. */
const chartboard = (): ModelDef => model("chartboard", [
  ...[-26, 26].map((x) => box(`l${x}`, [x - 2, -SINK, -3], [x + 2, 66, 1], plain(C.wood, 0.36))), box("board", [-30, 16, 0], [30, 62, 2], boards(C.wood, 0.46, 1561, 8, false)),
  box("sheet", [-26, 19, 2], [26, 59, 2.8], (t) => { if (t.nz < 0.5) return pale(0.8); const x = t.x, y = t.y; const line = (Math.abs(y - 51) < 0.6 && x < 8) || (Math.abs(y - 41) < 0.6 && Math.abs(x) < 18) || (Math.abs(y - 29) < 0.6 && x > -20) || (Math.abs(x - 8) < 0.6 && y > 41 && y < 51) || (Math.abs(x + 12) < 0.6 && y > 29 && y < 41); return Math.hypot(x - 12, y - 34) < 3 ? [180, 50, 46, 255] : line ? tone(C.water, 0.36) : wrap(x, 6) < 0.4 || wrap(y, 6) < 0.4 ? pale(0.8) : pale(0.9); }),
]);
/** 바깥옷과 붉은 망토를 건 옷걸이. */
const cloakrack = (): ModelDef => model("cloakrack", [box("back", [-26, 44, -6], [26, 49, -3], boards(C.wood, 0.42, 1571, 6, false)), ...[-24, 24].map((x) => box(`p${x}`, [x - 1.8, -SINK, -6], [x + 1.8, 50, -3], plain(C.wood, 0.34))),
  ...[-14, 1, 15].map((x, i) => box(`c${i}`, [x - 6, 12 + i * 3, -3], [x + 6, 46, 1.4 + i * 0.3], (t) => (t.y < 14 + i * 3 + 1.4 * Math.sin(t.x) ? tone(C.rug, 0.24) : tone(i === 2 ? C.char : C.rug, (i === 2 ? 0.8 : 0.58) - (wrap(t.x + i, 4) < 1.2 ? 0.16 : 0) + (t.y > 43 ? 0.12 : 0)))))]);

// ---- 마구간

/** 칸막이와 여물통. */
const stallrail = (): ModelDef => model("stallrail", [...[-30, 0, 30].map((x) => box(`p${x}`, [x - 3, -SINK, -3], [x + 3, 42, 3], boards(C.wood, 0.36, 1581, 4))), ...[10, 24, 36].map((y) => box(`r${y}`, [-32, y, -1.8], [32, y + 5, 1.8], boards(C.wood, 0.5, 1582 + y, 5, false)))]);
const manger = (): ModelDef => model("manger", [box("floor", [-27, 9, -9], [27, 12, 9], plain(C.wood, 0.3)), box("f", [-28, 9, 8], [28, 22, 11], boards(C.wood, 0.48, 1591, 6, false)), box("b", [-28, 9, -11], [28, 26, -8], boards(C.wood, 0.4, 1592, 6, false)), ...[-1, 1].map((q) => box(`e${q}`, [q * 27 - 1.5, 9, -8], [q * 27 + 1.5, 22, 8], plain(C.wood, 0.4))), ...[-22, 22].map((x) => box(`l${x}`, [x - 2.4, -SINK, -7], [x + 2.4, 9, 7], plain(C.wood, 0.32))),
  box("hay", [-25, 12, -8], [25, 20, 8], (t) => tone(C.dirt, 0.78 + (rand(Math.floor(t.x * 1.4), Math.floor(t.z + t.y), 1593) - 0.5) * 0.4)), box("hay2", [-16, 20, -7], [9, 24, 5], (t) => tone(C.dirt, 0.84 + (rand(Math.floor(t.x * 1.4), Math.floor(t.z + t.y), 1594) - 0.5) * 0.36), [0, 8, 0])]);

export const cellar: ModelDef[] = [
  winerack(0), winerack(1), bottles(), coffin(false), coffin(true), ossuary(), plaque(), grille(true), grille(false), valve(), weir(false), weir(true), balustrade(0), balustrade(1), column(0), column(1),
  shoring(), cavein(), olddoor(false), olddoor(true), spoil(0), spoil(1), logjam(), barrow(), picks(), drafting(), transit(), chartboard(), cloakrack(), stallrail(), manger(),
];
