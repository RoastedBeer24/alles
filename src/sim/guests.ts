// 손님: 다른 브라우저에서 들어온 사람의 캐릭터를 판에 앉히고, 떠나면 거둔다.
// 떠난 사람의 캐릭터는 스스로 움직이는 동료가 되지 않고 자리를 비운다. 다시 들어오면 그때의 레벨과 장비 그대로 나타난다.

import { BARKS } from "../story/cast";
import type { Npc, Pal } from "../story/types";
import type { Hero } from "./hero";
import { newBot } from "./party";
import { CAMP } from "./rules";
import { packHero, unpackHero } from "./save";
import type { Ent, World } from "./world";

/** 판을 연 사람 말고 들어올 수 있는 사람 수. 일행은 넷까지다. */
export const GUESTS = CAMP.crew - 1;
/** 자리가 넘치는지 살피는 간격과, 빈자리로 동료가 돌아오기까지 기다리는 틱. 잠깐 끊긴 손님이 다시 들어올 틈을 둔다. */
const LOOK = 15, SPARE = 30 * 20;
/** 손님에게 자리를 내주고 야영지로 간 동료. */
const ASIDE = "aside_";

/** key의 손님을 host 곁에 앉히고 캐릭터의 id를 돌려준다. 자리가 없으면 null. */
export function seat(w: World, key: string, hero: Hero, host: number): number | null {
  const p = w.party, L = w.ents.get(host);
  if (!L || p.all().filter((e) => e.seat).length >= GUESTS || p.all().some((e) => e.seat === key)) return null;
  const old = p.away.get(key), purse = { ...p.purse }, id = old ? unpackHero(w, old, hero) : w.addPlayer(hero), e = w.ents.get(id)!;
  // 처음 온 사람은 제 짐을 보태고, 돌아온 사람은 이미 보탰다
  if (old) Object.assign(p.purse, purse);
  p.away.delete(key);
  e.seat = key;
  e.sneak = false;
  // 레벨은 판을 연 사람을 따라잡는다
  w.fight.gain(e, Math.max(0, L.xp - e.xp), true);
  e.yaw = L.yaw;
  if (!w.standBy(e, L)) w.settleAt(e, L.x, L.z);
  return id;
}

/** key의 손님이 떠난다. at은 그 손님이 조종하던 캐릭터이고, 데리고 있던 동료는 host를 따른다. */
export function unseat(w: World, key: string, at: number, host: number): void {
  const own = w.party.all().find((e) => e.seat === key), me = w.ents.get(at);
  if (!own) return;
  for (const e of [own, me]) if (e?.talk) w.talks.cut(e);
  if (me && me !== own) (me.bot = newBot(host)), (me.input = { mx: 0, mz: 0, run: false });
  for (const e of w.party.all()) if (e.bot && e !== own && e.bot.leader === at) e.bot.leader = host;
  if (own.hold) w.things.putDown(own, true);
  const by = w.ents.get(own.lifted);
  if (by) w.things.putDown(by, true);
  w.party.away.set(key, packHero(own));
  w.removePlayer(own.id);
}

/**
 * 일행은 넷까지다. 손님이 들어와 넘치면 가장 늦게 합류한 동료가 야영지로 가서 기다리고, 자리가 나면 돌아온다.
 * 싸우거나 이야기하거나 매달린 동안에는 그대로 두고, 가라앉은 뒤에 움직인다.
 */
export function share(w: World): void {
  const p = w.party, all = p.all();
  if (w.tick % LOOK || w.camp.busy) return;
  const idle = (e: Ent) => e.hp > 0 && e.grounded && e.mode !== "combat" && !w.fight.inFight(e) && !e.talk && !e.lifted && !e.climb && !e.aboard && !e.abed && !e.hold && !e.task && !all.some((q) => q.talk?.to === e.id);
  if (all.length > CAMP.crew) {
    p.vacant = 0;
    const pals = all.filter((e) => e.who), go = pals.filter((e) => e.bot).at(-1) ?? pals.at(-1);
    if (!go || !idle(go) || !w.fight.calm()) return;
    // 누가 조종하고 있었으면 본 캐릭터로 돌려놓는다
    const by = p.self(go);
    if (!go.bot) p.handBack(go);
    if (!go.bot) return;
    p.flags.add(ASIDE + go.who);
    w.events.push({ kind: "aside", tick: w.tick, by: by.id, who: go.who!, back: false });
    w.talks.part(go);
    return;
  }
  // 나중에 비킨 사람이 먼저 온 동료다
  const who = all.length < CAMP.crew && [...p.flags].filter((f) => f.startsWith(ASIDE)).at(-1)?.slice(ASIDE.length);
  if (!who) return void (p.vacant = 0);
  const lead = all.find((e) => !e.bot && !e.seat) ?? all.find((e) => !e.bot);
  if (!lead || !idle(lead) || !w.fight.calm() || (p.vacant += LOOK) < SPARE) return;
  p.vacant = 0;
  p.flags.delete(ASIDE + who);
  // 그사이 야영지에서 다른 데로 보냈거나 떠난 사람은 오지 않는다
  if (!Object.hasOwn(BARKS, who) || !p.flags.has(`${who}_camp`)) return;
  const e = w.summon(who as Npc & Pal, lead);
  if (!e) return;
  w.talks.join(lead, e);
  w.events.push({ kind: "aside", tick: w.tick, by: lead.id, who: who as Npc, back: true });
}
