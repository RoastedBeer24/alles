// 1막 첫 지역의 건물과 장소의 소품: 여관, 물방앗간, 오두막, 다리, 수문, 목책, 망루, 사당, 선돌, 무덤, 파수탑, 굴 입구 따위.
// 약속은 props.ts와 같다: 원점은 바닥 한가운데, +Z가 화면의 앞면. 부딪히는 모양은 블록에서 저절로 나온다 (src/maps/solids.ts).
// 건물 안에는 들어가지 않는다. 문과 창은 그림이고, 튀어나온 틀만 얇은 블록이다.

import { clamp, noise2, rand } from "pixelfx";
import { C } from "../palette";
import { around, model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, RGBA, Texel, V3 } from "./types";

export type Paint = (t: Texel) => RGBA;
export const box = (name: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3): BoxDef => ({ name, bone: "root", from, to, paint, ...(rot ? { rot } : {}), ...(pivot ? { pivot } : {}) });
/** 이름에 머리말을 붙이고 옮긴다. */
const shift = (tag: string, d: V3, list: BoxDef[]): BoxDef[] =>
  list.map((b) => {
    const mv = (v: V3): V3 => [v[0] + d[0], v[1] + d[1], v[2] + d[2]];
    return { ...b, name: `${tag}_${b.name}`, from: mv(b.from), to: mv(b.to), ...(b.pivot ? { pivot: mv(b.pivot) } : {}), paint: (t: Texel) => b.paint({ ...t, x: t.x - d[0], y: t.y - d[1], z: t.z - d[2] }) };
  });
export const wrap = (v: number, n: number) => ((v % n) + n) % n;
/** 옆면에서 가로 방향의 자리. */
export const side = (t: Texel) => (Math.abs(t.nx) > 0.5 ? t.z : t.x);

// ---- 칠하기

/** 널. 세로로 세우거나(up) 눕힌다. */
export const boards = (ramp: number[], l: number, seed: number, wide = 6, up = true): Paint => (t) => {
  const flat = Math.abs(t.ny) > 0.5, a = flat ? t.x : up ? side(t) : t.y, b = flat ? t.z : up ? t.y : side(t);
  const i = Math.floor(a / wide), cut = Math.floor((b + rand(seed, i, 3) * 40) / 40);
  return tone(ramp, l + (rand(seed, i, cut) - 0.5) * 0.14 - (wrap(a, wide) >= wide - 1 ? 0.2 : 0) - (wrap(b + rand(seed, i, 3) * 40, 40) < 1 ? 0.14 : 0) + noise2(a * 0.5, b * 0.09, seed) * 0.07);
};
/** 쌓은 돌. */
export const stones = (l: number, seed: number, h = 8, w = 14, ramp = C.rock, moss = 0): Paint => (t) => {
  const flat = Math.abs(t.ny) > 0.5, a = flat ? t.x : side(t), y = flat ? t.z : t.y, row = Math.floor(y / h), off = rand(seed, row, 1) * w, i = Math.floor((a + off) / w), fx = wrap(a + off, w), fy = wrap(y, h);
  if (moss && noise2(a * 0.09, y * 0.09, seed + 5) + (flat ? 0.25 : 0) > 1 - moss) return tone(C.moss, 0.4 + rand(Math.floor(a), Math.floor(y), seed) * 0.25);
  const gap = fx < 1 || fy < 1, lit = fy > h - 2.2 || fx < 2;
  return tone(ramp, gap ? l - 0.24 : l + (rand(seed, row, i) - 0.5) * 0.2 + (lit ? 0.07 : 0) + noise2(a * 0.3, y * 0.3, seed) * 0.06);
};
/** 회반죽 벽과 나무 뼈대. */
export const timber = (w: number, h: number, seed: number, bay: number): Paint => (t) => {
  const a = side(t), half = w / 2, u = wrap(a + half, bay), y = t.y;
  const beam = u < 4 || half - Math.abs(a) < 4 || h - y < 4 || Math.abs(y - h * 0.5) < 2.5 || y < 4;
  const brace = Math.abs(u - bay / 2 - (y - h * 0.25) * 0.5) < 2 && y < h * 0.5 && Math.floor((a + half) / bay) % 2 === 0;
  if (beam || brace) return tone(C.wood, 0.3 + noise2(a * 0.3, y * 0.3, seed) * 0.08);
  return tone(C.cloth, 0.66 + noise2(a * 0.08, y * 0.08, seed) * 0.14 - (h - y < 9 ? 0.12 : 0) - (rand(Math.floor(a), Math.floor(y), seed) > 0.97 ? 0.12 : 0));
};
export const thatch = (seed: number, ramp = C.wood): Paint => (t) => {
  // 이엉: 단마다 끝이 들쭉날쭉하다
  const s = t.fy > 0.99 || t.fy < 0.01 ? t.fz * 100 : t.fy * 40, row = Math.floor((s + rand(seed, Math.floor(t.x / 2)) * 4) / 15), f = wrap(s + rand(seed, Math.floor(t.x / 2)) * 4, 15);
  return tone(ramp, 0.62 + (rand(seed, Math.floor(t.x / 1.5), row) - 0.5) * 0.26 - (f > 13 ? 0.24 : 0) + noise2(t.x * 0.05, s * 0.05, seed) * 0.12);
};
export const shingle = (seed: number, ramp: number[], l = 0.5): Paint => (t) => {
  const s = t.fz * 160, row = Math.floor(s / 9), a = t.x + (row % 2) * 4.5, i = Math.floor(a / 9), f = wrap(s, 9);
  if (noise2(t.x * 0.06, s * 0.06, seed + 3) > 0.5) return tone(C.moss, 0.42 + rand(i, row, seed) * 0.2);
  return tone(ramp, l + (rand(i, row, seed) - 0.5) * 0.2 - (wrap(a, 9) < 1 || f > 7.6 ? 0.2 : 0) + (f < 2 ? 0.08 : 0));
};
export const plain = (ramp: number[], l: number, seed = 1): Paint => (t) => tone(ramp, l + noise2(t.x * 0.3 + t.z * 0.2, t.y * 0.3, seed) * 0.09 + (t.ny > 0.5 ? 0.1 : 0));

// ---- 집

interface House {
  w: number;
  d: number;
  h: number;
  /** 지붕이 벽 위로 솟은 높이. */
  rise: number;
  wall: Paint;
  gable: Paint;
  roof: Paint;
  over?: number;
  /** 벽 밑의 돌기단. */
  base?: number;
  doors?: number[];
  /** [가운데 x, 아래 y] */
  windows?: [number, number][];
}
const DOOR = { w: 13, h: 50 };
function house(o: House): BoxDef[] {
  const { w, d, h, rise } = o, over = o.over ?? 10, run = d / 2 + over, drop = (rise * over) / (d / 2), len = Math.hypot(run, rise + drop), deg = (Math.atan2(rise, d / 2) * 180) / Math.PI, z1 = d / 2;
  const out = [box("walls", [-w / 2, -SINK * 3, -z1], [w / 2, h, z1], o.wall)];
  if (o.base) out.push(box("base", [-w / 2 - 2, -SINK * 3, -z1 - 2], [w / 2 + 2, o.base, z1 + 2], stones(0.42, 3)));
  const rows = Math.ceil(rise / 6);
  for (let i = 0; i < rows; i++) {
    const y0 = h + (rise * i) / rows, y1 = h + (rise * (i + 1)) / rows, z = z1 * (1 - (i + 0.6) / rows);
    for (const q of [-1, 1]) out.push(box(`gable${i}${q}`, [q < 0 ? -w / 2 : w / 2 - 3, y0, -z], [q < 0 ? -w / 2 + 3 : w / 2, y1, z], o.gable));
  }
  // 지붕 두 장. 가운데에서 만나고 처마가 내려온다
  for (const q of [-1, 1]) {
    const mz = (q * run) / 2, my = h + rise - (rise + drop) / 2 + 2.5;
    out.push(box(`roof${q}`, [-w / 2 - over, my - 2.5, mz - len / 2 - 1], [w / 2 + over, my + 2.5, mz + len / 2 + 1], (t) => o.roof({ ...t, fz: q > 0 ? t.fz : 1 - t.fz }), [q * deg, 0, 0]));
  }
  out.push(box("ridge", [-w / 2 - over - 1, h + rise + 1, -4], [w / 2 + over + 1, h + rise + 7, 4], plain(C.wood, 0.34)));
  (o.doors ?? []).forEach((x, i) => {
    const wd = DOOR.w, hd = DOOR.h;
    out.push(box(`door${i}`, [x - wd, 0, z1], [x + wd, hd, z1 + 1.4], (t) => (Math.hypot(t.x - x - 8, t.y - 24) < 1.8 ? tone(C.gold, 0.6) : Math.abs(t.y - 10) < 1.6 || Math.abs(t.y - 40) < 1.6 ? tone(C.iron, 0.4) : boards(C.wood, 0.4, 7, 5)(t))));
    out.push(box(`jamb${i}l`, [x - wd - 4, 0, z1], [x - wd, hd + 4, z1 + 3], plain(C.wood, 0.26)), box(`jamb${i}r`, [x + wd, 0, z1], [x + wd + 4, hd + 4, z1 + 3], plain(C.wood, 0.26)), box(`lintel${i}`, [x - wd, hd, z1], [x + wd, hd + 4, z1 + 3], plain(C.wood, 0.3)));
    out.push(box(`step${i}`, [x - wd - 3, -SINK, z1], [x + wd + 3, 3, z1 + 11], stones(0.5, 6, 20, 13)));
  });
  (o.windows ?? []).forEach(([x, y], i) => {
    // 불 켜진 창
    out.push(box(`win${i}`, [x - 9, y, z1], [x + 9, y + 20, z1 + 1], (t) => (Math.abs(t.x - x) < 1 || Math.abs(t.y - y - 10) < 1 ? tone(C.wood, 0.22) : [255, 206 + Math.round(noise2(t.x * 0.2, t.y * 0.2, i) * 20), 116, 255])));
    out.push(box(`sill${i}`, [x - 12, y - 3, z1], [x + 12, y, z1 + 4], plain(C.wood, 0.36)));
    for (const q of [-1, 1]) out.push(box(`shut${i}${q}`, [q < 0 ? x - 17 : x + 9, y, z1], [q < 0 ? x - 9 : x + 17, y + 20, z1 + 2], boards(C.moss, 0.45, 9 + i, 4)));
  });
  return out;
}
const chimney = (x: number, z: number, w: number, h: number, seed: number): BoxDef[] => [
  box("stack", [x - w, -SINK, z - w * 0.8], [x + w, h, z + w * 0.8], stones(0.44, seed, 7, 11)),
  box("stack_top", [x - w - 2, h, z - w * 0.8 - 2], [x + w + 2, h + 5, z + w * 0.8 + 2], stones(0.54, seed + 1, 7, 11)),
  box("stack_hole", [x - w + 3, h + 5, z - w * 0.8 + 3], [x + w - 3, h + 5.6, z + w * 0.8 - 3], () => tone(C.char, 0.1)),
];
export const post = (name: string, x: number, z: number, h: number, r = 2.5): BoxDef => box(name, [x - r, -SINK * 2, z - r], [x + r, h, z + r], plain(C.wood, 0.38, 5));

