// 소리와 흔적과 불빛: 떨어진 것, 부서진 것, 터진 것은 소리를 내고, 들은 이는 보러 간다. 쓰러진 동료를 본 이는 둘레를 뒤진다.
// 등불과 횃불과 모닥불은 끄고 켤 수 있고, 어두운 데에 있는 것은 잘 보이지 않는다.
// 누가 듣고 보는지는 모두 sense.ts에 묻는다.

import { LURES, PEOPLE } from "../story/cast";
import type { Group, Spot } from "./fight";
import { type GameMap, heightAt, houseAt, type Lamp } from "./map";
import { eyeOf, isMute, KEEN_EYES, MANNERS, NOISE, SKY, TRACE } from "./rules";
import type { SimEvent } from "./types";
import { type Ent, type World, yawOf } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 끄고 켤 수 있는 불 하나. */
export interface Fire {
  x: number;
  z: number;
  y: number;
  /** 바닥에 피운 모닥불이면 밟을 수 있는 불씨가 딸려 있다. */
  camp: boolean;
  lamps: Lamp[];
  /** 불꽃의 그림 (map.ambient의 차례). 없으면 -1. */
  flame: number;
  /** 불을 얹은 등불이나 횃불 (map.props의 차례). 없으면 -1. */
  prop: number;
}
/** 무엇을 보러 자리를 비운 인물. */
interface Led extends Spot {
  until: number;
  there: boolean;
  fire: number;
}
/** 제 일과 제 셈이 따로 있어 소리에 꾀이지 않는 것들. */
const ALOOF = new Set(["rothe", "sheep", "stag", "horse", "wyvern", "drake", "ashen", "blight", "skeleton", "delver"]);

/** 맵에서 끄고 켤 수 있는 불. 규칙과 화면이 같은 차례로 읽는다. */
export function firesOf(m: GameMap): Fire[] {
  const all = m.cave?.lamps ?? m.lamps ?? [], used = new Set<Lamp>(), out: Fire[] = [];
  if (m.camp) return out;
  const near = (x: number, z: number, r: number) => all.filter((l) => !used.has(l) && !l.not && gap(l, { x, z }) < r && used.add(l));
  m.ambient.forEach((a, flame) => {
    const camp = a.fx === "fire/campfire";
    if (camp || a.fx === "alles/flame") out.push({ prop: camp ? -1 : m.props.findIndex((p) => p.kind === "torch" && gap(p, a) < 0.4), x: a.x, z: a.z, y: heightAt(m, a.x, a.z), camp, flame, lamps: near(a.x, a.z, camp ? 1.6 : 0.9) });
  });
  // 등불의 기둥은 불꽃 그림 없이 스스로 빛난다
  m.props.forEach((p, prop) => {
    if (p.kind !== "lamp") return;
    const lamps = near(p.x, p.z, 1.6);
    if (lamps.length) out.push({ x: p.x, z: p.z, y: heightAt(m, p.x, p.z), camp: false, flame: -1, prop, lamps });
  });
  return out;
}

export class Traces {
  readonly fires: Fire[];
  /** 꺼져 있는 불의 번호. */
  readonly out = new Set<number>();
  /** 화면과 저장에 보내는 목록. 바뀔 때만 새로 만든다. */
  text: number[] = [];
  private last: SimEvent | null = null;
  private led = new Map<number, Led>();
  /** 무리마다 이미 본 시신과, 요사이 헛걸음한 틱들. */
  private seen = new WeakMap<Group, Set<number>>();
  private tricks = new WeakMap<Group, number[]>();
  private begun = false;
  private lamps: { l: Lamp; home: number; fire: number }[] = [];

  constructor(private world: World) {
    const m = world.map, all = m.cave?.lamps ?? m.lamps ?? [];
    this.fires = firesOf(m);
    this.lamps = all.map((l) => ({ l, home: houseAt(m, l.x, l.z), fire: this.fires.findIndex((f) => f.lamps.includes(l)) }));
  }

  // ---- 불빛

