import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { HostSession } from "../src/net/session";
import { Field } from "../src/sim/field";
import { heightAt, inBounds, solidTop, wallHeight, waterDepth, type GameMap, type PropInst, type Solid } from "../src/sim/map";
import { makeShape, uprightBox } from "../src/sim/shape";
import { DT, type SimEvent, type Snapshot } from "../src/sim/types";
import { BODY_RADIUS, BUSH_SLOW, FOOT_RADIUS, JUMP_HEIGHT, MAX_STEP, PROP_RADIUS, ROLL_COOLDOWN_TICKS, ROLL_DIST, ROLL_TICKS, RUN_SPEED, WALK_SPEED, World } from "../src/sim/world";

const map = createAmbushSite();

/**
 * 시험용 맵: 12 x 12 평지. 가장자리에서 1 안쪽까지만 걸을 수 있다.
 * ledge를 주면 z = 6을 따라 그 높이의 턱이 생긴다 (북쪽, 곧 z가 작은 쪽이 높다).
 */
function flat(props: PropInst[] = [], ledge = 0): GameMap {
  const w = 12, h = 12, zero = Field.constant(w, h, 0);
  return {
    id: "test",
    name: "시험", w, h, base: zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null,
    cliffs: ledge ? [{ f: Field.from(w, h, (_x, z) => 6 - z), bench: Field.constant(w, h, ledge), rise: Field.constant(w, h, ledge), reach: 30, box: { x0: -1, z0: -1, x1: w + 1, z1: h + 1 } }] : [],
    props, spawn: { x: 2, z: 2 }, ambient: [], paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
/** 네모난 소품 하나. top이 0이면 넘을 수 없고, 양수면 그 높이의 낮은 물건이다. */
const prop = (x: number, z: number, hx: number, top = 0, hz = hx): PropInst => ({
  kind: "crate", variant: 0, x, z, solid: { x, z, yaw: 0, scale: 1, shape: makeShape([uprightBox(hx, top || 2, hz)], { tall: !top }) },
});
/** (x, z) 둘레 r 안에서 물건이 가장 높은 곳. */
const highest = (s: Solid, x: number, z: number, r: number) => {
  let t = solidTop(s, x, z);
  for (let k = 1; k <= 3; k++) for (let i = 0; i < 24; i++) t = Math.max(t, solidTop(s, x + (Math.cos((i / 24) * Math.PI * 2) * r * k) / 3, z + (Math.sin((i / 24) * Math.PI * 2) * r * k) / 3));
  return t;
};
const me = (w: World, id: number) => w.snapshot().entities.find((e) => e.id === id)!;
/** n틱을 돌리고 그동안 일어난 일을 모은다. */
const run = (w: World, n: number) => {
  const events: SimEvent[] = [];
  for (let i = 0; i < n; i++) {
    w.step();
    events.push(...w.snapshot().events);
  }
  return events;
};
/** 그 자리들을 차례로 향해 걷는다. */
function walkTo(w: World, id: number, points: number[][], runKey = false): void {
  for (const [tx, tz] of points)
    for (let i = 0; i < 400; i++) {
      const e = me(w, id), dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
      if (d < 0.25) break;
      w.setInput(id, { mx: dx / d, mz: dz / d, run: runKey });
      w.step();
    }
  w.setInput(id, { mx: 0, mz: 0, run: false });
}

describe("맵", () => {
  it("같은 코드에서는 같은 맵이 나온다", () => {
    const b = createAmbushSite();
    expect(Array.from(b.base.data)).toEqual(Array.from(map.base.data));
    expect(Array.from(b.cliffs[0].f.data)).toEqual(Array.from(map.cliffs[0].f.data));
    expect(b.props).toEqual(map.props);
  });

  it("시작 지점은 걸을 수 있는 마른 땅이다", () => {
    const { x, z } = map.spawn;
    expect(inBounds(map, x, z)).toBe(true);
    expect(waterDepth(map, x, z)).toBeLessThan(0);
  });

  it("높이는 암벽에서만 끊기고 나머지는 완만하게 이어진다", () => {
    // 벽을 건너지 않는 짧은 걸음에서는 높이가 조금만 변한다. 한 점만 튀어 오른 곳도 없어야 한다.
    for (let i = 0; i < 6000; i++) {
      const x = 9 + ((i * 7919) % 4200) / 100, z = 6 + ((i * 104729) % 3000) / 100, x2 = x + 0.1, z2 = z + 0.1;
      if (map.cliffs.some((c) => c.f.at(x, z) > 0 !== c.f.at(x2, z2) > 0 && Math.max(c.rise.at(x, z), c.rise.at(x2, z2)) > 0)) continue;
      expect(Math.abs(heightAt(map, x2, z2) - heightAt(map, x, z))).toBeLessThan(0.2);
    }
  });

  it("암벽은 양 끝에서 땅에 묻힌다", () => {
    // 길가의 암벽들은 가운데가 사람 키를 넘고, 끝에서는 벽이 없어 걸어 돌아갈 수 있다
    for (const k of [0, 1, 2, 3, 4]) {
      const c = map.cliffs[k];
      let tall = 0, none = 0;
      for (let x = 0; x < map.w; x += 0.25)
        for (let z = 0; z < map.h; z += 0.25) {
          if (Math.abs(c.f.at(x, z)) > 0.2) continue;
          tall = Math.max(tall, wallHeight(c, x, z));
          if (wallHeight(c, x, z) === 0) none++;
        }
      expect(tall).toBeGreaterThan(1.2);
      expect(none).toBeGreaterThan(0);
    }
  });

  it("소품은 모두 맵 안에 있고, 부딪히는 범위는 그림 곁에 있다", () => {
    for (const p of map.props) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(map.w);
      expect(p.z).toBeGreaterThanOrEqual(0);
      expect(p.z).toBeLessThan(map.h);
      if (p.solid) expect(Math.hypot(p.solid.x - p.x, p.solid.z - p.z)).toBeLessThan(1);
    }
  });
});

describe("이동", () => {
  it("걷기와 달리기 속도가 맞다", () => {
    const w = new World(flat()), id = w.addPlayer();
    // 처음 몇 틱은 빨라지는 동안이라 빼고 잰다
    for (const [go, v] of [[false, WALK_SPEED], [true, RUN_SPEED]] as const) {
      w.teleport(id, 2, 2);
      w.setInput(id, { mx: 1, mz: 0, run: go });
      run(w, 6);
      const x = me(w, id).x;
      run(w, 30);
      expect(me(w, id).x - x).toBeCloseTo(v, 3);
      expect(me(w, id).speed).toBeCloseTo(v, 3);
    }
  });

  it("대각선으로 가도 더 빠르지 않다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.setInput(id, { mx: 1, mz: 1, run: false });
    run(w, 6);
    const { x, z } = me(w, id);
    run(w, 30);
    const e = me(w, id);
    expect(Math.hypot(e.x - x, e.z - z)).toBeCloseTo(WALK_SPEED, 3);
  });

  it("벽에 비스듬히 부딪히면 벽을 타고 미끄러진다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.teleport(id, 3, 2);
    w.setInput(id, { mx: 1, mz: -1, run: false });
    run(w, 60);
    const e = me(w, id);
    expect(e.z).toBeGreaterThanOrEqual(1 + BODY_RADIUS - 1e-6);
    expect(e.z).toBeLessThan(1.5);
    expect(e.x).toBeGreaterThan(5.5);
    expect(e.speed).toBeGreaterThan(0);
  });

  it("키 큰 소품을 뚫고 지나가지 못한다", () => {
    const tree = prop(6, 6, 0.5);
    const w = new World(flat([tree])), id = w.addPlayer();
    w.teleport(id, 3, 6);
    w.setInput(id, { mx: 1, mz: 0, run: true });
    for (let i = 0; i < 90; i++) {
      w.step();
      expect(me(w, id).x).toBeLessThanOrEqual(6 - 0.5 - PROP_RADIUS + 1e-6);
    }
    // 정면으로 달려들면 그 앞에서 막힌다. 뛰어도 넘지 못한다.
    expect(me(w, id).x).toBeGreaterThan(4.9);
    w.act(id, { kind: "jump" });
    run(w, 40);
    expect(me(w, id).x).toBeLessThan(6);
  });

  it("길쭉한 소품은 길쭉한 대로 막는다", () => {
    // 동서로 누운 통나무: 가운데뿐 아니라 양 끝 쪽에서도 막힌다
    const log = prop(6, 6, 1.4, 0, 0.2);
    for (const x of [5, 6, 7]) {
      const w = new World(flat([log])), id = w.addPlayer();
      w.teleport(id, x, 4);
      w.setInput(id, { mx: 0, mz: 1, run: false });
      run(w, 60);
      expect(me(w, id).z).toBeLessThan(6 - 0.2 - PROP_RADIUS + 0.01);
    }
    // 끝을 벗어나면 지나간다
    const w = new World(flat([log])), id = w.addPlayer();
    w.teleport(id, 8.2, 4);
    w.setInput(id, { mx: 0, mz: 1, run: false });
    run(w, 60);
    expect(me(w, id).z).toBeGreaterThan(7);
  });

  it("낮은 물건은 걸어서는 못 넘고, 뛰면 올라선다", () => {
    const crate = prop(6, 6, 0.45, 0.5);
    const w = new World(flat([crate])), id = w.addPlayer();
    w.teleport(id, 4.6, 6);
    w.setInput(id, { mx: 1, mz: 0, run: false });
    run(w, 40);
    expect(me(w, id).x).toBeLessThan(6 - 0.45 - PROP_RADIUS + 0.01);
    expect(me(w, id).y).toBeCloseTo(0, 5);
    // 뛰어서 위에 내려선다
    w.act(id, { kind: "jump" });
    run(w, 9);
    w.setInput(id, { mx: 0, mz: 0, run: false });
    run(w, 30);
    const e = me(w, id);
    expect(e.y).toBeCloseTo(0.5, 5);
    expect(e.act).toBe("none");
    // 걸어서 내려온다
    w.setInput(id, { mx: 1, mz: 0, run: false });
    run(w, 40);
    expect(me(w, id).y).toBeCloseTo(0, 5);
  });

  it("사람 키만 한 벽은 뛰어도 못 오르고, 낮은 턱은 뛰어서 오른다", () => {
    for (const [ledge, climbs] of [[2, false], [0.6, true]] as const) {
      const w = new World(flat([], ledge)), id = w.addPlayer();
      w.teleport(id, 6, 7.2);
      w.setInput(id, { mx: 0, mz: -1, run: false });
      run(w, 30);
      // 걸어서는 어느 쪽도 못 오른다
      expect(me(w, id).z).toBeGreaterThan(6);
      expect(me(w, id).y).toBeCloseTo(0, 5);
      w.act(id, { kind: "jump" });
      run(w, 40);
      if (climbs) {
        expect(me(w, id).z).toBeLessThan(6);
        expect(me(w, id).y).toBeCloseTo(heightAt(w.map, 6, me(w, id).z), 5);
        expect(me(w, id).y).toBeGreaterThan(ledge * 0.9);
      } else {
        expect(me(w, id).z).toBeGreaterThan(6);
        expect(me(w, id).y).toBeCloseTo(0, 5);
      }
    }
  });

  it("높은 벼랑에서는 걸어서 떨어지지 않고, 뛰면 내려간다", () => {
    const w = new World(flat([], 2)), id = w.addPlayer();
    w.teleport(id, 6, 4.5);
    expect(me(w, id).y).toBeGreaterThan(1.9);
    w.setInput(id, { mx: 0, mz: 1, run: true });
    run(w, 60);
    expect(me(w, id).z).toBeLessThan(6);
    expect(me(w, id).y).toBeGreaterThan(1.9);
    // 비스듬히 달려도 벼랑 끝을 타고 미끄러질 뿐이다
    w.setInput(id, { mx: 1, mz: 1, run: true });
    run(w, 30);
    expect(me(w, id).z).toBeLessThan(6);
    expect(me(w, id).x).toBeGreaterThan(7);
    // 뛰어내린다: 높은 데서 떨어졌다는 표시가 붙는다
    w.setInput(id, { mx: 0, mz: 1, run: true });
    w.act(id, { kind: "jump" });
    const events = run(w, 60);
    expect(me(w, id).z).toBeGreaterThan(6);
    expect(me(w, id).y).toBeCloseTo(0, 5);
    const land = events.find((e) => e.kind === "land");
    expect(land).toMatchObject({ kind: "land", hard: true, wet: false });
  });

  it("낮은 턱에서는 걸어서 내려선다", () => {
    const w = new World(flat([], 0.6)), id = w.addPlayer();
    w.teleport(id, 6, 5);
    w.setInput(id, { mx: 0, mz: 1, run: false });
    const events = run(w, 60);
    expect(me(w, id).z).toBeGreaterThan(6.5);
    expect(me(w, id).y).toBeCloseTo(0, 5);
    expect(events.find((e) => e.kind === "land")).toMatchObject({ hard: false });
  });

  it("제자리 점프는 정해진 높이까지 올랐다 내려온다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.act(id, { kind: "jump" });
    let peak = 0, air = 0;
    const events: SimEvent[] = [];
    for (let i = 0; i < 40; i++) {
      w.step();
      events.push(...w.snapshot().events);
      const e = me(w, id);
      peak = Math.max(peak, e.y);
      if (e.act === "jump") air++;
    }
    expect(peak).toBeGreaterThan(JUMP_HEIGHT * 0.9);
    expect(peak).toBeLessThanOrEqual(JUMP_HEIGHT + 0.02);
    expect(air).toBeGreaterThan(10);
    expect(me(w, id).y).toBeCloseTo(0, 5);
    expect(events.map((e) => e.kind)).toEqual(["jump", "land"]);
    // 공중에서는 다시 뛰지 못한다
    w.act(id, { kind: "jump" });
    run(w, 3);
    w.act(id, { kind: "jump" });
    expect(run(w, 40).filter((e) => e.kind === "jump")).toHaveLength(0);
  });

  it("구르기는 정해진 거리를 가고, 처음 한동안은 공격을 피하며, 곧바로 다시 구르지 못한다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.teleport(id, 3, 6);
    w.setInput(id, { mx: 1, mz: 0, run: false });
    w.act(id, { kind: "roll" });
    w.setInput(id, { mx: 0, mz: 0, run: false });
    w.step();
    expect(me(w, id)).toMatchObject({ act: "roll", safe: true });
    run(w, ROLL_TICKS - 2);
    expect(me(w, id).act).toBe("roll");
    expect(me(w, id).safe).toBe(false);
    w.step();
    expect(me(w, id).x - 3).toBeCloseTo(ROLL_DIST, 3);
    w.step();
    expect(me(w, id).act).toBe("none");
    // 쉬는 동안에는 구르기가 나가지 않는다
    w.act(id, { kind: "roll" });
    expect(run(w, 2).filter((e) => e.kind === "roll")).toHaveLength(0);
    run(w, ROLL_COOLDOWN_TICKS);
    w.act(id, { kind: "roll" });
    expect(run(w, 2).filter((e) => e.kind === "roll")).toHaveLength(1);
  });

  it("암벽은 걸어서 못 오르고, 오솔길로는 언덕 위까지 오른다", () => {
    const w = new World(map), id = w.addPlayer();
    // 길에서 북쪽으로 곧장 가면 암벽 앞에서 막힌다
    w.teleport(id, 31, 21.5);
    const y0 = me(w, id).y;
    w.setInput(id, { mx: 0, mz: -1, run: true });
    run(w, 120);
    expect(map.cliffs[1].f.at(me(w, id).x, me(w, id).z)).toBeLessThan(0);
    expect(me(w, id).y - y0).toBeLessThan(1);
    // 오솔길을 따라가면 암벽 사이의 골로 꼭대기까지 간다. 길은 고르게 오른다.
    w.teleport(id, 20.6, 22.6);
    const low = me(w, id).y;
    let prev = low, steepest = 0;
    for (const p of [[20.3, 20.6], [21.0, 18.2], [21.3, 16.0], [22.8, 14.7], [26.2, 14.3], [29.2, 13.8], [30.3, 11.7], [30.0, 9.6], [27.6, 8.7], [24.6, 8.9]]) {
      walkTo(w, id, [p]);
      expect(Math.hypot(me(w, id).x - p[0], me(w, id).z - p[1])).toBeLessThan(0.3);
      steepest = Math.max(steepest, me(w, id).y - prev);
      prev = me(w, id).y;
    }
    expect(me(w, id).y - low).toBeGreaterThan(4.5);
    expect(steepest).toBeLessThan(1);
  });

  it("맵 가장자리의 숲으로는 못 들어간다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 12, 30);
    w.setInput(id, { mx: -1, mz: 0, run: true });
    run(w, 200);
    expect(inBounds(map, me(w, id).x - BODY_RADIUS, me(w, id).z)).toBe(true);
    expect(me(w, id).x).toBeLessThan(11);
  });

  it("낮은 물건 위에서는 발밑에 늘 윗면이 닿아 있다", () => {
    // 어느 쪽 가장자리로 걸어 나가도, 공중에 뜬 채 서 있는 자리가 없다
    const crate = prop(6, 6, 0.3, 0.5);
    for (let k = 0; k < 16; k++) {
      const w = new World(flat([crate])), id = w.addPlayer(), a = (k / 16) * Math.PI * 2;
      w.teleport(id, 6, 6);
      expect(me(w, id).y).toBeCloseTo(0.5, 5);
      w.setInput(id, { mx: Math.cos(a) * 0.2, mz: Math.sin(a) * 0.2, run: false });
      for (let i = 0; i < 60; i++) {
        w.step();
        const e = me(w, id);
        if (e.act === "none" && e.y > 0.01) expect(highest(crate.solid!, e.x, e.z, FOOT_RADIUS + 0.01)).toBeCloseTo(e.y, 5);
      }
      expect(me(w, id).y).toBeCloseTo(0, 5);
    }
  });

  it("덤불은 헤치고 지나가되 느려진다", () => {
    const bush = prop(6, 6, 0.4, 0.45);
    bush.solid!.shape.soft = true;
    const w = new World(flat([bush])), id = w.addPlayer();
    w.teleport(id, 4.5, 6);
    w.setInput(id, { mx: 1, mz: 0, run: true });
    let slowest = 99;
    for (let i = 0; i < 25; i++) {
      w.step();
      expect(me(w, id).y).toBeCloseTo(0, 5);
      if (i > 5) slowest = Math.min(slowest, me(w, id).speed);
    }
    expect(slowest).toBeCloseTo(RUN_SPEED * BUSH_SLOW, 3);
    expect(me(w, id).x).toBeGreaterThan(7);
    expect(me(w, id).speed).toBeCloseTo(RUN_SPEED, 3);
    // 맵의 덤불도 모두 그렇다
    expect(map.props.filter((p) => p.kind === "bush" && p.solid).every((p) => p.solid!.shape.soft)).toBe(true);
  });

  it("바위와 상자 위에 서면 모델의 윗면을 딛는다", () => {
    for (const kind of ["rock", "crate", "barrel", "barrelDown", "log", "stump"]) {
      const s = map.props.find((p) => p.kind === kind && p.solid && inBounds(map, p.x, p.z))!.solid!, w = new World(map), id = w.addPlayer();
      const base = heightAt(map, s.x, s.z), top = highest(s, s.x, s.z, s.shape.reach);
      expect(top).toBeGreaterThan(0.1);
      expect(top).toBeLessThan(0.9);
      w.teleport(id, s.x, s.z);
      const y = me(w, id).y;
      run(w, 10);
      expect(me(w, id).y).toBeCloseTo(y, 5);
      expect(y - base).toBeLessThanOrEqual(top + 1e-6);
      expect(y - base).toBeGreaterThan(top * 0.5);
    }
  });

  it("습격 현장을 헤집고 다녀도 소품에 파묻히거나 공중에 서지 않는다", () => {
    const wagon = map.props.find((p) => p.kind === "wagon")!, knoll = map.props.filter((p) => p.kind === "rock" && Math.hypot(p.x - 34, p.z - 29) < 5)[0];
    let onProp = 0;
    for (const [sx, sz] of [[wagon.x - 4, wagon.z - 2.2], [knoll.x + 1, knoll.z + 1.5]]) {
      const w = new World(map), id = w.addPlayer();
      w.teleport(id, sx, sz);
      let sunk = 0;
      for (let i = 0; i < 900; i++) {
        w.setInput(id, { mx: Math.cos(i * 0.021), mz: Math.sin(i * 0.034) + 0.1, run: i % 50 < 25 });
        if (i % 31 === 0) w.act(id, { kind: i % 4 ? "jump" : "roll" });
        w.step();
        const e = me(w, id), near = map.props.filter((p) => p.solid && !p.solid.shape.soft && Math.hypot(p.solid.x - e.x, p.solid.z - e.z) < p.solid.shape.reach * p.solid.scale + 0.3);
        // 몸의 한가운데가 물건 속에 들어가 있으면 안 된다
        if (near.some((p) => heightAt(map, p.solid!.x, p.solid!.z) + solidTop(p.solid!, e.x, e.z) > e.y + MAX_STEP + 0.01)) sunk++;
        if (e.act !== "none") continue;
        const ground = Math.max(heightAt(map, e.x, e.z), ...near.map((p) => heightAt(map, p.solid!.x, p.solid!.z) + highest(p.solid!, e.x, e.z, FOOT_RADIUS + 0.01)));
        expect(e.y - ground).toBeLessThan(0.02);
        if (e.y > heightAt(map, e.x, e.z) + 0.05) onProp++;
      }
      expect(sunk).toBe(0);
    }
    expect(onProp).toBeGreaterThan(0);
  });

  it("개울은 걸어서 건널 수 있고, 물속에서는 느려진다", () => {
    const w = new World(map), id = w.addPlayer();
    // 나무나 바위가 없는 자리에서 출발한다
    let sx = 44;
    while (map.props.some((p) => p.solid && Math.hypot(p.solid.x - sx, p.solid.z - 26) < p.solid.shape.reach + 0.6)) sx += 0.5;
    w.teleport(id, sx, 26);
    w.setInput(id, { mx: 0, mz: 1, run: false });
    let wet = false, slow = false;
    for (let i = 0; i < 200; i++) {
      w.step();
      const e = me(w, id);
      if (waterDepth(map, e.x, e.z) > 0.15) {
        wet = true;
        if (e.speed > 0 && e.speed < WALK_SPEED * 0.9) slow = true;
      }
    }
    expect(wet).toBe(true);
    expect(slow).toBe(true);
  });
});

