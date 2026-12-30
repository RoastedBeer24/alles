import { describe, expect, it } from "vitest";
import { placeFor, solidFor } from "../src/maps/solids";
import { Field } from "../src/sim/field";
import { DEFAULT_HERO } from "../src/sim/hero";
import type { GameMap, PropInst } from "../src/sim/map";
import { MASS } from "../src/sim/rules";
import type { Thing } from "../src/sim/things";
import type { Kind, SimEvent } from "../src/sim/types";
import { World, type Ent } from "../src/sim/world";

const W = 30, H = 30;
/** slope는 z가 커질수록 낮아지는 비탈, water는 z < 12 의 물. */
function site(o: { props?: PropInst[]; foes?: [number, number, Kind?][]; slope?: number; water?: boolean; ledge?: number } = {}): GameMap {
  const zero = Field.constant(W, H, 0);
  return {
    id: "test", name: "시험", w: W, h: H, waterLevel: o.water ? 0 : null,
    base: o.slope ? Field.from(W, H, (_x, z) => (H - z) * o.slope!) : o.water ? Field.from(W, H, (_x, z) => Math.max(-0.7, Math.min(0.1, (z - 12) * 0.4))) : zero,
    bounds: Field.from(W, H, (x, z) => Math.min(x - 1, W - 1 - x, z - 1, H - 1 - z)),
    cliffs: o.ledge ? [{ f: Field.from(W, H, (_x, z) => 9 - z), bench: Field.constant(W, H, o.ledge), rise: Field.constant(W, H, o.ledge), reach: 60, box: { x0: -1, z0: -1, x1: W + 1, z1: H + 1 } }] : [],
    props: o.props ?? [], spawn: { x: 15, z: 20 }, ambient: [], foes: (o.foes ?? []).map(([x, z, kind]) => ({ kind: kind ?? "goblin", x, z, yaw: 0, group: 0 })),
    paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: W, z0: 0, z1: H },
  };
}
const loose = (kind: string, x: number, z: number, yaw = 0): PropInst => {
  const place = { ...placeFor(kind, 0, x, z, false)!, x, z, yaw };
  return { kind, variant: 0, x, z, place, solid: solidFor(kind, 0, x, z, place), loose: true };
};
const begin = (map: GameMap, str = 16) => {
  const w = new World(map, 1), me = w.ents.get(w.addPlayer({ ...DEFAULT_HERO, abil: { ...DEFAULT_HERO.abil, str } }))!, log: SimEvent[] = [];
  return {
    w, me, log, things: () => [...w.things.all.values()], foes: () => [...w.ents.values()].filter((e) => e.mind),
    run(n: number, each?: () => void) {
      for (let i = 0; i < n; i++) w.step(), log.push(...w.snapshot().events), each?.();
    },
    throwAt(x: number, z: number) {
      w.setInput(me.id, { mx: 0, mz: 0, run: false, ax: x, az: z });
      w.act(me.id, { kind: "grab" });
    },
  };
};
const slid = (kind: string) => {
  const g = begin(site({ props: [loose(kind, 10, 15)] })), t = g.things()[0];
  g.w.things.push(t, 1, 0, 1.9, 0);
  g.run(200);
  expect(t.state).toBe("rest");
  return t.x - 10;
};

