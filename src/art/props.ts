// 납작한 그림으로 세우는 소품. 모두 코드로 그린다. (상자, 통, 통나무, 그루터기, 이정표, 마차는 3D 모델이다: src/art/model/props.ts)
// 원점 (0, 0)은 소품이 바닥에 닿는 발밑 가운데이고 y는 위쪽이 음수다.
// 카메라가 비스듬히 내려다보므로 윗면이 살짝 보이는 3/4 시점으로 그린다.

import { at, clamp, hex, mix, noise2, rand, Rng, smooth, type Painter } from "pixelfx";
import { C } from "./palette";
import { blob, fill, INK, LIGHT, outline, oval, paint, type Sprite } from "./pix";

const sprite = (w: number, h: number, ax: number, ay: number, draw: (p: Painter) => void, ink = INK): Sprite => ({
  pix: outline(paint(w, h, ax, ay, draw), ink),
  ax,
  ay,
});

// ---- 나무

/** 줄기: 아래가 굵고 위로 갈수록 가늘다. 왼쪽이 밝다. */
function trunk(p: Painter, h: number, w0: number, w1: number, seed: number, lean = 0): void {
  p.shade(-w0 - 4, -h, w0 + 4, 0, (x, y) => {
    const u = clamp(-y / h), cx = lean * u * u;
    // 뿌리 쪽이 벌어진다
    const hw = w1 + (w0 - w1) * Math.pow(1 - u, 1.6) + (u < 0.1 ? (0.1 - u) * 22 : 0);
    const nx = (x - cx) / hw;
    if (Math.abs(nx) > 1) return 0;
    const streak = noise2(x * 0.9 + seed, y * 0.16, seed) * 0.22;
    return at(C.bark, clamp(0.56 - nx * 0.34 + streak - (u < 0.06 ? 0.2 : 0)));
  });
}

/** 활엽수. autumn이면 단풍 든 나무. */
export function broadleaf(seed = 1, autumn = false): Sprite {
  const R = new Rng(seed * 977 + 3), ramp = autumn ? C.autumn : C.leaf;
  return sprite(76, 104, 38, 100, (p) => {
    const lean = R.range(-3, 3);
    trunk(p, 50, 5.2, 3, seed, lean);
    // 가지 두 개가 잎 속으로 올라간다
    p.beam(lean * 0.6, -40, lean - 11, -56, 2.2, C.bark[2]);
    p.beam(lean * 0.6, -42, lean + 10, -58, 2.2, C.bark[1]);
    // 잎 뭉치: 아래 오른쪽(그늘)부터 그리고 위 왼쪽(빛)을 나중에 덮는다
    const cx = lean, cy = -66, clumps: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 19; i++) {
      const a = R.range(0, Math.PI * 2), d = Math.sqrt(R.next());
      clumps.push({ x: cx + Math.cos(a) * d * 24, y: cy + Math.sin(a) * d * 19, r: R.range(7.5, 12.5) });
    }
    clumps.push({ x: cx - 4, y: cy - 6, r: 13 }, { x: cx + 6, y: cy + 2, r: 12 });
    clumps.sort((a, b) => b.y - b.x * 0.4 - (a.y - a.x * 0.4));
    clumps.forEach((c, i) => {
      const depth = i / (clumps.length - 1); // 0: 가장 뒤, 1: 가장 앞
      blob(p, c.x, c.y, c.r, c.r * 0.86, ramp, { seed: seed * 31 + i, rough: 0.42, bias: -0.34 + depth * 0.4, grain: 0.5 });
    });
  }, hex(autumn ? "#1a0e12" : "#0a1412"));
}

