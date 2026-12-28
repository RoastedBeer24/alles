// 가방(I): 왼쪽에는 차고 있는 것과 능력, 오른쪽에는 지닌 것의 칸과 고른 것의 설명. 고르면 찬 것과 견주어 보여 준다.

import { glyph, icon, type IconName } from "../art/icons";
import { BUFFS, CLASSES, SKILLS } from "../sim/classes";
import { ABIL_NAME, ABILS, BACKS, modOf, RACES, ROLES } from "../sim/hero";
import { canUse, ITEMS, type ItemId, LEVEL_XP, type Sheet, sheetOf, type SlotName } from "../sim/items";
import { STAMINA } from "../sim/rules";
import type { Action, EntityState } from "../sim/types";
import { btn, el, signed } from "./dom";
import { type Act, settings } from "./settings";

const SLOT_NAME: Record<SlotName, string> = { weapon: "무기", armor: "갑옷", charm: "장신구" };
const WEIGHT = ["천", "가벼운 갑옷", "중간 갑옷", "무거운 갑옷"], SKILL = { simple: "단순 무기", light: "가벼운 무기", martial: "군용 무기" };
type Pick = ItemId | "potion" | "flask" | "food" | "gold";
type Tab = "가방" | "기술" | "인물";
type Filter = "전체" | SlotName | "소모품";
const CELLS = 18;

/** 숫자 하나: 이름, 보여 줄 값, 견줄 값(클수록 좋다). */
type Fact = [string, string, number];
const mean = (s: Sheet) => (s.dice[0] * (s.dice[1] + 1)) / 2 + s.mod;
function facts(id: ItemId, s: Sheet): Fact[] {
  const it = ITEMS[id];
  if (it.slot === "weapon")
    return [
      ["피해", `${s.dice[0]}d${s.dice[1]}${s.mod ? signed(s.mod) : ""} ${s.type}`, mean(s)],
      ["명중", signed(s.hit), s.hit],
      ["빠르기", `${Math.round(s.rate * 100)}%`, s.rate],
      ["닿는 거리", `${s.reach}칸`, s.reach],
      ["공격 스태미나", `${Math.round(s.tire * 100)}%`, -s.tire],
    ];
  if (it.slot === "armor") return [["방어도", String(s.ac), s.ac]];
  return [["구르기 스태미나", String(STAMINA.roll - s.rollEase), s.rollEase]];
}

export class Bag {
  readonly root = el("div", "panel bag");
  private key = "";
  private tab: Tab = "가방";
  private filter: Filter = "전체";
  private pick: Pick | null = null;
  open = false;
  /** 가방을 보여 주는 사람. 없으면 조종하는 캐릭터. */
  private whose = 0;

