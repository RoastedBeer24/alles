// 전투: 공격 판정, 적의 눈과 머리, 모험 상태와 전투 상태의 전환 (docs/design.md 7, 8장).
// 몸을 옮기는 일은 world.ts가 한다. 여기서는 적의 조작을 대신 넣고, 맞은 결과를 계산한다.

import { fillOf, mix, type Pantry, START_FOOD } from "./food";
import { leapFar, leapTo, needFor, pickBody, pickHoist, pickThing, tossFar, tossOf, weighOf } from "./aim";
import type { Climb } from "./climb";
import type { Suit } from "./guise";
import { ARMS } from "./items";
import { type Bolt, type Buff, Cast, type Focus, type Task } from "./cast";
import type { BuffId, DmgType, ShotLook, SkillId } from "./classes";
import { type Abil, DEFAULT_HERO, type Hero, ROLES } from "./hero";
import { canUse, floorOf, gearFor, ITEMS, levelFor, LEVEL_XP, LOOT_REACH, maxHpOf, type Gear, type ItemId, type Loot, rollCrate, rollLoot, sheetOf, type Sheet, SPARE_GOLD, SURGE, wearsIron } from "./items";
import { heightAt, inRock } from "./map";
import { Nav } from "./nav";
import { Allies } from "./ally";
import { Brutes } from "./brute";
import { Legs } from "./legs";
import { Senses } from "./sense";
import { type Bot, newBot } from "./party";
import { GRADE, PEOPLE } from "../story/cast";
import { advise, type Grow, growInto, rawOf } from "./growth";
import type { Thing } from "./things";
import type { SavedFoe } from "./save";
import type { Talk } from "./talk";
import type { Npc } from "../story/types";
import { Dice } from "./rng";
import { GALE } from "./ashes";
import { ALLY, BASE_LEVEL, BREATH, CALL, CAMP, FALL_UNIT, fixed, FLASKS, foeHp, foeXp, HEAR, heroXp, HOIST, HOP_CHANCE, HOST, isBeast, isBig, isMute, isWinged, KEEN, LEAP, lockOf, LOSE_TRACK_TICKS, massOf, ORDER_RUSH, PACK_RANGE, PARRY, poiseOf, POTIONS, qualityOf, REMEMBER_TICKS, REST, RIVAL, ROUND_TICKS, ROUT_TICKS, SAVE_ROLL_TICKS, SEARCH, SHIELD_RANGE, SHOVE, SLOW_START_TICKS, small, SNEAK, SPLASH, STAMINA, STATS, stillOf, SURFACE, SURPRISE_TICKS, TALK, THROW, TRACE, TRIP, TURN, WITS } from "./rules";
import { DT, type Prompt, type Kind, type ShotState, type SimEvent } from "./types";
import { ROLL_COOLDOWN_TICKS, topAt, turnGap, turnTo, yawOf, type Ent, type World } from "./world";

export const HURT_TICKS = 10;
/** 한 번 맞은 플레이어가 다시 맞지 않는 시간. 여럿에게 둘러싸여도 한꺼번에 무너지지 않는다. */
const MERCY_TICKS = 14;
/** 이르게 누른 공격을 받아 두는 시간과, 이보다 오래 누르고 있으면 이어 휘두르려는 것으로 치는 시간 (틱). */
const TAP_TICKS = 8, HELD_TICKS = 6;
/** 발 높이가 이보다 많이 다르면 무기가 닿지 않는다. */
const SWING_TALL = 0.9;
/** 캐릭터끼리 겹치지 않는 거리. */
const APART = 0.5;

/** 싸움에 휘말리는 거리와, 놓쳤다고 보는 거리. */
const JOIN = 9, LOSE = 15;
const LOSE_TICKS = 150;
/** 놓친 상대를 마지막으로 안 자리까지 이만큼은 쫓아간다. */
const CHASE = 600;
/** 저희끼리 싸우던 두 패도 이보다 멀어지면 놓친 것이다. 길 찾기가 닿는 거리보다 짧다. */
const APART_FAR = 30;
/** 싸움도 없이 뽑은 무기를 이만큼 쓰지 않으면 넣는다. */
const SLACK_TICKS = 45;
/** 이만큼 가까이에서 본 사람은 편을 정한다. */
const WITNESS = 14;
/** 제자리에서 이보다 멀리는 쫓지 않는다. */
const LEASH = 24;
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
  /** 사람이 아니라 이 물건을 노린다. */
  thing?: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
}
/** 마지막으로 보거나 들은 자리와 그때. */
export interface Trace extends Spot {
  tick: number;
}
/** 한 무리가 은신한 사람을 알아챘는지 굴린 결과. */
export type Veil = Map<number, { ok: boolean; tick: number }>;

export interface Mind {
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
  /** 노리는 상대와, 바꾸지 않고 노리는 마지막 틱. */
  foe: number;
  foeTil: number;
  /** barFrom에게 갈 길이 없다. 이 틱이 지나면 다시 찾아본다. */
  barred: number;
  barFrom: number;
  /** 이 틱까지는 도는 쪽을 또 바꾸지 않는다. */
  pinned: number;
  /** 가려는 자리 (쏠 자리, 숨을 자리, 달아날 자리)와, 다시 고를 수 있는 틱. */
  spot: Spot | null;
  spotTil: number;
  /** 겁을 먹은 남은 틱과, 이 싸움에서 이미 굴렸는지. */
  fear: number;
  feared: boolean;
  /** 수상한 기척이 있던 자리와, 그것을 보러 가는 중. */
  hint: Spot | null;
  pry: (Spot & { until: number; there: boolean; yaw: number; /** 다시 켤 불 (traces.ts). */ fire?: number }) | null;
  /** 싸움이 끝나기 전에 이미 경험치를 받았다. */
  paid?: boolean;
  /** 취해 잠들었다. */
  doze?: boolean;
  /** 죽이지 않고 이긴 상대의 처지 (mercy.ts): 기절, 무릎 꿇음, 놓여나 떠나는 중. */
  lot?: "" | "out" | "yield" | "free";
  bound?: boolean;
  /** 손을 들었는데도 맞았다. */
  betrayed?: boolean;
  /** 기절한 채 물에 잠겨 있던 틱. */
  gasp?: number;
  /** 뒤진 몸이다. 다시 챙길 것이 없다. */
  picked?: boolean;
  /** 항복을 이미 가늠했다. 물음에 답했다. */
  begged?: boolean;
  told?: boolean;
  /** 깨어날 틱, 그 처지가 된 틱과 밤. */
  wake: number;
  since?: number;
  night: number;
  /** 일행 가운데 누가 마지막으로 보거나 들은 자리. */
  eyed: Trace | null;
  /** 사람이면 동료와 같은 머리로 싸운다 (ally.ts). */
  wits: Bot | null;
}

export interface Group {
  state: "calm" | "fight" | "back";
  foes: Ent[];
  /** 싸움에 든 플레이어들. */
  with: Set<number>;
  /** 플레이어 id → 이 무리에게 굴린 은신 판정. */
  veil: Veil;
  /** 상대마다, 무리 가운데 누가 마지막으로 보거나 들은 자리. 서로 소리쳐 알린다. */
  known: Map<number, Trace>;
  /** 이 틱이 되면 다른 무리를 부른다. 0이면 부르지 않는다. */
  call: number;
  lost: number;
  /** 맵에 적힌 무리의 이름과, 건드리기 전에는 덤비지 않는지. */
  band?: string;
  tame?: boolean;
  /** 시신을 보거나 거듭 속아 이 틱까지 곤두서 있다. */
  edge?: number;
  /** 이 사람 하나와만 겨룬다 (heath.ts의 도전). */
  duel?: number;
  /** 붙잡힌 한 사람만의 무리다. 싸우지도, 세지도 않는다 (mercy.ts). 항복해 빠져나간 수, 이미 말을 걸어 봤는지, 이 틱까지 싸움을 멈추었다. */
  held?: boolean;
  ceded?: number;
  parleyed?: boolean;
  hush?: number;
}

/** 전투에 쓰는, 화면에 보내지 않는 몸의 상태. */
export interface Body {
  hp: number;
  maxHp: number;
  /** 맞선 사람 수에 따라 늘어난 체력의 배율. */
  stout: number;
  pace: number;
  swing: Swing | null;
  blow: number;
  hurt: number;
  mercy: number;
  /** 넘어져 있는 남은 틱. */
  prone: number;
  /** 지난 틱에 공격을 누르고 있었는가. */
  struck: boolean;
  /** 이르게 누른 공격을 받아 둔 때 (틱). */
  tap: number;
  /** 타격의 충격으로 굳어 있는 남은 틱. */
  stop: number;
  /** 뛰어드는 남은 틱과 틱마다의 거리. */
  fly: number;
  /** 밀쳐져 날아가는 중이면 민 사람의 id (임자가 없으면 -1). 무엇에 부딪히면 다친다. */
  tossed: number;
  flyX: number;
  flyZ: number;
  /** 호령을 듣고 서두르는 남은 틱. */
  rushing: number;
  /** 한 번 휘청인 뒤 버티고 있는 시간. 이 동안에는 맞아도 하던 공격이 끊기지 않는다. */
  poise: number;
  /** 밀리는 속도 (틱당 칸). */
  kx: number;
  kz: number;
  downFor: number;
  /** 일행에게서 멀어 셈을 쉬고 있다. */
  asleep: boolean;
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
  /** 공격 키로 제 손으로 무기를 뽑았다. */
  bare: boolean;
  drawn: boolean;
  /** 싸움이 끝나고 무기를 넣기까지 남은 틱. */
  sheathe: number;
  /** 싸움도 없이 뽑아 든 무기를 쓰지 않은 틱. */
  slack: number;
  sneak: boolean;
  /** 숨은 끊지 않고 때려눕힌다. */
  soft: boolean;
  /** 받아치기를 기다리는 남은 틱, 받아친 동작의 남은 틱, 반응을 다시 쓸 수 있을 때까지의 틱. */
  parry: number;
  parried: number;
  react: number;
  /** 쉬기 시작한 뒤 흐른 틱. 0이면 쉬지 않는다. */
  resting: number;
  rests: number;
  sightK: number;
  wary: number;
  /** 사람이 참은 횟수와 마지막으로 손댄 때, 손댄 사람. 옮겨진 사람이 돌아갈 자리 (manners.ts). */
  sore: number;
  soreAt: number;
  soreBy: number;
  home: { x: number; z: number; yaw: number; sits: boolean } | null;
  seenBy: number[];
  stunned: boolean;
  /** 걷는 방향과 상관없이 상대를 보고 있다. */
  eyes: boolean;
  mind: Mind | null;
  hero: Hero | null;
  /** 시간이 걸리는 행동 (시전, 밀기, 던지기). */
  task: Task | null;
  buffs: Map<BuffId, Buff>;
  focus: Focus | null;
  slots: number;
  ki: number;
  /** 기술마다 다시 쓸 수 있는 틱과, 휴식 사이의 남은 횟수 (쓴 것만). */
  ready: Partial<Record<SkillId, number>>;
  uses: Partial<Record<SkillId, number>>;
  /** 하프오크의 불굴과, 특성으로 버티는 한 번이 남아 있다. */
  endure: boolean;
  stand: boolean;
  /** 추가 공격이 이어진다: 남은 수, 때릴 틱, 처음 때린 상대. */
  echo: { n: number; at: number; rate: number; to: number; blow: number; dx: number; dz: number } | null;
  /** 다시 암습할 수 있는 틱. */
  sneakAt: number;
  /** 들고 있는 물건의 id. */
  hold: number;
  flasks: number;
  /** 먹을 것. */
  food: Pantry;
  /** 야영지의 잠자리에 누워 있다. */
  abed: boolean;
  /** 밤이라 자고 있다: 0 깸, 1 앉아서, 2 바닥에서, 3 침대에서 (night.ts). */
  slumber: number;
  /** 밤이라 교대로 자는 적이다. mind.doze와 함께 선다. */
  nod: boolean;
  /** 바닥 효과에 다시 다치거나 미끄러질 수 있는 틱. */
  sting: number;
  slipAt: number;
  /** 등장인물. npc는 아직 어느 편도 아닌 동안만 채워진다. */
  npc: Npc | null;
  bot: Bot | null;
  talk: Talk | null;
  /** 떠나는 중이면 흐른 틱. */
  away: number;
  /** 들고 있거나 던진 사람의 id. 제 발로 서 있으면 0. */
  lifted: number;
  /** 타고 있는 광차의 id. */
  aboard: number;
  /** 걸으려는데 나아가지 못한 틱과, 비켜 가 보는 남은 틱 (부호가 방향). */
  jam: number;
  veer: number;
  /** 마지막으로 걸은 쪽과 그 틱. */
  course: { x: number; z: number; t: number } | null;
  /** 둘러보느라 천천히 돌아서는 쪽. */
  scan: number | null;
  /** 하늘을 나는 중이다. 자리는 heath.ts가 옮긴다. */
  soar: boolean;
  /** 뛰어 내려설 자리. */
  hopTo: { x: number; z: number } | null;
  /** 밧줄이나 바위턱에 매달려 있다 (climb.ts). */
  climb: Climb | null;
  /** 어느 편도 아닌 인물이 둘레를 살피는 상태 (talk.ts). */
  heed: { yaw: number; until: number; at: { x: number; z: number } | null; veil: Veil } | null;
  /** 걸친 남의 옷과, 주문으로 꾸민 것이면 풀리는 틱 (guise.ts). */
  guise: Suit | null;
  mask: number;
  /** 싸움 밖의 재주를 다시 쓸 수 있는 틱 (knack.ts). */
  knackAt: number;
  /** 홀린 사람과 풀리는 틱. */
  charm: { by: number; til: number } | null;
}

/** 힘이 갑절이 된 몸: 분노했거나, 괴력을 냈다. */
export const mighty = (e: { buffs: Map<BuffId, unknown> }): boolean => e.buffs.has("rage") || e.buffs.has("might");

export function freshBody(kind: Kind, h: Hero | null = null): Body {
  const s = STATS[kind], hero = s.foe ? null : (h ?? DEFAULT_HERO), gear = hero ? gearFor(hero) : null, role = hero ? ROLES[hero.role] : null, level = BASE_LEVEL[kind], sheet = sheetOf(kind, level, gear, hero), hp = hero ? maxHpOf(hero, 1) : s.hp;
  return {
    hero, task: null, course: null, scan: null, buffs: new Map(), focus: null, slots: sheet.slots, ki: sheet.ki, ready: {}, uses: {}, endure: true, stand: true, echo: null, sneakAt: 0, hold: 0, flasks: role ? FLASKS + role.flasks : 0, food: role ? START_FOOD : {}, abed: false, slumber: 0, nod: false, sting: 0, slipAt: 0, npc: null, bot: null, talk: null, away: 0, lifted: 0, aboard: 0, jam: 0, veer: 0, soar: false, hopTo: null, climb: null, heed: null, asleep: false,
    level, gold: role?.gold ?? 0, gear, bag: [], sheet, surging: 0, surgeReady: true, carry: [], spoils: null,
    hp, maxHp: hp, stout: 1, pace: s.pace, swing: null, blow: 0, hurt: 0, mercy: 0, prone: 0, tossed: 0, struck: false, tap: 0, fly: 0, flyX: 0, flyZ: 0, rushing: 0, poise: 0, stop: 0, kx: 0, kz: 0, downFor: 0, bonus: 0, potions: role ? POTIONS + role.potions : 0, xp: 0, saves: [0, 0], die: 0, stamina: STAMINA.max, winded: false, rest: 0,
    bare: false, drawn: false, sheathe: 0, slack: 0, wary: 0, sore: 0, soreAt: -1e9, soreBy: 0, home: null, seenBy: [], stunned: false, eyes: false, mind: null,
    guise: null, mask: 0, knackAt: 0, charm: null, sneak: false, soft: false, parry: 0, parried: 0, react: 0, resting: 0, rests: s.foe ? 0 : restsOf(hero), sightK: 1,
  };
}

/** 짧은 휴식의 횟수. 인간은 한 번 더 쉰다. */
const restsOf = (h: Hero | null) => REST.times + (h?.race === "human" ? 1 : 0);

interface Shot extends ShotState {
  /** 쏜 기술. */
  blow: number;
  by: number;
  left: number;
  /** 적이 쏘았다. 상대편만 맞는다. */
  foe: boolean;
  /** 주문이나 던진 단검이면 그 값, 없으면 쏜 사람의 무기로 셈한다. */
  bolt: Bolt | null;
  /** 따라가는 상대. */
  to: number;
  /** 사람이 콕 집어 겨눈, 저항하지 못하는 상대. */
  mark: number;
  echo: boolean;
  /** 화살이 박힌 움직이는 물건. 없으면 0. */
  pin?: number;
}

/** 한 번 맞히는 데 드는 숫자. */
interface Hit {
  blow: number;
  arrow: boolean;
  hit: number;
  dice: [number, number];
  mod: number;
  type: DmgType;
  push: number;
  heavy?: boolean;
  trip?: boolean;
  /** 제대로 찔리면 독이 든다. */
  venom?: { dice: [number, number]; dc: number };
  /** 손에 쥔 무기로 때렸다. */
  melee: boolean;
  /** 손의 무기나 활로 때렸다. 주문과 던진 것은 아니다. */
  weapon?: boolean;
  /** 추가 공격이다. */
  echo?: boolean;
  topple?: boolean;
  buff?: [BuffId, number];
  extra?: [number, number];
}
export interface Harm {
  die: number;
  bonus: number;
  dc: number;
  ok: boolean;
  dx: number;
  dz: number;
  push: number;
  /** 하던 것이 끊기지 않는다 (서서히 다치는 것). */
  soft?: boolean;
}
/** 추가 공격 사이의 틱과, 암습 사이의 틱. */
const ECHO_TICKS = 5;
/** 끼지 않은 싸움이 이만큼 떨어져 있으면 쉬거나 적거나 떠날 수 있다. */
const ASIDE = 20;
/** 녹벌레에게 물린 쇠붙이가 녹슬어 있는 동안. 긴 휴식이나 별의 불로도 벗겨진다. */
const RUST = 5400;
const SNEAK_TICKS = 45;

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 활은 3번, 캔트립은 4번 동작을 쓴다. */
const firstBlow = (p: Ent) => (p.sheet.shot ? (p.sheet.shot.style === "bow" ? 3 : 4) : 0);

export class Fight {
  readonly dice: Dice;
  readonly cast: Cast;
  groups: Group[] = [];
  private shots: Shot[] = [];
  private nextShot = 1;
  readonly nav: Nav;
  /** 부술 수 있는 물건을 없는 것으로 치고 찾는 길. 상자로 막은 길을 부수고 지나갈지 가늠할 때 쓴다. */
  readonly rubble: Nav;
  readonly senses: Senses;
  private allies: Allies;
  readonly legs: Legs;
  private brutes: Brutes;

  constructor(private world: World, seed: number) {
    this.dice = new Dice(seed);
    this.cast = new Cast(world, this);
    this.nav = new Nav({ map: world.map, floor: (x, z) => world.floor(x, z, "doors"), clear: (x, z, y) => world.clear(x, z, y, "doors"), rough: (x, z) => world.rough(x, z) });
    this.rubble = new Nav({ map: world.map, floor: (x, z) => world.floor(x, z, true), clear: (x, z, y) => world.clear(x, z, y, true), rough: (x, z) => world.rough(x, z) });
    this.senses = new Senses(world);
    const legs = (this.legs = new Legs(world, this));
    this.allies = new Allies(world, this, legs);
    this.brutes = new Brutes(world, this, legs);
    this.spawnFoes();
  }

  spawnFoes(): void {
    const byId = new Map<number, Group>();
    for (const f of this.world.map.foes ?? []) {
      if (f.when) continue;
      let g = byId.get(f.group);
      if (!g) byId.set(f.group, (g = this.newGroup()));
      const e = this.world.addFoe(f.kind, f.x, f.z, f.yaw);
      this.grade(e, f.lv);
      this.arm(e, g, f.hide);
      e.carry = f.carry ?? [];
      if (f.band) g.band = f.band;
      if (f.tame) g.tame = true;
    }
  }

