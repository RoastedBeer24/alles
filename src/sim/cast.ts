// 기술과 주문, 몸에 걸리는 효과 (docs/design.md 8장). 기술마다의 숫자는 classes.ts에 있고, 여기서는 모양(form)대로 벌인다.

import { PEOPLE } from "../story/cast";
import { needPush, needShove, shoveFar, shoveWhom } from "./aim";
import { type BuffId, costOf, type DmgType, type Form, formOf, SKILLS, type ShotLook, type SkillDef, type SkillId } from "./classes";
import type { Abil } from "./hero";
import { profOf } from "./items";
import { heightAt } from "./map";
import { heft, isBig, massOf, ROUND_TICKS, SHOVE, shoveOf, liftOf, STATS, THROW, TRIP } from "./rules";
import { DT, type PatchState, type SimEvent } from "./types";
import { type Fight, mighty } from "./fight";
import { yawOf, type Ent, type World } from "./world";

/** 시간이 걸리는 행동: 시전, 밀기, 던지기. */
export interface Task {
  kind: "cast" | "shove" | "throw" | "aid" | "search" | "pick" | "pry" | "pocket" | "knack" | "finish";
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
  /** 보호막이 받아 줄 남은 피해. */
  n?: number;
  /** 다치면 풀린다 (최면). */
  frail?: boolean;
}
/** 한동안 자리를 지키는 주문 (달빛, 수호령). */
interface Zone {
  id: number;
  by: number;
  skill: SkillId;
  form: Extract<Form, { kind: "zone" }>;
  x: number;
  z: number;
  left: number;
  /** 시전자를 따라다닌다. */
  on: boolean;
}
/** 유지하고 있는 집중 주문. zone이면 자리를 지키는 주문이다. */
export interface Focus {
  id: SkillId;
  zone?: boolean;
  buff: BuffId;
  on: number[];
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const FLAMES: DmgType[] = ["불", "냉기", "번개", "독", "산성", "역장", "정신", "천둥"];

/** 기술마다 휴식 사이에 쓸 수 있는 횟수. 세지 않는 것은 -1. 치유의 손길은 모아 둔 회복량이다. */
export function usesOf(id: SkillId, level: number, more = 0): number {
  const d = SKILLS[id];
  if (d.form.kind === "heal" && d.form.pool) return 5 * level;
  if (id === "rage") return 2 + [3, 6, 12].filter((l) => level >= l).length + more;
  return typeof d.cost === "number" ? d.cost + more : -1;
}

/** 두 자리에서 이만큼 안이면 곁이다 (오라, 나누는 보호막). */
const BESIDE = 4;
/** 자리를 지키는 주문의 번호는 바닥 효과와 겹치지 않게 여기서부터 센다. */
const ZONE_ID = 100000;

export class Cast {
  zones: Zone[] = [];
  private nextZone = ZONE_ID;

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
      left: id === "surge" ? (p.surgeReady ? 1 : 0) : this.left(p, id),
    }));
  }

  /** 휴식 사이에 더 쓸 수 있는 횟수. 세지 않으면 -1. */
  private left(p: Ent, id: SkillId): number {
    return p.uses[id] ?? usesOf(id, p.level, p.sheet.perks.uses);
  }

  /** 쉬고 나면 되찾는 것. 워락은 슬롯을 모두, 다른 이들은 절반을 되찾는다. */
  recover(p: Ent, all = false): void {
    const s = p.sheet;
    p.uses = {};
    p.ki = s.ki;
    p.slots = all || p.hero?.cls === "warlock" || s.perks.renew ? s.slots : Math.min(s.slots, p.slots + Math.ceil(s.slots / 2));
    p.endure = p.stand = true;
  }

  /** 쉬어서 되찾을 것이 있는가. */
  spent(p: Ent): boolean {
    return p.slots < p.sheet.slots || p.ki < p.sheet.ki || Object.keys(p.uses).length > 0 || (p.hero?.race === "halforc" && !p.endure) || (!!p.sheet.perks.last && !p.stand);
  }

  // ---- 시작

  use(p: Ent, id: SkillId | null | undefined): void {
    if (!id || p.hp <= 0 || p.roll > 0 || p.prone > 0 || !p.grounded || p.task || p.hold || p.fly > 0 || p.lifted) return;
    if (p.buffs.has("daze")) return this.refuse(p, "wait");
    if (id === "surge") return this.fight.surge(p);
    const d = SKILLS[id], bonus = id === p.sheet.bonus, w = this.world, left = this.left(p, id), n = costOf(id);
    if ((p.ready[id] ?? 0) > w.tick || (bonus && p.bonus > 0)) return this.refuse(p, "wait");
    if (d.cost === "slot" && p.slots < n) return this.refuse(p, "slot");
    if (d.cost === "ki" && p.ki < n) return this.refuse(p, "ki");
    if (left === 0) return this.refuse(p, "uses");
    // 휘두르던 것은 닿기 전이면 마저 휘두른다
    if (p.swing && p.swing.t < 14 && !bonus) return;
    const f = formOf(id, p.level);
    // 묶인 몸으로는 미끄러져 나가지 못한다. 사라졌다 나타나는 것은 된다
    if (f.kind === "dash" && !f.blink && p.buffs.has("held")) return this.refuse(p, "wait");
    let ax = p.input.ax ?? p.x - Math.sin(p.yaw) * 3, az = p.input.az ?? p.z - Math.cos(p.yaw) * 3, to: Ent | null = null;
    if ((f.kind === "burst" && f.one) || (f.kind === "buff" && f.foe)) {
      to = this.foeAt(p, ax, az, f.range ?? 8);
      if (!to) return this.refuse(p, "target");
    } else if (f.kind === "heal" && f.party) {
      if (!this.fight.mates(p).some((q) => q.hp < q.maxHp && q.saves[1] < 3 && gap(q, p) <= f.range)) return this.refuse(p, "target");
    } else if (f.kind === "heal" || (f.kind === "buff" && !f.party)) {
      to = this.friendAt(p, ax, az, f.range ?? 0, f.kind === "heal") ?? p;
      if (f.kind === "heal" && to.hp >= to.maxHp) return this.refuse(p, "target");
    } else if (f.kind === "burst" || (f.kind === "zone" && f.range)) {
      const l = Math.hypot(ax - p.x, az - p.z);
      if (l > f.range!) (ax = p.x + ((ax - p.x) / l) * f.range!), (az = p.z + ((az - p.z) / l) * f.range!);
      [ax, az] = this.fight.senses.upTo(p, ax, az);
    } else if (f.kind === "dash") {
      // 가려던 쪽으로, 서 있으면 가리킨 쪽으로
      const { mx, mz } = p.input;
      if (Math.hypot(mx, mz) > 0.1) (ax = p.x + mx * 9), (az = p.z + mz * 9);
    }
    if (to) (ax = to.x), (az = to.z);
    this.fight.rouse(p);
    p.swing = null;
    if (d.cost === "slot") (p.slots -= n), this.warded(p, n);
    else if (d.cost === "ki") p.ki -= n;
    else if (left > 0 && !(f.kind === "heal" && f.pool)) p.uses = { ...p.uses, [id]: left - 1 };
    p.ready[id] = w.tick + Math.round(d.cool * (1 - Math.min(0.5, p.sheet.perks.quick)));
    if (bonus) p.bonus = ROUND_TICKS;
    this.begin(p, "cast", ax, az, d.len, d.hit, id, to?.id ?? 0);
  }

  /** 주문 슬롯을 쓴 힘이 보호막으로 남는다 (방호학파). 전투 마법은 다음 칼끝을 이끈다 (용맹 학회). */
  private warded(p: Ent, n: number): void {
    const k = p.sheet.perks, v = 2 * n + p.level;
    if (k.battle) this.put(p, p, "sneak", 90);
    if (!k.ward) return;
    this.shell(p, p, v);
    if (k.wardMates) for (const q of this.fight.mates(p)) if (q !== p && q.hp > 0 && gap(q, p) < BESIDE) this.shell(p, q, Math.ceil(v / 2));
  }

  /** 피해를 대신 받는 보호막. 겹치지 않고 큰 쪽이 남는다. */
  shell(by: Ent, t: Ent, n: number): void {
    if ((t.buffs.get("ward")?.n ?? 0) >= n) return;
    this.put(by, t, "ward", 30 * 30);
    t.buffs.get("ward")!.n = n;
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
    const n = k.id && SKILLS[k.id].form.kind === "strike" ? (formOf(k.id, e.level) as { n: number }).n : 1;
    if (k.t >= k.hit && k.t < k.hit + n * 5 && (k.t - k.hit) % 5 === 0) {
      if (k.kind === "shove") this.shove(e, k.ax, k.az);
      else if (k.kind === "throw") this.world.things.toss(e, k.ax, k.az);
      else if (k.kind === "aid") this.fight.raise(e, k.to);
      else if (k.kind === "knack") this.world.knack.done(e, k.ax, k.az);
      else if (k.kind === "finish") this.world.mercy.finished(e, k.to);
      else if (k.kind !== "cast") this.world.theft.done(e, k.kind, k.to);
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
      if (!e.mind !== !p.mind || (p.mind && e.mind!.group !== p.mind.group) || e.npc || e === p || (p.mind && e.hp <= 0) || e.saves[1] >= 3 || gap(e, p) > range || d > near || (hurt ? e.hp >= e.maxHp : e.hp <= 0) || !this.fight.touches(p, e)) continue;
      (best = e), (near = d);
    }
    return best;
  }

  // ---- 효과

  private effect(p: Ent, k: Task, nth: number): void {
    const w = this.world, f = this.fight, id = k.id!, d: SkillDef = SKILLS[id], form = formOf(id, p.level), to = k.to ? w.ents.get(k.to) : undefined, m = p.sheet.magic, perk = p.sheet.perks;
    // 원소 숙련과 강화된 방출: 주문이 주는 피해에 더한다
    const more = perk.spell + (perk.power && d.cost === "slot" ? Math.max(0, m.mod) : 0), plus = "type" in form && form.type !== "물리" && form.kind !== "zone" ? more : 0, burst = { dc: m.dc, plus, sculpt: !!perk.sculpt };
    if (to) (k.ax = to.x), (k.az = to.z);
    const l = Math.hypot(k.ax - p.x, k.az - p.z), dx = l > 0.05 ? (k.ax - p.x) / l : -Math.sin(p.yaw), dz = l > 0.05 ? (k.az - p.z) / l : -Math.cos(p.yaw);
    if (nth === 0) this.say({ kind: "art", tick: w.tick, by: p.id, id, x: p.x, y: p.y, z: p.z, ax: k.ax, ay: w.floor(k.ax, k.az), az: k.az, yaw: p.yaw });
    switch (form.kind) {
      case "bolt": {
        const type = form.look === "chaos" ? FLAMES[f.dice.d(FLAMES.length) - 1] : form.type, weapon = form.type === "물리" && form.look !== "frost";
        for (let i = 0; i < form.n; i++) {
          const turn = (i - (form.n - 1) / 2) * 0.35, c = Math.cos(turn), s = Math.sin(turn);
          f.bolt(p, dx * c - dz * s, dx * s + dz * c, {
            look: form.look, speed: form.speed ?? 11, hit: weapon ? p.sheet.mods.dex + profOf(p.level) : m.hit, dice: form.dice, mod: (form.plus === "mod" ? (weapon ? p.sheet.mods.dex : m.mod) : (form.plus ?? 0)) + (i ? 0 : plus), type,
            sure: !!form.sure, id, buff: form.buff, burst: form.burst && { ...form.burst, plus: form.burst.type === "물리" ? 0 : more, sculpt: !!perk.sculpt }, dc: m.dc, push: 0.4,
          });
        }
        return;
      }
      case "burst": {
        const x = k.ax, z = k.az;
        if (form.one) {
          if (!to || to.hp <= 0) return;
          const s = this.save(to, form.save, m.dc);
          if (form.dice) this.fight.harm(p, to, s.ok ? (form.none ? 0 : Math.floor((f.dice.roll(...form.dice) + plus) / 2)) : f.dice.roll(...form.dice) + plus, form.type, { ...s, dc: m.dc, dx, dz, push: s.ok ? 0 : form.pull ? -form.pull : (form.push ?? 0) });
          if (!s.ok && form.buff && to.hp > 0) this.put(p, to, ...form.buff, d.focus ? id : null);
          return void w.ground.touch(form.type, x, z, form.r, p.id);
        }
        if (form.patch) w.ground.add(form.patch.kind, x, z, form.r, form.patch.left, p.id);
        const hit = f.blast(p.id, x, z, form.r, form.dice, form.type, { save: form.save, ...burst, push: form.push, spare: 0 });
        for (const [t, ok] of hit) if (!ok && t.hp > 0) form.buff ? this.put(p, t, ...form.buff, d.focus ? id : null, id === "pattern") : form.patch?.kind === "oil" && this.topple(t);
        return;
      }
      case "cone":
        return void f.blast(p.id, p.x, p.z, form.r, form.dice, form.type, { save: form.save, ...burst, push: form.push, spare: p.id, cone: { dx, dz, arc: form.arc } });
      case "line": {
        const hit = f.blast(p.id, p.x, p.z, form.r, form.dice, form.type, { save: form.save, ...burst, push: form.push, spare: p.id, line: { dx, dz, w: form.w } });
        for (const [t, ok] of hit) if (form.buff && !ok && t.hp > 0 && f.hostile(p, t)) this.put(p, t, ...form.buff);
        return;
      }
      case "zone": {
        this.zones = this.zones.filter((q) => q.by !== p.id || q.skill !== id);
        if (d.focus) this.drop(p), (p.focus = { id, buff: "slow", on: [], zone: true });
        this.zones.push({ id: this.nextZone++, by: p.id, skill: id, form, x: form.range ? k.ax : p.x, z: form.range ? k.az : p.z, left: form.ticks, on: !form.range });
        return;
      }
      case "ring": {
        // 신의 빛과 겁주는 소리는 편을 가린다
        const hit = f.blast(p.id, p.x, p.z, form.r, form.dice, form.type, { save: form.save, ...burst, sculpt: burst.sculpt || form.buff?.[0] === "fear", push: form.push, spare: p.id });
        for (const [t, ok] of hit) if (form.buff && !ok && t.hp > 0 && f.hostile(p, t)) this.put(p, t, ...form.buff);
        if (id === "smoke") this.put(p, p, "sneak", 120);
        return;
      }
      case "heal": {
        const list = form.party ? f.mates(p).filter((q) => q.hp < q.maxHp && q.saves[1] < 3 && gap(q, p) <= form.range) : [to && to.hp < to.maxHp ? to : p];
        const give = (t: Ent, n: number) => {
          const v = Math.min(t.maxHp - t.hp, n);
          if (v <= 0) return 0;
          if (t.hp <= 0) (t.saves = [0, 0]), (t.die = 0), (t.mercy = 60);
          t.hp += v;
          this.say({ kind: "heal", tick: w.tick, by: t.id, dmg: v, x: t.x, y: t.y, z: t.z });
          return v;
        };
        let other = false;
        for (const t of list) {
          const left = this.left(p, id), rolled = perk.fullHeal ? form.dice[0] * form.dice[1] : f.dice.roll(...form.dice);
          const v = give(t, form.pool ? left + perk.heal : rolled + (form.plus === "level" ? p.level : form.plus === "level3" ? 3 * p.level : m.mod) + perk.heal);
          // 솜씨가 더해 준 만큼은 손에 남은 힘에서 빠지지 않는다. 그래도 한 번에 1은 쓴다
          if (form.pool && v > 0) p.uses = { ...p.uses, [id]: left - Math.max(1, v - perk.heal) };
          other ||= t !== p && v > 0;
        }
        if (other && perk.kindred) give(p, 2 + p.level);
        return;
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
        f.sweep(p, dx, dz, { arc: form.wide ?? 1.15, all: !!form.wide, extra: form.extra, push: id === "flurry" && perk.tumble && nth === form.n - 1 ? 1.6 : form.push, topple: form.trip || (id === "flurry" && !!perk.tumble && nth === form.n - 1), buff: form.buff, blow: form.push && form.push > 0.5 ? 2 : nth % 2 });
        return;
      }
    }
  }

  // ---- 몸에 걸리는 효과

  has(e: Ent, id: BuffId): boolean {
    return e.buffs.has(id);
  }

  /** 효과를 건다. focus면 시전자가 집중을 놓을 때 함께 풀린다. */
  put(by: Ent, t: Ent, id: BuffId, ticks: number, focus: SkillId | null = null, frail = false): void {
    const k = t.sheet.perks;
    // 죽은 것과 거대한 것은 겁을 모른다
    if (id === "fear" && t.mind && !t.hero && STATS[t.kind].steady) return;
    if (by !== t && (id === "fear" || id === "daze") && (k.calm || (k.bold && t.buffs.has("rage")))) return;
    // 숲길에 익은 발은 덩굴에 묶이지 않는다
    if (id === "held" && k.sure && (focus === "ensnare" || focus === "entangle")) return;
    // 우두머리는 오래 붙들리지 않는다
    if (isBig(t.kind) && (id === "held" || id === "daze" || id === "fear")) ticks = Math.ceil(ticks / 2);
    t.buffs.set(id, { left: ticks, by: by.id, ...(frail ? { frail } : {}) });
    if (id === "fear" && t.mind && by !== t) this.fight.dread(t, ticks);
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
    if (f?.zone) this.zones = this.zones.filter((q) => q.by !== p.id || q.skill !== f.id);
    if (f) for (const id of f.on) if (this.world.ents.get(id)?.buffs.get(f.buff)?.by === p.id) this.world.ents.get(id)!.buffs.delete(f.buff);
  }

  /** 맞았다. 건강 내성으로 집중을 지킨다. */
  shaken(p: Ent, dmg: number): void {
    if (!p.focus) return;
    const s = this.save(p, "con", Math.max(10, Math.floor(dmg / 2)), p.sheet.perks.focus);
    if (s.ok) return;
    this.drop(p);
    this.say({ kind: "broke", tick: this.world.tick, by: p.id, die: s.die, bonus: s.bonus });
  }

  tick(e: Ent): void {
    for (const [id, b] of e.buffs) if (--b.left <= 0) e.buffs.delete(id);
    if (e.sheet.perks.spores && e.hp > 0 && (this.world.tick + e.id) % 60 === 0 && this.fight.inFight(e)) this.mist(e);
    if (e.focus?.zone) {
      if (!this.zones.some((q) => q.by === e.id && q.skill === e.focus!.id)) e.focus = null;
    } else if (e.focus && !e.focus.on.some((id) => this.world.ents.get(id)?.buffs.get(e.focus!.buff)?.by === e.id)) e.focus = null;
  }

  /** 포자의 고리: 곁에 붙은 적이 시든다. */
  private mist(e: Ent): void {
    let any = false;
    for (const t of [...this.world.ents.values()]) {
      if (t.hp <= 0 || !this.fight.hostile(e, t) || gap(t, e) > 1.9 || Math.abs(t.y - e.y) > 1.2 || (t.mind && t.mind.group.state !== "fight")) continue;
      const s = this.save(t, "con", e.sheet.magic.dc), n = this.fight.dice.roll(e.sheet.perks.spores, 6);
      this.fight.harm(e, t, s.ok ? Math.floor(n / 2) : n, "독", { ...s, dc: e.sheet.magic.dc, dx: 0, dz: 0, push: 0, soft: true });
      any = true;
    }
    if (any) this.say({ kind: "puff", tick: this.world.tick, by: e.id, x: e.x, y: e.y, z: e.z });
  }

  /** 자리를 지키는 주문을 한 틱 돌린다. 적만 다친다. */
  turn(): void {
    if (!this.zones.length) return;
    const w = this.world, f = this.fight;
    for (const q of [...this.zones]) {
      const by = w.ents.get(q.by), form = q.form;
      if (!by || by.hp <= 0 || --q.left <= 0) {
        this.zones = this.zones.filter((o) => o !== q);
        continue;
      }
      if (q.on) (q.x = by.x), (q.z = by.z);
      // 놓은 뒤 반 초부터 센다
      if ((form.ticks - q.left) % form.every !== 15) continue;
      const y = w.floor(q.x, q.z), dc = by.sheet.magic.dc;
      for (const t of [...w.ents.values()]) {
        if (t.hp <= 0 || !f.hostile(by, t) || w.mercy.helpless(t) || gap(t, q) > form.r + 0.15 || Math.abs(t.y - y) > 1.4 || t.safe) continue;
        // 몸에 두른 것은 싸우고 있는 상대만 친다. 곁을 지났다고 약속이 깨지지 않는다
        if (q.on && t.mind && t.mind.group.state !== "fight") continue;
        const s = this.save(t, form.save, dc), n = f.dice.roll(...form.dice) + by.sheet.perks.spell;
        f.harm(by, t, s.ok ? Math.floor(n / 2) : n, form.type, { ...s, dc, dx: 0, dz: 0, push: 0, soft: true });
        if (!s.ok && form.buff && t.hp > 0) this.put(by, t, ...form.buff);
      }
    }
  }

  zoneStates(): PatchState[] {
    return this.zones.map((q) => ({ id: q.id, kind: q.form.look, x: q.x, y: this.world.floor(q.x, q.z), z: q.z, r: q.form.r, left: q.left * DT }));
  }

  /** 공격과 내성에 더해지는 주사위. */
  aid(e: Ent): number {
    return (e.buffs.has("bless") ? this.fight.dice.d(4) : 0) + (e.buffs.has("inspire") ? this.fight.dice.d(6) : 0);
  }

  save(t: Ent, by: Abil, dc: number, adv = 0): { die: number; bonus: number; ok: boolean } {
    if (by === "dex" && t.hero?.cls === "barbarian" && t.level >= 2) adv = 1;
    // 수호의 오라: 곁에 선 팔라딘의 매력 보정을 더한다
    let aura = 0;
    if (t.hero) for (const q of this.fight.mates(t)) if (q.sheet.perks.aura && q.hp > 0 && gap(q, t) < BESIDE) aura = Math.max(aura, q.sheet.mods.cha, 1);
    const die = this.fight.d20(t, adv), bonus = t.sheet.saves[by] + this.aid(t) + aura;
    return { die, bonus, ok: die + bonus >= dc };
  }

  // ---- 밀기와 던지기

  /** 휘두르거나 기다리는 끝이라 곧 쓸 수 있게 될 기술인가. 많이 남았으면 받아 두지 않고 곧바로 알린다. */
  engaged(p: Ent, a: { kind: string; n?: number }): boolean {
    const s = p.swing, w = this.world.tick, soon = (t: number) => t > 0 && t <= 8;
    if (a.kind === "shove") return (!!s && s.t < 10) || soon(p.bonus);
    const id = a.kind === "bonus" ? p.sheet.bonus : p.sheet.skills[a.n ?? 0];
    if (!id || id === "surge") return false;
    return (!!s && s.t < 14 && a.kind !== "bonus") || soon((p.ready[id] ?? 0) - w) || (a.kind === "bonus" && soon(p.bonus));
  }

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
    const lift = liftOf(p.hero?.abil.str ?? 10, mighty(p));
    const w = this.world, f = this.fight, { body: best, thing, fx, fz } = shoveWhom(p, ax, az, [...w.ents.values()].filter((e) => e !== p && !e.lifted && gap(e, p) <= SHOVE.reach && f.senses.open(p, e)), [...w.things.all.values()].filter((t) => t.state === "rest" && gap(t, p) <= SHOVE.reach && f.senses.open(p, t, t.id)), w.things.wild(p.x, p.z, SHOVE.reach));
    const at = { x: p.x + fx * 0.8, y: p.y + 0.5, z: p.z + fz * 0.8 };
    if (thing) {
      if (needPush(p.hero, mighty(p), massOf(thing))) return this.say({ kind: "refuse", tick: w.tick, by: p.id, why: "heavy" });
      const t = "state" in thing ? thing : w.things.pluck(thing.id);
      if (!t) return;
      p.bonus = ROUND_TICKS / 6;
      this.say({ kind: "shove", tick: w.tick, by: p.id, to: 0, die: 0, bonus: 0, dc: 0, ok: true, ...at });
      return w.things.press(t, fx, fz, SHOVE.slide * shoveOf(lift, massOf(t) * 2), p.id);
    }
    if (!best) return this.say({ kind: "shove", tick: w.tick, by: p.id, to: 0, die: 0, bonus: 0, dc: 0, ok: false, ...at });
    const t = best, pal = !t.mind && !t.npc, folk = !!t.npc && !t.mind, far = shoveFar(lift, t, f.weigh(t));
    if (needShove(p.hero, mighty(p), f.weigh(t))) return this.say({ kind: "refuse", tick: w.tick, by: p.id, why: "heavy" });
    if (t.hp <= 0) {
      // 늘어진 몸은 버티지 않는다
      p.bonus = ROUND_TICKS / 6;
      this.say({ kind: "shove", tick: w.tick, by: p.id, to: 0, die: 0, bonus: 0, dc: 0, ok: true, ...at });
      return this.send(t, fx, fz, far, true, p.id, true);
    }
    p.bonus = pal ? ROUND_TICKS / 6 : ROUND_TICKS;
    w.manners.nudge(t, p, "shove");
    if (t.who && PEOPLE[t.who].stuck) return this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die: 0, bonus: 0, dc: 0, ok: false, x: t.x, y: t.y + 0.55, z: t.z });
    if (t.npc) t.resting = 0;
    if (pal) {
      // 일행은 버티지 않고 밀려 준다
      this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die: 0, bonus: 0, dc: 0, ok: true, x: t.x, y: t.y + 0.55, z: t.z });
      return this.send(t, fx, fz, far, true, p.id, true);
    }
    const unaware = folk || !!t.mind && (t.mind.group.state !== "fight" || t.stunned);
    if (t.mind?.hidden) f.reveal(t, p);
    const die = f.d20(p, unaware ? 1 : 0), bonus = p.sheet.brawn + this.aid(p), dc = 10 + Math.max(t.sheet.mods.str, t.sheet.mods.dex) + (isBig(t.kind) ? SHOVE.brace : 0), limp = w.mercy.helpless(t), ok = (limp || die + bonus >= dc) && t.fly <= 0;
    if (t.mind && !limp) f.drawIn(t.mind.group, p);
    this.say({ kind: "shove", tick: w.tick, by: p.id, to: t.id, die, bonus, dc, ok, x: t.x, y: t.y + 0.55, z: t.z });
    p.stop = 2;
    this.send(t, fx, fz, ok ? far : Math.min(far, SHOVE.fail), ok, p.id, true);
  }

  /** 상대를 dist만큼 밀어 보낸다. high면 발이 떠서 턱 너머로도 간다. sure면 무게를 이미 셈한 거리다. */
  send(t: Ent, dx: number, dz: number, dist: number, high: boolean, by = 0, sure = false): void {
    if ((isBig(t.kind) && t.fly > 0) || t.lifted) return;
    if (!sure) dist *= heft(this.fight.weigh(t));
    t.asleep = false;
    if (dist < 0.6 || !high) return void ((t.kx += dx * dist * 0.3), (t.kz += dz * dist * 0.3));
    if (t.hp > 0) this.fight.rouse(t);
    (t.swing = null), (t.aim = null), (t.task = null), (t.roll = 0);
    if (t.mind) (t.hurt = SHOVE.daze), (t.mind.wait = Math.max(t.mind.wait, 20));
    // 땅에 닿은 뒤 미끄러지는 몫까지 합쳐 dist가 된다
    if (sure) dist /= 1.19;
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
  burst?: { r: number; dice: [number, number]; type: DmgType; save: Abil; plus: number; sculpt: boolean };
  dc: number;
  push: number;
}
