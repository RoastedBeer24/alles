// 적의 머리: 싸우지 않을 때 둘레를 살피고, 싸울 때 누구를 어디서 어떻게 칠지 정한다.
// 고블린은 둘러싸고 겁이 많다. 활잡이는 쏠 자리를 찾아다닌다. 늑대는 외따로 떨어진 사람을 노린다. 우두머리는 물러서지 않는다.
// 적으로 돌아선 인물은 동료와 같은 머리(ally.ts)로 싸운다.

import { SHOUTS } from "../story/cast";
import type { Fight, Group, Spot } from "./fight";
import type { Legs } from "./legs";
import { CALL, FEAR, isBeast, isBig, isMute, MANNERS, ORDER_RUSH, SNEAK, STATS, fixed, tough, TURN } from "./rules";
import { turnGap, turnTo, yawOf, type Ent, type World } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 한 사람에게 동시에 달려드는 근접병의 수. */
const CROWD = 3;
/** 늑대는 한 마리씩만 달려들고 나머지는 둘레를 돈다. */
const WOLF_CROWD = 1;
/** 발 높이가 이보다 많이 다르면 무기가 닿지 않는다. */
const SWING_TALL = 0.9;
/** 수상한 자리를 보러 가는 가장 먼 거리와 머무는 틱. */
const PRY = { far: 8, ticks: 260, stay: 70 };
/** 노리는 상대가 있다고 아는 자리. */
type Goal = Spot & { id: number; live: boolean };

export class Brutes {
  constructor(private world: World, private fight: Fight, private legs: Legs) {}

  /** 우리를 이미 알아본 무리. */
  private known = new WeakSet<Group>();

