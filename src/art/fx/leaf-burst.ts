// 덤불을 헤칠 때 튀는 잎 몇 장.

import { hex, Rng, type FxMeta, type Painter } from "pixelfx";

export const meta: FxMeta = {
  name: "Leaf burst",
  desc: "A few leaves flicked out of a bush as someone pushes through: they pop up, tumble, and drop.",
  size: [56, 44],
  origin: [28, 32],
  duration: 0.8,
  loop: false,
  fps: 30,
  options: { seed: 1 },
};

const COLS = ["#5f9440", "#3f7434", "#86b350", "#a8c86a"].map((c) => hex(c));

export function draw(p: Painter, t: number, o: { seed: number }): void {
  const R = new Rng(o.seed * 17 + 3);
  for (let i = 0; i < 6; i++) {
    const vx = R.range(-26, 26), vy = R.range(26, 52), x0 = R.range(-9, 9), life = R.range(0.5, 0.8), ph = R.range(0, 6), col = COLS[Math.floor(R.next() * COLS.length)];
    if (t > life) continue;
    // 떠오르다 곧 느려져 팔랑이며 내려온다
    const x = Math.round(x0 + vx * t * (1 - t * 0.4) + Math.sin(t * 9 + ph) * 1.5), y = Math.round(-8 - vy * t + 62 * t * t), flat = Math.sin(t * 16 + ph) > 0;
    // 픽셀의 가운데(0.5)에 찍어야 칠해진다
    p.disc(x + 0.5, y + 0.5, 0.8, col, 1);
    p.disc(x + (flat ? 1.5 : 0.5), y + (flat ? 0.5 : 1.5), 0.8, col, 1);
  }
}
