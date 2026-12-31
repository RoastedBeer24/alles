import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { Field } from "../src/sim/field";
import type { GameMap, PropInst } from "../src/sim/map";
import { CALL, eyeOf, FEAR } from "../src/sim/rules";
import { makeShape, uprightBox } from "../src/sim/shape";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { turnGap, World, yawOf, type Ent } from "../src/sim/world";
import type { Npc } from "../src/story/types";

type Foe = NonNullable<GameMap["foes"]>[number];
const NORTH = 0, SOUTH = Math.PI;
const foe = (x: number, z: number, kind: Kind = "goblin", group = 0, yaw = NORTH): Foe => ({ kind, x, z, yaw, group });
/** 40 x 40 평지. ledge가 있으면 z가 20보다 큰 쪽(남쪽)이 그만큼 높다. */
function field(o: { foes?: Foe[]; folk?: [Npc, number, number, number?][]; props?: PropInst[]; ledge?: number }): GameMap {
  const n = 40, zero = Field.constant(n, n, 0), l = o.ledge ?? 0;
  return {
    id: "test", name: "시험", w: n, h: n, base: zero, bounds: Field.from(n, n, (x, z) => Math.min(x - 1, n - 1 - x, z - 1, n - 1 - z)), waterLevel: null,
    cliffs: l ? [{ f: Field.from(n, n, (_x, z) => z - 20), bench: Field.constant(n, n, l), rise: Field.constant(n, n, l), reach: 60, box: { x0: -1, z0: -1, x1: n + 1, z1: n + 1 } }] : [],
    props: o.props ?? [], spawn: { x: 20, z: 26 }, ambient: [], foes: o.foes ?? [], folk: (o.folk ?? []).map(([who, x, z, yaw]) => ({ who, x, z, yaw: yaw ?? NORTH })),
    paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: n, z0: 0, z1: n },
  };
}
const wall = (x: number, z: number, hx: number, hz: number): PropInst => ({ kind: "crate", variant: 0, x, z, solid: { x, z, yaw: 0, scale: 1, shape: makeShape([uprightBox(hx, 2, hz)], { tall: true }) } });
function play(map: GameMap, seed = 1) {
  const w = new World(map, seed), id = w.addPlayer(), log: SimEvent[] = [], me = w.ents.get(id)!;
  let input: Partial<InputCmd> = {};
  return {
    w, id, me, log, who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!, foes: () => [...w.ents.values()].filter((e) => e.mind), hold: (i: Partial<InputCmd>) => (input = i),
    recruit(n: Npc) {
      const e = this.who(n);
      e.hp = e.maxHp;
      w.talks.join(me, e);
      return e;
    },
    run(n: number, until?: () => boolean) {
      for (let i = 0; i < n && !until?.(); i++) w.setInput(id, { mx: 0, mz: 0, run: false, ...input }), w.step(), log.push(...w.snapshot().events);
    },
  };
}
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** a가 b 쪽을 보고 있다. */
const facing = (a: Ent, b: { x: number; z: number }) => Math.abs(turnGap(a.yaw, yawOf(b.x - a.x, b.z - a.z))) < 0.5;

describe("길 찾기", () => {
  it("오르지 못할 턱은 길이 아니고, 뛰어내릴 수는 있다", () => {
    const { w } = play(field({ ledge: 1.6 })), nav = w.fight.nav;
    expect(nav.way(1, 20, 15, 0, 20, 25, 1.6)).toBeNull();
    const down = nav.way(2, 20, 25, 1.6, 20, 15, 0);
    expect(down).not.toBeNull();
    expect(down!.dz).toBeLessThan(0);
  });
  it("낮은 턱은 뛰어오른다", () => {
    const g = play(field({ ledge: 0.7, folk: [["surina", 20, 15]] })), s = g.recruit("surina");
    g.run(240, () => gap(s, g.me) < 3);
    expect(gap(s, g.me)).toBeLessThan(3);
    expect(s.y).toBeCloseTo(0.7, 1);
    expect(g.log.some((e) => e.kind === "jump" && e.by === s.id)).toBe(true);
  });
  it("이끄는 사람이 턱에서 내려가면 동료도 뛰어내려 따라온다", () => {
    const g = play(field({ ledge: 1.6, folk: [["surina", 20, 27], ["vistra", 22, 27]] })), a = g.recruit("surina"), b = g.recruit("vistra");
    g.w.teleport(g.id, 20, 15);
    g.run(240, () => gap(a, g.me) < 3.5 && gap(b, g.me) < 3.5);
    for (const e of [a, b]) expect(e.y).toBeLessThan(0.1), expect(e.hp).toBe(e.maxHp);
    expect(g.log.filter((e) => e.kind === "jump").length).toBeGreaterThanOrEqual(2);
  });
  it("첫 지역의 험한 자리에서 걸리지 않는다", () => {
    const g = play({ ...mapOf("wilds"), foes: [], tells: [] });
    const s = g.recruit("surina");
    for (const [x0, z0, x1, z1] of [[84.8, 84.2, 93, 72], [310, 24, 318, 24], [72.4, 172.3, 80, 171]]) {
      g.w.teleport(s.id, x0, z0);
      g.w.teleport(g.id, x1, z1);
      s.jam = 0;
      let jam = 0;
      g.run(300, () => ((jam = Math.max(jam, s.jam)), gap(s, g.me) < 2.6));
      expect(gap(s, g.me), `${x0},${z0}`).toBeLessThan(2.6);
      expect(jam, `${x0},${z0}`).toBeLessThan(30);
    }
  });
});

