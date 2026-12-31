// 화면 위 UI: 장소 이름, 속도 표시, 조작 안내, 체력과 전투 칸, 알림.

import { FOOD_IDS, FOODS, foodText } from "../sim/food";
import { glyph, icon, type IconName } from "../art/icons";
import { BUFFS, costOf, SKILLS } from "../sim/classes";
import { ITEMS, LEVEL_XP, maxHpOf, rollCost, sheetOf } from "../sim/items";
import { SAVE_ROLL_TICKS, STAMINA } from "../sim/rules";
import { PEOPLE } from "../story/cast";
import { el, josa } from "./dom";
import { news, pending } from "./grow";
import { type Act, settings, TOUCH } from "./settings";
import { DT, type EntityState, type SimEvent } from "../sim/types";
import { aimNote } from "../sim/aim";
import { brief, toll } from "./bag";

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

/** 전투 칸 하나. wait는 다시 쓸 수 있을 때까지 남은 시간의 비율. */
interface Slot {
  root: HTMLElement;
  shade: HTMLElement;
  count: HTMLElement;
  key: HTMLElement;
  act: Act;
}

/** 20면체 주사위의 앞모습: 육각 윤곽 안에 가운데 삼각형 하나와 둘레의 면들. */
export const D20 = `<svg viewBox="-50 -50 100 100"><path class="face" d="M0-46 40-23V23L0 46-40 23V-23Z"/><path class="mid" d="M0-27 25 16H-25Z"/><path class="edge" d="M0-46 40-23V23L0 46-40 23V-23ZM0-27 25 16H-25ZM0-46V-27M-40-23 0-27 40-23 25 16 40 23M-40-23-25 16-40 23M-25 16 0 46 25 16"/></svg>`;
const ROLL_SECONDS = SAVE_ROLL_TICKS * DT;

export class Hud {
  private stats = el("div", "panel stats");
  private life = el("div", "life");
  private lifeFill = el("div", "fill");
  private lifeLag = el("div", "fill lag");
  private ouch = el("div", "ouch");
  private full = 1;
  private lifeText = el("span", "num");
  private wind = el("div", "wind");
  private windFill = el("i", "");
  private info = el("span", "info");
  private bar = el("div", "bar");
  private slots: Record<"attack" | "roll" | "parry" | "flask" | "potion", Slot>;
  /** 클래스의 기술 칸. 레벨이 올라 늘어나면 다시 만든다. */
  private arts = el("div", "group arts");
  private artSlots: Slot[] = [];
  private artKey = "";
  private pool = el("div", "pool");
  private poolKey = "";
  private buffs = el("div", "buffs");
  private buffKey = "";
  private toast = el("div", "toast");
  private toastFor = 0;
  /** 누른 것이 왜 안 되는지. 큰 알림을 덮지 않게 전투 칸 바로 위에 따로 적는다. */
  private nag = el("div", "nag");
  private nagFor = 0;
  /** 전투 칸에 커서를 얹으면 뜨는 설명. 칸은 클릭을 받지 않으므로 자리로 찾는다. */
  private tip = el("div", "panel slot-tip");
  private over: Slot | null = null;
  private overFor = 0;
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
  private help = el("div", "panel help");
  /** 숨어 있는 동안의 화면 가장자리와, 들킬 때까지의 눈금. */
  private veil = el("div", "veil");
  private eye = el("div", "eye");
  private soft = el("div", "soft");
  private eyeText = el("b", "", "은신 중");
  private eyeFill = el("i", "");
  /** 쉬는 동안 어두워지는 화면. */
  private night = el("div", "night");
  onMenu: () => void = () => {};
  onGrow: () => void = () => {};
  /** 고를 성장이 남아 있다. 누르면 가방의 성장이 열린다. */
  private owed = el("button", "owed");
  /** 남의 판에 들어와 있다. */
  guest = false;
  /** 소식이 끊긴 동안의 알림. */
  private link = el("div", "panel link");

  private place = el("div", "place");
  /** 지금 있는 곳의 이름. */
  set where(name: string) {
    this.place.textContent = name;
  }

