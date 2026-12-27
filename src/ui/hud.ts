// 화면 위 UI. 지금은 화면 시험에 필요한 것만 있다: 장소 이름, 속도 표시, 이펙트 칸, 조작 안내.

import { SLOTS } from "./spells";

export interface HudStats {
  fps: number;
  ms: number;
  w: number;
  h: number;
  zoom: number;
  scale: number;
  post: boolean;
  calls: number;
  fx: number;
  props: number;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ""): HTMLElementTagNameMap[K] => {
  const e = document.createElement(tag);
  e.className = cls;
  if (text) e.textContent = text;
  return e;
};

export class Hud {
  private stats = el("div", "panel stats");
  private slots: HTMLButtonElement[] = [];
  onSelect: (i: number) => void = () => {};

  constructor(root: HTMLElement, place: string) {
    const title = el("div", "panel title");
    title.append(el("div", "place", place), el("div", "sub", "1단계 · 화면 시험"));

    const bar = el("div", "bar");
    SLOTS.forEach((s, i) => {
      const b = el("button", "slot");
      b.type = "button";
      b.style.setProperty("--tint", s.color);
      b.append(el("span", "key", String(i + 1)), el("span", "gem"), el("span", "name", s.name));
      b.addEventListener("click", () => this.onSelect(i));
      this.slots.push(b);
      bar.append(b);
    });

    const help = el("div", "panel help");
    for (const [k, v] of [["W A S D", "이동"], ["Shift", "누르고 있으면 달리기 · 짧게 누르면 구르기"], ["Space", "점프"], ["클릭", "고른 이펙트 시전"], ["P", "후처리 켜고 끄기"], ["C", "충돌 범위 보기"], ["N", "자연물 3D ↔ 2D (다섯 단계)"], ["[ ]", "해상도 낮추기 · 높이기"]]) {
      const row = el("div", "row");
      row.append(el("kbd", "", k), el("span", "", v));
      help.append(row);
    }
    root.append(title, this.stats, help, bar);
    this.select(0);
  }

  select(i: number): void {
    this.slots.forEach((b, k) => b.classList.toggle("on", k === i));
  }

  setStats(s: HudStats): void {
    const rate = s.fps >= 55 ? "good" : s.fps >= 30 ? "ok" : "bad";
    this.stats.innerHTML =
      `<div class="fps ${rate}">${s.fps.toFixed(0)}<small> FPS</small></div>` +
      `<div>프레임 ${s.ms.toFixed(1)} ms</div>` +
      `<div>${s.w} × ${s.h} · 픽셀 ${s.zoom}배${s.scale < 1 ? ` · 해상도 ${Math.round(s.scale * 100)}%` : ""}</div>` +
      `<div>후처리 ${s.post ? "켜짐" : "꺼짐"} · 그리기 ${s.calls}회</div>` +
      `<div>이펙트 ${s.fx}개 · 소품 ${s.props}개</div>`;
  }
}
