// 판달린의 집과 살림. 집은 안이 비어 있고, 모델 둘로 나뉜다:
//   shell-<이름>: 바닥에서 서는 것. 뒷벽과 옆벽은 다 높고, 앞벽과 가로막은 벽은 허리까지만 있다. 부딪히는 모양은 여기서만 나온다.
//   lid-<이름>  : 들어가면 걷히는 것. 지붕과 박공, 앞벽과 가로막은 벽의 윗부분. 부딪히지 않는다.
// 둘을 겹치면 온전한 집 한 채다. 카메라가 남쪽에서 내려다보므로 앞(+Z)을 가리는 것은 모두 lid에 넣는다.
// 약속은 props.ts와 같다. 원점은 집 바닥의 한가운데.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { hide } from "./heath";
import { boards, box as rawBox, plain, shingle, side, stones, thatch, timber, wrap, type Paint } from "./places";
import { model, SINK, tone } from "./props";
import type { BoxDef, ModelDef, RGBA, Texel, V3 } from "./types";

/** 벽의 높이와 두께, 허리벽의 높이, 문의 높이와 너비. */
const H = 84, T = 8, LOW = 26, DOOR = 52, WIDE = 52;
/** 집의 텍스처는 넓다. 색을 32단으로 끊어 파일을 줄인다 (눈으로는 가려지지 않는다). */
const step = (c: RGBA): RGBA => [c[0] & 0xf8, c[1] & 0xf8, c[2] & 0xf8, c[3]].map((v, i) => (i < 3 ? v + 3 : v)) as unknown as RGBA;
const box = (name: string, from: V3, to: V3, paint: Paint, rot?: V3, pivot?: V3): BoxDef => rawBox(name, from, to, (t) => step(paint(t)), rot, pivot);

type Side = "n" | "s" | "e" | "w";
interface Gap { side: Side; at: number; w?: number; /** 문짝을 달지 않는다. */ bare?: true }
/** 칸막이. axis는 벽이 뻗은 방향이고 at은 그 자리, from에서 to까지. door는 문의 가운데, w는 그 너비. */
interface Part { axis: "x" | "z"; at: number; from: number; to: number; door?: number; w?: number }
interface House {
  name: string;
  w: number;
  d: number;
  rise: number;
  /** 용마루의 방향. z면 박공이 앞을 본다. */
  ridge: "x" | "z";
  out: Paint;
  gable: Paint;
  roof: Paint;
  over?: number;
  doors: Gap[];
  /** 불 켜진 앞창의 가운데 x. 뒤창은 안에서만 보인다. */
  wins: number[];
  back?: number[];
  parts?: Part[];
  /** 뒷벽의 벽난로. */
  hearth?: number;
  sign?: { x: number; w: number; y?: number; art: (u: number, v: number) => RGBA | null };
  dormers?: number[];
  /** 사람이 여닫는 문이 달린다 (phandalin-places.ts가 놓는다). 문짝을 벽에 그리지 않는다. */
  hinge?: true;
  /** 재에 묻힌 폐가: 불이 꺼지고, 벽마다 재가 밀려와 쌓였다. */
  husk?: true;
  /** 집 안의 벽. 없으면 널과 회반죽이다. */
  inner?: Paint;
}
type Seg = [number, number];
/** 선분에서 문을 뺀 나머지. */
function cut(a: number, b: number, gaps: Seg[]): Seg[] {
  const out: Seg[] = [];
  for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) {
    if (g0 > a + 0.5) out.push([a, g0]);
    a = g1;
  }
  if (b > a + 0.5) out.push([a, b]);
  return out;
}
/** 집 안의 벽: 아래는 널, 위는 회반죽. */
const INNER = (seed: number): Paint => {
  const low = boards(C.wood, 0.4, seed, 8);
  return (t) => (t.y < 30 ? low(t) : t.y < 33 ? tone(C.wood, 0.32) : tone(C.cloth, 0.5 + noise2(side(t) * 0.06, t.y * 0.06, seed + 1) * 0.12 - (t.y > H - 5 ? 0.16 : 0)));
};
const CUT = plain(C.wood, 0.2);

