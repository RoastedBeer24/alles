// 키보드 입력을 모아 매 프레임 조작 한 벌로 만든다.

import type { InputCmd } from "../sim/types";

export class Keys {
  private down = new Set<string>();
  /** 키를 눌렀을 때 한 번 불린다. */
  onPress: (code: string) => void = () => {};

  constructor() {
    window.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (!e.repeat) this.onPress(e.code);
      this.down.add(e.code);
      if (e.code.startsWith("Arrow") || e.code === "Space") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => this.down.delete(e.code));
    window.addEventListener("blur", () => this.down.clear());
  }

  cmd(): InputCmd {
    const d = this.down;
    const mx = (d.has("KeyD") || d.has("ArrowRight") ? 1 : 0) - (d.has("KeyA") || d.has("ArrowLeft") ? 1 : 0);
    const mz = (d.has("KeyS") || d.has("ArrowDown") ? 1 : 0) - (d.has("KeyW") || d.has("ArrowUp") ? 1 : 0);
    return { mx, mz, run: d.has("ShiftLeft") || d.has("ShiftRight") };
  }
}
