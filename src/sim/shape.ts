// 물건이 부딪히는 모양: 기울 수 있는 상자들의 묶음. 3D 모델의 블록을 그대로 옮긴 것이다 (src/maps/solids.ts).
// 그 자리에서 물건이 얼마나 높은지를 재서, 옆면은 막고 윗면은 딛게 한다. 순수 계산이다.

export interface Box {
  /** 모양의 좌표를 상자의 좌표로 옮기는 행렬 (행 우선 3x3)과, 상자의 한가운데. */
  m: number[];
  c: number[];
  /** 반폭 셋. */
  h: number[];
}

export interface Shape {
  boxes: Box[];
  /** 원점에서 가장 먼 모서리까지의 가로 거리. */
  reach: number;
  /** 뛰어도 올라설 수 없다 (나무, 이정표, 마차). */
  tall?: boolean;
  /** 헤치고 지나가는 덤불. 막지도 받치지도 않고, 안에 있으면 걸음이 느려진다. */
  soft?: boolean;
  /** 잎처럼 무른 가장자리: 몸이 이만큼은 파고든다. */
  give?: number;
  /** 납작한 그림이다. 위에 선 몸은 그림보다 앞에 그려야 한다. */
  flat?: boolean;
  /** 상자가 많은 모양(집, 가시덤불)은 상자를 한 칸짜리 통에 나눠 담아, 그 자리에 걸린 것만 잰다. */
  bins?: Map<number, Box[]>;
}

/** 이보다 높이 떠 있는 부분은 머리 위로 지나간다 (나무의 수관). */
const OVERHEAD = 1.1;
/** 넘을 수 없는 것의 윗면. */
export const TALL = 1e9;

export function makeShape(boxes: Box[], opt: Omit<Shape, "boxes" | "reach"> = {}): Shape {
  let reach = 0;
  const low = boxes.filter(({ m, c, h }) => {
    // 행렬은 회전뿐이므로 뒤집은 것이 곧 역행렬이다
    const ext = [0, 1, 2].map((k) => Math.abs(m[k]) * h[0] + Math.abs(m[3 + k]) * h[1] + Math.abs(m[6 + k]) * h[2]);
    if (c[1] - ext[1] >= OVERHEAD) return false;
    for (let i = 0; i < 8; i++) {
      const p = [i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]];
      reach = Math.max(reach, Math.hypot(c[0] + m[0] * p[0] + m[3] * p[1] + m[6] * p[2], c[2] + m[2] * p[0] + m[5] * p[1] + m[8] * p[2]));
    }
    return true;
  });
  return { boxes: low, reach, ...(low.length > 12 && reach > 0.9 ? { bins: binned(low) } : {}), ...opt };
}
const binKey = (x: number, z: number) => (Math.floor(z) + 512) * 1024 + Math.floor(x) + 512;
function binned(boxes: Box[]): Map<number, Box[]> {
  const out = new Map<number, Box[]>();
  for (const b of boxes) {
    const { m, c, h } = b, ex = Math.abs(m[0]) * h[0] + Math.abs(m[3]) * h[1] + Math.abs(m[6]) * h[2] + 1e-6, ez = Math.abs(m[2]) * h[0] + Math.abs(m[5]) * h[1] + Math.abs(m[8]) * h[2] + 1e-6;
    for (let z = Math.floor(c[2] - ez); z <= Math.floor(c[2] + ez); z++)
      for (let x = Math.floor(c[0] - ex); x <= Math.floor(c[0] + ex); x++) {
        const k = binKey(x, z), l = out.get(k);
        if (l) l.push(b);
        else out.set(k, [b]);
      }
  }
  return out;
}

/** 똑바로 선 상자: 반폭 hx, hz와 윗면 높이. */
export const uprightBox = (hx: number, top: number, hz: number): Box => ({ m: [1, 0, 0, 0, 1, 0, 0, 0, 1], c: [0, (top - 0.1) / 2, 0], h: [hx, (top + 0.1) / 2, hz] });

const NONE: Box[] = [];
/** 모양의 (x, z)에서 위로 그은 선이 지나는 가장 높은 곳. 아무것도 없으면 -1e9. */
export function shapeTop(s: Shape, x: number, z: number): number {
  let top = -1e9;
  for (const { m, c, h } of s.bins ? (s.bins.get(binKey(x, z)) ?? NONE) : s.boxes) {
    const dx = x - c[0], dz = z - c[2];
    let lo = -1e9, hi = 1e9;
    for (let k = 0; k < 3 && lo <= hi; k++) {
      const o = m[k * 3] * dx + m[k * 3 + 2] * dz, d = m[k * 3 + 1];
      if (Math.abs(d) < 1e-7) {
        if (Math.abs(o) > h[k]) hi = -1e9 - 1;
        continue;
      }
      const a = (-h[k] - o) / d, b = (h[k] - o) / d;
      lo = Math.max(lo, Math.min(a, b));
      hi = Math.min(hi, Math.max(a, b));
    }
    if (lo <= hi && c[1] + lo < OVERHEAD && c[1] + hi > top) top = c[1] + hi;
  }
  return top;
}
