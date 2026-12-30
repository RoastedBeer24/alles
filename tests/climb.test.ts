import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps/index";
import { DEFAULT_HERO } from "../src/sim/hero";
import { World } from "../src/sim/world";

const all = MAP_IDS.flatMap((id) => (mapOf(id).gates ?? []).flatMap((g, i) => (g.climb ? [[id, i, g.label] as const] : [])));

/** 길목 옆에 주인공을 세운다. */
function at(id: (typeof MAP_IDS)[number], i: number) {
  const w = new World(mapOf(id), 3), me = w.addPlayer(DEFAULT_HERO), e = w.ents.get(me)!, g = w.map.gates![i];
  for (const q of [...w.ents.values()]) if (q !== e) w.ents.delete(q.id);
  w.fight.groups.length = 0;
  if (g.if) w.party.flags.add(g.if);
  w.teleport(me, g.x, g.z);
  w.step();
  w.snapshot();
  return { w, e, g };
}

describe("오르내리기", () => {
  it("같은 맵 안에서 줄과 바위턱을 쓰는 길목이 있다", () => expect(all.length).toBeGreaterThan(20));
  it.each(all)("%s %i %s: 제 발로 끝까지 가고, 디딜 자리에 선다", (id, i) => {
    const { w, e, g } = at(id, i), y0 = e.y;
    w.act(e.id, { kind: "interact" });
    expect(e.climb, "줄을 잡는다").not.toBeNull();
    let n = 0, most = 0, gripped = 0, px = e.x, py = e.y, pz = e.z;
    while (e.climb && n++ < 400) {
      w.step();
      most = Math.max(most, Math.hypot(e.x - px, e.y - py, e.z - pz));
      (px = e.x), (py = e.y), (pz = e.z);
      if (e.act === "climb") gripped++;
      expect(w.snapshot().events.some((v) => v.kind === "travel")).toBe(false);
    }
    expect(n).toBeGreaterThan(20);
    expect(n).toBeLessThan(260);
    expect(most, "순간이동하지 않는다").toBeLessThan(0.3);
    for (let k = 0; k < 20; k++) w.step();
    expect(e.grounded).toBe(true);
    expect(w.clear(e.x, e.z, e.y), "낀 데가 없다").toBe(true);
    expect(Math.abs(e.y - w.floor(g.at.x, g.at.z)), "반대쪽의 높이").toBeLessThan(0.7);
    expect(e.hp).toBe(e.maxHp);
    if (g.climb !== "crawl") expect(gripped).toBeGreaterThan(10);
    // 끝에서 길목이 가리키던 자리까지 걸어갈 수 있다
    expect(w.fight.nav.way(-7, e.x, e.z, e.y, g.at.x, g.at.z, w.floor(g.at.x, g.at.z))).not.toBeNull();
    expect(Math.abs(e.y - y0) > 1 || g.climb === "crawl" || g.climb === "window").toBe(true);
  });
  it("손을 놓거나 얻어맞으면 벽 밑으로 떨어진다", () => {
    for (const how of ["jump", "hurt"] as const) {
      const { w, e } = at("lair", 2);
      w.act(e.id, { kind: "interact" });
      for (let k = 0; k < 200 && e.y < 2.2; k++) w.step();
      expect(e.y).toBeGreaterThan(2);
      if (how === "jump") w.act(e.id, { kind: "jump" });
      else e.hurt = 8;
      for (let k = 0; k < 60; k++) w.step();
      expect(e.climb).toBeNull();
      expect(e.grounded).toBe(true);
      expect(e.y).toBeLessThan(0.7);
      expect(w.clear(e.x, e.z, e.y)).toBe(true);
    }
  });
  it("싸우는 중에도 타고, 앞사람이 매달려 있으면 기다린다", () => {
    const { w, e, g } = at("lair", 2), b = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    w.teleport(b.id, g.x + 0.7, g.z + 0.3);
    e.mode = b.mode = "combat";
    expect(w.fight.prompt(e)?.does).toBe("gate");
    expect(w.climbs.start(e, 2)).toBe(true);
    expect(w.climbs.start(b, 2)).toBe(false);
    while (e.climb && e.climb.done < 1.3) w.step();
    expect(w.climbs.start(b, 2)).toBe(true);
    for (let k = 0; k < 200; k++) w.step();
    expect(Math.min(e.y, b.y)).toBeGreaterThan(3);
  });
  it("동료와 고블린은 밧줄을 타고 따라오고, 늑대는 타지 못한다", () => {
    for (const kind of ["goblin", "wolf"] as const) {
      const { w, e, g } = at("lair", 2), f = w.addFoe(kind, g.x + 1.5, g.z + 1.5, 0);
      w.teleport(e.id, g.at.x, g.at.z);
      const legs = w.fight.nav.way(-9, f.x, f.z, f.y, e.x, e.z, e.y, w.climbs.can(f)), walk = w.fight.nav.way(-9, f.x, f.z, f.y, e.x, e.z, e.y);
      if (kind === "wolf") expect(legs?.left).toBe(walk?.left);
      else expect(legs!.left).toBeLessThan(walk?.left ?? 1e9);
    }
  });
});
