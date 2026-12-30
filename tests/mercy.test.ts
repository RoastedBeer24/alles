import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { restore, saveOf, tidySave } from "../src/sim/save";
import { MERCY } from "../src/sim/rules";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";
import { deedOf, hearsay, PALS, weigh } from "../src/story/deeds";
import { captive, parley } from "../src/story/mercy";
import { REMARKS } from "../src/story/quips";
import type { Beat } from "../src/story/types";

function play(seed = 3) {
  const w = new World(mapOf("wilds"), seed), id = w.addPlayer({ ...DEFAULT_HERO }), log: SimEvent[] = [], me = w.ents.get(id)!;
  let input: Partial<InputCmd> = {};
  const run = (n: number, until?: () => boolean) => { for (let i = 0; i < n && !until?.(); i++) w.setInput(id, { mx: 0, mz: 0, run: false, ...input }), w.step(), log.push(...w.snapshot().events); };
  run(2);
  w.fight.clearFoes();
  const at = { x: me.x, z: me.z };
  /** 곁에 무리 하나를 세운다. */
  const foes = (list: [Kind, number, number][], fight = true) => {
    const g = w.fight.bandless();
    const es = list.map(([kind, dx, dz]) => {
      const e = w.addFoe(kind, at.x + dx, at.z + dz, 0);
      (w.fight as unknown as { arm(e: unknown, g: unknown): void }).arm(e, g);
      return e;
    });
    if (fight) w.fight.engage(g, me, false);
    return { g, es };
  };
  const die = (...d: number[]) => { const f = w.fight as unknown as { d20(): number }, was = f.d20; f.d20 = () => d.shift() ?? 10; return () => (f.d20 = was); };
  const pick = (text: RegExp) => { const o = me.talk!.opts.findIndex((q) => text.test(q[1].text)); expect(o, String(text)).toBeGreaterThanOrEqual(0); w.act(id, { kind: "say", n: o }); };
  /** 고를 것이 나오거나 끝날 때까지 넘긴다. */
  const listen = () => run(600, () => { const t = me.talk; if (t && !(t.opts.length && !t.roll && t.at === t.lines.length - 1)) w.act(id, { kind: "say", n: -1 }); return !t || (!!t.opts.length && !t.roll && t.at === t.lines.length - 1); });
  const hold = (i: Partial<InputCmd>) => (input = i);
  /** 하나 남은 고블린이 무릎을 꿇은 자리. */
  const caught = (kind: Kind = "goblin") => { const { es } = foes([[kind, 1, 0]], false); w.mercy.yield(es[0]); run(3); return es[0]; };
  return { w, id, me, log, run, foes, die, pick, listen, hold, caught, at };
}
const swing = (g: ReturnType<typeof play>, e: { x: number; z: number; hp: number }) => {
  g.run(260, () => { g.me.hp = g.me.maxHp; g.hold({ ax: e.x, az: e.z, attack: g.w.tick % 12 < 6 }); return e.hp <= 0; });
  g.hold({});
};

