import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { HostSession } from "../src/net/session";
import { Field } from "../src/sim/field";
import { heightAt, inBounds, waterDepth, type GameMap } from "../src/sim/map";
import { DT, type Snapshot } from "../src/sim/types";
import { BODY_RADIUS, RUN_SPEED, WALK_SPEED, World } from "../src/sim/world";

const map = createAmbushSite();
/** 첫째 절벽: 길이 있는 아랫단과 그 위의 단을 가른다. */
const cliffA = map.cliffs[0];

/** 시험용 빈 맵: 12 x 12 평지. 가장자리에서 1 안쪽까지만 걸을 수 있다. */
function flat(props: GameMap["props"] = []): GameMap {
  const w = 12, h = 12, zero = Field.constant(w, h, 0);
  return {
    name: "시험", w, h, base: zero, cliffs: [], bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null,
    props, spawn: { x: 2, z: 2 }, ambient: [], paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const me = (w: World, id: number) => w.snapshot().entities.find((e) => e.id === id)!;
const run = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};

describe("맵", () => {
  it("같은 코드에서는 같은 맵이 나온다", () => {
    const b = createAmbushSite();
    expect(Array.from(b.base.data)).toEqual(Array.from(map.base.data));
    expect(Array.from(b.cliffs[0].f.data)).toEqual(Array.from(cliffA.f.data));
    expect(b.props).toEqual(map.props);
  });

  it("시작 지점은 걸을 수 있는 마른 땅이다", () => {
    const { x, z } = map.spawn;
    expect(inBounds(map, x, z)).toBe(true);
    expect(waterDepth(map, x, z)).toBeLessThan(0);
    expect(cliffA.f.at(x, z)).toBeLessThan(-1);
  });

  it("높이는 절벽선에서만 끊기고 나머지는 완만하게 이어진다", () => {
    // 절벽선을 건너지 않는 짧은 걸음에서는 높이가 조금만 변한다
    for (let i = 0; i < 4000; i++) {
      const x = 9 + ((i * 7919) % 4200) / 100, z = 8 + ((i * 104729) % 2800) / 100, x2 = x + 0.1, z2 = z + 0.1;
      if (map.cliffs.some((c) => c.f.at(x, z) > 0 !== c.f.at(x2, z2) > 0)) continue;
      expect(Math.abs(heightAt(map, x2, z2) - heightAt(map, x, z))).toBeLessThan(0.12);
    }
  });

  it("오솔길이 넘는 자리에서는 절벽이 비탈이 된다", () => {
    let soft = 0, hard = 0;
    for (let x = 10; x < 50; x += 0.25)
      for (let z = 14; z < 20; z += 0.25) {
        if (Math.abs(cliffA.f.at(x, z)) > 0.15) continue;
        if (cliffA.soft.at(x, z) > 0.95) soft++;
        else if (cliffA.soft.at(x, z) < 0.05) hard++;
      }
    expect(soft).toBeGreaterThan(0);
    expect(hard).toBeGreaterThan(soft);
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
    expect(e.x).toBeGreaterThan(5.5);
    expect(e.speed).toBeGreaterThan(0);
  });

  it("소품을 뚫고 지나가지 못한다", () => {
    const rock = { kind: "rock", variant: 0, x: 6, z: 6, r: 0.5 };
    const w = new World(flat([rock])), id = w.addPlayer();
    w.teleport(id, 3, 6);
    w.setInput(id, { mx: 1, mz: 0, run: true });
    for (let i = 0; i < 90; i++) {
      w.step();
      const e = me(w, id);
      expect(Math.hypot(e.x - 6, e.z - 6)).toBeGreaterThanOrEqual(0.5 + BODY_RADIUS - 1e-6);
    }
    // 정면으로 달려들면 그 앞에서 막힌다
    expect(me(w, id).x).toBeGreaterThan(4.9);
    expect(me(w, id).x).toBeLessThan(6);
  });

  it("절벽은 못 오르고 비탈길로는 오른다", () => {
    const w = new World(map), id = w.addPlayer();
    // 절벽: 오솔길에서 떨어진 곳에서 북쪽으로. 벽 앞에서 멈춘다.
    w.teleport(id, 27, 21);
    const y0 = me(w, id).y;
    w.setInput(id, { mx: 0, mz: -1, run: true });
    run(w, 90);
    expect(me(w, id).z).toBeLessThan(20);
    expect(cliffA.f.at(me(w, id).x, me(w, id).z)).toBeLessThan(0);
    expect(me(w, id).y - y0).toBeLessThan(0.4);
    // 비탈길: 오솔길을 따라 올라간다
    w.teleport(id, 20.4, 21);
    const low = me(w, id).y;
    for (const [tx, tz] of [[20.2, 19.6], [20.9, 16.6], [22.2, 14.9], [25, 14.4]]) {
      for (let i = 0; i < 200; i++) {
        const e = me(w, id), dx = tx - e.x, dz = tz - e.z, d = Math.hypot(dx, dz);
        if (d < 0.3) break;
        w.setInput(id, { mx: dx / d, mz: dz / d, run: false });
        w.step();
      }
    }
    expect(cliffA.f.at(me(w, id).x, me(w, id).z)).toBeGreaterThan(1.5);
    expect(me(w, id).y - low).toBeGreaterThan(0.7);
  });

  it("절벽 위에서 아래로 떨어지지 않는다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 27, 15.5);
    expect(cliffA.f.at(27, 15.5)).toBeGreaterThan(0);
    w.setInput(id, { mx: 0, mz: 1, run: true });
    run(w, 90);
    expect(cliffA.f.at(me(w, id).x, me(w, id).z)).toBeGreaterThan(0);
    // 비스듬히 달려도 벽을 타고 미끄러질 뿐 넘어가지 않는다
    w.setInput(id, { mx: 1, mz: 1, run: true });
    run(w, 90);
    expect(cliffA.f.at(me(w, id).x, me(w, id).z)).toBeGreaterThan(0);
    expect(me(w, id).x).toBeGreaterThan(28);
  });

  it("맵 가장자리의 숲으로는 못 들어간다", () => {
    const w = new World(map), id = w.addPlayer();
    w.teleport(id, 12, 30);
    w.setInput(id, { mx: -1, mz: 0, run: true });
    run(w, 200);
    expect(inBounds(map, me(w, id).x - BODY_RADIUS, me(w, id).z)).toBe(true);
    expect(me(w, id).x).toBeLessThan(11);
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
    // 나무나 바위가 없는 자리에서 출발한다
    let sx = 44;
    while (map.props.some((p) => p.r > 0 && Math.hypot(p.x - sx, p.z - 26) < p.r + 0.6)) sx += 0.5;
    w.teleport(id, sx, 26);
    w.setInput(id, { mx: 0, mz: 1, run: false });
    let wet = false;
    for (let i = 0; i < 150; i++) {
      w.step();
      if (waterDepth(map, me(w, id).x, me(w, id).z) > 0.1) wet = true;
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