function build(o: House): ModelDef[] {
  const X = o.w / 2, Z = o.d / 2, shell: BoxDef[] = [], lid: BoxDef[] = [], seed = o.w + o.d * 3, inner = o.inner ?? INNER(seed);
  /** 벽 한 줄. fixed는 벽의 가운데, full이면 끝까지 shell에 넣는다. face는 바깥쪽의 부호 (0이면 안벽). */
  const wall = (tag: string, axis: "x" | "z", fixed: number, a: number, b: number, gaps: Seg[], full: boolean, face: number) => {
    const skin: Paint = (t) => {
      if (t.ny > 0.5) return CUT(t);
      const n = axis === "x" ? t.nz : t.nx;
      return Math.abs(n) < 0.5 ? tone(C.wood, 0.26 + noise2(t.y * 0.2, t.z * 0.2, seed) * 0.06) : n * face > 0.5 ? o.out(t) : inner(t);
    };
    const put = (list: BoxDef[], name: string, p: number, q: number, y0: number, y1: number) =>
      list.push(axis === "x" ? box(name, [p, y0, fixed - T / 2], [q, y1, fixed + T / 2], skin) : box(name, [fixed - T / 2, y0, p], [fixed + T / 2, y1, q], skin));
    cut(a, b, gaps).forEach(([p, q], i) => (put(shell, `${tag}${i}`, p, q, -SINK * 3, full ? H : LOW), full || put(lid, `${tag}${i}`, p, q, LOW, H)));
    gaps.forEach(([p, q], i) => put(full ? shell : lid, `${tag}_over${i}`, p, q, DOOR + 4, H));
  };
  const at = (s: Side): Seg[] => o.doors.filter((g) => g.side === s).map((g) => [g.at - (g.w ?? WIDE) / 2, g.at + (g.w ?? WIDE) / 2]);
  wall("back", "x", -Z + T / 2, -X, X, at("n"), true, -1);
  wall("left", "z", -X + T / 2, -Z + T, Z - T, at("w"), true, -1);
  wall("right", "z", X - T / 2, -Z + T, Z - T, at("e"), true, 1);
  wall("front", "x", Z - T / 2, -X, X, at("s"), false, 1);
  (o.parts ?? []).forEach((p, i) => wall(`part${i}_`, p.axis, p.at, p.from, p.to, p.door === undefined ? [] : [[p.door - (p.w ?? WIDE) / 2, p.door + (p.w ?? WIDE) / 2]], p.axis === "z", 0));

  // 벽 밑의 돌기단. 문 앞은 비운다
  const base = stones(0.42, seed + 3, 7, 13, C.rock, 0.2);
  cut(-X - 2, X + 2, at("s")).forEach(([p, q], i) => shell.push(box(`base${i}`, [p, -SINK * 3, Z], [q, 9, Z + 2.4], base)));
  for (const q of [-1, 1]) if (!at(q < 0 ? "w" : "e").length) shell.push(box(`base_${q}`, [q < 0 ? -X - 2.4 : X, -SINK * 3, -Z], [q < 0 ? -X : X + 2.4, 9, Z], base));

  // 문: 문설주, 상인방, 섬돌, 안쪽으로 열어 둔 문짝
  o.doors.filter((g) => g.side === "s").forEach((g, i) => {
    const w = (g.w ?? WIDE) / 2;
    for (const q of [-1, 1]) shell.push(box(`jamb${i}${q}`, [g.at + q * w - (q < 0 ? 5 : 0), 0, Z - 1], [g.at + q * w + (q < 0 ? 0 : 5), LOW, Z + 3.4], plain(C.wood, 0.24))), lid.push(box(`jamb${i}${q}`, [g.at + q * w - (q < 0 ? 5 : 0), LOW, Z - 1], [g.at + q * w + (q < 0 ? 0 : 5), DOOR, Z + 3.4], plain(C.wood, 0.24)));
    lid.push(box(`lintel${i}`, [g.at - w - 7, DOOR, Z - 1], [g.at + w + 7, DOOR + 5, Z + 4], plain(C.wood, 0.32)));
    shell.push(box(`stone${i}`, [g.at - w - 3, -SINK, Z - 2], [g.at + w + 3, 1.4, Z + 13], stones(0.5, seed + 6, 20, 15)));
    if (!g.bare && !o.hinge) shell.push(box(`leaf${i}`, [g.at - w - 5, 1, Z - T - w * 1.7], [g.at - w - 1.4, DOOR - 1, Z - T], (t) => (Math.abs(t.y - 11) < 1.6 || Math.abs(t.y - 41) < 1.6 ? tone(C.iron, 0.4) : boards(C.wood, 0.44, seed + 7, 6)(t))));
  });
  // 앞창: 불빛, 창살, 덧창
  o.wins.forEach((x, i) => {
    lid.push(box(`win${i}`, [x - 11, 34, Z], [x + 11, 60, Z + 1], (t) => (Math.abs(t.x - x) < 1 || Math.abs(t.y - 47) < 1 ? tone(C.wood, 0.2) : o.husk ? tone(C.char, 0.16 + noise2(t.x * 0.1, t.y * 0.1, i) * 0.1) : [255, 200 + Math.round(noise2(t.x * 0.2, t.y * 0.2, i) * 24), 112, 255])));
    lid.push(box(`sill${i}`, [x - 14, 30, Z], [x + 14, 34, Z + 5], plain(C.wood, 0.36)), box(`cap${i}`, [x - 13, 60, Z], [x + 13, 63, Z + 3], plain(C.wood, 0.28)));
    for (const q of [-1, 1]) lid.push(box(`shut${i}${q}`, [q < 0 ? x - 21 : x + 11, 34, Z], [q < 0 ? x - 11 : x + 21, 60, Z + 2], o.husk ? boards(C.ash, 0.3, seed + 9 + i, 5) : boards(C.moss, 0.45, seed + 9 + i, 5)));
  });
  // 뒤창: 안에서 보이는 저녁 하늘
  (o.back ?? []).forEach((x, i) => shell.push(box(`dusk${i}`, [x - 12, 38, -Z + T], [x + 12, 62, -Z + T + 1.4], (t) => (Math.abs(Math.abs(t.x - x) - 11) < 1.4 || Math.abs(Math.abs(t.y - 50) - 11) < 1.4 || Math.abs(t.x - x) < 1 || Math.abs(t.y - 50) < 1 ? tone(C.wood, 0.24) : o.husk ? tone(C.ash, 0.5 + (62 - t.y) * 0.012) : [58 + (62 - t.y) * 1.6, 64 + (62 - t.y) * 0.7, 112, 255]))));

  // 벽난로와 굴뚝
  if (o.hearth !== undefined) {
    const x = o.hearth, z = -Z + T, st = stones(0.46, seed + 11, 7, 12);
    shell.push(
      box("hearth", [x - 25, -SINK, z], [x + 25, 40, z + 20], (t) => {
        const a = Math.abs(t.x - x), arch = Math.max(a - 14, t.y < 14 ? -9 : Math.hypot(a, t.y - 14) - 14);
        if (t.nz > 0.5 && arch < 0) return o.husk ? (t.y < 10 + noise2(t.x * 0.2, 1, seed) * 5 ? tone(C.ash, 0.6) : tone(C.char, 0.14)) : arch < -3 && t.y < 8 + rand(Math.floor(t.x / 2), seed) * 5 ? [246, 130, 44, 255] : tone(C.char, 0.14);
        return t.nz > 0.5 && arch < 3 ? tone(C.dirt, 0.58) : st(t);
      }),
      box("mantel", [x - 29, 40, z], [x + 29, 44, z + 23], plain(C.wood, 0.4)), box("breast", [x - 18, 44, z], [x + 18, H, z + 13], st),
      ...[-16, 8].map((q, i) => box(`urn${i}`, [x + q, 44, z + 14], [x + q + 6, 51 + i * 2, z + 20], plain(i ? C.iron : C.dirt, 0.5))),
    );
  }

  // 지붕
  const over = o.over ?? 12, R = o.ridge === "x" ? Z : X, L = (o.ridge === "x" ? X : Z) + over, run = R + over, drop = (o.rise * over) / R, len = Math.hypot(run, o.rise + drop), deg = (Math.atan2(o.rise, R) * 180) / Math.PI, my = H + o.rise - (o.rise + drop) / 2 + 2.5;
  const under = step(tone(C.wood, 0.16));
  for (const q of [-1, 1]) {
    const c = (q * run) / 2;
    if (o.ridge === "x") lid.push(box(`roof${q}`, [-L, my - 2.5, c - len / 2 - 1], [L, my + 2.5, c + len / 2 + 1], (t) => (t.ny < -0.5 ? under : o.roof({ ...t, fz: ((q > 0 ? t.fz : 1 - t.fz) * len) / 160 })), [q * deg, 0, 0]));
    else lid.push(box(`roof${q}`, [c - len / 2 - 1, my - 2.5, -L], [c + len / 2 + 1, my + 2.5, L], (t) => (t.ny < -0.5 ? under : o.roof({ ...t, x: t.z, fz: ((q > 0 ? t.fx : 1 - t.fx) * len) / 160 })), [0, 0, -q * deg]));
  }
  lid.push(o.ridge === "x" ? box("ridge", [-L - 1, H + o.rise + 1, -4], [L + 1, H + o.rise + 7, 4], plain(C.wood, 0.34)) : box("ridge", [-4, H + o.rise + 1, -L - 1], [4, H + o.rise + 7, L + 1], plain(C.wood, 0.34)));
  // 박공. 앞을 보지 않는 뒤쪽 박공은 만들지 않는다
  const rows = Math.ceil(o.rise / 6);
  for (let i = 0; i < rows; i++) {
    const y0 = H + (o.rise * i) / rows, y1 = H + (o.rise * (i + 1)) / rows, z = R * (1 - (i + 0.6) / rows);
    if (o.ridge === "x") for (const q of [-1, 1]) lid.push(box(`gable${i}${q}`, [q < 0 ? -X : X - 3, y0, -z], [q < 0 ? -X + 3 : X, y1, z], o.gable));
    else lid.push(box(`gable${i}`, [-z, y0, Z - 3], [z, y1, Z], o.gable));
  }
  if (o.ridge === "z") lid.push(box("eye", [-9, H + o.rise * 0.3, Z], [9, H + o.rise * 0.3 + 16, Z + 1], (t) => (Math.abs(t.fx - 0.5) < 0.06 || Math.abs(t.fy - 0.5) < 0.07 ? tone(C.wood, 0.2) : o.husk ? tone(C.char, 0.16) : [255, 204, 116, 255])), box("tie", [-X - 1, H - 3, Z - 1], [X + 1, H + 3, Z + 2.4], plain(C.wood, 0.28)));
  if (o.hearth !== undefined) {
    const x = o.hearth, z = -Z + T + 6, top = H + o.rise + 24;
    lid.push(box("stack", [x - 13, H, z - 10], [x + 13, top, z + 9], stones(0.44, seed + 13, 7, 11)), box("stack_top", [x - 15, top, z - 12], [x + 15, top + 5, z + 11], stones(0.54, seed + 14, 7, 11)), box("stack_hole", [x - 9, top + 5, z - 7], [x + 9, top + 5.6, z + 6], () => tone(C.char, 0.1)));
  }
  // 지붕창
  (o.dormers ?? []).forEach((x, i) => {
    const z = R * 0.62, y = H + o.rise * (1 - z / R);
    lid.push(box(`dorm${i}`, [x - 17, y - 8, z - 44], [x + 17, y + 25, z], (t) => (t.nz > 0.5 && Math.abs(t.x - x) < 9 && t.y > y + 2 && t.y < y + 20 ? (Math.abs(t.x - x) < 1 || Math.abs(t.y - y - 11) < 1 ? tone(C.wood, 0.2) : o.husk ? tone(C.char, 0.16) : [255, 206, 116, 255]) : t.nz > 0.5 && (Math.abs(t.x - x) > 14 || t.y > y + 21) ? tone(C.wood, 0.28) : tone(C.cloth, 0.6))));
    for (const q of [-1, 1]) lid.push(box(`droof${i}${q}`, [x + q * 11 - 14, y + 29, z - 52], [x + q * 11 + 14, y + 33, z + 6], (t) => o.roof({ ...t, x: t.z, fz: q > 0 ? t.fx * 0.17 : (1 - t.fx) * 0.17 }), [0, 0, -q * 32]));
  });
  if (o.sign) {
    const s = o.sign, y = s.y ?? DOOR + 8;
    lid.push(box("sign", [s.x - s.w / 2, y, Z + 1], [s.x + s.w / 2, y + 21, Z + 5], (t) => {
      const u = t.x - s.x, v = t.y - y - 10.5;
      return t.nz < 0.5 || Math.abs(u) > s.w / 2 - 2 || Math.abs(v) > 8.5 ? tone(C.wood, 0.26) : (s.art(u, v) ?? tone(C.pine, 0.3 + noise2(u * 0.2, v * 0.2, seed) * 0.08));
    }));
  }
  if (o.husk) {
    // 벽에 기대어 쌓인 재. 앞에서는 문을 비켜 쌓인다
    const [gate] = at("s");
    /** 벽을 따라 p에서 q까지 크고 작은 무더기를 겹쳐 놓는다. out은 벽에서 바깥쪽, tall은 가장 높은 데. */
    const bank = (name: string, p: number, q: number, wall: number, out: 1 | -1, along: "x" | "z", tall: number, s: number) => {
      for (let c = p, i = 0; c < q; i++) {
        const w = 20 + rand(i, s, seed) * 22, h = tall * (0.45 + 0.55 * rand(i, s, seed + 1)), d = 12 + rand(i, s, seed + 2) * 16, yaw = (rand(i, s, seed + 3) - 0.5) * 34, m = Math.min(c + w / 2, q);
        const put = (tag: string, k: number, lo: number, hi: number, off: number) => {
          const mid = wall + out * (d * 0.36 * k + off), [cx, cz] = along === "x" ? [m, mid] : [mid, m], [hx, hz] = along === "x" ? [(w * k) / 1.6, (d * k) / 1.2] : [(d * k) / 1.2, (w * k) / 1.6];
          shell.push(box(`${name}${i}${tag}`, [cx - hx, lo, cz - hz], [cx + hx, hi, cz + hz], drifted(seed + s * 9 + i, 0.6 + (hi / tall) * 0.12), [0, yaw * (k < 0.8 ? 1.7 : 1), 0]));
        };
        put("a", 1, -SINK * 4, h * 0.42, 0);
        put("b", 0.76, h * 0.3, h * 0.72, -1);
        put("c", 0.5, h * 0.6, h, -2);
        c += w * (0.62 + rand(i, s, seed + 4) * 0.3);
      }
    };
    bank("bank_n", -X - 6, X + 6, -Z, -1, "x", 34, 1);
    bank("bank_w", -Z - 6, Z * 0.6, -X, -1, "z", 28, 2);
    bank("bank_e", -Z - 6, Z * 0.8, X, 1, "z", 30, 3);
    if (gate[0] + X > 70) bank("bank_s", -X, gate[0] - 34, Z + 2, 1, "x", 20, 4);
    if (X - gate[1] > 70) bank("bank_t", gate[1] + 44, X, Z + 2, 1, "x", 22, 5);
    // 바닥으로 흘러든 재
    shell.push(box("spill", [gate[0] + 4, -SINK, Z - 40], [gate[1] - 6, 1.8, Z + 6], drifted(seed + 6), [0, 7, 0]));
  }
  return [model(`shell-${o.name}`, shell), model(`lid-${o.name}`, lid)];
}

