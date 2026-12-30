import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import type { Hero } from "../src/sim/hero";
import { recall } from "../src/sim/log";
import { BOND, TALK } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";
import { SCENES } from "../src/story";
import { NIGHTS } from "../src/story/camp";
import { PEOPLE } from "../src/story/cast";
import { DEEDS, deedOf, hearsay, PALS, STAGES, TIES, VALUES, weigh } from "../src/story/deeds";
import { LOVES } from "../src/story/hearts";
import type { Beat, Npc, Scene } from "../src/story/types";
import { DEFAULT_HERO } from "../src/sim/hero";

/** 떠난 동료가 가는 맵. */
const LANDS = ["phandalin", "wilds", "forest", "tor"] as const;
const hero = (abil: Partial<Hero["abil"]> = {}): Hero => ({ ...DEFAULT_HERO, abil: { ...DEFAULT_HERO.abil, ...abil } });
function play(map = "phandalin") {
  const w = new World(mapOf(map as never), 7), id = w.addPlayer(hero()), log: SimEvent[] = [];
  const run = (n: number) => { for (let i = 0; i < n; i++) w.setInput(id, { mx: 0, mz: 0, run: false }), w.step(); log.push(...w.snapshot().events); };
  run(12);
  return { w, id, log, run, b: w.bonds, me: () => w.ents.get(id)!, who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!, flag: (...f: string[]) => { for (const q of f) w.bonds.hand(q, w.ents.get(id)!), w.party.flags.add(q); run(BOND.every + 1); } };
}
/** 동료를 야영지에 두고 잠든다. */
function camp(who: Npc[], flags: string[] = []) {
  const g = play("camp");
  for (const q of who) g.w.party.flags.add(`${q}_camp`);
  for (const f of flags) g.w.party.flags.add(f);
  g.w.arrive();
  g.run(12);
  return g;
}
/** 밤을 보낸다. pick은 선택지의 글을 보고 고른다. 벌어진 장면의 이름을 돌려준다. */
function night(g: ReturnType<typeof play>, pick: (texts: string[]) => number = () => 0): string | null {
  const was = g.w.party.nights;
  let scene: string | null = null;
  for (const e of g.w.ents.values()) if (!e.bot && !e.npc && !e.mind) e.abed = true;
  for (let i = 0; i < 4000 && g.w.party.nights === was; i++) {
    g.run(g.me().talk ? 1 : 5);
    const t = g.me().talk;
    if (!t) continue;
    scene ??= t.scene;
    const s = g.w.snapshot().entities.find((e) => e.id === g.id)!.talk!;
    if (s.roll) g.run(TALK.roll + 1), g.w.act(g.id, { kind: "say", n: -1 });
    else g.w.act(g.id, { kind: "say", n: s.opts.length ? pick(s.opts.map((o) => o.text)) : -1 });
  }
  g.run(400);
  g.w.camp.phase = "eve"; // 야영지를 떠났다가 다음 날 다시 왔다
  return scene;
}
/** 이 사람이 이런 일들을 겪었다. */
const lived = (g: ReturnType<typeof play>, who: Npc, want: (n: number) => boolean) => {
  const list = Object.keys(DEEDS).filter((id) => want(weigh(who, id)) && !DEEDS[id].not);
  for (const id of list) for (const f of DEEDS[id].if ?? [id]) g.w.party.flags.add(f);
  g.run(BOND.every + 1);
  for (const id of list) (g.b as unknown as { learn(q: Npc, i: string, n: number): void }).learn(who, id, 0);
  g.run(BOND.every + 1);
};
const bad = (g: ReturnType<typeof play>, who: Npc) => lived(g, who, (n) => n <= -2);

describe("일과 가치", () => {
  it("일마다 '…다'로 끝나는 말이 있고, 소문이 되는 일에는 두 가지 말이 있다", () => {
    for (const [id, d] of Object.entries(DEEDS)) {
      expect(d.text.endsWith("다"), id).toBe(true);
      if (d.word) expect(d.told?.every(Boolean) ?? true, id).toBe(true);
    }
  });
  it("동료마다 좋아할 일과 싫어할 일이 넉넉히 있다", () => {
    for (const q of PALS) {
      const n = Object.keys(DEEDS).map((id) => weigh(q, id));
      expect(n.filter((v) => v > 0).length, q).toBeGreaterThan(5);
      expect(n.filter((v) => v < 0).length, q).toBeGreaterThan(3);
      expect(VALUES[q].love && VALUES[q].hate).toBeTruthy();
    }
  });
});

