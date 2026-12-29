// 횃불의 불꽃. 받침 없이 불만 그린다: 자루는 3D 모델(torch)이다. pixelfx의 불 조리법을 그대로 쓴다.

import { fit, type FxMeta, type Painter } from "pixelfx";
import * as fire from "pixelfx/fx/fire/_lib";

const { burn, hotFirst, noiseFor } = fire as unknown as Record<"burn" | "hotFirst" | "noiseFor", (...a: unknown[]) => unknown>;

export const meta: FxMeta = {
  name: "Torch flame",
  desc: "Just the flame of a torch, sitting on whatever is drawn beneath it: licking tongues, thin smoke, a few embers.",
  size: [72, 96],
  origin: [36, 80],
  duration: 2,
  loop: true,
  fps: 30,
  options: { palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"], seed: 4 },
};
const D = meta.duration, NL = noiseFor(D);
/** 불길: 자리, 높이의 비율, 폭의 절반, 뒷줄인가. */
const TONGUES = [[-2.1, -1, 0.74, 2.2, 1], [2.3, -1, 0.7, 2.2, 1], [-3.8, 0.5, 0.42, 1.8, 0], [4, 0.5, 0.46, 1.8, 0], [0, 0, 1, 3.2, 0]];

export function draw(p: Painter, t: number, o: { palette: string[]; seed: number }): void {
  burn(p, t, TONGUES, { H: hotFirst(fit(o.palette, 9)), D, NL, S: o.seed, x: 0, y: 0, height: 21, lean: 0.12, spread: 4, puffs: 9, licks: 5, smoke: 5, smokeSize: 2, smokeLife: [1.1, 1.8], embers: 5, glowR: 34, glow: 0.8, wind: 1.5, mid: () => {} });
}
