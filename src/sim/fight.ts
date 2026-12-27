// 전투: 공격 판정, 적의 눈과 머리, 모험 상태와 전투 상태의 전환 (docs/design.md 7, 8장).
// 몸을 옮기는 일은 world.ts가 한다. 여기서는 적의 조작을 대신 넣고, 맞은 결과를 계산한다.

import { heightAt } from "./map";
import { Nav } from "./nav";
import { Dice } from "./rng";
import { FALL_UNIT, HOP_CHANCE, POTIONS, qualityOf, ROUND_TICKS, SLOW_START_TICKS, STATS, SURPRISE_TICKS } from "./rules";
import { DT, type Kind, type ShotState } from "./types";
import { topAt, yawOf, type Ent, type World } from "./world";

export const HURT_TICKS = 10;
/** 한 번 맞은 플레이어가 다시 맞지 않는 시간. 여럿에게 둘러싸여도 한꺼번에 무너지지 않는다. */
const MERCY_TICKS = 14;
/** 발 높이가 이보다 많이 다르면 무기가 닿지 않는다. */
const SWING_TALL = 0.9;
/** 캐릭터끼리 겹치지 않는 거리. */
const APART = 0.5;

const SIGHT = 7.5;
/** 시야의 폭: 앞을 기준으로 이 각도의 코사인. 좌우 65도. */
const SIGHT_COS = 0.42;
/** 덤불 속에 있으면 이 안에서만 보인다. */
const BUSH_SIGHT = 2.2;
/** 가만히 있을 때, 걸을 때, 뛸 때 소리가 들리는 거리. */
const HEAR = { still: 0.8, walk: 1.7, run: 4.5 };
/** 싸움에 휘말리는 거리와, 놓쳤다고 보는 거리. */
const JOIN = 9, LOSE = 15;
const LOSE_TICKS = 150;
/** 제자리에서 이보다 멀리는 쫓지 않는다. */
const LEASH = 24;
/** 한 사람에게 동시에 달려드는 근접병의 수. */
const CROWD = 3;
const ARROW_SPEED = 11;
const ARROW_STAY = 240;

interface Swing {
  n: number;
  t: number;
  len: number;
  /** 겨눈 방향. */
  dx: number;
  dz: number;
  /** 이어서 또 휘두르려고 눌러 두었다. */
  more: boolean;
}

interface Mind {
  group: Group;
  homeX: number;
  homeZ: number;
  homeYaw: number;
  /** 움직이기 전까지 남은 틱 (기습, 우선권). */
  delay: number;
  /** 다음 공격까지 남은 틱. */
  wait: number;
  /** 도는 방향. */
  side: number;
  sideFor: number;
  /** 다시 물러날 수 있을 때까지 남은 틱. */
  hop: number;
  /** 한눈팔 때까지 남은 틱. */
  idle: number;
}

interface Group {
  state: "calm" | "fight" | "back";
  foes: Ent[];
  /** 싸움에 든 플레이어들. */
  with: Set<number>;
  lost: number;
}

/** 전투에 쓰는, 화면에 보내지 않는 몸의 상태. */
export interface Body {
  hp: number;
  maxHp: number;
  pace: number;
  swing: Swing | null;
  blow: number;
  hurt: number;
  mercy: number;
  /** 밀리는 속도 (틱당 칸). */
  kx: number;
  kz: number;
  downFor: number;
  bonus: number;
  potions: number;
  xp: number;
  saves: [number, number];
  /** 스스로 무기를 뽑았다. */
  drawn: boolean;
  /** 싸움이 끝나고 무기를 넣기까지 남은 틱. */
  sheathe: number;
  wary: number;
  stunned: boolean;
  /** 걷는 방향과 상관없이 상대를 보고 있다. */
  eyes: boolean;
  mind: Mind | null;
}

export function freshBody(kind: Kind): Body {
  const s = STATS[kind];
  return {
    hp: s.hp, maxHp: s.hp, pace: s.pace, swing: null, blow: 0, hurt: 0, mercy: 0, kx: 0, kz: 0, downFor: 0, bonus: 0, potions: s.foe ? 0 : POTIONS, xp: 0, saves: [0, 0],
    drawn: false, sheathe: 0, wary: 0, stunned: false, eyes: false, mind: null,
  };
}

