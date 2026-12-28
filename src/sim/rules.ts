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
/** 눈. 거리(칸), 앞을 기준으로 좌우로 보이는 각도의 절반(라디안), 방향과 상관없이 알아채는 거리. 땅과 물건은 시야를 가린다. */
export interface Sight {
  range: number;
  half: number;
  near: number;
  /** 귀의 밝기. 소리가 들리는 거리에 곱한다. */
  ears?: number;
}
const deg = (d: number) => (d * Math.PI) / 180;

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
  sight: Sight;
  /** 뛰어들며 문다: 달려드는 거리(칸)와, 바닥에 깔리는 길의 폭(라디안의 절반). */
  leap?: { dist: number; lane: number };
  blows: Blow[];
}

export const STATS: Record<Kind, Stat> = {
  // 1레벨 파이터: 사슬 갑옷과 장검. 클래스를 고르게 되기 전까지의 주인공이다.
  player: {
    name: "주인공", foe: false, hp: 12, ac: 16, dex: 1, hit: 5, dice: [1, 8], mod: 3, reach: 1.4, arc: 1.15, ranged: false, pace: 1, xp: 0, sight: { range: 13, half: deg(80), near: 3 },
    blows: [{ len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 24, hit: 10, chain: 21, push: 0.8 }],
  },
  // 근접병은 가까운 데를 넓게, 궁수는 먼 데를 좁게 살핀다
  goblin: { name: "고블린", foe: true, hp: 7, ac: 15, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.2, arc: 0.8, ranged: false, pace: 0.92, xp: 50, sight: { range: 6.5, half: deg(70), near: 0.8 }, blows: [{ len: 30, hit: 16, chain: 30, push: 0.3 }] },
  archer: { name: "고블린 궁수", foe: true, hp: 7, ac: 13, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 9, arc: 0, ranged: true, pace: 0.88, xp: 50, sight: { range: 9.5, half: deg(42), near: 0.8 }, blows: [{ len: 36, hit: 26, chain: 36, push: 0.15 }] },
  // 늑대는 멀리 못 보는 대신 귀가 밝다. 빠르게 돌다가 뛰어들어 문다.
  wolf: { name: "늑대", foe: true, hp: 11, ac: 13, dex: 2, hit: 4, dice: [2, 4], mod: 2, reach: 0.85, arc: 1, ranged: false, pace: 1.3, xp: 50, sight: { range: 7, half: deg(65), near: 1.4, ears: 1.5 }, leap: { dist: 1.7, lane: 0.3 }, blows: [{ len: 30, hit: 17, chain: 30, push: 0.3 }] },
  // 우두머리는 두 번 잇달아 벤다. 둘째가 묵직하다.
  boss: { name: "고블린 우두머리", foe: true, hp: 21, ac: 17, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.35, arc: 0.85, ranged: false, pace: 0.9, xp: 200, sight: { range: 8, half: deg(75), near: 0.8 }, blows: [{ len: 28, hit: 17, chain: 23, push: 0.35 }, { len: 36, hit: 15, chain: 36, push: 0.7 }] },
};

/** 스침: 방어도를 못 넘은 공격. 닿기는 했으므로 절반이 들어간다. */
export type Quality = "graze" | "hit" | "crit";
export function qualityOf(die: number, bonus: number, ac: number, crit = 20): Quality {
  return die >= crit ? "crit" : die + bonus >= ac ? "hit" : "graze";
}

/** 닿는 순간 때린 쪽과 맞은 쪽이 함께 굳는 시간(틱). 묵직한 공격일수록 길다. */
export const stillOf = (q: Quality, heavy: boolean, kill: boolean): number => ({ graze: 1, hit: 3, crit: 5 })[q] + (heavy && q !== "graze" ? 1 : 0) + (kill ? 1 : 0);

/** D&D의 한 라운드. 보조 행동과 죽음 내성의 간격이다. */
export const ROUND_TICKS = 180;
/** 기습당한 쪽이 아무것도 못 하는 시간. */
export const SURPRISE_TICKS = 75;
/** 우선권에서 진 쪽이 머뭇거리는 시간. */
export const SLOW_START_TICKS = 32;
/** 고블린의 날쌘 탈출: 칼이 날아오면 뒤로 폴짝 물러난다. 한 라운드에 한 번, 이 확률로. */
export const HOP_CHANCE = 0.4;
/** 늑대의 무리 전술: 상대 곁에 다른 늑대나 제 편이 이 안에 있으면 유리함을 받는다. */
export const PACK_RANGE = 1.8;
/** 늑대에게 제대로 물리면 근력 내성을 굴린다. 못 넘으면 넘어져 이만큼(틱) 일어나지 못한다. 구르면 일찍 일어난다. */
export const TRIP = { dc: 11, save: 5, ticks: 34, rollAfter: 8 };
/** 우두머리의 방패막이: 이 안에 고블린이 있으면 끌어다 대신 맞힌다. 한 라운드에 한 번. */
export const SHIELD_RANGE = 1.4;
/** 우두머리가 쓰러지면 남은 졸개들이 얼어붙는 시간. */
export const ROUT_TICKS = 60;
/** 죽음 내성 주사위가 구르다 멈추기까지. 결과는 멈춘 다음에 적용된다. */
export const SAVE_ROLL_TICKS = 40;
/** 적이 한 틱에 몸을 돌리는 각도 (라디안): 평소, 그리고 공격을 겨누는 동안의 근접병과 궁수. */
export const TURN = { free: 0.2, melee: 0.06, ranged: 0.035 };
/** 상대가 구르기 시작하면 이만큼(틱) 눈으로 따라가지 못한다. */
export const LOSE_TRACK_TICKS = 20;
/** 한 번 본 적은 시야에서 벗어나도 이만큼은 보인다. 고개를 돌릴 때마다 깜빡이지 않는다. */
export const REMEMBER_TICKS = 24;
/**
 * 스태미나. 플레이어가 전투 상태에서만 쓴다. 모험 상태에서는 닳지 않고 빠르게 찬다.
 * roll: 구르기 한 번. run, regen: 1초에. blows: 공격 셋. rest: 쓰고 나서 차오르기 시작할 때까지의 틱.
 * again: 바닥난 뒤 다시 달릴 수 있는 양. 모자란 채로 휘두르면 1.5배 느리다.
 */
export const STAMINA = { max: 100, roll: 30, run: 12, blows: [6, 6, 12], rest: 18, regen: 35, calm: 90, again: 20 };
export const POTIONS = 2;
/** 이만큼(10피트) 떨어질 때마다 1d6. */
export const FALL_UNIT = 2;
