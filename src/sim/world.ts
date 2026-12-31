// 월드: 입력을 받아 한 틱씩 나아간다. 순수 로직이며 같은 입력에는 같은 결과가 나온다.
//
// 몸은 원이고, 세상에는 세 가지가 있다.
//  - 바닥: 땅의 높이, 그리고 그 위에 놓인 낮은 물건(상자, 바위)의 윗면. 물건의 모양은 3D 모델의 블록 그대로다.
//  - 턱: 걸어서는 MAX_STEP까지만 오르고 DROP_MAX까지만 내려선다. 그보다 높으면 뛰어야 한다.
//  - 벽: 암벽의 밑동과 물건의 옆면. 발이 그 윗면보다 낮으면 밀려난다.

import { currentAt } from "./flow";
import { footing } from "./deck";
import { heightAt, inBounds, solidTop, wallHeight, waterDepth, type GameMap, type Solid } from "./map";
import { BULK, ORDER_RUSH, PARRY, REST, SNEAK, ROUND_TICKS, STAMINA, THROW, TRIP, TURN } from "./rules";
import { TALL } from "./shape";
import { Bonds } from "./bonds";
import { Camp } from "./camp";
import { Climbs } from "./climb";
import { Trade } from "./trade";
import { share } from "./guests";
import { Fight, HURT_TICKS, freshBody, type Body } from "./fight";
import { DEFAULT_HERO, type Hero } from "./hero";
import { lone, rollCost } from "./items";
import type { Save, SavedSite } from "./save";
import { GRADE, PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { Chart } from "./chart";
import { Chats } from "./chat";
import { Trail } from "./trail";
import { Sills } from "./sill";
import { Manners } from "./manners";
import { Party } from "./party";
import { Tale } from "./tale";
import { Talks } from "./talk";
import { Tells } from "./tell";
import { Works } from "./works";
import { Traces } from "./traces";
import { Guises } from "./guise";
import { CHANTS, Knacks } from "./knack";
import { Mercy } from "./mercy";
import { Night } from "./night";
import { Theft } from "./theft";
import { mineEnter } from "./mine";
import { Ground } from "./ground";
import { HOP } from "./nav";
import { Things } from "./things";
import { DT, type Action, type EntityState, type Facing, type InputCmd, type Kind, type SimEvent, type Snapshot } from "./types";

export const WALK_SPEED = 3.2;
export const RUN_SPEED = 5.6;
export const BODY_RADIUS = 0.3;
/** 걸어서 오를 수 있는 턱. 비탈은 넘고 암벽은 못 넘는다. */
export const MAX_STEP = 0.25;
/** 걸어서 내려설 수 있는 턱. 이보다 높은 곳에서는 발을 멈춘다. 뛰어내리려면 점프한다. */
export const DROP_MAX = 0.9;
/** 발이 윗면보다 이만큼 낮아도 올라선 것으로 친다. */
const LIP = 0.08;
/** 암벽 밑동이 벽 높이에 비례해 앞으로 나온 정도. 렌더러의 벽 기울기와 같은 값이다. */
export const BATTER = 0.16;

export const GRAVITY = 24;
/** 제자리 높이뛰기로 발이 닿는 높이. */
export const JUMP_HEIGHT = 0.9;
// 틱 단위로 끊어 계산하면 꼭대기가 조금 낮게 나오므로 그만큼 보탠다
const JUMP_SPEED = Math.sqrt(2 * GRAVITY * JUMP_HEIGHT) + (GRAVITY * DT) / 2;
/** 구르기: 0.4초 동안 2.6칸(13피트). 앞의 0.27초는 공격을 피한다. 1초에 한 번 쓸 수 있다. */
export const ROLL_TICKS = 12;
export const ROLL_DIST = 2.6;
const ROLL_SAFE_TICKS = 8;
export const ROLL_COOLDOWN_TICKS = 30;
/** 물이 이보다 깊으면 걸음이 느려진다. */
const WADE_DEPTH = 0.08;
/** 물이 이보다 깊으면 물살에 떠밀린다. 선 사람은 버티며 조금씩, 쓰러진 몸은 물살을 따라 떠내려간다. */
const SWEEP_DEPTH = 0.3;
/** 덤불을 헤치고 갈 때의 빠르기. */
export const BUSH_SLOW = 0.45;
/** 이보다 높은 데서 떨어지면 세게 착지한 것으로 알린다. */
const HARD_LANDING = 1.2;

/** 막혔을 때 비켜 가 볼 각도의 간격과 끝. 트인 각도를 찾으면 그 사이를 반씩 좁혀 벽의 결을 찾는다. 이보다 정면으로 부딪히면 멈춘다. */
const DEFLECT = 0.2, DEFLECT_MAX = 1.41;
/** 이보다 많이 트는 것은 처음 고른 쪽으로만 한다. 구석에서 왔다 갔다 하지 않는다. 막힘없이 LEAN_TICKS 틱을 가면 다시 고른다. */
const DEFLECT_KEEP = 1.1, LEAN_TICKS = 6;
/** 발을 디뎌 빨라지는 정도와 멈추는 정도 (칸/초²). 달리기까지 0.1초 남짓, 멈추는 데도 그쯤이다. */
const SPEED_UP = 54, SLOW_DOWN = 62;
/** 떠 있는 동안 방향을 트는 정도. 발 디딜 데가 없으니 땅에서만큼 홱 돌지 못한다. */
const AIR_TURN = 24;
/** 얼음과 기름 위에서 발이 먹는 정도. */
const SLICK = 0.16;
/** 저절로 움직이는 인물이 한 틱에 빨라지고, 돌아서려고 느려지는 빠르기 (칸/초). */
const GAIT = { up: 1.5, back: 1.9 };
/** 아직 할 수 없는 때에 누른 조작을 받아 두는 시간 (틱). 움직임은 짧게, 휘두르는 끝에 누른 기술은 조금 길게. */
const EAGER = { move: 6, art: 13 };
/** 턱에서 막 발을 헛디딘 뒤에도 뛸 수 있는 시간 (틱). */
const LEDGE = 3;
/** 물건을 나눠 담는 칸 번호를 만들 때 쓰는 폭. 맵보다 넉넉하면 된다. */
const GRID_W = 4096;
const NO_INPUT: InputCmd = { mx: 0, mz: 0, run: false };
/** 무기를 휘두르는 동안의 걸음. */
const SWING_SLOW = 0.3;
/** 다 휘두르고 자세를 푸는 끝 무렵의 걸음. */
const SWING_LOOSE = 0.85;
const faceOf = (dx: number, dz: number) => (Math.abs(dx) > Math.abs(dz) + 0.01 ? (dx > 0 ? 2 : 3) : dz > 0 ? 0 : 1) as Facing;
export const yawOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);
/** from에서 to로 가까운 쪽으로 돌 때의 각도 차이 (-π..π). */
export const turnGap = (from: number, to: number) => {
  const d = to - from;
  return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
};
/** from에서 to 쪽으로 max까지만 돈 각도. */
export const turnTo = (from: number, to: number, max: number) => from + Math.max(-max, Math.min(max, turnGap(from, to)));

/** 화면에 보내는 모습 가운데 몸의 상태와 이름은 같지만 꼴이 다른 것. */
type Told = "hold" | "buffs" | "slots" | "ki" | "talk" | "npc" | "bot" | "lifted" | "toss" | "near" | "foe";
export interface Ent extends Omit<EntityState, Told>, Body {
  input: InputCmd;
  /** 위로 가는 속도. 땅에 있으면 0. */
  vy: number;
  grounded: boolean;
  /** 떠 있는 동안 가장 높았던 발 높이. 착지할 때 떨어진 높이를 잰다. */
  peak: number;
  /** 구르기가 끝날 때까지 남은 틱. */
  roll: number;
  rollX: number;
  rollZ: number;
  /** 다시 구를 수 있을 때까지 남은 틱. */
  cool: number;
  /** 뛰는 순간의 달리기 여부. 떠 있는 동안 속도가 바뀌지 않게 한다. */
  airRun: boolean;
  /** 제 발로 가는 빠르기 (칸/초). 밀리는 힘과 물살은 따로다. */
  vx: number;
  vz: number;
  /** 막 뛰어오른다: 멎어 있었어도 그 순간의 힘으로 나아간다. */
  spring: boolean;
  /** 벽을 탈 때 마지막으로 비켜 간 쪽. 모서리에서 이리저리 떨지 않게 같은 쪽을 먼저 본다. 0이면 아직 고르지 않았다. */
  lean: number;
  /** 막힘없이 간 틱. */
  clearT: number;
  /** 걸어서 턱을 벗어난 틱. */
  edge: number;
  /** 아직 할 수 없는 때에 누른 조작. 할 수 있게 되는 대로 한다. */
  want: { a: Action; until: number } | null;
  /** 손님이 데려온 캐릭터면 그 손님의 열쇠 (guests.ts). 아니면 빈 글. */
  seat: string;
}

