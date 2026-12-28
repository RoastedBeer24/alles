// 메인 화면과 캐릭터 만들기. 뒤에는 야영지의 장면이 그대로 흐르고, 만드는 캐릭터가 그 안에 서 있다.

import { glyph } from "../art/icons";
import { type ClassId, CLASSES, SKILLS, type SkillId } from "../sim/classes";
import { type Abil, ABIL_NAME, ABIL_NOTE, ABILS, type Abils, type BackId, BACKS, BUDGET, DEFAULT_HERO, HAIR_COLORS, HAIRS, type Hero, MAX_SCORE, MIN_SCORE, modOf, type RaceId, RACES, type RoleId, ROLES, rollScores, spent } from "../sim/hero";
import { gearFor, ITEMS, maxHpOf, sheetOf } from "../sim/items";
import { Dice } from "../sim/rng";
import { btn, el, signed } from "./dom";
import { MOST, Roster } from "./roster";

const STEPS = ["종족", "클래스", "배경", "능력치", "외형"] as const;
type Step = (typeof STEPS)[number];
const NAMES: Partial<Record<RaceId, string[]>> & { any: string[] } = {
  any: ["아렌", "미라", "토빈", "세라", "다린", "엘로웬", "카엘", "리아", "로완나", "베릭"],
  dwarf: ["브루노르", "헬가", "토르딘", "디사"], halfling: ["메리", "코라", "핀", "로지"], gnome: ["님블", "틸리", "보딘", "엘라"],
  dragonborn: ["아르잔", "나라", "발라사르", "소라"], halforc: ["그룸", "쇼타", "둠라", "카르가"], tiefling: ["모르데스", "크리엘라", "아카디", "네메이아"], drow: ["드리즌", "비에르나", "솔라우핀", "일바라"],
};
const pickOf = <T,>(list: readonly T[]): T => list[Math.floor(Math.random() * list.length)];

/** 만드는 중인 캐릭터. 능력치는 종족 보너스를 더하기 전의 값으로 들고 있는다. */
interface Draft extends Omit<Hero, "abil"> {
  raw: Abils;
  two: Abil;
  one: Abil;
  /** 주사위로 굴렸으면 그 눈들. 점수 배분이면 null. */
  rolled: boolean;
}
const finish = (d: Draft): Hero => {
  const { raw, two, one, rolled: _, ...h } = d;
  return { ...h, name: h.name.trim() || "여행자", abil: Object.fromEntries(ABILS.map((a) => [a, raw[a] + (a === two ? 2 : 0) + (a === one ? 1 : 0)])) as Abils };
};
const draftFor = (h: Hero): Draft => {
  const c = CLASSES[h.cls];
  return { ...h, raw: { ...c.base }, two: c.boost[0], one: c.boost[1], rolled: false };
};

export class Title {
  readonly root = el("div", "title-screen");
  readonly roster = new Roster();
  open = false;
  private page: "menu" | "pick" | "make" = "menu";
  private step: Step = "종족";
  private draft: Draft = draftFor(DEFAULT_HERO);
  /** 능력치를 손댔으면 클래스를 바꿔도 그대로 둔다. */
  private touched = false;
  private armed = false;
  private swap: Abil | null = null;
  private asked: Hero | null = null;
  onStart: (h: Hero) => void = () => {};
  /** 보여 줄 캐릭터가 바뀌었다. */
  onShow: (h: Hero, making: boolean, armed: boolean) => void = () => {};
  onTurn: (by: number) => void = () => {};
  onOptions: () => void = () => {};

  constructor() {
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    // 빈 곳을 끌면 캐릭터가 돈다
    let x = 0, on = false;
    this.root.addEventListener("pointerdown", (e) => {
      if (this.page !== "make" || (e.target as HTMLElement).closest("button, input, .card-panel")) return;
      on = true;
      x = e.clientX;
      this.root.setPointerCapture(e.pointerId);
    });
    this.root.addEventListener("pointermove", (e) => on && (this.onTurn((e.clientX - x) * 0.012), (x = e.clientX)));
    for (const k of ["pointerup", "pointercancel"] as const) this.root.addEventListener(k, () => (on = false));
  }

  show(): void {
    this.open = true;
    this.root.classList.add("on");
    this.go("menu");
  }

  hide(): void {
    this.open = false;
    this.root.classList.remove("on");
  }

