// 저절로 움직이는 인물의 걸음: 따라오는 동료와 싸우는 적이 떨거나, 겹치거나, 한 틱에 홱 돌아서지 않는다.
import { describe, expect, it } from "vitest";
import { RUN_SPEED, type Ent } from "../src/sim/world";
import { play } from "./stage";

const TAU = Math.PI * 2, turn = (a: number, b: number) => { const d = a - b; return Math.abs(d - Math.round(d / TAU) * TAU); };
/** 틱마다 자리와 방향을 적어 두고 어색한 순간을 센다. */
const watch = () => {
  const last = new Map<number, { x: number; z: number; a: number; l: number; yaw: number; gait: number; t: number }>(), n = { all: 0, back: 0, gait: 0, whip: 0 };
  return {
    n,
    see: (t: number, e: Ent) => {
      const p = last.get(e.id), x = p ? e.x - p.x : 0, z = p ? e.z - p.z : 0, l = Math.hypot(x, z), a = Math.atan2(z, x);
      let gait = p?.gait ?? -99;
      if (p && p.t === t - 1) {
        n.all++;
        if (l > 0.03 && p.l > 0.03 && turn(a, p.a) > 1.8) n.back++;
        if (l > 0.03 && p.l > 0.03 && Math.abs(l - p.l) > 0.05) n.gait += t - gait < 15 ? 1 : 0, (gait = t);
        if (turn(e.yaw, p.yaw) > 0.7) n.whip++;
      }
      last.set(e.id, { x: e.x, z: e.z, a, l, yaw: e.yaw, gait, t });
    },
  };
};

describe("따라오는 동료", () => {
  it("주인공의 빠르기에 맞춰 걷고, 되튀거나 겹쳐 서지 않는다", () => {
    const g = play("wilds"), { w, me } = g;
    w.fight.clearFoes();
    w.clearFolk();
    const mates = (["vistra", "surina", "cora"] as const).map((who) => {
      const e = (w as unknown as { raise(who: string, at: { x: number; z: number; yaw: number }): Ent }).raise(who, { x: me.x + 0.6, z: me.z + 0.6, yaw: 0 });
      w.talks.join(me, e);
      return e;
    });
    const s = watch();
    let far = 0, close = 0;
    for (let i = 0; i < 900; i++) {
      const leg = Math.floor(i / 90), a = leg * 1.9, go = leg % 3 !== 2;
      g.hold({ mx: go ? Math.cos(a) : 0, mz: go ? Math.sin(a) : 0, run: leg % 2 === 0 });
      g.run(1);
      for (const e of mates) {
        s.see(i, e);
        if (Math.hypot(e.x - me.x, e.z - me.z) > 9) far++;
      }
      // 멈춰 선 지 두 숨 뒤에는 서로 떨어져 있다
      if (!go && i % 90 === 85) for (const e of mates) for (const q of [me, ...mates]) if (q !== e && Math.hypot(e.x - q.x, e.z - q.z) < 0.4) close++;
    }
    expect(s.n.all).toBeGreaterThan(2000);
    expect(s.n.back).toBeLessThan(6);
    expect(s.n.gait).toBeLessThan(s.n.all * 0.01);
    expect(far).toBe(0);
    expect(close).toBe(0);
  });
});

describe("싸우는 적", () => {
  it("두 갈래를 번갈아 고르며 떨지 않고, 한 틱에 돌아서지 않는다", () => {
    const s = watch();
    for (const seed of [1, 2]) {
      const g = play("lair", {}, seed), { w, me, id } = g, seen = new Set<unknown>();
      for (const f of [...w.ents.values()].filter((e) => e.mind && !e.npc)) {
        if (seen.has(f.mind!.group) || seen.size >= 4) continue;
        seen.add(f.mind!.group);
        w.teleport(id, f.x - Math.sin(f.yaw) * 4, f.z - Math.cos(f.yaw) * 4);
        for (let i = 0; i < 300; i++) {
          const a = Math.floor(i / 50) * 2.1;
          g.hold(i % 50 < 25 ? { mx: Math.cos(a), mz: Math.sin(a) } : {});
          g.run(1);
          me.hp = me.maxHp;
          for (const e of w.ents.values()) if (e.mind && e.hp > 0 && e.mode === "combat" && !e.swing && e.hurt <= 0 && e.fly <= 0 && !e.kx && !e.kz && e.grounded && e.speed < RUN_SPEED * 1.5) s.see(seen.size * 1000 + i + seed * 1e5, e);
        }
      }
    }
    expect(s.n.all).toBeGreaterThan(1500);
    expect(s.n.back).toBeLessThan(s.n.all * 0.005);
    expect(s.n.whip).toBe(0);
  });
});
