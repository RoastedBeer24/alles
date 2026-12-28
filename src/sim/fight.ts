// 전투: 공격 판정, 적의 눈과 머리, 모험 상태와 전투 상태의 전환 (docs/design.md 7, 8장).
// 몸을 옮기는 일은 world.ts가 한다. 여기서는 적의 조작을 대신 넣고, 맞은 결과를 계산한다.

import { ITEMS, LEVEL_HP, levelFor, LOOT_REACH, type Gear, type ItemId, type Loot, rollLoot, sheetOf, type Sheet, SPARE_GOLD, START_GEAR, SURGE } from "./items";
import { heightAt } from "./map";
import { Nav } from "./nav";
import { Dice } from "./rng";
import { FALL_UNIT, HOP_CHANCE, lockOf, LOSE_TRACK_TICKS, ORDER_RUSH, PACK_RANGE, PARRY, POTIONS, qualityOf, STAMINA, REMEMBER_TICKS, ROUND_TICKS, ROUT_TICKS, REST, SAVE_ROLL_TICKS, SEARCH, SHIELD_RANGE, SLOW_START_TICKS, SNEAK, stillOf, STATS, SURPRISE_TICKS, TRIP, TURN, WITS } from "./rules";
import { DT, type Kind, type ShotState, type SimEvent } from "./types";
import { ROLL_COOLDOWN_TICKS, topAt, turnGap, turnTo, yawOf, type Ent, type World } from "./world";

export const HURT_TICKS = 10;
/** 한 번 맞은 플레이어가 다시 맞지 않는 시간. 여럿에게 둘러싸여도 한꺼번에 무너지지 않는다. */
const MERCY_TICKS = 14;
/** 발 높이가 이보다 많이 다르면 무기가 닿지 않는다. */
const SWING_TALL = 0.9;
/** 캐릭터끼리 겹치지 않는 거리. */
const APART = 0.5;

/** 덤불 속에 있으면 이 안에서만 보인다. */
const BUSH_SIGHT = 2.2;
/** 걸을 때, 뛸 때 소리가 들리는 거리. */
const HEAR = { walk: 1.7, run: 4.5 };
/** 싸움에 휘말리는 거리와, 놓쳤다고 보는 거리. */
const JOIN = 9, LOSE = 15;
const LOSE_TICKS = 150;
/** 제자리에서 이보다 멀리는 쫓지 않는다. */
const LEASH = 24;
/** 한 사람에게 동시에 달려드는 근접병의 수. */
const CROWD = 3;
/** 늑대는 한 마리씩만 달려들고 나머지는 둘레를 돈다. */
const WOLF_CROWD = 1;
const ARROW_SPEED = 11;
const ARROW_STAY = 240;

interface Swing {
  n: number;
  t: number;
  len: number;
  /** 겨눈 방향. */
  dx: number;
  dz: number;
  /** 한 틱에 나아가는 양. 무기의 무게, 모자란 스태미나, 행동 연쇄가 바꾼다. */
  rate: number;
  /** 아직 한 틱을 못 채운 나머지. */
  part: number;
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
  /** 기술마다 다시 쓸 수 있는 틱 (world.tick 기준). */
  ready: number[];
  /** 도는 방향. */
  side: number;
  sideFor: number;
  /** 플레이어 id → 그 플레이어가 마지막으로 본 틱. */
  spotted: Map<number, number>;
  /** 다시 물러날 수 있을 때까지 남은 틱. */
  hop: number;
  /** 한눈팔 때까지 남은 틱. */
  idle: number;
  /** 숨어 있으면 은신 판정의 값, 드러났으면 0. */
  hidden: number;
  /** 숨은 적을 다시 찾아볼 수 있는 틱. */
  search: number;
}

interface Group {
  state: "calm" | "fight" | "back";
  foes: Ent[];
  /** 싸움에 든 플레이어들. */
  with: Set<number>;
  /** 플레이어 id → 이 무리에게 굴린 은신 판정. */
  veil: Map<number, { ok: boolean; tick: number }>;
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
  /** 넘어져 있는 남은 틱. */
  prone: number;
  /** 타격의 충격으로 굳어 있는 남은 틱. */
  stop: number;
  /** 뛰어드는 남은 틱과 틱마다의 거리. */
  fly: number;
  flyX: number;
  flyZ: number;
  /** 호령을 듣고 서두르는 남은 틱. */
  rushing: number;
  /** 밀리는 속도 (틱당 칸). */
  kx: number;
  kz: number;
  downFor: number;
  bonus: number;
  potions: number;
  stamina: number;
  winded: boolean;
  /** 스태미나가 차오르기 시작할 때까지 남은 틱. */
  rest: number;
  xp: number;
  level: number;
  gold: number;
  gear: Gear | null;
  bag: ItemId[];
  /** 레벨과 장비를 셈한 숫자. 둘 중 하나가 바뀔 때 다시 셈한다. */
  sheet: Sheet;
  /** 행동 연쇄가 이어지는 남은 틱. */
  surging: number;
  surgeReady: boolean;
  /** 쓰러뜨리면 나오는 장비와, 쓰러진 뒤 뒤질 수 있는 것. */
  carry: ItemId[];
  spoils: Loot | null;
  saves: [number, number];
  /** 구르고 있는 죽음 내성 주사위의 눈. 없으면 0. */
  die: number;
  /** 스스로 무기를 뽑았다. */
  drawn: boolean;
  /** 싸움이 끝나고 무기를 넣기까지 남은 틱. */
  sheathe: number;
  sneak: boolean;
  /** 받아치기를 기다리는 남은 틱, 받아친 동작의 남은 틱, 반응을 다시 쓸 수 있을 때까지의 틱. */
  parry: number;
  parried: number;
  react: number;
  /** 쉬기 시작한 뒤 흐른 틱. 0이면 쉬지 않는다. */
  resting: number;
  rests: number;
  sightK: number;
  wary: number;
  seenBy: number[];
  stunned: boolean;
  /** 걷는 방향과 상관없이 상대를 보고 있다. */
  eyes: boolean;
  mind: Mind | null;
}