describe("세션", () => {
  it("같은 입력은 같은 결과를 낸다", () => {
    const play = () => {
      const s = new HostSession(createAmbushSite());
      const out: Snapshot[] = [];
      s.onSnapshot = (snap) => out.push(snap);
      for (let i = 0; i < 300; i++) {
        s.sendInput({ mx: Math.sin(i * 0.05), mz: Math.cos(i * 0.031), run: i % 90 < 40 });
        if (i === 100) s.sendAction({ kind: "cast", fx: "fire/flame-pillar", x: 24, z: 22 });
        if (i % 45 === 10) s.sendAction({ kind: i % 2 ? "roll" : "jump" });
        s.advance(DT);
      }
      return out;
    };
    expect(play()).toEqual(play());
  });

  it("시전은 그 틱의 스냅샷에 한 번만 실린다", () => {
    const s = new HostSession(map);
    const out: Snapshot[] = [];
    s.onSnapshot = (snap) => out.push(snap);
    s.sendAction({ kind: "cast", fx: "holy/smite", x: 25.5, z: 15.5 });
    s.advance(DT * 3.001);
    expect(out).toHaveLength(3);
    expect(out[0].events).toHaveLength(1);
    expect(out[0].events[0]).toMatchObject({ kind: "cast", fx: "holy/smite", y: heightAt(map, 25.5, 15.5) });
    expect(out[1].events).toHaveLength(0);
  });

  it("틱은 실제 시간과 무관하게 일정한 간격으로 돈다", () => {
    const s = new HostSession(map);
    let n = 0;
    s.onSnapshot = () => n++;
    for (let i = 0; i < 100; i++) s.advance(0.0101);
    expect(n).toBe(30);
    // 오래 멈췄다 돌아와도 몰아서 돌리지 않는다
    n = 0;
    s.advance(10);
    expect(n).toBeLessThanOrEqual(5);
  });
});
