import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps";
import { Field } from "../src/sim/field";
import type { GameMap, PropInst } from "../src/sim/map";
import { makeShape, uprightBox } from "../src/sim/shape";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { firesOf } from "../src/sim/traces";
import { World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

type Foe = NonNullable<GameMap["foes"]>[number];
const NORTH = 0, SOUTH = Math.PI, EAST = -Math.PI / 2;
const foe = (x: number, z: number, group = 0, yaw = NORTH, kind: Kind = "goblin"): Foe => ({ kind, x, z, yaw, group });
function field(o: { foes?: Foe[]; folk?: [Npc, number, number, number?][]; props?: PropInst[]; fires?: [number, number][]; sky?: GameMap["sky"] } = {}): GameMap {
  const n = 50, zero = Field.constant(n, n, 0), fires = o.fires ?? [];
  return {
    id: "test", name: "시험", w: n, h: n, base: zero, bounds: Field.from(n, n, (x, z) => Math.min(x - 1, n - 1 - x, z - 1, n - 1 - z)), waterLevel: null, cliffs: [], sky: o.sky,
    props: o.props ?? [], spawn: { x: 5, z: 45 }, ambient: fires.map(([x, z]) => ({ fx: "fire/campfire", x, z })), lamps: fires.map(([x, z]) => ({ x, z, y: 1, r: 12, power: 20, color: "#fff" })), foes: o.foes ?? [], folk: (o.folk ?? []).map(([who, x, z, yaw]) => ({ who, x, z, yaw: yaw ?? NORTH })),
    paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: n, z0: 0, z1: n },
  };
}
const wall = (x: number, z: number, hx: number, hz: number): PropInst => ({ kind: "crate", variant: 0, x, z, solid: { x, z, yaw: 0, scale: 1, shape: makeShape([uprightBox(hx, 2, hz)], { tall: true }) } });
function play(map: GameMap, seed = 1) {
  const w = new World(map, seed), id = w.addPlayer(), log: SimEvent[] = [], me = w.ents.get(id)!;
  let input: Partial<InputCmd> = {};
  return {
    w, id, me, log, who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!, foes: () => [...w.ents.values()].filter((e) => e.mind), hold: (i: Partial<InputCmd>) => (input = i),
    run(n: number, until?: () => boolean) {
      for (let i = 0; i < n && !until?.(); i++) w.setInput(id, { mx: 0, mz: 0, run: false, ...input }), w.step(), log.push(...w.snapshot().events);
    },
  };
}
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

describe("소리", () => {
  it("소리가 난 자리로 한 마리만 보러 갔다가 제자리로 돌아온다", () => {
    const g = play(field({ foes: [foe(25, 20), foe(27, 20)] })), [a, b] = g.foes(), from = { x: a.x, z: a.z };
    g.run(5);
    g.w.traces.noise({ x: 19, y: 0, z: 20 }, 11, g.id);
    expect([a, b].filter((e) => e.mind!.pry)).toHaveLength(1);
    g.run(300, () => gap(a, { x: 19, z: 20 }) < 1.2);
    expect(gap(a, { x: 19, z: 20 })).toBeLessThan(1.2);
    g.run(900, () => !a.mind!.pry && gap(a, from) < 0.7);
    expect(gap(a, from)).toBeLessThan(0.7);
    expect(g.log.some((e) => e.kind === "bark")).toBe(true);
  });
  it("돌멩이를 던지면 그 자리로 간다", () => {
    const g = play(field({ foes: [foe(25, 20)] })), [a] = g.foes();
    g.w.teleport(g.id, 18, 26);
    g.w.act(g.id, { kind: "sneak" });
    g.hold({ ax: 18, az: 20 });
    g.run(3);
    g.w.act(g.id, { kind: "pebble" });
    expect(g.w.things.held(g.me)?.kind).toBe("pebble");
    g.w.act(g.id, { kind: "grab" });
    g.run(60, () => !!a.mind!.pry);
    expect(a.mind!.pry).toBeTruthy();
    expect(a.mind!.pry!.z).toBeLessThan(23);
    expect([...g.w.things.all.values()].some((t) => t.kind === "pebble")).toBe(false);
  });
  it("벽 너머의 소리는 가까워야 들리고, 거듭 속으면 나서지 않는다", () => {
    const g = play(field({ foes: [foe(25, 20)], props: [wall(21, 20, 0.4, 6)] })), [a] = g.foes();
    g.run(3);
    g.w.traces.noise({ x: 17, y: 0, z: 20 }, 11, g.id);
    expect(a.mind!.pry).toBeNull();
    for (let i = 0; i < 3; i++) g.w.traces.noise({ x: 25, y: 0, z: 25 }, 11, g.id), expect(a.mind!.pry).toBeTruthy(), (a.mind!.pry = null);
    g.w.traces.noise({ x: 25, y: 0, z: 25 }, 11, g.id);
    expect(a.mind!.pry).toBeNull();
    expect(a.mind!.group.edge).toBeGreaterThan(g.w.tick);
  });
  it("서 있는 주민도 소리를 보러 갔다가 돌아온다", () => {
    const g = play(field({ folk: [["surina", 25, 20]] })), s = g.who("surina");
    g.run(5);
    g.w.traces.noise({ x: 19, y: 0, z: 20 }, 11, g.id);
    g.run(400, () => gap(s, { x: 19, z: 20 }) < 1.3);
    expect(gap(s, { x: 19, z: 20 })).toBeLessThan(1.3);
    g.run(900, () => !s.home);
    expect(gap(s, { x: 25, z: 20 })).toBeLessThan(0.6);
  });
});

