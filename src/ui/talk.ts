// 대화 창: 얼굴과 대사, 선택지, 그리고 한가운데서 구르는 d20. 진행은 sim/talk.ts가 맡고, 여기서는 보여 주고 고르기만 한다.

import { paintFace } from "../render/portrait";
import { PEOPLE } from "../story/cast";
import type { Mood } from "../story/types";
import { TALK } from "../sim/rules";
import { type Action, DT, type EntityState, type TalkState } from "../sim/types";
import { btn, el, signed } from "./dom";
import { D20 } from "./hud";
import { TOUCH } from "./settings";

/** 1초에 나타나는 글자 수. */
const SPEED = 48;

export class TalkBox {
  readonly root = el("div", "talk");
  open = false;
  /** 창이 화면의 어디부터 가리는가 (0은 맨 위, 1은 맨 아래). 카메라가 그 위로 두 사람을 올린다. */
  top = 1;
  private box = el("div", "panel box");
  private face = el("canvas", "face");
  private name = el("div", "name");
  private text = el("p", "text");
  private opts = el("div", "opts");
  private more = el("div", "more", "▼");
  private stage = el("div", "check");
  private key = "";
  private faceKey = "";
  private mood: Mood = "calm";
  private full = "";
  private shown = 0;
  private state: TalkState | null = null;
  /** 구르고 있는 판정: 굴린 틱과 흐른 시간. */
  private roll = { since: -1, t: 0, done: false };