/** 재. 재에 묻힌 집의 벽 밑과 지붕에 앉는다 (ash.ts의 것과 같은 결). */
const drifted = (seed: number, l = 0.66): Paint => (t) => step(tone(C.ash, l + noise2(t.x * 0.09 + seed, t.z * 0.09 + t.y * 0.05, seed) * 0.14 - (t.ny < 0.5 ? 0.12 : 0) + (rand(Math.floor(t.x), Math.floor(t.z + t.y * 3), seed) - 0.5) * 0.05));
const greyed = (paint: Paint, seed: number, much = 0): Paint => (t) => (noise2(t.x * 0.045, t.fz * 9, seed) + noise2(t.x * 0.2, t.fz * 30, seed + 1) * 0.3 > -0.2 - much ? drifted(seed, 0.68)({ ...t, ny: 1 }) : paint(t));
const gold = (l: number) => tone(C.gold, l), pale = (l: number) => tone(C.cloth, l);
/** 널벽 위에 돌기단을 높게 두른 벽. */
const stoneLow = (seed: number, top: number, up: Paint): Paint => { const st = stones(0.5, seed, 9, 15, C.rock, 0.2); return (t) => (t.y < top ? st(t) : up(t)); };

/** 바닥의 크기(칸)는 HOMES가 갖고 있고, 맵(src/maps/phandalin.ts)도 그것을 읽는다. */
export const HOMES: House[] = [
  { name: "inn", hinge: true, w: 608, d: 352, rise: 96, ridge: "x", out: timber(608, H, 1101, 32), gable: timber(352, 400, 1102, 30), roof: shingle(1103, C.autumn, 0.36), over: 14, doors: [{ side: "s", at: -20 }], wins: [-250, -200, -110, 60, 200, 260], back: [-60, 90, 230], hearth: 20, dormers: [-190, -20, 150],
    parts: [{ axis: "z", at: 140, from: -168, to: 168, door: 90 }, { axis: "x", at: 20, from: 144, to: 296, door: 172, w: 48 }, { axis: "z", at: -170, from: -168, to: 40, door: 10 }],
    sign: { x: -20, w: 62, art: (u, v) => (Math.abs(u + 14) < 6 && Math.abs(v) < 6 ? (v > 3 ? pale(0.9) : gold(0.62)) : Math.abs(u + 6) < 2.4 && Math.abs(v) < 3 ? gold(0.5) : v < -2 + 6 - Math.abs(u - 14) * 0.6 && Math.abs(u - 14) < 11 && v > -7 ? tone(C.rock, 0.7) : null) } },
  { name: "shop", hinge: true, w: 416, d: 288, rise: 78, ridge: "x", out: boards(C.wood, 0.5, 1111, 9), gable: boards(C.wood, 0.44, 1112, 8), roof: shingle(1113, C.bark, 0.6), doors: [{ side: "s", at: -40 }], wins: [-150, 60, 150], back: [-120, 0],
    parts: [{ axis: "z", at: 90, from: -136, to: 136, door: 60 }],
    sign: { x: -40, w: 58, art: (u, v) => (Math.abs(u) < 10 - Math.abs(v) * 0.2 && Math.abs(v) < 7 ? (Math.abs(Math.abs(v) - 4) < 1 ? tone(C.iron, 0.6) : tone(C.wood, 0.7)) : null) } },
  { name: "smith", w: 384, d: 288, rise: 74, ridge: "x", out: stoneLow(1121, 40, boards(C.wood, 0.36, 1122, 9)), gable: boards(C.wood, 0.34, 1123, 8), roof: shingle(1124, C.rock, 0.42), doors: [{ side: "s", at: -70, w: 168, bare: true }], wins: [110], back: [120], hearth: -110,
    parts: [{ axis: "z", at: 46, from: -136, to: 136, door: 70 }],
    sign: { x: -70, w: 66, art: (u, v) => ((v > 1 && v < 6 && u > -13 && u < 10) || (Math.abs(u) < 4 && v <= 1 && v > -4) || (Math.abs(u) < 9 && v <= -4 && v > -7) ? tone(C.iron, 0.8) : null) } },
  { name: "exchange", hinge: true, w: 480, d: 288, rise: 80, ridge: "x", out: stoneLow(1131, 34, timber(480, H, 1132, 40)), gable: timber(288, 400, 1133, 36), roof: shingle(1134, C.rock, 0.3), doors: [{ side: "s", at: -50 }], wins: [-180, -115, 40, 150, 205], back: [-150, -40], hearth: 30,
    parts: [{ axis: "z", at: 100, from: -136, to: 136, door: 70, w: 68 }],
    sign: { x: -50, w: 60, art: (u, v) => (Math.abs(u - v) < 1.6 && Math.abs(u) < 8 ? tone(C.wood, 0.75) : Math.abs(Math.hypot(u + 2, v + 2) - 10) < 1.8 && u + v > 2 ? tone(C.iron, 0.9) : null) } },
  { name: "hall", hinge: true, w: 512, d: 304, rise: 92, ridge: "x", out: stoneLow(1141, 60, timber(512, H, 1142, 32)), gable: timber(304, 400, 1143, 30), roof: shingle(1144, C.autumn, 0.24), over: 14, doors: [{ side: "s", at: 0, w: 60 }], wins: [-210, -150, -75, 75, 170, 220], back: [-60, 60, -190], dormers: [0],
    parts: [{ axis: "z", at: -110, from: -144, to: 144, door: 60, w: 68 }, { axis: "z", at: 120, from: -144, to: 144, door: 70 }],
    sign: { x: 0, w: 70, art: (u, v) => (Math.abs(u) < 14 && Math.abs(v) < 7 ? (Math.abs(Math.abs(v) - 3) < 0.7 && Math.abs(u) < 10 ? tone(C.wood, 0.3) : pale(0.86)) : null) } },
  { name: "shrine", hinge: true, w: 320, d: 320, rise: 120, ridge: "z", out: stones(0.6, 1151, 10, 18, C.rock, 0.12), gable: stones(0.62, 1152, 10, 18), roof: shingle(1153, C.pine, 0.5), doors: [{ side: "s", at: 0, w: 60 }], wins: [-100, 100], back: [-100, 100],
    sign: { x: 0, w: 40, art: (u, v) => { const r = Math.hypot(u, v); return r < 7.6 ? (r > 6 ? gold(0.5) : Math.abs(u) < 1 || Math.abs(v) < 1 ? gold(0.95) : gold(0.74)) : null; } } },
  { name: "tavern", hinge: true, w: 496, d: 288, rise: 70, ridge: "x", out: boards(C.wood, 0.3, 1161, 10, false), gable: boards(C.wood, 0.28, 1162, 9, false), roof: thatch(1163, C.bark), over: 16, doors: [{ side: "s", at: 10 }], wins: [-190, -120, -60, 90], back: [-190, 180], hearth: -70,
    parts: [{ axis: "z", at: 130, from: -136, to: 136, door: 60 }],
    sign: { x: 10, w: 64, art: (u, v) => (v < 0 && v > -6 && Math.abs(u) < 16 ? pale(0.6) : v >= 0 && Math.hypot(u + 9, v) < 5 ? tone(C.dirt, 0.85) : v >= 0 && v < 4 - Math.abs(u - 4) * 0.3 && u > -4 ? tone(C.moss, 0.7) : null) } },
  { name: "farm", hinge: true, w: 352, d: 240, rise: 74, ridge: "x", out: stoneLow(1171, 22, boards(C.wood, 0.54, 1172, 8)), gable: boards(C.wood, 0.48, 1173, 8), roof: thatch(1174), over: 14, doors: [{ side: "s", at: -30 }], wins: [-120, 50, 130], back: [-120, 130], hearth: -20,
    parts: [{ axis: "z", at: 76, from: -112, to: 112, door: 50 }] },
  { name: "cot-0", hinge: true, w: 288, d: 224, rise: 72, ridge: "x", out: timber(288, H, 1181, 36), gable: timber(224, 400, 1182, 32), roof: thatch(1183), doors: [{ side: "s", at: -30 }], wins: [-100, 60], back: [90], hearth: -70 },
  { name: "cot-1", hinge: true, w: 256, d: 224, rise: 92, ridge: "z", out: stoneLow(1191, 44, boards(C.wood, 0.46, 1192, 8)), gable: boards(C.wood, 0.5, 1193, 8), roof: shingle(1194, C.bark, 0.5), doors: [{ side: "s", at: 30 }], wins: [-60], back: [-60], hearth: 40 },
  // 선더트리의 재에 묻힌 집
  { name: "husk-0", w: 448, d: 256, rise: 78, ridge: "x", out: timber(448, H, 1401, 36), gable: timber(256, 400, 1402, 32), roof: greyed(thatch(1403, C.bark), 1404), doors: [{ side: "s", at: -20 }], wins: [-160, -90, 70, 150], back: [-110, 30], hearth: -40, husk: true,
    parts: [{ axis: "z", at: 90, from: -120, to: 120, door: 50 }] },
  { name: "husk-1", w: 480, d: 288, rise: 86, ridge: "x", out: stoneLow(1411, 40, timber(480, H, 1412, 34)), gable: timber(288, 400, 1413, 32), roof: greyed(shingle(1414, C.autumn, 0.3), 1415, -0.1), doors: [{ side: "s", at: 10, w: 60 }], wins: [-180, -100, 110, 190], back: [-160, 20], hearth: -70, husk: true, dormers: [90],
    parts: [{ axis: "z", at: 120, from: -136, to: 136, door: 70 }],
    sign: { x: 10, w: 66, art: (u, v) => ((v > -1 && v < 4 && Math.abs(u) < 10) || (u > 6 && u < 13 && v > 1 && v < 7) || (v <= -1 && v > -7 && (Math.abs(u - 7) < 1.4 || Math.abs(u + 8) < 1.4)) ? tone(C.wood, 0.66) : null) } },
  { name: "husk-2", w: 416, d: 256, rise: 70, ridge: "x", out: stoneLow(1421, 50, boards(C.wood, 0.32, 1422, 9)), gable: boards(C.wood, 0.3, 1423, 8), roof: greyed(shingle(1424, C.rock, 0.36), 1425), doors: [{ side: "s", at: -50, w: 120, bare: true }], wins: [110], back: [120], hearth: -120, husk: true,
    parts: [{ axis: "z", at: 60, from: -120, to: 120, door: 40 }] },
  { name: "husk-3", w: 384, d: 224, rise: 72, ridge: "x", out: timber(384, H, 1431, 32), gable: timber(224, 400, 1432, 32), roof: greyed(thatch(1433), 1434, 0.06), doors: [{ side: "s", at: 40 }], wins: [-120, -40, 130], back: [90], hearth: -60, husk: true },
  // 숲지기의 움막: 뿌리와 이끼로 엮었다
  { name: "burrow", w: 288, d: 224, rise: 84, ridge: "z", out: boards(C.bark, 0.5, 1441, 7), gable: boards(C.bark, 0.44, 1442, 7), roof: (t) => (noise2(t.x * 0.08, t.fz * 14, 1443) > 0.2 ? tone(C.leaf, 0.4 + rand(Math.floor(t.x), Math.floor(t.fz * 160), 1444) * 0.3) : tone(C.moss, 0.42 + noise2(t.x * 0.2, t.fz * 30, 1445) * 0.16)), over: 16, doors: [{ side: "s", at: 20 }], wins: [-84], back: [-80], hearth: 50 },
  // 와이번 토르 황야: 양치기의 돌집, 오크 대장의 큰 천막, 묻힌 왕의 무덤
  { name: "fold", w: 352, d: 224, rise: 60, ridge: "x", out: stones(0.52, 1451, 9, 16, C.rock, 0.26), gable: stones(0.5, 1452, 9, 16, C.rock, 0.2), roof: thatch(1453, C.straw), over: 10, doors: [{ side: "s", at: -20 }], wins: [-110, 70], hearth: -90,
    parts: [{ axis: "z", at: 70, from: -104, to: 104, door: 40 }] },
  { name: "warhide", w: 352, d: 256, rise: 72, ridge: "x", out: hide(1461, 0.46), gable: hide(1462, 0.42), roof: (t) => hide(1463, 0.5)({ ...t, y: t.fz * 150, nx: 0 }), over: 18, doors: [{ side: "s", at: 0, w: 60, bare: true }], wins: [], inner: hide(1464, 0.36),
    parts: [{ axis: "z", at: 80, from: -120, to: 120, door: 30, w: 60 }] },
  { name: "howe", w: 320, d: 448, rise: 58, ridge: "z", out: stones(0.44, 1471, 14, 26, C.rock, 0.3), gable: stones(0.48, 1472, 14, 26, C.rock, 0.34), roof: (t) => tone(noise2(t.x * 0.05, t.fz * 9, 1473) > 0.24 ? C.heath : C.straw, 0.42 + rand(Math.floor(t.x), Math.floor(t.fz * 160), 1474) * 0.22 + noise2(t.x * 0.12, t.fz * 20, 1475) * 0.12), over: 22, doors: [{ side: "s", at: 0, w: 62, bare: true }], wins: [], inner: stones(0.4, 1476, 12, 22, C.rock, 0.08),
    parts: [{ axis: "x", at: 84, from: -152, to: 152, door: 0, w: 56 }, { axis: "x", at: -66, from: -152, to: 152, door: 0, w: 56 }] },
];

