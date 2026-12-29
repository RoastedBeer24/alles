// 납작한 그림으로 세우는 소품. 모두 코드로 그린다. (상자, 통, 통나무, 마차, 나무, 덤불, 바위는 3D 모델이다: src/art/model/)
// 원점 (0, 0)은 소품이 바닥에 닿는 발밑 가운데이고 y는 위쪽이 음수다.
// 카메라가 비스듬히 내려다보므로 윗면이 살짝 보이는 3/4 시점으로 그린다.

import { at, clamp, hex, mix, rand, Rng, type Painter } from "pixelfx";
import { C } from "./palette";
import { blob, INK, outline, oval, paint, type Sprite } from "./pix";

const sprite = (w: number, h: number, ax: number, ay: number, draw: (p: Painter) => void, ink = INK): Sprite => ({
  pix: outline(paint(w, h, ax, ay, draw), ink),
  ax,
  ay,
});

// ---- 풀

/** 풀포기. kind 0: 풀, 1: 고사리, 2: 꽃. dead면 재를 맞아 말라 죽은 것이다. */
export function tuft(seed = 1, kind = 0, dead = false): Sprite {
  const R = new Rng(seed * 131 + kind * 7 + 1), blades = dead ? C.fade : C.grass;
  return sprite(18, 16, 9, 14, (p) => {
    const n = kind === 1 ? 5 : 7;
    for (let i = 0; i < n; i++) {
      const u = i / (n - 1), a = (u - 0.5) * (kind === 1 ? 2.3 : 1.5) + R.range(-0.15, 0.15);
      const len = (kind === 1 ? 8 : 6.5) * (1 - Math.abs(u - 0.5) * 0.7) + R.range(-1, 1.5);
      const x1 = Math.sin(a) * len, y1 = -Math.cos(a) * len * 0.95;
      const tone = 0.42 + (0.5 - u) * 0.3;
      p.line(R.range(-1.5, 1.5), 0, x1, y1, (t: number) => at(blades, clamp(tone + t * 0.38)));
      if (kind === 1) for (let s = 0.35; s < 1; s += 0.22) {
        const bx = x1 * s, by = y1 * s;
        p.px(bx + 1, by, at(blades, clamp(tone + 0.2)));
        p.px(bx - 1, by + 0.6, at(blades, clamp(tone)));
      }
    }
    if (kind === 2) for (let i = 0; i < 3; i++) {
      const x = R.range(-5, 5), y = R.range(-10, -5);
      p.px(x, y, C.flower[3]);
      p.px(x - 1, y, C.flower[2]); p.px(x + 1, y, C.flower[1]); p.px(x, y - 1, C.flower[2]); p.px(x, y + 1, C.flower[1]);
    }
  }, hex("#0c1814"));
}

/** 바싹 마른 풀포기. 끝이 바람에 눕는다. */
export function straw(seed = 1): Sprite {
  const R = new Rng(seed * 137 + 3);
  return sprite(22, 20, 10, 18, (p) => {
    for (let i = 0; i < 9; i++) {
      const u = i / 8, a = (u - 0.5) * 1.5 + 0.22 + R.range(-0.14, 0.14), len = 11 * (1 - Math.abs(u - 0.5) * 0.7) + R.range(-1.5, 2.5), x0 = R.range(-2, 2), tone = 0.4 + (0.5 - u) * 0.24;
      p.line(x0, 0, x0 + Math.sin(a) * len, -Math.cos(a) * len * 0.95, (t: number) => at(C.straw, clamp(tone + t * 0.44)));
      if (i % 3 === 1) p.px(x0 + Math.sin(a) * (len + 1), -Math.cos(a) * (len + 1), at(C.straw, 0.96));
    }
  }, hex("#1c140e"));
}
/** 히스 한 포기. */
export function heather(seed = 1): Sprite {
  const R = new Rng(seed * 149 + 5);
  return sprite(24, 17, 12, 15, (p) => {
    for (let i = 0; i < 12; i++) {
      const u = i / 11, a = (u - 0.5) * 2.1 + R.range(-0.1, 0.1), len = 8.5 * (1 - Math.abs(u - 0.5) * 0.5) + R.range(-1, 2), x1 = Math.sin(a) * len, y1 = -Math.cos(a) * len;
      p.line(R.range(-3, 3), 0, x1, y1, (t: number) => (t > 0.45 ? at(C.heath, clamp(0.5 + t * 0.34 - u * 0.12)) : at(C.moss, 0.36)));
      if (i % 2) p.px(x1, y1 - 1, at(C.heath, 0.95));
    }
  }, hex("#170f18"));
}
/** 타고 남은 그루. */
export function stubble(seed = 1): Sprite {
  const R = new Rng(seed * 151 + 7);
  return sprite(16, 10, 8, 8, (p) => {
    for (let i = 0; i < 6; i++) p.line(-5 + i * 2, 0, -5 + i * 2 + R.range(-1.6, 1.6), -R.range(2, 6), at(C.char, R.range(0.5, 1)));
  }, hex("#08070a"));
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