/** 세 갈래 여관: 두 층짜리 본채와 낮은 곁채, 앞에는 처마를 달아 낸 자리. */
function inn(): ModelDef {
  const W = 216, D = 118, H = 104, main = house({ w: W, d: D, h: H, rise: 58, over: 12, base: 14, wall: timber(W, H, 11, 27), gable: timber(D, 400, 12, 30), roof: shingle(4, C.autumn, 0.36), doors: [20], windows: [[-74, 20], [-32, 20], [74, 20], [-81, 68], [-27, 68], [27, 68], [81, 68]] });
  const wing = house({ w: 96, d: 92, h: 58, rise: 40, over: 9, base: 14, wall: stones(0.52, 21, 9, 15), gable: boards(C.wood, 0.42, 22), roof: thatch(23), windows: [[-22, 22], [22, 22]] });
  // 앞채의 처마: 기울인 널 지붕과 기둥
  const porch: BoxDef[] = [
    box("porch", [-2, 60, D / 2 - 3], [98, 63, D / 2 + 46], (t) => boards(C.wood, 0.5, 31, 7)(t), [14, 0, 0]),
    post("porch_a", 2, D / 2 + 38, 57), post("porch_b", 48, D / 2 + 38, 57), post("porch_c", 94, D / 2 + 38, 57),
    box("porch_beam", [-1, 51, D / 2 + 36], [97, 55, D / 2 + 40], plain(C.wood, 0.32)),
  ];
  // 간판: 세 갈래로 갈라진 길
  const sign: BoxDef[] = [
    box("arm", [-52, 82, D / 2], [-49, 85, D / 2 + 26], plain(C.iron, 0.4)),
    box("links", [-51, 79, D / 2 + 15], [-50, 83, D / 2 + 17], plain(C.iron, 0.5)), box("board", [-52, 60, D / 2 + 6], [-49, 80, D / 2 + 26], (t) => {
      const u = t.z - D / 2 - 16, v = t.y - 70;
      return Math.abs(u) > 8.6 || Math.abs(v) > 8.6 ? tone(C.wood, 0.3) : (v < 0 && Math.abs(u) < 1.2) || (v >= 0 && (Math.abs(u) < 1.2 || Math.abs(Math.abs(u) - v * 0.9) < 1.4)) ? tone(C.gold, 0.75) : tone(C.pine, 0.42);
    }),
  ];
  return model("inn", [...main, ...shift("wing", [-150, 0, 8], wing), ...shift("fire", [0, 0, 0], chimney(-60, -22, 11, 182, 41)), ...porch, ...sign]);
}

/** 물방앗간: 돌로 쌓은 아래층과 널로 두른 위층. 오른쪽 벽에 물레방아가 붙는다 (millwheel). */
function mill(): ModelDef {
  const W = 150, D = 120, H = 96, wall: Paint = (t) => (t.y < 52 ? stones(0.5, 51, 9, 15, C.rock, 0.3)(t) : boards(C.wood, 0.46, 52, 7)(t));
  return model("mill", [
    ...house({ w: W, d: D, h: H, rise: 62, over: 11, wall, gable: boards(C.wood, 0.42, 53, 7), roof: thatch(54), doors: [-34], windows: [[24, 22], [-34, 66], [30, 66]] }),
    box("band", [-W / 2 - 1.5, 50, -D / 2 - 1.5], [W / 2 + 1.5, 54, D / 2 + 1.5], plain(C.wood, 0.28)),
    box("axle", [W / 2, 34, -4], [W / 2 + 30, 42, 4], plain(C.wood, 0.3)),
    // 곡식을 끌어 올리는 도르래
    box("hoist", [-37, 106, D / 2 - 20], [-31, 112, D / 2 + 30], plain(C.wood, 0.34)),
    box("rope", [-34.7, 74, D / 2 + 25], [-33.3, 106, D / 2 + 26.4], plain(C.cloth, 0.5)),
  ]);
}
/** 물레방아. 축은 x 방향이고 원점은 축의 바로 아래 바닥이다. */
function millwheel(): ModelDef {
  const R = 50, Y = 38, out: BoxDef[] = [];
  const wet = (l: number): Paint => (t) => (t.y < 14 && noise2(t.x * 0.4, t.z * 0.2, 6) > -0.2 ? tone(C.moss, 0.36) : tone(C.wood, l + noise2(t.x * 0.4, t.y * 0.2 + t.z * 0.2, 6) * 0.1));
  for (let i = 0; i < 12; i++) {
    const deg = i * 30, seg = 2 * R * Math.tan(Math.PI / 12);
    for (const x of [-11, 9]) out.push(box(`rim${i}_${x}`, [x, Y + R - 5, -seg / 2], [x + 2, Y + R, seg / 2], wet(0.36), [deg, 0, 0], [0, Y, 0]));
    out.push(box(`paddle${i}`, [-9, Y + R - 13, -1.2], [9, Y + R + 3, 1.2], wet(0.52), [deg + 15, 0, 0], [0, Y, 0]));
    if (i < 6) out.push(box(`spoke${i}`, [-9.4, Y - R + 4, -1.8], [-5.4, Y + R - 4, 1.8], wet(0.42), [deg, 0, 0], [0, Y, 0]), box(`spokf${i}`, [5.4, Y - R + 4, -1.8], [9.4, Y + R - 4, 1.8], wet(0.42), [deg, 0, 0], [0, Y, 0]));
  }
  return model("millwheel", [...out, ...prism("hub", "root", 0, [0, Y, 0], 7, 26, plain(C.iron, 0.36))]);
}
/** 통나무 오두막. */
function cabin(): ModelDef {
  const W = 112, D = 92, H = 58, logs: Paint = (t) => {
    const f = wrap(t.y, 9), i = Math.floor(t.y / 9);
    return tone(C.bark, 0.52 + (rand(61, i) - 0.5) * 0.14 - Math.abs(f - 5) * 0.045 + noise2(side(t) * 0.1, i * 3, 61) * 0.12);
  };
  return model("cabin", [
    ...house({ w: W, d: D, h: H, rise: 44, over: 10, wall: logs, gable: boards(C.bark, 0.44, 62, 7), roof: shingle(63, C.bark, 0.5), doors: [22], windows: [[-24, 24]] }),
    ...[-1, 1].flatMap((q) => [0, 1, 2, 3, 4, 5].map((i) => box(`end${q}${i}`, [q * (W / 2 - 6) - 3.5, i * 9 + 1, D / 2], [q * (W / 2 - 6) + 3.5, i * 9 + 8, D / 2 + 5], (t) => tone(C.wood, Math.abs(t.nz) > 0.5 ? 0.62 - Math.hypot(t.x - q * (W / 2 - 6), t.y - i * 9 - 4.5) * 0.06 : 0.34)))),
    ...chimney(-44, -30, 9, 112, 64),
  ]);
}
/** 널로 지은 헛간. 앞이 크게 열렸다. */
function barn(): ModelDef {
  const W = 130, D = 100, H = 64;
  return model("barn", [
    ...house({ w: W, d: D, h: H, rise: 46, over: 9, wall: boards(C.wood, 0.4, 71, 8), gable: boards(C.wood, 0.38, 72, 8), roof: thatch(73) }),
    box("dark", [-30, 0, D / 2], [30, 54, D / 2 + 0.8], (t) => tone(C.char, 0.12 + 0.1 * (t.y / 54))),
    box("leaf_l", [-62, 0, D / 2 + 1], [-31, 54, D / 2 + 4], (t) => (Math.abs(t.y - 27 - (t.x + 46) * 1.5) < 2 || Math.abs(t.y - 4) < 2.5 || Math.abs(t.y - 50) < 2.5 ? tone(C.wood, 0.62) : boards(C.wood, 0.46, 74, 6)(t))),
    box("lintel", [-34, 54, D / 2], [34, 59, D / 2 + 4], plain(C.wood, 0.3)),
    box("hay", [8, 0, D / 2 + 0.5], [28, 20, D / 2 + 9], (t) => tone(C.gold, 0.5 + rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) * 0.22)),
  ]);
}

// ---- 물 위에 놓인 것

