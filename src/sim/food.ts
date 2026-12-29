// 먹을 것: 종류마다 배를 채우는 정도가 다르다. 야영지에서 저녁상에 올린 만큼 되찾는다 (camp.ts).

import type { Dice } from "./rng";
import { CAMP } from "./rules";

const table = {
  apple: { name: "사과", fill: 1, meat: false, note: "껍질에 윤이 난다. 한 사람의 입가심은 된다." },
  mushroom: { name: "버섯", fill: 1, meat: false, note: "먹어도 되는 것만 골랐다. 아마도." },
  ale: { name: "에일 한 병", fill: 1, meat: false, note: "배보다 기분을 채운다." },
  bread: { name: "빵", fill: 2, meat: false, note: "겉은 단단하고 속은 아직 괜찮다." },
  cheese: { name: "치즈", fill: 2, meat: false, note: "귀퉁이의 푸른 곳은 도려내고 먹는다." },
  fish: { name: "말린 생선", fill: 2, meat: true, note: "네버윈터 부두에서 온 것. 가방에 냄새가 밴다." },
  jerky: { name: "육포", fill: 2, meat: true, note: "오래 씹을수록 오래 먹는 셈이 된다." },
  meat: { name: "날고기", fill: 3, meat: true, note: "솥에 넣으면 훌륭하다. 오래 두면 그렇지 않다." },
  stew: { name: "스튜 단지", fill: 4, meat: false, note: "뚜껑을 천으로 묶었다. 데우기만 하면 된다." },
  ham: { name: "훈제 햄", fill: 4, meat: true, note: "통째로 한 덩이. 둘러앉은 사람들이 조용해진다." },
} as const;
export type FoodId = keyof typeof table;
export const FOODS: Record<FoodId, { name: string; fill: number; meat: boolean; note: string }> = table;
export const FOOD_IDS = Object.keys(table) as FoodId[];

/** 종류마다 몇 개. 스냅샷과 저장에 그대로 실리므로 고치지 않고 늘 새로 만든다. */
export type Pantry = Partial<Record<FoodId, number>>;

export const START_FOOD: Pantry = { bread: 1, cheese: 1, jerky: 2 };

export const countOf = (p: Pantry, ok: (id: FoodId) => boolean = () => true): number => FOOD_IDS.reduce((n, id) => n + (ok(id) ? (p[id] ?? 0) : 0), 0);
export const meatOf = (p: Pantry): number => countOf(p, (id) => FOODS[id].meat);
export const fillOf = (p: Pantry): number => FOOD_IDS.reduce((n, id) => n + (p[id] ?? 0) * FOODS[id].fill, 0);

/** 보태고(k = 1) 뺀다(k = -1). 없는 것보다 많이 빼지는 못한다. */
export function mix(a: Pantry, b: Pantry, k: 1 | -1 = 1): Pantry {
  const out: Pantry = {};
  for (const id of FOOD_IDS) {
    const n = Math.max(0, (a[id] ?? 0) + k * (b[id] ?? 0));
    if (n) out[id] = n;
  }
  return out;
}
/** 가진 것을 넘지 않게 줄인다. */
export function within(a: Pantry, most: Pantry): Pantry {
  const out: Pantry = {};
  for (const id of FOOD_IDS) {
    const n = Math.min(a[id] ?? 0, most[id] ?? 0);
    if (n > 0) out[id] = n;
  }
  return out;
}

/** 배를 덜 채우는 것부터 n개를 집는다 (남에게 건넬 때). */
export function take(p: Pantry, n: number, ok: (id: FoodId) => boolean = () => true): Pantry {
  const out: Pantry = {};
  for (const id of FOOD_IDS) {
    const k = ok(id) ? Math.min(n, p[id] ?? 0) : 0;
    if (k > 0) (out[id] = k), (n -= k);
  }
  return out;
}

/** 저녁상을 알아서 차린다: 이미 올린 것에 보태며, 남기는 양이 가장 적고 상하기 쉬운 것부터 쓴다. */
export function autoMeal(have: Pantry, set: Pantry = {}, need = CAMP.need): Pantry {
  const start = fillOf(set), rest = mix(have, set, -1);
  if (start >= need) return set;
  // best[f]: 딱 f만큼 채우는 상 가운데 아까운 정도가 가장 덜한 것
  const top = need - start + 3, best: ({ cost: number; set: Pantry } | undefined)[] = [{ cost: 0, set: {} }];
  // 날고기는 상하기 쉬워 먼저 쓰고, 햄과 스튜는 아껴 둔다
  const cost = (id: FoodId) => (id === "meat" ? 1 : id === "ham" || id === "stew" ? 9 : 2 * FOODS[id].fill);
  for (const id of FOOD_IDS)
    for (let i = 0; i < Math.min(rest[id] ?? 0, need); i++)
      for (let f = top - FOODS[id].fill; f >= 0; f--) {
        const was = best[f], to = f + FOODS[id].fill;
        if (was && (!best[to] || best[to]!.cost > was.cost + cost(id))) best[to] = { cost: was.cost + cost(id), set: mix(was.set, { [id]: 1 }) };
      }
  for (let f = need - start; f <= top; f++) if (best[f]) return mix(set, best[f]!.set);
  // 다 올려도 모자란다
  return mix(set, rest);
}

/** 어디에서 나온 먹을 것인가에 따라 다르다. */
const FOUND = {
  goblin: ["jerky", "mushroom", "bread", "meat", "fish"],
  beast: ["meat"],
  chief: ["ham", "ale", "stew"],
  crate: ["apple", "apple", "bread", "bread", "cheese", "jerky", "fish", "ale", "mushroom", "ham"],
  shop: ["bread", "cheese", "apple", "jerky"],
} satisfies Record<string, FoodId[]>;
export type Larder = keyof typeof FOUND;
export function rollFood(from: Larder, n: number, dice: Dice): Pantry {
  let out: Pantry = {};
  for (let i = 0; i < n; i++) out = mix(out, { [FOUND[from][dice.d(FOUND[from].length) - 1]]: 1 });
  return out;
}

/** 저장에서 읽는다. 옛 저장에는 "보급품"의 수만 적혀 있다. */
export function readFood(v: unknown): Pantry {
  if (typeof v === "number" && Number.isFinite(v)) {
    const n = Math.max(0, Math.min(999, Math.floor(v))), bread = Math.floor(n / 2);
    return mix({}, { bread, jerky: n - bread });
  }
  const out: Pantry = {}, o = v && typeof v === "object" ? (v as Record<string, unknown>) : {};
  for (const id of FOOD_IDS) {
    const n = Object.hasOwn(o, id) ? o[id] : 0;
    if (typeof n === "number" && n >= 1) out[id] = Math.min(999, Math.floor(n));
  }
  return out;
}
/** "빵 둘 · 육포 하나"처럼 적는다. */
export const foodText = (p: Pantry): string => FOOD_IDS.filter((id) => p[id]).map((id) => `${FOODS[id].name}${p[id]! > 1 ? ` ${p[id]}` : ""}`).join(" · ");