  /** Esc: 한 단계 뒤로. 이미 처음이면 false. */
  back(): boolean {
    if (this.page === "menu") return false;
    this.go("menu");
    return true;
  }

  private go(page: typeof this.page): void {
    this.page = page;
    this.asked = null;
    this.tell();
    this.draw();
  }
  private tell(): void {
    this.onShow(this.page === "make" ? finish(this.draft) : (this.roster.list[0] ?? DEFAULT_HERO), this.page === "make", this.armed);
  }

  private start(h: Hero): void {
    this.roster.use(h);
    this.onStart(h);
  }

  private make(): void {
    this.draft = draftFor({ ...DEFAULT_HERO, name: "", sex: pickOf(["f", "m"] as const) });
    this.draft.hair = this.draft.sex === "f" ? "long" : "short";
    this.touched = this.armed = false;
    this.step = "종족";
    this.go("make");
  }

  // ---- 메인 화면

  private draw(): void {
    // 다시 그려도 누르고 있던 단추와 이름 칸에 초점이 남게 한다
    const f = (document.activeElement as HTMLElement | null)?.dataset?.f, scroll = this.root.querySelector(".scroll")?.scrollTop ?? 0;
    this.root.dataset.page = this.page;
    this.root.replaceChildren(...(this.page === "make" ? this.maker() : [this.front()]));
    if (f) this.root.querySelector<HTMLElement>(`[data-f="${f}"]`)?.focus();
    const s = this.root.querySelector(".scroll");
    if (s) s.scrollTop = scroll;
  }

  private who(h: Hero): string {
    return `${RACES[h.race].name} ${CLASSES[h.cls].name} · ${BACKS[h.back].name}`;
  }

  private front(): HTMLElement {
    const box = el("div", "front"), list = this.roster.list, last = list[0];
    const logo = el("div", "logo");
    logo.append(el("h1", "", "alles"), el("p", "", "습격당한 상단의 생존자"));
    box.append(logo);
    const nav = el("nav", "");
    if (this.page === "menu") {
      if (last) {
        const b = btn("main", "", () => this.start(last));
        b.append(el("b", "", "모험을 떠난다"), el("small", "", `${last.name} · ${this.who(last)}`));
        nav.append(b);
      }
      nav.append(btn(last ? "" : "main", "새 캐릭터 만들기", () => this.make()));
      if (list.length > 1 || last) nav.append(btn("", "캐릭터 고르기", () => this.go("pick")));
      if (!last) nav.append(btn("", "준비된 캐릭터로 바로 시작", () => this.onStart(DEFAULT_HERO)));
      nav.append(btn("", "설정", () => this.onOptions()));
    } else {
      for (const h of list) {
        const r = el("div", "saved"), go = btn("", "", () => this.start(h)), sure = this.asked === h;
        go.append(el("b", "", h.name), el("small", "", this.who(h)));
        r.append(go, btn(`drop${sure ? " sure" : ""}`, sure ? "정말 지운다" : "지우기", () => {
          if (sure) this.roster.drop(h), this.roster.list.length ? this.go("pick") : this.go("menu");
          else (this.asked = h), this.draw();
        }));
        nav.append(r);
      }
      nav.append(btn("", "돌아가기", () => this.go("menu")));
    }
    box.append(nav, el("p", "fine", this.roster.kept ? `캐릭터는 이 브라우저에 ${MOST}명까지 저장된다. 레벨과 장비는 아직 이어지지 않는다.` : "이 페이지에서는 저장이 막혀 있어, 창을 닫으면 캐릭터가 사라진다."));
    return box;
  }

  // ---- 캐릭터 만들기

  /** 값을 바꾸고 다시 보여 준다. */
  private set(p: Partial<Draft>): void {
    Object.assign(this.draft, p);
    this.tell();
    this.draw();
  }

  private option(f: string, on: boolean, name: string, note: string, act: () => void, pic?: HTMLElement): HTMLElement {
    const b = btn(`option${on ? " on" : ""}`, "", act), t = el("span", "t");
    b.dataset.f = f;
    b.setAttribute("aria-pressed", String(on));
    if (pic) b.append(pic);
    t.append(el("b", "", name));
    if (note) t.append(el("small", "", note));
    b.append(t);
    return b;
  }

