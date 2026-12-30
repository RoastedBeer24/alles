import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { OWNERS, within } from "../src/maps/phandalin-places";
import { DEFAULT_HERO } from "../src/sim/hero";
import { recall } from "../src/sim/log";
import { restore, saveOf, tidySave } from "../src/sim/save";
import { nooksOf } from "../src/sim/theft";
import type { InputCmd, SimEvent } from "../src/sim/types";
import { World, yawOf } from "../src/sim/world";
import { deedOf, hearsay, PALS, VALUES, weigh } from "../src/story/deeds";
import { CRIES, HOARD } from "../src/story/theft";
import type { Npc, Pal } from "../src/story/types";
import { caught } from "../src/story/theft";

function play(seed = 3, ...pals: Pal[]) {
  const w = new World(mapOf("phandalin"), seed), id = w.addPlayer({ ...DEFAULT_HERO }), log: SimEvent[] = [], me = w.ents.get(id)!;
  let input: Partial<InputCmd> = {};
  const run = (n: number, until?: () => boolean) => { for (let i = 0; i < n && !until?.(); i++) w.setInput(id, { mx: 0, mz: 0, run: false, ...input }), w.step(), log.push(...w.snapshot().events); };
  const who = (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!;
  run(2);
  /** 이 주인의 살림 가운데 lock인 것의 앞에 선다. */
  const stand = (own: Npc, lock: boolean, kind = "") => {
    const i = w.theft.nooks.findIndex((n) => n.own === own && n.lock > 0 === lock && (!kind || n.kind === kind) && [0, 1, 2, 3, 4, 5, 6, 7].some((k) => {
      const x = n.x + Math.cos((k * Math.PI) / 4) * (n.reach - 0.25), z = n.z + Math.sin((k * Math.PI) / 4) * (n.reach - 0.25), y = w.floor(x, z);
      return w.clear(x, z, y) && (w.teleport(id, x, z), w.theft.near(me) >= 0 && w.theft.nooks[w.theft.near(me)] === n);
    }));
    expect(i, `${own} ${kind}`).toBeGreaterThanOrEqual(0);
    return i;
  };
  /** 보는 눈을 모두 치운다. */
  const alone = () => { for (const e of w.ents.values()) if (e.npc) (e.home = null as never), (e.x = 20 + (e.id % 9)), (e.z = 20); };
  const die = (...d: number[]) => { const f = w.fight as unknown as { d20(): number }, was = f.d20; f.d20 = () => d.shift() ?? 10; return () => (f.d20 = was); };
  const pick = (text: RegExp) => { const o = me.talk!.opts.findIndex((q) => text.test(q[1].text)); expect(o, String(text)).toBeGreaterThanOrEqual(0); w.act(id, { kind: "say", n: o }); };
  return { w, id, me, log, run, who, stand, alone, die, pick, hold: (i: Partial<InputCmd>) => (input = i) };
}
/** 고를 것이 나올 때까지 넘긴다. */
const listen = (g: ReturnType<typeof play>) => g.run(400, () => { if (g.me.talk && !(g.me.talk.opts.length && g.me.talk.at === g.me.talk.lines.length - 1)) g.w.act(g.id, { kind: "say", n: -1 }); return !g.me.talk || (g.me.talk.opts.length > 0 && g.me.talk.at === g.me.talk.lines.length - 1); });

describe("살림과 주인", () => {
  it("맵마다 뒤질 데가 있고, 대본이 맡은 물건과 겹치지 않는다", () => {
    for (const m of ["lair", "manor"] as const) for (const n of nooksOf(mapOf(m))) expect(n.reach).toBeLessThan(3);
    const own = new Set(nooksOf(mapOf("phandalin")).map((n) => n.own));
    for (const q of Object.values(OWNERS)) if (q !== "yeva" && q !== "dagna") expect(own, q).toContain(q);
    for (const q of Object.keys(HOARD) as Npc[]) expect(nooksOf(mapOf("phandalin")).some((n) => n.own === q && n.hoard), q).toBe(true);
  });
  it("보는 눈이 없으면 뒤져서 챙기고, 다시 뒤질 것은 없다", () => {
    const g = play(), i = (g.alone(), g.stand("barsen", false, "shelf")), before = JSON.stringify([g.me.gold, g.me.food]);
    expect(g.w.fight.prompt(g.me)).toMatchObject({ does: "search", own: 1 });
    expect(g.w.fight.prompt(g.me)!.label).toContain("바르센의 선반");
    g.w.act(g.id, { kind: "interact" });
    g.run(10);
    expect(g.me.act).toBe("work");
    g.run(60);
    expect(g.me.talk).toBeNull();
    expect(JSON.stringify([g.me.gold, g.me.food]) !== before || g.w.theft.pack().length > 0).toBe(true);
    expect(g.w.theft.near(g.me)).not.toBe(i);
  });
});

describe("자물쇠", () => {
  it("따면 열리고, 세 번 헛돌리면 하룻밤을 기다려야 한다", () => {
    const g = play(), i = (g.alone(), g.stand("barsen", true)), undo = g.die(2, 2, 2);
    for (let k = 0; k < 3; k++) g.w.act(g.id, { kind: "interact" }), g.run(70);
    undo();
    expect(g.w.theft.locked(i)).toBe(true);
    g.w.act(g.id, { kind: "interact" });
    g.run(3);
    expect(g.log.some((e) => e.kind === "refuse" && e.why === "jammed")).toBe(true);
    g.w.party.nights++;
    g.die(20);
    g.w.act(g.id, { kind: "interact" });
    g.run(120);
    expect(g.w.theft.locked(i)).toBe(false);
    expect(g.me.bag).toContain("softboots");
    expect(g.w.theft.hot.get("softboots")).toBe("barsen");
  });
  it("힘으로 부수면 소리가 나서 주인이 듣는다. 열쇠가 있으면 굴리지 않는다", () => {
    const g = play(), i = (g.alone(), g.stand("barsen", true)), heard: number[] = [], t = g.w.traces, was = t.noise.bind(t);
    t.noise = (a, r, b) => (heard.push(r), was(a, r, b));
    g.die(20);
    g.w.act(g.id, { kind: "pry" });
    g.run(40);
    expect(g.w.theft.locked(i)).toBe(false);
    expect(Math.max(...heard)).toBeGreaterThan(10);
    const h = play(), k = (h.alone(), h.stand("barsen", true));
    h.w.party.flags.add("key_barsen");
    h.w.act(h.id, { kind: "interact" });
    h.run(60);
    expect(h.w.theft.locked(k)).toBe(false);
    expect(h.log.some((e) => e.kind === "filch")).toBe(false);
  });
});

describe("들켰을 때", () => {
  const nab = (seed = 3) => {
    const g = play(seed), i = g.stand("barsen", false, "shelf"), b = g.who("barsen");
    g.alone();
    const n = g.w.theft.nooks[i], c = within("shop", 0, 0), l = Math.hypot(c.x - g.me.x, c.z - g.me.z) || 1;
    (b.x = g.me.x + ((c.x - g.me.x) / l) * 1.5), (b.z = g.me.z + ((c.z - g.me.z) / l) * 1.5), (b.yaw = yawOf(g.me.x - b.x, g.me.z - b.z));
    g.hold({ ax: n.x, az: n.z });
    g.run(1);
    g.w.act(g.id, { kind: "interact" });
    g.run(20, () => !!g.me.talk);
    expect(g.me.talk?.scene, `${n.kind} ${n.x}`).toBe("caught");
    listen(g);
    return { g, i, b };
  };
  it("먼저 말로 풀 자리가 온다. 돌려놓으면 가져간 것이 없다", () => {
    const { g, i } = nab(), gold = g.me.gold;
    g.pick(/돌려놓을게요/);
    g.run(5);
    listen(g);
    expect(g.me.gold).toBe(gold);
    expect(g.w.theft.pack().some((r) => r[2] === 2)).toBe(false);
    expect(g.w.theft.nooks[i].own).toBe("barsen");
    expect(weigh("barsen", "paw:barsen")).toBeLessThan(0);
  });
  it("값을 치르면 가져간다", () => {
    const { g } = nab();
    g.w.party.purse.gold = 500;
    g.run(2);
    const fee = g.w.theft.fee(g.me);
    expect(fee).toBeGreaterThan(0);
    // 금화가 생긴 뒤에 다시 물어보면 고를 수 있다
    expect(g.w.talks.meets(g.me, { fee: true })).toBe(true);
    g.w.theft.settle(g.me, "pay");
    expect(g.me.gold).toBeLessThanOrEqual(500 - fee + 40);
    expect(g.w.theft.pack().some((r) => r[2] === 2)).toBe(true);
  });
  it("달아나면 소문이 나고, 무기를 뽑으면 싸움이다", () => {
    const { g } = nab();
    g.pick(/달아난다/);
    g.run(5);
    expect(g.w.bonds.pack().some((r) => r.startsWith("d|steal:barsen"))).toBe(true);
    const h = nab();
    h.g.pick(/무기를 뽑는다/);
    h.g.run(10);
    expect(h.g.w.party.flags.has("barsen_foe")).toBe(true);
  });
  it("같은 짓으로 다시 들켜도 할 말이 그대로 남아 있다", () => {
    const { g } = nab(), n = g.me.talk!.opts.length;
    g.pick(/돌려놓을게요/);
    g.run(5);
    listen(g);
    g.run(200, () => !g.me.talk);
    if (g.me.talk) g.w.act(g.id, { kind: "leave" } as never), g.run(3);
    const b = g.who("barsen");
    b.yaw = yawOf(g.me.x - b.x, g.me.z - b.z);
    g.w.act(g.id, { kind: "interact" });
    g.run(30, () => !!g.me.talk);
    listen(g);
    expect(g.me.talk!.opts.length).toBe(n);
  });
  it("첫마디는 지난 대화에서도 그대로 읽힌다", () => {
    for (const q of Object.keys(CRIES)) expect(recall(`$${q}`)).toMatchObject({ kind: "line", by: q, text: CRIES[q as Npc] });
    expect(recall("$nobody")).toBeNull();
    expect(Object.values(caught.beats).flatMap((b) => b.lines).every((l) => l.by === "n")).toBe(true);
  });
});

describe("들키지 않았을 때", () => {
  it("다음 날 아침에 알고, 그날 드나든 사람을 의심한다", () => {
    const g = play();
    g.alone();
    g.stand("barsen", true);
    g.die(20);
    g.w.act(g.id, { kind: "interact" });
    g.run(120);
    expect(g.w.bonds.pack().some((r) => r.includes("steal:barsen"))).toBe(false);
    g.w.theft.dawn();
    const id = "steal:barsen", row = g.w.bonds.pack().find((r) => r.startsWith(`d|${id}`))!;
    expect(row.split("|")[7]).toBe("2");
    expect(g.w.bonds.score("barsen", "")).toBe(0);
    g.w.bonds.stolen("barsen", "", "phandalin", true, [""]);
    expect(g.w.bonds.score("barsen", "")).toBeLessThan(0);
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(g.w, g.id)!)))!, far = new World(mapOf("phandalin"), 9);
    restore(far, s);
    expect(far.bonds.pack()).toEqual(g.w.bonds.pack());
    expect(far.theft.write()).toEqual(g.w.theft.write());
    expect(far.theft.pack()).toEqual(g.w.theft.pack());
    for (const q of ["hilde", "dagna", "barsen", "mirna", "nan"] as Npc[]) for (const mine of [false, true]) expect(hearsay(q, id, 1, mine, true)?.text, q).not.toContain("죽은 채");
  });
  it("장물은 마을에서 받지 않고 뒷장부가 헐값에 받는다", () => {
    const g = play();
    g.w.theft.hot.set("softboots", "barsen");
    expect(g.w.trade.fence("barsen", "softboots")).toBe(0);
    expect(g.w.trade.fence("hilde", "softboots")).toBe(0);
    expect(g.w.trade.fence("mirna", "softboots")).toBeGreaterThan(0);
    g.w.theft.hot.set("softboots", "mirna");
    expect(g.w.trade.fence("mirna", "softboots")).toBe(0);
  });
});

