// 혼자 하다가 다른 창으로 나가면 멈춘다. 돌아와서 아무 키나 누르거나 화면을 누르면 이어진다.
// 잠깐 메시지를 보는 사이에 맞아 죽지 않게 한다. 함께하는 사람이 있으면 멈추지 않는다 (main.ts의 hold).

import { el } from "./dom";
import { settings, TOUCH } from "./settings";

export class Away {
  readonly root = el("div", "away");
  on = false;

  /** may는 지금 멈춰도 되는가. turn은 멈추거나 이어질 때. */
  constructor(private may: () => boolean, private turn: () => void) {
    const box = el("div", "panel");
    box.append(el("b", "", "멈춤"), el("span", "", "아무 키나 누르거나 화면을 누르면 이어진다"));
    this.root.append(box);
    this.root.setAttribute("role", "status");
    if (TOUCH) return;
    // 전체 화면으로 바뀔 때처럼 잠깐 스치는 것은 치지 않는다
    window.addEventListener("blur", () => setTimeout(() => !document.hasFocus() && settings.opt.away && this.may() && this.set(true), 150));
    window.addEventListener("keydown", (e) => {
      // Alt+Tab에서 남은 키로는 풀리지 않는다
      if (!this.on || /^(Alt|Control|Meta)/.test(e.code)) return;
      this.set(false);
      if (e.code === "Escape") e.stopImmediatePropagation();
    }, true);
    // 돌아오며 누른 클릭이 공격이 되지 않게, 손을 뗀 뒤에 걷는다
    this.root.addEventListener("pointerup", () => setTimeout(() => this.set(false), 0));
  }

  set(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.root.classList.toggle("on", on);
    this.turn();
  }
}
