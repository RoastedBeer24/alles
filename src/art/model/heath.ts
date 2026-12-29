// 와이번 토르 황야의 소품: 층층이 선 바위 탑, 오크의 가죽 천막과 살림, 봉화대, 와이번의 둥지, 엎어진 마차, 빈 무덤들, 늪에 가라앉은 것, 묻힌 왕의 방.
// 들어갈 수 있는 집(양치기의 돌집, 대장의 큰 천막, 묻힌 왕의 무덤)은 town.ts의 HOMES에 있다. 약속은 props.ts와 같다.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { box, plain, post, side, stones, wrap, type Paint } from "./places";
import { around, model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, V3 } from "./types";

const fl = Math.floor;
/** 이어 꿰맨 가죽. 조각마다 빛깔이 다르고 굵은 실로 감쳤다. */
export const hide = (seed: number, l = 0.5, ramp = C.dirt): Paint => (t) => {
  const u = side(t) + noise2(t.y * 0.06, 3, seed) * 6, v = t.y + noise2(side(t) * 0.05, 7, seed) * 7, i = fl(u / 21 + (fl(v / 26) % 2) * 0.5), j = fl(v / 26), du = wrap(u + (j % 2 ? 10.5 : 0), 21), dv = wrap(v, 26);
  if (du < 1.1 || dv < 1.1) return tone(C.bark, 0.16);
  // 감친 실
  if ((du < 3 && wrap(v, 4) < 1.4) || (dv < 3 && wrap(u, 4) < 1.4)) return tone(C.cloth, 0.66);
  const k = rand(i, j, seed);
  return tone(k < 0.24 ? C.bark : k > 0.86 ? C.straw : ramp, l + (k - 0.5) * 0.2 + noise2(u * 0.14, v * 0.1, seed + 1) * 0.12 + (t.ny > 0.5 ? 0.1 : 0));
};
export const bone: Paint = (t) => tone(C.cloth, 0.7 + noise2(t.x * 0.4, t.z * 0.4 + t.y * 0.3, 1601) * 0.16 - (t.ny < -0.5 ? 0.24 : 0));
const fur = (seed: number, ramp = C.bark, l = 0.44): Paint => (t) => tone(ramp, l + noise2(t.x * 0.5, t.z * 0.2 + t.y * 0.4, seed) * 0.2 + (rand(fl(t.x), fl(t.z + t.y), seed) - 0.5) * 0.14 + (t.ny > 0.5 ? 0.1 : 0));
const link: Paint = (t) => tone(C.iron, wrap(t.x + t.z + t.y, 5) < 2.4 ? 0.82 : 0.36);
/** a에서 b로 뻗은 막대. */
function pole(name: string, a: V3, b: V3, r: number, paint: Paint): BoxDef {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.hypot(dx, dy, dz), flat = Math.hypot(dx, dz), yaw = (Math.atan2(dx, dz) * 180) / Math.PI, lean = (Math.atan2(flat, dy) * 180) / Math.PI;
  return box(name, [a[0] - r, a[1], a[2] - r], [a[0] + r, a[1] + len, a[2] + r], paint, [lean, yaw, 0], a);
}
/** 뿔 달린 짐승의 머리뼈. */
const skull = (name: string, [x, y, z]: V3, s = 1, horns = true): BoxDef[] => [
  box(name, [x - 5 * s, y, z - 4 * s], [x + 5 * s, y + 9 * s, z + 4 * s], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x - x) - 2.8 * s) < 1.2 * s && t.y - y > 4 * s && t.y - y < 7 * s ? tone(C.char, 0.2) : bone(t))),
  box(`${name}_jaw`, [x - 3 * s, y - 6 * s, z - 2 * s], [x + 3 * s, y + 1, z + 5 * s], (t) => (t.nz > 0.5 && t.y - y < -3 * s ? tone(C.char, 0.3) : bone(t))),
  ...(horns ? [-1, 1].flatMap((q) => [box(`${name}_h${q}`, [x + (q < 0 ? -13 : 4) * s, y + 5 * s, z - 2 * s], [x + (q < 0 ? -4 : 13) * s, y + 9 * s, z + 2 * s], plain(C.cloth, 0.5), [0, 0, q * 12]), box(`${name}_t${q}`, [x + q * 13 * s - 1.7 * s, y + 6 * s, z - 1.6 * s], [x + q * 13 * s + 1.7 * s, y + 15 * s, z + 1.6 * s], plain(C.cloth, 0.62), [0, 0, q * -14])]) : []),
];