describe("주머니", () => {
  it("등 뒤에서만 손이 들어가고, 열쇠도 나온다", () => {
    const g = play(), m = g.who("mirna");
    g.alone();
    (m.x = 20), (m.z = 40), (m.y = g.w.floor(20, 40)), (m.yaw = 0);
    g.w.teleport(g.id, 20, 39);
    g.w.act(g.id, { kind: "pocket" });
    g.run(1);
    expect(g.log.some((e) => e.kind === "refuse" && e.why === "eyes")).toBe(true);
    g.w.teleport(g.id, 20, 41);
    g.w.act(g.id, { kind: "sneak" });
    m.yaw = 0;
    g.run(1);
    g.die(20, 20);
    const gold = g.me.gold;
    g.w.act(g.id, { kind: "pocket" });
    g.run(30);
    expect(g.w.party.flags.has("key_mirna")).toBe(true);
    expect(g.me.gold).toBeGreaterThan(gold);
  });
  it("걸리면 그 자리에서 따진다", () => {
    const g = play(), m = g.who("hilde");
    g.alone();
    (m.x = 20), (m.z = 40), (m.y = g.w.floor(20, 40)), (m.yaw = 0);
    g.w.teleport(g.id, 20, 41);
    g.die(1);
    g.w.act(g.id, { kind: "pocket" });
    g.run(30, () => !!g.me.talk);
    expect(g.me.talk?.scene).toBe("caught");
  });
});

