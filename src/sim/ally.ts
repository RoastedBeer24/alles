// 조종하지 않는 동료의 머리. 사람처럼 조작(input)과 행동을 넣을 뿐, 규칙은 조종하는 캐릭터와 똑같다.
// 어느 클래스든 맡을 수 있게, 기술은 이름이 아니라 모양(form)을 보고 고른다.

import { isPal } from "../story/deeds";
import { costOf, formOf, SKILLS, type SkillId } from "./classes";
import type { Fight, Group, Spot } from "./fight";
import type { Legs } from "./legs";
import type { Bot, Order } from "./party";
import { ALLY, isBig, STAMINA, STATS, TURN } from "./rules";
import { RUN_SPEED, turnTo, WALK_SPEED, yawOf, type Ent, type World } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 싸움에서 맡는 몫. front 앞에서 막고, heal 다친 사람 곁에 서고, far 떨어져서 쏘고, flank 상대의 뒤로 돈다. */
type Part = "front" | "heal" | "far" | "flank";
const partOf = (e: Ent): Part => {
  if (e.sheet.shot) return "far";
  const cls = e.hero!.cls;
  if (cls === "rogue" || cls === "monk") return "flank";
  if (cls === "fighter" || cls === "paladin" || cls === "barbarian") return "front";
  return e.sheet.skills.concat(e.sheet.bonus ?? []).some((q) => SKILLS[q].form.kind === "heal") ? "heal" : "front";
};
/** 이만큼 지나도록 아무도 보거나 듣지 못한 적은 마지막으로 본 자리만 안다 (틱). */
const FORGET = 60;

/** 누구와 함께, 어떤 지시를 받고 싸우는가. */
interface Side {
  lead: Ent;
  mates: Ent[];
  order: Order;
  mark: number;
  /** 주문 슬롯을 아낀다. */
  thrift: boolean;
  /** 범위 주문이 제 편도 다치게 한다. */
  harms: boolean;
}

export class Allies {
  constructor(private world: World, private fight: Fight, private legs: Legs) {}

  think(e: Ent): void {
    const b = e.bot!, w = this.world, L = w.party.lead(e);
    e.input = { mx: 0, mz: 0, run: false };
    e.eyes = false;
    if (b.rest > 0) b.rest--;
    if (b.think > 0) b.think--;
    if (e.hp <= 0 || e.lifted || e.stop > 0) return;
    // 일행이 보거나 들은 적만 안다. 놓쳤으면 마지막으로 본 자리를 살핀다
    const all = this.fight.foesOf(e), foes = all.filter((f) => !f.mind!.eyed || w.tick - f.mind!.eyed.tick < FORGET);
    if (all.length && w.map.camp) e.resting = 0;
    if (all.length && !foes.length && !e.hold && w.party.order !== "hold" && w.party.order !== "guard" && !b.stay && gap(e, L) < 8) return this.hunt(e, all.map((f) => f.mind!.eyed!));
    if (foes.length && !e.hold) return this.battle(e, b, { lead: L, mates: w.party.all(), order: w.party.order, mark: w.party.mark, thrift: w.party.thrift, harms: w.party.friendly }, foes);
    if (e.hold) w.things.putDown(e, true);
    // 싸움이 없으면 쓰러진 일행부터 일으킨다
    if (this.rescue(e, b, 99)) return;
    this.follow(e, b, L);
  }

  /** 우리와 싸우는 인물의 머리. 동료와 똑같이 싸우고, 아끼지 않는다. */
  duel(e: Ent, b: Bot, g: Group): void {
    if (b.rest > 0) b.rest--;
    if (b.think > 0) b.think--;
    if (e.lifted || e.stop > 0 || e.hurt > 0) return;
    const all = [...g.with].map((id) => this.world.ents.get(id)).filter((p): p is Ent => !!p && p.hp > 0 && !p.lifted), foes = all.filter((p) => this.fight.trace(g, p).live);
    if (!foes.length && all.length) return this.hunt(e, all.map((p) => this.fight.trace(g, p)));
    if (foes.length) this.battle(e, b, { lead: e, mates: g.foes, order: "free", mark: 0, thrift: false, harms: false }, foes);
  }

