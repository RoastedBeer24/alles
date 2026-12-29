import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { tidyAction } from "../src/net/host";
import { DEFAULT_HERO } from "../src/sim/hero";
import { saveOf, tidySave } from "../src/sim/save";
import { REST, TALK } from "../src/sim/rules";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { SCENES } from "../src/story";
import type { MapId } from "../src/maps";
import type { Npc } from "../src/story/types";

// 두 번째 점검에서 찾은 것들. 다시 어긋나지 않게 적어 둔다.
const start = (id: MapId, ...flags: string[]) => {
  const w = new World(mapOf(id), 3), p = w.ents.get(w.addPlayer({ ...DEFAULT_HERO }))!;
  for (const f of flags) w.party.flags.add(f);
  return { w, p };
};
const run = (w: World, n: number): SimEvent[] => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n; i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id)!;
const open = (w: World, p: Ent, id: Npc) => {
  const e = who(w, id);
  w.teleport(p.id, e.x + 0.9, e.z + 0.5);
  if (p.talk) w.talks.close(p);
  w.talks.open(p, id, e);
};
/** 고를 것이 나올 때까지 넘긴다. */
const texts = (w: World, p: Ent) => {
  for (let i = 0; i < 40 && p.talk; i++) {
    const t = w.talks.state(p)!;
    if (t.opts.length && !t.roll) return t.opts.map((o) => o.text);
    if (t.roll) run(w, TALK.roll + 1);
    w.act(p.id, { kind: "say", n: -1 });
  }
  return [];
};
const pick = (w: World, p: Ent, s: string) => {
  const n = texts(w, p).findIndex((t) => t.includes(s));
  expect(n, s).toBeGreaterThanOrEqual(0);
  w.act(p.id, { kind: "say", n });
};
const drop = (w: World, id: Npc) => {
  w.ents.delete(who(w, id).id);
  w.party.flags.add(`${id}_dead`);
};

describe("대화의 값", () => {
  it("같은 자리에서 경험치와 선물은 한 번만 받는다", () => {
    const { w, p } = start("castle", "castle_guest", "pact_gate", "pella_met"), got: number[] = [];
    for (let i = 0; i < 3; i++) {
      open(w, p, "pella");
      const before = p.xp + Object.values(p.food).reduce((n, v) => n + v, 0) * 1000;
      pick(w, p, "조금만 더 버텨");
      texts(w, p);
      got.push(p.xp + Object.values(p.food).reduce((n, v) => n + v, 0) * 1000 - before);
    }
    expect(got).toEqual([1000, 0, 0]);
  });
  it("굴린 뒤에 자리를 떠도 정해진 결과는 그대로 치른다", () => {
    const { w, p } = start("phandalin", "rik_met");
    w.fight.d20 = () => 20;
    open(w, p, "rik");
    pick(w, p, "대장장이를 화나게 하면");
    expect(w.talks.state(p)!.roll).toBeTruthy();
    w.talks.close(p);
    expect(p.talk).toBeNull();
    expect(w.party.flags.has("rik_off")).toBe(true);
  });
});

