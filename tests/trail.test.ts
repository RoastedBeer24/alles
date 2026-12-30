// 지도에서 골라 가는 길: 걸어 본 데로만, 조용할 때만, 함께일 때만.
import { describe, expect, it } from "vitest";
import { mapOf, type MapId } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";

const start = (id: MapId = "phandalin", ...flags: string[]) => {
  const w = new World(mapOf(id), 1), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  for (const f of flags) w.party.flags.add(f);
  return { w, p };
};
const run = (w: World, n: number) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
/** 길을 찾아 한 걸음씩 걸어 자취를 남긴다. */
const walk = (w: World, p: Ent, ...to: [number, number][]) => {
  for (const [k, [x, z]] of to.entries())
    for (let i = 0; Math.hypot(x - p.x, z - p.z) > 1; i++) {
      const way = w.fight.nav.way(-900 - k, p.x, p.z, p.y, x, z, w.floor(x, z)), d = Math.min(0.6, way?.left ?? 0);
      if (!way || i > 900) throw new Error(`걸어갈 수 없다 (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) → (${x}, ${z})`);
      if (way.leap) w.teleport(p.id, way.leap.x, way.leap.z);
      else w.teleport(p.id, p.x + way.dx * d, p.z + way.dz * d);
      w.trail.mark(p);
    }
};
/** 들머리에서 광장까지. */
const TOWN: [number, number][] = [[34, 116], [60, 100], [80, 84]];
const clear = (w: World) => { for (const e of [...w.ents.values()]) if (e.mind || e.npc) w.ents.delete(e.id); w.fight.groups.length = 0; };
const spot = (w: World, id: string) => w.map.places!.find((q) => q.id === id)!;

describe("지나온 길", () => {
  it("걸어 본 곳으로만 간다", () => {
    const { w, p } = start();
    clear(w);
    const gate = spot(w, "gate");
    run(w, 50);
    expect(w.trail.open).not.toContain("plaza");
    w.act(p.id, { kind: "trek", to: "plaza" });
    expect(run(w, 2).some((e) => e.kind === "trek")).toBe(false);
    walk(w, p, ...TOWN);
    run(w, 50);
    expect(w.trail.open).toContain("gate");
    expect(w.trail.open).not.toContain("orchard");
    w.act(p.id, { kind: "trek", to: "gate" });
    expect(run(w, 2).some((e) => e.kind === "trek" && !e.cut)).toBe(true);
    expect(Math.hypot(p.x - gate.x, p.z - gate.z)).toBeLessThan(9);
  });

  it("눈으로만 본 곳, 건너뛰어 닿은 곳은 이어지지 않는다", () => {
    const { w, p } = start();
    clear(w);
    run(w, 50);
    const plaza = spot(w, "plaza");
    w.teleport(p.id, plaza.x, plaza.z);
    run(w, 50);
    expect(w.trail.open).not.toContain("gate");
  });

  it("길목에 적이 있으면 그 앞에서 멈추고, 바로 앞이면 떠나지 않는다", () => {
    const { w, p } = start();
    clear(w);
    walk(w, p, TOWN[0]);
    const c = (w.trail as unknown as { crumbs: { x: number; z: number; y: number }[] }).crumbs;
    walk(w, p, ...TOWN);
    run(w, 50);
    // 광장과 들머리의 가운데쯤에 적을 세운다
    const { x: mx, z: mz, y } = c.reduce((a, b) => (Math.hypot(b.x - 58, b.z - 102) < Math.hypot(a.x - 58, a.z - 102) ? b : a));
    const foe = { x: mx, z: mz, y, hp: 10, wary: 0, lifted: 0 } as unknown as Ent;
    (w.trail as unknown as { world: World }).world = Object.assign(Object.create(w), { fight: Object.assign(Object.create(w.fight), { groups: [{ foes: [foe], band: "x" }] }) });
    const way = w.trail.route(p, "gate")!;
    expect(way.cut).toBe(true);
    expect(Math.hypot(way.x - mx, way.z - mz)).toBeGreaterThan(12);
    (foe.x = p.x + 5), (foe.z = p.z), (foe.y = p.y);
    expect(w.trail.route(p, "gate")).toMatchObject({ x: p.x, z: p.z, cut: true });
  });

  it("싸우는 중이거나 함께하는 사람이 멀면 떠나지 않는다", () => {
    const { w, p } = start();
    clear(w);
    walk(w, p, ...TOWN);
    run(w, 50);
    const q = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    q.bot = null;
    w.act(p.id, { kind: "trek", to: "gate" });
    expect(run(w, 1).find((e) => e.kind === "gather")).toMatchObject({ why: "far" });
    w.teleport(q.id, p.x + 1, p.z);
    run(w, 1);
    w.act(p.id, { kind: "trek", to: "gate" });
    expect(run(w, 1).some((e) => e.kind === "trek")).toBe(true);
    expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThan(4);
  });

  it("가 본 이웃 지역으로는 문까지 가서 나선다", () => {
    const { w, p } = start("phandalin");
    clear(w);
    const i = w.map.gates!.findIndex((g) => g.to === "wilds");
    walk(w, p, [w.map.gates![i].x, w.map.gates![i].z], ...TOWN);
    run(w, 50);
    expect(w.trail.open).not.toContain("@wilds");
    w.party.flags.add("wilds");
    run(w, 50);
    expect(w.trail.open).toContain("@wilds");
    w.act(p.id, { kind: "trek", to: "@wilds" });
    expect(run(w, 1).find((e) => e.kind === "travel")).toMatchObject({ gate: i });
  });

  it("뛰어내린 벼랑으로는 돌아가지 못한다", () => {
    const { w, p } = start("phandalin");
    clear(w);
    const t = w.trail as unknown as { crumbs: { y: number; to: Set<number> }[] };
    w.trail.mark(p);
    const y = p.y;
    t.crumbs[0].y = y + 4;
    w.teleport(p.id, p.x + 3.5, p.z);
    w.trail.mark(p);
    expect([...t.crumbs[0].to]).toEqual([1]);
    expect([...t.crumbs[1].to]).toEqual([]);
  });

  it("저장하고 이어도 걸어 본 길이 남는다", () => {
    const { w, p } = start();
    clear(w);
    walk(w, p, ...TOWN);
    run(w, 50);
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!, n = new World(mapOf("phandalin"), 1);
    restore(n, s);
    run(n, 50);
    expect(n.trail.open).toEqual(w.trail.open);
    expect(n.trail.open).toContain("gate");
  });
});
