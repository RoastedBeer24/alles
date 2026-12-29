import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO } from "../src/sim/hero";
import { heightAt, inBounds, inRock, waterDepth } from "../src/sim/map";
import { restore, saveOf, tidySave } from "../src/sim/save";
import { TALK } from "../src/sim/rules";
import type { SimEvent } from "../src/sim/types";
import { FLOOD } from "../src/sim/works";
import { type Ent, World } from "../src/sim/world";
import { TELLS } from "../src/story/tells";
import type { Npc } from "../src/story/types";

const map = mapOf("lair");
const start = (seed = 1) => {
  const w = new World(map, seed), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  return { w, p };
};
const run = (w: World, n: number, until?: () => boolean) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n && !until?.(); i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id);
const band = (w: World, b: string) => w.fight.groups.filter((g) => g.band === b).flatMap((g) => g.foes.filter((e) => e.hp > 0));
const tell = (id: string) => map.tells!.find((t) => t.id === id)!;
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

// ---- 걸어서 닿는 점들
const S = 0.5, W = Math.floor(map.w / S);
const spread = (w: World, x0: number, z0: number) => {
  const y = new Map<number, number>(), at = (i: number, j: number) => j * W + i, q = [[Math.round(x0 / S), Math.round(z0 / S)]];
  y.set(at(q[0][0], q[0][1]), w.floor(x0, z0));
  for (let k = 0; k < q.length; k++) {
    const [i, j] = q[k], h = y.get(at(i, j))!;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at(i + a, j + b), x = (i + a) * S, z = (j + b) * S;
      if (y.has(n) || !inBounds(map, x, z)) continue;
      const f = w.floor(x, z);
      if (Math.abs(f - h) > 0.42 || !w.clear(x, z, f)) continue;
      y.set(n, f), q.push([i + a, j + b]);
    }
  }
  return (x: number, z: number, r = 1) => {
    for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) if (y.has(j * W + i)) return true;
    return false;
  };
};

describe("크래그모 소굴의 땅", () => {
  const w = new World(map), reach = spread(w, map.spawn.x, map.spawn.z);
  it("정문에서 모든 방과 살필 자리에 걸어서 닿는다", () => {
    const rooms = { 초병굴: [78, 78], 늑대우리: [101, 78], 잔치굴: [107, 48], 갇힌이들: [16, 64], 못가: [50, 70], 턱: [60, 40], 부두목: [20, 31], 우두머리: [78, 17], 짐: [109, 20], 새굴: [41, 8], 물길: [18.4, 87], 다리끝: [66, 51] };
    expect(Object.entries(rooms).filter(([, [x, z]]) => !reach(x, z)).map(([n]) => n)).toEqual([]);
    expect(map.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(map.foes!.filter((f) => !reach(f.x, f.z, 0.8)).map((f) => `${f.band} ${f.x},${f.z}`)).toEqual([]);
  });
  it("사람과 적이 설 수 있는 땅에 있다", () => {
    for (const q of [...map.folk!, ...map.foes!]) {
      if ("who" in q && (q.who === "maren" || q.who === "tam")) continue;
      expect(inBounds(map, q.x, q.z) && w.clear(q.x, q.z, w.floor(q.x, q.z)), `${"who" in q ? q.who : `${q.kind} ${q.band}`} ${q.x},${q.z}`).toBe(true);
    }
  });
  it("소품은 바위 속이나 허공에 놓이지 않고, 모두 그릴 것이 있다", () => {
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && k !== "sack")).toEqual([]);
    expect(map.props.filter((p) => p.kind !== "dwarfwall" && inRock(map, p.x, p.z)).map((p) => `${p.kind} ${p.x.toFixed(1)},${p.z.toFixed(1)}`)).toEqual([]);
    expect(map.props.filter((p) => !["hangbridge", "bridgepost", "rope", "dam"].includes(p.kind) && waterDepth(map, p.x, p.z) > 0.25).map((p) => `${p.kind} ${p.x},${p.z}`)).toEqual([]);
  });
  it("흔들다리는 젖지 않고 건넌다", () => {
    for (let z = 53.4; z < 69.6; z += 0.4) {
      const y = w.floor(66, z);
      expect(w.clear(66, z, y), `${z.toFixed(1)}`).toBe(true);
      expect(w.wet({ x: 66, y, z })).toBeLessThan(0);
    }
  });
});

