import { beforeAll, describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { mapOf } from "../src/maps";
import { HostSession } from "../src/net/session";
import { DEFAULT_HERO } from "../src/sim/hero";
import type { GameMap } from "../src/sim/map";
import { TALK } from "../src/sim/rules";
import { moved, restful, restore, type Save, saveOf, tidySave } from "../src/sim/save";
import type { Ent, World } from "../src/sim/world";
import { World as Site } from "../src/sim/world";

let map: GameMap;
beforeAll(() => {
  map = createAmbushSite();
});
/** 저장소를 거치는 것과 똑같이: 글로 바꿨다가 읽고, 다듬는다. */
const pass = (s: Save): Save => tidySave(JSON.parse(JSON.stringify(s)))!;
const load = (s: Save) => {
  const w = new Site(map), id = restore(w, pass(s));
  return { w, id, me: w.ents.get(id)! };
};
const begin = () => {
  const w = new Site(map), id = w.addPlayer({ ...DEFAULT_HERO, name: "시험이", cls: "wizard" });
  return { w, id, me: w.ents.get(id)! };
};
const foes = (w: World) => [...w.ents.values()].filter((e) => e.mind);
const who = (w: World, n: string) => [...w.ents.values()].find((e) => e.who === n);
const idle = (w: World, n: number) => {
  for (let i = 0; i < n; i++) w.step();
};
/** 한 무리를 정식으로 쓰러뜨린다. */
const beat = (w: World, me: Ent, group: number) => {
  const at = map.foes!.map((f, i) => (f.group === group ? i : -1)), list = foes(w).filter((_, i) => at.includes(i)), g = list[0].mind!.group;
  w.fight.engage(g, me, false);
  for (const e of list) (e.hp = 0), (w.fight as unknown as { fell(e: Ent): void }).fell(e);
  idle(w, 60);
  return list;
};

describe("이어하기", () => {
  it("적었다가 읽고 다시 적으면 같은 글이 된다", () => {
    const { w, id, me } = begin();
    idle(w, 5);
    w.talks.join(me, who(w, "vistra")!);
    beat(w, me, 0);
    expect(restful(w)).toBe(true);
    const a = saveOf(w, id), b = load(a);
    expect(saveOf(b.w, b.id)).toEqual(a);
    expect(b.w.tick).toBe(w.tick);
  });

  it("레벨, 장비, 짐, 주문 슬롯, 체력이 이어진다", () => {
    const { w, id, me } = begin();
    w.fight.gain(me, 950);
    me.gold = 77;
    me.potions = 5;
    me.flasks = 4;
    me.bag = ["fang", "frostorb"];
    w.fight.equip(me, "frostorb");
    me.hp = 9;
    me.slots = 1;
    me.rests = 1;
    const b = load(saveOf(w, id)).me;
    expect(b).toMatchObject({ level: 3, xp: 950, gold: 77, potions: 5, flasks: 4, hp: 9, maxHp: me.maxHp, slots: 1, rests: 1, gear: me.gear, bag: me.bag, sheet: me.sheet });
    expect(b.gear!.weapon).toBe("frostorb");
    expect(b.hero).toMatchObject({ name: "시험이", cls: "wizard" });
  });

  it("쓰러뜨린 적은 쓰러진 채로 있고, 뒤진 시신은 비어 있다", () => {
    const { w, id, me } = begin();
    const down = beat(w, me, 0), xp = me.xp;
    down[0].spoils = null;
    down[1].spoils = { gold: 3, potions: 0, flasks: 0, items: ["scimitar"] };
    const b = load(saveOf(w, id));
    idle(b.w, 90);
    const list = foes(b.w);
    expect(list.length).toBe(map.foes!.length);
    expect(list.filter((e) => e.hp <= 0).length).toBe(4);
    expect(list[0].spoils).toBeNull();
    expect(list[1].spoils).toMatchObject({ gold: 3, items: ["scimitar"] });
    expect(Math.hypot(list[0].x - down[0].x, list[0].z - down[0].z)).toBeLessThan(0.7);
    // 이긴 싸움을 또 이기지는 않는다
    expect(b.me.xp).toBe(xp);
    expect(b.w.party.flags.has("won")).toBe(true);
  });

  it("숨은 적은 숨은 채로, 드러난 적은 드러난 채로 있다", () => {
    const { w, id } = begin(), hid = foes(w).find((e) => e.mind!.hidden)!;
    const again = load(saveOf(w, id));
    expect(foes(again.w).find((e) => e.mind!.hidden)!.mind!.hidden).toBe(hid.mind!.hidden);
    w.fight.unveil();
    expect(foes(load(saveOf(w, id)).w).some((e) => e.mind!.hidden)).toBe(false);
  });

  it("동료가 함께 돌아오고, 서 있던 자리에는 다시 나타나지 않는다", () => {
    const { w, id, me } = begin();
    w.party.flags.add("surina_in");
    w.talks.join(me, who(w, "surina")!);
    const b = load(saveOf(w, id)), s = [...b.w.ents.values()].filter((e) => e.who === "surina");
    expect(s.length).toBe(1);
    expect(s[0].bot?.leader).toBe(b.id);
    expect(s[0].npc).toBeNull();
    // 짐은 함께 쓴다
    b.me.gold += 5;
    expect(s[0].gold).toBe(b.me.gold);
    expect(who(b.w, "vistra")!.npc).toBe("vistra");
  });

  it("동료를 조종하던 중이었으면 그 동료로 잇는다", () => {
    const { w, id, me } = begin();
    w.talks.join(me, who(w, "vistra")!);
    const v = who(w, "vistra")!;
    expect(w.party.control(id, v.id)).toBe(true);
    const s = new HostSession(map, { ...DEFAULT_HERO, name: "새이름" }, pass(saveOf(w, v.id))), now = s.world.ents.get(s.playerId)!;
    expect(now.who).toBe("vistra");
    expect(now.bot).toBeNull();
    const mine = s.world.party.all().find((e) => !e.who)!;
    expect(mine.bot?.leader).toBe(s.playerId);
    // 이름과 외형은 메인 화면에서 고친 것을 따르고, 클래스는 저장된 것을 따른다
    expect(mine.hero).toMatchObject({ name: "새이름", cls: "wizard" });
  });

  it("이야기에서 있었던 일과 고른 선택지, 낫게 해 준 사람의 체력이 이어진다", () => {
    const { w, id } = begin(), s = who(w, "surina")!;
    w.party.flags.add("surina_met");
    w.party.done.add("surina.ask.1");
    s.hp = s.maxHp;
    const b = load(saveOf(w, id));
    expect([...b.w.party.flags]).toEqual(["surina_met"]);
    expect([...b.w.party.done]).toEqual(["surina.ask.1"]);
    expect(who(b.w, "surina")!.hp).toBe(s.maxHp);
  });

  it("지난 대화가 이어지고, 가득 차도 가볍고, 없어진 대본의 줄은 버린다", () => {
    const { w, id, me } = begin();
    w.talks.open(me, "surina", who(w, "surina")!);
    for (let i = 0; i < 3; i++) w.talks.say(me, -1);
    w.talks.close(me);
    const said = w.party.log.map(({ say, by }) => [say, by]);
    expect(said.length).toBeGreaterThan(2);
    const s = saveOf(w, id), b = load(s);
    expect(b.w.party.log.map(({ say, by }) => [say, by])).toEqual(said);
    // 이어서 말하면 번호도 이어진다
    b.w.party.note("surina/ask.0", "다른이");
    expect(new Set(b.w.party.log.map((r) => r.id)).size).toBe(said.length + 1);
    s.log!.rows.push("0 surina/nowhere.0", "7 surina/meet.0", "x", "0 constructor/meet.0", "0 nib/ask=0+x", "0 surina/meet=0+17");
    expect(tidySave(JSON.parse(JSON.stringify(s)))!.log!.rows.length).toBe(said.length + 1);
    for (let i = 0; i < 500; i++) w.party.note("surina/meet=0+17", `이름${i % 4}`);
    expect(w.party.log.length).toBe(TALK.log);
    expect(JSON.stringify(saveOf(w, id)).length).toBeLessThan(20000);
    expect(load(saveOf(w, id)).w.party.log.length).toBe(TALK.log);
  });

  it("부서진 통은 없고, 옮긴 통은 옮긴 자리에서 길을 막고, 떨어진 물건은 남아 있다", () => {
    const { w, id } = begin(), [a, b] = [...w.things.all.values()].filter((t) => t.kind === "barrel" || t.kind === "crate");
    const from = { x: b.x, z: b.z };
    w.things.shatter(a, 0, null);
    w.things.push(b, 1, 0, 0.8, 0);
    idle(w, 60);
    w.things.drops = [{ id: 900, x: 22, y: 0, z: 26, loot: { gold: 6, potions: 0, flasks: 0, items: [] } }];
    const c = load(saveOf(w, id)).w, list = [...c.things.all.values()];
    expect(list.length).toBe(w.things.all.size);
    expect(list.some((t) => t.n === a.n)).toBe(false);
    const moved = list.find((t) => t.n === b.n)!;
    expect(moved.x).toBeCloseTo(b.x, 5);
    expect(Math.hypot(moved.x - from.x, moved.z - from.z)).toBeGreaterThan(0.2);
    expect(c.blocks(moved.x, moved.z)?.some((q) => q.thing === moved.id)).toBe(true);
    expect(c.things.drops[0].loot.gold).toBe(6);
  });

  it("들고 있던 통은 내려놓은 것으로, 화염병은 도로 넣은 것으로 친다", () => {
    const { w, id, me } = begin(), t = [...w.things.all.values()].find((q) => q.kind === "barrel")!, flasks = me.flasks;
    w.things.take(me, t);
    idle(w, 2);
    const b = load(saveOf(w, id));
    expect(b.me.hold).toBe(0);
    expect(b.w.things.all.size).toBe(w.things.all.size);
    w.things.putDown(me, true);
    w.fight.flask(me);
    expect(me.flasks).toBe(flasks - 1);
    expect(load(saveOf(w, id)).me.flasks).toBe(flasks);
  });

  it("같은 저장에서 같은 조작을 하면 같은 일이 일어난다", () => {
    const { w, id, me } = begin();
    w.teleport(id, 17.4, 29);
    idle(w, 1);
    me.hp = 8;
    const s = saveOf(w, id);
    const run = () => {
      const b = load(s);
      for (let i = 0; i < 400; i++) b.w.setInput(b.id, { mx: 0, mz: i < 60 ? 1 : 0, run: true, attack: i > 60, ax: 17, az: 33 }), b.w.step();
      return JSON.stringify(b.w.snapshot());
    };
    expect(run()).toBe(run());
  });

  it("싸우거나 이야기하거나 쓰러졌으면 적지 않는다", () => {
    const s = new HostSession(map, DEFAULT_HERO), w = s.world, me = w.ents.get(s.playerId)!;
    expect(s.save()).not.toBeNull();
    s.sendAction({ kind: "wake" });
    expect(s.save()).toBeNull();
    w.talks.cut(me);
    expect(s.save()).not.toBeNull();
    w.fight.engage(foes(w)[0].mind!.group, me, false);
    expect(s.save()).toBeNull();
    const t = new HostSession(map, DEFAULT_HERO);
    t.world.ents.get(t.playerId)!.hp = 0;
    expect(t.save()).toBeNull();
  });
});

describe("손댄 저장", () => {
  it("뼈대가 틀리면 버린다", () => {
    const { w, id } = begin(), s = saveOf(w, id);
    for (const bad of [null, 3, "x", [], {}, { ...s, v: 9 }, { ...s, crew: [] }, { ...s, crew: [{ ...s.crew[0], hero: null }] }, { ...s, crew: [{ ...s.crew[0], hero: { ...s.crew[0].hero, cls: "constructor" } }] }]) expect(tidySave(bad)).toBeNull();
  });

  it("값이 틀리면 고쳐서 읽고, 그래도 판이 돈다", () => {
    const { w, id } = begin(), s = JSON.parse(JSON.stringify(saveOf(w, id)));
    Object.assign(s.crew[0], { hp: 1e9, slots: 50, x: "a", z: null, gear: { weapon: "없는 것", armor: "splint", charm: "longsword" }, uses: { toString: 3, shield: -4 } });
    Object.assign(s.party, { gold: -5, bag: ["fang", "fang", "toString", 3], order: "??" });
    s.sites.ambush.foes.push({ kind: "player" }, { kind: "dragon" }, null, { kind: "wolf", group: 9, x: 1e9, z: 2, hp: 500 });
    s.sites.ambush.things.list.push([0, 1, 2], ["a", 1, 1, 1, 1], [9999, 20, 20, 0, 5]);
    s.sites.ambush.drops = [{ x: 1e9, z: 1, loot: {} }, 4];
    s.sites.toString = 3;
    s.sites.ambush.folk = { __proto__: 1, nobody: 3 };
    const b = load(s);
    expect(b.me.hp).toBe(b.me.maxHp);
    expect(b.me.slots).toBe(b.me.sheet.slots);
    // 위저드는 미늘판을 입지 못한다
    expect(b.me.gear).toEqual({ weapon: "firewand", armor: "robe", charm: null });
    expect(b.me).toMatchObject({ gold: 0, bag: ["fang", "fang"], x: map.spawn.x, z: map.spawn.z });
    expect(foes(b.w).length).toBe(map.foes!.length + 1);
    idle(b.w, 120);
    expect(Number.isFinite(b.me.y)).toBe(true);
  });

  it("맵의 물건 수가 달라졌으면 물건은 처음대로 둔다", () => {
    const { w, id } = begin(), s = saveOf(w, id);
    const here = s.sites.ambush, put = (things: typeof here.things) => ({ ...s, sites: { ambush: { ...here, things } } });
    expect(load(put({ of: 3, list: [] })).w.things.all.size).toBe(w.things.all.size);
    expect(load(put({ ...here.things, list: [] })).w.things.all.size).toBe(0);
  });

  it("맵이 하나뿐이던 때의 저장도 읽는다", () => {
    const { w, id } = begin(), { v: _v, at: _at, sites, ...rest } = pass(saveOf(w, id));
    const old = tidySave({ v: 1, site: "트라이보어 길 · 습격 현장", ...rest, ...sites.ambush })!;
    expect(old.at).toBe("ambush");
    expect(old.sites.ambush.foes.length).toBe(sites.ambush.foes.length);
    expect(tidySave({ ...old, at: "없는 곳" })).toBeNull();
  });

  it("다른 맵으로 떠났다가 돌아오면 두고 온 것이 그대로 있다", () => {
    const { w, me, id } = begin();
    const dead = beat(w, me, 0).length;
    const left = pass(saveOf(w, id));
    expect(left.sites.ambush.foes.filter((f) => f.hp === 0).length).toBe(dead);
    const gate = (to: string) => ({ x: 0, z: 0, r: 2, to, at: { x: to === "wilds" ? 52 : 20, z: to === "wilds" ? 176.5 : 23.5, yaw: 1 }, label: "" });
    const there = pass(moved(left, gate("wilds"))!), far = new Site(mapOf("wilds")), lead = restore(far, there), us = far.ents.get(lead)!;
    expect(Math.hypot(us.x - 52, us.z - 176.5)).toBeLessThan(2);
    // 일행의 것은 그대로 지니고 간다
    expect({ xp: us.xp, gear: us.gear, gold: us.gold }).toEqual({ xp: me.xp, gear: me.gear, gold: me.gold });
    idle(far, 60);
    const back = pass(moved(pass(saveOf(far, lead)), gate("ambush"))!);
    expect(Object.keys(back.sites).sort()).toEqual(["ambush", "wilds"]);
    expect(back.sites.ambush).toEqual(left.sites.ambush);
    expect(moved(back, gate("없는 곳"))).toBeNull();
  });
});