/** 다리 한 칸 (길이 2칸). 여러 개를 이어 놓는다. 원점의 높이가 널의 윗면이다. high면 골짜기 위로 높이 걸려서 기둥이 널 밑에서 끝난다 (돌기둥이 따로 받친다). */
function bridge(name: string, high = false): ModelDef {
  const L = 64, half = 48, deck: BoxDef[] = [];
  for (let i = 0; i < 8; i++) deck.push(box(`plank${i}`, [-L / 2 + i * 8 + 0.3, -4 - (i % 3 === 1 ? 0.6 : 0), -half], [-L / 2 + i * 8 + 7.7, i % 3 === 1 ? -0.6 : 0, half], (t) => tone(C.wood, 0.5 + (rand(81, i) - 0.5) * 0.16 + noise2(t.z * 0.08, i * 5, 81) * 0.14 - (half - Math.abs(t.z) < 2 ? 0.16 : 0))));
  const rail = [-1, 1].flatMap((q) => [box(`rail${q}`, [-L / 2, 22, q * 44 - 1.6], [L / 2, 26, q * 44 + 1.6], plain(C.wood, 0.52)), box(`mid${q}`, [-L / 2, 11, q * 44 - 1], [L / 2, 13.6, q * 44 + 1], plain(C.wood, 0.4)), box(`leg${q}`, [-3, high ? -13 : -60, q * 44 - 3], [3, 29, q * 44 + 3], plain(C.wood, 0.36))]);
  return model(name, [...deck, ...[-30, 0, 30].map((z) => box(`beam${z}`, [-L / 2, -11, z - 3], [L / 2, -4, z + 3], plain(C.wood, 0.24))), ...rail]);
}
/** 나루의 널판 (난간 없음). 원점의 높이가 널의 윗면이다. */
function pier(): ModelDef {
  const L = 48, half = 24;
  return model("pier", [
    ...Array.from({ length: 6 }, (_, i) => box(`plank${i}`, [-L / 2 + i * 8 + 0.3, -3, -half], [-L / 2 + i * 8 + 7.7, 0, half], (t) => tone(C.wood, 0.46 + (rand(82, i) - 0.5) * 0.18 + noise2(t.z * 0.1, i * 5, 82) * 0.12))),
    ...[-1, 1].map((q) => box(`leg${q}`, [-2.5, -60, q * 20 - 2.5], [2.5, 5, q * 20 + 2.5], plain(C.wood, 0.3))),
    ...[-1, 1].map((q) => box(`beam${q}`, [-L / 2, -7.4, q * 14 - 2.4], [L / 2, -2.8, q * 14 + 2.4], plain(C.wood, 0.24))),
  ]);
}
/** 수문: 돌기둥 셋 사이에 널문 둘, 위로 사람이 건너는 널길, +X 쪽 끝에 바퀴. 원점의 높이가 널길의 윗면이다. open이면 문이 들려 있다. */
function sluice(open: boolean): ModelDef {
  const L = 288, out: BoxDef[] = [];
  for (const x of [-L / 2 + 16, 0, L / 2 - 16]) out.push(box(`pier${x}`, [x - 14, -70, -30], [x + 14, -3, 30], stones(0.44, 91, 9, 14, C.rock, 0.45)));
  for (const x of [-72, 72]) {
    const y = open ? 26 : 0;
    out.push(box(`gate${x}`, [x - 58, -64 + y, 10], [x + 58, -6 + y, 15], (t) => (Math.abs(wrap(t.y - y, 24) - 6) < 2.4 ? tone(C.iron, 0.36 + noise2(t.x * 0.1, t.y * 0.1, 4) * 0.12) : t.y - y < -22 && noise2(t.x * 0.2, t.y * 0.2, 5) > -0.1 ? tone(C.moss, 0.36) : boards(C.wood, 0.36, 92, 9)(t))));
    // 문을 거는 틀
    for (const q of [-1, 1]) out.push(box(`frame${x}${q}`, [x + q * 56 - 3, -6, 18], [x + q * 56 + 3, 48, 24], plain(C.wood, 0.34)));
    out.push(box(`top${x}`, [x - 62, 46, 17], [x + 62, 53, 25], plain(C.wood, 0.4)), box(`chain${x}`, [x - 1.2, -8 + y, 20], [x + 1.2, 47, 22], (t) => tone(C.iron, Math.floor(t.y) % 3 ? 0.62 : 0.3)));
  }
  for (let i = 0; i < 36; i++) out.push(box(`plank${i}`, [-L / 2 + i * 8 + 0.3, -4, -24], [-L / 2 + i * 8 + 7.7, 0, 17], (t) => tone(C.wood, 0.48 + (rand(93, i) - 0.5) * 0.18 + noise2(t.z * 0.1, i * 5, 93) * 0.12)));
  for (const z of [-20, 4]) out.push(box(`beam${z}`, [-L / 2, -9, z - 3], [L / 2, -3.8, z + 3], plain(C.wood, 0.24)));
  const c: V3 = [L / 2 - 8, 30, 27];
  out.push(...prism("wheel", "root", 0, c, 15, 4, (t) => {
    const q = around(t, 0, c), sp = Math.abs(wrap(q.ang + 0.1, Math.PI / 3) - Math.PI / 6) * q.rad;
    return q.rad > 11 || q.rad < 4 || sp > q.rad * (Math.PI / 6) - 1.6 ? tone(C.iron, 0.42 + noise2(t.x * 0.2, t.y * 0.2, 7) * 0.2) : tone(C.char, 0.3);
  }), box("wheel_post", [c[0] - 10, -4, 23], [c[0] - 2, 38, 31], plain(C.wood, 0.3)));
  return model(open ? "sluice-open" : "sluice", out);
}
/** 나룻배. 뒤집힌 것(up)은 밑바닥이 위로 온다. */
function boat(name: string, up: boolean): ModelDef {
  const n = 9, out: BoxDef[] = [], L = 92, wood = (l: number): Paint => (t) => tone(C.wood, l + noise2(t.x * 0.06, t.y * 0.5 + t.z * 0.2, 101) * 0.14 - (wrap(t.y + 40, 6) < 1 ? 0.16 : 0));
  for (let i = 0; i < n; i++) {
    const x0 = -L / 2 + (L * i) / n, x1 = x0 + L / n, u = Math.abs((i + 0.5) / n - 0.5) * 2, w = 20 * Math.sqrt(1 - u ** 2.6) + 2, rise = u ** 3 * 7;
    if (up) out.push(box(`hull${i}a`, [x0, -SINK, -w], [x1, 9 - rise * 0.6, w], wood(0.4)), box(`hull${i}b`, [x0, 9 - rise * 0.6, -w * 0.72], [x1, 16 - rise, w * 0.72], wood(0.48)), box(`hull${i}c`, [x0, 16 - rise, -1.6], [x1, 18.5 - rise, 1.6], wood(0.34)));
    else {
      out.push(box(`floor${i}`, [x0, -SINK + rise, -w * 0.7], [x1, 3 + rise, w * 0.7], wood(0.3)));
      for (const q of [-1, 1]) out.push(box(`side${i}${q}`, [x0, rise, q < 0 ? -w : w - 2.6], [x1, 15 + rise, q < 0 ? -w + 2.6 : w], wood(0.44)), box(`rim${i}${q}`, [x0, 15 + rise, (q < 0 ? -w : w - 2.6) - 0.8], [x1, 17 + rise, (q < 0 ? -w + 2.6 : w) + 0.8], wood(0.6)));
      if (i === 0 || i === n - 1) out.push(box(`stem${i}`, [i ? x1 - 3 : x0, rise, -w], [i ? x1 : x0 + 3, 20 + rise, w], wood(0.5)));
    }
  }
  if (!up) out.push(box("seat_a", [-20, 10, -19.6], [-13, 12.5, 19.6], wood(0.56)), box("seat_b", [14, 10, -19.6], [21, 12.5, 19.6], wood(0.56)));
  return model(name, out);
}

// ---- 울타리와 목책, 고블린의 것