/** 물건의 옆면에 부딪히는 몸의 반지름. 캐릭터 모델의 어깨 너비에 맞춘 값으로, 암벽을 피하는 BODY_RADIUS보다 작다. */
export const PROP_RADIUS = 0.22;
/** 발바닥의 반지름. 이 안에 물건의 윗면이 닿아야 딛고 선다. 넓히면 가장자리에서 떠 보인다. */
export const FOOT_RADIUS = 0.07;
/** 물건과 겹쳤을 때 한 번에 밀려나는 거리. */
const PUSH = 0.05;
/** 일행이 이만큼 가까워지면 쉬던 인물이 깨어난다 (칸). 어떤 적의 눈보다도 멀다. */
const SLEEP = 36;

/** 몸 둘레를 훑는 점들: 가운데, 안쪽 고리, 바깥 고리. */
const DISC = [[0, 0], ...[0.5, 1].flatMap((k) => Array.from({ length: k * 16 }, (_, i) => [Math.cos((i / (k * 16)) * Math.PI * 2) * k, Math.sin((i / (k * 16)) * Math.PI * 2) * k]))];
const SOLE = [[0, 0], ...Array.from({ length: 8 }, (_, i) => [Math.cos((i / 8) * Math.PI * 2), Math.sin((i / 8) * Math.PI * 2)])];

export interface Block extends Solid {
  /** 놓인 바닥의 높이. */
  baseY: number;
  /** 움직이는 물건이면 그 id. */
  thing?: number;
  /** 부술 수 없다. */
  tough?: boolean;
  /** 밀면 열리는 문. 길을 찾을 때는 없는 것으로 친다. */
  hinge?: boolean;
}

/** (x, z)에서 물건의 윗면. 넘을 수 없는 물건은 턱보다 높은 곳이 모두 아주 높다. */
export function topAt(b: Block, x: number, z: number): number {
  const t = solidTop(b, x, z);
  return b.shape.tall && t > MAX_STEP ? TALL : b.baseY + t;
}

export class World {
  tick = 0;
  private nextId = 1;
  readonly ents = new Map<number, Ent>();
  events: SimEvent[] = [];
  readonly fight: Fight;
  readonly party: Party;
  readonly talks: Talks;
  readonly manners: Manners;
  readonly camp: Camp;
  readonly tells: Tells;
  readonly tale: Tale;
  readonly chart: Chart;
  readonly trail: Trail;
  readonly sills: Sills;
  readonly chat: Chats;
  readonly bonds: Bonds;
  readonly things: Things;
  readonly climbs: Climbs;
  readonly ground: Ground;
  readonly works: Works;
  readonly trade: Trade;
  readonly traces: Traces;
  readonly theft: Theft;
  readonly night: Night;
  readonly mercy: Mercy;
  readonly guise: Guises;
  readonly knack: Knacks;
  /** 부딪히는 물건을 칸별로 나눠 담아 둔다. */
  private grid = new Map<number, Block[]>();
  /** 맵에 박힌 돌과 통나무의 블록. 번호는 몇 번째 소품인가다 (boulders.ts). */
  readonly wild = new Map<number, Block>();
  private side: Int8Array;

  constructor(readonly map: GameMap, seed = 1) {
    this.side = new Int8Array(map.cliffs.length);
    map.props.forEach((p, i) => {
      const s = p.solid;
      if (!s || p.loose || p.if || p.not) return;
      const b: Block = { ...s, baseY: s.y ?? heightAt(map, s.x, s.z) };
      this.addBlock(b, false);
      if (BULK[p.kind]) this.wild.set(i, b);
    });
    this.things = new Things(this);
    this.things.spawn();
    this.ground = new Ground(this);
    this.works = new Works(this);
    this.climbs = new Climbs(this);
    this.traces = new Traces(this);
    this.theft = new Theft(this);
    this.night = new Night(this);
    this.mercy = new Mercy(this);
    this.guise = new Guises(this);
    this.knack = new Knacks(this);
    this.party = new Party(this);
    this.talks = new Talks(this);
    this.manners = new Manners(this);
    this.camp = new Camp(this);
    this.trade = new Trade(this);
    this.tells = new Tells(this);
    this.tale = new Tale(this);
    this.chart = new Chart(this);
    this.trail = new Trail(this);
    this.sills = new Sills(this);
    this.chat = new Chats(this);
    this.bonds = new Bonds(this);
    this.fight = new Fight(this, seed);
    this.works.swap();
    this.spawnFolk();
    this.climbs.tell();
  }

  private cells(b: Block): number[] {
    const pad = b.shape.reach * b.scale + PROP_RADIUS, out: number[] = [];
    for (let tz = Math.floor(b.z - pad); tz <= Math.floor(b.z + pad); tz++) for (let tx = Math.floor(b.x - pad); tx <= Math.floor(b.x + pad); tx++) out.push(tz * GRID_W + tx);
    return out;
  }

  /** 부딪히는 블록을 놓는다. scan이면 길도 다시 잰다. */
  addBlock(b: Block, scan = true): void {
    for (const k of this.cells(b)) {
      const list = this.grid.get(k);
      if (list) list.push(b);
      else this.grid.set(k, [b]);
    }
    if (scan) for (const nav of [this.fight?.nav, this.fight?.rubble]) nav?.rescan(b.x, b.z, b.shape.reach + 0.6);
  }

  removeBlock(b: Block, scan = true): void {
    for (const k of this.cells(b)) this.grid.set(k, (this.grid.get(k) ?? []).filter((q) => q !== b));
    if (scan) for (const nav of [this.fight?.nav, this.fight?.rubble]) nav?.rescan(b.x, b.z, b.shape.reach + 0.6);
  }

  /** 다른 맵들에 남겨 두고 온 것. 저장할 때 함께 적는다. */
  elsewhere: Record<string, SavedSite> = {};
  /** 야영지에 있으면 돌아갈 자리. */
  back: Save["back"] | null = null;

  addPlayer(hero: Hero = DEFAULT_HERO): number {
    const id = this.nextId++, n = this.party.all().length;
    // 일행은 시작 지점 둘레에 조금씩 떨어져 선다
    const x = this.map.spawn.x + (n % 2) * 0.9 - (n > 1 ? 0.45 : 0), z = this.map.spawn.z + Math.floor(n / 2) * 0.9;
    const e = this.newEnt(id, "player", x, z, Math.PI, hero);
    this.party.share(e);
    this.ents.set(id, e);
    return id;
  }

  /** 맵에 서 있는 인물들. 이미 일행이거나 이야기에서 사라진 사람은 빠진다. */
  spawnFolk(): void {
    this.clearFolk();
    if (this.map.mark) this.party.flags.add(this.map.mark);
    if (this.map.works?.mine) mineEnter(this.party.flags);
    this.arrive();
    this.fight?.muster();
  }

  /** 있어야 하는데 아직 없는 인물을 세운다. */
  arrive(): void {
    const has = (flag: string) => this.party.flags.has(flag);
    // 일행 밖의 동료는 야영지의 제 자리에 앉아 있다
    const stay = this.map.camp ? (Object.keys(PEOPLE) as Npc[]).filter((who) => has(`${who}_camp`)).map((who) => ({ who, ...this.camp.seat(who)!, sits: true, hurt: false })) : [];
    for (const f of [...(this.map.folk ?? []), ...stay]) {
      // 등을 돌리고 떠난 동료는 본래의 자리가 아니라 간 곳에 있다
      if (has(`${f.who}_left`) !== ("if" in f && f.if === `${f.who}_left`)) continue;
      if ((!this.map.camp && has(`${f.who}_camp`)) || ("if" in f && f.if && !has(f.if)) || ("not" in f && f.not && has(f.not))) continue;
      if ([...this.ents.values()].some((e) => e.who === f.who) || has(`${f.who}_in`) || has(`${f.who}_dead`)) continue;
      // 야영지로 오라고 한 사람은 앞서 어디로 사라진 적이 있어도 와 있다
      if (!has(`${f.who}_camp`) && ("back" in f && f.back ? has(`${f.who}_away`) : has(`${f.who}_gone`) || has(`${f.who}_free`))) continue;
      const e = this.raise(f.who, f), hero = e.hero;
      if (f.sits) e.resting = 1;
      if (f.hurt) hero ? (e.hp = Math.ceil(e.maxHp / 2)) : ((e.hp = 3), (e.stunned = true), (e.pace = 0.6));
      if (!e.stunned) this.night.place(e);
    }
  }

