// 사고팔기. 무엇을 얼마에 파는지는 여기에 적고, 가게를 여는 말은 대본(src/story)에 적는다 ({ shop }).
// 화면은 무엇을 살지만 말한다. 값과 있는 물건은 언제나 여기서 다시 셈한다.

import type { Cond, Npc } from "../story/types";
import { FOODS, type FoodId, mix } from "./food";
import { ITEMS, type ItemId } from "./items";
import { THEFT } from "./rules";
import type { Ent, World } from "./world";

export type Good = ItemId | FoodId | "potion" | "flask";
interface Ware { id: Good; price: number; if?: Cond }
const food = (...list: [FoodId, number][]): Ware[] => list.map(([id, price]) => ({ id, price }));

export const SHOPS = {
  hilde: { name: "돌언덕 여관의 부엌", who: "hilde", wares: food(["stew", 6], ["bread", 3], ["cheese", 3], ["ham", 7], ["ale", 2]) },
  barsen: {
    name: "바르센네 잡화점", who: "barsen",
    wares: [{ id: "potion", price: 30 }, { id: "flask", price: 18 }, ...food(["apple", 1], ["bread", 3], ["fish", 3], ["jerky", 3]), { id: "leather", price: 20 }, { id: "robe", price: 15 }, { id: "softboots", price: 80 }, { id: "wardring", price: 160, if: { flag: "town_free" } }],
  },
  dagna: {
    name: "다그나의 대장간", who: "dagna",
    wares: [
      { id: "shortsword", price: 20 }, { id: "scimitar", price: 25 }, { id: "longsword", price: 30 }, { id: "mace", price: 15 }, { id: "scale", price: 60 },
      { id: "warhammer", price: 70, if: { flag: "dagna_trust" } }, { id: "keenblade", price: 150, if: { flag: "dagna_trust" } }, { id: "fineneedle", price: 150, if: { flag: "dagna_trust" } }, { id: "yewbow", price: 150, if: { flag: "dagna_trust" } },
      { id: "studded", price: 80, if: { flag: "town_free" } }, { id: "halfplate", price: 180, if: { flag: "town_free" } }, { id: "splint", price: 240, if: { flag: "town_free" } },
    ],
  },
  mirna: { name: "광산 거래소의 뒷장부", who: "mirna", wares: [{ id: "potion", price: 40 }, { id: "flask", price: 15 }, { id: "focusring", price: 160 }, { id: "wardring", price: 200 }, { id: "rapier", price: 45 }, { id: "longbow", price: 70 }] },
  nan: { name: "광장의 노점", who: "nan", wares: food(["apple", 1], ["mushroom", 1], ["bread", 2], ["cheese", 3], ["fish", 3]) },
} as const satisfies Record<string, { name: string; who: Npc; wares: Ware[] }>;
export type ShopId = keyof typeof SHOPS;
export const isShop = (v: unknown): v is ShopId => typeof v === "string" && Object.hasOwn(SHOPS, v);

/** 장비의 본래 값. 팔 때는 이 절반을 받는다. */
export const WORTH: Record<ItemId, number> = {
  longsword: 30, scimitar: 25, greatsword: 60, greataxe: 50, shortsword: 20, rapier: 45, mace: 15, staff: 8, fists: 0, longbow: 60, firewand: 40, frostorb: 40, pactrod: 40,
  robe: 10, leather: 20, scale: 60, chain: 80, splint: 200, fang: 40, guardblade: 180,
  warhammer: 60, keenblade: 140, fineneedle: 140, yewbow: 140, studded: 70, halfplate: 160, wardring: 140, focusring: 140, softboots: 70, luckcoin: 100, waveblade: 320, starbow: 320, starring: 320,
};
export const resale = (id: ItemId): number => Math.floor(WORTH[id] / 2);
const isGear = (id: Good): id is ItemId => Object.hasOwn(ITEMS, id);
const isFood = (id: Good): id is FoodId => Object.hasOwn(FOODS, id);
/** 가게 주인에게서 이만큼 떨어지면 거래가 끊긴다. 마을을 되찾으면 이만큼 깎아 준다. */
export const TRADE = { reach: 5, thanks: 0.8 };

