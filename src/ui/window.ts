// 옮기고 늘릴 수 있는 창. 머리를 끌면 옮기고, 가장자리와 모서리를 끌면 크기가 바뀐다. 자리와 크기는 이 브라우저에 남는다.
// 크기는 담긴 것과 무관하다. 넘치는 것은 안에서 넘겨 본다.

import { el } from "./dom";

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const MARGIN = 8;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(Math.max(lo, hi), v));

/** 화면(W, H) 안에 다 들어오게 맞춘 자리. */
export function fit(r: Rect, min: { w: number; h: number }, W: number, H: number): Rect {
  const most = { w: W - MARGIN * 2, h: H - MARGIN * 2 };
  const w = clamp(r.w, Math.min(min.w, most.w), most.w), h = clamp(r.h, Math.min(min.h, most.h), most.h);
  return { x: clamp(r.x, MARGIN, W - MARGIN - w), y: clamp(r.y, MARGIN, H - MARGIN - h), w, h };
}

/** from에서 edge(n, s, w, e의 조합. 비면 옮기기)를 (dx, dy)만큼 끈 자리. 잡지 않은 쪽 변은 움직이지 않는다. */
export function pull(from: Rect, edge: string, dx: number, dy: number, min: { w: number; h: number }, W: number, H: number): Rect {
  if (!edge) return fit({ ...from, x: from.x + dx, y: from.y + dy }, min, W, H);
  let { x, y, w, h } = from;
  const right = x + w, low = y + h, lw = Math.min(min.w, W - MARGIN * 2), lh = Math.min(min.h, H - MARGIN * 2);
  if (edge.includes("e")) w = clamp(w + dx, lw, W - MARGIN - x);
  if (edge.includes("s")) h = clamp(h + dy, lh, H - MARGIN - y);
  if (edge.includes("w")) (x = clamp(x + dx, MARGIN, right - lw)), (w = right - x);
  if (edge.includes("n")) (y = clamp(y + dy, MARGIN, low - lh)), (h = low - y);
  return { x, y, w, h };
}

export class Frame {
  /** 사람이 정한 자리. 창이 작아져 잠시 줄여 놓아도 이것은 그대로다. 없으면 가운데. */
  private want: Rect | null = null;

  constructor(private root: HTMLElement, head: HTMLElement, private store: string, private size: { w: number; h: number }, private min: { w: number; h: number }) {
    try {
      const r = JSON.parse(localStorage.getItem(store) ?? "null") as Rect | null;
      if (r && [r.x, r.y, r.w, r.h].every(Number.isFinite)) this.want = { x: r.x, y: r.y, w: r.w, h: r.h };
    } catch {
      // 읽을 수 없으면 가운데에 둔다
    }
    this.handle(head, "");
    head.addEventListener("dblclick", (e) => !(e.target as HTMLElement).closest("button") && this.reset());
    for (const edge of ["n", "s", "w", "e", "nw", "ne", "sw", "se"]) {
      const g = el("i", `grip ${edge}`);
      root.append(g);
      this.handle(g, edge);
    }
    window.addEventListener("resize", () => this.place());
    this.place();
  }

  private now(): Rect {
    const { w, h } = this.size, r = this.want ?? { x: (innerWidth - w) / 2, y: (innerHeight - h) / 2, w, h };
    // 화면이 작아 줄여야 할 때에도 가운데를 지킨다
    const f = fit(r, this.min, innerWidth, innerHeight);
    return this.want ? f : { ...f, x: (innerWidth - f.w) / 2, y: (innerHeight - f.h) / 2 };
  }

  place(r = this.now()): void {
    Object.assign(this.root.style, { left: `${Math.round(r.x)}px`, top: `${Math.round(r.y)}px`, width: `${Math.round(r.w)}px`, height: `${Math.round(r.h)}px` });
  }

  reset(): void {
    this.want = null;
    this.save();
    this.place();
  }

  private save(): void {
    try {
      this.want ? localStorage.setItem(this.store, JSON.stringify(this.want)) : localStorage.removeItem(this.store);
    } catch {
      // 저장이 막힌 곳에서는 창을 닫을 때까지만 남는다
    }
  }

  private handle(at: HTMLElement, edge: string): void {
    at.addEventListener("pointerdown", (e) => {
      if (e.button || (e.target as HTMLElement).closest("button")) return;
      e.preventDefault();
      at.setPointerCapture(e.pointerId);
      const from = this.now();
      const move = (m: PointerEvent) => {
        // 제자리에서 누르기만 한 것은 옮긴 것이 아니다
        if (!this.want && Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 3) return;
        this.want = pull(from, edge, m.clientX - e.clientX, m.clientY - e.clientY, this.min, innerWidth, innerHeight);
        this.place(this.want);
      };
      const done = () => {
        at.removeEventListener("pointermove", move);
        for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) at.removeEventListener(k, done);
        this.save();
      };
      at.addEventListener("pointermove", move);
      for (const k of ["pointerup", "pointercancel", "lostpointercapture"]) at.addEventListener(k, done);
    });
  }
}
