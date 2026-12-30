// 저녁상: 야영지의 솥 곁에서, 또는 상이 모자란 채 누우려 할 때 열린다. 무엇을 얼마나 먹을지 고르고, 단추로 알아서 채우게 할 수도 있다.
// 상은 일행이 함께 쓴다. 고르는 대로 규칙 쪽(sim/camp.ts)에 보내고, 돌아온 것을 그린다.

import "./supper.css";
import { icon } from "../art/icons";
import { countOf, fillOf, FOOD_IDS, FOODS, type FoodId } from "../sim/food";
import { CAMP } from "../sim/rules";
import type { Action, EntityState, NightState } from "../sim/types";
import { btn, el } from "./dom";

export class Supper {
  readonly root = el("div", "panel supper");
  open = false;
  private key = "";

  constructor(private act: (a: Action) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "저녁상");
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.key = "";
    this.root.classList.toggle("on", on);
  }

  update(me: EntityState, night: NightState | null): void {
    if (!this.open) return;
    if (!night?.eve || me.talk) return this.toggle(false);
    const bed = me.near?.does === "bed", key = JSON.stringify([me.food, night.table, bed, night.out]);
    if (key === this.key) return;
    this.key = key;
    const at = (this.root.contains(document.activeElement) && (document.activeElement as HTMLElement).dataset.f) || "", scroll = this.root.querySelector(".foods")?.scrollTop ?? 0;
    const have = fillOf(night.table), full = have >= CAMP.need, left = countOf(me.food) - countOf(night.table);
    const head = el("div", "head"), gauge = el("div", `gauge${full ? " full" : ""}`), list = el("div", "foods"), foot = el("div", "foot");
    head.append(el("b", "", "저녁상"), el("small", "", "일행이 함께 먹는다"), btn("close", "닫기", () => this.toggle(false)));
    const pips = el("div", "fills");
    for (let i = 0; i < Math.max(CAMP.need, have); i++) pips.append(el("i", i < have ? (i < CAMP.need ? "on" : "over") : ""));
    gauge.append(pips, el("p", "", full ? "배가 부르다. 자고 나면 체력과 기술을 모두 되찾는다." : have ? `배가 덜 찬다. 자고 나면 ${Math.round(50 + (have / CAMP.need) * 50)}%를 되찾는다.` : "상이 비었다. 굶고 자면 절반만 되찾는다."));
    for (const id of FOOD_IDS) if (me.food[id]) list.append(this.row(id, me.food[id]!, night.table[id] ?? 0, full));
    if (!list.childElementCount) list.append(el("p", "none", "먹을 것이 하나도 없다. 적의 짐과 통, 상자에서 나오고, 여관과 길손에게서 살 수도 있다."));
    const auto = btn("auto", "자동으로 채우기", () => this.act({ kind: "table", auto: true })), clear = btn("", "비우기", () => this.act({ kind: "table", auto: false }));
    auto.disabled = full || !left;
    clear.disabled = !have;
    foot.append(auto, clear);
    if (bed) foot.append(btn("sleep", full ? "자리에 눕기" : "이대로 눕기", () => (this.act({ kind: "lie" }), this.toggle(false))));
    else foot.append(el("small", "", "잠자리에 누우면 먹고 잔다"));
    if (night.out) foot.append(btn("out", "밤에 나선다", () => (this.act({ kind: "night" }), this.toggle(false))));
    auto.dataset.f = "auto";
    clear.dataset.f = "clear";
    this.root.replaceChildren(head, gauge, list, foot);
    list.scrollTop = scroll;
    if (at) this.root.querySelector<HTMLElement>(`[data-f="${at}"]`)?.focus();
  }

  private row(id: FoodId, has: number, on: number, full: boolean): HTMLElement {
    const f = FOODS[id], r = el("div", `food${on ? " on" : ""}`), pic = el("span", "cell"), t = el("div", "t"), n = el("div", "n");
    pic.append(icon(id, 2));
    t.append(el("b", "", f.name), el("small", "", `배 ${f.fill}${f.meat ? " · 고기" : ""} · ${f.note}`));
    const less = btn("", "−", () => this.act({ kind: "meal", food: id, n: on - 1 })), more = btn("", "+", () => this.act({ kind: "meal", food: id, n: on + 1 }));
    less.disabled = !on;
    more.disabled = on >= has || full;
    less.setAttribute("aria-label", `${f.name} 덜기`);
    more.setAttribute("aria-label", `${f.name} 올리기`);
    less.dataset.f = `less-${id}`;
    more.dataset.f = `more-${id}`;
    n.append(less, el("span", "", `${on} / ${has}`), more);
    r.append(pic, t, n);
    return r;
  }
}