/** 끝을 깎아 세운 통나무 울타리 (폭 2칸). */
function palisade(): ModelDef {
  const out: BoxDef[] = [];
  for (let i = 0; i < 7; i++) {
    const x = -27.4 + i * 9.1, h = 46 + rand(111, i) * 13, r = 4.3, paint: Paint = (t) => (t.y > h - 1 ? tone(C.wood, 0.72) : tone(C.bark, 0.5 + (rand(111, i, 2) - 0.5) * 0.16 + noise2(t.x * 0.5, t.y * 0.06, 111) * 0.16));
    out.push(box(`log${i}`, [x - r, -SINK * 3, -r], [x + r, h, r], paint), box(`tip${i}`, [x - r * 0.62, h, -r * 0.62], [x + r * 0.62, h + 4, r * 0.62], () => tone(C.wood, 0.7)), box(`top${i}`, [x - r * 0.28, h + 4, -r * 0.28], [x + r * 0.28, h + 8, r * 0.28], () => tone(C.wood, 0.82)));
  }
  return model("palisade", [...out, ...[16, 36].map((y) => box(`tie${y}`, [-32, y, 4], [32, y + 4, 6.4], (t) => tone(C.cloth, 0.34 + (wrap(t.x * 1.0 + t.y, 4) < 1.4 ? -0.12 : 0.08))))]);
}
/** 얼기설기 세운 고블린의 망루. 다리 사이로 지나갈 수 있다. */
function watchtower(): ModelDef {
  const out: BoxDef[] = [], P = 98, legs = [-1, 1].flatMap((a) => [-1, 1].map((b) => [a, b]));
  for (const [a, b] of legs) out.push(box(`leg${a}${b}`, [a * 30 - 3.5, -SINK * 3, b * 26 - 3.5], [a * 30 + 3.5, P + 52, b * 26 + 3.5], plain(C.bark, 0.46, 121)));
  for (const b of [-26, 26]) for (const q of [-1, 1]) out.push(box(`brace${b}${q}`, [-2, 40, b - 1.5], [2, 40 + 72, b + 1.5], plain(C.wood, 0.4), [0, 0, q * 42], [0, 76, b]));
  out.push(box("deck", [-38, P, -34], [38, P + 5, 34], boards(C.wood, 0.46, 122, 7)));
  for (const b of [-32, 32]) out.push(box(`wall${b}`, [-38, P + 5, b - 2], [38, P + 24, b + 2], boards(C.wood, 0.38, 123, 6)));
  for (const a of [-36, 36]) out.push(box(`walls${a}`, [a - 2, P + 5, -30], [a + 2, P + 24, 30], boards(C.wood, 0.36, 124, 6)));
  // 가죽을 이은 지붕
  for (let i = 0; i < 5; i++) out.push(box(`hide${i}`, [-42 + i * 8, P + 52 + i * 5, -38 + i * 7], [42 - i * 8, P + 57 + i * 5, 38 - i * 7], (t) => tone(C.dirt, 0.46 + noise2(t.x * 0.1, t.z * 0.1 + i * 3, 125) * 0.24 - (wrap(t.x + i * 5, 17) < 1 ? 0.2 : 0))));
  for (let i = 0; i < 9; i++) out.push(box(`rung${i}`, [-9, 6 + i * 11, 33], [9, 9 + i * 11, 35.5], plain(C.wood, 0.54)));
  for (const x of [-10, 8]) out.push(box(`rail${x}`, [x, -SINK, 32.4], [x + 2, P + 4, 35], plain(C.wood, 0.42)));
  return model("watchtower", out);
}
/** 크래그모의 깃발: 이빨 자국이 난 붉은 천과 머리뼈. */
function totem(): ModelDef {
  return model("totem", [
    post("pole", 0, 0, 84, 2.4),
    box("arm", [-17, 74, -1.6], [17, 77, 1.6], plain(C.wood, 0.4)),
// 천은 세 치마다 길이가 다르다: 끝을 뚫지 않고 조각의 길이로 들쭉날쭉하게 한다
    ...[34, 39, 32, 40, 35, 38, 31, 39, 33].map((y, i) => box(`flag${i}`, [-14 + i * (28 / 9), y, -0.8], [-14 + (i + 1) * (28 / 9), 74, 0.8], (t) => (Math.abs(t.y - 54 - Math.abs(wrap(t.x, 7) - 3.5) * 1.8) < 1.8 && Math.abs(t.x) < 11 ? tone(C.cloth, 0.8) : [108 + Math.round(noise2(t.x * 0.2, t.y * 0.2, 131) * 24), 34, 34, 255]))),
    box("skull", [-5, 80, -5], [5, 90, 5], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x) - 2.4) < 1.4 && Math.abs(t.y - 85.5) < 1.5 ? tone(C.char, 0.2) : tone(C.cloth, 0.78))),
    ...[-1, 1].map((q) => box(`horn${q}`, [q < 0 ? -11 : 5, 86, -1.5], [q < 0 ? -5 : 11, 89, 1.5], plain(C.cloth, 0.6), [0, 0, q * 24])),
  ]);
}
/** 나무 우리. 문이 열려 있거나, 빗장과 자물쇠로 잠겨 있다. */
function cage(name: string, shut = false): ModelDef {
  const out: BoxDef[] = [box("floor", [-22, -SINK, -18], [22, 4, 18], boards(C.wood, 0.36, 141, 6)), box("top", [-23, 44, -19], [23, 48, 19], boards(C.wood, 0.42, 142, 6))];
  for (let i = 0; i < 7; i++) {
    const x = -20.5 + i * 6.8;
    out.push(box(`b${i}`, [x - 1.2, 4, -18], [x + 1.2, 44, -15.6], plain(C.wood, 0.4)));
    if (shut || i < 2 || i > 4) out.push(box(`f${i}`, [x - 1.2, 4, 15.6], [x + 1.2, 44, 18], plain(C.wood, 0.5)));
    if (i < 5) for (const q of [-1, 1]) out.push(box(`s${i}${q}`, [q * 20.8 - 1.2, 4, -11 + i * 5.6], [q * 20.8 + 1.2, 44, -8.6 + i * 5.6], plain(C.wood, 0.44)));
  }
  if (shut) out.push(box("bar", [-14, 22, 18], [14, 26, 20.4], plain(C.wood, 0.56)), box("lock", [-3.6, 15, 18.4], [3.6, 23, 21.6], (t) => (t.nz > 0.5 && Math.hypot(t.x, t.y - 18.6) < 1.4 ? tone(C.char, 0.1) : tone(C.iron, 0.6 + (t.y > 21.6 ? 0.16 : 0)))));
  return model(name, out);
}
/** 목재 울타리 (폭 2칸). */
function fence(): ModelDef {
  return model("fence", [post("a", -30, 0, 27), post("b", 0, 0, 25), post("c", 30, 0, 28), box("hi", [-34, 19, 2], [34, 22.6, 4.2], plain(C.wood, 0.54), [0, 0, 1]), box("lo", [-34, 9, 2], [34, 12.4, 4.2], plain(C.wood, 0.46), [0, 0, -1.2])]);
}
/** 검문소의 차단목. */
function barrier(): ModelDef {
  return model("barrier", [
    post("a", -58, 0, 34, 4), post("b", 58, 0, 34, 4),
    box("bar", [-66, 25, -2.6], [66, 30.4, 2.6], (t) => (wrap(t.x, 22) < 11 ? tone(C.cloth, 0.72) : [58, 48, 70, 255])),
    box("weight", [-72, 21, -5], [-62, 34, 5], stones(0.4, 151, 7, 7)),
  ]);
}

// ---- 돌

