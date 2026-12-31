// 메인 화면과 캐릭터 만들기. 뒤에는 야영지의 장면이 그대로 흐르고, 만드는 캐릭터가 그 안에 서 있다.

import { GAINS, PATH_LEVEL, PATHS, pathsOf } from "../sim/growth";
import { mapName } from "../maps";
import { glyph } from "../art/icons";
import { BANGS, BEARDS, BROWS, BUILDS, CHARMS, DYES, EYE_COLORS, EYES, firstLooks, HAIR_COLORS, HAIRS, HEIGHTS, HORN_COLORS, HORNS, type Looks, MARKS, SCALE_COLORS } from "../sim/appearance";
import { type ClassId, CLASSES, SKILLS, type SkillId } from "../sim/classes";
import { type Abil, ABIL_NAME, ABIL_NOTE, ABILS, type Abils, type BackId, BACKS, BUDGET, DEFAULT_HERO, type Hero, MAX_SCORE, MIN_SCORE, modOf, type RaceId, RACES, type RoleId, ROLES, rollScores, spent } from "../sim/hero";
import { type Gear, gearFor, ITEMS, levelFor, maxHpOf, sheetOf } from "../sim/items";
import { Dice } from "../sim/rng";
import { type Save, turnTo } from "../sim/save";
import { PEOPLE } from "../story/cast";
import { DT } from "../sim/types";
import type { Mood } from "../story/types";
import type { Cloud, Live } from "../cloud/cloud";
import { btn, el, josa, signed } from "./dom";
import { MOST, Roster, type Slot } from "./roster";
import { TOUCH } from "./settings";
import { install, installable, onShield, wide, widens } from "./shield";
import { dropSave, readSave, readSpare, swapSpare } from "./saves";
import { tidyCode } from "../net/wire";

