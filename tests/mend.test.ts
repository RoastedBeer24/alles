// 점검에서 찾아 고친 것이 되돌아오지 않는지 본다. 규칙마다의 시험은 저마다의 파일에 있다.
import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { CLASSES, type ClassId } from "../src/sim/classes";
import { Field } from "../src/sim/field";
import { advise, PATHS, type PathId, rawOf } from "../src/sim/growth";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { LEVEL_XP, rollCost } from "../src/sim/items";
import { packLog, unpackLog } from "../src/sim/log";
import type { GameMap } from "../src/sim/map";
import { foeXp, STAMINA } from "../src/sim/rules";
import { packHero, restore, saveOf, tidySave } from "../src/sim/save";
import type { Kind } from "../src/sim/types";
import { World } from "../src/sim/world";
import { SCENES } from "../src/story";
import { PEOPLE } from "../src/story/cast";
import { DEEDS, weigh } from "../src/story/deeds";
import type { Beat, Npc } from "../src/story/types";

function field(foes: GameMap["foes"] = [], more: Partial<GameMap> = {}): GameMap {
  const w = 24, h = 24, zero = Field.constant(w, h, 0);
  return {
    id: "test", name: "시험", w, h, base: zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null, cliffs: [],
    props: [], spawn: { x: 12, z: 12 }, ambient: [], foes, paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h }, ...more,
  };
}
const hero = (cls: ClassId, more: Partial<Hero> = {}): Hero => {
  const c = CLASSES[cls], abil = { ...c.base };
  abil[c.boost[0]] += 2;
  abil[c.boost[1]] += 1;
  return { ...DEFAULT_HERO, cls, abil, race: "human", ...more };
};
const foe = (x: number, z: number, kind: Kind = "goblin", band?: string) => ({ kind, x, z, yaw: 0, group: 0, ...(band ? { band } : {}) });
/** 길을 고르고 이 레벨까지 자란 사람. */
function set(w: World, path: PathId, level: number) {
  const h = advise(hero(PATHS[path].cls), level, { path }), p = w.ents.get(w.addPlayer(rawOf(h)))!;
  w.fight.gain(p, LEVEL_XP[level - 1], true);
  w.fight.shape(p, h.grow!);
  return p;
}
const foes = (w: World) => [...w.ents.values()].filter((e) => e.mind);
const run = (w: World, n: number, each?: () => void) => { for (let i = 0; i < n; i++) each?.(), w.step(); };
const again = (w: World, id: number) => tidySave(JSON.parse(JSON.stringify(saveOf(w, id))))!;

