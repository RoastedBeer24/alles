// 장면 위에 떠 있는 표시: 적의 체력, 낌새(?)와 발각(!), 튀어 오르는 피해 숫자.

import type { GameView } from "../render/game-view";
import { BUFFS } from "../sim/classes";
import { SUITS } from "../sim/guise";
import { KNACKS } from "../sim/knack";
import { foeName, isBig, SHOVE, STAMINA, threatOf } from "../sim/rules";
import type { SimEvent } from "../sim/types";
import { PEOPLE } from "../story/cast";
import { settings, TOUCH } from "./settings";
import { ui } from "./scale";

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
  /** 걸린 나쁜 효과. */
  state: HTMLElement;
  /** 이름과 레벨. */
  name: HTMLElement;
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

  /** 들 수 있는 물건이나 손에 든 것의 안내. */
  private hint = document.createElement("div");

  /** 뒤질 것이 남은 시신의 표시. 가까이 가면 누를 키가 뜬다. */
  private spoils = new Map<string, HTMLElement>();

  /** 머리 위의 말풍선과, 인물과 동료의 이름. */
  private barks = new Map<number, { el: HTMLElement; left: number }>();
  private tags = new Map<number, HTMLElement>();

  private nameOf(id: number, all: { e: { id: number; who: string | null; hero: { name: string } | null } }[]): string {
    const e = all.find((q) => q.e.id === id)?.e;
    return e?.hero?.name ?? (e?.who ? PEOPLE[e.who as keyof typeof PEOPLE].name : "");
  }

  private bark(id: number, text: string): void {
    this.barks.get(id)?.el.remove();
    const el = document.createElement("div");
    el.className = "bark";
    el.textContent = text;
    this.root.append(el);
    this.barks.set(id, { el, left: 1.4 + text.length * 0.09 });
  }

  /** 직업의 재주로 읽어 낸 것. 잠시 그 자리에 떠 있다. */
  private notes: { el: HTMLElement; x: number; y: number; z: number; left: number }[] = [];

  constructor(private root: HTMLElement, private view: GameView) {
    this.stam.className = "stam";
    this.stam.append(document.createElement("i"));
    this.stam.style.display = "none";
    this.hint.className = "hint-tag";
    this.hint.style.display = "none";
    root.append(this.stam, this.hint);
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

  /** 저항한 상대나 효과가 보이는가. */
  private sees(id: number, me: number): boolean {
    return id === me || [...this.view.shown()].some((q) => q.e.id === id && (q.seen || !q.e.foe));
  }
  private roll(name: string, ev: { die: number; bonus: number; dc: number }): string {
    return this.dice && ev.die ? `${name} ${ev.die}${ev.bonus < 0 ? `−${-ev.bonus}` : `+${ev.bonus}`} / ${ev.dc}` : "";
  }

  event(ev: SimEvent, me: number): void {
    if (ev.kind === "harm") {
      if (!this.sees(ev.to, me)) return;
      this.pop(`harm ${ev.to === me ? "mine" : ""} t-${ev.type}`, ev.dmg ? (ev.type === "물리" ? String(ev.dmg) : `${ev.type} ${ev.dmg}`) : "저항", this.roll("내성", ev), ev.x, ev.y + 0.5, ev.z);
      return;
    }
    if (ev.kind === "shove") {
      if (ev.to) this.pop(ev.ok ? "shove" : "graze", ev.ok ? "밀쳤다!" : "버텼다", this.roll("근력", ev), ev.x - 0.8, ev.y + 0.8, ev.z);
      return;
    }
    if (ev.kind === "bark") return this.bark(ev.by, ev.text);
    if (ev.kind === "wrest") return this.pop(ev.ok ? "shove" : "graze", ev.grip ? (ev.ok ? "붙잡았다!" : "빠져나갔다") : ev.ok ? "버둥거린다" : "뿌리쳤다!", this.roll("근력", ev), ev.x - 0.9, ev.y + 0.8, ev.z);
    if (ev.kind === "raised") return this.pop("heal", "일어섰다", "", ev.x, ev.y + 1.1, ev.z);
    if (ev.kind === "slip") {
      if (this.sees(ev.by, me)) this.pop(ev.by === me ? "mine" : "shove", "미끄러짐", this.roll("민첩 내성", ev), ev.x, ev.y + 1, ev.z);
      return;
    }
    if (ev.kind === "buff") {
      const b = BUFFS[ev.id];
      if (this.sees(ev.to, me)) this.pop(b.good ? "buff" : "curse", b.name, "", ev.x, ev.y + 1.25, ev.z);
      return;
    }
    if (ev.kind === "explode") return this.pop("crit", "폭발!", "", ev.x, ev.y + 0.9, ev.z);
    if (ev.kind === "react") {
      const word = { ignite: "", douse: "꺼졌다", freeze: "얼었다", melt: "녹았다", electrify: "감전!", spill: "", blast: "" }[ev.what];
      if (word) this.pop("react", word, "", ev.x, ev.y + 0.4, ev.z);
      return;
    }
    if (ev.kind === "hit") {
      const mine = ev.to === me;
      if (!mine && ![...this.view.shown()].some((q) => q.e.id === ev.to && q.seen)) return;
      if (ev.soft) this.pop("sneak", "기절", "", ev.x, ev.y + 1.1, ev.z);
      this.pop(`${ev.quality} ${mine ? "mine" : ""}`, WORD[ev.quality] + ev.dmg, !this.dice ? "" : ev.quality === "crit" ? "d20 20" : `d20 ${ev.die}+${ev.bonus} / ${ev.ac}${ev.adv ? " 유리함" : ""}`, ev.x, ev.y + 0.5, ev.z);
    } else if (ev.kind === "dodge") this.pop("dodge", "피함", "", ev.x, ev.y + 0.5, ev.z);
    else if (ev.kind === "trip") this.pop("mine", "넘어짐", `근력 내성 ${ev.die}+${ev.bonus} / ${ev.dc}`, ev.x, ev.y + 1, ev.z);
    else if (ev.kind === "parry") this.pop("parry", ev.heavy ? "절반을 막음" : ev.arrow ? "쳐 냄!" : "받아치기!", "", ev.x, ev.y + 0.9, ev.z);
    else if (ev.kind === "stealth" && ev.by === me) this.pop(ev.ok ? "sneak" : "mine", ev.ok ? "은신 성공" : "은신 실패", `d20 ${ev.die}+${ev.bonus} / ${ev.dc}`, ev.x, ev.y + 1.2, ev.z);
    else if (ev.kind === "filch" && ev.how === "caught") this.pop("mine", "들켰다!", "", ev.x, ev.y + 1.1, ev.z);
    else if (ev.kind === "filch" && ev.by === me) this.pop(ev.ok ? "sneak" : "mine", ev.how === "pick" ? (ev.ok ? "열렸다" : "고리가 휘었다") : ev.how === "pry" ? (ev.ok ? "부서졌다" : "꿈쩍하지 않는다") : ev.ok ? "빼냈다" : "손이 걸렸다", `d20 ${ev.die}+${ev.bonus} / ${ev.dc}`, ev.x, ev.y + 0.9, ev.z);
    else if (ev.kind === "key" && ev.by === me) this.pop("sneak", "열쇠를 빼냈다", "", ev.x, ev.y + 1.5, ev.z);
    else if (ev.kind === "found") this.pop("mine", "들켰다!", ev.live ? "제 편을 찾았다" : "시신을 보았다", ev.x, ev.y + 1.1, ev.z);
    else if (ev.kind === "garb" && ev.by === me) {
      const name = SUITS[ev.suit].name;
      if (ev.how === "pass" || ev.how === "fail") this.pop(ev.how === "pass" ? "sneak" : "mine", ev.how === "pass" ? "속아 넘어갔다" : "들통났다!", this.roll("기만", ev), ev.x, ev.y + 1.4, ev.z);
      else this.pop("sneak", ev.how === "take" ? `옷을 챙겼다` : ev.how === "wear" ? `${name}` : ev.how === "off" ? "제 차림으로" : ev.how === "wash" ? "핏물이 빠졌다" : ev.how === "mask" ? "딴 얼굴" : "얼굴이 풀렸다", ev.how === "take" ? `${name} · 가방에서 걸친다` : "", ev.x, ev.y + 1.4, ev.z);
    } else if (ev.kind === "knack" && ev.by === me) this.pop(ev.ok ? "sneak" : "mine", KNACKS[ev.what].name, ev.die ? this.roll("판정", ev) : ev.ok ? "" : "통하지 않았다", ev.x, ev.y + 1.4, ev.z);
    else if (ev.kind === "read" && ev.by === me) {
      for (const n of this.notes) n.el.remove();
      this.notes = ev.marks.map((m) => {
        const el = document.createElement("div");
        el.className = `read-tag${m.bad ? " bad" : ""}`;
        el.textContent = m.text;
        this.root.append(el);
        return { el, x: m.x, y: m.y, z: m.z, left: 12 };
      });
    } else if (ev.kind === "yield") this.pop("sneak", "항복", "", ev.x, ev.y + 1.3, ev.z);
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
      p = { bar: document.createElement("div"), fill: document.createElement("i"), lag: document.createElement("em"), sign: document.createElement("div"), state: document.createElement("b"), name: document.createElement("div") };
      p.bar.className = "hpbar";
      p.bar.append(p.lag, p.fill, p.state);
      p.name.className = "rank";
      if (boss) p.bar.classList.add("boss");
      p.sign.className = "sign";
      this.root.append(p.bar, p.sign, p.name);
      this.plates.set(id, p);
    }
    return p;
  }

  /** 새로 시작할 때 떠 있던 것을 모두 거둔다. */
  clear(): void {
    for (const p of this.pops) p.el.remove();
    for (const p of this.plates.values()) p.bar.remove(), p.sign.remove(), p.name.remove();
    for (const q of this.spoils.values()) q.remove();
    for (const n of this.notes) n.el.remove();
    this.notes = [];
    for (const b of this.barks.values()) b.el.remove();
    for (const t of this.tags.values()) t.remove();
    this.barks.clear();
    this.tags.clear();
    this.pops = [];
    this.plates.clear();
    this.spoils.clear();
    this.found.clear();
    this.wasFighting.clear();
  }

  update(dt: number, me: number): void {
    const put = (el: HTMLElement, x: number, y: number, z: number, dx = 0, dy = 0): boolean => {
      const p = this.view.project(x, y, z);
      el.style.display = p ? "" : "none";
      if (p) el.style.transform = `translate(${Math.round(p.x / ui.k + dx)}px, ${Math.round(p.y / ui.k + dy)}px)`;
      return !!p;
    };
    const seen = new Set<number>(), all = [...this.view.shown()], self = all.find((q) => q.e.id === me);
    // 싸우는 동안에는 시신 표시를 감춘다. 가장 가까운 하나에만 키를 띄운다.
    const reach = self?.e.near?.does, calm = !!self && (self.e.mode !== "combat" || reach === "loot" || reach === "pick") && self.e.hp > 0, far = (q: { x: number; z: number }) => (self ? Math.hypot(q.x - self.x, q.z - self.z) : 1e9);
    // 상호작용 키가 지금 하는 일. 싸우는 동안에는 일으키기만 알린다.
    const can = self && (calm || self.e.near?.does === "aid" || self.e.near?.does === "door") ? self.e.near : null;
    const left = calm ? [...all.filter((q) => q.e.loot && !q.e.lifted && far(q) < 14).map((q) => ({ id: `e${q.e.id}`, x: q.x, y: q.y, z: q.z })), ...this.view.pouches.filter((d) => far(d) < 14).map((d) => ({ ...d, id: `d${d.id}` }))] : [];
    const near = can?.does === "loot" || can?.does === "pick" ? left.find((q) => q.id === (can.does === "loot" ? "e" : "d") + can.to) : undefined;
    for (const [id, el] of this.spoils) if (!left.some((q) => q.id === id)) el.remove(), this.spoils.delete(id);
    for (const q of left) {
      let el = this.spoils.get(q.id);
      if (!el) {
        el = document.createElement("div");
        el.className = "spoil";
        el.innerHTML = "<i></i><span></span>";
        this.root.append(el);
        this.spoils.set(q.id, el);
      }
      el.classList.toggle("near", q === near);
      if (q === near) el.lastChild!.textContent = `${settings.key("interact")} ${can!.does === "pick" ? "줍기" : "뒤지기"}`;
      put(el, q.x, q.y + 0.6, q.z, 0, -10);
    }
    const hold = self?.e.hp && self.e.hold ? self : null;
    // 커서로 가리킨 곁의 사람에게는 손으로 할 수 있는 일도 알린다
    const aim = this.view.aimAt, over = !TOUCH && calm && !hold && !near && aim ? all.find((q) => q.e.id !== me && !q.e.foe && q.e.hp > 0 && !q.e.lifted && far(q) < SHOVE.reach && Math.hypot(q.x - aim.x, q.z - aim.z) < 0.55 && !(q.e.who && PEOPLE[q.e.who].stuck)) : undefined;
    const hands = over ? `${settings.key("shove")} 밀기 · ${settings.key("grab")} 들기` : "";
    this.hint.style.display = hold || over || (can && !near) ? "" : "none";
    if (hold) {
      this.hint.textContent = `${settings.key(TOUCH ? "attack" : "grab")} 던지기 · ${settings.key(hold.e.hold === "flask" || hold.e.hold === "vial" ? hold.e.hold : hold.e.hold === "arm" ? "hurl" : "interact")} ${hold.e.hold === "flask" || hold.e.hold === "vial" ? "넣기" : hold.e.hold === "arm" ? "거두기" : hold.e.hold === "pebble" ? "버리기" : "내려놓기"}`;
      put(this.hint, hold.x, hold.y + 1.75, hold.z);
    } else if (can && !near) {
      const k = TOUCH ? "" : settings.key("interact"), act = self!.e.act === "aid" ? "일으키는 중…" : self!.e.act === "work" ? "손을 놀리는 중…" : can.need ? `너무 무겁다 (근력 ${can.need} 필요)` : { talk: can.label === "깨우기" ? `${k} ${this.nameOf(can.to, all)} 깨우기` : `${k} ${((q) => (q ? `${q}에게 ` : ""))(this.nameOf(can.to, all))}말 걸기`, aid: `${k} 일으키기`, loot: "", pick: "", gate: can.walk ? `▸ ${can.label}` : `${k} ${can.label}`, bed: `${k} 눕기`, meal: `${k} 저녁상 차리기`, look: `${k} ${can.label}`, ride: `${k} ${can.label}`, fire: `${k} ${can.label}`, door: `${k} ${can.label}`, bind: `${k} ${can.label} · ${settings.key("grab")} 들기`, search: `${k} ${can.label}${can.own === 2 ? " · 보는 눈이 있다" : ""}`, grab: TOUCH ? "들기" : `${settings.key("grab")} 들기 · ${settings.key("shove")} 밀기`, hoist: `${TOUCH ? "" : settings.key("grab")} 들기` }[can.does];
      this.hint.textContent = act.trim() + (over?.e.id === can.to && can.does === "talk" ? `\n${hands}` : "");
      put(this.hint, can.x, can.y + (can.does === "talk" ? this.view.crown(can.to) + 0.36 : 0.75), can.z, 0, over?.e.id === can.to ? -20 : 0);
    } else if (over) {
      this.hint.textContent = hands;
      put(this.hint, over.x, over.y + this.view.crown(over.e.id) + 0.3, over.z);
    }
    const tagged = new Set<number>();
    for (const { e, x, y, z, seen, tucked } of all) {
      const shown = seen && !tucked;
      const pal = !e.foe && !e.npc && e.id !== me, name = e.npc ? (shown && far({ x, z }) < 9 && e.who ? PEOPLE[e.who].name : "") : e.foe && e.who && e.hp > 0 ? PEOPLE[e.who].name : pal && !e.lifted ? (e.hp <= 0 ? `${e.hero?.name} 쓰러짐` : (e.hero?.name ?? "")) : "";
      if (!name || (can?.does === "talk" && can.to === e.id)) continue;
      tagged.add(e.id);
      let t = this.tags.get(e.id);
      if (!t) {
        t = document.createElement("div");
        t.innerHTML = "<span></span><i><b></b></i>";
        this.root.append(t);
        this.tags.set(e.id, t);
      }
      t.className = `folk${e.npc && self?.e.bare ? " risk" : e.foe ? " hostile" : pal ? (e.hp > 0 ? " pal" : " fallen-pal") : ""}`;
      if (t.firstChild!.textContent !== name) t.firstChild!.textContent = name;
      const bar = t.lastChild as HTMLElement;
      bar.style.display = pal && e.hp > 0 && (e.hp < e.maxHp || e.mode === "combat") ? "" : "none";
      (bar.firstChild as HTMLElement).style.width = `${(100 * e.hp) / e.maxHp}%`;
      put(t, x, y + (e.hp > 0 ? this.view.crown(e.id) + 0.02 : 0.4), z, 0, -12);
    }
    for (const [id, t] of this.tags) if (!tagged.has(id)) t.remove(), this.tags.delete(id);
    this.notes = this.notes.filter((n) => {
      if ((n.left -= dt) <= 0) return n.el.remove(), false;
      n.el.style.opacity = String(Math.min(1, n.left));
      put(n.el, n.x, n.y + 1.1, n.z, 0, -10);
      return true;
    });
    for (const [id, b] of this.barks) {
      const q = all.find((p) => p.e.id === id);
      if ((b.left -= dt) <= 0 || !q) {
        b.el.remove();
        this.barks.delete(id);
      } else put(b.el, q.x, q.y + this.view.crown(id) + 0.16, q.z, 0, -22);
    }
    for (const { e, x, y, z, seen: visible } of all) {
      if (e.id === me) {
        if (e.mode === "combat" && e.hp > 0 && e.stamina < STAMINA.max - 0.5) {
          put(this.stam, x, y, z, 0, 12);
          this.stam.classList.toggle("winded", e.winded);
          (this.stam.firstChild as HTMLElement).style.width = `${(100 * e.stamina) / STAMINA.max}%`;
        } else this.stam.style.display = "none";
      }
      if (e.id === me || !e.foe) continue;
      seen.add(e.id);
      const big = isBig(e.kind), p = this.plate(e.id, big), top = e.kind === "wyvern" ? 1.9 : e.kind === "ogre" ? 2.05 : e.kind === "chief" ? 1.62 : e.kind === "orc" || e.kind === "hurler" ? 1.36 : e.kind === "rothe" || e.kind === "delver" ? 1.2 : e.kind === "raider" ? 1.5 : e.kind === "rust" ? 1.1 : e.kind === "sheep" ? 0.85 : e.kind === "drake" ? 1.72 : e.kind === "stag" ? 1.72 : e.kind === "ashen" ? 1.3 : e.kind === "blight" ? 1 : e.kind === "nothic" ? 1.4 : e.kind === "king" ? 1.5 : e.kind === "owlbear" ? 1.62 : big ? 1.45 : e.kind === "horse" ? 1.5 : e.kind === "skeleton" ? 1.36 : e.kind === "wolf" ? 0.92 : e.kind === "shaman" ? 1.3 : 1.06, fighting = e.mode === "combat" && e.hp > 0;
      if (fighting && !this.wasFighting.has(e.id)) this.found.set(e.id, 1.1);
      fighting ? this.wasFighting.add(e.id) : this.wasFighting.delete(e.id);
      const left = (this.found.get(e.id) ?? 0) - dt;
      this.found.set(e.id, left);
      if (fighting && visible) {
        put(p.bar, x, y + top, z);
        const bad = e.buffs.filter((b) => !BUFFS[b.id].good).map((b) => BUFFS[b.id].name).join(" · ");
        if (p.state.textContent !== bad) p.state.textContent = bad;
        p.fill.style.width = p.lag.style.width = `${(100 * e.hp) / e.maxHp}%`;
      } else p.bar.style.display = "none";
      // 이름과 레벨. 나보다 센 것은 싸우기 전부터 색으로 알린다. 만만한 것은 커서로 가리켰을 때만 적는다
      const danger = threatOf(e.level, self?.e.level ?? 1), aim = this.view.aimAt, on = !!aim && Math.hypot(x - aim.x, z - aim.z) < 0.7;
      if (e.hp > 0 && visible && far({ x, z }) < 14 && (on || fighting || danger === "hard" || danger === "deadly")) {
        const name = on || big || danger === "deadly" ? (e.who ? (e.npc || big ? PEOPLE[e.who].name : "") : foeName(e.kind, e.level)) : "", text = `${name}${name ? " " : ""}${danger === "deadly" ? "☠ " : ""}${e.level}`;
        if (p.name.textContent !== text) p.name.textContent = text;
        p.name.className = `rank ${danger}`;
        put(p.name, x, y + top, z, 0, fighting ? -15 : -4);
      } else p.name.style.display = "none";
      // 낌새를 챈 적은 보이지 않아도 물음표가 뜬다. 어디선가 이쪽을 보고 있다는 경고다.
      const sign = e.hp <= 0 || (fighting && !visible) || e.lot ? "" : e.stunned ? "…" : fighting ? (left > 0 ? "!" : "") : e.wary > 0.12 ? "?" : "";
      p.sign.textContent = sign;
      p.sign.classList.toggle("found", sign === "!");
      if (sign) {
        put(p.sign, x, y + top + 0.14, z, 0, big ? -38 : -24);
        p.sign.style.opacity = sign === "?" ? String(0.35 + 0.65 * e.wary) : "1";
      } else p.sign.style.display = "none";
    }
    for (const [id, p] of this.plates)
      if (!seen.has(id)) {
        p.bar.remove();
        p.sign.remove();
        p.name.remove();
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