/** 선돌. 고리와 매듭 무늬가 새겨져 있다. */
function menhir(k: number): ModelDef {
  const h = [74, 58, 88][k], w = [13, 16, 11][k], out: BoxDef[] = [], n = 5;
  for (let i = 0; i < n; i++) {
    const s = 1 - i * 0.075, lean = i * [0.8, -0.6, 0.4][k];
    out.push(box(`s${i}`, [-w * s + lean, i ? (h * i) / n : -SINK * 3, -9 * s], [w * s + lean, (h * (i + 1)) / n, 9 * s], (t) => {
      const q = Math.hypot(t.x - lean, t.y - h * 0.58), rune = t.nz > 0.5 && (Math.abs(q - 7) < 1 || (q < 5 && Math.abs(t.x - lean) < 0.9) || (t.y < h * 0.4 && Math.abs(wrap(t.y, 8) - 4) < 0.8 && Math.abs(t.x) < 5));
      if (rune) return [104, 168, 190, 255];
      return noise2(t.x * 0.12, t.y * 0.1, 160 + k) + (t.ny > 0.5 ? 0.3 : 0) > 0.42 ? tone(C.moss, 0.42) : tone(C.rock, 0.5 + noise2(t.x * 0.24, t.y * 0.14 + t.z * 0.1, 161 + k) * 0.22);
    }));
  }
  return model(`menhir-${k}`, out);
}
/** 티모라의 사당: 돌 단, 동전을 새긴 뒷벽, 작은 지붕. */
function shrine(): ModelDef {
  const c: V3 = [0, 48, -9];
  return model("shrine", [
    box("foot", [-44, -SINK * 3, -26], [44, 7, 30], stones(0.5, 171, 8, 16, C.rock, 0.3)), box("foot2", [-36, 7, -24], [36, 13, 18], stones(0.58, 172, 8, 14)),
    box("back", [-26, 13, -20], [26, 74, -11], stones(0.54, 173, 9, 13, C.rock, 0.2)),
    // 앞면은 웃는 얼굴, 티모라의 은화
    ...prism("coin", "root", 2, c, 17, 6, (t) => {
      const q = around(t, 2, c), x = t.x, y = t.y - 48;
      if (q.rad > 14.6) return tone(C.cloth, 0.55);
      const face = (Math.abs(Math.abs(x) - 5) < 1.4 && Math.abs(y - 4) < 1.6) || (Math.abs(Math.hypot(x, y + 0.5) - 8) < 1.1 && y < -2.5);
      return face ? tone(C.iron, 0.34) : tone(C.cloth, 0.86 + noise2(x * 0.2, y * 0.2, 174) * 0.08);
    }),
    ...[-1, 1].flatMap((q) => [box(`pil${q}`, [q * 31 - 4.5, 13, -2], [q * 31 + 4.5, 72, 7], stones(0.6, 175, 14, 20)), box(`cap${q}`, [q * 31 - 6.5, 72, -4], [q * 31 + 6.5, 76, 9], plain(C.rock, 0.66))]),
    ...[-1, 1].map((q) => box(`roof${q}`, [q * 21 - 25, 82, -26], [q * 21 + 25, 87, 13], shingle(176, C.water, 0.42), [0, 0, -q * 22])),
    box("altar", [-15, 13, -2], [15, 27, 10], stones(0.64, 177, 14, 30)),
    ...[[-9, 3], [-2, 6], [6, 2], [9, 6]].map(([x, z], i) => box(`coin${i}`, [x - 1.6, 27, z - 1.6], [x + 1.6, 28.2, z + 1.6], () => tone(C.gold, 0.72))),
  ]);
}
/** 흙을 덮은 무덤과 널 표지. */
function grave(): ModelDef {
  const dirt: Paint = (t) => tone(C.dirt, 0.42 + noise2(t.x * 0.3, t.z * 0.3, 181) * 0.2 + (t.ny > 0.5 ? 0.08 : 0));
  return model("grave", [box("m1", [-11, -SINK, -20], [11, 3, 22], dirt), box("m2", [-8, 3, -16], [8, 6, 18], dirt), box("mark", [-1.6, -SINK, -25], [1.6, 26, -22], plain(C.wood, 0.46)), box("cross", [-7, 16, -22], [7, 19.4, -20.4], plain(C.wood, 0.54), [0, 0, 5])]);
}
/** 돌을 쌓은 길표. 위에 화살표를 새긴 납작한 돌. */
function cairn(): ModelDef {
  const out = Array.from({ length: 6 }, (_, i) => {
    const r = 17 - i * 2.3, y = i * 7;
    return box(`c${i}`, [-r + rand(191, i) * 3, i ? y : -SINK, -r * 0.8], [r - rand(192, i) * 3, y + 7.4, r * 0.8], (t) => tone(C.rock, 0.42 + rand(193, i) * 0.2 + noise2(t.x * 0.3, t.z * 0.3 + t.y, 194) * 0.14), [0, (rand(195, i) - 0.5) * 50, 0]);
  });
  return model("cairn", [...out, box("arrow", [-16, 42, -5], [16, 53, 0], (t) => (t.nz > 0.5 && (Math.abs(t.y - 47.5) < 1.2 ? t.x > -11 && t.x < 11 : t.x > 3 && Math.abs(Math.abs(t.y - 47.5) - (11 - t.x) * 0.55) < 1.1) ? tone(C.cloth, 0.86) : tone(C.rock, 0.6 + noise2(t.x * 0.2, t.y * 0.2, 196) * 0.12)))]);
}
/** 섬의 옛 무덤: 흙무덤의 앞면에 낸 돌문. 문에는 왕관과 피 한 방울이 새겨져 있다. */
function tomb(): ModelDef {
  const out: BoxDef[] = [];
  // 흙무덤은 층층이 좁아진다
  for (let i = 0; i < 6; i++) out.push(box(`mound${i}`, [-88 + i * 10 + i * i, i ? i * 12 : -SINK * 3, -70 + i * 6], [88 - i * 10 - i * i, (i + 1) * 12, 22 - i * 7], (t) => tone(t.ny > 0.5 || noise2(t.x * 0.1, t.y * 0.2, 201) > -0.1 ? C.grass : C.dirt, 0.42 + noise2(t.x * 0.12, t.z * 0.12 + t.y * 0.2, 202) * 0.18)));
  const door: Paint = (t) => {
    const x = t.x, y = t.y - 40, crown = y > 2 && y < 13 && Math.abs(x) < 10 && (y < 6 || Math.abs(wrap(x + 3.5, 7) - 3.5) > (y - 6) * 0.5 === false), drop = y < -3 && Math.hypot(x, y + 11) < 4.4 - Math.max(0, y + 11) * 0.4;
    return Math.abs(x) < 0.8 && !crown && !drop ? tone(C.rock, 0.12) : crown ? tone(C.gold, 0.5) : drop ? [150, 40, 44, 255] : stones(0.4, 203, 20, 40)(t);
  };
  return model("tomb", [
    ...out, box("floor", [-34, -SINK * 3, 18], [34, 3, 46], stones(0.5, 204, 12, 17, C.rock, 0.3)),
    box("door", [-20, 0, 20], [20, 62, 26], door),
    ...[-1, 1].map((q) => box(`jamb${q}`, [q < 0 ? -34 : 20, -SINK, 14], [q < 0 ? -20 : 34, 66, 33], stones(0.54, 205, 11, 14, C.rock, 0.25))),
    box("lintel", [-40, 66, 12], [40, 80, 35], stones(0.6, 206, 14, 26, C.rock, 0.3)),
  ]);
}
/** 무너진 파수탑: 둥근 벽이 한쪽만 높이 남았다. */
function ruin(): ModelDef {
  const out: BoxDef[] = [], R = 62, n = 12;
  for (let i = 0; i < n; i++) {
    // 앞(+Z)과 오른쪽은 낮게 무너졌다
    const a = (i / n) * Math.PI * 2, back = (1 - Math.sin(a)) / 2, h = [96, 150, 168, 128][i % 4] * back ** 1.4 * (Math.cos(a) > 0.6 ? 0.6 : 1) + 12, seg = 2 * R * Math.tan(Math.PI / n) + 6, x = Math.cos(a) * R, z = Math.sin(a) * R;
    if (i === 3) continue; // 문이 있던 자리
    out.push(box(`w${i}`, [x - seg / 2, -SINK * 3, z - 8], [x + seg / 2, h, z + 8], stones(0.5, 211 + i, 10, 16, C.rock, 0.3), [0, 90 - (a * 180) / Math.PI, 0]));
    if (h > 40) out.push(box(`t${i}`, [x - seg / 4, h, z - 7], [x + seg / 5, h + 9, z + 7], stones(0.56, 231 + i, 10, 16, C.rock, 0.3), [0, 90 - (a * 180) / Math.PI, 0]));
  }
  for (let i = 0; i < 5; i++) out.push(box(`fall${i}`, [44 + i * 9, -SINK, 40 + ((i * 17) % 34)], [58 + i * 9, 9 + (i % 3) * 3, 52 + ((i * 17) % 34)], stones(0.52, 250 + i, 10, 15, C.rock, 0.3), [0, i * 31, 0]));
  return model("ruin", out);
}
/** 무너진 돌담 한 토막 (폭 2칸). */
function rubble(): ModelDef {
  return model("rubble", [0, 1, 2, 3].map((i) => box(`r${i}`, [-32 + i * 16, -SINK * 2, -7], [-16 + i * 16, [30, 22, 12, 7][i], 7], stones(0.5, 260, 9, 14, C.rock, 0.3))));
}
/** 굴 입구: 바위로 두른 검은 구멍. 절벽 밑에 붙여 놓는다. low면 물이 드나드는 낮은 굴이다. */
function cave(name: string, w: number, h: number, seed: number): ModelDef {
  const rock: Paint = (t) => {
    const n = noise2(t.x * 0.07, t.y * 0.05 + t.z * 0.07, seed) + 0.5 * noise2(t.x * 0.2, t.y * 0.16, seed + 1);
    return t.ny > 0.5 && n > -0.2 ? tone(C.moss, 0.4) : tone(C.rock, 0.36 + n * 0.2 + (t.y / h) * 0.08);
  };
  const out: BoxDef[] = [box("dark", [-w, -SINK * 3, -26], [w, h, -8], (t) => tone(C.char, 0.05 + 0.1 * (1 - t.y / h)))];
  for (const q of [-1, 1]) for (let i = 0; i < 4; i++) {
    const y0 = i ? (h * i) / 4 : -SINK * 3, inn = w - i * i * 1.8 + rand(seed, i, q + 2) * 4, wide = 24 - i * 2 + rand(seed, i, q + 5) * 10;
    out.push(box(`side${q}${i}`, [q < 0 ? -inn - wide : inn, y0, -24], [q < 0 ? -inn : inn + wide, (h * (i + 1)) / 4 + 1, 8 - i * 3 + rand(seed, i, q + 8) * 6], rock, [0, q * (rand(seed, i, q) * 12), 0]));
  }
  for (let i = 0; i < 3; i++) out.push(box(`top${i}`, [-w - 14 + i * (w * 0.72), h - 3 + rand(seed, i, 11) * 4, -24], [-w + 8 + i * (w * 0.72) + w * 0.72, h + 16 + rand(seed, i, 12) * 9, 4 + rand(seed, i, 13) * 6], rock, [0, 0, (rand(seed, i, 14) - 0.5) * 14]));
  return model(name, out);
}

// ---- 소굴

