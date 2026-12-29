import { describe, expect, it } from "vitest";
import { planGrab, planShove, planToss } from "../src/sim/aim";
import { placeFor, solidFor } from "../src/maps/solids";
import { Field } from "../src/sim/field";
import { DEFAULT_HERO } from "../src/sim/hero";
import type { GameMap, PropInst } from "../src/sim/map";
import { makeShape, uprightBox } from "../src/sim/shape";
import type { Kind, SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";

const N = 30;
/** ledge가 있으면 z가 9보다 작은 쪽(북쪽)이 그만큼 높다. */
function site(o: { props?: PropInst[]; foes?: [number, number, Kind?][]; ledge?: number; me?: [number, number] } = {}): GameMap {
  const zero = Field.constant(N, N, 0), l = o.ledge ?? 0, [x, z] = o.me ?? [15, 15];
  return {
    id: "test", name: "시험", w: N, h: N, waterLevel: null, base: zero, bounds: Field.from(N, N, (x, z) => Math.min(x - 1, N - 1 - x, z - 1, N - 1 - z)),
    cliffs: l ? [{ f: Field.from(N, N, (_x, z) => 9 - z), bench: Field.constant(N, N, l), rise: Field.constant(N, N, l), reach: 60, box: { x0: -1, z0: -1, x1: N + 1, z1: N + 1 } }] : [],
    props: o.props ?? [], spawn: { x, z }, ambient: [], foes: (o.foes ?? []).map(([x, z, kind]) => ({ kind: kind ?? "goblin", x, z, yaw: 0, group: 0 })),
    paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: N, z0: 0, z1: N },
  };
}
const loose = (kind: string, x: number, z: number): PropInst => {
  const place = { ...placeFor(kind, 0, x, z, false)!, x, z, yaw: 0 };
  return { kind, variant: 0, x, z, place, solid: solidFor(kind, 0, x, z, place), loose: true };
};
const wall = (x: number, z: number, hx: number, hz: number): PropInst => ({ kind: "crate", variant: 0, x, z, solid: { x, z, yaw: 0, scale: 1, shape: makeShape([uprightBox(hx, 2, hz)], { tall: true }) } });
const begin = (map: GameMap, str = 16, seed = 1) => {
  const w = new World(map, seed), me = w.ents.get(w.addPlayer({ ...DEFAULT_HERO, abil: { ...DEFAULT_HERO.abil, str } }))!, log: SimEvent[] = [];
  const g = {
    w, me, log, things: () => [...w.things.all.values()], foes: () => [...w.ents.values()].filter((e) => e.mind),
    run(n: number, until?: () => boolean) {
      for (let i = 0; i < n && !until?.(); i++) w.step(), log.push(...w.snapshot().events);
    },
    /** 화면이 받는 것. 적은 모두 보인다. */
    see() {
      for (const e of g.foes()) e.seenBy = [me.id];
      const s = w.snapshot();
      return { me: s.entities.find((e) => e.id === me.id)!, all: s.entities, things: s.things };
    },
    act(kind: "shove" | "grab", ax: number, az: number) {
      w.setInput(me.id, { mx: 0, mz: 0, run: false, ax, az });
      w.act(me.id, { kind });
    },
  };
  return g;
};

