// 키보드와 마우스 단추를 모아 조작으로 바꾼다. 어떤 키가 무엇인지는 settings가 정한다.

import type { InputCmd } from "../sim/types";
import { ACTS, type Act, codeOf, settings } from "./settings";

/** 이보다 짧게 눌렀다 떼면 누른 것(탭)으로 친다. */
const TAP_MS = 200;

export class Keys {
  private down = new Set<string>();
  /** 조작 키를 눌렀을 때 한 번 불린다. */
  onAct: (act: Act) => void = () => {};
  /** 조작 키에서 손을 뗐을 때. */
  onUp: (act: Act) => void = () => {};
  /** 아무 조작에도 배정하지 않은 키를 눌렀을 때. */
  onOther: (code: string) => void = () => {};
  /** 무엇보다 먼저 받는다. true를 돌려주면 다른 데로 가지 않는다. */
  grab: (code: string) => boolean = () => false;
  private runSince = 0;
  /** 짧게 눌렀다 뗀 공격도 한 번은 전한다. */
  clicked = false;
  /** 설정 창이 열려 있는 동안에는 조작을 받지 않는다. */
  enabled = true;
  /** 싸우는 중이 아니다. "늘 달리기"는 이때만 듣는다. 싸울 때 늘 달리면 숨이 바닥난다. */
  calm = false;

  constructor(canvas: HTMLElement) {
    window.addEventListener("keydown", (e) => {
      // Ctrl이나 Alt가 함께 눌렸어도 브라우저의 단축키로 남겨 둔 것(shield.ts)이 아니면 조작으로 받는다
      if (((e.ctrlKey || e.metaKey || e.altKey) && !e.defaultPrevented) || !this.enabled) return;
      const code = codeOf(e.code);
      if (!e.repeat) this.press(code);
      if (code.startsWith("Arrow") || code === "Space" || code === "Tab") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.release(codeOf(e.code)));
    canvas.addEventListener("pointerdown", (e) => this.enabled && this.press(`Mouse${e.button}`));
    // 단추 여럿을 함께 누르면 pointerdown은 처음 하나에만 온다
    canvas.addEventListener("mousedown", (e) => {
      if (e.button) e.preventDefault();
      if (this.enabled && !this.down.has(`Mouse${e.button}`)) this.press(`Mouse${e.button}`);
    });
    window.addEventListener("mouseup", (e) => {
      if (e.button > 2) e.preventDefault();
      this.release(`Mouse${e.button}`);
    });
    window.addEventListener("pointercancel", () => (this.clear(), this.onLost()));
    canvas.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("blur", () => (this.clear(), this.onLost()));
  }

  /** 누르고 있던 것을 놓친 채 끝났다. 겨누던 것과 휠을 거둔다. */
  onLost: () => void = () => {};

  clear(): void {
    this.down.clear();
    this.clicked = false;
  }

  private press(code: string): void {
    if (this.grab(code)) return;
    this.down.add(code);
    const act = (Object.keys(ACTS) as Act[]).find((a) => settings.binds[a] === code);
    if (!act) return this.onOther(code);
    if (act === "run") this.runSince = performance.now();
    if (act === "attack") this.clicked = true;
    this.onAct(act);
  }

  private release(code: string): void {
    const had = this.down.delete(code), act = had && (Object.keys(ACTS) as Act[]).find((a) => settings.binds[a] === code);
    if (act && this.enabled) this.onUp(act);
    // 달리기 키를 짧게 눌렀다 떼면 구르기다. 길게 누르면 달리기일 뿐이다.
    if (had && this.enabled && settings.opt.tapRoll && code === settings.binds.run && performance.now() - this.runSince < TAP_MS) this.onAct("roll");
  }

  cmd(): InputCmd {
    const on = (a: Act) => this.down.has(settings.binds[a]);
    // 화살표는 다른 데 배정하지 않았으면 언제나 이동이다
    const arrow = (code: string) => this.down.has(code) && !Object.values(settings.binds).includes(code);
    const mx = (on("right") || arrow("ArrowRight") ? 1 : 0) - (on("left") || arrow("ArrowLeft") ? 1 : 0);
    const mz = (on("down") || arrow("ArrowDown") ? 1 : 0) - (on("up") || arrow("ArrowUp") ? 1 : 0);
    return { mx, mz, run: on("run") !== (settings.opt.dash && this.calm), attack: on("attack") || this.clicked };
  }
}