  /** 이야기의 인물 하나를 세운다. */
  private raise(who: Npc, f: { x: number; z: number; yaw: number }): Ent {
    const hero = PEOPLE[who].hero, e = this.newEnt(this.nextId++, hero ? "player" : (PEOPLE[who].kind ?? "goblin"), f.x, f.z, f.yaw, hero);
    e.who = e.npc = who;
    if (PEOPLE[who].hp) e.hp = e.maxHp = PEOPLE[who].hp!;
    this.fight?.grade(e, GRADE[who]);
    if (hero && e.gear) (e.gear = this.party.worn(who, e.gear)), this.fight?.dress(e);
    this.ents.set(e.id, e);
    return e;
  }

  /** 야영지에서 기다리던 동료를 L의 곁으로 부른다. 이미 여기에 있으면 그 사람이다. */
  summon(who: Npc, L: Ent): Ent | null {
    const e = [...this.ents.values()].find((q) => q.who === who) ?? this.raise(who, L);
    if (!e.npc) return null;
    e.away = 0;
    if (!this.map.camp && !this.standBy(e, L)) this.settleAt(e, L.x, L.z);
    e.yaw = L.yaw;
    return e;
  }

  clearFolk(): void {
    for (const e of [...this.ents.values()]) if (e.npc) this.ents.delete(e.id);
  }

  private newEnt(id: number, kind: Kind, x: number, z: number, yaw: number, hero: Hero | null = null): Ent {
    return {
      id, kind, x, z, y: this.floor(x, z), facing: faceOf(-Math.sin(yaw), -Math.cos(yaw)), yaw, speed: 0, mode: "adventure", act: "none", actT: 0, dim: false, knack: 0, lot: "", safe: false, front: 0,
      input: NO_INPUT, vy: 0, grounded: true, peak: 0, roll: 0, rollX: 0, rollZ: 0, cool: 0, airRun: false, vx: 0, vz: 0, spring: false, lean: 0, clearT: 0, edge: -99, want: null, seat: "", rollWait: 0, bonusWait: 0, saveWait: 0, still: false, surge: 0, loot: false, aim: null, rush: false, reactWait: 0, art: null, arts: [], who: null, ...freshBody(kind, hero),
    };
  }

  addFoe(kind: Kind, x: number, z: number, yaw: number, hero: Hero | null = null): Ent {
    const e = this.newEnt(this.nextId++, kind, x, z, yaw, hero);
    this.ents.set(e.id, e);
    return e;
  }

  removePlayer(id: number): void {
    this.ents.delete(id);
  }

  setInput(id: number, cmd: InputCmd): void {
    const e = this.ents.get(id);
    if (!e || e.bot) return;
    const mx = Number.isFinite(cmd.mx) ? Math.max(-1, Math.min(1, cmd.mx)) : 0;
    const mz = Number.isFinite(cmd.mz) ? Math.max(-1, Math.min(1, cmd.mz)) : 0;
    // 대화하는 동안에는 서 있는다
    e.input = e.talk || (e.abed && this.camp.busy) ? { mx: 0, mz: 0, run: false } : { mx, mz, run: !!cmd.run, attack: !!cmd.attack };
    if (Number.isFinite(cmd.ax) && Number.isFinite(cmd.az)) (e.input.ax = cmd.ax), (e.input.az = cmd.az);
  }

  act(id: number, a: Action): void {
    const e = this.ents.get(id);
    if (!e) return;
    if (a.kind === "reset") return this.fight.reset(e);
    if (a.kind === "command") return this.party.give(a.order, a.order === "focus" ? (this.fight.pointed(e)?.id ?? 0) : 0);
    if (a.kind === "friendly") return void (this.party.friendly = a.on);
    if (a.kind === "tame") return void (a.on ? this.bonds.tame.add(this.bonds.seatOf(e)) : this.bonds.tame.delete(this.bonds.seatOf(e)));
    if (a.kind === "control") {
      const list = this.party.linked(id).sort((p, q) => p - q), to = a.to ?? list[(list.indexOf(id) + (a.back ? list.length - 1 : 1)) % list.length];
      return void this.party.control(id, to);
    }
    if (a.kind === "thrift") return void (this.party.thrift = a.on);
    if (e.lifted && e.hp > 0 && a.kind === "jump") {
      // 들린 사람은 뛰어서 빠져나온다
      const by = this.ents.get(e.lifted);
      return void (by?.hold && this.things.putDown(by, true));
    }
    if (e.hp <= 0 || e.lifted) return;
    if (a.kind === "say") return this.talks.say(e, a.n, a.at);
    if (a.kind === "leave") return this.talks.close(e);
    if (a.kind === "wake") return this.talks.open(e, "wake", null);
    if (e.talk || this.camp.busy) return;
    if (a.kind === "camp") return this.toCamp(e);
    if (a.kind === "trek") return this.trek(e, a.to);
    if (a.kind === "meal") return this.camp.serve(a.food, a.n);
    if (a.kind === "table") return this.camp.lay(a.auto);
    if (e.abed) return void (e.abed = false);
    if (this.early(e, a)) return;
    if (a.kind === "lie") return this.camp.lie(e, true);
    if (a.kind === "night") return this.nightfall(e);
    if (a.kind === "grow") {
      const t = a.who === undefined ? e : this.ents.get(a.who);
      return void (t && (t === e || t.bot?.leader === id) && this.fight.grow(t, { path: a.path, boons: a.boons }));
    }
    if (a.kind === "buy") return this.trade.buy(e, a.shop, a.item);
    if (a.kind === "sell") return this.trade.sell(e, a.shop, a.item);
    if (a.kind === "draw") return this.fight.draw(e);
    if (a.kind === "potion") return this.fight.potion(e);
    if (a.kind === "surge") return this.fight.surge(e);
    if (a.kind === "loot") return void this.fight.loot(e);
    if (a.kind === "sneak") return this.fight.sneak(e);
    if (a.kind === "parry") return this.fight.parry(e);
    if (a.kind === "rest") return this.fight.rest(e);
    if (a.kind === "skill") return this.fight.cast.use(e, e.sheet.skills[a.n]);
    if (a.kind === "bonus") return this.fight.cast.use(e, e.sheet.bonus);
    if (a.kind === "shove") return this.fight.cast.startShove(e);
    if (a.kind === "interact") return this.fight.interact(e);
    if (a.kind === "grab") return this.fight.grab(e);
    if (a.kind === "flask") return this.fight.flask(e);
    if (a.kind === "pebble") return this.fight.pebble(e);
    if (a.kind === "pry") return this.theft.pry(e);
    if (a.kind === "pocket") return this.theft.pocket(e);
    if (a.kind === "mercy") return this.mercy.toggle(e);
    if (a.kind === "finish") return this.mercy.finish(e);
    if (a.kind === "knack") return this.knack.use(e);
    if (a.kind === "vial") return this.fight.vial(e);
    if (a.kind === "hurl") return this.fight.hurl(e);
    if (a.kind === "leap") return this.fight.leap(e);
    if (a.kind === "guise") {
      const t = a.who === undefined ? e : this.ents.get(a.who);
      return void (t && (t === e || t.bot?.leader === id) && this.guise.wear(t, a.suit));
    }
    if (a.kind === "parley") return this.mercy.parley(e);
    if (a.kind === "equip") {
      const t = a.who === undefined ? e : this.ents.get(a.who);
      return void (t && (t === e || t.bot?.leader === id) && this.fight.equip(t, a.item));
    }
    if (a.kind === "cast") {
      if (!Number.isFinite(a.x) || !Number.isFinite(a.z)) return;
      const x = Math.max(0, Math.min(this.map.w - 0.001, a.x)), z = Math.max(0, Math.min(this.map.h - 0.001, a.z));
      this.events.push({ kind: "cast", tick: this.tick, by: id, fx: String(a.fx), x, z, y: heightAt(this.map, x, z) });
    } else if (a.kind === "jump") {
      if (e.climb) return this.climbs.drop(e);
      // 땅을 딛고 있을 때만. 막 턱을 벗어났으면 아직 딛고 있던 것으로 친다. 구르는 중에는 뛰지 못한다.
      if ((!e.grounded && !this.ledge(e)) || e.roll > 0 || e.prone > 0) return;
      e.edge = -99;
      e.spring = true;
      e.swing = e.task = null;
      this.fight.rouse(e);
      e.stop = 0;
      // 무거운 것을 들었으면 그만큼 덜 뜬다
      e.vy = JUMP_SPEED * Math.sqrt(1 - 0.75 * this.things.strain(e));
      e.grounded = false;
      e.peak = e.y;
      e.airRun = e.input.run;
      this.events.push({ kind: "jump", tick: this.tick, by: id, x: e.x, y: e.y, z: e.z });
    } else if (a.kind === "roll") {
      if (!e.grounded || e.roll > 0 || e.cool > 0) return;
      // 넘어졌으면 굴러서 일찍 일어난다
      if (e.prone > TRIP.ticks - TRIP.rollAfter) return;
      if (e.mode === "combat") {
        const cost = rollCost(e.sheet);
        if (e.stamina < cost) return void this.events.push({ kind: "tired", tick: this.tick, by: id });
        this.fight.spend(e, cost);
      }
      // 누르고 있는 방향으로, 없으면 보는 방향으로 구른다
      let dx = e.input.mx, dz = e.input.mz;
      const len = Math.hypot(dx, dz);
      if (len < 0.05) (dx = -Math.sin(e.yaw)), (dz = -Math.cos(e.yaw));
      else (dx /= len), (dz /= len);
      // 구르기는 휘두르던 것을 끊고 언제든 나간다. 들고 있던 것은 놓는다
      e.swing = e.task = null;
      this.things.putDown(e, true);
      this.fight.rouse(e);
      e.stop = 0;
      e.prone = 0;
      e.roll = ROLL_TICKS;
      e.yaw = yawOf(dx, dz);
      e.rollX = dx;
      e.rollZ = dz;
      e.cool = ROLL_COOLDOWN_TICKS;
      e.facing = faceOf(dx, dz);
      this.events.push({ kind: "roll", tick: this.tick, by: id, x: e.x, y: e.y, z: e.z });
    }
  }

