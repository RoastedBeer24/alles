// 시험에서 함께 쓰는 무대: 맵 하나에 주인공 하나를 세우고 돌린다.
import { type MapId, mapOf } from "../src/maps";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { InputCmd, SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

export function play(map: MapId = "phandalin", hero: Partial<Hero> = {}, seed = 3) {
  const w = new World(mapOf(map), seed), id = w.addPlayer({ ...DEFAULT_HERO, ...hero }), log: SimEvent[] = [], me = w.ents.get(id)!;
  let input: Partial<InputCmd> = {};
  const run = (n: number, until?: () => boolean) => { for (let i = 0; i < n && !until?.(); i++) w.setInput(id, { mx: 0, mz: 0, run: false, ...input }), w.step(), log.push(...w.snapshot().events); };
  run(2);
  const die = (...d: number[]) => { const f = w.fight as unknown as { d20(): number }; f.d20 = () => d.shift() ?? 10; };
  const who = (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!;
  /** 상대의 눈앞에 선다. */
  const face = (n: Npc, d = 1.6) => { const e = who(n); w.teleport(id, e.x - Math.sin(e.yaw) * d, e.z - Math.cos(e.yaw) * d), run(30); };
  return { w, id, me, log, run, die, who, face, hold: (i: Partial<InputCmd>) => (input = i) };
}

/** 저장했다가 새 판에 다시 연다. */
export function reopen(w: World, id: number): { w: World; me: Ent } {
  const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, id))))!, next = new World(mapOf(w.map.id as MapId), 1);
  return { w: next, me: next.ents.get(restore(next, s))! };
}