describe("기억과 태도", () => {
  it("모르는 사람은 보통이고, 있었던 일을 아는 사람만 달라진다", () => {
    const g = play();
    expect(g.b.stage("surina", "")).toBe(2);
    g.w.party.flags.add("surina_in");
    g.flag("surina_kind", "surina_names");
    expect(g.b.stage("surina", "")).toBe(3);
    expect(g.b.stage("vistra", "")).toBe(2);
    expect(g.log.some((e) => e.kind === "mind" && e.who === "surina" && e.stage === 3 && e.good)).toBe(true);
  });
  it("저지른 사람에게는 크게, 곁에 있던 사람에게는 절반만 남는다", () => {
    const g = play(), two = g.w.addPlayer(hero());
    g.w.ents.get(two)!.seat = "guest1";
    g.w.party.flags.add("surina_in");
    g.run(BOND.every + 1);
    g.flag("surina_kind", "surina_names", "surina_sat");
    expect(g.b.score("surina", "")).toBe(g.b.score("surina", "guest1") * 2);
    expect(g.w.snapshot().bonds.seats.length).toBe(2);
  });
  it("눈앞에서 사람을 치면 본 사람이 기억하고, 값과 난이도가 달라진다", () => {
    const g = play(), h = g.who("hilde"), me = g.me();
    me.x = h.x + 1; me.z = h.z + 2;
    expect(g.b.price(me, "hilde")).toBe(1);
    g.b.deal("strike", h, me);
    g.run(BOND.every + 1);
    expect(g.b.stage("hilde", "")).toBeLessThan(2);
    expect(g.b.price(me, "hilde")).toBeGreaterThan(1);
    expect(g.b.sway(me, "hilde", "설득")).toBe(2);
  });
  it("사과는 한 번에 다 지우지 않지만 마음을 돌려놓는다", () => {
    const g = play();
    g.w.party.flags.add("surina_in");
    bad(g, "surina");
    const was = g.b.score("surina", "");
    expect(g.b.stage("surina", "")).toBe(0);
    expect(g.b.owes("surina", "")).toBe(true);
    g.b.atone("surina", g.me());
    expect(g.b.score("surina", "")).toBeGreaterThan(was);
    expect(g.b.owes("surina", "")).toBe(false);
  });
});

describe("소문", () => {
  const word = Object.keys(DEEDS).find((id) => DEEDS[id].word === 1 && DEEDS[id].at === "wilds" && !DEEDS[id].if && DEEDS[id].told && weigh("hilde", id))!;
  it("하룻밤에 한 지역씩, 열린 길로만 간다", () => {
    const g = play();
    g.flag(word);
    const ev = g.b.deeds.get(word)!;
    expect([...ev.lands.keys()]).toEqual(["wilds"]);
    g.w.party.nights++, g.b.dawn();
    expect(ev.lands.get("phandalin")).toBe(2);
    expect(ev.lands.has("forest")).toBe(false);
    g.w.party.flags.add("ash_loosed");
    g.w.party.nights++, g.b.dawn();
    expect(ev.lands.get("tor")).toBeDefined();
    expect(ev.lands.has("forest")).toBe(false);
  });
  it("들은 사람은 먼저 말을 꺼내고, 그 말은 지난 대화에 남는다", () => {
    const g = play(), h = g.who("hilde"), me = g.me();
    g.flag(word);
    g.w.party.nights++, g.b.dawn();
    me.x = h.x + 1; me.z = h.z + 1;
    g.w.talks.open(me, "hilde", h);
    const line = me.talk!.lines[0];
    expect(line.text).toBe(hearsay("hilde", word, 2, true)!.text);
    g.w.act(g.id, { kind: "say", n: -1 });
    const said = [...g.w.party.log].map((r) => recall(r.say ?? (r as never)));
    expect(said.some((q) => q?.kind === "line" && q.text === line.text)).toBe(true);
  });
  it("소문을 말하는 글은 모든 사람과 일에서 빠짐없이 나온다", () => {
    for (const id of Object.keys(DEEDS)) if (DEEDS[id].told) for (const who of Object.keys(PEOPLE) as Npc[]) for (const first of [true, false]) expect(hearsay(who, id, 3, first)?.text ?? "", `${who} ${id}`).not.toMatch(/undefined|^$/);
  });
  it("난 할멈에게 값을 치르면 나쁜 소문이 순해진다", () => {
    const g = play(), id = Object.keys(DEEDS).find((q) => DEEDS[q].word === -1 && DEEDS[q].at === "phandalin" && !DEEDS[q].if)!;
    g.flag(id);
    expect(g.b.smeared).toBe(true);
    g.b.hush();
    expect(g.b.smeared).toBe(false);
  });
});

