import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps";
import { tidyAction } from "../src/net/host";
import { DEFAULT_HERO } from "../src/sim/hero";
import { saveOf, tidySave } from "../src/sim/save";
import { REST, TALK } from "../src/sim/rules";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { SCENES } from "../src/story";
import { PEOPLE } from "../src/story/cast";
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

describe("1막을 이어서 해 볼 때", () => {
  it("쓰러져 다시 시작해도 다른 지역에서 이긴 싸움과 맺은 약속은 남는다", () => {
    const { w, p } = start("wilds"), far = ["beat_delvers", "came_witness", "pact_delvers", "urg_foe"], here = [...new Set(mapOf("wilds").foes!.map((f) => f.band))].slice(0, 2).map((b) => `beat_${b}`);
    for (const f of [...far, ...here, "rask_foe"]) w.party.flags.add(f);
    p.hp = 0;
    p.saves = [0, 3];
    run(w, 2);
    w.act(p.id, { kind: "reset" });
    run(w, 2);
    expect(p.hp).toBe(p.maxHp);
    for (const f of far) expect([...w.party.flags], f).toContain(f);
    for (const f of [...here, "rask_foe"]) expect([...w.party.flags], f).not.toContain(f);
  });
  it("경계하다 멀어진 적도 경계를 풀고 나서 존다. 그래야 길을 떠날 수 있다", () => {
    const { w, p } = start("wilds"), e = [...w.ents.values()].find((q) => q.mind && q.hp > 0)!;
    run(w, 40);
    const far = [...w.ents.values()].filter((q) => q.mind && q.hp > 0).sort((a, b) => Math.hypot(b.x - p.x, b.z - p.z) - Math.hypot(a.x - p.x, a.z - p.z))[0] ?? e;
    expect(far.asleep).toBe(true);
    far.wary = 0.6;
    far.asleep = false;
    expect(w.fight.calm()).toBe(false);
    run(w, 30 * 60);
    expect(far.wary).toBeLessThan(0.3);
    expect(w.fight.calm()).toBe(true);
  });
  it("서로 다른 지역의 무리는 이름을 나누어 쓰지 않는다", () => {
    // 이긴 싸움과 맺은 약속은 무리의 이름에 붙는다. 이름이 같으면 소굴의 암호가 황야의 오크에게도 통한다
    const LAND: Partial<Record<MapId, string>> = { low: "wilds", meadow: "forest", grove: "forest", drift: "forest", cinder: "tor" }, people = new Set(Object.values(PEOPLE).map((q) => q.band)), at = new Map<string, Set<string>>();
    for (const id of MAP_IDS) for (const f of mapOf(id).foes ?? []) if (f.band && !(people.has(f.band) && !mapOf(id).foes!.some((q) => q.band === f.band && !q.when))) at.set(f.band, (at.get(f.band) ?? new Set()).add(LAND[id] ?? id));
    expect([...at].filter(([, v]) => v.size > 1).map(([k, v]) => `${k}: ${[...v]}`)).toEqual([]);
  });
  it("이름이 겹치던 때의 저장은 바로잡아 읽는다", () => {
    const { w, p } = start("lair", "beat_gate", "pact_guard", "pact_patrol", "pella_met"), s = saveOf(w, p.id), site = s.sites.lair!;
    for (const f of site.foes) if (f.band === "pen") f.band = "kennel";
    const q = tidySave(JSON.parse(JSON.stringify(s)))!;
    expect(q.party.flags).toEqual(expect.arrayContaining(["beat_mouth", "pact_guard", "pact_rounds", "pella_met"]));
    expect(q.party.flags).not.toContain("beat_gate");
    expect(q.party.flags).not.toContain("pact_patrol");
    expect(q.sites.lair!.foes.filter((f) => f.band === "pen").length).toBe(3);
    // 성에 다녀온 사람의 표시는 성의 것이다
    s.party.flags = ["castle_in", "beat_gate", "tor_guest", "pact_patrol"];
    expect(tidySave(JSON.parse(JSON.stringify(s)))!.party.flags).toEqual(s.party.flags);
  });
});