  /** 이야기가 이르러 나타나는 무리를 세운다. */
  muster(): void {
    const flags = this.world.party.flags, came = new Map<string, Group>();
    for (const f of this.world.map.foes ?? []) {
      if (!f.when || !f.band || !flags.has(f.when.flag) || (f.when.not && flags.has(f.when.not)) || (flags.has(`came_${f.band}`) && !came.has(f.band))) continue;
      let g = came.get(f.band);
      if (!g) came.set(f.band, (g = this.newGroup())), (g.band = f.band), flags.add(`came_${f.band}`);
      const e = this.world.addFoe(f.kind, f.x, f.z, f.yaw);
      this.grade(e, f.lv);
      this.arm(e, g, f.hide);
      e.carry = f.carry ?? [];
    }
  }

  /** 제자리에 가만히 있는 적인가. 싸우거나 돌아가는 중이면 아니다. */
  idle(e: Ent): boolean {
    const m = e.mind!, g = m.group;
    return e.hp <= 0 || (g.state === "calm" && !m.pry && Math.hypot(e.x - m.homeX, e.z - m.homeZ) <= 0.6);
  }

  /** 먼저 덤비지 않기로 한 무리인가. */
  truce(g: Group): boolean {
    return !!g.tame || !!g.held || (g.hush ?? 0) > this.world.tick || (!!g.band && this.world.party.flags.has(`pact_${g.band}`));
  }

  /** 다른 곳에서 벌어진 싸움으로 이름 붙은 무리의 n이 쓰러져 있다. */
  rout(band: string, n: number): void {
    const all = this.groups.filter((g) => g.band === band && g.state !== "fight").flatMap((g) => g.foes.filter((e) => e.hp > 0));
    for (const e of all.slice(0, n)) {
      Object.assign(e, { hp: 0, downFor: 1000, wary: 0, act: "down" });
      e.mind!.hidden = 0;
      e.spoils = rollLoot(e.kind, e.carry, this.dice);
    }
  }

  /** 이름 붙은 무리가 자리를 떠난다. 싸우는 중이면 떠나지 않는다. */
  dismiss(band: string): void {
    this.groups = this.groups.filter((g) => {
      if (g.band !== band || g.state === "fight") return true;
      for (const e of g.foes) if (e.hp > 0) this.world.ents.delete(e.id);
      g.foes = g.foes.filter((e) => e.hp <= 0);
      return g.foes.length > 0;
    });
  }

  /** 싸움이 저절로 가라앉는다. */
  lull(g: Group): void {
    this.finish(g, false);
    g.state = "calm";
  }

  /** 무리를 (x, z)로 부른다. 불려 온 무리는 또 부르지 않는다. */
  summon(g: Group, at: Spot): void {
    g.call = -1;
    for (const e of g.foes) if (e.hp > 0 && !e.mind!.hidden) e.mind!.pry = { x: at.x, y: at.y, z: at.z, until: this.world.tick + CALL.look, there: false, yaw: e.yaw };
  }

  /** 적이 (x, z)로 달려간다. 갈 길이 없으면 false. */
  march(e: Ent, x: number, z: number): boolean {
    return this.brutes.walk(e, x, z, this.world.floor(x, z), true, -e.id);
  }

  /** 싸움이 없고, 적 가운데 누구도 낌새를 채지 않았다. */
  calm(): boolean {
    // 우리가 끼지 않은 먼 데의 싸움(파도에 일어난 이들과 용병들)은 발을 붙들지 않는다
    const ps = this.players(), near = (g: Group) => [...g.with].some((id) => !this.world.ents.get(id)?.mind) || g.foes.some((e) => e.hp > 0 && ps.some((p) => gap(p, e) < ASIDE));
    return this.groups.every((g) => g.held || (g.state !== "fight" || !near(g)) && g.foes.every((e) => e.hp <= 0 || (e.wary < 0.3 && !e.lifted)));
  }

  /** 적을 모두 적는다 (save.ts). */
  pack(): SavedFoe[] {
    return this.groups.flatMap((g, group) =>
      g.foes.filter((e) => e.mind!.lot !== "free").map((e) => {
        // 봉화를 보고 나선 무리는 떠나온 자리로 적는다
        const m = e.mind!, [homeX, homeZ] = this.world.works.heath.homeOf(g, e) ?? [m.homeX, m.homeZ], at = e.hp > 0 && !m.lot ? { x: homeX, z: homeZ, yaw: m.homeYaw } : { x: e.x, z: e.z, yaw: e.yaw };
        return { kind: e.kind, group, ...(m.lot ? { lot: m.lot as "out" | "yield", night: m.night, ...(m.bound ? { bound: true as const } : {}), ...(m.told ? { told: true as const } : {}) } : {}), ...(g.band ? { band: g.band } : {}), ...(g.tame ? { tame: true as const } : {}), ...(e.who ? { who: e.who, xp: e.xp } : {}), ...(e.hero ? {} : { lv: e.level }), ...at, hp: Math.max(0, e.hp), pace: e.pace, hidden: e.hp > 0 ? m.hidden : 0, carry: [...e.carry], spoils: e.spoils && { ...e.spoils, items: [...e.spoils.items] } };
      }),
    );
  }

  /** 적어 둔 적을 다시 세운다. 맵에 적힌 적은 치운다. */
  unpack(list: SavedFoe[]): void {
    this.clearFoes();
    const byId = new Map<number, Group>();
    for (const f of list) {
      const w = this.world, e = w.addFoe(f.kind, w.map.spawn.x, w.map.spawn.z, f.yaw, f.who ? PEOPLE[f.who].hero : null);
      if (f.who && PEOPLE[f.who].hp) e.maxHp = PEOPLE[f.who].hp!;
      e.who = f.who ?? null;
      if (f.who && e.hero) this.gain(e, f.xp ?? 0, true);
      // 레벨이 없던 때의 저장은 지금 맵에 적힌 레벨로 읽고, 산 적은 온전한 몸으로 다시 선다
      if (!e.hero) this.grade(e, f.lv ?? (f.who ? GRADE[f.who] : w.map.foes?.find((q) => q.band === f.band && q.kind === f.kind)?.lv));
      const hp = f.lv === undefined && !e.hero && f.hp > 0 ? e.maxHp : Math.min(f.hp, e.maxHp);
      let g = byId.get(f.group);
      if (!g) byId.set(f.group, (g = this.newGroup()));
      if (f.band) g.band = f.band;
      if (f.tame) g.tame = true;
      w.settleAt(e, f.x, f.z);
      this.arm(e, g);
      e.mind!.hidden = f.hidden;
      e.carry = [...f.carry];
      e.pace = f.pace;
      e.hp = hp;
      if (f.lot) w.mercy.recall(e, f, g);
      if (f.hp > 0) continue;
      // 쓰러진 지 오래다
      e.downFor = 1000;
      e.spoils = f.spoils && { ...f.spoils, items: [...f.spoils.items] };
    }
  }

  /** 이름 없는 새 무리. */
  bandless(): Group {
    return this.newGroup();
  }
  private newGroup(): Group {
    const g: Group = { state: "calm", foes: [], with: new Set(), veil: new Map(), known: new Map(), call: 0, lost: 0 };
    this.groups.push(g);
    return g;
  }

  /** 싸움도 없는데 스스로 무기를 뽑아 들었다. 이때의 공격은 아무에게나 닿는다. */
  bare(p: Ent): boolean {
    return p.bare && p.drawn && !p.bot && !p.mind && !p.npc && !this.inFight(p);
  }

  /** a가 b를 다치게 할 수 있는가. 아직 어느 편도 아닌 인물은 무기를 뽑아 든 사람만 칠 수 있다. */
  hostile(a: Ent | null, b: Ent): boolean {
    // 무릎 꿇었거나 기절한 적은 사람이 제 손으로만 친다. 동료와 적은 건드리지 않는다
    if (this.world.mercy.helpless(b)) return !!a && a !== b && !a.mind && !a.npc && !a.bot;
    if (b.npc) return !!a && a !== b && this.bare(a);
    if (!a || a.npc) return false;
    if (a.mind && b.mind) return this.rivals(a.mind.group, b.mind.group);
    // 저희끼리 싸우는 무리는 건드리지 않은 일행을 치지 않고, 다른 싸움에 든 일행의 칼도 비켜 간다
    if (a.mind) return !b.mind && !this.truce(a.mind.group);
    return !!b.mind && !(b.mind.group.state === "fight" && this.truce(b.mind.group) && this.inFight(a));
  }

  /** 커서로 콕 집었다. */
  private meant(a: Ent, t: Ent): boolean {
    return Math.hypot((a.input.ax ?? 1e9) - t.x, (a.input.az ?? 1e9) - t.z) < 1;
  }

  /** 저희끼리도 싸우는 두 무리인가: 풀려난 짐승과 모두, 사이가 틀어진 두 패. */
  rivals(g: Group, h: Group): boolean {
    if (g === h) return false;
    const wild = this.world.map.works?.wild;
    if (wild && (g.band === wild) !== (h.band === wild)) return this.world.party.flags.has(`${wild}_out`);
    if (this.world.works.mine.rivals(g, h)) return true;
    const a = this.world.works.team(g.band), b = this.world.works.team(h.band);
    return a >= 0 && b >= 0 && a !== b;
  }

  /** 이 무리가 덤빌 만한 상대: 휴전하지 않은 일행과, 다른 패. */
  prey(g: Group): Ent[] {
    const out = this.truce(g) ? [] : this.players();
    if (this.world.works.torn) for (const h of this.groups) if (this.rivals(g, h)) out.push(...h.foes.filter((e) => e.hp > 0 && !e.mind!.hidden));
    return out;
  }

  /** 두 무리가 맞붙는다. */
  clash(g: Group, h: Group): void {
    for (const [a, b] of [[g, h], [h, g]]) {
      if (a.state !== "fight") {
        a.state = "fight";
        a.lost = 0;
        a.call = -1;
        for (const e of a.foes) if (e.hp > 0) (e.wary = 1), (e.stunned = false), (e.resting = 0), (e.mind!.pry = null), (e.mind!.delay = 4 + this.dice.d(16)), (e.mind!.wait = this.dice.d(20));
      }
      for (const e of b.foes) if (e.hp > 0) a.with.add(e.id);
    }
  }

  /** by가 무리 g의 누군가를 건드렸다. */
  drawIn(g: Group, by: Ent | null): void {
    if (!by || g.held || this.world.works.heath.startled(g, by)) return;
    if (g.duel && by.id !== g.duel) return this.foul(g, by);
    if (by.mind) return void (this.rivals(by.mind.group, g) && !g.with.has(by.id) && this.clash(by.mind.group, g));
    // 우리 편에 서서 나온 사람은 난장판에서 잘못 맞아도 등을 돌리지 않는다
    if (this.world.works.friends(g.band)) return;
    if (g.state !== "fight") return this.engage(g, by, g.state === "calm");
    if (g.with.has(by.id) || !this.truce(g)) return;
    this.break(g);
    g.with.add(by.id);
  }

  /** 휴전은 칼을 뽑는 순간 끝난다. 손님으로 들인 성이면 어디서나 끝난다. */
  private break(g: Group): void {
    const flags = this.world.party.flags, guests = this.world.map.works?.guests ?? [];
    g.tame = false;
    if (!g.band) return;
    if (flags.has(`pact_${g.band}`) && guests.includes(g.band)) for (const b of guests) flags.delete(`pact_${b}`);
    flags.delete(`pact_${g.band}`);
    for (const e of g.foes) if (e.who && e.hp > 0) flags.add(`${e.who}_foe`);
  }

  /** 어느 편도 아니던 인물이 제 패의 싸움에 나선다. 일행의 적이 되는 것은 아니다. */
  enlist(e: Ent, g: Group): void {
    for (const q of this.players()) if (q.talk?.to === e.id) this.world.talks.cut(q);
    e.npc = null;
    e.stunned = false;
    e.away = e.resting = 0;
    this.grade(e, e.who ? GRADE[e.who] : 1);
    this.arm(e, g);
  }

  /** 싸움이 끝난 인물이 다시 말 상대가 된다. */
  pacify(e: Ent): void {
    const g = e.mind!.group;
    g.foes = g.foes.filter((q) => q !== e);
    if (!g.foes.length) this.groups = this.groups.filter((q) => q !== g);
    e.mind = null;
    e.npc = e.who;
    e.wary = 0;
    e.seenBy = [];
    e.mode = "adventure";
  }

  /** 홀로 싸우던 이가 싸움을 버리고 떠난다. 쫓아낸 것도 이긴 것이다. */
  yields(e: Ent, won = true): void {
    const g = e.mind!.group;
    e.swing = null;
    e.aim = null;
    if (g.foes.every((q) => q === e || q.hp <= 0)) this.finish(g, won);
    this.pacify(e);
  }

  /** 이름 붙은 무리. 없으면 새로 만든다. */
  bandOf(band: string): Group {
    let g = this.groups.find((q) => q.band === band);
    if (!g) (g = this.newGroup()), (g.band = band), (g.tame = true);
    return g;
  }

  /** 정해진 레벨로 올려 세운다. 일행의 레벨을 따라가지 않고, 이미 더 높으면 그대로 둔다. 다친 만큼은 다친 채다. */
  grade(e: Ent, level = 1): void {
    if (level <= e.level) return;
    const k = e.hp / e.maxHp;
    if (e.hero) this.gain(e, LEVEL_XP[level - 1] - e.xp, true);
    else {
      // 이름 있는 자는 제 체력에서 자란다
      const own = e.maxHp / foeHp(e.kind, e.level);
      (e.level = level), (e.maxHp = Math.round(foeHp(e.kind, level) * own)), this.dress(e);
    }
    e.hp = Math.max(1, Math.round(e.maxHp * k));
  }

  /** 싸움에서 제 편인 사람들. */
  mates(e: Ent): Ent[] {
    return e.mind ? e.mind.group.foes : this.players();
  }

  /** 적의 머리를 달아 무리에 넣는다. */
  private arm(e: Ent, g: Group, hide = false): void {
    e.mind = { group: g, wake: 0, night: 0, homeX: e.x, homeZ: e.z, homeYaw: e.yaw, delay: 0, wait: 0, ready: [], side: this.dice.d(2) === 1 ? 1 : -1, sideFor: 0, spotted: new Map(), hop: 0, idle: 60 + this.dice.d(120), foe: 0, foeTil: 0, barred: 0, barFrom: 0, pinned: 0, spot: null, spotTil: 0, fear: 0, feared: false, hint: null, pry: null, eyed: null, hidden: hide ? Math.max(12, Math.min(18, 6 + this.dice.d(20))) : 0, search: 0, wits: e.hero ? newBot(e.id) : null };
    g.foes.push(e);
  }

  /** 말하던 상대가 소리를 질러 덤빈다. 가까운 무리가 살아 있으면 함께 온다. */
  turn(e: Ent, p: Ent): void {
    const own = PEOPLE[e.who!].band, near = e.hero ? null : this.groups.filter((g) => g.foes.some((q) => q.hp > 0 && gap(q, e) < 17) && (!own || g.band === own)).sort((a, b) => Math.min(...a.foes.map((q) => gap(q, e))) - Math.min(...b.foes.map((q) => gap(q, e))))[0];
    this.against(e, near ?? this.gang(e));
    this.rally(e, p);
    const g = e.mind!.group;
    if (g.state === "fight") g.with.add(p.id);
    else this.engage(g, p, false);
  }

  /** 가만히 있던 사람을 쳤다. 곧바로 적이 되고, 본 사람들은 저마다 편을 정한다. */
  provoke(e: Ent, p: Ent): void {
    this.world.bonds.deal("strike", e, p);
    this.against(e, this.gang(e));
    this.rally(e, p);
    this.engage(e.mind!.group, p, true);
  }

  /** 단둘이 겨룬다. 곁의 사람들은 끼어들지 않고 구경한다. */
  duel(e: Ent, p: Ent): void {
    const g = this.newGroup();
    this.against(e, g);
    g.duel = p.id;
    g.call = -1;
    this.engage(g, p, false);
  }
  /** 도전에 다른 사람이 끼어들었다. 둘러선 이들이 모두 무기를 든다. */
  private foul(g: Group, by: Ent): void {
    const e = g.foes[0];
    g.duel = 0;
    this.world.party.flags.add("duel_foul");
    this.rally(e, by);
    g.with.add(by.id);
    const own = this.groups.filter((h) => h !== g && h.state !== "fight" && h.foes.some((q) => q.hp > 0 && !isBeast(q.kind) && gap(q, e) < WITNESS * 1.6));
    for (const h of own) this.engage(h, by, false);
  }

  /** 겁 많은 사람이 참다못해 달아난다. 같은 편이 보고 있으면 나선다. */
  spook(e: Ent, p: Ent): void {
    const mate = [...this.world.ents.values()].find((q) => q.npc && q !== e && !q.away && !q.stunned && PEOPLE[q.npc].brave && !!PEOPLE[e.npc!].side && PEOPLE[q.npc].side === PEOPLE[e.npc!].side && gap(q, e) < WITNESS && this.senses.sees(q, e));
    this.flee(e);
    this.cry(e, "flee");
    if (mate) this.provoke(mate, p);
  }

  /** 이 인물이 새로 꾸리는 무리. 패거리가 있는 사람이면 그 이름을 쓴다. */
  private gang(e: Ent): Group {
    const g = this.newGroup(), p = PEOPLE[e.who!];
    if (p.hero && p.band) g.band = p.band;
    return g;
  }

  /** 인물이 적으로 돌아선다. 말 상대가 되던 것도, 앉아 쉬던 것도 그만둔다. */
  against(e: Ent, g: Group): void {
    const party = this.world.party;
    for (const q of this.players()) if (q.talk?.to === e.id) this.world.talks.cut(q);
    party.part(e);
    party.flags.add(`${e.who}_foe`);
    e.npc = null;
    e.stunned = false;
    e.away = e.resting = 0;
    this.grade(e, e.who ? GRADE[e.who] : 1);
    this.arm(e, g);
  }

  /** e가 당하는 것을 본 사람들: 같은 편이면 함께 덤비고, 아니면 달아난다. */
  private rally(e: Ent, p: Ent): void {
    const w = this.world, side = PEOPLE[e.who!].side;
    for (const q of [...w.ents.values()]) {
      if (!q.npc || q === e || q.away || q.stunned || gap(q, e) > WITNESS || (gap(q, e) > HEAR.fight && !this.senses.sees(q, e) && !this.senses.sees(q, p))) continue;
      const mate = !!side && PEOPLE[q.who!].side === side, brave = PEOPLE[q.who!].brave;
      if (mate && brave) this.against(q, e.mind!.group);
      else if (!brave) this.flee(q);
      if (mate || !brave) this.cry(q, mate && brave ? "join" : "flee");
    }
    this.cry(e, "turn");
  }

  /** 겁을 먹고 자리를 떠난다. 이 판에서는 돌아오지 않는다. */
  private flee(e: Ent): void {
    for (const q of this.players()) if (q.talk?.to === e.id) this.world.talks.cut(q);
    e.away = 1;
    e.resting = 0;
    this.world.party.flags.add(`${e.who}_gone`);
  }