export class Trade {
  constructor(private world: World) {}

  /** 가게 주인이 곁에 있고, 우리와 싸우지 않는다. */
  private keeper(p: Ent, shop: ShopId): Ent | null {
    return [...this.world.ents.values()].find((e) => e.npc === SHOPS[shop].who && e.hp > 0 && !e.away && Math.hypot(e.x - p.x, e.z - p.z) < TRADE.reach) ?? null;
  }

  /** 지금 살 수 있는 것과 값. 장비는 하나씩뿐이라, 이미 가진 것은 빠진다. */
  wares(p: Ent, shop: ShopId): [Good, number][] {
    const w = this.world, owned = new Set<Good>([...w.party.purse.bag, ...w.party.all().flatMap((e) => Object.values(e.gear ?? {}).filter((g): g is ItemId => !!g))]);
    const cut = shop !== "mirna" && w.party.flags.has("town_free") ? TRADE.thanks : 1, kind = w.bonds.price(p, SHOPS[shop].who);
    return (SHOPS[shop].wares as readonly Ware[]).filter((q) => w.talks.meets(p, q.if) && !(isGear(q.id) && owned.has(q.id))).map((q) => [q.id, Math.max(1, Math.round(q.price * cut * kind))]);
  }

  open(p: Ent, shop: ShopId): void {
    if (this.keeper(p, shop)) this.world.events.push({ kind: "shop", tick: this.world.tick, by: p.id, shop, wares: this.wares(p, shop), ...(this.world.theft.hot.size ? { hot: [...this.world.theft.hot.keys()].map((id): [ItemId, number] => [id, this.fence(shop, id)]) } : {}) });
  }

  /** 장물의 값. 마을의 가게는 받지 않는다(0). 뒷장부는 제 주인 것만 아니면 헐값에 받는다. */
  fence(shop: ShopId, id: ItemId): number {
    const own = this.world.theft.hot.get(id);
    return !own ? resale(id) : shop === "mirna" && own !== "mirna" && own !== "bekk" ? Math.max(1, Math.floor(resale(id) * THEFT.fence)) : 0;
  }

  private no(p: Ent, why: "gold" | "gone" | "hot"): void {
    this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why });
  }

  buy(p: Ent, shop: ShopId, id: Good): void {
    const w = this.world, purse = w.party.purse;
    if (!isShop(shop) || !this.keeper(p, shop) || p.mode === "combat") return this.no(p, "gone");
    const ware = this.wares(p, shop).find(([q]) => q === id);
    if (!ware) return this.no(p, "gone");
    if (purse.gold < ware[1]) return this.no(p, "gold");
    purse.gold -= ware[1];
    if (isGear(id)) purse.bag = [...purse.bag, id];
    else if (isFood(id)) purse.food = mix(purse.food, { [id]: 1 });
    else purse[id === "potion" ? "potions" : "flasks"]++;
    w.events.push({ kind: "trade", tick: w.tick, by: p.id, item: id, gold: -ware[1] });
    this.open(p, shop);
  }

  /** 가방에 든 장비를 판다. 차고 있는 것은 팔 수 없다. */
  sell(p: Ent, shop: ShopId, id: ItemId): void {
    const w = this.world, purse = w.party.purse, i = purse.bag.indexOf(id);
    if (!isShop(shop) || !this.keeper(p, shop) || p.mode === "combat" || i < 0) return this.no(p, "gone");
    const price = this.fence(shop, id);
    if (!price && w.theft.hot.has(id)) return this.no(p, "hot");
    purse.bag = purse.bag.filter((_, n) => n !== i);
    w.theft.hot.delete(id);
    purse.gold += price;
    w.events.push({ kind: "trade", tick: w.tick, by: p.id, item: id, gold: price });
    this.open(p, shop);
  }
}