const STEPS = ["종족", "클래스", "배경", "능력치", "외형"] as const;
type Step = (typeof STEPS)[number];
/** 외형 칸의 갈래. 뿔과 비늘은 그런 종족에게만 있다. */
const PARTS = ["얼굴", "머리", "뿔과 비늘", "몸", "옷"] as const;
type Part = (typeof PARTS)[number];
const FACES: [Mood, string][] = [["calm", "평온"], ["smile", "미소"], ["laugh", "웃음"], ["wink", "윙크"], ["shy", "수줍음"], ["surprise", "놀람"], ["sad", "슬픔"], ["fight", "결의"], ["shout", "외침"], ["hurt", "아픔"]];
export interface Stand {
  /** 만들기 화면이다. */
  making: boolean;
  armed: boolean;
  /** 얼굴을 가까이 본다. */
  near: boolean;
  mood: Mood | null;
  /** 하던 진행이 있으면 그때 찬 장비. */
  gear?: Gear;
}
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
  private page: "menu" | "pick" | "make" | "join" | "club" = "menu";
  /** 로그인과 서버 저장. 주소로 여는 판에만 있다. */
  private cloud: Cloud | null = null;
  /** 로그인해야 하는 판이다. 구름이 아직 없어도 문은 닫혀 있다. */
  gated = false;
  /** 구름에 닿지 못한 까닭. */
  private dead = "";
  /** 판을 여는 중이면 그 까닭을 적은 글. */
  private waiting = "";
  private members: string[] | null = null;
  private mail = "";
  /** 들어가기: 적은 방 번호, 데려갈 캐릭터, 지금 어떤지. */
  private code = "";
  private bring: string | null = null;
  private news = "";
  private seeking = false;
  private step: Step = "종족";
  private draft: Draft = draftFor(DEFAULT_HERO);
  /** 능력치를 손댔으면 클래스를 바꿔도 그대로 둔다. */
  private touched = false;
  private armed = false;
  private part: Part = "얼굴";
  private mood = 0;
  /** 외형을 손댔으면 종족이나 성별을 바꿔도 그대로 둔다. */
  private dressed = false;
  /** 이미 만든 캐릭터의 외형만 고치는 중이면 그 캐릭터. */
  private editing: Slot | null = null;
  private swap: Abil | null = null;
  /** 한 번 더 누르면 하는 일. */
  private asked: { id: string; what: "drop" | "anew" | "back" } | null = null;
  /** save가 있으면 거기서 잇는다. game은 진행을 담을 이름이다. 남의 판을 이어받으면 캐릭터의 id와 다르다. */
  onStart: (s: Slot, game: string, save: Save | null) => void = () => {};
  /** 보여 줄 캐릭터가 바뀌었다. */
  onShow: (h: Hero, how: Stand) => void = () => {};
  onTurn: (by: number) => void = () => {};
  onOptions: () => void = () => {};
  /** 이 캐릭터로 code의 방에 들어간다. null이면 찾던 것을 그만둔다. */
  onJoin: (s: Slot | null, code: string) => void = () => {};

  constructor() {
    this.root.addEventListener("contextmenu", (e) => e.preventDefault());
    onShield(() => this.open && this.page === "menu" && this.draw());
    this.roster.onChange = () => this.open && this.page !== "make" && document.activeElement?.tagName !== "INPUT" && this.go(this.page);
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

  /** 구름이 생겼다. 로그인해야 놀 수 있다. */
  link(c: Cloud): void {
    this.cloud = c;
    this.refresh();
  }
  /** 게임의 파일을 받지 못했다. 받으면 저절로 나아지므로 메뉴는 그대로 쓴다. */
  warn(text: string): void {
    this.trouble = text;
    this.refresh();
  }
  private trouble = "";
  /** 구름에 닿지 못했다. */
  unlinked(why: string): void {
    this.dead = why;
    this.refresh();
  }
  /** 구름의 사정이 바뀌었다. 적고 있는 것이 있으면 건드리지 않는다. */
  refresh(): void {
    if (!this.open || this.waiting || this.page === "make" || this.page === "club") return;
    if (this.page === "join" && (this.seeking || document.activeElement?.tagName === "INPUT")) return;
    if (!this.inside) this.page = "menu";
    this.go(this.page);
  }
  private get inside(): boolean {
    return this.cloud ? this.cloud.where === "in" : !this.gated;
  }

  /** news가 있으면 들어가기 화면에서 그 까닭을 보여 준다. */
  show(news = ""): void {
    this.open = true;
    this.root.classList.add("on");
    this.seeking = false;
    this.waiting = "";
    this.news = news;
    this.go(news ? "join" : "menu");
  }

  /** 들어가지 못했다. */
  failed(news: string): void {
    this.seeking = false;
    this.news = news;
    this.draw();
  }

  hide(): void {
    this.open = false;
    this.root.classList.remove("on");
  }

  /** Esc: 한 단계 뒤로. 이미 처음이면 false. */
  back(): boolean {
    if (this.page === "menu") return false;
    // 만들던 것을 한 번에 버리지 않는다
    this.page === "make" ? this.undo() : this.home();
    return true;
  }

  /** 처음 화면으로. 방을 찾던 중이면 그만둔다. */
  private home(): void {
    if (this.seeking) this.onJoin(null, "");
    this.seeking = false;
    this.news = "";
    this.go("menu");
  }

  private go(page: typeof this.page): void {
    this.page = page;
    this.asked = null;
    this.tell();
    this.draw();
  }
  private tell(): void {
    const making = this.page === "make", dressing = making && this.step === "외형";
    const last = this.page === "join" ? this.guest : this.roster.list[0], save = !making && last ? this.saved(last) : null;
    this.onShow(making ? this.made() : (last?.hero ?? DEFAULT_HERO), { making, gear: save?.crew.find((c) => !c.who)?.gear, armed: this.armed, near: dressing && (this.part === "얼굴" || this.part === "머리" || this.part === "뿔과 비늘"), mood: dressing ? FACES[this.mood][0] : null });
  }
  /** 지금까지 고른 캐릭터. 고치는 중이면 이름과 외형만 바뀐다. */
  private made(): Hero {
    const old = this.editing?.hero;
    return old ? { ...old, name: this.draft.name.trim() || old.name, looks: this.draft.looks } : finish(this.draft);
  }

  /** 이 캐릭터로 떠난다. 하던 것이 있으면 이어서, anew면 처음부터. */
  private start(s: Slot, anew = false, game = s.id): void {
    const go = () => {
      if (anew) dropSave(game);
      this.roster.use(s);
      this.onStart(s, game, this.saved(s, game));
    };
    if (!this.cloud) return go();
    if (this.waiting) return;
    this.waiting = "판을 여는 중이다.";
    this.draw();
    void this.cloud.take(game, s.id, s.hero.name).then((l) => {
      this.waiting = "";
      if (!this.open) return;
      if (l) return this.taken(s, l);
      if (game !== s.id && !this.saved(s, game)) return this.go("pick");
      go();
    });
  }
  /** 이 캐릭터의 눈으로 본 진행. */
  private saved(s: Slot, game = s.id): Save | null {
    const save = readSave(game);
    return save && turnTo(save, s.id, game);
  }
  /** 다른 사람이 하고 있는 판이다. 방이 열려 있으면 바로 들어갈 수 있게 번호를 적어 준다. */
  private taken(s: Slot, l: Live): void {
    this.bring = s.id;
    this.code = l.code;
    this.news = l.code ? `지금 ${l.name}의 차례로 이 판이 열려 있다. 들어가면 함께한다.` : `지금 ${l.name}의 차례로 이 판을 하고 있다. 방을 열어 달라고 한 뒤 번호를 적는다.`;
    this.go("join");
  }

  private make(): void {
    this.draft = draftFor({ ...DEFAULT_HERO, name: "", race: "human", sex: pickOf(["f", "m"] as const) });
    this.draft.looks = firstLooks(this.draft.race, this.draft.sex);
    this.touched = this.armed = this.dressed = false;
    this.editing = null;
    this.mood = 0;
    this.step = "종족";
    this.go("make");
  }

  private edit(s: Slot): void {
    this.draft = { ...draftFor(s.hero), looks: { ...s.hero.looks } };
    this.editing = s;
    this.dressed = true;
    this.armed = false;
    this.mood = 0;
    this.step = "외형";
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

  /** 어디까지 왔는가. */
  private far(s: Save): string {
    const pals = s.crew.filter((c) => c.who).map((c) => PEOPLE[c.who!].name), min = Math.floor((s.tick * DT) / 60);
    return [`레벨 ${levelFor(Math.max(...s.crew.map((c) => c.xp)))}`, mapName(s.at), min ? `${min}분` : "1분 안팎", ...(pals.length ? [`${pals.join(", ")} 동행`] : [])].join(" · ");
  }

  private front(): HTMLElement {
    const box = el("div", "front"), list = this.roster.list, last = list[0];
    const logo = el("div", "logo");
    logo.append(el("h1", "", "alles"), el("p", "", "습격당한 상단의 생존자"));
    box.append(logo);
    const nav = el("nav", "");
    if (!this.inside) {
      this.gate(nav);
      box.append(nav);
      return box;
    }
    if (this.waiting) {
      const p = el("p", "news", this.waiting);
      p.setAttribute("role", "status");
      nav.append(p);
      box.append(nav);
      return box;
    }
    if (this.page === "menu") {
      const save = last && this.saved(last);
      // 함께하던 친구가 방을 열어 두었다
      for (const g of this.cloud ? [...list.map((s) => ({ id: s.id, key: s.id })), ...this.cloud.shared] : []) {
        const l = this.cloud!.live(g.id), s = list.find((q) => q.id === g.key);
        if (!l?.code || !s) continue;
        const b = btn("main live", "", () => ((this.bring = s.id), (this.code = l.code), this.enter()));
        b.append(el("b", "", `${l.name}의 판에 들어가기`), el("small", "", `지금 열려 있다 · ${josa(s.hero.name, "으로", "로")} 함께한다`));
        nav.append(b);
      }
      if (last) {
        const b = btn(nav.children.length ? "" : "main", "", () => this.start(last));
        b.append(el("b", "", save ? "이어하기" : "모험을 떠난다"), el("small", "", `${last.hero.name} · ${this.who(last.hero)}`), ...(save ? [el("small", "", this.far(save))] : []));
        nav.append(b);
      }
      const make = btn(last ? "" : "main", "새 캐릭터 만들기", () => this.make());
      make.disabled = this.roster.full;
      if (this.roster.full) make.append(el("small", "", `${MOST}명이 다 찼다. 캐릭터 고르기에서 하나를 지운다`));
      nav.append(make);
      if (last) nav.append(btn("", "캐릭터 고르기", () => this.go("pick")));
      else nav.append(btn("", "준비된 캐릭터로 바로 시작", () => this.start(this.roster.add(DEFAULT_HERO))));
      nav.append(btn("", "친구의 판에 들어가기", () => (last || this.roster.add(DEFAULT_HERO), this.go("join"))), btn("", "설정", () => this.onOptions()));
      if (!TOUCH && widens() && !document.fullscreenElement) nav.append(btn("", "전체 화면으로", () => wide(true)));
      if (installable()) nav.append(btn("", "앱으로 설치", install));
      if (this.cloud) nav.append(this.account());
    } else if (this.page === "club") this.club(nav);
    else if (this.page === "join") this.door(nav);
    else {
      for (const s of list) {
        const r = el("div", "saved"), go = btn("", "", () => this.start(s)), save = this.saved(s), sure = this.sure(s.id);
        go.append(el("b", "", s.hero.name), el("small", "", this.who(s.hero)), el("small", "", save ? this.far(save) : "아직 떠나지 않았다"));
        const row = el("div", "row");
        row.append(...this.pushed(s.id, sure), btn("drop", "외형", () => this.edit(s)), ...(save ? [sure("anew", "처음부터", "정말 처음부터", () => this.start(s, true))] : []), sure("drop", "지우기", "정말 지운다", () => (this.roster.drop(s), this.go(this.roster.list.length ? "pick" : "menu"))));
        r.append(go, row);
        nav.append(r);
      }
      for (const g of this.cloud?.shared ?? []) {
        const s = list.find((q) => q.id === g.key), save = s && this.saved(s, g.id);
        if (!s || !save) continue;
        const pals = (save.away ?? []).map((a) => a.hero!.name), l = this.cloud!.live(g.id), r = el("div", "saved"), row = el("div", "row"), b = btn("", "", () => this.start(s, false, g.id)), sure = this.sure(g.id);
        b.append(el("b", "", `${josa(pals.join(", "), "과", "와")} 함께하던 판`), el("small", "", `${s.hero.name} · ${this.who(s.hero)}`), el("small", "", this.far(save)), ...(l ? [el("small", "", `지금 ${l.name}의 차례로 하고 있다`)] : []));
        row.append(...this.pushed(g.id, sure), sure("drop", "이 판에서 빠지기", "정말 빠진다", () => void this.cloud!.leave(g.id).then((why) => ((this.news = why), (this.asked = null), this.draw()))));
        r.append(b, row);
        nav.append(r);
      }
      if (this.news) {
        const p = el("p", "news bad", this.news);
        p.setAttribute("role", "status");
        nav.append(p);
      }
      nav.append(btn("", "돌아가기", () => this.go("menu")));
    }
    // 열려 있는 판이 뜨면 자리가 모자란다
    if (nav.children.length < 7) box.append(nav, el("p", "fine", this.trouble ? this.trouble : this.cloud ? "캐릭터와 진행은 구글 계정에 저절로 저장된다. 다른 PC에서도 이어진다." : this.roster.kept ? `캐릭터와 진행은 이 브라우저에 ${MOST}명까지 저절로 저장된다.` : "이 페이지에서는 저장이 막혀 있어, 창을 닫으면 캐릭터가 사라진다."));
    else box.append(nav);
    return box;
  }

  /** 두 번 눌러야 하는 단추. */
  private sure(id: string) {
    return (what: "drop" | "anew" | "back", name: string, ask: string, act: () => void): HTMLButtonElement => {
      const on = this.asked?.id === id && this.asked.what === what, b = btn(`drop${on ? " sure" : ""}`, on ? ask : name, () => (on ? act() : ((this.asked = { id, what }), this.draw())));
      b.dataset.f = `${what}-${id}`;
      return b;
    };
  }
  /** 다른 기기의 진행에 밀려난 것이 이 기기에 남아 있으면 되살릴 수 있다. */
  private pushed(id: string, sure: ReturnType<Title["sure"]>): HTMLElement[] {
    const s = readSpare(id);
    if (!s) return [];
    const b = sure("back", "밀려난 진행", `되살리기: ${this.far(s)}`, () => {
      if (swapSpare(id)) this.cloud?.changed(id);
      this.asked = null;
      this.tell();
      this.draw();
    });
    b.title = `두 기기의 진행이 어긋났을 때 덜 나아간 쪽이다. ${this.far(s)}. 되살리면 지금의 진행이 이 자리에 남는다.`;
    return [b];
  }

  /** 데려갈 캐릭터. */
  private get guest(): Slot | undefined {
    return this.roster.list.find((s) => s.id === this.bring) ?? this.roster.list[0];
  }

  /** 적힌 번호의 방을 찾는다. */
  private enter(): void {
    const s = this.guest;
    if (!s || this.seeking || this.code.length !== 6) return;
    this.seeking = true;
    this.news = "";
    this.go("join");
    this.onJoin(s, this.code);
  }

  /** 로그인하기 전의 화면. */
  private gate(nav: HTMLElement): void {
    const c = this.cloud, bad = this.dead || this.news;
    const p = el("p", "news", bad || (!c || c.where === "wait" ? "로그인을 확인하고 있다." : c.where === "stranger" ? `${c.mail}은 초대받지 않은 계정이다. 이 게임의 주인에게 이 메일을 초대해 달라고 한다.` : "초대받은 친구끼리 하는 게임이다. 구글 계정으로 들어온다."));
    p.setAttribute("role", "status");
    p.classList.toggle("bad", !!bad || c?.where === "stranger");
    nav.append(p);
    if (this.dead) nav.append(btn("main", "다시 해 보기", () => location.reload()));
    if (!c) return;
    if (c.where === "out") {
      const b = btn("main", "구글로 로그인", () => {
        b.disabled = true;
        void c.signIn().then((why) => ((this.news = why), (b.disabled = false), c.where === "out" && this.draw()));
      });
      nav.append(b);
    }
    if (c.where === "stranger") nav.append(btn("main", "다른 계정으로", () => void c.signOut()));
  }

  /** 메인 화면의 계정 한 줄. */
  private account(): HTMLElement {
    const c = this.cloud!, row = el("div", "account");
    row.append(el("small", "", c.mail), ...(c.owner ? [btn("", "친구 초대", () => ((this.members = null), (this.mail = this.news = ""), this.go("club"), this.list()))] : []), btn("", "로그아웃", () => void c.signOut()));
    return row;
  }

  /** 명단을 다시 읽는다. */
  private list(): void {
    void this.cloud!.members().then((l) => ((this.members = l), this.page === "club" && this.draw()));
  }
  /** 친구 초대: 여기 적힌 메일로 로그인한 사람만 들어올 수 있다. */
  private club(nav: HTMLElement): void {
    const c = this.cloud!, form = el("form", "door"), box = el("label", ""), mail = el("input", "mail"), add = el("button", "main", "초대하기"), who = el("div", "bring");
    Object.assign(mail, { type: "email", value: this.mail, autocomplete: "off", spellcheck: false, placeholder: "friend@gmail.com" });
    mail.dataset.f = "mail";
    mail.addEventListener("input", () => (this.mail = mail.value));
    box.append(el("span", "", "친구의 구글 메일"), mail);
    add.type = "submit";
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      void c.invite(this.mail).then((why) => {
        this.news = why;
        if (!why) this.mail = "";
        why ? this.draw() : this.list();
      });
    });
    for (const m of this.members ?? []) {
      const r = el("div", "guest"), b = btn("", "빼기", () => void c.expel(m).then(() => this.list()));
      b.setAttribute("aria-label", `${m} 빼기`);
      r.append(el("span", "", m), b);
      who.append(r);
    }
    const p = el("p", "news", this.news || (!this.members ? "명단을 읽는 중이다." : this.members.length ? "친구는 이 페이지의 주소를 열고 위의 계정으로 로그인하면 된다." : "아직 초대한 사람이 없다. 초대하면 이 주소에서 로그인할 수 있다. 따로 알림이 가지는 않는다."));
    p.setAttribute("role", "status");
    p.classList.toggle("bad", !!this.news);
    form.append(box, add, who, p);
    nav.append(form, btn("", "돌아가기", () => this.home()));
  }

  /** 방 번호를 적고 데려갈 캐릭터를 고른다. */
  private door(nav: HTMLElement): void {
    const form = el("form", "door"), box = el("label", ""), code = el("input", ""), go = el("button", "main", this.seeking ? "찾는 중" : "들어가기"), who = el("div", "bring");
    const ready = () => (go.disabled = this.seeking || this.code.length !== 6);
    Object.assign(code, { value: this.code, inputMode: "numeric", autocomplete: "off", maxLength: 12, placeholder: "여섯 자리", disabled: this.seeking });
    code.dataset.f = "code";
    code.addEventListener("input", () => ((this.code = tidyCode(code.value)), code.value !== this.code && (code.value = this.code), ready()));
    box.append(el("span", "", "방 번호"), code);
    go.type = "submit";
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      this.enter();
    });
    for (const s of this.roster.list) {
      const on = s === this.guest, b = btn(on ? "on" : "", "", () => ((this.bring = s.id), this.go("join")));
      b.dataset.f = `bring-${s.id}`;
      b.disabled = this.seeking;
      b.setAttribute("aria-pressed", String(on));
      b.append(el("b", "", s.hero.name), el("small", "", `${RACES[s.hero.race].name} ${CLASSES[s.hero.cls].name}`));
      who.append(b);
    }
    ready();
    const news = el("p", "news", this.news || (this.seeking ? "방을 찾고 있다." : "방 번호는 판을 연 사람의 설정 창에서 \"함께\"를 누르면 나온다."));
    news.setAttribute("role", "status");
    news.classList.toggle("bad", !!this.news);
    form.append(box, el("span", "what", "데려갈 캐릭터"), who, news, go);
    nav.append(form, btn("", this.seeking ? "그만둔다" : "돌아가기", () => this.home()));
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

  /** 만들기의 한 단계 앞으로. 첫 단계면 그만둔다. */
  private undo(): void {
    const i = STEPS.indexOf(this.step);
    if (this.editing) return this.go("pick");
    if (!i) return this.go("menu");
    this.step = STEPS[i - 1];
    this.tell();
    this.draw();
  }

  private maker(): HTMLElement[] {
    const d = this.draft, old = this.editing, left = el("section", "card-panel left"), tabs = el("div", "steps"), body = el("div", "scroll"), i = STEPS.indexOf(this.step), to = (n: number) => ((this.step = STEPS[n]), this.tell(), this.draw());
    STEPS.forEach((s, n) => {
      const b = btn(s === this.step ? "on" : "", s, () => to(n));
      b.dataset.f = `step-${n}`;
      tabs.append(b);
    });
    ({ 종족: () => this.races(body), 클래스: () => this.classes(body), 배경: () => this.pasts(body), 능력치: () => this.scores(body), 외형: () => this.looks(body) })[this.step]();
    const over = spent(d.raw) > BUDGET && !d.rolled, foot = el("div", "foot");
    foot.append(btn("", i && !old ? "이전" : "그만두기", () => this.undo()));
    if (i < STEPS.length - 1) {
      const b = btn("next", "다음", () => to(i + 1));
      b.dataset.f = "next";
      foot.append(b);
    }
    left.append(...(old ? [el("h4", "", `${old.hero.name}의 외형`)] : [tabs]), body, foot);

    const right = el("section", "card-panel right"), h = this.made(), c = CLASSES[d.cls], gear = gearFor(h), s = sheetOf("player", 1, gear, h);
    const name = el("input", "name");
    Object.assign(name, { autocomplete: "off", spellcheck: false, value: d.name, maxLength: 12, placeholder: "이름을 적는다", type: "text" });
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
    const arts = el("div", "knacks");
    for (const id of [...s.skills, s.bonus!] as SkillId[]) arts.append(this.skill(id, id === s.bonus));
    right.append(arts);
    const go = btn("main", old ? "이 모습으로 바꾼다" : "이 캐릭터로 떠난다", () => (old ? (this.roster.change(old, this.made()), this.go("pick")) : !over && this.start(this.roster.add(this.made()))));
    go.disabled = over && !old;
    right.append(go);

    const tools = el("div", "tools"), arm = btn(this.armed ? "on" : "", "무기 들기", () => ((this.armed = !this.armed), this.tell(), this.draw()));
    arm.setAttribute("aria-pressed", String(this.armed));
    tools.append(btn("", "◀ 돌리기", () => this.onTurn(-0.6)), arm, btn("", "돌리기 ▶", () => this.onTurn(0.6)));
    if (this.step === "외형") tools.append(btn("", `표정: ${FACES[this.mood][1]}`, () => ((this.mood = (this.mood + 1) % FACES.length), this.tell(), this.draw())), btn("", "외형만 아무렇게나", () => ((this.dressed = true), this.set({ looks: this.anyLooks(d.race, d.sex) }))));
    if (!old) tools.append(btn("", "아무렇게나", () => this.shuffle()));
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
    const d = draftFor({ ...DEFAULT_HERO, race, cls, sex, name: pickOf(NAMES[race] ?? NAMES.any), back: pickOf(Object.keys(BACKS) as BackId[]), role: pickOf(Object.keys(ROLES) as RoleId[]), looks: this.anyLooks(race, sex) });
    this.dressed = true;
    this.set(d);
  }

  private anyLooks(race: RaceId, sex: Hero["sex"]): Looks {
    const at = (list: readonly unknown[]) => Math.floor(Math.random() * list.length), some = (p: number) => Math.random() < p;
    return {
      skin: at(RACES[race].skins), hair: pickOf(some(0.92) ? HAIRS.slice(0, 8) : HAIRS)[0], bangs: pickOf(BANGS)[0], hairColor: at(HAIR_COLORS), tips: some(0.2) ? at(HAIR_COLORS) : -1,
      eyes: pickOf(EYES)[0], eyeColor: at(EYE_COLORS), eyeOther: some(0.08) ? at(EYE_COLORS) : -1, brow: pickOf(BROWS)[0], mark: some(0.35) ? pickOf(MARKS)[0] : "none",
      beard: sex === "m" && some(race === "dwarf" ? 0.8 : 0.3) ? pickOf(BEARDS)[0] : "none", charm: some(0.35) ? pickOf(CHARMS)[0] : "none", horn: pickOf(HORNS)[0], hornColor: at(HORN_COLORS), scale: at(SCALE_COLORS),
      height: at(HEIGHTS), build: pickOf(BUILDS)[0], main: some(0.4) ? at(DYES) : -1, accent: some(0.4) ? at(DYES) : -1,
    };
  }

  /** 종족이나 성별을 바꾼다. 외형을 손댄 적이 없으면 그 종족의 첫 모습으로 바뀐다. */
  private born(p: { race?: RaceId; sex?: Hero["sex"] }): void {
    const race = p.race ?? this.draft.race, sex = p.sex ?? this.draft.sex;
    this.set({ race, sex, ...(this.dressed ? {} : { looks: firstLooks(race, sex) }) });
  }

  private races(box: HTMLElement): void {
    const d = this.draft, r = RACES[d.race], g = el("div", "choices");
    for (const id of Object.keys(RACES) as RaceId[]) g.append(this.option(`race-${id}`, id === d.race, RACES[id].name, RACES[id].trait, () => this.born({ race: id })));
    const sex = el("div", "pair");
    sex.append(this.option("sex-f", d.sex === "f", "여성", "", () => this.born({ sex: "f" })), this.option("sex-m", d.sex === "m", "남성", "", () => this.born({ sex: "m" })));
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
    box.append(g, about, el("h4", "", "처음부터 아는 기술"));
    for (const id of [...c.skills, c.bonus]) {
      box.append(this.skill(id, id === c.bonus));
    }
    box.append(el("h4", "", `${PATH_LEVEL}레벨에 고르는 길`));
    for (const id of pathsOf(d.cls)) {
      const p = el("div", "about");
      p.append(el("b", "", PATHS[id].name), el("p", "", PATHS[id].note));
      box.append(p);
    }
    box.append(el("h4", "", "레벨이 오르며 얻는 것"));
    for (const [l, gains] of Object.entries(GAINS[d.cls]))
      for (const g of gains) {
        const r = g.learn ? this.skill(g.learn, false) : el("div", "art"), t = el("span", "t");
        if (!g.learn) t.append(el("b", "", g.name), el("small", "", g.note)), r.append(glyph("star", "#d8c890", 2), t);
        r.append(el("em", "", `${l}레벨`));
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
    if (d.rolled) top.append(el("span", "", this.swap ? `${josa(ABIL_NAME[this.swap], "과", "와")} 바꿀 능력치를 누른다` : "두 능력치를 차례로 누르면 서로 바뀐다"), btn("", "다시 굴리기", () => this.roll()));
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
    const d = this.draft, l = d.looks, r = RACES[d.race], horned = d.race === "dragonborn" || d.race === "tiefling", parts = PARTS.filter((p) => horned || p !== "뿔과 비늘");
    if (!parts.includes(this.part)) this.part = "얼굴";
    const put = (p: Partial<Looks>) => ((this.dressed = true), this.set({ looks: { ...l, ...p } }));
    const tabs = el("div", "parts");
    for (const p of parts) {
      const b = btn(p === this.part ? "on" : "", p, () => ((this.part = p), this.tell(), this.draw(), (this.root.querySelector(".scroll")!.scrollTop = 0)));
      b.dataset.f = `part-${p}`;
      b.setAttribute("aria-pressed", String(p === this.part));
      tabs.append(b);
    }
    box.append(tabs);
    /** 색 고르기. plain을 주면 맨 앞에 색을 따로 고르지 않는 칸을 둔다 (값은 -1). */
    const chips = (name: string, list: readonly string[], now: number, set: (i: number) => void, plain = "") => {
      const g = el("div", "chips"), one = (i: number, label: string) => {
        const b = btn(i === now ? "on" : "", i < 0 ? plain : "", () => set(i));
        if (i < 0) b.classList.add("plain");
        else b.style.background = list[i];
        b.dataset.f = `${name}-${i}`;
        b.setAttribute("aria-label", label);
        b.setAttribute("aria-pressed", String(i === now));
        g.append(b);
      };
      if (plain) one(-1, `${name}: ${plain}`);
      list.forEach((_, i) => one(i, `${name} ${i + 1}`));
      box.append(el("h4", "", name), g);
    };
    const kinds = <T extends string>(name: string, list: readonly (readonly [T, string])[], now: T, set: (id: T) => void) => {
      const g = el("div", "choices");
      for (const [id, label] of list) g.append(this.option(`${name}-${id}`, id === now, label, "", () => set(id)));
      box.append(el("h4", "", name), g);
    };
    if (this.part === "얼굴") {
      chips("피부색", r.skins, l.skin, (skin) => put({ skin }));
      kinds("눈매", EYES, l.eyes, (eyes) => put({ eyes }));
      chips("눈 색", EYE_COLORS, l.eyeColor, (eyeColor) => put({ eyeColor }));
      chips("왼쪽 눈 색", EYE_COLORS, l.eyeOther, (eyeOther) => put({ eyeOther }), "똑같이");
      kinds("눈썹", BROWS, l.brow, (brow) => put({ brow }));
      kinds("얼굴의 흔적", MARKS, l.mark, (mark) => put({ mark }));
      kinds("수염", BEARDS, l.beard, (beard) => put({ beard }));
      kinds("장신구", CHARMS, l.charm, (charm) => put({ charm }));
    } else if (this.part === "머리") {
      kinds("머리 모양", HAIRS, l.hair, (hair) => put({ hair }));
      if (l.hair !== "bald" && l.hair !== "crop") kinds("앞머리", BANGS, l.bangs, (bangs) => put({ bangs }));
      chips("머리색", HAIR_COLORS, l.hairColor, (hairColor) => put({ hairColor }));
      if (l.hair !== "bald" && l.hair !== "crop") chips("머리끝 색", HAIR_COLORS, l.tips, (tips) => put({ tips }), "똑같이");
    } else if (this.part === "뿔과 비늘") {
      kinds("뿔 모양", HORNS, l.horn, (horn) => put({ horn }));
      chips("뿔 색", HORN_COLORS, l.hornColor, (hornColor) => put({ hornColor }));
      if (d.race === "dragonborn") chips("비늘 색", SCALE_COLORS, l.scale, (scale) => put({ scale }));
    } else if (this.part === "몸") {
      kinds("키", HEIGHTS.map((name, i) => [String(i), name] as const), String(l.height), (i) => put({ height: Number(i) }));
      box.append(el("p", "dim", `${r.name}의 키에서 얼마나 크거나 작은지다. 힘이나 빠르기는 달라지지 않는다.`));
      kinds("체형", BUILDS, l.build, (build) => put({ build }));
    } else {
      chips("옷 색", DYES, l.main, (main) => put({ main }), CLASSES[d.cls].name);
      chips("장식 색", DYES, l.accent, (accent) => put({ accent }), CLASSES[d.cls].name);
      box.append(el("p", "dim", "갑옷을 바꿔 입어도 고른 색은 따라간다. 옷의 모양은 클래스와 입은 갑옷이 정한다."));
    }
  }
}
