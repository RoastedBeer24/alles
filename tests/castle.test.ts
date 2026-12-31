import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { restore, saveOf, tidySave } from "../src/sim/save";
import { TALK } from "../src/sim/rules";
import type { SimEvent } from "../src/sim/types";
import { STONES } from "../src/sim/works";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

const map = mapOf("castle"), GUESTS = map.works!.guests!;
const start = (seed = 1, ...flags: string[]) => {
  const w = new World(map, seed), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  for (const f of flags) w.party.flags.add(f);
  return { w, p };
};
const run = (w: World, n: number, until?: () => boolean) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n && !until?.(); i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id)!;
const band = (w: World, b: string) => w.fight.groups.filter((g) => g.band === b).flatMap((g) => g.foes.filter((e) => e.hp > 0));
const tell = (id: string) => map.tells!.find((t) => t.id === id)!;
const stand = (w: World, p: Ent, x: number, z: number) => w.teleport(p.id, x, z);
const guest = GUESTS.map((b) => `pact_${b}`);
/** 굴림은 언제나 성공한다. */
const lucky = (w: World) => (w.fight.d20 = () => 20);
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
const spread = (w: World, use: (label: string) => boolean = () => true, east = map.w) => {
  const y = new Map<number, number>(), at = (i: number, j: number) => j * W + i, q: number[][] = [];
  const seed = (x: number, z: number) => {
    const i = Math.round(x / S), j = Math.round(z / S);
    if (!y.has(at(i, j))) y.set(at(i, j), w.floor(i * S, j * S)), q.push([i, j]);
  };
  const near = (x: number, z: number, r = 1) => {
    for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) if (y.has(j * W + i)) return true;
    return false;
  };
  seed(map.spawn.x, map.spawn.z);
  for (let round = 0, k = 0; round < 5; round++) {
    for (; k < q.length; k++) {
      const [i, j] = q[k], h = y.get(at(i, j))!;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = at(i + a, j + b), x = (i + a) * S, z = (j + b) * S;
        if (y.has(n) || !inBounds(map, x, z) || x > east) continue;
        const f = w.floor(x, z);
        if (Math.abs(f - h) > 0.42 || !w.clear(x, z, f)) continue;
        y.set(n, f), q.push([i + a, j + b]);
      }
    }
    for (const g of map.gates!) if (g.to === "castle" && use(g.label) && (!g.if || w.party.flags.has(g.if)) && near(g.x, g.z, g.r)) seed(g.at.x, g.at.z);
  }
  return near;
};

describe("크래그모 성의 땅", () => {
  it("정문에서 모든 방과 살필 자리에 닿고, 짐승의 탑만 닫혀 있다", () => {
    const { w } = start(1, "tower_rope"), reach = spread(w);
    run(w, 6);
    expect(map.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(map.foes!.filter((f) => !reach(f.x, f.z, 0.8)).map((f) => f.band)).toEqual(["beast"]);
    expect(map.folk!.filter((f) => !reach(f.x, f.z, 1.2)).map((f) => f.who)).toEqual([]);
    for (const q of [...map.folk!, ...map.foes!]) expect(inBounds(map, q.x, q.z) && w.clear(q.x, q.z, w.floor(q.x, q.z)), `${"who" in q ? q.who : q.band} ${q.x},${q.z}`).toBe(true);
  });
  it("쓰러진 탑 말고는, 다리를 내려야 틈을 걸어서 건넌다", () => {
    const walk = (...flags: string[]) => {
      const { w } = start(1, ...flags);
      run(w, 6);
      return spread(w, () => false, 112);
    };
    expect(walk()(62, 32)).toBe(false);
    expect(walk("bridge_down")(62, 32)).toBe(true);
  });
  it("로완의 탑은 문을 열거나 밧줄을 걸어야 들어간다", () => {
    const inside = (...flags: string[]) => {
      const { w } = start(1, ...flags);
      run(w, 6);
      return spread(w)(110, 27.6);
    };
    expect(inside()).toBe(false);
    expect(inside("rowan_door")).toBe(true);
    expect(inside("tower_rope")).toBe(true);
  });
  it("소품은 모두 그릴 것이 있다", () => {
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !["sack", "tuft"].includes(k) && !["grass", "fern", "flower", "reed", "arrow"].some((g) => k.startsWith(g)))).toEqual([]);
  });
});

