// 대화 창: 양옆에 선 두 사람과 대사, 선택지, 그리고 한가운데서 구르는 d20. 진행은 sim/talk.ts가 맡고, 여기서는 보여 주고 고르기만 한다.
// 사람은 3D 모델이고 render/busts.ts가 그린다. 스탠딩 일러스트가 있는 인물은 그 그림이 대신 선다 (stands.ts).

import { type Bust, column, type Side, standOf } from "../render/busts";
import { PEOPLE } from "../story/cast";
import type { Mood, Npc } from "../story/types";
import { TALK } from "../sim/rules";
import { type Action, DT, type EntityState, type TalkOpt, type TalkState } from "../sim/types";
import { btn, el, signed } from "./dom";
import { ui } from "./scale";
import { D20 } from "./hud";
import { SPEED, typed } from "./pace";
import { settings, TOUCH } from "./settings";
import { standArt } from "./stands";

/** 휠을 이만큼 굴리면 한 칸. 마우스의 한 칸은 100쯤이고, 터치패드는 잘게 나눠 온다. */
const NOTCH = 60;
/** 동료의 한마디가 적어도 이만큼은 보인다 (초). */
const LINGER = 2.6;

interface Hooks {
  /** 지난 대화를 연다. */
  log: () => void;
  /** 글자 하나가 나타났다. */
  speak: (who: Npc, text: string, at: number, mood: Mood) => void;
}

export class TalkBox {
  readonly root = el("div", "talk");
  open = false;
  /** 창이 화면의 어디부터 가리는가 (0은 맨 위, 1은 맨 아래). 카메라가 그 위로 두 사람을 올린다. */
  top = 1;
  /** 양옆에 세울 3D 반신. */
  cast: { left: Bust | null; right: Bust | null } = { left: null, right: null };
  /** 지금 말하고 있는 인물과 표정. 서 있는 모델의 얼굴도 이것을 따른다. */
  saying: { by: Npc; mood: Mood } | null = null;
  private box = el("div", "box");
  private name = el("div", "name");
  private hint = el("div", "hint");
  private past = btn("leave", "", () => (this.past.blur(), this.hooks.log()));
  private text = el("p", "text");
  private opts = el("div", "opts");
  private more = el("div", "more", "▼");
  private stage = el("div", "check");
  private quip = el("div", "quip");
  private art = { left: el("img", "stand left"), right: el("img", "stand right") };
  private key = "";
  private full = "";
  private shown = 0;
  private state: TalkState | null = null;
  /** 휠로 짚은 선택지. 굴리기 전에는 -1이고 아무것도 짚지 않는다. */
  private pick = -1;
  private turned = 0;
  private turnedAt = 0;
  /** 상대가 마지막으로 지은 표정. 지문과 내 차례에도 남는다. */
  private mood: Mood = "calm";
  /** 지문이 전하는 내 얼굴. */
  private felt: Mood = "calm";
  /** 구르고 있는 판정: 굴린 틱과 흐른 시간. */
  private roll = { since: -1, t: 0, done: false };
  /** 지켜본 동료의 한마디. */
  private aside: { by: Npc; text: string; mood: Mood; shown: number; t: number } | null = null;