  // ---- 걷기

  /** 길을 찾아 걷는다. 갈 길이 없으면 false. */
  private walk(e: Ent, x: number, z: number, y: number, run: boolean, key: number): boolean {
    return !!this.legs.go(e, x, z, y, run, key, key);
  }

  /** 숨을 고르는 동안 상대를 똑바로 보며 far칸쯤 떨어져 옆으로 돈다. */
  private circle(e: Ent, b: Bot, t: Ent, far: number): void {
    const d = gap(e, t) || 1, dx = (t.x - e.x) / d, dz = (t.z - e.z) / d, out = Math.max(-0.9, Math.min(0.9, (far - d) * 2.4));
    e.eyes = true;
    if (!this.fight.slipped(t)) e.yaw = turnTo(e.yaw, yawOf(dx, dz), TURN.free);
    if (b.stay) return;
    const mx = -dx * out - dz * b.side, mz = -dz * out + dx * b.side, l = Math.hypot(mx, mz) || 1, to = this.legs.open(e, mx / l, mz / l, 0.4);
    if (!to) return void (b.side = -b.side);
    const go = this.legs.bend(e, to[0], to[1]);
    this.head(e, go[0], go[1], false), (e.input.mx *= 0.5), (e.input.mz *= 0.5);
  }

  private head(e: Ent, mx: number, mz: number, run: boolean): void {
    const l = Math.hypot(mx, mz) || 1;
    e.input = { ...e.input, mx: mx / l, mz: mz / l, run };
  }

  private follow(e: Ent, b: Bot, L: Ent): void {
    const w = this.world, d = gap(e, L), n = w.party.all().filter((q) => q.bot && q.id < e.id).length;
    const seat = w.camp.seat(e.who);
    if (seat) {
      // 야영지에서는 불가의 제 자리에 앉는다
      const away = gap(e, seat);
      if (away < 0.35 || (e.resting > 0 && away < 0.8) || e.jam > 60) return void ((e.resting = 1), (e.yaw = seat.yaw), (e.sneak = false));
      e.resting = 0;
      this.walk(e, seat.x, seat.z, w.floor(seat.x, seat.z), false, 3000 + e.id);
      return;
    }
    if (b.stay) {
      if (gap(e, b.stay) > 0.6) this.walk(e, b.stay.x, b.stay.z, w.floor(b.stay.x, b.stay.z), false, 2000 + e.id);
      return;
    }
    // 은신도 따라 한다
    if (e.sneak !== L.sneak && e.mode !== "combat" && L.mode !== "combat" && e.grounded) this.fight.sneak(e);
    if (e.sneak && L.mode === "combat") this.fight.rouse(e);
    if (L.hp <= 0) return;
    const lost = d > ALLY.lost || (e.jam > 80 && d > 3);
    if (lost && L.grounded && !L.lifted) {
      e.jam = 0;
      if (w.standBy(e, L, n ? 0.5 : -0.5)) return;
    }
    // 멈췄다 걷기를 되풀이하지 않게, 멀어지면 따라가고 가까워지면 선다
    const near = ALLY.near + n * 0.7;
    b.going = d > near + 0.9 || (b.going && d > near);
    if (!b.going) return void ((e.jam = 0), (b.pace = 0), this.apart(e, b));
    b.crowd = 0;
    // 걷다 뛰다를 번갈아 하지 않고 앞사람의 걸음에 맞춘다. 뒤처질수록 조금씩 빨라지고, 다 와 가면 느려진다
    const want = Math.max(1.1, Math.min(L.sneak ? WALK_SPEED : d > 4 ? RUN_SPEED * ALLY.haste : RUN_SPEED, L.speed + (d - near) * 1.7));
    b.pace += Math.max(-0.5, Math.min(0.45, want - b.pace));
    if (!this.walk(e, L.x, L.z, L.y, b.pace > WALK_SPEED, L.id)) return;
    this.fan(e, L, n);
    const k = Math.min(1, b.pace / (e.input.run ? RUN_SPEED : WALK_SPEED));
    e.input = { ...e.input, mx: e.input.mx * k, mz: e.input.mz * k };
  }

