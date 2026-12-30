import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps";
import { HOUSES, within } from "../src/maps/phandalin-places";
import { recall } from "../src/sim/log";
import { houseAt, type NightSpot } from "../src/sim/map";
import { camped, moved, restore, saveOf, tidySave } from "../src/sim/save";
import { DEFAULT_HERO } from "../src/sim/hero";
import { World } from "../src/sim/world";
import { deedOf, PALS, VALUES, weigh } from "../src/story/deeds";
import { ASIDES } from "../src/story/chatter";
import { EAVES, FINDS, NAPS, WAKES } from "../src/story/night";
import { REMARKS } from "../src/story/quips";
import type { Npc } from "../src/story/types";
import { play as stage, reopen } from "./stage";

function play(map: Parameters<typeof stage>[0] = "phandalin", seed = 3) {
  const g = stage(map, {}, seed), { w, id, me, run } = g;
  const dusk = () => { w.party.flags.add("dark"), run(3); };
  const pick = (text: RegExp) => { const o = me.talk!.opts.findIndex((q) => text.test(q[1].text)); expect(o, String(text)).toBeGreaterThanOrEqual(0); w.act(id, { kind: "say", n: o }); };
  const listen = () => run(900, () => { const t = me.talk; if (t && !(t.opts.length && !t.roll && t.at === t.lines.length - 1)) w.act(id, { kind: "say", n: -1 }); return !t || (!!t.opts.length && !t.roll && t.at === t.lines.length - 1); });
  const house = (name: string) => HOUSES.findIndex((h) => h.id === name);
  const door = (name: string) => [...w.things.all.values()].find((t) => t.hinge && houseAt(w.map, t.x, t.z) === house(name))!;
  /** 문 밖에 서서 문을 가리킨다. */
  const knockAt = (name: string) => { const t = door(name); w.teleport(id, t.x, t.z + 1.1); g.hold({ ax: t.x, az: t.z }); run(3); return t; };
  /** 눈앞에서 그 사람을 가리키고 말을 건다. */
  const greet = (n: Npc) => { g.hold({}), g.face(n); const e = g.who(n); g.hold({ ax: e.x, az: e.z }), run(2), w.act(id, { kind: "interact" }); expect(me.talk, n).toBeTruthy(); };
  return { ...g, greet, dusk, pick, listen, house, door, knockAt };
}