describe("밀기와 들기의 조준", () => {
  it("보여 준 상대가 밀리고, 보여 준 자리 가까이 멈춘다", () => {
    for (const [ax, az] of [[15, 13.6], [16.4, 15]] as const) {
      let tried = 0;
      for (let seed = 1; seed < 12; seed++) {
        const g = begin(site({ foes: [[15, 14.1], [15.9, 15]] }), 20, seed);
        for (const e of g.foes()) (e.stunned = true), (e.mind!.delay = 999), (e.hp = e.maxHp = 99);
        const s = g.see(), p = planShove(s.me, ax, az, s.all, s.things, g.w.map), t = g.w.ents.get(p.body)!;
        expect(Math.hypot(t.x - ax, t.z - az)).toBeLessThan(0.7);
        g.act("shove", ax, az);
        g.run(60);
        const ev = g.log.find((e) => e.kind === "shove") as Extract<SimEvent, { kind: "shove" }>;
        expect(ev.to).toBe(p.body);
        if (!ev.ok) continue;
        tried++;
        expect(Math.hypot(t.x - p.end!.x, t.z - p.end!.z)).toBeLessThan(0.6);
      }
      expect(tried).toBeGreaterThan(3);
    }
  });
  it("물건도 보여 준 자리 가까이 멈추고, 벽 앞에서는 벽에서 멈춘다고 보여 준다", () => {
    for (const kind of ["crate", "barrel", "water"]) {
      const g = begin(site({ props: [loose(kind, 15, 14)] })), s = g.see(), p = planShove(s.me, 15, 13, s.all, s.things, g.w.map), t = g.things()[0];
      expect(p.thing).toBe(t.id);
      g.act("shove", 15, 13);
      g.run(120);
      expect(Math.hypot(t.x - p.end!.x, t.z - p.end!.z), kind).toBeLessThan(0.5);
    }
    const g = begin(site({ props: [loose("crate", 15, 14), wall(15, 12.6, 2, 0.3)] })), s = g.see(), p = planShove(s.me, 15, 13, s.all, s.things, g.w.map);
    expect(p.end!.z).toBeGreaterThan(12.9);
  });
  it("턱 너머로 떨어지는 것을 알리고, 숨은 적은 알리지 않는다", () => {
    const g = begin(site({ ledge: 2.4, me: [15, 7.4], foes: [[15, 8.3]] })), s = g.see(), p = planShove(s.me, 15, 9, s.all, s.things, g.w.map);
    expect(p.end!.drop).toBeGreaterThan(2);
    const foe = s.all.find((e) => e.foe)!;
    foe.seenBy = [];
    const blind = planShove(s.me, 15, 9, s.all, s.things, g.w.map);
    expect(blind.body).toBe(0);
    expect(blind.lost).toBe(true);
  });
  it("들기는 보여 준 것을 들고, 무거우면 모자란 근력을 알린다", () => {
    const props = [loose("crate", 15.8, 15), loose("barrel", 14.2, 15)];
    for (const x of [16, 14]) {
      const g = begin(site({ props })), s = g.see(), p = planGrab(s.me, x, 15, s.all, s.things);
      expect(p.need).toBe(0);
      g.act("grab", x, 15);
      g.run(2);
      expect(g.me.hold).toBe(p.thing);
    }
    const weak = begin(site({ props: [loose("water", 15.8, 15)] }), 8), s = weak.see(), p = planGrab(s.me, 16, 15, s.all, s.things);
    expect(p.need).toBeGreaterThan(8);
    weak.act("grab", 16, 15);
    weak.run(2);
    expect(weak.me.hold).toBeFalsy();
  });
  it("던지기는 닿는 데까지만 겨누고, 맞을 상대를 알린다", () => {
    const g = begin(site({ props: [loose("crate", 15.8, 15)], foes: [[15, 11]] }));
    g.foes()[0].stunned = true;
    g.act("grab", 16, 15);
    g.run(2);
    const s = g.see();
    expect(planToss(s.me, 15, 11, s.all, true).on.map((q) => q.id)).toEqual([g.foes()[0].id]);
    const far = planToss(s.me, 15, -20, s.all, true);
    expect(Math.hypot(far.end!.x - 15, far.end!.z - 15)).toBeCloseTo(s.me.toss, 3);
  });
});

/** 사방이 벽인 방. 남쪽의 한 칸만 물건으로 막혀 있다. */
const room = (kind: string, foe: Kind) => begin(site({ me: [15, 8], foes: [[15, 15, foe]], props: [wall(15, 5, 4, 0.3), wall(11, 8, 0.3, 3.3), wall(19, 8, 0.3, 3.3), wall(12.6, 11, 1.9, 0.3), wall(17.4, 11, 1.9, 0.3), loose(kind, 15, 11), loose(kind, 15, 11.05)] }));
describe("물건을 부수는 적", () => {
  it("막은 물건을 부수고 들어온다", () => {
    for (const kind of ["goblin", "wolf", "boss", "archer"] as Kind[]) {
      const g = room("barrel", kind), f = g.foes()[0];
      g.me.hp = g.me.maxHp = 999;
      g.w.fight.engage(f.mind!.group, g.me, false);
      g.run(30 * 40, () => g.log.some((e) => e.kind === "shatter") && (kind === "archer" || Math.hypot(f.x - g.me.x, f.z - g.me.z) < 2.6));
      expect(g.log.some((e) => e.kind === "shatter" && e.by === f.id), kind).toBe(true);
      if (kind !== "archer") expect(Math.hypot(f.x - g.me.x, f.z - g.me.z), kind).toBeLessThan(2.6);
    }
  });
  it("빗나간 공격은 곁의 물건에 맞는다", () => {
    const g = begin(site({ foes: [[15, 13.5]], props: [loose("crate", 15, 14.4)] })), f = g.foes()[0], t = g.things()[0];
    g.me.x = 25;
    f.yaw = Math.PI;
    g.w.fight.strikeAt(f, 0, 1, 0);
    f.swing!.thing = t.id;
    g.run(30);
    expect(t.hp).toBeLessThan(7);
  });
  it("돌아갈 길이 가까우면 부수지 않고 돌아온다", () => {
    const g = begin(site({ me: [15, 8], foes: [[15, 14]], props: [wall(13.4, 11, 1, 0.3), wall(16.6, 11, 1, 0.3), loose("barrel", 15, 11), loose("crate", 15, 11.05)] })), f = g.foes()[0];
    g.me.hp = g.me.maxHp = 999;
    g.w.fight.engage(f.mind!.group, g.me, false);
    g.run(30 * 12, () => Math.hypot(f.x - g.me.x, f.z - g.me.z) < 2);
    expect(Math.hypot(f.x - g.me.x, f.z - g.me.z)).toBeLessThan(2);
    expect(g.log.some((e) => e.kind === "shatter")).toBe(false);
  });
});
