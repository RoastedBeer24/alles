// 물살. 물이 들어오는 곳과 나가는 곳만 맵에 적어 두면, 바닥의 깊이와 물가의 모양에서 어디로 얼마나 빠르게 흐를지를 풀어낸다.
// 좁은 목은 빠르고, 넓은 호수에 들면 느려지고, 물가와 돌 둘레는 더디다. 수면의 그림과 떠내려가는 것이 같은 값을 읽는다.

import { STEP } from "./field";
import { type GameMap, waterDepth } from "./map";

/** 물살의 격자. u와 v는 동쪽과 남쪽으로 1초에 가는 칸. */
export interface Stream {
  cols: number;
  rows: number;
  u: Float32Array;
  v: Float32Array;
}

const known = new WeakMap<object, Stream | null>();
/** 그 맵의 물살. 흐르는 물이 없으면 null. 처음 물을 때 한 번만 푼다. */
export function streamOf(m: GameMap): Stream | null {
  const had = known.get(m.base);
  if (had !== undefined) return had;
  const s = m.currents?.length && m.waterLevel !== null ? solve(m) : null;
  known.set(m.base, s);
  return s;
}

/** (x, z)의 물살. 물 밖이면 0이다. */
export function currentAt(m: GameMap, x: number, z: number): [number, number] {
  const s = streamOf(m);
  if (!s) return [0, 0];
  const gx = Math.min(s.cols - 1.001, Math.max(0, x / STEP)), gz = Math.min(s.rows - 1.001, Math.max(0, z / STEP)), i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j, k = j * s.cols + i;
  const mix = (a: Float32Array) => (a[k] * (1 - fx) + a[k + 1] * fx) * (1 - fz) + (a[k + s.cols] * (1 - fx) + a[k + s.cols + 1] * fx) * fz;
  return [mix(s.u), mix(s.v)];
}

/** 물길의 목에서 가장 빠른 데가 적어 둔 빠르기(pace)의 이만큼이다. */
const PEAK = 1.35;

/**
 * 수면의 기울기를 푼다: 들어오는 곳은 높고 나가는 곳은 낮으며, 깊을수록 잘 흐른다 (∇·(k∇h) = 0).
 * 흐르는 물이 드나들지 않는 웅덩이는 저절로 0이 된다.
 */
