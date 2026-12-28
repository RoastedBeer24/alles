// 손님: 다른 브라우저에서 들어온 사람의 캐릭터를 판에 앉히고, 떠나면 거둔다.
// 떠난 사람의 캐릭터는 스스로 움직이는 동료가 되지 않고 자리를 비운다. 다시 들어오면 그때의 레벨과 장비 그대로 나타난다.

import type { Hero } from "./hero";
import { newBot } from "./party";
import { packHero, unpackHero } from "./save";
import type { World } from "./world";

/** 판을 연 사람 말고 들어올 수 있는 사람 수. 셋 이상이 함께하려면 동료의 자리와 어떻게 나눌지부터 정해야 한다. */
export const GUESTS = 1;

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