/** 침엽수. 층층이 쌓인 가지. */
export function pine(seed = 1): Sprite {
  const R = new Rng(seed * 613 + 11);
  const tiers = 6, H = 96 + R.int(-6, 6), W = 21 + R.int(-2, 2);
  return sprite(60, 118, 30, 114, (p) => {
    trunk(p, 22, 3.6, 2.6, seed + 40);
    const top = -H - 8, base = -12;
    const span = (base - top) / tiers;
    for (let k = tiers - 1; k >= 0; k--) {
      // k가 클수록 아래층. 아래부터 그려 위층이 덮게 한다.
      const yt = top + span * k * 0.92, yb = top + span * (k + 1) + 5, hw = W * (0.3 + (0.7 * (k + 1)) / tiers);
      const above = k > 0 ? top + span * k + 5 : -1e9;
      const off = R.int(0, 5), sway = R.range(-1.5, 1.5);
      p.shade(-hw - 3, yt, hw + 3, yb + 3, (x, y) => {
        const u = clamp((y - yt) / (yb - yt));
        // 가지 끝이 톱니처럼 늘어진다
        const tooth = ((Math.floor(x) + off) % 5 + 5) % 5;
        const droop = tooth === 0 ? 3 : tooth === 1 || tooth === 4 ? 1.5 : 0;
        const w = hw * Math.pow(u, 0.82) + 1 + noise2(y * 0.5, k * 9.1, seed) * 1.6;
        const xx = x - sway * u;
        if (Math.abs(xx) > w || y > yb + droop - 3 + noise2(x * 0.8, k, seed + 5) * 1.5) return 0;
        const nx = xx / (hw + 1);
        let l = 0.5 - nx * 0.42 - u * 0.2 + noise2(x * 0.75, y * 0.75, seed + k) * 0.16;
        // 위층이 드리우는 그늘
        l -= 0.42 * smooth(4.5, 0, y - above);
        // 층 아래쪽 끝은 밝은 잎끝
        if (y > yb - 2.5 && tooth !== 0) l += 0.14;
        return at(C.pine, clamp(l));
      });
    }
  }, hex("#071012"));
}

/** 덤불. */
export function bush(seed = 1, berries = false): Sprite {
  const R = new Rng(seed * 421 + 5);
  return sprite(40, 28, 20, 25, (p) => {
    const clumps: { x: number; y: number; r: number }[] = [];
    for (let i = 0; i < 7; i++) clumps.push({ x: R.range(-11, 11), y: R.range(-13, -5), r: R.range(5, 7.5) });
    clumps.sort((a, b) => b.y - b.x * 0.4 - (a.y - a.x * 0.4));
    clumps.forEach((c, i) => blob(p, c.x, c.y, c.r, c.r * 0.82, C.leaf, { seed: seed * 17 + i, rough: 0.45, bias: -0.3 + (i / 6) * 0.36, grain: 0.55 }));
    if (berries) for (let i = 0; i < 6; i++) p.px(R.range(-11, 11), R.range(-15, -5), hex(i % 2 ? "#c8384a" : "#e86a5a"));
  }, hex("#0a1412"));
}

/** 풀포기. kind 0: 풀, 1: 고사리, 2: 꽃. */
export function tuft(seed = 1, kind = 0): Sprite {
  const R = new Rng(seed * 131 + kind * 7 + 1);
  return sprite(18, 16, 9, 14, (p) => {
    const n = kind === 1 ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = (u - 0.5) * (kind === 1 ? 2.3 : 1.5) + R.range(-0.15, 0.15);
      const len = (kind === 1 ? 8 : 6.5) * (1 - Math.abs(u - 0.5) * 0.7) + R.range(-1, 1.5);
      const x1 = Math.sin(a) * len, y1 = -Math.cos(a) * len * 0.95;
      const tone = 0.42 + (0.5 - u) * 0.3;
      p.line(R.range(-1.5, 1.5), 0, x1, y1, (t: number) => at(C.grass, clamp(tone + t * 0.38)));
      if (kind === 1) for (let s = 0.35; s < 1; s += 0.22) {
        const bx = x1 * s, by = y1 * s;
        p.px(bx + 1, by, at(C.grass, clamp(tone + 0.2)));
        p.px(bx - 1, by + 0.6, at(C.grass, clamp(tone)));
      }
    }
    if (kind === 2) for (let i = 0; i < 3; i++) {
      const x = R.range(-5, 5), y = R.range(-10, -5);
      p.px(x, y, C.flower[3]);
      p.px(x - 1, y, C.flower[2]); p.px(x + 1, y, C.flower[1]); p.px(x, y - 1, C.flower[2]); p.px(x, y + 1, C.flower[1]);
    }
  }, hex("#0c1814"));
}

/** 물가의 부들과 갈대. 길고 곧은 잎 사이로 갈색 이삭이 선다. */
export function reed(seed = 1): Sprite {
  const R = new Rng(seed * 211 + 5);
  return sprite(20, 28, 10, 26, (p) => {
    const n = 6 + (seed % 3);
    for (let i = 0; i < n; i++) {
      const x0 = R.range(-5, 5), lean = R.range(-0.28, 0.28), len = R.range(11, 20), tone = R.range(0.3, 0.55);
      const x1 = x0 + Math.sin(lean) * len, y1 = -Math.cos(lean) * len;
      p.line(x0, 0, x1, y1, (t: number) => at(C.moss, clamp(tone + t * 0.4)));
      // 셋 중 하나는 이삭을 달았다
      if (i % 3 === 0) {
        p.line(x1, y1, x1 + Math.sin(lean) * 4, y1 - 4, at(C.bark, 0.62));
        p.px(x1 + Math.sin(lean) * 5, y1 - 5, at(C.bark, 0.8));
      }
    }
  }, hex("#0c1814"));
}