describe("소굴의 장치", () => {
  it("암호를 대면 초병이 비켜 주고, 그냥 지나가면 덤빈다", () => {
    const { w, p } = start();
    w.party.flags.add("post_word");
    w.teleport(p.id, tell("skabhail").x, tell("skabhail").z);
    run(w, 90, () => !!p.talk);
    chat(w, p, "이빨은 하나");
    expect(w.party.flags.has("pact_guard")).toBe(true);
    w.teleport(p.id, 78, 78);
    run(w, 240);
    expect(p.mode).toBe("adventure");
    const b = start();
    b.w.party.done.add("~skabhail"), b.w.party.flags.add("skab_met");
    b.w.teleport(b.p.id, 76, 80.2);
    run(b.w, 300, () => b.p.mode === "combat");
    expect(b.p.mode).toBe("combat");
    // 말하던 초병도 함께 나선다
    expect(who(b.w, "skab")!.mind).toBeTruthy();
  });
  it("초병이 북을 세 번 치면 다른 무리가 몰려온다", () => {
    const { w, p } = start(3);
    p.maxHp = p.hp = 999;
    w.teleport(p.id, 74, 84);
    w.fight.turn(who(w, "skab")!, p);
    const log = run(w, 900, () => w.party.flags.has("lair_alarm"));
    expect(log.filter((e) => e.kind === "drum").length).toBe(3);
    expect(w.party.flags.has("lair_alarm")).toBe(true);
    const cook = band(w, "cooks")[0], far = Math.hypot(cook.x - 72, cook.z - 74);
    run(w, 420);
    expect(Math.hypot(cook.x - 72, cook.z - 74)).toBeLessThan(far - 5);
    // 묶인 늑대도 더는 얌전하지 않다
    expect(w.fight.groups.find((g) => g.band === "kennel")!.tame).toBe(false);
  });
  it("북을 부수면 울리지 않고, 저장한 뒤에도 부서져 있다", () => {
    const { w, p } = start();
    const drum = [...w.things.all.values()].find((t) => t.kind === "drum")!;
    w.things.hurt(drum, 99, p.id);
    expect(w.party.flags.has("drum_out")).toBe(true);
    w.fight.turn(who(w, "skab")!, p);
    expect(run(w, 400).some((e) => e.kind === "drum")).toBe(false);
  });
  it("이야기에서 푼 우리는 열리고, 부숴도 열린다", () => {
    const { w, p } = start(), cells = () => [...w.things.all.values()].filter((t) => t.kind === "cell");
    expect(cells().map((t) => t.open)).toEqual([false, false]);
    w.party.flags.add("maren_out");
    run(w, 10);
    expect(cells().map((t) => t.open)).toEqual([true, false]);
    w.things.hurt(cells()[1], 99, p.id);
    expect(w.party.flags.has("tam_out")).toBe(true);
    expect(cells().map((t) => t.open)).toEqual([true, true]);
    // 다시 읽어도 열려 있다
    const q = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!, r = new World(map, 1);
    restore(r, q);
    run(r, 10);
    expect([...r.things.all.values()].filter((t) => t.kind === "cell").map((t) => t.open)).toEqual([true, true]);
  });
  it("둑이 터지면 다리 위와 못가의 적이 쓸리고, 위층의 먼 곳은 무사하다", () => {
    const { w, p } = start();
    run(w, 5);
    const g = band(w, "patrol")[0], safe = band(w, "abacus")[0], hp = g.maxHp;
    w.teleport(g.id, 58, 52.6), w.teleport(p.id, 52, 34);
    w.party.flags.add("dam_broken");
    const log = run(w, FLOOD.ticks);
    expect(log.filter((e) => e.kind === "flood").length).toBe(1);
    expect(g.hp).toBeLessThan(hp);
    expect(safe.hp).toBe(safe.maxHp);
    expect(p.hp).toBe(p.maxHp);
    expect([...w.things.all.values()].some((t) => t.kind === "dam")).toBe(false);
    // 이미 터진 둑은 다시 들어와도 물살을 만들지 않는다
    const b = start();
    b.w.party.flags.add("dam_broken");
    expect(run(b.w, 60).some((e) => e.kind === "flood")).toBe(false);
  });
  it("숨어서 기다리면 잔치가 잠들고, 잠든 놈은 곁을 지나가도 모른다", () => {
    const { w, p } = start();
    w.fight.dismiss("cooks");
    w.teleport(p.id, 100, 52);
    p.sneak = true;
    w.party.flags.add("feast_asleep");
    run(w, 30);
    expect(band(w, "feast").every((e) => e.mind!.doze)).toBe(true);
    const e = band(w, "feast")[0];
    w.teleport(p.id, e.x - 1.6, e.z + 1.6);
    run(w, 200);
    expect(p.mode).toBe("adventure");
    // 깨어 있던 놈들보다 기습하기 쉽다
    w.fight.engage(e.mind!.group, p, false);
    expect(e.mind!.doze).toBe(false);
    expect(e.stunned).toBe(true);
  });
  it("늑대를 먹여 풀면 요리사들이 당한다", () => {
    const { w, p } = start();
    p.food = { jerky: 5 };
    w.teleport(p.id, tell("wolfpen").x, tell("wolfpen").z + 1.6);
    w.talks.open(p, "wolfpen", null);
    chat(w, p, "고기를 나누어", "위쪽을");
    expect(band(w, "cooks").length).toBe(0);
    expect(band(w, "feast").length).toBe(2);
    expect(band(w, "kennel").length).toBe(0);
  });
});

