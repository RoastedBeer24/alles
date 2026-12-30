import { EAVES } from "../src/story/night";
import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps";
import { createAmbushSite } from "../src/maps/ambush-site";
import { Field } from "../src/sim/field";
import { instant, planAim } from "../src/sim/aim";
import { CLASSES, type ClassId, SKILLS, type SkillId } from "../src/sim/classes";
import { HEATH_FLAGS } from "../src/sim/heath";
import { MINE_FLAGS } from "../src/sim/mine";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { CLASS_SKILLS, LEVEL_XP, skillBonus } from "../src/sim/items";
import type { GameMap } from "../src/sim/map";
import { recall } from "../src/sim/log";
import { HOIST, liftOf, ROUND_TICKS, TALK } from "../src/sim/rules";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";
import { SCENES } from "../src/story";
import { NIGHTS } from "../src/story/camp";
import { BARKS, PEOPLE } from "../src/story/cast";
import { TELLS } from "../src/story/tells";
import type { Beat, Npc, Scene } from "../src/story/types";

type Foe = { kind: Kind; x: number; z: number; yaw: number; group: number };
const foe = (x: number, z: number, kind: Kind = "goblin", group = 0, yaw = 0): Foe => ({ kind, x, z, yaw, group });
function field(foes: Foe[] = [], folk: GameMap["folk"] = [], ledge = 0): GameMap {
  const w = 30, h = 30, zero = Field.constant(w, h, 0);
  return {
    id: "test",
    name: "시험", w, h, base: zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null,
    cliffs: ledge ? [{ f: Field.from(w, h, (_x, z) => z - 9), bench: Field.constant(w, h, ledge), rise: Field.constant(w, h, ledge), reach: 60, box: { x0: -1, z0: -1, x1: w + 1, z1: h + 1 } }] : [],
    props: [], spawn: { x: 12, z: 12 }, ambient: [], foes, folk, paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const hero = (cls: ClassId, abil: Partial<Hero["abil"]> = {}): Hero => {
  const c = CLASSES[cls], a = { ...c.base };
  a[c.boost[0]] += 2;
  a[c.boost[1]] += 1;
  return { ...DEFAULT_HERO, cls, race: "human", abil: { ...a, ...abil } };
};
function play(map: GameMap, h?: Hero, seed = 1) {
  const w = new World(map, seed), log: SimEvent[] = [], g = { id: w.addPlayer(h) };
  let input: Partial<InputCmd> = {};
  const run = (n: number, until?: () => boolean) => {
    for (let i = 0; i < n && !until?.(); i++) {
      w.setInput(g.id, { mx: 0, mz: 0, run: false, ...input });
      w.step();
      const s = w.snapshot();
      log.push(...s.events);
      for (const e of s.events) if (e.kind === "control" && e.by === g.id) g.id = e.to;
    }
  };
  return {
    w, g, log, run, me: () => w.ents.get(g.id)!, foes: () => [...w.ents.values()].filter((e) => e.mind), who: (n: Npc) => [...w.ents.values()].find((e) => e.who === n)!,
    hold: (i: Partial<InputCmd>) => (input = i),
    act: (a: Parameters<World["act"]>[1]) => (w.setInput(g.id, { mx: 0, mz: 0, run: false, ...input }), w.act(g.id, a)),
    of: <K extends SimEvent["kind"]>(k: K) => log.filter((e): e is Extract<SimEvent, { kind: K }> => e.kind === k),
    state: () => {
      const s = w.snapshot();
      log.push(...s.events);
      return s.entities.find((e) => e.id === g.id)!;
    },
    recruit(n: Npc) {
      const e = [...w.ents.values()].find((q) => q.who === n)!;
      e.hp = e.maxHp;
      w.talks.join(w.ents.get(g.id)!, e);
      return e;
    },
  };
}
const folk = (who: Npc, x: number, z: number, hurt = false) => ({ who, x, z, yaw: 0, hurt });
/** 대화가 끝날 때까지 넘기고 고른다. pick이 없으면 마지막 선택지. */
function chat(g: ReturnType<typeof play>, pick: (texts: string[]) => number = (t) => t.length - 1, max = 200) {
  for (let i = 0; i < max && g.me().talk; i++) {
    const t = g.state().talk!;
    if (t.roll) g.run(TALK.roll + 1), g.act({ kind: "say", n: -1 });
    else g.act({ kind: "say", n: t.opts.length ? pick(t.opts.map((o) => o.text)) : -1 });
  }
}

describe("대본", () => {
  for (const [id, raw] of Object.entries(SCENES)) {
    const s: Scene = raw;
    it(`${id}: 모든 마디가 이어지고, 빠짐없이 닿는다`, () => {
      const seen = new Set<string>(), queue = s.start.map((q) => q.to);
      while (queue.length) {
        const k = queue.pop()!;
        if (seen.has(k)) continue;
        seen.add(k);
        const b: Beat | undefined = s.beats[k];
        expect(b, `${id}.${k}`).toBeDefined();
        if (b.to) queue.push(b.to);
        for (const o of b.opts ?? []) for (const t of [o.to, o.check?.ok, o.check?.no]) if (t) queue.push(t);
      }
      expect(Object.keys(s.beats).filter((k) => !seen.has(k))).toEqual([]);
      // 사람은 언제 말을 걸어도 할 말이 있다. 물건은 다 살피면 더 살필 것이 없을 수 있다
      if (Object.hasOwn(PEOPLE, id)) expect(s.start.at(-1)!.if).toBeUndefined();
    });
    it(`${id}: 조건 없이 나갈 수 있는 선택지가 언제나 남는다`, () => {
      for (const [k, b] of Object.entries(s.beats) as [string, Beat][]) {
        if (b.opts) expect(b.opts.some((o) => !o.if && !o.once && !o.check) || b.opts.every((o) => !o.if && o.check), `${id}.${k}`).toBe(true);
        expect(b.lines.length, `${id}.${k}`).toBeGreaterThan(0);
      }
    });
  }
  it("조건에 쓰는 일은 모두 어딘가에서 일어난다", () => {
    const text = JSON.stringify(SCENES), made = new Set([...(text + JSON.stringify(TELLS)).matchAll(/"(?:do|win)":\[(.*?)\]/g)].flatMap((m) => [...m[1].matchAll(/"flag":"(\w+)"/g)].map((q) => q[1])));
    // 규칙이 세우는 것: 싸움의 끝, 있는 곳, 야영지에 남거나 떠나거나 죽은 사람
    for (const f of ["won", "won_boss", "camp", "late", "dark", ...Object.values(EAVES).flatMap((q) => [q.flag, ...(q.also ?? [])]), ...HEATH_FLAGS, ...MINE_FLAGS, ...MAP_IDS.flatMap((id) => mapOf(id).mark ?? [])]) made.add(f);
    for (const id of MAP_IDS) for (const f of mapOf(id).foes ?? []) if (f.band) made.add(`beat_${f.band}`);
    for (const id of MAP_IDS) for (const q of [mapOf(id).works?.drum, mapOf(id).works?.nap]) if (q) made.add(q.flag);
    for (const id of MAP_IDS) for (const f of mapOf(id).works?.feud?.over ?? []) made.add(f);
    for (const id of MAP_IDS) if (mapOf(id).works?.rout) made.add(mapOf(id).works!.rout!.flag);
    for (const id of MAP_IDS) for (const q of [mapOf(id).works?.sag?.flag, mapOf(id).works?.stampede?.flag, mapOf(id).works?.flood?.wet, ...(mapOf(id).works?.rout?.also ?? [])]) if (q) made.add(q);
    for (const p of Object.values(PEOPLE)) if (p.band) made.add(`beat_${p.band}`);
    for (const who of Object.keys(PEOPLE)) for (const k of ["camp", "gone", "dead", "foe", "left", "spared"]) made.add(`${who}_${k}`);
    // 주머니에서 빼낸 열쇠 (theft.ts)
    for (const who of Object.keys(PEOPLE)) made.add(`key_${who}`);
    for (const q of NIGHTS) made.add(`night_${q.scene}`);
    const used = [...(text + JSON.stringify(TELLS)).matchAll(/"if":(\{.*?\})/g)].flatMap((m) => [...m[1].matchAll(/"(?:flag|not)":(\[.*?\]|"\w+")/g)].flatMap((q) => [JSON.parse(q[1])].flat() as string[]));
    expect(used.length).toBeGreaterThan(100);
    expect(used.filter((f) => !made.has(f))).toEqual([]);
  });
});

describe("대화", () => {
  it("곁에서 상호작용하면 말을 걸고, 대화하는 동안에는 걷지 않는다", () => {
    const g = play(field([], [folk("surina", 13, 12)]));
    g.run(2);
    expect(g.state().near?.does).toBe("talk");
    g.act({ kind: "interact" });
    g.hold({ mx: 1 });
    const x = g.me().x;
    g.run(20);
    expect(g.state().talk?.who).toBe("surina");
    expect(g.me().x).toBeCloseTo(x);
    g.act({ kind: "leave" });
    g.run(20);
    expect(g.me().x).toBeGreaterThan(x + 0.3);
  });
  it("판정은 주사위에 기술 보너스를 더해 난이도와 견준다", () => {
    for (let seed = 1; seed < 12; seed++) {
      const g = play(field([], [folk("surina", 13, 12)]), undefined, seed);
      g.run(2);
      g.act({ kind: "interact" });
      while (!g.state().talk!.opts.length) g.act({ kind: "say", n: -1 });
      g.act({ kind: "say", n: 0 });
      const r = g.state().talk!.roll!;
      expect(r.skill).toBe("의학");
      expect(r.bonus).toBe(skillBonus(g.me().hero!, "의학"));
      // 의학에 서툴러 난이도는 보이지 않는다
      expect(r.dc).toBe(0);
      expect(r.ok).toBe(r.die === 20 || (r.die !== 1 && r.die + r.bonus >= 10));
      // 주사위가 멈추기 전에는 넘어가지 않는다
      g.act({ kind: "say", n: -1 });
      expect(g.state().talk!.roll).not.toBeNull();
      g.run(TALK.roll);
      g.act({ kind: "say", n: -1 });
      expect(g.state().talk!.beat).toBe(r.ok ? "tended" : "clumsy");
    }
  });
  it("한 번 굴린 판정은 다시 나오지 않는다", () => {
    const g = play(field([], [folk("vistra", 13, 12)]));
    g.run(2);
    g.act({ kind: "interact" });
    chat(g, (t) => { const i = t.findIndex((s) => s.startsWith("같이 갑시다") || s.startsWith("그냥 지켜본다")); return i >= 0 ? i : t.length - 1; });
    expect([...g.w.party.done].some((k) => k.startsWith("vistra.toss"))).toBe(true);
  });
  it("합류하면 일행이 되고 레벨을 따라잡는다", () => {
    const g = play(field([], [folk("surina", 13, 12)]));
    g.w.fight.gain(g.me(), LEVEL_XP[2]);
    g.run(2);
    g.act({ kind: "interact" });
    chat(g, (t) => { const i = t.indexOf("함께 갑시다."); return i >= 0 ? i : t.length - 2 >= 0 ? t.length - 2 : 0; });
    const s = g.who("surina");
    expect(s.npc).toBeNull();
    expect(s.bot?.leader).toBe(g.g.id);
    expect(s.level).toBe(g.me().level);
    expect(g.w.party.flags.has("surina_in")).toBe(true);
  });
  it("비스트라가 곁에 있으면 실패한 판정을 휴식마다 한 번 다시 굴린다", () => {
    let tried = 0;
    for (let seed = 1; seed < 40 && tried < 3; seed++) {
      const g = play(field([], [folk("surina", 13, 12), folk("vistra", 11, 12)]), undefined, seed);
      g.recruit("vistra");
      g.w.talks.open(g.me(), "surina", g.who("surina"));
      while (!g.state().talk!.opts.length) g.act({ kind: "say", n: -1 });
      g.act({ kind: "say", n: 0 });
      if (g.state().talk!.roll!.ok) continue;
      tried++;
      expect(g.state().talk!.roll!.luck).toBe(true);
      g.run(TALK.roll);
      g.act({ kind: "say", n: 0 });
      expect(g.state().talk!.roll!.luck).toBe(false);
      expect(g.of("check").length).toBe(2);
      expect(g.w.party.luck).toBe(false);
    }
    expect(tried).toBe(3);
  });
  it("난이도와 싸움이 날 것은 알맞은 능력이 있어야 보인다", () => {
    const look = (abil: Partial<Record<"wis" | "cha", number>>) => {
      const g = play(field([], [folk("nib", 13, 12, true)]), { ...DEFAULT_HERO, back: "folk", cls: "wizard", abil: { ...DEFAULT_HERO.abil, wis: 10, cha: 10, ...abil } });
      g.w.talks.open(g.me(), "nib", g.who("nib"));
      while (!g.state().talk!.opts.length) g.act({ kind: "say", n: -1 });
      const o = g.state().talk!.opts, by = (s: string) => o.find((q) => q.text.startsWith(s))!;
      return { insight: skillBonus(g.me().hero!, "통찰"), threat: by("말하지 않으면"), kill: by("여기서 끝내"), leave: by("내버려") };
    };
    const dull = look({ wis: 8 }), keen = look({ wis: 14, cha: 14 });
    expect(dull.insight).toBeLessThan(TALK.sense);
    expect([dull.threat.dc, dull.threat.fight, dull.kill.fight]).toEqual([0, "", ""]);
    expect(keen.insight).toBeGreaterThanOrEqual(TALK.sense);
    expect([keen.threat.dc, keen.threat.fight, keen.kill.fight]).toEqual([11, "fail", "sure"]);
    // 대화가 끝나는 것은 누구에게나 보인다
    for (const q of [dull, keen]) expect([q.leave.ends, q.threat.ends, q.kill.ends]).toEqual([true, false, true]);
  });
  it("이미 물어본 것은 흐려진 채 남고, 다시 물어도 결과를 또 치르지 않는다", () => {
    const g = play(field([], [folk("vistra", 13, 12), folk("nib", 11, 12, true)]), { ...DEFAULT_HERO, back: "urchin" }), list = () => g.state().talk!.opts;
    const ask = (s: string) => { while (!list().length) g.act({ kind: "say", n: -1 }); g.act({ kind: "say", n: list().findIndex((o) => o.text.startsWith(s)) }); while (g.me().talk && !list().length) g.act({ kind: "say", n: -1 }); };
    g.w.talks.open(g.me(), "nib", g.who("nib"));
    ask("나도 버림받은");
    const xp = g.me().xp;
    expect(xp).toBeGreaterThan(0);
    ask("누가 시킨");
    g.act({ kind: "leave" });
    // 이미 말문을 튼 사람은 다시 겁주거나 달랠 것 없이 하던 이야기로 돌아간다
    g.w.talks.open(g.me(), "nib", g.who("nib"));
    while (!list().length) g.act({ kind: "say", n: -1 });
    expect(g.state().talk!.beat).toBe("talk");
    expect(list().find((o) => o.text.startsWith("누가 시킨"))!.old).toBe(true);
    ask("누가 시킨");
    expect(g.me().xp).toBe(xp);
  });
  it("판정을 지켜본 동료가 성패에 따라 한마디 한다", () => {
    const seen = new Set<boolean>();
    for (let seed = 1; seed < 30 && seen.size < 2; seed++) {
      const g = play(field([], [folk("surina", 13, 12), folk("vistra", 11, 12)]), undefined, seed);
      g.recruit("vistra");
      g.w.talks.open(g.me(), "surina", g.who("surina"));
      while (!g.state().talk!.opts.length) g.act({ kind: "say", n: -1 });
      g.act({ kind: "say", n: 0 });
      const r = g.state().talk!.roll!, quip = (SCENES.surina.beats.meet as Beat).opts![0].check!.react!.vistra![r.ok ? 0 : 1];
      seen.add(r.ok);
      expect(r.react).toEqual({ by: "vistra", text: quip[0], mood: quip[1] });
      g.run(TALK.roll);
      g.act({ kind: "say", n: -1 });
      const said = g.w.party.log.map((q) => recall(q.say)!);
      expect(said).not.toContain(null);
      expect(said.slice(-4).map((q) => q.kind)).toEqual(["pick", "roll", "line", "line"]);
      expect(said.at(-2)).toMatchObject({ by: "vistra", text: quip[0] });
    }
    expect(seen.size).toBe(2);
  });
  it("길에서 하는 모든 판정에 그 자리에 있을 수 있는 동료의 반응이 있다", () => {
    const all = Object.entries(SCENES).filter(([id]) => !["word", "caught", "captive", "parley", "doorstep", "nightcall", "intruder"].includes(id) && !NIGHTS.some((n) => n.scene === id)).flatMap(([id, s]) => Object.values(s.beats as Record<string, Beat>).flatMap((b) => (b.opts ?? []).filter((o) => o.check).map((o) => ({ id, who: Object.keys(o.check!.react ?? {}) }))));
    expect(all.length).toBeGreaterThan(40);
    for (const { id, who } of all) {
      expect(who.length > 0, id).toBe(id !== "wake");
      expect(who).not.toContain(id);
      for (const w of who) expect(Object.hasOwn(BARKS, w), w).toBe(true);
    }
  });
  it("싸움이 나면 대화가 끊긴다", () => {
    const g = play(field([foe(16, 12, "goblin", 0, Math.PI / 2)], [folk("surina", 12, 13)]));
    g.w.talks.open(g.me(), "surina", g.who("surina"));
    g.run(200, () => !g.me().talk);
    expect(g.me().talk).toBeNull();
    expect(g.of("cutoff").length).toBe(1);
  });
  it("니브를 위협하다 실패하면 무리와 함께 덤빈다", () => {
    for (let seed = 1; seed < 30; seed++) {
      const g = play(field([foe(24, 12, "goblin", 0, 0)], [folk("nib", 13, 12, true)]), undefined, seed), nib = g.who("nib");
      g.run(2);
      g.act({ kind: "interact" });
      while (!g.state().talk!.opts.length) g.act({ kind: "say", n: -1 });
      g.act({ kind: "say", n: 0 });
      if (g.state().talk!.roll!.ok) continue;
      chat(g);
      expect(nib.mind).toBeTruthy();
      expect(g.me().talk).toBeNull();
      g.run(5);
      expect(g.me().mode).toBe("combat");
      expect(nib.mind!.group.foes.length).toBe(2);
      return;
    }
    throw new Error("실패한 판정이 나오지 않았다");
  });
  it("말을 걸 수 있는 인물은 어느 공격에도 맞지 않는다", () => {
    const g = play(field([foe(12, 10)], [folk("surina", 12, 11)])), s = g.who("surina"), hp = s.hp;
    g.me().maxHp = g.me().hp = 500;
    g.w.fight.explode(12, 11.3, g.g.id);
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(300);
    expect(g.of("swing").length).toBeGreaterThan(0);
    expect(s.hp).toBe(hp);
  });
  it("모든 클래스가 사회 기술 하나 이상에 밝다", () => {
    for (const [c, l] of Object.entries(CLASS_SKILLS)) expect(l.length, c).toBeGreaterThan(0);
  });
});

describe("동료", () => {
  const site = (foes: Foe[] = []) => field(foes, [folk("surina", 13, 13), folk("vistra", 11, 13)]);
  it("따라 걷고, 멈추면 곁에 선다", () => {
    const g = play(site()), s = g.recruit("surina"), v = g.recruit("vistra");
    g.hold({ mx: 1, run: true });
    g.run(90);
    g.hold({});
    g.run(90);
    for (const e of [s, v]) {
      expect(Math.hypot(e.x - g.me().x, e.z - g.me().z)).toBeLessThan(3.6);
      expect(e.speed).toBeLessThan(0.1);
    }
  });
  it("기다리라고 하면 그 자리에 남는다", () => {
    const g = play(site()), s = g.recruit("surina");
    g.act({ kind: "command", order: "hold" });
    const { x, z } = s;
    g.hold({ mx: 1, run: true });
    g.run(100);
    expect(Math.hypot(s.x - x, s.z - z)).toBeLessThan(0.8);
  });
  it("스스로 싸워 이기고, 경험치를 똑같이 받는다", () => {
    let won = 0;
    for (let seed = 1; seed <= 6; seed++) {
      const g = play(site([foe(17, 13, "goblin"), foe(17.5, 11, "goblin")]), undefined, seed), s = g.recruit("surina"), v = g.recruit("vistra");
      g.run(1800, () => g.foes().every((e) => e.hp <= 0 || g.w.mercy.captive(e)) && g.me().mode === "adventure");
      if (g.foes().some((e) => e.hp > 0 && !g.w.mercy.captive(e))) continue;
      won++;
      // 동료는 제 레벨(2)로 들어와, 플레이어가 따라올 때까지 기다린다
      expect(g.me().xp).toBe(100);
      expect([s.xp, v.xp]).toEqual([300, 300]);
      g.w.fight.award(250);
      expect([g.me().xp, s.xp, v.xp]).toEqual([350, 350, 350]);
    }
    expect(won).toBeGreaterThanOrEqual(5);
  });
  it("가리킨 적부터 노린다", () => {
    const g = play(site([foe(17, 13), foe(16, 9)]));
    const s = g.recruit("surina"), far = g.foes()[1];
    g.run(300, () => g.me().mode === "combat" && far.seenBy.includes(g.g.id));
    for (const f of g.foes()) f.hp = f.maxHp = 500;
    g.hold({ ax: far.x, az: far.z });
    g.act({ kind: "command", order: "focus" });
    g.hold({});
    expect(g.w.party.mark).toBe(far.id);
    g.run(400);
    const hits = g.of("hit").filter((h) => h.by === s.id);
    expect(hits.length).toBeGreaterThan(1);
    expect(hits.slice(-2).every((h) => h.to === far.id)).toBe(true);
  });
  it("쓰러진 일행을 일으킨다", () => {
    const g = play(site()), s = g.recruit("surina");
    g.run(5);
    const me = g.me();
    me.hp = 0;
    me.saves = [0, 0];
    // 싸움이 끝난 뒤의 저절로 일어나기보다 먼저 손을 쓰는지 보려고, 적을 멀리 둔다
    s.hp = s.maxHp;
    g.run(120, () => me.hp > 0);
    expect(me.hp).toBeGreaterThan(0);
    expect(g.of("raised").length).toBe(1);
  });
  it("조종을 바꾸면 앞의 캐릭터가 동료가 된다", () => {
    const g = play(site()), s = g.recruit("surina"), v = g.recruit("vistra"), first = g.g.id;
    g.act({ kind: "control", to: s.id });
    g.run(2);
    expect(g.g.id).toBe(s.id);
    expect(s.bot).toBeNull();
    expect(g.w.ents.get(first)!.bot?.leader).toBe(s.id);
    expect(v.bot?.leader).toBe(s.id);
    g.hold({ mx: 1, run: true });
    g.run(60);
    expect(s.x).toBeGreaterThan(15);
    g.act({ kind: "control" });
    g.run(2);
    expect(g.g.id).not.toBe(s.id);
  });
  it("쓰러졌을 때도 다른 사람으로 바꿀 수 있다", () => {
    const g = play(site()), s = g.recruit("surina");
    g.me().hp = 0;
    g.act({ kind: "control" });
    g.run(2);
    expect(g.g.id).toBe(s.id);
  });
  it("금화와 물약, 장비를 함께 쓴다", () => {
    const g = play(site()), s = g.recruit("surina"), had = g.me().gold;
    s.gold += 7;
    expect(g.me().gold).toBe(had + 7);
    g.me().bag = [...g.me().bag, "greatsword"];
    expect(s.bag).toContain("greatsword");
    g.act({ kind: "equip", item: "greatsword", who: s.id });
    expect(s.gear!.weapon).toBe("greatsword");
    expect(g.me().bag).not.toContain("greatsword");
  });
  it("오폭을 끄면 폭발이 일행을 비켜 간다", () => {
    for (const on of [true, false]) {
      const g = play(site()), s = g.recruit("surina");
      s.maxHp = s.hp = 200;
      g.me().maxHp = g.me().hp = 200;
      g.act({ kind: "friendly", on });
      g.w.fight.explode(s.x, s.z, g.g.id);
      expect(s.hp < 200).toBe(on);
    }
  });
  it("모두 쓰러지면 되돌리고, 동료는 남는다", () => {
    const g = play(site([foe(17, 13)])), s = g.recruit("surina");
    g.run(300, () => g.me().mode === "combat");
    g.act({ kind: "reset" });
    g.state();
    expect(g.of("reset").length).toBe(0);
    for (const e of [g.me(), s]) (e.hp = 0), (e.saves = [0, 3]);
    g.run(2);
    g.act({ kind: "reset" });
    g.run(2);
    expect(g.me().hp).toBe(g.me().maxHp);
    expect(s.hp).toBe(s.maxHp);
    expect(s.bot).toBeTruthy();
    expect([...g.w.ents.values()].filter((e) => e.who === "surina").length).toBe(1);
  });
  it("열두 클래스 모두 동료의 머리로 탈 없이 싸운다", () => {
    for (const c of Object.keys(CLASSES) as ClassId[]) {
      const g = play(site([foe(17, 13), foe(18, 12, "archer"), foe(17, 11, "wolf")]), hero(c), 3), s = g.recruit("surina");
      g.w.fight.gain(g.me(), LEVEL_XP[2]);
      g.act({ kind: "control", to: s.id });
      g.run(500);
      const by = g.log.filter((e) => "by" in e && e.by !== s.id && !g.foes().some((f) => f.id === e.by) && ["swing", "art", "shot"].includes(e.kind));
      expect(by.length, c).toBeGreaterThan(0);
      for (const e of g.w.ents.values()) expect(Number.isFinite(e.x + e.z + e.hp + e.y), c).toBe(true);
    }
  });
  it("같은 입력이면 동료가 있어도 같은 결과가 나온다", () => {
    const once = () => {
      const g = play(createAmbushSite(), undefined, 5);
      g.recruit("surina");
      g.recruit("vistra");
      g.hold({ mx: -1, mz: 0.6, run: true });
      g.run(400);
      return JSON.stringify(g.w.snapshot().entities);
    };
    expect(once()).toBe(once());
  });
});

describe("몸 들기", () => {
  const strong = hero("barbarian", { str: 18 }), weak = hero("wizard", { str: 8 });
  /** 적 하나를 곁에 쓰러뜨려 둔다. */
  const corpse = (h: Hero, kind: Kind = "goblin") => {
    const g = play(field([foe(13, 12, kind)]), h), t = g.foes()[0];
    g.w.fight.harm(g.me(), t, 99, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 1, dz: 0, push: 0 });
    g.run(90);
    t.spoils = null;
    g.w.teleport(g.g.id, t.x - 0.9, t.z);
    g.run(1);
    return { g, t };
  };
  it("근력이 클수록 무거운 것을 든다", () => {
    expect(liftOf(8)).toBeGreaterThan(50);
    expect(liftOf(8)).toBeLessThan(85);
    expect(liftOf(16)).toBeGreaterThan(185);
    expect(liftOf(14)).toBeLessThan(185);
  });
  it("시신을 들어 던지면 멀리 떨어진다", () => {
    const { g, t } = corpse(strong), x = t.x;
    g.hold({ ax: t.x, az: t.z });
    g.act({ kind: "grab" });
    expect(t.lifted).toBe(g.g.id);
    g.run(10);
    expect(t.y).toBeGreaterThan(0.8);
    expect(g.state().hold).toBe("body");
    g.hold({ ax: 22, az: 12, attack: true });
    g.run(1);
    g.hold({ ax: 22, az: 12 });
    g.run(90);
    expect(t.lifted).toBe(0);
    expect(t.x).toBeGreaterThan(x + 2.5);
    expect(t.y).toBeCloseTo(0, 1);
  });
  it("힘이 모자라면 들지 못하고 까닭을 알린다", () => {
    const { g, t } = corpse(weak, "boss");
    g.hold({ ax: t.x, az: t.z });
    g.run(1);
    expect(g.state().near).toMatchObject({ does: "hoist" });
    expect(g.state().near!.need).toBeGreaterThan(8);
    g.act({ kind: "grab" });
    g.run(1);
    expect(t.lifted).toBe(0);
    expect(g.of("refuse").at(-1)!.why).toBe("heavy");
  });
  it("산 적은 힘겨루기에서 이겨야 들리고, 들리면 공격하지 못한다", () => {
    let up = 0, no = 0;
    for (let seed = 1; seed < 30; seed++) {
      const g = play(field([foe(13, 12, "goblin", 0, Math.PI / 2)]), strong, seed), t = g.foes()[0];
      t.maxHp = t.hp = 100;
      g.me().maxHp = g.me().hp = 100;
      g.run(60, () => g.me().mode === "combat");
      g.run(30);
      g.me().bonus = 0;
      if (Math.hypot(t.x - g.me().x, t.z - g.me().z) > HOIST.reach || t.fly > 0) continue;
      g.hold({ ax: t.x, az: t.z });
      g.act({ kind: "grab" });
      g.state();
      const w = g.of("wrest").at(-1);
      if (!w) continue;
      expect(!!t.lifted).toBe(w.ok);
      expect(g.me().bonus).toBe(ROUND_TICKS);
      if (!w.ok) { no++; continue; }
      up++;
      const hp = g.me().hp;
      g.run(HOIST.every - 5);
      expect(g.me().hp).toBe(hp);
    }
    expect(up).toBeGreaterThan(0);
    expect(no).toBeGreaterThan(0);
  });
  it("던진 적은 맞은 적과 함께 다친다", () => {
    const g = play(field([foe(13, 12), foe(16, 12)]), strong), [a, b] = g.foes();
    for (const e of [a, b]) e.maxHp = e.hp = 200;
    g.w.things.hoist(g.me(), a);
    b.x = 15.5;
    b.z = 12;
    b.stunned = true;
    g.w.things.toss(g.me(), 15.5, 12);
    g.run(40, () => !a.lifted);
    expect(a.lifted).toBe(0);
    expect(a.hp).toBeLessThan(200);
    expect(b.hp).toBeLessThan(200);
  });
  it("든 사람이 쓰러지면 풀려난다", () => {
    const g = play(field([foe(13, 12)]), strong), a = g.foes()[0];
    g.w.things.hoist(g.me(), a);
    g.run(3);
    g.w.fight.harm(null, g.me(), 999, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 1, dz: 0, push: 0 });
    g.run(3);
    expect(a.lifted).toBe(0);
    g.run(30);
    expect(a.y).toBeCloseTo(0, 1);
  });
});

