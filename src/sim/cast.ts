// 기술과 주문, 몸에 걸리는 효과 (docs/design.md 8장). 기술마다의 숫자는 classes.ts에 있고, 여기서는 모양(form)대로 벌인다.

import { PEOPLE } from "../story/cast";
import { needPush, shoveWhom } from "./aim";
import { type BuffId, type DmgType, SKILLS, type ShotLook, type SkillDef, type SkillId } from "./classes";
import type { Abil } from "./hero";
import { heightAt } from "./map";
import { heft, isBig, massOf, ROUND_TICKS, SHOVE, THROW, TRIP } from "./rules";
import type { SimEvent } from "./types";
import type { Fight } from "./fight";
import { yawOf, type Ent, type World } from "./world";

/** 시간이 걸리는 행동: 시전, 밀기, 던지기. */
export interface Task {
  kind: "cast" | "shove" | "throw" | "aid";
  id: SkillId | null;
  t: number;
  len: number;
  hit: number;
  ax: number;
  az: number;
  /** 겨눈 상대. 없으면 0. */
  to: number;
}
export interface Buff {
  left: number;
  by: number;
}
/** 유지하고 있는 집중 주문. */
export interface Focus {
  id: SkillId;
  buff: BuffId;
  on: number[];
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const FLAMES: DmgType[] = ["불", "냉기", "번개", "독", "산성", "역장", "정신", "천둥"];

/** 기술마다 휴식 사이에 쓸 수 있는 횟수. 세지 않는 것은 -1. 치유의 손길은 모아 둔 회복량이다. */
export function usesOf(id: SkillId, level: number): number {
  const d = SKILLS[id];
  if (d.form.kind === "heal" && d.form.pool) return 5 * level;
  return typeof d.cost === "number" ? d.cost : -1;
}

export class Cast {
  constructor(private world: World, private fight: Fight) {}

  private say(e: SimEvent): void {
    this.world.events.push(e);
  }

  private refuse(p: Ent, why: Extract<SimEvent, { kind: "refuse" }>["why"]): void {
    this.say({ kind: "refuse", tick: this.world.tick, by: p.id, why });
  }

  /** 가진 기술과 그 남은 횟수, 다시 쓸 때까지 남은 틱. */
  arts(p: Ent): { id: SkillId; wait: number; left: number }[] {
    const ids = p.sheet.bonus ? [...p.sheet.skills, p.sheet.bonus] : p.sheet.skills;
    return ids.map((id) => ({
      id,
      wait: Math.max(0, (p.ready[id] ?? 0) - this.world.tick, id === p.sheet.bonus ? p.bonus : 0),
      left: id === "surge" ? (p.surgeReady ? 1 : 0) : (p.uses[id] ?? usesOf(id, p.level)),
    }));
  }

  /** 쉬고 나면 되찾는 것. 워락은 슬롯을 모두, 다른 이들은 절반을 되찾는다. */
  recover(p: Ent, all = false): void {
    const s = p.sheet;
    p.uses = {};
    p.ki = s.ki;
    p.slots = all || p.hero?.cls === "warlock" ? s.slots : Math.min(s.slots, p.slots + Math.ceil(s.slots / 2));
    p.endure = true;
  }

  /** 쉬어서 되찾을 것이 있는가. */
  spent(p: Ent): boolean {
    return p.slots < p.sheet.slots || p.ki < p.sheet.ki || Object.keys(p.uses).length > 0 || (p.hero?.race === "halforc" && !p.endure);
  }

  // ---- 시작