/** 경보를 울리는 큰 북. 가죽 면이 앞을 본다. */
function drum(): ModelDef {
  const c: V3 = [0, 27, 0];
  return model("drum", [
    ...prism("shell", "root", 2, c, 18, 24, (t) => {
      const q = around(t, 2, c), hide = 0.8 - q.rad * 0.012 + noise2(t.x * 0.2, t.y * 0.2, 501) * 0.1;
      if (q.cap) return q.rad > 15.4 ? tone(C.wood, 0.3) : Math.abs(q.rad - 9.5) < 1 || (q.rad < 9 && Math.abs(Math.abs(t.x) - 3.4) < 1.3 && t.y > 22 - Math.abs(t.x) * 0.4 && t.y < 32) ? [122, 34, 30, 255] : tone(C.cloth, hide);
      // 가죽을 당겨 맨 끈
      return Math.abs(wrap(q.ang * 5 + t.z * 0.16, 2) - 1) < 0.24 ? tone(C.cloth, 0.62) : Math.abs(t.z) > 9.4 ? tone(C.cloth, 0.52) : tone(C.bark, 0.42 + noise2(t.x * 0.3, t.z * 0.1, 502) * 0.12);
    }),
    ...[-1, 1].flatMap((q) => [post(`leg${q}`, q * 21, 0, 36, 2.6), box(`foot${q}`, [q * 21 - 3, -SINK, -12], [q * 21 + 3, 4, 12], plain(C.wood, 0.34))]),
    box("axle", [-22, 25.4, -1.6], [22, 28.6, 1.6], plain(C.iron, 0.4)),
    // 기대 둔 북채
    box("stick", [24, 0, 8], [26.4, 26, 10.4], plain(C.wood, 0.6), [0, 0, 8]), box("knob", [19.4, 25, 6.4], [25.6, 31, 12.4], plain(C.cloth, 0.6)),
  ]);
}
/** 고블린이 냇물을 막은 둑: 통나무를 겹쳐 쌓고 돌과 진흙으로 메웠다. */
function dam(): ModelDef {
  const out: BoxDef[] = [];
  for (let i = 0; i < 5; i++) {
    const c: V3 = [(i % 2 ? 3 : -4), 4 + i * 7.4, (i % 2 ? 2.4 : -1.2)];
    out.push(...prism(`log${i}`, "root", 0, c, 4.6, 106 - i * 5, (t) => {
      const q = around(t, 0, c);
      return q.cap ? tone(C.wood, 0.62 - 0.08 * Math.cos(q.rad * 2.2)) : i > 1 && noise2(t.x * 0.12, q.ang, 511 + i) > 0.35 ? tone(C.moss, 0.4) : tone(C.bark, 0.46 + noise2(t.x * 0.09, q.ang * 2, 511 + i) * 0.2);
    }));
  }
  for (const [i, x] of [-41, -14, 16, 43].entries()) out.push(box(`stake${i}`, [x - 2.6, -SINK * 3, 6], [x + 2.6, 34 + rand(512, i) * 12, 11], plain(C.wood, 0.44)));
  for (let i = 0; i < 7; i++) {
    const x = -45 + i * 15, s = 5 + rand(513, i) * 4;
    out.push(box(`stone${i}`, [x - s, -SINK, 8], [x + s, s * 1.5, 11 + s], stones(0.42, 514 + i, 9, 11, C.rock, 0.25), [0, (rand(513, i, 2) - 0.5) * 40, 0]));
  }
  return model("dam", [...out, box("mud", [-50, -SINK * 2, -12], [50, 32, -3], (t) => tone(C.mud, 0.5 + noise2(t.x * 0.2, t.y * 0.3, 515) * 0.26))]);
}
/** 우두머리의 자리: 빼앗은 상자와 방패로 쌓고 가죽을 덮었다. */
function throne(): ModelDef {
  const hide: Paint = (t) => tone(C.dirt, 0.5 + noise2(t.x * 0.2, t.z * 0.2 + t.y * 0.2, 521) * 0.26 + (rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) - 0.5) * 0.14);
  return model("throne", [
    box("base", [-26, -SINK, -18], [26, 9, 20], stones(0.44, 522, 9, 13)),
    box("seat", [-18, 9, -13], [18, 22, 13], boards(C.wood, 0.42, 523, 6)),
    box("hide", [-15, 22, -11], [15, 24, 15], hide), box("drape", [-13, 6, 13], [13, 23, 14.4], hide),
    box("back", [-19, 9, -18], [19, 60, -12], boards(C.wood, 0.36, 524, 6)),
    box("pelt", [-14, 24, -12], [14, 56, -10.6], hide),
    ...[-1, 1].flatMap((q) => [
      box(`arm${q}`, [q * 21 - 3.4, 9, -14], [q * 21 + 3.4, 31, 13], plain(C.wood, 0.46)),
      box(`horn${q}`, [q * 18 - 2.4, 56, -17], [q * 18 + 2.4, 78, -12.6], (t) => tone(C.cloth, 0.52 + (t.y - 56) * 0.014), [0, 0, q * -14]),
      box(`skull${q}`, [q * 21 - 4, 31, 5], [q * 21 + 4, 38.4, 13], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x - q * 21) - 2) < 1.1 && Math.abs(t.y - 35.4) < 1.2 ? tone(C.char, 0.2) : tone(C.cloth, 0.76))),
    ]),
    // 상단의 문장이 남은 방패
    box("shield", [-9, 58, -16], [9, 78, -13], (t) => (Math.abs(t.x) > 7.4 || t.y < 59.6 || t.y > 76.4 ? tone(C.iron, 0.58) : Math.abs(t.x) < 1.3 || Math.abs(t.y - 68) < 1.3 ? tone(C.gold, 0.6) : [52, 70, 104, 255])),
  ]);
}
/** 흔들다리 한 칸 (길이 2칸). 원점의 높이가 널의 윗면이다. */
function hangbridge(): ModelDef {
  const L = 64, half = 29, out: BoxDef[] = [], rope: Paint = (t) => tone(C.cloth, 0.42 + (wrap(t.x + t.y, 4) < 1.4 ? -0.14 : 0.06));
  for (let i = 0; i < 9; i++) out.push(box(`plank${i}`, [-L / 2 + i * 7.1 + 0.5, -3, -half + rand(531, i) * 3], [-L / 2 + i * 7.1 + 6.9, rand(531, i, 2) * -0.7, half - rand(531, i, 3) * 3], (t) => tone(C.wood, 0.42 + (rand(531, i, 4) - 0.5) * 0.22 + noise2(t.z * 0.1, i * 5, 531) * 0.14)));
  for (const q of [-1, 1]) {
    out.push(box(`under${q}`, [-L / 2, -5, q * 19 - 1.3], [L / 2, -2.6, q * 19 + 1.3], rope), box(`rail${q}`, [-L / 2, 23, q * half - 1.1], [L / 2, 25.2, q * half + 1.1], rope));
    for (const x of [-26, -9, 9, 26]) out.push(box(`tie${q}${x}`, [x - 0.8, -2, q * half - 0.8], [x + 0.8, 23, q * half + 0.8], rope));
  }
  return model("hangbridge", out);
}
/** 다리의 양 끝에서 줄을 맨 말뚝 둘. */
function bridgepost(): ModelDef {
  return model("bridgepost", [-1, 1].flatMap((q) => [post(`p${q}`, 0, q * 30, 40, 3.4), box(`knot${q}`, [-4.4, 21, q * 30 - 4.4], [4.4, 28, q * 30 + 4.4], (t) => tone(C.cloth, 0.44 + (wrap(t.y, 2.4) < 0.9 ? -0.16 : 0.06)))]));
}
/** 턱 위의 말뚝에 매어 아래로 늘어뜨린 밧줄. 원점은 턱 끝이고, +Z가 아래쪽이다. */
function rope(): ModelDef {
  const line: Paint = (t) => tone(C.cloth, 0.5 + (wrap(t.y + t.x + t.z, 4) < 1.4 ? -0.18 : 0.06));
  return model("rope", [
    post("stake", 0, -20, 20, 3.4), box("knot", [-4.6, 8, -24.6], [4.6, 13, -15.4], line),
    box("lie", [-1.3, 1, -16], [1.3, 3.6, 9], line), box("hang", [-1.3, -98, 8], [1.3, 3, 10.6], line),
    ...[0, 1, 2, 3, 4].map((i) => box(`k${i}`, [-2.5, -18 - i * 17, 6.8], [2.5, -13.4 - i * 17, 11.8], line)),
  ]);
}
/** 받침에 눕힌 큰 술통 둘. 앞에 꼭지가 달렸다. */
function casks(): ModelDef {
  return model("casks", [
    box("rack_f", [-37, -SINK, 7], [37, 6, 11], plain(C.wood, 0.34)), box("rack_b", [-37, -SINK, -11], [37, 6, -7], plain(C.wood, 0.3)),
    ...[-1, 1].flatMap((q) => {
      const c: V3 = [q * 18.4, 22, 0];
      return [
        ...prism(`cask${q}`, "root", 2, c, 16.4, 36, (t) => {
          const e = around(t, 2, c);
          if (e.cap) return e.rad > 14 ? tone(C.iron, 0.42) : tone(C.wood, 0.5 - (wrap(t.x - c[0], 6) < 1 ? 0.18 : 0) + noise2(t.x * 0.2, t.y * 0.06, 541 + q) * 0.1);
          return Math.abs(Math.abs(t.z) - 11) < 1.8 ? tone(C.iron, 0.44) : tone(C.wood, 0.42 - (wrap(e.ang * 6, 1) < 0.14 ? 0.16 : 0) + noise2(e.ang * 3, t.z * 0.1, 541 + q) * 0.1);
        }),
        box(`tap${q}`, [q * 18.4 - 1.6, 11, 18], [q * 18.4 + 1.6, 14.4, 23], plain(C.gold, 0.5)),
      ];
    }),
  ]);
}
/** 굴 끝에서 나온 옛 드워프의 돌벽: 반듯한 돌에 이음매가 거의 없고, 가운데에 닫힌 문의 윤곽이 새겨져 있다. */
function dwarfwall(): ModelDef {
  const W = 73, H = 84, face: Paint = (t) => {
    const row = Math.floor(t.y / 14), u = t.x + (row % 2) * 11, i = Math.floor(u / 22), ax = Math.abs(t.x), arch = Math.max(ax - 21, t.y < 44 ? -9 : Math.hypot(ax, t.y - 44) - 21);
    let l = 0.52 + (rand(551, row, i) - 0.5) * 0.08 + noise2(t.x * 0.2, t.y * 0.2, 551) * 0.05 - (wrap(u, 22) < 0.9 || wrap(t.y, 14) < 0.9 ? 0.16 : 0);
    if (t.nz > 0.5) {
      if (Math.abs(arch) < 1.2) return tone(C.iron, 0.2);
      // 문틀을 따라 새긴 룬
      if (arch > 2.6 && arch < 8) return wrap(Math.atan2(t.y - 44, t.x) * 9, 1.6) < 0.7 && rand(552, Math.floor(t.x / 1.6), Math.floor(t.y / 1.6)) < 0.72 ? [122, 190, 214, 255] : tone(C.rock, 0.44);
      if (arch < -2) {
        // 문 한가운데의 망치와 모루
        const y = t.y - 40;
        if ((ax < 1.7 && y > -10 && y < 7) || (ax < 7 && y >= 7 && y < 12) || (ax < 9 - (y + 16) * 0.5 && y > -16 && y <= -10)) return tone(C.gold, 0.46);
        l -= ax < 0.6 ? 0.2 : 0.03;
      }
    }
    return tone(C.rock, l + (t.ny > 0.5 ? 0.12 : 0));
  };
  return model("dwarfwall", [box("wall", [-W, -SINK * 2, -10], [W, H, 8], face), box("plinth", [-W - 1, -SINK * 2, -11], [W + 1, 6, 12], stones(0.46, 553, 6, 24)), box("cornice", [-W - 1, H, -11], [W + 1, H + 7, 11], stones(0.58, 554, 7, 30)),
    ...[-1, 1].map((q) => box(`pillar${q}`, [q * 38 - 7, 6, 8], [q * 38 + 7, H, 12], (t) => tone(C.rock, 0.56 - (Math.abs(Math.abs(t.x - q * 38) - 4) < 0.8 ? 0.16 : 0) + noise2(t.x * 0.3, t.y * 0.2, 555) * 0.06)))]);
}
/** 바닥에서 자란 돌기둥. */
function stalagmite(k: number): ModelDef {
  const h = [26, 52, 84][k], w = [8, 11, 14][k], out: BoxDef[] = [], stone: Paint = (t) => tone(C.rock, 0.36 + noise2(t.x * 0.4 + t.z * 0.4, t.y * 0.08, 561 + k) * 0.18 + (t.y / h) * 0.2 + (t.ny > 0.5 ? 0.1 : 0));
  const stack = (tag: string, x: number, z: number, r: number, tall: number, n: number) => {
    for (let i = 0; i < n; i++) {
      const s = r * (1 - (i / n) * 0.86), dx = x + (rand(562, k, i) - 0.5) * r * 0.24, dz = z + (rand(563, k, i) - 0.5) * r * 0.24;
      out.push(box(`${tag}${i}`, [dx - s, i ? (tall * i) / n - 1 : -SINK * 3, dz - s], [dx + s, (tall * (i + 1)) / n, dz + s], stone, [0, rand(564, k, i) * 50, 0]));
    }
  };
  stack("a", 0, 0, w, h, 5 + k);
  stack("b", w * 1.1, w * 0.4, w * 0.6, h * 0.42, 4);
  if (k) stack("c", -w * 1.05, w * 0.55, w * 0.5, h * 0.27, 3);
  return model(`stalagmite-${k}`, out);
}
/** 못가에서 스스로 빛나는 버섯. */
function glowcap(k: number): ModelDef {
  const n = [5, 3][k];
  return model(`glowcap-${k}`, Array.from({ length: n }, (_, i): BoxDef[] => {
    const a = i * 2.4 + k, d = i ? 5 + rand(571, k, i) * 5 : 0, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 5 + rand(572, k, i) * 9 + (i ? 0 : 4), r = 2.6 + h * 0.2;
    return [box(`stem${i}`, [x - 1, -SINK, z - 1], [x + 1, h, z + 1], plain(C.cloth, 0.6)), box(`cap${i}`, [x - r, h, z - r], [x + r, h + 2.6, z + r], (t) => [70 + Math.round(t.fy * 60), 200 + Math.round(rand(573, Math.floor(t.x), Math.floor(t.z)) * 40), 180, 255]), box(`tip${i}`, [x - r * 0.55, h + 2.6, z - r * 0.55], [x + r * 0.55, h + 4.4, z + r * 0.55], () => [150, 246, 214, 255])];
  }).flat());
}
/** 바닥에 세운 횃불. 불꽃은 이펙트(alles/flame)가 그린다. */
function torch(out = false): ModelDef {
  return model(out ? "torch-out" : "torch", [
    box("foot", [-5, -SINK, -5], [5, 4, 5], stones(0.44, 591, 5, 6)), box("pole", [-1.6, 4, -1.6], [1.6, 33, 1.6], plain(C.wood, 0.4)),
    box("head", [-3.4, 31, -3.4], [3.4, 39, 3.4], (t) => (out ? tone(C.char, (t.ny > 0.5 ? 0.42 : 0.26) + rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z) + 592) * 0.16) : t.ny > 0.5 ? [255, 190, 70, 255] : rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z) + 592) < (t.y - 31) * 0.05 ? [226, 96, 34, 255] : tone(C.char, 0.3 + (wrap(t.y + t.x * 0.4, 3) < 1 ? 0.18 : 0)))),
  ]);
}
/** 꺼진 모닥불: 숯이 된 장작과 식은 재. */
function coldfire(): ModelDef {
  const ash: Paint = (t) => tone(C.rock, 0.3 + noise2(t.x * 0.35, t.z * 0.35, 611) * 0.3);
  const char = (i: number): Paint => (t) => (Math.abs(t.nx) > 0.5 ? tone(C.wood, 0.4) : rand(Math.floor(t.x), Math.floor(t.y), i + 612) < 0.18 ? tone(C.rock, 0.44) : tone(C.char, 0.2 + noise2(t.x * 0.4, t.z * 0.6, 613 + i) * 0.24));
  return model("coldfire", [
    box("ash", [-9, -SINK, -8], [9, 1.2, 8], ash), box("ash2", [-6, 1, -5], [6, 2.2, 5], ash),
    ...[24, 82, 141, 199].map((a, i) => box(`log${i}`, [-12, 1.4 + i * 0.9, -1.7], [11, 4.6 + i * 0.9, 1.7], char(i), [0, a, i % 2 ? 5 : -4])),
  ]);
}
/** 뼈 무더기. */
function bones(): ModelDef {
  const bone: Paint = (t) => tone(C.cloth, 0.64 + noise2(t.x * 0.4, t.z * 0.4, 581) * 0.16), out: BoxDef[] = [];
  for (let i = 0; i < 9; i++) {
    const x = (rand(582, i) - 0.5) * 26, z = (rand(583, i) - 0.5) * 18, l = 5 + rand(584, i) * 6;
    out.push(box(`b${i}`, [x - l, i * 0.35, z - 0.9], [x + l, i * 0.35 + 1.8, z + 0.9], bone, [0, rand(585, i) * 180, 0]));
  }
  return model("bones", [...out, box("skull", [-3.6, 1, 1], [3.6, 7.6, 8], (t) => (t.nz > 0.5 && Math.abs(Math.abs(t.x) - 1.8) < 1 && Math.abs(t.y - 4.8) < 1.1 ? tone(C.char, 0.2) : bone(t)))]);
}