  /** 서 있다가 누구와 겹치면 반걸음 비켜 선다. 몸은 돌리지 않는다. */
  private apart(e: Ent, b: Bot): void {
    if (!e.grounded || e.climb || e.resting > 0) return;
    let x = 0, z = 0;
    for (const q of this.world.party.all()) {
      const d = gap(e, q);
      if (q === e || q.hp <= 0 || q.lifted || d > 0.72 || Math.abs(q.y - e.y) > 0.8 || (q.bot && q.id > e.id)) continue;
      const a = d > 0.05 ? Math.atan2(e.z - q.z, e.x - q.x) : e.id * 2.4;
      (x += Math.cos(a) * (0.8 - d)), (z += Math.sin(a) * (0.8 - d));
    }
    const l = Math.hypot(x, z), to = l > 0.05 ? this.legs.open(e, x / l, z / l, 0.3) : null;
    b.crowd = to ? b.crowd + 1 : 0;
    // 막 멈춰 서자마자 되돌아 걷지 않는다
    if (!to || b.crowd < 9) return;
    e.input = { ...e.input, mx: to[0] * 0.4, mz: to[1] * 0.4, run: false };
    e.eyes = true;
  }

  /** 한 줄로 늘어서지 않고 앞사람의 양옆 뒤로 벌려 걷는다. 옆이 좁으면 그대로 따라간다. */
  private fan(e: Ent, L: Ent, n: number): void {
    if (n > 2 || e.climb) return;
    const { mx, mz } = e.input, hx = -Math.sin(L.yaw), hz = -Math.cos(L.yaw);
    // 같은 쪽으로 가고 있을 때만
    if (mx * hx + mz * hz < 0.6) return;
    const lat = (e.x - L.x) * -hz + (e.z - L.z) * hx, off = [-0.9, 0.9, 0][n] - lat, a = Math.max(-0.5, Math.min(0.5, off * 0.6));
    if (Math.abs(a) < 0.06) return;
    const c = Math.cos(a), s = Math.sin(a), tx = mx * c - mz * s, tz = mx * s + mz * c, w = this.world;
    for (const far of [0.2, 0.7]) if (!w.free(e, e.x + tx * far, e.z + tz * far)) return;
    e.input = { ...e.input, mx: tx, mz: tz };
  }

  /** 놓친 상대를 마지막으로 본 자리로 가서 둘러본다. */
  private hunt(e: Ent, at: Spot[]): void {
    if (e.swing || e.task || e.roll > 0 || e.prone > 0 || !e.grounded) return;
    const s = at.sort((p, q) => gap(e, p) - gap(e, q))[0];
    if ((gap(e, s) > 1.2 || !this.fight.senses.open(e, s)) && this.walk(e, s.x, s.z, s.y, true, 4000 + e.id)) return;
    e.eyes = true;
    if ((this.world.tick + e.id * 7) % 26 === 0) e.scan = e.yaw + this.fight.dice.range(0.8, 1.6);
    this.legs.scan(e, 0.11);
  }

  // ---- 쓰러진 일행

  /** 여럿이 쓰러졌을 때 누구에게 먼저 가는가. 작을수록 먼저다: 가까운 사람, 숨이 넘어가는 사람, 그리고 아끼는 사람. */
  private dear(e: Ent, q: Ent): number {
    const b = this.world.bonds, bond = isPal(e.who) ? (isPal(q.who) ? b.between(e.who, q.who) * 2 : q.who ? 0 : b.stage(e.who, b.seatOf(q)) - 2 + (b.heart(e.who, b.seatOf(q)) >= 2 ? 2 : 0)) : 0;
    return gap(e, q) - bond * ALLY.dear - (q.saves[1] >= 2 ? ALLY.dying : 0);
  }

