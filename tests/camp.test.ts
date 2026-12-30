import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { autoMeal, fillOf, START_FOOD } from "../src/sim/food";
import { CAMP, REST } from "../src/sim/rules";
import { camped, restful, restore, type Save, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

const hero = { ...DEFAULT_HERO, name: "시험이", cls: "wizard" as const };
const pass = (s: Save): Save => tidySave(JSON.parse(JSON.stringify(s)))!;
/** 야영지에 선 일행. flags는 지금까지 있었던 일. */
function camp(flags: string[] = []) {
  const w = new World(mapOf("camp")), id = w.addPlayer(hero);
  for (const f of flags) w.party.flags.add(f);
  w.spawnFolk();
  return { w, id, me: w.ents.get(id)! };
}
const DREAMT = ["night_dream", "night_tally", "night_stakes", "night_firewatch"];
const who = (w: World, n: Npc) => [...w.ents.values()].find((e) => e.who === n);
const run = (w: World, n: number, until?: () => boolean) => {
  const seen: SimEvent[] = [];
  for (let i = 0; i < n && !until?.(); i++) w.step(), seen.push(...w.snapshot().events);
  return seen;
};
const lie = (w: World, p: Ent, i = 0) => {
  const b = w.map.camp!.beds[i];
  w.teleport(p.id, b.x, b.z + 0.7);
  w.step();
  w.act(p.id, { kind: "interact" });
};
/** 저녁을 알아서 차려 먹고 눕는다. */
const sleep = (w: World, p: Ent, i = 0) => (w.act(p.id, { kind: "table", auto: true }), lie(w, p, i));
/** 끝날 때까지 첫 선택지로 이야기를 넘긴다. */
const chat = (w: World, p: Ent) => {
  for (let i = 0; i < 200 && p.talk; i++) {
    const t = w.talks.state(p)!;
    w.act(p.id, { kind: "say", n: t.opts.length ? 0 : -1 });
    w.step();
  }
};
const pick = (w: World, p: Ent, text: string) => {
  while (!w.talks.state(p)!.opts.length) w.act(p.id, { kind: "say", n: -1 });
  const n = w.talks.state(p)!.opts.findIndex((q) => q.text.includes(text));
  expect(n, text).toBeGreaterThanOrEqual(0);
  w.act(p.id, { kind: "say", n });
};

describe("야영지로 오가기", () => {
  it("둘레가 조용하면 떠나고, 적이 가까우면 못 떠난다", () => {
    const w = new World(mapOf("ambush")), id = w.addPlayer(hero), foe = [...w.ents.values()].find((e) => e.mind)!;
    for (const e of w.ents.values()) if (e.mind) w.teleport(e.id, 60, 30);
    w.act(id, { kind: "camp" });
    expect(w.snapshot().events).toContainEqual(expect.objectContaining({ kind: "travel", gate: -1 }));
    w.teleport(foe.id, w.ents.get(id)!.x + 6, w.ents.get(id)!.z);
    w.act(id, { kind: "camp" });
    expect(w.snapshot().events).toContainEqual(expect.objectContaining({ kind: "gather", why: "near" }));
  });
  it("떠났던 자리로 돌아온다", () => {
    const w = new World(mapOf("ambush")), id = w.addPlayer(hero), me = w.ents.get(id)!;
    run(w, 5);
    const at = [me.x, me.z], go = pass(camped(saveOf(w, id))!);
    expect(go.at).toBe("camp");
    const c = new World(mapOf("camp")), cid = restore(c, go);
    run(c, 5);
    c.party.flags.add("slept");
    const home = pass(camped(pass(saveOf(c, cid)))!);
    expect(home.at).toBe("ambush");
    expect(home.back).toBeUndefined();
    expect(home.party.flags).not.toContain("slept");
    expect(Math.hypot(home.crew[0].x - at[0], home.crew[0].z - at[1])).toBeLessThan(0.5);
  });
  it("앉는 자리와 잠자리가 모두 설 수 있는 땅이다", () => {
    const w = new World(mapOf("camp")), c = w.map.camp!;
    for (const [i, p] of [...c.seats, ...c.beds].entries()) {
      expect(inBounds(w.map, p.x, p.z), String(i)).toBe(true);
      const id = w.addPlayer(hero), e = w.ents.get(id)!;
      w.teleport(id, p.x, p.z);
      run(w, 3);
      expect(Math.hypot(e.x - p.x, e.z - p.z), String(i)).toBeLessThan(0.3);
      w.removePlayer(id);
    }
  });
  it("먹을 것이 적히지 않은 옛 저장은 하룻밤 몫을 받고, 수만 적힌 저장은 빵과 육포로 바뀐다", () => {
    const { w, id } = camp(), s = JSON.parse(JSON.stringify(saveOf(w, id)));
    delete s.party.food;
    delete s.party.nights;
    expect(tidySave(s)!.party).toMatchObject({ food: START_FOOD, nights: 0 });
    s.party.food = 5;
    expect(tidySave(s)!.party.food).toEqual({ bread: 2, jerky: 3 });
  });
});

describe("긴 휴식", () => {
  it("누우면 밤이 지나고 모두 되찾는다", () => {
    const { w, me } = camp(DREAMT);
    Object.assign(me, { hp: 1, slots: 0, rests: 0 });
    w.party.luck = false;
    expect(me.food).toEqual(START_FOOD);
    // 상을 차리지 않고 누우려 하면 저녁상부터 보여 준다
    lie(w, me);
    expect(me.abed).toBe(false);
    expect(w.snapshot().events.some((e) => e.kind === "supper")).toBe(true);
    w.act(me.id, { kind: "table", auto: true });
    expect(fillOf(w.camp.table)).toBe(CAMP.need);
    lie(w, me);
    expect(me.abed).toBe(true);
    const seen = run(w, 400, () => w.camp.phase === "morn");
    expect(seen.some((e) => e.kind === "slept" && e.full)).toBe(true);
    expect(me).toMatchObject({ hp: me.maxHp, slots: me.sheet.slots, food: {}, abed: false });
    expect(me.rests).toBeGreaterThanOrEqual(REST.times);
    expect(w.party.luck).toBe(true);
    // 같은 날 두 번 자지는 못한다
    expect(w.camp.bed(me)).toBeNull();
  });
  it("먹을 것을 하나씩 올리고 덜며, 가진 것보다 많이 올리지는 못한다", () => {
    const { w, me } = camp(DREAMT);
    w.party.purse.food = { apple: 2, ham: 1 };
    w.act(me.id, { kind: "meal", food: "apple", n: 9 });
    expect(w.camp.table).toEqual({ apple: 2 });
    w.act(me.id, { kind: "meal", food: "apple", n: 1 });
    w.act(me.id, { kind: "meal", food: "nothing" as never, n: 1 });
    expect(w.camp.table).toEqual({ apple: 1 });
    w.act(me.id, { kind: "table", auto: true });
    expect(w.camp.table).toEqual({ apple: 2, ham: 1 });
    w.act(me.id, { kind: "table", auto: false });
    expect(w.camp.table).toEqual({});
  });
  it("솥 곁에서는 저녁상을 차린다", () => {
    const { w, me } = camp(DREAMT), f = w.map.camp!.fire;
    w.teleport(me.id, f.x + 0.2, f.z + 1.3);
    w.step();
    expect(w.fight.prompt(me)?.does).toBe("meal");
  });
  it("알아서 채우면 남기는 것이 없게 고르고, 햄은 아껴 둔다", () => {
    expect(fillOf(autoMeal({ meat: 2, apple: 1, bread: 1, ham: 3 }))).toBe(8);
    expect(autoMeal({ bread: 4, ham: 2 })).toEqual({ bread: 4 });
    expect(autoMeal({ apple: 3 })).toEqual({ apple: 3 });
    expect(fillOf(autoMeal({ ham: 1, cheese: 9 }, { ham: 1 }))).toBe(8);
  });
  it("덜 차린 상으로는 그만큼만, 굶으면 절반만 되찾는다", () => {
    const half = camp(DREAMT);
    half.w.party.purse.food = { bread: 2 };
    half.me.hp = 1;
    half.w.act(half.me.id, { kind: "table", auto: true });
    lie(half.w, half.me);
    run(half.w, 400, () => half.w.camp.phase === "morn");
    expect(half.me.hp).toBe(Math.min(half.me.maxHp, 1 + Math.ceil(half.me.maxHp * 0.75)));
    expect(half.me.food).toEqual({});
    const { w, me } = camp(DREAMT);
    w.party.purse.food = { ham: 1 };
    Object.assign(me, { hp: 1, slots: 0 });
    lie(w, me);
    w.act(me.id, { kind: "lie" });
    run(w, 400, () => w.camp.phase === "morn");
    expect(me.hp).toBe(1 + Math.ceil(me.maxHp / 2));
    expect(me.slots).toBe(Math.ceil(me.sheet.slots / 2));
    expect(me.food).toEqual({ ham: 1 });
  });
  it("움직이면 일어나고, 밤이 오는 동안에는 저장하지 않는다", () => {
    const { w, me } = camp(DREAMT), other = w.ents.get(w.addPlayer(hero))!;
    sleep(w, me);
    run(w, 5);
    expect(me.abed).toBe(true);
    // 다른 사람이 아직 서 있으면 밤이 오지 않는다
    run(w, 100);
    expect(w.camp.phase).toBe("eve");
    w.setInput(me.id, { mx: 1, mz: 0, run: false });
    w.step();
    expect(me.abed).toBe(false);
    w.setInput(me.id, { mx: 0, mz: 0, run: false });
    sleep(w, me);
    sleep(w, other, 1);
    w.step();
    expect(w.camp.phase).toBe("fall");
    expect(restful(w)).toBe(false);
    w.setInput(me.id, { mx: 1, mz: 0, run: false });
    run(w, 10);
    expect(me.abed).toBe(true);
    run(w, 400, () => w.camp.phase === "morn");
    expect(me.abed || other.abed).toBe(false);
  });
  it("남의 잠자리에는 눕지 못한다", () => {
    const { w, me } = camp(DREAMT), other = w.ents.get(w.addPlayer(hero))!;
    sleep(w, me);
    sleep(w, other);
    expect(other.abed).toBe(false);
  });
});

describe("밤의 일", () => {
  it("첫날에는 꿈을 꾸고, 다음부터는 곁에 있는 사람의 일이 차례로 온다", () => {
    const { w, me } = camp(["surina_camp", "vistra_camp"]), seen: string[] = [];
    for (let i = 0; i < 5; i++) {
      w.camp.phase = "eve";
      w.party.purse.food = { bread: 9 };
      sleep(w, me);
      run(w, 200, () => !!me.talk || w.camp.phase === "morn");
      if (me.talk) seen.push(me.talk.scene);
      chat(w, me);
      run(w, 200, () => w.camp.phase === "morn");
      expect(w.camp.phase).toBe("morn");
    }
    expect(seen).toEqual(["dream", "tally", "stakes", "firewatch"]);
    expect(w.party.nights).toBe(5);
  });
  it("첫 지역을 떠난 뒤로는 늦게 만난 사람의 밤도 하루 걸러 온다", () => {
    const { w, me } = camp(["night_dream", "surina_camp", "vistra_camp", "westra_camp", "castle_in"]), seen: string[] = [];
    for (let i = 0; i < 3; i++) {
      w.camp.phase = "eve";
      w.party.purse.food = { bread: 9 };
      sleep(w, me);
      run(w, 200, () => !!me.talk || w.camp.phase === "morn");
      if (me.talk) seen.push(me.talk.scene);
      chat(w, me);
      run(w, 200, () => w.camp.phase === "morn");
    }
    expect(new Set(seen)).toEqual(new Set(["tally", "stakes", "vigil"]));
    expect(seen.indexOf("vigil")).toBeLessThan(2);
  });
  it("없는 사람의 일은 오지 않는다", () => {
    const { w, me } = camp(["night_dream"]);
    sleep(w, me);
    run(w, 400, () => w.camp.phase === "morn");
    expect([...w.party.flags].filter((f) => f.startsWith("night_"))).toEqual(["night_dream"]);
  });
});

describe("남은 동료", () => {
  it("야영지에 있는 일행은 제 자리로 가서 앉는다", () => {
    const { w, me } = camp(["vistra_camp"]), v = who(w, "vistra")!;
    w.talks.join(me, v);
    expect(v.bot).toBeTruthy();
    w.teleport(v.id, me.x + 1, me.z + 1);
    run(w, 300);
    const s = w.camp.seat("vistra")!;
    expect(Math.hypot(v.x - s.x, v.z - s.z)).toBeLessThan(0.9);
    expect(v.act).toBe("rest");
  });
  it("보내면 야영지에 남고, 다시 부르면 돌아온다", () => {
    const { w, id, me } = camp(["surina_camp"]), s = who(w, "surina")!;
    expect(s.npc).toBe("surina");
    w.talks.open(me, "surina", s);
    pick(w, me, "다시 함께");
    chat(w, me);
    expect(s.bot).toBeTruthy();
    expect(w.party.flags.has("surina_camp")).toBe(false);
    w.talks.open(me, "surina", s);
    pick(w, me, "남아 줘요");
    pick(w, me, "부탁해요");
    chat(w, me);
    expect(s.bot).toBeNull();
    expect([...w.party.flags].filter((f) => f.startsWith("surina"))).toEqual(["surina_camp"]);
    // 저장했다가 열어도 불가에 앉아 있고, 밖에는 없다
    const save = pass(saveOf(w, id)), again = new World(mapOf("camp"));
    restore(again, save);
    expect(who(again, "surina")?.npc).toBe("surina");
    const out = new World(mapOf("ambush"));
    restore(out, pass(camped(save)!));
    expect(who(out, "surina")).toBeUndefined();
  });
  it("떠나는 동료는 빌려 찬 장비를 두고 간다", () => {
    const { w, me } = camp(["surina_camp"]), s = who(w, "surina")!, own = { ...s.gear! };
    w.party.flags.add("surina_in");
    w.talks.join(me, s);
    me.bag = ["greatsword"];
    w.fight.equip(s, "greatsword");
    expect(s.gear!.weapon).toBe("greatsword");
    w.talks.open(me, "surina", s);
    pick(w, me, "남아 줘요");
    pick(w, me, "부탁해요");
    chat(w, me);
    expect(s.gear).toEqual(own);
    expect(me.bag).toEqual(["greatsword"]);
  });
  it("길에서 보내면 걸어서 떠난다", () => {
    const w = new World(mapOf("ambush")), me = w.ents.get(w.addPlayer(hero))!, s = who(w, "surina")!;
    s.hp = s.maxHp;
    w.party.flags.add("surina_in");
    w.talks.join(me, s);
    w.teleport(s.id, me.x + 1, me.z);
    w.talks.open(me, "surina", s);
    pick(w, me, "야영지에서 기다려");
    pick(w, me, "부탁해요");
    chat(w, me);
    run(w, 450);
    expect(who(w, "surina")).toBeUndefined();
    expect(w.party.flags.has("surina_camp")).toBe(true);
  });
  it("일행이 꽉 찼으면 함께하겠다는 사람은 야영지로 간다", () => {
    const w = new World(mapOf("ambush")), me = w.ents.get(w.addPlayer(hero))!;
    for (let i = 1; i < CAMP.crew; i++) w.addPlayer(hero);
    w.party.flags.add("vistra_in");
    w.talks.join(me, who(w, "vistra")!);
    expect(w.party.all().length).toBe(CAMP.crew);
    expect(w.party.flags.has("vistra_in")).toBe(false);
    expect(w.party.flags.has("vistra_camp")).toBe(true);
  });
});
