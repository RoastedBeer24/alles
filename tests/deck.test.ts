import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { leapTo } from "../src/sim/aim";
import { deckAt, footing } from "../src/sim/deck";
import { heightAt } from "../src/sim/map";
import type { MapId } from "../src/maps";
import { play, reopen } from "./stage";

/** 첫 지역의 큰 다리 한가운데. 밑은 강이다. */
const X = 270, Z = 166.9;

describe("다리 위", () => {
  it("발판의 높이는 몸이 딛는 높이와 같다", () => {
    for (const id of ["wilds", "lair", "phandalin", "castle", "forest", "tor"] as MapId[]) {
      const { w, run } = play(id);
      if (id === "castle") w.party.flags.add("bridge_down"), run(10);
      let seen = 0;
      for (const p of w.map.props) {
        if (!/^(bridge|hangbridge|pier|sluice|deck|toppled)$/.test(p.kind) || !p.solid) continue;
        const { x, z } = p.solid, d = deckAt(w.map, x, z, w.party.flags);
        expect(d).not.toBeNull();
        expect(Math.abs(w.floor(x, z, true) - d!)).toBeLessThan(0.2);
        seen++;
      }
      expect(seen).toBeGreaterThan(2);
    }
  });

  it("들어 올린 다리는 발판이 아니다", () => {
    const m = mapOf("castle"), p = m.props.find((q) => q.kind === "deck")!;
    expect(deckAt(m, p.solid!.x, p.solid!.z)).toBeNull();
    expect(deckAt(m, p.solid!.x, p.solid!.z, new Set(["bridge_down"]))).not.toBeNull();
  });

  it("불과 기름은 널 위에 깔리고, 밑의 물에 꺼지지 않는다", () => {
    const { w, id, me, run } = play("wilds");
    w.teleport(id, X, Z), run(3);
    expect(w.depth(X, Z)).toBeGreaterThan(0.3);
    expect(me.y).toBeCloseTo(footing(w.map, X, Z), 1);
    w.ground.add("oil", X, Z, 1.2, 900, id);
    const p = w.ground.list.find((q) => q.kind === "oil")!;
    expect(p.y).toBeCloseTo(me.y, 1);
    w.ground.touch("불", X, Z, 1, id);
    expect(p.kind).toBe("fire");
    const hp = (me.hp = me.maxHp);
    run(60);
    expect(me.hp).toBeLessThan(hp);
  });

  it("다리 위의 냉기와 번개는 밑의 강에 닿지 않고, 물에 던지면 닿는다", () => {
    const { w, id } = play("wilds");
    w.ground.touch("냉기", X, Z, 1, id);
    w.ground.touch("번개", X, Z, 1, id);
    expect(w.ground.list.filter((p) => p.river)).toHaveLength(0);
    let at: [number, number] | null = null;
    for (let d = 2; d < 9 && !at; d += 0.5) for (const s of [1, -1]) if (w.depth(X + 0.59 * d * s, Z + 0.8 * d * s) > 0.2 && deckAt(w.map, X + 0.59 * d * s, Z + 0.8 * d * s) === null) at = [X + 0.59 * d * s, Z + 0.8 * d * s];
    w.ground.touch("냉기", ...at!, 1, id);
    expect(w.ground.list.filter((p) => p.river)).toHaveLength(1);
  });

  it("다리 위에서 다리 위로 뛰는 것은 떨어지는 것이 아니다", () => {
    const { w, id, me, run } = play("wilds");
    w.teleport(id, X, Z), run(3);
    const to = leapTo(w.map, me, X + 1.6, Z - 1.18, 5);
    expect(heightAt(w.map, to.x, to.z)).toBeLessThan(me.y - 0.3);
    expect(to.drop).toBeLessThan(0.1);
  });

  it("다리 위로 겨눈 주문은 널에 막히지 않는다", () => {
    const { w, id, me, run } = play("wilds");
    w.teleport(id, X - 1.6, Z + 1.18), run(3);
    const [x, z] = w.fight.senses.upTo(me, X + 1.6, Z - 1.18);
    expect(Math.hypot(x - X - 1.6, z - Z + 1.18)).toBeLessThan(0.3);
  });
});

describe("도약의 미리보기", () => {
  it("울타리는 뛰어넘고, 뛰어도 못 넘는 나무 앞에서는 짧아진다", () => {
    const { w, id, me, run } = play("phandalin");
    w.fight.clearFoes(), w.clearFolk();
    w.teleport(id, 60.9, 103.2), run(4);
    const to = leapTo(w.map, me, 62.8, 97.5, 3.5);
    expect(Math.hypot(to.x - 60.9, to.z - 103.2)).toBeGreaterThan(3);
    w.setInput(id, { mx: 0, mz: 0, run: false, ax: 62.8, az: 97.5 });
    w.act(id, { kind: "leap" });
    for (let i = 0; i < 40; i++) w.step();
    expect(me.z).toBeLessThan(101);
    const pine = mapOf("forest").props.find((p) => p.kind === "pine" && p.solid)!.solid!, y = heightAt(mapOf("forest"), pine.x, pine.z - 1.5);
    const by = leapTo(mapOf("forest"), { x: pine.x, y, z: pine.z - 1.5 }, pine.x, pine.z + 3, 3.5);
    expect(by.z).toBeLessThan(pine.z);
  });
});

describe("저장", () => {
  it("날아가던 물건과 꾸러미도 다시 열면 바닥에 놓인다", () => {
    const { w, id, me, run } = play("wilds");
    w.teleport(id, X, Z), run(3);
    const shape = w.map.props.find((p) => p.kind === "crate" && p.solid)!.solid!.shape, t = w.things.add("crate", 0, me.x, me.z, 0, shape);
    w.things.take(me, t), w.things.toss(me, X + 2, Z - 1.5), run(4);
    w.things.lay(X - 3.2, Z + 2.4, { gold: 3, potions: 0, flasks: 0, items: [] });
    const { w: next } = reopen(w, id);
    for (let i = 0; i < 90; i++) next.step();
    for (const q of next.things.all.values()) expect(q.state).not.toBe("fly");
    const d = next.things.drops.find((q) => Math.hypot(q.x - X + 3.2, q.z - Z - 2.4) < 1)!;
    expect(d.y).toBeCloseTo(next.floor(d.x, d.z), 1);
  });
});