  /** 막 턱을 벗어난 참인가. */
  private ledge(e: Ent): boolean {
    return !e.grounded && this.tick - e.edge <= LEDGE && !e.tossed && e.fly <= 0;
  }

  /** 때만 이른 조작이면 잠깐 받아 둔다. 땅에 닿기 직전의 점프, 휘두르는 끝에 누른 기술이 사라지지 않는다. */
  private early(e: Ent, a: Action): boolean {
    const art = a.kind === "skill" || a.kind === "bonus" || a.kind === "shove";
    if (!art && a.kind !== "jump" && a.kind !== "roll") return false;
    if (e.climb || !this.unready(e, a)) return (e.want = null), false;
    e.want = { a, until: this.tick + (art ? EAGER.art : EAGER.move) };
    return true;
  }
  /** 곧 할 수 있게 되지만 지금은 못 하는가. */
  private unready(e: Ent, a: Action): boolean {
    if (a.kind === "jump") return (!e.grounded && !this.ledge(e)) || e.roll > 0 || e.prone > 0;
    if (a.kind === "roll") return !e.grounded || e.roll > 0 || e.cool > 0 || e.prone > TRIP.ticks - TRIP.rollAfter;
    return e.roll > 0 || e.prone > 0 || !e.grounded || e.fly > 0 || !!e.task || this.fight.cast.engaged(e, a);
  }
  /** 받아 둔 조작을 할 때가 되었으면 한다. */
  private eager(e: Ent): void {
    const q = e.want!;
    if (this.tick > q.until || e.hp <= 0 || e.talk || e.lifted) return void (e.want = null);
    if (!this.unready(e, q.a)) (e.want = null), this.act(e.id, q.a);
  }

  /** 뛰어든다: air틱 동안 (dx, dz)만큼 나아가고, high면 그동안 몸이 뜬다. */
  fling(e: Ent, dx: number, dz: number, air: number, high: boolean): void {
    e.fly = air;
    e.flyX = dx / air;
    e.flyZ = dz / air;
    if (!high) return;
    e.vy = (GRAVITY * DT * (air + 1)) / 2;
    e.grounded = false;
    e.peak = e.y;
  }

  /** 뒤로 낮고 짧게 뛴다. */
  hop(e: Ent, dx: number, dz: number): void {
    e.vy = 3.4;
    e.grounded = false;
    e.peak = e.y;
    e.kx += dx * 0.4;
    e.kz += dz * 0.4;
    this.events.push({ kind: "jump", tick: this.tick, by: e.id, x: e.x, y: e.y, z: e.z });
  }

  teleport(id: number, x: number, z: number): void {
    const e = this.ents.get(id);
    if (!e) return;
    e.x = x;
    e.z = z;
    e.y = this.floor(x, z);
    e.vy = 0;
    e.climb = null;
    e.aboard = 0;
    e.vx = e.vz = 0;
    e.want = null;
    e.grounded = true;
    e.roll = 0;
  }

  /** 일행이 함께 다른 맵으로 떠난다. 사람이 조종하는 캐릭터는 모두 가까이 와 있어야 한다. */
  depart(p: Ent, gate: number, hush = false): void {
    const g = this.map.gates?.[gate];
    if (g?.climb) return void (this.climbs.start(p, gate) || this.climbs.free(p, gate) || this.events.push({ kind: "refuse", tick: this.tick, by: p.id, why: "rope" }));
    if (g) this.leave(p, gate, g, g.r + 6, hush);
  }

  /** 이야기에서 땅의 모습이 바뀌었으면, 숨을 돌린 순간에 바뀐 맵으로 옮긴다. */
  private turned = 0;
  private turnOver(): void {
    if (!this.map.shift || this.tick < this.turned || this.tick % 30) return;
    const s = this.map.shift.find((q) => this.party.flags.has(q.flag));
    if (!s) return;
    const all = this.party.all();
    if (!all.some((e) => !e.bot) || !this.fight.calm() || !this.things.still() || all.some((e) => e.talk || e.hp <= 0 || !e.grounded || e.lifted || e.fly > 0 || e.mode === "combat")) return;
    for (const e of all) if (e.hold) this.things.putDown(e, true);
    this.turned = this.tick + 300;
    this.events.push({ kind: "travel", tick: this.tick, by: all.find((e) => !e.bot)!.id, gate: s.gate });
  }

  /** 야영지로 간다. 어디서든 떠날 수 있지만 둘레가 조용해야 한다. 야영지에서는 왔던 자리로 돌아간다. */
  toCamp(p: Ent): void {
    if (!this.map.camp && this.fight.calm() && !this.fight.safe(p)) return void this.events.push({ kind: "gather", tick: this.tick, by: p.id, why: "near" });
    this.leave(p, -1, p, this.map.camp ? 99 : 9);
  }

  /** 야영지에서 자지 않고 해가 지기를 기다려 길을 나선다. */
  private nightfall(p: Ent): void {
    if (!this.map.camp || this.camp.phase !== "eve" || this.party.flags.has("dark")) return;
    const why = this.held(p, 99);
    if (why) return void this.events.push({ kind: "gather", tick: this.tick, by: p.id, why });
    this.party.flags.add("dark");
    this.leave(p, -1, p, 99);
  }

  /** 지도에서 고른 곳으로 지나온 길을 따라간다. 이웃한 지역("@지역")이면 그리로 난 문까지 가서 나선다. */
  private trek(p: Ent, to: string): void {
    if (this.map.camp || !this.trail.open.includes(to)) return;
    const why = this.held(p, 9);
    if (why) return void this.events.push({ kind: "gather", tick: this.tick, by: p.id, why });
    const way = this.trail.route(p, to);
    if (!way) return;
    // 바로 앞이 막혔으면 한 발도 떼지 않는다
    if (way.cut && Math.hypot(way.x - p.x, way.z - p.z) < 3) return void this.events.push({ kind: "gather", tick: this.tick, by: p.id, why: "road" });
    // 기다리라고 한 동료는 그 자리를 지킨다. 다른 지역으로 갈 때는 모두 함께 간다
    const all = this.party.all().filter((e) => way.gate >= 0 || !e.bot?.stay);
    for (const e of all) if (e.hold) this.things.putDown(e, true);
    this.settleAt(p, way.x, way.z);
    for (const e of all) if (e !== p && !this.standBy(e, p)) this.settleAt(e, way.x, way.z);
    if (way.gate >= 0) return void this.events.push({ kind: "travel", tick: this.tick, by: p.id, gate: way.gate });
    this.events.push({ kind: "trek", tick: this.tick, by: p.id, name: way.name, cut: way.cut });
  }