  use(p: Ent, id: SkillId | null | undefined): void {
    if (!id || p.hp <= 0 || p.roll > 0 || p.prone > 0 || !p.grounded || p.task || p.hold || p.fly > 0 || p.lifted) return;
    if (id === "surge") return this.fight.surge(p);
    const d = SKILLS[id], bonus = id === p.sheet.bonus, w = this.world, left = p.uses[id] ?? usesOf(id, p.level);
    if ((p.ready[id] ?? 0) > w.tick || (bonus && p.bonus > 0)) return this.refuse(p, "wait");
    if (d.cost === "slot" && p.slots <= 0) return this.refuse(p, "slot");
    if (d.cost === "ki" && p.ki <= 0) return this.refuse(p, "ki");
    if (left === 0) return this.refuse(p, "uses");
    // 휘두르던 것은 닿기 전이면 마저 휘두른다
    if (p.swing && p.swing.t < 14 && !bonus) return;
    const f = d.form;
    let ax = p.input.ax ?? p.x - Math.sin(p.yaw) * 3, az = p.input.az ?? p.z - Math.cos(p.yaw) * 3, to: Ent | null = null;
    if ((f.kind === "burst" && f.one) || (f.kind === "buff" && f.foe)) {
      to = this.foeAt(p, ax, az, f.range ?? 8);
      if (!to) return this.refuse(p, "target");
    } else if (f.kind === "heal" || (f.kind === "buff" && !f.party)) {
      to = this.friendAt(p, ax, az, f.range ?? 0, f.kind === "heal") ?? p;
      if (f.kind === "heal" && to.hp >= to.maxHp) return this.refuse(p, "target");
    } else if (f.kind === "burst") {
      const l = Math.hypot(ax - p.x, az - p.z);
      if (l > f.range) (ax = p.x + ((ax - p.x) / l) * f.range), (az = p.z + ((az - p.z) / l) * f.range);
    } else if (f.kind === "dash") {
      // 가려던 쪽으로, 서 있으면 가리킨 쪽으로
      const { mx, mz } = p.input;
      if (Math.hypot(mx, mz) > 0.1) (ax = p.x + mx * 9), (az = p.z + mz * 9);
    }
    if (to) (ax = to.x), (az = to.z);
    this.fight.rouse(p);
    p.swing = null;
    if (d.cost === "slot") p.slots--;
    else if (d.cost === "ki") p.ki--;
    else if (left > 0 && !(f.kind === "heal" && f.pool)) p.uses = { ...p.uses, [id]: left - 1 };
    p.ready[id] = w.tick + d.cool;
    if (bonus) p.bonus = ROUND_TICKS;
    this.begin(p, "cast", ax, az, d.len, d.hit, id, to?.id ?? 0);
  }

  begin(p: Ent, kind: Task["kind"], ax: number, az: number, len: number, hit: number, id: SkillId | null = null, to = 0): void {
    p.task = { kind, id, t: 0, len, hit, ax, az, to };
    if (Math.hypot(ax - p.x, az - p.z) > 0.15) p.yaw = yawOf(ax - p.x, az - p.z);
  }

  /** 하던 것을 한 틱 나아간다. */
  advance(e: Ent): void {
    const k = e.task;
    if (!k) return;
    k.t++;
    const n = k.id && SKILLS[k.id].form.kind === "strike" ? (SKILLS[k.id].form as { n: number }).n : 1;
    if (k.t >= k.hit && k.t < k.hit + n * 5 && (k.t - k.hit) % 5 === 0) {
      if (k.kind === "shove") this.shove(e, k.ax, k.az);
      else if (k.kind === "throw") this.world.things.toss(e, k.ax, k.az);
      else if (k.kind === "aid") this.fight.raise(e, k.to);
      else this.effect(e, k, (k.t - k.hit) / 5);
    }
    if (e.task === k && k.t >= k.len) e.task = null;
  }

  // ---- 겨누기

  private foeAt(p: Ent, x: number, z: number, range: number): Ent | null {
    let best: Ent | null = null, near = 1.8;
    for (const e of this.world.ents.values()) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (!this.fight.hostile(p, e) || e.hp <= 0 || (e.mind && !p.mind && !e.seenBy.includes(p.id)) || gap(e, p) > range || d > near || !this.fight.sees(p, e)) continue;
      (best = e), (near = d);
    }
    return best;
  }

  private friendAt(p: Ent, x: number, z: number, range: number, hurt: boolean): Ent | null {
    let best: Ent | null = null, near = 1.4;
    for (const e of this.world.ents.values()) {
      const d = Math.hypot(e.x - x, e.z - z);
      if (!e.mind !== !p.mind || (p.mind && e.mind!.group !== p.mind.group) || e.npc || e === p || (p.mind && e.hp <= 0) || e.saves[1] >= 3 || gap(e, p) > range || d > near || (hurt ? e.hp >= e.maxHp : e.hp <= 0)) continue;
      (best = e), (near = d);
    }
    return best;
  }

  // ---- 효과

