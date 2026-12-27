// 맵을 그리는 선과 그 선까지의 거리. 길, 물길, 절벽선을 모두 점 몇 개를 잇는 부드러운 곡선으로 정한다.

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

/** 꺾은선에서 가장 가까운 점을 찾는다. */
export function nearest(line: Pt[], x: number, z: number, out: Near = { d: 0, side: 1, along: 0 }): Near {
  let best = Infinity, side = 1, along = 0, run = 0;
  for (let i = 1; i < line.length; i++) {
    const ax = line[i - 1][0], az = line[i - 1][1], dx = line[i][0] - ax, dz = line[i][1] - az, len2 = dx * dx + dz * dz;
    const len = Math.sqrt(len2);
    if (len2 > 0) {
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / len2));
      const ex = x - ax - dx * t, ez = z - az - dz * t, d2 = ex * ex + ez * ez;
      if (d2 < best) {
        best = d2;
        // z가 남쪽이므로, 가는 방향의 왼쪽은 외적이 음수인 쪽이다
        side = dx * (z - az) - dz * (x - ax) <= 0 ? 1 : -1;
        along = run + len * t;
      }
    }
    run += len;
  }
  out.d = Math.sqrt(best);
  out.side = side;
  out.along = along;
  return out;
}

export const dist = (line: Pt[], x: number, z: number) => nearest(line, x, z, TMP).d;
const TMP: Near = { d: 0, side: 1, along: 0 };

/** 닫힌 선의 안쪽인가. */
export function inside(loop: Pt[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, zi] = loop[i], [xj, zj] = loop[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c;
  }
  return c;
}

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