  /** 일으키러 간다. 할 일이 있었으면 true. */
  private rescue(e: Ent, b: Bot, safe: number): boolean {
    const w = this.world, down = w.party.all().filter((q) => q.hp <= 0 && q.saves[1] < 3 && !q.lifted).sort((p, q) => this.dear(e, p) - this.dear(e, q))[0];
    if (!down || (safe < 99 && gap(e, down) > 9)) return false;
    // 이미 누가 돕고 있다
    if (w.party.all().some((q) => q !== e && q.task?.kind === "aid" && q.task.to === down.id)) return false;
    if (e.task?.kind === "aid") return true;
    if (gap(e, down) < ALLY.aid && this.fight.senses.open(e, down, 0, 1)) return this.fight.aid(e, down), true;
    return this.walk(e, down.x, down.z, down.y, true, down.id);
  }

  // ---- 싸움

  private battle(e: Ent, b: Bot, side: Side, foes: Ent[]): void {
    const w = this.world, L = side.lead;
    if (e.sneak) this.fight.rouse(e);
    if (e.roll > 0 || e.prone > 0 || !e.grounded) return;
    if (this.evade(e, foes)) return;
    if (e.task) return;
    if (this.mend(e, b, side)) return;
    // 바로 곁에 적이 없으면 쓰러진 일행을 일으킨다
    if (!e.mind && side.order !== "hold" && foes.every((f) => gap(f, e) > 2.4 || f.stunned) && this.rescue(e, b, 2)) return;

    const shot = !!e.sheet.shot, part = partOf(e), t = this.choose(e, b, side, foes, part);
    if (!t) {
      // 노릴 것이 멀다. 자리를 지킨다
      const at = b.stay ?? L;
      if (gap(e, at) > 2) this.walk(e, at.x, at.z, w.floor(at.x, at.z), true, b.stay ? 2000 + e.id : L.id);
      return;
    }
    const d = gap(e, t), see = this.fight.sees(e, t), by = d < 4 && this.fight.senses.open(e, t), dx = (t.x - e.x) / (d || 1), dz = (t.z - e.z) / (d || 1);
    e.input.ax = t.x;
    e.input.az = t.z;
    if (e.hp < e.maxHp * 0.35 && e.potions > 1 && e.bonus <= 0) this.fight.potion(e);
    if (b.think <= 0 && !e.swing && this.skill(e, side, foes, t, d, see, by)) {
      b.think = (side.thrift ? 75 : 40) + this.fight.dice.d(40);
      return;
    }
    if (part === "heal" && !e.swing && !b.stay && side.order !== "hold" && this.tend(e, side, foes)) return;
    // 세 번 휘두르면 숨을 고른다
    if (e.swing) return void ((e.input.attack = !shot && e.swing.n < 2 && e.stamina > 20 && by && d < e.sheet.reach * 1.1), (b.rest = shot ? 8 + ((w.tick + e.id) % 14) : ALLY.rest + ((w.tick * 7 + e.id) % 14)), (b.loop = 0));
    const reach = shot ? 8 : e.sheet.reach * 0.88;
    if (shot) {
      const near = foes.filter((f) => gap(f, e) < 2.4 && !f.stunned).sort((p, q) => gap(p, e) - gap(q, e))[0];
      if (!b.stay && side.order !== "hold") {
        if (b.spot && gap(e, b.spot) < 0.4) b.spot = null;
        if (!see || d > 7.4) {
          // 쏠 자리를 찾아간다. 없으면 길을 따라 다가간다
          if (w.tick >= b.spotTil) (b.spotTil = w.tick + 26 + (e.id % 5)), (b.spot = this.legs.perch(e, t, side.mates, foes));
          if (b.spot && this.walk(e, b.spot.x, b.spot.z, b.spot.y, true, -e.id)) return;
          if (this.legs.charge(e, t.x, t.z, t.y, true, t.id, t.id)) return;
          return this.hide(e, b, t);
        }
        if (near && b.rest > 0) {
          const l = gap(near, e) || 1, to = this.legs.open(e, (e.x - near.x) / l, (e.z - near.z) / l);
          // 뛰어 달아날 때가 아니면 상대를 보며 물러난다
          const flee = gap(near, e) < 1.6 && e.stamina > 30;
          if (to && !flee && !this.fight.slipped(near)) (e.eyes = true), (e.yaw = turnTo(e.yaw, yawOf(near.x - e.x, near.z - e.z), TURN.free));
          if (to) return this.head(e, to[0], to[1], flee);
        }
        b.spot = null;
      } else if (!see) return;
      if (b.rest <= 0) e.input.attack = true;
      return;
    }
    // 벽 하나를 사이에 두고 붙어 있는 것은 닿은 것이 아니다. 돌아간다
    const calm = b.rest > 0 || e.stamina <= 14;
    if (by && d < reach + (calm ? 0.7 : 0) && Math.abs(t.y - e.y) < 0.8) {
      if (!calm) e.input.attack = true;
      else this.circle(e, b, t, reach * 0.95);
      return;
    }
    if (b.stay && gap(t, b.stay) > e.sheet.reach + 0.6) return;
    const run = d > 2.6 && e.stamina > 30;
    // 날랜 사람은 제 편이 붙은 반대쪽으로 돌아 들어간다
    // 상대도 돌아서므로 오래 돌지 않는다
    if (part === "flank" && d > 1.5 && d < 5 && ++b.loop < ALLY.loop) {
      const q = side.mates.filter((q) => q !== e && q.hp > 0 && gap(q, t) < 2).sort((p, q) => gap(p, t) - gap(q, t))[0];
      if (q) {
        const l = gap(q, t) || 1, x = t.x + ((t.x - q.x) / l) * 1.1, z = t.z + ((t.z - q.z) / l) * 1.1, y = w.floor(x, z);
        if (gap(e, { x, z }) > 0.4 && Math.abs(y - t.y) < 0.6 && w.clear(x, z, y) && this.walk(e, x, z, y, run, -e.id)) return;
      }
    }
    if (this.legs.charge(e, t.x, t.z, t.y, run, t.id, t.id)) return;
    // 닿을 길이 없다. 다른 적을 고르게 하고, 그동안 화살이 닿지 않는 데로 물러난다
    b.foeTil = 0;
    this.hide(e, b, t);
  }