describe("밤이 온다", () => {
  it("야영지에서 밤에 나서면 왔던 자리가 밤이고, 다시 자면 아침이다", () => {
    const g = play();
    g.w.teleport(g.id, 84, 86), g.run(5);
    const c = new World(mapOf("camp"), 1), cid = restore(c, tidySave(JSON.parse(JSON.stringify(camped(saveOf(g.w, g.id)))))!);
    const ev: string[] = [], run = (n: number) => { for (let i = 0; i < n; i++) c.step(), ev.push(...c.snapshot().events.map((e) => e.kind)); };
    run(5);
    expect(c.snapshot().party.night!.out).toBe(true);
    c.act(cid, { kind: "night" }), run(2);
    expect(ev).toContain("travel");
    expect(c.party.flags.has("dark")).toBe(true);
    expect(c.snapshot().party.night!.out).toBe(false);
    const n = new World(mapOf("phandalin"), 1);
    restore(n, tidySave(JSON.parse(JSON.stringify(camped(saveOf(c, cid)))))!);
    n.step();
    expect(n.snapshot().party.dark).toBe(true);
    expect(n.party.nights).toBe(0);
    expect([...n.ents.values()].find((e) => e.npc === "barsen")!.slumber).toBe(3);
    // 야영지로 돌아가 자면 날이 밝는다
    const b = new World(mapOf("camp"), 1), bid = restore(b, camped(saveOf(n, [...n.ents.values()].find((e) => !e.npc && !e.mind)!.id))!), bed = b.map.camp!.beds[0];
    for (const f of ["night_dream", "night_tally", "night_stakes", "night_firewatch"]) b.party.flags.add(f);
    b.teleport(bid, bed.x, bed.z + 0.7), b.step();
    b.act(bid, { kind: "table", auto: true }), b.act(bid, { kind: "interact" });
    for (let i = 0; i < 400 && !b.party.flags.has("slept"); i++) b.step();
    expect(b.party.flags.has("slept")).toBe(true);
    expect(b.party.flags.has("dark")).toBe(false);
  });
  it("여관에서는 해가 질 때까지 눈을 붙이고, 그대로 밤이 된다. 다시 묵으면 아침이다", () => {
    const g = play();
    g.w.party.purse.gold = 40;
    g.greet("hilde"), g.listen(), g.pick(/해가 지면 깨워/), g.run(400, () => g.w.night.shown && !g.w.camp.busy);
    expect(g.w.party.purse.gold).toBe(38);
    expect(g.w.night.shown).toBe(true);
    expect(g.who("barsen").slumber).toBe(3);
    expect(g.who("hilde").slumber).toBe(0);
    g.greet("hilde"), g.listen(), g.pick(/방 하나 주세요/), g.run(400, () => !g.w.night.shown && !g.w.camp.busy);
    expect(g.w.party.flags.has("dark")).toBe(false);
    expect(g.who("barsen").slumber).toBe(0);
    expect(g.door("shop").open).toBe(true);
    expect(g.w.party.nights).toBe(1);
  });
  it("먼 지역으로 걸으면 길에서 날이 밝고, 저택 지하와 야영지는 밤이 이어진다. 굴속에는 밤낮이 없다", () => {
    const g = play();
    g.dusk();
    const s = saveOf(g.w, g.id), gate = (to: string) => g.w.map.gates!.find((q) => q.to === to)!;
    expect(moved(s, gate("tor"))!.party.flags).toContain("daybreak");
    expect(moved(s, gate("tor"))!.party.flags).not.toContain("dark");
    const m = moved(s, gate("manor"))!;
    expect(m.party.flags).toContain("dark");
    const w = new World(mapOf("manor"), 1);
    restore(w, m), w.step();
    expect(w.snapshot().party.dark).toBe(false);
    const t = new World(mapOf("tor"), 1), ev: string[] = [];
    restore(t, moved(s, gate("tor"))!), t.step(), ev.push(...t.snapshot().events.map((e) => (e.kind === "tell" ? e.text : "")));
    expect(ev.join()).toContain("날이 밝았다");
    expect(t.party.flags.has("daybreak")).toBe(false);
  });
});

