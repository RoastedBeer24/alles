// 맵을 그리는 선과 그 선까지의 거리. 길, 물길, 절벽선을 모두 점 몇 개를 잇는 부드러운 곡선으로 정한다.

import type { Box } from "../sim/field";

export type Pt = [number, number];

/** 점들을 부드럽게 잇는 곡선(캣멀-롬)을 촘촘한 꺾은선으로 바꾼다. closed면 끝을 처음과 잇는다. */
export function curve(pts: Pt[], closed = false, per = 10): Pt[] {
  const n = pts.length, out: Pt[] = [];
  const P = (i: number) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = P(i - 1), b = P(i), c = P(i + 1), d = P(i + 2);
    for (let k = 0; k < per; k++) {
      const t = k / per, t2 = t * t, t3 = t2 * t;
      out.push([
        0.5 * (2 * b[0] + (c[0] - a[0]) * t + (2 * a[0] - 5 * b[0] + 4 * c[0] - d[0]) * t2 + (3 * b[0] - a[0] - 3 * c[0] + d[0]) * t3),
        0.5 * (2 * b[1] + (c[1] - a[1]) * t + (2 * a[1] - 5 * b[1] + 4 * c[1] - d[1]) * t2 + (3 * b[1] - a[1] - 3 * c[1] + d[1]) * t3),
      ]);
    }
  }
  out.push(closed ? out[0] : pts[n - 1]);
  return out;
}

export interface Near {
  /** 선까지의 거리. */
  d: number;
  /** 선의 어느 쪽인가: 선을 따라 걸을 때 왼쪽(동쪽으로 가는 선이면 북쪽)이 +1. */
  side: number;
  /** 가장 가까운 점까지 선을 따라 잰 길이. */
  along: number;
}

/** 선마다 한 번만 셈해 두는 것. */
interface Index {
  /** i번째 점까지 선을 따라 잰 길이. */
  run: Float64Array;
  /** 토막마다 [시작 x, 시작 z, 뻗은 x, 뻗은 z, 길이의 제곱]. */
  seg: Float64Array;
  /** 찾는 거리마다: 물어본 칸 → 그 칸의 어디서든 가장 가까울 수 있는 토막들. 맵을 지을 때 이웃한 점을 줄지어 묻기 때문에 거의 늘 다시 쓴다. */
  near: Map<number, Map<number, Int32Array>>;
}
const BIN = 4, WIDE = 4096;
const indexes = new WeakMap<Pt[], Index>();

function indexOf(line: Pt[]): Index {
  const old = indexes.get(line);
  if (old) return old;
  const run = new Float64Array(line.length), seg = new Float64Array(line.length * 5);
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, len2 = dx * dx + dz * dz;
    run[i] = run[i - 1] + Math.sqrt(len2);
    seg.set([ax, az, dx, dz, len2], i * 5);
  }
  const made = { run, seg, near: new Map() };
  indexes.set(line, made);
  return made;
}

/** (i, j)칸의 어느 점에서든 가장 가까울 수 있는 토막들. 칸의 한가운데에서 잰 거리로, 될 리 없는 것만 뺀다. */
function pick(seg: Float64Array, i: number, j: number, far: number): Int32Array {
  const x = (i + 0.5) * BIN, z = (j + 0.5) * BIN, half = BIN * Math.SQRT1_2 + 1e-6, n = seg.length / 5, d = new Float64Array(n), out: number[] = [];
  let least = far;
  for (let k = 1; k < n; k++) {
    BEST.d2 = Infinity;
    closer(seg, k, x, z);
    d[k] = Math.sqrt(BEST.d2);
    if (d[k] + half < least) least = d[k] + half;
  }
  for (let k = 1; k < n; k++) if (d[k] - half <= least) out.push(k);
  return Int32Array.from(out);
}

export const lengthOf = (line: Pt[]) => indexOf(line).run[line.length - 1];