describe("성의 장치", () => {
  it("초병을 속이면 손님이 되고, 칼을 뽑으면 온 성이 적이 된다", () => {
    const { w, p } = start();
    lucky(w);
    stand(w, p, tell("voghail").x, 91);
    run(w, 90, () => !!p.talk);
    chat(w, p, "네버윈터에서 왔다");
    for (const b of GUESTS) expect(w.party.flags.has(`pact_${b}`), b).toBe(true);
    stand(w, p, 60, 78);
    run(w, 200);
    expect(p.mode).toBe("adventure");
    p.talk && w.talks.close(p);
    w.fight.engage(w.fight.groups.find((g) => g.band === "yard")!, p, false);
    run(w, 5);
    expect(GUESTS.filter((b) => w.party.flags.has(`pact_${b}`))).toEqual([]);
  });
  it("정문의 돌은 끊으면 떨어지고, 싸우는 초병도 떨어뜨린다", () => {
    const a = start();
    run(a.w, 5);
    a.w.teleport(band(a.w, "gate")[0].id, 59, 89.2);
    const hp = band(a.w, "gate")[0].hp;
    a.w.party.flags.add("rocks_fell");
    const log = run(a.w, 40);
    expect(log.filter((e) => e.kind === "boulder").length).toBe(1);
    expect(a.w.fight.groups.find((g) => g.band === "gate")!.foes[0].hp).toBeLessThan(hp);
    const b = start();
    b.p.maxHp = b.p.hp = 999;
    stand(b.w, b.p, 59, 89.6);
    b.w.fight.turn(who(b.w, "vog"), b.p);
    for (let i = 0; i < 200 && !b.w.party.flags.has("rocks_fell"); i++) stand(b.w, b.p, 59, 89.6), run(b.w, 1);
    expect(b.w.party.flags.has("rocks_fell")).toBe(true);
    // 이미 떨어진 돌은 다시 들어와도 떨어지지 않는다
    expect(run(start(1, "rocks_fell").w, 60).some((e) => e.kind === "boulder")).toBe(false);
  });
  it("투석기의 돌은 조금 뒤에 떨어지고, 한 번뿐이다", () => {
    const { w } = start();
    run(w, 5);
    const hp = band(w, "crown").map((e) => e.hp).reduce((a, b) => a + b);
    w.party.flags.add("shot_hall");
    const log = run(w, STONES.fly + 90);
    expect(log.filter((e) => e.kind === "boulder").length).toBe(1);
    expect(band(w, "crown").reduce((a, e) => a + e.hp, 0)).toBeLessThan(hp);
    expect(who(w, "urg").hp).toBeGreaterThan(0);
  });
  it("막사의 빗장을 걸면 안의 무리가 나오지 못한다", () => {
    const far = (...flags: string[]) => {
      const { w, p } = start(2, ...flags);
      p.maxHp = p.hp = 999;
      stand(w, p, 51, 64);
      run(w, 6);
      w.fight.engage(w.fight.groups.find((g) => g.band === "barracks")!, p, false);
      run(w, 300);
      return Math.max(...band(w, "barracks").filter((e) => e.kind === "goblin").map((e) => e.x));
    };
    expect(far()).toBeGreaterThan(48);
    expect(far("barracks_shut")).toBeLessThan(48);
  });
  it("올빼미곰은 풀려나면 고블린도 가리지 않는다", () => {
    // 누가 이기는지는 굴림에 달렸으니 세 판을 본다
    const slain = [1, 2, 3].map((seed) => {
      const { w, p } = start(seed, "pact_beast");
      stand(w, p, 60, 104);
      run(w, 10);
      const bear = band(w, "beast")[0];
      w.party.flags.add("beast_out");
      run(w, 10);
      w.teleport(bear.id, 54, 72);
      const yard = [...w.ents.values()].filter((e) => e.mind && e !== bear);
      run(w, 1200);
      expect(p.hp).toBe(p.maxHp);
      return yard.filter((e) => e.hp <= 0).length;
    });
    expect(Math.max(...slain)).toBeGreaterThan(0);
  });
});

describe("두 패의 싸움", () => {
  const war = (seed: number, ...flags: string[]) => {
    const g = start(seed, ...guest, "bridge_down", ...flags);
    stand(g.w, g.p, 17, 104);
    run(g.w, 10);
    g.w.party.flags.add("feud");
    const over = () => ["feud_king", "feud_envoy"].filter((f) => g.w.party.flags.has(f));
    run(g.w, 30 * 120, () => over().length > 0);
    return { ...g, over: over() };
  };
  it("다리에서 맞붙어 한쪽만 남고, 남은 사람은 다시 말 상대가 된다", () => {
    const { w, p, over } = war(1);
    expect(over.length).toBe(1);
    run(w, 60);
    if (over[0] === "feud_envoy") {
      expect(who(w, "urg").hp).toBe(0);
      if (who(w, "valen")?.hp > 0) {
        expect(who(w, "valen").npc).toBe("valen");
        w.talks.greet(p, who(w, "valen"));
        expect(p.talk!.beat).toBe("after");
      }
    }
    expect(p.mode).toBe("adventure");
  });
  it("북쪽을 먼저 투석기로 치면 왕의 편이 유리해진다", () => {
    const wins = [1, 2, 3].filter((seed) => {
      const g = start(seed, ...guest, "bridge_down");
      stand(g.w, g.p, 17, 104);
      run(g.w, 10);
      for (const e of ["hanel", "kol", "isra", "den"] as Npc[]) who(g.w, e).hp = 6;
      g.w.party.flags.add("feud");
      run(g.w, 30 * 120, () => g.w.party.flags.has("feud_king") || g.w.party.flags.has("feud_envoy"));
      return g.w.party.flags.has("feud_king");
    });
    expect(wins.length).toBeGreaterThan(0);
  });
});