describe("물건의 물리", () => {
  it("무거울수록 덜 밀리고, 누운 통은 멀리 굴러간다", () => {
    expect(slid("crate")).toBeGreaterThan(slid("water") + 0.3);
    expect(slid("crate")).toBeLessThan(3.5);
    expect(slid("barrelDown")).toBeGreaterThan(slid("barrel") * 1.8);
  });

  it("구르는 통은 가는 쪽으로 돌아눕고 돈다", () => {
    const g = begin(site({ props: [loose("barrelDown", 10, 15, 0)] })), t = g.things()[0];
    g.w.things.push(t, 1, 0, 1.9, 0);
    g.run(20);
    expect(Math.abs(Math.sin(t.yaw))).toBeGreaterThan(0.9);
    expect(Math.abs(t.spin)).toBeGreaterThan(3);
  });

  it("비탈에서는 저절로 빨라져 아래까지 굴러간다", () => {
    const g = begin(site({ slope: 0.3, props: [loose("barrelDown", 10, 8)] })), t = g.things()[0];
    g.run(30);
    expect(t.state).toBe("rest");
    g.w.things.push(t, 0, 1, 0.5, 0);
    g.run(300);
    expect(t.z).toBeGreaterThan(20);
  });

  it("미끄러지던 것이 다른 물건을 치면 힘이 옮겨 간다", () => {
    const g = begin(site({ props: [loose("crate", 10, 15), loose("crate", 11.4, 15)] })), [a, b] = g.things();
    g.w.things.push(a, 1, 0, 1.9, 0);
    g.run(120);
    expect(b.x).toBeGreaterThan(11.7);
    expect(a.x).toBeLessThan(b.x - 0.4);
    expect([a.state, b.state]).toEqual(["rest", "rest"]);
  });

  it("가볍게 던진 상자는 튀며 미끄러지고, 여러 번 던지면 부서진다", () => {
    const g = begin(site({ props: [loose("crate", 15, 19)] })), t = g.things()[0];
    let throws = 0, bounced = false;
    while (g.w.things.all.size && throws < 6) {
      g.w.teleport(g.me.id, t.x, t.z + 0.9);
      g.run(5);
      g.w.setInput(g.me.id, { mx: 0, mz: 0, run: false, ax: t.x, az: t.z });
      g.w.act(g.me.id, { kind: "grab" });
      g.run(4);
      expect(g.me.hold).toBe(t.id);
      g.throwAt(g.me.x, g.me.z - 3);
      g.run(120, () => (bounced ||= t.state === "slide" && !t.thrown));
      throws++;
    }
    expect(bounced).toBe(true);
    expect(throws).toBeGreaterThan(1);
    expect(g.w.things.all.size).toBe(0);
  });

  it("벽에 부딪히면 되튄다", () => {
    const g = begin(site({ ledge: 2, props: [loose("barrelDown", 15, 11)] })), t = g.things()[0];
    g.w.things.push(t, 0, -1, 1.5, 0);
    let near = 99;
    g.run(200, () => (near = Math.min(near, t.z)));
    expect(near).toBeGreaterThan(8.9);
    expect(t.z).toBeGreaterThan(near + 0.1);
  });

  it("빈 통은 물에 뜨고 물이 든 통은 가라앉는다", () => {
    const g = begin(site({ water: true, props: [loose("barrel", 12, 14), loose("water", 16, 14)] })), [a, b] = g.things();
    for (const t of [a, b]) g.w.things.heave(t, 0, -1, 9, 0);
    g.run(240);
    expect(a.z).toBeLessThan(11);
    expect(a.y).toBeCloseTo(-0.24, 1);
    if (g.w.things.all.has(b.id) && b.z < 11) expect(b.y).toBeLessThan(-0.3);
    expect(g.log.some((e) => e.kind === "splash")).toBe(true);
    // 떠 있는 채로 가만히 있다
    const at = a.y;
    g.run(60);
    expect([a.state, a.y]).toEqual(["rest", at]);
  });

  it("무거운 것은 힘이 있어야 들고, 힘센 사람이 더 멀리 던진다", () => {
    const far = (str: number) => {
      const g = begin(site({ props: [loose("water", 15, 19.1)] }), str);
      g.run(2);
      g.throwAt(15, 19);
      g.run(3);
      return g.me.hold ? g.w.fight.tossFar(g.me) : 0;
    };
    expect(far(8)).toBe(0);
    expect(far(17)).toBeGreaterThan(far(12) + 0.4);
    expect(MASS.water).toBeGreaterThan(MASS.crate);
  });

  it("언제나 멈춘다", () => {
    for (let k = 0; k < 24; k++) {
      const kinds = ["crate", "barrel", "barrelDown", "oil"], g = begin(site({ slope: k % 3 ? 0 : 0.12, props: Array.from({ length: 8 }, (_, i) => loose(kinds[(i + k) % 4], 8 + (i % 4) * 1.1, 12 + Math.floor(i / 4) * 1.1)) }));
      for (const [i, t] of g.things().entries()) g.w.things.heave(t, Math.cos(k + i), Math.sin(k + i * 2), 2, 0);
      g.run(700);
      expect(g.things().every((t: Thing) => t.state === "rest" && Number.isFinite(t.x + t.y + t.z)), `${k}`).toBe(true);
    }
  });
});