interface Shot extends ShotState {
  by: number;
  left: number;
}

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export class Fight {
  private dice: Dice;
  private groups: Group[] = [];
  private shots: Shot[] = [];
  private nextShot = 1;
  private nav: Nav;

  constructor(private world: World, seed: number) {
    this.dice = new Dice(seed);
    this.nav = new Nav(world);
    this.spawnFoes();
  }

  private spawnFoes(): void {
    const byId = new Map<number, Group>();
    for (const f of this.world.map.foes ?? []) {
      let g = byId.get(f.group);
      if (!g) {
        g = { state: "calm", foes: [], with: new Set(), lost: 0 };
        byId.set(f.group, g);
        this.groups.push(g);
      }
      const e = this.world.addFoe(f.kind, f.x, f.z, f.yaw);
      e.mind = { group: g, homeX: f.x, homeZ: f.z, homeYaw: f.yaw, delay: 0, wait: 0, side: this.dice.d(2) === 1 ? 1 : -1, sideFor: 0, hop: 0, idle: 60 + this.dice.d(120) };
      g.foes.push(e);
    }
  }

  /** 적을 모두 치운다. 장면을 찍거나 다시 시작할 때 쓴다. */
  clearFoes(): void {
    for (const g of this.groups) for (const e of g.foes) this.world.ents.delete(e.id);
    this.groups = [];
    this.shots = [];
  }

  private players(): Ent[] {
    return [...this.world.ents.values()].filter((e) => !e.mind);
  }

  private inFight(p: Ent): boolean {
    return this.groups.some((g) => g.state === "fight" && g.with.has(p.id));
  }

  // ---- 플레이어의 행동

  draw(p: Ent): void {
    if (!this.inFight(p)) (p.drawn = p.mode !== "combat"), (p.sheathe = 0);
  }

  potion(p: Ent): void {
    if (p.potions <= 0 || p.bonus > 0 || p.hp >= p.maxHp) return;
    p.potions--;
    p.bonus = ROUND_TICKS;
    const v = Math.min(p.maxHp - p.hp, this.dice.roll(2, 4) + 2);
    p.hp += v;
    this.world.events.push({ kind: "heal", tick: this.world.tick, by: p.id, dmg: v, x: p.x, y: p.y, z: p.z });
  }

  reset(p: Ent): void {
    if (this.inFight(p) && p.hp > 0) return;
    this.clearFoes();
    this.players().forEach((q, i) => {
      const s = this.world.map.spawn, xp = q.xp;
      Object.assign(q, freshBody(q.kind), { xp, mode: "adventure", yaw: Math.PI });
      this.world.teleport(q.id, s.x + (i % 2) * 0.9, s.z + Math.floor(i / 2) * 0.9);
    });
    this.spawnFoes();
    this.world.events.push({ kind: "reset", tick: this.world.tick, by: p.id });
  }

  private strikeAt(e: Ent, dx: number, dz: number, n: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1e-4) (dx = -Math.sin(e.yaw)), (dz = -Math.cos(e.yaw));
    else (dx /= l), (dz /= l);
    const b = STATS[e.kind].blows[n];
    e.swing = { n, t: 0, len: b.len, dx, dz, more: false };
    e.yaw = yawOf(dx, dz);
    this.world.events.push({ kind: "windup", tick: this.world.tick, by: e.id, blow: n });
    if (!e.mind) this.scare(e, dx, dz);
  }

  /** 칼이 날아오는 쪽의 적이 물러날지 정한다. 이미 휘두르고 있거나 기습당했으면 못 피한다. */
  private scare(p: Ent, dx: number, dz: number): void {
    for (const t of this.world.ents.values()) {
      const m = t.mind, d = gap(p, t);
      if (!m || t.hp <= 0 || m.group.state !== "fight" || m.delay > 0 || m.hop > 0 || t.swing || t.hurt > 0 || !t.grounded || d > STATS[p.kind].reach) continue;
      if (((t.x - p.x) * dx + (t.z - p.z) * dz) / (d || 1) < 0.7 || this.dice.next() > HOP_CHANCE) continue;
      m.hop = ROUND_TICKS;
      m.wait = Math.max(m.wait, 12);
      this.world.hop(t, (t.x - p.x) / (d || 1), (t.z - p.z) / (d || 1));
    }
  }

  private think1(p: Ent): void {
    const i = p.input, able = p.hp > 0 && p.roll <= 0 && p.grounded;
    const ax = (i.ax ?? p.x) - p.x, az = (i.az ?? p.z) - p.z;
    if (p.mode === "combat" && able && !p.swing && Math.hypot(i.mx, i.mz) < 0.05 && Math.hypot(ax, az) > 0.2) p.yaw = yawOf(ax, az);
    if (!i.attack || !able) return;
    if (p.swing) {
      if (p.swing.t >= 3) p.swing.more = true;
      return;
    }
    if (p.mode !== "combat") {
      // 모험 상태의 클릭은 조사다. 적을 콕 집었을 때만 무기를 뽑아 덤빈다.
      const foe = [...this.world.ents.values()].some((e) => e.mind && e.hp > 0 && Math.hypot(e.x - (i.ax ?? 1e9), e.z - (i.az ?? 1e9)) < 0.9);
      if (!foe) return;
      p.drawn = true;
      p.mode = "combat";
    }
    this.strikeAt(p, ax, az, 0);
  }

  /** 틱의 앞부분: 누가 무엇을 하려는지 정한다. */
  think(): void {
    for (const p of this.players()) this.think1(p);
    for (const g of this.groups) this.thinkGroup(g);
    for (const e of this.world.ents.values()) {
      if (e.hurt > 0) e.hurt--;
      if (e.mercy > 0) e.mercy--;
      if (e.bonus > 0) e.bonus--;
      if (e.hp <= 0) e.downFor++;
      if (e.swing) this.advance(e, e.swing);
    }
  }

  /** 휘두르기를 한 틱 나아간다. */
  private advance(e: Ent, s: Swing): void {
    const st = STATS[e.kind], b = st.blows[s.n];
    s.t++;
    // 적은 닿기 조금 전까지 상대를 따라 겨눈다. 그 뒤에 비키면 피할 수 있다.
    if (e.mind && s.t < b.hit - (st.ranged ? 4 : 7)) {
      const t = this.targetOf(e);
      if (t) {
        const d = gap(e, t) || 1, lead = st.ranged ? (d / ARROW_SPEED) * 0.6 : 0, vx = (t.input.mx * t.speed) / (Math.hypot(t.input.mx, t.input.mz) || 1), vz = (t.input.mz * t.speed) / (Math.hypot(t.input.mx, t.input.mz) || 1);
        const dx = t.x + vx * lead - e.x, dz = t.z + vz * lead - e.z, l = Math.hypot(dx, dz) || 1;
        s.dx = dx / l;
        s.dz = dz / l;
        e.yaw = yawOf(s.dx, s.dz);
      }
    }
    // 휘두르며 한 걸음 내디딘다
    if (s.t === b.hit - 2 && !st.ranged) (e.kx += s.dx * 0.07), (e.kz += s.dz * 0.07);
    if (s.t === b.hit) {
      this.world.events.push({ kind: "swing", tick: this.world.tick, by: e.id, blow: s.n, x: e.x, y: e.y, z: e.z, yaw: e.yaw });
      if (st.ranged) this.shoot(e, s);
      else {
        const t = this.reached(e, s);
        if (t) this.strike(e, t, s.dx, s.dz, b.push);
      }
    }
    if (s.more && s.t >= b.chain) {
      const i = e.input;
      this.strikeAt(e, (i.ax ?? e.x + s.dx) - e.x, (i.az ?? e.z + s.dz) - e.z, (s.n + 1) % st.blows.length);
    } else if (s.t >= s.len) {
      e.swing = null;
    }
  }

  /** 휘두른 자리에 있는 상대 하나. 기본 공격은 한 대상만 노리고 아군은 지나친다. 겨눈 쪽에 가까운 상대가 먼저다. */
  private reached(e: Ent, s: Swing): Ent | null {
    const st = STATS[e.kind];
    let best: Ent | null = null, score = 1e9;
    for (const t of this.world.ents.values()) {
      if (t.hp <= 0 || !t.mind === !e.mind || Math.abs(t.y - e.y) > SWING_TALL) continue;
      const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz), a = Math.acos(Math.max(-1, Math.min(1, (dx * s.dx + dz * s.dz) / (d || 1))));
      if (d > st.reach || (a > st.arc && d > 0.45)) continue;
      const v = d + a * 0.7;
      if (v < score) (score = v), (best = t);
    }
    return best;
  }

  /** 닿은 공격의 결과. 닿으면 맞고, d20은 타격의 질을 정한다. */
  private strike(a: Ent, t: Ent, dx: number, dz: number, push: number): void {
    const w = this.world, at = { x: t.x, y: t.y + 0.55, z: t.z };
    if (t.safe) return void w.events.push({ kind: "dodge", tick: w.tick, by: t.id, dmg: 0, ...at });
    if (t.mercy > 0) return;
    const s = STATS[a.kind], ac = STATS[t.kind].ac;
    // 눈치채지 못했거나 기습당한 상대에게는 유리함: 두 번 굴려 높은 눈을 쓴다
    const g = t.mind?.group, unaware = !!g && (g.state !== "fight" || t.stunned);
    let die = this.dice.d(20);
    if (unaware) die = Math.max(die, this.dice.d(20));
    const quality = qualityOf(die, s.hit, ac);
    const full = this.dice.roll(s.dice[0] * (quality === "crit" ? 2 : 1), s.dice[1]) + s.mod;
    const dmg = quality === "graze" ? Math.max(1, Math.floor(full / 2)) : full;
    if (g && g.state !== "fight" && !a.mind) this.engage(g, a, g.state === "calm");
    t.hp = Math.max(0, t.hp - dmg);
    // push만큼 밀려나도록 처음 속도를 정한다 (틱마다 0.7배로 줄어든다)
    const k = push * 0.3 * (quality === "graze" ? 0.4 : 1);
    t.kx += dx * k;
    t.kz += dz * k;
    if (t.mind) {
      // 제대로 맞으면 하던 공격이 끊긴다. 스치면 버틴다.
      if (quality !== "graze") (t.swing = null), (t.hurt = HURT_TICKS), (t.mind.wait = Math.max(t.mind.wait, 18));
    } else t.mercy = MERCY_TICKS;
    w.events.push({ kind: "hit", tick: w.tick, by: a.id, to: t.id, die, bonus: s.hit, ac, quality, dmg, kill: t.hp <= 0, ...at });
    if (t.hp <= 0) this.fell(t);
  }

  private fell(t: Ent): void {
    t.swing = null;
    t.hurt = 0;
    t.roll = 0;
    t.downFor = 0;
    t.stunned = false;
    t.wary = 0;
    t.saves = [0, 0];
  }

  /** 높은 데서 떨어졌다. 10피트마다 1d6. */
  landed(e: Ent, drop: number): void {
    const n = Math.floor(drop / FALL_UNIT);
    if (n < 1 || e.hp <= 0) return;
    const dmg = this.dice.roll(n, 6);
    e.hp = Math.max(0, e.hp - dmg);
    this.world.events.push({ kind: "fallDamage", tick: this.world.tick, by: e.id, dmg, x: e.x, y: e.y + 0.55, z: e.z });
    if (e.hp <= 0) this.fell(e);
  }

  // ---- 화살

  private shoot(e: Ent, s: Swing): void {
    const t = this.targetOf(e), d = t ? Math.max(1, gap(e, t)) : 6, y = e.y + 0.55;
    const v = ARROW_SPEED * DT, rise = t ? ((t.y + 0.5 - y) / d) * v : 0;
    this.shots.push({ id: this.nextShot++, by: e.id, x: e.x + s.dx * 0.4, y, z: e.z + s.dz * 0.4, dx: s.dx * v, dy: rise, dz: s.dz * v, stuck: false, left: 60 });
  }

  private flyShots(): void {
    const w = this.world;
    for (const s of this.shots) {
      s.left--;
      if (s.stuck) continue;
      for (let i = 0; i < 2 && !s.stuck && s.left > 0; i++) {
        s.x += s.dx / 2;
        s.y += s.dy / 2;
        s.z += s.dz / 2;
        for (const t of w.ents.values()) {
          if (t.mind || t.hp <= 0 || Math.hypot(t.x - s.x, t.z - s.z) > 0.32 || s.y < t.y - 0.1 || s.y > t.y + 1.05) continue;
          // 구르는 사람은 빗나가고 화살은 계속 날아간다
          if (t.safe) continue;
          const by = w.ents.get(s.by), l = Math.hypot(s.dx, s.dz) || 1;
          if (by) this.strike(by, t, s.dx / l, s.dz / l, STATS[by.kind].blows[0].push);
          s.left = 0;
          break;
        }
        if (s.left > 0 && (s.y <= heightAt(w.map, s.x, s.z) || w.blocks(s.x, s.z)?.some((b) => !b.shape.soft && topAt(b, s.x, s.z) > s.y))) {
          s.stuck = true;
          s.left = ARROW_STAY;
        }
      }
    }
    this.shots = this.shots.filter((s) => s.left > 0);
  }

  shotStates(): ShotState[] {
    return this.shots.map((s) => ({ id: s.id, x: s.x, y: s.y, z: s.z, dx: s.dx, dy: s.dy, dz: s.dz, stuck: s.stuck }));
  }

  // ---- 적

  private targetOf(e: Ent): Ent | null {
    let best: Ent | null = null;
    for (const id of e.mind!.group.with) {
      const p = this.world.ents.get(id);
      if (p && p.hp > 0 && (!best || gap(e, p) < gap(e, best))) best = p;
    }
    return best;
  }

  /** a의 눈에 b가 보이는가. 땅과 물건이 가린다. 방향은 따지지 않는다. */
  sees(a: Ent, b: Ent): boolean {
    const d = gap(a, b), n = Math.ceil(d / 0.3), y0 = a.y + 0.75, y1 = b.y + 0.7;
    for (let i = 1; i < n; i++) {
      const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = y0 + (y1 - y0) * k;
      if (heightAt(this.world.map, x, z) > y) return false;
      if (this.world.blocks(x, z)?.some((q) => !q.shape.soft && topAt(q, x, z) > y)) return false;
    }
    return true;
  }

  /** 싸움이 시작된다. 우선권 주사위를 굴린다. */
  private engage(g: Group, p: Ent, surprise: boolean): void {
    const you = this.dice.d(20) + STATS[p.kind].dex, foe = this.dice.d(20) + STATS[g.foes[0].kind].dex, first = surprise || you >= foe;
    g.state = "fight";
    g.lost = 0;
    g.with.add(p.id);
    for (const e of g.foes) {
      if (e.hp <= 0) continue;
      e.wary = 1;
      e.mind!.delay = (surprise ? SURPRISE_TICKS : first ? SLOW_START_TICKS : 4) + this.dice.d(12);
      e.mind!.wait = this.dice.d(20);
      e.stunned = surprise;
    }
    this.world.events.push({ kind: "initiative", tick: this.world.tick, by: p.id, you, foe, surprise, first });
  }

  private finish(g: Group, won: boolean): void {
    const ps = [...g.with].map((id) => this.world.ents.get(id)).filter((p): p is Ent => !!p);
    const xp = won ? g.foes.reduce((n, e) => n + STATS[e.kind].xp, 0) : 0;
    g.state = won ? "calm" : "back";
    g.with.clear();
    for (const e of g.foes) (e.wary = 0), (e.stunned = false), (e.eyes = false);
    for (const p of ps) {
      const share = Math.floor(xp / ps.length);
      p.xp += share;
      p.drawn = false;
      p.sheathe = 24;
      this.world.events.push({ kind: "end", tick: this.world.tick, by: p.id, won, xp: share });
    }
  }

  private thinkGroup(g: Group): void {
    const alive = g.foes.filter((e) => e.hp > 0), w = this.world;
    for (const e of g.foes) e.input = { mx: 0, mz: 0, run: false };
    if (g.state !== "fight") {
      if (!alive.length) return;
      for (const e of alive) this.watch(g, e);
      return;
    }
    if (!alive.length) return this.finish(g, true);

    // 가까이 온 일행은 싸움에 든다
    const ps = this.players().filter((p) => p.hp > 0);
    for (const p of ps) if (!g.with.has(p.id) && alive.some((e) => gap(e, p) < JOIN && this.sees(e, p))) g.with.add(p.id);
    const inIt = ps.filter((p) => g.with.has(p.id));
    if (!inIt.length) return this.finish(g, false);
    // 따돌렸는지: 아무도 가까이서 보지 못한 채로 시간이 흐르면 포기한다
    if (w.tick % 5 === 0) {
      const held = alive.some((e) => inIt.some((p) => gap(e, p) < LOSE && this.sees(e, p))) && alive.some((e) => Math.hypot(e.x - e.mind!.homeX, e.z - e.mind!.homeZ) < LEASH);
      g.lost = held ? 0 : g.lost + 5;
      if (g.lost > LOSE_TICKS) return this.finish(g, false);
    }
    for (const e of alive) this.battle(g, e, alive);
  }

  /** 싸우지 않을 때: 제자리를 지키며 둘레를 살핀다. */
  private watch(g: Group, e: Ent): void {
    const m = e.mind!, w = this.world, away = Math.hypot(e.x - m.homeX, e.z - m.homeZ);
    e.eyes = false;
    if (away > 0.6) this.walk(e, m.homeX, m.homeZ, false, -e.id);
    else {
      if (g.state === "back" && g.foes.every((q) => q.hp <= 0 || Math.hypot(q.x - q.mind!.homeX, q.z - q.mind!.homeZ) <= 0.6)) g.state = "calm";
      // 이따금 고개를 돌린다
      if (--m.idle <= 0) {
        m.idle = 70 + this.dice.d(130);
        e.yaw = m.homeYaw + this.dice.range(-0.6, 0.6);
      }
    }
    if ((w.tick + e.id) % 3) return;
    let gain = -0.04;
    for (const p of this.players()) {
      const d = gap(e, p);
      if (p.hp <= 0 || d > SIGHT) continue;
      const cos = ((p.x - e.x) * -Math.sin(e.yaw) + (p.z - e.z) * -Math.cos(e.yaw)) / (d || 1);
      const sight = w.inBush(p.x, p.z, p.y) ? BUSH_SIGHT : SIGHT, hear = p.speed < 0.3 ? HEAR.still : p.speed > 4.2 ? HEAR.run : HEAR.walk;
      const seen = d < sight && cos > SIGHT_COS && this.sees(e, p);
      if (!seen && d > hear) continue;
      // 가까울수록 빨리 알아챈다
      gain = Math.max(gain, seen ? 0.09 + 0.22 * (1 - d / SIGHT) : 0.12);
      if (e.wary > 0.35) e.yaw = yawOf(p.x - e.x, p.z - e.z);
      if (e.wary + gain >= 1) return this.engage(g, p, false);
    }
    e.wary = Math.max(0, Math.min(1, e.wary + gain));
  }

  private walk(e: Ent, x: number, z: number, run: boolean, key: number): void {
    const d = this.nav.toward(key, e.x, e.z, x, z);
    if (d) e.input = { mx: d[0], mz: d[1], run };
  }

  private battle(g: Group, e: Ent, alive: Ent[]): void {
    const m = e.mind!, st = STATS[e.kind], t = this.targetOf(e);
    if (!t) return;
    const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1;
    if (m.delay > 0) {
      m.delay--;
      if (!e.stunned && !e.swing) e.yaw = yawOf(dx, dz);
      if (m.delay === 0) e.stunned = false;
      return;
    }
    if (m.wait > 0) m.wait--;
    if (m.hop > 0) m.hop--;
    if (e.swing || e.hurt > 0 || !e.grounded) return;
    if (--m.sideFor <= 0) {
      m.sideFor = 30 + this.dice.d(50);
      m.side = this.dice.d(2) === 1 ? 1 : -1;
    }
    const see = this.sees(e, t);
    e.eyes = false;
    const face = () => {
      e.eyes = true;
      e.yaw = yawOf(dx, dz);
    };
    /** 상대를 보며 옆으로 돈다. out이 양수면 물러서면서. */
    const circle = (out: number, speed: number) => {
      face();
      const mx = (-dz * m.side - dx * out) / d, mz = (dx * m.side - dz * out) / d, l = Math.hypot(mx, mz) || 1;
      // 막혔으면 다음 틱부터 반대로 돈다
      if (!this.world.free(e, e.x + (mx / l) * 0.2, e.z + (mz / l) * 0.2)) (m.side = -m.side), (m.sideFor = 40);
      e.input = { mx: (mx / l) * speed, mz: (mz / l) * speed, run: false };
    };
    if (st.ranged) {
      if (!see || d > 7.2) this.walk(e, t.x, t.z, d > 9, t.id);
      else if (m.wait <= 0) {
        this.strikeAt(e, dx, dz, 0);
        m.wait = st.blows[0].len + 14 + this.dice.d(30);
      } else if (d < 3.4) circle(1.6, 0.95);
      else circle(0, 0.4);
      return;
    }
    const busy = alive.filter((q) => q !== e && q.swing && !STATS[q.kind].ranged && this.targetOf(q) === t).length;
    if (m.wait <= 0 && busy < CROWD) {
      if (d < st.reach * 0.85 && Math.abs(t.y - e.y) < SWING_TALL) {
        this.strikeAt(e, dx, dz, 0);
        m.wait = st.blows[0].len + 6 + this.dice.d(28);
      } else this.walk(e, t.x, t.z, d > 4, t.id);
    } else if (d > 3.2 || !see) this.walk(e, t.x, t.z, false, t.id);
    else circle(d < 1.7 ? 1.1 : d > 2.4 ? -0.5 : 0, 0.6);
  }

  // ---- 틱의 뒷부분

  settle(): void {
    this.flyShots();
    this.spread();
    for (const p of this.players()) {
      if (p.hp <= 0) this.dying(p);
      if (p.sheathe > 0) p.sheathe--;
      p.mode = p.hp > 0 && (this.inFight(p) || p.drawn || p.sheathe > 0) ? "combat" : "adventure";
    }
    for (const g of this.groups) for (const e of g.foes) e.mode = g.state === "fight" ? "combat" : "adventure";
  }

  /** 캐릭터끼리 겹치지 않게 벌린다. 구르거나 뛰어넘는 중이면 지나친다. */
  private spread(): void {
    const es = [...this.world.ents.values()].filter((e) => e.hp > 0 && e.roll <= 0 && e.grounded);
    for (let i = 0; i < es.length; i++)
      for (let j = i + 1; j < es.length; j++) {
        const a = es[i], b = es[j], d = gap(a, b);
        if (d >= APART || Math.abs(a.y - b.y) > 0.7) continue;
        const k = Math.min(0.06, (APART - d) / 2), nx = d > 1e-3 ? (a.x - b.x) / d : 1, nz = d > 1e-3 ? (a.z - b.z) / d : 0;
        for (const [e, s] of [[a, k], [b, -k]] as const) if (this.world.free(e, e.x + nx * s, e.z + nz * s)) (e.x += nx * s), (e.z += nz * s);
      }
  }

  /** 쓰러진 플레이어의 죽음 내성: 한 라운드에 한 번. 성공 셋이면 숨을 돌려 일어난다. */
  private dying(p: Ent): void {
    if (p.saves[1] >= 3 || p.downFor === 0 || p.downFor % ROUND_TICKS) return;
    const die = this.dice.d(20), ok = die >= 10;
    if (die === 20) p.saves[0] = 3;
    else if (ok) p.saves[0]++;
    else p.saves[1] = Math.min(3, p.saves[1] + (die === 1 ? 2 : 1));
    const up = p.saves[0] >= 3;
    this.world.events.push({ kind: "save", tick: this.world.tick, by: p.id, die, ok, result: up ? "up" : p.saves[1] >= 3 ? "dead" : "" });
    if (up) (p.hp = 1), (p.saves = [0, 0]), (p.mercy = 60);
  }
}
