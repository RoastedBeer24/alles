// 조종하지 않는 동료의 머리. 사람처럼 조작(input)과 행동을 넣을 뿐, 규칙은 조종하는 캐릭터와 똑같다.
// 어느 클래스든 맡을 수 있게, 기술은 이름이 아니라 모양(form)을 보고 고른다.

import { SKILLS, type SkillId } from "./classes";
import type { Fight, Group } from "./fight";
import type { Bot, Order } from "./party";
import { ALLY, STAMINA, STATS } from "./rules";
import { yawOf, type Ent, type World } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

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
  constructor(private world: World, private fight: Fight) {}

  think(e: Ent): void {
    const b = e.bot!, w = this.world, L = w.party.lead(e);
    e.input = { mx: 0, mz: 0, run: false };
    if (b.rest > 0) b.rest--;
    if (b.think > 0) b.think--;
    if (e.hp <= 0 || e.lifted || e.stop > 0) return;
    const foes = this.fight.foesOf(e);
    if (foes.length && w.map.camp) e.resting = 0;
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
    const foes = [...g.with].map((id) => this.world.ents.get(id)).filter((p): p is Ent => !!p && p.hp > 0 && !p.lifted);
    if (foes.length) this.battle(e, b, { lead: e, mates: g.foes, order: "free", mark: 0, thrift: false, harms: false }, foes);
  }

  // ---- 걷기

  /** 길을 찾아 걷는다. 갈 길이 없으면 false. */
  private walk(e: Ent, b: Bot, x: number, z: number, y: number, run: boolean, key: number): boolean {
    const d = this.fight.nav.toward(key, e.x, e.z, e.y, x, z, y);
    if (!d) return b.stuck++, false;
    b.stuck = e.speed < 0.4 ? b.stuck + 1 : Math.max(0, b.stuck - 2);
    if (b.stuck > 18 && b.stuck % 18 === 0) (b.dodge = 12), (b.side = -b.side);
    if (b.dodge > 0) {
      // 막혔으면 옆으로 비켜 본다
      b.dodge--;
      return this.head(e, d[0] * 0.3 - d[1] * b.side, d[1] * 0.3 + d[0] * b.side, run), true;
    }
    return this.head(e, d[0], d[1], run), true;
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
      if (away < 0.35 || (e.resting > 0 && away < 0.8) || b.stuck > 60) return void ((e.resting = 1), (e.yaw = seat.yaw), (e.sneak = false));
      e.resting = 0;
      this.walk(e, b, seat.x, seat.z, w.floor(seat.x, seat.z), false, 3000 + e.id);
      return;
    }
    if (b.stay) {
      if (gap(e, b.stay) > 0.6) this.walk(e, b, b.stay.x, b.stay.z, w.floor(b.stay.x, b.stay.z), false, 2000 + e.id);
      return;
    }
    // 은신도 따라 한다
    if (e.sneak !== L.sneak && e.mode !== "combat" && L.mode !== "combat" && e.grounded) this.fight.sneak(e);
    if (L.hp <= 0) return;
    const lost = d > ALLY.lost || (b.stuck > 80 && d > 3);
    if (lost && L.grounded && !L.lifted) {
      b.stuck = 0;
      if (w.standBy(e, L, n ? 0.5 : -0.5)) return;
    }
    // 멈췄다 걷기를 되풀이하지 않게, 멀어지면 따라가고 가까워지면 선다
    const near = ALLY.near + n * 0.7;
    b.going = d > near + 0.9 || (b.going && d > near);
    if (!b.going) return void (b.stuck = 0);
    this.walk(e, b, L.x, L.z, L.y, !L.sneak && (d > 4.5 || (L.speed > 4 && d > near + 0.6)), L.id);
  }

  // ---- 쓰러진 일행

  /** 일으키러 간다. 할 일이 있었으면 true. */
  private rescue(e: Ent, b: Bot, safe: number): boolean {
    const w = this.world, down = w.party.all().filter((q) => q.hp <= 0 && q.saves[1] < 3 && !q.lifted).sort((p, q) => gap(e, p) - gap(e, q))[0];
    if (!down || (safe < 99 && gap(e, down) > 9)) return false;
    // 이미 누가 돕고 있다
    if (w.party.all().some((q) => q !== e && q.task?.kind === "aid" && q.task.to === down.id)) return false;
    if (e.task?.kind === "aid") return true;
    if (gap(e, down) < ALLY.aid) return this.fight.aid(e, down), true;
    return this.walk(e, b, down.x, down.z, down.y, true, down.id);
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

    const shot = !!e.sheet.shot, t = this.choose(e, side, foes);
    if (!t) {
      // 노릴 것이 멀다. 자리를 지킨다
      const at = b.stay ?? L;
      if (gap(e, at) > 2) this.walk(e, b, at.x, at.z, w.floor(at.x, at.z), true, b.stay ? 2000 + e.id : L.id);
      return;
    }
    const d = gap(e, t), see = this.fight.sees(e, t), dx = (t.x - e.x) / (d || 1), dz = (t.z - e.z) / (d || 1);
    e.input.ax = t.x;
    e.input.az = t.z;
    if (e.hp < e.maxHp * 0.35 && e.potions > 1 && e.bonus <= 0) this.fight.potion(e);
    if (b.think <= 0 && !e.swing && this.skill(e, side, foes, t, d, see)) {
      b.think = (side.thrift ? 75 : 40) + this.fight.dice.d(40);
      return;
    }
    // 세 번 휘두르면 숨을 고른다
    if (e.swing) return void ((e.input.attack = !shot && e.swing.n < 2 && e.stamina > 20 && d < e.sheet.reach * 1.1), (b.rest = shot ? 8 + ((w.tick + e.id) % 14) : ALLY.rest + ((w.tick * 7 + e.id) % 18)));
    const reach = shot ? 8 : e.sheet.reach * 0.88;
    if (shot) {
      if (!see || d > 7.4) return void (b.stay ? 0 : this.walk(e, b, t.x, t.z, t.y, true, t.id));
      const close = foes.filter((f) => gap(f, e) < 2.4 && !f.stunned)[0];
      if (close && !b.stay) {
        const l = gap(close, e) || 1, mx = (e.x - close.x) / l, mz = (e.z - close.z) / l;
        if (w.free(e, e.x + mx * 0.3, e.z + mz * 0.3) && b.rest > 0) return this.head(e, mx + mz * 0.4 * b.side, mz - mx * 0.4 * b.side, false);
      }
      if (b.rest <= 0) e.input.attack = true;
      return;
    }
    if (d < reach && Math.abs(t.y - e.y) < 0.8) {
      if (b.rest <= 0 && e.stamina > 14) e.input.attack = true;
      // 숨을 고르는 동안에는 반걸음 물러나 옆으로 돈다
      else if (!b.stay) this.head(e, -dx * 0.5 - dz * b.side, -dz * 0.5 + dx * b.side, false), (e.input.mx *= 0.5), (e.input.mz *= 0.5);
      return;
    }
    if (b.stay && gap(t, b.stay) > e.sheet.reach + 0.6) return;
    this.walk(e, b, t.x, t.z, t.y, d > 2.6 && e.stamina > 30, t.id);
  }

  /** 노릴 적. 지시를 따른다. */
  private choose(e: Ent, side: Side, foes: Ent[]): Ent | null {
    const { lead: L, order } = side, shot = !!e.sheet.shot, marked = order === "focus" ? foes.find((f) => f.id === side.mark) : null;
    if (marked) return marked;
    let best: Ent | null = null, score = 1e9;
    for (const f of foes) {
      const own = gap(e, f), his = gap(L, f);
      if (order === "guard" && L.hp > 0 && his > ALLY.guard && !(shot && own < 8)) continue;
      if (order === "hold" && own > (shot ? 9 : 2.8)) continue;
      // 가깝고, 이끄는 사람을 위협하고, 거의 쓰러진 적부터
      const v = own + (order === "guard" ? his * 1.5 : his * 0.35) + (f.hp / f.maxHp) * 1.2 - (f.aim ? 0.5 : 0) - (shot && STATS[f.kind].ranged ? 1.5 : 0) + (f.lifted ? 6 : 0);
      if (v < score) (score = v), (best = f);
    }
    return best;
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
        if (l > k.ring + 0.4) continue;
        const mx = l > 0.05 ? (e.x - f.aim.x) / l : 1, mz = l > 0.05 ? (e.z - f.aim.z) / l : 0;
        this.head(e, mx, mz, true);
        if (e.cool <= 0 && e.stamina > STAMINA.roll && s.t > 14) w.act(e.id, { kind: "roll" });
        return true;
      }
      // 저를 겨눈 근접 공격이 닿기 직전. 언제나 막지는 못한다
      if (!k.shot && !k.cry && !k.ring && k.hit - s.t === 5 && e.react <= 0 && !e.swing && gap(e, f) < 1.5 && (e.x - f.x) * s.dx + (e.z - f.z) * s.dz > 0 && this.fight.dice.next() < ALLY.parry) return this.fight.parry(e), true;
    }
    return false;
  }

  /** 다친 일행을 돌본다. */
  private mend(e: Ent, b: Bot, side: Side): boolean {
    if (b.think > 25) return false;
    const low = side.thrift ? 0.35 : 0.5;
    for (const { id, wait, left } of this.fight.cast.arts(e)) {
      const s = SKILLS[id], f = s.form;
      if (f.kind !== "heal" || wait > 0 || left === 0 || (s.cost === "slot" && e.slots <= 0)) continue;
      const hurt = side.mates.filter((q) => (q.hp > 0 || !e.mind) && (q === e || f.range > 0) && gap(q, e) <= Math.max(0.1, f.range) && q.saves[1] < 3 && q.hp / q.maxHp < (s.cost === "slot" ? low : 0.5)).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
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
  private skill(e: Ent, side: Side, foes: Ent[], t: Ent, d: number, see: boolean): boolean {
    const { lead: L, thrift } = side, tough = foes.length >= 3 || foes.some((f) => f.kind === "boss") || L.hp < L.maxHp / 2;
    const mates = side.harms ? side.mates.filter((q) => q !== e && q.hp > 0) : [];
    const crowd = (x: number, z: number, r: number) => foes.filter((f) => Math.hypot(f.x - x, f.z - z) < r).length;
    const free = (x: number, z: number, r: number) => mates.every((q) => Math.hypot(q.x - x, q.z - z) > r + 0.5);
    const dx = (t.x - e.x) / (d || 1), dz = (t.z - e.z) / (d || 1);
    const dead = (q: { x: number; z: number }, arc: number, r: number) => {
      const l = Math.hypot(q.x - e.x, q.z - e.z) || 1;
      return l < r + 0.2 && ((q.x - e.x) * dx + (q.z - e.z) * dz) / l > Math.cos(arc);
    };
    let pick: SkillId | null = null, best = 0;
    const bid = (id: SkillId, v: number, at?: { x: number; z: number }) => {
      if (v <= best) return;
      (best = v), (pick = id);
      (e.input.ax = at?.x ?? t.x), (e.input.az = at?.z ?? t.z);
    };
    for (const { id, wait, left } of this.fight.cast.arts(e)) {
      const s = SKILLS[id], f = s.form, slot = s.cost === "slot";
      if (wait > 0 || left === 0 || (slot && e.slots <= (thrift ? (tough ? 0 : 99) : 0)) || (s.cost === "ki" && e.ki <= 0)) continue;
      // 아끼는 동안에는 치유할 몫으로 하나를 남긴다
      if (slot && thrift && e.slots <= 1 && e.sheet.skills.concat(e.sheet.bonus ?? []).some((q) => SKILLS[q].form.kind === "heal" && SKILLS[q].cost === "slot")) continue;
      if (typeof s.cost === "number" && s.cost > 0 && !tough && thrift) continue;
      if (s.focus && e.focus) continue;
      switch (f.kind) {
        case "strike": if (d < e.sheet.reach && (!f.wide || crowd(e.x, e.z, e.sheet.reach + 0.2) >= 2 || !tough)) bid(id, f.wide ? 5 : 4); break;
        case "surge": if (tough && d < 2 && e.surgeReady) bid(id, 7); break;
        case "bolt": if (see && d < 8 && (!f.burst || free(t.x, t.z, f.burst.r))) bid(id, slot ? 6 : 3); break;
        case "burst":
          if (!see || d > f.range) break;
          if (f.one) bid(id, slot ? 6 : 3);
          else if (free(t.x, t.z, f.r) && crowd(t.x, t.z, f.r) >= 2) bid(id, 8);
          break;
        case "cone": if (foes.filter((q) => dead(q, f.arc, f.r)).length >= (tough ? 2 : 1) && d < f.r && !mates.some((q) => dead(q, f.arc + 0.25, f.r))) bid(id, 9); break;
        case "ring": if (crowd(e.x, e.z, f.r) >= 2 && free(e.x, e.z, f.r)) bid(id, 8); break;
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
