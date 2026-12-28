// 가방(I): 레벨과 능력, 차고 있는 장비, 지닌 물건. 누르면 바꿔 찬다.

import { icon } from "../art/icons";
import { ITEMS, type ItemId, LEVEL_GAINS, LEVEL_XP, sheetOf, type SlotName } from "../sim/items";
import { STAMINA } from "../sim/rules";
import { settings } from "./settings";
import type { EntityState } from "../sim/types";

const SLOT_NAME: Record<SlotName, string> = { weapon: "무기", armor: "갑옷", charm: "장신구" };
const el = (tag: string, cls: string, text = ""): HTMLElement => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};
/** 장비의 숫자를 한 줄로. */
function facts(id: ItemId, mod: number): string {
  const { weapon: w, ac, rollEase } = ITEMS[id];
  if (w) return [`피해 ${w.dice[0]}d${w.dice[1]}+${mod}`, w.rate > 1.05 ? "빠름" : w.rate < 0.95 ? "느림" : "보통 빠르기", `길이 ${w.reach}칸`].join(" · ");
  return ac ? `방어도 ${ac}` : `구르기 스태미나 ${STAMINA.roll} → ${STAMINA.roll - rollEase!}`;
}

export class Bag {
  readonly root = el("div", "panel bag");
  private key = "";
  open = false;

  constructor(private onEquip: (item: ItemId) => void) {}

  /** 키 배정이 바뀌면 글자를 다시 쓴다. */
  sync(): void {
    this.key = "";
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.root.classList.toggle("on", on);
  }

  update(me: EntityState): void {
    if (!this.open || !me.gear) return;
    const calm = me.mode !== "combat", key = JSON.stringify([me.level, me.xp, me.gold, me.potions, me.rests, me.gear, me.bag, me.maxHp, calm]);
    if (key === this.key) return;
    this.key = key;
    const s = sheetOf(me.kind, me.level, me.gear), next = LEVEL_XP[me.level], from = LEVEL_XP[me.level - 1];
    const head = el("div", "head"), xp = el("div", "xp"), fill = el("i", "");
    head.append(el("b", "", `레벨 ${me.level} 파이터`), el("span", "", next ? `경험치 ${me.xp} / ${next}` : `경험치 ${me.xp}`));
    fill.style.width = `${next ? (100 * (me.xp - from)) / (next - from) : 100}%`;
    xp.append(fill);
    const nums = el("div", "nums");
    for (const [k, v] of [["체력", `${me.maxHp}`], ["방어도", `${s.ac}`], ["명중", `+${s.hit}`], ["피해", `${s.dice[0]}d${s.dice[1]}+${s.mod}`], ["치명타", s.crit < 20 ? `${s.crit}~20` : "20"]]) {
      const c = el("div", "");
      c.append(el("small", "", k), el("b", "", v));
      nums.append(c);
    }
    const row = (id: ItemId | null, tag: string, act?: () => void): HTMLElement => {
      const r = el(act ? "button" : "div", `item${id ? "" : " none"}`), t = el("div", "");
      const pic = el("div", "pic");
      if (id) pic.append(icon(id));
      t.append(el("small", "", tag), el("b", "", id ? ITEMS[id].name : "비어 있음"));
      if (id) t.append(el("span", "facts", facts(id, s.mod)), el("span", "note", ITEMS[id].note));
      r.append(pic, t);
      if (act) r.addEventListener("click", act);
      return r;
    };
    const worn = (Object.keys(SLOT_NAME) as SlotName[]).map((k) => row(me.gear![k], SLOT_NAME[k]));
    const held = me.bag.map((id) => row(id, calm ? `${SLOT_NAME[ITEMS[id].slot]} · 눌러서 바꾸기` : SLOT_NAME[ITEMS[id].slot], calm ? () => this.onEquip(id) : undefined));
    const purse = el("div", "purse"), coin = el("span", "", `금화 ${me.gold}`), vial = el("span", "", `회복 물약 ${me.potions}`);
    coin.prepend(icon("gold", 2));
    vial.prepend(icon("potion", 2));
    purse.append(coin, vial, el("span", "", `짧은 휴식 ${me.rests}`));
    const learned = Object.entries(LEVEL_GAINS).filter(([l]) => +l <= me.level).map(([l, g]) => {
      const r = el("div", "gain");
      r.append(el("b", "", g.name), el("span", "note", +l === 2 ? `${settings.key("surge")} · ${g.note}` : g.note));
      return r;
    });
    this.root.replaceChildren(head, xp, nums, ...learned, el("h4", "", "차고 있는 것"), ...worn, el("h4", "", calm ? "가방" : "가방 · 싸우는 동안에는 바꿀 수 없다"), ...(held.length ? held : [el("div", "note", `비어 있다. 쓰러뜨린 적 곁에서 ${settings.key("interact")} 키로 뒤진다.`)]), purse);
  }
}
