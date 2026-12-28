// 화면 위 UI: 장소 이름, 속도 표시, 조작 안내, 체력과 전투 칸, 알림.

import { icon, type IconName } from "../art/icons";
import { ITEMS, LEVEL_GAINS, LEVEL_HP, LEVEL_XP, sheetOf } from "../sim/items";
import { SAVE_ROLL_TICKS, STAMINA } from "../sim/rules";
import { DT, type EntityState, type SimEvent } from "../sim/types";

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

/** 20면체 주사위의 앞모습: 육각 윤곽 안에 가운데 삼각형 하나와 둘레의 면들. */
const D20 = `<svg viewBox="-50 -50 100 100"><path class="face" d="M0-46 40-23V23L0 46-40 23V-23Z"/><path class="mid" d="M0-27 25 16H-25Z"/><path class="edge" d="M0-46 40-23V23L0 46-40 23V-23ZM0-27 25 16H-25ZM0-46V-27M-40-23 0-27 40-23 25 16 40 23M-40-23-25 16-40 23M-25 16 0 46 25 16"/></svg>`;
const ROLL_SECONDS = SAVE_ROLL_TICKS * DT;

export class Hud {
  private stats = el("div", "panel stats");
  private life = el("div", "life");
  private lifeFill = el("div", "fill");
  private lifeLag = el("div", "fill lag");
  private ouch = el("div", "ouch");
  private lifeText = el("span", "num");
  private wind = el("div", "wind");
  private windFill = el("i", "");
  private info = el("span", "info");
  private bar = el("div", "bar");
  private slots: Record<"attack" | "roll" | "surge" | "potion", Slot>;
  private toast = el("div", "toast");
  private toastFor = 0;
  /** 앞의 알림이 끝나면 띄울 것. */
  private later: (() => void) | null = null;
  private finds = el("div", "finds");
  private down = false;
  private verdict = el("div", "verdict");
  private wait = el("div", "wait");
  private die = el("div", "die");
  private dieBody = el("div", "body");
  private dieNum = el("b", "");
  /** 구르고 있는 주사위. t는 흐른 시간. */
  private rolling: { t: number; ev: Extract<SimEvent, { kind: "save" }>; shown: number } | null = null;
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
    this.slots = { attack: slot("클릭", "공격", "#cfe6f4"), roll: slot("Shift", "구르기", "#9ad06a"), surge: slot("F", "행동 연쇄", "#ffa040"), potion: slot("Q", "회복 물약", "#e0503c") };

    const track = el("div", "track");
    track.append(this.lifeLag, this.lifeFill, this.lifeText);
    this.wind.append(this.windFill);
    this.wind.addEventListener("animationend", () => this.wind.classList.remove("no"));
    this.life.append(track, this.wind, this.info);

