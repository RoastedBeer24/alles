// 키보드 입력을 모아 매 프레임 조작 한 벌로 만든다.

import type { InputCmd } from "../sim/types";

/** 이보다 짧게 눌렀다 떼면 누른 것(탭)으로 친다. */
const TAP_MS = 200;
const isRun = (code: string) => code === "ShiftLeft" || code === "ShiftRight";

export class Keys {
  private down = new Set<string>();
  /** 키를 눌렀을 때 한 번 불린다. */
  onPress: (code: string) => void = () => {};
  /** 달리기 키를 짧게 눌렀다 뗐을 때 불린다 (구르기). 길게 누르면 달리기일 뿐이다. */
  onTapRun: () => void = () => {};
  private runSince = 0;

  constructor() {
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.repeat) {
        this.onPress(e.code);
        if (isRun(e.code)) this.runSince = performance.now();
      }
      this.down.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => {
      if (isRun(e.code) && this.down.has(e.code) && performance.now() - this.runSince < TAP_MS) this.onTapRun();
      this.down.delete(e.code);
    });
    window.addEventListener("blur", () => this.down.clear());
  }

  cmd(): InputCmd {
    const d = this.down;
    const mx = (d.has("KeyD") || d.has("ArrowRight") ? 1 : 0) - (d.has("KeyA") || d.has("ArrowLeft") ? 1 : 0);
    const mz = (d.has("KeyS") || d.has("ArrowDown") ? 1 : 0) - (d.has("KeyW") || d.has("ArrowUp") ? 1 : 0);
    return { mx, mz, run: d.has("ShiftLeft") || d.has("ShiftRight") };
  }
}