describe("때려눕히기", () => {
  it("켜 두면 근접 공격이 숨을 끊지 않고, 얼마 뒤에 깨어난다", () => {
    const g = play(), { es: [e] } = g.foes([["goblin", 0.9, 0]]);
    g.w.act(g.id, { kind: "mercy" });
    expect(g.w.snapshot().entities.find((q) => q.id === g.id)!.soft).toBe(true);
    e.hp = 1;
    e.mind!.begged = true;
    swing(g, e);
    expect(e.hp).toBe(0);
    expect(g.w.mercy.lot(e)).toBe("out");
    expect(g.log.some((q) => q.kind === "hit" && q.soft)).toBe(true);
    e.spoils = null;
    e.mind!.wake = g.w.tick + 5;
    g.w.teleport(g.id, g.at.x + 40, g.at.z);
    g.run(40);
    expect(g.w.ents.has(e.id)).toBe(false);
  });
  it("꺼 두면 죽고, 뼈만 남은 것은 켜 두어도 살려 둘 수 없다", () => {
    const g = play(), a = g.foes([["goblin", 0.9, 0]]).es[0];
    a.hp = 1; a.mind!.begged = true;
    swing(g, a);
    expect(g.w.mercy.lot(a)).toBe("");
    g.me.soft = true;
    const b = g.foes([["skeleton", 0.9, 0]]).es[0];
    expect(g.w.mercy.spares(g.me, b)).toBe(false);
    expect(g.w.mercy.spares(g.me, g.foes([["wolf", 3, 3]]).es[0])).toBe(true);
  });
  it("깨어난 이는 가까운 제 편에게 돌아가고, 묶어 두면 앉아서 기다린다", () => {
    const g = play(), a = g.foes([["goblin", 1, 0]], false).es[0], b = g.foes([["goblin", -4, 4]], false).es[0], mate = g.foes([["goblin", 14, 0]], false).es[0];
    mate.mind!.doze = true;
    for (const e of [a, b]) (e.hp = 0), (e.downFor = 50), g.w.mercy.floored(e);
    g.w.mercy.bind(b, g.me);
    a.mind!.wake = b.mind!.wake = g.w.tick;
    g.run(12);
    expect(a.hp).toBeGreaterThan(0);
    expect(a.mind!.group).toBe(mate.mind!.group);
    expect(g.w.mercy.lot(b)).toBe("tied");
    expect(b.hp).toBeGreaterThan(0);
    g.run(30);
    expect(b.act).toBe("kneel");
  });
});

describe("항복", () => {
  it("셋 가운데 하나 남은 고블린은 무기를 버리고, 그것으로 이긴 싸움이 된다", () => {
    let yes = 0;
    for (let s = 1; s <= 8; s++) {
      const g = play(s), { es } = g.foes([["goblin", 3, 0], ["goblin", 3, 1], ["goblin", 3, -1]]), xp = g.me.xp;
      for (const e of es.slice(1)) g.w.fight.slay(e, g.me);
      g.run(200, () => g.w.mercy.captive(es[0]));
      if (!g.w.mercy.captive(es[0])) continue;
      yes++;
      g.run(3);
      expect(g.w.fight.inFight(g.me)).toBe(false);
      expect(g.me.xp).toBeGreaterThan(xp);
      expect(g.w.fight.calm()).toBe(true);
      expect(g.w.fight.prompt(g.me) === null || g.w.fight.prompt(g.me)!.does !== "aid").toBe(true);
    }
    expect(yes).toBeGreaterThanOrEqual(2);
    expect(yes).toBeLessThan(8);
  }, 30000);
  it("짐승과 죽은 이와 우두머리는 항복하지 않는다", () => {
    const g = play();
    for (const kind of ["wolf", "skeleton", "boss", "ogre"] as const) {
      const { g: h, es } = g.foes([[kind, 3, 0], ["wolf", 4, 0], ["wolf", 4, 1]]);
      es[1].hp = es[2].hp = 0;
      es[0].hp = 1;
      for (let i = 0; i < 20; i++) expect(g.w.mercy.begs(h, es[0], [es[0]]), kind).toBe(false);
    }
  });
});

