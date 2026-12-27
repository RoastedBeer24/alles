// 화면 위 UI: 장소 이름, 속도 표시, 조작 안내, 체력과 전투 칸, 알림.

import { STATS } from "../sim/rules";
import type { EntityState, SimEvent } from "../sim/types";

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

/** 전투 칸 하나. wait는 다시 쓸 수 있을 때까지 남은 시간의 비율. */
interface Slot {
  root: HTMLElement;
  shade: HTMLElement;
  count: HTMLElement;
}

export class Hud {
  private stats = el("div", "panel stats");
  private life = el("div", "life");
  private lifeFill = el("div", "fill");
  private lifeText = el("span", "num");
  private info = el("span", "info");
  private bar = el("div", "bar");
  private slots: Record<"attack" | "roll" | "potion", Slot>;
  private toast = el("div", "toast");
  private toastFor = 0;
  private down = false;
  private fallen = el("div", "fallen");

  constructor(private root: HTMLElement, place: string) {
    const title = el("div", "panel title");
    title.append(el("div", "place", place), el("div", "sub", "2단계 · 전투 시험"));

    const slot = (key: string, name: string, color: string): Slot => {
      const r = el("div", "slot"), shade = el("div", "shade"), count = el("span", "count");
      r.style.setProperty("--tint", color);
      r.append(el("span", "key", key), el("span", "gem"), el("span", "name", name), count, shade);
      this.bar.append(r);
      return { root: r, shade, count };
    };
    this.slots = { attack: slot("클릭", "공격", "#cfe6f4"), roll: slot("Shift", "구르기", "#9ad06a"), potion: slot("Q", "회복 물약", "#e0503c") };

    const track = el("div", "track");
    track.append(this.lifeFill, this.lifeText);
    this.life.append(track, this.info);

    const help = el("div", "panel help");
    for (const [k, v] of [["W A S D", "이동"], ["Shift", "누르고 있으면 달리기 · 짧게 누르면 구르기"], ["Space", "점프"], ["클릭", "공격 (평소에는 적을 눌렀을 때만)"], ["X", "무기 뽑기 · 넣기"], ["Q", "회복 물약"], ["R", "처음부터 다시"], ["1 ~ 6", "이펙트 시험 (피해 없음)"], ["P · C", "후처리 · 충돌 범위"], ["[ ]", "해상도 낮추기 · 높이기"]]) {
      const row = el("div", "row");
      row.append(el("kbd", "", k), el("span", "", v));
      help.append(row);
    }
    const dock = el("div", "dock");
    dock.append(this.life, this.bar);
    root.append(title, this.stats, help, dock, this.toast, this.fallen);
  }

  private say(text: string, sub: string, tone: string, seconds: number): void {
    this.toast.replaceChildren(el("div", "big", text), el("div", "small", sub));
    this.toast.className = `toast on ${tone}`;
    this.toastFor = seconds;
  }

  /** 조종하는 캐릭터의 상태를 비춘다. */
  update(dt: number, me: EntityState): void {
    this.root.classList.toggle("combat", me.mode === "combat");
    this.lifeFill.style.width = `${(100 * me.hp) / me.maxHp}%`;
    this.life.classList.toggle("low", me.hp <= me.maxHp / 3);
    this.lifeText.textContent = `${me.hp} / ${me.maxHp}`;
    this.info.textContent = `방어도 ${STATS[me.kind].ac} · 경험치 ${me.xp}`;
    this.slots.roll.shade.style.height = `${Math.min(1, me.rollWait) * 100}%`;
    this.slots.potion.shade.style.height = `${Math.min(1, me.bonusWait / 6) * 100}%`;
    this.slots.potion.count.textContent = String(me.potions);
    this.slots.potion.root.classList.toggle("empty", me.potions === 0);
    if (this.toastFor > 0 && (this.toastFor -= dt) <= 0) this.toast.classList.remove("on");

    this.down = me.hp <= 0;
    this.fallen.classList.toggle("on", this.down);
    if (me.hp <= 0) {
      const dead = me.saves[1] >= 3, key = `${dead}${me.saves}`;
      if (this.fallen.dataset.key !== key) {
        this.fallen.dataset.key = key;
        const pips = (n: number, cls: string) => {
          const r = el("span", `pips ${cls}`);
          for (let i = 0; i < 3; i++) r.append(el("i", i < n ? "on" : ""));
          return r;
        };
        const row = el("div", "saves");
        row.append(el("span", "", "성공"), pips(me.saves[0], "ok"), el("span", "", "실패"), pips(me.saves[1], "bad"));
        this.fallen.replaceChildren(el("div", "big", dead ? "숨을 거두었다" : "쓰러졌다"), row, el("div", "small", dead ? "R을 누르면 처음부터 다시 시작한다" : "6초마다 죽음 내성을 굴린다 · R로 바로 다시 시작"));
      }
    }
  }

  event(ev: SimEvent, me: number): void {
    if (ev.kind === "hit" && ev.to === me && ev.kill) this.down = true;
    if (!("by" in ev) || ev.by !== me) return;
    if (ev.kind === "reset") this.toast.classList.remove("on");
    else if (ev.kind === "initiative") {
      if (ev.surprise) this.say("기습!", "적이 잠시 아무것도 하지 못한다", "good", 2.4);
      else this.say(ev.first ? "먼저 움직인다" : "적이 먼저 움직인다", `우선권 ${ev.you} 대 ${ev.foe}`, ev.first ? "good" : "bad", 2.4);
    } else if (ev.kind === "end") {
      if (ev.won) this.say("승리", `경험치 +${ev.xp}`, "good", 3);
      else if (!this.down) this.say("적이 물러났다", "더는 쫓아오지 않는다", "", 2.4);
    } else if (ev.kind === "save") {
      if (ev.result === "up") this.say("숨을 돌렸다", `죽음 내성 ${ev.die} · 체력 1로 일어난다`, "good", 3);
      else this.say(ev.ok ? "버틴다" : "흐려진다", `죽음 내성 ${ev.die}`, ev.ok ? "good" : "bad", 2);
    }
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