  /** 지금 함께 떠날 수 없는 까닭. */
  private held(g: { x: number; z: number }, reach: number): "fight" | "down" | "talk" | "far" | null {
    const all = this.party.all();
    return !this.fight.calm() || all.some((e) => e.mode === "combat") ? "fight" : all.some((e) => e.hp <= 0) ? "down" : all.some((e) => e.talk) ? "talk" : all.some((e) => !e.bot && Math.hypot(e.x - g.x, e.z - g.z) > reach) ? "far" : null;
  }

  private leave(p: Ent, gate: number, g: { x: number; z: number }, reach: number, hush = false): void {
    const all = this.party.all(), why = this.held(g, reach);
    this.trail.mark(p);
    if (why && hush) return;
    if (why) return void this.events.push({ kind: "gather", tick: this.tick, by: p.id, why });
    for (const e of all) if (e.hold) this.things.putDown(e, true);
    this.knack.wake();
    this.events.push({ kind: "travel", tick: this.tick, by: p.id, gate });
  }

  /** L의 등 뒤로 설 만한 자리에 세운다. 없으면 false. */
  standBy(e: Ent, L: Ent, lean = 0): boolean {
    for (let i = 0; i < 10; i++) {
      const a = L.yaw + Math.PI + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.6 + lean, x = L.x - Math.sin(a) * 1.3, z = L.z - Math.cos(a) * 1.3, y = this.floor(x, z);
      if (Math.abs(y - L.y) > 0.8 || !this.clear(x, z, y) || this.ground.hot(x, z, y)) continue;
      this.teleport(e.id, x, z);
      return true;
    }
    return false;
  }

  /** 저장된 자리에 세운다. 그 사이 맵이 바뀌어 설 수 없으면 가까운 곳에, 그것도 안 되면 시작 지점에 세운다. */
  settleAt(e: Ent, x: number, z: number): void {
    const s = this.map.spawn, ok = (px: number, pz: number) => inBounds(this.map, px, pz) && this.clear(px, pz, this.floor(px, pz));
    if (inBounds(this.map, x, z))
      for (const r of [0, 0.1, 0.3, 0.6, 1, 1.6])
        for (let i = 0; i < (r ? 8 : 1); i++) {
          const px = x + Math.cos((i * Math.PI) / 4) * r, pz = z + Math.sin((i * Math.PI) / 4) * r;
          if (ok(px, pz)) return this.teleport(e.id, px, pz);
        }
    this.teleport(e.id, s.x, s.z);
  }

  blocks(x: number, z: number): Block[] | undefined {
    return this.grid.get(Math.floor(z) * GRID_W + Math.floor(x));
  }

  /** 발밑의 바닥: 땅, 또는 발바닥에 닿는 물건의 윗면. */
  floor(x: number, z: number, bare: boolean | "doors" = false): number {
    let y = heightAt(this.map, x, z);
    const list = this.blocks(x, z);
    if (list)
      for (const b of list) {
        if (b.shape.soft || (bare === true && b.thing && !b.tough) || Math.hypot(x - b.x, z - b.z) > b.shape.reach * b.scale + FOOT_RADIUS) continue;
        for (const [dx, dz] of SOLE) {
          const t = topAt(b, x + dx * FOOT_RADIUS, z + dz * FOOT_RADIUS);
          if (t < TALL && t > y) y = t;
        }
      }
    return y;
  }

  /** 몸이 잠긴 깊이. 다리나 물건 위에 서 있으면 젖지 않는다. */
  wet(e: { x: number; y: number; z: number }): number {
    return Math.min(this.depth(e.x, e.z), (this.level ?? -99) - e.y);
  }

  /** 지금의 수면. 파도가 치는 곳에서는 때마다 오르내린다. */
  get level(): number | null {
    const wl = this.map.waterLevel;
    return wl === null ? null : wl + (this.works?.mine.swell ?? 0);
  }
  /** 위에서 보아 (x, z)에 닿는 면: 다리나 부두가 있으면 그 윗면, 없으면 땅. 놓인 물건은 치지 않는다. */
  top(x: number, z: number, y?: number): number {
    return footing(this.map, x, z, y, this.party?.flags);
  }
  /** 지금 이 자리의 물의 깊이. 물 밖이면 음수. */
  depth(x: number, z: number): number {
    return waterDepth(this.map, x, z, this.works?.mine.swell ?? 0);
  }

  /** 덤불 속에 있는가. 덤불의 윗면보다 발이 높으면 뛰어넘는 중이다. */
  inBush(x: number, z: number, y: number): boolean {
    return !!this.blocks(x, z)?.some((b) => b.shape.soft && Math.hypot(x - b.x, z - b.z) < b.shape.reach * b.scale && topAt(b, x, z) > y + 0.1);
  }

  /**
   * 물건 b의 옆면이 발 높이 y인 몸에 걸리는가. 걸리면 out에 빠져나갈 방향을 적는다.
   * 걸어서 오를 만한 턱은 걸리지 않는다. 기운 면을 타고 오르거나 윗면의 굴곡을 넘을 수 있다.
   */
  private hits(b: Block, x: number, z: number, y: number, out?: number[]): boolean {
    if (b.shape.soft) return false;
    const r = PROP_RADIUS - (b.shape.give ?? 0);
    if (Math.hypot(x - b.x, z - b.z) > b.shape.reach * b.scale + r) return false;
    let hit = false, ox = 0, oz = 0;
    for (const [dx, dz] of DISC) {
      if (topAt(b, x + dx * r, z + dz * r) <= y + MAX_STEP) continue;
      if (!out) return true;
      hit = true;
      ox -= dx;
      oz -= dz;
    }
    if (hit && out) {
      // 온몸이 파묻혀 방향이 없으면 물건의 한가운데에서 멀어진다
      if (Math.hypot(ox, oz) < 0.01) (ox = x - b.x), (oz = z - b.z + 1e-4);
      const l = Math.hypot(ox, oz);
      out[0] = ox / l;
      out[1] = oz / l;
    }
    return hit;
  }

  /** (x, z)에서 발 높이 y인 것의 옆을 막는 물건. */
  blocker(x: number, z: number, y: number): Block | null {
    return this.blocks(x, z)?.find((b) => this.hits(b, x, z, y)) ?? null;
  }

  /** 발 높이 y인 몸이 (x, z)에 있을 수 있는가. 벽이나 물건의 옆면에 걸치면 안 된다. bare면 부술 수 있는 물건은, "doors"면 여닫는 문만 없는 것으로 친다. */
  clear(x: number, z: number, y: number, bare: boolean | "doors" = false): boolean {
    const m = this.map, r = BODY_RADIUS;
    if (!inBounds(m, x - r, z) || !inBounds(m, x + r, z) || !inBounds(m, x, z - r) || !inBounds(m, x, z + r)) return false;
    // 암벽의 아래쪽: 밑동이 앞으로 나와 있으므로 그만큼 떨어져야 한다
    for (let k = 0; k < m.cliffs.length; k++) {
      const c = m.cliffs[k], wall = wallHeight(c, x, z);
      if (wall <= MAX_STEP) continue;
      const f = c.f.at(x, z);
      if (f > 0 || -f >= r + BATTER * wall) continue;
      this.side.fill(0);
      this.side[k] = 1;
      if (y < heightAt(m, x, z, this.side) - LIP) return false;
    }
    const list = this.blocks(x, z);
    if (list) for (const b of list) if (!(bare && (b.hinge || (bare === true && b.thing && !b.tough))) && this.hits(b, x, z, y)) return false;
    return true;
  }

  /** (x, z) 둘레에 물건이나 암벽이 있는가. 길 찾기는 이런 자리만 꼼꼼히 밟아 본다. */
  rough(x: number, z: number): boolean {
    for (let k = 0; k < 4; k++) if (this.blocks(x + (k & 1 ? 0.6 : -0.6), z + (k & 2 ? 0.6 : -0.6))?.some((b) => !b.shape.soft)) return true;
    return this.map.cliffs.some((c) => wallHeight(c, x, z) > MAX_STEP && Math.abs(c.f.at(x, z)) < 1.6);
  }