  private effect(p: Ent, k: Task, nth: number): void {
    const w = this.world, f = this.fight, id = k.id!, d: SkillDef = SKILLS[id], form = d.form, to = k.to ? w.ents.get(k.to) : undefined, m = p.sheet.magic;
    if (to) (k.ax = to.x), (k.az = to.z);
    const l = Math.hypot(k.ax - p.x, k.az - p.z), dx = l > 0.05 ? (k.ax - p.x) / l : -Math.sin(p.yaw), dz = l > 0.05 ? (k.az - p.z) / l : -Math.cos(p.yaw);
    if (nth === 0) this.say({ kind: "art", tick: w.tick, by: p.id, id, x: p.x, y: p.y, z: p.z, ax: k.ax, ay: w.floor(k.ax, k.az), az: k.az, yaw: p.yaw });
    switch (form.kind) {
      case "bolt": {
        const type = form.look === "chaos" ? FLAMES[f.dice.d(FLAMES.length) - 1] : form.type, weapon = form.type === "물리" && form.look !== "frost";
        for (let i = 0; i < form.n; i++) {
          const turn = (i - (form.n - 1) / 2) * 0.35, c = Math.cos(turn), s = Math.sin(turn);
          f.bolt(p, dx * c - dz * s, dx * s + dz * c, {
            look: form.look, speed: form.speed ?? 11, hit: weapon ? p.sheet.mods.dex + 2 : m.hit, dice: form.dice, mod: form.plus === "mod" ? (weapon ? p.sheet.mods.dex : m.mod) : (form.plus ?? 0), type,
            sure: !!form.sure, id, buff: form.buff, burst: form.burst, dc: m.dc, push: 0.4,
          });
        }
        return;
      }
      case "burst": {
        const x = k.ax, z = k.az;
        if (form.one) {
          if (!to || to.hp <= 0) return;
          const s = this.save(to, form.save, m.dc);
          if (form.dice) this.fight.harm(p, to, s.ok ? (form.none ? 0 : Math.floor(f.dice.roll(...form.dice) / 2)) : f.dice.roll(...form.dice), form.type, { ...s, dc: m.dc, dx, dz, push: s.ok ? 0 : form.pull ? -form.pull : (form.push ?? 0) });
          if (!s.ok && form.buff && to.hp > 0) this.put(p, to, ...form.buff);
          return void w.ground.touch(form.type, x, z, form.r, p.id);
        }
        if (form.patch) w.ground.add(form.patch.kind, x, z, form.r, form.patch.left, p.id);
        const hit = f.blast(p.id, x, z, form.r, form.dice, form.type, { save: form.save, dc: m.dc, push: form.push, spare: 0 });
        for (const [t, ok] of hit) if (!ok && t.hp > 0) form.buff ? this.put(p, t, ...form.buff, d.focus ? id : null) : form.patch?.kind === "oil" && this.topple(t);
        return;
      }
      case "cone":
        return void f.blast(p.id, p.x, p.z, form.r, form.dice, form.type, { save: form.save, dc: m.dc, push: form.push, spare: p.id, cone: { dx, dz, arc: form.arc } });
      case "ring": {
        const hit = f.blast(p.id, p.x, p.z, form.r, form.dice, form.type, { save: form.save, dc: m.dc, push: form.push, spare: p.id });
        for (const [t, ok] of hit) if (form.buff && !ok && t.hp > 0 && f.hostile(p, t)) this.put(p, t, ...form.buff);
        if (id === "smoke") this.put(p, p, "sneak", 120);
        return;
      }
      case "heal": {
        const t = to && to.hp < to.maxHp ? to : p, left = p.uses[id] ?? usesOf(id, p.level);
        const v = Math.min(t.maxHp - t.hp, form.pool ? left : f.dice.roll(...form.dice) + (form.plus === "level" ? p.level : m.mod));
        if (form.pool) p.uses = { ...p.uses, [id]: left - v };
        if (t.hp <= 0 && v > 0) (t.saves = [0, 0]), (t.die = 0), (t.mercy = 60);
        t.hp += v;
        return this.say({ kind: "heal", tick: w.tick, by: t.id, dmg: v, x: t.x, y: t.y, z: t.z });
      }
      case "buff": {
        const on = form.party ? f.mates(p).filter((e) => e.hp > 0 && gap(e, p) < 9) : to ? [to] : [p];
        if (d.focus) this.drop(p);
        for (const t of on) this.put(p, t, form.buff, form.ticks, d.focus ? id : null);
        return;
      }
      case "dash": {
        if (form.buff) this.put(p, p, ...form.buff);
        if (!form.blink) return w.fling(p, dx * form.dist, dz * form.dist, 7, false);
        for (let far = form.dist; far > 0.5; far -= 0.25) {
          const x = p.x + dx * far, z = p.z + dz * far, y = w.floor(x, z);
          if (y - p.y > 3 || !w.clear(x, z, y)) continue;
          w.teleport(p.id, x, z);
          p.mercy = 10;
          return;
        }
        return;
      }
      case "strike": {
        w.events.push({ kind: "swing", tick: w.tick, by: p.id, blow: nth % 2, x: p.x, y: p.y, z: p.z, yaw: p.yaw });
        p.kx += dx * 0.07;
        p.kz += dz * 0.07;
        f.sweep(p, dx, dz, { arc: form.wide ?? 1.15, all: !!form.wide, extra: form.extra, push: form.push, blow: form.push && form.push > 0.5 ? 2 : nth % 2 });
        return;
      }
    }
  }

