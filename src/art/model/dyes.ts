// 갈아 칠하는 색. 주인공 모델은 자리(살, 머리카락, 옷…)마다 정해진 바탕 색띠로 칠해 두고, 알파에 어느 자리인지 표시를 남긴다.
// 게임은 그 표시와 색띠의 단계를 읽어, 고른 색 하나에서 뽑은 새 색띠로 바꾼다 (src/render/looks.ts).
// 색을 곱하는 것과 달리 어두운 쪽은 보라로, 밝은 쪽은 노랑으로 기우는 맛이 어느 색에서나 남는다.

import type { RGBA } from "./types";

const hex = (s: string): number[] => [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16));
type Step = { mul: [number, number, number] } | { up: number; to: string };
const step = (c: number[], s: Step): number[] => ("mul" in s ? c.map((v, k) => v * s.mul[k]) : c.map((v, k) => v + (hex(s.to)[k] - v) * s.up));
const SAME: Step = { mul: [1, 1, 1] };

/** 자리마다의 색띠: 고른 색이 어느 단계이고 나머지는 거기서 얼마나 어둡고 밝은가. */
const RULES = {
  skin: [{ mul: [0.57, 0.43, 0.53] }, { mul: [0.8, 0.63, 0.68] }, { mul: [0.94, 0.83, 0.83] }, SAME, { up: 0.5, to: "#fff6ec" }],
  hair: [{ mul: [0.4, 0.3, 0.52] }, { mul: [0.62, 0.5, 0.7] }, { mul: [0.83, 0.75, 0.86] }, SAME, { up: 0.26, to: "#ffd8a8" }, { up: 0.6, to: "#fff0dc" }],
  main: [{ mul: [0.42, 0.38, 0.55] }, { mul: [0.68, 0.63, 0.78] }, SAME, { up: 0.2, to: "#ffe8d0" }, { up: 0.45, to: "#fff4e4" }],
  scale: [{ mul: [0.4, 0.36, 0.55] }, { mul: [0.65, 0.63, 0.78] }, SAME, { up: 0.35, to: "#c8f4ff" }, { up: 0.68, to: "#e4fbff" }],
  horn: [{ mul: [0.27, 0.24, 0.34] }, { mul: [0.48, 0.43, 0.52] }, { mul: [0.73, 0.69, 0.75] }, SAME, { up: 0.55, to: "#fff4d8" }],
} satisfies Record<string, Step[]>;
export type Slot = "skin" | "hair" | "tips" | "main" | "accent" | "scale" | "horn";
export const SLOTS: Slot[] = ["skin", "hair", "tips", "main", "accent", "scale", "horn"];
const RULE: Record<Slot, Step[]> = { ...RULES, tips: RULES.hair, accent: RULES.main };
/** 첫 자리의 알파. 다음 자리는 하나씩 크다. 눈에는 보이지 않는 차이다. */
export const FIRST_TAG = 240;

/** 색 하나에서 그 자리의 색띠를 뽑는다. */
export const shades = (slot: Slot, color: string): RGBA[] => RULE[slot].map((s) => [...step(hex(color), s).map((v) => Math.round(Math.max(0, Math.min(255, v)))), 255] as RGBA);
/** 모델에 칠해 두는 바탕색. */
export const STOCK: Record<Slot, string> = { skin: "#fbdccb", hair: "#8a5232", tips: "#c98a44", main: "#3d6f92", accent: "#c04a34", scale: "#4478c0", horn: "#c3ac88" };
/** 표시가 붙은 바탕 색띠. */
export const DYED = Object.fromEntries(SLOTS.map((s, i) => [s, shades(s, STOCK[s]).map((c) => [c[0], c[1], c[2], FIRST_TAG + i] as RGBA)])) as Record<Slot, RGBA[]>;
