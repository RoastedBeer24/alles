import { CAMP } from "../src/sim/rules";
import { fillOf } from "../src/sim/food";
import { beforeAll, describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { mapOf } from "../src/maps";
import { apply, diff, flatten, type Rows, unflatten } from "../src/net/codec";
import { GuestSession } from "../src/net/guest";
import { Host, tidyAction } from "../src/net/host";
import { HostSession } from "../src/net/session";
import type { Opener } from "../src/net/wire";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import type { GameMap } from "../src/sim/map";
import { camped, moved, tidySave, turnTo } from "../src/sim/save";
import { DT, type SimEvent, type Snapshot } from "../src/sim/types";

let map: GameMap;
beforeAll(() => {
  map = createAmbushSite();
});
const MIRA: Hero = { ...DEFAULT_HERO, name: "미라", cls: "wizard" };

/** 글을 늦추고, 빠뜨리고, 두 번 보내는 통로. 주사위는 정해져 있다. */
class Air {
  private ears: { side: string; hear: (t: string) => void; live: boolean }[] = [];
  private flying: { at: number; side: string; text: string }[] = [];
  private seed = 7;
  now = 0;
  bytes: number[] = [];
  constructor(public lose = 0, public late = 1) {}
  private rnd() {
    this.seed = (this.seed * 48271) % 2147483647;
    return this.seed / 2147483647;
  }
  open: Opener = async (_, side, hear) => {
    const ear = { side, hear, live: true };
    this.ears.push(ear);
    return {
      name: "시험", rate: 30, close: () => (ear.live = false),
      send: (text) => {
        if (side === "host") this.bytes.push(text.length);
        for (let i = 0; i < (this.rnd() < 0.05 ? 2 : 1); i++) if (this.rnd() >= this.lose) this.flying.push({ at: this.now + 1 + Math.floor(this.rnd() * this.late), side, text });
      },
    };
  };
  step() {
    this.now++;
    const due = this.flying.filter((f) => f.at <= this.now);
    this.flying = this.flying.filter((f) => f.at > this.now);
    for (const f of due) for (const e of this.ears) if (e.live && e.side !== f.side) e.hear(f.text);
  }
}
const setup = async (lose = 0, late = 1) => {
  const air = new Air(lose, late), s = new HostSession(map, DEFAULT_HERO), host = new Host(s, "123456", [air.open]), seen: Snapshot[] = [], sent: Snapshot[] = [];
  s.onSnapshot = (q) => (host.push(q), sent.push(JSON.parse(JSON.stringify(q)) as Snapshot));
  const guest = new GuestSession(map, "mira1", MIRA, "123456", [air.open]), why: string[] = [];
  guest.onSnapshot = (q) => seen.push(q);
  guest.onState = (a, b) => why.push(a === "on" ? a : b);
  await Promise.resolve();
  await Promise.resolve();
  const run = (n: number, each?: () => void) => {
    for (let i = 0; i < n; i++) each?.(), s.advance(DT + 1e-9), air.step(), guest.advance(DT + 1e-9);
  };
  return { air, s, w: s.world, host, guest, seen, sent, why, run, own: () => s.world.party.all().find((e) => e.seat)! };
};
const events = (l: Snapshot[]) => l.flatMap((q) => q.events);

describe("부호화", () => {
  it("물 높이와 재바람은 손님에게도 소수까지 간다", () => {
    const heard = (id: "mine" | "forest", x: number, z: number, of: (s: Snapshot) => number): number => {
      const s = new HostSession(mapOf(id), DEFAULT_HERO), seen = new Set<number>();
      s.world.teleport(s.playerId, x, z);
      let base: Rows | null = null, was: ReturnType<typeof flatten> | null = null;
      for (let i = 0; i < 3600; i++) {
        s.world.step();
        if (i % 3) continue;
        const q = s.world.snapshot(), now = flatten(q), text = diff(now, was), told = JSON.parse(text);
        base = apply(told, base);
        expect(Math.abs(of(unflatten(base, [])) - of(q))).toBeLessThan(0.006);
        // 물이 움직인다고 일행의 정보를 통째로 다시 보내지는 않는다
        if (id === "mine" && was && was.party === now.party) expect(told.p).toBeUndefined();
        seen.add(of(q));
        was = now;
      }
      return seen.size;
    };
    expect(heard("mine", 90, 119, (s) => s.party.tide)).toBeGreaterThan(20);
    expect(heard("forest", 111, 157, (s) => s.party.gale)).toBeGreaterThan(5);
  });
  it("달라진 것만 보내도 그대로 되돌아온다", () => {
    const s = new HostSession(map, DEFAULT_HERO);
    s.world.teleport(s.playerId, 19, 26);
    let base: Rows | null = null, was: ReturnType<typeof flatten> | null = null, whole = 0, part = 0;
    for (let i = 0; i < 300; i++) {
      s.sendInput({ mx: Math.sin(i / 20), mz: Math.cos(i / 30), run: i % 90 > 40, attack: i % 50 > 40, ax: 25, az: 26 });
      s.world.step();
      const q = s.world.snapshot(), now = flatten(q), text = diff(now, was), rows = apply(JSON.parse(text), base), all = apply(JSON.parse(diff(now, null)), null);
      expect(rows).toEqual(all);
      const back = unflatten(rows, []);
      expect(back.entities.map((e) => e.id)).toEqual(q.entities.map((e) => e.id));
      for (const [j, e] of back.entities.entries()) {
        const o = q.entities[j];
        expect(Object.keys(e).sort()).toEqual(Object.keys(o).sort());
        expect(Math.abs(e.x - o.x) + Math.abs(e.yaw - o.yaw)).toBeLessThan(0.01);
        expect([e.act, e.hp, e.seenBy, e.gear, e.talk]).toEqual([o.act, o.hp, o.seenBy, o.gear, o.talk]);
      }
      if (i) (whole += diff(now, null).length), (part += text.length);
      (base = rows), (was = now);
    }
    expect(part).toBeLessThan(whole / 8);
  });

  it("바뀌지 않은 값은 같은 객체로 남는다", () => {
    const s = new HostSession(map, DEFAULT_HERO);
    s.world.step();
    const a = flatten(s.world.snapshot()), ra = apply(JSON.parse(diff(a, null)), null);
    s.world.step();
    const rb = apply(JSON.parse(diff(flatten(s.world.snapshot()), a)), ra);
    expect(rb.lists[0].get(s.playerId)!.hero).toBe(ra.lists[0].get(s.playerId)!.hero);
  });
});

describe("둘이서", () => {
  it("손님이 들어와 호스트 곁에 서고, 손님의 조작으로 걷는다", async () => {
    const t = await setup();
    t.run(20);
    expect(t.why).toEqual(["on"]);
    const e = t.own(), me = t.w.ents.get(t.s.playerId)!;
    expect(e.hero!.name).toBe("미라");
    expect(t.guest.playerId).toBe(e.id);
    expect(Math.hypot(e.x - me.x, e.z - me.z)).toBeLessThan(2);
    const x = e.x;
    t.run(30, () => t.guest.sendInput({ mx: 1, mz: 0, run: false }));
    expect(e.x).toBeGreaterThan(x + 1.5);
    const mine = t.seen[t.seen.length - 1].entities.find((q) => q.id === e.id)!;
    expect(Math.abs(mine.x - e.x)).toBeLessThan(0.6);
  });

  it("글이 셋에 하나 빠지고 뒤바뀌어도 일어난 일은 모두, 한 번씩, 차례대로 온다", async () => {
    const t = await setup(0.33, 5);
    t.run(60);
    expect(t.why).toEqual(["on"]);
    const from = t.sent.length, was = events(t.seen).length;
    t.w.teleport(t.s.playerId, 19, 26);
    let n = 0;
    t.run(500, () => {
      t.guest.sendInput({ mx: Math.sin(n / 15), mz: Math.cos(n / 15), run: true });
      if (n++ % 40 === 0) t.guest.sendAction({ kind: "jump" });
    });
    t.air.lose = 0;
    t.run(40);
    const kinds = (l: SimEvent[]) => l.map((e) => `${e.kind}${e.tick}`), a = kinds(events(t.sent.slice(from))), b = kinds(events(t.seen).slice(was));
    expect(b.length).toBeGreaterThan(20);
    // 끝의 몇 틱은 아직 오는 중이다
    expect(a.slice(0, b.length)).toEqual(b);
    expect(a.length - b.length).toBeLessThan(12);
    // 행동은 빠지지도, 두 번 치러지지도 않는다
    expect(events(t.sent).filter((e) => e.kind === "jump" && e.by === t.own().id).length).toBeLessThanOrEqual(13);
    expect(events(t.sent).filter((e) => e.kind === "jump" && e.by === t.own().id).length).toBeGreaterThanOrEqual(11);
  });

  it("떠나면 자리를 비우고, 다시 들어오면 그때의 레벨과 장비로 돌아온다", async () => {
    const t = await setup();
    t.run(20);
    const e = t.own();
    t.w.fight.gain(e, 950);
    e.bag = ["frostorb"];
    t.w.fight.equip(e, "frostorb");
    const purse = { ...t.w.party.purse };
    t.guest.leave();
    t.run(5);
    expect(t.host.guests.length).toBe(0);
    expect(t.w.party.all().length).toBe(1);
    expect(t.w.party.away.get("mira1")!.xp).toBe(950);
    const again = new GuestSession(map, "mira1", MIRA, "123456", [t.air.open]);
    await Promise.resolve();
    await Promise.resolve();
    for (let i = 0; i < 20; i++) t.s.advance(DT + 1e-9), t.air.step(), again.advance(DT + 1e-9);
    expect(t.own().level).toBe(3);
    expect(t.own().gear!.weapon).toBe("frostorb");
    // 시작할 때의 짐을 두 번 보태지 않는다
    expect(t.w.party.purse).toEqual(purse);
  });

  it("대답이 끊기면 호스트가 자리를 거두고, 손님도 끊겼다고 알린다", async () => {
    const t = await setup();
    t.run(20);
    t.guest.sendInput({ mx: 1, mz: 0, run: false });
    t.run(5);
    t.air.lose = 1;
    t.run(30);
    const e = t.own(), x = e.x;
    t.run(10);
    // 손을 놓은 것으로 친다
    expect(e.x).toBeCloseTo(x, 2);
    t.run(400);
    expect(t.host.guests.length).toBe(0);
    expect(t.why).toEqual(["on", "lost"]);
  });

  it("방이 차거나, 방이 없으면 까닭을 알린다", async () => {
    const t = await setup();
    t.run(10);
    const more = ["other", "third", "fourth"].map((k) => new GuestSession(map, k, { ...MIRA, name: k }, "123456", [t.air.open])), why: string[] = [];
    for (const c of more) c.onState = (a, w) => why.push(a === "on" ? a : w);
    await Promise.resolve();
    await Promise.resolve();
    t.run(10, () => more.forEach((c) => c.advance(DT)));
    expect([...why].sort()).toEqual(["full", "on", "on"]);
    why.length = 0;
    why.push("full");
    const d = new GuestSession(map, "alone", MIRA, "999999", [new Air().open]);
    d.onState = (_, w) => why.push(w);
    for (let i = 0; i < 600; i++) d.advance(DT);
    expect(why).toEqual(["full", "none"]);
  });

  it("손님은 현장을 되돌리거나 규칙을 바꾸지 못한다", () => {
    for (const a of [{ kind: "reset" }, { kind: "friendly", on: false }, { kind: "cast", fx: "x", x: 1, z: 1 }, { kind: "wake" }, { kind: "equip", item: "없는것" }, { kind: "skill", n: 0.5 }, null, 3]) expect(tidyAction(a)).toBeNull();
    expect(tidyAction({ kind: "skill", n: 2, more: 1 })).toEqual({ kind: "skill", n: 2 });
    // 손님도 밤 장면을 넘길 수 있다
    expect(tidyAction({ kind: "tame", on: true, more: 1 })).toEqual({ kind: "tame", on: true });
    expect(tidyAction({ kind: "tame", on: "x" })).toEqual({ kind: "tame", on: false });
  });

  it("싸우기 전으로 돌아가면 손님도 함께 돌아가고, 화면을 새로 시작한다", async () => {
    const t = await setup();
    t.run(20);
    const save = tidySave(JSON.parse(JSON.stringify(t.s.save()!)))!;
    expect(save.crew.length).toBe(1);
    expect(save.away!.map((a) => a.key)).toEqual(["mira1"]);
    let fresh = 0;
    t.guest.onFresh = () => fresh++;
    t.w.fight.gain(t.own(), 400);
    t.run(30);
    const heroes = t.host.heroes(), next = new HostSession(map, DEFAULT_HERO, save), sent: Snapshot[] = [];
    next.onSnapshot = (q) => (t.host.push(q), sent.push(q));
    t.host.bind(next, heroes);
    for (let i = 0; i < 30; i++) next.advance(DT + 1e-9), t.air.step(), t.guest.advance(DT + 1e-9);
    expect(fresh).toBe(1);
    const own = next.world.party.all().find((e) => e.seat)!;
    expect(own.xp).toBe(0);
    expect(t.guest.playerId).toBe(own.id);
    expect(t.seen[t.seen.length - 1].entities.length).toBe(sent[sent.length - 1].entities.length);
  });

  it("방을 연 사람이 다른 맵으로 떠나면 손님도 함께 옮겨 간다", async () => {
    const t = await setup();
    t.run(30);
    const save = moved(t.s.save()!, { x: 0, z: 0, r: 2, to: "wilds", at: { x: 52, z: 176.5, yaw: 0 }, label: "" })!;
    const heroes = t.host.heroes(), next = new HostSession(mapOf("wilds"), undefined, save);
    next.onSnapshot = (q) => t.host.push(q);
    t.host.bind(next, heroes);
    for (let i = 0; i < 30; i++) next.advance(DT + 1e-9), t.air.step(), t.guest.advance(DT + 1e-9);
    expect(t.guest.map.id).toBe("wilds");
    const own = t.seen[t.seen.length - 1].entities.find((e) => e.id === t.guest.playerId)!;
    expect(Math.hypot(own.x - 52, own.z - 176.5)).toBeLessThan(4);
  });

  it("야영지에서는 둘 다 누워야 밤이 되고, 손님도 같은 밤을 본다", async () => {
    const t = await setup();
    t.run(30);
    const heroes = t.host.heroes(), next = new HostSession(mapOf("camp"), undefined, camped(t.s.save()!)!), w = next.world;
    next.onSnapshot = (q) => t.host.push(q);
    t.host.bind(next, heroes);
    const run = (n: number) => { for (let i = 0; i < n; i++) next.advance(DT + 1e-9), t.air.step(), t.guest.advance(DT + 1e-9); };
    run(30);
    expect(t.guest.map.id).toBe("camp");
    w.party.flags.add("night_dream");
    const beds = w.map.camp!.beds, night = () => t.seen[t.seen.length - 1].party.night!;
    w.teleport(next.playerId, beds[0].x, beds[0].z + 0.6);
    w.teleport(t.guest.playerId, beds[1].x, beds[1].z + 0.6);
    run(5);
    // 상이 비었으면 저녁상부터 뜬다. 손님도 차릴 수 있다
    t.guest.sendAction({ kind: "interact" });
    run(30);
    expect(night().abed).toEqual([0, 2]);
    t.guest.sendAction({ kind: "meal", food: "bread", n: 1 });
    t.guest.sendAction({ kind: "table", auto: true });
    run(30);
    expect(fillOf(night().table)).toBe(CAMP.need);
    t.guest.sendAction({ kind: "interact" });
    run(30);
    expect(night().abed).toEqual([1, 2]);
    expect(night().dark).toBe(false);
    next.sendAction({ kind: "interact" });
    run(20);
    expect(night().dark).toBe(true);
    run(200);
    expect(night()).toMatchObject({ dark: false, dawn: true });
    // 돌아가기도 손님이 누를 수 있다
    const seen: string[] = [], tell = next.onSnapshot;
    next.onSnapshot = (q) => (seen.push(...q.events.map((e) => e.kind)), tell(q));
    t.guest.sendAction({ kind: "camp" });
    run(20);
    expect(seen).toContain("travel");
  });

  it("흩어져 있거나 싸우는 중이면 떠나지 못한다", async () => {
    const t = await setup();
    t.run(30);
    const w = t.s.world, me = w.ents.get(t.s.playerId)!, at = { x: me.x, z: me.z };
    (w as { map: GameMap }).map = { ...w.map, gates: [{ ...at, r: 2, to: "wilds", at: { x: 52, z: 176, yaw: 0 }, label: "떠나기" }] };
    const press = () => (w.act(me.id, { kind: "interact" }), w.snapshot().events.filter((e) => e.kind === "travel" || e.kind === "gather"));
    expect(w.fight.prompt(me)?.does).toBe("gate");
    w.teleport(t.guest.playerId, at.x + 15, at.z);
    expect(press()).toMatchObject([{ kind: "gather", why: "far" }]);
    w.teleport(t.guest.playerId, at.x + 1, at.z);
    expect(press()).toMatchObject([{ kind: "travel", gate: 0 }]);
  });

  it("손님 없이 이으면 손님의 캐릭터는 나타나지 않는다", async () => {
    const t = await setup();
    t.run(20);
    const s = new HostSession(map, DEFAULT_HERO, tidySave(JSON.parse(JSON.stringify(t.s.save()!))));
    expect(s.world.party.all().length).toBe(1);
    // 그대로 다시 적어도 손님의 몫은 남아 있다
    expect(s.save()!.away!.length).toBe(1);
  });

  it("함께한 사람이 판을 이어받아 열고, 처음 연 사람은 손님으로 들어온다", async () => {
    const t = await setup();
    t.run(20);
    const own = t.own(), su = [...t.w.ents.values()].find((e) => e.who === "surina")!;
    t.w.talks.join(t.w.ents.get(t.s.playerId)!, su);
    t.w.fight.gain(own, 950);
    const s = tidySave(JSON.parse(JSON.stringify(t.s.save()!)))!;
    expect(turnTo(s, "stranger", "aren1")).toBeNull();
    const back = turnTo(s, "aren1", "aren1")!;
    expect(back.crew).toEqual(s.crew);
    const mine = tidySave(JSON.parse(JSON.stringify(turnTo(s, "mira1", "aren1")!)))!, b = new HostSession(map, MIRA, mine, "mira1");
    const me = b.world.ents.get(b.playerId)!;
    expect([me.hero!.name, me.level, me.seat]).toEqual(["미라", 3, ""]);
    expect(b.world.party.all().map((e) => e.who).filter(Boolean)).toEqual(["surina"]);
    expect([...b.world.party.away.keys()]).toEqual(["aren1"]);
    // 도로 넘겨받아도 그대로다
    const again = turnTo(b.save()!, "aren1", "")!;
    expect(again.crew.map((c) => c.hero?.name ?? c.who).sort()).toEqual(["surina", DEFAULT_HERO.name]);
    expect(again.away!.map((c) => c.key)).toEqual(["mira1"]);
  });

  it("판을 연 캐릭터와 같은 캐릭터로는 들어올 수 없다", async () => {
    const air = new Air(), s = new HostSession(map, MIRA, null, "mira1"), why: string[] = [];
    const host = new Host(s, "123456", [air.open]), g = new GuestSession(map, "mira1", MIRA, "123456", [air.open]);
    s.onSnapshot = (q) => host.push(q);
    g.onState = (_, w) => why.push(w);
    await Promise.resolve();
    await Promise.resolve();
    for (let i = 0; i < 20; i++) s.advance(DT + 1e-9), air.step(), g.advance(DT + 1e-9);
    expect(why).toEqual(["same"]);
  });

  it("각자 제 동료만 조종하고, 한 사람이 떠나면 그 동료는 남은 사람을 따른다", async () => {
    const t = await setup();
    t.run(20);
    const own = t.own(), me = t.w.ents.get(t.s.playerId)!, folk = (n: string) => [...t.w.ents.values()].find((e) => e.who === n)!, su = folk("surina"), vi = folk("vistra");
    t.w.talks.join(me, su);
    t.w.talks.join(own, vi);
    t.guest.sendAction({ kind: "control", to: su.id });
    t.run(5);
    expect(t.guest.playerId).toBe(own.id);
    t.guest.sendAction({ kind: "control" });
    t.run(12);
    expect(t.guest.playerId).toBe(vi.id);
    expect(own.bot!.leader).toBe(vi.id);
    expect(su.bot!.leader).toBe(me.id);
    t.guest.leave();
    t.run(5);
    expect(vi.bot!.leader).toBe(me.id);
    expect(t.w.ents.has(own.id)).toBe(false);
  });

  it("경험치는 나누지 않고, 따로 있던 사람도 똑같이 받는다", async () => {
    const t = await setup();
    t.run(20);
    const own = t.own(), me = t.w.ents.get(t.s.playerId)!, foe = [...t.w.ents.values()].find((e) => e.mind)!, g = foe.mind!.group;
    t.w.fight.engage(g, me, false);
    for (const e of g.foes) (e.hp = 0), (t.w.fight as unknown as { fell(e: unknown): void }).fell(e);
    t.run(10);
    expect(me.xp).toBeGreaterThan(0);
    expect(own.xp).toBe(me.xp);
  });

  it("쓰러진 상대를 일으킨다", async () => {
    const t = await setup();
    t.run(20);
    const own = t.own(), me = t.w.ents.get(t.s.playerId)!, g = [...t.w.ents.values()].find((e) => e.mind)!.mind!.group;
    // 싸우는 동안이라야 저절로 일어나지 않는다. 적은 멍하니 서 있게 둔다
    t.w.fight.engage(g, own, false);
    for (const e of g.foes) e.mind!.delay = 1e6;
    me.hp = 0;
    (t.w.fight as unknown as { fell(e: unknown): void }).fell(me);
    t.guest.sendInput({ mx: 0, mz: 0, run: false, ax: me.x, az: me.z });
    t.run(3);
    t.w.teleport(own.id, me.x + 0.6, me.z);
    t.guest.sendAction({ kind: "interact" });
    t.run(100);
    expect(events(t.sent).some((e) => e.kind === "raised" && e.by === own.id && e.to === me.id)).toBe(true);
  });

  it("손님이 누른 것은 0.2초 안에 제 화면에 나타난다", async () => {
    const t = await setup(0, 1);
    t.run(200);
    const late: number[] = [];
    for (let i = 0; i < 10; i++) {
      const was = t.seen.length;
      t.guest.sendAction({ kind: "jump" });
      let n = 0;
      while (n < 30 && !events(t.seen.slice(was)).some((e) => e.kind === "jump")) t.run(1), n++;
      late.push(n);
      t.run(40);
    }
    console.log(`누르고 보이기까지 ${late.join(", ")}틱`);
    expect(Math.max(...late)).toBeLessThanOrEqual(6);
  });

  it("보내는 양이 많지 않다", async () => {
    const t = await setup();
    t.run(20);
    t.w.teleport(t.s.playerId, 20, 25);
    t.air.bytes = [];
    t.run(600, () => (t.guest.sendInput({ mx: Math.sin(t.air.now / 9), mz: 0.2, run: true, attack: true, ax: 25, az: 25 }), t.s.sendInput({ mx: 0.3, mz: 0, run: false, attack: true, ax: 25, az: 25 })));
    const all = t.air.bytes, mean = all.reduce((a, b) => a + b, 0) / all.length;
    console.log(`글 하나 평균 ${Math.round(mean)}자, 가장 큰 것 ${Math.max(...all)}자`);
    expect(mean).toBeLessThan(3000);
  });
});

describe("셋, 넷이서", () => {
  const many = async (n: number) => {
    const t = await setup(), more = Array.from({ length: n - 2 }, (_, i) => new GuestSession(map, `more${i}`, { ...MIRA, name: `벗${i}` }, "123456", [t.air.open])), heard = more.map(() => [] as Snapshot[]);
    more.forEach((g, i) => (g.onSnapshot = (q) => heard[i].push(q)));
    await Promise.resolve();
    await Promise.resolve();
    return { ...t, more, heard, go: (n: number) => t.run(n, () => more.forEach((g) => g.advance(DT + 1e-9))) };
  };
  const pal = (t: { w: HostSession["world"] }, n: string) => [...t.w.ents.values()].find((e) => e.who === n);

  it("넷이 저마다 제 캐릭터로 걷고, 모두가 같은 장면을 본다", async () => {
    const t = await many(4);
    t.go(30);
    const crew = t.w.party.all();
    expect(crew.length).toBe(4);
    expect(new Set([t.s.playerId, t.guest.playerId, ...t.more.map((g) => g.playerId)]).size).toBe(4);
    const from = t.more.map((g) => t.w.ents.get(g.playerId)!).map((e) => ({ x: e.x, z: e.z }));
    t.more[0].sendInput({ mx: 1, mz: 0, run: false });
    t.go(20);
    const to = t.more.map((g) => t.w.ents.get(g.playerId)!);
    expect(to[0].x - from[0].x).toBeGreaterThan(0.6);
    expect(Math.abs(to[1].x - from[1].x)).toBeLessThan(0.2);
    for (const l of [t.seen, ...t.heard]) expect(l.at(-1)!.entities.map((e) => e.id)).toEqual(t.sent.at(-1)!.entities.map((e) => e.id));
  });

  it("자리가 넘치면 늦게 온 동료가 야영지로 비키고, 자리가 나면 돌아온다", async () => {
    const t = await setup(), me = t.w.ents.get(t.s.playerId)!;
    t.guest.leave();
    t.run(20);
    for (const n of ["surina", "vistra"]) t.w.talks.join(me, pal(t, n)!);
    const gear = JSON.stringify(pal(t, "vistra")!.gear);
    const [b, c] = ["벗1", "벗2"].map((n, i) => new GuestSession(map, `pal${i}`, { ...MIRA, name: n }, "123456", [t.air.open]));
    await Promise.resolve();
    await Promise.resolve();
    const go = (n: number) => t.run(n, () => (b.advance(DT + 1e-9), c.advance(DT + 1e-9)));
    go(60);
    const flags = t.w.party.flags;
    expect(t.w.party.all().length).toBe(4);
    expect(flags.has("vistra_camp") && flags.has("aside_vistra")).toBe(true);
    expect(flags.has("surina_camp")).toBe(false);
    expect(events(t.sent).some((e) => e.kind === "aside" && !e.back && e.who === "vistra")).toBe(true);
    // 잠깐 끊긴 것으로는 돌아오지 않는다
    c.leave();
    t.run(120, () => b.advance(DT + 1e-9));
    expect(t.w.party.all().length).toBe(3);
    t.run(600, () => b.advance(DT + 1e-9));
    expect(t.w.party.all().map((e) => e.who ?? e.hero!.name).sort()).toEqual([me.hero!.name, "벗1", "surina", "vistra"].sort());
    expect(flags.has("vistra_camp") || flags.has("aside_vistra")).toBe(false);
    expect(JSON.stringify(pal(t, "vistra")!.gear)).toBe(gear);
  });

  it("넷이 모이면 조종하던 동료도 비키고, 본 캐릭터로 돌아온다", async () => {
    const t = await setup(), me = t.w.ents.get(t.s.playerId)!, vi = pal(t, "vistra")!;
    t.run(10);
    t.w.talks.join(me, vi);
    t.w.act(me.id, { kind: "control", to: vi.id });
    const more = ["m1", "m2"].map((k) => new GuestSession(map, `${k}key`, { ...MIRA, name: k }, "123456", [t.air.open]));
    await Promise.resolve();
    await Promise.resolve();
    t.run(60, () => more.forEach((g) => g.advance(DT + 1e-9)));
    expect(t.w.party.all().map((e) => [e.who, !!e.bot])).toEqual([[null, false], [null, false], [null, false], [null, false]]);
    expect(t.s.playerId).toBe(me.id);
  });

  it("싸우는 동안에는 비키지 않고, 끝난 뒤에 조종하지 않는 동료부터 비킨다", async () => {
    const t = await setup(), me = t.w.ents.get(t.s.playerId)!;
    t.run(10);
    for (const n of ["surina", "vistra"]) t.w.talks.join(me, pal(t, n)!);
    t.w.act(me.id, { kind: "control", to: pal(t, "vistra")!.id });
    const g = [...t.w.ents.values()].find((e) => e.mind)!.mind!.group, c = new GuestSession(map, "late1", { ...MIRA, name: "늦깎이" }, "123456", [t.air.open]);
    t.w.fight.engage(g, pal(t, "vistra")!, false);
    for (const e of g.foes) e.mind!.delay = 1e6;
    await Promise.resolve();
    await Promise.resolve();
    const go = (n: number) => t.run(n, () => c.advance(DT + 1e-9));
    go(45);
    expect(t.w.party.all().length).toBe(5);
    for (const e of g.foes) (e.hp = 0), (t.w.fight as unknown as { fell(e: unknown): void }).fell(e);
    go(400);
    expect(t.w.party.all().length).toBe(4);
    expect(t.w.party.all().filter((e) => e.who).map((e) => [e.who, !!e.bot])).toEqual([["vistra", false]]);
  });

  it("셋째 사람부터 적이 더 버티고, 레벨과 경험치는 그대로다", async () => {
    const base = async (n: number) => {
      const t = await many(n);
      t.go(20);
      const g = [...t.w.ents.values()].find((e) => e.mind)!.mind!.group, was = g.foes.map((e) => [e.maxHp, e.level]);
      t.w.fight.engage(g, t.w.ents.get(t.s.playerId)!, false);
      return g.foes.map((e, i) => [e.maxHp / was[i][0], e.level - was[i][1]]);
    };
    for (const [k, lv] of await base(2)) expect([k, lv]).toEqual([1, 0]);
    for (const [k, lv] of await base(4)) expect(k).toBeGreaterThan(1.35), expect(lv).toBe(0);
  });

  it("다시 이어도 비킨 동료를 기억한다", async () => {
    const t = await setup(), me = t.w.ents.get(t.s.playerId)!;
    t.run(10);
    for (const n of ["surina", "vistra"]) t.w.talks.join(me, pal(t, n)!);
    const c = new GuestSession(map, "late1", { ...MIRA, name: "늦깎이" }, "123456", [t.air.open]);
    await Promise.resolve();
    await Promise.resolve();
    t.run(60, () => c.advance(DT + 1e-9));
    const save = tidySave(JSON.parse(JSON.stringify(t.s.save()!)))!, next = new HostSession(map, undefined, save);
    expect(next.world.party.all().length).toBe(2);
    for (let i = 0; i < 700; i++) next.advance(DT + 1e-9);
    expect(next.world.party.all().map((e) => e.who).filter(Boolean).sort()).toEqual(["surina", "vistra"]);
  });
});