describe("저장", () => {
  it("담았다가 풀면 그대로다", () => {
    const g = play();
    g.w.party.flags.add("surina_in");
    g.flag("surina_kind", "surina_names");
    g.b.love("surina", g.me(), 2);
    g.b.atone("surina", g.me());
    g.run(BOND.every + 1);
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(g.w, "phandalin" as never, g.id as never))));
    expect(s).toBeTruthy();
    expect(s!.party.bonds).toEqual(g.b.pack());
    const w2 = new World(mapOf("phandalin"), 1);
    w2.addPlayer(hero());
    for (const f of g.w.party.flags) w2.party.flags.add(f);
    w2.bonds.load(s!.party.bonds);
    expect(w2.bonds.pack()).toEqual(g.b.pack());
    expect(w2.bonds.heart("surina", "")).toBe(2);
  });
  it("예전의 저장에서는 있었던 일을 되짚는다", () => {
    const g = play();
    for (const f of ["surina_in", "surina_met", "surina_kind", "surina_names"]) g.w.party.flags.add(f);
    g.b.load(undefined);
    expect(g.b.stage("surina", "")).toBe(3);
  });
  it("상한 줄은 버린다", () => {
    const g = play();
    expect(() => g.b.load(["d|nothing|x", "m|nobody|?", "", "l|surina"])).not.toThrow();
  });
});

describe("떠남과 돌아옴", () => {
  for (const who of PALS)
    it(`${PEOPLE[who].name}: 먼저 말하고, 그래도 달라지지 않으면 떠나고, 사과하면 돌아온다`, () => {
      const g = camp([who]);
      for (const q of NIGHTS) if (!q.again) g.w.party.flags.add(`night_${q.scene}`);
      bad(g, who);
      expect(g.b.best(who)).toBeLessThan(2);
      const mute = (t: string[]) => Math.max(0, t.findIndex((q) => /아무 말도|고마웠어요/.test(q)));
      expect(night(g, mute)).toBe(`rift${who}`);
      expect(g.w.party.flags.has(`${who}_warned`)).toBe(true);
      expect(g.who(who)).toBeDefined();
      expect(night(g, mute)).toBe(`rift${who}`);
      expect(g.w.party.flags.has(`${who}_left`)).toBe(true);
      expect(g.w.party.flags.has(`${who}_camp`)).toBe(false);
      // 간 곳에서 다시 만난다
      const at = LANDS.filter((id) => mapOf(id).folk?.some((f) => (f as { if?: string }).if === `${who}_left`));
      expect(at.length, who).toBe(1);
      const h = play(at[0]);
      for (const f of g.w.party.flags) h.w.party.flags.add(f);
      h.b.load(g.b.pack());
      h.w.clearFolk();
      h.w.arrive();
      const e = h.who(who), me = h.me(), say = (find: RegExp) => {
        me.x = e.x + 1; me.z = e.z;
        h.w.talks.open(me, who, e);
        for (let i = 0; i < 60 && me.talk; i++) {
          const t = h.w.snapshot().entities.find((q) => q.id === h.id)!.talk!, k = t.opts.findIndex((o) => find.test(o.text));
          h.w.act(h.id, { kind: "say", n: t.opts.length ? (k < 0 ? t.opts.length - 1 : k) : -1 });
        }
      };
      expect(e, who).toBeDefined();
      say(/사과하러/);
      expect(h.w.party.flags.has(`${who}_think`)).toBe(true);
      h.w.party.nights++, h.b.dawn();
      // 하나쯤은 좋은 일을 들어야 할 만큼 멀어졌을 수도 있다
      for (const id of Object.keys(DEEDS)) if (h.b.best(who) < 2 && weigh(who, id) > 0 && !DEEDS[id].if) h.flag(id), (h.b as unknown as { learn(q: string, i: string, n: number): void }).learn(who, id, 0);
      say(/다시 같이/);
      expect(h.w.party.flags.has(`${who}_in`)).toBe(true);
      expect(h.w.party.flags.has(`${who}_left`)).toBe(false);
    });
  it("사이가 나쁘지 않으면 떠나겠다는 밤은 오지 않는다", () => {
    const g = camp(["surina"]);
    expect(night(g)).toBe("dream");
    expect(night(g)).toBe("tally");
  });
});

