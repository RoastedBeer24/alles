// 전투의 숫자. D&D 5판의 값을 그대로 쓴다 (docs/design.md 8장).

import type { Kind } from "./types";

/** 공격 한 번의 흐름. 단위는 틱. */
export interface Blow {
  len: number;
  /** 닿는 순간. */
  hit: number;
  /** 다음 공격으로 이어 갈 수 있는 때. */
  chain: number;
  /** 맞은 쪽이 밀려나는 거리(칸)쯤. */
  push: number;
}
export interface Stat {
  name: string;
  foe: boolean;
  hp: number;
  ac: number;
  dex: number;
  /** 명중 보정. */
  hit: number;
  dice: [number, number];
  mod: number;
  reach: number;
  /** 휘두르는 폭의 절반 (라디안). */
  arc: number;
  ranged: boolean;
  /** 사람의 걸음을 1로 본 빠르기. */
  pace: number;
  xp: number;
  blows: Blow[];
}

export const STATS: Record<Kind, Stat> = {
  // 1레벨 파이터: 사슬 갑옷과 장검. 클래스를 고르게 되기 전까지의 주인공이다.
  player: {
    name: "주인공", foe: false, hp: 12, ac: 16, dex: 1, hit: 5, dice: [1, 8], mod: 3, reach: 1.4, arc: 1.15, ranged: false, pace: 1, xp: 0,
    blows: [{ len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 24, hit: 10, chain: 21, push: 0.8 }],
  },
  goblin: { name: "고블린", foe: true, hp: 7, ac: 15, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.2, arc: 0.8, ranged: false, pace: 0.92, xp: 50, blows: [{ len: 30, hit: 16, chain: 30, push: 0.3 }] },
  archer: { name: "고블린 궁수", foe: true, hp: 7, ac: 13, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 9, arc: 0, ranged: true, pace: 0.88, xp: 50, blows: [{ len: 36, hit: 26, chain: 36, push: 0.15 }] },
};

/** 스침: 방어도를 못 넘은 공격. 닿기는 했으므로 절반이 들어간다. */
export type Quality = "graze" | "hit" | "crit";
export function qualityOf(die: number, bonus: number, ac: number): Quality {
  return die === 20 ? "crit" : die + bonus >= ac ? "hit" : "graze";
}

/** D&D의 한 라운드. 보조 행동과 죽음 내성의 간격이다. */
export const ROUND_TICKS = 180;
/** 기습당한 쪽이 아무것도 못 하는 시간. */
export const SURPRISE_TICKS = 75;
/** 우선권에서 진 쪽이 머뭇거리는 시간. */
export const SLOW_START_TICKS = 32;
/** 고블린의 날쌘 탈출: 칼이 날아오면 뒤로 폴짝 물러난다. 한 라운드에 한 번, 이 확률로. */
export const HOP_CHANCE = 0.4;
export const POTIONS = 2;
/** 이만큼(10피트) 떨어질 때마다 1d6. */
export const FALL_UNIT = 2;
