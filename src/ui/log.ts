// 지난 대화 창. 진행과 함께 저장된 자리(src/sim/log.ts)를 대본에서 찾아 읽어 준다.

import { recall } from "../sim/log";
import type { LogRow } from "../sim/types";
import { SCENES, type SceneId } from "../story";
import { PEOPLE } from "../story/cast";
import type { Npc, Scene } from "../story/types";
import { btn, el, josa } from "./dom";
import { settings, TOUCH } from "./settings";

/** 장면의 머리말. 상대가 있으면 그 이름이고, 밤의 일에는 제목이 있다. */
const headOf = (scene: SceneId | null, by: string): string => (!scene ? "길에서" : (SCENES[scene] as Scene).title ?? (Object.hasOwn(PEOPLE, scene) ? `${josa(by, "과", "와")} ${PEOPLE[scene as Npc].name}` : by));

export class LogPanel {
  readonly root = el("div", "past");
  open = false;
  private list = el("div", "list");
  private last: LogRow[] | null = null;
  private scene: string | null | undefined;

  constructor() {
    const box = el("div", "panel sheet"), head = el("div", "head");
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "지난 대화");
    this.list.tabIndex = 0;
    head.append(el("b", "", "지난 대화"), btn("", TOUCH ? "닫기" : "닫기 Esc", () => this.toggle(false)));
    box.append(head, this.list);
    this.root.append(box);
    this.root.addEventListener("pointerdown", (e) => e.target === this.root && this.toggle(false));
  }

  toggle(on = !this.open): void {
    this.open = on;
    this.last = null;
    this.root.classList.toggle("on", on);
    if (!on) this.list.replaceChildren();
  }

  /** talking은 지금 이야기하는 상대. 대화 중이 아니면 undefined. mine은 이 사람의 자리, friends는 함께하는 다른 사람들의 이름 (자리를 적지 않던 때의 줄에만 쓴다). */
  update(log: LogRow[], talking: Npc | null | undefined, mine: string, friends: string[]): void {
    if (!this.open || (log === this.last && this.scene === talking)) return;
    // 맨 아래를 보고 있었으면 새 줄을 따라간다
    const l = this.list, low = !this.last || l.scrollHeight - l.scrollTop - l.clientHeight < 40;
    this.last = log;
    this.scene = talking;
    const out: HTMLElement[] = [];
    let with_ = "";
    for (const r of log) {
      const s = recall(r.say);
      if (!s || (s.own && (r.seat == null ? friends.includes(r.by) : r.seat !== mine))) continue;
      const block = s.scene ? `${s.scene}|${r.by}` : "~";
      if (block !== with_) {
        with_ = block;
        out.push(el("h4", "", headOf(s.scene, r.by)));
      }
      if (s.kind === "pick") out.push(row("me", r.by, s.text));
      else if (s.kind === "roll") {
        const p = el("p", `sum ${s.ok ? "ok" : "bad"}`);
        p.append(`${s.skill} 판정 ${s.sum} `, el("b", "", s.ok ? "성공" : "실패"));
        out.push(p);
      } else if (s.by === "n") out.push(el("p", "prose", s.text));
      else out.push(row(s.by, PEOPLE[s.by].name, s.text));
    }
    if (!out.length) out.push(el("p", "none", `아직 나눈 이야기가 없다.${TOUCH ? "" : ` ${settings.by("log")} 언제든 다시 연다.`}`));
    l.replaceChildren(...out);
    if (low) l.scrollTop = l.scrollHeight;
    if (document.activeElement === document.body) l.focus({ preventScroll: true });
  }
}

const row = (cls: string, name: string, text: string): HTMLElement => {
  const p = el("p", cls);
  p.append(el("b", "", name), el("span", "", text));
  return p;
};
