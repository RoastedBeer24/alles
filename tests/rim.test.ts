// 막힌 길에는 까닭이 있어야 한다 (docs/design.md 4장): 가장자리마다 눈에 보이는 것이 있고, 판정에 실패해도 길은 열린다.

import { describe, expect, it } from "vitest";
import { type MapId, mapOf } from "../src/maps";
import { brim, HEM, plain } from "../src/maps/hem";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { inBounds, solidTop } from "../src/sim/map";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { SCENES, type SceneId } from "../src/story";
import { TELLS } from "../src/story/tells";
import type { Beat, Effect } from "../src/story/types";

const OUTSIDE: MapId[] = ["wilds", "forest", "phandalin", "castle", "tor", "cinder"];
const hero: Hero = { ...DEFAULT_HERO, name: "시험이" };

/** 굴리지 않고, 조건 없이 고를 수 있는 것만 따라가서 얻는 이야기 표시. 판정은 언제나 진다고 본다. */
function sure(id: SceneId): Set<string> {
  const beats = SCENES[id].beats as Record<string, Beat>, got = new Set<string>(), seen = new Set<string>(), todo = SCENES[id].start.map((s) => s.to);
  const take = (list?: Effect[]) => list?.forEach((e) => "flag" in e && got.add(e.flag));
  while (todo.length) {
    const at = todo.pop()!;
    if (seen.has(at)) continue;
    seen.add(at);
    const b = beats[at];
    take(b.do);
    if (b.to) todo.push(b.to);
    for (const o of b.opts ?? []) {
      if (o.if) continue;
      if (o.check) { todo.push(o.check.no); continue; }
      take(o.do);
      if (o.to) todo.push(o.to);
    }
  }
  return got;
}

const RIMS = Object.entries(TELLS).filter(([k]) => k.startsWith("rim")).map(([, t]) => t.lines![0].text);

describe("가장자리와 막힌 길", () => {
  it.each(OUTSIDE)("%s: 걸어갈 수 있어 보이는 끝마다 막는 것이 보인다", (id) => {
    const m = mapOf(id), walls = m.props.filter((p) => p.solid?.shape.tall), hems = m.props.filter((p) => HEM.includes(p.kind));
    expect(hems.length).toBeGreaterThan(20);
    const bare = brim(m).filter((p) => !plain(m, p.x, p.z, p.ox, p.oz) && !hems.some((h) => Math.hypot(h.x - p.x, h.z - p.z) < 3) && !walls.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 5 && [0.2, 0.7].some((d) => solidTop(w.solid!, p.x + p.ox * d, p.z + p.oz * d) > 0.9)));
    expect(bare.map((p) => `${p.x},${p.z}`)).toEqual([]);
  });

  it("두른 것이 문과 살필 자리를 막지 않는다", () => {
    for (const id of OUTSIDE) {
      const m = mapOf(id), hems = m.props.filter((p) => HEM.includes(p.kind) && p.solid);
      const spots = [...(m.gates ?? []).filter((g) => g.r > 0), ...(m.tells ?? []), ...(m.folk ?? [])];
      for (const s of spots) if (inBounds(m, s.x, s.z)) expect(hems.filter((h) => solidTop(h.solid!, s.x, s.z) > 0.3).map((h) => `${id} ${h.kind} ${s.x},${s.z}`)).toEqual([]);
    }
  });

  it("길을 여는 일은 굴림에 져도 할 수 있다", () => {
    for (const [scene, flag] of [["eastlogs", "logs_open"], ["vinegate", "warden_way"], ["barkmark", "high_way"], ["sluice", "sluice_open"], ["hatch", "hatch_open"]] as [SceneId, string][]) expect(sure(scene).has(flag), `${scene} → ${flag}`).toBe(true);
  });

  it("힘으로 여는 길은 몸이 값을 치르지만 쓰러뜨리지는 않는다", () => {
    const w = new World(mapOf("wilds"), 1), me = w.ents.get(w.addPlayer(hero))!, full = me.hp;
    w.talks.run(me, [{ wear: 0.25 }]);
    expect(me.hp).toBe(full - Math.round(me.maxHp * 0.25));
    me.hp = 2;
    w.talks.run(me, [{ wear: 0.5 }]);
    expect(me.hp).toBe(1);
  });

  it("끝을 밀고 있으면 왜 못 가는지 한 번 말한다", () => {
    const told = (w: World, me: Ent, x: number, z: number, mx: number, mz: number) => {
      const out: string[] = [];
      w.teleport(me.id, x, z);
      for (let i = 0; i < 60; i++) {
        w.setInput(me.id, { ...me.input, mx, mz });
        w.step();
        out.push(...w.snapshot().events.filter((e): e is Extract<SimEvent, { kind: "tell" }> => e.kind === "tell").map((e) => e.text).filter((t) => RIMS.includes(t)));
      }
      return [...new Set(out)];
    };
    for (const id of OUTSIDE) {
      const m = mapOf(id), p = brim(m).find((q) => q.ox < -0.9 && !plain(m, q.x, q.z, q.ox, q.oz) && !m.gates?.some((g) => Math.hypot(g.x - q.x, g.z - q.z) < 9) && !(m.tells ?? []).some((t) => Math.hypot(t.x - q.x, t.z - q.z) < 7))!;
      const w = new World(m, 1), me = w.ents.get(w.addPlayer(hero))!;
      const first = told(w, me, p.x, p.z, p.ox, p.oz);
      expect(first, id).toHaveLength(1);
      expect(told(w, me, p.x, p.z, p.ox, p.oz), id).toEqual([]);
    }
  });
});