describe("동료마다 다르게 여긴다", () => {
  it("열둘의 마음이 저마다 갈린다", () => {
    const petty = Object.fromEntries(PALS.map((q) => [q, Math.sign(weigh(q, "filch:barsen"))])), rich = Object.fromEntries(PALS.map((q) => [q, Math.sign(weigh(q, "fleece:mirna"))]));
    expect(petty.cora).toBe(1);
    for (const q of ["surina", "vistra", "westra", "gureum", "rowan", "vola"]) expect(petty[q], q).toBe(-1);
    expect(rich.rowan).toBe(1);
    expect(rich.surina).toBe(-1);
    expect(rich.vistra).toBe(0);
    expect(deedOf("filch:barsen")!.text).toContain("바르센의 것에");
    for (const q of PALS) expect(VALUES[q].likes.some((t) => VALUES[q].hates.includes(t))).toBe(false);
  });
  it("곁에서 본 동료가 한마디 하고, 주인마다 한 번만 마음에 남는다", () => {
    const g = play();
    g.w.bonds.pilfer("barsen", g.me);
    g.w.bonds.pilfer("barsen", g.me);
    expect(g.w.bonds.pack().filter((r) => r.startsWith("d|filch:barsen"))).toHaveLength(1);
  });
});

describe("집의 문", () => {
  it("닫으면 막히고 보이지 않는다. 길을 찾는 사람은 열고 들어온다", () => {
    const g = play(), door = [...g.w.things.all.values()].filter((t) => t.hinge).sort((a, b) => Math.hypot(a.x - 47, a.z - 80) - Math.hypot(b.x - 47, b.z - 80))[0];
    expect(door.open).toBe(true);
    const x = door.x, z = door.z;
    g.w.teleport(g.id, x, z + 1);
    expect(g.w.clear(x, z, g.w.floor(x, z + 1))).toBe(true);
    g.w.things.swing(door, g.id);
    expect(door.open).toBe(false);
    expect(g.w.clear(x, z, g.me.y)).toBe(false);
    expect(g.w.clear(x, z, g.me.y, "doors")).toBe(true);
    expect(g.w.fight.senses.clear({ x, y: g.me.y, z: z + 1.5 }, { x, y: g.me.y, z: z - 1.5 })).toBe(false);
    expect(g.w.fight.prompt(g.me)).toMatchObject({ does: "door", label: "문 열기" });
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(g.w, g.id)!)))!, far = new World(mapOf("phandalin"), 9);
    restore(far, s);
    expect(far.things.shutDoors()).toEqual(g.w.things.shutDoors());
    const b = g.who("barsen");
    g.w.teleport(g.id, x + 6, z + 6);
    b.x = x, b.z = z - 0.9;
    b.input = { ...b.input, mx: 0, mz: 1 };
    g.w.things.step();
    g.w.tick += 3 - (g.w.tick % 3);
    g.w.things.step();
    expect(door.open).toBe(true);
  });
  it("문틀에 사람이 서 있으면 닫히지 않는다", () => {
    const g = play(), door = [...g.w.things.all.values()].find((t) => t.hinge)!;
    g.w.teleport(g.id, door.x, door.z);
    g.w.things.swing(door, g.id);
    expect(door.open).toBe(true);
  });
});