  /** 닿을 길이 없는 적이 이쪽을 보고 있으면 몸을 숨긴다. */
  private hide(e: Ent, b: Bot, t: Ent): void {
    const w = this.world;
    if (b.stay || !this.fight.sees(t, e)) return;
    if (!b.spot && w.tick >= b.spotTil) (b.spotTil = w.tick + 45), (b.spot = this.legs.cover(e, t));
    if (b.spot && gap(e, b.spot) > 0.3) this.walk(e, b.spot.x, b.spot.z, b.spot.y, true, -e.id);
  }

  /** 돌보는 사람은 손이 닿는 데 다친 일행을 둔다. 다가가야 하면 true. */
  private tend(e: Ent, side: Side, foes: Ent[]): boolean {
    const can = this.fight.cast.arts(e).map(({ id, left }) => ({ s: SKILLS[id], left, n: costOf(id) })).filter(({ s, left, n }) => s.form.kind === "heal" && left !== 0 && (s.cost !== "slot" || e.slots >= n));
    if (!can.length || foes.some((f) => gap(f, e) < 1.6 && !f.stunned)) return false;
    const far = Math.max(1.2, ...can.map(({ s }) => (s.form.kind === "heal" ? s.form.range : 0)));
    const hurt = side.mates.filter((q) => q !== e && q.hp > 0 && q.hp < q.maxHp * 0.55 && (gap(q, e) > far * 0.9 || !this.fight.touches(e, q)) && gap(q, e) < 12).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
    return !!hurt && this.walk(e, hurt.x, hurt.z, hurt.y, true, hurt.id);
  }