  /** (x, z)로 뛴다: 떠 있는 동안 그 자리로 나아간다. low면 턱에서 가볍게 내려선다. */
  leap(e: Ent, x: number, z: number, low: boolean): void {
    if (!e.grounded || e.roll > 0 || e.prone > 0 || e.hurt > 0 || e.hold || e.buffs.has("held")) return;
    e.vy = low ? HOP.low : HOP.high;
    e.grounded = false;
    e.peak = e.y;
    e.hopTo = { x, z };
    e.yaw = yawOf(x - e.x, z - e.z);
    this.events.push({ kind: "jump", tick: this.tick, by: e.id, x: e.x, y: e.y, z: e.z });
  }

  /** e가 (x, z)로 옮겨 갈 수 있는가. */
  free(e: Ent, x: number, z: number): boolean {
    if (!this.clear(x, z, e.y)) return false;
    const fl = this.floor(x, z);
    // 떠 있으면 발보다 낮은 바닥 위로는 어디든 지나간다
    if (!e.grounded) return fl <= e.y + LIP;
    return fl - e.y <= MAX_STEP && e.y - fl <= DROP_MAX;
  }

  /** (dx, dz)로 가다 막혔을 때 실제로 갈 수 있는 만큼. 벽의 결을 찾아 그쪽으로 틀고, 튼 만큼 짧아진다. */
  private slide(e: Ent, dx: number, dz: number): [number, number] {
    const turn = (a: number): [number, number] => {
      const c = Math.cos(a), s = Math.sin(a);
      return [(dx * c - dz * s) * c, (dx * s + dz * c) * c];
    };
    const open = (a: number) => {
      const [x, z] = turn(a);
      return this.free(e, e.x + x, e.z + z);
    };
    const first = e.lean || 1;
    e.clearT = 0;
    for (let a = DEFLECT; a <= DEFLECT_MAX; a += DEFLECT)
      for (const side of [first, -first]) {
        if ((e.lean && side !== first && a > DEFLECT_KEEP) || !open(a * side)) continue;
        e.lean = side;
        let lo = a - DEFLECT, hi = a;
        for (let i = 0; i < 3; i++) {
          const mid = (lo + hi) / 2;
          if (open(mid * side)) hi = mid;
          else lo = mid;
        }
        return turn(hi * side);
      }
    return [0, 0];
  }

  /** 벽이나 물건의 옆면에 걸쳤으면 밖으로 밀어낸다. 턱에서 내려서거나 떨어질 때 생긴다. */
  private pushOut(e: Ent): void {
    // 땅에서는 조금씩 밀어 움직임이 튀지 않게 하고, 떠 있을 때는 한 번에 빼낸다
    const m = this.map;
    this.shed(e, e.grounded ? 0.12 : 1);
    const dir = [0, 0];
    for (let i = 0; i < 3; i++) {
      const b = this.blocks(e.x, e.z)?.find((q) => this.hits(q, e.x, e.z, e.y, dir));
      if (!b) break;
      const nx = e.x + dir[0] * PUSH, nz = e.z + dir[1] * PUSH;
      if (inBounds(m, nx, nz)) (e.x = nx), (e.z = nz);
    }
  }

  /** 암벽의 밑동에 박힌 몸이나 물건을 벽에서 most까지 떼어 놓는다. 밑동은 윗변보다 앞으로 나와 있다. */
  shed(e: { x: number; y: number; z: number }, most: number): void {
    const m = this.map, r = BODY_RADIUS;
    for (let k = 0; k < m.cliffs.length; k++) {
      const c = m.cliffs[k], wall = wallHeight(c, e.x, e.z);
      if (wall <= MAX_STEP) continue;
      const f = c.f.at(e.x, e.z), pen = r + BATTER * wall + f;
      if (f > 0 || pen <= 0) continue;
      this.side.fill(0);
      this.side[k] = 1;
      if (e.y >= heightAt(m, e.x, e.z, this.side) - LIP) continue;
      // 벽에서 멀어지는 쪽: f가 줄어드는 방향
      const gx = c.f.at(e.x + 0.2, e.z) - c.f.at(e.x - 0.2, e.z), gz = c.f.at(e.x, e.z + 0.2) - c.f.at(e.x, e.z - 0.2), gl = Math.hypot(gx, gz);
      if (gl < 1e-6) continue;
      const d = Math.min(pen, most), nx = e.x - (gx / gl) * d, nz = e.z - (gz / gl) * d;
      if (inBounds(m, nx, nz)) (e.x = nx), (e.z = nz);
    }
  }