describe("자는 사람들", () => {
  it("침대에 누운 사람은 매트리스 위에 있고, 밤 자리는 모두 설 수 있는 데다", () => {
    const g = play(), spots = Object.entries(g.w.map.night!.folk) as [Npc, NightSpot[]][];
    g.dusk();
    for (const [who, list] of spots) for (const s of list) {
      if (s.x === undefined || s.how === "bed" || s.how === "floor") continue;
      for (const [x, z] of [[s.x, s.z!], ...(s.path ?? [])]) expect(g.w.clear(x, z!, g.w.floor(x, z!)), `${who} ${x},${z}`).toBe(true);
    }
    for (const e of g.w.ents.values()) if (e.slumber === 3) expect(e.y - g.w.floor(e.x, e.z), e.npc!).toBeCloseTo(0, 1);
    // 둘이 한 침대에 눕지 않는다
    const down = [...g.w.ents.values()].filter((e) => e.slumber > 1);
    for (const a of down) for (const b of down) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z), `${a.npc} ${b.npc}`).toBeGreaterThan(0.9);
  });
  it("자는 사람은 보지 못하고, 숨죽여 지나가면 깨지 않지만, 뛰면 깬다. 조용해지면 도로 눕는다", () => {
    const g = play(), b = () => g.who("barsen");
    g.dusk();
    g.die(...Array(50).fill(20));
    const e = b();
    g.w.party.flags.add("key_barsen");
    g.w.teleport(g.id, e.x - 1.4, e.z);
    expect(g.w.fight.senses.sees(e, g.me)).toBe(false);
    g.me.sneak = true, g.run(200);
    expect(e.slumber).toBe(3);
    g.me.sneak = false;
    g.w.traces.noise({ x: e.x + 1, y: e.y, z: e.z }, 5, g.id);
    expect(e.slumber).toBe(0);
    expect(g.w.clear(e.x, e.z, g.w.floor(e.x, e.z))).toBe(true);
    g.me.talk && g.w.talks.cut(g.me);
    g.w.teleport(g.id, 84, 90), g.run(900);
    expect(b().slumber).toBe(3);
  });
  it("깨우면 저마다의 첫마디를 하고, 설득하면 일어나 하려던 이야기로 이어진다", () => {
    const g = play();
    g.dusk();
    g.face("bekk");
    expect(g.w.fight.prompt(g.me)!.label).toBe("깨우기");
    g.w.act(g.id, { kind: "interact" });
    expect(g.me.talk!.scene).toBe("nightcall");
    expect(g.me.talk!.lines[0].text).toBe(WAKES.bekk);
    g.listen(), g.die(19), g.pick(/급한 일/), g.listen();
    expect(g.me.talk!.scene).toBe("bekk");
    expect(g.w.night.isUp(g.who("bekk"))).toBe(true);
    expect((recall("~bekk") as { text: string }).text).toBe(WAKES.bekk);
    expect((recall("#hilde") as { text: string }).text).toBe(FINDS.hilde);
  });
  it("도로 재운 사람을 또 깨우면 손사래를 친다", () => {
    const g = play();
    g.dusk(), g.face("bekk");
    g.w.act(g.id, { kind: "interact" }), g.listen(), g.pick(/도로 주무세요/), g.listen();
    expect(g.me.talk).toBe(null);
    // 남이 집 안에 있는 동안에는 눕지 않는다
    g.run(120);
    expect(g.who("bekk").slumber).toBe(0);
    g.w.teleport(g.id, 84, 90), g.run(200);
    expect(g.who("bekk").slumber).toBe(1);
    g.face("bekk"), g.w.act(g.id, { kind: "interact" });
    expect(g.me.talk!.beat).toBe("again");
  });
  it("맞은 사람은 더 자지 않는다", () => {
    const g = play();
    g.dusk();
    const e = g.who("grun");
    g.w.fight.provoke(e, g.me), g.run(3);
    expect(e.slumber).toBe(0);
  });
});