export function freshBody(kind: Kind): Body {
  const s = STATS[kind], gear = s.foe ? null : { ...START_GEAR };
  return {
    level: 1, gold: 0, gear, bag: [], sheet: sheetOf(kind, 1, gear), surging: 0, surgeReady: true, carry: [], spoils: null,
    hp: s.hp, maxHp: s.hp, pace: s.pace, swing: null, blow: 0, hurt: 0, mercy: 0, prone: 0, fly: 0, flyX: 0, flyZ: 0, rushing: 0, stop: 0, kx: 0, kz: 0, downFor: 0, bonus: 0, potions: s.foe ? 0 : POTIONS, xp: 0, saves: [0, 0], die: 0, stamina: STAMINA.max, winded: false, rest: 0,
    drawn: false, sheathe: 0, wary: 0, seenBy: [], stunned: false, eyes: false, mind: null,
    sneak: false, parry: 0, parried: 0, react: 0, resting: 0, rests: s.foe ? 0 : REST.times, sightK: 1,
  };
}

interface Shot extends ShotState {
  /** 쏜 기술. */
  blow: number;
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
        g = { state: "calm", foes: [], with: new Set(), veil: new Map(), lost: 0 };
        byId.set(f.group, g);
        this.groups.push(g);
      }
      const e = this.world.addFoe(f.kind, f.x, f.z, f.yaw);
      e.mind = { group: g, homeX: f.x, homeZ: f.z, homeYaw: f.yaw, delay: 0, wait: 0, ready: [], side: this.dice.d(2) === 1 ? 1 : -1, sideFor: 0, spotted: new Map(), hop: 0, idle: 60 + this.dice.d(120), hidden: f.hide ? Math.max(12, Math.min(18, 6 + this.dice.d(20))) : 0, search: 0 };
      e.carry = f.carry ?? [];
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

  /** 숨기, 쉬기, 받아치기를 그만두게 하는 일이 생겼다. */
  rouse(p: Ent): void {
    p.sneak = false;
    if (p.parry > 0) (p.parry = 0), (p.react = PARRY.miss);
    p.parried = 0;
    if (p.resting > 0) (p.resting = 0), this.restSays(p, "stop");
  }

  sneak(p: Ent): void {
    if (p.sneak) return void (p.sneak = false);
    if (this.inFight(p) || !p.grounded || p.roll > 0) return;
    this.rouse(p);
    // 뽑아 든 무기는 넣는다
    p.drawn = false;
    p.sheathe = 0;
    p.swing = null;
    p.sneak = true;
  }

  /** 받아치기: 잠깐 무기를 세운다. 그 사이에 맞으면 막아 낸다. */
  parry(p: Ent): void {
    if (p.mode !== "combat" || p.react > 0 || p.parry > 0 || !p.grounded || p.roll > 0 || p.prone > 0) return;
    p.swing = null;
    p.parry = PARRY.window;
    this.world.events.push({ kind: "brace", tick: this.world.tick, by: p.id, x: p.x, y: p.y, z: p.z });
  }

  private restSays(p: Ent, why: Extract<SimEvent, { kind: "rest" }>["why"]): void {
    this.world.events.push({ kind: "rest", tick: this.world.tick, by: p.id, why });
  }

  /** 가까이에 있거나 낌새를 챈 적이 있는가. */
  private uneasy(p: Ent): boolean {
    return this.groups.some((g) => g.foes.some((e) => e.hp > 0 && gap(e, p) < (e.wary > 0.12 ? 12 : REST.near)));
  }

  rest(p: Ent): void {
    if (p.resting > 0) return this.rouse(p);
    if (!p.grounded || p.roll > 0) return;
    if (p.mode === "combat") return this.restSays(p, "fight");
    if (p.rests <= 0) return this.restSays(p, "none");
    if (p.hp >= p.maxHp) return this.restSays(p, "full");
    if (this.uneasy(p)) return this.restSays(p, "near");
    p.sneak = false;
    p.resting = 1;
    this.restSays(p, "start");
  }

  /** 앉아 쉬는 동안. 움직이거나 적이 다가오면 그만두고, 끝까지 쉬면 레벨만큼 히트 다이스를 굴려 회복한다. */
  private doze(p: Ent): void {
    if (p.resting <= 0) return;
    const moved = p.resting > 8 && Math.hypot(p.input.mx, p.input.mz) > 0.1;
    if (moved || p.mode === "combat" || p.hp <= 0 || this.uneasy(p)) return this.rouse(p);
    if (++p.resting < REST.ticks) return;
    p.resting = 0;
    p.rests--;
    const dice = Array.from({ length: p.level }, () => this.dice.d(REST.die)), v = Math.min(p.maxHp - p.hp, dice.reduce((n, d) => n + d + REST.mod, 0));
    p.hp += v;
    this.world.events.push({ kind: "rested", tick: this.world.tick, by: p.id, dice, mod: REST.mod, dmg: v, x: p.x, y: p.y, z: p.z });
  }

  draw(p: Ent): void {
    if (!this.inFight(p)) this.rouse(p);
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
      const s = this.world.map.spawn, { xp, level, gold, gear, bag, sheet, maxHp } = q;
      // 레벨과 장비는 그대로 지니고 다시 시작한다
      Object.assign(q, freshBody(q.kind), { xp, level, gold, gear, bag, sheet, maxHp, hp: maxHp, potions: Math.max(q.potions, POTIONS), mode: "adventure", yaw: Math.PI });
      this.world.teleport(q.id, s.x + (i % 2) * 0.9, s.z + Math.floor(i / 2) * 0.9);
    });
    this.spawnFoes();
    this.world.events.push({ kind: "reset", tick: this.world.tick, by: p.id });
  }

  /** 행동 연쇄: 잠깐 동안 빠르게, 지치지 않고 휘두른다. */
  surge(p: Ent): void {
    if (p.level < 2 || !p.surgeReady || p.mode !== "combat") return;
    p.surgeReady = false;
    p.surging = SURGE.ticks;
    p.stamina = STAMINA.max;
    p.winded = false;
    if (p.swing) p.swing.rate = p.sheet.rate * SURGE.rate;
    this.world.events.push({ kind: "surge", tick: this.world.tick, by: p.id, x: p.x, y: p.y, z: p.z });
  }

  /** 시신을 뒤진다. at이 있으면 그 자리를 콕 집은 것이다. */
  loot(p: Ent, at?: { x: number; z: number }): boolean {
    if (p.mode === "combat" || !p.grounded || p.roll > 0 || p.resting > 0) return false;
    let best: Ent | null = null, near = LOOT_REACH;
    for (const e of this.world.ents.values()) {
      const d = gap(e, p);
      if (!e.spoils || d > near || Math.abs(e.y - p.y) > 1 || (at && gap(e, at) > 0.9)) continue;
      (best = e), (near = d);
    }
    if (!best) return false;
    const { gold, potions, items } = best.spoils!, has = (i: ItemId) => p.bag.includes(i) || Object.values(p.gear!).includes(i);
    const fresh = items.filter((i) => !has(i)), spare = items.filter(has);
    best.spoils = null;
    p.gold += gold + spare.length * SPARE_GOLD;
    p.potions += potions;
    // 이미 보낸 스냅샷을 건드리지 않게 새로 만든다
    if (fresh.length) p.bag = [...p.bag, ...fresh];
    if (near > 0.05) p.yaw = yawOf(best.x - p.x, best.z - p.z);
    this.world.events.push({ kind: "loot", tick: this.world.tick, by: p.id, gold: gold + spare.length * SPARE_GOLD, potions, items: fresh, spare, x: best.x, y: best.y, z: best.z });
    return true;
  }

  /** 가방의 장비로 바꾼다. 차고 있던 것은 가방으로 간다. */
  equip(p: Ent, item: ItemId): void {
    if (p.mode === "combat" || !p.gear || !p.bag.includes(item)) return;
    const slot = ITEMS[item].slot, old = p.gear[slot], i = p.bag.indexOf(item);
    p.bag = old ? p.bag.map((q, n) => (n === i ? old : q)) : p.bag.filter((q) => q !== item);
    p.gear = { ...p.gear, [slot]: item };
    p.sheet = sheetOf(p.kind, p.level, p.gear);
    this.world.events.push({ kind: "equip", tick: this.world.tick, by: p.id, item });
  }

  /** 경험치를 얻는다. 넘치면 레벨이 오르고 체력이 가득 찬다. */
  gain(p: Ent, xp: number): void {
    p.xp += xp;
    const to = levelFor(p.xp);
    while (p.level < to) {
      p.level++;
      p.maxHp += LEVEL_HP;
      p.hp = p.maxHp;
      p.sheet = sheetOf(p.kind, p.level, p.gear);
      this.world.events.push({ kind: "level", tick: this.world.tick, by: p.id, level: p.level, x: p.x, y: p.y, z: p.z });
    }
  }

  /** 스태미나를 쓴다. 바닥나면 숨이 찬다. */
  spend(p: Ent, n: number): void {
    p.rest = STAMINA.rest;
    p.stamina = Math.max(0, p.stamina - n);
    if (p.stamina > 0 || p.winded) return;
    p.winded = true;
    this.world.events.push({ kind: "tired", tick: this.world.tick, by: p.id });
  }

  private breathe(p: Ent): void {
    const calm = p.mode !== "combat";
    if (p.rest > 0) p.rest--;
    if (calm || p.rest === 0) p.stamina = Math.min(STAMINA.max, p.stamina + (calm ? STAMINA.calm : STAMINA.regen) * DT);
    if (p.stamina >= STAMINA.again) p.winded = false;
  }

  private strikeAt(e: Ent, dx: number, dz: number, n: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1e-4) (dx = -Math.sin(e.yaw)), (dz = -Math.cos(e.yaw));
    else (dx /= l), (dz /= l);
    const b = STATS[e.kind].blows[n];
    // 스태미나가 모자라도 공격은 나가지만 느리다
    const cost = e.mind || e.surging > 0 ? 0 : STAMINA.blows[n] * e.sheet.tire;
    const rate = e.sheet.rate * (e.stamina < cost ? 2 / 3 : 1) * (e.surging > 0 ? SURGE.rate : 1);
    if (cost) this.spend(e, cost);
    if (!e.mind) this.rouse(e);
    else if (e.mind.hidden) this.reveal(e, this.targetOf(e));
    if (e.mind && b.cool) e.mind.ready[n] = this.world.tick + b.cool;
    // 적은 이어질지를 시작할 때 정한다
    e.swing = { n, t: 0, len: b.len, dx, dz, more: !!e.mind && !!b.then && this.dice.next() < b.then[1], rate, part: 0 };
    e.yaw = yawOf(dx, dz);
    this.world.events.push({ kind: "windup", tick: this.world.tick, by: e.id, blow: n });
    if (!e.mind) this.scare(e, dx, dz);
  }

  /** 칼이 날아오는 쪽의 적이 물러날지 정한다. 이미 휘두르고 있거나 기습당했으면 못 피한다. */
  private scare(p: Ent, dx: number, dz: number): void {
    for (const t of this.world.ents.values()) {
      const m = t.mind, d = gap(p, t);
      if (!m || (t.kind !== "goblin" && t.kind !== "archer") || t.hp <= 0 || m.group.state !== "fight" || m.delay > 0 || m.hop > 0 || t.swing || t.hurt > 0 || !t.grounded || d > p.sheet.reach) continue;
      if (((t.x - p.x) * dx + (t.z - p.z) * dz) / (d || 1) < 0.7 || this.dice.next() > HOP_CHANCE) continue;
      m.hop = ROUND_TICKS;
      m.wait = Math.max(m.wait, 12);
      this.world.hop(t, (t.x - p.x) / (d || 1), (t.z - p.z) / (d || 1));
    }
  }

  private think1(p: Ent): void {
    const i = p.input, able = p.hp > 0 && p.roll <= 0 && p.grounded && p.prone <= 0 && p.parry <= 0 && p.resting <= 0;
    const ax = (i.ax ?? p.x) - p.x, az = (i.az ?? p.z) - p.z;
    if (p.mode === "combat" && able && !p.swing && Math.hypot(i.mx, i.mz) < 0.05 && Math.hypot(ax, az) > 0.2) p.yaw = yawOf(ax, az);
    if (!i.attack || !able) return;
    if (p.swing) {
      if (p.swing.t >= 3) p.swing.more = true;
      return;
    }
    if (p.mode !== "combat") {
      // 모험 상태의 클릭은 조사다. 적을 콕 집었을 때만 무기를 뽑아 덤빈다.
      const foe = [...this.world.ents.values()].some((e) => e.seenBy.includes(p.id) && e.hp > 0 && Math.hypot(e.x - (i.ax ?? 1e9), e.z - (i.az ?? 1e9)) < 0.9);
      if (!foe) {
        if (i.ax !== undefined && i.az !== undefined) this.loot(p, { x: i.ax, z: i.az });
        return;
      }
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
      if (e.stop > 0) continue;
      if (e.hurt > 0) e.hurt--;
      if (e.mercy > 0) e.mercy--;
      if (e.prone > 0) e.prone--;
      if (e.bonus > 0) e.bonus--;
      if (e.hp <= 0) e.downFor++;
      if (e.surging > 0) e.surging--;
      if (e.rushing > 0) e.rushing--;
      if (e.react > 0) e.react--;
      if (e.parried > 0) e.parried--;
      if (e.parry > 0 && --e.parry === 0) e.react = PARRY.miss;
      // 빠른 무기는 한 틱에 두 번 나아가기도 한다. 이어서 휘두르면 나머지는 새로 센다.
      const s = e.swing;
      if (s) for (s.part += s.rate; s.part >= 1 - 1e-9 && e.swing === s && e.stop <= 0; s.part--) this.advance(e, s);
    }
  }

  /** 막 굴러서 눈으로 따라가지 못하는 상대인가. */
  private slipped(t: Ent): boolean {
    return t.cool > ROLL_COOLDOWN_TICKS - LOSE_TRACK_TICKS;
  }

  /** 휘두르기를 한 틱 나아간다. */
  private advance(e: Ent, s: Swing): void {
    const st = STATS[e.kind], b = st.blows[s.n];
    s.t++;
    // 적은 닿기 조금 전까지 상대를 따라 겨눈다. 몸을 돌리는 빠르기에 한계가 있어서, 옆으로 빠르게 비키면 따라오지 못한다.
    if (e.mind && s.t < lockOf(b)) {
      const t = this.targetOf(e);
      if (t && !this.slipped(t)) {
        const d = gap(e, t) || 1, l = Math.hypot(t.input.mx, t.input.mz) || 1, lead = b.shot ? ((d / ARROW_SPEED) * 0.5 * Math.min(t.speed, 3.2)) / l : 0;
        e.yaw = turnTo(e.yaw, yawOf(t.x + t.input.mx * lead - e.x, t.z + t.input.mz * lead - e.z), b.shot ? TURN.ranged : TURN.melee);
        s.dx = -Math.sin(e.yaw);
        s.dz = -Math.cos(e.yaw);
      }
    }
    // 땅을 박차고 뛰어든다. 상대 바로 앞에서 멈출 만큼만 뛴다.
    if (b.leap && s.t <= b.hit - b.leap.air) {
      const t = this.targetOf(e), far = Math.min(b.leap.dist, Math.max(0.2, (t ? gap(e, t) : b.leap.dist) - b.leap.keep));
      // 겨냥이 굳기 전까지만 내려설 자리를 고친다
      if (s.t < lockOf(b) || !e.aim) e.aim = { x: e.x + s.dx * far, z: e.z + s.dz * far };
      if (s.t === b.hit - b.leap.air) this.world.fling(e, e.aim.x - e.x, e.aim.z - e.z, b.leap.air, !!b.ring);
    }
    // 휘두르며 한 걸음 내디딘다
    if (s.t === b.hit - 2 && !st.ranged && !b.leap && !b.cry) (e.kx += s.dx * 0.07), (e.kz += s.dz * 0.07);
    if (s.t === b.hit) this.land(e, s);
    if (b.away && s.t === b.hit + 5 && e.grounded) this.world.hop(e, -s.dx, -s.dz);
    if (e.swing !== s) return;
    if (s.more && s.t >= b.chain) {
      const i = e.input;
      this.strikeAt(e, (i.ax ?? e.x + s.dx) - e.x, (i.az ?? e.z + s.dz) - e.z, e.mind ? b.then![0] : (s.n + 1) % st.blows.length);
    } else if (s.t >= s.len) {
      e.swing = null;
    }
  }

  /** 닿는 순간: 베거나, 쏘거나, 내려찍거나, 소리친다. */
  private land(e: Ent, s: Swing): void {
    const w = this.world, b = STATS[e.kind].blows[s.n], at = { x: e.x, y: e.y, z: e.z };
    e.aim = null;
    if (b.cry) {
      w.events.push({ kind: b.cry, tick: w.tick, by: e.id, ...at });
      if (b.cry === "order")
        for (const q of e.mind!.group.foes)
          if (q !== e && q.hp > 0 && gap(q, e) < ORDER_RUSH.range) (q.rushing = ORDER_RUSH.ticks), (q.mind!.wait = Math.min(q.mind!.wait, this.dice.d(14)));
      return;
    }
    w.events.push({ kind: "swing", tick: w.tick, by: e.id, blow: s.n, ...at, yaw: e.yaw });
    if (b.shot) return this.shoot(e, s);
    if (b.ring) {
      // 둘레의 상대를 모두 맞힌다. 가운데에서 바깥으로 밀어낸다.
      for (const t of this.players()) {
        const d = gap(e, t);
        if (t.hp > 0 && d < b.ring && Math.abs(t.y - e.y) < SWING_TALL) this.strike(e, t, d > 0.05 ? (t.x - e.x) / d : s.dx, d > 0.05 ? (t.z - e.z) / d : s.dz, s.n, false);
      }
      return;
    }
    const t = this.reached(e, s);
    if (t) this.strike(e, t, s.dx, s.dz, s.n, false);
  }

  /** 휘두른 자리에 있는 상대 하나. 기본 공격은 한 대상만 노리고 아군은 지나친다. 겨눈 쪽에 가까운 상대가 먼저다. */
  private reached(e: Ent, s: Swing): Ent | null {
    const b = STATS[e.kind].blows[s.n], arc = b.arc ?? STATS[e.kind].arc, reach = b.reach ?? e.sheet.reach;
    let best: Ent | null = null, score = 1e9;
    for (const t of this.world.ents.values()) {
      if (t.hp <= 0 || !t.mind === !e.mind || Math.abs(t.y - e.y) > SWING_TALL) continue;
      const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz), a = Math.acos(Math.max(-1, Math.min(1, (dx * s.dx + dz * s.dz) / (d || 1))));
      if (d > reach || (a > arc && d > 0.45)) continue;
      const v = d + a * 0.7;
      if (v < score) (score = v), (best = t);
    }
    return best;
  }

  /** 닿은 공격의 결과. 닿으면 맞고, d20은 타격의 질을 정한다. */
  private strike(a: Ent, t: Ent, dx: number, dz: number, blow: number, arrow: boolean): void {
    const w = this.world, at = { x: t.x, y: t.y + 0.55, z: t.z };
    if (t.safe) return void w.events.push({ kind: "dodge", tick: w.tick, by: t.id, dmg: 0, ...at });
    if (t.mercy > 0) return;
    // 받아치기: 막아 내고, 때린 적은 휘청인다. 온 둘레를 내려찍는 공격은 절반만 막는다.
    const heavy = !!STATS[a.kind].blows[blow].ring;
    let braced = false;
    if (t.parry > 0) {
      braced = true;
      (t.parry = 0), (t.parried = PARRY.pose), (t.react = ROUND_TICKS), (t.yaw = yawOf(-dx, -dz));
      w.events.push({ kind: "parry", tick: w.tick, by: t.id, to: a.id, arrow, heavy, ...at });
      if (!heavy) {
        t.mercy = MERCY_TICKS;
        t.stop = 4;
        if (arrow) return;
        a.stop = 4;
        (a.swing = null), (a.aim = null), (a.fly = 0);
        (a.kx -= dx * 0.12), (a.kz -= dz * 0.12);
        if (a.mind) (a.stunned = true), (a.mind.delay = Math.max(a.mind.delay, PARRY.daze));
        return;
      }
    }
    // 우두머리는 곁의 졸개를 끌어다 대신 맞힌다
    if (t.kind === "boss" && t.mind!.hop <= 0 && t.mind!.group.state === "fight" && !t.stunned) {
      const q = t.mind!.group.foes.find((q) => (q.kind === "goblin" || q.kind === "archer") && q.hp > 0 && q.grounded && gap(q, t) < SHIELD_RANGE && Math.abs(q.y - t.y) < 0.4);
      if (q) {
        const { x, y, z } = t;
        (t.x = q.x), (t.y = q.y), (t.z = q.z), (q.x = x), (q.y = y), (q.z = z);
        t.mind!.hop = ROUND_TICKS;
        w.events.push({ kind: "shield", tick: w.tick, by: t.id, to: q.id, ...at });
        return this.strike(a, q, dx, dz, blow, arrow);
      }
    }
    const s = a.sheet, ac = t.sheet.ac, b = STATS[a.kind].blows[blow], dice = b.dice ?? s.dice, mod = b.mod ?? s.mod;
    // 눈치채지 못했거나 기습당한 상대에게는 유리함: 두 번 굴려 높은 눈을 쓴다
    const g = t.mind?.group, unaware = !!g && (g.state !== "fight" || t.stunned);
    // 무리 전술: 상대 곁에 다른 늑대가 있으면 유리함을 받는다
    const adv = unaware || (a.kind === "wolf" && a.mind!.group.foes.some((q) => q !== a && q.kind === "wolf" && q.hp > 0 && gap(q, t) < PACK_RANGE));
    let die = this.dice.d(20);
    if (adv) die = Math.max(die, this.dice.d(20));
    const quality = qualityOf(die, s.hit, ac, s.crit);
    const full = this.dice.roll(dice[0] * (quality === "crit" ? 2 : 1), dice[1]) + mod;
    const dmg = quality === "graze" || braced ? Math.max(1, Math.floor(full / 2)) : full;
    if (t.mind?.hidden) this.reveal(t, a);
    if (g && g.state !== "fight" && !a.mind) this.engage(g, a, g.state === "calm");
    t.hp = Math.max(0, t.hp - dmg);
    // push만큼 밀려나도록 처음 속도를 정한다 (틱마다 0.7배로 줄어든다)
    const kill = t.hp <= 0, k = b.push * 0.3 * (quality === "graze" ? 0.4 : quality === "crit" ? 1.6 : 1) * (kill ? 2.2 : 1);
    // 닿는 순간 둘 다 잠깐 굳는다. 화살은 맞은 쪽만.
    t.stop = stillOf(quality, b.push > 0.5, kill);
    if (!arrow) a.stop = t.stop;
    t.kx += dx * k;
    t.kz += dz * k;
    if (t.mind) {
      // 제대로 맞으면 하던 공격이 끊긴다. 스치면 버틴다.
      // 이미 뛰어오른 우두머리는 멈추지 않는다
      const flying = t.kind === "boss" && t.fly > 0;
      if (quality !== "graze" && !flying) (t.swing = null), (t.aim = null), (t.fly = 0), (t.hurt = HURT_TICKS - 2), (t.mind.wait = Math.max(t.mind.wait, 18));
    } else {
      t.mercy = MERCY_TICKS;
      if (!braced) this.rouse(t);
    }
    // 쓰러지는 몸은 붕 떠서 날아간다
    if (kill && t.grounded) (t.vy = 3), (t.grounded = false), (t.peak = t.y);
    w.events.push({ kind: "hit", tick: w.tick, by: a.id, to: t.id, blow, arrow, adv, dx, dz, die, bonus: s.hit, ac, quality, dmg, kill, ...at });
    if (kill) this.fell(t);
    else if (b.trip && quality !== "graze" && !braced && !t.mind) this.trip(t);
  }

  /** 늑대에게 제대로 물렸다. 근력 내성을 못 넘으면 넘어진다. */
  private trip(t: Ent): void {
    const die = this.dice.d(20);
    if (die + TRIP.save >= TRIP.dc) return;
    t.swing = null;
    t.prone = TRIP.ticks;
    // 넘어진 채로 잇달아 물려 죽지는 않게 한다
    t.mercy = TRIP.ticks;
    this.world.events.push({ kind: "trip", tick: this.world.tick, by: t.id, die, bonus: TRIP.save, dc: TRIP.dc, x: t.x, y: t.y + 0.55, z: t.z });
  }

  private fell(t: Ent): void {
    if (t.kind === "boss") {
      // 우두머리를 잃은 졸개들은 잠시 얼어붙는다
      const rest = t.mind!.group.foes.filter((q) => q !== t && q.hp > 0);
      for (const q of rest) (q.swing = null), (q.aim = null), (q.fly = 0), (q.rushing = 0), (q.stunned = true), (q.mind!.delay = ROUT_TICKS + this.dice.d(20));
      if (rest.length) for (const id of t.mind!.group.with) this.world.events.push({ kind: "rout", tick: this.world.tick, by: id });
    }
    if (t.mind) t.spoils = rollLoot(t.kind, t.carry, this.dice);
    this.rouse(t);
    t.surging = t.rushing = t.fly = t.parried = 0;
    t.aim = null;
    t.prone = 0;
    t.swing = null;
    t.hurt = 0;
    t.roll = 0;
    t.downFor = 0;
    t.stunned = false;
    t.wary = 0;
    t.saves = [0, 0];
    t.die = 0;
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
    this.world.events.push({ kind: "loose", tick: this.world.tick, by: e.id, x: e.x, y, z: e.z });
    this.shots.push({ id: this.nextShot++, by: e.id, x: e.x + s.dx * 0.4, y, z: e.z + s.dz * 0.4, dx: s.dx * v, dy: rise, dz: s.dz * v, blow: s.n, stuck: false, left: 60 });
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
          // 적의 화살은 제 편을 지나친다
          if (t.mind || t.hp <= 0 || Math.hypot(t.x - s.x, t.z - s.z) > 0.32 || s.y < t.y - 0.1 || s.y > t.y + 1.05) continue;
          // 구르는 사람은 빗나가고 화살은 계속 날아간다
          if (t.safe) continue;
          const by = w.ents.get(s.by), l = Math.hypot(s.dx, s.dz) || 1;
          if (by) this.strike(by, t, s.dx / l, s.dz / l, s.blow, true);
          s.left = 0;
          break;
        }
        if (s.left > 0 && (s.y <= heightAt(w.map, s.x, s.z) || w.blocks(s.x, s.z)?.some((b) => !b.shape.soft && topAt(b, s.x, s.z) > s.y))) {
          s.stuck = true;
          s.left = ARROW_STAY;
          w.events.push({ kind: "thunk", tick: w.tick, by: s.by, x: s.x, y: s.y, z: s.z });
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

  /** b가 a의 시야 각도 안에 있는가. */
  private inCone(a: Ent, b: Ent): boolean {
    return Math.abs(turnGap(a.yaw, yawOf(b.x - a.x, b.z - a.z))) < STATS[a.kind].sight.half;
  }

  /** 플레이어에게 보이는 적을 가린다. 적과 같은 계산이다: 거리, 각도, 그 사이를 가리는 것. */
  private look(): void {
    const tick = this.world.tick, eye = STATS.player.sight;
    for (const g of this.groups)
      for (const e of g.foes) {
        const m = e.mind!;
        for (const p of this.players()) {
          // 한 번에 다 재지 않고 적마다 번갈아 잰다
          if ((tick + e.id) % 3 === 0) {
            const d = gap(p, e);
            if (m.hidden) {
              // 숨은 적: 보고 있는 쪽이면 이따금 지각을 굴린다. 코앞이면 바로 보인다.
              if (p.hp <= 0 || d > SEARCH.range || !this.inCone(p, e) || !this.sees(p, e)) continue;
              if (d < SEARCH.close) this.reveal(e, p);
              else if (tick >= m.search) {
                m.search = tick + ROUND_TICKS;
                const die = this.dice.d(20);
                if (die + SEARCH.bonus >= m.hidden) this.reveal(e, p, die);
              }
              continue;
            }
            // 맞붙어 싸우는 상대는 등 뒤에 있거나 가려져도 어디 있는지 안다
            const known = g.state === "fight" && g.with.has(p.id);
            if (d < eye.range + (known ? 4 : 0) && (known || ((d < eye.near || this.inCone(p, e)) && this.sees(p, e)))) m.spotted.set(p.id, tick);
          }
        }
        const by = [...m.spotted].filter(([, t]) => tick - t <= REMEMBER_TICKS).map(([id]) => id);
        // 이미 보낸 스냅샷을 건드리지 않게 바뀔 때만 새로 만든다
        if (by.length !== e.seenBy.length || by.some((id, i) => id !== e.seenBy[i])) e.seenBy = by;
      }
  }

  /** 숨어 있던 적이 드러난다. die는 찾아낸 주사위, 굴리지 않았으면 0. */
  private reveal(e: Ent, p: Ent | null, die = 0): void {
    const m = e.mind!, dc = m.hidden;
    m.hidden = 0;
    if (!p) return;
    m.spotted.set(p.id, this.world.tick);
    this.world.events.push({ kind: "spot", tick: this.world.tick, by: p.id, die, bonus: SEARCH.bonus, dc, x: e.x, y: e.y, z: e.z });
  }

  /** 숨어 다니는 플레이어가 이 무리의 눈을 속였는가. 무리마다 한 번 굴리고, 한동안 그 결과를 쓴다. */
  private veiled(g: Group, p: Ent): boolean {
    const old = g.veil.get(p.id), tick = this.world.tick;
    if (old && tick - old.tick < SNEAK.again) return old.ok;
    const die = this.dice.d(20), dc = Math.max(...g.foes.filter((e) => e.hp > 0).map((e) => WITS[e.kind])), ok = die + SNEAK.bonus >= dc;
    g.veil.set(p.id, { ok, tick });
    this.world.events.push({ kind: "stealth", tick, by: p.id, die, bonus: SNEAK.bonus, dc, ok, x: p.x, y: p.y, z: p.z });
    return ok;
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
    const you = this.dice.d(20) + STATS[p.kind].dex, foe = this.dice.d(20) + STATS[g.foes[0].kind].dex, ambush = !surprise && g.foes.some((e) => e.hp > 0 && e.mind!.hidden > 0), first = surprise || (!ambush && you >= foe);
    g.state = "fight";
    g.lost = 0;
    g.with.add(p.id);
    this.rouse(p);
    for (const e of g.foes) {
      if (e.hp <= 0) continue;
      e.wary = 1;
      e.mind!.delay = (surprise ? SURPRISE_TICKS : first ? SLOW_START_TICKS : 4) + this.dice.d(12);
      e.mind!.wait = this.dice.d(20);
      e.stunned = surprise;
    }
    // 눈을 뜬 채 맞닥뜨린 늑대 하나가 울부짖는다
    const wolf = surprise ? undefined : g.foes.find((e) => e.kind === "wolf" && e.hp > 0 && !e.swing);
    if (wolf) this.strikeAt(wolf, p.x - wolf.x, p.z - wolf.z, 2);
    this.world.events.push({ kind: "initiative", tick: this.world.tick, by: p.id, you, foe, surprise, first, ambush });
  }

  private finish(g: Group, won: boolean): void {
    const ps = [...g.with].map((id) => this.world.ents.get(id)).filter((p): p is Ent => !!p);
    const xp = won ? g.foes.reduce((n, e) => n + STATS[e.kind].xp, 0) : 0;
    g.state = won ? "calm" : "back";
    g.with.clear();
    for (const e of g.foes) (e.wary = 0), (e.stunned = false), (e.eyes = false);
    for (const p of ps) {
      const share = Math.floor(xp / ps.length);
      p.surgeReady = true;
      p.surging = 0;
      p.drawn = false;
      p.sheathe = 24;
      this.world.events.push({ kind: "end", tick: this.world.tick, by: p.id, won, xp: share });
      this.gain(p, share);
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
    for (const p of ps) if (!g.with.has(p.id) && !p.sneak && alive.some((e) => gap(e, p) < JOIN && this.sees(e, p))) g.with.add(p.id);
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
    if (away > 0.6) this.walk(e, m.homeX, m.homeZ, this.world.floor(m.homeX, m.homeZ), false, -e.id);
    else {
      if (g.state === "back" && g.foes.every((q) => q.hp <= 0 || Math.hypot(q.x - q.mind!.homeX, q.z - q.mind!.homeZ) <= 0.6)) g.state = "calm";
      // 이따금 고개를 돌린다
      if (--m.idle <= 0) {
        m.idle = 70 + this.dice.d(130);
        e.yaw = m.homeYaw + this.dice.range(-0.6, 0.6);
      }
    }
    if ((w.tick + e.id) % 3) return;
    const eye = STATS[e.kind].sight;
    let gain = -0.04;
    e.sightK = 1;
    for (const p of this.players()) {
      const d = gap(e, p);
      if (p.hp <= 0 || d > eye.range) continue;
      const ok = p.sneak && this.veiled(g, p), k = !p.sneak ? 1 : ok ? SNEAK.sight : SNEAK.fail;
      e.sightK = Math.min(e.sightK, k);
      const sight = w.inBush(p.x, p.z, p.y) ? BUSH_SIGHT * k : eye.range * k, hear = p.sneak ? eye.near * (ok ? 0.6 : 1) : p.speed < 0.3 ? eye.near : (p.speed > 4.2 ? HEAR.run : HEAR.walk) * (eye.ears ?? 1);
      const seen = d < sight && this.inCone(e, p) && this.sees(e, p);
      if (!seen && d > hear) continue;
      // 가까울수록 빨리 알아챈다
      gain = Math.max(gain, (seen ? 0.09 + 0.22 * (1 - d / eye.range) : 0.12) * (ok ? SNEAK.gain : 1));
      if (e.wary > 0.35) e.yaw = turnTo(e.yaw, yawOf(p.x - e.x, p.z - e.z), TURN.free * 3);
      if (e.wary + gain >= 1) return this.engage(g, p, false);
    }
    e.wary = Math.max(0, Math.min(1, e.wary + gain));
  }

  private walk(e: Ent, x: number, z: number, y: number, run: boolean, key: number): void {
    const d = this.nav.toward(key, e.x, e.z, e.y, x, z, y);
    if (d) e.input = { mx: d[0], mz: d[1], run };
  }

  private battle(g: Group, e: Ent, alive: Ent[]): void {
    const m = e.mind!, st = STATS[e.kind], t = this.targetOf(e);
    if (!t) return;
    const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz) || 1;
    if (m.delay > 0) {
      m.delay--;
      if (!e.stunned && !e.swing) e.yaw = turnTo(e.yaw, yawOf(dx, dz), TURN.free);
      if (m.delay === 0) e.stunned = false;
      return;
    }
    if (m.wait > 0) m.wait--;
    if (m.hop > 0) m.hop--;
    if (e.swing || e.hurt > 0 || e.stop > 0 || !e.grounded) return;
    if (--m.sideFor <= 0) {
      m.sideFor = 30 + this.dice.d(50);
      m.side = this.dice.d(2) === 1 ? 1 : -1;
    }
    const see = this.sees(e, t);
    e.eyes = false;
    const face = () => {
      e.eyes = true;
      if (!this.slipped(t)) e.yaw = turnTo(e.yaw, yawOf(dx, dz), TURN.free);
    };
    /** 상대를 똑바로 보고 있는가. 등을 돌린 채로는 공격을 시작하지 않고 먼저 돌아선다. */
    const facing = Math.abs(turnGap(e.yaw, yawOf(dx, dz))) < 0.35;
    /** 상대를 보며 옆으로 돈다. out이 양수면 물러서면서. */
    const circle = (out: number, speed: number) => {
      face();
      const mx = (-dz * m.side - dx * out) / d, mz = (dx * m.side - dz * out) / d, l = Math.hypot(mx, mz) || 1;
      // 막혔으면 다음 틱부터 반대로 돈다
      if (!this.world.free(e, e.x + (mx / l) * 0.2, e.z + (mz / l) * 0.2)) (m.side = -m.side), (m.sideFor = 40);
      e.input = { mx: (mx / l) * speed, mz: (mz / l) * speed, run: false };
    };
    /** 이 거리에서 지금 쓸 수 있는 기술. 다시 쓰기까지 오래 걸리는 것을 먼저 쓴다. */
    const pick = (): number => {
      let best = -1;
      st.blows.forEach((b, n) => {
        if (!b.use || d < b.use[0] || d > b.use[1] || (m.ready[n] ?? 0) > this.world.tick) return;
        if (!see || (!b.shot && Math.abs(t.y - e.y) > SWING_TALL)) return;
        // 부릴 졸개가 없으면 호령하지 않는다
        if (b.cry === "order" && !alive.some((q) => q !== e && gap(q, e) < ORDER_RUSH.range)) return;
        if (best < 0 || (b.cool ?? 0) > (st.blows[best].cool ?? 0)) best = n;
      });
      return best;
    };
    const go = (n: number) => {
      this.strikeAt(e, -Math.sin(e.yaw), -Math.cos(e.yaw), n);
      const next = e.swing!.more ? st.blows[st.blows[n].then![0]] : null, [lo, more] = st.rest!;
      m.wait = st.blows[n].len + (next ? next.len + (next.then ? st.blows[next.then[0]].len : 0) : 0) + lo + this.dice.d(more);
    };
    if (st.ranged) {
      if (!see || d > 7.2) return this.walk(e, t.x, t.z, t.y, d > 9, t.id);
      const n = m.wait <= 0 || d < 0.95 ? pick() : -1;
      // 붙은 상대는 기다리지 않고 밀쳐 낸다
      if (n >= 0 && (m.wait <= 0 || st.blows[n].away)) return facing ? go(n) : face();
      return d < 3.4 ? circle(1.6, 0.95) : circle(0, 0.4);
    }
    const wolf = e.kind === "wolf", busy = alive.filter((q) => q !== e && q.swing && !STATS[q.kind].ranged && (!wolf || q.kind === "wolf") && this.targetOf(q) === t).length;
    if (m.wait <= 0 && busy < (wolf ? WOLF_CROWD : CROWD)) {
      const n = pick();
      if (n >= 0) return facing ? go(n) : face();
      // 늑대는 뛰어들 틈을 기다리며 맴돈다
      if (!(wolf && see && d < 3 && (d < 1.1 || (m.ready[0] ?? 0) > this.world.tick))) return this.walk(e, t.x, t.z, t.y, d > 4 || e.rushing > 0, t.id);
    }
    if (wolf && see && d < 5) circle(d < 2.6 ? 1.2 : d > 3.6 ? -0.7 : 0, 0.8);
    else if (d > 3.2 || !see) this.walk(e, t.x, t.z, t.y, false, t.id);
    else circle(d < 1.7 ? 1.1 : d > 2.4 ? -0.5 : 0, 0.6);
  }

  // ---- 틱의 뒷부분

  settle(): void {
    this.flyShots();
    this.look();
    this.spread();
    for (const p of this.players()) {
      if (p.hp <= 0) this.dying(p);
      this.breathe(p);
      this.doze(p);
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
    if (p.saves[1] >= 3 || p.downFor < ROUND_TICKS) return;
    const at = p.downFor % ROUND_TICKS;
    if (at === 0) p.die = this.dice.d(20);
    if (!p.die) return;
    const die = p.die, ok = die >= 10;
    const good = die === 20 ? 3 : p.saves[0] + (ok ? 1 : 0), bad = Math.min(3, p.saves[1] + (ok ? 0 : die === 1 ? 2 : 1)), up = good >= 3;
    if (at === 0) this.world.events.push({ kind: "save", tick: this.world.tick, by: p.id, die, ok, result: up ? "up" : bad >= 3 ? "dead" : "" });
    if (at !== SAVE_ROLL_TICKS) return;
    // 주사위가 멈췄다
    p.die = 0;
    p.saves = [good, bad];
    if (up) (p.hp = 1), (p.saves = [0, 0]), (p.mercy = 60);
  }
}