  constructor(private act: (a: Action) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "가방");
  }

  /** 키 배정이 바뀌면 글자를 다시 쓴다. */
  sync(): void {
    this.key = "";
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.key = "";
    this.root.classList.toggle("on", on);
    document.body.classList.toggle("bagged", on);
  }

  /** party는 조종하는 캐릭터를 포함한 일행. */
  update(self: EntityState, party: EntityState[] = [self]): void {
    const me = party.find((e) => e.id === this.whose) ?? self;
    if (!this.open || !me.gear || !me.hero) return;
    const calm = me.mode !== "combat";
    const key = JSON.stringify([this.tab, this.filter, this.pick, me.level, me.xp, me.gold, me.potions, me.flasks, me.food, me.rests, me.gear, me.bag, me.maxHp, me.hp, me.hero, calm, me.slots, me.ki, me.buffs.map((b) => b.id), me.id, self.id, party.map((e) => e.id)]);
    if (key === this.key) return;
    // 다시 그려도 누르고 있던 단추에 초점이 남게 한다
    const at = (document.activeElement as HTMLElement | null)?.dataset?.f;
    this.key = key;
    const head = el("div", "head"), tabs = el("div", "tabs");
    for (const t of ["가방", "기술", "인물"] as Tab[]) {
      const b = btn(t === this.tab ? "on" : "", t, () => (this.tab = t));
      b.dataset.f = `tab-${t}`;
      tabs.append(b);
    }
    const h = me.hero, who = el("div", "who");
    who.append(el("b", "", h.name), el("span", "", `${RACES[h.race].name} ${CLASSES[h.cls].name} · 레벨 ${me.level}`));
    const mates = el("div", "tabs mates");
    if (party.length > 1)
      for (const e of [...party].sort((a, b) => Number(!!a.who) - Number(!!b.who) || a.id - b.id)) {
        const b = btn(e.id === me.id ? "on" : "", e.hero?.name ?? "", () => ((this.whose = e.id), (this.pick = null)));
        b.dataset.f = `mate-${e.id}`;
        mates.append(b);
      }
    this.who = me.id;
    head.append(who, mates, tabs, btn("close", "닫기", () => this.toggle(false)));
    const body = el("div", "body");
    body.append(this.person(me), this.tab === "가방" ? this.items(me, calm) : this.tab === "기술" ? this.skills(me) : this.story(me));
    this.root.replaceChildren(head, body);
    if (at) this.root.querySelector<HTMLElement>(`[data-f="${at}"]`)?.focus();
  }

  private who = 0;

  /** 왼쪽: 찬 것, 능력치, 싸움의 숫자. */
  private person(me: EntityState): HTMLElement {
    const box = el("section", "person"), s = sheetOf(me.kind, me.level, me.gear, me.hero), next = LEVEL_XP[me.level], from = LEVEL_XP[me.level - 1];
    const worn = el("div", "worn");
    for (const k of Object.keys(SLOT_NAME) as SlotName[]) {
      const id = me.gear![k], b = btn(`gearslot${id ? "" : " none"}${id && this.pick === id ? " on" : ""}`, "", () => ((this.pick = id), (this.tab = "가방")));
      const pic = el("span", "cell"), t = el("span", "t");
      b.dataset.f = `worn-${k}`;
      if (id) pic.append(icon(id));
      t.append(el("small", "", SLOT_NAME[k]), el("b", "", id ? ITEMS[id].name : "비어 있음"));
      b.disabled = !id;
      b.append(pic, t);
      worn.append(b);
    }
    const xp = el("div", "xp"), fill = el("i", "");
    fill.style.width = `${next ? (100 * (me.xp - from)) / (next - from) : 100}%`;
    xp.append(fill);
    const abil = el("div", "abil");
    for (const a of ABILS) {
      const c = el("div", "");
      c.append(el("small", "", ABIL_NAME[a]), el("b", "", String(me.hero!.abil[a])), el("span", "", signed(modOf(me.hero!.abil[a]))));
      abil.append(c);
    }
    const nums = el("dl", "nums");
    const list: [string, string][] = [["체력", `${me.hp} / ${me.maxHp}`], ["방어도", String(s.ac)], ["명중", signed(s.hit)], ["피해", `${s.dice[0]}d${s.dice[1]}${s.mod ? signed(s.mod) : ""}`], ["치명타", s.crit < 20 ? `${s.crit}~20` : "20"]];
    if (s.slots || s.magic.mod) list.push(["주문 난이도", String(s.magic.dc)]);
    for (const [k, v] of list) nums.append(el("dt", "", k), el("dd", "", v));
    box.append(worn, el("small", "xpt", next ? `경험치 ${me.xp} / ${next}` : `경험치 ${me.xp} · 지금의 최고 레벨`), xp, abil, nums);
    return box;
  }

  private items(me: EntityState, calm: boolean): HTMLElement {
    const box = el("section", "items"), bar = el("div", "filter"), grid = el("div", "grid");
    const kinds: [Filter, string][] = [["전체", "전체"], ["weapon", "무기"], ["armor", "갑옷"], ["charm", "장신구"], ["소모품", "소모품"]];
    for (const [f, name] of kinds) {
      const b = btn(f === this.filter ? "on" : "", name, () => (this.filter = f));
      b.dataset.f = `filter-${f}`;
      bar.append(b);
    }
    const all: { id: Pick; pic: IconName; n?: number; bad?: boolean }[] = [
      ...me.bag.filter((id) => this.filter === "전체" || ITEMS[id].slot === this.filter).map((id) => ({ id, pic: id as IconName, bad: !canUse(me.hero!, id) })),
      ...(this.filter === "전체" || this.filter === "소모품" ? ([["potion", me.potions], ["flask", me.flasks], ["food", me.food], ["gold", me.gold]] as ["potion" | "flask" | "food" | "gold", number][]).filter(([, n]) => n > 0).map(([id, n]) => ({ id, pic: id, n })) : []),
    ];
    if (this.pick && !all.some((q) => q.id === this.pick) && !Object.values(me.gear!).includes(this.pick as ItemId)) this.pick = null;
    if (!this.pick) this.pick = all[0]?.id ?? me.gear!.weapon;
    for (const q of all) {
      const b = btn(`cell${q.id === this.pick ? " on" : ""}${q.bad ? " bad" : ""}`, "", () => (this.pick = q.id));
      b.dataset.f = `cell-${q.id}`;
      b.setAttribute("aria-label", this.nameOf(q.id) + (q.n ? ` ${q.n}개` : ""));
      b.append(icon(q.pic));
      if (q.n) b.append(el("em", "", String(q.n)));
      if (q.id in ITEMS && calm && !q.bad) b.addEventListener("dblclick", () => this.act({ kind: "equip", item: q.id as ItemId, who: this.who }));
      grid.append(b);
    }
    for (let i = all.length; i < CELLS; i++) grid.append(el("div", "cell empty"));
    box.append(bar, grid, this.detail(me, calm));
    return box;
  }

  private nameOf(id: Pick): string {
    return id === "potion" ? "회복 물약" : id === "flask" ? "화염병" : id === "food" ? "보급품" : id === "gold" ? "금화" : ITEMS[id].name;
  }

  /** 고른 것의 설명. 가방에 든 장비면 찬 것과 견준다. */
  private detail(me: EntityState, calm: boolean): HTMLElement {
    const box = el("div", "detail"), id = this.pick;
    if (!id) return box;
    const pic = el("div", "cell"), t = el("div", "t"), top = el("div", "top");
    pic.append(icon(id as IconName));
    top.append(pic, t);
    box.append(top);
    if (!(id in ITEMS)) {
      const about = { potion: ["2d4+2만큼 회복한다. 쓰면 한 라운드 동안 보조 행동을 쉰다.", me.potions], flask: ["던지면 깨지며 불이 번진다. 기름과 나무통에 옮겨붙는다.", me.flasks], food: ["야영지에서 하룻밤 자는 데 네 개를 먹는다. 모자라면 절반만 되찾는다.", me.food], gold: ["아직 쓸 곳이 없다. 판달린에 닿으면 가게가 있을 것이다.", me.gold] }[id as "potion" | "flask" | "gold"] as [string, number];
      t.append(el("b", "", this.nameOf(id)), el("small", "", `소모품 · ${about[1]}개`));
      box.append(el("p", "note", about[0]));
      const key = (a: Act) => settings.key(a);
      if (id === "potion" && !me.bot) {
        const b = btn("do", `마시기 (${key("potion")})`, () => this.act({ kind: "potion" }));
        b.disabled = me.potions <= 0 || me.hp >= me.maxHp || me.bonusWait > 0;
        b.dataset.f = "do";
        box.append(b);
      } else if (id === "flask") box.append(el("small", "", `${settings.by("flask")} 꺼내 들고, ${key("attack")}으로 던진다`));
      return box;
    }
    const it = ITEMS[id as ItemId], worn = me.gear![it.slot] === id, can = canUse(me.hero!, id as ItemId);
    const now = sheetOf(me.kind, me.level, me.gear, me.hero), then = sheetOf(me.kind, me.level, { ...me.gear!, [it.slot]: id }, me.hero);
    const sort = it.weapon ? SKILL[it.weapon.skill] : it.weight !== undefined ? WEIGHT[it.weight] : SLOT_NAME[it.slot];
    t.append(el("b", "", it.name), el("small", "", `${sort}${worn ? " · 차고 있다" : ""}`));
    box.append(el("p", "note", it.note));
    const table = el("dl", "facts"), mine = me.gear![it.slot], old = mine && !worn ? facts(mine, now) : null;
    if (can || worn)
      facts(id as ItemId, then).forEach(([k, v, n], i) => {
        const dd = el("dd", "", v), d = old ? n - old[i][2] : 0;
        if (old && Math.abs(d) > 1e-6) dd.append(el("i", d > 0 ? "up" : "down", d > 0 ? "▲" : "▼"), el("small", "", old[i][1]));
        table.append(el("dt", "", k), dd);
      });
    box.append(table);
    if (old && can) box.append(el("small", "vs", `작은 글자는 지금 찬 ${ITEMS[mine!].name}의 값`));
    if (!can && !worn) box.append(el("p", "cannot", `${CLASSES[me.hero!.cls].name}는 다룰 줄 모른다`.replace(/([가-힣])는/, (_, c: string) => c + ((c.charCodeAt(0) - 0xac00) % 28 ? "은" : "는"))));
    else if (!worn) {
      const b = btn("do", calm ? "차기" : "싸우는 동안에는 바꿀 수 없다", () => this.act({ kind: "equip", item: id as ItemId, who: this.who }));
      b.disabled = !calm;
      b.dataset.f = "do";
      box.append(b);
    }
    return box;
  }

  private skills(me: EntityState): HTMLElement {
    const box = el("section", "skills"), c = CLASSES[me.hero!.cls];
    if (me.slots[1]) box.append(el("p", "pool", `주문 슬롯 ${me.slots[0]} / ${me.slots[1]} · 휴식하면 ${me.hero!.cls === "warlock" ? "모두" : "절반이"} 돌아온다`));
    if (me.ki[1]) box.append(el("p", "pool", `기 ${me.ki[0]} / ${me.ki[1]} · 휴식하면 모두 돌아온다`));
    me.arts.forEach((a, i) => {
      const d = SKILLS[a.id], last = i === me.arts.length - 1, r = el("div", "skill"), pic = el("div", "cell"), t = el("div", "t"), tags = el("small", "");
      pic.append(glyph(d.glyph, d.tint, 3));
      tags.textContent = [last ? "보조 행동" : "", d.cost === "slot" ? "슬롯 1" : d.cost === "ki" ? "기 1" : a.left >= 0 ? `${a.left}번 남음` : "", d.cool ? `다시 쓰기 ${d.cool / 30}초` : "", d.focus ? "집중" : ""].filter(Boolean).join(" · ");
      t.append(el("b", "", d.name), tags, el("span", "note", d.note));
      r.append(pic, t, el("kbd", "", settings.short(settings.key(last ? "bonus" : (`skill${i + 1}` as Act)))));
      box.append(r);
    });
    const gains = Object.entries(c.gains);
    if (gains.length) box.append(el("h4", "", "레벨에 따라 얻는 것"));
    for (const [l, g] of gains) {
      const r = el("div", `gain${+l <= me.level ? "" : " later"}`);
      r.append(el("b", "", `${l}레벨 · ${g.name}`), el("span", "note", g.note));
      box.append(r);
    }
    return box;
  }

  private story(me: EntityState): HTMLElement {
    const box = el("section", "story"), h = me.hero!, r = RACES[h.race], b = BACKS[h.back], role = ROLES[h.role];
    for (const [k, name, note, extra] of [
      ["종족", r.name, r.note, `${r.trait}: ${r.traitNote}`],
      ["클래스", CLASSES[h.cls].name, CLASSES[h.cls].note, ""],
      ["상단 이전의 삶", b.name, b.note, `익힌 것: ${b.skills.join(", ")}`],
      ["상단에서 맡은 일", role.name, role.note, ""],
    ]) {
      const d = el("div", "gain");
      d.append(el("small", "", k), el("b", "", name), el("span", "note", note));
      if (extra) d.append(el("span", "extra", extra));
      box.append(d);
    }
    if (me.buffs.length) box.append(el("h4", "", "걸린 효과"));
    for (const q of me.buffs) {
      const d = el("div", "gain");
      d.append(el("b", "", BUFFS[q.id].name), el("span", "note", BUFFS[q.id].note));
      box.append(d);
    }
    return box;
  }
}
