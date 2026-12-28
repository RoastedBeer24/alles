// 기술 겨누기: 기술 키를 누르고 있으면 닿을 자리와 맞을 상대가 보이고, 떼면 나간다. 짧게 누르면 곧바로 나간다.

import { aimNote, type AimPlan, instant, planAim } from "../sim/aim";
import { SKILLS, type SkillId } from "../sim/classes";
import type { Action, EntityState } from "../sim/types";
import { el } from "./dom";
import { type Act, settings, TOUCH } from "./settings";

/** 이보다 길게 누르면 범위가 보인다 (밀리초). */
const HOLD = 160;

export class Aim {
  readonly root = el("div", "aim");
  private on: { act: Act; since: number } | null = null;
  private me: EntityState | null = null;
  plan: (AimPlan & { tint: string }) | null = null;

  constructor(private act: (a: Action) => void) {
    this.root.append(el("b"), el("span"), el("small"));
  }

  private of(act: Act): SkillId | null {
    const list = this.me?.arts ?? [];
    return (act === "bonus" ? list[list.length - 1]?.id : list.slice(0, -1)[Number(act.slice(5)) - 1]?.id) ?? null;
  }
  private fire(act: Act): void {
    this.act(act === "bonus" ? { kind: "bonus" } : { kind: "skill", n: Number(act.slice(5)) - 1 });
  }

  /** 누르고 있는 기술. */
  get skill(): SkillId | null {
    return this.on && this.of(this.on.act);
  }
  /** 겨누는 중인가 (범위가 보이고 있는가). */
  get open(): boolean {
    return !!this.plan;
  }

  press(act: Act): void {
    this.cancel();
    const id = this.of(act);
    if (!id || instant(id)) return this.fire(act);
    this.on = { act, since: performance.now() };
  }

  /** 뗐거나, 겨누는 중에 공격 단추를 눌렀다. */
  release(act?: Act): void {
    const o = this.on;
    if (!o || (act && act !== o.act)) return;
    this.cancel();
    this.fire(o.act);
  }

  cancel(): void {
    this.on = this.plan = null;
    this.root.classList.remove("on");
  }

  /** 시험 도구에서 바로 열 수 있게 한다. */
  show(): void {
    if (this.on) this.on.since = -1e9;
  }

  update(me: EntityState, all: EntityState[], at: { x: number; z: number } | null, move: { mx: number; mz: number }, mouse: { x: number; y: number }): void {
    this.me = me;
    if (!this.on) return;
    const id = this.of(this.on.act);
    if (!id || me.hp <= 0 || me.talk || me.hold || me.lifted) return this.cancel();
    if (!at || performance.now() - this.on.since < HOLD) return;
    const d = SKILLS[id], art = me.arts.find((a) => a.id === id)!;
    this.plan = { ...planAim(me, id, at.x, at.z, { x: move.mx, z: move.mz }, all, settings.opt.friendly), tint: d.tint };
    const pals = this.plan.on.filter((q) => q.friend && !q.good).length;
    const bad = art.wait > 0.05 ? `${art.wait.toFixed(1)}초 뒤` : art.left === 0 ? "더는 쓸 수 없다" : d.cost === "slot" && me.slots[0] <= 0 ? "주문 슬롯이 없다" : d.cost === "ki" && me.ki[0] <= 0 ? "기가 없다" : this.plan.lost ? "겨눈 상대가 없다" : pals ? "아군이 범위 안에 있다" : "";
    const [name, note, tip] = [...this.root.children] as HTMLElement[];
    name.textContent = d.name;
    note.textContent = aimNote(me, id);
    tip.textContent = bad || (TOUCH ? "끌어서 겨누고, 떼면 쓴다" : `떼면 쓴다 · ${settings.short(settings.key("parry"))}으로 그만두기`);
    this.root.classList.add("on");
    this.root.classList.toggle("bad", !!bad);
    this.root.style.transform = `translate(${Math.min(innerWidth - 210, mouse.x + 22)}px, ${Math.min(innerHeight - 80, mouse.y + 14)}px)`;
  }
}