  constructor(private root: HTMLElement) {
    const title = el("div", "panel title");
    title.append(this.place, el("div", "sub", "1막"));
    const gear = el("button", "gear", "설정 Esc");
    gear.addEventListener("click", () => (gear.blur(), this.onMenu()));
    title.append(gear);

    const basic = el("div", "group basic"), kit = el("div", "group kit");
    this.slots = {
      attack: this.slot(basic, "attack", "공격", icon("longsword", 2)), roll: this.slot(basic, "roll", "구르기", glyph("dash", "#9ad06a")), parry: this.slot(basic, "parry", "받아치기", glyph("shield", "#e8d08a")),
      flask: this.slot(kit, "flask", "화염병", icon("flask", 2)), potion: this.slot(kit, "potion", "물약", icon("potion", 2)),
    };
    this.bar.append(basic, this.arts, kit);

    const track = el("div", "track");
    track.append(this.lifeLag, this.lifeFill, this.lifeText);
    this.wind.append(this.windFill);
    this.wind.addEventListener("animationend", () => this.wind.classList.remove("no"));
    this.life.append(track, this.wind, this.info);

    this.eye.append(this.eyeText, this.eyeFill);
    this.ouch.addEventListener("animationend", () => this.ouch.classList.remove("hit"));
    this.dieBody.innerHTML = D20;
    this.die.append(this.dieBody, this.dieNum);
    this.wait.append(el("i", ""));
    this.fallen.append(this.verdict, this.die, this.wait);
    const dock = el("div", "dock");
    this.owed.type = "button";
    this.owed.style.display = "none";
    this.owed.addEventListener("click", () => (this.owed.blur(), this.onGrow()));
    this.soft.append(el("b", "", "살려 두기"));
    this.bar.append(this.tip);
    dock.append(this.nag, this.eye, this.soft, this.owed, this.buffs, this.life, this.pool, this.bar);
    root.append(this.veil, this.night, this.ouch, title, this.stats, this.help, this.link, dock, this.finds, this.toast, this.fallen);
  }

  private slot(to: HTMLElement, act: Act, name: string, pic: HTMLElement): Slot {
    const r = el("div", "slot"), shade = el("div", "shade"), key = el("span", "key"), count = el("span", "count");
    r.append(key, pic, el("span", "name", name), shade, count);
    r.dataset.tap = act;
    to.append(r);
    return { root: r, shade, count, key, act };
  }

  /** 기술 칸을 지금의 클래스와 레벨에 맞춘다. */
  private skills(me: EntityState): void {
    const key = me.arts.map((a) => a.id).join();
    if (key !== this.artKey) {
      this.artKey = key;
      this.arts.classList.toggle("many", me.arts.length > 7);
      this.arts.replaceChildren();
      this.artSlots = me.arts.map((a, i) => {
        const d = SKILLS[a.id], last = i === me.arts.length - 1, s = this.slot(this.arts, last ? "bonus" : (`skill${i + 1}` as Act), d.name, glyph(d.glyph, d.tint));
        if (last) s.root.classList.add("extra");
        if (d.cost === "slot" || d.cost === "ki") {
          const toll = el("span", d.cost === "ki" ? "toll breath" : "toll");
          for (let n = 0; n < costOf(a.id); n++) toll.append(el("i"));
          s.root.append(toll);
        }
        return s;
      });
      this.names();
    }
    me.arts.forEach((a, i) => {
      const s = this.artSlots[i], d = SKILLS[a.id], none = (d.cost === "slot" && me.slots[0] < costOf(a.id)) || (d.cost === "ki" && me.ki[0] < costOf(a.id)) || a.left === 0;
      s.shade.style.height = `${Math.min(1, a.wait / Math.max(1, d.cool / 30, i === me.arts.length - 1 ? 6 : 1)) * 100}%`;
      s.count.textContent = a.wait > 0.05 ? a.wait.toFixed(a.wait < 1 ? 1 : 0) : a.left > 0 ? String(a.left) : "";
      s.root.classList.toggle("empty", none);
      s.root.classList.toggle("on", me.art === a.id || (a.id === "surge" && me.surge > 0));
    });
    const pool = JSON.stringify([me.slots, me.ki]);
    if (pool !== this.poolKey) {
      this.poolKey = pool;
      const pips = (name: string, [n, max]: [number, number], cls: string) => {
        const r = el("span", `pips ${cls}`, `${name} `);
        r.title = `${n} / ${max}`;
        for (let i = 0; i < max; i++) r.append(el("i", i < n ? "on" : ""));
        return r;
      };
      this.pool.replaceChildren(...(me.slots[1] ? [pips("주문 슬롯", me.slots, "slots")] : []), ...(me.ki[1] ? [pips("기", me.ki, "ki")] : []));
    }
    const buffs = me.buffs.map((b) => `${b.id}${Math.ceil(b.left)}`).join();
    if (buffs !== this.buffKey) {
      this.buffKey = buffs;
      this.buffs.replaceChildren(...me.buffs.map((b) => el("span", BUFFS[b.id].good ? "good" : "bad", `${BUFFS[b.id].name} ${Math.ceil(b.left)}`)));
    }
  }

