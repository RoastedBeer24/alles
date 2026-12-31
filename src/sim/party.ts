// 일행: 함께 쓰는 짐, 지시, 이야기에서 있었던 일. 조종하지 않는 동료의 머리는 ally.ts에 있다.

import { mix, type Pantry } from "./food";
import { BARKS } from "../story/cast";
import type { Pal } from "../story/types";
import type { Spot } from "./fight";
import { type Gear, type ItemId, ITEMS } from "./items";
import type { SavedHero } from "./save";
import { TALK } from "./rules";
import type { LogRow } from "./types";
import type { Ent, World } from "./world";

/** 동료에게 내리는 지시. free 알아서, focus 가리킨 적부터, guard 내 곁에서, hold 제자리에서. */
export type Order = "free" | "focus" | "guard" | "hold";

/** 조종하지 않는 동료의 상태. */
export interface Bot {
  leader: number;
  /** 다음 공격, 다음 기술까지 남은 틱. */
  rest: number;
  think: number;
  side: number;
  /** 노리는 적과, 바꾸지 않고 노리는 마지막 틱. */
  foe: number;
  foeTil: number;
  /** 가려는 자리 (쏠 자리나 숨을 자리)와, 다시 고를 수 있는 틱. */
  spot: Spot | null;
  spotTil: number;
  /** 상대의 뒤로 돌아 들어가느라 쓴 틱. 길어지면 곧장 붙는다. */
  loop: number;
  /** 따라 걷는 중이다. */
  going: boolean;
  /** 따라 걷는 빠르기. 앞사람과의 거리와 앞사람의 걸음에 맞춰 천천히 바뀐다. */
  pace: number;
  /** 서 있는 자리가 누구와 겹친 틱. */
  crowd: number;
  /** 제자리를 지키라는 지시를 받은 자리. */
  stay: { x: number; z: number } | null;
}
export const newBot = (leader: number): Bot => ({ leader, rest: 0, think: 30, side: 1, foe: 0, foeTil: 0, spot: null, spotTil: 0, loop: 0, going: false, pace: 0, crowd: 0, stay: null });

export interface Purse {
  gold: number;
  potions: number;
  flasks: number;
  /** 먹을 것. */
  food: Pantry;
  bag: ItemId[];
}
const SHARED = ["gold", "potions", "flasks", "food", "bag"] as const;

export type BarkTopic = keyof (typeof BARKS)["surina"];

export class Party {
  readonly purse: Purse = { gold: 0, potions: 0, flasks: 0, food: {}, bag: [] };
  /** 야영지에서 보낸 밤의 수. */
  nights = 0;
  order: Order = "free";
  /** 집중해서 노리는 적. */
  mark = 0;
  /** 주문 슬롯을 아껴 쓴다. */
  thrift = true;
  /** 비스트라가 이번 휴식 동안 아직 동전을 던지지 않았다. */
  luck = true;
  /** 이야기에서 있었던 일. */
  readonly flags = new Set<string>();
  /** 이미 고른 선택지. */
  readonly done = new Set<string>();
  /** 지난 대화. 오래된 것부터 잊는다. */
  log: LogRow[] = [];
  private lines = 0;
  /** 자리를 비운 손님의 캐릭터. 열쇠는 손님의 캐릭터마다 다르다. */
  readonly away = new Map<string, SavedHero>();
  /** 광역 주문과 폭발이 일행도 다치게 한다. */
  friendly = true;
  private quiet = 0;
  /** 자리를 내준 동료가 있는데 빈자리가 난 채로 흐른 틱 (guests.ts). */
  vacant = 0;

  constructor(private world: World) {}

  /** 지난 대화에 한 줄을 적는다. */
  note(say: string, by: string, seat?: string): void {
    this.log = [...this.log.slice(1 - TALK.log), { id: ++this.lines, say, by, ...(seat === undefined ? {} : { seat }) }];
  }

  /** e의 짐을 함께 쓰는 짐으로 잇는다. 이미 지닌 것은 보탠다. */
  share(e: Ent): void {
    const p = this.purse;
    p.gold += e.gold;
    p.potions += e.potions;
    p.flasks += e.flasks;
    p.food = mix(p.food, e.food);
    p.bag = [...p.bag, ...e.bag];
    for (const k of SHARED) Object.defineProperty(e, k, { get: () => p[k], set: (v) => ((p as unknown as Record<string, unknown>)[k] = v), enumerable: true, configurable: true });
  }

  /** 일행에서 빠진다. 함께 쓰던 짐은 두고 간다. */
  part(e: Ent): void {
    if (!e.bot || !e.who) return;
    for (const k of SHARED) Object.defineProperty(e, k, { value: k === "bag" ? [] : k === "food" ? {} : 0, writable: true, enumerable: true, configurable: true });
    e.potions = 1;
    e.bot = null;
    e.npc = e.who;
    e.input = { mx: 0, mz: 0, run: false };
    e.sneak = false;
    e.resting = 0;
    this.flags.delete(`${e.who}_in`);
  }