  /** 한마디 외친다. */
  private cry(e: Ent, why: "turn" | "join" | "flee"): void {
    const lines = PEOPLE[e.who!].cries?.[why];
    if (lines) this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: lines[(this.world.tick + e.id) % lines.length] });
  }

  /** 숨어 있는 적을 모두 드러낸다. */
  unveil(): void {
    for (const g of this.groups) for (const e of g.foes) if (e.mind!.hidden) this.reveal(e, null);
  }

  /** 싸우고 있는, e의 눈에 보이는 적. */
  foesOf(e: Ent): Ent[] {
    return this.groups.flatMap((g) => (g.state === "fight" && g.with.has(e.id) ? g.foes.filter((f) => f.hp > 0 && f.seenBy.includes(e.id)) : []));
  }

  /** 커서로 가리킨 적. */
  pointed(p: Ent): Ent | null {
    let best: Ent | null = null, near = 2.2;
    for (const e of this.world.ents.values()) {
      const d = Math.hypot(e.x - (p.input.ax ?? p.x), e.z - (p.input.az ?? p.z));
      if (e.mind && !e.mind.group.held && e.hp > 0 && e.seenBy.includes(p.id) && d < near) (best = e), (near = d);
    }
    return best;
  }

  /** 적을 모두 치운다. 장면을 찍거나 다시 시작할 때 쓴다. */
  clearFoes(): void {
    for (const g of this.groups) for (const e of g.foes) this.world.ents.delete(e.id);
    this.groups = [];
    this.shots = [];
  }

  players(): Ent[] {
    return [...this.world.ents.values()].filter((e) => !e.mind && !e.npc);
  }

  inFight(p: Ent): boolean {
    return this.groups.some((g) => g.state === "fight" && g.with.has(p.id));
  }

  // ---- 플레이어의 행동

  /** 숨기, 쉬기, 받아치기를 그만두게 하는 일이 생겼다. */
  rouse(p: Ent): void {
    p.sneak = false;
    if (p.task && !["cast", "shove", "throw"].includes(p.task.kind)) p.task = null;
    if (p.parry > 0) (p.parry = 0), (p.react = PARRY.miss);
    p.parried = 0;
    if (p.resting > 0) (p.resting = 0), this.restSays(p, "stop");
  }

  sneak(p: Ent): void {
    if (p.sneak) return void (p.sneak = false);
    if (this.inFight(p) || p.hold || p.task || !p.grounded || p.roll > 0) return;
    this.rouse(p);
    // 뽑아 든 무기는 넣는다
    p.drawn = false;
    p.sheathe = 0;
    p.swing = null;
    p.sneak = true;
  }

  /** 받아치기: 잠깐 무기를 세운다. 그 사이에 맞으면 막아 낸다. */
  parry(p: Ent): void {
    if (p.mode !== "combat" || p.hold || p.task || p.react > 0 || p.parry > 0 || !p.grounded || p.roll > 0 || p.prone > 0) return;
    p.swing = null;
    p.parry = PARRY.window;
    this.world.events.push({ kind: "brace", tick: this.world.tick, by: p.id, x: p.x, y: p.y, z: p.z });
  }

  private restSays(p: Ent, why: Extract<SimEvent, { kind: "rest" }>["why"]): void {
    this.world.events.push({ kind: "rest", tick: this.world.tick, by: p.id, why });
  }

  /** 가까이에 있거나 낌새를 챈 적이 있는가. */
  private uneasy(p: Ent): boolean {
    return this.groups.some((g) => !g.held && g.foes.some((e) => e.hp > 0 && gap(e, p) < (e.wary > 0.12 ? 12 : REST.near)));
  }

  /** 야영지로 떠날 만큼 조용한가. */
  safe(p: Ent): boolean {
    return !this.groups.some((g) => !g.held && g.foes.some((e) => e.hp > 0 && gap(e, p) < CAMP.near));
  }

  rest(p: Ent): void {
    if (p.resting > 0) return this.rouse(p);
    if (!p.grounded || p.roll > 0) return;
    if (p.mode === "combat") return this.restSays(p, "fight");
    if (p.rests <= 0) return this.restSays(p, "none");
    if (this.crew(p).every((q) => q.hp >= q.maxHp && !this.cast.spent(q))) return this.restSays(p, "full");
    if (!this.world.things.putDown(p)) return;
    p.task = null;
    if (this.uneasy(p)) return this.restSays(p, "near");
    p.sneak = false;
    p.resting = 1;
    this.restSays(p, "start");
  }

  /** 앉아 쉬는 동안. 움직이거나 적이 다가오면 그만두고, 끝까지 쉬면 레벨만큼 히트 다이스를 굴려 회복한다. */
  private doze(p: Ent): void {
    // 동료는 이끄는 사람을 따라 앉는다
    if (p.bot) {
      // 야영지에서는 제 자리에 앉아 있다 (ally.ts)
      if (this.world.map.camp) return;
      const l = this.world.party.lead(p);
      p.resting = l.resting > 0 && l !== p && p.hp > 0 && gap(l, p) < TALK.near ? l.resting : 0;
      return;
    }
    if (p.resting <= 0) return;
    const moved = p.resting > 8 && Math.hypot(p.input.mx, p.input.mz) > 0.1;
    if (moved || p.mode === "combat" || p.hp <= 0 || this.uneasy(p)) return this.rouse(p);
    if (++p.resting < REST.ticks) return;
    p.resting = 0;
    this.world.party.luck = true;
    for (const q of this.crew(p)) {
      q.resting = q.knackAt = 0;
      // 함께 쉰 사람은 저마다 한 번을 쓴다. 조종을 바꿔 가며 더 쉬지는 못한다
      if (q.rests <= 0) continue;
      q.rests--;
      const dice = Array.from({ length: q.level }, () => this.dice.d(q.sheet.die)), mod = q.sheet.mods.con, v = Math.min(q.maxHp - q.hp, dice.reduce((n, d) => n + Math.max(1, d + mod), 0));
      this.cast.recover(q);
      q.hp += v;
      this.world.events.push({ kind: "rested", tick: this.world.tick, by: q.id, dice, mod, dmg: v, x: q.x, y: q.y, z: q.z });
    }
    this.world.chat.aside(p, "rest");
  }

  /** p와 곁의 동료들. */
  private crew(p: Ent): Ent[] {
    return [p, ...this.players().filter((q) => q.bot?.leader === p.id && q.hp > 0 && gap(q, p) < TALK.near)];
  }

  draw(p: Ent): void {
    if (!this.inFight(p)) this.rouse(p);
    if (!this.inFight(p)) (p.bare = p.drawn = p.mode !== "combat"), (p.sheathe = 0);
  }

  potion(p: Ent): void {
    if (p.potions <= 0 || p.bonus > 0 || p.hp >= p.maxHp) return;
    p.potions--;
    p.bonus = ROUND_TICKS;
    const v = Math.min(p.maxHp - p.hp, this.dice.roll(2, 4) + 2 + p.sheet.perks.heal);
    p.hp += v;
    this.world.events.push({ kind: "heal", tick: this.world.tick, by: p.id, dmg: v, x: p.x, y: p.y, z: p.z });
  }

  reset(p: Ent): void {
    // 누군가 아직 싸우고 있으면 되돌리지 않는다
    if (this.players().some((q) => q.hp > 0 && this.inFight(q))) return;
    for (const q of this.players()) this.world.talks.cut(q);
    // 되돌리는 것은 이 맵에서 있었던 일뿐이다. 다른 지역에서 이긴 싸움과 맺은 약속은 그대로 남는다
    const map = this.world.map, bands = new Set([...(map.foes ?? []).map((f) => f.band), ...this.groups.map((g) => g.band), ...(map.folk ?? []).map((f) => PEOPLE[f.who].band)]);
    const whos = new Set([...(map.folk ?? []).map((f) => f.who), ...[...this.world.ents.values()].map((e) => e.who)]);
    const had = new Set(this.world.party.flags);
    this.clearFoes();
    this.world.things.reset();
    this.world.ground.reset();
    this.world.works.reset();
    this.players().forEach((q, i) => {
      const s = this.world.map.spawn, { xp, level, gold, gear, bag, sheet, maxHp, bot } = q;
      // 레벨과 장비는 그대로 지니고 다시 시작한다
      const kit = freshBody(q.kind, q.hero);
      Object.assign(q, kit, { xp, level, gold, gear, bag, sheet, maxHp, bot, hp: maxHp, slots: sheet.slots, ki: sheet.ki, potions: Math.max(q.potions, kit.potions), flasks: Math.max(q.flasks, kit.flasks), food: fillOf(q.food) > fillOf(kit.food) ? q.food : kit.food, mode: "adventure", yaw: Math.PI });
      this.world.teleport(q.id, s.x + (i % 2) * 0.9, s.z + Math.floor(i / 2) * 0.9);
    });
    for (const f of [...this.world.party.flags]) if (/^(came|beat|pact)_/.test(f) && bands.has(f.slice(5))) this.world.party.flags.delete(f);
    this.spawnFoes();
    this.world.spawnFolk();
    this.world.party.luck = true;
    for (const f of [...this.world.party.flags]) if (f === "won_boss" || (f.endsWith("_foe") && whos.has(f.slice(0, -4) as Npc))) this.world.party.flags.delete(f);
    this.world.tale.reset();
    this.world.bonds.reset(new Set([...had].filter((f) => !this.world.party.flags.has(f))));
    this.world.party.give("free", 0);
    this.world.events.push({ kind: "reset", tick: this.world.tick, by: p.id });
  }

  /** 행동 연쇄: 잠깐 동안 빠르게, 지치지 않고 휘두른다. */
  surge(p: Ent): void {
    if (!p.sheet.skills.includes("surge") || !p.surgeReady || p.mode !== "combat") return;
    p.surgeReady = false;
    p.surging = SURGE.ticks;
    p.stamina = STAMINA.max;
    p.winded = false;
    if (p.swing) p.swing.rate = p.sheet.rate * SURGE.rate;
    this.world.events.push({ kind: "surge", tick: this.world.tick, by: p.id, x: p.x, y: p.y, z: p.z });
  }

  /** 손이 닿는 바닥의 주머니 가운데 (x, z)에 가장 가까운 것. */
  private pouch(p: Ent, x: number, z: number, near = 9) {
    let best = null as World["things"]["drops"][number] | null;
    for (const d of this.world.things.drops) {
      const far = Math.hypot(d.x - x, d.z - z);
      if (gap(p, d) < LOOT_REACH && Math.abs(d.y - p.y) < 1.2 && far < near && this.senses.open(p, d)) (best = d), (near = far);
    }
    return best;
  }

  private pick(p: Ent, d: World["things"]["drops"][number]): void {
    const th = this.world.things;
    th.drops = th.drops.filter((q) => q !== d);
    if (gap(p, d) > 0.05) p.yaw = yawOf(d.x - p.x, d.z - p.z);
    this.reap(p, d.loot, d);
  }

  /** 하나를 뒤지면 손 닿는 데의 시신과 주머니를 함께 챙긴다. 살아 있는 이의 품은 콕 집어야만 뒤진다. */
  private reap(p: Ent, first: Loot, at: { x: number; y: number; z: number }): void {
    const list = [first], w = this.world;
    for (const e of w.ents.values()) {
      if (!e.spoils || e.lifted || e.hp > 0 || e.mind?.lot || gap(e, p) > LOOT_REACH || Math.abs(e.y - p.y) > 1 || !this.senses.open(p, e, 0, 1)) continue;
      list.push(e.spoils);
      this.rob(p, e);
    }
    for (let d = this.pouch(p, p.x, p.z); d; d = this.pouch(p, p.x, p.z)) {
      list.push(d.loot);
      const got = d;
      w.things.drops = w.things.drops.filter((q) => q !== got);
    }
    const sum = (k: "gold" | "potions" | "flasks") => list.reduce((n, l) => n + l[k], 0);
    this.pocket(p, { gold: sum("gold"), potions: sum("potions"), flasks: sum("flasks"), food: list.reduce((f, l) => mix(f, l.food ?? {}), {}), items: list.flatMap((l) => l.items) }, at);
  }
  /** 뒤진 몸은 빈손이 된다. 남의 옷도 벗겨 온다. */
  private rob(p: Ent, e: Ent): void {
    e.spoils = null;
    if (e.mind) e.mind.picked = true;
    this.world.guise.strip(p, e, !e.mind?.lot);
  }

  /** 시신이나 바닥의 주머니를 뒤진다. at이 있으면 그 자리를 콕 집은 것이다. 무기를 빼 든 것만으로는 막지 않는다. */
  loot(p: Ent, at?: { x: number; z: number }): boolean {
    if (this.inFight(p) || !p.grounded || p.roll > 0 || p.resting > 0) return false;
    let best: Ent | null = null, near = LOOT_REACH;
    for (const e of this.world.ents.values()) {
      const d = gap(e, p);
      if (!e.spoils || e.lifted || d > near || Math.abs(e.y - p.y) > 1 || (at && gap(e, at) > 0.9) || !this.senses.open(p, e, 0, 1)) continue;
      (best = e), (near = d);
    }
    const bag = this.pouch(p, at?.x ?? p.x, at?.z ?? p.z, at ? 0.9 : best ? near : 9);
    if (bag) return this.pick(p, bag), true;
    if (!best) return false;
    const loot = best.spoils!;
    this.rob(p, best);
    if (near > 0.05) p.yaw = yawOf(best.x - p.x, best.z - p.z);
    this.reap(p, loot, best);
    return true;
  }

  /** 주운 것을 챙긴다. */
  pocket(p: Ent, { gold, potions, flasks, food = {}, items }: Loot, at: { x: number; y: number; z: number }, hush = false): void {
    const has = (i: ItemId) => p.bag.includes(i) || Object.values(p.gear!).includes(i);
    // 한꺼번에 같은 것을 둘 주웠으면 하나만 남긴다
    const fresh = items.filter((i, n) => !has(i) && items.indexOf(i) === n), spare = items.filter((i, n) => has(i) || items.indexOf(i) !== n);
    p.gold += gold + spare.length * SPARE_GOLD;
    p.potions += potions;
    p.flasks += flasks;
    p.food = mix(p.food, food);
    // 이미 보낸 스냅샷을 건드리지 않게 새로 만든다
    if (fresh.length) p.bag = [...p.bag, ...fresh];
    // 빈손이면 주운 무기를 바로 쥔다
    const arm = p.gear && !p.gear.weapon && p.hero && fresh.find((i) => ITEMS[i].slot === "weapon" && canUse(p.hero!, i));
    if (arm) (p.gear = { ...p.gear!, weapon: arm }), (p.bag = p.bag.filter((i) => i !== arm)), this.dress(p);
    if (hush) return;
    this.world.events.push({ kind: "loot", tick: this.world.tick, by: p.id, gold: gold + spare.length * SPARE_GOLD, potions, flasks, food, items: fresh, spare, x: at.x, y: at.y, z: at.z });
  }

  crateLoot(): Loot | null {
    return rollCrate(this.dice);
  }

  /** 부서진 상자에서 나온 것은 지나가며 줍는다. */
  private gather(): void {
    const th = this.world.things;
    for (const d of th.drops)
      for (const p of this.players())
        if (p.hp > 0 && gap(p, d) < 0.7 && Math.abs(p.y - d.y) < 0.8) {
          th.drops = th.drops.filter((q) => q !== d);
          this.pocket(p, d.loot, d);
          break;
        }
  }

  // ---- 손에 드는 것

  /** 상호작용 키가 지금 하는 일. 화면의 안내와 실제 행동이 같은 것을 읽는다. */
  prompt(p: Ent, grabs = false): Prompt | null {
    if (p.hold || p.hp <= 0 || p.lifted || p.talk || p.task || p.abed || p.climb) return null;
    if (p.aboard) return grabs ? null : { does: "ride", to: p.aboard, x: p.x, y: p.y + 0.6, z: p.z, label: "광차에서 내리기" };
    const fight = p.mode === "combat", w = this.world, ax = p.input.ax ?? p.x, az = p.input.az ?? p.z;
    const pick = (list: Ent[], reach: number, ok: (e: Ent) => boolean) => pickBody(p, ax, az, reach, list.filter((e) => e !== p && !e.lifted && gap(e, p) <= reach && ok(e) && this.senses.open(p, e, 0, 1)));
    const at = (does: Prompt["does"], e: { id: number; x: number; y: number; z: number }): Prompt => ({ does, to: e.id, x: e.x, y: e.y, z: e.z }), all = [...w.ents.values()];
    if (!grabs) {
      const down = pick(all, ALLY.aid, (e) => !e.mind && !e.npc && e.hp <= 0 && e.saves[1] < 3);
      if (down) return at("aid", down);
      if (!this.inFight(p)) {
        const loot = pick(all, LOOT_REACH, (e) => !!e.spoils), bag = this.pouch(p, ax, az);
        if (bag && (!loot || Math.hypot(bag.x - ax, bag.z - az) <= Math.hypot(loot.x - ax, loot.z - az))) return at("pick", bag);
        if (loot && fight) return at("loot", loot);
      }
      if (w.camp.pot(p) && !w.camp.bed(p)) return { ...at("meal", { id: 0, ...w.camp.pot(p)! }) };
      if (!fight) {
        const loot = pick(all, LOOT_REACH, (e) => !!e.spoils), folk = pick(all, TALK.reach, (e) => (!!e.npc && !e.away && !e.soar && w.talks.speaks(e)) || w.mercy.captive(e)), pal = pick(all, TALK.reach, (e) => !!e.bot && !!e.who && e.hp > 0 && Math.hypot(e.x - ax, e.z - az) < 0.7);
        const spot = w.tells.near(p), by = spot ? Math.hypot(spot.x - p.x, spot.z - p.z) : 1e9;
        // 살림을 가리키고 있으면 곁의 사람보다 그것이 먼저다
        const nook = w.theft.near(p, ax, az), meant = nook >= 0 && !!folk && w.theft.points(nook, ax, az) && Math.hypot(folk.x - ax, folk.z - az) > 0.7;
        if (folk && !meant && gap(folk, p) < by && (!loot || gap(folk, p) < gap(loot, p))) return folk.slumber ? { ...at("talk", folk), label: "깨우기" } : at("talk", folk);
        if (loot) return at("loot", loot);
        const limp = pick(all, TALK.reach, (e) => w.mercy.limp(e));
        if (limp) return w.mercy.prompt(limp);
        if (pal) return at("talk", pal);
        const bed = w.camp.bed(p);
        if (bed) return { ...at("bed", { id: 0, x: bed.x, y: w.floor(bed.x, bed.z), z: bed.z }) };
        if (spot) return { ...at("look", { id: 0, x: spot.x, y: w.floor(spot.x, spot.z), z: spot.z }), label: spot.label };
        if (nook >= 0) return w.theft.prompt(p, nook);
      }
      // 줄과 바위턱은 싸우는 중에도 탄다. 다른 맵으로 떠나는 길은 숨을 돌린 뒤에 열린다
      const i = (w.map.gates ?? []).findIndex((g) => (!fight || g.climb) && w.climbs.stands(g) && Math.hypot(g.x - p.x, g.z - p.z) < g.r && Math.abs(w.floor(g.x, g.z) - p.y) < 1.2);
      if (i >= 0) {
        const g = w.map.gates![i];
        return { ...at("gate", { id: -1 - i, x: g.x, y: w.floor(g.x, g.z), z: g.z }), label: g.label, ...(g.climb ? { climb: true as const } : g.ask ? {} : { walk: true as const }) };
      }
    }
    const cart = grabs ? null : w.works.mine.cart(p);
    if (cart) return { ...at("ride", cart), label: "광차를 밀며 올라타기" };
    const need = (heavy: number) => {
      const n = needFor(p.hero, mighty(p), heavy);
      return n ? { need: n } : {};
    };
    // 물건과 몸 가운데 커서에 가까운 것을 든다. 산 상대는 싸울 때나 들려고 할 때만 짚는다
    // 박힌 돌은 들려고 하거나 커서로 가리킬 때만 짚는다
    const wild = w.things.wild(p.x, p.z, THROW.reach).filter((t) => grabs || Math.hypot(t.x - ax, t.z - az) < 0.6);
    const thing = pickThing(p, ax, az, THROW.reach, [...[...w.things.all.values()].filter((t) => t.state === "rest" && !fixed(t.kind) && t.kind !== "minecart" && gap(t, p) <= THROW.reach && this.senses.open(p, t, t.id)), ...wild]), body = pickHoist(p, ax, az, all.filter((e) => e !== p && !e.lifted && gap(e, p) <= HOIST.reach && (grabs || (!!e.mind && (fight || e.hp <= 0))) && this.senses.open(p, e)), fight);
    const far = (q: { x: number; z: number }) => Math.hypot(q.x - ax, q.z - az);
    const i2 = grabs || fight ? -1 : w.traces.near(p), fire = w.traces.fires[i2];
    if (fire && ((!thing && !body) || far(fire) < Math.min(thing ? far(thing) : 1e9, body ? far(body) : 1e9))) return { ...at("fire", { id: i2, x: fire.x, y: fire.y, z: fire.z }), label: w.traces.out.has(i2) ? "불 붙이기" : fire.camp ? "불 밟아 끄기" : "불 끄기" };
    if (thing && (!body || far(thing) <= far(body))) return { ...at("grab", thing), ...need(massOf(thing)) };
    if (body) return { ...at("hoist", body), ...need(this.weigh(body)) };
    const door = grabs || fight ? null : w.things.doorBy(p);
    if (door) return { ...at("door", door), y: door.y + 0.6, label: door.open ? "문 닫기" : w.night.bolted(door, p) ? "잠긴 문" : "문 열기" };
    const pal = grabs || fight ? null : pick(all, TALK.reach, (e) => !!e.bot && !!e.who && e.hp > 0);
    return pal && at("talk", pal);
  }

  /** 곁의 것과 어울린다: 내려놓거나, prompt가 가리키는 일을 한다. */
  interact(p: Ent): void {
    if (p.hold) return void this.world.things.putDown(p);
    const q = this.prompt(p), to = q && this.world.ents.get(q.to);
    if (!q) return;
    if (q.does === "aid") this.aid(p, to!);
    else if (q.does === "loot") this.loot(p, { x: q.x, z: q.z });
    else if (q.does === "pick") this.pick(p, this.world.things.drops.find((d) => d.id === q.to)!);
    else if (q.does === "talk") to!.mind ? this.world.mercy.talk(p, to!) : to!.slumber ? this.world.night.shake(p, to!) : this.world.talks.greet(p, to!);
    else if (q.does === "bind") this.world.mercy.bind(to!, p);
    else if (q.does === "look") this.world.tells.look(p);
    else if (q.does === "meal") this.world.camp.supper(p);
    else if (q.does === "bed") this.world.camp.lie(p);
    else if (q.does === "ride") p.aboard ? this.world.works.mine.leave(p) : this.world.works.mine.ride(p, this.world.things.all.get(q.to)!);
    else if (q.does === "gate") this.world.depart(p, -1 - q.to);
    else if (q.does === "search") this.world.theft.use(p, q.to);
    else if (q.does === "door") {
      const t = this.world.things.all.get(q.to)!;
      this.world.night.bolted(t, p) ? this.world.night.door(p, t) : this.world.things.swing(t, p.id);
    }
    else if (q.does === "fire") this.world.traces.turn(q.to, this.world.traces.out.has(q.to), p.id);
  }

  /** 쓰러진 일행을 일으키기 시작한다. 맞거나 움직이면 그만둔다. */
  aid(p: Ent, to: Ent): void {
    if (p.task || p.hold || p.roll > 0 || p.prone > 0 || !p.grounded || to.hp > 0 || gap(p, to) > ALLY.aid + 0.1 || !this.senses.open(p, to, 0, 1)) return;
    this.rouse(p);
    p.swing = null;
    this.cast.begin(p, "aid", to.x, to.z, ALLY.aidTicks, ALLY.aidTicks, null, to.id);
  }

  raise(p: Ent | null, id: number, far = false): void {
    const t = this.world.ents.get(id);
    if (!t || t.hp > 0 || (p && (t.saves[1] >= 3 || (!far && gap(p, t) > ALLY.aid + 0.4)))) return;
    t.hp = 1;
    t.saves = [0, 0];
    t.die = 0;
    t.mercy = 60;
    this.world.events.push({ kind: "raised", tick: this.world.tick, by: p?.id ?? 0, to: t.id, x: t.x, y: t.y, z: t.z });
    if (t.bot) this.world.party.bark("rise", false, t);
  }

  /** 몸의 무게. 키가 작은 종족은 가볍고, 무거운 갑옷은 무겁다. */
  weigh(e: Ent): number {
    return weighOf(e);
  }

  /** 물건의 무게. 들린 몸이면 그 사람의 무게다. */
  load(t: Thing): number {
    const e = this.world.ents.get(t.ent);
    return e ? this.weigh(e) : massOf(t);
  }

  /** 지금 든 것을 던질 수 있는 거리. 몸은 무거울수록 가까이 떨어진다. */
  tossFar(e: Ent): number {
    const t = this.world.things.held(e);
    return t ? tossOf(e, e.sheet.mods.str, mighty(e), t.kind, this.load(t)) : tossFar(e.sheet.mods.str, false);
  }

  /** 산 상대를 붙잡아 든다. 이기지 못하면 보조 행동만 쓴다. */
  private hoist(p: Ent, t: Ent, need?: number): void {
    const w = this.world;
    if (need) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "heavy" });
    this.rouse(p);
    p.swing = null;
    p.yaw = yawOf(t.x - p.x, t.z - p.z);
    // 일행은 버티지 않는다. 남은 붙잡는 순간 알아챈다
    const strange = !!t.npc;
    if (t.hp > 0 && (t.mind || strange) && !w.mercy.helpless(t)) {
      if (p.bonus > 0) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "wait" });
      p.bonus = ROUND_TICKS;
      if (strange && w.manners.nudge(t, p, "lift")) return;
      const g = t.mind?.group, unaware = !g || g.state !== "fight" || t.stunned;
      if (g && g.state !== "fight") this.engage(g, p, g.state === "calm");
      if (t.mind?.hidden) this.reveal(t, p);
      if (!this.wrest(p, t, true, unaware ? 1 : 0)) return void (t.mind && (t.stunned = false));
    } else if (t.hp > 0) w.manners.nudge(t, p, "lift");
    t.resting = 0;
    w.things.hoist(p, t);
  }

  /** 붙잡는 힘겨루기: 드는 쪽의 근력(운동)과 상대의 근력이나 민첩. */
  wrest(p: Ent, t: Ent, grip: boolean, adv = 0): boolean {
    const w = this.world, die = this.d20(p, adv), bonus = p.sheet.brawn + this.cast.aid(p), dc = 10 + Math.max(t.sheet.mods.str, t.sheet.mods.dex), ok = die + bonus >= dc;
    w.events.push({ kind: "wrest", tick: w.tick, by: p.id, to: t.id, grip, die, bonus, dc, ok, x: t.x, y: t.y + 0.55, z: t.z });
    return ok;
  }

  /** 던져진 몸이 떨어졌다. hit은 바로 맞은 상대. */
  slam(id: number, t: Ent, hit: Ent | null, drop: number, vx: number, vz: number): void {
    const by = this.world.ents.get(id) ?? null, l = Math.hypot(vx, vz) || 1, kg = this.weigh(t), o = { die: 0, bonus: 0, dc: 0, ok: false, dx: vx / l, dz: vz / l }, str = Math.max(0, by?.sheet.mods.str ?? 0);
    if (by) this.world.manners.nudge(t, by, "throw");
    if (hit?.npc && by) this.world.manners.nudge(hit, by, "hit");
    if (hit && (this.world.party.friendly || !by || this.hostile(by, hit))) {
      this.harm(by, hit, this.dice.roll(...(kg > 150 ? HOIST.huge : kg > 70 ? HOIST.heavy : HOIST.dice)) + str, "물리", { ...o, push: Math.max(0.3, Math.min(1.6, (0.8 * kg) / this.weigh(hit))) });
      if (hit.hp > 0 && !isBig(hit.kind)) this.cast.topple(hit);
    }
    if (t.hp <= 0) return void (drop >= FALL_UNIT * 1.5 && this.world.mercy.helpless(t) && this.slay(t, by));
    if (!this.spared(by, t)) this.harm(by, t, this.dice.roll(1 + Math.max(0, Math.floor(drop / FALL_UNIT)), 6) + str, "물리", { ...o, push: 0 });
    if (t.hp > 0) this.cast.topple(t);
    if (t.mind) t.hurt = Math.max(t.hurt, HOIST.daze);
  }

  /** 빈손이면 들고, 들고 있으면 겨눈 쪽으로 던진다. */
  grab(p: Ent): void {
    if (p.hold) return this.cast.startThrow(p);
    const q = this.prompt(p, true);
    if (!q || p.hold || p.task || !p.grounded || p.roll > 0 || p.prone > 0) return;
    if (q.does === "hoist") return this.hoist(p, this.world.ents.get(q.to)!, q.need);
    if (q.need) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "heavy" });
    const t = q.to < 0 ? this.world.things.pluck(q.to) : this.world.things.all.get(q.to);
    if (!t) return;
    this.rouse(p);
    p.swing = null;
    p.yaw = yawOf(t.x - p.x, t.z - p.z);
    this.world.things.take(p, t);
  }

  flask(p: Ent): void {
    const th = this.world.things, held = th.held(p);
    if (held) return void (held.kind === "flask" && th.putDown(p));
    if (p.task || !p.grounded || p.roll > 0 || p.prone > 0) return;
    if (p.flasks <= 0) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "flask" });
    this.rouse(p);
    p.swing = null;
    p.flasks--;
    th.take(p, th.add("flask", 0, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 }));
  }

  /** 발치에서 돌멩이를 하나 줍는다. 다치게 할 물건은 아니고, 떨어진 자리로 귀를 끈다. */
  pebble(p: Ent): void {
    const th = this.world.things, held = th.held(p);
    if (held) return void (held.kind === "pebble" && th.putDown(p));
    if (p.task || !p.grounded || p.roll > 0 || p.prone > 0) return;
    p.swing = null;
    th.take(p, th.add("pebble", 0, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 }));
  }

  /** 물약을 꺼내 든다. 깨진 자리의 사람들이 함께 낫는다. */
  vial(p: Ent): void {
    const th = this.world.things, held = th.held(p);
    if (held) return void (held.kind === "vial" && th.putDown(p));
    if (p.task || !p.grounded || p.roll > 0 || p.prone > 0) return;
    if (p.potions <= 0) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "empty" });
    if (p.bonus > 0) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "wait" });
    this.rouse(p);
    p.swing = null;
    p.potions--;
    th.take(p, th.add("vial", 0, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 }));
  }
  /** 물약이 깨졌다. 적도 아군도 가리지 않고, 쓰러진 일행은 일어난다. */
  splash(x: number, z: number, y: number, by: number): void {
    const w = this.world, p = w.ents.get(by);
    if (p && !p.mind) p.bonus = Math.max(p.bonus, ROUND_TICKS);
    for (const e of [...w.ents.values()]) {
      if (gap(e, { x, z }) > SPLASH || Math.abs(e.y - y) > 1.4 || e.hp >= e.maxHp || (e.hp <= 0 && (!!e.mind || !!e.npc || e.saves[1] >= 3))) continue;
      if (e.hp <= 0) this.raise(p ?? null, e.id, true);
      const v = Math.min(e.maxHp - e.hp, this.dice.roll(2, 4) + 2);
      e.hp += v;
      w.events.push({ kind: "heal", tick: w.tick, by: e.id, dmg: v, x: e.x, y: e.y, z: e.z });
    }
  }
  /** 손에 든 무기를 던지려고 고쳐 쥔다. */
  hurl(p: Ent): void {
    const th = this.world.things, held = th.held(p), item = p.gear?.weapon;
    if (held) return void (held.kind === "arm" && th.putDown(p));
    if (p.task || !p.grounded || p.roll > 0 || p.prone > 0) return;
    const n = item ? ARMS.indexOf(ITEMS[item].weapon!.model) : -1;
    if (!item || n < 0) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "empty" });
    this.rouse(p);
    p.swing = null;
    p.gear = { ...p.gear!, weapon: null };
    this.dress(p);
    const t = th.add("arm", n, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 });
    t.item = item;
    th.take(p, t);
  }
  /** 가리킨 자리로 뛴다. 벼랑 사이도 건너지만, 닿는 자리는 뛰는 사람이 정한다. */
  leap(p: Ent): void {
    const w = this.world, hot = this.inFight(p);
    if (p.hp <= 0 || p.task || !p.grounded || p.roll > 0 || p.prone > 0 || p.climb || p.buffs.has("held")) return;
    if (p.hold && !small(w.things.held(p)?.kind)) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "busy" });
    if (hot && (p.bonus > 0 || p.stamina < LEAP.cost)) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "wait" });
    const at = leapTo(w.map, p, p.input.ax ?? p.x - Math.sin(p.yaw) * 9, p.input.az ?? p.z - Math.cos(p.yaw) * 9, leapFar(p.sheet.mods.str, (b) => p.buffs.has(b)), w.party.flags), dx = at.x - p.x, dz = at.z - p.z, far = Math.hypot(dx, dz);
    if (far < LEAP.least) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "target" });
    this.rouse(p);
    p.swing = null;
    p.yaw = yawOf(dx, dz);
    if (hot) (p.bonus = LEAP.bonus), this.spend(p, LEAP.cost * p.sheet.ease);
    w.fling(p, dx, dz, LEAP.ticks(far), true);
    w.events.push({ kind: "jump", tick: w.tick, by: p.id, x: p.x, y: p.y, z: p.z });
  }

  /** 던질 수 있는 거리로 줄인 자리. */
  tossSpot(e: Ent, ax: number, az: number): [number, number] {
    const far = this.tossFar(e), l = Math.hypot(ax - e.x, az - e.z) || 1, k = Math.min(1, far / l);
    return [e.x + (ax - e.x) * k, e.z + (az - e.z) * k];
  }

  /** 가방의 장비로 바꾼다. 차고 있던 것은 가방으로 간다. */
  equip(p: Ent, item: ItemId): void {
    if (p.mode === "combat" || !p.gear || !p.hero || !p.bag.includes(item)) return;
    if (!canUse(p.hero, item)) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "class" });
    const slot = ITEMS[item].slot, old = p.gear[slot], i = p.bag.indexOf(item);
    p.bag = old ? p.bag.map((q, n) => (n === i ? old : q)) : p.bag.filter((q) => q !== item);
    p.gear = { ...p.gear, [slot]: item };
    this.dress(p);
    this.world.events.push({ kind: "equip", tick: this.world.tick, by: p.id, item });
  }

  /** 일행을 떠나는 사람은 빌려 찬 것을 두고, 가방에 제 것이 있으면 도로 찬다. 두고 가지 않으면 다시 만날 때 물건이 사라져 있다. */
  undress(p: Ent): void {
    if (!p.gear || !p.hero) return;
    const own = gearFor(p.hero), gear = { ...p.gear };
    for (const k of Object.keys(p.gear) as (keyof Gear)[]) {
      const has = p.gear[k], mine = own[k];
      if (!has || has === mine) continue;
      const i = mine ? p.bag.indexOf(mine) : -1;
      // 제 것을 이미 팔았으면 지금 찬 것을 차고 간다
      if (mine && i < 0) continue;
      p.bag = i < 0 ? [...p.bag, has] : p.bag.map((q, n) => (n === i ? has : q));
      gear[k] = mine;
    }
    p.gear = gear;
    this.world.party.wear(p, own);
    this.dress(p);
  }

  /** 차고 있는 것으로 싸움의 숫자를 다시 셈한다. */
  dress(p: Ent): void {
    p.sheet = sheetOf(p.kind, p.level, p.gear, p.hero);
  }

  /** 고른 길과 단련을 입힌다. 등장인물이 고르지 않은 것은 제 성미대로 채운다. */
  shape(p: Ent, grow: Grow): void {
    const was = p.hero!, old = p.sheet;
    // 이미 고른 것을 바꿔 치우는 일로는 다친 몸이 낫거나 쓴 힘이 돌아오지 않는다
    const adds = !was.grow || ((!was.grow.path || was.grow.path === grow.path) && was.grow.boons.every((b, i) => grow.boons[i] === b));
    p.hero = growInto(rawOf(was), grow, p.level);
    if (p.who) p.hero = advise(p.hero, p.level, PEOPLE[p.who].grow);
    const more = maxHpOf(p.hero, p.level) - maxHpOf(was, p.level);
    p.maxHp += more;
    p.hp = p.hp > 0 ? Math.max(1, Math.min(p.maxHp, p.hp + (adds ? Math.max(0, more) : 0))) : p.hp;
    this.dress(p);
    p.slots = Math.max(0, Math.min(p.sheet.slots, p.slots + (adds ? Math.max(0, p.sheet.slots - old.slots) : 0)));
    p.ki = Math.max(0, Math.min(p.sheet.ki, p.ki + (adds ? Math.max(0, p.sheet.ki - old.ki) : 0)));
    this.world.events.push({ kind: "grown", tick: this.world.tick, by: p.id });
  }

  /** 성장 창에서 고른 것. 모자란 것을 더 고르는 일은 싸우지 않을 때면 어디서나, 이미 고른 것을 바꾸는 일은 야영지에서만 한다. */
  grow(p: Ent, grow: Grow): void {
    if (!p.hero || this.inFight(p)) return;
    const now = p.hero.grow, more = !now || ((!now.path || now.path === grow.path) && now.boons.every((b, i) => grow.boons[i] === b));
    if (!more && !this.world.map.camp) return;
    this.shape(p, grow);
  }

  /** 일행이 함께 얻는다. 먼저 앞서 있던 동료는 플레이어가 따라올 때까지 그대로 있어, 레벨의 차이가 오래가지 않는다. */
  award(xp: number): void {
    const all = this.players(), own = all.filter((p) => !p.who), top = Math.max(0, ...own.map((p) => p.xp)) + xp;
    for (const p of own) this.gain(p, xp);
    for (const p of all) if (p.who) this.gain(p, own.length ? Math.max(0, Math.min(xp, top - p.xp)) : xp);
  }

  /** 싸우지 않고 쓰러뜨린 적의 몫. 나중에 싸움이 끝날 때 또 세지 않고, 마지막 하나였으면 그 무리를 이긴 것으로 적는다. */
  bounty(e: Ent): void {
    const g = e.mind!.group;
    e.mind!.paid = true;
    this.award(foeXp(e.kind, e.level));
    if (g.state !== "fight" && g.band && g.foes.every((q) => q.hp <= 0)) this.world.party.flags.add("won").add(`beat_${g.band}`);
  }

  /** 항복한 적의 몫. 쓰러뜨린 것과 같다. */
  reward(e: Ent): void {
    if (e.mind!.paid) return;
    e.mind!.paid = true;
    this.award(e.hero ? heroXp(e.level) : foeXp(e.kind, e.level));
  }
  /** 하던 짓을 모두 그만두고 선다. */
  quell(e: Ent): void {
    this.cast.drop(e);
    e.buffs.clear();
    e.swing = e.task = e.aim = e.echo = null;
    e.surging = e.rushing = e.fly = e.parry = e.parried = e.hurt = e.prone = e.wary = 0;
    e.stunned = e.eyes = e.sneak = false;
    e.input = { mx: 0, mz: 0, run: false };
    e.mode = "adventure";
    Object.assign(e.mind!, { fear: 0, feared: false, spot: null, foe: 0, eyed: null, pry: null, hint: null, hidden: 0, doze: false });
  }
  /** 싸움을 그 자리에서 멈춘다. until까지는 서로 덤비지 않는다. */
  pause(g: Group, until: number): void {
    for (const id of g.with) {
      const p = this.world.ents.get(id);
      if (!p || p.mind) continue;
      p.swing = p.task = null;
      p.drawn = p.bare = false;
      p.sheathe = 0;
      p.mode = "adventure";
    }
    for (const e of g.foes) if (e.hp > 0) this.quell(e);
    g.state = "calm";
    g.with.clear();
    g.known.clear();
    g.hush = until;
  }
  /** 다른 패와도 싸우는 중이다. */
  torn(g: Group): boolean {
    return [...g.with].some((id) => !!this.world.ents.get(id)?.mind);
  }
  /** 말로 물리쳤다. */
  win(g: Group, p: Ent): void {
    g.with.add(p.id);
    this.finish(g, true);
  }
  /** 무릎 꿇은 자를 벤다. */
  slay(e: Ent, by: Ent | null): void {
    e.hp = 0;
    this.world.events.push({ kind: "harm", tick: this.world.tick, by: by?.id ?? 0, to: e.id, dmg: 1, type: "물리", die: 0, bonus: 0, dc: 0, saved: false, kill: true, dx: 0, dz: 0, x: e.x, y: e.y + 0.55, z: e.z });
    this.fell(e, by);
  }

  /** 겁에 질리게 한다. 달아날 자리를 함께 정한다. */
  dread(e: Ent, ticks: number): void {
    const m = e.mind!;
    if (m.fear <= 0) m.spot = this.brutes.refuge(m.group, e);
    m.fear = Math.max(m.fear, ticks);
  }

  /** 경험치를 얻는다. 넘치면 레벨이 오르고 체력이 가득 찬다. */
  gain(p: Ent, xp: number, hush = false): void {
    p.xp += xp;
    const to = levelFor(p.xp);
    while (p.level < to) {
      const was = maxHpOf(p.hero!, p.level);
      p.level++;
      if (p.who) p.hero = advise(p.hero!, p.level, PEOPLE[p.who].grow);
      p.maxHp += maxHpOf(p.hero!, p.level) - was;
      p.hp = p.maxHp;
      this.dress(p);
      this.cast.recover(p, true);
      if (!hush) this.world.events.push({ kind: "level", tick: this.world.tick, by: p.id, level: p.level, x: p.x, y: p.y, z: p.z });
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
    if (calm || p.rest === 0) p.stamina = Math.min(STAMINA.max, p.stamina + (calm ? STAMINA.calm : STAMINA.regen) * (this.world.works.ash.caught(p) ? GALE.breath : 1) * DT);
    if (p.stamina >= STAMINA.again) p.winded = false;
  }

  strikeAt(e: Ent, dx: number, dz: number, n: number): void {
    const l = Math.hypot(dx, dz);
    if (l < 1e-4) (dx = -Math.sin(e.yaw)), (dz = -Math.cos(e.yaw));
    else (dx /= l), (dz /= l);
    const b = STATS[e.kind].blows[n];
    // 스태미나가 모자라도 공격은 나가지만 느리다
    const cost = (e.mind && !e.hero) || e.surging > 0 ? 0 : STAMINA.blows[n] * e.sheet.tire;
    const rate = e.sheet.rate * (e.stamina < cost ? 2 / 3 : 1) * (e.surging > 0 ? SURGE.rate : 1) * (e.mind && e.hero ? RIVAL.rate : 1) * (e.buffs.has("rage") ? 1 + e.sheet.perks.fury : 1) * (e.buffs.has("haste") ? 1.25 : 1);
    if (cost) this.spend(e, cost);
    // 사람은 남은 추가 공격을 마저 치며 다음 칼을 든다. 빨라졌다고 덜 때리는 일이 없다
    if (e.mind) e.echo = null;
    if (!e.mind) this.rouse(e);
    else if (e.mind.hidden) this.reveal(e, this.targetOf(e));
    if (e.mind && b.cool) e.mind.ready[n] = this.world.tick + b.cool;
    // 적은 이어질지를 시작할 때 정한다
    e.swing = { n, t: 0, len: b.len, dx, dz, more: !!e.mind && !!b.then && this.dice.next() < b.then[1], rate, part: 0 };
    e.yaw = yawOf(dx, dz);
    this.world.events.push({ kind: "windup", tick: this.world.tick, by: e.id, blow: n });
    if (!e.mind && !e.sheet.shot) this.scare(e, dx, dz);
  }

  /** 칼이 날아오는 쪽의 적이 물러날지 정한다. 이미 휘두르고 있거나 기습당했으면 못 피한다. */
  private scare(p: Ent, dx: number, dz: number): void {
    for (const t of this.world.ents.values()) {
      const m = t.mind, d = gap(p, t);
      if (!m || (t.kind !== "goblin" && t.kind !== "archer") || t.hp <= 0 || m.group.state !== "fight" || m.delay > 0 || m.hop > 0 || t.swing || t.hurt > 0 || !t.grounded || t.buffs.has("held") || d > p.sheet.reach) continue;
      if (((t.x - p.x) * dx + (t.z - p.z) * dz) / (d || 1) < 0.7 || this.dice.next() > HOP_CHANCE) continue;
      m.hop = ROUND_TICKS;
      m.wait = Math.max(m.wait, 12);
      this.world.hop(t, (t.x - p.x) / (d || 1), (t.z - p.z) / (d || 1));
    }
  }

  private think1(p: Ent): void {
    const i = p.input, able = p.hp > 0 && p.roll <= 0 && p.grounded && p.prone <= 0 && p.parry <= 0 && p.resting <= 0 && !p.talk && !p.lifted && !p.abed;
    const ax = (i.ax ?? p.x) - p.x, az = (i.az ?? p.z) - p.z;
    if (p.mode === "combat" && able && !p.swing && !p.task && Math.hypot(i.mx, i.mz) < 0.05 && Math.hypot(ax, az) > 0.2) p.yaw = yawOf(ax, az);
    // 새로 누른 공격은 조금 일러도 받아 둔다: 구르거나 맞아 비틀거리는 끝에 누른 것이 사라지지 않는다
    const fresh = !!i.attack && !p.struck;
    p.struck = !!i.attack;
    if (fresh && p.mode === "combat") p.tap = this.world.tick + TAP_TICKS;
    const go = i.attack || p.tap >= this.world.tick;
    // 멍한 동안에는 휘두르지 못한다
    if (!go || !able || p.task || p.buffs.has("daze")) return;
    if (p.swing) {
      // 누르고 있으면 이어서 휘두른다. 한 번 톡 누른 것이 두 번이 되지 않게, 새로 누른 것이 아니면 조금 지켜본다
      if (p.swing.t >= HELD_TICKS || (p.tap >= this.world.tick && p.swing.t > 0)) (p.swing.more = true), (p.tap = 0);
      return;
    }
    p.tap = 0;
    if (p.hold) return this.cast.startThrow(p);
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
    this.strikeAt(p, ax, az, firstBlow(p));
  }

  /** 틱의 앞부분: 누가 무엇을 하려는지 정한다. */
  think(): void {
    if (this.groups.length && this.nav.warm(this.players())) this.rubble.warm(this.players());
    for (const p of this.players()) if (p.bot) this.allies.think(p);
    for (const p of this.players()) this.think1(p);
    for (const g of [...this.groups]) this.thinkGroup(g);
    this.cast.turn();
    for (const e of this.world.ents.values()) {
      if (e.stop > 0 || e.asleep) continue;
      if (e.hurt > 0) e.hurt--;
      if (e.mercy > 0) e.mercy--;
      if (e.prone > 0) e.prone--;
      if (e.bonus > 0) e.bonus--;
      if (e.hp <= 0) e.downFor++;
      if (e.surging > 0) e.surging--;
      this.cast.tick(e);
      this.cast.advance(e);
      if (e.echo && e.stop <= 0 && this.world.tick >= e.echo.at) this.again(e);
      if (e.rushing > 0) e.rushing--;
      if (e.poise > 0) e.poise--;
      if (e.react > 0) e.react--;
      if (e.parried > 0) e.parried--;
      if (e.parry > 0 && --e.parry === 0) e.react = PARRY.miss;
      // 빠른 무기는 한 틱에 두 번 나아가기도 한다. 이어서 휘두르면 나머지는 새로 센다.
      const s = e.swing;
      if (s) for (s.part += s.rate; s.part >= 1 - 1e-9 && e.swing === s && e.stop <= 0; s.part--) this.advance(e, s);
    }
  }

  /** 휘두르고 난 자세가 풀린 정도 (0..1). 닿기 전에는 0. */
  loosened(e: Ent): number {
    const s = e.swing, b = s && STATS[e.kind].blows[s.n];
    return !s || !b || e.mind ? 0 : Math.max(0, Math.min(1, (s.t - b.hit - 1) / (s.len - b.hit - 1)));
  }

  /** 막 굴러서 눈으로 따라가지 못하는 상대인가. */
  slipped(t: Ent): boolean {
    return t.cool > ROLL_COOLDOWN_TICKS - LOSE_TRACK_TICKS;
  }

  /** 휘두르기를 한 틱 나아간다. */
  private advance(e: Ent, s: Swing): void {
    const st = STATS[e.kind], b = st.blows[s.n];
    s.t++;
    // 적은 닿기 조금 전까지 상대를 따라 겨눈다. 몸을 돌리는 빠르기에 한계가 있어서, 옆으로 빠르게 비키면 따라오지 못한다.
    if (e.mind && s.t < lockOf(b)) {
      const t = this.targetOf(e), box = s.thing && this.world.things.all.get(s.thing);
      if (box) {
        (s.dx = box.x - e.x), (s.dz = box.z - e.z);
        const l = Math.hypot(s.dx, s.dz) || 1;
        (s.dx /= l), (s.dz /= l), (e.yaw = yawOf(s.dx, s.dz));
      } else if (t && !this.slipped(t)) {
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
      if (s.t === b.hit - b.leap.air && !e.buffs.has("held")) this.world.fling(e, e.aim.x - e.x, e.aim.z - e.z, b.leap.air, !!b.ring);
    }
    // 휘두르며 한 걸음 내디딘다
    if (s.t === b.hit - 2 && !st.ranged && !b.leap && !b.cry) (e.kx += s.dx * 0.07), (e.kz += s.dz * 0.07);
    if (s.t === b.hit) this.land(e, s);
    if (b.away && s.t === b.hit + 5 && e.grounded && !e.buffs.has("held")) this.world.hop(e, -s.dx, -s.dz);
    if (e.swing !== s) return;
    if (s.more && s.t >= b.chain && !e.want) {
      const i = e.input;
      this.strikeAt(e, (i.ax ?? e.x + s.dx) - e.x, (i.az ?? e.z + s.dz) - e.z, e.mind && !e.hero ? b.then![0] : s.n >= 3 ? s.n : (s.n + 1) % Math.min(3, st.blows.length));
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
    if (b.shot) return this.follow(e, s, 0), this.shoot(e, s);
    if (b.spray) return this.spray(e, s, b);
    if (b.ring) {
      // 둘레의 상대를 모두 맞힌다. 가운데에서 바깥으로 밀어낸다.
      for (const t of [...w.ents.values()]) {
        const d = gap(e, t);
        if (t.hp > 0 && this.hostile(e, t) && d < b.ring && Math.abs(t.y - e.y) < SWING_TALL && this.senses.open(e, t)) this.strike(e, t, d > 0.05 ? (t.x - e.x) / d : s.dx, d > 0.05 ? (t.z - e.z) / d : s.dz, s.n, false);
      }
      for (const t of [...w.things.all.values()]) {
        const d = gap(e, t) || 1;
        if (t.state !== "rest" || d > b.ring + 0.3 || Math.abs(t.y - e.y) > SWING_TALL || !this.senses.open(e, t, t.id)) continue;
        w.things.hurt(t, this.dice.roll(...e.sheet.dice) + e.sheet.mod, e.id, (t.x - e.x) / d, (t.z - e.z) / d);
        if (w.things.all.has(t.id)) w.things.heave(t, (t.x - e.x) / d, (t.z - e.z) / d, b.push, e.id);
      }
      return;
    }
    const t = this.reached(e, s);
    if (t) this.follow(e, s, t.id), this.strike(e, t, s.dx, s.dz, s.n, false);
    else this.chop(e, s.dx, s.dz, b.reach ?? e.sheet.reach, b.dice ?? e.sheet.dice, b.mod ?? e.sheet.mod);
  }

  /** 추가 공격을 걸어 둔다. 사람이 맞을 때는 피할 틈이 있게 조금 늦춘다. */
  private follow(e: Ent, s: Swing, to: number): void {
    const n = e.sheet.perks.twin;
    // 아직 다 치지 못한 것이 있으면 이어서 친다
    if (n) e.echo = { n: Math.min(n + 1, n + (e.echo?.n ?? 0)), at: this.world.tick + this.beat(e, s.rate), rate: s.rate, to, blow: s.n, dx: s.dx, dz: s.dz };
  }

  /** 추가 공격 사이의 틱. 빨리 휘두르면 그만큼 짧다. */
  private beat(e: Ent, rate: number): number {
    return e.mind ? MERCY_TICKS + 2 : Math.max(2, Math.round(ECHO_TICKS / Math.max(1, rate)));
  }

  /** 추가 공격: 처음 때린 상대를 한 번 더 때리고, 쓰러졌으면 닿는 다른 상대를 때린다. */
  private again(e: Ent): void {
    const w = this.world, k = e.echo!;
    if (e.hp <= 0 || e.prone > 0 || e.roll > 0 || e.hurt > 0 || e.hold || e.buffs.has("held") || e.buffs.has("daze")) return void (e.echo = null);
    if (--k.n > 0) k.at = w.tick + this.beat(e, k.rate);
    else e.echo = null;
    const at = { x: e.x, y: e.y, z: e.z };
    if (e.sheet.shot) return this.launch(e, k.dx, k.dz, e.sheet.shot.look, ARROW_SPEED, e.mind ? this.targetOf(e) : null, k.blow, null, true);
    let t: Ent | null = w.ents.get(k.to) ?? null;
    if (!t || t.hp <= 0 || !this.hostile(e, t) || gap(e, t) > e.sheet.reach + 0.6 || Math.abs(t.y - e.y) > SWING_TALL) t = this.reached(e, { n: k.blow, dx: k.dx, dz: k.dz });
    if (!t) return;
    const d = gap(e, t) || 1;
    w.events.push({ kind: "swing", tick: w.tick, by: e.id, blow: (k.blow + 1) % 2, ...at, yaw: e.yaw });
    this.strike(e, t, (t.x - e.x) / d, (t.z - e.z) / d, k.blow, false, true);
  }

  /** 앞을 부채꼴로 휩쓰는 숨결. 지나간 자리에 독구름이 남는다. */
  private spray(e: Ent, s: Swing, b: (typeof STATS)["player"]["blows"][number]): void {
    const w = this.world, r = b.reach!, arc = b.arc!;
    w.events.push({ kind: "breath", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z, yaw: e.yaw, r, arc });
    this.blast(e.id, e.x, e.z, r, b.dice!, b.spray!, { save: "con", dc: BREATH.dc, spare: e.id, cone: { dx: s.dx, dz: s.dz, arc } });
    if (b.spray === "독") for (const [d, side] of [[0.42, 0], [0.8, -0.3], [0.8, 0.3]]) w.ground.add("poison", e.x + (s.dx - s.dz * side) * r * d, e.z + (s.dz + s.dx * side) * r * d, 0.9 + d * 0.4, BREATH.linger, e.id);
  }

  /** 아무도 닿지 않았으면 앞의 물건을 친다. */
  private chop(e: Ent, dx: number, dz: number, reach = e.sheet.reach, dice = e.sheet.dice, mod = e.sheet.mod): void {
    const x = e.x + dx * reach * 0.6, z = e.z + dz * reach * 0.6, t = this.world.things.near(x, z, e.y, Math.max(0.6, reach * 0.55), x, z);
    if (!t) return;
    e.stop = 2;
    this.world.things.hurt(t, this.dice.roll(...dice) + mod, e.id, dx, dz);
  }

  /** 앞을 막은 물건을 부순다. 적은 붙어서 쓰는 공격을 고르고, 사람은 겨누고 휘두른다. */
  smash(e: Ent, t: Thing): void {
    if (e.swing || e.task || !e.grounded) return;
    e.eyes = true;
    e.yaw = turnTo(e.yaw, yawOf(t.x - e.x, t.z - e.z), TURN.free);
    if (Math.abs(turnGap(e.yaw, yawOf(t.x - e.x, t.z - e.z))) > 0.4) return;
    if (e.hero) return void ((e.input.ax = t.x), (e.input.az = t.z), (e.input.attack = e.stamina > 14));
    if (e.mind!.wait > 0) return;
    const st = STATS[e.kind], n = st.blows.findIndex((b) => !b.shot && !b.cry && !b.leap && b.use && b.use[0] < 0.5);
    if (n < 0) return;
    this.strikeAt(e, t.x - e.x, t.z - e.z, n);
    e.swing!.thing = t.id;
    e.mind!.wait = st.blows[n].len + 6 + this.dice.d(10);
  }

  /** 무기 기술: 앞의 하나, 또는 모두를 때린다. */
  sweep(e: Ent, dx: number, dz: number, o: { arc: number; all: boolean; extra?: [number, number]; push?: number; blow: number; topple?: boolean; buff?: [BuffId, number] }): void {
    const s = e.sheet, reach = (s.shot ? 1.3 : s.reach) + 0.15, list: [Ent, number][] = [];
    for (const t of this.world.ents.values()) {
      const low = this.world.mercy.helpless(t);
      if ((t.hp <= 0 && !(low && this.meant(e, t))) || !this.hostile(e, t) || Math.abs(t.y - e.y) > SWING_TALL) continue;
      if (low && o.all && !this.world.party.friendly) continue;
      const d = gap(e, t), c = d > 0.05 ? ((t.x - e.x) * dx + (t.z - e.z) * dz) / d : 1;
      if (d > reach || (c < Math.cos(o.arc) && d > 0.45) || !this.senses.open(e, t)) continue;
      list.push([t, d + (1 - c) + (low ? 10 : 0)]);
    }
    list.sort((a, b) => a[1] - b[1]);
    const hit: Hit = { blow: o.blow, arrow: false, hit: s.hit, dice: s.dice, mod: s.mod, type: s.type, push: o.push ?? 0.35, melee: true, weapon: true, extra: o.extra, topple: o.topple, buff: o.buff };
    for (const [t] of o.all ? list : list.slice(0, 1)) {
      const d = gap(e, t) || 1;
      this.deal(e, t, o.all ? (t.x - e.x) / d : dx, o.all ? (t.z - e.z) / d : dz, hit);
    }
    if (!list.length) this.chop(e, dx, dz);
  }

  /** 휘두른 자리에 있는 상대 하나. 기본 공격은 한 대상만 노리고 아군은 지나친다. 겨눈 쪽에 가까운 상대가 먼저다. */
  private reached(e: Ent, s: { n: number; dx: number; dz: number }): Ent | null {
    const b = STATS[e.kind].blows[s.n], arc = b.arc ?? STATS[e.kind].arc, reach = b.reach ?? e.sheet.reach;
    let best: Ent | null = null, score = 1e9;
    for (const t of this.world.ents.values()) {
      // 쓰러진 몸은 커서로 짚었을 때만, 저항하지 못하는 적은 달리 칠 적이 없을 때만
      const low = this.world.mercy.helpless(t);
      if ((t.hp <= 0 && !(low && this.meant(e, t))) || !this.hostile(e, t) || Math.abs(t.y - e.y) > SWING_TALL) continue;
      const dx = t.x - e.x, dz = t.z - e.z, d = Math.hypot(dx, dz), a = Math.acos(Math.max(-1, Math.min(1, (dx * s.dx + dz * s.dz) / (d || 1))));
      if (d > reach || (a > arc && d > 0.45)) continue;
      const v = d + a * 0.7 + (low ? 10 : 0) + (t.hp <= 0 ? 10 : 0);
      if (v < score && this.senses.open(e, t)) (score = v), (best = t);
    }
    return best;
  }

  /** 닿은 공격의 결과. 닿으면 맞고, d20은 타격의 질을 정한다. */
  private strike(a: Ent, t: Ent, dx: number, dz: number, blow: number, arrow: boolean, echo = false): void {
    const b = STATS[a.kind].blows[blow], s = a.sheet;
    this.deal(a, t, dx, dz, { blow, arrow, hit: s.hit, dice: b.dice ?? s.dice, mod: (b.mod ?? STATS[a.kind].mod) + s.mod - STATS[a.kind].mod, type: s.type, push: echo ? b.push * 0.5 : b.push, heavy: !!b.ring, trip: b.trip, venom: b.venom, melee: !arrow, weapon: true, echo });
  }

  /** d20을 굴린다. adv가 양수면 유리함, 음수면 불리함. 하플링은 1을, 행운아는 2까지 한 번 다시 굴린다. */
  d20(e: Ent, adv = 0): number {
    const one = () => {
      const n = this.dice.d(20);
      return (n === 1 && e.hero?.race === "halfling") || (n <= 2 && e.sheet.perks.luck) ? this.dice.d(20) : n;
    };
    const die = one();
    return adv > 0 ? Math.max(die, one()) : adv < 0 ? Math.min(die, one()) : die;
  }

  private acOf(t: Ent): number {
    return t.sheet.ac + (t.buffs.has("shield") ? 5 : 0) + (t.buffs.has("faith") ? 2 : 0) + (t.buffs.has("haste") ? 2 : 0) - (t.buffs.has("rust") ? 2 : 0);
  }

  private deal(a: Ent, t: Ent, dx: number, dz: number, h: Hit): void {
    const w = this.world, at = { x: t.x, y: t.y + 0.55, z: t.z }, { arrow } = h;
    if (t.npc) {
      if (!this.hostile(a, t)) return;
      this.provoke(t, a);
    }
    if (w.mercy.helpless(t) && !this.hostile(a, t)) return;
    if (t.hp <= 0) return this.snuff(a, t, dx, dz, h);
    if (t.safe) return void w.events.push({ kind: "dodge", tick: w.tick, by: t.id, dmg: 0, ...at });
    if (t.mercy > 0) return;
    // 받아치기: 막아 내고, 때린 적은 휘청인다. 온 둘레를 내려찍는 공격은 절반만 막는다.
    const heavy = !!h.heavy;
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
        if (t.sheet.perks.riposte && !t.sheet.shot && this.hostile(t, a)) this.sweep(t, -dx, -dz, { arc: 1.4, all: false, blow: 1 });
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
        return this.deal(a, q, dx, dz, h);
      }
    }
    const s = a.sheet, ac = this.acOf(t);
    // 눈치채지 못했거나 기습당한 상대에게는 유리함: 두 번 굴려 높은 눈을 쓴다
    const g = t.mind?.group, unaware = !!g && (g.state !== "fight" || t.stunned);
    // 무리 전술: 상대 곁에 다른 늑대가 있으면 유리함을 받는다
    const pack = a.kind === "wolf" && a.mind!.group.foes.some((q) => q !== a && q.kind === "wolf" && q.hp > 0 && gap(q, t) < PACK_RANGE);
    const k0 = s.perks, vow = t.buffs.get("vow")?.by === a.id, early = !!k0.ambush && !!t.mind && t.mind.delay > 0;
    // 토템 전사가 붙들고 있는 적은 일행이 유리하게 때린다
    const wolves = !!a.hero && this.mates(a).some((q) => q !== a && q.sheet.perks.wolves > 0 && q.buffs.has("rage") && q.hp > 0 && gap(q, t) < 1.8);
    const good = vow || early || wolves || unaware || pack || t.buffs.has("guided") || t.buffs.has("held") || t.buffs.has("reckless") || (t.mind && t.prone > 0) || a.buffs.has("sneak") || (h.melee && a.buffs.has("reckless")), bad = a.buffs.has("taunt") || a.buffs.has("fear");
    const adv = !!good && !bad;
    t.buffs.delete("guided");
    a.buffs.delete("sneak");
    a.buffs.delete("taunt");
    const die = this.d20(a, adv ? 1 : bad && !good ? -1 : 0), sing = this.world.ents.get(a.buffs.get("inspire")?.by ?? 0)?.sheet.perks.anthem, bonus = h.hit + this.cast.aid(a) + (h.weapon && a.buffs.has("weapon") ? Math.max(1, s.mods.cha) : 0);
    const quality = (k0.ambush && unaware && h.weapon) || (h.melee && t.mind?.bound) ? "crit" : qualityOf(die, bonus, ac, s.crit), n = quality === "crit" ? 2 : 1;
    const roll = (d: [number, number]) => this.dice.roll(d[0] * n, d[1]);
    let full = roll(h.dice) + h.mod;
    if (h.extra) full += roll(h.extra);
    if (h.melee && a.buffs.has("rage")) full += 2 + k0.rageDmg;
    if (h.weapon && a.hero) {
      if (quality === "crit" && k0.critDice) full += this.dice.roll(k0.critDice, h.dice[1]);
      if (k0.brand) full += roll([1, 8]);
      if (k0.venom) full += roll([1, 6]);
      if (k0.prey && t.hp < t.maxHp) full += roll([1, 8]);
      if (a.buffs.has("crusade")) full += roll([1, 4]);
      if (a.buffs.has("starlit")) full += roll([1, 6]);
      if (a.buffs.has("rust")) full = Math.max(1, full - 2);
    }
    if (sing) full += this.dice.d(6);
    if (h.melee && a.buffs.has("smite")) (full += roll([2, 8])), a.buffs.delete("smite"), w.events.push({ kind: "art", tick: w.tick, by: a.id, id: "smite", x: a.x, y: a.y, z: a.z, ax: t.x, ay: t.y, az: t.z, yaw: a.yaw });
    if (t.buffs.get("mark")?.by === a.id) full += roll([1, 6]);
    // 암습: 유리하거나, 일행이 붙었거나, 단둘이 맞섰을 때. 잇달아 되지는 않는다
    if (s.sneakDice && h.type === "물리" && !bad && w.tick >= a.sneakAt && (adv || (k0.flank && this.mates(a).some((q) => q !== a && q.hp > 0 && gap(q, t) < 1.6)) || (k0.duel && h.melee && ![...w.ents.values()].some((q) => q !== t && q !== a && q.hp > 0 && gap(q, a) < 2.4)))) (full += roll([s.sneakDice, 6])), (a.sneakAt = w.tick + SNEAK_TICKS);
    if (t.mind?.hidden) this.reveal(t, a);
    if (g) this.drawIn(g, a);
    const dmg = this.wound(t, quality === "graze" || braced ? Math.max(1, Math.floor(full / 2)) : full, h.weapon && a.buffs.has("weapon") ? "광휘" : h.type);
    // push만큼 밀려나도록 처음 속도를 정한다 (틱마다 0.7배로 줄어든다)
    const kill = t.hp <= 0, far = quality !== "graze" && h.push >= 1.5, k = (far ? 0 : h.push) * 0.3 * (quality === "graze" ? 0.4 : quality === "crit" ? 1.6 : 1) * (kill ? 2.2 : 1);
    // 닿는 순간 둘 다 잠깐 굳는다. 화살은 맞은 쪽만.
    const still = stillOf(quality, h.push > 0.5, kill);
    if (!arrow) a.stop = still;
    // 버티고 있는 큰 적은 맞는 순간에도 거의 굳지 않는다
    t.stop = t.poise > 0 && !kill ? Math.min(1, still) : still;
    t.kx += dx * k;
    t.kz += dz * k;
    if (t.mind) {
      // 제대로 맞으면 하던 공격이 끊긴다. 스치면 버틴다.
      // 이미 뛰어오른 우두머리는 멈추지 않는다
      const flying = (isBig(t.kind) && t.fly > 0) || (!!STATS[t.kind].steady && (quality !== "crit" || isWinged(t.kind)));
      if (quality !== "graze" && !flying && this.reels(t)) (t.swing = null), (t.aim = null), (t.fly = 0), (t.hurt = HURT_TICKS - 2), (t.mind.wait = Math.max(t.mind.wait, 18));
    } else {
      t.mercy = MERCY_TICKS;
      if (!braced) this.rouse(t);
    }
    // 멀리 밀어내는 기술은 턱 너머로도 보낸다
    if (far && !kill) this.cast.send(t, dx, dz, h.push, true, a.id);
    // 쓰러지는 몸은 붕 떠서 날아간다
    if (kill && t.grounded) (t.vy = 3), (t.grounded = false), (t.peak = t.y);
    w.events.push({ kind: "hit", tick: w.tick, by: a.id, to: t.id, blow: h.blow, arrow, adv, dx, dz, die, bonus, ac, quality, dmg, type: h.type, kill, ...(kill && h.melee && w.mercy.spares(a, t) ? { soft: true as const } : {}), ...at });
    // 서리 광선은 걸음을 늦춘다
    if (h.type === "냉기" && arrow && !kill) this.cast.put(a, t, "slow", 60);
    if (!kill && h.weapon && a.hero && t.hp > 0) {
      if (k0.hinder && h.melee) this.cast.put(a, t, "slow", 45);
      if (k0.dread && quality === "crit") this.cast.put(a, t, "fear", 90);
      if (h.buff && quality !== "graze" && !this.cast.save(t, "con", 8 + h.hit).ok) this.cast.put(a, t, ...h.buff);
      if (h.topple && quality !== "graze" && !isBig(t.kind) && !this.cast.save(t, "str", 8 + h.hit).ok) this.cast.topple(t);
      if (k0.again && quality === "graze" && !h.echo && a.echo) a.echo.n++;
      else if (k0.again && quality === "graze" && !h.echo) a.echo = { n: 1, at: w.tick + ECHO_TICKS, rate: 1, to: t.id, blow: h.blow, dx, dz };
    }
    if (t.sheet.perks.retaliate && h.melee && !kill && a.hp > 0) this.harm(t, a, this.dice.d(8), "정신", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 0, push: 0, soft: true });
    // 녹벌레는 살이 아니라 쇠를 문다. 맨손과 천옷은 그냥 아프기만 하다
    if (!kill && a.kind === "rust" && quality !== "graze" && !braced && t.hero && t.gear && wearsIron(t.gear)) this.cast.put(a, t, "rust", RUST);
    if (kill) this.fell(t, a, h.melee && w.mercy.spares(a, t));
    else if (g?.held) w.mercy.struck(t, a);
    else if (h.venom && quality !== "graze" && !braced) {
      const s = this.cast.save(t, "con", h.venom.dc), full = this.dice.roll(...h.venom.dice);
      this.harm(a, t, s.ok ? Math.floor(full / 2) : full, "독", { ...s, dc: h.venom.dc, dx: 0, dz: 0, push: 0, soft: true });
    } else if (h.trip && quality !== "graze" && !braced && !t.mind) this.trip(t);
  }

  /** 기절한 몸을 내리친다. 살려 두기를 켠 손은 멈춘다. */
  private snuff(a: Ent, t: Ent, dx: number, dz: number, h: Hit): void {
    const w = this.world;
    if (h.melee && w.mercy.soft(a)) return void (!h.echo && w.events.push({ kind: "refuse", tick: w.tick, by: a.id, why: "soft" }));
    if (!h.arrow) a.stop = 3;
    (t.kx += dx * 0.05), (t.kz += dz * 0.05);
    w.events.push({ kind: "hit", tick: w.tick, by: a.id, to: t.id, blow: h.blow, arrow: h.arrow, adv: true, dx, dz, die: 20, bonus: 0, ac: 0, quality: "crit", dmg: this.dice.roll(h.dice[0] * 2, h.dice[1]) + Math.max(0, h.mod), type: h.type, kill: true, x: t.x, y: t.y + 0.25, z: t.z });
    this.fell(t, a);
  }

  /** 체력을 깎는다. 저항과 버티기를 셈하고, 실제로 준 피해를 돌려준다. */
  private wound(t: Ent, dmg: number, type: DmgType): number {
    const race = t.hero?.race, k = t.sheet.perks, rage = t.buffs.has("rage");
    if (k.tough && type === "물리" && dmg > 0) dmg = Math.max(1, dmg - k.tough);
    if (k.resist.includes(type) || (rage && k.rageAll && type !== "정신") || (race === "tiefling" && type === "불") || (race === "dwarf" && type === "독") || (type === "물리" && rage)) dmg = Math.max(1, Math.floor(dmg / 2));
    // 마른 덤불은 잘 타고, 재와 녹룡은 독을 모른다
    if (t.kind === "blight" && type === "불") dmg *= 2;
    if ((t.kind === "drake" || t.kind === "ashen") && type === "독") dmg = 0;
    // 보호막이 먼저 받는다
    const ward = t.buffs.get("ward");
    if (ward && dmg > 0) {
      const soak = Math.min(dmg, ward.n ?? 0);
      dmg -= soak;
      if (((ward.n ?? 0) - soak) > 0) ward.n! -= soak;
      else t.buffs.delete("ward");
    }
    if (dmg > 0 && t.buffs.get("daze")?.frail) t.buffs.delete("daze");
    // 도전에서는 숨을 끊기 전에 칼을 멈춘다
    if (t.mind?.group.duel) dmg = Math.min(dmg, t.hp - 1);
    t.hp = Math.max(0, t.hp - dmg);
    if (t.hp <= 0 && k.last && t.stand) {
      t.stand = false;
      t.hp = 1;
      this.world.events.push({ kind: "endure", tick: this.world.tick, by: t.id, x: t.x, y: t.y, z: t.z });
    }
    if (t.hp <= 0 && race === "halforc" && t.endure) {
      t.endure = false;
      t.hp = 1;
      this.world.events.push({ kind: "endure", tick: this.world.tick, by: t.id, x: t.x, y: t.y, z: t.z });
    }
    if (t.hp > 0) this.cast.shaken(t, dmg);
    return dmg;
  }

  /** 맞고 휘청이는가. 큰 적과 노련한 적은 한 번 휘청이면 얼마 동안 버텨서, 여럿이 두드려도 제 차례를 갖는다. */
  private reels(t: Ent): boolean {
    if (t.poise > 0) return false;
    t.poise = poiseOf(t.kind, t.level);
    return true;
  }

  /** 아군 오폭을 껐으면 일행의 광역 피해는 다른 일행을 비켜 간다. */
  private spared(by: Ent | null, t: Ent): boolean {
    if (by && by !== t && !this.world.party.friendly && this.world.mercy.helpless(t)) return true;
    if (!by || by === t || this.hostile(by, t)) return false;
    return !!by.mind || !!t.mind || !this.world.party.friendly;
  }

  /** 명중 굴림 없이 주는 피해: 주문, 폭발, 바닥 효과, 던진 물건. by가 null이면 임자가 없다. */
  harm(by: Ent | null, t: Ent, dmg: number, type: DmgType, o: Harm): void {
    const w = this.world, low = w.mercy.helpless(t);
    if (low && by && !this.hostile(by, t)) return;
    if (t.hp <= 0) {
      // 기절한 몸은 조금만 더 다쳐도 숨이 끊어진다
      if (!low || dmg <= 0) return;
      w.events.push({ kind: "harm", tick: w.tick, by: by?.id ?? 0, to: t.id, dmg, type, die: o.die, bonus: o.bonus, dc: o.dc, saved: o.ok, kill: true, dx: o.dx, dz: o.dz, x: t.x, y: t.y + 0.25, z: t.z });
      return this.fell(t, by);
    }
    if (t.npc) {
      if (!this.hostile(by, t)) return;
      this.provoke(t, by!);
    }
    const g = t.mind?.group;
    if (t.mind?.hidden) this.reveal(t, by?.mind ? null : by);
    if (g) this.drawIn(g, by);
    if (dmg > 0) dmg = this.wound(t, dmg, type);
    const kill = t.hp <= 0;
    if (t.bot && !kill && t.hp <= t.maxHp / 2 && t.hp + dmg > t.maxHp / 2) this.world.party.bark("hurt", false, t);
    if (!kill && Math.abs(o.push) > 0) this.cast.send(t, o.dx * Math.sign(o.push), o.dz * Math.sign(o.push), Math.abs(o.push), Math.abs(o.push) > 0.6, by?.id ?? 0);
    if (dmg > 0 && !o.soft && t.mind && !kill && t.fly <= 0 && !STATS[t.kind].steady && this.reels(t)) (t.swing = null), (t.aim = null), (t.hurt = Math.max(t.hurt, HURT_TICKS - 2));
    if (!t.mind && dmg > 0) this.rouse(t);
    if (dmg > 0 && !o.soft && (kill || t.poise <= 0)) t.stop = Math.max(t.stop, type === "물리" ? 3 : 1);
    if (kill && t.grounded) (t.vy = 3), (t.grounded = false), (t.peak = t.y), (t.kx += o.dx * 0.2), (t.kz += o.dz * 0.2);
    w.events.push({ kind: "harm", tick: w.tick, by: by?.id ?? 0, to: t.id, dmg, type, die: o.die, bonus: o.bonus, dc: o.dc, saved: o.ok, kill, dx: o.dx, dz: o.dz, x: t.x, y: t.y + 0.55, z: t.z });
    if (kill) this.fell(t, by);
    else if (low && by && dmg > 0) w.mercy.struck(t, by);
  }

  /** (x, z) 둘레를 휩쓴다. 내성에 성공하면 절반. 편을 가리지 않는다. 맞은 상대와 내성의 성공 여부를 돌려준다. */
  blast(id: number, x: number, z: number, r: number, dice: [number, number] | null, type: DmgType, o: { save: Abil; dc: number; plus?: number; push?: number; spare?: number; /** 제 편은 비켜 간다. */ sculpt?: boolean; /** 무기를 뽑지 않았어도 남이 그냥 넘기지 않는다. 이 거리 안이면 노린 것으로 친다. */ rude?: number; cone?: { dx: number; dz: number; arc: number }; line?: { dx: number; dz: number; w: number } }): [Ent, boolean][] {
    const w = this.world, by = w.ents.get(id) ?? null, y = w.floor(x, z), out: [Ent, boolean][] = [], full = dice ? this.dice.roll(dice[0] + (this.world.works.mine.starry({ x, z }) ? 2 : 0), dice[1]) + (o.plus ?? 0) : 0;
    const inside = (q: { x: number; y: number; z: number }, pad: number, own = 0) => {
      const d = gap(q, { x, z });
      if (d > r + pad || Math.abs(q.y - y) > 1.4 || !within(q, d, pad)) return false;
      // 벽 뒤에는 닿지 않는다
      return this.senses.open({ x, y, z }, q, own);
    };
    const within = (q: { x: number; z: number }, d: number, pad: number) => {
      if (o.line) return (q.x - x) * o.line.dx + (q.z - z) * o.line.dz > 0 && Math.abs((q.x - x) * o.line.dz - (q.z - z) * o.line.dx) < o.line.w + pad;
      return !o.cone || d < 0.4 || Math.acos(Math.max(-1, Math.min(1, ((q.x - x) * o.cone.dx + (q.z - z) * o.cone.dz) / d))) < o.cone.arc;
    };
    for (const t of [...w.ents.values()]) {
      // 발치에 터뜨린 불은 장난이 아니다. 곁을 그슬린 것은 한 번은 참는다
      if (o.rude !== undefined && t.npc && by && !by.mind && !by.bot && !this.hostile(by, t) && inside(t, 0.15)) w.manners.nudge(t, by, gap(t, { x, z }) < o.rude ? "throw" : "hit");
      if ((t.hp <= 0 && !w.mercy.helpless(t)) || (t.npc && !this.hostile(by, t)) || t.id === o.spare || (o.sculpt && by && !this.hostile(by, t)) || this.spared(by, t) || !inside(t, 0.15)) continue;
      if (t.safe) {
        w.events.push({ kind: "dodge", tick: w.tick, by: t.id, dmg: 0, x: t.x, y: t.y + 0.55, z: t.z });
        continue;
      }
      const s = this.cast.save(t, o.save, o.dc), d = gap(t, { x, z }), dx = d > 0.05 ? (t.x - x) / d : 0, dz = d > 0.05 ? (t.z - z) / d : 1;
      // 회피: 민첩으로 피하면 다치지 않고, 맞아도 절반이다
      const dodge = o.save === "dex" && t.sheet.perks.evade > 0;
      if (dice || o.push) this.harm(by, t, s.ok ? (dodge ? 0 : Math.floor(full / 2)) : dodge ? Math.floor(full / 2) : full, type, { ...s, dc: o.dc, dx, dz, push: s.ok ? 0 : (o.push ?? 0) });
      out.push([t, s.ok]);
    }
    // 쓰러져 있던 몸도 터지는 힘에 날아간다
    if (o.push) for (const t of w.ents.values()) {
      const d = gap(t, { x, z });
      if (t.hp <= 0 && (t.mind || t.npc) && !t.lifted && inside(t, 0.15)) this.cast.send(t, d > 0.05 ? (t.x - x) / d : 0, d > 0.05 ? (t.z - z) / d : 1, o.push * (1 - (0.5 * d) / r), true, id);
    }
    for (const t of [...w.things.all.values()]) {
      if (t.state !== "rest" || !inside(t, 0.3, t.id)) continue;
      const d = gap(t, { x, z }) || 1;
      if (type === "불") w.things.ignite(t, id);
      if (dice && type !== "정신" && type !== "독") {
        w.things.hurt(t, full, id, (t.x - x) / d, (t.z - z) / d);
        if (o.push && w.things.all.has(t.id)) w.things.heave(t, (t.x - x) / d, (t.z - z) / d, o.push * 0.8, id);
      }
    }
    if (o.line) for (let k = 0.5; k < r; k += 1) w.ground.touch(type, x + o.line.dx * k, z + o.line.dz * k, o.line.w, id);
    else if (o.cone) for (const k of [0.4, 0.8]) w.ground.touch(type, x + o.cone.dx * r * k, z + o.cone.dz * r * k, r * 0.35, id);
    else if (dice) w.ground.touch(type, x, z, r * 0.8, id);
    return out;
  }

  // ---- 물건과 바닥이 일으키는 일

  /** 던진 통이나 상자에 맞았다. 바로 맞은 상대는 온전히, 부서졌으면(burst) 둘레도 절반을 받는다. */
  crash(id: number, hit: Ent | null, x: number, z: number, y: number, vx: number, vz: number, dice = THROW.dice, burst = true): void {
    const by = this.world.ents.get(id) ?? null;
    if (hit?.npc && by && !this.hostile(by, hit)) this.world.manners.nudge(hit, by, dice[0] * dice[1] >= 12 ? "throw" : "hit");
    const l = Math.hypot(vx, vz) || 1, full = this.dice.roll(...dice) + (dice[1] > 1 ? Math.max(0, by?.sheet.mods.str ?? 0) : 0);
    for (const t of [...this.world.ents.values()]) {
      if ((!burst && t !== hit) || (t.hp <= 0 && !this.world.mercy.helpless(t)) || t.safe || t === by || (t.npc && !this.hostile(by, t)) || this.spared(by, t) || (t !== hit && (gap(t, { x, z }) > THROW.splash || Math.abs(t.y - y) > 1.2 || !this.senses.open({ x, y: this.world.floor(x, z), z }, t)))) continue;
      this.harm(by, t, t === hit ? full : Math.max(1, Math.floor(full / 2)), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: vx / l, dz: vz / l, push: t === hit ? 0.6 : 0.3 });
    }
  }

  /** 미끄러지는 물건이나 떨어지는 물건에 부딪혔다. */
  ram(id: number, t: Ent, dx: number, dz: number, speed: number, mass: number): void {
    if (t.safe || t.mercy > 0) return;
    const by = this.world.ents.get(id);
    if (t.npc && by && !this.hostile(by, t)) {
      t.mercy = MERCY_TICKS;
      this.world.manners.nudge(t, by, "hit");
      if (t.npc) return;
    }
    // 무겁고 빠를수록 아프고, 가벼운 상대일수록 멀리 밀린다
    const force = mass * speed, dmg = this.dice.d(force < 200 ? 4 : force < 450 ? 6 : 8);
    this.harm(this.world.ents.get(id) ?? null, t, dmg, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx, dz, push: Math.min(1.4, (0.35 * force) / (mass + this.weigh(t))) });
    if (!t.mind) t.mercy = MERCY_TICKS;
  }

  /** 밀려나던 몸이 벽이나 물건에 부딪혔다. 물건은 그 힘을 받아 밀린다. */
  smack(e: Ent, dx: number, dz: number, speed: number, thing: Thing | null): void {
    const w = this.world, by = w.ents.get(e.tossed) ?? null, at = { x: e.x + dx * 0.3, y: e.y, z: e.z + dz * 0.3 };
    e.tossed = 0;
    w.events.push({ kind: "smack", tick: w.tick, by: e.id, ...at });
    if (thing) w.things.shoved(thing, dx, dz, speed, this.weigh(e), by?.id ?? e.id);
    if (e.hp <= 0) return;
    if (!this.spared(by, e)) this.harm(by, e, this.dice.roll(speed > 7 ? 2 : 1, thing ? 3 : 4), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx, dz, push: 0 });
    if (e.hp > 0 && e.mind) e.hurt = Math.max(e.hurt, SHOVE.daze);
  }

  /** 밀려나던 몸이 다른 사람과 부딪혔다. 둘 다 다치고, 무게만큼 나누어 밀린다. */
  tumble(e: Ent, q: Ent, dx: number, dz: number): void {
    const w = this.world, by = w.ents.get(e.tossed) ?? null, a = this.weigh(e), b = this.weigh(q), o = { die: 0, bonus: 0, dc: 0, ok: false, dx, dz };
    e.tossed = 0;
    w.events.push({ kind: "smack", tick: w.tick, by: e.id, x: (e.x + q.x) / 2, y: e.y, z: (e.z + q.z) / 2 });
    if (by && q.npc && !this.hostile(by, q)) this.world.manners.nudge(q, by, "hit");
    if (e.hp > 0 && !this.spared(by, e)) this.harm(by, e, this.dice.d(4), "물리", { ...o, push: 0 });
    if (by && this.hostile(by, q)) this.harm(by, q, this.dice.d(4), "물리", { ...o, push: 0 });
    if (q.hp > 0 && !isBig(q.kind)) (q.kx += (dx * 0.3 * a) / (a + b)), (q.kz += (dz * 0.3 * a) / (a + b));
  }

  /** 화염병이 깨졌다. */
  flame(x: number, z: number, r: number, id: number): void {
    this.world.ground.add("fire", x, z, r, SURFACE.burn, id);
    this.blast(id, x, z, r, [1, 6], "불", { save: "dex", dc: 11, rude: 0.9 });
  }

  /** 바닥의 것이 확 타올랐다. */
  flash(x: number, z: number, r: number, dice: [number, number], id: number): void {
    this.blast(id, x, z, r, dice, "불", { save: "dex", dc: 11 });
  }

  /** 기름통이 터졌다. */
  explode(x: number, z: number, id: number): void {
    const w = this.world;
    w.events.push({ kind: "explode", tick: w.tick, by: id, x, y: w.floor(x, z), z, r: 2.4 });
    this.blast(id, x, z, 2.4, [3, 6], "불", { save: "dex", dc: 12, push: 1.7, rude: 0 });
    w.ground.add("fire", x, z, 1.7, SURFACE.burn, id);
  }

  /** 불이나 전기, 독 위에 서 있다. */
  scald(e: Ent, kind: "fire" | "ember" | "shock" | "poison", id: number): void {
    e.sting = this.world.tick + SURFACE.every;
    const [dice, type] = ({ fire: [SURFACE.fire, "불"], ember: [SURFACE.fire, "불"], shock: [SURFACE.shock, "번개"], poison: [SURFACE.poison, "독"] } as const)[kind];
    this.harm(this.world.ents.get(id) ?? null, e, this.dice.roll(...dice), type, { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 0, push: 0 });
    if (kind === "shock" && e.hp > 0) this.cast.put(this.world.ents.get(id) ?? e, e, "daze", 24);
  }

  /** 기름이나 얼음 위에서 뛰었다. */
  slip(e: Ent): void {
    e.slipAt = this.world.tick + 45;
    const s = this.cast.save(e, "dex", SURFACE.slip);
    if (s.ok) return;
    this.cast.topple(e);
    this.world.events.push({ kind: "slip", tick: this.world.tick, by: e.id, die: s.die, bonus: s.bonus, dc: SURFACE.slip, x: e.x, y: e.y + 0.55, z: e.z });
  }

  /** 늑대에게 제대로 물렸다. 근력 내성을 못 넘으면 넘어진다. */
  private trip(t: Ent): void {
    const s = this.cast.save(t, "str", TRIP.dc);
    if (s.ok) return;
    // 넘어진 채로 잇달아 물려 죽지는 않게 한다
    this.cast.topple(t);
    this.world.events.push({ kind: "trip", tick: this.world.tick, by: t.id, die: s.die, bonus: s.bonus, dc: TRIP.dc, x: t.x, y: t.y + 0.55, z: t.z });
  }

  private fell(t: Ent, by: Ent | null = null, out = false): void {
    // 기절해 누워 있던 몸이면 지닌 것도 자세도 그대로다
    const lay = t.mind?.lot === "out";
    // 어둠의 축복: 쓰러뜨린 힘이 보호막이 된다
    if (by && by !== t && by.hp > 0 && by.sheet.perks.reap) this.cast.shell(by, by, by.level + Math.max(1, by.sheet.mods.cha));
    if (!lay && (t.kind === "boss" || t.kind === "king")) {
      // 우두머리를 잃은 졸개들은 잠시 얼어붙는다
      const rest = t.mind!.group.foes.filter((q) => q !== t && q.hp > 0);
      for (const q of rest) (q.swing = null), (q.aim = null), (q.fly = 0), (q.rushing = 0), (q.stunned = true), (q.mind!.delay = ROUT_TICKS + this.dice.d(20));
      if (rest.length) for (const id of t.mind!.group.with) this.world.events.push({ kind: "rout", tick: this.world.tick, by: id });
    }
    if (t.bot || this.players().some((q) => q.bot && q.hp > 0 && !t.mind)) this.world.party.bark("down", true);
    // 저항하지 못하는 자를 끝냈으면, 일부러 뽑아 든 무기도 더 칠 데가 없는 한 넣는다
    if (!out && t.mind?.lot && by && !by.mind && !this.inFight(by)) by.bare = false;
    // 무릎 꿇은 자를 베었거나, 기절한 자의 숨을 끊었다
    if (!out && t.mind && (t.mind.lot || t.mind.betrayed) && by && !by.mind) this.world.bonds.captive("reap", by);
    if (t.mind && !out) {
      t.mind.lot = "";
      if (t.who) this.world.party.flags.delete(`${t.who}_spared`);
    }
    if (out) this.world.mercy.floored(t);
    if (t.who && t.mind && !out) {
      this.world.party.flags.add(`${t.who}_dead`);
      if (by) this.world.bonds.deal("slay", t, by);
    }
    if (t.mind && !lay) t.spoils = t.mind.picked ? null : t.hero ? { gold: 8 + this.dice.d(12), potions: Math.min(2, t.potions), flasks: 0, items: [t.gear?.weapon, t.gear?.armor, t.gear?.charm].filter((i): i is ItemId => !!i && t.level > 0) } : rollLoot(t.kind, t.carry, this.dice);
    this.rouse(t);
    this.cast.drop(t);
    t.buffs.clear();
    t.task = null;
    t.surging = t.rushing = t.fly = t.parried = 0;
    t.aim = null;
    t.prone = 0;
    t.swing = null;
    t.hurt = 0;
    t.roll = 0;
    if (!lay) t.downFor = 0;
    t.stunned = false;
    t.wary = 0;
    t.saves = [0, 0];
    t.die = 0;
    this.world.works.mine.fallen(t, by);
  }

  /** 높은 데서 떨어졌다. 10피트마다 1d6. */
  landed(e: Ent, drop: number): void {
    // 물이 깊을수록 떨어지는 힘을 받아 준다
    drop -= Math.max(0, this.world.wet(e)) * 3;
    const n = Math.floor(drop / FALL_UNIT), sent = this.world.ents.get(e.tossed) ?? null;
    if (n >= 1 && e.hp <= 0 && this.world.mercy.helpless(e)) return this.slay(e, sent);
    if (n < 1 || e.hp <= 0 || (e.buffs.has("stride") && !e.tossed)) return;
    // 밀려 떨어진 사람은 민 사람을 용서하지 않는다
    const by = e.npc && this.world.tick - e.soreAt < 90 ? this.world.ents.get(e.soreBy) : null;
    if (by) this.provoke(e, by);
    const dmg = this.wound(e, this.dice.roll(n, 6), "물리");
    this.world.events.push({ kind: "fallDamage", tick: this.world.tick, by: e.id, dmg, x: e.x, y: e.y + 0.55, z: e.z });
    if (e.npc) e.hp = Math.max(1, e.hp);
    if (e.hp <= 0) this.fell(e, sent);
    else if (sent && this.world.mercy.helpless(e)) this.world.mercy.struck(e, sent);
  }

  // ---- 화살

  private shoot(e: Ent, s: Swing): void {
    const look = e.sheet.shot?.look ?? "arrow";
    this.launch(e, s.dx, s.dz, look, ARROW_SPEED, e.mind ? this.targetOf(e) : null, s.n, null);
  }

  /** 주문이나 던진 단검을 날린다. */
  bolt(e: Ent, dx: number, dz: number, b: Bolt): void {
    this.launch(e, dx, dz, b.look, b.speed, null, 0, b);
  }

  /** 겨눈 쪽의 적 하나. 사람이 쏠 때 높낮이를 맞추고, 빗나가지 않는 주문이 따라갈 상대를 고른다. */
  private ahead(e: Ent, dx: number, dz: number, half: number): Ent | null {
    let best: Ent | null = null, score = 1e9;
    for (const t of this.world.ents.values()) {
      const low = this.world.mercy.helpless(t);
      if (!this.hostile(e, t) || (t.hp <= 0 && !low) || (low && !this.meant(e, t)) || (t.mind && !e.mind && !t.seenBy.includes(e.id))) continue;
      const d = gap(e, t), a = d > 0.05 ? Math.acos(Math.max(-1, Math.min(1, ((t.x - e.x) * dx + (t.z - e.z) * dz) / d))) : 0;
      if (d > 11 || a > half || d + a * 8 > score) continue;
      (score = d + a * 8), (best = t);
    }
    return best;
  }

  private launch(e: Ent, dx: number, dz: number, look: ShotLook, speed: number, aim: Ent | null, blow: number, bolt: Bolt | null, echo = false): void {
    const t = aim ?? (e.mind && !e.hero ? null : this.ahead(e, dx, dz, bolt?.sure ? 0.9 : 0.2)), y = e.y + 0.55, v = speed * DT;
    const ax = (e.input.ax ?? e.x + dx * 6) - e.x, az = (e.input.az ?? e.z + dz * 6) - e.z, far = Math.max(1, Math.min(9, Math.hypot(ax, az)));
    // 터지는 주문은 상대가 없으면 가리킨 바닥에 꽂힌다
    const rise = !t && bolt?.burst ? ((this.world.floor(e.x + dx * far, e.z + dz * far) - 0.05 - y) / Math.max(0.6, far - 0.4)) * v : t ? ((t.y + 0.5 - y) / Math.max(1, gap(e, t))) * v : e.mind ? 0 : (Math.max(-0.25, Math.min(0.25, (this.world.floor(e.x + dx * far, e.z + dz * far) + 0.4 - y) / far))) * v;
    this.world.events.push({ kind: "loose", tick: this.world.tick, by: e.id, x: e.x, y, z: e.z });
    this.shots.push({ id: this.nextShot++, by: e.id, x: e.x + dx * 0.4, y, z: e.z + dz * 0.4, dx: dx * v, dy: rise, dz: dz * v, blow, stuck: false, left: Math.round(660 / speed), foe: !!e.mind, bolt, to: bolt?.sure && t ? t.id : 0, mark: t && this.world.mercy.helpless(t) ? t.id : 0, look, echo });
  }

  private flyShots(): void {
    const w = this.world;
    for (const s of [...this.shots]) {
      s.left--;
      if (s.stuck) {
        // 박혀 있던 물건이 움직이거나 부서지면 화살도 부러져 떨어진다
        if (s.pin && w.things.all.get(s.pin)?.state !== "rest") s.left = 0;
        continue;
      }
      const chase = s.to ? w.ents.get(s.to) : null;
      if (chase && (chase.hp > 0 || s.mark === chase.id)) {
        const d = Math.hypot(chase.x - s.x, chase.y + 0.5 - s.y, chase.z - s.z) || 1, v = Math.hypot(s.dx, s.dy, s.dz), k = 0.25;
        s.dx += (((chase.x - s.x) / d) * v - s.dx) * k;
        s.dy += (((chase.y + 0.5 - s.y) / d) * v - s.dy) * k;
        s.dz += (((chase.z - s.z) / d) * v - s.dz) * k;
      }
      const by = w.ents.get(s.by), l = Math.hypot(s.dx, s.dz) || 1, type = s.bolt?.type ?? by?.sheet.type ?? "물리";
      for (let i = 0; i < 2 && !s.stuck && s.left > 0; i++) {
        s.x += s.dx / 2;
        s.y += s.dy / 2;
        s.z += s.dz / 2;
        for (const t of w.ents.values()) {
          // 한 대상을 노리는 것은 제 편을 지나친다
          if ((by || t.npc ? !this.hostile(by ?? null, t) : !t.mind === !s.foe) || (t.hp <= 0 || w.mercy.helpless(t) ? t.id !== s.mark || t.lifted : false) || Math.hypot(t.x - s.x, t.z - s.z) > 0.32 || s.y < t.y - 0.1 || s.y > t.y + 1.05) continue;
          // 구르는 사람은 빗나가고 화살은 계속 날아간다
          if (t.safe) continue;
          s.left = 0;
          if (!by) break;
          if (s.bolt) this.pierce(by, t, s.dx / l, s.dz / l, s.bolt);
          else this.strike(by, t, s.dx / l, s.dz / l, s.blow, true, s.echo);
          this.scatter(s, type);
          break;
        }
        if (s.left <= 0) break;
        const block = w.blocks(s.x, s.z)?.find((b) => !b.shape.soft && topAt(b, s.x, s.z) > s.y), river = w.map.waterLevel !== null && s.y <= w.map.waterLevel;
        if (!block && s.y > heightAt(w.map, s.x, s.z) && !inRock(w.map, s.x, s.z) && !(river && type !== "물리")) continue;
        const thing = block?.thing && w.things.all.get(block.thing);
        if (thing) {
          if (type === "불") w.things.ignite(thing, s.by);
          w.things.hurt(thing, by ? this.dice.roll(...(s.bolt?.dice ?? by.sheet.dice)) : 2, s.by, s.dx / l, s.dz / l);
        }
        w.events.push({ kind: "thunk", tick: w.tick, by: s.by, x: s.x, y: s.y, z: s.z });
        // 벽 속이 아니라 벽 앞에서 터진다
        this.scatter({ ...s, x: s.x - s.dx * 0.75, z: s.z - s.dz * 0.75 }, type);
        // 화살과 단검은 박히고, 마법은 흩어진다
        if (s.look === "arrow" || s.look === "knife" || s.look === "thorn") (s.stuck = !thing || w.things.all.get(thing.id)?.state === "rest"), (s.left = s.stuck ? ARROW_STAY : 0), (s.pin = thing ? thing.id : 0);
        else s.left = 0;
      }
    }
    this.shots = this.shots.filter((s) => s.left > 0);
  }

  /** 주문이 몸에 닿았다. */
  private pierce(by: Ent, t: Ent, dx: number, dz: number, b: Bolt): void {
    if (b.sure) this.harm(by, t, this.dice.roll(...b.dice) + b.mod, b.type, { die: 0, bonus: 0, dc: 0, ok: false, dx, dz, push: 0.2 });
    else this.deal(by, t, dx, dz, { blow: 0, arrow: true, hit: b.hit, dice: b.dice, mod: b.mod, type: b.type, push: b.push, melee: false });
    if (b.buff && t.hp > 0) this.cast.put(by, t, b.buff[0], b.buff[1], b.id === "ensnare" ? b.id : null);
  }

  /** 닿은 자리에서 터지거나, 바닥을 건드린다. */
  private scatter(s: Shot, type: DmgType): void {
    const b = s.bolt?.burst;
    if (b) {
      this.world.events.push({ kind: "burst", tick: this.world.tick, by: s.by, look: s.look, r: b.r, x: s.x, y: s.y, z: s.z });
      this.blast(s.by, s.x, s.z, b.r, b.dice, b.type, { save: b.save, dc: s.bolt!.dc, plus: b.plus, sculpt: b.sculpt });
    }
    if (type !== "물리") this.world.ground.touch(type, s.x, s.z, 0.35, s.by);
  }

  shotStates(): ShotState[] {
    return this.shots.map((s) => ({ id: s.id, x: s.x, y: s.y, z: s.z, dx: s.dx, dy: s.dy, dz: s.dz, stuck: s.stuck, look: s.look }));
  }

  // ---- 적

  private targetOf(e: Ent): Ent | null {
    return this.brutes.targetOf(e);
  }

  /** 플레이어에게 보이는 적을 가린다. 적과 같은 계산이다: 거리, 각도, 그 사이를 가리는 것. */
  private look(): void {
    const tick = this.world.tick, eye = STATS.player.sight, w1 = this.players().some((p) => p.bot);
    for (const g of this.groups) {
      // 덤비지 않기로 한 무리는 숨지 않고, 고개를 돌려도 곁에 있는 줄 안다
      const open = this.truce(g);
      for (const e of g.foes) {
        const m = e.mind!;
        if (open) m.hidden = 0;
        for (const p of this.players()) {
          // 한 번에 다 재지 않고 적마다 번갈아 잰다
          if ((tick + e.id) % 3 === 0) {
            const d = gap(p, e);
            if (m.hidden) {
              // 숨은 적: 보고 있는 쪽이면 이따금 지각을 굴린다. 코앞이면 바로 보인다.
              if (p.hp <= 0 || d > SEARCH.range || !this.senses.inCone(p, e) || !this.sees(p, e)) continue;
              if (d < SEARCH.close) this.reveal(e, p);
              else if (tick >= m.search) {
                m.search = tick + ROUND_TICKS;
                const die = p.hero ? floorOf(p, "지각", this.d20(p)) : this.dice.d(20);
                if (die + p.sheet.seek >= m.hidden) this.reveal(e, p, die);
              }
              continue;
            }
            // 동료는 일행이 보거나 들은 적만 쫓는다
            if (g.state === "fight" && p.hp > 0 && this.senses.aware(p, e)) m.eyed = { x: e.x, y: e.y, z: e.z, tick };
            // 맞붙어 싸우는 상대는 등 뒤에 있거나 가려져도 어디 있는지 안다
            const known = g.state === "fight" && g.with.has(p.id);
            if (d < eye.range * (known || !this.world.works.ash.caught(p) ? 1 : GALE.sight) + (known ? 4 : 0) && (known || ((open || d < eye.near || this.senses.inCone(p, e)) && this.sees(p, e)))) m.spotted.set(p.id, tick);
          }
        }
        let by = [...m.spotted].filter(([, t]) => tick - t <= REMEMBER_TICKS).map(([id]) => id);
        // 함께 다니는 사람끼리는 본 것을 나눈다
        if (by.length && w1) by = [...new Set(by.flatMap((id) => this.world.party.linked(id)))].sort((a, b) => a - b);
        // 이미 보낸 스냅샷을 건드리지 않게 바뀔 때만 새로 만든다
        if (by.length !== e.seenBy.length || by.some((id, i) => id !== e.seenBy[i])) e.seenBy = by;
      }
    }
  }

  /** 숨어 있던 적이 드러난다. die는 찾아낸 주사위, 굴리지 않았으면 0. */
  reveal(e: Ent, p: Ent | null, die = 0): void {
    const m = e.mind!, dc = m.hidden;
    m.hidden = 0;
    if (!p) return;
    m.spotted.set(p.id, this.world.tick);
    this.world.events.push({ kind: "spot", tick: this.world.tick, by: p.id, die, bonus: p.sheet.seek, dc, x: e.x, y: e.y, z: e.z });
  }

  /** 숨어 다니는 플레이어가 이 무리의 눈을 속였는가. 무리마다 한 번 굴리고, 한동안 그 결과를 쓴다. */
  veiled(g: Group, who: Ent): boolean {
    return this.hush(who, g.veil, () => Math.max(...g.foes.filter((e) => e.hp > 0).map((e) => (e.hero ? 10 + e.sheet.seek : WITS[e.kind]))) + ((g.edge ?? 0) > this.world.tick ? TRACE.wits : 0));
  }

  /** 숨죽여 다니는 사람이 눈을 속였는가. 결과는 veil에 적어 두고 한동안 쓴다. */
  hush(who: Ent, veil: Veil, wits: () => number): boolean {
    // 동료는 따로 굴리지 않고 이끄는 사람을 따른다
    const p = this.world.party.lead(who), old = veil.get(p.id), tick = this.world.tick;
    if (old && tick - old.tick < SNEAK.again) return old.ok;
    const die = p.hero ? floorOf(p, "은신", this.d20(p)) : this.d20(p), bonus = p.sheet.stealth, dc = wits(), ok = die + bonus >= dc;
    veil.set(p.id, { ok, tick });
    this.world.events.push({ kind: "stealth", tick, by: p.id, die, bonus, dc, ok, x: p.x, y: p.y, z: p.z });
    return ok;
  }

  /** a의 자리에서 b가 보이는가. 땅과 물건이 가린다. 방향은 따지지 않는다. */
  sees(a: Spot, b: Spot): boolean {
    return this.senses.clear(a, b);
  }

  /** a의 손이나 살리는 주문이 b에게 닿는가. 벽 너머로는 닿지 않고, 창 너머라도 눈에 보이면 닿는다. */
  touches(a: Ent, b: Ent): boolean {
    return a === b || this.senses.open(a, b, 0, 1) || this.senses.clear(a, b);
  }

  /** 무리 g가 아는 p의 자리. live면 지금 보거나 듣고 있다. 놓쳤으면 마지막으로 알던 자리다. */
  trace(g: Group, p: Ent): Spot & { id: number; live: boolean } {
    let k = g.known.get(p.id);
    if (!k) g.known.set(p.id, (k = { x: p.x, y: p.y, z: p.z, tick: this.world.tick }));
    const live = this.world.tick - k.tick <= KEEN, at = live ? p : k;
    return { id: p.id, x: at.x, y: at.y, z: at.z, live };
  }

  /** 싸움터의 소리나 북소리가 r칸까지 퍼진다. 들은 무리는 그 자리를 보러 온다. */
  alarm(at: Spot, r: number, from: Group | null = null): void {
    // 파도의 울림이 다른 소리를 덮는다
    if (this.world.works.mine.loud) return;
    for (const g of this.groups) {
      if (g === from || g.state !== "calm" || this.truce(g) || !g.foes.some((e) => e.hp > 0 && !e.hero && !isMute(e.kind) && gap(e, at) < r)) continue;
      this.summon(g, at);
    }
  }

  /** 싸움이 시작된다. 우선권 주사위를 굴린다. */
  engage(g: Group, p: Ent, surprise: boolean): void {
    if (g.held || !g.foes.length) return;
    g.hush = 0;
    this.break(g);
    // 이 무리와 한패인 인물도 나선다
    if (g.band) for (const e of [...this.world.ents.values()]) if (e.npc && !e.away && PEOPLE[e.npc].band === g.band) this.against(e, g);
    // 자다가 맞닥뜨리면 기습이다
    if (g.foes.some((e) => e.mind!.doze && e.hp > 0)) (surprise = true), this.world.works.rouse(g.band!), this.world.works.mine.rouse(g), this.world.night.rouse(g);
    const you = this.d20(p) + p.sheet.mods.dex + p.sheet.perks.init, foe = this.dice.d(20) + (g.foes[0].hero ? g.foes[0].sheet.mods.dex : STATS[g.foes[0].kind].dex), ambush = !surprise && g.foes.some((e) => e.hp > 0 && e.mind!.hidden > 0), first = surprise || (!ambush && you >= foe);
    g.state = "fight";
    g.lost = 0;
    this.brace(g, p);
    this.world.works.heath.muster(g, p, HEAR.fight * 1.5);
    if (g.call >= 0) g.call = this.world.tick + CALL.after * (surprise ? 2 : 1);
    g.with.add(p.id);
    if (!surprise && !p.mind) this.brutes.know(g);
    this.rouse(p);
    const lead = this.world.party.lead(p);
    if (this.players().some((q) => q.bot)) this.world.party.bark(g.foes.some((e) => isBig(e.kind) && e.hp > 0) ? "boss" : "fight", true);
    for (const e of g.foes) {
      if (e.hp <= 0) continue;
      e.wary = 1;
      e.mind!.delay = (surprise ? SURPRISE_TICKS : first ? SLOW_START_TICKS : 4) + this.dice.d(12);
      e.mind!.wait = this.dice.d(20);
      e.stunned = surprise;
    }
    // 눈을 뜬 채 맞닥뜨린 늑대 하나가 울부짖는다
    const wolf = surprise ? undefined : g.foes.find((e) => STATS[e.kind].blows.some((b) => b.cry === "howl") && e.hp > 0 && !e.swing);
    if (wolf) this.strikeAt(wolf, p.x - wolf.x, p.z - wolf.z, STATS[wolf.kind].blows.findIndex((b) => b.cry === "howl"));
    this.world.events.push({ kind: "initiative", tick: this.world.tick, by: lead.id, you, foe, surprise, first, ambush });
  }

  /** 저마다 조종하는 사람이 셋을 넘으면 그만큼 버틴다. 동료는 세지 않는다. 레벨과 때리는 힘은 그대로다. */
  private brace(g: Group, p: Ent): void {
    const heads = this.world.party.all().filter((q) => !q.who && q.hp > 0 && gap(q, p) < HOST.near).length, k = 1 + HOST.more * Math.max(0, heads - 2);
    for (const e of g.foes) {
      if (e.hp <= 0 || e.stout === k) continue;
      const most = Math.round((e.maxHp * k) / e.stout);
      e.hp = Math.min(most, Math.max(1, Math.round((e.hp * k) / e.stout)));
      e.maxHp = most;
      e.stout = k;
    }
  }

  private finish(g: Group, won: boolean): void {
    // 경험치는 나누지 않고 일행 모두가 똑같이 받는다. 따로 다니던 사람도 뒤처지지 않는다
    const party = this.world.party, heads = new Set([...g.with].map((id) => this.world.ents.get(id)).filter((p): p is Ent => !!p && !p.mind).map((p) => party.lead(p).id));
    const ps = this.players().filter((p) => heads.has(party.lead(p).id));
    // 함께 나선 마을 사람들이 쓰러진 것은 이긴 것이 아니다
    if (won && !heads.size && (this.world.works.friends(g.band) || this.world.works.mine.dying(g.band))) return void ((g.state = "calm"), g.with.clear(), g.known.clear());
    const xp = won ? g.foes.reduce((n, e) => n + (e.mind!.paid ? 0 : e.hero ? heroXp(e.level) : foeXp(e.kind, e.level)), 0) : 0;
    g.state = won ? "calm" : "back";
    // 다른 패와 싸우다 멀리 나온 무리는 그 자리에 머문다
    if ([...g.with].some((id) => this.world.ents.get(id)?.mind)) for (const e of g.foes) if (gap(e, { x: e.mind!.homeX, z: e.mind!.homeZ }) > 14) (e.mind!.homeX = e.x), (e.mind!.homeZ = e.z), (e.mind!.homeYaw = e.yaw);
    g.with.clear();
    g.known.clear();
    g.call = 0;
    for (const e of g.foes) (e.wary = 0), (e.stunned = false), (e.eyes = false), Object.assign(e.mind!, { fear: 0, feared: false, begged: false, spot: null, foe: 0, eyed: null, pry: null, hint: null });
    g.parleyed = false;
    if (won) {
      this.world.works.mine.laid(g);
      party.flags.add("won");
      if (g.band) party.flags.add(`beat_${g.band}`);
      if (g.foes.some((e) => e.kind === "boss" && !e.who)) party.flags.add("won_boss");
      if (ps.length) party.bark("win");
      // 간신히 이긴 싸움이면 숨을 돌리고 나서 한마디 더 한다
      const p = ps.find((q) => !q.bot);
      if (p && ps.some((q) => q.hp < q.maxHp * 0.35)) this.world.chat.aside(p, "rough");
    }
    for (const p of ps) {
      p.surgeReady = true;
      p.surging = 0;
      p.drawn = false;
      p.sheathe = 24;
      this.world.events.push({ kind: "end", tick: this.world.tick, by: p.id, won, xp });
    }
    this.award(xp);
  }

  private thinkGroup(g: Group): void {
    const alive = g.foes.filter((e) => e.hp > 0), w = this.world;
    for (const e of g.foes) e.input = { mx: 0, mz: 0, run: false };
    if (g.held) return w.mercy.think(g);
    if (g.state !== "fight") {
      if (!alive.length || w.mercy.heeds(g)) return;
      for (const e of alive) if (!e.asleep) this.brutes.watch(g, e);
      return;
    }
    if (!alive.length) return this.finish(g, true);

    // 가까이 온 일행은 싸움에 든다
    const calm = this.truce(g) || !!g.duel, torn = w.works.torn ? this.prey(g).filter((e) => e.mind) : [], ps = [...(calm ? this.players().filter((p) => p.id === g.duel) : this.players().filter((p) => p.hp > 0)), ...torn];
    for (const p of torn) if (!g.with.has(p.id) && alive.some((e) => gap(e, p) < JOIN && this.sees(e, p))) this.clash(g, p.mind!.group);
    for (const p of ps) if (!p.mind && !g.with.has(p.id) && !p.sneak && (alive.some((e) => gap(e, p) < JOIN && this.sees(e, p)) || (p.bot && !p.bot.stay && g.with.has(p.bot.leader) && gap(p, this.world.party.lead(p)) < ALLY.lost))) g.with.add(p.id);
    const inIt = ps.filter((p) => g.with.has(p.id));
    if (!inIt.length) return this.finish(g, false);
    // 따돌렸는지: 아무도 가까이서 보지도 듣지도 못한 채로 시간이 흐르면 포기한다
    if (w.tick % 5 === 0) {
      // 사이가 트였다고 다 보이는 것은 아니다. 어둡거나 등 뒤면 놓친 것이다
      const fresh = (p: Ent) => w.tick - (g.known.get(p.id)?.tick ?? w.tick) < CHASE / 4;
      const held = inIt.some((p) => p.mind && fresh(p) && alive.some((e) => gap(e, p) < APART_FAR)) || alive.some((e) => inIt.some((p) => gap(e, p) < LOSE && (this.senses.aware(e, p) || (gap(e, p) < 3 && this.sees(e, p))))) && alive.some((e) => Math.hypot(e.x - e.mind!.homeX, e.z - e.mind!.homeZ) < LEASH);
      // 마지막으로 안 자리로 달려가는 동안에는 포기하지 않는다. 가서 둘러본 뒤에 센다
      const chase = !held && [...g.known.values()].some((k) => w.tick - k.tick < CHASE && alive.some((e) => e.speed > 0.8 && gap(e, k) > 1.4 && Math.hypot(e.x - e.mind!.homeX, e.z - e.mind!.homeZ) < LEASH));
      g.lost = held ? 0 : chase ? g.lost : g.lost + 5;
      if (g.lost > LOSE_TICKS) return this.finish(g, false);
    }
    // 보거나 들은 것만 안다. 한 사람이 알아채면 무리가 함께 안다
    if (w.tick % 4 === 0) for (const p of inIt) if (alive.some((e) => !e.stunned && this.senses.aware(e, p))) g.known.set(p.id, { x: p.x, y: p.y, z: p.z, tick: w.tick });
    if (g.call > 0 && w.tick >= g.call) {
      const e = alive.find((q) => !q.hero && !isMute(q.kind) && q.hurt <= 0 && !q.stunned && q.prone <= 0 && !q.lifted);
      g.call = 0;
      if (e) this.brutes.call(e, g);
    }
    for (const e of alive) {
      const m = e.mind!;
      if (!m.wits || m.delay > 0) this.brutes.battle(g, e, alive);
      else if (!e.lifted && !w.mercy.begs(g, e, alive.filter((q) => q.mind!.group === g)) && !(m.fear > 0 && this.brutes.cower(g, e))) this.allies.duel(e, m.wits, g), this.think1(e);
    }
  }

  // ---- 틱의 뒷부분

  settle(): void {
    this.flyShots();
    this.gather();
    this.look();
    this.spread();
    for (const p of this.players()) {
      if (p.hp <= 0) this.dying(p);
      this.breathe(p);
      this.doze(p);
      if (p.sheathe > 0) p.sheathe--;
      // 싸움이 벌어지지 않았으면 "싸움 끝"도 오지 않는다. 클릭으로 뽑은 무기는 손을 멈추면 넣는다. 일부러 뽑아 든 것은 다시 누를 때까지 들고 있다
      p.slack = p.drawn && !p.bare && !this.inFight(p) && !p.swing && !p.task && !p.input.attack ? p.slack + 1 : 0;
      if (p.slack > SLACK_TICKS) p.drawn = false;
      p.mode = p.hp > 0 && (this.inFight(p) || p.drawn || p.sheathe > 0) ? "combat" : "adventure";
    }
    // 싸움이 끝났는데 누가 서 있으면, 쓰러졌던 일행도 숨을 돌린다
    const ps = this.players();
    if (ps.length > 1 && ps.some((p) => p.hp > 0) && !ps.some((p) => p.hp > 0 && this.inFight(p))) for (const p of ps) if (p.hp <= 0 && p.downFor > 45 && !p.lifted) this.raise(null, p.id);
    for (const g of this.groups) for (const e of g.foes) if (e.hero && !e.asleep) this.breathe(e);
    for (const g of this.groups) for (const e of g.foes) e.mode = g.state === "fight" ? "combat" : "adventure";
  }

  /** 캐릭터끼리 겹치지 않게 벌린다. 구르거나 뛰어넘는 중이면 지나친다. */
  private spread(): void {
    const es = [...this.world.ents.values()].filter((e) => e.hp > 0 && !e.lifted && !e.aboard && e.roll <= 0 && e.grounded && e.fly <= 0);
    for (let i = 0; i < es.length; i++)
      for (let j = i + 1; j < es.length; j++) {
        const a = es[i], b = es[j], d = gap(a, b);
        if (d >= APART || Math.abs(a.y - b.y) > 0.7) continue;
        // 가벼운 쪽이 더 비킨다. 따르는 동료는 이끄는 사람에게 길을 내준다
        const wa = a.bot && !b.bot ? 1 : this.weigh(a), wb = b.bot && !a.bot ? 1 : this.weigh(b), k = Math.min(0.12, APART - d), nx = d > 1e-3 ? (a.x - b.x) / d : 1, nz = d > 1e-3 ? (a.z - b.z) / d : 0;
        for (const [e, s] of [[a, (k * wb) / (wa + wb)], [b, (-k * wa) / (wa + wb)]] as const) if (!e.npc && this.world.free(e, e.x + nx * s, e.z + nz * s)) (e.x += nx * s), (e.z += nz * s);
      }
  }

  /** 쓰러진 플레이어의 죽음 내성: 한 라운드에 한 번. 성공 셋이면 숨을 돌려 일어난다. */
  private dying(p: Ent): void {
    if (p.saves[1] >= 3 || p.downFor < ROUND_TICKS) return;
    const at = p.downFor % ROUND_TICKS;
    if (at === 0) p.die = this.d20(p);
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