  private shout(e: Ent, why: keyof typeof SHOUTS): void {
    const lines = SHOUTS[why];
    if (!isMute(e.kind) && !e.hero) this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: lines[(this.world.tick + e.id) % lines.length] });
  }

  /** 우리를 소문으로 아는 무리가 맞닥뜨렸다. 고블린은 쉽게 달아나고, 다른 패들은 고함부터 지른다. 한 무리에 한 번만 알아본다. */
  know(g: Group): void {
    if (this.known.has(g)) return;
    this.known.add(g);
    const n = this.world.bonds.dread(), e = g.foes.find((q) => q.hp > 0 && !isMute(q.kind) && !q.mind!.doze && !q.who);
    if (!n || !e) return;
    const small = e.kind === "goblin" || e.kind === "archer", lines = SHOUTS[small ? "know" : "wary"];
    if (!small && g.call > 0) g.call = this.world.tick + Math.round(CALL.after * 0.5);
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: lines[(this.world.tick + e.id) % lines.length] });
  }

  /** 고함을 질러 가까운 다른 무리를 부른다. */
  call(e: Ent, g: Group): void {
    this.shout(e, "call");
    this.fight.alarm(e, CALL.range, g);
    const p = this.fight.players().find((q) => g.with.has(q.id) && q.hp > 0);
    if (p) this.world.works.heath.muster(g, p, 40);
  }

  // ---- 싸우지 않을 때

  /** 제자리를 지키며 둘레를 살핀다. 수상한 기척이 있으면 하나가 보러 간다. */
  watch(g: Group, e: Ent): void {
    if (e.lifted || this.world.works.heath.bolt(g, e)) return;
    const m = e.mind!, w = this.world, f = this.fight, away = Math.hypot(e.x - m.homeX, e.z - m.homeZ);
    e.eyes = false;
    if (m.pry && m.pry.until <= w.tick) m.pry = null;
    this.legs.scan(e, 0.09);
    const hot = w.ground.list.length && !e.stunned ? w.ground.fire(e, MANNERS.heat) : null;
    if (hot) {
      // 곁에서 불이 나면 자던 것도 깨어 물러선다
      if (m.doze) (m.doze = false), (e.nod = false), (e.resting = 0);
      w.manners.recoil(e, hot);
      if (w.manners.yells(e)) w.manners.yell(e, "fire");
    } else if (m.pry) {
      const p = m.pry;
      if (!p.there && gap(e, p) > 0.9 && this.walk(e, p.x, p.z, p.y, false, -e.id)) {
        // 가는 중
      } else if (!p.there) (p.there = true), (p.until = w.tick + PRY.stay), (p.yaw = e.yaw), p.fire !== undefined && gap(e, p) < 1.9 && !isMute(e.kind) && w.traces.turn(p.fire, true, e.id);
      else if ((w.tick + e.id) % 22 === 0) e.scan = p.yaw + f.dice.range(-1.3, 1.3);
    } else if (away > 0.6) this.walk(e, m.homeX, m.homeZ, w.floor(m.homeX, m.homeZ), false, -e.id);
    else {
      if (g.state === "back" && g.foes.every((q) => q.hp <= 0 || Math.hypot(q.x - q.mind!.homeX, q.z - q.mind!.homeZ) <= 0.6)) g.state = "calm";
      // 이따금 고개를 돌린다
      if (--m.idle <= 0 && !m.doze) {
        m.idle = 70 + f.dice.d(130);
        e.scan = m.homeYaw + f.dice.range(-0.6, 0.6);
      }
    }
    if ((w.tick + e.id) % 3) return;
    // 제 패의 싸움에 나섰던 인물은 돌아와 다시 말 상대가 된다
    if (e.who && g.state === "calm" && !w.party.flags.has(`${e.who}_foe`) && !w.works.fraying) return f.pacify(e);
    const prey = m.doze ? [] : f.prey(g);
    if (!prey.length) return void (e.wary = 0);
    const eye = f.senses.eye(e);
    let gain = -0.04;
    e.sightK = 1;
    for (const p of prey) {
      const d = gap(e, p);
      if (p.hp <= 0 || d > eye.range || w.guise.fools(e, p)) continue;
      const ok = p.sneak && f.veiled(g, p), k = !p.sneak ? 1 : ok ? SNEAK.sight : SNEAK.fail;
      const seen = f.senses.sees(e, p, k), dark = w.traces.dark(e, p);
      e.sightK = Math.min(e.sightK, k * dark);
      if (!seen && !f.senses.hears(e, p, ok)) continue;
      // 가까울수록 빨리 알아챈다
      gain = Math.max(gain, (seen ? 0.09 + 0.22 * (1 - d / eye.range) : 0.12) * (ok ? SNEAK.gain : 1) * ((g.edge ?? 0) > w.tick ? 1.5 : 1));
      if (e.wary > 0.35) e.yaw = turnTo(e.yaw, yawOf(p.x - e.x, p.z - e.z), TURN.free * 3);
      if (e.wary + gain >= 1) return p.mind ? f.clash(g, p.mind.group) : f.engage(g, p, false);
      if (e.wary > 0.5) m.hint = { x: p.x, z: p.z, y: p.y };
    }
    // 놓친 기척은 하나만 보러 간다
    if (gain < 0 && m.hint) {
      if (g.state === "calm" && !m.pry && !m.hidden && Math.hypot(m.hint.x - m.homeX, m.hint.z - m.homeZ) < PRY.far && !g.foes.some((q) => q.mind!.pry)) {
        m.pry = { ...m.hint, until: w.tick + PRY.ticks, there: false, yaw: e.yaw };
        this.shout(e, "pry");
      }
      m.hint = null;
    }
    e.wary = Math.max(0, Math.min(1, e.wary + gain));
  }

  /** 길을 찾아 걷는다. 갈 길이 없으면 false. 상자나 통에 막히면 걷어찬다. */
  walk(e: Ent, x: number, z: number, y: number, run: boolean, key: number, breach = false): boolean {
    const way = breach ? this.legs.charge(e, x, z, y, run, key, key) : this.legs.go(e, x, z, y, run, key, key);
    if (!way) return false;
    if (e.jam < 24 || e.jam % 24) return true;
    const th = this.world.things, t = th.near(e.x + way.dx * 0.5, e.z + way.dz * 0.5, e.y, 0.8, e.x, e.z);
    if (!t || tough(t.kind) || fixed(t.kind)) return true;
    const l = gap(e, t) || 1;
    th.hurt(t, 4, e.id, (t.x - e.x) / l, (t.z - e.z) / l);
    if (th.all.has(t.id)) th.push(t, (t.x - e.x) / l, (t.z - e.z) / l, 0.9, e.id);
    return true;
  }

  // ---- 노리는 상대

  /** 지금 노리는 상대. 한 번 정하면 잠시 바꾸지 않는다. */
  targetOf(e: Ent): Ent | null {
    const m = e.mind!, w = this.world, old = w.ents.get(m.foe), fit = (p: Ent | undefined): p is Ent => !!p && p.hp > 0 && !p.lifted && m.group.with.has(p.id);
    if (fit(old) && w.tick < m.foeTil) return old;
    let best: Ent | null = null, score = 1e9;
    for (const id of m.group.with) {
      const p = w.ents.get(id);
      if (!fit(p)) continue;
      // 놓친 상대는 옛 자리가 가까워도 뒤로 미룬다. 다녀온 자리면 더 볼 것이 없다
      const at = this.fight.trace(m.group, p), d = gap(e, at), v = d + (at.live ? 0 : d < 1.6 ? 14 : 3) + (e.hero ? 0 : this.taste(e, p)) - (p === old ? 1 : 0) + (m.barred > w.tick && p === old ? 6 : 0);
      if (v < score) (score = v), (best = p);
    }
    m.foe = best?.id ?? 0;
    m.foeTil = w.tick + 20;
    return best;
  }

  /** 누구를 더 치고 싶어 하는가. 작을수록 먼저다. */
  private taste(e: Ent, p: Ent): number {
    const k = p.hp / p.maxHp, ps = this.fight.players();
    if (e.kind === "wolf") return k * 1.5 - (p.prone > 0 ? 2 : 0) - (ps.every((q) => q === p || q.hp <= 0 || gap(q, p) > 3) ? 1.5 : 0);
    // 활잡이는 갑옷이 얇은 사람을 고른다
    if (e.kind === "archer" || e.kind === "hurler") return (p.sheet.ac - 12) * 0.45 + k * 0.5;
    if (isBig(e.kind)) return k < 0.35 ? -1 : 0;
    // 고블린과 오크는 이미 여럿이 붙은 사람보다 비어 있는 사람에게 간다
    return k * 0.8 + e.mind!.group.foes.filter((q) => q !== e && q.hp > 0 && q.kind === e.kind && q.mind!.foe === p.id).length * 0.8;
  }

  // ---- 겁

  /** 다치거나 홀로 남으면 겁을 먹는다. 한 싸움에 한 번 굴리고, 우두머리가 보고 있으면 버틴다. */
  private scared(g: Group, e: Ent, alive: Ent[]): boolean {
    const m = e.mind!;
    if (m.feared || (e.kind !== "goblin" && e.kind !== "archer") || alive.some((q) => isBig(q.kind))) return false;
    if (e.hp > e.maxHp * FEAR.hp && !(alive.length === 1 && g.foes.length >= 3)) return false;
    m.feared = true;
    if (this.fight.dice.d(20) > FEAR.dc + FEAR.name * this.world.bonds.dread()) return false;
    m.fear = FEAR.ticks + this.fight.dice.d(40);
    m.spot = this.refuge(g, e);
    this.shout(e, "flee");
    return true;
  }

  /** 달아날 곳: 가까운 다른 무리, 없으면 일행에게서 먼 자리. */
  refuge(g: Group, e: Ent): { x: number; z: number; y: number } | null {
    const near = this.fight.groups.filter((q) => q !== g && this.helps(q)).map((q) => q.foes.find((f) => f.hp > 0)!).filter((f) => gap(f, e) < FEAR.help).sort((a, b) => gap(a, e) - gap(b, e));
    for (const f of near) if (this.fight.nav.way(-9000 - f.id, e.x, e.z, e.y, f.x, f.z, f.y)) return { x: f.x, z: f.z, y: f.y };
    const ps = this.fight.players().filter((p) => p.hp > 0);
    return this.fight.nav.seek(-e.id, e.x, e.z, e.y, 11, (x, z, _y, far) => far * 0.25 - Math.min(...ps.map((p) => Math.hypot(p.x - x, p.z - z))), () => true, 1);
  }

  private helps(q: Group): boolean {
    return q.state === "calm" && !this.fight.truce(q) && q.foes.some((f) => f.hp > 0 && !f.hero && !isBeast(f.kind));
  }

  /** 겁에 질린 인물. 무기를 거두고 달아난다. */
  cower(g: Group, e: Ent): boolean {
    const m = e.mind!, foe = this.targetOf(e);
    if (!foe || e.swing || e.task || e.hurt > 0 || e.stop > 0 || !e.grounded || e.prone > 0) return m.fear--, true;
    return this.flee(g, e, foe);
  }

  /** 겁먹은 동안. 도망치다 다른 무리에 닿으면 함께 되돌아오고, 막다른 데서는 돌아서서 싸운다. */
  private flee(g: Group, e: Ent, t: Ent): boolean {
    const m = e.mind!, s = m.spot;
    m.fear--;
    if (!s || (e.jam > 10 && gap(e, t) < 1.6)) return (m.fear = 0), false;
    const help = this.fight.groups.find((q) => q !== g && this.helps(q) && q.foes.some((f) => f.hp > 0 && gap(f, e) < 3));
    if (help) {
      m.fear = 0;
      this.shout(e, "help");
      this.fight.engage(help, t, false);
      return false;
    }
    if (gap(e, s) < 0.8) return (m.fear = Math.min(m.fear, 40)), false;
    return this.walk(e, s.x, s.z, s.y, true, -e.id);
  }

  // ---- 싸울 때

  battle(g: Group, e: Ent, alive: Ent[]): void {
    const m = e.mind!, st = STATS[e.kind], w = this.world, f = this.fight, foe = this.targetOf(e);
    if (!foe || e.lifted) return;
    const t = f.trace(g, foe);
    const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1;
    m.pry = m.hint = null;
    if (m.delay > 0) {
      m.delay--;
      if (!e.stunned && !e.swing) e.yaw = turnTo(e.yaw, yawOf(dx, dz), TURN.free);
      if (m.delay === 0) e.stunned = false;
      return;
    }
    if (m.wait > 0) m.wait--;
    if (m.hop > 0) m.hop--;
    if (e.swing || e.hurt > 0 || e.stop > 0 || !e.grounded || e.prone > 0) return;
    if (w.mercy.begs(g, e, alive.filter((q) => q.mind!.group === g))) return;
    if (w.works.duty(g, e)) return;
    // 불길 속이면 우선 빠져나온다
    const out = w.ground.flee(e);
    if (out && !e.buffs.has("held")) return void ((e.eyes = false), (e.input = { mx: out[0], mz: out[1], run: true }));
    if (--m.sideFor <= 0) {
      m.sideFor = 30 + f.dice.d(50);
      // 제 편이 몰렸으면 빈 쪽으로, 아니면 대개 돌던 쪽으로 마저 돈다
      const turn = f.dice.d(4) === 1;
      m.side = -this.gapSide(e, t, alive) || (turn ? -m.side : m.side);
    }
    e.eyes = false;
    if ((m.fear > 0 || this.scared(g, e, alive)) && this.flee(g, e, foe)) return;
    const see = t.live && f.sees(e, t);
    // 벽 너머가 마지막 자리면 아직 다 온 것이 아니다
    if (!t.live && d < 1.4 && f.senses.open(e, t)) return this.search(e);
    const face = () => {
      e.eyes = true;
      if (!f.slipped(foe)) e.yaw = turnTo(e.yaw, yawOf(dx, dz), TURN.free);
    };
    /** 상대를 똑바로 보고 있는가. 등을 돌린 채로는 공격을 시작하지 않고 먼저 돌아선다. */
    const facing = Math.abs(turnGap(e.yaw, yawOf(dx, dz))) < 0.35;
    /** 상대를 보며 옆으로 돈다. out이 양수면 물러서면서. */
    const circle = (out: number, speed: number) => {
      face();
      const mx = (-dz * m.side - dx * out) / d, mz = (dx * m.side - dz * out) / d, l = Math.hypot(mx, mz) || 1, open = this.legs.open(e, mx / l, mz / l, 0.45), go = open && this.legs.bend(e, open[0], open[1]);
      // 막혔으면 다음 틱부터 반대로 돈다. 방금 돌아섰는데 또 막혔으면 구석이다. 떨지 않고 버티고 선다
      if (!w.free(e, e.x + (mx / l) * 0.2, e.z + (mz / l) * 0.2)) {
        if (w.tick < m.pinned) return void (e.input = { mx: 0, mz: 0, run: false });
        (m.side = -m.side), (m.sideFor = 40), (m.pinned = w.tick + 20);
      }
      e.input = go ? { mx: go[0] * speed, mz: go[1] * speed, run: false } : { mx: 0, mz: 0, run: false };
    };
    /** 이 거리에서 지금 쓸 수 있는 기술. 다시 쓰기까지 오래 걸리는 것을 먼저 쓴다. */
    const pick = (): number => {
      let best = -1;
      if (e.buffs.has("daze")) return best;
      st.blows.forEach((b, n) => {
        if (b.leap && e.buffs.has("held")) return;
        if (!b.use || d < b.use[0] || d > b.use[1] || (m.ready[n] ?? 0) > w.tick) return;
        if (!see || (!b.shot && Math.abs(t.y - e.y) > SWING_TALL)) return;
        // 부릴 졸개가 없으면 호령하지 않는다
        if (b.cry === "order" && !alive.some((q) => q !== e && gap(q, e) < ORDER_RUSH.range)) return;
        if (best < 0 || (b.cool ?? 0) > (st.blows[best].cool ?? 0)) best = n;
      });
      return best;
    };
    const go = (n: number) => {
      f.strikeAt(e, -Math.sin(e.yaw), -Math.cos(e.yaw), n);
      const next = e.swing!.more ? st.blows[st.blows[n].then![0]] : null, [lo, more] = st.rest!;
      m.wait = st.blows[n].len + (next ? next.len + (next.then ? st.blows[next.then[0]].len : 0) : 0) + lo + f.dice.d(more);
    };
    if (st.ranged) {
      if (!see || d > 7.2) return this.nock(e, t, alive, see) ? undefined : face();
      const n = m.wait <= 0 || d < 0.95 ? pick() : -1;
      // 붙은 상대는 기다리지 않고 밀쳐 낸다
      if (n >= 0 && (m.wait <= 0 || st.blows[n].away)) return facing ? go(n) : face();
      // 쏘고 나서 상대가 다가와 있으면 다른 자리로 옮긴다
      if (d < 3 && m.wait > 20 && this.nock(e, t, alive, true)) return;
      m.spot = null;
      return d < 3.4 ? circle(1.6, 0.95) : circle(0, 0.4);
    }
    const wolf = e.kind === "wolf", busy = alive.filter((q) => q !== e && q.swing && !STATS[q.kind].ranged && (!wolf || q.kind === "wolf") && this.targetOf(q) === foe).length;
    if (m.wait <= 0 && busy < (wolf ? WOLF_CROWD : CROWD)) {
      const n = pick();
      if (n >= 0) return facing ? go(n) : face();
      // 늑대는 뛰어들 틈을 기다리며 맴돈다
      if (!(wolf && see && d < 3 && (d < 1.1 || (m.ready[0] ?? 0) > w.tick))) return this.close(e, t, d, d > 4 || e.rushing > 0, alive, face);
    }
    if (wolf && see && d < 5) circle(Math.max(-0.7, Math.min(1.2, (2.55 - d) * 1.8)), 0.8);
    else if (d > 3.2 || !see || Math.abs(t.y - e.y) > SWING_TALL) this.close(e, t, d, false, alive, face);
    else circle(Math.max(-0.5, Math.min(1.1, (2.05 - d) * 2.4)), 0.6);
  }

  /** 상대에게 다가간다. 가까워지면 제 편이 없는 쪽으로 돌아 들어가 둘러싼다. 닿을 길이 없으면 몸을 숨긴다. */
  private close(e: Ent, t: Goal, d: number, run: boolean, alive: Ent[], face: () => void): void {
    const m = e.mind!, w = this.world;
    if (m.barred > w.tick && m.barFrom === t.id) return this.lurk(e, t, face);
    if (!isBeast(e.kind) && d > 1.3 && d < 6) {
      const side = this.gapSide(e, t, alive);
      if (side) {
        const a = Math.atan2(e.z - t.z, e.x - t.x) + side * 0.75, r = Math.max(1, d * 0.62), x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r, y = w.floor(x, z);
        if (Math.abs(y - e.y) < 0.8 && w.clear(x, z, y) && this.fight.nav.straight(e.x, e.z, x, z)) {
          const l = Math.hypot(x - e.x, z - e.z) || 1;
          return this.legs.toward(e, (x - e.x) / l, (z - e.z) / l, run, t.id);
        }
      }
    }
    if (this.walk(e, t.x, t.z, t.y, run, t.id, true)) return;
    m.barred = w.tick + 25;
    m.barFrom = t.id;
    m.spot = null;
    this.lurk(e, t, face);
  }

  /** 상대 둘레에서 가까운 제 편이 몰린 반대쪽. 비켜 돌 까닭이 없으면 0. */
  private gapSide(e: Ent, t: Goal, alive: Ent[]): number {
    const a = Math.atan2(e.z - t.z, e.x - t.x);
    const n = alive.filter((q) => !STATS[q.kind].ranged).length;
    let near = Math.min(1.9, (Math.PI * 1.7) / Math.max(1, n)), side = 0;
    for (const q of alive) {
      if (q === e || STATS[q.kind].ranged || gap(q, t) > 3.4) continue;
      const k = turnGap(a, Math.atan2(q.z - t.z, q.x - t.x));
      if (Math.abs(k) < near) (near = Math.abs(k)), (side = k > 0 || (k === 0 && e.id > q.id) ? -1 : 1);
    }
    return side;
  }

  /** 마지막으로 본 자리에 왔는데 없다. 둘러보며 찾는다. */
  private search(e: Ent): void {
    e.eyes = true;
    if ((this.world.tick + e.id * 7) % 26 === 0) e.scan = e.yaw + this.fight.dice.range(0.8, 1.6) * e.mind!.side;
    this.legs.scan(e, 0.11);
  }

  /** 닿을 길이 없다. 상대의 눈이 닿지 않는 데로 물러나 기다린다. */
  private lurk(e: Ent, t: Goal, face: () => void): void {
    const m = e.mind!, w = this.world;
    if (!this.fight.sees(t, e)) return face();
    if (!m.spot && w.tick >= m.spotTil) (m.spotTil = w.tick + 45), (m.spot = this.legs.cover(e, t));
    if (!m.spot || !this.walk(e, m.spot.x, m.spot.z, m.spot.y, true, -e.id)) face();
  }

  /** 활잡이: 상대가 보이고 알맞게 먼 자리로 간다. 갈 자리가 없으면 false. */
  private nock(e: Ent, t: Goal, alive: Ent[], see: boolean): boolean {
    const m = e.mind!, w = this.world, d = gap(e, t);
    if (!see || d < 3) {
      if (m.spot && gap(e, m.spot) < 0.4) m.spot = null;
      if (t.live && w.tick >= m.spotTil) (m.spotTil = w.tick + 28 + (e.id % 5)), (m.spot = this.legs.perch(e, t, alive));
      if (m.spot && this.walk(e, m.spot.x, m.spot.z, m.spot.y, d < 3 || gap(e, m.spot) > 4, -e.id)) return true;
      if (see) return false;
    }
    if (m.barred > w.tick) return false;
    if (this.walk(e, t.x, t.z, t.y, d > 9, t.id, true)) return true;
    m.barred = w.tick + 25;
    return false;
  }
}
