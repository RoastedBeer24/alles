// 물에 내려설 때의 작은 물보라와, 물속을 걸을 때 발목 둘레로 퍼지는 물둘레.

import { hex, Rng, type FxMeta, type Painter } from "pixelfx";

const FOAM = hex("#e4f4ea"), PALE = hex("#9fd4c4"), TEAL = hex("#4f9a92");

/** 수면에 누운 고리: 가로로 넓고 세로로 납작한 타원의 테두리. */
function ring(p: Painter, rx: number, c: number, a: number, gap: (x: number) => boolean): void {
  const ry = rx * 0.42;
  for (let i = 0; i < 64; i++) {
    const g = (i / 64) * Math.PI * 2, x = Math.round(Math.cos(g) * rx), y = Math.round(Math.sin(g) * ry);
    if (!gap(i)) p.blend(x, y, c, a);
  }
}

export const ripple = {
  meta: {
    name: "Wade ripple",
    desc: "A ring spreading on the water around a wading leg, breaking up as it thins.",
    size: [44, 20],
    origin: [22, 10],
    duration: 0.7,
    loop: false,
    fps: 30,
    options: { seed: 1 },
  } as FxMeta,
  draw(p: Painter, t: number, o: { seed: number }): void {
    const k = t / 0.7, R = new Rng(o.seed * 17 + 3), ph = Math.floor(R.next() * 8);
    ring(p, 4 + 12 * k, k < 0.35 ? FOAM : PALE, k < 0.5 ? 0.85 : 0.5, (i) => k > 0.3 && (i + ph) % 8 < (k > 0.65 ? 5 : 2));
    if (k > 0.25) ring(p, 2 + 9 * (k - 0.25), PALE, 0.5, (i) => (i + ph) % 6 < 3);
  },
};

export const splash = {
  meta: {
    name: "Small splash",
    desc: "Someone drops into shallow water: a short crown of droplets jumps up and falls back, and two rings spread on the surface.",
    size: [60, 48],
    origin: [30, 36],
    duration: 0.8,
    loop: false,
    fps: 30,
    options: { seed: 1 },
  } as FxMeta,
  draw(p: Painter, t: number, o: { seed: number }): void {
    const k = t / 0.8, R = new Rng(o.seed * 13 + 5);
    ring(p, 5 + 18 * k, k < 0.4 ? FOAM : PALE, k < 0.6 ? 0.9 : 0.5, (i) => k > 0.45 && i % 8 < 3);
    if (k > 0.2) ring(p, 3 + 13 * (k - 0.2), TEAL, 0.7, (i) => i % 5 < 2);
    // 튀어 오른 물방울: 포물선을 그리며 떨어진다
    for (let i = 0; i < 14; i++) {
      const vx = R.range(-34, 34), vy = R.range(52, 96), life = (2 * vy) / 260, big = R.chance(0.35);
      if (t > life) continue;
      const x = Math.round(vx * t), y = Math.round(-(vy * t - 130 * t * t));
      p.px(x, y, t < life * 0.6 ? FOAM : PALE);
      if (big) p.px(x, y - 1, FOAM);
    }
    // 내려선 자리의 흰 거품
    if (k < 0.3) for (let x = -5; x <= 5; x++) if ((x + 5) % 3 !== (k < 0.15 ? 9 : 1)) p.px(x, -Math.round((1 - Math.abs(x) / 6) * 3 * (1 - k * 2)), FOAM);
  },
};
