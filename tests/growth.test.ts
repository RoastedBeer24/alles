// 1레벨부터 12레벨까지의 성장: 특성, 길(서브클래스), 단련, 저장, 적의 등급.
import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { mapOf } from "../src/maps";
import { CLASSES, type ClassId, costOf, formOf, SKILLS, type SkillId } from "../src/sim/classes";
import { Field } from "../src/sim/field";
import { advise, type Boon, boonLevels, canTake, due, FEATS, GAINS, gainsOf, growInto, MAX_LEVEL, PATHS, type PathId, pathsOf, perksOf, rawOf, readGrow, skillsOf } from "../src/sim/growth";
import { ABILS, DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { LEVEL_XP, levelFor, maxHpOf, sheetOf } from "../src/sim/items";
import type { GameMap } from "../src/sim/map";
import { newBot } from "../src/sim/party";
import { BASE_LEVEL, foeHp, foeName, foeXp, poiseOf, threatOf } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { Kind, SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";
import { tidyAction } from "../src/net/host";
import { GRADE, PEOPLE } from "../src/story/cast";
import type { Npc } from "../src/story/types";

const CLS = Object.keys(CLASSES) as ClassId[], WAYS = Object.keys(PATHS) as PathId[];
function field(foes: GameMap["foes"] = []): GameMap {
  const w = 24, h = 24, zero = Field.constant(w, h, 0);
  return {
    id: "test", name: "시험", w, h, base: zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null, cliffs: [],
    props: [], spawn: { x: 12, z: 12 }, ambient: [], foes, paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const hero = (cls: ClassId, more: Partial<Hero> = {}): Hero => {
  const c = CLASSES[cls], abil = { ...c.base };
  abil[c.boost[0]] += 2;
  abil[c.boost[1]] += 1;
  return { ...DEFAULT_HERO, cls, abil, race: "human", ...more };
};
const grown = (path: PathId, level: number, more: Partial<Hero> = {}): Hero => advise(hero(PATHS[path].cls, more), level, { path });
const foe = (x: number, z: number, kind: Kind = "goblin", lv?: number) => ({ kind, x, z, yaw: 0, group: 0, ...(lv ? { lv } : {}) });
function set(w: World, h: Hero, level: number) {
  const p = w.ents.get(w.addPlayer(rawOf(h)))!;
  w.fight.gain(p, LEVEL_XP[level - 1], true);
  if (h.grow) w.fight.shape(p, h.grow);
  return p;
}

describe("성장의 표", () => {
  it("클래스마다 길이 둘이고, 레벨마다 얻는 것이 있다", () => {
    expect(MAX_LEVEL).toBe(12);
    expect(LEVEL_XP.length).toBe(MAX_LEVEL);
    expect(levelFor(1e9)).toBe(MAX_LEVEL);
    for (const c of CLS) {
      expect(pathsOf(c).length, c).toBe(2);
      for (const way of pathsOf(c)) {
        const h = grown(way, 12), at = new Set([...gainsOf(h, 12)].map((g) => g.at).concat(boonLevels(c), 3));
        // 빈 레벨이 있더라도 셋을 넘지 않고, 잇달아 비지 않는다
        const none = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].filter((l) => !at.has(l) && !Object.values(SKILLS).some((s) => s.grow?.includes(l) && skillsOf(h, l).includes(Object.keys(SKILLS).find((k) => SKILLS[k as SkillId] === s) as SkillId)));
        expect(none.length, `${way} ${none}`).toBeLessThanOrEqual(3);
        expect(none.some((l) => none.includes(l + 1)), `${way} ${none}`).toBe(false);
      }
    }
    for (const g of [...CLS.flatMap((c) => Object.values(GAINS[c]).flat()), ...WAYS.flatMap((p) => Object.values(PATHS[p].gains).flat())]) {
      expect(g!.name.length).toBeGreaterThan(0);
      if (g!.learn) expect(SKILLS[g!.learn]).toBeTruthy();
    }
  });
  it("레벨이 오르면 어느 길이든 약해지지 않는다", () => {
    for (const way of WAYS) {
      let was = { hp: 0, hit: -9, slots: 0, ki: 0, skills: 0 };
      for (let l = 1; l <= 12; l++) {
        const h = grown(way, l), s = sheetOf("player", l, { weapon: CLASSES[h.cls].gear.weapon, armor: CLASSES[h.cls].gear.armor, charm: null }, h), hp = maxHpOf(h, l);
        for (const v of [s.ac, s.hit, s.mod, s.saves.str, s.magic.dc, s.pace, s.rate]) expect(Number.isFinite(v), `${way} ${l}`).toBe(true);
        expect(hp, `${way} ${l}`).toBeGreaterThan(was.hp);
        expect(s.hit).toBeGreaterThanOrEqual(was.hit);
        expect(s.slots).toBeGreaterThanOrEqual(was.slots);
        expect(s.ki).toBeGreaterThanOrEqual(was.ki);
        expect(s.skills.length).toBeGreaterThanOrEqual(was.skills);
        // 숫자 키는 열 개다
        expect(s.skills.length, `${way} ${l}`).toBeLessThanOrEqual(10);
        expect(new Set(s.skills).size).toBe(s.skills.length);
        was = { hp, hit: s.hit, slots: s.slots, ki: s.ki, skills: s.skills.length };
      }
    }
  });
  it("새로 배운 기술은 그 레벨의 슬롯으로 한 번은 쓸 수 있다", () => {
    for (const way of WAYS)
      for (let l = 1; l <= 12; l++) {
        const h = grown(way, l), s = sheetOf("player", l, null, h);
        for (const id of s.skills) {
          if (SKILLS[id].cost === "slot") expect(costOf(id), `${way} ${l} ${id}`).toBeLessThanOrEqual(s.slots);
          if (SKILLS[id].cost === "ki") expect(costOf(id), `${way} ${l} ${id}`).toBeLessThanOrEqual(s.ki);
          expect(formOf(id, l).kind).toBe(SKILLS[id].form.kind);
        }
      }
  });
});

describe("길과 단련", () => {
  it("고른 것을 벗기면 처음 만든 모습으로 돌아온다", () => {
    for (const way of WAYS) {
      const h = grown(way, 12);
      expect(due(h, 12)).toEqual({ path: false, boons: 0 });
      expect(rawOf(h).abil).toEqual(hero(PATHS[way].cls).abil);
      expect(growInto(rawOf(h), h.grow!, 12)).toEqual(h);
      for (const a of ABILS) expect(h.abil[a]).toBeLessThanOrEqual(20);
    }
  });
  it("레벨이 모자라거나, 남의 길이거나, 할 수 없는 단련은 거른다", () => {
    const raw = hero("wizard");
    expect(growInto(raw, { path: "evoker", boons: ["int+int"] }, 2).grow).toEqual({ path: null, boons: [] });
    expect(growInto(raw, { path: "champion", boons: [] }, 5).grow!.path).toBe(null);
    expect(growInto(raw, { path: "evoker", boons: ["tough", "tough", "tough"] }, 12).grow!.boons).toEqual(["tough"]);
    expect(canTake({ ...raw, abil: { ...raw.abil, int: 19 } }, "int+int")).toBe(false);
    expect(canTake(raw, "int+int+int")).toBe(false);
    expect(canTake(raw, "nonsense")).toBe(false);
  });
  it("엉뚱한 글에서는 아무것도 읽지 않는다", () => {
    expect(readGrow(null)).toBe(null);
    expect(readGrow({ path: "__proto__", boons: ["constructor", 3, "str+str", "tough"] })).toEqual({ path: null, boons: ["str+str", "tough"] });
    expect(tidyAction({ kind: "grow", path: "evoker", boons: ["int+int", "x"] })).toEqual({ kind: "grow", path: "evoker", boons: ["int+int"] });
    expect(tidyAction({ kind: "grow", path: 7, boons: 7 })).toEqual({ kind: "grow", path: null, boons: [] });
  });
  it("모든 재주는 숫자를 바꾼다", () => {
    for (const id of Object.keys(FEATS) as (keyof typeof FEATS)[]) {
      const c = CLS.find((q) => canTake(hero(q), id))!, plain = { ...hero(c), grow: { path: null, boons: [] as Boon[] } };
      expect(perksOf({ ...plain, grow: { path: null, boons: [id] } }, 4), id).not.toEqual(perksOf(plain, 4));
    }
  });
});

describe("판에서 자라기", () => {
  it("고를 것이 남으면 기다리고, 고르면 바로 붙는다", () => {
    const w = new World(field()), p = set(w, hero("wizard"), 4);
    expect(p.hero!.grow).toBeUndefined();
    const int = p.hero!.abil.int;
    w.act(p.id, { kind: "grow", path: "evoker", boons: ["int+int"] });
    expect(p.hero!.grow).toEqual({ path: "evoker", boons: ["int+int"] });
    expect(p.hero!.abil.int).toBe(int + 2);
    // 이미 고른 것은 길에서 바꾸지 못한다
    w.act(p.id, { kind: "grow", path: "abjurer" in PATHS ? ("abjurer" as PathId) : pathsOf("wizard")[1], boons: ["int+int"] });
    expect(p.hero!.grow!.path).toBe("evoker");
    // 레벨이 오르면 이어서 더 고른다
    w.fight.gain(p, LEVEL_XP[7] - p.xp);
    expect(due(p.hero!, 8)).toEqual({ path: false, boons: 1 });
    w.act(p.id, { kind: "grow", path: "evoker", boons: ["int+int", "tough"] });
    expect(p.hero!.grow!.boons).toEqual(["int+int", "tough"]);
    expect(p.maxHp).toBe(maxHpOf(p.hero!, 8));
  });
  it("야영지에서는 다시 고른다", () => {
    const w = new World(mapOf("camp")), p = set(w, grown("champion", 5), 5);
    w.act(p.id, { kind: "grow", path: "battlemaster" in PATHS ? ("battlemaster" as PathId) : pathsOf("fighter")[1], boons: ["dex+dex"] });
    expect(p.hero!.grow!.boons).toEqual(["dex+dex"]);
    expect(p.hero!.grow!.path).not.toBe("champion");
  });
  it("남의 캐릭터나 싸우는 중에는 고르지 못한다", () => {
    const w = new World(field([foe(12, 10.4)])), a = set(w, hero("wizard"), 4), b = set(w, hero("fighter"), 4);
    w.act(a.id, { kind: "grow", path: "champion", boons: [], who: b.id });
    expect(b.hero!.grow).toBeUndefined();
    for (let i = 0; i < 200 && a.mode !== "combat"; i++) w.setInput(a.id, { mx: 0, mz: -0.2, run: false }), w.step();
    expect(a.mode).toBe("combat");
    w.act(a.id, { kind: "grow", path: "evoker", boons: [] });
    expect(a.hero!.grow).toBeUndefined();
  });
  it("모든 길의 모든 기술이 12레벨에서 탈 없이 나간다", () => {
    for (const way of WAYS) {
      const h = grown(way, 12), ids = skillsOf(h, 12);
      ids.forEach((id, k) => {
        const w = new World(field([foe(12, 10.4, "goblin", 8), foe(12.8, 10.2, "goblin", 8)]), k + 1), p = set(w, h, 12), log: SimEvent[] = [];
        for (const e of w.ents.values()) if (e.mind) e.hp = e.maxHp = 900;
        p.hp = 20;
        p.yaw = 0;
        const run = (n: number) => {
          for (let i = 0; i < n; i++) w.setInput(p.id, { mx: 0, mz: 0, run: false, ax: 12, az: 10.4 }), w.step(), log.push(...w.snapshot().events);
        };
        run(8);
        p.hp = 60;
        w.act(p.id, { kind: "skill", n: k });
        run(100);
        // 행동 쇄도는 동작 없이 바로 켜진다
        if (id !== "surge") expect(log.some((e) => e.kind === "art" && e.id === id), `${way} ${id}`).toBe(true);
        for (const e of w.ents.values()) expect(Number.isFinite(e.x + e.z + e.hp + e.y), `${way} ${id}`).toBe(true);
      });
    }
  });
  it("저장하고 이어 하면 길과 단련이 그대로다", () => {
    const w = new World(createAmbushSite(), 3), h = grown("evoker", 8), p = set(w, h, 8);
    for (let i = 0; i < 5; i++) w.step();
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!;
    expect(s.crew[0].hero!.abil).toEqual(rawOf(h).abil);
    const v = new World(createAmbushSite(), 9), q = v.ents.get(restore(v, s))!;
    expect([q.level, q.hero!.grow, q.hero!.abil, q.maxHp, q.sheet]).toEqual([8, p.hero!.grow, p.hero!.abil, p.maxHp, p.sheet]);
  });
  it("옛 저장에서 레벨이 껑충 뛰어도 고를 것이 남아 있다", () => {
    const w = new World(createAmbushSite(), 3), p = set(w, hero("rogue"), 5), s = JSON.parse(JSON.stringify(saveOf(w, p.id)));
    s.crew[0].xp = 40000;
    delete s.crew[0].grow;
    const v = new World(createAmbushSite(), 3), q = v.ents.get(restore(v, tidySave(s)!))!;
    expect(q.level).toBe(8);
    expect(due(q.hero!, 8)).toEqual({ path: true, boons: 2 });
  });
});

describe("동료와 적의 등급", () => {
  it("동료는 제 성미대로 자란다", () => {
    for (const [id, who] of Object.entries(PEOPLE) as [Npc, (typeof PEOPLE)[Npc]][]) {
      if (!who.grow) continue;
      expect(PATHS[who.grow.path].cls, id).toBe(who.hero!.cls);
      const h = advise(who.hero!, 12, who.grow);
      expect(due(h, 12), id).toEqual({ path: false, boons: 0 });
      expect(h.grow!.path, id).toBe(who.grow.path);
    }
  });
  it("앞서 있던 동료는 플레이어가 따라올 때까지 기다린다", () => {
    const w = new World(field()), p = set(w, hero("fighter"), 1), c = set(w, PEOPLE.reshana.hero!, 4);
    c.who = "reshana";
    c.bot = newBot(p.id);
    const was = c.xp;
    w.fight.award(500);
    expect([p.xp, c.xp]).toEqual([500, was]);
    w.fight.award(5000);
    expect([p.xp, c.xp]).toEqual([5500, 5500]);
  });
  it("레벨이 높은 적은 더 질기고, 더 값지고, 이름이 다르다", () => {
    for (const k of Object.keys(BASE_LEVEL) as Kind[]) {
      if (k === "player") continue;
      const b = BASE_LEVEL[k];
      expect(foeHp(k, b + 3)).toBeGreaterThan(foeHp(k, b) * 2);
      if (foeXp(k, b)) expect(foeXp(k, b + 3)).toBeGreaterThan(foeXp(k, b));
      expect(sheetOf(k, b + 3, null).hit).toBeGreaterThan(sheetOf(k, b, null).hit);
    }
    expect(foeName("goblin", 1)).not.toBe(foeName("goblin", 5));
    expect([threatOf(5, 1), threatOf(3, 1), threatOf(3, 3), threatOf(1, 5)]).toEqual(["deadly", "hard", "even", "weak"]);
  });
  it("지역의 적은 저마다의 레벨대에 있고, 일행의 레벨을 따라가지 않는다", () => {
    const BANDS = { wilds: [1, 3], lair: [2, 4], manor: [4, 6], forest: [3, 8], castle: [4, 7] } as const;
    for (const [id, [lo, hi]] of Object.entries(BANDS) as [keyof typeof BANDS, readonly [number, number]][])
      for (const f of mapOf(id).foes ?? []) expect(f.lv ?? BASE_LEVEL[f.kind], `${id} ${f.band}`).toSatisfy((l: number) => l >= lo && l <= hi);
    for (const [who, l] of Object.entries(GRADE)) expect(l, who).toBeLessThanOrEqual(8);
    const w = new World(mapOf("castle"), 1), p = set(w, hero("fighter"), 12);
    w.step();
    expect(p.level).toBe(12);
    expect(w.fight.bandOf("gate").foes.every((e) => e.level === 5)).toBe(true);
  });
  it("큰 적은 여럿이 두드려도 제 차례를 갖는다", () => {
    const w = new World(field([foe(12, 9, "owlbear")])), p = set(w, hero("fighter"), 5), bear = [...w.ents.values()].find((e) => e.kind === "owlbear")!;
    w.step();
    const swat = () => w.fight.harm(p, bear, 1, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: -1, push: 0 });
    swat();
    expect(bear.hurt).toBeGreaterThan(0);
    let reeled = 0;
    for (let i = 0; i < 60; i++) {
      const was = bear.hurt;
      swat();
      if (bear.hurt > was) reeled++;
      w.step();
    }
    expect(reeled).toBe(0);
    expect(poiseOf("goblin", 1)).toBe(0);
    expect(poiseOf("goblin", 6)).toBeGreaterThan(poiseOf("goblin", 4));
  });
});