describe("모든 생명체는 제 눈과 귀로만 알아챈다", () => {
  it("종류마다 시야가 있고, 사방을 다 보는 이는 없다", () => {
    for (const k of ["player", "goblin", "archer", "wolf", "boss"] as Kind[]) for (const folk of [true, false]) expect(eyeOf(k, folk).half).toBeLessThan(Math.PI / 2), expect(eyeOf(k, folk).range).toBeGreaterThan(5);
  });
  it("숨죽여 등 뒤로 다가가면 인물이 돌아보지 않는다", () => {
    const g = play(field({ folk: [["vistra", 20, 20, NORTH]] })), v = g.who("vistra");
    g.w.act(g.id, { kind: "sneak" });
    expect(g.me.sneak).toBe(true);
    g.hold({ mz: -1 });
    g.run(200, () => gap(g.me, v) < 1.2);
    g.hold({});
    g.run(60);
    expect(gap(g.me, v)).toBeLessThan(1.3);
    expect(facing(v, g.me)).toBe(false);
  });
  it("등 뒤라도 걸어가면 발소리를 듣고 돌아보고, 떠나면 제 볼일로 돌아간다", () => {
    const g = play(field({ folk: [["vistra", 20, 20, NORTH]] })), v = g.who("vistra");
    g.w.teleport(g.id, 20, 23);
    g.run(30);
    expect(facing(v, g.me)).toBe(false);
    g.hold({ mz: -1 });
    g.run(90, () => gap(g.me, v) < 1.1);
    g.hold({});
    g.run(20);
    expect(facing(v, g.me)).toBe(true);
    g.w.teleport(g.id, 20, 32);
    g.run(200);
    expect(Math.abs(turnGap(v.yaw, NORTH))).toBeLessThan(0.1);
  });
  it("앞에서 다가오는 사람은 본다. 벽 너머는 보지 못한다", () => {
    const g = play(field({ folk: [["vistra", 20, 20, SOUTH - 0.7], ["surina", 30, 20, SOUTH - 0.7]], props: [wall(30, 21.5, 2, 0.3)] })), v = g.who("vistra"), s = g.who("surina");
    g.w.teleport(g.id, 20, 23);
    g.run(30);
    expect(facing(v, g.me)).toBe(true);
    g.w.teleport(g.id, 30, 23);
    g.run(30);
    expect(Math.abs(turnGap(s.yaw, SOUTH - 0.7))).toBeLessThan(0.1);
  });
  it("놓친 상대가 어디로 갔는지 모른다. 마지막으로 본 자리를 살핀다", () => {
    const g = play(field({ foes: [foe(20, 20, "goblin", 0, SOUTH)], props: [wall(24, 24, 0.3, 8)] })), [e] = g.foes(), f = g.w.fight;
    f.engage(f.groups[0], g.me, false);
    g.me.hp = g.me.maxHp = 999;
    g.run(12);
    const last = { x: g.me.x, z: g.me.z };
    g.w.teleport(g.id, 36, 34);
    let near = 99;
    g.run(130, () => ((near = Math.min(near, gap(e, last))), false));
    expect(near).toBeLessThan(1.8);
    expect(f.trace(f.groups[0], g.me).live).toBe(false);
  });
  it("동료도 보지 못한 적에게 곧장 달려가지 않는다", () => {
    const g = play(field({ foes: [foe(33, 26, "goblin", 0, SOUTH)], folk: [["surina", 21, 27]], props: [wall(27, 26, 0.3, 9)] })), s = g.recruit("surina"), [e] = g.foes(), f = g.w.fight;
    e.hp = e.maxHp = 500;
    f.engage(f.groups[0], g.me, false);
    f.groups[0].with.add(s.id);
    e.mind!.eyed = { x: 20, y: 0, z: 20, tick: -999 };
    e.mind!.delay = 9999;
    g.run(60);
    expect(gap(s, { x: 20, z: 20 })).toBeLessThan(2);
  });
});