  private names(): void {
    for (const s of [...Object.values(this.slots), ...this.artSlots]) s.key.textContent = settings.short(s.act === "roll" ? settings.rollKey : settings.key(s.act));
  }

  /** 기술이 나가지 않았을 때 그 칸을 흔든다. */
  private shake(s: Slot | undefined): void {
    if (!s) return;
    s.root.classList.remove("no");
    void s.root.offsetWidth;
    s.root.classList.add("no");
  }
  /** 이름을 찾는 법. 스냅샷을 가진 쪽이 채운다. */
  nameOf: (id: number) => string = () => "";
  /** 마지막으로 누른 칸. */
  tried: Act | null = null;

  /** 설정이 바뀌면 키 이름과 보일 것을 고친다. */
  sync(): void {
    const k = settings.key.bind(settings), o = settings.opt;
    this.names();
    this.help.style.display = o.help ? "" : "none";
    this.stats.style.display = o.fps ? "" : "none";
    this.help.replaceChildren(
      // 처음 움직이는 데 필요한 것만. 나머지는 설정의 조작에 모두 있다
      ...[[`${k("up")} ${k("left")} ${k("down")} ${k("right")}`, "이동"], [k("run"), `${o.dash ? "누르고 있으면 걷기" : "달리기"}${o.tapRoll ? " · 짧게 누르면 구르기" : ""}`], [k("attack"), "공격"], [k("parry"), "받아치기 · 맞기 직전에"], [`${k("skill1")} ~ · ${k("bonus")}`, "기술 · 누르고 있으면 겨누기"], [k("interact"), "말 걸기 · 줍기 · 길게 누르면 행동 휠"], [k("bag"), "가방"], [`${k("map")} · ${k("quests")}`, "지도 · 임무 기록"], ["마우스 휠", "카메라 거리"], ["Esc", "설정 · 나머지 조작"]].map(([key, v]) => {
        const row = el("div", "row");
        row.append(el("kbd", "", key), el("span", "", v));
        return row;
      }),
    );
  }

  /** 마지막 소식을 들은 뒤 흐른 시간 (초). */
  hush(seconds: number): void {
    const on = seconds > 1.5, text = on ? `연결을 기다리는 중 · ${Math.floor(seconds)}초` : "";
    this.link.classList.toggle("on", on);
    if (this.link.textContent !== text) this.link.textContent = text;
  }

  /** 쓰러졌을 때 할 수 있는 일. */
  private hope(dead: boolean, pals: boolean, friends: boolean): string {
    const back = this.guest ? "판을 연 사람이 싸우기 전으로 되돌릴 수 있다" : `${settings.by("restart")} 싸우기 전으로 돌아간다`;
    if (pals) return `${settings.by("swap")} 서 있는 동료가 되어 싸운다 · ${dead ? "싸움이 끝나면 일어난다" : "동료가 일으킬 수도 있다"}`;
    if (friends) return dead ? "싸움이 끝나면 일어난다" : "함께하는 사람이 일으켜 줄 수 있다";
    return dead ? back : `10 이상이면 성공 · 셋이 먼저 차는 쪽으로 정해진다 · ${back}`;
  }

  /** 화면 밖에서 알릴 일. */
  tell(text: string, sub: string): void {
    this.say(text, sub, "", 2.4);
  }

  /** 동료에게 기다리라고 해 두었다. 싸움이 나면 그 사실부터 알린다. */
  waits = false;
  private say(text: string, sub: string, tone: string, seconds: number): void {
    this.toast.replaceChildren(el("div", "big", text), el("div", "small", sub));
    this.toast.className = `toast on ${tone}`;
    this.toastFor = seconds;
  }

  /** 왜 안 되는지를 전투 칸 위에 잠깐 적는다. */
  private why(text: string, sub: string): void {
    this.nag.replaceChildren(el("b", "", text), ...(sub ? [el("span", "", sub)] : []));
    this.nag.classList.add("on");
    this.nagFor = 1.6;
  }