describe("동료끼리", () => {
  it("밤마다의 고름이 사이를 바꾼다", () => {
    for (const id of Object.keys(TIES)) {
      const text = JSON.stringify(SCENES);
      expect(text.includes(`"flag":"tie_${id}"`) && text.includes(`"flag":"tie_${id}_no"`), id).toBe(true);
      const g = play();
      const mid = g.b.tie(id);
      g.w.party.flags.add(`tie_${id}_no`);
      const low = g.b.tie(id);
      g.w.party.flags.delete(`tie_${id}_no`);
      g.w.party.flags.add(`tie_${id}`);
      expect(low, id).toBeLessThan(g.b.tie(id));
      expect(mid).toBeGreaterThanOrEqual(low);
    }
  });
  it("수리나와 나이바라의 밤이 온다", () => {
    const g = camp(["surina", "naivara"], ["naivara_truth", ...NIGHTS.filter((q) => !q.again && !q.scene.startsWith("tie")).map((q) => `night_${q.scene}`)]);
    expect(night(g)).toBe("tiewater");
    expect(g.w.party.flags.has("tie_surnai")).toBe(true);
  });
});

describe("로맨스", () => {
  const ready = (who: (typeof LOVES)[number]) => {
    const g = camp([who], ["westra_swear", "rowan_night", "gureum_night", ...NIGHTS.filter((q) => !q.again && !/^(heart|vow|night)/.test(q.scene)).map((q) => `night_${q.scene}`)]);
    lived(g, who, (n) => n > 0);
    expect(g.b.stage(who, "")).toBe(4);
    return g;
  };
  for (const who of LOVES) {
    it(`${PEOPLE[who].name}: 세 밤이 차례로 온다`, () => {
      const g = ready(who);
      expect([night(g), night(g), night(g)]).toEqual([`heart${who}`, `vow${who}`, `night${who}`]);
      expect(g.b.heart(who, "")).toBe(3);
    });
    it(`${PEOPLE[who].name}: 거절하면 더 오지 않고, 다시 말을 꺼낼 수 있다`, () => {
      const g = ready(who), last = (t: string[]) => t.length - 1;
      expect(night(g, last)).toBe(`heart${who}`);
      expect(g.b.heart(who, "")).toBe(-1);
      expect(night(g, last)).toBeNull();
      const e = g.who(who), me = g.me();
      me.x = e.x + 1; me.z = e.z;
      g.w.talks.open(me, who, e);
      while (me.talk && !g.w.snapshot().entities.find((q) => q.id === g.id)!.talk!.opts.length) g.w.act(g.id, { kind: "say", n: -1 });
      const opts = g.w.snapshot().entities.find((q) => q.id === g.id)!.talk!.opts, again = (SCENES[who] as Scene).beats.waits.opts!.find((o) => o.to === "anew")!.text;
      expect(opts.some((o) => o.text === again)).toBe(true);
    });
  }
  it("밤 장면 넘기기를 켜면 짧은 말로 넘어간다", () => {
    const g = ready("surina");
    g.w.act(g.id, { kind: "tame", on: true });
    night(g), night(g);
    let seen = "";
    for (const e of g.w.ents.values()) if (!e.bot && !e.npc && !e.mind) e.abed = true;
    for (let i = 0; i < 600 && !seen; i++) g.run(5), (seen = g.me().talk?.beat ?? "");
    expect(seen).toBe("brief");
  });
  it("두 사람을 마음에 두면 정해 달라고 한다", () => {
    const g = ready("surina");
    g.b.love("callista", g.me(), 2);
    g.b.love("surina", g.me(), 1);
    expect(night(g)).toBe("vowsurina");
    expect(g.b.heart("surina", "")).toBe(2);
    expect(g.b.heart("callista", "")).toBe(-1);
  });
  it("마음을 나누는 사람이 있으면 다른 사람이 먼저 다가오지 않고, 헤어지면 다시 온다", () => {
    const g = ready("cora");
    g.b.love("vola", g.me(), 2);
    expect(night(g)).toBeNull();
    g.b.love("vola", g.me(), -1);
    expect(night(g)).toBe("heartcora");
  });
  it("로완은 문에 떠민 사람에게 마음을 열지 않는다", () => {
    const g = ready("rowan");
    g.w.party.flags.add("rowan_pushed");
    expect(night(g)).toBeNull();
  });
  it("장면은 당사자의 것이고, 상대는 어른인 동료다", () => {
    for (const who of LOVES) for (const k of ["heart", "vow", "night"]) expect((SCENES[`${k}${who}` as keyof typeof SCENES] as Scene).own).toBe(true);
    for (const who of LOVES) expect(PALS).toContain(who);
  });
});

it("단계의 이름은 다섯이다", () => {
  expect(STAGES).toEqual(["등 돌림", "경계", "보통", "호감", "각별"]);
  expect(deedOf("slay:hilde")).toBeTruthy();
  for (const s of Object.values(SCENES) as Scene[]) for (const b of Object.values(s.beats) as Beat[]) for (const o of b.opts ?? []) if (o.if?.bond) expect(o.if.bond[1]).toBeLessThan(5);
});