  /** 노릴 적. 지시를 따른다. 한 번 고르면 잠시 바꾸지 않는다. */
  private choose(e: Ent, b: Bot, side: Side, foes: Ent[], part: Part): Ent | null {
    const { lead: L, order } = side, w = this.world, shot = !!e.sheet.shot, marked = order === "focus" ? foes.find((f) => f.id === side.mark) : null;
    if (marked) return marked;
    const fit = (f: Ent) => {
      const own = gap(e, f), his = gap(L, f), shoots = !!f.sheet.shot || STATS[f.kind].ranged;
      // 곁을 지킬 때도 코앞의 적과, 멀찍이서 쏘아 대는 적은 상대한다
      return !(order === "guard" && L.hp > 0 && his > ALLY.guard && own > 2.8 && !(shot && own < 8) && !(shoots && his < ALLY.shield)) && !(order === "hold" && own > (shot ? 9 : 2.8));
    };
    const old = foes.find((f) => f.id === b.foe);
    if (old && w.tick < b.foeTil && !old.lifted && fit(old)) return old;
    const frail = side.mates.filter((q) => q !== e && q.hp > 0 && (q.sheet.shot || q.hp < q.maxHp * 0.45));
    const list = foes.filter(fit).map((f) => {
      const own = gap(e, f), his = gap(L, f);
      // 가깝고, 이끄는 사람을 위협하고, 거의 쓰러진 적부터
      let v = own + (order === "guard" ? his * 1.5 : his * 0.35) + (f.hp / f.maxHp) * 1.2 - (f.aim ? 0.5 : 0) - (shot && STATS[f.kind].ranged ? 1.5 : 0) + (f.lifted ? 6 : 0) - (f === old ? 1 : 0);
      // 앞에 서는 사람은 약한 일행에게 붙은 적부터 떼어 낸다
      if (part === "front" && frail.some((q) => gap(q, f) < 2.2)) v -= 2.5;
      if (part === "flank" && STATS[f.kind].ranged) v -= 1.5;
      return { f, v, own };
    }).sort((p, q) => p.v - q.v);
    // 걸어가서 쳐야 하는 사람은 돌아가는 길까지 셈한다
    if (!shot) {
      for (const o of list.slice(0, 4)) {
        const near = o.own < 1.5 && this.fight.senses.open(e, o.f), way = near ? null : this.fight.nav.way(o.f.id, e.x, e.z, e.y, o.f.x, o.f.z, o.f.y);
        if (!near) o.v += way ? Math.max(0, way.left - o.own) : 30;
      }
      list.sort((p, q) => p.v - q.v);
    }
    b.foe = list[0]?.f.id ?? 0;
    b.foeTil = w.tick + 18;
    return list[0]?.f ?? null;
  }

  /** 불길과 내려찍는 자리에서 벗어나고, 때때로 받아친다. */
  private evade(e: Ent, foes: Ent[]): boolean {
    const w = this.world, out = w.ground.flee(e);
    if (out) return this.head(e, out[0], out[1], true), true;
    for (const f of foes) {
      const s = f.swing, k = s && STATS[f.kind].blows[s.n];
      if (!s || !k || s.t >= k.hit) continue;
      if (k.ring && f.aim) {
        const l = gap(e, f.aim);
        if (l > k.ring + 0.4) {
          // 비켜난 자리에서 내려찍기를 기다린다. 바로 되돌아가면 앞뒤로 떨게 된다
          if (e.sheet.shot || e.swing || l > k.ring + 1.2) continue;
          (e.input.ax = f.x), (e.input.az = f.z), (e.eyes = true);
          return this.head(e, 0, 0, false), true;
        }
        const mx = l > 0.05 ? (e.x - f.aim.x) / l : 1, mz = l > 0.05 ? (e.z - f.aim.z) / l : 0;
        this.head(e, mx, mz, true);
        if (e.cool <= 0 && e.stamina > STAMINA.roll && s.t > 14) w.act(e.id, { kind: "roll" });
        return true;
      }
      // 저를 겨눈 근접 공격이 닿기 직전. 언제나 막지는 못한다
      if (!k.shot && !k.cry && !k.ring && this.fight.senses.inCone(e, f) && k.hit - s.t === 5 && e.react <= 0 && !e.swing && gap(e, f) < 1.5 && (e.x - f.x) * s.dx + (e.z - f.z) * s.dz > 0 && this.fight.dice.next() < ALLY.parry) return this.fight.parry(e), true;
    }
    return false;
  }