describe("일행", () => {
  it("조종을 바꾸면 뽑아 둔 무기를 넣어, 길을 떠날 수 있다", () => {
    const { w, p } = start("wilds"), s = who(w, "surina");
    s.hp = s.maxHp;
    w.talks.join(p, s);
    p.drawn = true;
    run(w, 3);
    w.party.control(p.id, s.id);
    run(w, 5);
    expect(p.drawn).toBe(false);
    expect(p.mode).not.toBe("combat");
  });
  it("짧은 휴식은 함께 쉰 사람마다 한 번을 쓴다", () => {
    const { w, p } = start("wilds"), s = who(w, "surina");
    w.talks.join(p, s);
    s.hp = 1;
    p.hp = 1;
    s.x = p.x + 1;
    s.z = p.z;
    const a = p.rests, b = s.rests;
    w.act(p.id, { kind: "rest" });
    run(w, REST.ticks + 5);
    expect([p.rests, s.rests]).toEqual([a - 1, b - 1]);
  });
  it("헤어졌다 다시 만나도 물약이 늘지 않는다", () => {
    const { w, p } = start("wilds"), s = who(w, "surina"), before = p.potions;
    w.talks.join(p, s);
    // 물약은 일행의 주머니에 함께 든다
    expect(p.potions).toBe(before + 1);
    w.talks.join(p, s);
    expect(p.potions).toBe(before + 1);
  });
  it("같은 장비를 둘 지니고 담아도 둘 다 남는다", () => {
    const { w, p } = start("wilds");
    w.party.purse.bag.push("leather", "leather");
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!;
    expect(s.party.bag.filter((q) => q === "leather").length).toBeGreaterThanOrEqual(2);
  });
  it("누가 이야기하는 동안에는 지역을 떠나지 않는다", () => {
    const { w, p } = start("phandalin", "rik_met");
    open(w, p, "rik");
    (w as unknown as { leave(p: Ent, gate: number, g: object, reach: number): void }).leave(p, 0, { x: p.x, z: p.z }, 9);
    const ev = w.snapshot().events;
    expect(ev.some((e) => e.kind === "travel")).toBe(false);
    expect(ev.find((e) => e.kind === "gather")).toMatchObject({ why: "talk" });
  });
  it("손님도 가게에서 사고판다", () => {
    expect(tidyAction({ kind: "buy", shop: "nan", item: "potion" })).toEqual({ kind: "buy", shop: "nan", item: "potion" });
    expect(tidyAction({ kind: "sell", shop: "dagna", item: "longsword" })).toEqual({ kind: "sell", shop: "dagna", item: "longsword" });
    expect(tidyAction({ kind: "sell", shop: "dagna", item: "toString" })).toBeNull();
    expect(tidyAction({ kind: "buy", shop: "없는 가게", item: "potion" })).toBeNull();
  });
});

describe("막히지 않는 이야기", () => {
  it("펠라가 죽어도 오토는 데리고 나갈 수 있다", () => {
    const { w, p } = start("castle", "castle_guest", "pact_gate", "otto_met");
    open(w, p, "otto");
    expect(texts(w, p).some((t) => t.includes("우리는 손님이에요"))).toBe(false);
    w.talks.close(p);
    drop(w, "pella");
    open(w, p, "otto");
    pick(w, p, "우리는 손님이에요");
    texts(w, p);
    expect(w.party.flags.has("otto_free")).toBe(true);
  });
  it("한솥밥을 먹기로 했어도 마을이 풀리면 다그나가 다시 말을 받아 준다", () => {
    const { w, p } = start("phandalin", "dagna_met", "cloak_in", "town_free");
    open(w, p, "dagna");
    expect(texts(w, p).some((t) => t.includes("물건을 볼게요"))).toBe(true);
  });
  it("수리나가 말한 적 없는 비밀은, 상자를 보고 안 뒤에도 수리나에게 물을 수 있다", () => {
    const { w, p } = start("ambush", "surina_met", "surina_truth");
    open(w, p, "surina");
    pick(w, p, "물어볼 것이");
    expect(texts(w, p).join("/")).toContain("숨기는 게 있군요");
  });
  it("외투를 보고 가면 톰벤의 일이 어떻게 끝났든 도란의 이야기를 꺼낼 수 있다", () => {
    for (const beat of ["saved", "ruin", "still"]) expect(SCENES.tomben.beats[beat].opts!.some((o) => o.to === "hide"), beat).toBe(true);
  });
  it("모크 앞에서도 셈판의 뒤를 살필 수 있다", () => {
    const t = mapOf("lair").tells!.find((q) => q.id === "abacus")!, { w, p } = start("lair", "pact_guard", "pact_abacus");
    expect(who(w, "mok").hp).toBeGreaterThan(0);
    w.teleport(p.id, t.x, t.z + 0.6);
    run(w, 5);
    expect(w.snapshot().entities.find((e) => e.id === p.id)!.near?.label ?? "").toContain("셈판");
  });
  it("비석과 기도서 없이 이름을 들었어도 빈칸을 채울 수 있다", () => {
    const { w, p } = start("manor", "plaque_read", "child_name");
    w.talks.open(p, "famplaque", null);
    expect(texts(w, p).some((t) => t.includes("니아"))).toBe(true);
  });
});