describe("기술 겨누기", () => {
  const at = (cls: ClassId, foes: Foe[]) => {
    const p = play(field(foes), hero(cls));
    p.run(3);
    for (const e of p.foes()) e.seenBy = [p.g.id];
    const s = p.w.snapshot();
    return { p, me: s.entities.find((e) => e.id === p.g.id)!, all: s.entities };
  };
  it("모든 기술이 겨눌 모양이나 상대를 갖거나, 누르는 즉시 나간다", () => {
    const { me, all } = at("wizard", [foe(12, 9)]);
    for (const id of Object.keys(SKILLS) as SkillId[]) {
      if (instant(id)) continue;
      const plan = planAim(me, id, 12, 9, { x: 0, z: 0 }, all, true);
      expect(plan.shapes.length, id).toBeGreaterThan(0);
      for (const s of plan.shapes) expect(Number.isFinite(s.x + s.z + s.r + s.yaw), id).toBe(true);
    }
  });
  it("빗나가지 않는 화살은 표시한 상대에게만 맞는다", () => {
    const { p, me, all } = at("wizard", [foe(12, 7), foe(15, 8), foe(7, 20)]);
    const plan = planAim(me, "missile", 12, 7, { x: 0, z: 0 }, all, true);
    for (const e of p.foes()) (e.hp = e.maxHp = 90), (e.stunned = true);
    p.hold({ ax: 12, az: 7 });
    p.act({ kind: "skill", n: 0 });
    p.run(120);
    expect(p.foes().filter((e) => e.hp < 90).map((e) => e.id).sort()).toEqual(plan.on.map((q) => q.id).sort());
  });
  it("오폭을 끄면 아군을 표시하지 않는다", () => {
    const { me, all } = at("wizard", [foe(12, 9)]), pal = { ...me, id: 999, x: 12.5, z: 9 };
    const id = (Object.keys(SKILLS) as SkillId[]).find((k) => { const f = SKILLS[k].form; return f.kind === "burst" && !f.one; })!;
    const has = (on: boolean) => planAim(me, id, 12, 9, { x: 0, z: 0 }, [...all, pal], on).on.some((q) => q.id === 999);
    expect(has(true)).toBe(true);
    expect(has(false)).toBe(false);
  });
});