// ---- 돌

/** 각진 바위. size는 대략의 너비(px). mossy면 윗면에 이끼. */
export function rock(seed = 1, size = 26, mossy = false): Sprite {
  const R = new Rng(seed * 733 + 2);
  const rx = size / 2, ry = size * 0.34, w = size + 8, h = Math.ceil(ry * 2 + 10);
  return sprite(w, h, w >> 1, h - 3, (p) => {
    const cy = -ry + 1, n = 9, pts: number[][] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + R.range(-0.2, 0.2), k = R.range(0.82, 1.08);
      // 아래는 평평하게 깎여 바닥에 앉는다
      pts.push([Math.cos(a) * rx * k, Math.min(0, cy + Math.sin(a) * ry * k * (Math.sin(a) > 0 ? 0.85 : 1.15))]);
    }
    // 능선 꼭짓점: 왼쪽 위로 치우친 점에서 가장자리로 면을 나눈다
    const ridge = [R.range(-rx * 0.35, -rx * 0.05), cy - ry * R.range(0.25, 0.5)];
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      const mx = (a[0] + b[0]) / 2 - ridge[0], my = (a[1] + b[1]) / 2 - ridge[1], m = Math.hypot(mx, my) || 1;
      const l = (mx / m) * LIGHT.x + (my / m) * LIGHT.y;
      const tone = clamp(0.48 + l * 0.4 + R.range(-0.05, 0.05));
      p.poly([ridge, a, b], (x: number, y: number) => at(C.rock, clamp(tone + noise2(x * 0.55, y * 0.55, seed) * 0.09)));
    }
    // 능선의 밝은 모서리와 갈라진 금
    const hi = pts[Math.floor(n * 0.62)], lo = pts[Math.floor(n * 0.12)];
    p.line(ridge[0], ridge[1], hi[0] * 0.92, hi[1] * 0.92 + 1, at(C.rock, 0.86), (u: number) => 1 - u * 0.5);
    p.line(ridge[0] + 1, ridge[1] + 1, lo[0] * 0.8, lo[1] * 0.8, C.rock[1], (u: number) => 0.85 - u * 0.4);
    if (mossy)
      p.shade(-rx, cy - ry - 2, rx, cy, (x, y) => {
        if (!p.get(x, y)) return 0;
        const k = noise2(x * 0.3 + seed, y * 0.45, seed + 3) + (cy - y) / ry - 0.35 - x / (rx * 3);
        return k > 0.25 ? at(C.moss, clamp(0.45 + k * 0.5 - x / (rx * 3))) : 0;
      });
  });
}

/** 그루터기. */
// ---- 습격 현장의 물건들

/** 자루. */
export function sack(seed = 1): Sprite {
  return sprite(22, 20, 11, 18, (p) => {
    blob(p, 0, -6, 8, 6.5, C.cloth, { seed, rough: 0.12, bias: 0.05, grain: 0.3 });
    blob(p, 1, -13, 3, 2.4, C.cloth, { seed: seed + 1, rough: 0.2, bias: 0.12 });
    p.line(-2, -11, 4, -11, at(C.bark, 0.7));
    p.line(-4, -4, -1, -8, at(C.cloth, 0.3), 0.7);
  });
}

/** 땅에 박힌 화살. */
export function arrow(seed = 1): Sprite {
  const lean = (rand(seed, 1) - 0.5) * 7;
  return sprite(14, 18, 7, 16, (p) => {
    p.line(0, 0, lean, -12, at(C.wood, 0.7));
    p.px(lean - 1, -12, hex("#b8b0a4")); p.px(lean + 1, -11, hex("#8e8a86")); p.px(lean - 1, -10, hex("#d8d0c0")); p.px(lean + 1, -13, hex("#b8b0a4"));
    p.px(lean, -13, hex("#d8d0c0"));
  });
}

/** 부러진 창과 떨어진 방패. */
export function debris(seed = 1): Sprite {
  return sprite(30, 16, 15, 14, (p) => {
    p.beam(-11, -2, 6, -5, 1.2, at(C.wood, 0.56));
    p.tri(6, -7, 12, -6, 7, -3, at(C.iron, 0.8));
    oval(p, -3, -3, 6, 2.6, (x, y) => at(C.wood, clamp(0.6 - x * 0.03 - y * 0.06)));
    p.ellipse(-3, -3, 2, 1, at(C.iron, 0.7));
    void seed;
  });
}

/** 색 섞기가 필요한 곳에서 쓰는 헬퍼. */
export const tint = (c: number, to: number, k: number) => mix(c, to, k);
