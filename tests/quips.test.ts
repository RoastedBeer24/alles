import { describe, expect, it } from "vitest";
import { World } from "../src/sim/world";
import { mapOf } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { recall } from "../src/sim/log";
import { CHAT, TALK } from "../src/sim/rules";
import type { SimEvent } from "../src/sim/types";
import { PALS, VALUES } from "../src/story/deeds";
import { FIELD, QUIPS, quipOf, REMARKS, STARS } from "../src/story/quips";
import type { Npc, Pal } from "../src/story/types";

/** 첫 지역의 우물가에서, 동료를 곁에 두고 시작한다. */
function play(...pals: Pal[]) {
  const w = new World(mapOf("wilds"), 5), id = w.addPlayer({ ...DEFAULT_HERO }), log: SimEvent[] = [], me = () => w.ents.get(id)!;
  const run = (n: number) => { for (let i = 0; i < n; i++) w.setInput(id, { mx: 0, mz: 0, run: false }), w.step(), log.push(...w.snapshot().events); };
  run(3);
  w.fight.clearFoes();
  for (const q of pals) {
    const e = [...w.ents.values()].find((x) => x.who === q);
    if (e) (e.x = me().x + 1), (e.z = me().z), w.talks.join(me(), e), w.party.flags.add(`${q}_in`);
  }
  return { w, id, me, run, log, who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)! };
}

describe("지켜본 동료의 한마디", () => {
  it("누구에게나 어떤 판정에나 할 말이 있고, 같은 말을 두 사람이 하지 않는다", () => {
    const all: string[] = [];
    for (const q of PALS) {
      for (const f of new Set(Object.values(FIELD))) for (const side of QUIPS[q][f]) expect(side.length, `${q} ${f}`).toBe(2), all.push(...side);
      all.push(...STARS[q]);
      for (const t of [...VALUES[q].likes, ...VALUES[q].hates]) expect(REMARKS[q][t]?.length, `${q} ${t}`).toBe(2);
      all.push(...Object.values(REMARKS[q]).flat());
    }
    expect(new Set(all).size).toBe(all.length);
    for (const t of all) expect(t.length, t).toBeLessThanOrEqual(CHAT.long);
  });
  it("써 둔 반응이 없으면 곁의 동료가 제 말로 하고, 지난 대화에서도 같은 말로 읽힌다", () => {
    const g = play("vistra"), seen = new Set<string>();
    const t = g.w.talks as unknown as { react(p: unknown, opt: unknown, ok: boolean, die: number): { by: Npc; mark: string; quip: [string, string] } | null };
    const me = g.me(), opt = { text: "", check: { skill: "설득", dc: 10, ok: "a", no: "b" } };
    me.talk = { to: 0, scene: "barsen", beat: "", lines: [], at: 0, opts: [], due: false, told: new Set(), hail: null, roll: null } as never;
    for (let die = 1; die <= 20; die++) {
      const r = t.react(me, opt, die > 10, die);
      // 다섯에 한 번은 말이 없다
      if (die % 5 === 0 && die !== 20) expect(r).toBeNull();
      else expect(r!.by).toBe("vistra"), seen.add(r!.quip[0]), expect(quipOf("vistra", "설득", die > 10, r!.mark.split(".")[1])).toEqual(r!.quip);
    }
    expect(seen).toEqual(new Set([...QUIPS.vistra.talk.flat(), ...STARS.vistra]));
    me.talk = null;
    expect(recall("tomben/nothing!0+vistra.0")).toBeNull();
  });
  it("둘만의 이야기에는 끼어들지 않는다", () => {
    const g = play("vistra"), me = g.me(), t = g.w.talks as unknown as { react(...a: unknown[]): unknown };
    me.talk = { scene: "heartsurina", to: 0 } as never;
    expect(t.react(me, { check: { skill: "설득" } }, true, 12)).toBeNull();
    me.talk = null;
  });
  it("큰일을 함께 겪으면 조금 뒤에 한마디 하고, 같은 말은 다시 하지 않는다", () => {
    const g = play("vistra"), said = () => g.log.filter((e) => e.kind === "bark").map((e) => (e as { text: string }).text).filter((t) => REMARKS.vistra.guard!.includes(t));
    g.w.bonds.hand("beat_post", g.me());
    g.w.party.flags.add("beat_post");
    g.run(CHAT.wait - 20);
    expect(said().length).toBe(0);
    g.run(CHAT.wait);
    expect(said()).toEqual([REMARKS.vistra.guard![0]]);
    g.w.bonds.hand("beat_raid", g.me());
    g.w.party.flags.add("beat_raid");
    g.run(CHAT.wait * 3 + TALK.roll);
    expect(said()).toEqual(REMARKS.vistra.guard);
  });
});