// ---- 살림

const leg = (name: string, x: number, z: number, h: number, r = 2): BoxDef => box(name, [x - r, -SINK, z - r], [x + r, h, z + r], plain(C.wood, 0.32));
const JARS = [C.dirt, C.moss, C.iron, C.autumn, C.cloth, C.pine];
/** 물건을 늘어놓은 한 줄. */
const goods = (tag: string, x0: number, x1: number, y: number, z: number, seed: number, tall = 7): BoxDef[] => {
  const out: BoxDef[] = [];
  for (let x = x0, i = 0; x < x1 - 5; i++) {
    const w = 4 + Math.floor(rand(seed, i) * 5), h = tall * (0.5 + rand(seed, i, 1) * 0.5), ramp = JARS[Math.floor(rand(seed, i, 2) * JARS.length)];
    if (rand(seed, i, 3) > 0.16) out.push(box(`${tag}${i}`, [x, y, z - w / 2], [Math.min(x + w, x1), y + h, z + w / 2], plain(ramp, 0.58, seed + i)));
    x += w + 1 + Math.floor(rand(seed, i, 4) * 3);
  }
  return out;
};
function counter(k: number): ModelDef {
  return model(`counter-${k}`, [
    box("body", [-32, -SINK, -7], [32, 24, 7], boards(C.wood, 0.42, 1201, 8)), box("top", [-34, 24, -9], [34, 28, 10], boards(C.wood, 0.6, 1202, 9, false)), box("foot", [-32, 0, 7], [32, 4, 8.4], plain(C.wood, 0.26)),
    ...(k === 0
      ? [[-20, 2], [-11, -3], [14, 1]].map(([x, z], i) => box(`mug${i}`, [x - 2.4, 28, z - 2.4], [x + 2.4, 33, z + 2.4], (t) => (t.ny > 0.5 ? tone(C.cloth, 0.88) : tone(C.wood, wrap(t.y, 3) < 1 ? 0.3 : 0.66))))
      : [box("scale", [-1, 28, -1], [1, 40, 1], plain(C.gold, 0.5)), box("beam", [-9, 39, -1], [9, 40.6, 1], plain(C.gold, 0.6)), ...[-9, 9].map((x) => box(`pan${x}`, [x - 4, 32 + x * 0.1, -4], [x + 4, 33.4 + x * 0.1, 4], plain(C.gold, 0.62))), ...[-9, 9].flatMap((x) => [-3.4, 2.6].map((z) => box(`cord${x}${z}`, [x - 0.4, 33 + x * 0.1, z], [x + 0.4, 40, z + 0.8], plain(C.gold, 0.4)))), box("yard", [-9.6, 39, -3.6], [-8.4, 40.6, 3.6], plain(C.gold, 0.5)), box("yard2", [8.4, 39, -3.6], [9.6, 40.6, 3.6], plain(C.gold, 0.5)), box("book", [14, 28, -5], [26, 30, 5], (t) => (t.ny > 0.5 ? tone(C.cloth, wrap(t.z, 2) < 1 && Math.abs(t.x - 20) > 1 ? 0.6 : 0.88) : tone(C.autumn, 0.3)))]),
  ]);
}
/** 벽에 붙이는 시렁: 잡화, 장부, 술병. */
function shelf(k: number): ModelDef {
  const out: BoxDef[] = [box("back", [-26, -SINK, -7], [26, 62, -5], boards(C.wood, 0.28, 1211, 7)), ...[-26, 24].map((x) => box(`side${x}`, [x, -SINK, -7], [x + 2, 63, 7], plain(C.wood, 0.4)))];
  [3, 20, 36, 51].forEach((y, r) => {
    out.push(box(`row${r}`, [-24, y - 2, -5], [24, y, 7], plain(C.wood, 0.46)));
    if (k === 0) out.push(...goods(`g${r}`, -23, 23, y, 1, 1212 + r, 12));
    else if (k === 1) out.push(box(`books${r}`, [-23, y, -4], [6 + rand(r, 1213) * 16, y + 11, 5], (t) => { const i = Math.floor(t.x / 3 + 40); return wrap(t.x, 3) < 0.9 ? tone(C.char, 0.4) : Math.abs(t.y - y - 8) < 0.8 ? gold(0.6) : tone([C.autumn, C.moss, C.rug, C.iron, C.wood][i % 5], 0.5 + rand(i, r) * 0.16); }));
    else for (let i = 0; i < 7; i++) if (rand(i, r, 1214) > 0.2) { const x = -20 + i * 6.4, c = [C.pine, C.moss, C.autumn, C.water][Math.floor(rand(i, r, 1215) * 4)]; out.push(box(`b${r}${i}`, [x - 2, y, -1], [x + 2, y + 7, 3], plain(c, 0.62)), box(`n${r}${i}`, [x - 0.9, y + 7, 0.1], [x + 0.9, y + 11, 1.9], plain(c, 0.7))); }
  });
  return model(`shelf-${k}`, out);
}
function desk(): ModelDef {
  return model("desk", [
    box("top", [-24, 21, -12], [24, 24, 12], boards(C.wood, 0.5, 1221, 8, false)), box("left", [-23, -SINK, -11], [-9, 21, 11], boards(C.wood, 0.36, 1222, 7, false)), box("right", [19, -SINK, -11], [23, 21, 11], plain(C.wood, 0.34)),
    ...[[-14, -2, 0.12], [2, 3, -0.2], [12, -4, 0.06]].map(([x, z, r], i) => box(`paper${i}`, [x - 6, 24, z - 4], [x + 6, 24.5 + i * 0.2, z + 4], (t) => (t.ny > 0.5 && wrap(t.z, 2) < 0.9 && Math.abs(t.x - x) < 4 ? tone(C.wood, 0.5) : pale(0.9)), [0, r * 57, 0])),
    box("candle", [17, 24, -8], [20, 31, -5], (t) => (t.y > 29.6 ? [255, 220, 130, 255] : pale(0.86))), box("ink", [6, 24, -9], [9, 27, -6], plain(C.char, 0.5)),
  ]);
}
const stool = (): ModelDef => model("stool", [box("seat", [-7, 11, -7], [7, 13.6, 7], boards(C.wood, 0.56, 1231, 5)), ...[[-5, -5], [5, -5], [-5, 5], [5, 5]].map(([x, z], i) => leg(`l${i}`, x, z, 11, 1.4))]);
function rack(): ModelDef {
  const sword = (x: number, h: number, i: number): BoxDef[] => [box(`bl${i}`, [x - 1.6, 12, 1], [x + 1.6, h, 2.4], (t) => tone(C.iron, Math.abs(t.x - x) < 0.6 ? 0.98 : 0.74)), box(`gd${i}`, [x - 4, h, 0], [x + 4, h + 2, 3.4], plain(C.gold, 0.5)), box(`gr${i}`, [x - 1.2, h + 2, 0.6], [x + 1.2, h + 9, 2.8], plain(C.wood, 0.3))];
  return model("rack", [
    ...[-26, 26].map((x) => leg(`p${x}`, x, 0, 56, 2.4)), box("bar", [-28, 42, -2], [28, 46, 1], plain(C.wood, 0.44)), box("low", [-28, 10, -2], [28, 14, 1], plain(C.wood, 0.4)),
    ...sword(-18, 46, 0), ...sword(-8, 42, 1), box("haft", [3, 4, 1], [5.4, 58, 3], plain(C.wood, 0.5)), box("axe", [5, 44, 0.6], [15, 57, 3.4], (t) => tone(C.iron, t.x > 12.6 ? 0.96 : 0.62)),
    box("shield", [14, 14, 1.4], [28, 34, 4], (t) => (Math.abs(t.x - 21) > 5.6 || Math.abs(t.y - 24) > 8.6 ? tone(C.iron, 0.7) : Math.hypot(t.x - 21, t.y - 24) < 2.6 ? tone(C.iron, 0.9) : tone(C.rug, 0.6))),
  ]);
}
const anvil = (): ModelDef => model("anvil", [
  box("stump", [-9, -SINK, -8], [9, 13, 8], (t) => (t.ny > 0.5 ? tone(C.wood, 0.6 - wrap(Math.hypot(t.x, t.z), 3) * 0.06) : boards(C.bark, 0.56, 1241, 4)(t))),
  box("foot", [-7, 13, -5], [7, 16, 5], plain(C.iron, 0.4)), box("waist", [-4, 16, -3.4], [4, 20, 3.4], plain(C.iron, 0.36)), box("face", [-10, 20, -4.6], [10, 26, 4.6], plain(C.iron, 0.62)), box("horn", [10, 21.4, -2.6], [18, 25, 2.6], plain(C.iron, 0.56)),
  box("hammer", [-6, 26, -1.6], [6, 28, 0.2], plain(C.wood, 0.56), [0, 24, 0]), box("head", [3, 26, -3.4], [8, 30, 2], plain(C.iron, 0.5), [0, 24, 0]),
]);
/** 화덕: 숯불을 담은 돌 상자와 풀무. */
const forge = (): ModelDef => model("forge", [
  box("bed", [-30, -SINK, -16], [30, 24, 16], stones(0.46, 1251, 8, 13)), box("rim", [-31, 24, -17], [31, 28, 17], (t) => (t.ny > 0.5 && Math.abs(t.x) < 24 && Math.abs(t.z) < 11 ? (rand(Math.floor(t.x / 2), Math.floor(t.z / 2), 1252) < 0.55 ? [250, 128, 44, 255] : tone(C.char, 0.5)) : stones(0.56, 1253, 6, 16)(t))),
  box("iron", [-6, 28, 2], [20, 30, 4.4], (t) => (t.x < 4 ? [255, 176, 80, 255] : tone(C.iron, 0.6)), [0, 16, 0]),
  box("bellow", [32, 12, -9], [52, 24, 9], (t) => (wrap(t.y, 4) < 1.4 ? tone(C.wood, 0.3) : tone(C.dirt, 0.6)), [0, 0, 7]), box("nozzle", [28, 15, -2.4], [34, 19, 2.4], plain(C.iron, 0.36)), box("grip", [50, 20, -1.6], [62, 23, 1.6], plain(C.wood, 0.5)), leg("prop", 46, 0, 13),
]);
const pew = (): ModelDef => model("pew", [box("seat", [-30, 11, -6], [30, 14, 6], boards(C.wood, 0.52, 1261, 6, false)), box("back", [-30, 14, 4], [30, 27, 6.6], boards(C.wood, 0.44, 1262, 6, false)), ...[-30, 27].map((x) => box(`end${x}`, [x, -SINK, -7], [x + 3, 28, 7], plain(C.wood, 0.36)))]);
/** 티모라의 제단: 동전을 든 여신의 돌상. */
function fortune(): ModelDef {
  const st = stones(0.7, 1271, 40, 60);
  return model("fortune", [
    box("step", [-36, -SINK, -16], [36, 6, 22], stones(0.52, 1272, 6, 18)), box("slab", [-26, 6, 4], [26, 24, 16], stones(0.62, 1273, 9, 26)), box("cloth", [-12, 7, 15.6], [12, 25, 17.2], (t) => (Math.hypot(t.x, t.y - 16) < 4.4 ? gold(0.8) : Math.abs(t.x) > 10.4 ? gold(0.5) : tone(C.water, 0.42))), box("cloth_top", [-12, 24, 3.4], [12, 25, 17.2], (t) => (Math.abs(t.x) > 10.4 ? gold(0.5) : tone(C.water, 0.48))),
    box("plinth", [-13, 6, -14], [13, 20, 2], stones(0.56, 1274, 7, 13)), box("robe", [-9, 20, -12], [9, 50, -1], (t) => { const c = st(t); return wrap(t.x, 4) < 1 ? (c.map((v, i) => (i < 3 ? v * 0.86 : v)) as unknown as RGBA) : c; }), box("chest", [-7, 50, -11], [7, 60, -3], st), box("face", [-5, 61, -11], [5, 71, -3], (t) => (t.nz > 0.5 && Math.abs(t.y - 66) < 0.7 && Math.abs(Math.abs(t.x) - 2.4) < 1.1 ? tone(C.rock, 0.4) : st(t))), box("hair", [-6.4, 59, -13], [6.4, 73, -6], stones(0.6, 1275, 30, 40)),
    box("arm_l", [-16, 44, -8], [-7, 50, -3], st, [0, 0, -18]), box("arm_r", [7, 50, -8], [12, 74, -3], st, [0, 0, -14]), box("coin", [8, 72, -6], [22, 86, -3.4], (t) => { const r = Math.hypot(t.x - 15, t.y - 79); return r > 7 ? gold(0.3) : r > 5.4 ? gold(0.95) : gold(0.68); }),
    ...[-22, -17, 18, 23].map((x, i) => box(`candle${i}`, [x - 1.5, 24, 6 + (i % 2) * 4], [x + 1.5, 30 + (i % 3) * 2, 9 + (i % 2) * 4], (t) => (t.fy > 0.8 ? [255, 220, 130, 255] : pale(0.86)))),
  ]);
}
/** 공고판. */
const notice = (): ModelDef => model("notice", [
  ...[-24, 24].map((x) => leg(`p${x}`, x, 0, 58, 2.4)), box("board", [-26, 20, -1.6], [26, 50, 1.6], boards(C.wood, 0.42, 1281, 7, false)),
  ...[-1, 1].map((q) => box(`roof${q}`, [-31, 56, q * 5 - 7], [31, 59, q * 5 + 7], (t) => shingle(1282, C.bark, 0.56)({ ...t, fz: t.fz * 0.1 }), [q * 26, 0, 0])),
  ...[[-17, 40, 0.1], [-5, 34, -0.08], [6, 42, 0.05], [17, 36, -0.12], [-15, 27, 0]].map(([x, y, r], i) => box(`p${i}`, [x - 4.6, y - 5.4, 1.6], [x + 4.6, y + 5.4, 2.2], (t) => (Math.hypot(t.x - x, t.y - y - 4) < 1 ? tone(C.rug, 0.8) : wrap(t.y, 2) < 0.8 && Math.abs(t.x - x) < 3.2 && t.y < y + 2 ? tone(C.wood, 0.5) : pale(0.84 - (i % 3) * 0.05)), [0, 0, r * 57])),
]);
/** 노점: 줄무늬 천막 아래의 좌판. */
function stall(k: number): ModelDef {
  const a = [C.rug, C.moss][k], stripe: Paint = (t) => (wrap(t.x, 14) < 7 ? tone(a, 0.6) : pale(0.8));
  return model(`stall-${k}`, [
    ...[[-34, -16], [34, -16], [-34, 18], [34, 18]].map(([x, z], i) => leg(`p${i}`, x, z, i < 2 ? 66 : 52, 2)), box("awn", [-39, 58, -21], [39, 60.4, 25], stripe, [18, 0, 0]), box("fringe", [-39, 46, 22], [39, 52.4, 23.6], (t) => (t.y < 47.6 + 1.6 * Math.sin(t.x * 0.45) ? tone(a, 0.4) : stripe(t))),
    box("table", [-34, 20, -8], [34, 23, 16], boards(C.wood, 0.54, 1291, 8, false)), box("front", [-33, -SINK, 12], [33, 20, 14], boards(C.wood, 0.4, 1292, 7)),
    ...[-24, 0, 23].map((x, i) => box(`bin${i}`, [x - 9, 23, -4], [x + 9, 28, 12], (t) => {
      if (t.ny < 0.5 || Math.abs(t.x - x) > 7.6 || Math.abs(t.z - 4) > 6.6) return tone(C.wood, 0.36);
      const n = rand(Math.floor((t.x + 60) / 3), Math.floor((t.z + 60) / 3), i + k * 7), c = [[C.autumn, C.gold, C.moss], [C.dirt, C.cloth, C.rug]][k][i], edge = wrap(t.x, 3) < 0.9 || wrap(t.z, 3) < 0.9;
      return tone(c, 0.5 + n * 0.24 - (edge ? 0.24 : 0));
    })),
  ]);
}
/** 광장의 종. */
const bell = (): ModelDef => model("bell", [
  box("step", [-26, -SINK, -13], [26, 5, 13], stones(0.54, 1301, 6, 14)), ...[-19, 19].map((x) => leg(`p${x}`, x, 0, 85, 3)), box("beam", [-25, 68, -3.4], [25, 74, 3.4], plain(C.wood, 0.42)),
  ...[-1, 1].map((q) => box(`roof${q}`, [-31, 80, q * 8 - 11], [31, 83, q * 8 + 11], (t) => shingle(1302, C.autumn, 0.36)({ ...t, fz: t.fz * 0.16 }), [q * 30, 0, 0])),
  box("yoke", [-6, 64, -2.4], [6, 68, 2.4], plain(C.iron, 0.4)), box("crown", [-7, 56, -7], [7, 64, 7], plain(C.gold, 0.5)), box("waist", [-9, 47, -9], [9, 56, 9], plain(C.gold, 0.6)), box("lip", [-11.4, 43, -11.4], [11.4, 47, 11.4], plain(C.gold, 0.74)), box("tongue", [-2, 38, -2], [2, 43, 2], plain(C.iron, 0.4)), box("rope", [-0.9, 17, -0.9], [0.9, 38, 0.9], plain(C.cloth, 0.6)), box("knot", [-1.8, 14, -1.8], [1.8, 18, 1.8], plain(C.cloth, 0.5)),
]);
/** 집의 문짝. 문틀은 벽에 있다. 열면 안쪽 벽에 붙는다. 원점은 벽 두께의 한가운데다. */
const housedoor = (name: string, w: number, shut: boolean): ModelDef => {
  const wood = boards(C.wood, 0.44, 1371, 6), leaf: Paint = (t) => (Math.abs(t.y - 11) < 1.6 || Math.abs(t.y - 41) < 1.6 ? tone(C.iron, 0.4) : wood(t)), pull = plain(C.gold, 0.56);
  return model(`${name}-${shut ? "shut" : "open"}`, shut
    ? [box("leaf", [-w + 0.4, 1, -1.8], [w - 0.4, DOOR - 1, 1.8], leaf), ...[-1, 1].map((q) => box(`pull${q}`, [w - 10, 23, q < 0 ? -3.4 : 1.8], [w - 6, 28, q < 0 ? -1.8 : 3.4], pull))]
    : [box("leaf", [-w - 5, 1, -T / 2 - w * 1.7], [-w - 1.4, DOOR - 1, -T / 2], leaf), box("pull", [-w - 1.4, 23, -T / 2 - w * 1.7 + 6], [-w + 0.2, 28, -T / 2 - w * 1.7 + 10], pull)]);
};
/** 노름판: 둥근 대신 네모난 탁자에 패와 동전. */
const dice = (): ModelDef => model("dice", [
  box("top", [-15, 19, -15], [15, 22, 15], (t) => (t.ny > 0.5 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 12 ? tone(C.moss, 0.44 + rand(Math.floor(t.x), Math.floor(t.z), 1311) * 0.08) : plain(C.wood, 0.42)(t))), leg("leg", 0, 0, 19, 4), box("foot", [-9, -SINK, -9], [9, 3, 9], plain(C.wood, 0.3)),
  ...[[-6, 4], [-2, -6], [7, 2]].map(([x, z], i) => box(`coin${i}`, [x - 2, 22, z - 2], [x + 2, 23 + i, z + 2], plain(C.gold, 0.7))), box("die", [2, 22, 6], [5, 25, 9], () => pale(0.92)),
]);