    const help = el("div", "panel help");
    for (const [k, v] of [["W A S D", "이동"], ["Shift", "누르고 있으면 달리기 · 짧게 누르면 구르기 (전투에서는 스태미나를 쓴다)"], ["Space", "점프"], ["클릭", "공격 (평소에는 적을 눌렀을 때만)"], ["X", "무기 뽑기 · 넣기"], ["E", "쓰러진 적 뒤지기"], ["I", "가방"], ["Q", "회복 물약"], ["R", "처음부터 다시 (레벨과 장비는 남는다)"], ["1 ~ 6", "이펙트 시험 (피해 없음)"], ["P · C", "후처리 · 충돌과 시야 범위"], ["M", "소리 끄기 · 켜기"], ["[ ]", "해상도 낮추기 · 높이기"]]) {
      const row = el("div", "row");
      row.append(el("kbd", "", k), el("span", "", v));
      help.append(row);
    }
    this.ouch.addEventListener("animationend", () => this.ouch.classList.remove("hit"));
    this.dieBody.innerHTML = D20;
    this.die.append(this.dieBody, this.dieNum);
    this.wait.append(el("i", ""));
    this.fallen.append(this.verdict, this.die, this.wait);
    const dock = el("div", "dock");
    dock.append(this.life, this.bar);
    root.append(this.ouch, title, this.stats, help, dock, this.finds, this.toast, this.fallen);
  }

  private say(text: string, sub: string, tone: string, seconds: number): void {
    this.toast.replaceChildren(el("div", "big", text), el("div", "small", sub));
    this.toast.className = `toast on ${tone}`;
    this.toastFor = seconds;
  }

  /** 조종하는 캐릭터의 상태를 비춘다. */
  update(dt: number, me: EntityState): void {
    this.root.classList.toggle("combat", me.mode === "combat");
    this.lifeLag.style.width = this.lifeFill.style.width = `${(100 * me.hp) / me.maxHp}%`;
    this.ouch.classList.toggle("low", me.hp > 0 && me.hp <= me.maxHp / 4 && !this.ouch.classList.contains("hit"));
    this.life.classList.toggle("low", me.hp <= me.maxHp / 3);
    this.lifeText.textContent = `${me.hp} / ${me.maxHp}`;
    const s = sheetOf(me.kind, me.level, me.gear), next = LEVEL_XP[me.level];
    this.info.textContent = `레벨 ${me.level} · 방어도 ${s.ac} · 경험치 ${me.xp}${next ? ` / ${next}` : ""}`;
    this.slots.surge.root.style.display = me.level >= 2 ? "" : "none";
    this.slots.surge.root.classList.toggle("empty", !me.surgeReady && me.surge <= 0);
    this.slots.surge.root.classList.toggle("on", me.surge > 0);
    this.slots.roll.shade.style.height = `${Math.min(1, me.rollWait) * 100}%`;
    this.windFill.style.width = `${(100 * me.stamina) / STAMINA.max}%`;
    this.wind.classList.toggle("winded", me.winded);
    this.slots.roll.root.classList.toggle("empty", me.mode === "combat" && me.stamina < STAMINA.roll - s.rollEase);
    this.slots.potion.shade.style.height = `${Math.min(1, me.bonusWait / 6) * 100}%`;
    this.slots.potion.count.textContent = String(me.potions);
    this.slots.potion.root.classList.toggle("empty", me.potions === 0);
    this.tumble(dt, me);
    if (this.toastFor > 0 && (this.toastFor -= dt) <= 0) {
      this.toast.classList.remove("on");
      this.later?.();
      this.later = null;
    }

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
        this.verdict.replaceChildren(el("div", "big", dead ? "숨을 거두었다" : "쓰러졌다"), row, el("div", "small", dead ? "R을 누르면 처음부터 다시 시작한다" : "10 이상이면 성공 · 셋이 먼저 차는 쪽으로 정해진다 · R로 바로 다시 시작"));
      }
    }
  }

  /** 죽음 내성 주사위: 눈이 휙휙 바뀌며 구르다가 느려져 멈추고, 멈춘 뒤에 결과를 알린다. */
  private tumble(dt: number, me: EntityState): void {
    if (me.hp <= 0) {
      const dead = me.saves[1] >= 3;
      this.wait.style.visibility = dead || this.rolling ? "hidden" : "";
      (this.wait.firstChild as HTMLElement).style.width = `${100 * (1 - Math.min(1, me.saveWait / 6))}%`;
    }
    const r = this.rolling;
    if (!r) return;
    r.t += dt;
    const k = Math.min(1, r.t / ROLL_SECONDS), ease = 1 - (1 - k) ** 3;
    // 두 바퀴 반쯤 돌다 바로 서고, 구르는 동안 튀어 오른다
    this.dieBody.style.transform = `rotate(${(1 - ease) * -900}deg)`;
    this.die.style.transform = `translate(${(1 - ease) * -130}px, ${-Math.abs(Math.sin(ease * Math.PI * 3)) * 46 * (1 - ease)}px) scale(${1 + 0.25 * (1 - ease)})`;
    if (k < 1) {
      const step = Math.floor(ease * 16);
      if (step !== r.shown) {
        r.shown = step;
        // 보이는 눈은 연출일 뿐이다. 진짜 눈은 이미 정해져 있다.
        this.dieNum.textContent = String(((r.ev.die + step * 7) % 20) + 1);
      }
      return;
    }
    const { ev } = r;
    this.rolling = null;
    this.dieNum.textContent = String(ev.die);
    this.die.className = `die set ${ev.die === 20 ? "best" : ev.ok ? "ok" : "bad"}`;
    if (ev.result === "up") this.say("숨을 돌렸다", "체력 1로 일어난다", "good", 2.6);
  }

  event(ev: SimEvent, me: number): void {
    if ((ev.kind === "hit" && ev.to === me && ev.kill) || (ev.kind === "reset" && ev.by === me)) {
      this.down = ev.kind === "hit";
      this.rolling = null;
      this.die.className = "die idle";
      this.die.style.transform = this.dieBody.style.transform = "";
      this.dieNum.textContent = "20";
    }
    if ((ev.kind === "hit" && ev.to === me) || (ev.kind === "fallDamage" && ev.by === me)) {
      // 잇달아 맞아도 처음부터 다시 번쩍이게 한다
      this.ouch.classList.remove("hit", "low");
      void this.ouch.offsetWidth;
      this.ouch.classList.add("hit");
    }
    if (!("by" in ev) || ev.by !== me) return;
    if (ev.kind === "reset") this.toast.classList.remove("on");
    else if (ev.kind === "rout") this.say("우두머리가 쓰러졌다", "남은 졸개들이 얼어붙었다", "good", 2.4);
    else if (ev.kind === "tired") {
      this.wind.classList.remove("no");
      void this.wind.offsetWidth;
      this.wind.classList.add("no");
    } else if (ev.kind === "initiative") {
      if (ev.surprise) this.say("기습!", "적이 잠시 아무것도 하지 못한다", "good", 2.4);
      else this.say(ev.first ? "먼저 움직인다" : "적이 먼저 움직인다", `우선권 ${ev.you} 대 ${ev.foe}`, ev.first ? "good" : "bad", 2.4);
    } else if (ev.kind === "end") {
      if (ev.won) this.say("승리", `경험치 +${ev.xp}`, "good", 3);
      else if (!this.down) this.say("적이 물러났다", "더는 쫓아오지 않는다", "", 2.4);
    } else if (ev.kind === "level") {
      const g = LEVEL_GAINS[ev.level], show = () => this.say(`레벨 ${ev.level}`, `최대 체력 +${LEVEL_HP}${g ? ` · ${g.name}` : ""}`, "good", 3.6);
      // 승리 알림을 덮지 않고 이어서 띄운다
      if (this.toastFor > 0) (this.later = show), (this.toastFor = Math.min(this.toastFor, 1.8));
      else show();
    } else if (ev.kind === "loot") {
      const add = (i: IconName, text: string, rare = false) => {
        const d = el("div", rare ? "rare" : "");
        d.append(icon(i, 2), text);
        d.addEventListener("animationend", () => d.remove());
        this.finds.append(d);
      };
      for (const i of ev.items) add(i, `${ITEMS[i].name} · I로 바꿔 찬다`, true);
      if (ev.potions) add("potion", `회복 물약 +${ev.potions}`);
      if (ev.gold) add("gold", `금화 +${ev.gold}`);
    } else if (ev.kind === "save") {
      this.rolling = { t: 0, ev, shown: -1 };
      this.die.className = "die";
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
