// 앞으로 곧게 뻗는 빛. 해의 빛은 꽉 찬 줄기, 번개는 꺾이며 갈라지는 줄기다.
//
// 기준점은 빛이 나오는 손이고, 오른쪽으로 reach 픽셀만큼 뻗는다. 옆으로 누운 그림을 화면에서 돌려 쓴다.

import { fit, type FxMeta, type Painter } from "pixelfx";

interface O {
  palette: string[];
  seed: number;
  reach: number;
  bolt: boolean;
}

const D = 0.45;

export const meta: FxMeta = {
  name: "Straight beam",
  desc: "A straight shaft of sunlight or a jagged lightning bolt, fired to the right from the hand.",
  size: [310, 64],
  origin: [12, 32],
  duration: D,
  loop: false,
  fps: 30,
  options: { palette: ["#16265e", "#2a4ab8", "#4a86f0", "#7cc0ff", "#b4e4ff", "#e0f8ff", "#ffffff"], seed: 1, reach: 280, bolt: false },
};

/** 같은 값에는 같은 수. 0~1 */
const rnd = (n: number) => {
  const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

export function draw(p: Painter, t: number, o: O): void {
  const C = fit(o.palette, 7), n = C.length - 1, k = t / D, L = o.reach;
  // 순식간에 끝까지 닿고, 꼬리부터 가늘어지며 사라진다
  const head = L * Math.min(1, k / 0.16), thin = k < 0.45 ? 1 : Math.max(0, 1 - (k - 0.45) / 0.55);
  if (thin <= 0) return;
  if (o.bolt) {
    // 세 장마다 모양이 바뀐다
    const f = Math.floor(t * 20) + o.seed * 7;
    const run = (x0: number, y0: number, x1: number, amp: number, w: number, s: number, tilt: number) => {
      const STEP = 13;
      let x = x0, y = y0;
      for (let i = 0; x < x1; i++) {
        const nx = Math.min(x1, x + STEP), ny = y0 + tilt * (nx - x0) + (rnd(s + i * 3.7) - 0.5) * 2 * amp;
        const m = Math.ceil(Math.max(nx - x, Math.abs(ny - y)));
        for (let j = 0; j <= m; j++) {
          const cx = x + ((nx - x) * j) / m, cy = y + ((ny - y) * j) / m;
          for (let q = -Math.ceil(w); q <= Math.ceil(w); q++) {
            const e = Math.abs(q) / (w + 0.01);
            if (e <= 1) p.px(Math.round(cx), Math.round(cy + q), C[e < 0.35 ? n : e < 0.7 ? n - 2 : n - 4]);
          }
        }
        if (i % 2 === 0) p.glow(nx, ny, 16 * thin, C[n - 3], 0.32 * thin);
        x = nx;
        y = ny;
      }
    };
    run(0, 0, head, 7, 3.2 * thin, f * 11, 0);
    run(0, 0, head, 11, 0.9 * thin, f * 17 + 5, 0);
    for (let i = 0; i < 5; i++) {
      const x = L * (0.12 + 0.17 * i);
      if (x < head) run(x, 0, Math.min(L, x + 24 + 22 * rnd(f + i)), 4, 0.8 * thin, f * 23 + i * 31, (rnd(f * 3 + i) - 0.5) * 1.3);
    }
  } else {
    const W = 11 * thin;
    for (let x = 0; x <= head; x++) {
      const w = W * Math.min(1, (x + 5) / 16) * Math.min(1, (L - x + 6) / 22) * (1 + 0.1 * Math.sin(x * 0.21 - t * 60 + o.seed));
      for (let y = -Math.ceil(w); y <= Math.ceil(w); y++) {
        const e = Math.abs(y) / w;
        if (e > 1) continue;
        // 가장자리는 성기게 풀어 준다
        if (e > 0.82 && (x + y + Math.floor(t * 30)) & 1) continue;
        const ray = rnd(Math.floor(y) * 5.3 + Math.floor((x - t * 700) / 26) * 1.9) > 0.8 ? 1 : 0;
        p.px(x, y, C[Math.max(0, Math.min(n, (e < 0.2 ? n - 1 : e < 0.45 ? n - 2 : e < 0.72 ? n - 3 : n - 4) + ray))]);
      }
      if (x % 14 === 0) p.glow(x, 0, w * 1.8, C[n - 4], 0.2 * thin);
    }
  }
  // 손끝의 빛
  p.disc(0, 0, 8 * thin, C[n - 2], 1);
  p.disc(0, 0, 5 * thin, C[n], 1);
  p.glow(0, 0, 26, C[n - 3], 0.7 * thin);
}
