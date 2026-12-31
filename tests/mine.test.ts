import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { CALLS, CART, MINE_FLAGS, mineDawn, TIDE } from "../src/sim/mine";
import { TALK } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { MapId } from "../src/maps";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { SCENES, type SceneId } from "../src/story";
import { CALL } from "../src/story/mine-callers";
import { PEOPLE } from "../src/story/cast";
import { QUESTS } from "../src/story/quests";
import { TELLS } from "../src/story/tells";
import type { Beat, Npc } from "../src/story/types";

const map = mapOf("mine"), site = map.works!.mine!;
const start = (seed = 1, ...flags: string[]) => {
  const w = new World(map, seed), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  for (const f of flags) w.party.flags.add(f);
  w.works.swap();
  p.hp = p.maxHp = 400;
  return { w, p };
};
const run = (w: World, n: number, until?: () => boolean) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n && !until?.(); i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id)!;
const lucky = (w: World) => (w.fight.d20 = () => 20);
const meet = (w: World, p: Ent, id: Npc) => {
  const e = who(w, id);
  w.teleport(p.id, e.x + 0.9, e.z + 0.5);
  p.talk && w.talks.close(p);
  w.talks.open(p, id, e);
  expect(p.talk, id).not.toBeNull();
};
const chat = (w: World, p: Ent, ...pick: string[]) => {
  for (let i = 0; i < 160 && p.talk; i++) {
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
const thing = (w: World, p: Ent, scene: SceneId) => {
  p.talk && w.talks.close(p);
  w.talks.open(p, scene, null);
  expect(p.talk, scene).not.toBeNull();
};
const no = (w: World, ...f: string[]) => f.filter((q) => !w.party.flags.has(q));
const band = (w: World, name: string) => w.fight.groups.filter((g) => g.band === name).flatMap((g) => g.foes);
const stands = (w: World, x: number, z: number) => inBounds(w.map, x, z) && w.clear(x, z, w.floor(x, z));
const things = (w: World, kind: string, variant = -1) => [...w.things.all.values()].filter((t) => t.kind === kind && (variant < 0 || t.variant === variant));

// ---- 걸어서 닿는 점들
const S = 0.25, W = Math.floor(map.w / S);
const spread = (w: World, x0 = map.spawn.x, z0 = map.spawn.z) => {
  const y = new Map<number, number>(), q: number[] = [];
  const seed = (x: number, z: number) => {
    const n = Math.round(z / S) * W + Math.round(x / S);
    if (!y.has(n)) y.set(n, w.floor(x, z)), q.push(n);
  };
  seed(x0, z0);
  for (let k = 0; k < q.length; k++) {
    const h = y.get(q[k])!;
    for (const d of [1, -1, W, -W]) {
      const n = q[k] + d, x = (n % W) * S, z = Math.floor(n / W) * S;
      if (y.has(n) || !inBounds(map, x, z)) continue;
      const f = w.floor(x, z);
      if (Math.abs(f - h) > 0.36 || !w.clear(x, z, f)) continue;
      y.set(n, f), q.push(n);
    }
  }
  return (x: number, z: number, r = 1) => {
    for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) if (y.has(j * W + i)) return true;
    return false;
  };
};
/** 별의 대장간. */
const FORGE = [90, 20] as const;

describe("파도 메아리 동굴의 땅", () => {
  it("어귀에서 모든 문과 홀, 사람과 살필 자리에 닿는다. 대장간만 닫혀 있다", () => {
    const { w } = start(), reach = spread(w);
    expect(reach(...FORGE)).toBe(false);
    expect(map.gates!.filter((g) => !reach(g.x, g.z, g.r)).map((g) => g.label)).toEqual([]);
    expect(map.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id).sort()).toEqual(["forgebed", "forgein", "starfire"]);
    expect(map.folk!.filter((f) => !reach(f.x, f.z, 1.6)).map((f) => f.who)).toEqual(["brina"]);
    expect(map.foes!.filter((f) => !reach(f.x, f.z, 1.6))).toEqual([]);
    expect(map.places!.filter((f) => !reach(f.x, f.z, 4)).map((f) => f.id)).toEqual(["forge"]);
  });
  it.each(["seal_open", "crack_open", "fan_stopped", "drain_open"])("%s 하나만으로 대장간에 닿는다", (flag) => {
    const { w } = start(1, flag);
    run(w, 2);
    expect(spread(w)(...FORGE)).toBe(true);
  });
  it.each(map.gates!.map((g) => [g.to, g] as const))("%s: 양쪽 다 설 자리가 있고, 안쪽에서도 열 수 있다", (_, g) => {
    const here = new World(map, 1), there = new World(mapOf(g.to as MapId), 1), back = there.map.gates!.filter((b) => b.to === "mine");
    expect(back.length).toBe(1);
    // 겉에서 가려진 문은 지난 사람이 있으면 겉도 열린다
    for (const f of [...[g.if ?? []].flat(), ...[back[0].if ?? []].flat()]) here.party.flags.add(f), there.party.flags.add(f);
    run(there, 2);
    expect(stands(there, g.at.x, g.at.z), "나간 자리").toBe(true);
    expect(there.map.gates!.every((b) => b.stay || Math.hypot(b.x - g.at.x, b.z - g.at.z) > b.r)).toBe(true);
    expect(stands(here, back[0].at.x, back[0].at.z), "들어온 자리").toBe(true);
    expect(map.gates!.every((b) => Math.hypot(b.x - back[0].at.x, b.z - back[0].at.z) > b.r)).toBe(true);
    // 나간 자리에서 들어온 문까지 다시 걸어간다
    expect(Math.hypot(back[0].x - g.at.x, back[0].z - g.at.z)).toBeLessThan(6);
  });
  it("소품은 모두 그릴 것이 있고, 자리마다 글이 있다", () => {
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !["sack", "tuft", "straw"].includes(k) && !["grass", "fern", "flower", "reed", "arrow"].some((g) => k.startsWith(g)))).toEqual([]);
    expect(map.tells!.filter((t) => !TELLS[t.id]).map((t) => t.id)).toEqual([]);
    for (const t of map.tells!) for (const s of [TELLS[t.id].scene, TELLS[t.id].hail]) if (s) expect(SCENES[s as SceneId], s).toBeDefined();
    const w = new World(map, 1);
    for (const f of map.folk!) expect(stands(w, f.x, f.z), `${f.who} ${f.x},${f.z}`).toBe(true);
  });
});