describe("적의 머리", () => {
  it("활잡이는 벽 뒤의 상대를 쏠 자리를 찾아간다", () => {
    const g = play(field({ foes: [foe(20, 16, "archer")], props: [wall(20, 21, 2.5, 0.3)] })), f = g.w.fight;
    g.w.teleport(g.id, 20, 23);
    g.me.hp = g.me.maxHp = 999;
    f.engage(f.groups[0], g.me, false);
    g.run(300, () => g.me.hp < 999);
    expect(g.me.hp).toBeLessThan(999);
    expect(gap(g.foes()[0], g.me)).toBeGreaterThan(2.5);
  });
  it("여럿이 덤비면 둘러싼다", () => {
    const g = play(field({ foes: [foe(18.5, 18), foe(20, 17.5), foe(21.5, 18)] })), f = g.w.fight;
    g.me.hp = g.me.maxHp = 9999;
    f.engage(f.groups[0], g.me, false);
    let wide = 0;
    g.run(400, () => {
      const a = g.foes().map((e) => Math.atan2(e.z - g.me.z, e.x - g.me.x)).sort((p, q) => p - q);
      const hole = Math.max(...a.map((v, i) => (i + 1 < a.length ? a[i + 1] : a[0] + Math.PI * 2) - v));
      wide = Math.max(wide, Math.PI * 2 - hole);
      return false;
    });
    expect(wide).toBeGreaterThan(2.4);
  });
  it("고함은 들리는 데까지만 닿고, 온 무리는 와서 보고 덤빈다", () => {
    const g = play(field({ foes: [foe(20, 21, "goblin", 0), foe(20, 25 - CALL.range + 2, "goblin", 1), foe(4, 4, "goblin", 2)] })), f = g.w.fight;
    g.me.hp = g.me.maxHp = 9999;
    f.engage(f.groups[0], g.me, false);
    g.run(CALL.after - 5);
    expect(f.groups[1].state).toBe("calm");
    g.run(400, () => f.groups[1].state === "fight");
    expect(f.groups[1].state).toBe("fight");
    expect(f.groups[2].state).toBe("calm");
    expect(g.log.some((e) => e.kind === "bark")).toBe(true);
  });
  it("다친 고블린은 이따금 달아나고, 우두머리가 보고 있으면 버틴다", () => {
    const ran = (boss: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 16; seed++) {
        const g = play(field({ foes: [foe(20, 23), foe(23, 23), ...(boss ? [foe(17, 23, "boss")] : [])] }), seed), f = g.w.fight, e = g.foes()[0];
        g.me.hp = g.me.maxHp = 9999;
        f.engage(f.groups[0], g.me, false);
        e.hp = 2;
        e.mind!.delay = 0;
        g.run(40, () => e.mind!.fear > 0);
        if (e.mind!.fear <= 0) continue;
        n++;
        const d = gap(e, g.me);
        g.run(50);
        expect(gap(e, g.me)).toBeGreaterThan(d + 1);
      }
      return n;
    };
    expect(ran(true)).toBe(0);
    const n = ran(false);
    expect(n).toBeGreaterThan((16 * FEAR.dc) / 20 / 3);
    expect(n).toBeLessThan(14);
  });
  it("닿을 길이 없는 적은 활에 맞지 않는 데로 물러난다", () => {
    const g = play(field({ ledge: 1.6, foes: [foe(20, 17, "goblin", 0, SOUTH)], props: [wall(17, 15, 1.2, 0.3)] })), f = g.w.fight, [e] = g.foes();
    g.w.teleport(g.id, 20, 21);
    f.engage(f.groups[0], g.me, false);
    g.run(150);
    expect(f.sees(g.me, e)).toBe(false);
  });
});

describe("동료의 몫", () => {
  it("비스트라는 멀리 있는 다친 일행에게 다가가 돌본다", () => {
    const g = play(field({ foes: [foe(20, 10, "goblin", 0, NORTH)], folk: [["vistra", 20, 30], ["surina", 29, 26]] })), v = g.recruit("vistra"), s = g.recruit("surina"), f = g.w.fight;
    for (const e of g.foes()) (e.hp = e.maxHp = 500), (e.mind!.delay = 0);
    f.engage(f.groups[0], g.me, false);
    f.groups[0].with.add(v.id).add(s.id);
    g.foes()[0].mind!.delay = 9999;
    s.hp = 2;
    s.bot!.stay = { x: 29, z: 26 };
    g.run(200, () => s.hp > 2);
    expect(s.hp).toBeGreaterThan(2);
  });
  it("앞에 서는 사람은 다친 일행에게 붙은 적부터 떼어 낸다", () => {
    const g = play(field({ foes: [foe(20, 21), foe(24, 25)], folk: [["surina", 20, 23.5]] })), s = g.recruit("surina"), f = g.w.fight, [near, by] = g.foes();
    g.w.teleport(g.id, 24.6, 26);
    g.me.maxHp = 100;
    g.me.hp = 30;
    f.engage(f.groups[0], g.me, false);
    f.groups[0].with.add(s.id);
    for (const e of [near, by]) (e.hp = e.maxHp = 500), (e.mind!.delay = 9999);
    g.run(10);
    expect(s.bot!.foe).toBe(by.id);
  });
});

