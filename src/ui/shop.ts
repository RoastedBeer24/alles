// 가게: 주인에게 말을 걸어 "물건을 볼게요"를 고르면 열린다. 왼쪽 단추로 사기와 팔기를 오간다.
// 값과 물건은 규칙 쪽(sim/trade.ts)이 정해서 보내 준다. 여기서는 그린 다음, 무엇을 사고팔지만 말한다.

import "./shop.css";
import { icon, type IconName } from "../art/icons";
import { type FoodId, FOODS } from "../sim/food";
import { canUse, ITEMS, type ItemId, sheetOf } from "../sim/items";
import { type Good, resale, type ShopId, SHOPS, TRADE } from "../sim/trade";
import type { Action, EntityState } from "../sim/types";
import { brief, facts } from "./bag";
import { btn, el } from "./dom";
import { Frame } from "./window";

const isGear = (id: Good): id is ItemId => Object.hasOwn(ITEMS, id);
const isFood = (id: Good): id is FoodId => Object.hasOwn(FOODS, id);
const NOTE = { potion: "마시면 체력을 2d4+2 되찾는다", flask: "던지면 깨지며 둘레가 불탄다" };

export class Shop {
  readonly root = el("div", "panel shop");
  open = false;
  private head = el("div", "head");
  private body = el("div", "body");
  private shop: ShopId | null = null;
  private wares: [Good, number][] = [];
  /** 장물과 이 가게가 쳐주는 값. 0이면 받지 않는다. */
  private hot = new Map<Good, number>();
  private tab: "사기" | "팔기" = "사기";
  private key = "";

  constructor(private act: (a: Action) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.append(this.head, this.body);
    new Frame(this.root, this.head, "alles.shop", { w: 640, h: 560 }, { w: 420, h: 320 });
  }

  /** 가게가 열렸다. 사고판 뒤에도 새 목록으로 다시 온다. */
  show(shop: ShopId, wares: [Good, number][], hot: [ItemId, number][] = []): void {
    this.hot = new Map(hot);
    if (!this.open || shop !== this.shop) this.tab = "사기";
    this.shop = shop;
    this.wares = wares;
    this.open = true;
    this.key = "";
    this.root.setAttribute("aria-label", SHOPS[shop].name);
    this.root.classList.add("on");
  }

  close(): void {
    this.open = false;
    this.root.classList.remove("on");
  }

  update(me: EntityState, all: EntityState[]): void {
    if (!this.open || !this.shop) return;
    const who = SHOPS[this.shop].who;
    if (me.talk || me.mode === "combat" || !all.some((e) => e.who === who && e.npc && Math.hypot(e.x - me.x, e.z - me.z) < TRADE.reach + 0.5)) return this.close();
    const key = JSON.stringify([this.shop, this.tab, this.wares, me.gold, me.bag, me.gear, me.food, me.potions, me.flasks]);
    if (key === this.key) return;
    this.key = key;
    const at = (this.root.contains(document.activeElement) && (document.activeElement as HTMLElement).dataset.f) || "", scroll = this.body.scrollTop;
    const purse = el("span", "purse"), tabs = el("div", "tabs");
    purse.append(icon("gold", 1), `${me.gold}닢`);
    for (const t of ["사기", "팔기"] as const) {
      const b = btn(t === this.tab ? "on" : "", t, () => ((this.tab = t), (this.body.scrollTop = 0)));
      b.dataset.f = `tab-${t}`;
      tabs.append(b);
    }
    this.head.replaceChildren(el("b", "", SHOPS[this.shop].name), tabs, purse, btn("close", "닫기", () => this.close()));
    const rows = this.tab === "사기" ? this.wares.map(([id, price]) => this.row(me, id, price)) : [...new Set(me.bag)].map((id) => this.row(me, id, this.hot.get(id) ?? resale(id)));
    if (!rows.length) rows.push(el("p", "none", this.tab === "사기" ? "살 만한 것이 남지 않았다." : "가방에 팔 장비가 없다. 차고 있는 것은 풀어야 팔 수 있다."));
    this.body.replaceChildren(...rows);
    this.body.scrollTop = scroll;
    if (at) this.root.querySelector<HTMLElement>(`[data-f="${at}"]`)?.focus({ preventScroll: true });
  }

  private row(me: EntityState, id: Good, price: number): HTMLElement {
    const r = el("div", "ware"), pic = el("span", "cell"), t = el("div", "t"), sub = el("small", "say"), sell = this.tab === "팔기", shop = this.shop!;
    pic.append(icon(id as IconName, 2));
    const has = id === "potion" ? me.potions : id === "flask" ? me.flasks : isFood(id) ? (me.food[id] ?? 0) : 0;
    const name = el("b", "", isGear(id) ? ITEMS[id].name : isFood(id) ? FOODS[id].name : id === "potion" ? "회복 물약" : "화염병");
    if (isGear(id)) {
      const slot = ITEMS[id].slot, mine = me.gear![slot], able = canUse(me.hero!, id), then = sheetOf(me.kind, me.level, { ...me.gear!, [slot]: id }, me.hero), f = facts(id, then)[0];
      sub.textContent = able ? brief(id, then) : `${me.hero!.name}에게는 다룰 줄 모르는 장비다`;
      if (!able) r.classList.add("bad");
      const old = mine ? facts(mine, sheetOf(me.kind, me.level, me.gear, me.hero))[0] : null;
      if (able && !sell && old && old[0] === f[0] && Math.abs(f[2] - old[2]) > 1e-6) sub.append(el("i", f[2] > old[2] ? "up" : "down", f[2] > old[2] ? "▲" : "▼"));
      t.append(name, sub, el("small", "", ITEMS[id].note));
    } else {
      sub.textContent = `${isFood(id) ? `배 ${FOODS[id].fill}${FOODS[id].meat ? " · 고기" : ""}` : NOTE[id]}${has ? ` · ${has}개 있음` : ""}`;
      t.append(name, sub);
    }
    const b = btn("deal", sell ? "팔기" : "사기", () => this.act(sell ? { kind: "sell", shop, item: id as ItemId } : { kind: "buy", shop, item: id })), cost = el("span", "cost", `${price}닢`);
    const stolen = sell && this.hot.has(id);
    if (stolen) t.append(el("small", "hot", price ? "장물 · 뒷장부 값" : "장물 · 여기서는 받지 않는다"));
    b.disabled = sell ? stolen && !price : me.gold < price;
    if (b.disabled) cost.classList.add("short");
    b.setAttribute("aria-label", `${name.textContent} ${sell ? "팔기" : "사기"}, ${price}닢`);
    b.dataset.f = `deal-${id}`;
    r.append(pic, t, cost, b);
    return r;
  }
}