  /** 규칙 쪽이 말없이 넘기는 것은 누른 자리에서 까닭을 알린다. */
  press(act: Act, me: EntityState): void {
    if (me.hp <= 0) return;
    if (act === "potion") {
      const wait = me.bonusWait > 0.05;
      if (me.potions > 0 && me.hp < me.maxHp && !wait) return;
      this.shake(this.slots.potion);
      this.why(me.potions <= 0 ? "회복 물약이 없다" : me.hp >= me.maxHp ? "다친 데가 없다" : `${me.bonusWait.toFixed(1)}초 뒤에 마실 수 있다`, me.potions > 0 && wait && me.hp < me.maxHp ? "보조 행동을 쉬는 중이다" : "");
    } else if (act === "parry" && me.mode === "combat" && me.reactWait > 0.05) this.shake(this.slots.parry);
  }

  /** at은 화면의 커서. busy면 (휠, 겨누기, 열린 창) 설명을 띄우지 않는다. */
  hover(dt: number, at: { x: number; y: number }, me: EntityState, busy: boolean): void {
    let hit: Slot | null = null;
    if (!busy && !TOUCH && me.mode === "combat" && me.hp > 0 && at.y > innerHeight * 0.75)
      hit = [...Object.values(this.slots), ...this.artSlots].find((s) => { const r = s.root.getBoundingClientRect(); return at.x >= r.left && at.x < r.right && at.y >= r.top && at.y < r.bottom; }) ?? null;
    this.overFor = hit && hit === this.over ? this.overFor + dt : 0;
    this.over = hit;
    const on = !!hit && this.overFor > 0.25;
    if (on === this.tip.classList.contains("on") && (!hit || this.tip.dataset.act === hit.act)) return;
    this.tip.classList.toggle("on", on);
    this.tip.dataset.act = hit?.act ?? "";
    if (!on || !hit) return;
    const [name, tags, note, sum] = this.about(hit.act, me);
    this.tip.replaceChildren(el("b", "", name), ...(tags ? [el("small", "", tags)] : []), el("p", "", note), ...(sum ? [el("span", "sum", sum)] : []));
    // 화면 밖으로 나가지 않게 가운데 쪽으로 민다
    const w = 280, x = hit.root.offsetLeft + hit.root.offsetWidth / 2, wide = this.bar.offsetWidth;
    this.tip.style.left = `${Math.max(Math.min(w / 2, wide / 2), Math.min(Math.max(wide - w / 2, wide / 2), x))}px`;
  }
  /** 이름, 값, 설명, 숫자. */
  private about(act: Act, me: EntityState): [string, string, string, string] {
    const i = act === "bonus" ? me.arts.length - 1 : act.startsWith("skill") ? Number(act.slice(5)) - 1 : -1, s = sheetOf(me.kind, me.level, me.gear, me.hero);
    if (i >= 0 && me.arts[i]) return [SKILLS[me.arts[i].id].name, toll(me, i), SKILLS[me.arts[i].id].note, aimNote(me, me.arts[i].id)];
    const arm = me.gear?.weapon;
    if (act === "attack") return [arm ? ITEMS[arm].name : "맨손", "", "겨눈 쪽으로 휘두른다. 누르고 있으면 이어진다.", arm ? brief(arm, s) : ""];
    if (act === "roll") return ["구르기", `스태미나 ${rollCost(s)}`, "가는 쪽으로 구른다. 구르는 동안에는 맞지 않는다.", ""];
    if (act === "parry") return ["받아치기", "반응 · 다시 쓰기 6초", "맞기 직전에 누르면 막아 내고 되친다.", ""];
    if (act === "flask") return ["화염병", `${me.flasks}개`, `꺼내 들고 ${settings.with("attack", "으로", "로")} 던진다. 깨진 자리가 불탄다.`, ""];
    return ["회복 물약", `${me.potions}개 · 보조 행동`, "마시면 체력을 되찾는다.", "2d4+2 회복"];
  }