describe("몸의 물리", () => {
  const shoved = (map: GameMap, dx: number, dz: number, dist = 2.3) => {
    const g = begin(map), e = g.foes()[0], x = e.x, z = e.z;
    g.w.fight.cast.send(e, dx, dz, dist, true, g.me.id);
    return { ...g, e, x, z };
  };

  it("가벼운 상대가 더 멀리 밀린다", () => {
    const far = (kind: Kind) => {
      const g = shoved(site({ foes: [[10, 10, kind]] }), 1, 0);
      g.run(16);
      return g.e.x - g.x;
    };
    expect(far("goblin")).toBeGreaterThan(far("wolf"));
    expect(far("wolf")).toBeGreaterThan(far("boss"));
  });

  it("벽에 부딪히면 다친다", () => {
    const g = shoved(site({ ledge: 2, foes: [[10, 10.4, "boss"]] }), 0, -1);
    const hp = g.e.hp;
    g.run(20);
    expect(g.e.hp).toBeLessThan(hp);
    expect(g.log.some((e) => e.kind === "smack")).toBe(true);
  });

  it("물건에 부딪히면 그 물건이 밀려난다", () => {
    const g = shoved(site({ foes: [[10, 10, "boss"]], props: [loose("crate", 11.2, 10)] }), 1, 0), t = g.things()[0];
    g.run(60);
    expect(t.hp <= 0 || t.x > 11.4).toBe(true);
    expect(g.log.some((e) => e.kind === "smack")).toBe(true);
  });

  it("사람끼리 부딪히면 둘 다 다친다", () => {
    const g = shoved(site({ foes: [[10, 10, "boss"], [11.3, 10, "boss"]] }), 1, 0), q = g.foes()[1] as Ent, was = [g.e.hp, q.hp];
    g.run(20);
    expect(g.e.hp).toBeLessThan(was[0]);
    expect(q.hp).toBeLessThan(was[1]);
  });

  it("제 발로 뛰는 것은 부딪혀도 다치지 않는다", () => {
    const g = begin(site({ ledge: 2, foes: [[10, 10, "boss"]] })), e = g.foes()[0], hp = e.hp;
    g.w.fling(e, 0, -2, 8, true);
    g.run(20);
    expect(e.hp).toBe(hp);
  });
});

describe("힘과 무게", () => {
  /** (10, 15)에 선 주인공이 동쪽의 kind를 민다. 간 거리와 미리 보여 준 거리. */
  const push = (kind: Kind, str: number, ready?: (e: Ent) => void) => {
    const g = begin(site({ foes: [[11, 15, kind]] }), str), e = g.foes()[0];
    g.w.teleport(g.me.id, 10, 15);
    e.hp = e.maxHp = 999;
    (g.w.fight as unknown as { d20(): number }).d20 = () => 20;
    ready?.(e);
    g.run(2);
    g.w.setInput(g.me.id, { mx: 0, mz: 0, run: false, ax: 13, az: 15 });
    e.stunned = true;
    const x = e.x;
    g.w.act(g.me.id, { kind: "shove" });
    g.run(70);
    return { far: e.x - x, log: g.log, e };
  };
  it("같은 상대라도 힘센 사람이 더 멀리 밀고, 무거울수록 덜 밀린다", () => {
    const [weak, strong] = [push("orc", 10).far, push("orc", 18).far], ogre = push("ogre", 18).far;
    expect(weak).toBeGreaterThan(0.2);
    expect(strong).toBeGreaterThan(weak * 1.8);
    expect(ogre).toBeLessThan(strong * 0.6);
  });
  it("제 힘으로 꿈쩍도 않는 것은 못 민다", () => {
    // 오거가 제 발로 옮기는 걸음은 셈에서 뺀다
    const r = push("ogre", 8, (e) => (e.stop = 200));
    expect(Math.abs(r.far)).toBeLessThan(0.05);
    expect(r.log.some((v) => v.kind === "refuse" && v.why === "heavy")).toBe(true);
  });
  it("시신도 밀리고, 주사위를 굴리지 않는다", () => {
    const r = push("goblin", 14, (e) => (e.hp = 0));
    expect(r.far).toBeGreaterThan(0.8);
    expect(r.log.some((v) => v.kind === "roll" && "check" in v)).toBe(false);
  });
  it("무거운 것을 들면 느려지고 덜 뛰어오른다", () => {
    const top = (kind: string | null, str: number) => {
      const g = begin(site({ props: kind ? [loose(kind, 11, 15)] : [] }), str);
      g.w.teleport(g.me.id, 10, 15);
      if (kind) g.throwAt(11, 15), g.run(3), expect(g.me.hold).toBeTruthy();
      const z = g.me.z;
      g.w.setInput(g.me.id, { mx: 0, mz: 1, run: true });
      g.run(30);
      const went = g.me.z - z;
      let y = 0;
      g.w.act(g.me.id, { kind: "jump" });
      g.run(25, () => (y = Math.max(y, g.me.y)));
      return { went, y };
    };
    const free = top(null, 14), light = top("crate", 18), heavy = top("water", 14);
    expect(free.y).toBeGreaterThan(light.y);
    expect(light.y).toBeGreaterThan(heavy.y + 0.1);
    expect(light.went).toBeGreaterThan(heavy.went);
  });
});
