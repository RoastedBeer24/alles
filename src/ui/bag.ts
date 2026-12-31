// 가방(Tab): 왼쪽에는 차고 있는 것과 능력, 가운데에는 지닌 것의 목록, 오른쪽에는 고른 것의 설명. 고르면 찬 것과 견주어 보여 준다.
// 창의 크기는 담긴 것과 무관하다 (window.ts). 칸마다 따로 넘겨 보고, 고른 것이 바뀌어도 다른 칸은 움직이지 않는다.

import { glyph, icon, type IconName } from "../art/icons";
import { aimNote } from "../sim/aim";
import { BUFFS, CLASSES, costOf, SKILLS } from "../sim/classes";
import { PATHS } from "../sim/growth";
import { ABIL_NAME, ABILS, BACKS, modOf, RACES, ROLES } from "../sim/hero";
import { SUIT_IDS, SUITS } from "../sim/guise";
import { FOOD_IDS, type FoodId, FOODS } from "../sim/food";
import { canUse, ITEMS, type ItemId, LEVEL_XP, rollCost, type Sheet, sheetOf, type SlotName } from "../sim/items";
import type { Action, EntityState } from "../sim/types";
import { btn, el, josa, signed } from "./dom";
import { GrowPage, pending } from "./grow";
import { type Act, settings, TOUCH } from "./settings";
import { Frame } from "./window";

const SLOT_NAME: Record<SlotName, string> = { weapon: "무기", armor: "갑옷", charm: "장신구" };
const WEIGHT = ["천", "가벼운 갑옷", "중간 갑옷", "무거운 갑옷"], SKILL = { simple: "단순 무기", light: "가벼운 무기", martial: "군용 무기" };
type Pick = ItemId | "potion" | "flask" | "gold" | FoodId;
const isFood = (id: string): id is FoodId => Object.hasOwn(FOODS, id);
type Tab = "가방" | "기술" | "성장" | "인물";
type Filter = "전체" | SlotName | "소모품";
const KINDS: [Exclude<Filter, "전체">, string][] = [["weapon", "무기"], ["armor", "갑옷"], ["charm", "장신구"], ["소모품", "소모품"]];

/** 숫자 하나: 이름, 보여 줄 값, 견줄 값(클수록 좋다). */
type Fact = [string, string, number];
const mean = (s: Sheet) => (s.dice[0] * (s.dice[1] + 1)) / 2 + s.mod;
export function facts(id: ItemId, s: Sheet): Fact[] {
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
  const NAME = { ac: "방어도", stealth: "은신", magic: "주문 명중과 난이도", saves: "내성 굴림" };
  const gives = (Object.entries(it.boost ?? {}) as [keyof typeof NAME, number][]).map(([k, n]): Fact => [NAME[k], signed(n), n]);
  return gives.length ? gives : [["구르기 스태미나", String(rollCost(s)), s.rollEase]];
}

/** 목록에 적는 한 줄. */
export const brief = (id: ItemId, s: Sheet): string => {
  const f = facts(id, s);
  return ITEMS[id].slot === "weapon" ? f[0][1] : `${f[0][0]} ${f[0][1]}`;
};

/** 기술의 값과 쉬는 시간을 한 줄로. */
export function toll(me: EntityState, i: number): string {
  const a = me.arts[i], d = SKILLS[a.id];
  return [i === me.arts.length - 1 ? "보조 행동" : "", d.cost === "slot" ? `슬롯 ${costOf(a.id)}` : d.cost === "ki" ? `기 ${costOf(a.id)}` : a.left >= 0 ? `${a.left}번 남음` : "", d.cool ? `다시 쓰기 ${d.cool / 30}초` : "", d.focus ? "집중" : ""].filter(Boolean).join(" · ");
}

export class Bag {
  readonly root = el("div", "panel bag");
  private head = el("div", "head");
  private body = el("div", "body");
  private key = "";
  /** 한 번이라도 지닌 적이 있는 것과, 창을 닫은 뒤로 새로 들어온 것. */
  private known: Set<ItemId> | null = null;
  private fresh = new Set<ItemId>();
  private party: EntityState[] = [];
  private tab: Tab = "가방";
  private filter: Filter = "전체";
  private pick: Pick | null = null;
  open = false;
  /** 가방을 보여 주는 사람. 없으면 조종하는 캐릭터. */
  private whose = 0;
  private growth = new GrowPage((a) => this.act(a), () => (this.key = ""));