describe("붙잡은 적", () => {
  it("놓아주면 뛰어가고, 살려 보낸 일이 적힌다", () => {
    const g = play(), e = g.caught();
    expect(g.w.fight.prompt(g.me)).toMatchObject({ does: "talk", to: e.id });
    g.w.act(g.id, { kind: "interact" });
    expect(g.me.talk?.scene).toBe("captive");
    g.listen();
    g.pick(/^가\./);
    g.listen();
    expect(g.me.talk).toBeNull();
    expect([...g.w.bonds.pack()].some((r) => String(r).includes("spare:wilds"))).toBe(true);
    const from = Math.hypot(e.x - g.me.x, e.z - g.me.z);
    g.run(60);
    expect(Math.hypot(e.x - g.me.x, e.z - g.me.z)).toBeGreaterThan(from + 1);
    g.run(MERCY.gone + 30);
    expect(g.w.ents.has(e.id)).toBe(false);
  });
  it("베면 죽고, 벤 일이 적힌다", () => {
    const g = play(), e = g.caught("orc");
    g.w.act(g.id, { kind: "interact" });
    g.listen();
    g.pick(/벤다/);
    g.listen();
    expect(e.hp).toBe(0);
    expect(g.me.talk).toBeNull();
    expect(g.log.some((q) => q.kind === "cutoff")).toBe(false);
    expect([...g.w.bonds.pack()].some((r) => String(r).includes("reap:wilds"))).toBe(true);
  });
  it("캐물으면 제 편의 자리를 대고, 어설프게 물으면 거짓을 댄다", () => {
    const g = play(), e = g.caught(), post = g.foes([["goblin", 18, 0]], false).es[0];
    post.mind!.doze = true;
    let back = g.die(20);
    g.w.act(g.id, { kind: "interact" });
    g.listen();
    g.pick(/묻는 말/);
    g.listen();
    g.pick(/보내 줄게/);
    g.listen();
    back();
    expect(g.w.mercy.marks).toHaveLength(1);
    expect(g.w.mercy.marks[0]).toMatchObject({ kind: "foe", x: post.x });
    expect(g.w.snapshot().party.told).toEqual([[Math.round(post.x * 10), Math.round(post.z * 10), 0]]);
    expect(g.me.talk!.opts.some(([, o]) => /묻는 말/.test(o.text))).toBe(false);
    g.pick(/그대로 두고/);
    g.listen();
    // 저장했다 열어도 꿇은 채로 있고, 지도의 표시도 남는다
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(g.w, g.id))))!, w = new World(mapOf("wilds"), 1);
    restore(w, s);
    const q = [...w.ents.values()].find((x) => w.mercy.captive(x))!;
    expect(q.mind!.group.held).toBe(true);
    expect(q.mind!.told).toBe(true);
    expect(w.mercy.marks).toHaveLength(1);
    // 어설픈 물음
    const h = play(), f = h.caught();
    back = h.die(1, 1);
    h.w.act(h.id, { kind: "interact" });
    h.listen();
    h.pick(/묻는 말/);
    h.listen();
    h.pick(/늑대가/);
    h.listen();
    h.pick(/잘했어/);
    h.listen();
    back();
    expect(f.mind!.told).toBe(true);
    expect(h.w.mercy.marks[0]?.kind).toBe("stash");
  });
  it("묶어 두면 달아나지 못하지만, 제 편이 찾아오면 풀려난다", () => {
    const g = play(), e = g.caught();
    g.w.mercy.bind(e, g.me);
    g.w.teleport(g.id, g.at.x + 45, g.at.z);
    g.run(MERCY.wait + 60);
    expect(g.w.mercy.lot(e)).toBe("tied");
    const mate = g.foes([["goblin", 2, 1]], false).es[0];
    g.run(20);
    expect(e.mind!.group).toBe(mate.mind!.group);
    expect(g.w.mercy.lot(e)).toBe("");
  });
});