/** 뚜껑이 둥그스름한 궤. */
const chest = (): ModelDef => model("chest", [
  box("body", [-17, -SINK, -10], [17, 13, 10], boards(C.wood, 0.46, 1351, 6, false)), box("lid", [-17.6, 13, -10.6], [17.6, 19, 10.6], boards(C.wood, 0.56, 1352, 6, false)), box("crown", [-17.6, 19, -7], [17.6, 21.6, 7], boards(C.wood, 0.6, 1353, 6, false)),
  ...[-12, 12].map((x) => box(`band${x}`, [x - 1.8, -SINK, -11], [x + 1.8, 22.2, 11], plain(C.iron, 0.46))), box("lock", [-2.6, 9, 10], [2.6, 15.4, 12], plain(C.gold, 0.6)),
]);
/** 세워 둔 깃발: 붉은 망토의 것, 마을의 것. */
const flag = (k: number): ModelDef => model(`flag-${k}`, [
  box("pole", [-1.8, -SINK, -1.8], [1.8, 84, 1.8], plain(C.wood, 0.4)), box("arm", [-15, 78, -1.4], [15, 81, 1.4], plain(C.wood, 0.46)),
  box("cloth", [-13, 36 + k * 4, 1.4], [13, 79, 2.4], (t) => {
    const hem = 40 + k * 4 + (k ? Math.abs(t.x) * 0.3 : 3 * Math.sin(t.x * 0.7)), fold = noise2(t.x * 0.25, t.y * 0.03, 1361 + k) * 0.1, v = t.y - 60;
    if (t.y < hem) return tone(k ? C.water : C.rug, 0.24);
    if (k ? Math.hypot(t.x, v) < 7 && Math.hypot(t.x, v) > 4.6 : Math.abs(Math.abs(t.x) - (v + 9) * 0.42) < 1.7 && v > -9 && v < 9) return k ? gold(0.8) : tone(C.char, 0.3);
    return tone(k ? C.water : C.rug, (k ? 0.44 : 0.56) + fold - (Math.abs(t.x) > 11.4 ? 0.12 : 0));
  }),
]);
/** 골짜기를 건너는 다리의 돌기둥. 원점의 높이가 다리의 윗면이다. */
const stilt = (): ModelDef => model("stilt", [box("stem", [-15, -150, -36], [15, -20, 36], stones(0.46, 1321, 11, 20)), box("cap", [-20, -20, -42], [20, -11, 42], stones(0.58, 1322, 9, 22)), box("foot", [-20, -150, -42], [20, -112, 42], stones(0.36, 1323, 11, 22))]);
/** 저택 지하로 내려가는 뚜껑문. 쇠사슬이 감겨 있다. */
const hatch = (): ModelDef => model("hatch", [
  box("curb", [-34, -SINK, -26], [34, 9, 26], stones(0.5, 1331, 9, 17)), ...[-1, 1].map((q) => box(`leaf${q}`, [q < 0 ? -28 : 0.6, 9, -21], [q < 0 ? -0.6 : 28, 13, 21], boards(C.wood, 0.36, 1332 + q, 7))),
  ...[-13, 13].map((z) => box(`band${z}`, [-28, 12.4, z - 2], [28, 14, z + 2], plain(C.iron, 0.44))), box("chain", [-24, 14, -1.6], [24, 16.4, 1.6], (t) => tone(C.iron, wrap(t.x, 5) < 2.4 ? 0.8 : 0.4), [0, 27, 0]), box("chain2", [-24, 14.2, -1.6], [24, 16.8, 1.6], (t) => tone(C.iron, wrap(t.x, 5) < 2.4 ? 0.74 : 0.4), [0, -27, 0]), box("lock", [-5, 14, -5], [5, 20, 5], plain(C.gold, 0.5)),
]);
/** 저택 밑에서 물이 나오는 굴: 돌로 쌓은 아치와 쇠창살. */
const culvert = (): ModelDef => model("culvert", [box("face", [-74, -20, -14], [74, 86, 10], (t) => {
  const a = Math.abs(t.x), hole = Math.max(a - 40, t.y < 34 ? -9 : Math.hypot(a, t.y - 34) - 40), st = stones(0.5, 1341, 11, 19);
  if (t.nz > 0.5 && hole < 0) return hole < -4 && wrap(t.x + 2, 14) < 4 ? tone(C.iron, 0.42 + (wrap(t.x + 2, 14) < 1.4 ? 0.2 : 0)) : tone(C.char, hole < -4 ? 0.06 : 0.2);
  return t.nz > 0.5 && hole < 8 ? tone(C.rock, wrap(Math.atan2(t.y - 34, t.x) * 40, 13) < 1.4 ? 0.3 : 0.68) : st(t);
}), box("cope", [-80, 86, -18], [80, 95, 14], stones(0.62, 1342, 9, 26)), ...[-1, 1].map((q) => box(`wing${q}`, [q * 80 - 12, -20, -14], [q * 80 + 12, 100, 18], stones(0.46, 1343, 11, 16)))]);

export const town: ModelDef[] = [
  ...HOMES.flatMap(build), counter(0), counter(1), shelf(0), shelf(1), shelf(2), desk(), stool(), rack(), anvil(), forge(), ...[true, false].flatMap((q) => [housedoor("housedoor", WIDE / 2, q), housedoor("widedoor", 30, q)]), pew(), fortune(), notice(), stall(0), stall(1), bell(), dice(), stilt(), hatch(), culvert(), chest(), flag(0), flag(1),
];