/** 바람에 깎여 층층이 갈라진 바위 탑. 황야의 어디서나 보인다. */
function tor(k: number): ModelDef {
  const n = [5, 4, 3][k], out: BoxDef[] = [], face = (i: number): Paint => (t) => {
    const lay = noise2(t.y * 0.34, side(t) * 0.02, 1611 + k) > 0.24;
    if (t.ny > 0.5 && noise2(t.x * 0.09, t.z * 0.09, 1612 + i) > 0.1) return tone(C.straw, 0.4 + rand(fl(t.x), fl(t.z), 1613) * 0.3);
    if (noise2(side(t) * 0.1, t.y * 0.1, 1614 + i) > 0.46) return tone(C.moss, 0.44 + rand(fl(side(t)), fl(t.y), 1615) * 0.2);
    return tone(C.rock, 0.5 + rand(i, 1616, k) * 0.14 + noise2(side(t) * 0.12, t.y * 0.2, 1617) * 0.14 - (lay ? 0.2 : 0) + (t.ny > 0.5 ? 0.12 : 0) - (t.fy < 0.12 ? 0.12 : 0));
  };
  for (let i = 0, y = -SINK * 4; i < n; i++) {
    const h = 30 + rand(1618, i, k) * 16 + (i ? 0 : SINK * 4), w = (54 - i * 6) * (0.8 + rand(1619, i, k) * 0.44) * (k === 2 ? 0.8 : 1), d = (38 - i * 4) * (0.84 + rand(1620, i, k) * 0.3), x = (rand(1621, i, k) - 0.5) * 16, yaw = (rand(1622, i, k) - 0.5) * 26;
    out.push(box(`slab${i}`, [x - w, y, -d], [x + w, y + h, d], face(i), [0, yaw, (rand(1623, i, k) - 0.5) * 3]));
    if (i < n - 1) out.push(box(`neck${i}`, [x - w * 0.8, y + h - 3, -d * 0.8], [x + w * 0.8, y + h + 5, d * 0.8], (t) => tone(C.rock, 0.2 + noise2(t.x * 0.2, t.z * 0.2, 1624) * 0.08), [0, yaw, 0]));
    y += h + 2;
  }
  // 떨어져 나온 덩이
  for (let i = 0; i < 4; i++) { const a = 0.5 + i * 1.5 + k, r = 58 + rand(1625, i, k) * 14, s = 9 + rand(1626, i, k) * 9, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.62; out.push(box(`fallen${i}`, [x - s, -SINK * 2, z - s * 0.8], [x + s, s * 0.9, z + s * 0.8], face(9 + i), [0, i * 37, (i % 2 ? 8 : -7)])); }
  return model(`tor-${k}`, out);
}
/** 오크의 가죽 천막. 장대를 원뿔로 모아 세우고 가죽을 둘렀다. */
function hidetent(k: number): ModelDef {
  const R = 50, H = 82, N = 8, tilt = (Math.atan2(R - 7, H) * 180) / Math.PI, len = Math.hypot(R - 7, H), out: BoxDef[] = [];
  for (let i = 0; i < N; i++) {
    const deg = i * 45, a = (deg * Math.PI) / 180, half = Math.tan(Math.PI / N) * R, front = i === 0;
    // 위로 갈수록 좁아지게 세 토막으로 나눈다
    for (let j = 0; j < 4; j++) {
      const w = half * (1 - (j * (1 - 7 / R)) / 4) + 1.4, y0 = (len * j) / 4, y1 = (len * (j + 1)) / 4;
      const skin = hide(1631 + k * 20 + i, 0.46 + (i % 2) * 0.05), paint: Paint = (t) => {
        const u = t.x;
        if (front && t.nz > 0.5 && Math.abs(u) < 12 - (y0 + (t.y - y0)) * 0.16 && t.y < 52) return tone(C.char, 0.1 + (Math.abs(u) > 9 - t.y * 0.16 ? 0.3 : 0));
        // 손바닥을 찍은 자국
        if (k === 1 && !front && Math.hypot(u - 2, t.y - 40) < 7 && rand(fl(u), fl(t.y), 1632) < 0.8) return tone(C.rug, 0.6);
        if (j === 0 && t.y < 5) return tone(C.bark, 0.2);
        return skin({ ...t, nx: 0 });
      };
      out.push(box(`p${i}_${j}`, [-w, y0 - (j ? 0 : SINK * 2), R - 2.2 - j * 0.16], [w, y1 + (j < 3 ? 0.4 : 0), R + 0.6 - j * 0.16], paint, [-tilt, 0, 0], [0, 0, R]));
      // 돌려 세우는 것은 뼈대로 한다
      out[out.length - 1].bone = `s${i}`;
    }
    out.push({ ...pole(`stick${i}`, [0, H - 8, 7], [0, H + 22 + (i % 3) * 5, -8 - (i % 2) * 3], 1.4, plain(C.wood, 0.5)), bone: `s${i}` });
    void a;
  }
  out.push(box("dark", [-6, H - 10, -6], [6, H - 2, 6], plain(C.char, 0.2)));
  const pegs = Array.from({ length: 6 }, (_, i) => { const a = 0.9 + i * 0.9, x = Math.sin(a) * 60, z = Math.cos(a) * 60; return box(`peg${i}`, [x - 1.6, -SINK, z - 1.6], [x + 1.6, 7, z + 1.6], plain(C.wood, 0.6)); });
  const bones = [{ name: "root", pivot: [0, 0, 0] as V3 }, ...Array.from({ length: N }, (_, i) => ({ name: `s${i}`, parent: "root", pivot: [0, 0, 0] as V3, rot: [0, i * 45, 0] as V3 }))];
  return model(`hidetent-${k}`, [...out, ...pegs, ...(k ? skull("trophy", [0, 56, 31], 1) : [])], bones);
}
/** 들머리의 표식: 엇갈려 묶은 장대에 양의 머리뼈와 갈비뼈를 걸었다. */
function bonesign(): ModelDef {
  const w = plain(C.wood, 0.4), out: BoxDef[] = [pole("a", [-20, -SINK, 0], [13, 74, 0], 2.4, w), pole("b", [20, -SINK, 3], [-13, 74, 3], 2.4, w), box("tie", [-4.4, 40, -3], [4.4, 47, 6], plain(C.cloth, 0.5)), ...skull("head", [0, 49, 8], 1.15)];
  for (let i = 0; i < 5; i++) out.push(box(`rib${i}`, [-13 + i * 6, 19 + (i % 2) * 3, 2], [-11.4 + i * 6, 36, 3.6], bone, [0, 0, (i - 2) * 7]));
  out.push(box("line", [-15, 35, 1.8], [15, 36.6, 3.8], plain(C.cloth, 0.4)));
  for (const q of [-1, 1]) out.push(box(`rag${q}`, [q * 15 - 3, 50, q > 0 ? -1.4 : 2.4], [q * 15 + 3, 70, q > 0 ? 0 : 3.8], (t) => tone(C.rug, 0.5 + noise2(t.x * 0.4, t.y * 0.1, 1641) * 0.16), [0, 0, q * 9]));
  return model("bonesign", out);
}
/** 카르가의 돌: 털가죽을 깐 넓적한 바위와, 뒤에 꽂은 창들. */
function warstone(): ModelDef {
  const st = stones(0.42, 1651, 30, 60, C.rock, 0.1), spear = (i: number, x: number, lean: number): BoxDef[] => {
    const a: V3 = [x, -SINK, -24], b: V3 = [x + lean, 92 + (i % 2) * 8, -30];
    return [pole(`spear${i}`, a, b, 1.5, plain(C.wood, 0.5)), box(`tip${i}`, [b[0] - 3, b[1] - 3, b[2] - 1.2], [b[0] + 3, b[1] + 12, b[2] + 1.2], plain(C.iron, 0.62), [0, 0, -lean * 0.6])];
  };
  return model("warstone", [
    box("seat", [-36, -SINK * 2, -20], [34, 21, 19], st, [0, 4, 2]), box("back", [-28, -SINK * 2, -28], [30, 47, -14], stones(0.36, 1652, 30, 50, C.rock, 0.16), [-7, -3, 0]), box("step", [-20, -SINK, 15], [24, 7, 30], st, [0, -6, 0]),
    box("pelt", [-22, 21, -15], [22, 25, 16], fur(1653)), box("drape", [-19, 8, 18.6], [17, 24.6, 21.4], fur(1654, C.bark, 0.38), [5, 0, 0]), box("pelt2", [-15, 24, -15], [17, 46, -11.6], fur(1655, C.straw, 0.36), [-8, 0, 0]),
    ...spear(0, -27, -8), ...spear(1, -11, -3), ...spear(2, 9, 3), ...spear(3, 28, 9), ...skull("sk", [31, 23, 6], 0.9),
  ]);
}
/** 싸움 깃발: 검은 외눈을 그린 가죽. */
function warbanner(): ModelDef {
  const skin = hide(1661, 0.42, C.rug);
  return model("warbanner", [post("pole", 0, 0, 126, 2.6), box("bar", [-20, 112, -1.8], [20, 115.4, 1.8], plain(C.wood, 0.5)), ...skull("top", [0, 124, 0], 0.9),
    box("hide", [-17, 54, 2], [17, 113, 3.8], (t) => {
      const u = t.x, v = t.y - 86, eye = Math.abs(v) < 9 - (u * u) / 22;
      if (t.y < 60 + 6 * Math.abs(Math.sin(u * 0.32))) return tone(C.bark, 0.14);
      return eye ? (Math.hypot(u, v) < 4.2 ? tone(C.rug, 0.8) : tone(C.char, 0.2)) : skin(t);
    }), ...[-1, 1].map((q) => box(`tail${q}`, [q * 18 - 1.4, 88, -1], [q * 18 + 1.4, 112, 1], fur(1662, C.bark, 0.5)))]);
}
/** 오거를 묶은 말뚝. k 1: 사슬이 끊어졌다. */
function chainpost(k: number): ModelDef {
  const w = plain(C.wood, 0.34, 1671), out: BoxDef[] = [...prism("stake", "root", 1, [0, 22, 0], 9, 52, (t) => (t.y > 44 ? tone(C.wood, 0.62) : w(t))), box("ring", [-11, 26, -11], [11, 31, 11], plain(C.iron, 0.42))];
  const path: V3[] = [[10, 28, 2], [21, 1.4, 9], [33, 1.4, 14], [44, 1.4, 11], [54, 1.4, 16]];
  for (let i = 0; i < (k ? 3 : 4); i++) out.push(pole(`chain${i}`, path[i], path[i + 1], 1.5, link));
  out.push(box("cuff", k ? [62, -0.4, 22] : [52, -0.4, 13], k ? [74, 4, 30] : [64, 5, 22], plain(C.iron, 0.4), [0, 24, 0]));
  return model(`chainpost-${k}`, out);
}
/** 봉화대: 돌단 위에 엇갈려 쌓은 장작과 젖은 풀. k 1: 타고 남은 숯. */
function beacon(k: number): ModelDef {
  const st = stones(0.46, 1681, 9, 17, C.rock, 0.12), out: BoxDef[] = [box("base", [-34, -SINK * 2, -28], [34, 15, 28], st), box("lip", [-29, 15, -23], [29, 19, 23], stones(0.36, 1682, 8, 14))];
  for (let j = 0; j < (k ? 2 : 6); j++) for (let i = 0; i < 4; i++) {
    const o = -18 + i * 12, y = 19 + j * 7.6, across = j % 2, r = 3.6 - j * 0.1, l = 25 - j * 1.6, paint: Paint = (t) => (k ? tone(C.char, 0.4 + rand(i, j, 1683) * 0.4 + (rand(fl(t.x), fl(t.z), 1684) > 0.9 ? 0.4 : 0)) : Math.abs(across ? t.nz : t.nx) > 0.5 ? tone(C.wood, 0.7) : tone(C.bark, 0.4 + rand(i, j, 1683) * 0.2 + noise2(t.x * 0.2, t.z * 0.2, 1685) * 0.1));
    const s = (o * (l - 5)) / 20;
    out.push(across ? box(`log${j}${i}`, [s - r, y, -l], [s + r, y + 7.4, l], paint) : box(`log${j}${i}`, [-l, y, s - r], [l, y + 7.4, s + r], paint));
  }
  if (k) out.push(box("ash", [-24, 19, -19], [24, 24, 19], (t) => tone(C.ash, 0.4 + noise2(t.x * 0.2, t.z * 0.2, 1686) * 0.3)));
  // 옆에 쌓아 둔 젖은 풀과 덮개 가죽
  out.push(box("wet", [38, -SINK, -16], [62, 14, 12], (t) => tone(rand(fl(t.x), fl(t.z + t.y), 1687) < 0.5 ? C.moss : C.straw, 0.34 + noise2(t.x * 0.3, t.y * 0.3 + t.z * 0.3, 1688) * 0.2), [0, 9, 0]), box("wet2", [42, 10, -11], [58, 21, 8], (t) => tone(C.moss, 0.44 + noise2(t.x * 0.4, t.z * 0.4, 1689) * 0.2), [0, -12, 4]), box("sheet", [-62, -SINK, -13], [-41, 5, 15], hide(1690, 0.4), [0, -8, 0]));
  return model(`beacon-${k}`, out);
}
/** 와이번의 둥지: 통나무만 한 가지를 둥글게 얽었다. 안은 비어 있고, 들어가 설 수 있다. */
function nest(): ModelDef {
  const out: BoxDef[] = [], R = 84;
  for (let i = 0; i < 54; i++) {
    const a = i * 2.39996, r = R + (rand(1701, i) - 0.5) * 26, x = Math.cos(a) * r, z = Math.sin(a) * r * 0.74, l = 20 + rand(1702, i) * 16, w = 1.8 + rand(1703, i) * 2.2, y = rand(1704, i) * 13;
    // 앞쪽은 낮게 허물어져 있어 그리로 드나든다
    if (z > 50 && Math.abs(x) < 34) continue;
    const s = rand(1705, i);
    out.push(box(`twig${i}`, [x - l, y, z - w], [x + l, y + w * 2, z + w], (t) => (s < 0.14 ? bone(t) : tone(s < 0.4 ? C.ash : C.bark, (s < 0.4 ? 0.3 : 0.4) + noise2(t.x * 0.2, t.y * 0.4 + t.z * 0.3, 1706) * 0.16 + (t.ny > 0.5 ? 0.12 : 0))), [(rand(1707, i) - 0.5) * 20, (-a * 180) / Math.PI + 90 + (rand(1708, i) - 0.5) * 50, (rand(1709, i) - 0.5) * 24]));
  }
  // 바닥에 깐 털과 마른 풀
  out.push(box("bed", [-50, -SINK, -36], [50, 1.6, 34], (t) => tone(rand(fl(t.x / 5), fl(t.z / 4), 1710) < 0.3 ? C.cloth : C.straw, 0.42 + noise2(t.x * 0.14, t.z * 0.14, 1711) * 0.2 + (rand(fl(t.x), fl(t.z), 1712) - 0.5) * 0.14), [0, 7, 0]));
  return model("nest", out);
}
/** 알 둘. 검푸른 껍데기에 돌 같은 얼룩. */
function eggs(): ModelDef {
  const shell = (seed: number): Paint => (t) => tone(C.rock, 0.36 + noise2(t.x * 0.3 + t.z * 0.2, t.y * 0.3, seed) * 0.2 + t.fy * 0.24 + (rand(fl(t.x + t.z), fl(t.y), seed) > 0.86 ? 0.22 : 0));
  const egg = (n: string, x: number, z: number, s: number, seed: number): BoxDef[] => [
    ...prism(`${n}a`, "root", 1, [x, 6 * s, z], 8 * s, 11 * s, shell(seed)), ...prism(`${n}b`, "root", 1, [x, 14.4 * s, z], 6.6 * s, 7 * s, shell(seed)), ...prism(`${n}c`, "root", 1, [x, 19 * s, z], 4 * s, 4 * s, shell(seed))];
  return model("eggs", [...egg("one", -8, 1, 1, 1721), ...egg("two", 9, -3, 0.88, 1722)]);
}
/** 골짜기에 처박혀 옆으로 누운 짐마차. 할퀸 자국이 세 줄 나 있다. */
function wagonover(): ModelDef {
  const wood: Paint = (t) => {
    const u = t.x, v = t.nz > 0.4 || t.nz < -0.4 ? t.y : t.z;
    // 발톱 자국
    if (t.nz > 0.4 && [0, 8, 16].some((o) => Math.abs(u - 6 - o - v * 0.5) < 1.3) && v > 6 && v < 34) return tone(C.wood, 0.92);
    if (Math.abs(Math.abs(u) - 30) < 1.4) return tone(C.iron, 0.44);
    return tone(C.wood, 0.46 + (rand(fl(v / 6), 1731) - 0.5) * 0.18 + noise2(u * 0.14, fl(v / 6) * 3, 1732) * 0.12 - (wrap(v, 6) < 1 ? 0.24 : 0));
  };
  const wheel = (n: string, c: V3, r: number): BoxDef[] => prism(n, "root", 2, c, r, 4, (t) => {
    const q = around(t, 2, c);
    if (!q.cap || q.rad > r - 1.4) return tone(C.iron, 0.46);
    if (q.rad > r - 4 || q.rad < 3) return tone(C.wood, q.rad < 3 ? 0.3 : 0.44);
    const k = wrap(q.ang / (Math.PI / 4), 1), off = Math.min(k, 1 - k) * (Math.PI / 4) * q.rad;
    return off < 1 ? tone(C.wood, 0.56) : tone(C.char, 0.42);
  });
  return model("wagonover", [
    // 짐칸의 바닥이 앞(+Z)을 본다
    box("floor", [-40, -SINK, 8], [40, 42, 12], wood, [-9, 3, -4]), box("side_lo", [-40, -SINK, -18], [40, 3, 9], wood, [0, 3, -4]), box("side_hi", [-40, 36, -16], [38, 40, 10], wood, [-9, 3, -4]), box("tail", [-42, -SINK, -16], [-38, 38, 9], wood, [-9, 3, -4]),
    ...wheel("w1", [-24, 25, 20], 15), ...wheel("w2", [27, 44, 19], 13), box("axle1", [-26, 23, 10], [-22, 27, 24], plain(C.iron, 0.4)), box("axle2", [25, 42, 9], [29, 46, 23], plain(C.iron, 0.4)),
    pole("shaft", [40, 5, 10], [84, 1, 24], 2, plain(C.wood, 0.5)), box("canvas", [-30, -SINK, -46], [28, 9, -14], (t) => tone(C.cloth, 0.56 + noise2(t.x * 0.1, t.z * 0.14, 1733) * 0.2), [6, -5, 3]), box("canvas2", [-10, 2, -52], [34, 15, -22], (t) => tone(C.cloth, 0.62 + noise2(t.x * 0.12, t.z * 0.1, 1734) * 0.2), [-5, 9, -6]),
    ...prism("loose", "root", 1, [-62, 1.4, 28], 13, 4, (t) => { const r = Math.hypot(t.x + 62, t.z - 28); return r > 11 ? tone(C.iron, 0.46) : r > 8.6 || r < 3 ? tone(C.wood, 0.46) : wrap(Math.atan2(t.z - 28, t.x + 62) / (Math.PI / 4), 1) < 0.28 ? tone(C.wood, 0.54) : tone(C.char, 0.42); }),
  ]);
}
/** 벼랑 끝의 돌무덤. k 0: 돌을 쌓아 덮고 부러진 무기를 꽂았다, 1: 파 놓기만 한 빈 자리. */
function howl(k: number): ModelDef {
  const out: BoxDef[] = [];
  if (k === 2) {
    // 늪의 물이 한쪽으로 돌며 빨려 드는 구멍
    out.push(...prism("swirl", "root", 1, [0, 0, 0], 40, 2.4, (t) => {
      const r = Math.hypot(t.x, t.z), a = Math.atan2(t.z, t.x), arm = wrap((a + r * 0.075) / (Math.PI / 1.5), 1);
      return r < 17 ? tone(C.char, 0.06 + r * 0.004) : tone(C.water, (arm < 0.16 ? 0.62 : 0.2) + Math.min(0.16, (r - 17) * 0.008) + noise2(t.x * 0.2, t.z * 0.2, 1761) * 0.1);
    }));
    for (let i = 0; i < 15; i++) { const a = (i / 15) * Math.PI * 2, far = 42 + rand(1762, i) * 6, x = Math.sin(a) * far, z = Math.cos(a) * far, s = 6 + rand(1763, i) * 5; out.push(box(`s${i}`, [x - s, -SINK, z - s], [x + s, (z > 14 ? 3 : 6) + rand(1764, i) * (z > 14 ? 3 : 12), z + s], (t) => tone(C.rock, 0.36 + rand(1765, i) * 0.18 + (t.ny > 0.5 ? 0.12 : 0) + noise2(t.x * 0.3, t.z * 0.3, 1766) * 0.1), [0, i * 37, 0])); }
  } else if (k) {
    out.push(box("hole", [-9, -SINK, -20], [9, 0.7, 20], (t) => tone(C.char, 0.14 + Math.max(0, Math.abs(t.x) - 6) * 0.1 + Math.max(0, Math.abs(t.z) - 17) * 0.1)));
    for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2, x = Math.sin(a) * 13, z = Math.cos(a) * 25, s = 3 + rand(1741, i) * 2; out.push(box(`s${i}`, [x - s, -SINK, z - s], [x + s, 2.4 + rand(1742, i) * 3, z + s], (t) => tone(C.rock, 0.5 + rand(1743, i) * 0.2 + (t.ny > 0.5 ? 0.12 : 0)), [0, i * 41, 0])); }
    out.push(box("spoil", [18, -SINK, -16], [32, 7, 14], (t) => tone(C.dirt, 0.46 + noise2(t.x * 0.3, t.z * 0.3, 1744) * 0.2), [0, 8, -7]));
  } else {
    for (let i = 0; i < 22; i++) { const j = i < 13 ? 0 : i < 19 ? 1 : 2, a = i * 2.4, r = [1, 0.62, 0.3][j], x = Math.sin(a) * 11 * r, z = Math.cos(a) * 21 * r, s = 4.6 + rand(1745, i) * 2.6; out.push(box(`s${i}`, [x - s, j * 5 - (j ? 0 : SINK), z - s], [x + s, j * 5 + 6 + rand(1746, i) * 2, z + s], (t) => tone(C.rock, 0.46 + rand(1747, i) * 0.22 + (t.ny > 0.5 ? 0.12 : 0) + noise2(t.x * 0.3, t.z * 0.3, 1748) * 0.1), [0, i * 41, (i % 5) * 3 - 6])); }
    out.push(pole("haft", [0, 4, -20], [3, 38, -23], 1.6, plain(C.wood, 0.46)), box("knot", [-4, 28, -24.6], [7, 32, -20.4], plain(C.rug, 0.5)));
  }
  return model(`howl-${k}`, out);
}
/** 귀를 꿴 줄. 사냥패의 셈이다. */
function earline(): ModelDef {
  const out: BoxDef[] = [post("a", -28, 0, 44), post("b", 28, 0, 46), box("line", [-28, 39, -0.7], [28, 40.4, 0.7], plain(C.cloth, 0.6), [0, 0, 1.4])];
  for (let i = 0; i < 9; i++) out.push(box(`ear${i}`, [-23 + i * 5.6, 32.6 + i * 0.13, -0.6], [-19.6 + i * 5.6, 39 + i * 0.13, 0.8], (t) => tone(C.moss, 0.5 + rand(i, 1751) * 0.16 + (t.fy < 0.3 ? 0.14 : 0)), [0, 0, (rand(1752, i) - 0.5) * 26]));
  return model("earline", out);
}
/** 가죽을 펴 말리는 틀과, 고기를 너는 시렁. */
function hideframe(): ModelDef {
  const w = plain(C.wood, 0.46), skin = hide(1761, 0.6, C.cloth);
  return model("hideframe", [post("a", -26, 0, 60), post("b", 26, 0, 60), box("top", [-30, 54, -2], [30, 58, 2], w), box("low", [-30, 8, -2], [30, 11.6, 2], w), box("skin", [-19, 16, -0.6], [19, 50, 0.8], (t) => (Math.abs(t.x) > 15 - 4 * Math.cos((t.y - 33) * 0.16) ? tone(C.bark, 0.34) : skin(t))),
    ...[-1, 1].flatMap((q) => [22, 44].map((y) => box(`tie${q}${y}`, [q < 0 ? -25 : 18, y, -0.4], [q < 0 ? -18 : 25, y + 1.4, 0.8], plain(C.cloth, 0.6)))), pole("prop", [0, -SINK, -24], [0, 55, -1], 1.6, w)]);
}
function meatrack(): ModelDef {
  const w = plain(C.wood, 0.4), out: BoxDef[] = [];
  for (const q of [-1, 1]) out.push(pole(`l${q}`, [q * 32, -SINK, -12], [q * 32, 52, 0], 1.8, w), pole(`r${q}`, [q * 32, -SINK, 12], [q * 32, 52, 0], 1.8, w));
  out.push(box("bar", [-38, 48, -1.8], [38, 51.6, 1.8], w));
  for (let i = 0; i < 9; i++) { const x = -27 + i * 6.7, h = 14 + rand(1771, i) * 14; out.push(box(`m${i}`, [x - 2.4, 48 - h, -1.2], [x + 2.4, 48, 1.4], (t) => tone(i % 3 === 1 ? C.rug : C.autumn, 0.3 + rand(1772, i) * 0.16 + (Math.abs(t.x - x) > 1.6 ? 0.16 : 0)))); }
  return model("meatrack", out);
}
/** 늪에 반쯤 가라앉은 옛 전차의 바퀴와 갈비뼈, 녹슨 투구. */
function sunken(): ModelDef {
  const c: V3 = [-6, 5, 0], rust: Paint = (t) => tone(C.autumn, 0.26 + noise2(t.x * 0.3, t.y * 0.3 + t.z * 0.3, 1781) * 0.2), slime = (p: Paint): Paint => (t) => (t.ny > 0.3 && rand(fl(t.x), fl(t.z), 1782) < 0.6 ? tone(C.moss, 0.46) : p(t));
  const out: BoxDef[] = prism("wheel", "root", 2, c, 27, 5, (t) => { const q = around(t, 2, c); if (!q.cap || q.rad > 24) return slime(rust)(t); const k = wrap(q.ang / (Math.PI / 4), 1), off = Math.min(k, 1 - k) * (Math.PI / 4) * q.rad; return off < 1.5 || q.rad < 5 ? tone(C.bark, 0.44) : tone(C.char, 0.3); }).map((b) => ({ ...b, rot: [b.rot?.[0] ?? 0, b.rot?.[1] ?? 0, b.rot?.[2] ?? 0] as V3 }));
  for (let i = 0; i < 6; i++) out.push(pole(`rib${i}`, [26 + i * 7, -SINK, -10], [25 + i * 7, 20 - Math.abs(i - 2) * 3, -2], 1.3, bone), pole(`ribb${i}`, [26 + i * 7, -SINK, 12], [27 + i * 7, 17 - Math.abs(i - 2) * 3, 5], 1.3, bone));
  out.push(box("helm", [-44, -SINK, 10], [-32, 8, 21], slime(rust), [8, 20, -14]), box("crest", [-40, 7, 9], [-36, 13, 20], rust, [8, 20, -14]), pole("blade", [8, -SINK, 22], [16, 34, 18], 1.8, rust));
  return model("sunken", out);
}
/** 묻힌 왕의 돌관. k 1: 뚜껑을 밀어 놓았다. 안에는 돌멩이뿐이다. */
function kingbox(k: number): ModelDef {
  const st: Paint = (t) => {
    // 옆면에 새긴 일곱 부족의 띠
    if (t.nz > 0.5 && t.y > 8 && t.y < 22) { const u = wrap(t.x + 40, 11.4), v = t.y - 15; return Math.abs(Math.hypot(u - 5.7, v) - 3.6) < 1 || (Math.abs(u - 5.7) < 0.8 && Math.abs(v) < 3) ? tone(C.gold, 0.5) : tone(C.rock, 0.4); }
    return stones(0.54, 1791, 40, 90, C.rock, 0.06)(t);
  };
  const lidPaint: Paint = (t) => {
    if (t.ny < 0.5) return tone(C.rock, 0.6);
    const u = t.fx * 88 - 44, v = t.fz * 40 - 20;
    // 누운 왕의 모습: 머리, 관, 몸, 칼
    const head = Math.hypot(u + 28, v) < 6.4, crown = u < -32 && u > -39 && Math.abs(v) < 7, body = u > -21 && u < 34 && Math.abs(v) < 10 - (u + 21) * 0.07, sword = Math.abs(v) < 1.3 && u > -12 && u < 30;
    return sword ? tone(C.gold, 0.7) : crown ? tone(C.gold, 0.56) : head ? tone(C.rock, 0.86) : body ? tone(C.rock, 0.74 + noise2(u * 0.2, v * 0.4, 1792) * 0.1) : tone(C.rock, 0.5 + noise2(u * 0.1, v * 0.1, 1793) * 0.1);
  };
  const out: BoxDef[] = k
    ? [box("floor", [-41, -SINK, -17], [41, 7, 17], plain(C.rock, 0.26)), box("n", [-44, -SINK, -20], [44, 26, -16], st), box("s", [-44, -SINK, 16], [44, 26, 20], st), box("w", [-44, -SINK, -16], [-40, 26, 16], st), box("e", [40, -SINK, -16], [44, 26, 16], st), box("lid", [-46, 0, 22], [42, 7, 62], lidPaint, [-24, 6, 0])]
    : [box("chest", [-44, -SINK, -20], [44, 26, 20], st), box("lid", [-47, 26, -23], [47, 32, 23], lidPaint)];
  if (k) for (let i = 0; i < 16; i++) { const x = (rand(1794, i) - 0.5) * 70, z = (rand(1795, i) - 0.5) * 24, s = 2.6 + rand(1796, i) * 2.6; out.push(box(`pebble${i}`, [x - s, 6, z - s], [x + s, 8 + s * 1.3, z + s], (t) => tone(C.rock, 0.56 + rand(1797, i) * 0.24 + (t.ny > 0.5 ? 0.1 : 0)), [0, i * 43, (i % 5) * 5 - 10])); }
  return model(`kingbox-${k}`, out);
}
/** 벽의 새김. 0: 싸우는 일곱 부족, 1: 창을 꺾고 왕 앞에 선 부족들, 2: 왕을 묻는 행렬. */
function relief(k: number): ModelDef {
  const man = (u: number, v: number, s = 1) => Math.hypot(u, v - 13 * s) < 2.7 * s || (Math.abs(u) < 2.4 * s && v > 2 * s && v < 11 * s) || (Math.abs(Math.abs(u) - 1.6 * s) < 0.9 * s && v >= -4 * s && v <= 2 * s);
  const art = (x: number, y: number): number | null => {
    if (k === 0) { const i = fl((x + 42) / 12), u = wrap(x + 42, 12) - 6, v = y - 14 - (i % 2) * 15, q = i % 2 ? 1 : -1; return man(u, v) ? 0.86 : Math.abs(u - q * (v - 6) * 0.7) < 0.9 && v > -2 && v < 16 ? 0.96 : null; }
    if (k === 1) { if (man(x, y - 20, 1.7)) return 0.96; if (Math.abs(x) < 6 && y > 46 && y < 50 + 3 * Math.abs(Math.sin(x * 0.9))) return 1; const u = wrap(Math.abs(x) - 14, 9.6) - 4.8, v = y - 12; return Math.abs(x) > 14 && Math.abs(x) < 43 && man(u, v, 0.82) ? 0.76 : Math.abs(y - 8) < 1 && wrap(x, 9) < 6 ? 0.9 : null; }
    const u = wrap(x + 43, 10.4) - 5.2, v = y - 10; return man(u, v, 0.86) ? 0.78 : y > 27 && y < 33 && Math.abs(x) < 34 ? 0.92 : Math.hypot(x + 24, y - 36) < 3.4 ? 0.98 : y > 33 && y < 38 && x > -19 && x < 22 ? 0.84 : null;
  };
  return model(`relief-${k}`, [box("slab", [-48, -SINK, -5], [48, 58, 5], (t) => {
    if (t.nz < 0.5) return tone(C.rock, 0.42 + (t.ny > 0.5 ? 0.16 : 0));
    if (Math.abs(t.x) > 44.6 || t.y > 54 || t.y < 4) return tone(C.rock, 0.64 + noise2(t.x * 0.2, t.y * 0.2, 1801) * 0.1);
    const a = art(t.x, t.y), sh = art(t.x - 1, t.y + 1);
    return a !== null ? tone(C.cloth, a * 0.86 + noise2(t.x * 0.3, t.y * 0.3, 1802) * 0.08) : sh !== null ? tone(C.rock, 0.14) : tone(C.rock, 0.36 + noise2(t.x * 0.14, t.y * 0.14, 1803) * 0.1);
  })]);
}
/** 벼랑에 층층이 튀어나온 바위턱. 원점은 벼랑 끝의 윗면이고, 앞(+Z)으로 내려간다. */
function ledge(): ModelDef {
  const out: BoxDef[] = [];
  for (let i = 0; i < 9; i++) {
    const y = -6 - i * 21, x = (i % 2 ? 15 : -14) + (rand(1811, i) - 0.5) * 8, w = 17 + rand(1812, i) * 7, d = 8 + i * 3.4;
    out.push(box(`s${i}`, [x - w, y - 16, -26], [x + w, y, d], (t) => tone(C.rock, 0.5 + rand(1813, i) * 0.12 + (t.ny > 0.5 ? 0.26 : 0) + noise2(side(t) * 0.14, t.y * 0.2 + t.z * 0.1, 1814) * 0.12 - (t.fy < 0.2 ? 0.14 : 0)), [0, (rand(1815, i) - 0.5) * 16, (rand(1816, i) - 0.5) * 6]));
  }
  return model("ledge", out);
}
/** 벼랑 아래까지 닿는 긴 밧줄. */
function longrope(): ModelDef {
  const line: Paint = (t) => tone(C.cloth, 0.5 + (wrap(t.y + t.x + t.z, 4) < 1.4 ? -0.18 : 0.06));
  return model("longrope", [post("stake", 0, -26, 20, 3.4), box("knot", [-4.6, 8, -30.6], [4.6, 13, -21.4], line), box("lie", [-1.3, 1, -22], [1.3, 3.6, 19], line), box("hang", [-1.3, -178, 18], [1.3, 3, 20.6], line), ...Array.from({ length: 9 }, (_, i) => box(`k${i}`, [-2.5, -18 - i * 18, 16.8], [2.5, -13.4 - i * 18, 21.8], line))]);
}
export const heath: ModelDef[] = [ledge(), longrope(), tor(0), tor(1), tor(2), hidetent(0), hidetent(1), bonesign(), warstone(), warbanner(), chainpost(0), chainpost(1), beacon(0), beacon(1), nest(), eggs(), wagonover(), howl(0), howl(1), howl(2), earline(), hideframe(), meatrack(), sunken(), kingbox(0), kingbox(1), relief(0), relief(1), relief(2)];