  private maker(): HTMLElement[] {
    const d = this.draft, left = el("section", "card-panel left"), tabs = el("div", "steps"), body = el("div", "scroll"), i = STEPS.indexOf(this.step);
    STEPS.forEach((s, n) => {
      const b = btn(s === this.step ? "on" : "", s, () => ((this.step = s), this.draw()));
      b.dataset.f = `step-${n}`;
      tabs.append(b);
    });
    ({ 종족: () => this.races(body), 클래스: () => this.classes(body), 배경: () => this.pasts(body), 능력치: () => this.scores(body), 외형: () => this.looks(body) })[this.step]();
    const over = spent(d.raw) > BUDGET && !d.rolled, foot = el("div", "foot"), to = (n: number) => ((this.step = STEPS[n]), this.draw());
    foot.append(btn("", i ? "이전" : "그만두기", () => (i ? to(i - 1) : this.go("menu"))));
    if (i < STEPS.length - 1) {
      const b = btn("next", "다음", () => to(i + 1));
      b.dataset.f = "next";
      foot.append(b);
    }
    left.append(tabs, body, foot);

    const right = el("section", "card-panel right"), h = finish(d), c = CLASSES[d.cls], gear = gearFor(h), s = sheetOf("player", 1, gear, h);
    const name = el("input", "name");
    Object.assign(name, { value: d.name, maxLength: 12, placeholder: "이름을 적는다", type: "text" });
    name.dataset.f = "name";
    name.setAttribute("aria-label", "이름");
    name.addEventListener("input", () => (d.name = name.value));
    const named = el("div", "named");
    named.append(name, btn("", "아무 이름", () => this.set({ name: pickOf([...(NAMES[d.race] ?? []), ...(NAMES[d.race] ? [] : NAMES.any)]) })));
    right.append(named, el("p", "who", `${RACES[d.race].name} ${c.name}`), el("p", "dim", `${BACKS[d.back].name} 출신 · 상단의 ${ROLES[d.role].name}`));
    const nums = el("dl", "nums");
    const facts: [string, string][] = [["체력", String(maxHpOf(h, 1))], ["방어도", String(s.ac)], ["명중", signed(s.hit)], ["피해", `${s.dice[0]}d${s.dice[1]}${s.mod ? signed(s.mod) : ""}`]];
    if (c.cast) facts.push(["주문 난이도", String(s.magic.dc)], ["주문 슬롯", String(s.slots)]);
    if (s.ki) facts.push(["기", String(s.ki)]);
    for (const [k, v] of facts) nums.append(el("dt", "", k), el("dd", "", v));
    right.append(nums, el("h4", "", "처음 지닌 것"), el("p", "dim", [gear.weapon && ITEMS[gear.weapon].name, gear.armor && ITEMS[gear.armor].name, ROLES[d.role].kit].filter(Boolean).join(", ")), el("h4", "", "1레벨의 기술"));
    const arts = el("div", "arts");
    for (const id of [...s.skills, s.bonus!] as SkillId[]) arts.append(this.skill(id, id === s.bonus));
    right.append(arts);
    const go = btn("main", "이 캐릭터로 떠난다", () => !over && this.start(finish(this.draft)));
    go.disabled = over;
    right.append(go);

    const tools = el("div", "tools"), arm = btn(this.armed ? "on" : "", "무기 들기", () => ((this.armed = !this.armed), this.tell(), this.draw()));
    arm.setAttribute("aria-pressed", String(this.armed));
    tools.append(btn("", "◀ 돌리기", () => this.onTurn(-0.6)), arm, btn("", "돌리기 ▶", () => this.onTurn(0.6)), btn("", "아무렇게나", () => this.shuffle()));
    return [left, tools, right];
  }

  private skill(id: SkillId, bonus: boolean): HTMLElement {
    const d = SKILLS[id], r = el("div", "art"), t = el("span", "t");
    t.append(el("b", "", d.name + (bonus ? " (보조)" : "")), el("small", "", d.note));
    r.append(glyph(d.glyph, d.tint, 2), t);
    return r;
  }

  private shuffle(): void {
    const race = pickOf(Object.keys(RACES) as RaceId[]), cls = pickOf(Object.keys(CLASSES) as ClassId[]), sex = pickOf(["f", "m"] as const);
    this.touched = false;
    const d = draftFor({ ...DEFAULT_HERO, race, cls, sex, name: pickOf(NAMES[race] ?? NAMES.any), back: pickOf(Object.keys(BACKS) as BackId[]), role: pickOf(Object.keys(ROLES) as RoleId[]), skin: Math.floor(Math.random() * 6), hair: pickOf(HAIRS)[0], hairColor: Math.floor(Math.random() * HAIR_COLORS.length) });
    this.set(d);
  }

