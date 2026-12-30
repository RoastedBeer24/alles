// 훔치기와 자물쇠: 살림을 뒤지고, 잠긴 것을 따거나 부수고, 주머니를 턴다.
//
// 물건에는 주인이 있다. 주인이나 이웃의 눈에 띄면 들킨 것이고, 먼저 말로 풀 기회가 온다 (src/story/theft.ts의 caught).
// 들키지 않아도 주인은 다음 날 아침이면 안다. 그날 제 집에 드나든 사람부터 의심한다. 누가 보는지는 sense.ts에 묻는다.

import { TELLS } from "../story/tells";
import { PEOPLE } from "../story/cast";
import { harmless, isPal, type Land } from "../story/deeds";
import { HOARD, NOUN, POCKET } from "../story/theft";
import type { Caught, Npc } from "../story/types";
import { landOf } from "./bonds";
import type { FoodId } from "./food";
import type { ItemId, Loot } from "./items";
import { skillBonus } from "./items";
import { type GameMap, houseAt } from "./map";
import { isMute, SNEAK, THEFT, WITS } from "./rules";
import { isKey } from "./save";
import { WORTH } from "./trade";
import type { Prompt } from "./types";
import { type Ent, type World, yawOf } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 0 이상 1 미만. 같은 자리에는 언제나 같은 것이 들어 있다. */
const chance = (x: number, z: number, k: number): number => {
  let h = (Math.round(x * 10) * 374761393 + Math.round(z * 10) * 668265263 + k * 974711) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

/** 뒤질 수 있는 살림 하나. */
export interface Nook {
  kind: string;
  x: number;
  z: number;
  reach: number;
  house: number;
  own: Npc | null;
  /** 자물쇠의 난이도. 0이면 잠기지 않았다. */
  lock: number;
  /** 주인의 궤짝 가운데 첫 번째. */
  hoard: boolean;
}
/** st: 0 그대로, 1 열렸다, 2 비었다. bent는 헛돌린 횟수, night는 그 밤. */
interface NookState { st: 0 | 1 | 2; bent: number; night: number }
interface Case { witness: number; own: Npc; nook: number; purse: Npc | null; loot: Loot | null }
interface Loss { seat: string; land: Land | null }

/** 맵의 살림. 대본이 맡은 물건(살필 자리)과 겹치는 것은 뺀다. */
export function nooksOf(m: GameMap): Nook[] {
  if (m.camp) return [];
  const taken = (m.tells ?? []).filter((s) => TELLS[s.id]?.look), first = new Set<Npc>();
  return m.props.flatMap((p): Nook[] => {
    if (!NOUN[p.kind]) return [];
    const { x, z } = p.solid ?? p;
    if (taken.some((s) => gap(s, { x, z }) < THEFT.script)) return [];
    const house = houseAt(m, x, z), h = m.houses?.[house], own = h?.part?.find((q) => gap(q, { x, z }) < q.r)?.own ?? h?.own ?? null, box = p.kind === "chest" || p.kind === "coffer", hoard = !!own && box && !first.has(own);
    if (hoard) first.add(own!);
    const lock = box ? (own ? 12 : 10) + Math.floor(chance(x, z, 1) * 3) : own && p.kind === "desk" && !harmless(own) ? 13 : 0;
    return [{ kind: p.kind, x, z, reach: (p.solid ? p.solid.shape.reach * p.solid.scale : 0.4) + THEFT.reach, house, own, lock, hoard }];
  });
}

export class Theft {
  readonly nooks: Nook[];
  private state = new Map<number, NookState>();
  /** 아직 주인이 모르는 도둑질. 아침이면 안다. */
  private losses = new Map<Npc, Loss>();
  /** 오늘 주인이 제 집에서 본 사람들. */
  private visits = new Map<Npc, Set<string>>();
  /** 훔친 장비와 그 주인. */
  hot = new Map<ItemId, Npc>();
  /** 주머니를 턴 사람들. */
  private picked = new Set<Npc>();
  private pinched = new Set<number>();
  private cases = new Map<number, Case>();

  constructor(private world: World) {
    this.nooks = nooksOf(world.map);
  }

  // ---- 살림

  /** 지금의 주인. 죽었거나 우리와 싸운 사람의 것은 임자가 없다. */
  owner(n: Nook): Npc | null {
    const f = this.world.party.flags;
    return n.own && ["_dead", "_foe", "_gone", "_in", "_camp"].every((s) => !f.has(`${n.own}${s}`)) ? n.own : null;
  }
  private at(i: number): NookState {
    const s = this.state.get(i) ?? { st: 0, bent: 0, night: 0 };
    // 밤을 넘기면 휜 고리를 펴고 새로 해 본다
    return s.bent && s.night < this.world.party.nights ? { ...s, bent: 0 } : s;
  }
  private put(i: number, s: Partial<NookState>): void {
    this.state.set(i, { ...this.at(i), night: this.world.party.nights, ...s });
  }
  locked(i: number): boolean {
    return this.nooks[i].lock > 0 && this.at(i).st === 0;
  }
  private key(n: Nook): boolean {
    return !!n.own && this.world.party.flags.has(`key_${n.own}`);
  }

  /** 손이 닿는 살림 가운데 커서에 가까운 것. */
  near(p: Ent, ax = p.x, az = p.z): number {
    let best = -1, d = 1e9;
    const house = houseAt(this.world.map, p.x, p.z);
    this.nooks.forEach((n, i) => {
      const far = Math.hypot(n.x - ax, n.z - az);
      if (gap(n, p) < n.reach && far < d && n.house === house && this.at(i).st < 2) (best = i), (d = far);
    });
    return best;
  }
  /** 커서가 그 살림 위에 있다. */
  points(i: number, x: number, z: number): boolean {
    return Math.hypot(this.nooks[i].x - x, this.nooks[i].z - z) < 0.8;
  }
  prompt(p: Ent, i: number): Prompt {
    const n = this.nooks[i], own = this.owner(n), s = this.at(i), y = this.world.floor(p.x, p.z);
    const verb = !this.locked(i) ? "뒤지기" : this.key(n) ? "열쇠로 열기" : s.bent >= THEFT.bent ? "자물쇠가 뭉개졌다" : "자물쇠 따기";
    return { does: "search", to: i, x: n.x, y: y + 0.35, z: n.z, label: `${own ? `${PEOPLE[own].name}의 ` : ""}${NOUN[n.kind]} · ${verb}`, ...(own ? { own: this.watched(p, own) ? 2 : 1 } : {}) };
  }

  /** 안에 든 것. 자리와 주인이 정한다. */
  private stock(i: number): Loot {
    const n = this.nooks[i], r = (k: number) => chance(n.x, n.z, k), rich = n.own ? 1 : 0.4, out: Loot = { gold: 0, potions: 0, flasks: 0, items: [] }, food = (id: FoodId, c = 1) => (out.food = { ...out.food, [id]: c });
    if (n.kind === "chest" || n.kind === "coffer") {
      const h = n.hoard ? HOARD[n.own!] : undefined;
      if (h) return { gold: h.gold ?? 0, potions: h.potions ?? 0, flasks: h.flasks ?? 0, items: [...(h.items ?? [])] };
      out.gold = Math.round((6 + r(2) * 14) * rich);
      if (r(3) < 0.3) out.potions = 1;
    } else if (n.kind === "desk" || n.kind === "drafting") out.gold = Math.round((2 + r(2) * 8) * rich);
    else if (n.kind === "counter") out.gold = n.own ? Math.round(3 + r(2) * 7) : 0;
    else if (n.kind === "cloakrack") out.gold = Math.floor(r(2) * 5);
    else if (n.kind === "winerack") food("ale", r(2) < 0.5 ? 1 : 2);
    else if (r(2) < (n.own ? 0.8 : 0.4)) food((["bread", "cheese", "apple", "fish", "jerky"] as const)[Math.floor(r(3) * 5)]);
    return out;
  }
  private worth(l: Loot): number {
    return Math.max(THEFT.fee, Math.round((l.gold + l.potions * 25 + l.flasks * 15 + Object.values(l.food ?? {}).reduce((a, q) => a + (q ?? 0) * 3, 0) + l.items.reduce((a, q) => a + WORTH[q], 0)) * 1.2));
  }

  // ---- 손쓰기

  private free(p: Ent): boolean {
    return !p.task && !p.hold && p.roll <= 0 && p.prone <= 0 && p.grounded && !p.talk && p.mode !== "combat" && p.hp > 0;
  }
  private refuse(p: Ent, why: "jammed" | "eyes" | "empty"): void {
    this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why });
  }
  private start(p: Ent, kind: "search" | "pick" | "pry" | "pocket", at: { x: number; z: number }, len: number, to: number): void {
    // 숨죽인 채로 손만 놀린다
    p.swing = null;
    this.world.fight.cast.begin(p, kind, at.x, at.z, len, len, null, to);
  }

  /** 뒤지거나, 잠겼으면 딴다. */
  use(p: Ent, i: number): void {
    const n = this.nooks[i];
    if (!n || !this.free(p)) return;
    if (this.locked(i) && this.key(n)) this.put(i, { st: 1 });
    if (!this.locked(i)) return this.start(p, "search", n, THEFT.search, i);
    if (this.at(i).bent >= THEFT.bent) return this.refuse(p, "jammed");
    this.start(p, "pick", n, THEFT.pick, i);
  }
  /** 잠긴 것을 힘으로 부순다. */
  pry(p: Ent): void {
    if (!this.free(p)) return;
    const i = this.near(p, p.input.ax, p.input.az);
    if (i < 0 || !this.locked(i)) return this.refuse(p, "empty");
    this.start(p, "pry", this.nooks[i], THEFT.pry, i);
  }
  /** 주머니를 털 만한 사람. */
  mark(p: Ent): Ent | null {
    const ax = p.input.ax ?? p.x, az = p.input.az ?? p.z;
    return [...this.world.ents.values()].filter((e) => e !== p && e.hp > 0 && !e.lifted && gap(e, p) < THEFT.arm && Math.abs(e.y - p.y) < 0.8 && !isMute(e.kind) && (e.npc ? !e.away : !!e.mind && e.mind.group.state !== "fight")).sort((a, b) => Math.hypot(a.x - ax, a.z - az) - Math.hypot(b.x - ax, b.z - az))[0] ?? null;
  }
  pocket(p: Ent): void {
    if (!this.free(p) || this.world.map.camp) return;
    const e = this.mark(p);
    if (!e || (e.npc ? this.picked.has(e.npc) : this.pinched.has(e.id))) return this.refuse(p, "empty");
    if (this.faces(e, p)) return this.refuse(p, "eyes");
    this.start(p, "pocket", e, THEFT.pocket, e.id);
  }
  /** 이쪽을 보고 있다. */
  private faces(e: Ent, p: Ent): boolean {
    return !e.stunned && !e.slumber && !e.mind?.doze && this.world.fight.senses.inCone(e, p);
  }

  private roll(p: Ent, how: "pick" | "pry" | "pocket", dc: number, at: { x: number; z: number }, adv = 0): boolean {
    const w = this.world, die = w.fight.d20(p, adv), bonus = skillBonus(p.hero!, how === "pry" ? "운동" : "손재주", p.level), ok = die === 20 || (die !== 1 && die + bonus >= dc);
    w.events.push({ kind: "filch", tick: w.tick, by: p.id, how, die, bonus, dc, ok, x: at.x, y: p.y + 0.5, z: at.z });
    return ok;
  }

  /** 손놀림이 끝났다 (cast.ts). */
  done(p: Ent, kind: "search" | "pick" | "pry" | "pocket", to: number): void {
    const w = this.world;
    if (!p.hero) return;
    if (kind === "pocket") return this.pinch(p, w.ents.get(to));
    const n = this.nooks[to];
    if (!n || gap(n, p) > n.reach + 0.4 || this.at(to).st === 2) return;
    const s = this.at(to), at = { x: n.x, y: p.y, z: n.z };
    if (kind === "search") {
      const loot = this.stock(to), own = this.owner(n);
      this.put(to, { st: 2 });
      w.fight.pocket(p, loot, at);
      if (own) this.take(p, own, loot);
    } else if (kind === "pick") {
      if (this.roll(p, "pick", n.lock + 2 * s.bent, n)) return this.put(to, { st: 1 }), this.start(p, "search", n, THEFT.search, to);
      this.put(to, { bent: s.bent + 1 });
      w.traces.noise(at, THEFT.click, p.id);
    } else {
      const ok = this.roll(p, "pry", n.lock + 1, n, p.buffs.has("might") ? 1 : 0);
      w.events.push({ kind: "knock", tick: w.tick, by: p.id, what: "crate", x: n.x, y: p.y + 0.3, z: n.z, dx: 0, dz: 0 });
      w.traces.noise(at, THEFT.crash, p.id);
      if (ok) this.put(to, { st: 1 });
    }
  }

  /** 잠기지 않아 멀리서도 열 수 있는 살림. */
  loose(): [Nook, number][] {
    return this.nooks.flatMap((n, i): [Nook, number][] => (this.at(i).st < 2 && !this.locked(i) ? [[n, i]] : []));
  }
  /** 보이지 않는 손으로 꺼낸다. 보고 있던 사람은 물건이 떠가는 것을 본다. */
  lift(p: Ent, i: number): void {
    const n = this.nooks[i], own = this.owner(n), q = own && this.watched(p, own);
    if (own && q) return this.catch(p, q, { own, nook: i, purse: null, loot: this.stock(i) });
    const loot = this.stock(i);
    this.put(i, { st: 2 });
    this.world.fight.pocket(p, loot, { x: n.x, y: p.y, z: n.z });
    if (own) this.take(p, own, loot);
  }
  /** 둘레의 살림에서 읽어 낸 것. */
  signs(p: Ent, r: number): { x: number; y: number; z: number; text: string; bad?: true }[] {
    return this.nooks.flatMap((n, i) => {
      if (gap(n, p) > r) return [];
      const own = this.owner(n), st = this.at(i).st, y = this.world.floor(p.x, p.z) + 0.9;
      const text = st === 2 ? "비었다" : [this.locked(i) ? `자물쇠 ${n.lock}` : "열려 있다", own ? `${PEOPLE[own].name}의 것` : "임자 없음", ...(n.hoard ? ["값진 것"] : [])].join(" · ");
      return [{ x: n.x, y, z: n.z, text, ...(own && st < 2 ? { bad: true as const } : {}) }];
    }).sort((a, b) => gap(a, p) - gap(b, p)).slice(0, 10);
  }

  private pinch(p: Ent, e: Ent | undefined): void {
    const w = this.world;
    if (!e || e.hp <= 0 || gap(e, p) > THEFT.arm + 0.4 || e.mode === "combat") return;
    const who = e.npc, loot: Loot = { gold: who ? (POCKET[who] ?? 1 + Math.floor(chance(who.length, who.charCodeAt(0), 4) * 5)) : 1 + w.fight.dice.d(6), potions: 0, flasks: 0, items: [] };
    if (!this.faces(e, p) && this.roll(p, "pocket", e.hero ? 10 + e.sheet.seek : WITS[e.kind], e, p.sneak ? 1 : 0)) {
      who ? this.picked.add(who) : this.pinched.add(e.id);
      w.fight.pocket(p, loot, e);
      if (!who) return;
      if (this.nooks.some((n) => n.own === who && n.lock)) w.party.flags.add(`key_${who}`), w.events.push({ kind: "key", tick: w.tick, by: p.id, who, x: p.x, y: p.y, z: p.z });
      return this.take(p, who, loot);
    }
    if (who) this.catch(p, e, { own: who, nook: -1, purse: who, loot });
    else if (e.mind) w.fight.engage(e.mind.group, p, false);
  }

  // ---- 뒷일

  /** 훔친 것을 챙겼다. 곁의 동료는 그 자리에서, 주인은 아침에 안다. */
  private take(p: Ent, own: Npc, loot: Loot, land: Land | null = landOf(this.world.map)): void {
    for (const id of loot.items) this.hot.set(id, own);
    this.world.bonds.pilfer(own, p);
    if (!this.losses.has(own)) this.losses.set(own, { seat: this.world.bonds.seatOf(p), land });
  }

  /** 이 짓을 보고 가만있지 않을 사람: 주인과 한편인 사람, 그리고 마을 사람끼리. */
  private cares(q: Npc, own: Npc): boolean {
    return q === own || (!isPal(q) && (harmless(own) || isPal(own) ? harmless(q) : PEOPLE[q].side === PEOPLE[own].side));
  }
  /** p의 손을 보고 있는 사람. 주인이 먼저다. */
  watched(p: Ent, own: Npc): Ent | null {
    const w = this.world, s = w.fight.senses;
    let best: Ent | null = null;
    for (const q of w.ents.values()) {
      if (!q.npc || q.hp <= 0 || q.away || q.asleep || q.stunned || q.lifted || isMute(q.kind) || !this.cares(q.npc, own) || w.fight.inFight(q) || (q.npc !== own && w.guise.fools(q, p)) || (q.charm && q.charm.til > w.tick) || !s.sees(q, p, p.sneak ? SNEAK.sight : 1)) continue;
      if (!best || q.npc === own || (best.npc !== own && gap(q, p) < gap(best, p))) best = q;
    }
    return best;
  }

  private catch(p: Ent, q: Ent, c: Omit<Case, "witness">): void {
    const w = this.world;
    p.task = null;
    this.cases.set(p.id, { ...c, witness: q.id });
    q.yaw = yawOf(p.x - q.x, p.z - q.z);
    w.events.push({ kind: "filch", tick: w.tick, by: p.id, how: "caught", die: 0, bonus: 0, dc: 0, ok: false, x: q.x, y: q.y + 0.5, z: q.z });
    w.talks.open(p, "caught", q);
    // 다른 사람과 이야기하느라 따질 겨를이 없다. 손만 뗀 셈이다
    if (!p.talk) this.settle(p, "back");
  }
  /** 지금 따지고 있는 사람이 주인인가. */
  theirs(p: Ent): boolean {
    const c = this.cases.get(p.id);
    return !!c && this.world.ents.get(c.witness)?.npc === c.own;
  }
  /** 값을 치르면 가져갈 수 있는 것의 값. 아직 열지 못했으면 0. */
  fee(p: Ent): number {
    const l = this.cases.get(p.id)?.loot;
    return l ? this.worth(l) : 0;
  }

  /** 들킨 자리의 결말. */
  settle(p: Ent, how: Caught): void {
    const w = this.world, c = this.cases.get(p.id), q = c && w.ents.get(c.witness);
    if (!c) return;
    this.cases.delete(p.id);
    const seat = w.bonds.seatOf(p), land = landOf(w.map);
    if (how === "pay" || how === "cow" || how === "run") {
      const fee = c.loot ? this.worth(c.loot) : 0;
      if (how === "pay") p.gold = Math.max(0, p.gold - fee);
      if (c.loot) {
        c.nook >= 0 ? this.put(c.nook, { st: 2 }) : c.purse && this.picked.add(c.purse);
        w.fight.pocket(p, c.loot, p);
        if (how !== "pay") for (const id of c.loot.items) this.hot.set(id, c.own);
      }
      if (how !== "pay") {
        if (c.loot) w.bonds.pilfer(c.own, p);
        w.bonds.stolen(c.own, seat, how === "run" ? land : null, false);
      }
    } else if (how !== "clean") w.bonds.paw(c.own, q?.npc ?? c.own, seat);
    if (!q || q.hp <= 0 || !q.npc) return;
    if (how === "fight") w.fight.turn(q, p);
    else if (how === "run" || how === "row") PEOPLE[q.npc].brave || isPal(q.npc) ? w.fight.turn(q, p) : w.fight.spook(q, p);
  }

  /** 아침: 없어진 것을 안다. */
  dawn(): void {
    for (const [own, l] of this.losses) if (!this.world.party.flags.has(`${own}_dead`)) this.world.bonds.stolen(own, l.seat, l.land, true, [...(this.visits.get(own) ?? [])]);
    this.losses.clear();
    this.visits.clear();
  }

  step(): void {
    const w = this.world;
    for (const id of [...this.cases.keys()]) {
      const p = w.ents.get(id);
      if (!p || p.mode === "combat") this.cases.delete(id);
      else if (p.talk?.scene !== "caught") this.settle(p, "back");
    }
    if (w.tick % 6 === 0 && this.nooks.length + w.ents.size) for (const p of w.party.all()) {
      const k = p.task;
      if (!k || !p.hero || p.bot || !(k.kind === "search" || k.kind === "pick" || k.kind === "pry" || k.kind === "pocket")) continue;
      const n = k.kind === "pocket" ? null : this.nooks[k.to], own = n ? this.owner(n) : (w.ents.get(k.to)?.npc ?? null), q = own && this.watched(p, own);
      // 주머니를 털리는 사람은 굴림으로 알아챈다
      if (own && q && !(k.kind === "pocket" && q.id === k.to)) this.catch(p, q, { own, nook: n ? k.to : -1, purse: n ? null : own, loot: k.kind === "search" ? this.stock(k.to) : null });
    }
    if (w.tick % 30 || !w.map.houses) return;
    for (const p of w.party.all()) {
      const h = p.bot || p.sneak ? undefined : w.map.houses[houseAt(w.map, p.x, p.z)], o = h?.own && [...w.ents.values()].find((e) => e.npc === h.own && !e.asleep);
      if (!h?.own || !o || !w.fight.senses.sees(o, p)) continue;
      const set = this.visits.get(h.own) ?? new Set<string>();
      this.visits.set(h.own, set.add(w.bonds.seatOf(p)));
    }
  }

  // ---- 저장

  /** 이 맵의 살림: [x×10, z×10, 상태, 헛돌린 횟수, 밤]. */
  pack(): number[][] {
    return [...this.state].map(([i, s]) => [Math.round(this.nooks[i].x * 10), Math.round(this.nooks[i].z * 10), s.st, s.bent, s.night]);
  }
  unpack(rows: number[][] | undefined): void {
    this.state.clear();
    for (const [x, z, st, bent, night] of rows ?? []) {
      const i = this.nooks.findIndex((n) => Math.round(n.x * 10) === x && Math.round(n.z * 10) === z);
      if (i >= 0) this.state.set(i, { st: st as 0 | 1 | 2, bent, night });
    }
  }
  /** 일행이 지고 다니는 것. */
  write(): string[] {
    return [
      ...[...this.losses].map(([q, l]) => `l|${q}|${l.seat}|${l.land ?? ""}`), ...[...this.visits].flatMap(([q, s]) => [...s].map((v) => `v|${q}|${v}`)),
      ...[...this.hot].map(([id, q]) => `h|${id}|${q}`), ...[...this.picked].map((q) => `p|${q}`),
    ];
  }
  load(rows: string[] | undefined): void {
    for (const s of [this.losses, this.visits, this.hot, this.picked, this.cases]) s.clear();
    for (const row of tidyTheft(rows) ?? []) {
      const [k, a, b, c] = row.split("|");
      if (k === "l") this.losses.set(a as Npc, { seat: b, land: (c || null) as Land | null });
      else if (k === "v") this.visits.set(a as Npc, (this.visits.get(a as Npc) ?? new Set<string>()).add(b));
      else if (k === "h") this.hot.set(a as ItemId, b as Npc);
      else this.picked.add(a as Npc);
    }
  }
}

const isWho = (v: string | undefined): boolean => !!v && Object.hasOwn(PEOPLE, v);
export function tidyTheft(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.slice(0, 600).filter((s): s is string => {
    if (typeof s !== "string" || s.length > 200) return false;
    const r = s.split("|"), seat = r[2] === "" || (!!r[2] && isKey(r[2]));
    return r[0] === "l" ? r.length === 4 && isWho(r[1]) && seat && /^[a-z]{0,12}$/.test(r[3]) : r[0] === "v" ? r.length === 3 && isWho(r[1]) && seat : r[0] === "h" ? r.length === 3 && Object.hasOwn(WORTH, r[1]) && isWho(r[2]) : r[0] === "p" && r.length === 2 && isWho(r[1]);
  });
}
/** 판의 주인이 바뀌었다 (bonds.ts의 reseat와 같다). */
export function reseatTheft(rows: string[], own: string, key: string): string[] {
  return rows.map((row) => {
    const r = row.split("|");
    if (r[0] === "l" || r[0] === "v") r[2] = r[2] === "" ? own : r[2] === key ? "" : r[2];
    return r.join("|");
  });
}
