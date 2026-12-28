// 시험용 터치 조작. 게임은 PC 전용으로 만들고, 이것은 폰에서 해 볼 수 있게만 한다.
// 주로 쓰는 입력이 손가락인 기기에서만 켜지고, PC에서는 만들어지지도 않는다. 규칙(src/sim)은 건드리지 않는다.
//
// 왼쪽을 끌면 걷고, 끝까지 끌면 달린다. 커서가 없으므로 겨눌 자리는 스스로 고른다: 가까운 적, 없으면 보는 쪽.
// 공격과 기술 단추는 누른 채 끌면 그쪽으로 겨눈다.

import { SKILLS, type SkillId } from "../sim/classes";
import { sheetOf } from "../sim/items";
import type { EntityState, InputCmd } from "../sim/types";
import { btn, el } from "./dom";
import type { Act } from "./settings";

/** 스틱의 반지름, 움직이기 시작하는 거리, 달리기 시작하는 거리 (CSS 픽셀). */
const STICK = 52, WALK = 10, RUN = 46;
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
  private target = 0;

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
    top.append((this.squad = key("order", "지시")), btn("", "가방", onBag), btn("", "설정", onMenu));
    this.again = btn("touch-again", "처음부터 다시", onAgain);
    root.prepend(this.zone);
    root.append(key("jump", "점프"), key("interact", "손"), top, this.again, this.quit);

    const finger = (e: PointerEvent) => this.fingers.get(e.pointerId);
    root.addEventListener("pointerdown", (e) => {
      const on = e.target as HTMLElement, act = on.closest<HTMLElement>("[data-tap]")?.dataset.tap as Act | undefined, at = { x: e.clientX, y: e.clientY };
      if (!act && on !== this.zone) return;
      if (act) {
        const toss = act === "attack" && !!this.me?.hold;
        this.fingers.set(e.pointerId, { act, from: at, at, up: false, toss });
        hooks.point(at.x, at.y);
        if (act !== "attack") hooks.press(act, at.x, at.y);
        else if (!toss) hooks.click();
      } else if (at.x < innerWidth * 0.55 && !this.walking()) this.fingers.set(e.pointerId, { act: null, from: at, at, up: false, toss: false });
    });
    window.addEventListener("pointermove", (e) => {
      const f = finger(e);
      if (!f || f.up) return;
      f.at = { x: e.clientX, y: e.clientY };
      if (f.act) hooks.point(e.clientX, e.clientY);
    });
    window.addEventListener("pointerup", (e) => {
      const f = finger(e);
      if (!f) return;
      if (!f.act) return void this.fingers.delete(e.pointerId);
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
  }

  private walking(): Finger | undefined {
    return [...this.fingers.values()].find((f) => !f.act);
  }
  private pressing(act?: Act): Finger | undefined {
    return [...this.fingers.values()].find((f) => (act ? f.act === act : f.act === "attack" || f.act === "bonus" || f.act?.startsWith("skill")));
  }

  cmd(clicked: boolean): InputCmd {
    const f = this.walking(), dx = f ? f.at.x - f.from.x : 0, dz = f ? f.at.y - f.from.y : 0, l = Math.hypot(dx, dz), go = l > WALK, a = this.pressing("attack");
    return { mx: go ? dx / l : 0, mz: go ? dz / l : 0, run: l > RUN, attack: clicked || (!!a && !a.up && !a.toss) };
  }

  /** 겨눈 자리. skill은 누르고 있는 기술. */
  point(me: EntityState, all: EntityState[], skill: SkillId | null): { x: number; z: number } {
    const form = skill ? SKILLS[skill].form : null, far = me.hold ? me.toss : form && "range" in form && form.range ? form.range : 6;
    // 단추를 끌어서 직접
    const f = this.pressing(), dx = f ? f.at.x - f.from.x : 0, dy = f ? f.at.y - f.from.y : 0, l = Math.hypot(dx, dy);
    if (l > DRAG) {
      const k = (far * Math.min(1, l / FULL)) / l;
      return { x: me.x + dx * k, z: me.z + dy * k };
    }
    // 걷는 쪽, 서 있으면 보는 쪽
    const go = this.cmd(false), still = !go.mx && !go.mz, ux = still ? -Math.sin(me.yaw) : go.mx, uz = still ? -Math.cos(me.yaw) : go.mz;
    if (form && (form.kind === "heal" || (form.kind === "buff" && !form.foe))) {
      // 도울 기술은 가장 다친 일행에게. 내가 가장 다쳤거나 다친 사람이 없으면 나에게
      const hurt = all.filter((e) => e.kind === "player" && !e.npc && e.saves[1] < 3 && e.hp < e.maxHp && (form.kind === "heal" || e.hp > 0) && gap(e, me) <= far).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      return hurt && form.kind === "heal" ? { x: hurt.x, z: hurt.z } : { x: me.x, z: me.z };
    }
    // 평소에는 무기가 닿는 적만 노린다. 멀리 있는 적에게 헛되이 덤비지 않게
    const s = sheetOf(me.kind, me.level, me.gear, me.hero), sight = skill || me.hold ? Math.max(far, 9) : me.mode === "combat" ? 12 : s.shot ? 9 : s.reach + 0.6;
    let best: EntityState | null = null, score = 1e9;
    for (const e of all) {
      const d = gap(e, me);
      if (e.kind === "player" || e.npc || e.lifted || e.hp <= 0 || !e.seenBy.includes(me.id) || d > sight) continue;
      // 미는 쪽의 적을 먼저, 노리던 적은 웬만하면 그대로
      const v = d - (((e.x - me.x) * ux + (e.z - me.z) * uz) / (d || 1)) * (still ? 0.3 : 1.6) - (e.id === this.target ? 0.7 : 0);
      if (v < score) (score = v), (best = e);
    }
    this.target = best?.id ?? 0;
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
    this.squad.hidden = !all.some((e) => e.bot);
    this.again.hidden = me.hp > 0;
    const f = this.walking(), l = f ? Math.hypot(f.at.x - f.from.x, f.at.y - f.from.y) : 0, k = Math.min(1, STICK / (l || 1));
    this.stick.classList.toggle("on", !!f);
    this.stick.classList.toggle("run", l > RUN);
    if (f) {
      this.stick.style.transform = `translate(${f.from.x}px, ${f.from.y}px)`;
      this.knob.style.transform = `translate(${(f.at.x - f.from.x) * k}px, ${(f.at.y - f.from.y) * k}px)`;
    }
    const held = new Set([...this.fingers.values()].flatMap((q) => (q.act && !q.up ? [q.act] : [])));
    for (const b of this.root.querySelectorAll<HTMLElement>("[data-tap]")) b.classList.toggle("held", held.has(b.dataset.tap as Act));
  }
}

/** 설정 창의 "조작" 자리에 넣는 안내. */
export const TOUCH_GUIDE: [string, string][] = [
  ["화면 왼쪽을 끌기", "걷기. 끝까지 끌면 달린다"],
  ["공격", "가까운 적을 알아서 노린다. 누른 채 끌면 그쪽을 친다"],
  ["기술", "짧게 누르면 바로 쓰고, 누른 채 끌면 겨눈 다음 떼면 나간다"],
  ["받아치기", "맞기 직전에 누른다"],
  ["손", "말 걸기, 들기, 뒤지기, 일으키기. 길게 누르면 은신, 휴식, 밀기 같은 행동 휠이 열린다"],
  ["든 것 던지기", "공격 단추를 누른 채 끌어 겨누고, 떼면 던진다"],
  ["지시", "겨눈 적부터 치게 한다. 길게 누르면 지시 휠이 열린다"],
  ["일행의 초상화", "누르면 그 동료를 조종한다"],
];