describe("시신", () => {
  const drop = (g: ReturnType<typeof play>, x: number, z: number) => {
    const d = g.foes().at(-1)!;
    g.run(15);
    Object.assign(d, { x, z, hp: 0, downFor: 100 });
    return d;
  };
  it("쓰러진 제 편을 보면 소리치고 둘레를 뒤진다", () => {
    const g = play(field({ foes: [foe(25, 20, 0, NORTH), foe(27, 20, 0, NORTH), foe(5, 5, 1)] }));
    drop(g, 25, 15);
    g.run(30);
    expect(g.log.some((e) => e.kind === "found")).toBe(true);
    expect(g.foes().filter((e) => e.hp > 0 && e.mind!.pry)).toHaveLength(2);
    // 이미 본 시신에 거듭 놀라지 않는다
    g.log.length = 0;
    g.run(900);
    expect(g.log.some((e) => e.kind === "found")).toBe(false);
  });
  it("등 뒤에 있거나 상자에 가려져 있으면 모른다", () => {
    const low: PropInst = { kind: "crate", variant: 0, x: 25, z: 16.5, solid: { x: 25, z: 16.5, yaw: 0, scale: 1, shape: makeShape([uprightBox(1.6, 0.6, 0.3)], {}) } };
    for (const [yaw, props] of [[SOUTH, []], [NORTH, [low]]] as [number, PropInst[]][]) {
      const g = play(field({ foes: [foe(25, 20, 0, yaw), foe(5, 5, 1)], props }));
      drop(g, 25, 15.8);
      g.run(60);
      expect(g.log.some((e) => e.kind === "found")).toBe(false);
    }
  });
});

describe("불빛", () => {
  it("불을 끄면 어두워지고, 사람의 눈은 그만큼 짧아진다", () => {
    const g = play(field({ foes: [foe(40, 40)], fires: [[25, 20]], sky: "night" })), t = g.w.traces;
    expect(t.light(25, 22)).toBeGreaterThan(0.9);
    t.turn(0, false, g.id);
    expect(t.light(25, 22)).toBeLessThan(0.5);
    expect(g.w.ground.list.some((p) => p.kind === "ember")).toBe(false);
    const gob = g.foes()[0];
    g.me.hero = { ...g.me.hero!, race: "human" };
    expect(t.dark(gob, { x: 25, z: 22 })).toBeLessThan(1);
    expect(t.dark(g.me, { x: 25, z: 22 })).toBeLessThan(t.dark(gob, { x: 25, z: 22 }));
    t.turn(0, true, g.id);
    expect(t.light(25, 22)).toBeGreaterThan(0.9);
  });
  it("F로 끄고, 본 적은 다시 붙이러 온다. 꺼진 채로 저장된다", () => {
    const g = play(field({ foes: [foe(25, 14, 0, SOUTH)], fires: [[25, 20]], sky: "night" })), [a] = g.foes();
    a.mind!.doze = true;
    g.w.teleport(g.id, 25, 21.2);
    g.hold({ ax: 25, az: 20 });
    g.run(2);
    expect(g.w.fight.prompt(g.me)?.does).toBe("fire");
    g.w.act(g.id, { kind: "interact" });
    expect(g.w.traces.text).toEqual([0]);
    expect(JSON.parse(JSON.stringify(saveOf(g.w, g.id))).sites.test.out).toEqual([0]);
    g.w.traces.turn(0, true, g.id);
    a.mind!.doze = false;
    g.w.teleport(g.id, 5, 45);
    g.w.traces.turn(0, false, g.id);
    g.run(400, () => !g.w.traces.out.size);
    expect(g.w.traces.out.size).toBe(0);
  });
  it("진짜 맵마다 끌 수 있는 불은 불빛과 짝이 맞는다", () => {
    for (const id of MAP_IDS) for (const f of firesOf(mapOf(id))) {
      const m = mapOf(id);
      if (m.cave || m.lamps) expect(f.lamps.length, `${id} ${f.x},${f.z}`).toBeGreaterThan(0);
    }
  });
});