  /** (x, z)의 밝기 (0..1). */
  light(x: number, z: number): number {
    const m = this.world.map, base: number = m.cave ? SKY.cave! : this.world.night.on ? SKY.night! : m.sky ? (SKY[m.sky] ?? 1) : 1;
    if (base >= 1) return 1;
    const home = houseAt(m, x, z);
    let lit = 0;
    for (const { l, home: h, fire } of this.lamps) {
      if (h !== home || (fire >= 0 && this.out.has(fire))) continue;
      const d = Math.hypot(l.x - x, l.z - z) / (l.r * TRACE.glow);
      if (d < 1 && !(l.not && this.world.party.flags.has(l.not))) lit = Math.max(lit, 1.3 * (1 - d));
    }
    // 바닥에 난 불도 둘레를 비춘다
    for (const p of this.world.ground.list) if (p.kind === "fire" || (p.kind === "ember" && !m.cave)) lit = Math.max(lit, 1.3 * (1 - Math.hypot(p.x - x, p.z - z) / 5));
    return base + (1 - base) * Math.min(1, lit);
  }

  /** a가 b를 볼 수 있는 거리에 곱하는 값. 싸움이 붙은 뒤에는 서로를 놓치지 않는다. */
  dark(a: Ent, b: { x: number; z: number }): number {
    if (a.mode === "combat") return 1;
    const l = this.light(b.x, b.z);
    return l >= 1 ? 1 : 1 - (1 - l) * (KEEN_EYES(a.kind, a.hero?.race) ? TRACE.keen : TRACE.dull);
  }

  /** 손이 닿는 불. */
  near(p: Ent): number {
    let best = -1, near: number = TRACE.reach;
    this.fires.forEach((f, i) => {
      const d = gap(f, p);
      if (d < near && Math.abs(f.y - p.y) < 1.2) (best = i), (near = d);
    });
    return best;
  }

  /** 불을 끄거나 켠다. */
  turn(i: number, on: boolean, by: number): void {
    const f = this.fires[i], w = this.world;
    if (!f || on === !this.out.has(i)) return;
    on ? this.out.delete(i) : this.out.add(i);
    this.text = [...this.out].sort((a, b) => a - b);
    if (f.camp) w.ground.hearth(f.x, f.z, on);
    w.events.push({ kind: "react", tick: w.tick, by, what: on ? "ignite" : "douse", x: f.x, y: f.y + (f.camp ? 0.1 : 1), z: f.z, r: 0.5 });
    // 불이 꺼지는 것을 본 이는 까닭을 알러 온다
    if (!on) this.draw({ x: f.x, z: f.z, y: f.y }, by, (e) => gap(e, f) < eyeOf(e.kind, true).range + 2 && w.fight.senses.inCone(e, f) && w.fight.senses.clear(e, f), "dim", i);
  }

  /** 물이 덮치거나 불이 닿은 둘레의 불을 끄고 켠다. */
  sweep(x: number, z: number, r: number, on: boolean, by: number): void {
    this.fires.forEach((f, i) => gap(f, { x, z }) < r + 0.3 && this.turn(i, on, by));
  }

  load(list: number[] | undefined): void {
    for (const i of list ?? []) if (this.fires[i]) {
      this.out.add(i);
      if (this.fires[i].camp) this.world.ground.hearth(this.fires[i].x, this.fires[i].z, false);
    }
    this.text = [...this.out].sort((a, b) => a - b);
  }

  // ---- 소리

  /** at에서 r까지 들리는 소리가 났다. */
  noise(at: Spot, r: number, by: number): void {
    const w = this.world, s = w.fight.senses;
    if (w.works.mine.loud || w.map.camp) return;
    w.night.stir(at, r, by);
    // 벽 너머에서는 작게 들린다
    this.draw(at, by, (e) => {
      const d = gap(e, at), k = (eyeOf(e.kind, !!e.npc || !!e.mind).ears ?? 1) * r;
      return d < k * TRACE.wall || (d < k && s.clear(e, at));
    }, "lure", -1);
  }

