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
import { PEOPLE, SHOUTS } from "../src/story/cast";
import { DEEDS, deedOf, hearsay, PALS, STAGES, TIES, VALUES, vouch, weigh } from "../src/story/deeds";
import { VOUCH } from "../src/story/gossip";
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

/** 소문을 다루는 여러 길 (src/story/gossip.ts). */
describe("소문 앞에서", () => {
  const ILL = "ash_chosen";
  /** 나쁜 소문을 들은 바르센에게 말을 건다. */
  const face = (g: ReturnType<typeof play>, who: Npc = "barsen") => { const e = g.who(who), me = g.me(); g.w.talks.close(me); (me.x = e.x + 0.8), (me.z = e.z + 0.8), g.w.talks.open(me, who as never, e); return me; };
  const spread = (g: ReturnType<typeof play>, id = "mill_robbed") => { g.flag(id); g.w.party.nights++; g.b.dawn(); };
  /** 글이 이렇게 시작하는 것을 고르고, 판정이 있으면 주사위를 정해 준다. */
  const pick = (g: ReturnType<typeof play>, text: string, die = 0) => {
    const me = g.me(), st = () => g.w.talks.state(me)!;
    for (let i = 0; i < 9 && !st().opts.length; i++) g.w.act(g.id, { kind: "say", n: -1 });
    const at = st().opts.findIndex((o) => o.text.startsWith(text));
    expect(at, text).toBeGreaterThanOrEqual(0);
    const was = g.w.fight.d20;
    if (die) g.w.fight.d20 = () => die;
    g.w.act(g.id, { kind: "say", n: at });
    g.w.fight.d20 = was;
    if (st()?.roll) g.run(TALK.roll + 1), g.w.act(g.id, { kind: "say", n: -1 });
  };
  const on = (g: ReturnType<typeof play>) => { for (let i = 0; i < 9 && g.me().talk?.scene === "word"; i++) g.w.act(g.id, { kind: "say", n: -1 }); };

  it("나쁜 말을 들은 사람과는 그 이야기부터 하고, 끝나면 하려던 이야기로 이어진다", () => {
    const g = play();
    spread(g);
    const me = face(g);
    expect(me.talk!.scene).toBe("word");
    expect(me.talk!.lines[0].text).toBe(hearsay("barsen", "mill_robbed", 2, true)!.text);
    const o = g.w.talks.state(me)!;
    expect(o.opts.every((q) => !q.ends)).toBe(true);
    pick(g, "(대답하지 않는다)");
    on(g);
    expect(me.talk?.scene).toBe("barsen");
    expect(me.talk!.lines[0].text).not.toBe(hearsay("barsen", "mill_robbed", 2, true)!.text);
  });
  it("같은 일로는 하루에 한 번만 붙잡힌다", () => {
    const g = play();
    spread(g);
    face(g);
    expect(face(g, "hilde").talk!.scene).toBe("hilde");
    g.w.party.nights++, g.b.dawn();
    expect(face(g, "harlan").talk!.scene).toBe("word");
  });
  it("사과하면 그 사람하고는 풀리지만 말은 계속 돈다", () => {
    const g = play();
    spread(g);
    face(g);
    const was = g.b.score("barsen", "");
    pick(g, "변명은");
    on(g);
    expect(g.b.score("barsen", "")).toBeGreaterThan(was);
    expect(g.b.deeds.get("mill_robbed")!.soft).toBe(false);
  });
  it("그 자리에 있던 동료가 있어야 증인을 세울 수 있고, 믿어 주면 말이 바로잡힌다", () => {
    const g = play();
    spread(g);
    expect(g.w.talks.state(face(g))!.opts.some((o) => o.text.startsWith("그 자리에"))).toBe(false);
    const h = play("wilds"), v = h.who("vistra");
    h.w.talks.join(h.me(), v), h.w.party.flags.add("vistra_in");
    h.flag("mill_robbed");
    expect(h.b.backs("vistra", "mill_robbed", "")).toBe(true);
    const s = saveOf(h.w, h.id), w = new World(mapOf("phandalin"), 3), id = restore(w, s), q = { ...h, w, id, b: w.bonds, me: () => w.ents.get(id)!, who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!, run: (n: number) => { for (let i = 0; i < n; i++) w.step(); } };
    w.party.nights++, w.bonds.dawn();
    // 곁에 있어야 나설 수 있다
    const pal = q.who("vistra"), at = q.who("barsen");
    (pal.x = at.x + 0.8), (pal.z = at.z + 1.4);
    face(q);
    pick(q, "그 자리에", 20);
    expect(w.party.log.some((r) => /^word\/said!2\+vistra$/.test(r.say ?? ""))).toBe(true);
    on(q);
    expect(w.bonds.deeds.get("mill_robbed")!.soft).toBe(true);
    expect(w.bonds.smeared).toBe(false);
  });
  it("겁을 주면 그 고장에서는 말이 멎지만, 그 사람은 잊지 않는다. 지면 그 일까지 소문이 난다", () => {
    const g = play();
    spread(g);
    face(g);
    pick(g, "그 얘기, 여기서", 20);
    on(g);
    expect(g.b.deeds.get("mill_robbed")!.shut.has("phandalin")).toBe(true);
    expect(g.b.deeds.get("gag:barsen")!.lands.size).toBe(0);
    expect(g.b.stage("barsen", "")).toBeLessThan(2);
    g.w.party.nights++, g.b.dawn();
    expect(face(g, "harlan").talk!.scene).toBe("harlan");
    const h = play();
    spread(h);
    face(h);
    pick(h, "그 얘기, 여기서", 1);
    on(h);
    expect(h.b.deeds.get("gag:barsen")!.lands.has("phandalin")).toBe(true);
  });
  it("거짓말이 들키면 사이가 더 나빠진다", () => {
    const g = play();
    spread(g);
    face(g);
    const was = g.b.score("barsen", "");
    pick(g, "저희가 아니에요", 1);
    on(g);
    expect(g.b.score("barsen", "")).toBeLessThan(was);
  });
  it("우리를 믿는 사람은 나쁜 말을 믿지 않고, 그 고장에서 말을 끊는다", () => {
    const g = play();
    lived(g, "barsen", (n) => n >= 3);
    expect(g.b.stage("barsen", "")).toBeGreaterThanOrEqual(3);
    spread(g);
    const me = face(g);
    expect(me.talk!.scene).toBe("barsen");
    expect(me.talk!.lines[0].text).toBe(vouch("barsen", "mill_robbed").text);
    expect(recall(g.w.party.log.at(-1)!.say!)).toMatchObject({ text: vouch("barsen", "mill_robbed").text });
    expect(g.b.deeds.get("mill_robbed")!.shut.has("phandalin")).toBe(true);
    expect(g.b.stage("barsen", "")).toBeGreaterThanOrEqual(3);
  });
  it("아주 큰 잘못은 누구도 덮어 주지 않는다", () => {
    const g = play();
    lived(g, "barsen", (n) => n >= 3);
    g.flag(ILL);
    g.w.party.nights++, g.b.dawn();
    face(g);
    expect(g.b.deeds.get(ILL)!.shut.size).toBe(0);
  });
  it("아무도 보지 못한 죽음은 '누군가'의 짓으로 돌고, 우리를 탓하지 않는다. 털어놓으면 달라진다", () => {
    const g = play(), h = g.who("mila"), me = g.me();
    for (const e of [...g.w.ents.values()]) if (e.npc && e !== h && Math.hypot(e.x - h.x, e.z - h.z) < 16) (e.x = 5), (e.z = 5);
    (me.x = h.x + 1), (me.z = h.z);
    g.b.deal("slay", h, me);
    const id = `slay:${h.who}`, ev = g.b.deeds.get(id)!;
    expect(ev.hid).toBe(true);
    expect(ev.lands.size).toBe(1);
    g.w.party.nights++, g.b.dawn();
    face(g);
    expect(g.b.stage("barsen", "")).toBe(2);
    expect(me.talk).toMatchObject({ scene: "word", beat: "someone" });
    g.run(BOND.every + 1);
    expect(g.w.snapshot().bonds.people.find((q) => q.who === "barsen")!.why).not.toContain(id);
    // 저장했다 읽어도 누구 짓인지 모른다
    const rows = g.b.pack();
    g.b.load(rows);
    expect(g.b.deeds.get(id)!.hid).toBe(true);
    expect(g.b.pack()).toEqual(rows);
    pick(g, "…그거, 제가");
    on(g);
    expect(g.b.deeds.get(id)!.hid).toBe(false);
    expect(g.b.deeds.get(id)!.soft).toBe(true);
    expect(g.b.owes("barsen", "")).toBe(true);
    expect(g.b.stage("barsen", "")).toBeLessThan(2);
  });
  it("모든 동료에게 증언의 말이 있다", () => {
    for (const q of PALS) expect(VOUCH[q]?.flat().length, q).toBe(4);
  });
});