// ---- 자잘한 것

/** 긴 탁자와 걸상 둘. */
function table(): ModelDef {
  return model("table", [
    box("top", [-28, 19, -9], [28, 22, 9], boards(C.wood, 0.56, 271, 6)),
    ...[-22, 22].map((x) => box(`leg${x}`, [x - 2, -SINK, -6], [x + 2, 19, 6], plain(C.wood, 0.34))),
    ...[-1, 1].flatMap((q) => [box(`bench${q}`, [-26, 9, q * 18 - 4], [26, 11.6, q * 18 + 4], boards(C.wood, 0.48, 272, 5)), ...[-20, 20].map((x) => box(`bl${q}${x}`, [x - 1.6, -SINK, q * 18 - 3], [x + 1.6, 9, q * 18 + 3], plain(C.wood, 0.3)))]),
    ...[[-14, 2], [6, -3], [17, 3]].map(([x, z], i) => box(`mug${i}`, [x - 2, 22, z - 2], [x + 2, 26.5, z + 2], (t) => (t.ny > 0.5 ? tone(C.cloth, 0.86) : tone(C.wood, wrap(t.y, 3) < 1 ? 0.3 : 0.62)))),
  ]);
}
/** 등불을 건 기둥. */
function lamp(out = false): ModelDef {
  return model(out ? "lamp-out" : "lamp", [
    post("pole", 0, 0, 62), box("arm", [0, 55, -1.4], [16, 58, 1.4], plain(C.wood, 0.42)),
    box("cage", [10.5, 41, -4], [18.5, 52, 4], (t) => (Math.abs(Math.abs(t.fx - 0.5) - 0.5) < 0.12 && Math.abs(t.nx) < 0.5 ? tone(C.iron, 0.36) : Math.abs(t.ny) > 0.5 ? tone(C.iron, 0.4) : out ? (Math.abs(t.x - t.y * 0.5 + 9) < 0.8 ? [122, 128, 138, 255] : [58, 60, 68, 255]) : [255, 214, 122, 255])),
    box("hook", [13.7, 54, -0.8], [15.3, 56, 0.8], plain(C.iron, 0.5)), box("hood", [9, 52, -5.5], [20, 54.4, 5.5], plain(C.iron, 0.36)),
  ]);
}
/** 볏단. */
function hay(): ModelDef {
  const c: V3 = [0, 11, 0];
  return model("hay", prism("bale", "root", 0, c, 13, 26, (t) => {
    const q = around(t, 0, c);
    return tone(C.gold, (q.cap ? 0.42 + 0.12 * Math.cos(q.rad * 1.7) : 0.46) + rand(Math.floor(t.x), Math.floor(t.y), Math.floor(t.z)) * 0.16 - (!q.cap && Math.abs(Math.abs(t.x) - 7) < 1 ? 0.24 : 0));
  }));
}
/** 허수아비. 상단 호위병의 외투를 입었다. */
function scarecrow(): ModelDef {
  const straw: Paint = (t) => tone(C.gold, 0.5 + rand(Math.floor(t.x), Math.floor(t.y), 281) * 0.22);
  const coat: Paint = (t) => (Math.abs(t.x) < 1 && t.nz > 0.5 ? tone(C.gold, 0.5) : [52, 70, 104, 255].map((v, i) => (i === 3 ? 255 : v + Math.round(noise2(t.x * 0.3, t.y * 0.2, 283) * 16))) as unknown as RGBA);
  return model("scarecrow", [
    post("pole", 0, 0, 52, 1.8), box("arms", [-24, 41, -1.6], [24, 44.4, 1.6], plain(C.wood, 0.4)),
    box("coat", [-8, 29, -4], [8, 46, 4], coat), ...[-1, 1].flatMap((q) => [22, 25, 23, 27, 24].map((y, i) => box(`hem${q}${i}`, [-8 + i * 3.2, y, q < 0 ? -4 : 1], [-4.8 + i * 3.2, 29, q < 0 ? -1 : 4], coat))), box("sleeve_l", [-20, 38, -3], [-8, 46, 3], (t) => coat({ ...t, y: 40, x: 5 })), box("sleeve_r", [8, 38, -3], [20, 46, 3], (t) => coat({ ...t, y: 40, x: 5 })),
    box("hand_l", [-25, 39, -2], [-20, 45, 2], straw), box("hand_r", [20, 39, -2], [25, 45, 2], straw),
    box("head", [-6, 46, -5.5], [6, 58, 5.5], (t) => (t.nz > 0.5 && ((Math.abs(Math.abs(t.x) - 2.6) < 1 && Math.abs(t.y - 53) < 1) || (Math.abs(t.y - 48.6) < 0.7 && Math.abs(t.x) < 3.4)) ? tone(C.char, 0.3) : tone(C.cloth, 0.62 + noise2(t.x * 0.4, t.y * 0.4, 284) * 0.1))),
    box("brim", [-10, 57, -9], [10, 58.6, 9], straw), box("hat", [-5.4, 58, -5], [5.4, 64, 5], straw),
  ]);
}
const GRAIN = ["#4e3a1c", "#7a5a28", "#a37f3a", "#c9a650", "#e2c878"].map((c) => Number.parseInt(c.slice(1), 16));
/** 밀 한 포기 (1칸 가득). 헤치고 지나간다. */
function wheat(name: string, seed: number): ModelDef {
  const out: BoxDef[] = [], mix = (l: number): RGBA => {
    const q = clamp(l) * (GRAIN.length - 1), i = Math.min(GRAIN.length - 2, Math.floor(q)), f = q - i;
    return [16, 8, 0].map((s) => ((GRAIN[i] >> s) & 255) * (1 - f) + ((GRAIN[i + 1] >> s) & 255) * f).concat(255) as unknown as RGBA;
  };
  for (let i = 0; i < 16; i++) {
    const x = ((i % 4) - 1.5) * 8.2 + (rand(seed, i, 1) - 0.5) * 5, z = (Math.floor(i / 4) - 1.5) * 8.2 + (rand(seed, i, 2) - 0.5) * 5, h = 17 + rand(seed, i, 3) * 7, turn = (rand(seed, i, 4) - 0.5) * 70, tilt = (rand(seed, i, 5) - 0.5) * 20;
    out.push(box(`s${i}`, [x - 1.6, -SINK, z - 1.6], [x + 1.6, h, z + 1.6], (t) => mix(0.24 + (t.y / h) * 0.34 + (rand(Math.floor(t.x), Math.floor(t.z), i) - 0.5) * 0.18), [0, turn, 0]));
    out.push(box(`h${i}`, [x - 2.4, h - 1, z - 2.4], [x + 2.4, h + 6, z + 2.4], (t) => mix(0.66 + (rand(Math.floor(t.x + t.z), Math.floor(t.y / 2), i) - 0.5) * 0.36 + (t.ny > 0.5 ? 0.12 : 0)), [0, 0, tilt], [x, h - 2, z]));
  }
  return model(name, out);
}
/** 굴뚝 바위: 바위들이 둘러선 가운데에 소굴로 내려가는 구멍이 있다. */
function vent(): ModelDef {
  const out: BoxDef[] = [box("dark", [-17, -SINK, -15], [17, 1, 15], () => tone(C.char, 0.04))];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2, front = Math.sin(a) > 0.5, h = front ? 7 + rand(351, i) * 4 : 20 + rand(351, i) * 26, r = 9 + rand(352, i) * 3, x = Math.cos(a) * 24, z = Math.sin(a) * 20;
    out.push(box(`r${i}`, [x - r, -SINK * 2, z - r * 0.8], [x + r, h, z + r * 0.8], (t) => (Math.hypot(t.x, t.z * 1.2) < 17 ? tone(C.char, 0.3 + (t.y / h) * 0.4) : t.ny > 0.5 && noise2(t.x * 0.2, t.z * 0.2, 353) > 0 ? tone(C.moss, 0.42) : tone(C.rock, 0.42 + noise2(t.x * 0.14, t.y * 0.1 + t.z * 0.1, 354 + i) * 0.24)), [0, (rand(355, i) - 0.5) * 60, 0]));
  }
  return model("vent", out);
}
/** 벼락 맞은 나무: 속이 빈 검은 줄기. */
function deadtree(): ModelDef {
  const bark: Paint = (t) => (t.nz > 0.5 && Math.abs(t.x + 1) < 5 - Math.abs(t.y - 24) * 0.22 ? tone(C.char, 0.08) : Math.abs(t.x - 5 - Math.sin(t.y * 0.3) * 1.6) < 1 ? tone(C.cloth, 0.6) : tone(C.char, 0.55 + noise2(t.x * 0.3, t.y * 0.06, 301) * 0.4));
  return model("deadtree", [
    box("root", [-14, -SINK * 3, -11], [14, 8, 11], bark), ...prism("trunk", "root", 1, [0, 32, 0], 10, 66, bark),
    box("split_l", [-9, 60, -5], [-1, 104, 5], bark, [0, 0, 9]), box("split_r", [2, 60, -5], [9, 88, 4], bark, [0, 0, -14]),
    box("arm_l", [-34, 74, -2.4], [-6, 79, 2.4], bark, [0, 0, -24]), box("arm_r", [6, 66, -2], [30, 70, 2], bark, [0, 0, 30]), box("twig", [-32, 79, -1.4], [-28, 101, 1.4], bark, [0, 0, 14]),
  ]);
}
/** 벌어진 쇠덫. */
function trap(): ModelDef {
  return model("trap", [
    box("plate", [-4, -1, -4], [4, 1.6, 4], plain(C.iron, 0.4)), box("bar", [-14, -1, -1], [14, 1, 1], plain(C.iron, 0.3)),
    ...[-1, 1].flatMap((q) => [box(`jaw${q}`, [-11, 0, q * 9 - 1], [11, 2, q * 9 + 1], plain(C.iron, 0.5)), ...[-9, -5, -1, 3, 7].map((x) => box(`t${q}${x}`, [x, 2, q * 9 - 0.8], [x + 2, 5.4, q * 9 + 0.8], plain(C.iron, 0.75)))]),
    ...[-1, 1].map((q) => box(`end${q}`, [q * 11 - 1, 0, -9], [q * 11 + 1, 2, 9], plain(C.iron, 0.46))),
  ]);
}
/** 우물. */
function well(): ModelDef {
  const c: V3 = [0, 8, 0];
  return model("well", [
    ...prism("ring", "root", 1, c, 20, 24, (t) => (t.ny > 0.5 && Math.hypot(t.x, t.z) < 13 ? tone(C.water, 0.12) : stones(0.54, 311, 8, 12, C.rock, 0.2)(t))),
    post("a", -18, 0, 67), post("b", 18, 0, 67), box("roll", [-18, 44, -3], [18, 50, 3], plain(C.wood, 0.46)), box("rope", [-0.8, 24, -0.8], [0.8, 44, 0.8], plain(C.cloth, 0.5)),
    ...[-1, 1].map((q) => box(`roof${q}`, [-27, 62, q * 10 - 13], [27, 65, q * 10 + 13], shingle(312, C.bark, 0.56), [q * 32, 0, 0])),
  ]);
}
/** 뜯긴 큰 상자. 안쪽에 손톱자국이 있다. */
function coffer(): ModelDef {
  const inner: Paint = (t) => (Math.abs(wrap(t.x + t.y * 0.3, 11) - 5) < 0.8 && t.y > 6 && t.y < 20 ? tone(C.cloth, 0.5) : boards(C.wood, 0.28, 321, 6)(t));
  const outer = boards(C.wood, 0.5, 322, 6, false), wall = (name: string, f: V3, to: V3, n: 0 | 2, s: number) => box(name, f, to, (t) => ((n ? t.nz : t.nx) * s > 0.5 ? inner(t) : outer(t)));
  return model("coffer", [
    box("floor", [-30, -SINK, -17], [30, 3, 17], inner), wall("back", [-30, 3, -17], [30, 26, -14], 2, 1), wall("front", [-30, 3, 14], [4, 25, 17], 2, -1), wall("left", [-30, 3, -14], [-27, 26, 14], 0, 1), wall("right", [27, 3, -14], [30, 26, 14], 0, -1),
    box("torn", [6, -0.5, 22], [32, 2.4, 40], outer, [0, 17, 0]), box("lid", [-46, -1, -16], [-42, 34, 16], (t) => (t.nx > 0 ? inner(t) : outer(t)), [0, 0, 28]),
    ...[-22, 20].map((x) => box(`band${x}`, [x - 2, 0, -17.6], [x + 2, 26.4, -17], plain(C.iron, 0.4))),
  ]);
}

export const places: ModelDef[] = [
  inn(), mill(), millwheel(), cabin(), barn(), bridge("bridge"), bridge("bridge-high", true), pier(), sluice(false), sluice(true), boat("boat-over", true), boat("boat", false), palisade(), watchtower(), totem(), cage("cage"), cage("cage-shut", true), fence(), barrier(),
  menhir(0), menhir(1), menhir(2), shrine(), grave(), cairn(), tomb(), ruin(), rubble(), cave("cave", 34, 74, 341), cave("cave-low", 30, 40, 342), table(), lamp(), lamp(true), hay(), scarecrow(), wheat("wheat-0", 1), wheat("wheat-1", 2), vent(), deadtree(), trap(), well(), coffer(),
  drum(), dam(), throne(), hangbridge(), bridgepost(), rope(), casks(), dwarfwall(), stalagmite(0), stalagmite(1), stalagmite(2), glowcap(0), glowcap(1), bones(), torch(), torch(true), coldfire(),
];