  /** 알아챈 이들이 그쪽을 보고, 무리마다 하나가 보러 간다. */
  private draw(at: Spot, by: number, heard: (e: Ent) => boolean, why: "lure" | "dim", fire: number): void {
    const w = this.world, f = w.fight;
    for (const g of f.groups) {
      if (g.state === "fight" || f.truce(g) || g.foes.some((e) => e.id === by)) continue;
      const who = g.foes.filter((e) => e.hp > 0 && !e.lifted && !e.mind!.doze && !e.mind!.hidden && !ALOOF.has(e.kind) && heard(e));
      if (!who.length) continue;
      const far = (e: Ent) => gap(e, at);
      for (const e of who) if (!e.mind!.pry && f.senses.inCone(e, at) === false) (e.scan = yawOf(at.x - e.x, at.z - e.z)), (e.mind!.idle = 90);
      // 거듭 속으면 더는 나서지 않고 곤두선다
      const past = (this.tricks.get(g) ?? []).filter((t) => w.tick - t < TRACE.memory);
      const busy = g.foes.find((e) => e.hp > 0 && e.mind!.pry);
      if (past.length >= TRACE.fooled && !busy) {
        if ((g.edge ?? 0) < w.tick) this.say(who[0], "wise");
        g.edge = w.tick + TRACE.edge;
        continue;
      }
      const e = busy && who.includes(busy) ? busy : busy ? null : who.filter((q) => Math.hypot(at.x - q.mind!.homeX, at.z - q.mind!.homeZ) < TRACE.far).sort((a, b) => far(a) - far(b))[0];
      if (!e) continue;
      if (!busy) this.tricks.set(g, [...past, w.tick]), this.say(e, why);
      e.mind!.hint = null;
      e.mind!.pry = { ...at, until: w.tick + TRACE.ticks, there: false, yaw: e.yaw, ...(fire >= 0 ? { fire } : {}) };
    }
    let gone = false;
    for (const e of [...w.ents.values()].filter((q) => q.npc && q.hp > 0 && !q.away && !q.soar && !q.lifted && !q.stunned && !q.abed && !q.slumber && gap(q, at) < 16).sort((a, b) => gap(a, at) - gap(b, at))) {
      if (!heard(e) || w.party.all().some((p) => p.talk?.to === e.id)) continue;
      if (e.heed) (e.heed.until = w.tick + 90), (e.heed.at = { x: at.x, z: at.z });
      // 앉아 쉬거나 매인 사람은 고개만 돌린다. 한 자리에서 한 사람만 간다
      if (gone || e.resting || e.home || PEOPLE[e.npc!].stuck || PEOPLE[e.npc!].kind || gap(e, at) > TRACE.stroll) continue;
      gone = true;
      e.home = { x: e.x, z: e.z, yaw: e.heed?.yaw ?? e.yaw, sits: false };
      this.led.set(e.id, { ...at, until: w.tick + TRACE.ticks, there: false, fire });
      this.say(e, why);
    }
  }