describe("이름과 사이가 바꾸는 것", () => {
  it("싸움으로 난 이름을 들은 고장의 적은 더 쉽게 겁을 먹고, 알아보고 소리친다", () => {
    const g = play("wilds");
    expect(g.b.dread()).toBe(0);
    for (const f of ["beat_post", "beat_raid"]) g.flag(f);
    expect(g.b.dread()).toBe(0);
    g.run(3);
    g.w.party.nights++, g.b.dawn();
    expect(g.b.dread()).toBe(2);
    const k = g.w.fight.groups.find((q) => q.foes.some((e) => e.kind === "goblin" && !e.who && !e.mind!.doze))!;
    g.log.length = 0;
    g.w.fight.engage(k, g.me(), false);
    g.run(2);
    expect(g.log.some((e) => e.kind === "bark" && SHOUTS.know.includes((e as { text: string }).text))).toBe(true);
  });
  it("우리를 좋게 보는 동료가 불에 더 가까이 앉고, 껄끄러운 둘은 떨어져 앉는다", () => {
    const g = play("camp"), fire = mapOf("camp").camp!.fire, from = (q: Npc) => { const s = g.w.camp.seat(q)!; return Math.hypot(s.x - fire.x, s.z - fire.z); };
    for (const q of PALS) g.w.party.flags.add(`${q}_camp`);
    lived(g, "vistra", (n) => n >= 2);
    bad(g, "westra");
    g.w.camp.resit();
    expect(from("vistra")).toBeLessThan(from("westra"));
    const seats = PALS.map((q) => { const s = g.w.camp.seat(q)!; return `${s.x},${s.z}`; });
    expect(new Set(seats).size).toBe(PALS.length);
  });
  it("여럿이 쓰러지면 아끼는 사람에게 먼저 간다. 숨이 넘어가는 사람은 그보다 급하다", () => {
    const g = play("wilds"), two = g.w.addPlayer(hero()), a = g.me(), b = g.w.ents.get(two)!, s = g.who("surina");
    b.seat = "guest1";
    g.w.party.flags.add("surina_in"), g.w.talks.join(a, s);
    g.flag("surina_kind", "surina_names");
    const ally = (g.w.fight as unknown as { allies: unknown }).allies as { dear(e: unknown, q: unknown): number };
    (a.x = s.x + 3), (a.z = s.z), (b.x = s.x - 2), (b.z = s.z);
    expect(g.b.stage("surina", "")).toBeGreaterThan(g.b.stage("surina", "guest1"));
    expect(ally.dear(s, a)).toBeLessThan(ally.dear(s, b));
    b.saves = [0, 2];
    expect(ally.dear(s, b)).toBeLessThan(ally.dear(s, a));
  });
});
