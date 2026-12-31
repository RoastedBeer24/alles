// 벽은 칼도 폭발도 손도 막는다. 창살과 열린 문은 막지 않는다.
import { describe, expect, it } from "vitest";
import { heightAt, houseAt } from "../src/sim/map";
import { reaches, slabsOf, upTo } from "../src/sim/wall";
import type { Ent } from "../src/sim/world";
import { play, reopen } from "./stage";
import { placeFor, solidFor } from "../src/maps/solids";

/** 판달린에서 얇은 집 벽을 사이에 두고 마주 선 두 자리들. */
function pairs(w: ReturnType<typeof play>["w"], n = 60) {
  const out: [number, number, number, number][] = [];
  for (const h of w.map.houses!)
    for (let x = h.x0 + 0.8; x < h.x1 - 0.8 && out.length < n; x += 0.7) {
      // 뒷벽을 사이에 두고 한 칸 남짓 떨어져 선다
      for (let z = h.z0 - 0.9; z < h.z0 + 0.4; z += 0.1) {
        const q = z + 1.15;
        if (houseAt(w.map, x, z) >= 0 || houseAt(w.map, x, q) < 0 || !w.clear(x, z, w.floor(x, z)) || !w.clear(x, q, w.floor(x, q)) || Math.abs(w.floor(x, z) - w.floor(x, q)) > 0.5 || w.fight.senses.clear({ x, y: w.floor(x, z), z }, { x, y: w.floor(x, q), z: q })) continue;
        out.push([x, z, x, q]);
        break;
      }
    }
  return out;
}

describe("벽 너머", () => {
  it("폭발과 휘두른 칼과 뻗은 손이 닿지 않고, 트인 데서는 닿는다", () => {
    const { w, me } = play("phandalin"), f = w.fight as any, list = pairs(w);
    expect(list.length).toBeGreaterThan(3);
    const foe = (x: number, z: number) => { const e = w.addFoe("goblin", x, z, 0), g = f.newGroup(); f.arm(e, g); e.hp = e.maxHp = 500; f.engage(g, me, false); e.seenBy = [me.id]; return e; };
    for (const [x, z, x2, z2] of list) {
      w.teleport(me.id, x, z);
      const e = foe(x2, z2);
      f.sweep(me, 0, 1, { arc: 0.8, all: true, blow: 0 });
      expect(f.reached(me, { n: 0, dx: 0, dz: 1 })).toBe(null);
      f.blast(0, x, z, 3, [4, 6], "불", { save: "dex", dc: 30, push: 1 });
      expect(e.hp).toBe(500);
      expect(f.prompt(me, true)?.to).not.toBe(e.id);
      w.ents.delete(e.id);
    }
    const [x, z] = [90, 70];
    w.teleport(me.id, x, z);
    const e = foe(x, z + 1);
    f.blast(0, x, z - 0.4, 3, [4, 6], "불", { save: "dex", dc: 30, push: 0 });
    expect(e.hp).toBeLessThan(500);
    expect(f.reached(me, { n: 0, dx: 0, dz: 1 })).toBe(e);
  });

  it("가리킨 바닥이 벽 너머면 주문은 벽 앞에서 멎고, 화면의 미리보기도 같은 자리를 짚는다", () => {
    const { w } = play("phandalin"), at = slabsOf(w.map);
    for (const [x, z, x2, z2] of pairs(w)) {
      const a = { x, y: w.floor(x, z), z }, [, sz] = w.fight.senses.upTo(a, x2, z2), [, cz] = upTo(w.map, at, a, x2, z2);
      expect(sz).toBeLessThan(z2 - 0.2);
      expect(cz).toBeCloseTo(sz, 5);
      expect(reaches(w.map, at, a, { x: x2, y: heightAt(w.map, x2, z2), z: z2 })).toBe(false);
    }
  });

  it("닫힌 문은 막고 열린 문은 막지 않는다. 닫아 둔 문은 언제까지나 여닫는 문이다", () => {
    const { w, run } = play("phandalin"), t = [...w.things.all.values()].find((q) => q.hinge && q.open)!;
    const a = { x: t.x, y: t.y, z: t.z - 0.8 }, b = { x: t.x, y: t.y, z: t.z + 0.8 };
    expect(w.fight.senses.open(a, b)).toBe(true);
    w.things.swing(t, 0, true);
    expect(w.fight.senses.open(a, b)).toBe(false);
    run(40);
    expect(t.block?.hinge).toBe(true);
    expect(w.clear(t.x, t.z, t.y, "doors")).toBe(true);
  });

  it("벽을 사이에 둔 동료와 적은 벽을 치지 않고 돌아와서 친다", () => {
    const list = pairs(play("phandalin").w).filter((_, i) => i % 9 === 0).slice(0, 4);
    for (const [x, z, x2, z2] of list) {
      const { w, me, id, run } = play("phandalin", { cls: "fighter" }), f = w.fight as any, g = f.newGroup();
      w.teleport(id, x2, z2);
      const e = w.addFoe("goblin", x, z, 0);
      f.arm(e, g), f.engage(g, me, false);
      e.hp = e.maxHp = 500, me.hp = me.maxHp = 9999;
      let beside = 0;
      run(700, () => (e.swing && !w.fight.senses.open(e, me) && beside++, me.hp < 9999));
      expect(me.hp, `적 ${x},${z}`).toBeLessThan(9999);
      expect(beside).toBe(0);
    }
    for (const [x, z, x2, z2] of list) {
      const { w, me, id, run } = play("phandalin", { cls: "fighter" }), f = w.fight as any, g = f.newGroup();
      w.teleport(id, x, z - 1.2);
      const p = (w as any).raise("surina", { x, z, yaw: 0 }) as Ent;
      w.talks.join(me, p);
      (p.x = x), (p.z = z), (p.y = w.floor(x, z)), (p.hp = p.maxHp = 9999);
      const e = w.addFoe("goblin", x2, z2, 0);
      f.arm(e, g), f.engage(g, me, false);
      e.hp = e.maxHp = 500, me.hp = me.maxHp = 9999;
      let beside = 0;
      run(500, () => ((e.stop = 9999), p.swing && !w.fight.senses.open(p, e) && beside++, e.hp < 500));
      expect(e.hp, `동료 ${x},${z}`).toBeLessThan(500);
      expect(beside).toBe(0);
    }
  }, 30_000);

  it("벽 너머의 쓰러진 동료는 일으키지 못하고, 살리는 주문도 닿지 않는다", () => {
    const { w, me, id } = play("phandalin", { cls: "cleric" }), [x, z, x2, z2] = pairs(w)[0];
    w.teleport(id, x, z);
    const p = (w as any).raise("surina", { x: x2, z: z2, yaw: 0 }) as Ent;
    w.talks.join(me, p);
    (p.x = x2), (p.z = z2), (p.y = w.floor(x2, z2)), (p.hp = 0);
    w.fight.aid(me, p);
    expect(me.task).toBe(null);
    expect(w.fight.touches(me, p)).toBe(false);
    (p.x = x + 1), (p.z = z), (p.y = w.floor(x + 1, z));
    expect(w.fight.touches(me, p)).toBe(true);
  });
});

