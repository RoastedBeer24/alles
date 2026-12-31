// 이어하기: 한 판의 진행을 JSON 하나로 적고, 읽어서 다시 세운다.
// 어디에 담는지는 모른다. 지금은 브라우저(src/ui/saves.ts)이고, 나중에 서버로 옮겨도 형식은 같다.
//
// 싸움 도중은 적지 않는다. 누가 누구를 노리는지, 날아가는 화살까지 담는 대신 숨을 돌린 순간만 적는다.
// 읽는 쪽은 아무것도 믿지 않는다. 손댄 값이나 없어진 장비는 버리고, 뼈대가 틀리면 통째로 버린다.

import { type Pantry, readFood, START_FOOD } from "./food";
import { PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { tidyLooks } from "./appearance";
import { usesOf } from "./cast";
import { type Grow, growInto, perksOf, rawOf, readGrow } from "./growth";
import { isChart } from "./chart";
import { isTrail } from "./trail";
import { reseat, tidyBonds } from "./bonds";
import { isBurn } from "./heath";
import { type SavedGuise, tidyGuise } from "./guise";
import { reseatTheft, tidyTheft } from "./theft";
import { lineOf } from "../story/quests";
import { CLASSES, type SkillId, SKILLS } from "./classes";
import { ABILS, BACKS, type Hero, RACES, ROLES } from "./hero";
import { canUse, type Gear, gearFor, type ItemId, ITEMS, levelFor, type Loot, type SlotName } from "./items";
import { isKey, packLog, type SavedLog, unpackLog } from "./log";
import { newBot, type Order } from "./party";
import { CAMP, foeHp, STATS, TALK } from "./rules";
import { FIRST, isMap, mapNow, mapOf, type MapId } from "../maps";
import type { Gate } from "./map";
import type { Kind } from "./types";
import type { Ent, World } from "./world";

export interface SavedHero {
  /** 등장인물이면 누구인가. 만든 캐릭터면 null이고 hero가 있다. */
  who: Npc | null;
  hero: Hero | null;
  /** 레벨이 오르며 고른 길과 단련. hero는 고르기 전의 모습이다. */
  grow?: Grow;
  x: number;
  z: number;
  yaw: number;
  /** 레벨은 여기서 셈한다. */
  xp: number;
  hp: number;
  gear: Gear;
  slots: number;
  ki: number;
  uses: Partial<Record<SkillId, number>>;
  endure: boolean;
  /** 쓰러지지 않고 버티는 힘 (휴식마다 한 번). */
  stand: boolean;
  rests: number;
  sneak: boolean;
}
/** 산 적은 제자리로 돌아가 있고, 쓰러진 적은 쓰러진 자리에 있다. */
export interface SavedFoe {
  kind: Kind;
  /** 돌아선 인물이면 누구이고, 경험치가 얼마인가. */
  who?: Npc;
  xp?: number;
  /** 사람이 아닌 적의 레벨. */
  lv?: number;
  group: number;
  x: number;
  z: number;
  yaw: number;
  hp: number;
  pace: number;
  /** 숨어 있으면 은신 판정의 값. */
  hidden: number;
  carry: ItemId[];
  spoils: Loot | null;
  band?: string;
  tame?: true;
  /** 죽지 않고 진 처지 (mercy.ts). */
  lot?: "out" | "yield";
  bound?: true;
  told?: true;
  night?: number;
}
/** 물건: [맵에 적힌 순서, x, z, 각도, 남은 체력]. 없는 것은 부서졌다. */
/** 몇 번째 물건, 자리, 돌아간 각도, 남은 체력, 그을린 정도 (타는 중이면 음수). */
export type SavedThing = [number, number, number, number, number, number?];
export interface SavedDrop {
  x: number;
  z: number;
  loot: Loot;
}
/** 맵 하나에 남은 것. 그 맵을 떠나도 그대로 있다가 돌아오면 다시 선다. */
export interface SavedSite {
  /** 적을 배치한 판 (GameMap.rev). 맵이 바뀌어 다르면 적을 처음대로 세운다. */
  rev?: number;
  foes: SavedFoe[];
  /** 맵에 서 있는 인물들의 체력. */
  folk: Partial<Record<Npc, number>>;
  /** of는 맵에 놓인 물건의 수. 맵이 바뀌어 수가 다르면 물건은 처음대로 둔다. wild는 옮겨진 돌: [있던 x, z, 옮겨진 x, z, 각도]. */
  things: { of: number; list: SavedThing[]; wild?: SavedThing[] };
  drops: SavedDrop[];
  /** 가 본 곳 (chart.ts). */
  chart?: string;
  /** 걸어 본 길 (trail.ts). */
  trail?: string;
  /** 풀이 탄 자리 (heath.ts). */
  heath?: string;
  /** 꺼 놓은 불 (traces.ts). */
  out?: number[];
  /** 손댄 살림 (theft.ts)과 닫아 둔 문. */
  nooks?: number[][];
  doors?: number[];
  /** 들어서 지도에 적은 자리 (mercy.ts). */
  told?: number[][];
  /** 밤의 모습으로 떠났다. 그 밤에 빗장이 풀린 집의 번호와, 들어와도 된다고 한 집(+100) (night.ts). */
  dusk?: number[];
}
export interface Save {
  v: 2;
  /** 지금 있는 맵. */
  at: MapId;
  /** 가 본 맵마다 남은 것. 처음 가는 맵은 없다. */
  sites: Record<string, SavedSite>;
  /** 지금까지 흐른 틱. */
  tick: number;
  /** 주사위의 씨앗. 다시 읽어도 나올 눈이 바뀌지 않는다. */
  dice: number;
  /** 조종하던 사람이 crew의 몇 번째인가. */
  lead: number;
  crew: SavedHero[];
  party: { order: Order; thrift: boolean; luck: boolean; gold: number; potions: number; flasks: number; food: Pantry; nights: number; bag: ItemId[]; flags: string[]; done: string[]; tale?: string[]; /** 관계와 소문 (bonds.ts). */ bonds?: string[]; /** 훔친 것과 훔친 일 (theft.ts). */ theft?: string[]; /** 남의 옷 (guise.ts). */ guise?: SavedGuise };
  /** 야영지에 있으면 돌아갈 자리. */
  back?: { at: MapId; x: number; z: number; yaw: number };
  /** 지난 대화. */
  log?: SavedLog;
  /** 손님의 캐릭터. 그 손님이 다시 들어와야 나타난다. */
  away?: (SavedHero & { key: string })[];
  /** 판을 연 사람의 열쇠 (만든 캐릭터의 id). 다른 사람이 이어서 열면 바뀐다. */
  own?: string;
}

/** 지금 적어도 되는가: 모두 땅을 딛고 서 있고, 싸움도 대화도 없으며, 밤이 지나가는 중이 아니다. */
export function restful(w: World): boolean {
  const ps = w.party.all();
  return ps.some((p) => !p.bot) && ps.every((p) => p.hp > 0 && p.grounded && !p.talk && !p.lifted && p.fly <= 0) && w.fight.calm() && w.things.still() && !w.camp.busy;
}

/** 캐릭터 하나를 적는다. */
export const packHero = (e: Ent): SavedHero => ({
  who: e.who, hero: e.who ? null : rawOf(e.hero!), ...(e.hero!.grow ? { grow: { path: e.hero!.grow.path, boons: [...e.hero!.grow.boons] } } : {}), x: e.x, z: e.z, yaw: e.yaw, xp: e.xp, hp: Math.max(1, e.hp), gear: { ...e.gear! }, slots: e.slots, ki: e.ki, uses: { ...e.uses }, endure: e.endure, stand: e.stand, rests: e.rests, sneak: e.sneak,
});

/** 지금 맵에 남은 것을 적는다. */
const siteOf = (w: World): SavedSite => ({
  ...(w.map.rev ? { rev: w.map.rev } : {}),
  foes: w.fight.pack(),
  folk: Object.fromEntries([...w.ents.values()].filter((e) => e.npc).map((e) => [e.npc!, e.hp])),
  things: w.things.pack(),
  drops: w.things.drops.map(({ x, z, loot }) => ({ x, z, loot: { ...loot, items: [...loot.items] } })),
  chart: w.chart.text,
  ...(w.trail.pack() ? { trail: w.trail.pack() } : {}),
  ...(w.works.heath.text ? { heath: w.works.heath.text } : {}),
  ...(w.traces.text.length ? { out: w.traces.text } : {}),
  ...(w.theft.pack().length ? { nooks: w.theft.pack() } : {}),
  ...(w.mercy.pack().length ? { told: w.mercy.pack() } : {}),
  ...(w.things.shutDoors().length ? { doors: w.things.shutDoors() } : {}),
  ...(w.night.pack() ? { dusk: w.night.pack()! } : {}),
});

/** 하룻밤 사이에 오갈 만큼 가까운 두 맵. */
const nearby = (a: MapId, b: MapId): boolean => {
  const [p, q] = [a, b].map((id) => mapOf(id).site ?? id);
  return p === q || a === "camp" || b === "camp" || [["wilds", "lair"], ["phandalin", "manor"]].some((r) => r.includes(p) && r.includes(q));
};

/** 일행이 gate로 나가 다른 맵에 들어선 판. 떠난 맵은 그대로 남는다. */
export function moved(s: Save, gate: Gate): Save | null {
  if (!isMap(gate.to)) return null;
  const at = mapNow(gate.to, s.party.flags);
  if (gate.stay) return { ...s, at };
  // 겹쳐 서지 않게 조금씩 벌려 세운다
  // 먼 길을 걷는 동안 날이 밝는다. 가까운 굴과 지하, 야영지를 오가는 동안에는 밤이 이어진다
  if (s.party.flags.includes("dark") && !nearby(s.at, at)) s = { ...s, party: { ...s.party, flags: [...s.party.flags.filter((f) => f !== "dark"), "daybreak"] } };
  const { x, z, yaw } = gate.at, put = <T extends SavedHero>(c: T, i: number): T => ({ ...c, x: x + (i % 2 ? 0.9 : -0.1) * (i > 1 ? -1 : 1), z: z + Math.floor(i / 2) * 0.9, yaw, sneak: false });
  return { ...s, at, crew: s.crew.map(put), ...(s.away ? { away: s.away.map(put) } : {}) };
}

/** 야영지로 떠나거나, 야영지에서 왔던 자리로 돌아간 판. */
export function camped(s: Save): Save | null {
  const { back, ...rest } = s, party = { ...s.party, flags: s.party.flags.filter((f) => f !== "slept") }, home = s.at === "camp";
  const go = home ? (back ?? { at: FIRST, ...mapOf(FIRST).spawn, yaw: 0 }) : { at: "camp" as MapId, ...mapOf("camp").spawn, yaw: 0 }, { x, z, yaw } = s.crew[s.lead];
  const out = moved({ ...rest, party }, { x: 0, z: 0, r: 1, to: go.at, at: go, label: "" });
  return out && (home ? out : { ...out, back: { at: s.at, x, z, yaw } });
}

/** 지금의 판을 적는다. restful일 때만 부른다. id는 조종하는 캐릭터, own은 판을 연 사람의 열쇠. */
export function saveOf(w: World, id: number, own = ""): Save {
  const all = w.party.all(), crew = all.filter((e) => !e.seat), p = w.party, { gold, potions, bag } = p.purse, inHand = (k: string) => all.filter((e) => w.things.held(e)?.kind === k).length;
  const away = [...[...p.away].map(([key, h]) => ({ key, ...h })), ...all.filter((e) => e.seat).map((e) => ({ key: e.seat, ...packHero(e) }))];
  return {
    v: 2, at: w.map.id as MapId, sites: { ...w.elsewhere, [w.map.site ?? w.map.id]: siteOf(w) }, tick: w.tick, dice: w.fight.dice.state, lead: Math.max(0, crew.findIndex((e) => e.id === id)),
    // 던지려고 뽑아 든 무기는 찬 것으로, 손에 든 화염병과 물약은 도로 넣은 것으로 친다
    crew: crew.map((e) => { const h = packHero(e), i = w.things.held(e)?.item; return i ? { ...h, gear: { ...h.gear, weapon: i } } : h; }),
    party: { order: p.order === "focus" ? "free" : p.order, thrift: p.thrift, luck: p.luck, gold, potions: potions + inHand("vial"), food: p.purse.food, nights: p.nights, flasks: p.purse.flasks + inHand("flask"), bag: [...bag], flags: [...p.flags], done: [...p.done], tale: [...w.tale.state.tale], bonds: w.bonds.pack(), ...(w.theft.write().length ? { theft: w.theft.write() } : {}), ...(w.guise.pack(crew) ? { guise: w.guise.pack(crew)! } : {}) },
    ...(p.log.length ? { log: packLog(p.log) } : {}),
    ...(away.length ? { away } : {}),
    ...(own ? { own } : {}),
    ...(w.back ? { back: w.back } : {}),
  };
}

/** 적어 둔 캐릭터를 세우고 id를 돌려준다. */
export function unpackHero(w: World, c: SavedHero, look?: Pick<Hero, "name" | "looks">): number {
  const id = w.addPlayer(c.who ? PEOPLE[c.who].hero! : { ...c.hero!, ...(look && { name: look.name, looks: look.looks }) }), e = w.ents.get(id)!;
  e.who = c.who;
  e.gear = { ...c.gear };
  // 레벨을 다시 밟아 올라가면 최대 체력과 숫자가 저절로 맞는다
  w.fight.gain(e, c.xp, true);
  if (c.grow) w.fight.shape(e, c.grow);
  w.fight.dress(e);
  e.hp = Math.min(c.hp, e.maxHp);
  e.slots = Math.min(c.slots, e.sheet.slots);
  e.ki = Math.min(c.ki, e.sheet.ki);
  e.uses = { ...c.uses };
  e.endure = c.endure;
  e.stand = c.stand !== false;
  e.rests = c.rests;
  e.sneak = c.sneak;
  e.yaw = c.yaw;
  w.settleAt(e, c.x, c.z);
  return id;
}

/** 적어 둔 판을 새 월드 위에 다시 세우고, 조종하던 캐릭터의 id를 돌려준다. look은 그 뒤에 고친 이름과 외형이다. */
export function restore(w: World, s: Save, look?: Pick<Hero, "name" | "looks">): number {
  const p = w.party;
  for (const f of s.party.flags) p.flags.add(f);
  for (const d of s.party.done) p.done.add(d);
  for (const [say, by, seat] of unpackLog(s.log)) p.note(say, by, seat);
  const { [w.map.site ?? w.map.id]: here, ...rest } = s.sites;
  w.elsewhere = rest;
  if (here) {
    w.things.unpack(here.things, here.drops);
    if ((here.rev ?? 0) === (w.map.rev ?? 0)) w.fight.unpack(here.foes);
  }
  const ids = s.crew.map((c) => unpackHero(w, c, look));
  for (const { key, ...h } of s.away ?? []) p.away.set(key, h);
  const lead = ids[s.lead];
  for (const id of ids) if (id !== lead) w.ents.get(id)!.bot = newBot(lead);
  const { gold, potions, flasks, food, nights, bag, order, thrift, luck } = s.party;
  p.nights = nights;
  w.back = s.back ?? null;
  if (w.map.camp && p.flags.has("slept")) w.camp.phase = "morn";
  Object.assign(p.purse, { gold, potions, flasks, food, bag: [...bag] });
  p.thrift = thrift;
  p.luck = luck;
  // 기다리라는 지시는 그 자리에서만 뜻이 있다. 새 땅에서까지 지키면 동료가 입구에 남겨진다
  p.give(order === "hold" ? "free" : order, 0);
  // 일행이 된 사람은 서 있던 자리에서 빠진다
  w.spawnFolk();
  w.tale.load(s.party.tale);
  w.bonds.load(s.party.bonds);
  if (w.map.camp) w.camp.resit();
  w.chart.load(here?.chart, !!here);
  w.trail.load(here?.trail);
  w.works.heath.load(here?.heath);
  w.traces.load(here?.out);
  w.theft.unpack(here?.nooks);
  w.mercy.load(here?.told);
  w.theft.load(s.party.theft);
  w.guise.load(s.party.guise, ids.map((id) => w.ents.get(id)!));
  w.things.shutAll(here?.doors);
  w.night.load(here?.dusk);
  for (const e of w.ents.values()) if (e.npc && here?.folk[e.npc]) e.hp = Math.min(e.maxHp, here.folk[e.npc]!);
  w.tick = s.tick;
  w.fight.dice.state = s.dice;
  return lead;
}

// ---- 읽은 것을 다듬기

type Raw = Record<string, unknown>;
const obj = (v: unknown): Raw => (v && typeof v === "object" && !Array.isArray(v) ? (v as Raw) : {});
const list = (v: unknown, most = 400): unknown[] => (Array.isArray(v) ? v.slice(0, most) : []);
const real = (v: unknown, or = 0): number => (typeof v === "number" && Number.isFinite(v) ? v : or);
const whole = (v: unknown, lo: number, hi: number, or = lo): number => Math.max(lo, Math.min(hi, Math.floor(real(v, or))));
const words = (v: unknown): string[] => [...new Set(list(v, 2000).filter((s): s is string => typeof s === "string" && s.length < 80))];
const isItem = (v: unknown): v is ItemId => typeof v === "string" && Object.hasOwn(ITEMS, v);
// 같은 것을 여럿 지닐 수 있다 (저마다 입고 온 갑옷)
const items = (v: unknown): ItemId[] => list(v).filter(isItem);
const loot = (v: unknown): Loot | null => {
  if (!v || typeof v !== "object") return null;
  const o = v as Raw;
  return { gold: whole(o.gold, 0, 1e6), potions: whole(o.potions, 0, 99), flasks: whole(o.flasks, 0, 99), food: readFood(o.food), items: items(o.items) };
};
const ORDERS: Order[] = ["free", "guard", "hold"];

/** 저장된 것이 지금의 규칙에 맞는 캐릭터면 다듬어서 돌려준다. 외형은 버리지 않고 고쳐서 받는다. */
export function tidyHero(v: unknown): Hero | null {
  const o = v as Hero & { hair?: string };
  const ok = !!o && typeof o === "object" && typeof o.name === "string" && o.name.length > 0 && o.name.length <= 12 && Object.hasOwn(RACES, o.race) && Object.hasOwn(CLASSES, o.cls) && Object.hasOwn(BACKS, o.back) && Object.hasOwn(ROLES, o.role) && (o.sex === "f" || o.sex === "m")
    && !!o.abil && ABILS.every((a) => Number.isInteger(o.abil[a]) && o.abil[a] >= 3 && o.abil[a] <= 20);
  if (!ok) return null;
  const { name, race, cls, sex, back, role } = o;
  // 외형 칸이 없던 때의 캐릭터는 머리 모양만 이어받고 나머지는 종족의 첫 모습이 된다
  return { name, race, cls, sex, back, role, abil: Object.fromEntries(ABILS.map((a) => [a, o.abil[a]])) as Hero["abil"], looks: tidyLooks(o.looks ?? (race === "dragonborn" ? {} : { hair: o.hair }), race, sex, RACES[race].skins.length) };
}

function tidyGear(v: unknown, h: Hero): Gear {
  const o = obj(v), base = gearFor(h);
  const pick = (slot: SlotName) => (o[slot] === null && slot === "weapon" ? null : isItem(o[slot]) && ITEMS[o[slot]].slot === slot && canUse(h, o[slot]) ? o[slot] : base[slot]);
  return { weapon: pick("weapon"), armor: pick("armor"), charm: pick("charm") };
}

/** 손님을 알아보는 열쇠로 쓸 수 있는 글인가. */
export { isKey };

function tidySaved(v: unknown): SavedHero | null {
  const c = obj(v), who = typeof c.who === "string" && Object.hasOwn(PEOPLE, c.who) && PEOPLE[c.who as Npc].hero ? (c.who as Npc) : null, hero = who ? PEOPLE[who].hero! : tidyHero(c.hero);
  if (!hero) return null;
  const xp = whole(c.xp, 0, 1e6), uses: SavedHero["uses"] = {}, grow = readGrow(c.grow), perks = perksOf(growInto(hero, grow ?? { path: null, boons: [] }, levelFor(xp)), levelFor(xp));
  for (const [k, n] of Object.entries(obj(c.uses))) {
    const most = Object.hasOwn(SKILLS, k) ? usesOf(k as SkillId, levelFor(xp), perks.uses) : 0;
    if (most > 0) uses[k as SkillId] = whole(n, 0, most);
  }
  return { who, hero: who ? null : hero, ...(grow ? { grow } : {}), x: real(c.x, -1), z: real(c.z, -1), yaw: real(c.yaw), xp, hp: whole(c.hp, 1, 999), gear: tidyGear(c.gear, hero), slots: whole(c.slots, 0, 99), ki: whole(c.ki, 0, 99), uses, endure: c.endure !== false, stand: c.stand !== false, rests: whole(c.rests, 0, 3), sneak: c.sneak === true };
}

const rows = (v: unknown) => list(v).filter((t): t is SavedThing => Array.isArray(t) && (t.length === 5 || t.length === 6) && t.every((n) => typeof n === "number" && Number.isFinite(n)));

/** 맵 하나에 남은 것을 다듬는다. */
/** 다른 지역의 무리와 이름이 겹쳐 고쳐 부르는 무리. 예전에 저장한 판은 새 이름으로 읽는다. */
const RENAMED: Partial<Record<MapId, Record<string, string>>> = {
  wilds: { gate: "mouth" }, low: { gate: "mouth" }, lair: { kennel: "pen", patrol: "rounds" }, tor: { wolves: "strays" }, cinder: { wolves: "strays" }, forest: { square: "plaza" }, drift: { square: "plaza" },
};
/** 이름이 겹치던 때에 다른 지역의 무리에게까지 붙은 표시를 바로잡는다. */
function untangle(flags: string[]): string[] {
  const has = (f: string) => flags.includes(f), off = new Set<string>(), on: string[] = [];
  if (!has("castle_in")) for (const [a, b] of [["gate", "mouth"], ["kennel", "pen"]]) if (has(`beat_${a}`)) off.add(`beat_${a}`), on.push(`beat_${b}`);
  // 볼라의 이야기와 탈리스의 계약이 "떠났다", "떠나보냈다"는 표시와 같은 이름을 쓰던 때가 있었다
  if (has("vola_left") && !has("vola_warned")) off.add("vola_left"), on.push("vola_why");
  if (has("tallis_free")) off.add("tallis_free"), on.push("tallis_loose");
  if (has("pact_patrol") && !has("tor_guest") && !has("vola_led")) off.add("pact_patrol"), on.push("pact_rounds");
  return off.size ? [...new Set([...flags.filter((f) => !off.has(f)), ...on])] : flags;
}

function tidySite(v: unknown, at?: MapId): SavedSite {
  const o = obj(v), things = obj(o.things), folk = obj(o.folk);
  const foes: SavedFoe[] = [];
  for (const f of list(o.foes).map(obj)) {
    const kind = f.kind as Kind;
    if (typeof kind !== "string" || !Object.hasOwn(STATS, kind)) continue;
    const who = typeof f.who === "string" && Object.hasOwn(PEOPLE, f.who) ? (f.who as Npc) : null;
    // 사람은 누구인지 알아야 다시 세울 수 있다
    if (!STATS[kind].foe && !(who && PEOPLE[who].hero)) continue;
    foes.push({ kind, ...(who ? { who, xp: whole(f.xp, 0, 1e6) } : {}), ...(f.lv === undefined ? {} : { lv: whole(f.lv, 1, 20) }), group: whole(f.group, 0, 99), x: real(f.x, -1), z: real(f.z, -1), yaw: real(f.yaw), hp: whole(f.hp, 0, who ? 999 : foeHp(kind, whole(f.lv, 1, 20))), pace: Math.max(0.2, Math.min(2, real(f.pace, STATS[kind].pace))), hidden: whole(f.hidden, 0, 30), carry: items(f.carry), spoils: loot(f.spoils), ...(typeof f.band === "string" && /^[a-z]{1,12}$/.test(f.band) ? { band: (at && RENAMED[at]?.[f.band]) ?? f.band } : {}), ...(f.tame === true ? { tame: true as const } : {}), ...(f.lot === "out" || f.lot === "yield" ? { lot: f.lot, night: whole(f.night, 0, 9999), ...(f.bound === true ? { bound: true as const } : {}), ...(f.told === true ? { told: true as const } : {}) } : {}) });
  }
  const heads: SavedSite["folk"] = {};
  for (const [k, hp] of Object.entries(folk)) if (Object.hasOwn(PEOPLE, k)) heads[k as Npc] = whole(hp, 1, 999);
  return {
    ...(o.rev ? { rev: whole(o.rev, 0, 99) } : {}),
    foes, folk: heads,
    things: { of: whole(things.of, 0, 1e4), list: rows(things.list), ...(rows(things.wild).length ? { wild: rows(things.wild) } : {}) },
    ...(isChart(o.chart) ? { chart: o.chart } : {}),
    ...(isTrail(o.trail) ? { trail: o.trail } : {}),
    ...(isBurn(o.heath) ? { heath: o.heath } : {}),
    ...(list(o.out).length ? { out: list(o.out, 200).map((n) => whole(n, 0, 999)) } : {}),
    ...(list(o.nooks).length ? { nooks: list(o.nooks, 400).map((r) => list(r, 5)).filter((r) => r.length === 5).map((r) => [whole(r[0], 0, 9999), whole(r[1], 0, 9999), whole(r[2], 0, 2), whole(r[3], 0, 9), whole(r[4], 0, 9999)]) } : {}),
    ...(Array.isArray(o.dusk) ? { dusk: list(o.dusk, 80).map((n) => whole(n, 0, 199)) } : {}),
    ...(list(o.told).length ? { told: list(o.told, 13).map((r) => list(r, 3)).filter((r) => r.length === 3).map((r) => [whole(r[0], 0, 9999), whole(r[1], 0, 9999), whole(r[2], 0, 2)]) } : {}),
    ...(list(o.doors).length ? { doors: list(o.doors, 100).map((n) => whole(n, 0, 9999)) } : {}),
    drops: list(o.drops).map(obj).flatMap((d) => { const l = loot(d.loot); return l ? [{ x: real(d.x, -1), z: real(d.z, -1), loot: l }] : []; }),
  };
}

/** 저장된 글을 믿을 수 있는 꼴로 만든다. 못 쓰면 null. */
export function tidySave(v: unknown): Save | null {
  const o = obj(v), party = obj(o.party), back = obj(o.back);
  // 맵이 하나뿐이던 때의 저장은 그 맵에 있던 것으로 읽는다
  const old = o.v === 1, at = old ? "ambush" : o.at, sites: Save["sites"] = {};
  if ((!old && o.v !== 2) || !isMap(at)) return null;
  for (const [id, q] of old ? [["ambush", o] as const] : Object.entries(obj(o.sites))) if (isMap(id)) sites[id] = tidySite(q, id);
  const crew: SavedHero[] = [];
  for (const c of list(o.crew, 4)) {
    const h = tidySaved(c);
    if (!h || (h.who && crew.some((q) => q.who === h.who))) return null;
    crew.push(h);
  }
  // 손님은 못 읽으면 그 사람만 버린다
  const away: NonNullable<Save["away"]> = [];
  for (const c of list(o.away, 24)) {
    const h = tidySaved(c), key = obj(c).key;
    if (h && !h.who && isKey(key) && !away.some((q) => q.key === key)) away.push({ key, ...h });
  }
  // 만든 캐릭터가 하나는 있어야 한다
  if (!crew.some((c) => !c.who)) return null;
  const log = unpackLog(o.log).slice(-TALK.log);
  const order = ORDERS.find((q) => q === party.order) ?? "free";
  return {
    v: 2, at, sites, tick: whole(o.tick, 0, 1e9), dice: real(o.dice) | 0, lead: whole(o.lead, 0, crew.length - 1), crew,
    party: { order, thrift: party.thrift !== false, luck: party.luck !== false, gold: whole(party.gold, 0, 1e6), potions: whole(party.potions, 0, 99), flasks: whole(party.flasks, 0, 99), food: party.food === undefined ? START_FOOD : readFood(party.food), nights: whole(party.nights, 0, 9999), bag: items(party.bag), flags: untangle(words(party.flags)), done: words(party.done), ...(Array.isArray(party.tale) ? { tale: words(party.tale).filter(lineOf) } : {}), ...(Array.isArray(party.bonds) ? { bonds: tidyBonds(party.bonds) } : {}), ...(Array.isArray(party.theft) ? { theft: tidyTheft(party.theft) } : {}), ...(party.guise ? { guise: tidyGuise(party.guise) } : {}) },
    ...(log.length ? { log: packLog(log.map(([say, by, seat], id) => ({ id, say, by, seat }))) } : {}),
    ...(away.length ? { away } : {}),
    ...(isKey(o.own) ? { own: o.own } : {}),
    ...(isMap(back.at) && back.at !== "camp" ? { back: { at: back.at, x: real(back.x, -1), z: real(back.z, -1), yaw: real(back.yaw) } } : {}),
  };
}

/**
 * 이 판을 key의 사람이 이어서 연다. 함께하던 사람이면 그때의 캐릭터로 일행의 앞에 서고, 앞서 연 사람의 캐릭터는
 * 그 사람이 들어올 때까지 거두어 둔다. or는 own이 적히기 전에 저장된 판의 주인. 이 판에 낀 적이 없으면 null.
 */
export function turnTo(s: Save, key: string, or: string): Save | null {
  const own = s.own ?? or;
  if (own === key) return { ...s, own };
  const me = s.away?.find((a) => a.key === key), at = s.crew.findIndex((c) => !c.who), was = s.crew[at];
  if (!me || !was) return null;
  const { key: _, ...mine } = me, { x, z, yaw } = was;
  return { ...s, own: key, lead: at, party: { ...s.party, ...(s.party.bonds ? { bonds: reseat(s.party.bonds, own, key) } : {}), ...(s.party.theft ? { theft: reseatTheft(s.party.theft, own, key) } : {}) }, ...(s.log?.seats ? { log: { ...s.log, seats: s.log.seats.map((q) => (q === "" ? own : q === key ? "" : q)) } } : {}), crew: s.crew.map((c, i) => (i === at ? { ...mine, x, z, yaw } : c)), away: [...s.away!.filter((a) => a !== me), { key: own, ...was }] };
}