describe("파도", () => {
  it("빠졌다가 두 번 울리며 차오르고, 다시 제자리로 돌아온다", () => {
    const { w, p } = start(2), m = w.works.mine, seen: number[] = [], booms: number[] = [];
    w.teleport(p.id, 90, 100);
    for (let i = 0; i < TIDE.calm + TIDE.draw + TIDE.rise + TIDE.hold + TIDE.ebb; i++) for (const e of run(w, 1)) if (e.kind === "tide" && e.phase === "boom") booms.push(i);
      else seen.push(m.swell);
    seen.push(m.swell);
    expect(booms.length).toBe(2);
    expect(booms[1] - booms[0]).toBe(TIDE.echo);
    for (let i = 0; i < TIDE.calm && m.swell !== 0; i++) run(w, 1);
    expect(m.swell).toBe(0);
  });
  it("불을 재우면 다시는 울리지 않는다", () => {
    const { w } = start(2, "star_slept");
    expect(run(w, 3000).filter((e) => e.kind === "tide")).toEqual([]);
  });
  it("죽은 이들은 파도에 일어나 저희끼리 싸우고, 물이 빠지면 눕는다. 이름을 불러 주면 쉰다", () => {
    const { w, p } = start(3), m = w.works.mine;
    w.teleport(p.id, 90, 122);
    run(w, 30);
    const all = () => [...band(w, "delvers"), ...band(w, "raiders")];
    expect(all().length).toBeGreaterThan(4);
    expect(all().every((e) => e.mind!.doze)).toBe(true);
    run(w, 4000, () => m.awake);
    run(w, 11);
    expect(all().some((e) => e.mind!.doze && e.hp > 0)).toBe(false);
    run(w, 4000, () => !m.awake);
    run(w, 11);
    expect(all().filter((e) => e.hp > 0).every((e) => e.mind!.doze)).toBe(true);
    w.party.flags.add("dead_rest");
    run(w, 12);
    expect(all().filter((e) => e.hp > 0 && w.ents.has(e.id) && !e.away && e.mind)).toEqual([]);
  });
});

describe("누운 뼈", () => {
  it("잠잠할 때 건드리면 그 무리만 일어나 끝까지 싸운다", () => {
    const { w, p } = start(4), [near, ...far] = w.fight.groups.filter((g) => g.band === "delvers");
    w.teleport(p.id, near.foes[0].x + 1.2, near.foes[0].z);
    run(w, 11);
    w.fight.engage(near, p, false);
    run(w, 60);
    expect(near.state).toBe("fight");
    expect(near.foes.every((e) => e.hp <= 0 || !e.mind!.doze)).toBe(true);
    expect(far.length).toBeGreaterThan(0);
    expect(far.flatMap((g) => g.foes).every((e) => e.mind!.doze)).toBe(true);
  });
});