  private hero: EntityState["hero"] = null;
  private held: IconName | null = "longsword";
  /** 조종하는 캐릭터의 상태를 비춘다. */
  update(dt: number, me: EntityState, foes: Iterable<EntityState>): void {
    this.hero = me.hero;
    if (me.gear?.weapon !== this.held) {
      this.held = me.gear?.weapon ?? null;
      this.slots.attack.root.querySelector(".icon")!.replaceWith(icon(this.held ?? "fists", 2));
    }
    this.root.classList.toggle("sneaking", me.sneak);
    this.root.classList.toggle("softly", me.soft);
    if (me.sneak) {
      let wary = 0;
      for (const e of foes) if ((e.foe || e.npc) && e.hp > 0 && e.mode !== "combat") wary = Math.max(wary, e.wary);
      this.eyeFill.style.width = `${100 * wary}%`;
      this.eye.classList.toggle("hot", wary > 0.5);
      const word = me.dim ? "은신 중 · 어둠 속" : "은신 중";
      if (this.eyeText.textContent !== word) this.eyeText.textContent = word;
    }
    this.full = me.maxHp;
    this.night.style.opacity = String(me.resting > 0 ? Math.min(0.72, me.resting * 2) : 0);
    this.slots.parry.shade.style.height = `${Math.min(1, me.reactWait / 6) * 100}%`;
    this.slots.parry.root.classList.toggle("on", me.act === "parry");
    this.root.classList.toggle("combat", me.mode === "combat");
    this.lifeLag.style.width = this.lifeFill.style.width = `${(100 * me.hp) / me.maxHp}%`;
    this.ouch.classList.toggle("low", me.hp > 0 && me.hp <= me.maxHp / 4 && !this.ouch.classList.contains("hit"));
    this.life.classList.toggle("low", me.hp <= me.maxHp / 3);
    this.lifeText.textContent = `${me.hp} / ${me.maxHp}`;
    const s = sheetOf(me.kind, me.level, me.gear, me.hero), next = LEVEL_XP[me.level];
    this.info.textContent = `레벨 ${me.level} · 방어도 ${s.ac} · 경험치 ${me.xp}${next ? ` / ${next}` : ""} · 짧은 휴식 ${me.rests}`;
    const owed = pending(me.hero, me.level);
    this.owed.style.display = owed ? "" : "none";
    if (owed) this.owed.textContent = `성장을 고를 수 있다${owed > 1 ? ` (${owed})` : ""}`;
    this.root.classList.toggle("hurt", me.hp < me.maxHp);
    this.skills(me);
    this.slots.flask.count.textContent = String(me.flasks);
    this.slots.flask.root.classList.toggle("empty", me.flasks === 0 && me.hold !== "flask");
    this.slots.flask.root.classList.toggle("on", me.hold === "flask");
    this.slots.roll.shade.style.height = `${Math.min(1, me.rollWait) * 100}%`;
    this.windFill.style.width = `${(100 * me.stamina) / STAMINA.max}%`;
    this.wind.classList.toggle("winded", me.winded);
    this.slots.roll.root.classList.toggle("empty", me.mode === "combat" && me.stamina < rollCost(s));
    this.slots.potion.shade.style.height = `${Math.min(1, me.bonusWait / 6) * 100}%`;
    this.slots.potion.count.textContent = String(me.potions);
    this.slots.potion.root.classList.toggle("empty", me.potions === 0);
    this.tumble(dt, me);
    if (this.nagFor > 0 && (this.nagFor -= dt) <= 0) this.nag.classList.remove("on");
    if (this.toastFor > 0 && (this.toastFor -= dt) <= 0) {
      this.toast.classList.remove("on");
      this.later?.();
      this.later = null;
    }

    this.down = me.hp <= 0;
    this.fallen.classList.toggle("on", this.down);
    if (me.hp <= 0) {
      const dead = me.saves[1] >= 3, up = [...foes].filter((e) => !e.foe && !e.npc && e.id !== me.id && e.hp > 0), pals = up.some((e) => e.bot), friends = up.some((e) => !e.bot), key = `${dead}${pals}${friends}${me.saves}`;
      if (this.fallen.dataset.key !== key) {
        this.fallen.dataset.key = key;
        const pips = (n: number, cls: string) => {
          const r = el("span", `pips ${cls}`);
          for (let i = 0; i < 3; i++) r.append(el("i", i < n ? "on" : ""));
          return r;
        };
        const row = el("div", "saves");
        row.append(el("span", "", "성공"), pips(me.saves[0], "ok"), el("span", "", "실패"), pips(me.saves[1], "bad"));
        this.verdict.replaceChildren(el("div", "big", dead ? "숨을 거두었다" : "쓰러졌다"), row, el("div", "small", this.hope(dead, pals, friends)));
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
    if (ev.kind === "refuse" && ev.by === me) {
      const s = ev.why === "flask" ? this.slots.flask : [...this.artSlots, ...Object.values(this.slots)].find((q) => q.act === this.tried);
      this.shake(s);
      if (ev.why !== "wait") this.why({ slot: "주문 슬롯이 없다", ki: "기가 없다", uses: "더는 쓸 수 없다", target: "겨눈 상대가 없다", flask: "화염병이 없다", class: "다룰 줄 모른다", heavy: "너무 무겁다", busy: "다른 사람과 이야기하는 중이다", gold: "금화가 모자란다", gone: "거래할 수 없다", jammed: "자물쇠가 뭉개졌다", eyes: "이쪽을 보고 있다", empty: "손댈 것이 없다", hot: "받지 않는다", apart: "아직 쉴 수 없다", stuck: "움직이지 않는다", rope: "누가 매달려 있다", deaf: "들어 줄 상대가 없다", soft: "살려 두기가 켜져 있다", wait: "" }[ev.why], { slot: "휴식하면 돌아온다", ki: "휴식하면 돌아온다", uses: "휴식하면 다시 쓸 수 있다", target: TOUCH ? "단추를 끌어 상대를 겨눈다" : "상대를 커서로 가리킨다", flask: "상자를 부수면 가끔 나온다", class: "이 클래스는 익히지 않은 장비다", heavy: "근력이 더 있어야 든다", busy: "잠시 뒤에 말을 건다", gold: "장비를 팔아 마련할 수도 있다", gone: "물건이 없거나 주인과 떨어졌다", jammed: "하룻밤 쉬고 새 고리로 해 보거나, 힘으로 부순다", eyes: "등 뒤로 돌아가야 한다", empty: "잠긴 것이나 주머니가 가까이에 없다", hot: "이 근처에서 없어진 물건이다. 묻지 않는 데서 팔아야 한다", stuck: "레일의 끝이다. 반대쪽에서 민다", rope: "비킬 때까지 조금 기다린다", apart: "일행이 모두 안에 들어와 있어야 한다", deaf: "말이 통하는 이가 가까이 있고, 아직 말을 걸어 보지 않은 싸움이어야 한다", soft: `${settings.with("mercy", "으로", "로")} 끄면 숨을 끊는다`, wait: "" }[ev.why]);
      return;
    }
    if (ev.kind === "cutoff" && ev.by === me) return this.say("대화가 끊겼다", "싸움이 벌어졌다", "bad", 1.8);
    if (ev.kind === "aside") return this.say(ev.back ? `${PEOPLE[ev.who].name} 돌아옴` : `${josa(PEOPLE[ev.who].name, "이", "가")} 자리를 내줬다`, ev.back ? "빈자리로 돌아왔다" : "일행은 넷까지다 · 야영지에서 기다린다", "", 2.6);
    if (ev.kind === "join") return this.say(`${this.nameOf(ev.to)} 합류`, TOUCH ? "초상화를 누르면 그 동료를 조종한다" : `${settings.key("order")} 지시 · ${settings.key("swap")} 조종 바꾸기`, "good", 3.6);
    if (ev.kind === "control" && ev.to === me) return this.say(this.nameOf(me), "", "small", 0.9);
    if (ev.kind === "raised" && ev.to === me) return this.say("다시 일어섰다", ev.by ? `${this.nameOf(ev.by)}의 손을 잡았다` : "싸움이 끝났다", "good", 2);
    if (ev.kind === "broke" && ev.by === me) return this.say("집중이 깨졌다", `건강 내성 ${ev.die}+${ev.bonus}`, "bad", 1.8);
    if (ev.kind === "endure" && ev.by === me) return this.say("불굴", "체력 1로 버텼다", "good", 2);
    if (((ev.kind === "hit" || ev.kind === "harm") && ev.to === me && ev.kill) || (ev.kind === "reset" && ev.by === me)) {
      this.down = ev.kind !== "reset";
      this.rolling = null;
      this.die.className = "die idle";
      this.die.style.transform = this.dieBody.style.transform = "";
      this.dieNum.textContent = "20";
    }
    if ((ev.kind === "hit" && ev.to === me) || (ev.kind === "harm" && ev.to === me && ev.dmg > 0) || (ev.kind === "fallDamage" && ev.by === me)) {
      // 많이 다칠수록 진하고, 잇달아 맞아도 처음부터 다시 번쩍인다
      this.ouch.style.setProperty("--pain", String(Math.min(1, 0.3 + (2.4 * ev.dmg) / this.full)));
      this.ouch.classList.remove("hit", "low");
      void this.ouch.offsetWidth;
      this.ouch.classList.add("hit");
    }
    if (ev.kind === "slept") return this.say(ev.full ? "푹 쉬었다" : "제대로 쉬지 못했다", ev.full ? `${foodText(ev.food)} · 체력과 기술을 모두 되찾았다` : ev.part > 0 ? `${foodText(ev.food)} · 배가 덜 차서 ${Math.round(50 + ev.part * 50)}%만 되찾았다` : "저녁을 굶어 절반만 되찾았다", ev.full ? "good" : "", 5.5);
    if (!("by" in ev) || ev.by !== me) return;
    if (ev.kind === "reset") this.toast.classList.remove("on");
    else if (ev.kind === "rout") this.say("우두머리가 쓰러졌다", "남은 졸개들이 얼어붙었다", "good", 2.4);
    else if (ev.kind === "gather" && ev.by === me) this.say("아직 떠날 수 없다", { far: "일행이 모두 모여야 한다", talk: "이야기가 끝난 뒤에 떠난다", fight: "싸움이 끝난 뒤에 떠난다", down: "쓰러진 사람을 두고 갈 수는 없다", near: "여기서는 마음 놓고 쉴 수 없다", road: "길목이 조용하지 않다. 걸어서 살펴야 한다" }[ev.why], "", 2.4);
    else if (ev.kind === "tired") {
      this.wind.classList.remove("no");
      void this.wind.offsetWidth;
      this.wind.classList.add("no");
    } else if (ev.kind === "initiative") {
      const wait = this.waits ? `동료는 제자리를 지키는 중이다 · ${settings.with("order", "을", "를")} 길게 눌러 지시를 바꾼다` : "";
      if (wait) this.say(ev.surprise ? "기습!" : "싸움이 났다", wait, "bad", 3.4);
      else if (ev.surprise) this.say("기습!", "적이 잠시 아무것도 하지 못한다", "good", 2.4);
      else this.say(ev.ambush ? "매복이다!" : ev.first ? "먼저 움직인다" : "적이 먼저 움직인다", ev.ambush ? "숨어 있던 적이 먼저 덮친다" : `우선권 ${ev.you} 대 ${ev.foe}`, ev.first ? "good" : "bad", 2.4);
    } else if (ev.kind === "rest") {
      const why = { start: ["숨을 고른다", "움직이면 그만둔다"], fight: ["쉴 수 없다", "싸우는 중이다"], full: ["쉴 필요가 없다", "체력이 가득하다"], none: ["더는 쉴 수 없다", "짧은 휴식을 모두 썼다"], near: ["쉴 수 없다", "가까이에 적이 있다"], stop: ["휴식을 그만두었다", "횟수는 줄지 않았다"] }[ev.why];
      this.say(why[0], why[1], "", 1.6);
    } else if (ev.kind === "rested") this.say("짧은 휴식을 마쳤다", `히트 다이스로 체력 +${ev.dmg}`, "good", 2.4);
    else if (ev.kind === "end") {
      if (ev.won) this.say("승리", `경험치 +${ev.xp}`, "good", 3);
      else if (!this.down) this.say("적이 물러났다", "더는 쫓아오지 않는다", "", 2.4);
    } else if (ev.kind === "level") {
      const h = this.hero, got = h ? news(h, ev.level) : [], show = () => this.say(`레벨 ${ev.level}`, [`최대 체력 +${h ? maxHpOf(h, ev.level) - maxHpOf(h, ev.level - 1) : 0}`, ...got].join(" · "), "good", got.length > 1 ? 4.4 : 3.6);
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
      for (const i of ev.items) add(i, `${ITEMS[i].name} · ${settings.by("bag")} 바꿔 찬다`, true);
      if (ev.potions) add("potion", `회복 물약 +${ev.potions}`);
      if (ev.flasks) add("flask", `화염병 +${ev.flasks}`);
      for (const id of FOOD_IDS) if (ev.food?.[id]) add(id, `${FOODS[id].name} +${ev.food[id]}`);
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
