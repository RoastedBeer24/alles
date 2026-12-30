// 시험용 터치 조작. 게임은 PC 전용으로 만들고, 이것은 폰에서 해 볼 수 있게만 한다.
// 주로 쓰는 입력이 손가락인 기기에서만 켜지고, PC에서는 만들어지지도 않는다. 규칙(src/sim)은 건드리지 않는다.
//
// 왼쪽 스틱으로 걷고 달린다. 커서가 없으므로 노릴 적은 스스로 고르고 (발밑에 고리가 뜬다), 공격을 누르면 다가가서 친다.
// 화면의 인물, 적, 시신을 바로 눌러도 다가가서 할 일을 한다. 공격과 기술 단추는 누른 채 끌면 그쪽으로 겨눈다.

import { SKILLS, type SkillId } from "../sim/classes";
import { LOOT_REACH, sheetOf } from "../sim/items";
import { TALK } from "../sim/rules";
import type { EntityState, InputCmd } from "../sim/types";
import { btn, el } from "./dom";
import type { Act } from "./settings";


/** 스틱의 반지름, 움직이기 시작하는 거리, 달리기 시작하는 거리 (CSS 픽셀). */
const STICK = 46, WALK = 7, RUN = 24;
/** 이보다 짧게, 이보다 덜 움직이고 떼면 화면을 톡 누른 것이다. */
const TAP_MS = 260, TAP_MOVE = 12;
/** 싸울 때는 구를 힘을 남긴다. 스태미나가 low 아래로 내려가면 걷고, high까지 차면 다시 달린다. */
const WIND = { low: 45, high: 75 };
/** 이만큼 끌면 직접 겨누는 것으로 치고, 이만큼 끌면 가장 멀리 겨눈다. */
const DRAG = 18, FULL = 80;