describe("두 패의 싸움", () => {
  it("멀리 떨어진 채로 싸우는 중에 굳지 않고, 길목을 따라 모여서 만난다", () => {
    const { w, id, run } = play("phandalin"), f = w.fight as any;
    w.teleport(id, 9, 117);
    for (const q of ["bell_rung", "grun_ally"]) w.party.flags.add(q);
    run(20);
    const of = (b: string) => w.fight.groups.find((g) => g.band === b)!, a = of("tavern"), b = of("towneast");
    for (const g of w.fight.groups) if (g !== a && g !== b) for (const e of g.foes) e.hp = 0;
    for (const e of a.foes) (e.x = 87 + (e.id % 3) * 0.8), (e.z = 81), (e.y = w.floor(e.x, e.z));
    const far = () => Math.min(...a.foes.filter((e) => e.hp > 0).flatMap((e) => b.foes.filter((q) => q.hp > 0).map((q) => Math.hypot(e.x - q.x, e.z - q.z))));
    f.clash(a, b);
    expect(far()).toBeGreaterThan(50);
    let least = 1e9;
    for (let i = 0; i < 40 && least > 3; i++) run(60), (least = Math.min(least, far()));
    expect(least).toBeLessThan(4);
  }, 30_000);
});

describe("곁의 불", () => {
  const crate = (w: ReturnType<typeof play>["w"], x: number, z: number) => w.things.add("crate", 0, x, z, 0, solidFor("crate", 0, x, z, placeFor("crate", 0, x, z, false)!)!.shape);

  it("주민은 소리치며 물러섰다가 꺼지면 돌아오고, 불을 놓는 것을 봤으면 따진다", () => {
    const { w, me, id, run, who, log } = play("phandalin"), e = who("nan"), { x, z } = e;
    w.teleport(id, x - Math.sin(e.yaw) * 3, z - Math.cos(e.yaw) * 3);
    run(5);
    const c = crate(w, x + 0.8, z);
    log.length = 0;
    w.things.ignite(c, me.id);
    run(80);
    expect(Math.hypot(e.x - c.x, e.z - c.z)).toBeGreaterThan(1.3);
    expect(log.some((q) => q.kind === "bark" && q.by === e.id)).toBe(true);
    expect(e.sore).toBe(1);
    w.teleport(id, x + 14, z);
    run(400);
    expect(Math.hypot(e.x - x, e.z - z)).toBeLessThan(0.35);
  });

  it("태평하던 적도 곁의 불에서 물러선다", () => {
    const { w, id, run } = play("lair"), e = [...w.ents.values()].find((q) => q.kind === "wolf" && q.mind?.group.state === "calm")!, { x, z } = e;
    w.teleport(id, x + 12, z);
    w.things.ignite(crate(w, x + 0.7, z), 0);
    run(40);
    expect(Math.hypot(e.x - x, e.z - z)).toBeGreaterThan(0.4);
  });

  it("타던 상자는 저장했다 열어도 마저 탄다", () => {
    const { w, id, run } = play("phandalin"), a = [...w.things.all.values()].find((t) => t.kind === "crate" && t.n >= 0)!;
    w.things.ignite(a, 0);
    run(100);
    const next = reopen(w, id).w, b = [...next.things.all.values()].find((t) => t.n === a.n)!;
    expect([b.lit, b.char]).toEqual([true, a.char]);
    for (let i = 0; i < 100; i++) next.step();
    expect(next.things.all.has(b.id)).toBe(false);
  });
});