describe("잠긴 문", () => {
  it("밖에서는 잠겨 있고, 두드리면 주인이 나와 연다", () => {
    const g = play();
    g.dusk();
    const t = g.knockAt("shop");
    expect(t.open).toBe(false);
    expect(g.w.fight.prompt(g.me)!.label).toBe("잠긴 문");
    g.w.act(g.id, { kind: "interact" });
    expect(g.me.talk!.scene).toBe("doorstep");
    g.listen(), g.pick(/두드린다/), g.listen();
    g.run(700, () => !!g.me.talk);
    expect(t.open).toBe(true);
    expect(g.me.talk!.scene).toBe("nightcall");
    expect(g.w.bonds.pack().some((r) => r.includes("prowl:"))).toBe(false);
  });
  it("따면 소리 없이 열리고, 들어서면 곁의 동료가 저마다 다르게 여긴다", () => {
    const g = play();
    g.dusk();
    const t = g.knockAt("farm");
    g.w.act(g.id, { kind: "interact" }), g.listen(), g.die(...Array(200).fill(19)), g.pick(/빗장을 살살/), g.listen();
    expect(t.open).toBe(true);
    expect(g.who("mila").slumber).toBe(3);
    g.me.sneak = true, g.hold({}), g.w.teleport(g.id, t.x, t.z - 1.6), g.run(12);
    expect(g.w.bonds.pack().some((r) => r.startsWith("d|prowl:mila"))).toBe(true);
    const by = (s: number) => PALS.filter((q) => Math.sign(weigh(q, "prowl:mila")) === s);
    expect(by(1)).toEqual(["cora", "callista"]);
    expect(by(-1)).toEqual(["surina", "rowan", "gureum", "westra"]);
    for (const q of PALS) expect(REMARKS[q].prowl!.length, q).toBe(2);
    for (const q of PALS) expect(ASIDES[q].night.length, q).toBe(2);
    expect(VALUES.cora.likes).toContain("prowl");
  });
  it("어깨로 부수면 안의 사람이 깨고, 말을 걸어 온다. 을러 재우면 물러난다", () => {
    const g = play();
    g.dusk();
    const t = g.knockAt("shop");
    g.w.act(g.id, { kind: "interact" }), g.listen(), g.die(...Array(200).fill(19)), g.pick(/어깨로/), g.listen();
    expect(t.open).toBe(true);
    const b = g.who("barsen");
    expect(b.slumber).toBe(0);
    g.w.teleport(g.id, b.x - Math.sin(b.yaw) * 1.5, b.z - Math.cos(b.yaw) * 1.5), (b.yaw = Math.atan2(b.x - g.me.x, b.z - g.me.z)), g.run(60, () => !!g.me.talk);
    expect(g.me.talk!.scene).toBe("intruder");
    expect(g.me.talk!.lines[0].text).toBe(FINDS.barsen);
    g.listen(), g.pick(/도로 누워요/), g.listen();
    expect(g.w.bonds.pack().some((r) => r.startsWith("d|breakin:barsen"))).toBe(true);
    expect(g.w.fight.calm()).toBe(true);
  });
  it("고함이 나면 그 고장에 말이 돌고, 사과하고 나가면 돌지 않는다", () => {
    for (const [text, land] of [[/바로 나갈게요/, false], [/도로 누워요/, true]] as const) {
      const g = play();
      g.dusk(), g.w.party.flags.add("key_barsen");
      const b = g.who("barsen");
      g.w.night.wake(b, null), g.w.teleport(g.id, ...Object.values(within("shop", 0, 1)) as [number, number]), (b.yaw = Math.atan2(b.x - g.me.x, b.z - g.me.z)), g.run(80, () => { b.yaw = Math.atan2(b.x - g.me.x, b.z - g.me.z); return !!g.me.talk; });
      expect(g.me.talk?.scene).toBe("intruder");
      g.listen(), g.die(...Array(50).fill(2)), g.pick(text), g.listen(), g.run(5);
      const row = g.w.bonds.pack().find((r) => r.startsWith("d|breakin:barsen"))!;
      expect(row.includes("phandalin"), row).toBe(land);
    }
  });
  it("열쇠가 있으면 그냥 열리고, 안에서는 언제나 열린다. 여관과 성소는 잠그지 않는다", () => {
    const g = play();
    g.dusk();
    g.w.party.flags.add("key_barsen");
    const t = g.knockAt("shop");
    g.w.act(g.id, { kind: "interact" }), g.run(2);
    expect(g.me.talk).toBe(null);
    expect(t.open).toBe(true);
    const e = g.door("hall");
    expect(g.w.night.bolted(e, { x: e.x, z: e.z + 1 })).toBe(true);
    expect(g.w.night.bolted(e, { x: e.x, z: e.z - 1.2 })).toBe(false);
    for (const h of ["inn", "tavern", "shrine", "smith"]) { const d = g.door(h); if (d) expect(g.w.night.bolted(d, { x: d.x, z: d.z + 1 }), h).toBe(false); }
  });
});