/** 꺾은선에서 가장 가까운 점을 찾는다. far를 주면 그보다 먼 선은 찾지 않고 d를 far로 둔다. */
export function nearest(line: Pt[], x: number, z: number, out: Near = { d: 0, side: 1, along: 0 }, far = Infinity): Near {
  const { run, near, seg } = indexOf(line), i = Math.floor(x / BIN), j = Math.floor(z / BIN);
  if (line.length > 12) {
    // far는 점마다 다를 수 있으므로 넉넉한 쪽으로 어림해 묶는다
    const wide = Math.ceil(far / 8) * 8;
    let bins = near.get(wide);
    if (!bins) near.set(wide, (bins = new Map()));
    const key = (j + 1024) * WIDE + i + 1024;
    let list = bins.get(key);
    if (!list) bins.set(key, (list = pick(seg, i, j, wide)));
    BEST.d2 = far * far;
    BEST.i = 0;
    for (let n = 0; n < list.length; n++) closer(seg, list[n], x, z);
  } else {
    BEST.d2 = far * far;
    BEST.i = 0;
    for (let n = 1; n < line.length; n++) closer(seg, n, x, z);
  }
  out.d = Math.sqrt(BEST.d2);
  out.side = 1;
  out.along = 0;
  if (BEST.i) {
    const o = BEST.i * 5, dx = seg[o + 2], dz = seg[o + 3];
    // z가 남쪽이므로, 가는 방향의 왼쪽은 외적이 음수인 쪽이다
    out.side = dx * (z - seg[o + 1]) - dz * (x - seg[o]) <= 0 ? 1 : -1;
    out.along = run[BEST.i - 1] + Math.sqrt(seg[o + 4]) * BEST.t;
  }
  return out;
}
const BEST = { d2: 0, i: 0, t: 0 };
function closer(seg: Float64Array, i: number, x: number, z: number): void {
  const o = i * 5, len2 = seg[o + 4];
  if (len2 <= 0) return;
  const rx = x - seg[o], rz = z - seg[o + 1], dx = seg[o + 2], dz = seg[o + 3];
  let t = (rx * dx + rz * dz) / len2;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = rx - dx * t, ez = rz - dz * t, d2 = ex * ex + ez * ez;
  if (d2 < BEST.d2) (BEST.d2 = d2), (BEST.i = i), (BEST.t = t);
}

/**
 * 열린 선의 양 끝 너머까지 매끄럽게 이어지는 부호 있는 거리. 끝을 지나면 끝점의 접선을 곧게 늘인 선까지의 거리를 잰다.
 * (끝점까지의 거리에 부호를 붙이면, 늘인 선을 넘는 순간 값이 +d에서 -d로 튄다.)
 * beyond는 끝을 지나친 길이. 선 안쪽이면 0이다.
 */
export function signedDist(line: Pt[], x: number, z: number): { f: number; along: number; beyond: number } {
  const n = nearest(line, x, z, TMP), last = line.length - 1;
  const total = lengthOf(line);
  const end = n.along <= 1e-6 ? 0 : n.along >= total - 1e-6 ? last : -1;
  if (end < 0) return { f: n.d * n.side, along: n.along, beyond: 0 };
  const a = line[end ? last - 1 : 0], b = line[end ? last : 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
  const rx = x - line[end][0], rz = z - line[end][1], s = rx * tx + rz * tz;
  return { f: -(tx * rz - tz * rx), along: n.along, beyond: Math.max(0, end ? s : -s) };
}

export const dist = (line: Pt[], x: number, z: number, far = Infinity) => nearest(line, x, z, TMP, far).d;

/** 점들을 감싸는 범위를 pad만큼 넓힌 것. */
export const boxOf = (pts: Pt[], pad = 0): Box => ({
  x0: Math.min(...pts.map((p) => p[0])) - pad,
  z0: Math.min(...pts.map((p) => p[1])) - pad,
  x1: Math.max(...pts.map((p) => p[0])) + pad,
  z1: Math.max(...pts.map((p) => p[1])) + pad,
});
const TMP: Near = { d: 0, side: 1, along: 0 };

/** 닫힌 선의 안쪽인가. 같은 z를 줄지어 물으므로, 그 줄이 선과 만나는 자리를 적어 두고 다시 쓴다. */
export function inside(loop: Pt[], x: number, z: number): boolean {
  let row = rows.get(loop);
  if (!row) rows.set(loop, (row = { z: NaN, xs: [] }));
  if (row.z !== z) {
    (row.z = z), (row.xs.length = 0);
    for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
      const [xi, zi] = loop[i], [xj, zj] = loop[j];
      if (zi > z !== zj > z) row.xs.push(((xj - xi) * (z - zi)) / (zj - zi) + xi);
    }
  }
  let c = false;
  for (const at of row.xs) if (x < at) c = !c;
  return c;
}
const rows = new WeakMap<Pt[], { z: number; xs: number[] }>();

/** 선의 길이를 따라 일정 간격으로 점을 찍는다. 각 점에서 선의 왼쪽을 가리키는 방향도 함께 준다. */
export function walk(line: Pt[], gap: number, fn: (x: number, z: number, nx: number, nz: number, i: number) => void): void {
  let next = gap / 2, run = 0, n = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, len = Math.hypot(dx, dz);
    while (len > 0 && next <= run + len) {
      const t = (next - run) / len;
      fn(ax + dx * t, az + dz * t, dz / len, -dx / len, n++);
      next += gap;
    }
    run += len;
  }
}

export const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