function solve(m: GameMap): Stream {
  const cols = Math.round(m.w / STEP) + 1, rows = Math.round(m.h / STEP) + 1, N = cols * rows, u = new Float32Array(N), v = new Float32Array(N);
  const deep = new Float32Array(N);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) deep[j * cols + i] = Math.max(0, waterDepth(m, i * STEP, j * STEP));
  // 물에 잠긴 돌은 물살을 가른다
  for (const p of m.props) {
    if (p.kind !== "rock" || !p.solid) continue;
    const i = Math.round(p.x / STEP), j = Math.round(p.z / STEP);
    if (i > 0 && j > 0 && i < cols - 1 && j < rows - 1) deep[j * cols + i] *= 0.3;
  }
  const wet = (k: number) => deep[k] > 0.02;
  for (const c of m.currents!) {
    const from = pool(c.from), to = pool(c.to);
    if (from < 0 || to < 0) continue;
    // 들어오는 곳에서 물이 이어진 데만 센다
    const id = new Int32Array(N).fill(-1), cell: number[] = [from];
    id[from] = 0;
    for (let q = 0; q < cell.length; q++) {
      const k = cell[q], i = k % cols;
      for (const n of [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, k - cols, k + cols]) if (n >= 0 && n < N && id[n] < 0 && wet(n)) (id[n] = cell.length), cell.push(n);
    }
    if (id[to] < 0) continue;
    const n = cell.length, h = gradient(cell, id, near(from), near(to));
    const speed: number[] = [], du = new Float64Array(n), dv = new Float64Array(n);
    for (let q = 0; q < n; q++) {
      const k = cell[q], side = (a: number, b: number) => {
        const l = a >= 0 && a < N ? id[a] : -1, r = b >= 0 && b < N ? id[b] : -1, me = h[q];
        return ((l >= 0 ? h[l] : me) - (r >= 0 ? h[r] : me)) / (l >= 0 && r >= 0 ? 2 : 1);
      };
      du[q] = side(k % cols ? k - 1 : -1, k % cols < cols - 1 ? k + 1 : -1) * deep[k];
      dv[q] = side(k - cols, k + cols) * deep[k];
      speed.push(Math.hypot(du[q], dv[q]));
    }
    // 목의 빠르기를 pace에 맞춘다. 호수가 넓어도 흔들리지 않게, 물이 나가는 곳 둘레에서 잰다
    const tx = to % cols, tz = Math.floor(to / cols), around = speed.filter((_, q) => Math.hypot((cell[q] % cols) - tx, Math.floor(cell[q] / cols) - tz) < 40 / STEP).sort((a, b) => a - b);
    const top = around[Math.floor(around.length * 0.9)] || 1, k = (c.pace * PEAK) / top, most = c.pace * 2;
    for (let q = 0; q < n; q++) {
      const s = speed[q] * k, g = s > most ? (most / s) * k : k;
      u[cell[q]] += du[q] * g;
      v[cell[q]] += dv[q] * g;
    }
  }
  return { cols, rows, u, v };

  /** 적어 둔 자리에서 가장 가까운, 물이 있는 격자점. */
  function pool([x, z]: [number, number]): number {
    const ci = Math.min(cols - 1, Math.max(0, Math.round(x / STEP))), cj = Math.min(rows - 1, Math.max(0, Math.round(z / STEP))), R = 16;
    let best = 1e9, at = -1;
    for (let j = Math.max(0, cj - R); j <= Math.min(rows - 1, cj + R); j++)
      for (let i = Math.max(0, ci - R); i <= Math.min(cols - 1, ci + R); i++) {
        const d = (i - ci) ** 2 + (j - cj) ** 2;
        if (d < best && wet(j * cols + i)) (best = d), (at = j * cols + i);
      }
    return at;
  }
  function near(k: number): (q: number) => boolean {
    const i0 = k % cols, j0 = Math.floor(k / cols), R = 2.5 / STEP;
    return (q) => Math.hypot((q % cols) - i0, Math.floor(q / cols) - j0) <= R;
  }
  /** 켤레 기울기법. 들어오는 곳을 1, 나가는 곳을 0으로 못박는다. */
  function gradient(cell: number[], id: Int32Array, high: (k: number) => boolean, low: (k: number) => boolean): Float64Array {
    const n = cell.length, x = new Float64Array(n), r = new Float64Array(n), p = new Float64Array(n), Ap = new Float64Array(n), inv = new Float64Array(n), pin = new Uint8Array(n);
    const link = new Int32Array(n * 4).fill(-1), k4 = new Float64Array(n * 4), diag = new Float64Array(n);
    for (let q = 0; q < n; q++) {
      const k = cell[q], i = k % cols;
      if (high(k)) (pin[q] = 1), (x[q] = 1);
      else if (low(k)) pin[q] = 1;
      else x[q] = 0.5;
      [i > 0 ? k - 1 : -1, i < cols - 1 ? k + 1 : -1, k - cols, k + cols].forEach((o, s) => {
        const b = o >= 0 && o < N ? id[o] : -1;
        if (b < 0) return;
        const g = (deep[k] ** 2 + deep[o] ** 2) / 2;
        link[q * 4 + s] = b;
        k4[q * 4 + s] = g;
        diag[q] += g;
      });
      inv[q] = pin[q] || !diag[q] ? 0 : 1 / diag[q];
    }
    const mul = (a: Float64Array, out: Float64Array) => {
      for (let q = 0; q < n; q++) {
        if (pin[q]) { out[q] = 0; continue; }
        let s = diag[q] * a[q];
        for (let e = q * 4; e < q * 4 + 4; e++) if (link[e] >= 0) s -= k4[e] * a[link[e]];
        out[q] = s;
      }
    };
    // 앞뒤로 한 번씩 훑어 다듬는다 (SSOR). 넓은 호수에서도 몇십 번이면 풀린다
    const OMEGA = 1.7, z = new Float64Array(n);
    const smooth = (a: Float64Array) => {
      for (let q = 0; q < n; q++) {
        let s = a[q];
        for (let e = q * 4; e < q * 4 + 4; e++) if (link[e] >= 0 && link[e] < q) s += k4[e] * z[link[e]];
        z[q] = s * inv[q] * OMEGA;
      }
      for (let q = n - 1; q >= 0; q--) {
        let s = 0;
        for (let e = q * 4; e < q * 4 + 4; e++) if (link[e] > q) s += k4[e] * z[link[e]];
        z[q] += s * inv[q] * OMEGA;
      }
    };
    mul(x, Ap);
    let rz = 0;
    for (let q = 0; q < n; q++) r[q] = -Ap[q];
    smooth(r);
    for (let q = 0; q < n; q++) (p[q] = z[q]), (rz += r[q] * z[q]);
    const stop = rz * 1e-8;
    for (let it = 0; it < 900 && rz > stop; it++) {
      mul(p, Ap);
      let pAp = 0;
      for (let q = 0; q < n; q++) pAp += p[q] * Ap[q];
      if (!(pAp > 0)) break;
      const a = rz / pAp;
      for (let q = 0; q < n; q++) {
        x[q] += a * p[q];
        r[q] -= a * Ap[q];
      }
      smooth(r);
      let next = 0;
      for (let q = 0; q < n; q++) next += r[q] * z[q];
      const b = next / rz;
      rz = next;
      for (let q = 0; q < n; q++) p[q] = z[q] + b * p[q];
    }
    return x;
  }
}
