// 일행 칸: 얼굴, 체력, 지금 하는 일. 누르면 그 사람으로 조종을 바꾼다. 혼자일 때는 보이지 않는다.

import { paintFace } from "../render/portrait";
import type { BondState } from "../sim/bonds";
import type { Order } from "../sim/party";
import type { Action, EntityState, PartyState } from "../sim/types";
import { STAGES } from "../story/deeds";
import { btn, el } from "./dom";
import { settings } from "./settings";

export const ORDERS: Record<Order, { name: string; note: string }> = {
  free: { name: "자유롭게", note: "가까운 적부터 알아서 싸운다" },
  focus: { name: "저 적부터", note: "커서로 가리킨 적을 함께 노린다" },
  guard: { name: "내 곁에서", note: "멀리 쫓지 않고 나에게 덤비는 적을 막는다" },
  hold: { name: "여기서 기다려", note: "지금 선 자리를 지킨다" },
};
interface Card {
  root: HTMLButtonElement;
  face: HTMLCanvasElement;
  fill: HTMLElement;
  hp: HTMLElement;
  name: HTMLElement;
  bond: HTMLElement;
  note: HTMLElement;
  key: string;
}

export class PartyPanel {
  readonly root = el("div", "party");
  private cards = new Map<number, Card>();
  private foot = el("div", "order");
  private last = "";

  constructor(private act: (a: Action) => void, private portrait: (e: EntityState) => HTMLCanvasElement | null) {
    this.root.append(this.foot);
  }

  sync(): void {
    this.last = "";
  }

  update(me: EntityState, all: EntityState[], party: PartyState, bonds: BondState): void {
    const list = all.filter((e) => !e.foe && !e.npc).sort((a, b) => Number(!!a.who) - Number(!!b.who) || a.id - b.id);
    this.root.classList.toggle("on", list.length > 1);
    if (list.length < 2) return;
    for (const [id, c] of this.cards) if (!list.some((e) => e.id === id)) c.root.remove(), this.cards.delete(id);
    for (const e of list) {
      let c = this.cards.get(e.id);
      if (!c) {
        const root = btn("card", "", () => (root.blur(), this.act({ kind: "control", to: e.id }))), face = el("canvas"), t = el("div", "t"), bar = el("div", "hp"), fill = el("i"), hp = el("span"), name = el("b"), bond = el("em"), note = el("small");
        bar.append(fill, hp);
        t.append(name, bond, bar, note);
        root.append(face, t);
        this.root.insertBefore(root, this.foot);
        this.cards.set(e.id, (c = { root, face, fill, hp, name, bond, note, key: "" }));
      }
      const look = JSON.stringify([e.gear, e.hero?.looks]);
      if (c.key !== look && paintFace(c.face, this.portrait(e))) c.key = look;
      c.root.classList.toggle("me", e.id === me.id);
      c.root.classList.toggle("down", e.hp <= 0);
      c.root.classList.toggle("low", e.hp > 0 && e.hp <= e.maxHp / 3);
      c.fill.style.width = `${(100 * e.hp) / e.maxHp}%`;
      const hp = `${e.hp} / ${e.maxHp}`, note = e.hp <= 0 ? (e.saves[1] >= 3 ? "숨이 멎었다" : `쓰러졌다 · 실패 ${e.saves[1]}`) : e.id === me.id ? "조종하는 중" : [e.slots[1] ? `슬롯 ${e.slots[0]}/${e.slots[1]}` : "", e.act === "aid" ? "일으키는 중" : e.mode === "combat" ? "싸우는 중" : ""].filter(Boolean).join(" · ") || (e.bot ? `레벨 ${e.level}` : "함께하는 사람");
      // 다른 판에서는 같은 번호가 다른 사람이다
      if (c.name.textContent !== (e.hero?.name ?? "")) c.name.textContent = e.hero?.name ?? "";
      const soul = e.who && bonds.people.find((q) => q.who === e.who), seat = bonds.seats.indexOf(me.id), stage = soul && seat >= 0 ? soul.stage[seat] : -1, lover = !!soul && (soul.heart[seat] ?? 0) >= 2, word = stage < 0 ? "" : lover ? "연인" : STAGES[stage];
      if (c.bond.textContent !== word) (c.bond.textContent = word), (c.bond.dataset.s = String(lover ? 4 : stage));
      if (c.hp.textContent !== hp) c.hp.textContent = hp;
      if (c.note.textContent !== note) c.note.textContent = note;
    }
    const key = `${party.order}${party.thrift}`;
    if (key === this.last) return;
    this.last = key;
    this.foot.replaceChildren(el("kbd", "", settings.short(settings.key("order"))), el("span", party.order === "free" ? "" : "set", ORDERS[party.order].name), el("small", "", party.thrift ? "주문 아끼는 중" : "주문 아끼지 않음"), el("kbd", "", settings.short(settings.key("swapBack"))), el("kbd", "", settings.short(settings.key("swap"))), el("span", "", "조종 바꾸기"));
  }
}
