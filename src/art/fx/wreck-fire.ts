// 잔해에 붙은 불: 받침 없이 가로로 길게 타오르는 불길. 불탄 마차 위에 올린다.
// pixelfx의 모닥불에서 장작과 숯을 빼고, 불길을 한 줄로 늘어놓은 것이다. 불꽃, 연기, 불티의 그리는 법은
// pixelfx의 불 도구(node_modules/pixelfx/src/fx/fire/_lib.js)를 그대로 쓴다.
// (그 도구는 Sprite Fusion의 오픈소스 불 이펙트를 바탕으로 한다. MIT, Copyright (c) 2026 Hugo Duprez)

import { fit, hex, mix, Rng, WHITE, type FxMeta, type Painter } from "pixelfx";
import { BACK_LAYERS, BIG_LAYERS, drift, ember, firePuff, flameTongue, hotFirst, LAYERS, lick, looped, noiseFor, smokePuff } from "pixelfx/fx/fire/_lib";

export const meta: FxMeta = {
  name: "Wreck fire",
  desc: "A long low fire burning along the top of a wreck: a row of tongues, thick smoke leaning downwind, drifting embers.",
  size: [176, 168],
  origin: [78, 150],
  duration: 3,
  loop: true,
  fps: 30,
  options: {
    palette: ["#4a1712", "#8a1f17", "#c9281f", "#f2561d", "#ff8a2a", "#ffc23d", "#ffe26b", "#fff3a6", "#ffffff"],
    /** 불이 붙은 폭의 절반(픽셀). */
    reach: 30,
    height: 30,
    /** 연기의 양과 빛의 세기 (1이 기본). 여러 개를 겹쳐 놓을 때 줄인다. */
    smoke: 1,
    glow: 1,
    seed: 5,
  },
};

/** 크기를 바꾼 불. 그림판도 불의 크기에 맞춰 줄인다. */
export function sized(reach: number, height: number, smoke = 1, glow = 1): { meta: FxMeta; draw: typeof draw } {
  return { meta: { ...meta, size: [2 * reach + 116, height + 138], origin: [reach + 48, height + 120], options: { ...meta.options, reach, height, smoke, glow } }, draw };
}

interface Opts {
  palette: string[];
  reach: number;
  height: number;
  smoke?: number;
  glow?: number;
  seed: number;
}

const D = meta.duration, NL = noiseFor(D), SMOKE1 = hex("#2b2932");

// 불길: [x (reach에 대한 비율), 밑동의 높이, 키 (height에 대한 비율), 반폭, 뒷줄인가]
const TONGUES: [number, number, number, number, number][] = [
  // 뒷줄: 가늘고 붉다
  [-0.9, -2, 0.46, 2.4, 1],
  [-0.56, -3, 0.8, 2.8, 1],
  [-0.2, -3, 0.62, 2.6, 1],
  [0.16, -3, 0.94, 3.0, 1],
  [0.52, -3, 0.7, 2.8, 1],
  [0.88, -2, 0.5, 2.4, 1],
  // 앞줄: 굵고 밝다. 서로 겹쳐서 한 덩어리의 불이 된다.
  [-1, 1, 0.24, 2.0, 0],
  [-0.74, 0, 0.56, 3.4, 0],
  [-0.4, 0, 0.88, 4.2, 0],
  [-0.04, 1, 0.6, 3.6, 0],
  [0.3, 0, 1, 4.6, 0],
  [0.66, 0, 0.66, 3.8, 0],
  [1, 2, 0.28, 2.2, 0],
];