  private races(box: HTMLElement): void {
    const d = this.draft, r = RACES[d.race], g = el("div", "choices");
    for (const id of Object.keys(RACES) as RaceId[]) g.append(this.option(`race-${id}`, id === d.race, RACES[id].name, RACES[id].trait, () => this.set({ race: id })));
    const sex = el("div", "pair");
    sex.append(this.option("sex-f", d.sex === "f", "여성", "", () => this.set({ sex: "f" })), this.option("sex-m", d.sex === "m", "남성", "", () => this.set({ sex: "m" })));
    const about = el("div", "about");
    about.append(el("b", "", r.name), el("p", "", r.note), el("p", "gold", `${r.trait}: ${r.traitNote}`));
    box.append(g, about, el("h4", "", "성별"), sex);
  }

  private classes(box: HTMLElement): void {
    const d = this.draft, c = CLASSES[d.cls], g = el("div", "choices");
    for (const id of Object.keys(CLASSES) as ClassId[])
      g.append(this.option(`cls-${id}`, id === d.cls, CLASSES[id].name, `${ABIL_NAME[CLASSES[id].cast ?? CLASSES[id].main]} · d${CLASSES[id].die}`, () => {
        const k = CLASSES[id];
        this.set({ cls: id, ...(this.touched ? {} : { raw: { ...k.base }, two: k.boost[0], one: k.boost[1] }) });
      }));
    const about = el("div", "about");
    about.append(el("b", "", c.name), el("p", "", c.note), el("p", "gold", `잘 견디는 내성: ${c.saves.map((a) => ABIL_NAME[a]).join(", ")}`));
    box.append(g, about, el("h4", "", "배우는 기술"));
    for (const id of [...c.skills, c.bonus]) {
      const r = this.skill(id, id === c.bonus), l = SKILLS[id].level;
      if (l) r.append(el("em", "", `${l}레벨`));
      box.append(r);
    }
  }

  private pasts(box: HTMLElement): void {
    const d = this.draft, a = el("div", "choices"), b = el("div", "choices");
    for (const id of Object.keys(BACKS) as BackId[]) a.append(this.option(`back-${id}`, id === d.back, BACKS[id].name, BACKS[id].skills.join(", "), () => this.set({ back: id })));
    for (const id of Object.keys(ROLES) as RoleId[]) b.append(this.option(`role-${id}`, id === d.role, ROLES[id].name, ROLES[id].kit, () => this.set({ role: id })));
    const say = (t: string) => {
      const p = el("div", "about");
      p.append(el("p", "", t));
      return p;
    };
    box.append(el("h4", "", "상단에 오기 전의 삶"), a, say(BACKS[d.back].note), el("h4", "", "상단에서 맡은 일"), b, say(ROLES[d.role].note));
  }