interface Finger {
  /** 누른 단추. 스틱이면 null. */
  act: Act | null;
  from: { x: number; y: number };
  at: { x: number; y: number };
  /** 손을 뗐다. 겨눈 자리가 게임에 전해진 다음에 지운다. */
  up: boolean;
  /** 든 것을 던지려고 눌렀다. 뗄 때 던진다. */
  toss: boolean;
  since: number;
}
/** 다가가서 할 일. */
interface Goal {
  id: number;
  act: "attack" | "interact";
  /** 이만큼 지나면 그만둔다 (초). */
  left: number;
  /** 가까워지지 못하고 있는 시간. */
  stuck: number;
  best: number;
}
export interface TouchHooks {
  press(act: Act, x: number, y: number): void;
  release(act: Act): void;
  /** 겨누던 기술을 그만둔다. */
  cancel(): void;
  /** 한 틱 동안 공격 단추를 누른 것으로 친다. */
  click(): void;
  /** 휠이 고르는 데 쓰는 손가락의 자리. */
  point(x: number, y: number): void;
  /** 화면의 이 자리에 있는, 말을 걸거나 치거나 뒤질 수 있는 상대. */
  pick(x: number, y: number): EntityState | null;
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Touch {
  private fingers = new Map<number, Finger>();
  private zone = el("div", "touch-zone");
  private stick = el("div", "stick");
  private knob = el("i");
  private quit = el("div", "touch-quit", "여기로 끌면 그만둔다");
  private again: HTMLElement;
  private squad: HTMLElement;
  private me: EntityState | null = null;
  /** 지금 노리는 적. */
  target = 0;
  private goal: Goal | null = null;
  private tired = false;
  private hand!: HTMLElement;
  private full: HTMLElement;

  constructor(private root: HTMLElement, private hooks: TouchHooks, onBag: () => void, onMenu: () => void, onAgain: () => void) {
    document.documentElement.classList.add("touch");
    this.stick.append(this.knob);
    this.zone.append(this.stick);
    const key = (act: Act, name: string) => {
      const b = el("div", `tap ${act}`, name);
      b.dataset.tap = act;
      return b;
    };
    const top = el("div", "touch-top");
    top.append((this.squad = key("order", "지시")), (this.full = btn("full", "전체 화면", fullscreen)), btn("", "가방", onBag), btn("", "설정", onMenu));
    this.again = btn("touch-again", "싸우기 전으로", onAgain);
    root.prepend(this.zone);
    root.append(key("jump", "점프"), (this.hand = key("interact", "행동")), top, this.again, this.quit);

    const finger = (e: PointerEvent) => this.fingers.get(e.pointerId);
    root.addEventListener("pointerdown", (e) => {
      const on = e.target as HTMLElement, act = on.closest<HTMLElement>("[data-tap]")?.dataset.tap as Act | undefined, at = { x: e.clientX, y: e.clientY };
      if (!act && on !== this.zone) return;
      if (act) {
        const toss = act === "attack" && !!this.me?.hold;
        this.fingers.set(e.pointerId, { act, from: at, at, up: false, toss, since: performance.now() });
        if (act !== "attack") this.goal = null;
        hooks.point(at.x, at.y);
        if (act !== "attack") hooks.press(act, at.x, at.y);
        else if (!toss) hooks.click();
      } else if (!this.walking()) this.fingers.set(e.pointerId, { act: null, from: at, at, up: false, toss: false, since: performance.now() });
    });
    window.addEventListener("pointermove", (e) => {
      const f = finger(e);
      if (!f || f.up) return;
      f.at = { x: e.clientX, y: e.clientY };
      if (f.act) return hooks.point(e.clientX, e.clientY);
      // 스틱의 바닥은 손가락을 따라온다. 그래야 방향을 바로 뒤집을 수 있다
      const dx = f.at.x - f.from.x, dy = f.at.y - f.from.y, l = Math.hypot(dx, dy);
      if (l > STICK) f.from = { x: f.at.x - (dx / l) * STICK, y: f.at.y - (dy / l) * STICK };
    });
    window.addEventListener("pointerup", (e) => {
      const f = finger(e);
      if (!f) return;
      if (!f.act) {
        this.fingers.delete(e.pointerId);
        if (performance.now() - f.since > TAP_MS || Math.hypot(e.clientX - f.from.x, e.clientY - f.from.y) > TAP_MOVE) return;
        const t = hooks.pick(e.clientX, e.clientY);
        if (t) this.seek(t.id, t.foe && t.hp > 0 ? "attack" : "interact");
        return;
      }
      // 겨누던 손가락을 그만두기 위에서 뗐다
      const q = this.quit.getBoundingClientRect(), off = this.root.classList.contains("aiming") && e.clientX > q.left && e.clientX < q.right && e.clientY > q.top && e.clientY < q.bottom;
      if (off) return hooks.cancel(), void this.fingers.delete(e.pointerId);
      f.up = true;
      if (f.toss) hooks.click();
    });
    window.addEventListener("pointercancel", (e) => {
      if (!finger(e)) return;
      this.fingers.delete(e.pointerId);
      hooks.cancel();
    });
    // 화면에 손가락이 하나도 없는데 남은 것은 뗀 신호를 놓친 것이다. 혼자 계속 걷지 않게 지운다
    window.addEventListener("touchend", (e) => {
      const lost = [...this.fingers].filter(([, f]) => !f.up);
      if (e.touches.length || !lost.length) return;
      for (const [id] of lost) this.fingers.delete(id);
      hooks.cancel();
    });
    // 길게 눌러 뜨는 메뉴와 두 번 눌러 커지는 것을 막는다. 창 안의 단추와 스크롤은 그대로 둔다
    root.addEventListener("touchstart", (e) => (e.target as HTMLElement).closest("[data-tap], .touch-zone") && e.preventDefault(), { passive: false });
    window.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("gesturestart", (e) => e.preventDefault());
  }

  clear(): void {
    this.fingers.clear();
    this.goal = null;
  }

  private seek(id: number, act: Goal["act"]): void {
    this.goal = { id, act, left: 5, stuck: 0, best: 1e9 };
    if (act === "attack") this.target = id;
  }

  private walking(): Finger | undefined {
    return [...this.fingers.values()].find((f) => !f.act);
  }
  private pressing(act?: Act): Finger | undefined {
    return [...this.fingers.values()].find((f) => (act ? f.act === act : f.act === "attack" || f.act === "bonus" || f.act?.startsWith("skill")));
  }

  /** 스틱이 가리키는 쪽. 쉬고 있으면 null. */
  private way(): { x: number; z: number; l: number } | null {
    const f = this.walking(), dx = f ? f.at.x - f.from.x : 0, dz = f ? f.at.y - f.from.y : 0, l = Math.hypot(dx, dz);
    return l > WALK ? { x: dx / l, z: dz / l, l } : null;
  }

  /** 이 프레임의 입력. point보다 먼저 부른다. */
  cmd(me: EntityState, all: EntityState[], clicked: boolean, dt: number): InputCmd {
    const w = this.way(), a = this.pressing("attack"), held = !!a && !a.up && !a.toss, fight = me.mode === "combat";
    this.tired = fight && (this.tired ? me.stamina < WIND.high : me.stamina < WIND.low);
    if (w) {
      this.goal = null;
      return { mx: w.x, mz: w.z, run: w.l > RUN && !this.tired, attack: clicked || held };
    }
    // 끌어서 겨누는 중이면 제자리에서 친다
    if (held && !this.dragged(a) && !me.hold && this.target) {
      if (this.goal?.id !== this.target || this.goal.act !== "attack") this.seek(this.target, "attack");
      this.goal!.left = 1.2;
    }
    const g = this.goal, t = g && all.find((e) => e.id === g.id);
    if (!g || !t || (g.act === "attack" && t.hp <= 0) || (g.left -= dt) <= 0) {
      this.goal = null;
      return { mx: 0, mz: 0, run: false, attack: clicked || held };
    }
    const s = sheetOf(me.kind, me.level, me.gear, me.hero), d = gap(t, me), near = g.act === "attack" ? (s.shot ? 8 : s.reach * 0.85) : t.npc ? TALK.reach * 0.7 : LOOT_REACH * 0.6;
    if (d <= near) {
      if (g.act === "interact") return (this.goal = null), this.hooks.press("interact", 0, 0), this.hooks.release("interact"), { mx: 0, mz: 0, run: false, attack: false };
      // 톡 누른 것은 한 번만 친다
      if (!held) this.goal = null;
      return { mx: 0, mz: 0, run: false, attack: true };
    }
    // 나무나 바위에 걸려 다가가지 못하면 그만둔다
    if (d < g.best - 0.05) (g.best = d), (g.stuck = 0);
    else if ((g.stuck += dt) > 0.8) this.goal = null;
    return { mx: (t.x - me.x) / d, mz: (t.z - me.z) / d, run: d > near + 0.8 && !this.tired, attack: false };
  }

  private dragged(f: Finger | undefined): boolean {
    return !!f && Math.hypot(f.at.x - f.from.x, f.at.y - f.from.y) > DRAG;
  }

  /** 겨눈 자리. skill은 누르고 있는 기술. */
  point(me: EntityState, all: EntityState[], skill: SkillId | null): { x: number; z: number } {
    const form = skill ? SKILLS[skill].form : null, far = me.hold ? me.toss : form && "range" in form && form.range ? form.range : 6;
    // 단추를 끌어서 직접
    const f = this.pressing(), dx = f ? f.at.x - f.from.x : 0, dy = f ? f.at.y - f.from.y : 0, l = Math.hypot(dx, dy);
    if (this.dragged(f)) {
      const k = (far * Math.min(1, l / FULL)) / l;
      return { x: me.x + dx * k, z: me.z + dy * k };
    }
    // 걷는 쪽, 서 있으면 보는 쪽
    const go = this.way(), still = !go, ux = go ? go.x : -Math.sin(me.yaw), uz = go ? go.z : -Math.cos(me.yaw);
    const g = this.goal && all.find((e) => e.id === this.goal!.id);
    if (g && !skill && !me.hold) return { x: g.x, z: g.z };
    if (form && (form.kind === "heal" || (form.kind === "buff" && !form.foe))) {
      // 도울 기술은 가장 다친 일행에게. 내가 가장 다쳤거나 다친 사람이 없으면 나에게
      const hurt = all.filter((e) => !e.foe && !e.npc && e.saves[1] < 3 && e.hp < e.maxHp && (form.kind === "heal" || e.hp > 0) && gap(e, me) <= far).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      return hurt && form.kind === "heal" ? { x: hurt.x, z: hurt.z } : { x: me.x, z: me.z };
    }
    const sight = skill || me.hold ? Math.max(far, 9) : me.mode === "combat" ? 12 : 7.5;
    let best: EntityState | null = null, score = 1e9;
    for (const e of all) {
      const d = gap(e, me);
      if (!e.foe || e.lifted || e.hp <= 0 || !e.seenBy.includes(me.id) || d > sight) continue;
      // 미는 쪽의 적을 먼저, 노리던 적은 웬만하면 그대로
      const v = d - (((e.x - me.x) * ux + (e.z - me.z) * uz) / (d || 1)) * (still ? 0.3 : 1.6) - (e.id === this.target ? 0.7 : 0);
      if (v < score) (score = v), (best = e);
    }
    this.target = best?.id ?? 0;
    // 평소에 멀리 있는 적은 고리만 띄운다. 겨눈 자리까지 거기 두면 곁의 것을 고르지 못한다
    if (best && me.mode !== "combat" && !skill && !me.hold && !this.pressing("attack") && gap(best, me) > 2) best = null;
    const ahead = me.hold ? me.toss * 0.7 : 1.2;
    return best ? { x: best.x, z: best.z } : { x: me.x + ux * ahead, z: me.z + uz * ahead };
  }

  /** 겨눈 자리가 게임에 전해진 뒤에 부른다. 뗀 단추의 일을 이제 한다. */
  flush(clicked: boolean): void {
    for (const [id, f] of this.fingers) {
      if (!f.up || (f.act === "attack" && clicked)) continue;
      this.fingers.delete(id);
      if (f.act && f.act !== "attack") this.hooks.release(f.act);
    }
  }

  /** 조작할 수 없는 동안(대화, 가방, 설정, 메인 화면)에는 on이 false다. */
  update(on: boolean, me: EntityState, all: EntityState[], aiming: boolean): void {
    this.me = me;
    if (!on && this.fingers.size) this.clear(), this.hooks.cancel();
    this.root.classList.toggle("idle", !on);
    this.root.classList.toggle("aiming", aiming);
    // "행동" 단추는 지금 할 수 있는 일을 이름으로 보여 준다
    const near = me.hold ? "내려놓기" : me.near ? (me.near.need ? "무겁다" : { talk: "말 걸기", loot: "뒤지기", pick: "줍기", grab: "들기", hoist: "들기", aid: "일으키기", bed: "눕기", meal: "저녁상", look: "살피기", ride: "광차", fire: "불", search: "뒤지기", door: "문", bind: "묶기", gate: "떠나기" }[me.near.does]) : "행동";
    if (this.hand.textContent !== near) this.hand.textContent = near;
    this.hand.classList.toggle("ready", near !== "행동" && near !== "무겁다");
    this.full.hidden = !document.fullscreenEnabled || !!document.fullscreenElement;
    this.squad.hidden = !all.some((e) => e.bot);
    this.again.hidden = me.hp > 0;
    const f = this.walking(), l = f ? Math.hypot(f.at.x - f.from.x, f.at.y - f.from.y) : 0, k = Math.min(1, STICK / (l || 1));
    this.stick.classList.toggle("on", !!f);
    this.stick.classList.toggle("run", l > RUN);
    this.stick.style.transform = f ? `translate(${f.from.x}px, ${f.from.y}px)` : "";
    if (!f) this.knob.style.transform = "";
    else {
      this.knob.style.transform = `translate(${(f.at.x - f.from.x) * k}px, ${(f.at.y - f.from.y) * k}px)`;
    }
    const held = new Set([...this.fingers.values()].flatMap((q) => (q.act && !q.up ? [q.act] : [])));
    for (const b of this.root.querySelectorAll<HTMLElement>("[data-tap]")) b.classList.toggle("held", held.has(b.dataset.tap as Act));
  }
}

/** 주소창과 위쪽 띠를 걷어 낸다. 단추를 누른 그 순간에만 부를 수 있고, 막힌 곳에서는 조용히 넘어간다. */
export function fullscreen(): void {
  if (!document.fullscreenEnabled || document.fullscreenElement) return;
  document.documentElement
    .requestFullscreen({ navigationUI: "hide" })
    .then(() => (screen.orientation as unknown as { lock?: (o: string) => Promise<void> }).lock?.("landscape"))
    .catch(() => {});
}

/** 설정 창의 "조작" 자리에 넣는 안내. */
export const TOUCH_GUIDE: [string, string][] = [
  ["왼쪽 스틱", "살짝 밀면 걷고, 더 밀면 달린다. 화면의 빈 곳 어디를 끌어도 된다"],
  ["화면을 톡", "사람을 누르면 다가가 말을 걸고, 적을 누르면 다가가 치고, 시신을 누르면 뒤진다"],
  ["공격", "고리가 뜬 적에게 다가가서 친다. 누르고 있으면 이어서 친다"],
  ["기술", "짧게 누르면 바로 쓰고, 누른 채 끌면 겨눈 다음 떼면 나간다"],
  ["받아치기", "맞기 직전에 누른다"],
  ["행동", "지금 할 수 있는 일로 이름이 바뀐다. 길게 누르면 은신, 휴식, 밀기가 있는 행동 휠이 열린다"],
  ["든 것 던지기", "공격 단추를 누른 채 끌어 겨누고, 떼면 던진다"],
  ["지시", "노리는 적부터 치게 한다. 길게 누르면 지시 휠이 열린다"],
  ["일행의 초상화", "누르면 그 동료를 조종한다"],
];
