// 걸어 다닐 때의 내레이션. 화면 아래에 한 줄이 떴다가 사라진다. 걸음을 막지 않고, 대화하는 동안에는 기다린다.

import { el } from "./dom";
import "./tell.css";

interface Row {
  text: string;
  tag: string;
  found: boolean;
}
/** 이보다 많이 밀리면 오래된 것부터 버린다. 지난 대화(L)에는 남는다. */
const QUEUE = 6;

export class TellBox {
  readonly root = el("div", "tell");
  private queue: Row[] = [];
  private left = 0;
  /** 다음 줄까지 비워 두는 시간. */
  private gap = 0;

  constructor() {
    this.root.setAttribute("role", "status");
  }

  push(row: Row): void {
    this.queue.push(row);
    if (this.queue.length > QUEUE) this.queue.shift();
  }

  clear(): void {
    this.queue = [];
    this.left = this.gap = 0;
    this.root.classList.remove("on");
  }

  /** hold면 새 줄을 꺼내지 않는다 (대화, 어둠). busy면 싸우는 중이라 치운다. 새로 나온 줄을 돌려준다. */
  update(dt: number, hold: boolean, busy: boolean): Row | null {
    if (busy) return this.clear(), null;
    if (this.left > 0) {
      this.left -= dt;
      if (hold) this.left = 0;
      if (this.left <= 0) this.root.classList.remove("on"), (this.gap = 0.45);
      return null;
    }
    if (this.gap > 0) this.gap -= dt;
    if (hold || this.gap > 0 || !this.queue.length) return null;
    const r = this.queue.shift()!;
    this.root.replaceChildren(...(r.tag ? [el("em", "", r.tag)] : []), el("span", "", r.text));
    this.root.className = `tell on${r.found ? " found" : ""}`;
    this.left = 2 + r.text.length * 0.075;
    return r;
  }
}