describe("싸우는 걸음", () => {
  /** 몸이 상대에게서 돌아선 틱과, 한 틱 만에 홱 돈 틱. */
  const watch = (g: ReturnType<typeof play>, e: Ent, f: Ent, n: number) => {
    let back = 0, snap = 0, yaw = e.yaw;
    for (let i = 0; i < n; i++) {
      g.me.hp = g.me.maxHp, e.hp = e.maxHp, f.hp = f.maxHp;
      g.run(1);
      if (gap(e, f) < 3 && !e.swing && e.act === "none" && f.act !== "attack" && Math.abs(turnGap(e.yaw, yawOf(f.x - e.x, f.z - e.z))) > 1.8) back++;
      if (Math.abs(turnGap(e.yaw, yaw)) > 0.5 && !e.swing && e.roll <= 0 && e.act === "none") snap++;
      yaw = e.yaw;
    }
    return { back, snap };
  };
  it("동료는 숨을 고르는 동안에도 상대에게 등을 돌리지 않는다", () => {
    const g = play(field({ foes: [foe(20, 20, "orc", 0, SOUTH)], folk: [["surina", 20, 23]] })), s = g.recruit("surina"), [f] = g.foes();
    g.w.teleport(g.id, 20, 24.5);
    g.w.fight.engage(f.mind!.group, g.me, false);
    f.maxHp = f.hp = 4000;
    g.run(60);
    const { back, snap } = watch(g, s, f, 900);
    expect(back).toBeLessThan(45);
    expect(snap).toBeLessThan(4);
    expect(g.log.filter((e) => e.kind === "hit" && e.by === s.id).length).toBeGreaterThan(6);
  });
  it("구석에 몰린 적은 좌우로 떨지 않는다", () => {
    const g = play(field({ foes: [foe(20, 20, "orc", 0, SOUTH)], props: [wall(20.6, 19.1, 1.6, 0.3), wall(19.1, 20.6, 0.3, 1.6)] })), [f] = g.foes();
    g.w.teleport(g.id, 20.95, 20.95);
    g.w.fight.engage(f.mind!.group, g.me, false);
    f.maxHp = f.hp = 4000;
    let turns = 0, was = [0, 0], x = f.x, z = f.z;
    for (let i = 0; i < 600; i++) {
      g.me.hp = g.me.maxHp;
      g.w.teleport(g.id, 20.95, 20.95);
      g.run(1);
      const m = [f.x - x, f.z - z];
      if (Math.hypot(m[0], m[1]) > 0.02 && Math.hypot(was[0], was[1]) > 0.02 && m[0] * was[0] + m[1] * was[1] < 0) turns++;
      (was = m), (x = f.x), (z = f.z);
    }
    expect(turns).toBeLessThan(2);
  });
  it("불려 온 적은 예순 칸 넘게 돌아야 해도 길을 찾는다", () => {
    const w = new World(mapOf("tor"), 1), nav = w.fight.nav, a = { x: 144.6, z: 88.4 }, b = { x: 196.4, z: 112.6 };
    const way = nav.way(1, a.x, a.z, w.floor(a.x, a.z), b.x, b.z, w.floor(b.x, b.z));
    expect(way).not.toBeNull();
    expect(way!.left).toBeGreaterThan(55);
  });
  it("놓친 상대의 옛 자리보다 눈앞의 상대를 노린다", () => {
    const g = play(field({ foes: [foe(20, 20, "orc", 0, SOUTH)], folk: [["surina", 20, 23]] })), s = g.recruit("surina"), [f] = g.foes(), grp = f.mind!.group;
    g.w.teleport(g.id, 20, 25);
    g.w.fight.engage(grp, g.me, false);
    grp.with.add(s.id);
    // 이끄는 사람은 멀리 사라졌고, 적은 그가 있던 자리에 서 있다
    grp.known.set(g.id, { x: f.x + 1, y: 0, z: f.z, tick: -999 });
    grp.known.set(s.id, { x: s.x, y: 0, z: s.z, tick: g.w.tick });
    f.mind!.foe = g.id;
    f.mind!.foeTil = 0;
    expect((g.w.fight as unknown as { targetOf(e: Ent): Ent | null }).targetOf(f)).toBe(s);
  });
});