  // ---- 몸에 걸리는 효과

  has(e: Ent, id: BuffId): boolean {
    return e.buffs.has(id);
  }

  /** 효과를 건다. focus면 시전자가 집중을 놓을 때 함께 풀린다. */
  put(by: Ent, t: Ent, id: BuffId, ticks: number, focus: SkillId | null = null): void {
    // 우두머리는 오래 붙들리지 않는다
    if (isBig(t.kind) && (id === "held" || id === "daze")) ticks = Math.ceil(ticks / 2);
    t.buffs.set(id, { left: ticks, by: by.id });
    if (id === "held" || id === "daze") (t.swing = null), (t.aim = null);
    if (focus) {
      if (by.focus && by.focus.id !== focus) this.drop(by);
      (by.focus ??= { id: focus, buff: id, on: [] }).on.push(t.id);
    }
    if (t.mind && by !== t) this.fight.drawIn(t.mind.group, by);
    this.say({ kind: "buff", tick: this.world.tick, by: by.id, to: t.id, id, x: t.x, y: t.y, z: t.z });
  }

  /** 집중을 놓는다. */
  drop(p: Ent): void {
    const f = p.focus;
    p.focus = null;
    if (f) for (const id of f.on) if (this.world.ents.get(id)?.buffs.get(f.buff)?.by === p.id) this.world.ents.get(id)!.buffs.delete(f.buff);
  }

  /** 맞았다. 건강 내성으로 집중을 지킨다. */
  shaken(p: Ent, dmg: number): void {
    if (!p.focus) return;
    const s = this.save(p, "con", Math.max(10, Math.floor(dmg / 2)));
    if (s.ok) return;
    this.drop(p);
    this.say({ kind: "broke", tick: this.world.tick, by: p.id, die: s.die, bonus: s.bonus });
  }

  tick(e: Ent): void {
    for (const [id, b] of e.buffs) if (--b.left <= 0) e.buffs.delete(id);
    if (e.focus && !e.focus.on.some((id) => this.world.ents.get(id)?.buffs.has(e.focus!.buff))) e.focus = null;
  }

  /** 공격과 내성에 더해지는 주사위. */
  aid(e: Ent): number {
    return (e.buffs.has("bless") ? this.fight.dice.d(4) : 0) + (e.buffs.has("inspire") ? this.fight.dice.d(6) : 0);
  }

  save(t: Ent, by: Abil, dc: number): { die: number; bonus: number; ok: boolean } {
    const adv = by === "dex" && t.hero?.cls === "barbarian" && t.level >= 2 ? 1 : 0, die = this.fight.d20(t, adv), bonus = t.sheet.saves[by] + this.aid(t);
    return { die, bonus, ok: die + bonus >= dc };
  }

  // ---- 밀기와 던지기

  startShove(p: Ent): void {
    if (p.hp <= 0 || p.roll > 0 || p.prone > 0 || !p.grounded || p.task || p.hold) return;
    if (p.bonus > 0) return this.refuse(p, "wait");
    if (p.swing && p.swing.t < 10) return;
    this.fight.rouse(p);
    p.swing = null;
    this.begin(p, "shove", p.input.ax ?? p.x - Math.sin(p.yaw), p.input.az ?? p.z - Math.cos(p.yaw), SHOVE.len, SHOVE.hit);
  }

  startThrow(p: Ent): void {
    if (p.roll > 0 || p.prone > 0 || p.task || !p.hold) return;
    this.fight.rouse(p);
    this.begin(p, "throw", p.input.ax ?? p.x - Math.sin(p.yaw) * 4, p.input.az ?? p.z - Math.cos(p.yaw) * 4, THROW.len, THROW.hit);
  }

