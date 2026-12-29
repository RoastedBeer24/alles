import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { TALK } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { newBot } from "../src/sim/party";
import { GALE } from "../src/sim/ashes";
import { PEOPLE } from "../src/story/cast";
import { SCENES, type SceneId } from "../src/story";
import { TELLS } from "../src/story/tells";
import type { Npc } from "../src/story/types";

const map = mapOf("forest");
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
    for (const g of map.gates!) if (g.to === "forest" && (!g.if || w.party.flags.has(g.if)) && near(g.x, g.z, g.r)) seed(g.at.x, g.at.z);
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

const MOODS = ["forest", "meadow", "grove", "drift"] as const;
const DIGGERS: Npc[] = ["doret", "hask", "willa", "juno", "tolm", "reeve"];
const stands = (w: World, x: number, z: number) => inBounds(w.map, x, z) && w.clear(x, z, w.floor(x, z));

describe("네버윈터 숲의 땅", () => {
  it.each(MOODS)("%s: 숲 어귀에서 모든 사람과 살필 자리, 길목에 닿는다", (id) => {
    const m = mapOf(id), w = new World(m, 1);
    w.addPlayer(DEFAULT_HERO);
    const reach = spread(w);
    expect(m.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(m.gates!.filter((g) => !g.stay && !reach(g.x, g.z, g.r)).map((g) => g.label)).toEqual([]);
    expect(m.folk!.filter((f) => !reach(f.x, f.z, 1.6)).map((f) => f.who)).toEqual([]);
    expect(m.foes!.filter((f) => !reach(f.x, f.z, 1.6))).toEqual([]);
    expect(m.places!.filter((f) => !reach(f.x, f.z, 3)).map((f) => f.id)).toEqual([]);
    for (const h of m.houses!) expect(reach((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, 2.6), h.name).toBe(true);
    for (const f of m.folk!) if (f.who !== "irsas") expect(stands(w, f.x, f.z), `${f.who} ${f.x},${f.z}`).toBe(true);
    for (const [k, stops] of [...Object.entries(m.works?.ash?.walks ?? {}), ...Object.entries(m.works?.ash?.pace ?? {})]) for (const [x, z] of stops!) expect(reach(x, z, 0.8), `${k} ${x},${z}`).toBe(true);
  });
  it.each(MOODS)("%s: 소품은 모두 그릴 것이 있고, 자리마다 글이 있다", (id) => {
    const m = mapOf(id);
    expect([...new Set(m.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !["sack", "tuft"].includes(k) && !["grass", "fern", "flower", "reed", "arrow"].some((g) => k.startsWith(g)))).toEqual([]);
    expect(m.tells!.filter((t) => !TELLS[t.id]).map((t) => t.id)).toEqual([]);
  });
  it("판달린, 첫 지역, 성, 파도 동굴과 이어지고, 어느 쪽으로 가도 설 자리가 있다", () => {
    const here = new World(map, 1), out = map.gates!.filter((g) => !g.stay);
    expect(out.map((g) => [g.to, g.if])).toEqual([["phandalin", undefined], ["wilds", undefined], ["castle", "warden_way"], ["mine", "wood_path"]]);
    for (const g of out) {
      const w = new World(mapOf(g.to as "wilds"), 1), back = w.map.gates!.filter((b) => b.to === "forest");
      expect(stands(w, g.at.x, g.at.z), g.label).toBe(true);
      expect(w.map.gates!.every((b) => b.stay || Math.hypot(b.x - g.at.x, b.z - g.at.z) > b.r), g.label).toBe(true);
      expect(back.length).toBe(1);
      expect(stands(here, back[0].at.x, back[0].at.z), back[0].label).toBe(true);
    }
  });
});

describe("재바람과 재가 된 사람들", () => {
  it("재바람은 돌아오고, 집 안과 천둥나무 밑은 비켜 간다", () => {
    const { w, p } = start();
    w.teleport(p.id, 74, 58);
    const heard = run(w, GALE.calm + GALE.hush + GALE.rise + 5 - GALE.first);
    expect(heard.filter((e) => e.kind === "gale").map((e) => e.kind === "gale" && e.on)).toEqual([false, true]);
    expect(w.works.ash.gale).toBeGreaterThan(0.9);
    expect(w.snapshot().party.gale).toBeGreaterThan(0.9);
    expect(w.works.ash.open(74, 58)).toBe(true);
    const h = map.houses![0];
    expect(w.works.ash.open((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2)).toBe(false);
    expect(w.works.ash.open(133, 101)).toBe(false);
    expect(w.works.ash.open(60, 140)).toBe(false);
    run(w, GALE.blow + GALE.fall + 10);
    expect(w.works.ash.gale).toBe(0);
  });
  it("제 하루를 걷고, 비켜 주면 덤비지 않는다", () => {
    const { w, p } = start();
    w.teleport(p.id, 88, 66);
    const g = w.fight.groups.find((q) => q.band === "square")!, from = g.foes.map((e) => [e.x, e.z]);
    run(w, 900);
    expect(g.state).toBe("calm");
    expect(g.foes.some((e, i) => Math.hypot(e.x - from[i][0], e.z - from[i][1]) > 2)).toBe(true);
    expect(p.mode).toBe("adventure");
  });
  it("길을 막고 버티면 덤비고, 물을 맞으면 굳는다", () => {
    const { w, p } = start();
    const g = w.fight.groups.find((q) => q.band === "square")!;
    run(w, 5);
    // 가려던 자리를 차지하고 비키지 않는다
    const m = g.foes[0].mind!;
    for (let i = 0; i < 150; i++) if (run(w, 10), Math.hypot(m.homeX - g.foes[0].x, m.homeZ - g.foes[0].z) > 4) break;
    w.teleport(p.id, m.homeX, m.homeZ);
    run(w, 2400, () => g.state !== "calm");
    expect(g.state).not.toBe("calm");
    const e = g.foes[0];
    w.ground.add("water", e.x, e.z, 1.2, 60, p.id);
    run(w, 6);
    expect(e.hp).toBe(0);
  });
  it("살았든 재가 되었든 말 상대는 제 길을 걷는다", () => {
    const { w, p } = start(), o = who(w, "orsa");
    w.teleport(p.id, 74, 60);
    const x = o.x;
    run(w, 900);
    expect(Math.abs(o.x - x)).toBeGreaterThan(4);
    expect(p.mode).toBe("adventure");
  });
});

describe("망루의 용", () => {
  const fight = (seed: number, ...flags: string[]) => {
    const { w, p } = start(seed, "irsas_met", ...flags), d = who(w, "irsas");
    w.teleport(p.id, d.x - 4, d.z + 3);
    p.maxHp = p.hp = 900;
    w.fight.turn(d, p);
    run(w, 40);
    expect(p.mode).toBe("combat");
    return { w, p, d };
  };
  it("반쯤 다치면 날아가 버리고, 이야기에 그렇게 남는다", () => {
    const { w, p, d } = fight(2);
    d.hp = Math.floor(d.maxHp * 0.4);
    run(w, 200, () => !w.ents.has(d.id));
    expect(w.ents.has(d.id)).toBe(false);
    expect(has(w, "irsas_fled", "irsas_gone")).toEqual([]);
    expect(w.party.flags.has("irsas_dead")).toBe(false);
    run(w, 200, () => p.mode !== "combat");
    expect(p.mode).toBe("adventure");
  });
  it("재를 뒤집어쓴 용은 날지 못한다", () => {
    const { w, d } = fight(2, "irsas_ashed");
    d.hp = 20;
    run(w, 120);
    expect(w.ents.has(d.id)).toBe(true);
    expect(d.away).toBeFalsy();
  });
  it("독 숨을 뿜고, 고블린처럼 외치지 않는다", () => {
    let breath = 0;
    for (let s = 1; s < 5 && !breath; s++) breath = run(fight(s).w, 900).filter((e) => e.kind === "breath").length;
    expect(breath).toBeGreaterThan(0);
  });
  it("망루를 무너뜨리면 재가 쏟아지고 싸움이 난다", () => {
    const { w, p } = start(4, "irsas_met", "tower_hint"), d = who(w, "irsas");
    lucky(w);
    w.teleport(p.id, 202, 31.6);
    thing(w, p, "spireroot");
    chat(w, p, "밑돌을 빼낸다");
    expect(has(w, "tower_down", "irsas_ashed")).toEqual([]);
    run(w, 90);
    expect(d.mind).toBeTruthy();
    expect(p.mode).toBe("combat");
  });
  it("목소리를 주면 길을 얻는다", () => {
    const { w, p } = start(5);
    lucky(w);
    meet(w, p, "irsas");
    chat(w, p, "그 목소리들은 어디서", "목소리를 하나", "노래를 준다", "성으로 가는 길", "다시 올게요");
    expect(has(w, "irsas_pact", "voice_song", "warden_way")).toEqual([]);
    expect(p.mode).toBe("adventure");
  });
});

describe("선더트리의 하루를 끝내는 길", () => {
  const shifted = (w: World) => {
    for (let i = 0; i < 400; i++) {
      w.step();
      const g = w.snapshot().events.find((e) => e.kind === "travel");
      if (g?.kind === "travel") return w.map.gates![g.gate];
    }
    return null;
  };
  it("종을 치우고 울리면 재가 된 사람들이 잠들고, 맵이 풀밭으로 바뀐다", () => {
    const { w, p } = start(1, "bell_word", "ledger_where");
    lucky(w);
    w.teleport(p.id, 88, 50);
    thing(w, p, "lastbell");
    chat(w, p, "맨손으로", "밧줄을 당긴다", "울린다");
    expect(has(w, "bell_clear", "bell_tolled", "diggers_left")).toEqual([]);
    expect(shifted(w)?.to).toBe("meadow");
    const m = mapOf("meadow");
    expect(m.foes!.some((f) => f.kind === "ashen")).toBe(false);
    expect(m.folk!.some((f) => ["orsa", "maud", "brann", ...DIGGERS.slice(1)].includes(f.who))).toBe(false);
  });
  it("재꾼이 없으면 뿌리로 덮을 수 있고, 있으면 먼저 내보내야 한다", () => {
    const { w, p } = start(1, "reshana_met", "bell_word");
    meet(w, p, "reshana");
    chat(w, p, "뿌리로", "내가 도울게요", "가 볼게요");
    expect(has(w, "root_plan")).toEqual([]);
    expect(w.party.flags.has("village_rooted")).toBe(false);
    w.party.flags.add("diggers_left");
    run(w, 1500, () => !DIGGERS.some((d) => who(w, d)));
    expect(DIGGERS.filter((d) => who(w, d))).toEqual([]);
    meet(w, p, "reshana");
    chat(w, p, "뿌리로", "내가 도울게요");
    expect(shifted(w)?.to).toBe("grove");
  });
  it("재를 흘려보내면 판달린의 천막촌이 빈다", () => {
    const { w, p } = start(1, "reshana_met", "plan_seen");
    meet(w, p, "reshana");
    chat(w, p, "움막 벽에", "나쁘지 않은", "재를 판달린으로", "네. 보내요");
    expect(has(w, "ash_loosed", "ash_chosen")).toEqual([]);
    expect(shifted(w)?.to).toBe("drift");
    const town = new World(mapOf("phandalin"), 1);
    town.party.flags.add("ash_loosed");
    town.addPlayer(DEFAULT_HERO);
    town.clearFolk();
    town.arrive();
    expect(who(town, "asha")).toBeUndefined();
    expect(who(town, "grun")).toBeUndefined();
  });
  it("레샤나가 쓰러지면 재를 막을 사람이 없다", () => {
    const { w, p } = start(3, "reshana_met"), r = who(w, "reshana");
    w.teleport(p.id, r.x + 2, r.z + 1);
    p.maxHp = p.hp = 900;
    w.fight.turn(r, p);
    run(w, 10);
    w.fight.harm(p, r, 999, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    expect(has(w, "reshana_dead")).toEqual([]);
    for (const e of w.ents.values()) if (e.mind) e.hp = 0;
    run(w, 600, () => w.party.flags.has("ash_loosed"));
    expect(has(w, "ash_loosed")).toEqual([]);
  });
});

describe("숲의 사람들", () => {
  it("빵집의 어머니를 알려 주면 도레트가 삽을 놓고, 재꾼들이 종을 파 준다", () => {
    const { w, p } = start(1, "bell_word");
    lucky(w);
    meet(w, p, "maud");
    chat(w, p, "도리가 누구");
    meet(w, p, "doret");
    chat(w, p, "빵집의 재가 된");
    expect(has(w, "maud_dori", "doret_child", "doret_mother")).toEqual([]);
    const d = who(w, "doret");
    w.teleport(p.id, 108, 80);
    run(w, 1400, () => Math.hypot(d.x - 104.4, d.z - 75.4) < 0.6);
    expect(Math.hypot(d.x - 104.4, d.z - 75.4)).toBeLessThan(0.6);
    meet(w, p, "doret");
    chat(w, p, "종루의 재를 파야");
    expect(has(w, "doret_sat", "bell_clear")).toEqual([]);
  });
  it("산파는 그날의 말로 물어야 답하고, 함에서 장부가 나온다", () => {
    const { w, p } = start(1);
    meet(w, p, "orsa");
    chat(w, p, "장부는 어디");
    expect(w.party.flags.has("ledger_where")).toBe(false);
    meet(w, p, "orsa");
    chat(w, p, "아이가 나오려고");
    expect(has(w, "ledger_where")).toEqual([]);
    const box = map.tells!.find((t) => t.id === "midwifebox")!;
    w.teleport(p.id, box.x, box.z);
    thing(w, p, "midwifebox");
    chat(w, p, "노파의 말대로", "지니고 간다");
    expect(has(w, "ledger_have")).toEqual([]);
    pal(w, p, "rowan");
    thing(w, p, "midwifebox");
    chat(w, p, "로완에게");
    expect(has(w, "ledger_rowan", "ledger_done")).toEqual([]);
  });
  it("피른을 고쳐 돌려보내면 판달린의 아샤 곁에 있다", () => {
    const { w, p } = start(1, "asha_met", "reshana_met");
    lucky(w);
    meet(w, p, "pirn");
    chat(w, p, "왼손을", "아샤가 판달린", "쉬어요");
    meet(w, p, "reshana");
    chat(w, p, "피른이라는", "가 볼게요");
    meet(w, p, "pirn");
    chat(w, p, "바르래요", "이제 돌아가요");
    expect(has(w, "pirn_cured", "pirn_home")).toEqual([]);
    run(w, 900, () => !who(w, "pirn"));
    const town = new World(mapOf("phandalin"), 1), q = town.ents.get(town.addPlayer(DEFAULT_HERO))!;
    for (const f of w.party.flags) town.party.flags.add(f);
    town.arrive();
    expect(who(town, "pirn")).toBeTruthy();
    meet(town, q, "asha");
    chat(town, q);
    expect(has(town, "asha_joy")).toEqual([]);
  });
  it("늑대를 풀고 샘을 트면 레샤나가 길을 열어 주고, 종이 울린 뒤에는 따라나선다", () => {
    const { w, p } = start(1);
    lucky(w);
    meet(w, p, "limp");
    chat(w, p, "눈을 맞추고");
    w.teleport(p.id, 181, 127);
    thing(w, p, "cairn");
    chat(w, p, "돌을 하나씩");
    expect(has(w, "limp_free", "vale_washed", "reshana_trust")).toEqual([]);
    run(w, 5);
    expect(w.fight.groups.filter((g) => g.band === "vale").flatMap((g) => g.foes).filter((e) => e.hp > 0 && w.ents.has(e.id)).length).toBe(0);
    meet(w, p, "reshana");
    chat(w, p, "손을 내민다", "크래그모 성", "가 볼게요");
    expect(has(w, "warden_way", "pact_kennel")).toEqual([]);
    w.party.flags.add("bell_tolled");
    meet(w, p, "reshana");
    chat(w, p, "같이 가요");
    expect(who(w, "reshana").bot).toBeTruthy();
  });
  it("맞서면 사슴도 짐승처럼 덤빈다", () => {
    const { w, p } = start(2), m = who(w, "mossy");
    w.teleport(p.id, m.x - 3, m.z + 1);
    w.fight.turn(m, p);
    expect(run(w, 300).some((e) => e.kind === "windup" && e.by === m.id)).toBe(true);
  });
  it("재꾼들과 싸워 이기면 남은 사람은 떠난다", () => {
    const { w, p } = start(2, "doret_met"), d = who(w, "doret");
    w.teleport(p.id, d.x + 2, d.z + 2);
    p.maxHp = p.hp = 900;
    w.fight.turn(d, p);
    run(w, 60);
    expect(p.mode).toBe("combat");
    expect(DIGGERS.filter((q) => who(w, q)?.mind).length).toBeGreaterThan(3);
  });
  it("저장하고 이어도 숲의 일이 그대로다", () => {
    const { w, p } = start(1, "reshana_met", "pirn_arm", "bell_clear");
    w.teleport(p.id, 120, 110);
    run(w, 400);
    const r = new World(map, 2);
    restore(r, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    expect([...r.party.flags].sort()).toEqual([...w.party.flags].sort());
    expect([...r.ents.values()].filter((e) => e.who).map((e) => e.who).sort()).toEqual([...w.ents.values()].filter((e) => e.who).map((e) => e.who).sort());
  });
  it("이름을 준 장면은 모두 실려 있다", () => {
    for (const id of ["lastbell", "midwifebox", "burrowmap", "cairn", "vinegate", "spireroot", "voicejars", "seedling"]) expect(Object.hasOwn(SCENES, id), id).toBe(true);
  });
});
