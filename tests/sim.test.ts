import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { HostSession } from "../src/net/session";
import { corners, heightAt, Ramp, type GameMap } from "../src/sim/map";
import { DT, type Snapshot } from "../src/sim/types";
import { BODY_RADIUS, RUN_SPEED, WALK_SPEED, World } from "../src/sim/world";

const map = createAmbushSite();

/** 시험용 빈 맵: 12 x 12 평지. 가장자리 한 줄은 막혀 있다. */
function flat(props: GameMap["props"] = []): GameMap {
  const w = 12, h = 12, solid = new Uint8Array(w * h);
  for (let z = 0; z < h; z++) for (let x = 0; x < w; x++) if (x === 0 || z === 0 || x === w - 1 || z === h - 1) solid[z * w + x] = 1;
  return {
    name: "시험", w, h, level: new Float32Array(w * h), ramp: new Uint8Array(w * h), solid, props, spawn: { x: 2, z: 2 }, ambient: [],
    groundAt: () => 0, roadOffset: () => 99, scorch: [], view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const me = (w: World, id: number) => w.snapshot().entities.find((e) => e.id === id)!;
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};

describe("맵", () => {
  it("같은 코드에서는 같은 맵이 나온다", () => {
    const b = createAmbushSite();
    expect(Array.from(b.level)).toEqual(Array.from(map.level));
    expect(b.props).toEqual(map.props);
  });

  it("시작 지점은 걸을 수 있는 평지다", () => {
    const { x, z } = map.spawn;
    expect(map.solid[Math.floor(z) * map.w + Math.floor(x)]).toBe(0);
    expect(heightAt(map, x, z)).toBe(0);
  });

  it("경사로는 남쪽 단과 북쪽 단을 잇는다", () => {
    let ramps = 0;
    for (let tz = 1; tz < map.h - 1; tz++)
      for (let tx = 0; tx < map.w; tx++) {
        if (map.ramp[tz * map.w + tx] !== Ramp.North) continue;
        ramps++;
        const c = corners(map, tx, tz);
        expect(c[2]).toBe(map.level[(tz + 1) * map.w + tx]);
        expect(c[0]).toBe(map.level[(tz - 1) * map.w + tx]);
        expect(c[0] - c[2]).toBe(1);
      }
    expect(ramps).toBeGreaterThan(0);
  });

  it("소품은 모두 맵 안에 있다", () => {
    for (const p of map.props) {
      expect(p.x).toBeGreaterThanOrEqual(0);
      expect(p.x).toBeLessThan(map.w);
      expect(p.z).toBeGreaterThanOrEqual(0);
      expect(p.z).toBeLessThan(map.h);
    }
  });
});

describe("이동", () => {
  it("걷기와 달리기 속도가 맞다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.setInput(id, { mx: 1, mz: 0, run: false });
    run(w, 30);
    expect(me(w, id).x - 2).toBeCloseTo(WALK_SPEED, 3);
    expect(me(w, id).speed).toBeCloseTo(WALK_SPEED, 3);
    w.teleport(id, 2, 2);
    w.setInput(id, { mx: 1, mz: 0, run: true });
    run(w, 30);
    expect(me(w, id).x - 2).toBeCloseTo(RUN_SPEED, 3);
  });

  it("대각선으로 가도 더 빠르지 않다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.setInput(id, { mx: 1, mz: 1, run: false });
    run(w, 30);
    const e = me(w, id);
    expect(Math.hypot(e.x - 2, e.z - 2)).toBeCloseTo(WALK_SPEED, 3);
  });

  it("벽에 비스듬히 부딪히면 벽을 타고 미끄러진다", () => {
    const w = new World(flat()), id = w.addPlayer();
    w.teleport(id, 3, 2);
    w.setInput(id, { mx: 1, mz: -1, run: false });
    run(w, 60);
    const e = me(w, id);
    expect(e.z).toBeGreaterThanOrEqual(1 + BODY_RADIUS - 1e-6);
    expect(e.z).toBeLessThan(1.5);
    expect(e.x).toBeGreaterThan(6);
    expect(e.speed).toBeGreaterThan(0);
  });

  it("소품을 뚫고 지나가지 못한다", () => {
    const rock = { kind: "rock", variant: 0, x: 6, z: 6, r: 0.5 };
    const w = new World(flat([rock])), id = w.addPlayer();
    w.teleport(id, 3, 6);
    w.setInput(id, { mx: 1, mz: 0, run: true });
    run(w, 90);
    const e = me(w, id);
    expect(e.x).toBeLessThanOrEqual(6 - 0.5 - BODY_RADIUS + 1e-6);
    expect(e.x).toBeGreaterThan(4.9);
    expect(e.speed).toBe(0);
  });

  it("절벽은 못 오르고 경사로로는 오른다", () => {
    const w = new World(map), id = w.addPlayer();
    // 절벽: 경사로가 없는 곳에서 북쪽으로. 단이 시작되는 줄 앞에서 멈춘다.
    let cliff = 19;
    while (map.level[cliff * map.w + 25] === 0) cliff--;
    w.teleport(id, 25.5, 19.5);
    w.setInput(id, { mx: 0, mz: -1, run: true });
    run(w, 90);
    expect(me(w, id).y).toBe(0);
    expect(me(w, id).z).toBeGreaterThanOrEqual(cliff + 1 + BODY_RADIUS - 1e-6);
    expect(me(w, id).z).toBeLessThan(cliff + 1.6);
    // 경사로: 오솔길을 따라 올라간다
    w.teleport(id, 20.5, 19.5);
    run(w, 90);
    expect(me(w, id).y).toBe(1);
  });

  it("절벽 위에서 아래로 떨어지지 않는다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 20.5, 14.5);
    w.setInput(id, { mx: 1, mz: 0, run: false });
    run(w, 60);
    expect(me(w, id).y).toBe(1);
    w.setInput(id, { mx: 0, mz: 1, run: true });
    run(w, 90);
    expect(me(w, id).y).toBe(1);
  });

  it("맵 가장자리의 숲으로는 못 들어간다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 12, 30);
    w.setInput(id, { mx: -1, mz: 0, run: true });
    run(w, 200);
    expect(me(w, id).x).toBeGreaterThanOrEqual(9 + BODY_RADIUS - 1e-6);
  });

  it("습격 현장의 어떤 소품과도 겹치지 않는다", () => {
    const w = new World(map), id = w.addPlayer();
    const wagon = map.props.find((p) => p.kind === "wagon")!;
    w.teleport(id, wagon.x - 4, wagon.z - 2.2);
    for (let i = 0; i < 400; i++) {
      w.setInput(id, { mx: Math.cos(i * 0.021), mz: Math.sin(i * 0.034) + 0.3, run: i % 50 < 25 });
      w.step();
      const e = me(w, id);
      for (const p of map.props) if (p.r > 0) expect(Math.hypot(e.x - p.x, e.z - p.z)).toBeGreaterThanOrEqual(p.r + BODY_RADIUS - 1e-6);
    }
  });

  it("얕은 개울은 건널 수 있다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 45, 26.5);
    w.setInput(id, { mx: 0, mz: 1, run: false });
    let wet = false;
    for (let i = 0; i < 150; i++) {
      w.step();
      if (me(w, id).y < 0) wet = true;
    }
    expect(wet).toBe(true);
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
    expect(out[0].events[0]).toMatchObject({ kind: "cast", fx: "holy/smite", y: 1 });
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