describe("싸움의 규칙", () => {
  it("겁에 질린 적은 정말로 달아난다", () => {
    const far = (fear: boolean) => {
      const w = new World(field([foe(12, 9, "orc")]), 3), p = set(w, "life", 3), e = foes(w)[0];
      p.hp = p.maxHp = 500;
      w.fight.engage(e.mind!.group, p, false);
      e.mind!.delay = 0;
      if (fear) w.fight.cast.put(p, e, "fear", 180);
      run(w, 90);
      return Math.hypot(e.x - p.x, e.z - p.z);
    };
    expect(far(true)).toBeGreaterThan(far(false) + 3);
  });
  it("멍한 동안에는 누구도 휘두르거나 기술을 쓰지 못한다", () => {
    const w = new World(field([foe(12, 11)]), 3), p = set(w, "champion", 5);
    p.drawn = true, p.mode = "combat";
    w.fight.cast.put(foes(w)[0], p, "daze", 60);
    run(w, 30, () => w.setInput(p.id, { mx: 0, mz: 0, run: false, attack: true, ax: 12, az: 11 }));
    expect(p.swing).toBeNull();
    expect(p.buffs.has("daze")).toBe(true);
    run(w, 45, () => w.setInput(p.id, { mx: 0, mz: 0, run: false, attack: true, ax: 12, az: 11 }));
    expect(p.swing).not.toBeNull();
  });
  it("묶인 늑대는 뛰어들지 못한다", () => {
    const w = new World(field([foe(12, 8.6, "wolf")]), 5), p = set(w, "champion", 5), e = foes(w)[0];
    p.hp = p.maxHp = 900;
    w.fight.engage(e.mind!.group, p, false);
    const at = { x: e.x, z: e.z };
    run(w, 150, () => e.buffs.set("held", { left: 30, by: p.id }));
    expect(Math.hypot(e.x - at.x, e.z - at.z)).toBeLessThan(0.6);
  });
  it("빨라졌다고 추가 공격이 줄지 않는다", () => {
    const blows = (haste: boolean) => {
      const w = new World(field([foe(12, 10.8, "ogre")]), 9), p = set(w, "champion", 11), e = foes(w)[0];
      w.fight.d20 = () => 15;
      let swings = 0, hits = 0;
      run(w, 420, () => {
        e.hp = e.maxHp = 9999, p.hp = p.maxHp, p.stamina = 100, e.kx = e.kz = 0, (e.x = 12), (e.z = 10.8), (p.x = 12), (p.z = 12);
        e.mind!.wait = 99;
        if (haste) p.buffs.set("haste", { left: 30, by: p.id });
        w.setInput(p.id, { mx: 0, mz: 0, run: false, attack: true, ax: 12, az: 10.8 });
        for (const v of w.events) v.kind === "windup" && v.by === p.id ? swings++ : v.kind === "hit" && v.by === p.id && hits++;
        w.events.length = 0;
      });
      return hits / swings;
    };
    const plain = blows(false), quick = blows(true);
    expect(plain).toBeGreaterThan(2.6);
    expect(quick).toBeGreaterThan(plain - 0.15);
  });
  it("몸에 두른 주문은 약속한 무리를 해치지 않는다", () => {
    const w = new World(field([foe(12, 6, "orc", "bridge")]), 2), p = set(w, "life", 5), e = foes(w)[0];
    w.party.flags.add("pact_bridge");
    w.fight.cast.use(p, "guardians");
    run(w, 60);
    w.teleport(p.id, 12, 7.3);
    run(w, 90);
    expect(e.hp).toBe(e.maxHp);
    expect(e.mind!.group.state).toBe("calm");
    expect(w.party.flags.has("pact_bridge")).toBe(true);
  });
  it("같은 상대에게 다른 사람의 표식이 덮이면 먼저 건 사람의 집중이 풀린다", () => {
    const w = new World(field([foe(12, 6, "ogre")]), 2), a = set(w, "hunter", 5), b = set(w, "fiend", 5), e = foes(w)[0];
    w.fight.cast.put(a, e, "mark", 600, "mark");
    w.fight.cast.tick(a);
    expect(a.focus).not.toBeNull();
    w.fight.cast.put(b, e, "mark", 600, "hex");
    w.fight.cast.tick(a), w.fight.cast.tick(b);
    expect(a.focus).toBeNull();
    expect(b.focus).not.toBeNull();
  });
  it("스태미나를 덜 쓰는 재주는 구르기에도 든다", () => {
    const w = new World(field()), p = set(w, "champion", 7);
    expect(p.sheet.ease).toBeCloseTo(0.8);
    expect(rollCost(p.sheet)).toBeLessThan(STAMINA.roll);
  });
  it("쓰러지지 않고 버틴 힘은 다른 곳에 가도 돌아오지 않는다", () => {
    const w = new World(mapOf("wilds")), p = set(w, "champion", 9);
    p.stand = false;
    expect(packHero(p).stand).toBe(false);
    const n = new World(mapOf("wilds")), id = restore(n, again(w, p.id));
    expect(n.ents.get(id)!.stand).toBe(false);
  });
});