describe("밤에만 있는 일", () => {
  it("거래소 뒤의 흥정을 끝까지 들으면 두 사람에게 할 말이 생긴다", () => {
    const g = play();
    g.dusk();
    g.me.sneak = true;
    g.w.teleport(g.id, 148.6, 71.4), g.run(2400, () => g.w.party.flags.has("deal_heard"));
    expect(g.w.party.flags.has("deal_heard")).toBe(true);
    expect(g.w.party.flags.has("mine_map_hint")).toBe(true);
    expect(g.log.filter((e) => e.kind === "bark").map((e) => (e as { text: string }).text)).toEqual(expect.arrayContaining(EAVES.deal.lines.map((l) => l[1])));
  });
  it("들키면 말을 멈춘다. 그날 밤에는 다시 하지 않는다", () => {
    const g = play();
    g.dusk();
    g.w.teleport(g.id, 148.6, 71.4), g.me.sneak = true, g.run(150);
    g.me.sneak = false, g.w.teleport(g.id, 142.8, 71.8), g.run(60);
    g.me.sneak = true, g.w.teleport(g.id, 148.6, 71.4), g.run(1500);
    expect(g.w.party.flags.has("deal_heard")).toBe(false);
  });
  it("붉은 망토 둘은 짐을 지고 동쪽 끝까지 갔다가 돌아온다", () => {
    const g = play();
    g.dusk();
    let far = 0;
    g.run(4200, () => { const o = g.who("oda"), s = g.who("sten"); far = Math.max(far, Math.min(o.x, s.x)); return far > 167; });
    expect(far).toBeGreaterThan(167);
    const o = g.who("oda"), s = g.who("sten");
    expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeLessThan(5);
    g.run(4200, () => g.who("oda").x < 100);
    expect(g.who("oda").x).toBeLessThan(100);
  }, 60000);
  it("난 할멈은 무덤가에 있고, 다그나는 밤에 다른 것을 두드린다", () => {
    const g = play();
    g.dusk();
    g.greet("nan");
    expect([g.me.talk!.scene, g.me.talk!.beat]).toEqual(["nan", "grave"]);
    g.w.talks.close(g.me);
    g.greet("dagna");
    expect([g.me.talk!.scene, g.me.talk!.beat]).toEqual(["dagna", "night"]);
    g.listen(), g.die(19), g.pick(/말편자/), g.listen();
    expect(g.w.party.flags.has("dagna_trust")).toBe(true);
  });
  it("지역의 이름과 조는 사람은 모두 진짜다", () => {
    for (const [id, list] of Object.entries(NAPS)) for (const who of list) expect(mapOf(id as "wilds").folk!.some((f) => f.who === who), `${id} ${who}`).toBe(true);
    for (const q of Object.values(EAVES)) expect(MAP_IDS as string[]).toContain(q.at);
    // 깨울 수 있는 사람은 모두 첫마디가 있다
    const dumb = ["clover", "cotton", "pebble", "talon", "mung"];
    for (const who of [...Object.values(NAPS).flat(), ...Object.entries(mapOf("phandalin").night!.folk).filter(([, l]) => l!.some((s) => s.how !== "up")).map(([k]) => k as Npc)]) if (!dumb.includes(who)) expect(WAKES[who], who).toBeTruthy();
    expect(deedOf("breakin:barsen")!.text).toContain("바르센");
  });
});

describe("밤의 적과 짐승", () => {
  it("한 무리에 하나만 깨어 있고, 소리를 들으면 모두 일어난다", () => {
    const g = play("wilds");
    g.dusk();
    const nod = [...g.w.ents.values()].filter((e) => e.nod);
    for (const q of g.w.fight.groups) if (q.foes.some((e) => e.nod)) expect(q.foes.filter((e) => e.hp > 0 && !e.nod).length).toBeGreaterThan(0);
    for (const e of nod) expect(e.kind).not.toMatch(/goblin|wolf/);
  });
  it("밤에도 같은 입력이면 같은 결과다. 저장했다가 열어도 밤이고, 딴 문은 열려 있다", () => {
    const a = play(), b = play();
    for (const g of [a, b]) g.dusk(), g.hold({ mx: 1 }), g.run(300);
    expect(JSON.stringify(a.w.snapshot())).toBe(JSON.stringify(b.w.snapshot()));
    a.hold({});
    a.w.party.flags.add("key_barsen"), a.knockAt("shop"), a.w.act(a.id, { kind: "interact" }), a.run(10);
    const r = reopen(a.w, a.id);
    r.w.step();
    const t = [...r.w.things.all.values()].find((q) => q.hinge && houseAt(r.w.map, q.x, q.z) === a.house("shop"))!, u = [...r.w.things.all.values()].find((q) => q.hinge && houseAt(r.w.map, q.x, q.z) === a.house("hall"))!;
    expect([t.open, u.open]).toEqual([true, false]);
    expect(r.w.night.bolted(t, { x: t.x, z: t.z + 1 })).toBe(false);
    expect([...r.w.ents.values()].find((e) => e.npc === "mila")!.slumber).toBe(3);
  });
});
