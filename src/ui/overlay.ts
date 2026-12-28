// 장면 위에 떠 있는 표시: 적의 체력, 낌새(?)와 발각(!), 튀어 오르는 피해 숫자.

import type { GameView } from "../render/game-view";
import { LOOT_REACH } from "../sim/items";
import { STAMINA, STATS } from "../sim/rules";
import type { SimEvent } from "../sim/types";
import { settings } from "./settings";

interface Pop {
  el: HTMLElement;
  x: number;
  y: number;
  z: number;
  t: number;
  drift: number;
}
interface Plate {
  bar: HTMLElement;
  fill: HTMLElement;
  /** 깎인 만큼 잠깐 남았다가 따라 줄어드는 흰 막대. */
  lag: HTMLElement;
  sign: HTMLElement;
}
const POP_LIFE = 0.95;
const WORD = { graze: "스침 ", hit: "", crit: "치명타 " };

export class Overlay {
  private pops: Pop[] = [];
  /** 피해 숫자 아래에 주사위 눈을 적는다. */
  dice = true;
  private plates = new Map<number, Plate>();
  /** 막 들킨 적에게 느낌표를 띄우고 있는 남은 시간. */
  private found = new Map<number, number>();
  private wasFighting = new Set<number>();

  /** 발밑의 스태미나. 싸우는 동안 눈을 떼지 않고 볼 수 있게, 닳았을 때만 뜬다. */
  private stam = document.createElement("div");

  /** 뒤질 것이 남은 시신의 표시. 가까이 가면 누를 키가 뜬다. */
  private spoils = new Map<number, HTMLElement>();

  constructor(private root: HTMLElement, private view: GameView) {
    this.stam.className = "stam";
    this.stam.append(document.createElement("i"));
    this.stam.style.display = "none";
    root.append(this.stam);
  }

  private pop(cls: string, text: string, sub: string, x: number, y: number, z: number): void {
    const el = document.createElement("div");
    el.className = `num-pop ${cls}`;
    el.textContent = text;
    if (sub) {
      const s = document.createElement("small");
      s.textContent = sub;
      el.append(s);
    }
    this.root.append(el);
    // 숫자가 잇달아 나와도 겹치지 않게 좌우로 번갈아 띄운다
    this.pops.push({ el, x, y, z, t: 0, drift: (this.pops.length % 3) - 1 });
  }

  event(ev: SimEvent, me: number): void {
    if (ev.kind === "hit") {
      const mine = ev.to === me;
      if (!mine && ![...this.view.shown()].some((q) => q.e.id === ev.to && q.seen)) return;
      this.pop(`${ev.quality} ${mine ? "mine" : ""}`, WORD[ev.quality] + ev.dmg, !this.dice ? "" : ev.quality === "crit" ? "d20 20" : `d20 ${ev.die}+${ev.bonus} / ${ev.ac}${ev.adv ? " 유리함" : ""}`, ev.x, ev.y + 0.5, ev.z);
    } else if (ev.kind === "dodge") this.pop("dodge", "피함", "", ev.x, ev.y + 0.5, ev.z);
    else if (ev.kind === "trip") this.pop("mine", "넘어짐", `근력 내성 ${ev.die}+${ev.bonus} / ${ev.dc}`, ev.x, ev.y + 1, ev.z);
    else if (ev.kind === "parry") this.pop("parry", ev.heavy ? "절반을 막음" : ev.arrow ? "쳐 냄!" : "받아치기!", "", ev.x, ev.y + 0.9, ev.z);
    else if (ev.kind === "stealth" && ev.by === me) this.pop(ev.ok ? "sneak" : "mine", ev.ok ? "은신 성공" : "은신 실패", `d20 ${ev.die}+${ev.bonus} / ${ev.dc}`, ev.x, ev.y + 1.2, ev.z);
    else if (ev.kind === "spot" && ev.by === me) this.pop("sneak", ev.die ? "찾아냈다!" : "매복!", ev.die ? `지각 ${ev.die}+${ev.bonus} / ${ev.dc}` : "", ev.x, ev.y + 1.2, ev.z);
    else if (ev.kind === "rested") this.pop("heal", `+${ev.dmg}`, `히트 다이스 ${ev.dice.map((d) => `${d}+${ev.mod}`).join(", ")}`, ev.x, ev.y + 1.1, ev.z);
    else if (ev.kind === "order") this.pop("shield", "돌격!", "", ev.x, ev.y + 1.3, ev.z);
    else if (ev.kind === "shield") this.pop("shield", "방패막이", "", ev.x, ev.y + 0.9, ev.z);
    else if (ev.kind === "heal") this.pop("heal", `+${ev.dmg}`, "", ev.x, ev.y + 1.1, ev.z);
    else if (ev.kind === "fallDamage") this.pop("mine", `낙하 ${ev.dmg}`, "", ev.x, ev.y + 0.5, ev.z);
  }

