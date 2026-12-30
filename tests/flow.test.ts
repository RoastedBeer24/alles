import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { placeFor, solidFor } from "../src/maps/solids";
import { Field } from "../src/sim/field";
import { currentAt, streamOf } from "../src/sim/flow";
import { DEFAULT_HERO } from "../src/sim/hero";
import { waterDepth, type GameMap, type PropInst } from "../src/sim/map";
import type { Kind } from "../src/sim/types";
import { World } from "../src/sim/world";

const W = 40, H = 24;
/** 서쪽에서 동쪽으로 흐르는 강. x 16~24는 좁은 목이고, 남쪽에는 드나드는 물이 없는 못이 있다. */
function river(o: { deep?: number; props?: PropInst[]; foes?: [number, number, Kind][] } = {}): GameMap {
  const zero = Field.constant(W, H, 0), deep = o.deep ?? 0.6;
  const bed = (x: number, z: number) => {
    const half = x > 16 && x < 24 ? 1.6 : 4, d = half - Math.abs(z - 8), pond = 2.5 - Math.hypot(x - 20, z - 19);
    return Math.max(-deep, Math.min(0.2, -Math.max(d, pond) * 0.8));
  };
  return {
    id: "test", name: "시험", w: W, h: H, waterLevel: 0, base: Field.from(W, H, bed),
    bounds: Field.from(W, H, (x, z) => Math.min(x - 1, W - 1 - x, z - 1, H - 1 - z)), cliffs: [], currents: [{ from: [0, 8], to: [W, 8], pace: 1.6 }],
    props: o.props ?? [], spawn: { x: 6, z: 14 }, ambient: [], foes: (o.foes ?? []).map(([x, z, kind]) => ({ kind, x, z, yaw: 0, group: 0 })),
    paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: W, z0: 0, z1: H },
  };
}
const barrel = (x: number, z: number): PropInst => {
  const place = { ...placeFor("barrel", 0, x, z, false)!, x, z, yaw: 0 };
  return { kind: "barrel", variant: 0, x, z, place, solid: solidFor("barrel", 0, x, z, place), loose: true };
};
const begin = (m: GameMap) => {
  const w = new World(m, 1), me = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  return { w, me, run: (n: number) => { for (let i = 0; i < n; i++) w.step(), w.snapshot(); } };
};

describe("물살", () => {
  it("좁은 목은 빠르고 넓은 데는 느리며, 갇힌 못은 흐르지 않는다", () => {
    const m = river(), wide = currentAt(m, 8, 8), neck = currentAt(m, 20, 8), pond = currentAt(m, 20, 19);
    expect(wide[0]).toBeGreaterThan(0.2);
    expect(neck[0]).toBeGreaterThan(wide[0] * 1.6);
    expect(Math.hypot(...pond)).toBeLessThan(0.02);
    expect(Math.hypot(...currentAt(m, 8, 14))).toBeLessThan(0.02);
    // 같은 맵은 같은 값
    expect(currentAt(river(), 20, 8)).toEqual(neck);
  });

  it("맵마다 적어 둔 물길이 정말 흐른다", () => {
    for (const id of ["wilds", "phandalin", "forest", "castle", "manor", "tor"] as const) {
      const m = mapOf(id), s = streamOf(m)!;
      expect(s, id).not.toBeNull();
      for (const c of m.currents!) {
        // 물길마다 들어오는 곳 가까이의 물이 움직인다
        let best = 0;
        for (let x = -6; x <= 6; x++) for (let z = -6; z <= 6; z++) if (waterDepth(m, c.from[0] + x, c.from[1] + z) > 0.1) best = Math.max(best, Math.hypot(...currentAt(m, c.from[0] + x, c.from[1] + z)));
        expect(best, `${id} ${c.from}`).toBeGreaterThan(0.1);
      }
      expect(s.u.reduce((a, v) => Math.max(a, Math.abs(v)), 0), id).toBeLessThan(6);
    }
  }, 60000);

  it("뜬 통은 떠내려가고, 놓아둔 통은 그대로다", () => {
    const g = begin(river({ props: [barrel(6, 13.5), barrel(4, 14.5)] })), [a, b] = [...g.w.things.all.values()];
    Object.assign(a, { x: 6, z: 8, y: 0.4, vx: 0, vz: 0, vy: 0, state: "fly", thrown: false });
    g.run(60 * 8);
    expect(a.x).toBeGreaterThan(9);
    expect(Math.abs(a.z - 8)).toBeLessThan(2);
    expect([b.x, b.z]).toEqual([4, 14.5]);
  });

  it("깊은 물은 걸음을 늦추고 조금씩 떠밀며, 쓰러진 몸은 떠내려간다", () => {
    const pace = (deep: number) => {
      const g = begin(river({ deep }));
      g.w.teleport(g.me.id, 8, 6);
      g.w.setInput(g.me.id, { mx: 0, mz: 1, run: false, ax: 8, az: 12 });
      g.run(40);
      return g.me.z - 6;
    };
    expect(pace(0.6)).toBeLessThan(pace(0.2) * 0.8);
    const drift = (deep: number, dead: boolean) => {
      const g = begin(river({ deep, foes: [[30, 20, "goblin"]] })), foe = [...g.w.ents.values()].find((e) => e.mind)!, who = dead ? foe : g.me;
      g.w.teleport(who.id, 8, 8);
      who.asleep = false;
      if (dead) g.w.fight.slay(foe, null);
      g.w.teleport(dead ? g.me.id : foe.id, dead ? 8 : 34, dead ? 13.5 : 20);
      g.run(120);
      return who.x - 8;
    };
    expect(drift(0.2, false)).toBeCloseTo(0, 5);
    expect(drift(0.6, false)).toBeGreaterThan(0.1);
    expect(drift(0.6, true)).toBeGreaterThan(drift(0.6, false));
  });
});
