import { describe, expect, it } from "vitest";
import { placeFor, solidFor } from "../src/maps/solids";
import { Field } from "../src/sim/field";
import { DEFAULT_HERO } from "../src/sim/hero";
import type { GameMap, PropInst } from "../src/sim/map";
import { MASS } from "../src/sim/rules";
import type { Thing } from "../src/sim/things";
import type { Kind, SimEvent } from "../src/sim/types";
import { World, type Ent } from "../src/sim/world";
import { play } from "./stage";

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

describe("쌓은 것과 타는 것", () => {
  const pile = (w: World, n: number, x = 15, z = 12) => { const s = solidFor("crate", 0, x, z, placeFor("crate", 0, x, z, false)!)!.shape; return Array.from({ length: n }, () => { const t = w.things.add("crate", 0, x, z, 0, s); t.hp = 1e6; return t; }); };

  it("아래 상자를 밀면 얹힌 것도 함께 가고, 무거운 만큼 덜 간다", () => {
    const a = begin(site()), b = begin(site()), [one] = pile(a.w, 1), three = pile(b.w, 3);
    a.w.things.press(one, 1, 0, 1.5, 0), b.w.things.press(three[0], 1, 0, 1.5, 0);
    a.run(60), b.run(60);
    expect(one.x - 15).toBeGreaterThan(1.2);
    expect(three[0].x - 15).toBeGreaterThan(0.3);
    expect(three[0].x).toBeLessThan(one.x - 0.5);
    three.forEach((t, i) => (expect(t.x).toBeCloseTo(three[0].x, 2), expect(t.y).toBeCloseTo(i * 0.5, 1), expect(t.state).toBe("rest")));
  });

  it("실려 가는 도중에 가운데를 밀어도 위의 것이 겹쳐 들지 않는다", () => {
    for (const wait of [2, 6, 10, 14, 15, 16, 20]) {
      const { w, run } = begin(site()), list = pile(w, 3);
      w.things.press(list[0], 1, 0, 3, 0);
      run(wait);
      w.things.press(list[1], 1, 0, 0.7, 0);
      run(120);
      for (const a of list) for (const b of list) if (a !== b) expect(Math.hypot(a.x - b.x, (a.y - b.y) * 1, a.z - b.z), `${wait}`).toBeGreaterThan(0.42);
    }
  });

  it("쌓은 채 단단한 것에 부딪히면 위의 것이 앞으로 쏟아진다", () => {
    const { w, run } = begin(site({ props: [loose("crate", 17, 12)] })), wall = [...w.things.all.values()][0], [a, b] = pile(w, 2);
    wall.hp = 1e6;
    w.things.press(a, 1, 0, 5, 0);
    run(80);
    expect(b.x - a.x).toBeGreaterThan(0.2);
  });

  it("반 넘게 허공에 나간 상자는 걸쳐 있지 않고 떨어지고, 서로 파고들지 않는다", () => {
    for (const d of [0.25, 0.3, 0.4, 0.6]) {
      const { w, run } = begin(site()), [a, b] = pile(w, 2);
      w.things.press(b, 1, 0, d, 0);
      run(90);
      expect(b.state).toBe("rest");
      if (b.y > 0.3) expect(b.x - a.x).toBeLessThan(0.26);
      else expect(b.x - a.x).toBeGreaterThan(0.44);
    }
  });

  it("밑의 상자가 부서지면 위의 것이 곧바로 떨어진다", () => {
    const { w, run } = begin(site()), [a, b] = pile(w, 2);
    run(3);
    w.things.shatter(a, 0, null);
    run(2);
    expect(b.y).toBeLessThan(0.49);
    run(20);
    expect(b.y).toBeCloseTo(0, 1);
  });

  it("불이 닿은 나무 상자는 타다가 무너지고, 맞붙은 것에만 옮겨붙고, 물을 뒤집어쓰면 꺼진다", () => {
    const { w, run } = begin(site()), [a] = pile(w, 1), [b] = pile(w, 1, 15.52), [c] = pile(w, 1, 17);
    w.things.ignite(a, 0);
    run(30);
    expect([a.lit, b.lit, c.lit]).toEqual([true, false, false]);
    expect(w.ground.list.some((p) => p.kind === "fire")).toBe(true);
    run(60);
    expect(b.lit).toBe(true);
    w.ground.add("water", 15.9, 12, 0.6, 300, 0);
    run(10);
    expect(b.lit).toBe(false);
    run(200);
    expect([w.things.all.has(a.id), w.things.all.has(b.id), w.things.all.has(c.id)]).toEqual([false, true, true]);
    expect(w.things.states().find((t) => t.id === b.id)!.char).toBeGreaterThan(0);
  });

  it("올라선 사람은 다치지 않고 상자와 함께 실려 가고, 세게 빠지면 제자리에 떨어진다", () => {
    for (const [dist, along] of [[2, true], [12, false]] as const) {
      const { w, me, log, run } = begin(site()), [a] = pile(w, 1, 15, 16);
      w.teleport(me.id, 15, 16), (me.y = 0.5), run(5);
      const hp = me.hp;
      expect(me.y).toBeCloseTo(0.5, 1);
      log.length = 0;
      w.things.press(a, 1, 0, dist, 0);
      run(60);
      expect(a.x - 15).toBeGreaterThan(0.2);
      if (along) expect(me.x).toBeCloseTo(a.x, 1), expect(me.y).toBeCloseTo(0.5, 1), expect(log.some((e) => e.kind === "land")).toBe(false);
      else expect(me.x).toBeCloseTo(15, 1), expect(me.y).toBeCloseTo(0, 1);
      expect(me.hp).toBe(hp);
    }
  });

  it("쓰러진 몸은 상자에 밀려 간다", () => {
    const { w, foes, run } = begin(site({ foes: [[16, 12]] })), [e] = foes(), [a] = pile(w, 1);
    (e.hp = 0), run(3);
    w.things.press(a, 1, 0, 3, 0);
    run(60);
    expect(e.x).toBeGreaterThan(16.3);
    expect(a.x).toBeLessThan(e.x);
  });

  it("느리게 미끄러지는 상자는 사람을 뚫고 지나가지 않는다", () => {
    const { w, me, run } = begin(site()), [a] = pile(w, 1, 13.9, 20);
    w.things.press(a, 1, 0, 0.9, 0);
    run(50);
    expect(a.x).toBeLessThan(me.x - 0.35);
  });

  it("화살은 상자에 꽂히고, 상자가 밀리면 떨어진다", () => {
    const { w, run } = begin(site()), [a] = pile(w, 1), f = w.fight as any;
    f.shots.push({ id: 900, by: 0, x: 13.5, y: 0.3, z: 12, dx: 0.4, dy: 0, dz: 0, blow: 0, stuck: false, left: 200, foe: false, bolt: null, to: 0, mark: 0, look: "arrow", echo: false });
    run(10);
    expect(f.shots[0]?.stuck).toBe(true);
    w.things.press(a, 0, 1, 1, 0);
    run(2);
    expect(f.shots.length).toBe(0);
  });

  it("상자 위의 꾸러미는 상자가 치워지면 떨어진다", () => {
    const { w, run } = begin(site()), [a] = pile(w, 1);
    w.things.lay(a.x, a.z, { gold: 1, potions: 0, flasks: 0, items: [] });
    const d = w.things.drops[0];
    expect(d.y).toBeGreaterThan(0.3);
    run(20);
    expect(d.y).toBeGreaterThan(0.3);
    w.things.press(a, 1, 0, 2, 0);
    run(60);
    expect(d.y).toBeCloseTo(0, 2);
  });

  it("멀리서 쉬던 몸도 딛고 있던 상자가 부서지면 떨어진다", () => {
    const { w, foes, run } = begin(site({ foes: [[3, 3]], props: [loose("crate", 3, 3)] })), [e] = foes(), [a] = [...w.things.all.values()];
    (e.hp = 0), (e.y = 0.6), run(40);
    expect(e.y).toBeGreaterThan(0.3);
    e.asleep = true;
    w.things.hurt(a, 99, 0);
    run(40);
    expect(e.y).toBeCloseTo(0, 1);
  });

  it("벼랑에서 떨어진 돌은 밑동에 박혀 떨지 않는다", () => {
    const { w, run } = play("ambush");
    for (const [x, z] of [[30.86, 6.29], [14.7, 11.78], [39.2, 11.44]]) {
      const t = w.things.pluck(w.things.wild(x, z, 99).find((q) => q.kind === "rock")!.id)!;
      w.things.push(t, 0, 1, 1, 0);
      Object.assign(t, { x, z, y: w.floor(x, z), vx: 0, vz: 0.4 });
      run(200);
      expect(t.state).toBe("rest");
      expect(w.clear(t.x, t.z, t.y) || !!w.blocker(t.x, t.z, t.y)).toBe(true);
    }
  });
});