  private plate(id: number, boss: boolean): Plate {
    let p = this.plates.get(id);
    if (!p) {
      p = { bar: document.createElement("div"), fill: document.createElement("i"), lag: document.createElement("em"), sign: document.createElement("div") };
      p.bar.className = "hpbar";
      p.bar.append(p.lag, p.fill);
      if (boss) {
        const name = document.createElement("span");
        name.textContent = STATS.boss.name;
        p.bar.classList.add("boss");
        p.bar.append(name);
      }
      p.sign.className = "sign";
      this.root.append(p.bar, p.sign);
      this.plates.set(id, p);
    }
    return p;
  }

  update(dt: number, me: number): void {
    const put = (el: HTMLElement, x: number, y: number, z: number, dx = 0, dy = 0): boolean => {
      const p = this.view.project(x, y, z);
      el.style.display = p ? "" : "none";
      if (p) el.style.transform = `translate(${Math.round(p.x + dx)}px, ${Math.round(p.y + dy)}px)`;
      return !!p;
    };
    const seen = new Set<number>(), all = [...this.view.shown()], self = all.find((q) => q.e.id === me);
    // 싸우는 동안에는 시신 표시를 감춘다. 가장 가까운 하나에만 키를 띄운다.
    const calm = !!self && self.e.mode !== "combat" && self.e.hp > 0, far = (q: { x: number; z: number }) => (self ? Math.hypot(q.x - self.x, q.z - self.z) : 1e9);
    const left = calm ? all.filter((q) => q.e.loot && far(q) < 14) : [], near = left.filter((q) => far(q) < LOOT_REACH).sort((a, b) => far(a) - far(b))[0];
    for (const [id, el] of this.spoils) if (!left.some((q) => q.e.id === id)) el.remove(), this.spoils.delete(id);
    for (const q of left) {
      let el = this.spoils.get(q.e.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "spoil";
        el.innerHTML = "<i></i><span></span>";
        this.root.append(el);
        this.spoils.set(q.e.id, el);
      }
      el.classList.toggle("near", q === near);
      if (q === near) el.lastChild!.textContent = `${settings.key("interact")} 뒤지기`;
      put(el, q.x, q.y + 0.6, q.z, 0, -10);
    }
    for (const { e, x, y, z, seen: visible } of all) {
      if (e.id === me) {
        if (e.mode === "combat" && e.hp > 0 && e.stamina < STAMINA.max - 0.5) {
          put(this.stam, x, y, z, 0, 12);
          this.stam.classList.toggle("winded", e.winded);
          (this.stam.firstChild as HTMLElement).style.width = `${(100 * e.stamina) / STAMINA.max}%`;
        } else this.stam.style.display = "none";
      }
      if (e.id === me || e.kind === "player") continue;
      seen.add(e.id);
      const p = this.plate(e.id, e.kind === "boss"), top = e.kind === "boss" ? 1.45 : e.kind === "wolf" ? 0.92 : 1.06, fighting = e.mode === "combat" && e.hp > 0;
      if (fighting && !this.wasFighting.has(e.id)) this.found.set(e.id, 1.1);
      fighting ? this.wasFighting.add(e.id) : this.wasFighting.delete(e.id);
      const left = (this.found.get(e.id) ?? 0) - dt;
      this.found.set(e.id, left);
      if (fighting && visible) {
        put(p.bar, x, y + top, z);
        p.fill.style.width = p.lag.style.width = `${(100 * e.hp) / e.maxHp}%`;
      } else p.bar.style.display = "none";
      // 낌새를 챈 적은 보이지 않아도 물음표가 뜬다. 어디선가 이쪽을 보고 있다는 경고다.
      const sign = e.hp <= 0 || (fighting && !visible) ? "" : e.stunned ? "…" : fighting ? (left > 0 ? "!" : "") : e.wary > 0.12 ? "?" : "";
      p.sign.textContent = sign;
      p.sign.classList.toggle("found", sign === "!");
      if (sign) {
        put(p.sign, x, y + top + 0.14, z, 0, e.kind === "boss" ? -38 : -24);
        p.sign.style.opacity = sign === "?" ? String(0.35 + 0.65 * e.wary) : "1";
      } else p.sign.style.display = "none";
    }
    for (const [id, p] of this.plates)
      if (!seen.has(id)) {
        p.bar.remove();
        p.sign.remove();
        this.plates.delete(id);
        this.wasFighting.delete(id);
        this.found.delete(id);
      }
    this.pops = this.pops.filter((p) => {
      p.t += dt / POP_LIFE;
      if (p.t >= 1) return p.el.remove(), false;
      // 톡 튀어 올랐다가 천천히 떠오르며 사라진다
      put(p.el, p.x, p.y, p.z, p.drift * 26 * Math.min(1, p.t * 4), -46 * (1 - (1 - p.t) ** 3) - 14);
      p.el.style.opacity = String(Math.min(1, (1 - p.t) * 3));
      return true;
    });
  }
}