  constructor(private act: (a: Action) => void, private portrait: (e: EntityState, mood?: Mood) => HTMLCanvasElement | null) {
    const side = el("div", "side"), main = el("div", "main"), head = el("div", "head");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "대화");
    side.append(this.face);
    head.append(this.name, btn("leave", TOUCH ? "자리를 뜬다" : "자리를 뜬다 Esc", () => this.act({ kind: "leave" })));
    main.append(head, this.text, this.opts, this.more);
    this.box.append(side, main);
    main.addEventListener("click", (e) => (e.target as HTMLElement).closest("button") || this.next());
    this.root.append(this.stage, this.box);
  }

  /** 다음으로: 글자가 덜 나왔으면 마저 보여 주고, 다 나왔으면 넘긴다. */
  next(): void {
    if (this.shown < this.full.length) return void (this.shown = this.full.length);
    if (this.state?.opts.length) return;
    this.act({ kind: "say", n: -1 });
  }

  choose(n: number): void {
    const t = this.state;
    if (!t) return;
    if (t.roll) return void (this.roll.done && (t.roll.luck && n === 0 ? this.act({ kind: "say", n: 0 }) : this.next()));
    if (this.shown < this.full.length) return void (this.shown = this.full.length);
    if (n < t.opts.length) this.act({ kind: "say", n });
  }

  update(dt: number, me: EntityState, all: EntityState[]): void {
    const t = (this.state = me.talk), on = !!t;
    if (on !== this.open) {
      this.open = on;
      this.root.classList.toggle("on", on);
      document.body.classList.toggle("talking", on);
      this.key = this.faceKey = "";
      this.top = 1;
      this.roll.since = -1;
    }
    if (!t) return;
    // 얼굴: 말하는 사람. 지문에서는 상대의 얼굴을 흐리게 남긴다
    const by = t.line?.by === "n" ? t.who : t.line?.by, who = by ? all.find((e) => e.who === by) : me, mood = t.line && t.line.by !== "n" ? (this.mood = t.line.mood) : by && this.faceKey.startsWith(`${by}/`) ? this.mood : "calm", faceKey = `${by}/${mood}/${t.line?.by === "n"}`;
    if (faceKey !== this.faceKey) {
      if (who && paintFace(this.face, this.portrait(who, mood))) this.faceKey = faceKey;
      // 모델을 읽는 동안 앞서 말한 사람의 얼굴이 남지 않게 한다
      else if (this.faceKey.split("/")[0] !== String(by)) this.face.width = this.face.height, (this.faceKey = `${by}/`);
    }
    this.root.classList.toggle("telling", t.line?.by === "n" && !!t.who);
    const key = `${t.beat}|${t.line?.text}|${t.opts.map((o) => o.text).join()}|${t.roll?.since}`;
    if (key !== this.key) {
      this.key = key;
      if (t.line && t.line.text !== this.full) (this.full = t.line.text), (this.shown = 0);
      // 지문에서는 이야기하는 상대의 이름을 흐리게 남긴다
      this.name.replaceChildren(by ? PEOPLE[by].name : "", by ? el("small", "", PEOPLE[by].title) : "");
      this.text.classList.toggle("prose", t.line?.by === "n");
      this.opts.replaceChildren(...t.opts.map((o, i) => this.option(o, i)));
      if (t.roll && t.roll.since !== this.roll.since) this.start(t.roll);
      // 한 대화에서 가장 높았던 창에 맞춘다. 마디마다 카메라가 오르내리지 않게
      this.top = Math.min(this.top, this.box.getBoundingClientRect().top / innerHeight);
    }
    this.shown = Math.min(this.full.length, this.shown + dt * SPEED);
    this.text.textContent = this.full.slice(0, Math.floor(this.shown));
    const ready = this.shown >= this.full.length && !t.roll;
    this.opts.classList.toggle("ready", ready);
    this.more.style.visibility = ready && !t.opts.length ? "" : "hidden";
    this.stage.classList.toggle("on", !!t.roll);
    if (t.roll) this.tumble(dt, t.roll);
    else this.roll.since = -1;
  }

  private option(o: TalkState["opts"][number], i: number): HTMLElement {
    const b = btn("", "", () => this.choose(i)), need = o.dc - o.bonus;
    b.append(el("i", "", String(i + 1)));
    if (o.skill) {
      // 20은 언제나 성공, 1은 언제나 실패
      const p = Math.min(0.95, Math.max(0.05, (21 - need) / 20)), chance = o.adv ? 1 - (1 - p) ** 2 : p;
      b.append(el("em", "skill", `${o.skill} ${signed(o.bonus)}`));
      b.append(el("span", "", o.text), el("small", o.adv ? "adv" : "", `난이도 ${o.dc}${o.adv ? " · 유리함" : ""} · ${Math.round(chance * 100)}%`));
    } else {
      if (o.tag) b.append(el("em", "tag", o.tag));
      b.append(el("span", "", o.text));
    }
    return b;
  }

  private dice: { root: HTMLElement; body: HTMLElement; num: HTMLElement; to: number }[] = [];
  private start(r: NonNullable<TalkState["roll"]>): void {
    this.roll = { since: r.since, t: 0, done: false };
    this.dice = r.dice.map((to) => {
      const root = el("div", "die"), body = el("div", "body"), num = el("b", "");
      body.innerHTML = D20;
      root.append(body, num);
      return { root, body, num, to };
    });
    const row = el("div", "dice");
    row.append(...this.dice.map((d) => d.root));
    this.stage.replaceChildren(el("div", "what", `${r.skill} 판정`), el("div", "goal", `난이도 ${r.dc}`), row, el("div", "sum"), el("div", "act"));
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
    let used = false;
    for (const d of this.dice) {
      const top: boolean = d.to === r.die && !used;
      used ||= top;
      d.root.className = `die set ${top ? (d.to === 20 ? "best" : r.ok ? "ok" : "bad") : "spare"}`;
    }
    this.stage.dataset.tone = r.ok ? "ok" : "bad";
    const [, , , sum, act] = [...this.stage.children] as HTMLElement[];
    sum.append(el("span", "", `${r.die} ${signed(r.bonus)} = ${r.die + r.bonus}`), el("strong", "", r.die === 20 ? "대성공" : r.die === 1 ? "대실패" : r.ok ? "성공" : "실패"));
    if (r.luck) act.append(btn("luck", "1  티모라께 여쭙는다 (한 번 더 굴린다)", () => this.act({ kind: "say", n: 0 })));
    act.append(btn("", "계속", () => this.act({ kind: "say", n: -1 })));
  }
}