describe("싸우다 말고", () => {
  it("말이 통하면 싸움이 멎고, 다시 칼을 쥐면 이어진다", () => {
    const g = play(), { g: h, es } = g.foes([["goblin", 3, 0], ["goblin", 3, 1]]);
    g.w.act(g.id, { kind: "parley" });
    expect(g.me.talk?.scene).toBe("parley");
    g.listen();
    expect(g.me.talk?.scene).toBe("parley");
    expect(es.every((e) => e.mode === "adventure")).toBe(true);
    g.pick(/고쳐 쥔다/);
    g.run(3);
    expect(h.state).toBe("fight");
    expect(g.me.talk).toBeNull();
    // 한 싸움에 한 번뿐이다
    g.w.act(g.id, { kind: "parley" });
    expect(g.me.talk).toBeNull();
  });
  it("길을 비켜 주기로 하면 한동안 덤비지 않고, 물러나게 하면 이긴 것이다", () => {
    const g = play(), { g: h } = g.foes([["goblin", 3, 0], ["goblin", 3, 1]]);
    g.w.act(g.id, { kind: "parley" });
    g.listen();
    let back = g.die(20);
    g.pick(/비켜 줘/);
    g.listen();
    back();
    g.run(200);
    expect(h.state).toBe("calm");
    expect(g.w.fight.truce(h)).toBe(true);
    const k = play(), { es } = k.foes([["goblin", 3, 0], ["goblin", 3, 1], ["goblin", 4, 1]]), xp = k.me.xp;
    k.w.act(k.id, { kind: "parley" });
    k.listen();
    back = k.die(20);
    k.pick(/다 같이 죽을/);
    k.listen();
    back();
    expect(k.me.xp).toBeGreaterThan(xp);
    k.run(MERCY.gone + 60);
    expect(es.some((e) => k.w.ents.has(e.id))).toBe(false);
  });
  it("항복한 척하면 먼저 칠 수 있다", () => {
    const g = play(), { g: h } = g.foes([["goblin", 3, 0], ["goblin", 3, 1]]);
    g.w.act(g.id, { kind: "parley" });
    g.listen();
    const back = g.die(20);
    g.pick(/두 손을 든다/);
    g.listen();
    back();
    expect(h.state).toBe("calm");
    g.w.fight.drawIn(h, g.me);
    expect(h.state).toBe("fight");
    expect(h.foes.every((e) => e.stunned)).toBe(true);
  });
  it("늑대에게는 말이 통하지 않는다", () => {
    const g = play();
    g.foes([["wolf", 3, 0]]);
    g.w.act(g.id, { kind: "parley" });
    expect(g.me.talk).toBeNull();
    g.run(1);
    expect(g.log.some((e) => e.kind === "refuse" && e.why === "deaf")).toBe(true);
  });
});

describe("글", () => {
  it("장면은 모두 지문이고, 갈 곳이 다 있다", () => {
    for (const s of [captive, parley]) for (const [id, b] of Object.entries(s.beats) as [string, Beat][]) {
      expect(b.lines.every((l) => l.by === "n"), id).toBe(true);
      for (const o of b.opts ?? []) for (const to of [o.to, o.check?.ok, o.check?.no]) if (to) expect(s.beats[to], `${id} → ${to}`).toBeDefined();
    }
  });
  it("동료마다 살려 보낸 일과 벤 일을 달리 여긴다", () => {
    const say = (how: string) => PALS.map((q) => Math.sign(weigh(q, `${how}:wilds`)));
    for (const how of ["spare", "reap"]) expect(new Set(say(how)).size, how).toBeGreaterThan(1);
    expect(weigh("vistra", "spare:wilds")).toBeGreaterThan(0);
    expect(weigh("naivara", "spare:wilds")).toBeLessThan(0);
    for (const q of PALS) for (const t of ["spare", "reap"] as const) expect(REMARKS[q][t], `${q} ${t}`).toHaveLength(2);
    expect(deedOf("reap:nowhere")).toBeNull();
    expect(hearsay("nan", "reap:tor", 1)?.text).toContain("손 들고");
  });
});