  /** 다친 일행을 돌본다. */
  private mend(e: Ent, b: Bot, side: Side): boolean {
    if (b.think > 25) return false;
    const low = side.thrift ? 0.35 : 0.5;
    for (const { id, wait, left } of this.fight.cast.arts(e)) {
      const s = SKILLS[id], f = formOf(id, e.level), n = costOf(id);
      if (f.kind !== "heal" || wait > 0 || left === 0 || (s.cost === "slot" && e.slots < n)) continue;
      // 모두를 고치는 말은 둘 넘게 다쳤을 때, 큰 치유는 크게 다쳤을 때 쓴다
      if (f.party && side.mates.filter((q) => q.hp < q.maxHp * 0.6 && q.saves[1] < 3 && gap(q, e) < f.range).length < 2) continue;
      if (n > 2 && !side.mates.some((q) => q.hp < q.maxHp * 0.3 && q.saves[1] < 3 && gap(q, e) < f.range)) continue;
      const hurt = side.mates.filter((q) => (q.hp > 0 || !e.mind) && (q === e || (f.range > 0 && this.fight.touches(e, q))) && gap(q, e) <= Math.max(0.1, f.range) && q.saves[1] < 3 && q.hp / q.maxHp < (s.cost === "slot" ? low : 0.5)).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
      if (!hurt) continue;
      e.input.ax = hurt.x;
      e.input.az = hurt.z;
      this.fight.cast.use(e, id);
      if (!e.task) continue;
      b.think = 60;
      return true;
    }
    return false;
  }

