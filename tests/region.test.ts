import { countOf } from "../src/sim/food";
import { describe, expect, it } from "vitest";
import { mapOf, mapNow } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { moved, restore, saveOf, tidySave, type Save } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";
import { TALK } from "../src/sim/rules";

const start = (id: "wilds" | "low" = "wilds", seed = 1) => {
  const w = new World(mapOf(id), seed), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  return { w, p };
};
const run = (w: World, n: number) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id);
const near = (w: World, p: Ent, id: string) => {
  const t = w.map.tells!.find((q) => q.id === id)!;
  for (let r = 0; r <= t.r * 0.9; r += 0.3) for (let a = 0; a < 12; a++) {
    const x = t.x + Math.cos(a * 0.52) * r, z = t.z + Math.sin(a * 0.52) * r;
    if (inBounds(w.map, x, z) && w.clear(x, z, w.floor(x, z))) return void w.teleport(p.id, x, z);
  }
  throw new Error(id);
};
/** 대화가 끝날 때까지 넘긴다. pick이 있는 글이 보이면 그것을, 아니면 마지막 것을 고른다. */
const chat = (w: World, p: Ent, ...pick: string[]) => {
  for (let i = 0; i < 80 && p.talk; i++) {
    const t = w.talks.state(p)!;
    if (t.roll) run(w, TALK.roll + 1), w.act(p.id, { kind: "say", n: -1 });
    else if (!t.opts.length) w.act(p.id, { kind: "say", n: -1 });
    else {
      const n = t.opts.findIndex((o) => pick.length && o.text.includes(pick[0]));
      if (n >= 0) pick.shift();
      w.act(p.id, { kind: "say", n: n >= 0 ? n : t.opts.length - 1 });
    }
  }
  expect(p.talk).toBeNull();
  expect(pick).toEqual([]);
};
const carry = (w: World, p: Ent): Save => tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!;