  /** 일행에게서 멀리 떨어져 가만히 있는 인물은 쉬게 둔다. 넓은 땅에서 모두를 틱마다 셈하지 않기 위해서다. */
  private doze(): void {
    const ps = this.party.all();
    for (const e of this.ents.values())
      // 낌새를 챈 채로 재우면 그 낌새가 영영 남아, 떠나지도 저장하지도 못한다
      e.asleep = (!!e.mind || !!e.npc) && (e.hp <= 0 || e.wary <= 0) && e.grounded && !e.lifted && e.speed === 0 && !e.swing && !e.task && !e.talk && !(e.npc && (e.home || this.night.roams(e))) && e.kx === 0 && e.kz === 0 && e.prone <= 0 && (!e.mind || (!this.works.fraying && this.fight.idle(e))) && !ps.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < SLEEP);
  }

  step(): void {
    this.tick++;
    this.turnOver();
    if (this.tick % 10 === 1) this.doze(), this.climbs.tell();
    for (const e of this.ents.values()) if (e.want) this.eager(e);
    this.fight.think();
    for (const e of this.ents.values()) {
      if (e.soar) {
        // 하늘에 있다. 자리는 heath.ts가 옮긴다
        (e.speed = 0), (e.act = "soar"), (e.actT = 0), (e.asleep = false);
        continue;
      }
      if (e.asleep) {
        // 쉬는 몸도 딛고 있던 것이 치워지면 떨어진다
        if ((this.tick + e.id) % 10 !== 0 || e.slumber || this.floor(e.x, e.z) > e.y - 0.12) continue;
        e.asleep = false;
      }
      // 침대나 의자에서 자는 사람은 누운 그대로다
      if (e.slumber) {
        e.speed = 0;
        continue;
      }
      if (e.cool > 0) e.cool--;
      const ox = e.x, oz = e.z;
      e.still = e.stop > 0;
      if (e.lifted || e.aboard || e.climb) e.vx = e.vz = 0;
      if (e.lifted) {
        e.climb = null;
        // 들렸거나 던져졌다. 자리는 things.ts가 옮긴다
        e.speed = 0;
        this.pose(e, false);
        continue;
      }
      if (e.aboard && this.works.mine.aboard(e)) {
        // 광차에 탔다. 자리는 mine.ts가 옮긴다
        if (e.stop > 0) e.stop--;
        e.speed = 0;
        this.pose(e, false);
        continue;
      }
      if (e.stop > 0) {
        // 타격의 충격으로 굳었다. 떠 있어도 그 자리에 멈춘다.
        e.stop--;
        e.speed = 0;
        this.pose(e, e.roll > 0);
        continue;
      }

      if (e.climb && this.climbs.hang(e)) {
        // 밧줄이나 바위턱에 매달려 있다. 자리는 climb.ts가 옮긴다
        e.speed = this.climbs.gripping(e) ? 0 : Math.hypot(e.x - ox, e.z - oz) / DT;
        this.pose(e, false);
        continue;
      }

      // ---- 가려는 방향과 속도
      let dx = 0, dz = 0;
      const rolling = e.roll > 0;
      if (rolling) {
        // 처음에 빠르고 끝에 느려진다. 틱마다의 거리를 모두 더하면 ROLL_DIST가 된다.
        const i = ROLL_TICKS - e.roll, w = 1.5 - i / (ROLL_TICKS - 1), d = (ROLL_DIST / ROLL_TICKS) * w;
        dx = e.rollX * d;
        dz = e.rollZ * d;
        // 구르던 힘이 다음 걸음으로 이어진다
        (e.vx = dx / DT), (e.vz = dz / DT);
        e.roll--;
      } else {
        let { mx, mz } = e.input, gx = 0, gz = 0, halt = false;
        const len = Math.hypot(mx, mz);
        if (len >= 0.05 && e.hp > 0 && !e.buffs.has("held") && e.hurt <= 0 && e.prone <= 0 && e.resting <= 0 && !e.abed) {
          if (len > 1) (mx /= len), (mz /= len);
          // 전투 상태의 달리기는 스태미나를 쓴다. 바닥나면 숨을 고를 때까지 걷는다.
          const spends = !e.mind && e.mode === "combat", tired = spends && e.winded;
          if (spends && !tired && e.input.run && e.grounded && !e.swing) this.fight.spend(e, STAMINA.run * DT * e.sheet.ease);
          let sp = ((e.grounded ? e.input.run && !tired && !e.sneak : e.airRun) ? RUN_SPEED : WALK_SPEED) * e.pace * (e.rushing > 0 ? ORDER_RUSH.pace : 1);
          sp *= (e.sheet.pace + (e.buffs.has("rage") ? e.sheet.perks.ragePace : 0)) * (e.buffs.has("haste") ? 1.3 : 1) * (e.buffs.has("stride") ? 1.12 : 1) * this.ground.drag(e) * this.works.heath.mire(e) * (e.buffs.has("slow") ? 0.5 : 1) * (e.hold ? this.things.burden(e) : 1);
          if (e.sneak) sp *= SNEAK.pace;
          // 뒤처진 동료는 조금 더 서두른다
          if (e.bot?.going && e.mode !== "combat" && e.bot.pace > RUN_SPEED) sp *= e.bot.pace / RUN_SPEED;
          // 휘두른 뒤에는 자세가 풀리면서 걸음이 돌아온다
          if (e.swing) sp *= Math.max(SWING_SLOW, SWING_LOOSE * this.fight.loosened(e));
          else if (e.parry > 0 || e.task) sp *= SWING_SLOW;
          if (e.grounded) sp *= 1 - Math.min(0.5, Math.max(0, this.wet(e) - WADE_DEPTH) * 0.9);
          if (e.grounded && this.inBush(e.x, e.z, e.y)) sp *= BUSH_SLOW;
          gx = mx * sp;
          gz = mz * sp;
          // 적은 제 발로 불길에 들어가지 않는다
          if ((e.mind || e.bot) && this.ground.hot(e.x + mx * 0.35, e.z + mz * 0.35, e.y, e) && !this.ground.hot(e.x, e.z, e.y, e)) (gx = gz = 0), (halt = true);
          e.facing = faceOf(mx, mz);
          if (!e.swing && !e.task && !e.eyes && e.parry <= 0) e.yaw = e.mind || e.bot ? turnTo(e.yaw, yawOf(mx, mz), TURN.free) : yawOf(mx, mz);
        }
        // 저절로 움직이는 인물은 길 찾기가 이미 결을 골라 준다. 한 박자 늦으면 턱과 모서리에서 어긋난다
        if (halt || (e.spring && (gx || gz))) (e.vx = gx), (e.vz = gz);
        else if (e.mind || e.bot || e.npc) {
          // 그래서 방향은 바로 따르고 빠르기만 고르게 바꾼다. 거꾸로 돌아설 때는 먼저 발을 멈춘다
          const was = Math.hypot(e.vx, e.vz), go = Math.hypot(gx, gz);
          if (!e.grounded || go < 0.01 || was > RUN_SPEED * 2) (e.vx = gx), (e.vz = gz);
          else if (gx * e.vx + gz * e.vz < -0.3 * was * go && was > GAIT.back) (e.vx *= 1 - GAIT.back / was), (e.vz *= 1 - GAIT.back / was);
          else {
            const k = Math.min(1, (Math.min(was, go) + GAIT.up) / go);
            (e.vx = gx * k), (e.vz = gz * k);
          }
        }
        else {
          // 몸에는 무게가 있다. 한순간에 빨라지거나 멎지 않고, 달리다 돌아서면 발을 버틴다
          const ux = gx - e.vx, uz = gz - e.vz, l = Math.hypot(ux, uz), brake = gx * e.vx + gz * e.vz <= 0 && (e.vx !== 0 || e.vz !== 0);
          const k = (e.grounded ? (brake ? SLOW_DOWN : SPEED_UP) * this.ground.grip(e, SLICK) : AIR_TURN) * DT;
          if (l <= k) (e.vx = gx), (e.vz = gz);
          else (e.vx += (ux / l) * k), (e.vz += (uz / l) * k);
        }
        e.spring = false;
        dx = e.vx * DT;
        dz = e.vz * DT;
      }
      // 겨눈 자리로 뛰는 중. 맞거나 밀쳐지면 그만둔다
      if (e.hopTo) {
        if (e.grounded || e.hurt > 0 || e.tossed || e.hp <= 0) e.hopTo = null;
        else {
          const x = e.hopTo.x - e.x, z = e.hopTo.z - e.z, l = Math.hypot(x, z), d = Math.min(l, HOP.pace * DT);
          (dx = l > 1e-6 ? (x / l) * d : 0), (dz = l > 1e-6 ? (z / l) * d : 0);
          (e.vx = dx / DT), (e.vz = dz / DT);
        }
      }
      // 뛰어드는 중: 정해 둔 만큼 곧게 나아간다
      if (e.fly > 0) {
        e.fly--;
        dx = e.flyX;
        dz = e.flyZ;
        e.vx = e.vz = 0;
        // 밀쳐진 몸은 땅에 닿은 뒤에도 조금 더 미끄러진다
        if (e.fly === 0 && e.tossed) (e.kx += dx * 0.45), (e.kz += dz * 0.45);
      }
      // 얻어맞거나 내디디며 밀리는 힘
      if (e.kx !== 0 || e.kz !== 0) {
        dx += e.kx;
        dz += e.kz;
        e.kx *= 0.7;
        e.kz *= 0.7;
        if (Math.hypot(e.kx, e.kz) < 0.004) e.kx = e.kz = 0;
      }

      // 물살에 떠밀린다. 서 있는 주민은 제자리를 지킨다
      const deep = e.grounded && (!e.npc || e.hp <= 0) && this.map.currents ? this.wet(e) : 0;
      if (deep > SWEEP_DEPTH) {
        const [cu, cv] = currentAt(this.map, e.x, e.z), give = e.hp > 0 ? Math.min(0.5, (deep - SWEEP_DEPTH) * 1.4) * Math.min(1.3, Math.sqrt(160 / this.fight.weigh(e))) : 0.6;
        dx += cu * give * DT;
        dz += cv * give * DT;
      }

      // ---- 옆으로
      if (dx === 0 && dz === 0) e.lean = 0;
      else {
        const go = this.free(e, e.x + dx, e.z + dz);
        if (e.tossed) this.bumped(e, dx, dz, go);
        if (go) {
          e.x += dx;
          e.z += dz;
          if (e.lean && ++e.clearT > LEAN_TICKS) e.lean = 0;
        } else {
          // 막히면 벽의 결을 따라 미끄러진다. 비스듬할수록 덜 느려지고, 정면으로 부딪히면 멈춘다.
          if (e.grounded && !e.mind && !e.npc && !e.bot) this.things.kick(e, dx, dz);
          let [tx, tz] = this.slide(e, dx, dz);
          // 막 발을 떼는 짧은 걸음은 모서리의 잔 턱에도 걸린다. 제 걸음의 너비로 한 번 더 본다
          const l = Math.hypot(dx, dz), wide = WALK_SPEED * DT;
          if (!tx && !tz && l > 1e-4 && l < wide && e.kx === 0 && e.kz === 0) [tx, tz] = this.slide(e, (dx / l) * wide, (dz / l) * wide);
          e.x += tx;
          e.z += tz;
          // 벽에 대고 뛰던 힘은 벽이 받아 준다
          if (!rolling && e.fly <= 0 && e.kx === 0 && e.kz === 0) (e.vx = tx / DT), (e.vz = tz / DT);
        }
      }
      this.pushOut(e);

      // ---- 위아래로
      const fl = Math.max(this.floor(e.x, e.z), this.things.deck(e) ?? -1e9);
      if (e.grounded) {
        // 비탈과 낮은 턱은 발이 바닥을 따라간다. 그보다 높은 턱에서 내려서면 떨어진다.
        if (e.y - fl > MAX_STEP) {
          e.grounded = false;
          e.vy = 0;
          e.peak = e.y;
          e.airRun = e.input.run;
          e.edge = this.tick;
        } else e.y = fl;
      }
      if (!e.grounded) {
        e.vy -= GRAVITY * DT;
        e.y += e.vy * DT;
        if (e.y > e.peak) e.peak = e.y;
        if (e.y <= fl) {
          const drop = e.peak - fl;
          e.y = fl;
          e.vy = 0;
          e.grounded = true;
          this.events.push({ kind: "land", tick: this.tick, by: e.id, x: e.x, y: e.y, z: e.z, drop, hard: drop > HARD_LANDING, wet: this.wet(e) > 0.04 });
          this.fight.landed(e, drop);
        }
      }

      // 떨어지다가 물건의 옆면보다 낮아졌으면 곧바로 빼낸다
      if (!e.grounded) this.pushOut(e);

      // ---- 화면에 알릴 상태
      e.speed = Math.hypot(e.x - ox, e.z - oz) / DT;
      this.pose(e, rolling);
      e.safe = e.roll > ROLL_TICKS - ROLL_SAFE_TICKS;
      // 납작한 그림 위에 올라섰으면, 그 그림보다 앞에 그려지도록 앞으로 당길 거리를 알린다. 3D 모델은 앞뒤가 저절로 맞는다.
      e.front = 0;
      for (const b of this.blocks(e.x, e.z) ?? []) if (b.shape.flat && e.y > b.baseY + 0.1 && Math.hypot(e.x - b.x, e.z - b.z) < b.shape.reach + FOOT_RADIUS) e.front = Math.max(e.front, b.z + b.shape.reach - e.z + 0.05);
    }
    this.things.step();
    this.works.step();
    this.ground.step();
    this.talks.step();
    this.camp.step();
    this.tells.step();
    this.tale.step();
    this.chart.step();
    this.trail.step();
    this.sills.step();
    this.chat.step();
    share(this);
    this.bonds.step();
    this.traces.step();
    this.theft.step();
    this.night.step();
    this.mercy.step();
    this.guise.step();
    this.knack.step();
    this.fight.settle();
  }

  /** 밀쳐져 날아가는 몸이 벽이나 물건, 다른 사람에게 부딪히는지 본다. */
  private bumped(e: Ent, dx: number, dz: number, go: boolean): void {
    const d = Math.hypot(dx, dz), speed = d / DT, ux = dx / (d || 1), uz = dz / (d || 1);
    if (speed < 2.5) return void (e.grounded && e.fly <= 0 && (e.tossed = 0));
    if (!go) {
      const id = this.blocker(e.x + dx, e.z + dz, e.y)?.thing;
      e.fly = 0;
      (e.kx = -dx * 0.25), (e.kz = -dz * 0.25);
      return this.fight.smack(e, ux, uz, speed, (id && this.things.all.get(id)) || null);
    }
    for (const q of this.ents.values()) {
      if (q === e || q.id === e.tossed || q.hp <= 0 || q.lifted || q.safe || Math.abs(q.y - e.y) > 0.9 || Math.hypot(q.x - e.x - dx, q.z - e.z - dz) > 0.45 || (q.x - e.x) * dx + (q.z - e.z) * dz <= 0) continue;
      e.fly = 0;
      (e.kx = dx * 0.2), (e.kz = dz * 0.2);
      return this.fight.tumble(e, q, ux, uz);
    }
  }

  /** 화면에 알릴 동작을 고른다. */
  private pose(e: Ent, rolling: boolean): void {
    if (e.hp <= 0) {
      e.act = "down";
      e.actT = Math.min(1, e.downFor / 14);
    } else if (e.lifted) {
      // 드러누운 채로 버둥거린다
      e.act = "prone";
      e.actT = 0.86 + 0.1 * Math.sin(this.tick * 0.9);
    } else if (e.abed || e.mind?.doze) {
      e.act = "sleep";
      e.actT = e.mind ? 1 : 0;
    } else if (e.speed < 0.2 && this.mercy.captive(e)) {
      e.act = "kneel";
      e.actT = 0;
    } else if (e.talk?.scene === "wake") {
      e.act = "rest";
      e.actT = 0;
    } else if (rolling) {
      e.act = "roll";
      e.actT = 1 - e.roll / ROLL_TICKS;
    } else if (e.prone > 0) {
      // 쓰러지는 동작을 빠르게 틀고, 끝 무렵에는 거꾸로 틀어 일어난다
      e.act = "prone";
      e.actT = Math.min(1, (TRIP.ticks - e.prone) / 7, e.prone / 12);
    } else if (e.climb) {
      e.act = this.climbs.gripping(e) ? "climb" : "none";
      e.actT = e.act === "climb" ? (e.climb.done * 0.8) % 1 : 0;
    } else if (!e.grounded && !e.swing) {
      e.act = "jump";
      e.actT = e.vy > 0 ? 0 : 1;
    } else if (e.swing) {
      e.act = "attack";
      e.actT = Math.min(1, (e.swing.t + e.swing.part) / e.swing.len);
      e.blow = e.swing.n;
    } else if (e.task) {
      e.act = e.task.kind === "knack" && e.hero && CHANTS.includes(e.hero.cls) ? "cast" : e.task.kind === "cast" || e.task.kind === "shove" || e.task.kind === "throw" || e.task.kind === "aid" ? e.task.kind : "work";
      e.actT = Math.min(1, e.task.t / e.task.len);
      e.art = e.task.id;
    } else if (e.parry > 0 || e.parried > 0) {
      // 앞의 절반은 무기를 세우고 기다리는 자세, 뒤의 절반은 쳐 내는 동작이다
      e.act = "parry";
      e.actT = e.parried > 0 ? 1 - (0.5 * e.parried) / PARRY.pose : Math.min(0.5, (PARRY.window - e.parry + 1) / 6);
    } else if (e.resting > 0) {
      e.act = "rest";
      e.actT = e.resting / REST.ticks;
    } else if (e.hurt > 0) {
      e.act = "hurt";
      e.actT = Math.max(0, 1 - e.hurt / HURT_TICKS);
    } else {
      e.act = "none";
      e.actT = 0;
    }
  }

  snapshot(): Snapshot {
    const entities: EntityState[] = [];
    for (const e of this.ents.values())
      entities.push({
        id: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z, facing: e.facing, yaw: e.yaw, speed: e.speed, mode: e.mode, act: e.act, actT: e.actT, blow: e.blow, safe: e.safe, front: e.front, lot: this.mercy.lot(e), soft: this.mercy.soft(e), guise: e.guise, knack: this.knack.wait(e),
        hp: e.hp, maxHp: e.maxHp, still: e.still, wary: e.wary, seenBy: e.seenBy, stunned: e.stunned, stamina: e.stamina, winded: e.winded, rollWait: e.cool * DT, bonusWait: e.bonus * DT, potions: e.potions, xp: e.xp, level: e.level, gold: e.gold, gear: e.gear, bag: e.bag, surge: e.surging * DT, surgeReady: e.surgeReady, loot: !!e.spoils, aim: e.aim, rush: e.rushing > 0, sneak: e.sneak || (!!e.climb && this.map.gates?.[e.climb.gate].climb === "crawl"), reactWait: e.react * DT, resting: e.resting / REST.ticks, rests: e.rests, sightK: e.sightK, saves: [e.saves[0], e.saves[1]], saveWait: (ROUND_TICKS - (e.downFor % ROUND_TICKS)) * DT,
        dim: !e.mind && !e.npc && this.traces.light(e.x, e.z) < 0.6, hero: e.hero, art: e.task?.id ?? null, hold: this.things.held(e)?.kind ?? null, toss: e.hold ? this.fight.tossFar(e) : 0, lifted: !!e.lifted, who: e.who, npc: !!e.npc, bot: !!e.bot, foe: !!e.mind, bare: this.fight.bare(e), near: e.mind || e.npc || e.bot ? null : this.fight.prompt(e), talk: this.talks.state(e), buffs: [...e.buffs].map(([id, b]) => ({ id, left: b.left * DT })), slots: [e.slots, e.sheet.slots], ki: [e.ki, e.sheet.ki],
        arts: e.hero ? this.fight.cast.arts(e).map((a) => ({ ...a, wait: a.wait * DT })) : [], flasks: e.flasks, food: e.food,
      });
    const events = this.events;
    this.events = [];
    return { tick: this.tick, entities, shots: this.fight.shotStates(), things: this.things.states(), patches: [...this.ground.states(), ...this.fight.cast.zoneStates()], drops: this.things.drops.map(({ id, x, y, z, loot }) => ({ id, x, y, z, arm: lone(loot) })), party: { order: this.party.order, mark: this.party.mark, thrift: this.party.thrift, night: this.camp.state(), set: this.works.set, told: this.mercy.text, dark: this.night.on, rack: this.guise.text, out: this.traces.text, gale: Math.round(this.works.ash.gale * 20) / 20, tide: Math.round(this.works.mine.swell * 100) / 100 }, book: this.tale.state, bonds: this.bonds.state, chart: this.chart.text, heath: this.works.heath.text, log: this.party.log, events };
  }
}