describe("성의 이야기", () => {
  it("로완은 함께 가기로 하면 일행이 되고, 구름과 다시 만난다", () => {
    const { w, p } = start(1, "rowan_door");
    stand(w, p, 109, 28.6);
    w.talks.greet(p, who(w, "rowan"));
    chat(w, p, "모르겠어요", "어디로 갈지 당신이", "같이 가요");
    expect(w.party.all().map((e) => e.who)).toContain("rowan");
    expect(w.party.flags.has("rowan_saved")).toBe(true);
    stand(w, p, 139.4, 78);
    stand(w, who(w, "rowan"), 139, 77);
    run(w, 3);
    p.talk ?? w.talks.greet(p, who(w, "gureum"));
    expect(p.talk!.beat).toBe("reunion");
    chat(w, p, "같이 갑시다");
    expect(w.party.all().map((e) => e.who).sort()).toEqual([null, "gureum", "rowan"].sort());
    // 저장했다가 다시 열어도 둘은 일행이고, 성에 또 서 있지 않다
    const again = new World(map, 1);
    restore(again, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    expect([...again.ents.values()].filter((e) => e.who === "rowan").length).toBe(1);
  });
  it("심부름꾼에게 넘기면 로완은 사라지고, 구름은 뒤를 쫓는다", () => {
    const { w, p } = start(1, "bridge_down", "valen_job", "valen_met");
    stand(w, p, 85, 24.4);
    w.talks.greet(p, who(w, "valen"));
    chat(w, p, "돈을 받고");
    expect(w.party.flags.has("rowan_given")).toBe(true);
    run(w, 5);
    expect(who(w, "rowan")).toBeUndefined();
    stand(w, p, 139.4, 78);
    w.talks.greet(p, who(w, "gureum"));
    chat(w, p);
    expect(w.party.flags.has("gureum_chase")).toBe(true);
  });
  it("일행이던 로완을 팔면 일행에서도 야영지에서도 사라진다", () => {
    const { w, p } = start(1, "rowan_door");
    w.talks.greet(p, who(w, "rowan"));
    chat(w, p, "모르겠어요", "어디로 갈지 당신이", "같이 가요");
    stand(w, p, 85, 24.4), stand(w, who(w, "rowan"), 84, 24.6);
    w.talks.greet(p, who(w, "valen"));
    chat(w, p, "백 닢을 받고");
    run(w, 10);
    expect(w.party.all().length).toBe(1);
    expect(who(w, "rowan")).toBeUndefined();
    expect(w.party.flags.has("rowan_camp") || w.party.flags.has("rowan_in")).toBe(false);
  });
  it("삯이 밀린 용병을 보내면 심부름꾼은 혼자 남아 물러난다", () => {
    const { w, p } = start(1, "hanel_hint");
    lucky(w);
    stand(w, p, 72, 30.6);
    w.talks.greet(p, who(w, "hanel"));
    chat(w, p, "삯은 제대로");
    expect(w.party.flags.has("tower_key")).toBe(true);
    expect(who(w, "kol") ?? who(w, "isra") ?? who(w, "den")).toBeUndefined();
    w.talks.greet(p, who(w, "valen"));
    chat(w, p, "반지와 편지");
    expect(w.party.flags.has("saw_orders")).toBe(true);
  });
  it("왕과의 일대일에서는 호위가 물러난다", () => {
    const { w, p } = start(1, ...guest);
    p.maxHp = p.hp = 999;
    stand(w, p, 85, 66);
    w.talks.greet(p, who(w, "urg"));
    chat(w, p, "직접 겨뤄", "무기를 든다");
    run(w, 5);
    expect(p.mode).toBe("combat");
    expect(w.fight.groups.filter((g) => g.state === "fight").flatMap((g) => g.foes.map((e) => e.who))).toEqual(["urg"]);
    expect(band(w, "crown").length).toBe(0);
  });
  it("솥에 풀을 넣으면 막사와 도르래가 빈다", () => {
    const { w, p } = start(1, "sleepweed", "stew_ok");
    w.talks.open(p, "stewpot", null);
    chat(w, p, "잠풀");
    run(w, 5);
    expect([...band(w, "barracks"), ...band(w, "winch")].length).toBe(0);
  });
  it("탑의 초병은 앞치마를 두른 사람에게 문을 연다", () => {
    const { w, p } = start(1, "apron");
    stand(w, p, 101.4, 31);
    w.talks.greet(p, who(w, "den"));
    chat(w, p, "저녁이요");
    run(w, 6);
    expect(w.party.flags.has("rowan_door")).toBe(true);
    expect([...w.things.all.values()].some((t) => t.flag === "rowan_door" && !t.open)).toBe(false);
  });
});