  constructor(private act: (a: Action) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "가방");
    this.root.append(this.head, this.body);
    // 폰에서는 화면을 다 쓴다
    if (!TOUCH) new Frame(this.root, this.head, "alles.bag.1", { w: 980, h: 620 }, { w: 660, h: 400 });
  }

  /** 키 배정이 바뀌면 글자를 다시 쓴다. */
  sync(): void {
    this.key = "";
  }

  toggle(on = !this.open): void {
    // 보고 닫았으면 더는 새것이 아니다
    if (!on && this.open) this.fresh.clear();
    this.open = on;
    this.key = "";
    if (!on) this.growth.forget();
    this.root.classList.toggle("on", on);
    document.body.classList.toggle("bagged", on);
  }

  /** 고를 성장이 있는 사람의 성장을 바로 연다. */
  grow(who: number): void {
    this.whose = who;
    this.tab = "성장";
    this.toggle(true);
  }

  /** party는 조종하는 캐릭터를 포함한 일행. camp면 고른 성장을 바꿀 수 있다. */
  update(self: EntityState, party: EntityState[] = [self], camp = false, rack: number[][] = []): void {
    this.rack = rack;
    this.party = party;
    this.track([...self.bag, ...party.flatMap((e) => Object.values(e.gear ?? {}).filter((g): g is ItemId => !!g))]);
    const me = party.find((e) => e.id === this.whose) ?? self;
    if (!this.open || !me.gear || !me.hero) return;
    const calm = me.mode !== "combat";
    const key = JSON.stringify([this.tab, this.filter, this.pick, me.level, me.xp, me.gold, me.potions, me.flasks, me.food, me.rests, me.gear, me.bag, me.maxHp, me.hp, me.bonusWait > 0, me.hero, calm, me.slots, me.ki, me.buffs.map((b) => b.id), me.id, self.id, party.map((e) => [e.id, pending(e.hero, e.level)]), camp, me.guise, rack, [...this.fresh]]);
    if (key === this.key) return;
    // 다시 그려도 누르고 있던 단추에 초점이 남게 한다
    const at = (document.activeElement as HTMLElement | null)?.dataset?.f;
    this.key = key;
    const was = new Map([...this.body.querySelectorAll<HTMLElement>("[data-s]")].map((e) => [e.dataset.s, e.scrollTop]));
    const tabs = el("div", "tabs"), purse = el("span", "purse");
    for (const t of ["가방", "기술", "성장", "인물"] as Tab[]) {
      const b = btn(t === this.tab ? "on" : "", t, () => (this.tab = t));
      b.dataset.f = `tab-${t}`;
      if (t === "성장" && pending(me.hero, me.level)) b.append(el("i", "dot"));
      tabs.append(b);
    }
    purse.append(icon("gold", 1), el("b", "", String(me.gold)));
    purse.title = "금화";
    this.who = me.id;
    this.head.replaceChildren(tabs, purse, btn("close", TOUCH ? "닫기" : "닫기 Esc", () => this.toggle(false)));
    this.body.className = `body ${this.tab === "가방" ? "three" : "two"}`;
    this.body.replaceChildren(this.person(me, party), ...(this.tab === "가방" ? this.items(me, calm) : [this.tab === "기술" ? this.skills(me) : this.tab === "성장" ? this.growth.draw(me, calm, camp) : this.story(me)]));
    for (const e of this.body.querySelectorAll<HTMLElement>("[data-s]")) e.scrollTop = was.get(e.dataset.s) ?? 0;
    if (at) this.root.querySelector<HTMLElement>(`[data-f="${at}"]`)?.focus({ preventScroll: true });
  }

  /** 다른 판을 열었다. 거기서 지닌 것은 모두 본래 있던 것이다. */
  forget(): void {
    this.known = null;
    this.fresh.clear();
  }
  private track(all: ItemId[]): void {
    if (!this.known) return void (this.known = new Set(all));
    for (const id of all) if (!this.known.has(id)) this.known.add(id), this.fresh.add(id);
  }

  private who = 0;

  /** 왼쪽: 누구인지, 찬 것, 능력치, 싸움의 숫자. */
  private rack: number[][] = [];
  /** 벗겨 온 남의 옷. 누르면 걸치고, 다시 누르면 벗는다. */
  private suits(me: EntityState): HTMLElement | null {
    const box = el("div", "suits"), calm = me.mode !== "combat";
    SUIT_IDS.forEach((s, i) => {
      const all = this.rack.filter((r) => r[0] === i), on = me.guise === s, free = all.filter((r) => !r[2]).length, red = on ? all.some((r) => r[2] === me.id && r[1]) : free > 0 && all.every((r) => r[2] || r[1]);
      if (!all.length && !on) return;
      const b = btn(`suit${on ? " on" : ""}`, "", () => this.act({ kind: "guise", suit: on ? null : s, who: me.id })), t = el("span", "t");
      b.dataset.f = `suit-${s}`;
      b.title = SUITS[s].note;
      b.disabled = !calm || (!on && !free);
      t.append(el("b", "", SUITS[s].name), el("small", red ? "red" : "", `${on ? "걸치고 있다" : free ? `${free}벌` : "남은 옷이 없다"}${red ? " · 피가 묻었다" : ""}`));
      b.append(icon(s, 2), t);
      box.append(b);
    });
    return box.children.length ? box : null;
  }

  private person(me: EntityState, party: EntityState[]): HTMLElement {
    const box = el("section", "person"), h = me.hero!, who = el("div", "who"), mates = el("div", "mates");
    box.dataset.s = `person-${me.id}`;
    if (party.length > 1)
      for (const e of [...party].sort((a, b) => Number(!!a.who) - Number(!!b.who) || a.id - b.id)) {
        const b = btn(e.id === me.id ? "on" : "", e.hero?.name ?? "", () => ((this.whose = e.id), (this.pick = null)));
        b.dataset.f = `mate-${e.id}`;
        if (pending(e.hero, e.level)) b.append(el("i", "dot"));
        mates.append(b);
      }
    if (party.length > 1) box.append(mates);
    who.append(el("b", "", h.name), el("span", "", `${RACES[h.race].name} ${CLASSES[h.cls].name}${h.grow?.path ? ` · ${PATHS[h.grow.path].name}` : ""} · 레벨 ${me.level}`));
    box.append(who);
    const s = sheetOf(me.kind, me.level, me.gear, me.hero), next = LEVEL_XP[me.level], from = LEVEL_XP[me.level - 1];
    const worn = el("div", "worn");
    for (const k of Object.keys(SLOT_NAME) as SlotName[]) {
      const id = me.gear![k], b = btn(`gearslot${id ? "" : " none"}${id && this.pick === id ? " on" : ""}`, "", () => ((this.pick = id), (this.tab = "가방")));
      const pic = el("span", "cell"), t = el("span", "t");
      b.dataset.f = `worn-${k}`;
      if (id) pic.append(icon(id, 2));
      t.append(el("small", "", SLOT_NAME[k]), el("b", "", id ? ITEMS[id].name : "비어 있음"));
      b.disabled = !id;
      b.append(pic, t);
      worn.append(b);
    }
    const xp = el("div", "xp"), fill = el("i", "");
    fill.style.width = `${next ? Math.max(0, Math.min(100, (100 * (me.xp - from)) / (next - from))) : 100}%`;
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
    const suits = this.suits(me);
    box.append(worn, ...(suits ? [suits] : []), el("small", "xpt", next ? `경험치 ${me.xp} / ${next}` : `경험치 ${me.xp} · 가장 높은 레벨`), xp, abil, nums);
    return box;
  }

  /** 가운데의 목록과 오른쪽의 설명. */
  private items(me: EntityState, calm: boolean): HTMLElement[] {
    const box = el("section", "items"), bar = el("div", "filter"), list = el("div", "list");
    list.dataset.s = `list-${this.filter}-${me.id}`;
    for (const [f, name] of [["전체", "전체"], ...KINDS] as [Filter, string][]) {
      const b = btn(f === this.filter ? "on" : "", name, () => (this.filter = f));
      b.dataset.f = `filter-${f}`;
      bar.append(b);
    }
    const goods = ([["potion", me.potions], ["flask", me.flasks], ...FOOD_IDS.map((id) => [id, me.food[id] ?? 0]), ["gold", me.gold]] as [Pick, number][]).filter(([, n]) => n > 0);
    const has = (f: Filter): Pick[] => (f === "소모품" ? goods.map(([id]) => id) : me.bag.filter((id) => ITEMS[id].slot === f).sort((a, b) => Number(!canUse(me.hero!, a)) - Number(!canUse(me.hero!, b))));
    const shown = KINDS.filter(([f]) => this.filter === "전체" || this.filter === f), all = shown.flatMap(([f]) => has(f));
    if (this.pick && !all.includes(this.pick) && !Object.values(me.gear!).includes(this.pick as ItemId)) this.pick = null;
    if (!this.pick) this.pick = all.find((id) => this.fresh.has(id as ItemId)) ?? all[0] ?? me.gear!.weapon;
    for (const [f, name] of shown) {
      const ids = has(f);
      if (!ids.length) continue;
      const grid = el("div", "grid");
      for (const id of ids) grid.append(this.row(me, id, calm, goods.find((q) => q[0] === id)?.[1] ?? 0));
      list.append(el("h4", "", name), grid);
    }
    if (!all.length) list.append(el("p", "none", this.filter === "전체" ? "가방이 비어 있다." : "지닌 것이 없다."));
    box.append(bar, list);
    return [box, this.detail(me, calm)];
  }

  /** 목록의 한 칸: 그림, 이름, 한 줄 숫자. 찬 것보다 나으면 ▲. */
  private row(me: EntityState, id: Pick, calm: boolean, n: number): HTMLElement {
    const gear = id in ITEMS ? (id as ItemId) : null, bad = !!gear && !canUse(me.hero!, gear);
    const b = btn(`row${id === this.pick ? " on" : ""}${bad ? " bad" : ""}`, "", () => (this.pick = id)), pic = el("span", "cell"), t = el("span", "t"), sub = el("small", "");
    b.dataset.f = `cell-${id}`;
    pic.append(icon(id as IconName, 2));
    if (gear) {
      const slot = ITEMS[gear].slot, mine = me.gear![slot], then = sheetOf(me.kind, me.level, { ...me.gear!, [slot]: gear }, me.hero);
      sub.textContent = bad ? "다룰 줄 모른다" : brief(gear, then);
      if (!bad) {
        const f = facts(gear, then)[0], o = mine ? facts(mine, sheetOf(me.kind, me.level, me.gear, me.hero))[0] : null, d = o && o[0] !== f[0] ? 0 : f[2] - (o?.[2] ?? 0);
        if (Math.abs(d) > 1e-6) sub.append(el("i", d > 0 ? "up" : "down", d > 0 ? "▲" : "▼"));
        const wear = () => this.act({ kind: "equip", item: gear, who: this.who });
        if (calm) b.addEventListener("dblclick", wear), b.addEventListener("contextmenu", wear);
      }
    } else sub.textContent = isFood(id) ? `${n}개 · 배 ${FOODS[id].fill}` : `${n}개`;
    t.append(el("b", "", this.nameOf(id)), sub);
    b.append(pic, t);
    if (gear && this.fresh.has(gear)) b.append(el("em", "new", "새것"));
    return b;
  }

  private nameOf(id: Pick): string {
    return id === "potion" ? "회복 물약" : id === "flask" ? "화염병" : id === "gold" ? "금화" : isFood(id) ? FOODS[id].name : ITEMS[id].name;
  }

  /** 고른 것의 설명. 가방에 든 장비면 찬 것과 견준다. */
  private detail(me: EntityState, calm: boolean): HTMLElement {
    const side = el("section", "detail"), box = el("div", "about"), foot = el("div", "foot"), id = this.pick;
    box.dataset.s = `about-${id}`;
    side.append(box, foot);
    if (!id) return side;
    const pic = el("div", "cell"), t = el("div", "t"), top = el("div", "top");
    pic.append(icon(id as IconName));
    top.append(pic, t);
    box.append(top);
    if (!(id in ITEMS)) {
      const eats = isFood(id) ? FOODS[id] : null, about: [string, number] = eats ? [`${eats.note} 야영지의 저녁상에 올리면 배를 ${eats.fill}만큼 채운다. 여덟이면 푹 쉰다.`, me.food[id as FoodId] ?? 0] : ({ potion: ["2d4+2만큼 회복한다. 쓰면 한 라운드 동안 보조 행동을 쉰다.", me.potions], flask: ["던지면 깨지며 불이 번진다. 기름과 나무통에 옮겨붙는다.", me.flasks], gold: ["장비와 먹을 것을 사고, 값을 치러야 할 때 쓴다. 가게는 판달린에 있다.", me.gold] } as Record<string, [string, number]>)[id];
      t.append(el("b", "", this.nameOf(id)), el("small", "", `${eats ? (eats.meat ? "먹을 것 · 고기" : "먹을 것") : "소모품"} · ${about[1]}개`));
      box.append(el("p", "note", about[0]));
      const key = (a: Act) => settings.key(a);
      if (id === "potion" && !me.bot) {
        const b = btn("do", `마시기 (${key("potion")})`, () => this.act({ kind: "potion" }));
        b.disabled = me.potions <= 0 || me.hp >= me.maxHp || me.bonusWait > 0;
        b.dataset.f = "do";
        foot.append(b);
      } else if (id === "flask") foot.append(el("small", "", `${settings.by("flask")} 꺼내 들고, ${settings.with("attack", "으로", "로")} 던진다`));
      return side;
    }
    const it = ITEMS[id as ItemId], worn = me.gear![it.slot] === id, can = canUse(me.hero!, id as ItemId);
    const now = sheetOf(me.kind, me.level, me.gear, me.hero), then = sheetOf(me.kind, me.level, { ...me.gear!, [it.slot]: id }, me.hero);
    const sort = it.weapon ? SKILL[it.weapon.skill] : it.weight !== undefined ? WEIGHT[it.weight] : SLOT_NAME[it.slot];
    t.append(el("b", "", it.name), el("small", "", sort));
    box.append(el("p", "note", it.note));
    const table = el("dl", "facts"), mine = me.gear![it.slot], was = mine && !worn ? facts(mine, now) : null, old = was && was[0][0] === facts(id as ItemId, then)[0][0] ? was : null;
    if (can || worn)
      facts(id as ItemId, then).forEach(([k, v, n], i) => {
        const dd = el("dd", "", v), d = old ? n - old[i][2] : 0;
        if (old && Math.abs(d) > 1e-6) dd.append(el("i", d > 0 ? "up" : "down", d > 0 ? "▲" : "▼"), el("small", "", old[i][1]));
        table.append(el("dt", "", k), dd);
      });
    box.append(table);
    if (old && can) box.append(el("small", "vs", `작은 글자는 지금 찬 ${ITEMS[mine!].name}의 값`));
    if (!can && !worn) foot.append(el("p", "cannot", `${CLASSES[me.hero!.cls].name}는 다룰 줄 모른다`.replace(/([가-힣])는/, (_, c: string) => c + ((c.charCodeAt(0) - 0xac00) % 28 ? "은" : "는"))), ...this.others(me, id as ItemId));
    else if (!worn) {
      const b = btn("do", calm ? "차기" : "싸우는 동안에는 바꿀 수 없다", () => this.act({ kind: "equip", item: id as ItemId, who: this.who }));
      b.disabled = !calm;
      b.dataset.f = "do";
      foot.append(b, ...(calm && !TOUCH ? [el("small", "", "두 번 누르거나 오른쪽 클릭하면 바로 찬다")] : []));
    } else foot.append(el("small", "", "지금 차고 있다"));
    return side;
  }

  /** 내가 못 쓰는 것을 쓸 수 있는 일행. */
  private others(me: EntityState, id: ItemId): HTMLElement[] {
    const able = this.party.filter((e) => e.id !== me.id && e.hero && canUse(e.hero, id)).map((e) => e.hero!.name);
    return able.length ? [el("small", "", `${josa(able.join(", "), "은", "는")} 다룰 수 있다`)] : [];
  }

  private skills(me: EntityState): HTMLElement {
    const box = el("section", "skills");
    box.dataset.s = "skills";
    if (me.slots[1]) box.append(el("p", "pool", `주문 슬롯 ${me.slots[0]} / ${me.slots[1]} · 휴식하면 ${me.hero!.cls === "warlock" || sheetOf(me.kind, me.level, me.gear, me.hero).perks.renew ? "모두" : "절반이"} 돌아온다`));
    if (me.ki[1]) box.append(el("p", "pool", `기 ${me.ki[0]} / ${me.ki[1]} · 휴식하면 모두 돌아온다`));
    me.arts.forEach((a, i) => {
      const d = SKILLS[a.id], last = i === me.arts.length - 1, r = el("div", "skill"), pic = el("div", "cell"), t = el("div", "t"), tags = el("small", "");
      pic.append(glyph(d.glyph, d.tint, 3));
      tags.textContent = toll(me, i);
      const sum = aimNote(me, a.id);
      t.append(el("b", "", d.name), tags, el("span", "note", d.note));
      if (sum) t.append(el("span", "sum", sum));
      r.append(pic, t, el("kbd", "", settings.short(settings.key(last ? "bonus" : (`skill${i + 1}` as Act)))));
      box.append(r);
    });
    return box;
  }

  private story(me: EntityState): HTMLElement {
    const box = el("section", "story"), h = me.hero!, r = RACES[h.race], b = BACKS[h.back], role = ROLES[h.role];
    box.dataset.s = "story";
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