  private scores(box: HTMLElement): void {
    const d = this.draft, left = BUDGET - spent(d.raw), way = el("div", "pair"), c = CLASSES[d.cls];
    way.append(
      this.option("way-buy", !d.rolled, "점수 배분", "27점을 나눈다", () => ((this.touched = false), this.set({ rolled: false, raw: { ...c.base }, two: c.boost[0], one: c.boost[1] }))),
      this.option("way-roll", d.rolled, "주사위", "4d6에서 가장 낮은 눈을 뺀다", () => this.roll()),
    );
    box.append(way);
    const top = el("div", "points");
    if (d.rolled) top.append(el("span", "", this.swap ? `${ABIL_NAME[this.swap]}과 바꿀 능력치를 누른다` : "두 능력치를 차례로 누르면 서로 바뀐다"), btn("", "다시 굴리기", () => this.roll()));
    else top.append(el("span", "", "남은 점수"), el("b", left ? "" : "done", String(left)), btn("", "추천대로", () => ((this.touched = false), this.set({ raw: { ...c.base }, two: c.boost[0], one: c.boost[1] }))));
    box.append(top);
    const head = el("div", "score head");
    head.append(el("span", ""), el("span", ""), el("small", "", "+2"), el("small", "", "+1"), el("small", "", "최종"));
    box.append(head);
    for (const a of ABILS) {
      const r = el("div", `score${a === (c.cast ?? c.main) || a === c.main ? " key" : ""}`), n = el("span", "n"), t = el("span", "step"), v = d.raw[a], sum = v + (d.two === a ? 2 : 0) + (d.one === a ? 1 : 0);
      n.append(el("b", "", ABIL_NAME[a]), el("small", "", ABIL_NOTE[a]));
      if (d.rolled) {
        const b = btn(this.swap === a ? "on die" : "die", String(v), () => {
          if (!this.swap || this.swap === a) return (this.swap = this.swap ? null : a), this.draw();
          const raw = { ...d.raw, [a]: d.raw[this.swap], [this.swap]: d.raw[a] };
          this.swap = null;
          this.touched = true;
          this.set({ raw });
        });
        b.dataset.f = `swap-${a}`;
        t.append(b);
      } else {
        const by = (k: number) => {
          const raw = { ...d.raw, [a]: v + k };
          const b = btn("", k > 0 ? "+" : "−", () => ((this.touched = true), this.set({ raw })));
          b.dataset.f = `${a}${k}`;
          b.setAttribute("aria-label", `${ABIL_NAME[a]} ${k > 0 ? "올리기" : "내리기"}`);
          b.disabled = v + k < MIN_SCORE || v + k > MAX_SCORE || (k > 0 && spent(raw) > BUDGET);
          return b;
        };
        t.append(by(-1), el("b", "", String(v)), by(1));
      }
      const mark = (k: "two" | "one") => {
        const b = btn(`mark${d[k] === a ? " on" : ""}`, "", () => {
          // 같은 곳에 둘 다 줄 수는 없다. 겹치면 서로 자리를 바꾼다.
          const other = k === "two" ? "one" : "two";
          this.touched = true;
          this.set({ [k]: a, ...(d[other] === a ? { [other]: d[k] } : {}) } as Partial<Draft>);
        });
        b.dataset.f = `${k}-${a}`;
        b.setAttribute("aria-label", `${ABIL_NAME[a]}에 ${k === "two" ? "+2" : "+1"}`);
        b.setAttribute("aria-pressed", String(d[k] === a));
        return b;
      };
      const total = el("span", "sum");
      total.append(el("b", "", String(sum)), el("small", "", signed(modOf(sum))));
      r.append(n, t, mark("two"), mark("one"), total);
      box.append(r);
    }
  }

  private roll(): void {
    const c = CLASSES[this.draft.cls], nums = rollScores(new Dice(Math.floor(Math.random() * 2 ** 31))), order = [...ABILS].sort((a, b) => c.base[b] - c.base[a]);
    this.swap = null;
    this.touched = true;
    this.set({ rolled: true, raw: Object.fromEntries(order.map((a, i) => [a, nums[i]])) as Abils, two: c.boost[0], one: c.boost[1] });
  }

  private looks(box: HTMLElement): void {
    const d = this.draft, r = RACES[d.race];
    const chips = (name: string, list: string[], now: number, set: (i: number) => void) => {
      const g = el("div", "chips");
      list.forEach((c, i) => {
        const b = btn(i === now ? "on" : "", "", () => set(i));
        b.style.background = c;
        b.dataset.f = `${name}-${i}`;
        b.setAttribute("aria-label", `${name} ${i + 1}`);
        b.setAttribute("aria-pressed", String(i === now));
        g.append(b);
      });
      return g;
    };
    box.append(el("h4", "", d.race === "dragonborn" ? "비늘 색" : "피부색"), chips("피부색", r.skins, Math.min(d.skin, r.skins.length - 1), (skin) => this.set({ skin })));
    if (d.race === "dragonborn") return void box.append(el("p", "dim", "드래곤본은 머리카락이 없다. 대신 볏과 뿔이 있다."));
    const g = el("div", "choices");
    for (const [id, name] of HAIRS) g.append(this.option(`hair-${id}`, id === d.hair, name, "", () => this.set({ hair: id })));
    box.append(el("h4", "", "머리 모양"), g);
    if (d.hair !== "bald" || (d.race === "dwarf" && d.sex === "m")) box.append(el("h4", "", "머리색"), chips("머리색", HAIR_COLORS, d.hairColor, (hairColor) => this.set({ hairColor })));
  }
}
