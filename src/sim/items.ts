// 장비와 전리품, 레벨. 화면과 무관한 숫자만 둔다 (docs/design.md 8장).

import type { Dice } from "./rng";
import { STATS } from "./rules";
import type { Kind } from "./types";

export type ItemId = "longsword" | "scimitar" | "greatsword" | "chain" | "splint" | "fang";
export type SlotName = "weapon" | "armor" | "charm";
export type Gear = Record<SlotName, ItemId | null>;

export interface Item {
  name: string;
  slot: SlotName;
  /** 한 줄 설명. 숫자는 화면이 알아서 붙인다. */
  note: string;
  weapon?: {
    dice: [number, number];
    reach: number;
    /** 휘두르는 빠르기. 1보다 크면 빠르다. */
    rate: number;
    /** 공격 한 번에 드는 스태미나에 곱한다. */
    tire: number;
    /** 손에 쥔 칼의 크기 (너비, 길이). */
    look: [number, number];
  };
  ac?: number;
  /** 구르기에 드는 스태미나를 줄인다. */
  rollEase?: number;
}

export const ITEMS: Record<ItemId, Item> = {
  longsword: { name: "장검", slot: "weapon", note: "손에 익은 무기. 치우침이 없다.", weapon: { dice: [1, 8], reach: 1.4, rate: 1, tire: 1, look: [1, 1] } },
  scimitar: { name: "고블린 곡도", slot: "weapon", note: "가볍고 빠르다. 대신 짧다.", weapon: { dice: [1, 6], reach: 1.25, rate: 1.3, tire: 0.75, look: [0.9, 0.78] } },
  greatsword: { name: "크래그모 대도", slot: "weapon", note: "우두머리의 칼. 느리지만 한 방이 무겁고 멀리 닿는다.", weapon: { dice: [2, 6], reach: 1.6, rate: 0.78, tire: 1.5, look: [1.5, 1.3] } },
  chain: { name: "사슬 갑옷", slot: "armor", note: "상단에서 받은 갑옷.", ac: 16 },
  splint: { name: "미늘판 갑옷", slot: "armor", note: "우두머리가 걸치고 있던 쇠 갑옷. 상단의 짐이었던 듯하다.", ac: 17 },
  fang: { name: "늑대 송곳니 목걸이", slot: "charm", note: "몸놀림이 가벼워진다.", rollEase: 8 },
};
export const START_GEAR: Gear = { weapon: "longsword", armor: "chain", charm: null };

/** 이 경험치에 닿으면 레벨이 오른다 (5판의 표). 1막의 상한은 5지만, 지금 규칙을 갖춘 것은 3까지다. */
export const LEVEL_XP = [0, 300, 900];
export const levelFor = (xp: number): number => LEVEL_XP.filter((n) => xp >= n).length;
/** 파이터가 레벨마다 얻는 체력: 10면체의 고정값 6에 건강 보정 2. */
export const LEVEL_HP = 8;
/** 레벨이 오를 때 얻는 것. */
export const LEVEL_GAINS: Record<number, { name: string; note: string }> = {
  2: { name: "행동 연쇄", note: "F · 5초 동안 빠르게, 지치지 않고 몰아친다. 전투마다 한 번" },
  3: { name: "향상된 치명타", note: "20면체에서 19가 나와도 치명타다" },
};
/** 행동 연쇄: 이어지는 시간(틱)과 빠르기. */
export const SURGE = { ticks: 150, rate: 1.35 };

/** 레벨과 장비를 모두 셈한 싸움의 숫자. */
export interface Sheet {
  ac: number;
  hit: number;
  dice: [number, number];
  mod: number;
  reach: number;
  rate: number;
  tire: number;
  /** 이 눈부터 치명타다. */
  crit: number;
  rollEase: number;
}
export function sheetOf(kind: Kind, level: number, gear: Gear | null): Sheet {
  const s = STATS[kind], w = gear?.weapon ? ITEMS[gear.weapon].weapon! : null;
  return {
    ac: (gear?.armor && ITEMS[gear.armor].ac) || s.ac,
    hit: s.hit, mod: s.mod,
    dice: w?.dice ?? s.dice, reach: w?.reach ?? s.reach, rate: w?.rate ?? 1, tire: w?.tire ?? 1,
    crit: level >= 3 ? 19 : 20,
    rollEase: (gear?.charm && ITEMS[gear.charm].rollEase) || 0,
  };
}

/** 쓰러진 적이 지닌 것. */
export interface Loot {
  gold: number;
  potions: number;
  items: ItemId[];
}
/** 금화는 주사위로, 물약은 확률로 정한다. 장비는 맵에서 누가 지니는지 정해 둔다. */
const PURSE: Record<Kind, { gold: [number, number] | null; potion: number }> = {
  player: { gold: null, potion: 0 },
  goblin: { gold: [1, 6], potion: 0.15 },
  archer: { gold: [1, 6], potion: 0.25 },
  wolf: { gold: null, potion: 0 },
  boss: { gold: [4, 6], potion: 1 },
};
export function rollLoot(kind: Kind, carry: ItemId[], dice: Dice): Loot | null {
  const p = PURSE[kind], loot = { gold: p.gold ? dice.roll(...p.gold) : 0, potions: p.potion && dice.next() < p.potion ? 1 : 0, items: [...carry] };
  return loot.gold || loot.potions || loot.items.length ? loot : null;
}
/** 이미 가진 장비를 또 주우면 금화로 친다. */
export const SPARE_GOLD = 10;
/** 시신을 뒤질 수 있는 거리. */
export const LOOT_REACH = 1.5;