  /** 무엇을 보러 가 있는 인물을 움직인다. 가 있으면 true. */
  lead(e: Ent): boolean {
    const l = this.led.get(e.id), w = this.world;
    if (!l) return false;
    const stop = () => ((e.input = { mx: 0, mz: 0, run: false }), true);
    if (e.hp <= 0 || e.lifted || e.mind || w.tick > l.until || !e.home) {
      this.led.delete(e.id);
      e.soreAt = w.tick - MANNERS.wait;
      return stop(), false;
    }
    if (w.party.all().some((q) => q.talk?.to === e.id)) return (l.until = Math.max(l.until, w.tick + 30)), stop(), false;
    if (!l.there) {
      const go = gap(e, l) > 0.95 ? w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, l.x, l.z, w.floor(l.x, l.z)) : null;
      if (go) return (e.input = { mx: go[0] * MANNERS.pace, mz: go[1] * MANNERS.pace, run: false }), true;
      (l.there = true), (l.until = w.tick + TRACE.stay);
      if (l.fire >= 0 && gap(e, l) < TRACE.reach + 0.4) this.turn(l.fire, true, e.id);
    }
    return stop(), false;
  }
  /** 지금 자리를 비웠는가. */
  strays(e: Ent): boolean {
    return this.led.has(e.id);
  }

  private say(e: Ent, why: keyof typeof LURES): void {
    if (isMute(e.kind)) return;
    const set = LURES[why], lines = e.npc || e.hero || e.kind === "raider" ? set.folk : set.brute;
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: lines[(this.world.tick + e.id) % lines.length] });
  }

  // ---- 시신

  /** 이 무리가 이미 아는 시신으로 친다. */
  private know(g: Group): Set<number> {
    let s = this.seen.get(g);
    if (!s) this.seen.set(g, (s = new Set()));
    return s;
  }

  /** 눈에 띄지 않게 치운 몸인가. 덤불과 물속과 물건 뒤는 보는 이의 눈(sense.ts)이 가려낸다. */
  private corpses(): void {
    const w = this.world, f = w.fight, dead = [...w.ents.values()].filter((e) => e.mind && (e.hp <= 0 || w.mercy.captive(e)) && !e.lifted && !ALOOF.has(e.kind));
    if (!dead.length) return void (this.begun = true);
    for (const g of f.groups) {
      const known = this.know(g);
      // 처음부터 있던 시신과, 함께 싸우다 쓰러진 이는 새삼스럽지 않다
      if (!this.begun) for (const d of dead) known.add(d.id);
      const awake = g.foes.filter((e) => e.hp > 0 && !e.asleep && !e.lifted && !e.mind!.doze && !e.mind!.hidden && !ALOOF.has(e.kind));
      if (!awake.length || f.truce(g)) continue;
      if (g.state === "fight") {
        for (const d of dead) if (awake.some((e) => gap(e, d) < 14)) known.add(d.id);
        continue;
      }
      for (const d of dead) {
        if (known.has(d.id) || w.depth(d.x, d.z) > TRACE.sunk || f.rivals(g, d.mind!.group)) continue;
        const e = awake.find((q) => f.senses.spots(q, d));
        if (!e) continue;
        known.add(d.id);
        this.find(g, e, d);
        break;
      }
    }
    this.begun = true;
  }

  /** 시신을 찾았다: 소리쳐 알리고, 무리가 흩어져 둘레를 뒤진다. */
  private find(g: Group, e: Ent, d: Ent): void {
    const w = this.world, f = w.fight, at = { x: d.x, y: d.y, z: d.z };
    const live = w.mercy.sights(e, d);
    if (!live) this.say(e, "corpse");
    w.events.push({ kind: "found", tick: w.tick, by: e.id, ...(live ? { live: true as const } : {}), x: d.x, y: d.y, z: d.z });
    g.edge = w.tick + TRACE.edge;
    let n = 0;
    for (const q of g.foes) {
      if (q.hp <= 0 || q.mind!.hidden || q.lifted || ALOOF.has(q.kind)) continue;
      q.mind!.doze = false;
      const a = f.dice.range(-Math.PI, Math.PI), r = q === e ? 0.6 : 2.5 + (n++ % 3) * 1.6, x = d.x + Math.sin(a) * r, z = d.z + Math.cos(a) * r, ok = w.clear(x, z, w.floor(x, z));
      q.mind!.pry = { ...(ok ? { x, z, y: w.floor(x, z) } : at), until: w.tick + TRACE.hunt, there: false, yaw: q.yaw };
    }
    if (!isMute(e.kind)) f.alarm(e, TRACE.cry, g);
  }

  step(): void {
    const w = this.world, evs = w.events, from = this.last ? evs.lastIndexOf(this.last) + 1 : 0, n = evs.length;
    for (let i = from; i < n; i++) {
      const ev = evs[i];
      if (!(ev.kind in NOISE)) continue;
      const q = ev as SimEvent & Spot & { by: number; what?: string; hard?: boolean };
      let r = NOISE[ev.kind]!;
      // 작은 것과 살살 미는 것은 조용하다. 가벼이 뛰어내린 것도 그렇다
      if (ev.kind === "land" && !q.hard) continue;
      if (ev.kind === "shatter" && (q.what === "flask" || q.what === "pebble")) r = NOISE.knock! * 1.2;
      if (ev.kind === "knock" && q.what === "body") r *= 0.6;
      const by = w.ents.get(q.by);
      // 싸우는 소리는 이미 그 싸움의 것이다
      if (by && (by.mode === "combat" || by.mind)) continue;
      if (ev.kind === "shove" && !q.hard) continue;
      this.noise({ x: q.x, y: q.y, z: q.z }, r, q.by);
    }
    this.last = evs[evs.length - 1] ?? null;
    if (w.tick % TRACE.every === 3) this.corpses();
  }
}
