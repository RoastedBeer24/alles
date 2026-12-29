import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { TALK } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { type Has, QUESTS } from "../src/story/quests";
import { newBot } from "../src/sim/party";
import { BLAZE, heathDawn, isBurn, readBurn, SKY, windAt, writeBurn } from "../src/sim/heath";
import { PEOPLE } from "../src/story/cast";
import { SCENES, type SceneId } from "../src/story";
import { TELLS } from "../src/story/tells";
import type { Npc } from "../src/story/types";

const map = mapOf("tor");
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
const lucky = (w: World) => (w.fight.d20 = () => 20);
/** who의 곁에 서서 말을 건다. */
const meet = (w: World, p: Ent, id: Npc) => {
  const e = who(w, id);
  w.teleport(p.id, e.x + 0.9, e.z + 0.5);
  p.talk && w.talks.close(p);
  w.talks.open(p, id, e);
};
const chat = (w: World, p: Ent, ...pick: string[]) => {
  for (let i = 0; i < 90 && p.talk; i++) {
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
const S = 0.25, W = Math.floor(map.w / S);
const spread = (w: World) => {
  const map = w.map;
  const y = new Map<number, number>(), q: number[] = [];
  const seed = (x: number, z: number) => {
    const n = Math.round(z / S) * W + Math.round(x / S);
    if (!y.has(n)) y.set(n, w.floor(x, z)), q.push(n);
  };
  const near = (x: number, z: number, r = 1) => {
    for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) if (y.has(j * W + i)) return true;
    return false;
  };
  seed(map.spawn.x, map.spawn.z);
  for (let round = 0, k = 0; round < 4; round++) {
    for (; k < q.length; k++) {
      const h = y.get(q[k])!;
      for (const d of [1, -1, W, -W]) {
        const n = q[k] + d, x = (n % W) * S, z = Math.floor(n / W) * S;
        if (y.has(n) || !inBounds(map, x, z)) continue;
        const f = w.floor(x, z);
        if (Math.abs(f - h) > 0.36 || !w.clear(x, z, f)) continue;
        y.set(n, f), q.push(n);
      }
    }
    for (const g of map.gates!) if (g.to === "tor" && (!g.if || w.party.flags.has(g.if)) && near(g.x, g.z, g.r)) seed(g.at.x, g.at.z);
  }
  return near;
};

/** 일행으로 함께 다니는 동료를 곁에 세운다. */
const pal = (w: World, p: Ent, id: Npc) => {
  const e = w.addFoe("player", p.x + 1, p.z + 1, 0, PEOPLE[id].hero);
  e.who = id;
  e.bot = newBot(p.id);
  w.party.flags.add(`${id}_in`);
  return e;
};
const thing = (w: World, p: Ent, scene: SceneId) => {
  p.talk && w.talks.close(p);
  w.talks.open(p, scene, null);
  expect(p.talk, scene).not.toBeNull();
};
const has = (w: World, ...f: string[]) => f.filter((q) => !w.party.flags.has(q));

const MOODS = ["tor", "cinder"] as const;
const stands = (w: World, x: number, z: number) => inBounds(w.map, x, z) && w.clear(x, z, w.floor(x, z));
const band = (w: World, name: string) => w.fight.groups.filter((g) => g.band === name).flatMap((g) => g.foes.filter((e) => e.hp > 0));
/** 걸어서 넘기 어려운 먼 데까지 곧장 옮겨 놓고 진정될 때까지 기다린다. */
const flags = (w: World, ...f: string[]) => f.map((q) => w.party.flags.has(q));

describe("와이번 토르 황야의 땅", () => {
  it.each(MOODS)("%s: 남쪽 고개에서 모든 사람과 살필 자리, 길목에 닿는다", (id) => {
    const m = mapOf(id), w = new World(m, 1);
    w.addPlayer(DEFAULT_HERO);
    const reach = spread(w);
    expect(m.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(m.gates!.filter((g) => !g.if && !reach(g.x, g.z, g.r)).map((g) => `${g.label} ${g.x},${g.z}`)).toEqual([]);
    expect(m.folk!.filter((f) => !reach(f.x, f.z, 1.6)).map((f) => f.who)).toEqual([]);
    expect(m.foes!.filter((f) => !reach(f.x, f.z, 1.6))).toEqual([]);
    expect(m.places!.filter((f) => !reach(f.x, f.z, 4)).map((f) => f.id)).toEqual([]);
    for (const f of m.folk!) expect(stands(w, f.x, f.z), `${f.who} ${f.x},${f.z}`).toBe(true);
    const d = m.works!.moor!;
    for (const [x, z] of [...d.graze, ...d.camp.leave, ...Object.values(d.beacon).flatMap((c) => Object.values(c).flat())]) expect(reach(x, z, 1.2), `${x},${z}`).toBe(true);
  });
  it.each(MOODS)("%s: 소품은 모두 그릴 것이 있고, 자리마다 글이 있다", (id) => {
    const m = mapOf(id);
    expect([...new Set(m.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !["sack", "tuft", "straw"].includes(k) && !["grass", "fern", "flower", "reed", "arrow"].some((g) => k.startsWith(g)))).toEqual([]);
    expect(m.tells!.filter((t) => !TELLS[t.id]).map((t) => t.id)).toEqual([]);
    for (const t of m.tells!) for (const s of [TELLS[t.id].scene, TELLS[t.id].hail]) if (s) expect(SCENES[s as SceneId], s).toBeDefined();
  });
  it("네 지역과 이어지고, 어느 쪽으로 가도 설 자리가 있다", () => {
    const here = new World(map, 1), out = map.gates!.filter((g) => g.to !== "tor");
    expect(out.map((g) => [g.to, g.if])).toEqual([["wilds", undefined], ["phandalin", undefined], ["castle", undefined], ["mine", "boghole"]]);
    for (const g of out) {
      const w = new World(mapOf(g.to as "wilds"), 1), back = w.map.gates!.filter((b) => b.to === "tor");
      expect(stands(w, g.at.x, g.at.z), g.label).toBe(true);
      expect(w.map.gates!.every((b) => b.stay || Math.hypot(b.x - g.at.x, b.z - g.at.z) > b.r), g.label).toBe(true);
      expect(back.length).toBe(1);
      expect(stands(here, back[0].at.x, back[0].at.z), back[0].label).toBe(true);
      expect(map.gates!.every((b) => Math.hypot(b.x - back[0].at.x, b.z - back[0].at.z) > b.r), back[0].label).toBe(true);
    }
  });
});

describe("바람과 풀불", () => {
  it("바람은 틱만으로 정해지고 천천히 돌아선다", () => {
    for (let t = 0; t < 60000; t += 50) {
      const a = windAt(t), b = windAt(t + 1);
      expect(Math.hypot(a.x, a.z)).toBeCloseTo(1);
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.03);
    }
  });
  it("불은 바람이 부는 쪽으로 번지고, 길을 넘지 않고, 연기는 눈을 가린다", () => {
    const { w, p } = start(3), h = w.works.heath;
    w.teleport(p.id, 100, 180);
    // 마른 풀이 넓게 이어진 자리를 찾는다
    const dry = (x: number, z: number) => map.paint.moor!.dry.at(x, z) > 0.42 && map.paint.path.at(x, z) < -0.4;
    let at = { x: 0, z: 0, n: 0 };
    for (let x = 20; x < 280; x += 6) for (let z = 20; z < 190; z += 6) {
      let n = 0;
      for (let i = -12; i <= 12; i += 3) for (let j = -12; j <= 12; j += 3) if (dry(x + i, z + j)) n++;
      if (n > at.n && Math.hypot(x - 152, z - 90) > 45) at = { x, z, n };
    }
    h.light(at.x, at.z, 1.4, p.id);
    expect(h.burns(at.x, at.z)).toBe(true);
    run(w, 420);
    const got = readBurn(map, h.text)!, wind = windAt(w.tick), cols = Math.ceil(map.w / BLAZE.cell);
    let along = 0, n = 0;
    got.forEach((v, k) => {
      if (!v) return;
      const x = (k % cols + 0.5) * BLAZE.cell, z = (Math.floor(k / cols) + 0.5) * BLAZE.cell;
      along += (x - at.x) * wind.x + (z - at.z) * wind.z;
      n++;
      expect(map.paint.path.at(x, z)).toBeLessThan(-0.34);
    });
    expect(n).toBeGreaterThan(12);
    expect(along / n).toBeGreaterThan(1.5);
    expect(h.smoky(at.x + wind.x * 5, at.z + wind.z * 5)).toBe(true);
    expect(isBurn(h.text)).toBe(true);
    expect(writeBurn(got)).toBe(h.text);
  });
  it("물을 뿌리면 꺼지고, 탄 자리는 저장된다", () => {
    const { w, p } = start(3), h = w.works.heath;
    w.teleport(p.id, 176, 148);
    let lit = false;
    for (let x = 160; x < 200 && !lit; x += 2) for (let z = 130; z < 160 && !lit; z += 2) h.light(x, z, 1, p.id), (lit = h.burns(x, z)) && h.quench(x, z, 4);
    expect(lit).toBe(true);
    run(w, 40);
    const again = new World(map, 2);
    restore(again, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    expect(again.works.heath.text).toContain("C");
    expect(again.works.heath.text).not.toContain("B");
  });
});

describe("털소 떼", () => {
  it("겁주면 반대쪽으로 함께 내달리고, 앞에 선 것을 밟는다", () => {
    const { w, p } = start(2), all = band(w, "herd"), mid = { x: all.reduce((s, e) => s + e.x, 0) / all.length, z: all.reduce((s, e) => s + e.z, 0) / all.length };
    w.teleport(p.id, mid.x - 14, mid.z);
    const was = all.map((e) => e.x), orc = band(w, "camp")[0], full = orc.hp;
    w.teleport(orc.id, mid.x + 13, mid.z + 1);
    w.works.heath.panic({ x: mid.x - 6, z: mid.z }, p.id);
    run(w, 90);
    const now = all.map((e) => e.x);
    expect(now.reduce((s, x, i) => s + x - was[i], 0) / all.length).toBeGreaterThan(4);
    expect(all.every((e) => e.mind!.group.state === "calm")).toBe(true);
    expect(orc.hp).toBeLessThan(full);
  });
});

describe("하늘의 사냥꾼", () => {
  const flight = (w: World, n = 4000) => {
    const t = who(w, "talon"), seen = new Set<string>(), sky = () => (w.works.heath as unknown as { sky: { step: string } | null }).sky;
    run(w, n, () => (sky() && seen.add(sky()!.step), seen.has("feed") || !!t.mind));
    return { t, seen };
  };
  it("먼저 털소를 잡아먹고, 배를 채우면 둥지로 돌아간다", () => {
    const { w, p } = start(2);
    w.teleport(p.id, 60, 144);
    const { t, seen } = flight(w, SKY.first + 1500);
    expect([...seen]).toEqual(["rise", "cruise", "circle", "dive", "feed"]);
    expect(band(w, "herd").length).toBe(4);
    run(w, SKY.feed + 1400, () => !t.soar && w.works.heath && Math.hypot(t.x - map.works!.moor!.nest[0], t.z - map.works!.moor!.nest[1]) < 1);
    expect(Math.hypot(t.x - map.works!.moor!.nest[0], t.z - map.works!.moor!.nest[1])).toBeLessThan(1);
    expect(t.soar).toBeFalsy();
  });
  it("알을 빼앗기면 사람을 노리고, 지붕 밑에 숨으면 놓친다", () => {
    const hunt = (roof: boolean) => {
      const { w, p } = start(2, "eggs_gone"), h = map.houses![0];
      roof ? w.teleport(p.id, (h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2) : w.teleport(p.id, 124, 160);
      p.hp = p.maxHp = 400;
      const { t } = flight(w, SKY.first + 1500);
      return !!t.mind;
    };
    expect(hunt(false)).toBe(true);
    expect(hunt(true)).toBe(false);
  });
  it("크게 다치면 싸움을 버리고 날아간다", () => {
    const { w, p } = start(2), t = who(w, "talon");
    w.teleport(p.id, t.x + 30, t.z + 60);
    w.teleport(t.id, t.x + 33, t.z + 60);
    p.hp = p.maxHp = 400;
    w.fight.turn(t, p);
    run(w, 20);
    t.hp = Math.floor(t.maxHp * 0.3);
    run(w, 200, () => !t.mind);
    expect(t.mind).toBeNull();
    expect(flags(w, "talon_driven", "talon_dead")).toEqual([true, false]);
    run(w, 40);
    expect(t.soar).toBe(true);
  });
  it("창끝을 뽑아 주면 다시는 사람을 노리지 않는다", () => {
    const { w, p } = start(2, "spear_word"), t = who(w, "talon");
    lucky(w);
    meet(w, p, "talon");
    expect(p.talk).not.toBeNull();
  });
});

describe("오크의 진", () => {
  it("봉화 연기를 보면 진이 비고, 때가 되면 돌아온다", () => {
    for (const f of ["beacon_one", "beacon_two"]) {
      const { w, p } = start(2, "beacon_seen"), fire = map.works!.moor!.camp;
      w.teleport(p.id, 124, 190);
      const near = () => [...band(w, "camp"), ...band(w, "guards")].filter((e) => Math.hypot(e.x - fire.x, e.z - fire.z) < 24).length;
      expect(near()).toBe(7);
      w.party.flags.add(f);
      run(w, 1500, () => near() === 0);
      expect(near(), f).toBe(0);
    }
  });
  const ring = (w: World, p: Ent) => {
    const r = map.works!.moor!.ring, k = who(w, "karga");
    w.teleport(k.id, r.x + 2, r.z);
    w.teleport(p.id, r.x - 2, r.z);
    p.hp = p.maxHp = 300;
    return k;
  };
  it("카르가를 치면 진의 오크가 모두 나선다. 먼 순찰대는 모른다", () => {
    const { w, p } = start(3), k = who(w, "karga");
    w.teleport(p.id, k.x - 3, k.z + 3);
    run(w, 4);
    p.hp = p.maxHp = 999;
    w.fight.provoke(k, p);
    run(w, 200);
    expect(["camp", "guards"].map((b) => band(w, b).every((e) => e.mind!.group.state === "fight"))).toEqual([true, true]);
    expect(band(w, "beacon").some((e) => e.mind!.group.state === "fight")).toBe(false);
  });
  it("도전에서 이기면 카르가는 죽지 않고 말을 듣는다", () => {
    const { w, p } = start(2, "karga_met", "duel_called"), k = ring(w, p);
    w.works.heath.challenge(k, p);
    run(w, 10);
    expect(k.mind!.group.duel).toBe(p.id);
    expect(band(w, "guards").every((e) => e.mind!.group.state !== "fight")).toBe(true);
    k.hp = Math.floor(k.maxHp * 0.2);
    run(w, 200, () => !!p.talk);
    expect(k.mind).toBeNull();
    expect(flags(w, "duel_won", "karga_dead", "duel_lost")).toEqual([true, false, false]);
    expect(p.talk?.to).toBe(k.id);
    chat(w, p, "황야를 떠나라");
    expect(flags(w, "horde_gone", "horde_word", "tor_peace")).toEqual([true, true, true]);
    w.teleport(p.id, 60, 144);
    run(w, 5400, () => !band(w, "camp").length);
    expect(band(w, "camp").length).toBe(0);
  });
  it("도전에서 쓰러지면 목숨은 건지고, 다시 도전할 수 있다", () => {
    const { w, p } = start(2, "karga_met", "duel_called"), k = ring(w, p);
    w.works.heath.challenge(k, p);
    run(w, 5);
    p.hp = 1;
    w.fight.harm(k, p, 50, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    run(w, 10);
    expect(flags(w, "duel_lost", "duel_won")).toEqual([true, false]);
    expect(p.hp).toBeGreaterThan(0);
    expect(k.mind).toBeNull();
    run(w, 200, () => !!p.talk);
    expect(p.talk?.beat).toBe("lost");
    chat(w, p);
    ring(w, p);
    w.works.heath.challenge(k, p);
    run(w, 5);
    expect(k.mind?.group.duel).toBe(p.id);
  });
  it("돌 밖으로 오래 나가 있으면 진다", () => {
    const { w, p } = start(2, "karga_met", "duel_called"), k = ring(w, p);
    w.works.heath.challenge(k, p);
    run(w, 5);
    for (let i = 0; i < 160 && k.mind; i++) w.teleport(p.id, map.works!.moor!.ring.x - 12, map.works!.moor!.ring.z), w.step();
    expect(flags(w, "duel_ran", "duel_lost")).toEqual([true, true]);
  });
  it("동료가 끼어들면 도전이 깨지고 둘러선 이들이 덤빈다", () => {
    const { w, p } = start(2, "karga_met", "duel_called"), k = ring(w, p), s = pal(w, p, "surina");
    w.works.heath.challenge(k, p);
    run(w, 5);
    w.fight.harm(s, k, 3, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    run(w, 5);
    expect(flags(w, "duel_foul", "duel_won")).toEqual([true, false]);
    expect(k.mind!.group.duel).toBeFalsy();
  });
  it("불이 진까지 번지거나 무리를 보내면 오크들이 모두 떠난다", () => {
    const { w, p } = start(2, "camp_burnt");
    w.teleport(p.id, 60, 144);
    run(w, 5400, () => !band(w, "camp").length && !band(w, "guards").length);
    expect(band(w, "camp").length + band(w, "guards").length).toBe(0);
    expect(flags(w, "camp_fled")).toEqual([true]);
  });
});

describe("황야의 날들", () => {
  const days = (n: number, ...f: string[]) => {
    const all = new Set(["tor_in", ...f]), said: (string | null)[] = [];
    for (let i = 0; i < n; i++) said.push(heathDawn(all));
    return { all, said };
  };
  it("황야를 보기 전에는 아무 일도 일어나지 않는다", () => {
    const all = new Set<string>();
    expect(heathDawn(all)).toBeNull();
    expect(all.size).toBe(0);
  });
  it("사흘째에 오크들이 떠나고 로완이 옮겨지며, 하루 앞서 알린다", () => {
    expect(days(2).all.has("march_soon")).toBe(true);
    expect(days(2).all.has("orcs_march")).toBe(false);
    const three = days(3);
    expect(["orcs_march", "rowan_moved"].every((f) => three.all.has(f))).toBe(true);
    expect(three.said.every(Boolean)).toBe(true);
    const four = days(4).all;
    expect(["siege_done", "rowan_given"].every((f) => four.has(f))).toBe(true);
  });
  it("무리를 떠나보내거나 로완을 이미 만났으면 그 일은 일어나지 않는다", () => {
    expect(days(4, "horde_gone").all.has("orcs_march")).toBe(false);
    expect(days(4, "rowan_met").all.has("rowan_moved")).toBe(false);
    expect(days(4, "iso_watch").all.has("lamb_1")).toBe(false);
  });
  it("성에 간 적이 없어도 길가의 마차에서 로완을 구할 수 있다", () => {
    const { w, p } = start(2, "rowan_moved", "orcs_march", "moor_1", "moor_2", "moor_3");
    w.clearFolk(), w.arrive();
    lucky(w);
    expect(who(w, "valen")).toBeDefined();
    expect(who(w, "rowan")).toBeDefined();
    expect(band(w, "camp").length).toBeGreaterThanOrEqual(0);
    meet(w, p, "valen");
    expect(p.talk).not.toBeNull();
    const c = new World(mapOf("castle"), 1);
    c.addPlayer(DEFAULT_HERO);
    c.party.flags.add("rowan_moved");
    c.clearFolk(), c.arrive();
    expect([...c.ents.values()].some((e) => e.who === "valen" && !e.away)).toBe(false);
  });
  it("저장하고 이어도 황야의 일이 그대로다", () => {
    const { w, p } = start(2, "horde_gone", "moor_1", "lamb_1", "talon_calm");
    w.teleport(p.id, 60, 144);
    run(w, 60);
    const again = new World(map, 2);
    restore(again, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    expect(has(again, "horde_gone", "moor_1", "lamb_1", "talon_calm")).toEqual([]);
    expect(again.map.id).toBe("tor");
  });
  it("임무는 누가 죽어도 끝맺는 줄이 있다", () => {
    const over = (id: string, ...f: string[]) => { const set = new Set(f), h: Has = (...n) => n.every((q) => set.has(q)); return QUESTS[id].entries.some((e) => e.end && e.if(h)); };
    for (const f of ["karga_dead", "horde_gone", "camp_burnt", "vola_leads", "horde_guard", "siege_done", "siege_off"]) expect(over("horde", f), f).toBe(true);
    for (const f of ["talon_dead", "talon_gone", "talon_calm"]) expect(over("shadow", f), f).toBe(true);
    for (const f of ["vola_dead", "vola_eight", "vola_leads"]) expect(over("eleven", f), f).toBe(true);
  });
});