describe("저항하지 못하는 적에게 손대기", () => {
  /** 살려 두기로 눕힌 고블린. */
  const lying = (seed = 3) => {
    const g = play(seed), { es: [e] } = g.foes([["goblin", 0.9, 0]]);
    g.me.soft = true;
    (e.hp = 1), (e.mind!.begged = true);
    swing(g, e);
    expect(g.w.mercy.lot(e)).toBe("out");
    g.run(60);
    return { g, e };
  };
  const reaped = (g: ReturnType<typeof play>) => [...g.w.bonds.pack()].some((r) => String(r).includes("reap:wilds"));
  /** 무기를 들고 그 자리를 겨누어 한 번 친다. */
  const hit = (g: ReturnType<typeof play>, e: { x: number; z: number }, until: () => boolean) => {
    if (!g.me.drawn) g.w.act(g.id, { kind: "draw" });
    g.run(20);
    g.run(200, () => { g.hold({ ax: e.x, az: e.z, attack: g.w.tick % 14 < 5 }); return until(); });
    g.hold({});
  };

  it.each(["out", "yield", "tied"] as const)("싸움이 끝난 뒤 저항하지 못하는 적(%s)을 죽이면 전투 상태가 남지 않는다", (lot) => {
    const g = play(3), { es: [e] } = g.foes([["goblin", 0.9, 0]]);
    if (lot === "out") (g.me.soft = true), (e.hp = 1), (e.mind!.begged = true), swing(g, e), (g.me.soft = false);
    else g.w.mercy.yield(e), (e.mind!.bound = lot === "tied");
    g.run(120);
    expect(g.me.mode).toBe("adventure");
    g.me.x = e.x - 0.9, g.me.z = e.z;
    hit(g, e, () => e.hp <= 0 && !g.w.mercy.lot(e));
    expect(g.w.mercy.lot(e)).toBe("");
    expect(g.me.mode).toBe("combat");
    g.run(90);
    expect(g.me).toMatchObject({ mode: "adventure", drawn: false, bare: false });
    expect(g.w.fight.calm()).toBe(true);
  });

  it("한 대 맞고도 산 묶인 적 앞에서도 손을 멈추면 무기를 넣고, 일부러 뽑아 든 무기는 들고 있는다", () => {
    const g = play(3), { es: [e] } = g.foes([["goblin", 0.9, 0]]);
    g.w.mercy.yield(e), (e.mind!.bound = true), (e.hp = e.maxHp = 99);
    g.run(120);
    // 클릭으로 덤빈다
    g.run(200, () => { g.hold({ ax: e.x, az: e.z, attack: g.w.tick % 14 < 5 }); return e.hp < 99; });
    g.hold({});
    expect(e.hp).toBeLessThan(99);
    g.run(90);
    expect(g.me.mode).toBe("adventure");
    g.w.act(g.id, { kind: "draw" });
    g.run(200);
    expect(g.me).toMatchObject({ mode: "combat", drawn: true, bare: true });
  });

  it("살려 두기를 켠 손은 기절한 몸을 치지 못하고, 끄면 숨을 끊는다", () => {
    const { g, e } = lying(), xp = g.me.xp;
    hit(g, e, () => g.log.some((q) => q.kind === "refuse" && q.why === "soft"));
    expect(g.w.mercy.lot(e)).toBe("out");
    expect(g.log.some((q) => q.kind === "refuse" && q.why === "soft")).toBe(true);
    const spoils = e.spoils;
    g.me.soft = false;
    hit(g, e, () => g.w.mercy.lot(e) === "");
    expect(g.w.mercy.lot(e)).toBe("");
    expect(e.hp).toBe(0);
    expect(e.spoils).toBe(spoils);
    expect(g.me.xp).toBe(xp);
    expect(reaped(g)).toBe(true);
    // 죽은 몸은 깨어나지 않는다
    g.run(MERCY.out + 100);
    expect(e.hp).toBe(0);
  });
  it("F 휠의 숨통 끊기로도, 던진 불로도, 물에 두어도 죽는다", () => {
    const a = lying();
    a.g.hold({ ax: a.e.x, az: a.e.z });
    a.g.w.act(a.g.id, { kind: "finish" });
    a.g.run(40);
    expect(a.g.w.mercy.lot(a.e)).toBe("");
    const b = lying(5);
    b.g.w.teleport(b.g.id, b.g.at.x - 6, b.g.at.z);
    b.g.w.fight.flame(b.e.x, b.e.z, 1.2, b.g.id);
    b.g.run(200, () => b.g.w.mercy.lot(b.e) === "");
    expect(b.g.w.mercy.lot(b.e)).toBe("");
  });
  it("무기 기술도 커서로 짚으면 기절한 몸에 닿는다", () => {
    const { g, e } = lying(), sweep = () => g.w.fight.sweep(g.me, (e.x - g.me.x) / Math.hypot(e.x - g.me.x, e.z - g.me.z), (e.z - g.me.z) / Math.hypot(e.x - g.me.x, e.z - g.me.z), { arc: 1.2, all: false, blow: 0 });
    g.me.soft = false;
    if (Math.hypot(e.x - g.me.x, e.z - g.me.z) > 1.2) g.w.teleport(g.id, e.x - 0.9, e.z);
    g.me.input = { ...g.me.input, ax: e.x + 5, az: e.z };
    sweep();
    expect(g.w.mercy.lot(e)).toBe("out");
    g.me.input = { ...g.me.input, ax: e.x, az: e.z };
    sweep();
    expect(g.w.mercy.lot(e)).toBe("");
  });
  it("무릎 꿇은 적도 칠 수 있다. 살면 도로 일어나 싸운다", () => {
    const g = play(4), e = g.caught("orc"), xp = g.me.xp;
    hit(g, e, () => e.hp < e.maxHp);
    expect(e.hp).toBeLessThan(e.maxHp);
    if (e.hp > 0) {
      expect(g.w.mercy.captive(e)).toBe(false);
      expect(g.w.fight.inFight(g.me)).toBe(true);
      e.hp = 1;
      hit(g, e, () => e.hp <= 0);
    }
    expect(e.hp).toBe(0);
    expect(g.me.xp).toBe(xp);
    expect(reaped(g)).toBe(true);
  });
  it("묶인 적은 맞고도 일어서지 못하고, 결국 죽는다", () => {
    const g = play(4), e = g.caught("orc");
    g.w.mercy.bind(e, g.me);
    hit(g, e, () => e.hp < e.maxHp);
    if (e.hp > 0) expect(g.w.mercy.captive(e)).toBe(true);
    hit(g, e, () => e.hp <= 0);
    g.run(10);
    hit(g, e, () => e.hp <= 0);
    expect(e.hp).toBe(0);
    expect(g.w.mercy.lot(e)).toBe("");
  });
  it("달리 칠 적이 있으면 무릎 꿇은 적은 맞지 않는다", () => {
    const g = play(6), e = g.caught("goblin"), { es: [b] } = g.foes([["orc", 1, 0.5]]);
    b.hp = b.maxHp = 400;
    g.run(120, () => { g.me.hp = g.me.maxHp; g.hold({ ax: b.x, az: b.z, attack: g.w.tick % 12 < 6 }); return false; });
    expect(b.hp).toBeLessThan(400);
    expect(e.hp).toBe(e.maxHp);
  });
  it("묶어 둔 기절한 적은 흔들어 깨울 수 있다", () => {
    const { g, e } = lying();
    g.w.fight.loot(g.me);
    g.run(10);
    expect(g.w.fight.prompt(g.me)).toMatchObject({ does: "bind", to: e.id });
    g.w.act(g.id, { kind: "interact" });
    g.run(10);
    expect(g.w.fight.prompt(g.me)).toMatchObject({ does: "bind", to: e.id, label: "흔들어 깨우기" });
    g.w.act(g.id, { kind: "interact" });
    g.run(10);
    expect(g.w.mercy.captive(e)).toBe(true);
    expect(e.hp).toBeGreaterThan(0);
  });
});
