import { beforeAll, describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import type { GameMap } from "../src/sim/map";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { World, type Ent } from "../src/sim/world";

let map: GameMap;
beforeAll(() => {
  map = { ...createAmbushSite(), foes: [] };
});
const begin = (hero: Partial<Hero> = {}, seed = 1) => {
  const w = new World(map, seed);
  w.spawnFolk();
  const me = w.ents.get(w.addPlayer({ ...DEFAULT_HERO, ...hero }))!, events: SimEvent[] = [];
  const run = (n: number, each?: () => void) => {
    for (let i = 0; i < n; i++) each?.(), w.step(), events.push(...w.snapshot().events);
  };
  return { w, me, events, run };
};
const who = (w: World, n: string) => [...w.ents.values()].find((e) => e.who === n)!;
/** t의 곁에 서서 겨눈다. */
const face = (w: World, me: Ent, t: Ent, d = 0.9) => {
  w.teleport(me.id, t.x + d, t.z);
  me.yaw = Math.PI / 2;
};
const hit = (w: World, me: Ent, t: Ent) => w.setInput(me.id, { mx: 0, mz: 0, run: false, attack: true, ax: t.x, az: t.z });

describe("누구와도 싸울 수 있다", () => {
  it("무기를 뽑지 않았으면 때려도 닿지 않는다", () => {
    const { w, me, run } = begin(), s = who(w, "surina"), hp = s.hp;
    face(w, me, s);
    run(60, () => hit(w, me, s));
    expect(s.hp).toBe(hp);
    expect(s.npc).toBe("surina");
  });

  it("뽑아 들고 치면 싸움이 되고, 기습이 된다", () => {
    const { w, me, run, events } = begin(), s = who(w, "surina"), hp = s.hp;
    face(w, me, s);
    w.act(me.id, { kind: "draw" });
    run(12, () => hit(w, me, s));
    expect(s.npc).toBeNull();
    expect(s.mind).not.toBeNull();
    expect(s.hp / s.maxHp).toBeLessThan(hp / s.maxHp + 0.01);
    expect(w.party.flags.has("surina_foe")).toBe(true);
    expect(events.find((e) => e.kind === "initiative")).toMatchObject({ surprise: true });
    expect(events.some((e) => e.kind === "bark" && e.by === s.id)).toBe(true);
    expect(w.party.all()).toEqual([me]);
  });

  it("싸우는 도중의 빗나간 공격은 구경하는 사람에게 닿지 않는다", () => {
    const { w, me, run } = begin(), s = who(w, "surina"), v = who(w, "vistra");
    w.fight.provoke(s, me);
    w.act(me.id, { kind: "draw" });
    run(3);
    face(w, me, v);
    const hp = v.hp;
    w.fight.harm(me, v, 5, "불", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 0, push: 0 });
    expect(v.hp).toBe(hp);
  });

  it("돌아선 인물은 제 클래스의 기술과 무기로 싸우고, 이기면 뒤질 수 있다", () => {
    let hurt = 0, art = 0, swung = 0;
    for (const n of ["surina", "vistra"]) {
      const { w, me, run, events } = begin({}, 3), t = who(w, n);
      t.hp = t.maxHp;
      face(w, me, t, 2);
      w.fight.provoke(t, me);
      me.maxHp = me.hp = 200;
      run(900);
      hurt += 200 - me.hp;
      swung += events.filter((e) => e.kind === "swing" && e.by === t.id).length;
      art += events.filter((e) => e.kind === "art" && e.by === t.id).length;
      const xp = me.xp;
      w.fight.harm(me, t, 999, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 0, push: 0 });
      run(60);
      expect(w.party.flags.has(`${n}_dead`)).toBe(true);
      expect(me.xp).toBeGreaterThan(xp);
      expect(t.spoils?.items.length).toBeGreaterThan(0);
      expect(me.mode).toBe("adventure");
    }
    expect(hurt).toBeGreaterThan(20);
    expect(swung).toBeGreaterThan(5);
    expect(art).toBeGreaterThan(0);
  });

  it("겁 많은 사람은 싸움을 보고 달아나 돌아오지 않는다", () => {
    const { w, me, run } = begin(), s = who(w, "surina"), nib = who(w, "nib");
    nib.stunned = false;
    w.teleport(nib.id, s.x + 3, s.z + 1);
    w.fight.provoke(s, me);
    expect(w.party.flags.has("nib_gone")).toBe(true);
    run(500);
    w.spawnFolk();
    expect(who(w, "nib")).toBeUndefined();
  });

  it("도망쳐서 저장해도 돌아선 인물은 적으로 남는다", () => {
    const { w, me } = begin(), s = who(w, "surina"), at = { x: s.x, z: s.z };
    w.fight.provoke(s, me);
    s.hp = 5;
    const save = tidySave(JSON.parse(JSON.stringify(saveOf(w, me.id))))!, next = new World(map), id = restore(next, save), t = who(next, "surina");
    expect(id).toBeGreaterThan(0);
    expect(t.mind).not.toBeNull();
    expect(t.npc).toBeNull();
    expect(t.hp).toBe(5);
    expect(Math.hypot(t.x - at.x, t.z - at.z)).toBeLessThan(0.5);
    expect([...next.ents.values()].filter((e) => e.who === "surina").length).toBe(1);
    // 죽은 사람은 쓰러진 채로 남는다
    s.hp = 0;
    const later = new World(map);
    restore(later, tidySave(JSON.parse(JSON.stringify(saveOf(w, me.id))))!);
    expect(who(later, "surina").hp).toBe(0);
  });
});