describe("성장과 경험치", () => {
  it("야영지에서 길과 재주를 바꿔도 몸과 주문은 그대로다", () => {
    const w = new World(field([], { camp: {} as never })), p = set(w, "land", 8), boons = [...p.hero!.grow!.boons];
    p.hp = 5, p.slots = 0;
    for (let i = 0; i < 6; i++) for (const path of ["spores", "land"] as const) w.fight.grow(p, { path, boons });
    expect(p.hero!.grow!.path).toBe("land");
    expect(p.hp).toBeLessThanOrEqual(5);
    expect(p.slots).toBe(0);
  });
  it("싸우지 않고 쓰러뜨린 적은 한 번만 세고, 마지막 하나였으면 이긴 것으로 적는다", () => {
    const w = new World(field([foe(12, 6, "orc", "camp"), foe(13, 6, "orc", "camp")]), 2), p = set(w, "champion", 5), [a, b] = foes(w), was = p.xp;
    a.hp = 0, w.fight.bounty(a);
    expect(w.party.flags.has("beat_camp")).toBe(false);
    b.hp = 0, w.fight.bounty(b);
    expect(p.xp - was).toBe(foeXp("orc", a.level) + foeXp("orc", b.level));
    expect(w.party.flags.has("beat_camp")).toBe(true);
    // 하나는 밟혀 죽고 하나는 싸워 이겼다
    const v = new World(field([foe(12, 6, "orc", "camp"), foe(13, 6, "orc", "camp")]), 2), q = set(v, "champion", 5), [c, d] = foes(v), from = q.xp;
    c.hp = 0, v.fight.bounty(c);
    v.fight.engage(d.mind!.group, q, false);
    v.fight.harm(q, d, 999, "불", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    run(v, 3);
    expect(q.xp - from).toBe(foeXp("orc", c.level) + foeXp("orc", d.level));
  });
});

describe("이야기의 표시", () => {
  const does = (b: Beat) => [...(b.do ?? []), ...(b.opts ?? []).flatMap((o) => [...(o.do ?? []), ...((o as { fail?: { do?: Beat["do"] } }).fail?.do ?? [])])];
  it("동료가 떠나고 남은 표시는 대본이 함부로 세우지 않는다", () => {
    const own = /^rift/, bad: string[] = [];
    for (const [id, s] of Object.entries(SCENES)) for (const [k, b] of Object.entries(s.beats)) for (const d of does(b)) {
      const f = (d as { flag?: string }).flag, m = f && /^(.+)_(left|warned)$/.exec(f);
      if (m && PEOPLE[m[1] as Npc]?.hero && !own.test(id)) bad.push(`${id}.${k}: ${f}`);
    }
    expect(bad).toEqual([]);
  });
  it("예전의 저장에서 볼라의 까닭과 탈리스의 계약을 새 이름으로 읽는다", () => {
    const w = new World(mapOf("wilds")), p = w.ents.get(w.addPlayer(hero("fighter")))!;
    for (const f of ["vola_left", "tallis_free"]) w.party.flags.add(f);
    const { flags } = again(w, p.id).party;
    expect(flags).toEqual(expect.arrayContaining(["vola_why", "tallis_loose"]));
    expect(flags).not.toContain("vola_left");
    expect(flags).not.toContain("tallis_free");
    w.party.flags.add("vola_warned");
    expect(again(w, p.id).party.flags).toContain("vola_left");
  });
});

describe("한 사람은 한 사람이다", () => {
  /** 동료를 조종하는 채로 이야기한다. */
  const pair = () => {
    const w = new World(mapOf("phandalin"), 7), p = w.ents.get(w.addPlayer(hero("fighter")))!;
    run(w, 5);
    const v = [...w.ents.values()].find((e) => e.npc && PEOPLE[e.npc].hero && e.who)!;
    w.party.flags.add(`${v.who}_in`);
    w.talks.join(p, v);
    w.party.control(p.id, v.id);
    return { w, p, v };
  };
  it("동료를 조종하는 동안에도 자리와 마음은 본 캐릭터의 것이다", () => {
    const { w, p, v } = pair();
    expect(p.bot?.leader).toBe(v.id);
    expect(w.party.self(v)).toBe(p);
    expect(w.bonds.seatOf(v)).toBe(p.seat ?? "");
  });
  it("조종하던 동료가 떠나면 본 캐릭터로 돌아온다", () => {
    const { w, p, v } = pair();
    expect(w.party.handBack(v)).toBe(p);
    expect(p.bot).toBeNull();
    expect(v.bot?.leader).toBe(p.id);
  });
  it("이미 지나간 물음에 뒤늦게 온 대답은 버린다", () => {
    const w = new World(mapOf("phandalin"), 7), p = w.ents.get(w.addPlayer(hero("fighter")))!, e = [...w.ents.values()].find((q) => q.npc && SCENES[q.npc as keyof typeof SCENES])!;
    w.talks.open(p, e.npc as never, e);
    const was = w.talks.state(p)!;
    w.act(p.id, { kind: "say", n: was.opts.length ? 0 : -1, at: "다른 자리" } as never);
    expect(w.talks.state(p)!.at).toBe(was.at);
    w.act(p.id, { kind: "say", n: was.opts.length ? 0 : -1, at: was.at } as never);
    expect(w.talks.state(p)?.at).not.toBe(was.at);
  });
  it("지난 대화는 누가 한 말인지 자리까지 담는다", () => {
    const { w, v } = pair();
    w.party.handBack(v);
    w.talks.open(w.party.self(v), v.who as never, v);
    const log = w.party.log, got = unpackLog(packLog(log));
    expect(log.length).toBeGreaterThan(0);
    expect(got.map((r) => r[2])).toEqual(log.map((r) => r.seat));
  });
});

describe("사과와 되돌리기", () => {
  it("한 사람의 사과가 다른 사람의 잘못까지 지우지 않는다", () => {
    const w = new World(mapOf("phandalin"), 7), p = w.ents.get(w.addPlayer(hero("fighter")))!, q = w.ents.get(w.addPlayer({ ...hero("rogue"), name: "미라" }))!;
    q.seat = "mira1";
    run(w, 5);
    const b = w.bonds;
    w.party.flags.add("surina_in");
    const id = Object.keys(DEEDS).find((k) => weigh("surina", k) <= -3 && !DEEDS[k].if)!;
    // 표시를 쥔 사람이 한 일로 적힌다
    b.hand(id, q);
    w.party.flags.add(id);
    b.scan(true);
    (b as unknown as { learn(q: Npc, i: string, n: number): void }).learn("surina", id, 0);
    expect(b.owes("surina", "mira1")).toBe(true);
    b.atone("surina", p);
    expect(b.owes("surina", "mira1")).toBe(true);
    b.atone("surina", q);
    expect(b.owes("surina", "mira1")).toBe(false);
  });
});