  /** 떠날 때 차고 간 것이 본래의 것과 다르면 적어 둔다. 다시 만났을 때 팔아 버린 제 장비가 되살아나지 않는다. */
  wear(e: Ent, own: Gear): void {
    for (const k of Object.keys(own) as (keyof Gear)[]) {
      const head = `${e.who}.${k}=`;
      for (const d of [...this.done]) if (d.startsWith(head)) this.done.delete(d);
      if (e.gear![k] && e.gear![k] !== own[k]) this.done.add(head + e.gear![k]);
    }
  }
  /** 헤어질 때 차고 있던 장비. */
  worn(who: string, own: Gear): Gear {
    const out = { ...own };
    for (const k of Object.keys(own) as (keyof Gear)[]) {
      const head = `${who}.${k}=`, item = [...this.done].find((d) => d.startsWith(head))?.slice(head.length);
      if (item && Object.hasOwn(ITEMS, item)) out[k] = item as ItemId;
    }
    return out;
  }

  /** 일행 모두 (쓰러진 사람도). */
  all(): Ent[] {
    return [...this.world.ents.values()].filter((e) => !e.mind && !e.npc);
  }

  /** e를 이끄는 사람. 조종하는 캐릭터면 자신이다. */
  lead(e: Ent): Ent {
    return (e.bot && this.world.ents.get(e.bot.leader)) || e;
  }

  /** e를 이끄는 사람의 본 캐릭터. 동료를 조종하고 있어도 사람은 하나다. */
  self(e: Ent): Ent {
    const l = this.lead(e);
    return !l.who ? l : (this.all().find((q) => !q.who && q.bot?.leader === l.id) ?? l);
  }
  /** 사람이 조종하던 동료에게서 손을 떼고 본 캐릭터로 돌아온다. 하던 이야기도 옮긴다. 돌려주는 것은 이제 조종하는 캐릭터. */
  handBack(e: Ent): Ent {
    const me = this.self(e), talk = e.talk;
    if (e.bot || e.npc || me === e) return e;
    e.talk = null;
    this.control(e.id, me.id);
    me.talk = talk;
    return me;
  }

  /** 함께 움직이는 사람들의 id. 본 것을 서로 나눈다. */
  linked(id: number): number[] {
    const e = this.world.ents.get(id);
    if (!e) return [];
    const l = this.lead(e).id;
    return [l, ...this.all().filter((q) => q.bot?.leader === l).map((q) => q.id)];
  }

  give(order: Order, mark: number): void {
    this.order = order;
    this.mark = order === "focus" ? mark : 0;
    for (const e of this.all()) if (e.bot) e.bot.stay = order === "hold" ? { x: e.x, z: e.z } : null;
    if (order === "focus") this.bark("focus", true);
  }

  /** 조종하는 캐릭터를 from에서 to로 바꾼다. */
  control(from: number, to: number): boolean {
    const a = this.world.ents.get(from), b = this.world.ents.get(to);
    if (!a || !b?.bot || b.bot.leader !== from || a.bot) return false;
    this.world.talks.close(a);
    // 마저 치른 결과로 그 동료가 떠났으면 이미 본 캐릭터로 돌아와 있다
    if (!this.world.ents.has(from) || a.bot || a.npc) return true;
    // 뽑아 둔 무기는 손을 떼면 넣는다. 그대로 두면 일행이 싸우는 중으로 남아 길을 떠나지 못한다
    if (!a.bot && !this.world.fight.inFight(a)) (a.drawn = a.bare = false), (a.sheathe = 0);
    b.bot = null;
    a.bot = newBot(to);
    if (this.order === "hold") a.bot.stay = { x: a.x, z: a.z };
    // 다른 사람을 따르는 동료는 그대로 둔다
    for (const e of this.all()) if (e.bot?.leader === from) e.bot.leader = to;
    a.input = b.input = { mx: 0, mz: 0, run: false };
    if (a.resting > 0 || b.resting > 0) a.resting = b.resting = 0;
    this.world.events.push({ kind: "control", tick: this.world.tick, by: from, to });
    return true;
  }

  /** 동료 하나가 불쑥 말한다. 잇달아 떠들지 않는다. who가 있으면 그 사람만. */
  bark(topic: BarkTopic, now = false, who?: Ent): void {
    const w = this.world, tick = w.tick;
    if (!now && tick < this.quiet) return;
    const list = who ? [who] : this.all().filter((e) => e.bot && e.hp > 0), able = list.filter((e) => !!e.who && Object.hasOwn(BARKS, e.who));
    if (!able.length) return;
    const e = able[(tick + able.length) % able.length], lines = BARKS[e.who as Pal][topic];
    this.quiet = tick + 210;
    w.events.push({ kind: "bark", tick, by: e.id, text: lines[Math.floor(tick / 7) % lines.length] });
  }
}
