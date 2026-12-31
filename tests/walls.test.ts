// 벽은 칼도 폭발도 손도 막는다. 창살과 열린 문은 막지 않는다.
import { describe, expect, it } from "vitest";
import { heightAt, houseAt } from "../src/sim/map";
import { reaches, slabsOf, upTo } from "../src/sim/wall";
import { play } from "./stage";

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
});