describe("광차와 막힌 길 셋", () => {
  it("길마다 어느 쪽으로 밀어도 레일을 벗어나지 않고 멎는다", () => {
    const n = things(start().w, "minecart").length;
    expect(n).toBe(4);
    for (let i = 0; i < n; i++) for (const side of [1, -1]) {
      const { w, p } = start(1), c = things(w, "minecart")[i];
      w.teleport(p.id, c.x + Math.cos(c.yaw) * side, c.z - Math.sin(c.yaw) * side);
      w.works.mine.ride(p, c);
      expect(p.aboard, `${i} ${side}`).toBe(c.id);
      let top = 0;
      for (let t = 0; t < 1800 && c.state !== "rest"; t++) {
        w.step();
        top = Math.max(top, Math.hypot(c.vx, c.vz));
        const off = Math.min(...Object.values(site.rails).flatMap((l) => l.slice(1).map(([x, z], k) => { const [ax, az] = l[k], ex = x - ax, ez = z - az, u = Math.max(0, Math.min(1, ((c.x - ax) * ex + (c.z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + ex * u - c.x, az + ez * u - c.z); })));
        expect(off).toBeLessThan(0.05);
      }
      expect(c.state, `${i} ${side}`).toBe("rest");
      expect(top).toBeLessThanOrEqual(CART.top + 0.01);
      expect(stands(w, p.x, p.z), `${i} ${side} 내린 자리 ${p.x},${p.z}`).toBe(true);
    }
  });
  it("서쪽 바람길의 금 간 벽은 광차로 들이받으면 뚫린다", () => {
    const { w, p } = start(1), c = things(w, "minecart").find((q) => q.x < 70 && q.z < 40)!, wall = things(w, "door", 6)[0];
    w.teleport(p.id, c.x - 1, c.z + 0.6);
    w.works.mine.ride(p, c);
    run(w, 900, () => w.party.flags.has("crack_open"));
    expect(no(w, "crack_open")).toEqual([]);
    expect(wall.open).toBe(true);
    expect(spread(w)(...FORGE)).toBe(true);
  });
  it("도는 풀무 바퀴는 다가서면 때리고, 멈추면 지나갈 수 있다", () => {
    const { w, p } = start(1), f = site.fan;
    w.teleport(p.id, f.x + 1.2, f.z);
    run(w, 40);
    expect(p.hp).toBeLessThan(p.maxHp);
    w.party.flags.add("fan_stopped");
    run(w, 2);
    const hp = p.hp;
    w.teleport(p.id, f.x + 1.2, f.z);
    run(w, 60);
    expect(p.hp).toBe(hp);
  });
  it("고인 가스는 불씨 하나에 이어 터지고, 바람을 돌리면 흩어진다", () => {
    const a = start(1);
    run(a.w, 2);
    const gas = () => a.w.ground.list.filter((q) => q.kind === "poison" && q.left < 0).length;
    expect(gas()).toBe(site.gas.length);
    a.w.ground.touch("불", site.gas[0][0], site.gas[0][1], 0.6, a.p.id);
    run(a.w, 12);
    expect(gas()).toBe(0);
    expect(no(a.w, "gas_burnt")).toEqual([]);
    const b = start(1, "gas_clear");
    run(b.w, 12);
    expect(b.w.ground.list.filter((q) => q.kind === "poison")).toEqual([]);
    expect(b.w.party.flags.has("gas_burnt")).toBe(false);
  });
  it("못을 따라온 벌레는 배수로의 쇠살을 먹고, 용병의 갑옷도 먹는다", () => {
    const { w, p } = start(1, "rust_lured"), bars = things(w, "door", 4)[0];
    run(w, 12);
    const bugs = band(w, "rust");
    expect(bugs.length).toBeGreaterThan(0);
    // 앞장선 사람을 따라 굴을 나선다
    const from = { x: bugs[0].x, z: bugs[0].z };
    w.teleport(p.id, 155, 66);
    run(w, 300);
    expect(Math.hypot(bugs[0].x - from.x, bugs[0].z - from.z)).toBeGreaterThan(4);
    const merc = map.folk!.find((f) => PEOPLE[f.who].side === "hired")!;
    w.teleport(p.id, merc.x + 1, merc.z + 1);
    bugs.forEach((e, i) => w.teleport(e.id, merc.x + 1.4, merc.z + 1 + i * 0.6));
    run(w, 12);
    expect(no(w, "guards_bare")).toEqual([]);
    expect(w.fight.groups.some((g) => g.state === "fight")).toBe(false);
    w.teleport(p.id, bars.x - 2.4, bars.z + 1.8);
    bugs.forEach((e, i) => w.teleport(e.id, bars.x - 1.6 - i * 0.5, bars.z + 1.4));
    run(w, 900, () => bars.open);
    expect(no(w, "drain_open")).toEqual([]);
  });
});

describe("녹벌레의 이", () => {
  it("쇠를 걸친 사람만 녹슬고, 천과 맨손은 멀쩡하다", () => {
    const bite = (cls: Hero["cls"]) => {
      const w = new World(map, 6), p = w.ents.get(w.addPlayer({ ...DEFAULT_HERO, cls }))!, [bug] = band(w, "rust");
      p.hp = p.maxHp = 9999;
      w.teleport(p.id, bug.x + 1.1, bug.z);
      w.fight.engage(w.fight.groups.find((g) => g.band === "rust")!, p, false);
      run(w, 900, () => p.buffs.has("rust"));
      expect(p.hp).toBeLessThan(p.maxHp);
      return p.buffs.has("rust");
    };
    expect(bite("fighter")).toBe(true);
    expect(bite("monk")).toBe(false);
  });
});

describe("의식", () => {
  it("동굴을 본 뒤로 세 밤이면 저절로 치러지고, 전날에 미리 알린다", () => {
    const f = new Set<string>();
    expect(mineDawn(f)).toBeNull();
    expect(f.size).toBe(0);
    f.add("mine_in");
    expect(mineDawn(f)).toContain("이틀");
    expect(f.has("rite_soon")).toBe(false);
    expect(mineDawn(f)).toContain("내일");
    expect(f.has("rite_soon")).toBe(true);
    expect(f.has("crowned")).toBe(false);
    expect(mineDawn(f)).toContain("왕이 돌아왔다");
    expect(["crowned", "rite_done", "rite_left"].every((q) => f.has(q))).toBe(true);
    expect(mineDawn(f)).toBeNull();
  });
  it.each(["seal_open", "star_done", "rite_over"])("%s 뒤에는 저절로 치러지지 않는다", (flag) => {
    const f = new Set(["mine_in", "mine_1", "mine_2", flag]);
    expect(mineDawn(f)).toBeNull();
    expect(f.has("crowned")).toBe(false);
    expect(f.has("rite_left")).toBe(true);
  });
  it("넘겨진 로완은 단상에 서 있고, 의식이 끝나면 없다", () => {
    const w = new World(map, 1), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    w.party.flags.add("rowan_given");
    w.spawnFolk();
    run(w, 2);
    expect(p.hp).toBeGreaterThan(0);
    expect(who(w, "rowan")).toBeDefined();
    const v = new World(map, 1);
    v.addPlayer(DEFAULT_HERO);
    v.party.flags.add("rowan_given").add("rite_over");
    v.spawnFolk();
    run(v, 2);
    expect(who(v, "rowan")).toBeUndefined();
  });
  it("끝까지 지켜보면 왕이 선다. 말리지 않아도 이야기는 이어진다", () => {
    const { w, p } = start(1);
    meet(w, p, "emil");
    chat(w, p, "시작하세요", "끝까지 말없이");
    expect(no(w, "rite_over", "crowned")).toEqual([]);
  });
  it("장갑의 까닭을 알아보고, 문의 글을 들려주면 에밀이 돌아선다", () => {
    const { w, p } = start(1, "gureum_secret", "door_text");
    lucky(w);
    meet(w, p, "emil");
    chat(w, p, "한 손에만 장갑", "문에 뭐라고 썼는지", "할 일은 이게 아니에요");
    expect(no(w, "emil_truth", "emil_text", "emil_turned")).toEqual([]);
    expect(w.party.flags.has("crowned")).toBe(false);
  });
  it("판정에 다 져도 돌려세울 길이 있다: 용병도 증인도 없으면", () => {
    const { w, p } = start(1, "emil_truth", "mercs_gone");
    w.fight.d20 = () => 1;
    meet(w, p, "emil");
    chat(w, p, "이제 당신을 붙드는 건");
    expect(no(w, "emil_turned")).toEqual([]);
  });
});

describe("봉인의 문과 별의 불", () => {
  it("왜 왔는지를 말하면 열린다. 피가 아니다", () => {
    const { w, p } = start(1, "door_why");
    thing(w, p, "sealfront");
    chat(w, p, "왜 왔는지를 말한다", "끝내러 왔다");
    expect(no(w, "seal_open")).toEqual([]);
    run(w, 2);
    expect(spread(w)(...FORGE)).toBe(true);
  });
  it("불의 끝은 넷 가운데 하나로만 정해진다", () => {
    for (const [first, second, flag] of [["불을 재운다", "재를 덮는다", "star_slept"], ["문을 다시 닫고", "브리나에게 맡기고", "star_kept"], ["불을 쓴다", "판달린의 광부들에게", "star_town"]] as const) {
      const { w, p } = start(1, "seal_open", "forge_in", "brina_met", "star_known", "phandalin_in");
      w.teleport(p.id, FORGE[0], FORGE[1]);
      thing(w, p, "starfire");
      chat(w, p, first, second);
      expect(no(w, "star_done", flag), first).toEqual([]);
    }
  });
  it("불을 재워야만 산이 조용해진다", () => {
    const { w, p } = start(1, "seal_open", "forge_in", "brina_met", "star_known");
    w.teleport(p.id, FORGE[0], FORGE[1]);
    thing(w, p, "starfire");
    chat(w, p, "불을 재운다", "재를 덮는다");
    expect(run(w, 3000).filter((e) => e.kind === "tide")).toEqual([]);
  });
});

describe("찾아오는 사람들", () => {
  it("대장간에 든 뒤 한 사람, 불을 정한 뒤 또 한 사람. 앞사람과 이야기를 마쳐야 다음이 온다", () => {
    const { w } = start(1, "karga_ally", "grun_ally", "felik_met");
    run(w, 20);
    expect(who(w, "karga")).toBeUndefined();
    w.party.flags.add("forge_in");
    run(w, 11);
    expect(who(w, "karga")).toBeDefined();
    w.party.flags.add("star_done");
    run(w, 20);
    expect(who(w, "grun")).toBeUndefined();
    w.party.flags.add("met_karga");
    run(w, 11);
    expect(who(w, "grun")).toBeDefined();
    w.party.flags.add("met_grun");
    run(w, 20);
    expect(who(w, "felik")).toBeUndefined();
  });
  it.each(CALLS.map((c) => [c.who, c] as const))("%s: 와서 할 말이 있고, 죽었으면 오지 않는다", (id, c) => {
    const { w, p } = start(1, c.any[0], "forge_in", "seal_open");
    run(w, 11);
    meet(w, p, id);
    // 돌려보내는 말로 이야기를 마친다
    const beats: Record<string, Beat> = CALL[id as keyof typeof CALL], bye = beats.mine.opts!.find((o) => JSON.stringify(o.do ?? "").includes(`met_${id}`))!;
    expect(bye, "돌려보내는 말").toBeDefined();
    chat(w, p, bye.text);
    expect(no(w, `met_${id}`)).toEqual([]);
    const v = start(1, c.any[0], `${id}_dead`, "forge_in").w;
    run(v, 11);
    expect(who(v, id)).toBeUndefined();
  });
});

describe("이어하기와 임무", () => {
  it("동굴에서 저장하고 이어도 열린 길과 쓰러뜨린 이들이 그대로다", () => {
    const { w, p } = start(5, "drain_open");
    run(w, 30);
    const dead = band(w, "delvers")[0];
    w.fight.harm(p, dead, 999, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    const n = band(w, "delvers").filter((e) => e.hp > 0).length;
    run(w, 5);
    const v = new World(map, 9);
    restore(v, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    expect(v.map.name).toBe(map.name);
    run(v, TIDE.calm + TIDE.draw + TIDE.rise + 20);
    expect(v.party.flags.has("drain_open")).toBe(true);
    expect(spread(v)(...FORGE)).toBe(true);
    expect(band(v, "delvers").filter((e) => e.hp > 0).length).toBeLessThanOrEqual(n);
  });
  it("규칙이 세우는 표시는 적힌 것뿐이고, 임무마다 끝이 있다", () => {
    expect(new Set(MINE_FLAGS).size).toBe(MINE_FLAGS.length);
    for (const id of ["echo", "crowning", "twochildren", "halfpay", "lastshift", "inside"]) expect(Object.hasOwn(QUESTS, id), id).toBe(true);
  });
  it("에밀과 로완 가운데 누가 왕가의 아이인지는 어디서도 정해지지 않는다", () => {
    const said = JSON.stringify([SCENES.emil, SCENES.rowan, SCENES.gureum, SCENES.sealfront, SCENES.brina]);
    expect(said).not.toMatch(/(에밀|로완)[이가은는] (진짜|바로) (왕|왕가|후계)/);
  });
});