describe("소굴의 이야기", () => {
  it("부두목과 거래하면 호위와 활이 빠지고, 우두머리가 쓰러진 뒤 새 두목이 된다", () => {
    const { w, p } = start();
    w.talks.greet(p, who(w, "mok")!);
    chat(w, p, "셈이 맞겠네", "좋아. 거래");
    expect(band(w, "throne").length).toBe(0);
    expect(w.party.flags.has("pact_ledge") && w.party.flags.has("castle_name")).toBe(true);
    const boss = who(w, "gurz")!;
    p.maxHp = p.hp = 999;
    w.teleport(p.id, 77, 15);
    w.fight.turn(boss, p);
    expect(boss.kind).toBe("boss");
    w.fight.harm(p, boss, 999, "물리", { die: 0, bonus: 0, dc: 0, ok: true, dx: 0, dz: -1, push: 0 });
    run(w, 200);
    expect(w.party.flags.has("gurz_dead")).toBe(true);
    // 편지는 두목이 사라진 뒤에야 볼 수 있다
    expect(w.talks.meets(p, TELLS.letter.if)).toBe(true);
    p.mode = "adventure";
    w.talks.greet(p, who(w, "mok")!);
    expect(p.talk!.beat).toBe("paid");
  });
  it("장부를 보이면 우두머리가 부두목을 치러 간다", () => {
    const { w, p } = start();
    expect(w.talks.meets(p, TELLS.letter.if)).toBe(false);
    w.talks.run(p, [{ off: "mok" }, { off: "gurz" }, { rout: "abacus", n: 2 }]);
    expect(who(w, "mok") ?? who(w, "gurz")).toBeUndefined();
    expect(band(w, "abacus").length).toBe(0);
    expect(w.talks.meets(p, TELLS.letter.if)).toBe(true);
  });
  it("갇힌 둘은 초병이 조용해야 함께 나간다", () => {
    const { w, p } = start();
    w.party.flags.add("maren_out"), w.party.flags.add("pact_guard"), w.party.flags.add("pact_jail");
    w.teleport(p.id, 10.4, 61.6);
    run(w, 10);
    w.talks.greet(p, who(w, "maren")!);
    chat(w, p, "정문이 조용해요");
    expect(w.party.flags.has("tam_free")).toBe(true);
    expect(who(w, "tam")).toBeUndefined();
    run(w, 500);
    expect(who(w, "maren")).toBeUndefined();
  });
});