export function draw(p: Painter, t: number, o: Opts): void {
  const F = fit(o.palette, 9), H = hotFirst(F), S = o.seed, R = new Rng(S), HC = o.height, RX = o.reach;
  // 불이 좁으면 연기와 불티도 그만큼 준다
  const WIDE = RX / 30, SM = WIDE * (o.smoke ?? 1), GL = o.glow ?? 1;
  const N = (rate: number, seed = 0, off = 0) => NL(t, rate, seed, off);
  const fla = (tt: number) => 0.74 + 0.16 * NL(tt, 7.3, S + 1) + 0.1 * NL(tt, 19, S + 2), fl = fla(t);
  const GLOW = mix(mix(H[3], H[4], 0.5), WHITE, 0.25), SMOKE = mix(SMOKE1, H[6], 0.12);
  const EMB = [H[1], H[2], H[4], H[6]];

  const T = TONGUES.map(([fx, y, h, w, back], i) => ({ dx: fx * RX + R.range(-1.5, 1.5), y, h: 3 + HC * h * R.range(0.9, 1.1), w: w * R.range(0.9, 1.1), back, env: h, n: (S * 7 + i) * 13 }));
  // 바람이 오른쪽으로 분다
  const lean = (tt: number) => 0.16 + NL(tt, 0.67, S + 90) * 0.1;
  const height = (i: number, tt: number) => {
    const { h, n } = T[i], leap = Math.max(0, NL(tt, 2.6, n + 70) - 0.55) * 1.4;
    return (h + 0.25 * h * NL(tt, 3.3, n) + h * leap) * (0.9 + 0.1 * fla(tt));
  };
  const sweep = (i: number, tt: number, h: number) => NL(tt, 2.2, T[i].n + 40) * (1 + h * 0.08) + lean(tt) * h * 0.9;
  const tip = (i: number, tt: number): [number, number, number] => {
    const h = height(i, tt);
    return [T[i].dx + sweep(i, tt, h) * 0.85, T[i].y - h * 0.88 + 3, h];
  };
  const tongueAt = (i: number) => {
    const { dx, y, w, n, back } = T[i], h = height(i, t);
    flameTongue(p, dx, y, h, w, sweep(i, t, h), N, n, H, back ? BACK_LAYERS : w > 3 ? BIG_LAYERS : LAYERS, 0.5, 1.1 + h * 0.04);
  };

  // 연기: 굵고 어둡게, 바람을 타고 오른쪽 위로 길게 눕는다
  looped(t, D, Math.round(70 * SM), S + 300, (r: Rng) => ({ x: r.range(-RX, RX), y: -HC * 0.6 - r.range(0, 8), vx: r.range(6, 16), vy: -r.range(14, 24), life: r.range(2.2, 3), s: r.range(3, 5.2) }), (q: any, age: number) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 14, -22, 1.0, 0.9);
    smokePuff(p, x + NL(t - age, 0.8, S + 60) * (2 + 3 * age), y, 1 - age / q.life, q.s * (1 + age * 0.25), SMOKE, true);
  });
  // 불길 끝에서 떨어져 나온 불덩이: 위에서 타 없어지고, 일부는 연기가 된다
  const puffs: number[][] = [];
  looped(t, D, T.length * 20, S + 200, (r: Rng, j: number) => {
    const i = j % T.length, fire = r.range(0.14, 0.3), smokes = r.chance(0.5);
    return { i, fire, smokes, sl: r.range(0.8, 1.4), ox: r.range(-1, 1), oy: r.range(0, 4), vx: r.range(-2, 6), vy: -r.range(15, 30), s: r.range(0.8, 1.6) * (0.8 + 0.6 * T[i].env), f: r.next(), life: fire + (smokes ? 1.4 : 0) };
  }, (q: any, age: number) => {
    const [tx, ty] = tip(q.i, t - age);
    const [x, y, vx, vy] = drift(tx + q.ox, ty + q.oy, q.vx, q.vy, Math.min(age, q.fire), 0, -95, 5, 3.2);
    if (age < q.fire) return puffs.push([x, y, 1 - age / q.fire, q.s, q.f]);
    if (age - q.fire > q.sl) return;
    const [sx, sy] = drift(x, y, vx * 0.6 + 4, vy * 0.6 - 6, age - q.fire, 4, -16, 1.6, 1.2);
    smokePuff(p, sx, sy, 1 - (age - q.fire) / q.sl, q.s * 0.8, 0);
  });

  for (let i = 0; i < T.length; i++) if (T[i].back) tongueAt(i);
  // 밑동: 불길 사이를 메우는 이글거리는 띠
  p.shade(-RX - 2, -5, RX + 2, 3, (x, y) => {
    const k = 1 - Math.abs(x) / (RX + 2), n = NL(t, 5, Math.floor(x / 2) + S * 3);
    if (y < -1 - (2 + n * 2.5) * k || y > 1 + k) return 0;
    return n > 0.35 ? H[1] : n > -0.1 ? H[2] : n > -0.5 ? H[3] : H[4];
  });
  // 타는 나무에서 올라오는 작은 불꽃들
  looped(t, D, Math.round(120 * WIDE), S + 210, (r: Rng) => ({ x: r.range(-RX, RX), y: -r.range(-1, 5), vx: r.range(-3, 7), vy: -r.range(20, 40), life: r.range(0.16, 0.3), s: r.range(1, 1.8), f: r.next() }), (q: any, age: number) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, -95, 5, 3.2);
    firePuff(p, x, y, 1 - age / q.life, q.s, q.f, H);
  });
  for (let i = 0; i < T.length; i++) if (!T[i].back) tongueAt(i);
  looped(t, D, T.length * 10, S + 220, (r: Rng, j: number) => ({ i: j % T.length, vx: r.range(-1, 5), vy: -r.range(12, 22), s: r.range(0.9, 1.6) * (0.8 + 0.5 * T[j % T.length].env), life: 0.26 }), (q: any, age: number) => {
    const [tx, ty] = tip(q.i, t - age);
    lick(p, tx + q.vx * age, ty - 2 + q.vy * age, 1 - age / q.life, q.s, H);
  });
  for (const [x, y, k, s, f] of puffs) firePuff(p, x, y, k, s, f, H);

  // 불티: 열기를 타고 올라 바람에 흩어진다
  looped(t, D, Math.round(54 * WIDE), S + 500, (r: Rng) => ({ x: r.range(-RX, RX), y: -r.range(4, 16), vx: r.range(-6, 24), vy: -r.range(25, 60), life: r.range(1.1, 2.5), s: r.chance(0.15) ? 2 : r.range(1, 1.6), a: r.range(0, 6.3), b: r.range(0, 6.3) }), (q: any, age: number) => {
    const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 3, -30, 1.6, 1.6);
    ember(p, x + 7 * (Math.sin(age * 2.3 + q.a) - Math.sin(q.a)), y + 2 * (Math.sin(age * 3 + q.b) - Math.sin(q.b)), 1 - age / q.life, q.s, EMB, age * 40 + q.a);
  });

  // 빛: 불 전체를 감싸는 따뜻한 빛과 불길마다의 뜨거운 속
  const br = 0.92 + 0.08 * N(0.67, S + 3);
  p.glow(0, -8, (RX + 44) * br * (0.9 + 0.1 * fl), GLOW, 0.26 * fl * GL);
  for (const [fx, y, k] of [[-0.6, -14, 0.8], [-0.1, -19, 1], [0.6, -15, 0.85]]) {
    p.glow(fx * RX, y, 40 * br, GLOW, 0.26 * k * fl * GL);
    p.glow(fx * RX, y + 11, 13, H[2], 0.16 * k * fl * GL);
  }
}