  /** 지금 쓸 만한 기술이 있으면 쓴다. */
  private skill(e: Ent, side: Side, foes: Ent[], t: Ent, d: number, see: boolean, by: boolean): boolean {
    const { lead: L, thrift } = side, tough = foes.length >= 3 || foes.some((f) => isBig(f.kind)) || L.hp < L.maxHp / 2;
    const mates = side.harms && !e.sheet.perks.sculpt ? side.mates.filter((q) => q !== e && q.hp > 0) : [];
    const crowd = (x: number, z: number, r: number) => foes.filter((f) => Math.hypot(f.x - x, f.z - z) < r && this.fight.senses.open({ x, y: f.y, z }, f)).length;
    const free = (x: number, z: number, r: number) => mates.every((q) => Math.hypot(q.x - x, q.z - z) > r + 0.5);
    const dx = (t.x - e.x) / (d || 1), dz = (t.z - e.z) / (d || 1);
    const dead = (q: Ent, arc: number, r: number) => {
      const l = Math.hypot(q.x - e.x, q.z - e.z) || 1;
      return l < r + 0.2 && this.fight.senses.open(e, q) && ((q.x - e.x) * dx + (q.z - e.z) * dz) / l > Math.cos(arc);
    };
    let pick: SkillId | null = null, best = 0;
    const bid = (id: SkillId, v: number, at?: { x: number; z: number }) => {
      if (v <= best) return;
      (best = v), (pick = id);
      (e.input.ax = at?.x ?? t.x), (e.input.az = at?.z ?? t.z);
    };
    for (const { id, wait, left } of this.fight.cast.arts(e)) {
      const s = SKILLS[id], f = formOf(id, e.level), slot = s.cost === "slot", n = costOf(id);
      if (wait > 0 || left === 0 || (slot && (e.slots < n || (thrift && !tough))) || (s.cost === "ki" && e.ki < n)) continue;
      // 아끼는 동안에는 치유할 몫으로 하나를 남긴다
      if (slot && thrift && e.slots <= n && e.sheet.skills.concat(e.sheet.bonus ?? []).some((q) => SKILLS[q].form.kind === "heal" && SKILLS[q].cost === "slot")) continue;
      if (typeof s.cost === "number" && s.cost > 0 && !tough && thrift) continue;
      if (s.focus && e.focus) continue;
      // 높은 주문일수록 먼저 꺼낸다. 값어치는 드는 슬롯만큼 오른다
      const up = slot ? (n - 1) * 0.7 : 0;
      switch (f.kind) {
        case "strike": if (by && d < e.sheet.reach && (!f.wide || crowd(e.x, e.z, e.sheet.reach + 0.2) >= 2 || !tough) && !(f.buff && t.buffs.has(f.buff[0])) && !(f.trip && t.prone > 0)) bid(id, f.wide ? 5 : f.buff || f.trip ? 5.5 : 4); break;
        case "surge": if (tough && by && d < 2 && e.surgeReady) bid(id, 7); break;
        case "bolt": if (see && d < 8 && (!f.burst || free(t.x, t.z, f.burst.r))) bid(id, slot ? 6 + up : 3); break;
        case "burst":
          if (!see || d > f.range) break;
          if (f.one) (!f.buff || !t.buffs.has(f.buff[0])) && bid(id, slot || s.cost ? 6 + up : 3);
          else if (free(t.x, t.z, f.r) && crowd(t.x, t.z, f.r) >= (foes.length < 3 && tough && n < 4 && f.dice ? 1 : 2)) bid(id, 8 + up);
          break;
        case "cone": if (foes.filter((q) => dead(q, f.arc, f.r)).length >= (tough ? 2 : 1) && d < f.r && !mates.some((q) => dead(q, f.arc + 0.25, f.r))) bid(id, 9 + up); break;
        case "line": {
          const on = (q: { x: number; z: number }, pad: number) => { const k = (q.x - e.x) * dx + (q.z - e.z) * dz; return k > 0 && k < f.r && Math.abs((q.x - e.x) * dz - (q.z - e.z) * dx) < f.w + pad; };
          if (see && d < f.r && !mates.some((q) => on(q, 0.4)) && (foes.filter((q) => on(q, 0.1)).length >= 2 || foes.length < 3)) bid(id, 8 + up);
          break;
        }
        case "zone": {
          const at = f.range ? t : e;
          if ((f.range ? see && d < f.range : d < f.r) && !this.fight.cast.zones.some((q) => q.by === e.id && q.skill === id) && (crowd(at.x, at.z, f.r) >= 2 || foes.length < 3)) bid(id, 7 + up);
          break;
        }
        case "ring": if (crowd(e.x, e.z, f.r) >= 2 && (f.buff?.[0] === "fear" || free(e.x, e.z, f.r))) bid(id, 8); break;
        case "buff":
          if (f.foe) see && d < (f.range ?? 8) && !t.buffs.has(f.buff) && bid(id, 5);
          else if (f.party) !e.buffs.has(f.buff) && bid(id, 7);
          else if (f.range) {
            const q = side.mates.filter((q) => q.hp > 0 && gap(q, e) < f.range! && !q.buffs.has(f.buff)).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
            if (q && (q.hp < q.maxHp * 0.8 || !slot)) bid(id, 4, q);
          } else if (!e.buffs.has(f.buff) && d < 2.6 && (f.buff !== "shield" || e.hp < e.maxHp * 0.6)) bid(id, 6);
          break;
      }
    }
    if (!pick) return false;
    e.yaw = yawOf(e.input.ax! - e.x, e.input.az! - e.z);
    this.fight.cast.use(e, pick);
    return !!e.task || pick === "surge";
  }
}