describe("첫 지역의 이야기", () => {
  it("사람과 적과 살필 자리가 설 수 있는 땅에 있다", () => {
    for (const id of ["wilds", "low"] as const) {
      const { w } = start(id);
      for (const q of [...w.map.folk!, ...w.map.foes!]) expect(inBounds(w.map, q.x, q.z) && w.clear(q.x, q.z, w.floor(q.x, q.z)), `${id} ${"who" in q ? q.who : q.kind} ${q.x},${q.z}`).toBe(true);
    }
  });

  it("다가가면 먼저 말을 걸고, 한 번뿐이다", () => {
    for (const [tell, id] of [["rockhail", "naivara"], ["grikhail", "grik"], ["raskhail", "rask"]] as const) {
      const { w, p } = start();
      near(w, p, tell);
      run(w, 10);
      expect(p.talk?.scene, tell).toBe(id);
      chat(w, p);
      run(w, 30);
      expect(p.talk).toBeNull();
    }
  });

  it("뒤집힌 배를 두드리면 코라가 나와 일행이 된다", () => {
    const { w, p } = start();
    expect(who(w, "cora")).toBeUndefined();
    near(w, p, "boat");
    run(w, 2);
    w.act(p.id, { kind: "interact" });
    chat(w, p, "두드린다");
    expect(who(w, "cora")).toBeDefined();
    run(w, 10);
    expect(p.talk?.scene).toBe("cora");
    chat(w, p, "같이 가요");
    expect(who(w, "cora")!.bot).toBeTruthy();
  });

  it("길세를 내면 초소를 그냥 지나고, 덤비면 휴전이 끝난다", () => {
    const { w, p } = start(), post = () => w.fight.groups.find((g) => g.band === "post")!;
    p.gold = 10;
    near(w, p, "grikhail");
    run(w, 10);
    chat(w, p, "열 닢을 건넨다");
    expect(p.gold).toBe(0);
    for (const [x, z] of [[134, 57], [139.4, 56], [146, 57]]) w.teleport(p.id, x, z), run(w, 90);
    expect([post().state, p.mode]).toEqual(["calm", "adventure"]);
    w.fight.engage(post(), p, false);
    expect(w.party.flags.has("pact_post")).toBe(false);
  });

  it("길세를 내지 않으면 들킨다", () => {
    const { w, p } = start();
    w.teleport(p.id, 139.4, 56);
    run(w, 90);
    expect(p.mode).toBe("combat");
  });

  it("늑대는 건드리기 전에는 덤비지 않고, 우두머리를 풀어 주면 초소를 친다", () => {
    const { w, p } = start();
    p.food = { bread: 1, jerky: 4 };
    w.teleport(p.id, 35, 96.6);
    run(w, 90);
    expect(p.mode).toBe("adventure");
    // 등을 돌리고 있어도 보인다
    expect(w.fight.groups.find((g) => g.band === "wolves")!.foes.filter((e) => e.seenBy.includes(p.id)).length).toBeGreaterThan(1);
    w.talks.greet(p, who(w, "greyjaw")!);
    chat(w, p, "고기로", "냄새를");
    expect(countOf(p.food)).toBe(4);
    expect(w.fight.groups.find((g) => g.band === "post")!.foes.filter((e) => e.hp > 0).length).toBe(3);
    expect(carry(w, p).sites.wilds.foes.filter((f) => f.hp === 0).length).toBe(4);
  });

  it("코라를 넘기면 다시는 돌아오지 않는다", () => {
    const { w, p } = start();
    w.party.flags.add("cora_out"), w.arrive();
    const cora = who(w, "cora")!;
    w.party.flags.add("cora_in");
    w.talks.join(p, cora);
    near(w, p, "raskhail");
    w.teleport(cora.id, p.x - 1, p.z);
    run(w, 10);
    chat(w, p, "하플링이 여기", "앞으로 민다");
    expect(p.gold).toBeGreaterThanOrEqual(40);
    expect(cora.bot).toBeNull();
    const far = new World(mapOf("camp")), s = carry(w, p);
    restore(far, s);
    expect(who(far, "cora")).toBeUndefined();
  });

  it("수문을 열면 물이 빠진 맵으로 그 자리에서 옮기고, 남은 적과 사람은 이어진다", () => {
    const { w, p } = start();
    const cart = w.fight.groups.find((g) => g.band === "cart")!;
    w.fight.rout("cart", 3);
    near(w, p, "sluice");
    run(w, 2);
    w.act(p.id, { kind: "interact" });
    chat(w, p, "바퀴를 돌린다");
    expect(w.party.flags.has("sluice_open")).toBe(true);
    const ev = run(w, 40).find((e) => e.kind === "travel");
    expect(ev).toMatchObject({ gate: 0 });
    const next = tidySave(JSON.parse(JSON.stringify(moved(carry(w, p), w.map.gates![0]))))!;
    expect(next.at).toBe("low");
    const low = new World(mapOf("low")), me = low.ents.get(restore(low, next))!;
    expect(Math.hypot(me.x - p.x, me.z - p.z)).toBeLessThan(0.5);
    expect(low.fight.groups.filter((g) => g.foes.every((e) => e.hp <= 0)).length).toBe(1);
    expect(cart.foes.length).toBe(3);
    // 약속하지 않았으면 방앗간에 고블린이 온다. 다시 열어도 한 번뿐이다
    expect(low.fight.groups.filter((g) => g.band === "raid").length).toBe(1);
    const again = new World(mapOf("low"));
    restore(again, tidySave(JSON.parse(JSON.stringify(saveOf(low, me.id))))!);
    expect(again.fight.groups.filter((g) => g.band === "raid").length).toBe(1);
    expect(mapNow("wilds", next.party.flags)).toBe("low");
  });

  it("방앗간을 돕기로 했으면 습격이 없다", () => {
    const { w } = start("low");
    w.party.flags.add("sluice_open").add("mill_ally");
    w.fight.muster();
    expect(w.fight.groups.some((g) => g.band === "raid")).toBe(false);
  });

  it("밧줄을 매면 절벽 위아래를 오간다", () => {
    const { w, p } = start();
    w.teleport(p.id, 302.6, 35.4);
    w.party.done.add("~stake");
    expect(w.fight.prompt(p)?.does).toBe("look");
    w.party.flags.add("rope_down");
    expect(w.fight.prompt(p)?.does).toBe("gate");
    w.act(p.id, { kind: "interact" });
    expect(run(w, 1).some((e) => e.kind === "travel")).toBe(true);
    const s = moved(carry(w, p), w.map.gates![1])!, far = new World(mapOf("wilds")), me = far.ents.get(restore(far, s))!;
    expect(Math.hypot(me.x - 303, me.z - 42.2)).toBeLessThan(1);
  });

  it("중요한 단서는 사람 없이도 얻을 수 있다", () => {
    const made = (id: string) => {
      const { w, p } = start();
      for (const e of [...w.ents.values()]) if (e.npc || e.mind) w.ents.delete(e.id);
      w.fight.d20 = () => 20;
      near(w, p, id);
      run(w, 12);
      if (w.fight.prompt(p)?.does === "look") w.act(p.id, { kind: "interact" }), chat(w, p);
      return w.party.flags;
    };
    for (const [id, flag] of [["coffer", "surina_truth"], ["coins", "hired_blades"], ["bunk", "saw_note"], ["cairn", "saw_cairn"], ["lairfront", "moved_on"]] as const) expect(made(id).has(flag), id).toBe(true);
  });
});

describe("지시와 이동", () => {
  it("기다리라는 지시는 다른 땅까지 따라오지 않는다", () => {
    const { w, p } = start();
    w.talks.join(p, who(w, "vistra")!);
    w.party.give("hold", 0);
    expect(who(w, "vistra")!.bot!.stay).not.toBeNull();
    const s = carry(w, p), n = new World(mapOf("lair"), 1);
    restore(n, s);
    expect(n.party.order).toBe("free");
    expect(who(n, "vistra")!.bot!.stay).toBeNull();
  });
});