  constructor(private act: (a: Action) => void, private hooks: Hooks) {
    const main = el("div", "main"), head = el("div", "head");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "대화");
    this.art.left.alt = this.art.right.alt = "";
    head.append(this.name, this.hint, this.past, btn("leave", TOUCH ? "자리를 뜬다" : "자리를 뜬다 Esc", () => this.act({ kind: "leave" })));
    main.append(head, this.text, this.opts, this.more);
    this.box.append(main);
    main.addEventListener("click", (e) => (e.target as HTMLElement).closest("button") || this.next());
    // 마우스로 짚기 시작하면 휠로 짚은 것은 놓는다
    this.opts.addEventListener("pointermove", (e) => (e.movementX || e.movementY) && this.point(-1));
    this.root.append(this.art.left, this.art.right, this.stage, this.quip, this.box);
  }

  /** 조작이 바뀌었다. */
  sync(): void {
    const k = (a: "interact" | "log") => settings.short(settings.key(a));
    this.past.textContent = TOUCH ? "지난 대화" : `지난 대화 ${k("log")}`;
    this.hint.textContent = TOUCH ? "" : `휠로 고르고 ${settings.by("interact")} 정한다`;
  }

  private point(i: number): void {
    this.pick = i;
    const list = [...this.opts.children];
    this.opts.classList.toggle("wheeling", i >= 0);
    list.forEach((b, n) => b.classList.toggle("on", n === i));
    list[i]?.scrollIntoView({ block: "nearest" });
  }

  /** 휠을 굴리면 선택지를 옮겨 짚는다. */
  spin(e: { deltaY: number; deltaMode: number; timeStamp: number }): void {
    const n = this.state?.opts.length ?? 0;
    if (!n || !this.opts.classList.contains("ready")) return void (this.turned = 0);
    const d = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 400 : 1);
    if (e.timeStamp - this.turnedAt > 250 || d * this.turned < 0) this.turned = 0;
    this.turnedAt = e.timeStamp;
    this.turned += d;
    if (Math.abs(this.turned) < NOTCH) return;
    const by = Math.sign(this.turned);
    this.turned = 0;
    this.point(this.pick < 0 ? (by > 0 ? 0 : n - 1) : (this.pick + by + n) % n);
  }

  /** 짚어 둔 것을 정한다. 짚은 것이 없으면 다음으로 넘긴다. */
  decide(): void {
    if (this.pick >= 0 && this.state?.opts.length && this.shown >= this.full.length) this.choose(this.pick);
    else this.next();
  }

  /** 다음으로: 글자가 덜 나왔으면 마저 보여 주고, 다 나왔으면 넘긴다. */
  next(): void {
    if (this.shown < this.full.length) return void (this.shown = this.full.length);
    if (this.state?.opts.length) return;
    this.say(-1);
  }

  private say(n: number): void {
    this.act({ kind: "say", n, at: this.state?.at });
  }

  choose(n: number): void {
    const t = this.state;
    if (!t) return;
    if (t.roll) return void (this.roll.done && (t.roll.luck && n === 0 ? this.say(0) : this.next()));
    if (this.shown < this.full.length) return void (this.shown = this.full.length);
    if (n < t.opts.length) this.say(n);
  }

  update(dt: number, me: EntityState, all: EntityState[]): void {
    const t = (this.state = me.talk), on = !!t;
    if (on !== this.open) {
      this.open = on;
      this.root.classList.toggle("on", on);
      document.body.classList.toggle("talking", on);
      this.key = this.full = "";
      this.top = 1;
      this.mood = this.felt = "calm";
      this.roll.since = -1;
      this.aside = this.saying = null;
      this.cast = { left: null, right: null };
    }
    if (!t) return;
    const by = t.line?.by === "n" ? null : (t.line?.by ?? null), named = by ?? t.who;
    if (by && by === t.who) this.mood = t.line!.mood;
    if (!by && t.line) this.felt = t.line.mood;
    const key = `${t.beat}|${t.line?.text}|${t.opts.map((o) => o.text).join()}|${t.roll?.since}`;
    if (key !== this.key) {
      this.key = key;
      if (t.line && t.line.text !== this.full) (this.full = t.line.text), (this.shown = settings.opt.pace ? 0 : this.full.length);
      // 지문에서는 이야기하는 상대의 이름을 흐리게 남긴다
      this.name.replaceChildren(named ? PEOPLE[named].name : "", named ? el("small", "", PEOPLE[named].title) : "");
      this.root.classList.toggle("telling", !by && !!t.who);
      this.text.classList.toggle("prose", !by);
      this.opts.replaceChildren(...t.opts.map((o, i, all) => this.option(o, i, all.every((q) => q.ends))));
      this.point(-1);
      if (t.roll && t.roll.since !== this.roll.since) this.start(t.roll);
      this.box.style.setProperty("--col", `${Math.round(column(ui.w))}px`);
      // 한 대화에서 가장 높았던 창에 맞춘다. 마디마다 카메라가 오르내리지 않게
      this.top = Math.min(this.top, this.name.getBoundingClientRect().top / innerHeight);
    }
    if (!t.roll) this.shown = this.type(dt, this.full, this.shown, by, t.line?.mood ?? "calm");
    this.text.textContent = this.full.slice(0, Math.floor(this.shown));
    const ready = this.shown >= this.full.length && !t.roll;
    this.opts.classList.toggle("ready", ready);
    this.hint.classList.toggle("on", ready && t.opts.length > 0);
    this.more.style.visibility = ready && !t.opts.length ? "" : "hidden";
    this.stage.classList.toggle("on", !!t.roll);
    if (t.roll) this.tumble(dt, t.roll);
    else this.roll.since = -1;
    this.murmur(dt, !!t.roll);
    this.place(t, me, all, by);
  }

  /** 글자를 하나씩 내보내며 말소리를 낸다. 지문은 소리가 없다. */
  private type(dt: number, text: string, from: number, by: Npc | null, mood: Mood): number {
    const pace = settings.opt.pace, to = pace ? typed(text, from, dt * SPEED * pace) : text.length;
    if (by) for (let i = Math.ceil(from); i < to; i++) this.hooks.speak(by, text, i, mood);
    return to;
  }

  /** 누가 양옆에 서는가. 오른쪽은 상대, 왼쪽은 나. 끼어든 동료는 내 자리에 잠깐 선다. */
  private place(t: TalkState, me: EntityState, all: EntityState[], by: Npc | null): void {
    const a = this.aside, guest = a?.by ?? (by && by !== t.who ? by : null), pal = guest && all.find((e) => e.who === guest), to = t.who && all.find((e) => e.id === t.to);
    const calm = (m: Mood): Mood | null => (m === "calm" ? null : m);
    const rolled = t.roll && this.roll.done ? (t.roll.ok ? "smile" : "sad") : calm(this.felt);
    this.saying = a ? { by: a.by, mood: a.mood } : by && t.line ? { by, mood: t.line.mood } : null;
    const left: Bust = pal ? { e: pal, mood: calm(a?.mood ?? t.line?.mood ?? "calm"), lit: true } : { e: me, mood: rolled, lit: !by && (!t.who || t.opts.length > 0 || !!t.roll) };
    const right: Bust | null = to ? { e: to, mood: calm(this.mood), lit: !a && by === t.who } : null;
    this.cast = { left: this.hang("left", left), right: this.hang("right", right) };
  }

  /** 일러스트가 있으면 그것을 세우고 3D 모델은 비운다. */
  private hang(side: Side, b: Bust | null): Bust | null {
    const img = this.art[side], at = b && standOf(side, ui.w, ui.h), url = at ? standArt(b!.e.who, b!.mood ?? "calm", side) : null;
    img.classList.toggle("on", !!url);
    if (!url) return b;
    if (img.getAttribute("src") !== url) img.src = url;
    img.classList.toggle("dim", !b!.lit);
    Object.assign(img.style, { left: `${at!.x}px`, width: `${at!.w}px`, height: `${at!.h}px` });
    return null;
  }

  /** 판정을 지켜본 동료의 한마디. 주사위가 멈춘 뒤에 나온다. */
  private murmur(dt: number, rolling: boolean): void {
    const a = this.aside;
    if (a) {
      a.t += dt;
      a.shown = this.type(dt, a.text, a.shown, a.by, a.mood);
      if (!rolling && a.t > LINGER) this.aside = null;
    }
    const q = this.aside;
    this.quip.classList.toggle("on", !!q);
    if (!q) return;
    const at = standOf("left", ui.w, ui.h);
    this.quip.replaceChildren(el("b", "", PEOPLE[q.by].name), el("span", "", q.text.slice(0, Math.floor(q.shown))));
    Object.assign(this.quip.style, at ? { left: `${Math.max(12, at.x + at.w * 0.52)}px`, bottom: `${at.h * 0.97}px` } : { left: "12px", bottom: "62%" });
  }

  /** only면 어느 것을 골라도 대화가 끝난다. 그때는 따로 표시하지 않는다. */
  private option(o: TalkOpt, i: number, only: boolean): HTMLElement {
    const b = btn(o.old ? "old" : "", "", () => this.choose(i)), marks = el("small", "");
    b.append(el("i", "", String(i + 1)));
    if (o.skill) {
      // 20은 언제나 성공, 1은 언제나 실패
      const p = Math.min(0.95, Math.max(0.05, (21 - o.dc + o.bonus) / 20)), chance = o.adv ? 1 - (1 - p) ** 2 : p;
      b.append(el("em", "skill", `${o.skill} ${signed(o.bonus)}`));
      if (o.adv) marks.append(el("span", "adv", "유리함"));
      marks.append(el("span", "", o.dc ? `난이도 ${o.dc}` : "난이도 ?"), ...(o.dc ? [el("span", "", `${Math.round(chance * 100)}%`)] : []));
      if (o.sway) marks.append(el("span", o.sway < 0 ? "adv" : "fight", o.sway < 0 ? "우리를 좋게 본다" : "우리를 꺼린다"));
    } else if (o.tag) b.append(el("em", "tag", o.tag));
    if (o.fight) marks.append(el("span", "fight", o.fight === "sure" ? "싸움이 난다" : "실패하면 싸움"));
    else if (o.ends && !only) marks.append(el("span", "ends", "대화 끝"));
    if (o.old) b.title = "이미 물어보았다";
    // 괄호 안은 말이 아니라 몸짓이다. 지문의 색으로 적는다
    const words = el("span", "t");
    words.append(...o.text.split(/(\([^)]*\))/).filter(Boolean).map((s) => el("span", s[0] === "(" ? "act" : "", s)));
    b.append(words, marks);
    return b;
  }

  private dice: { root: HTMLElement; body: HTMLElement; num: HTMLElement; to: number }[] = [];
  private start(r: NonNullable<TalkState["roll"]>): void {
    this.roll = { since: r.since, t: 0, done: false };
    this.aside = null;
    this.dice = r.dice.map((to) => {
      const root = el("div", "die"), body = el("div", "body"), num = el("b", "");
      body.innerHTML = D20;
      root.append(body, num);
      return { root, body, num, to };
    });
    const row = el("div", "dice");
    row.append(...this.dice.map((d) => d.root));
    this.stage.replaceChildren(el("div", "what", `${r.skill} 판정`), el("div", "goal", r.dc ? `난이도 ${r.dc}` : "난이도 ?"), row, el("div", "sum"), el("div", "act"));
    this.stage.dataset.tone = "";
  }

  private tumble(dt: number, r: NonNullable<TalkState["roll"]>): void {
    if (this.roll.done) return;
    this.roll.t += dt;
    const k = Math.min(1, this.roll.t / (TALK.roll * DT)), ease = 1 - (1 - k) ** 3;
    this.dice.forEach((d, i) => {
      d.body.style.transform = `rotate(${(1 - ease) * (i ? 760 : -900)}deg)`;
      d.root.style.transform = `translateY(${-Math.abs(Math.sin(ease * Math.PI * 3)) * 70 * (1 - ease)}px) scale(${1 + 0.3 * (1 - ease)})`;
      d.num.textContent = String(k < 1 ? ((d.to + Math.floor(ease * 16) * 7) % 20) + 1 : d.to);
    });
    if (k < 1) return;
    this.roll.done = true;
    if (r.react) this.aside = { ...r.react, shown: settings.opt.pace ? 0 : r.react.text.length, t: 0 };
    let used = false;
    for (const d of this.dice) {
      const top: boolean = d.to === r.die && !used;
      used ||= top;
      d.root.className = `die set ${top ? (d.to === 20 ? "best" : r.ok ? "ok" : "bad") : "spare"}`;
    }
    this.stage.dataset.tone = r.ok ? "ok" : "bad";
    const [, , , sum, act] = [...this.stage.children] as HTMLElement[];
    sum.append(el("span", "", `${r.die} ${signed(r.bonus)} = ${r.die + r.bonus}`), el("strong", "", r.die === 20 ? "대성공" : r.die === 1 ? "대실패" : r.ok ? "성공" : "실패"));
    if (r.luck) act.append(btn("luck", "1  티모라께 여쭙는다 (한 번 더 굴린다)", () => this.say(0)));
    act.append(btn("", "계속", () => this.say(-1)));
  }
}
