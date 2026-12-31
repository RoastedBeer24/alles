// 조작감과 물건의 움직임: 몸의 무게, 이르게 누른 조작, 벽을 타는 걸음, 치우쳐 밀린 상자, 발에 차인 통.
import { describe, expect, it } from "vitest";
import type { Action } from "../src/sim/types";
import { ROLL_TICKS, RUN_SPEED, WALK_SPEED, type Ent, type World } from "../src/sim/world";
import type { Thing } from "../src/sim/things";
import { play } from "./stage";

/** 아무도 없는 너른 자리. */
let spot: [number, number] | null = null;
/** 동쪽으로 일곱 칸이 평평하게 트인 자리를 찾는다. */
const flat = (w: World): [number, number] => {
  for (let z = 4; z < w.map.h - 4; z += 0.5) for (let x = 4; x < w.map.w - 11; x += 0.5) {
    const y = w.floor(x, z);
    let ok = true;
    for (let i = -4; i <= 28 && ok; i++) for (let j = -3; j <= 3 && ok; j++) ok = Math.abs(w.floor(x + i / 4, z + j / 4) - y) < 0.05 && w.clear(x + i / 4, z + j / 4, y);
    if (ok && w.depth(x, z) <= 0) return [x, z];
  }
  throw new Error("트인 자리가 없다");
};
let X = 0, Z = 0;
const open = () => {
  const g = play("ambush"), w = g.w;
  for (const e of [...w.ents.values()]) if (e !== g.me) w.ents.delete(e.id);
  w.fight.groups.length = 0;
  [X, Z] = spot ??= flat(w);
  w.teleport(g.id, X, Z);
  g.run(2);
  return g;
};
const speeds = (w: World, me: Ent, n: number) => Array.from({ length: n }, () => (w.step(), me.speed));

describe("몸의 무게", () => {
  it("달리기까지, 그리고 멈추기까지 두어 틱이 걸린다. 0.2초를 넘지는 않는다", () => {
    const { w, id, me } = open();
    w.setInput(id, { mx: 1, mz: 0, run: true, ax: 0, az: 0 });
    const up = speeds(w, me, 6);
    expect(up[0]).toBeGreaterThan(1);
    expect(up[0]).toBeLessThan(RUN_SPEED * 0.6);
    expect(up[5]).toBeCloseTo(RUN_SPEED, 1);
    w.setInput(id, { mx: 0, mz: 0, run: false, ax: 0, az: 0 });
    const down = speeds(w, me, 6);
    expect(down[0]).toBeGreaterThan(0.5);
    expect(down[4]).toBe(0);
  });

  it("구르던 힘이 걸음으로 이어진다", () => {
    const { w, id, me } = open();
    w.setInput(id, { mx: 1, mz: 0, run: false, ax: 0, az: 0 });
    speeds(w, me, 6);
    w.act(id, { kind: "roll" });
    const v = speeds(w, me, ROLL_TICKS + 3);
    expect(Math.min(...v.slice(1))).toBeGreaterThan(WALK_SPEED * 0.6);
  });

  it("떠 있는 동안에는 홱 돌아서지 못한다", () => {
    const { w, id, me } = open();
    w.setInput(id, { mx: 1, mz: 0, run: true, ax: 0, az: 0 });
    speeds(w, me, 6);
    w.act(id, { kind: "jump" });
    w.step();
    w.setInput(id, { mx: -1, mz: 0, run: true, ax: 0, az: 0 });
    const x = me.x;
    w.step(), w.step(), w.step();
    expect(me.grounded).toBe(false);
    expect(me.x).toBeGreaterThan(x);
  });
});

describe("이르게 누른 조작", () => {
  const early = (a: Action, before: Action, wait: number) => {
    const { w, id, me } = open(), seen: string[] = [];
    w.act(id, before);
    for (let i = 0; i < 45; i++) {
      if (i === wait) w.act(id, a);
      w.step();
      for (const e of w.snapshot().events) if ("by" in e && e.by === id) seen.push(e.kind);
      if (i > wait && seen.filter((k) => k === a.kind).length > (before.kind === a.kind ? 1 : 0)) return { at: i, me };
    }
    return null;
  };
  it("내려앉기 직전에 누른 점프는 땅에 닿자마자 나간다", () => {
    expect(early({ kind: "jump" }, { kind: "jump" }, 14)).toBeTruthy();
  });
  it("한참 전에 누른 것까지 쌓아 두지는 않는다", () => {
    expect(early({ kind: "jump" }, { kind: "jump" }, 4)).toBeNull();
  });
  it("구르는 끝에 누른 점프도 나간다", () => {
    expect(early({ kind: "jump" }, { kind: "roll" }, ROLL_TICKS - 3)).toBeTruthy();
  });
});

describe("물건", () => {
  const put = (kind: Thing["kind"], yaw = 0) => {
    const g = open(), x = X + 1.2, z = Z, all = g.w.things as unknown as { all: Map<number, Thing>; lift(t: Thing): void; settle(t: Thing): void }, t = [...all.all.values()].find((q) => q.kind === kind)!;
    all.lift(t);
    Object.assign(t, { x, z, y: g.w.floor(x, z), yaw, hp: 1e6 });
    all.settle(t);
    return { ...g, t };
  };
  const rest = (w: World, t: Thing, n = 120) => { for (let i = 0; i < n; i++) if ((w.step(), t.state === "rest")) return true; return false; };

  it("한쪽으로 치우쳐 밀면 돌면서 밀리고, 가운데를 밀면 곧게 밀린다", () => {
    for (const [off, turns] of [[0, false], [0.22, true]] as const) {
      const { w, id, t } = put("crate");
      w.teleport(id, X + 0.4, Z + off);
      w.things.press(t, 1, 0, 1, id);
      expect(rest(w, t)).toBe(true);
      expect(t.x).toBeGreaterThan(X + 1.7);
      expect(Math.abs(t.yaw) > 0.1).toBe(turns);
    }
  });

  it("던진 상자는 구르던 쪽으로 넘어가 바로 선 뒤에 멎는다", () => {
    const { w, id, me, t } = put("crate"), all = w.things as unknown as { lift(t: Thing): void };
    all.lift(t);
    Object.assign(t, { state: "held", by: id });
    me.hold = t.id;
    w.things.toss(me, X + 3.5, Z);
    let last = 0, back = 0;
    for (let i = 0; i < 120 && (t.state as string) !== "rest"; i++) {
      w.step();
      if ((t.state as string) !== "rest" && t.spin < last - 0.01 && t.spin !== 0) back++;
      last = t.spin;
    }
    expect(t.state).toBe("rest");
    expect(t.spin).toBe(0);
    expect(back).toBe(0);
  });

  it("누운 통은 달려가 부딪히면 구르고, 결국 멎는다", () => {
    const { w, id, t } = put("barrelDown", Math.PI / 2);
    w.teleport(id, X, Z);
    w.setInput(id, { mx: 1, mz: 0, run: true, ax: 0, az: 0 });
    for (let i = 0; i < 12; i++) w.step();
    w.setInput(id, { mx: 0, mz: 0, run: false, ax: 0, az: 0 });
    expect(rest(w, t, 300)).toBe(true);
    expect(t.x).toBeGreaterThan(X + 2.2);
  });
});
