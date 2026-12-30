import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf, type MapId } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { Sills } from "../src/sim/sill";
import type { Gate } from "../src/sim/map";
import { World, type Ent } from "../src/sim/world";

const begin = (id: MapId, g: Gate) => {
  const m = mapOf(id), w = new World({ ...m, foes: [], shift: undefined }, 1), me = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  if (g.if) w.party.flags.add(g.if);
  const ev: string[] = [];
  const run = (n: number) => { for (let i = 0; i < n; i++) w.step(), ev.push(...w.snapshot().events.map((e) => (e.kind === "travel" ? `travel ${e.gate}` : e.kind))); };
  return { w, me, ev, run };
};
/** 문에서 물러난, 설 수 있는 자리. 그 문으로 돌아 나오는 자리를 먼저 본다. */
function stand(w: World, id: MapId, g: Gate): [number, number] {
  const site = mapOf(id).site ?? id, back = mapOf(g.to as MapId).gates?.find((b) => (b.to === site || b.to === id) && Math.hypot(b.at.x - g.x, b.at.z - g.z) < 9)?.at;
  const list: [number, number][] = back ? [[back.x, back.z]] : [];
  for (let d = g.r + 0.5; d < g.r + 4; d += 0.5) for (let k = 0; k < 16; k++) list.push(g.dir && k < 1 ? [g.x - g.dir[0] * d, g.z - g.dir[1] * d] : [g.x + Math.cos(k * 0.4) * d, g.z + Math.sin(k * 0.4) * d]);
  const y = w.floor(g.x, g.z);
  return list.find(([x, z]) => Math.hypot(x - g.x, z - g.z) > 0.9 && Math.abs(w.floor(x, z) - y) < 1.2 && w.clear(x, z, w.floor(x, z)))!;
}
const toward = (w: World, me: Ent, g: Gate) => {
  const x = g.x + (g.dir?.[0] ?? 0) * 2 - me.x, z = g.z + (g.dir?.[1] ?? 0) * 2 - me.z, l = Math.hypot(x, z) || 1;
  w.setInput(me.id, { mx: x / l, mz: z / l, run: false, ax: g.x, az: g.z });
};

describe("문턱", () => {
  const all = MAP_IDS.filter((id) => (mapOf(id).site ?? id) === id).flatMap((id) => (mapOf(id).gates ?? []).flatMap((g, i) => (Sills.walks(g) ? [[`${id} ${g.label}`, id, g, i] as const] : [])));

  it.each(all)("%s: 걸어 들어가면 떠나고, 그 전에는 떠나지 않는다", (_, id, g, i) => {
    const { w, me, ev, run } = begin(id, g), at = stand(w, id, g);
    expect(at).toBeTruthy();
    w.teleport(me.id, at[0], at[1]);
    run(20);
    expect(ev.filter((k) => k.startsWith("travel"))).toEqual([]);
    for (let n = 0; n < 300 && !ev.some((k) => k.startsWith("travel")); n++) toward(w, me, g), run(1);
    expect(ev.find((k) => k.startsWith("travel")), `${me.x.toFixed(1)},${me.z.toFixed(1)}`).toBe(`travel ${i}`);
  });

  it("도착한 자리에서 되돌아 나가지 않는다", () => {
    for (const [name, , g] of all) {
      const to = g.to as MapId, m = mapOf(to), { w, me, ev, run } = begin(to, { ...g, if: undefined });
      for (const q of m.gates ?? []) if (q.if) w.party.flags.add(q.if);
      w.teleport(me.id, g.at.x, g.at.z);
      run(6);
      // 어느 쪽으로든 한 걸음 떼어도 다시 나서지 않는다
      w.setInput(me.id, { mx: Math.sin(g.at.yaw), mz: Math.cos(g.at.yaw), run: false, ax: 0, az: 0 });
      run(4);
      expect(ev.filter((k) => k.startsWith("travel")), name).toEqual([]);
    }
  });

  it("떠날 수 없으면 까닭을 한 번만 말하고, 풀리면 떠난다", () => {
    const [, id, g] = all.find((a) => a[1] === "wilds" && a[2].to === "lair")!, { w, me, ev, run } = begin(id, g), at = stand(w, id, g);
    const pal = w.ents.get(w.addPlayer({ ...DEFAULT_HERO, name: "벗" }))!;
    w.teleport(me.id, at[0], at[1]);
    w.teleport(pal.id, at[0], at[1] + 30);
    run(5);
    for (let n = 0; n < 200; n++) toward(w, me, g), run(1);
    expect(ev.filter((k) => k === "gather")).toHaveLength(1);
    expect(ev.some((k) => k.startsWith("travel"))).toBe(false);
    w.teleport(pal.id, at[0], at[1]);
    for (let n = 0; n < 20; n++) toward(w, me, g), run(1);
    expect(ev.filter((k) => k.startsWith("travel"))).toHaveLength(1);
  });

  it("줄과 바위턱, 먼 길을 고르는 자리는 걷기만 해서는 떠나지 않는다", () => {
    const gs = mapOf("lair").gates!;
    expect(gs.filter((g) => !Sills.walks(g)).map((g) => g.climb ?? "ask").sort()).toEqual(["ask", "ask", "rope", "rope"]);
  });
});