  private shove(p: Ent, ax: number, az: number): void {
    const w = this.world, f = this.fight, { body: best, thing, fx, fz } = shoveWhom(p, ax, az, [...w.ents.values()].filter((e) => e !== p && !e.lifted && e.hp > 0), [...w.things.all.values()].filter((t) => t.state === "rest"), w.things.wild(p.x, p.z, SHOVE.reach));
    const at = { x: p.x + fx * 0.8, y: p.y + 0.5, z: p.z + fz * 0.8 };
    if (thing) {
      if (needPush(p.hero, p.buffs.has("rage"), massOf(thing))) return this.say({ kind: "refuse", tick: w.tick, by: p.id, why: "heavy" });
      const t = "state" in thing ? thing : w.things.pluck(thing.id);
      if (!t) return;
      p.bonus = ROUND_TICKS / 6;
      this.say({ kind: "shove", tick: w.tick, by: p.id, to: 0, die: 0, bonus: 0, dc: 0, ok: true, ...at });
      return w.things.push(t, fx, fz, SHOVE.slide, p.id);
    }
    if (!best) return this.say({ kind: "shove", tick: w.tick, by: p.id, to: 0, die: 0, bonus: 0, dc: 0, ok: false, ...at });
    const t = best, pal = !t.mind && !t.npc, folk = !!t.npc && !t.mind;
    p.bonus = pal ? ROUND_TICKS / 6 : ROUND_TICKS;
    w.manners.nudge(t, p, "shove");
    if (t.who && PEOPLE[t.who].stuck) return this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die: 0, bonus: 0, dc: 0, ok: false, x: t.x, y: t.y + 0.55, z: t.z });
    if (t.npc) t.resting = 0;
    if (pal) {
      // 일행은 버티지 않고 밀려 준다
      this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die: 0, bonus: 0, dc: 0, ok: true, x: t.x, y: t.y + 0.55, z: t.z });
      return this.send(t, fx, fz, SHOVE.dist, true, p.id);
    }
    const unaware = folk || !!t.mind && (t.mind.group.state !== "fight" || t.stunned);
    if (t.mind?.hidden) f.reveal(t, p);
    const die = f.d20(p, unaware ? 1 : 0), bonus = p.sheet.brawn + this.aid(p), dc = 10 + Math.max(t.sheet.mods.str, t.sheet.mods.dex) + (isBig(t.kind) ? SHOVE.brace : 0), ok = die + bonus >= dc && t.fly <= 0;
    if (t.mind) f.drawIn(t.mind.group, p);
    this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die, bonus, dc, ok, x: t.x, y: t.y + 0.55, z: t.z });
    p.stop = 2;
    this.send(t, fx, fz, ok ? SHOVE.dist : SHOVE.fail, ok, p.id);
  }

  /** 상대를 dist만큼 밀어 보낸다. high면 발이 떠서 턱 너머로도 간다. */
  send(t: Ent, dx: number, dz: number, dist: number, high: boolean, by = 0): void {
    if ((isBig(t.kind) && t.fly > 0) || t.lifted) return;
    dist *= heft(this.fight.weigh(t));
    if (dist < 0.6 || !high) return void ((t.kx += dx * dist * 0.3), (t.kz += dz * dist * 0.3));
    this.fight.rouse(t);
    (t.swing = null), (t.aim = null), (t.task = null), (t.roll = 0);
    if (t.mind) (t.hurt = SHOVE.daze), (t.mind.wait = Math.max(t.mind.wait, 20));
    this.world.fling(t, dx * dist, dz * dist, SHOVE.air, true);
    t.tossed = by || -1;
  }

  /** 넘어뜨린다. */
  topple(t: Ent): void {
    (t.swing = null), (t.aim = null), (t.task = null);
    t.prone = TRIP.ticks;
    if (!t.mind) t.mercy = TRIP.ticks;
  }

  /** 겨눈 자리의 높이. */
  height(x: number, z: number): number {
    return heightAt(this.world.map, x, z);
  }
}

/** 날아가는 것 하나를 만드는 값. */
export interface Bolt {
  look: ShotLook;
  speed: number;
  hit: number;
  dice: [number, number];
  mod: number;
  type: DmgType;
  sure: boolean;
  id: SkillId | null;
  buff?: [BuffId, number];
  burst?: { r: number; dice: [number, number]; type: DmgType; save: Abil };
  dc: number;
  push: number;
}
