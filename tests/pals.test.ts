import { describe, expect, it } from "vitest";
import { Field } from "../src/sim/field";
import type { GameMap } from "../src/sim/map";
import type { InputCmd } from "../src/sim/types";
import { World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

/** 48 x 48 평지. 일행은 남쪽에, 적은 적힌 자리에 선다. */
const N = 48;
function field(foes: NonNullable<GameMap["foes"]>, folk: [Npc, number, number][]): GameMap {
  const zero = Field.constant(N, N, 0);
  return {
    id: "test", name: "시험", w: N, h: N, base: zero, bounds: Field.from(N, N, (x, z) => Math.min(x - 1, N - 1 - x, z - 1, N - 1 - z)), waterLevel: null, cliffs: [], props: [], spawn: { x: 24, z: 32 }, ambient: [], foes,
    folk: folk.map(([who, x, z]) => ({ who, x, z, yaw: 0 })), paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: N, z0: 0, z1: N },
  };
}
function play(foes: NonNullable<GameMap["foes"]>, folk: [Npc, number, number][], seed = 1) {
  const w = new World(field(foes, folk), seed), me = w.ents.get(w.addPlayer())!, pals = folk.map(([n]) => [...w.ents.values()].find((e) => e.who === n)!);
  for (const e of pals) w.talks.join(me, e), (e.hp = e.maxHp);
  let input: Partial<InputCmd> = {};
  return {
    w, me, pals, foes: () => [...w.ents.values()].filter((e) => e.mind), hold: (i: Partial<InputCmd>) => (input = i),
    run(n: number, until?: () => boolean) {
      let i = 0;
      for (; i < n && !until?.(); i++) w.setInput(me.id, { mx: 0, mz: 0, run: false, ...input }), w.step(), w.snapshot();
      return i;
    },
  };
}
const away = Math.PI;

describe("동료가 제 몫을 한다", () => {
  it("숨어 있다가 싸움이 나면 함께 일어나 싸운다", () => {
    const g = play([{ kind: "goblin", x: 24, z: 24, yaw: 0, group: 0 }], [["surina", 23, 34]]), [s] = g.pals, [f] = g.foes();
    g.w.act(g.me.id, { kind: "sneak" });
    g.run(30);
    expect(s.sneak).toBe(true);
    f.maxHp = f.hp = 200;
    g.w.fight.engage(f.mind!.group, g.me, true);
    g.run(240, () => !!s.swing);
    expect(s.sneak).toBe(false);
    expect(s.swing).not.toBeNull();
  });

  it("곁을 지키라고 했어도 쏘아 대는 궁수는 내버려 두지 않는다", () => {
    const g = play([{ kind: "archer", x: 24, z: 25, yaw: away, group: 0 }], [["surina", 23, 33]]), [s] = g.pals, [f] = g.foes();
    f.maxHp = f.hp = 200;
    g.w.party.give("guard", 0);
    g.w.fight.engage(f.mind!.group, g.me, false);
    g.me.maxHp = g.me.hp = 500;
    g.run(300, () => !!s.swing || !!s.task);
    expect(!!s.swing || !!s.task).toBe(true);
  });

  it("날랜 사람은 뒤로 돌려다 맴돌기만 하지 않는다", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = play([{ kind: "goblin", x: 24, z: 27, yaw: away, group: 0 }], [["cora", 23, 33], ["surina", 25, 33]], seed), [c] = g.pals, [f] = g.foes();
      f.maxHp = f.hp = 900;
      g.me.maxHp = g.me.hp = 900;
      g.w.fight.engage(f.mind!.group, g.me, false);
      let idle = 0, worst = 0;
      for (let i = 0; i < 900; i++) {
        for (const e of g.pals) e.hp = e.maxHp;
        g.run(1);
        idle = c.swing || c.task ? 0 : idle + 1;
        worst = Math.max(worst, idle);
      }
      expect(worst, `씨앗 ${seed}`).toBeLessThan(105);
    }
  });
});
