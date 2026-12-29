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
import { SAG } from "../src/sim/works";
import { PEOPLE } from "../src/story/cast";
import type { SceneId } from "../src/story";
import { TELLS } from "../src/story/tells";
import type { Npc } from "../src/story/types";

const map = mapOf("manor");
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
const CLOAKS: Npc[] = ["corin", "benna", "dunya", "ulf", "hester", "gav", "hodge", "lisk", "osk"];
const cloaks = (w: World) => [...w.ents.values()].filter((e) => CLOAKS.includes(e.who as Npc) && e.hp > 0 && !e.away);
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
const spread = (w: World, open: (label: string) => boolean = () => true) => {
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
    for (const g of map.gates!) if (g.to === "manor" && open(g.label) && (!g.if || w.party.flags.has(g.if)) && near(g.x, g.z, g.r)) seed(g.at.x, g.at.z);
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

describe("저택 지하의 땅", () => {
  it("뚜껑문에서 모든 사람과 살필 자리, 길목에 닿는다", () => {
    const { w } = start(1, "cell_hurt", "cell_east");
    run(w, 6);
    const reach = spread(w);
    expect(map.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(map.gates!.filter((g) => !reach(g.x, g.z, g.r)).map((g) => g.label)).toEqual([]);
    expect(map.folk!.filter((f) => !reach(f.x, f.z, 1.6)).map((f) => f.who)).toEqual([]);
    expect(map.foes!.filter((f) => !reach(f.x, f.z, 1.6))).toEqual([]);
    expect(map.places!.filter((f) => !reach(f.x, f.z, 3)).map((f) => f.id)).toEqual([]);
    for (const f of map.folk!) expect(inBounds(map, f.x, f.z) && w.clear(f.x, f.z, w.floor(f.x, f.z)), `${f.who} ${f.x},${f.z}`).toBe(true);
    for (const [x, z] of map.works!.stampede!.path) expect(reach(x, z, 1), `말 ${x},${z}`).toBe(true);
  });
  it("소품은 모두 그릴 것이 있고, 자리마다 글이 있다", () => {
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && k !== "sack")).toEqual([]);
    expect(map.tells!.filter((t) => !TELLS[t.id]).map((t) => t.id)).toEqual([]);
  });
  it("마을과 세 군데로, 파도 동굴과는 옛 문으로 이어지고, 어느 쪽으로 가도 설 자리가 있다", () => {
    const town = mapOf("phandalin"), a = new World(town, 1), b = new World(map, 1);
    const down = town.gates!.filter((g) => g.to === "manor"), up = map.gates!.filter((g) => g.to !== "mine");
    expect(down.map((g) => g.if)).toEqual(["hatch_open", "culvert", "logs_open"]);
    expect(up.map((g) => g.to)).toEqual(["phandalin", "phandalin", "phandalin"]);
    expect(map.gates!.filter((g) => g.to === "mine").map((g) => [g.if, g.not])).toEqual([["olddoor_open", "door_buried"]]);
    for (const g of down) expect(inBounds(map, g.at.x, g.at.z) && b.clear(g.at.x, g.at.z, b.floor(g.at.x, g.at.z)), g.label).toBe(true);
    for (const g of up) expect(inBounds(town, g.at.x, g.at.z) && a.clear(g.at.x, g.at.z, a.floor(g.at.x, g.at.z)), g.label).toBe(true);
  });
});

describe("저택 지하의 장치", () => {
  it("값을 내지 않고 지나가면 한 번 부른 뒤에 덤비고, 망토를 걸치면 보내 준다", () => {
    const pass = (...flags: string[]) => {
      const { w, p } = start(3, "corin_met", ...flags);
      w.teleport(p.id, 42, 19);
      run(w, 180, () => p.mode === "combat");
      return p.mode;
    };
    expect(pass()).toBe("combat");
    expect(pass("cloak_worn")).toBe("adventure");
    expect(pass("cellar_ok")).toBe("adventure");
  });
  it("뼈는 예를 갖추면 일어나지 않고, 관을 털면 예를 갖췄어도 일어난다", () => {
    const stay = (...flags: string[]) => {
      const { w, p } = start(5, ...flags);
      w.teleport(p.id, 28.4, 49.4);
      run(w, 200, () => p.mode === "combat");
      return p.mode;
    };
    expect(stay()).toBe("combat");
    expect(stay("crypt_rest")).toBe("adventure");
    expect(stay("crypt_rest", "crypt_out")).toBe("combat");
  });
  it("수문을 열면 굴 파는 곳의 감독이 쓸려 가고, 끌려온 사람은 다쳐도 죽지 않는다", () => {
    const { w, p } = start(4);
    w.teleport(p.id, 98.4, 38.6);
    lucky(w);
    run(w, 3);
    const hodge = who(w, "hodge"), obb = who(w, "obb"), was = hodge.hp;
    obb.hp = 2;
    thing(w, p, "spillway");
    chat(w, p, "바퀴를 돌려");
    const log = run(w, 150);
    expect(log.some((e) => e.kind === "flood")).toBe(true);
    expect(hodge.hp).toBeLessThan(was);
    expect(hodge.npc).toBeNull();
    expect(obb.hp).toBe(1);
    expect(has(w, "spill_open", "miners_wet")).toEqual([]);
    // 다시 들어왔을 때 또 터지지 않는다
    const again = start(4, "spill_open");
    expect(run(again.w, 60).some((e) => e.kind === "flood")).toBe(false);
  });
  it("돌아선 말은 말답게 싸우고, 저장했다 열어도 그대로 있다", () => {
    const { w, p } = start(3), h = who(w, "bramble");
    w.teleport(p.id, h.x + 1, h.z);
    p.maxHp = p.hp = 5000;
    w.fight.provoke(h, p);
    h.maxHp = h.hp = 5000;
    // 물약도 칼도 없다
    expect(h.hero).toBeNull();
    const blows = run(w, 900).filter((e) => e.kind === "windup" && e.by === h.id);
    expect(blows.length).toBeGreaterThan(3);
    const again = new World(map);
    restore(again, tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!);
    const b = [...again.ents.values()].filter((e) => e.who === "bramble");
    expect(b.length).toBe(1);
    expect(b[0].mind).toBeTruthy();
    expect(b[0].npc).toBeNull();
  });
  it("말을 풀면 길을 내달려 감독을 밟고 굴 밖으로 사라진다", () => {
    const { w, p } = start(6);
    const horses = () => [...w.ents.values()].filter((e) => e.kind === "horse").length;
    lucky(w);
    run(w, 3);
    const hodge = who(w, "hodge"), was = hodge.hp;
    meet(w, p, "honey");
    chat(w, p, "고리를 당겨");
    w.teleport(p.id, 122, 79);
    run(w, 1300, () => !horses());
    expect(horses()).toBe(0);
    expect(hodge.hp).toBeLessThan(was);
    expect(has(w, "horses_home", "pepper_free")).toEqual([]);
    const town = new World(mapOf("phandalin"), 1);
    town.party.flags.add("horses_home");
    town.addPlayer(DEFAULT_HERO);
    town.arrive();
    expect([...town.ents.values()].filter((e) => e.kind === "horse").length).toBe(3);
  });
  it("버팀목 둘이 부러지면 조금 뒤에 천장이 내려앉아 문을 묻는다", () => {
    const { w, p } = start(7);
    w.teleport(p.id, 63, 78);
    run(w, 3);
    const posts = [...w.things.all.values()].filter((t) => t.kind === "shoring" && t.flag);
    expect(posts.length).toBe(2);
    w.things.shatter(posts[0], p.id, null);
    run(w, 90);
    expect(w.party.flags.has("door_buried")).toBe(false);
    w.things.shatter(posts[1], p.id, null);
    const log = run(w, SAG + 5);
    expect(log.filter((e) => e.kind === "boulder").length).toBe(3);
    expect(w.party.flags.has("door_buried")).toBe(true);
    run(w, 6);
    expect(w.works.set).toContain("door_buried");
  });
  it("문 앞에서 묻기로 하면 말이 끝날 때까지 기다려 주고, 늙은 광부도 함께 나온다", () => {
    const { w, p } = start(7);
    w.teleport(p.id, 63, 66.4);
    run(w, 3);
    thing(w, p, "olddoor");
    chat(w, p, "이 문을 어떻게", "묻는다", "늙은 드워프를 붙잡고");
    expect(w.party.flags.has("door_buried")).toBe(false);
    w.teleport(p.id, 63, 80);
    run(w, SAG + 10);
    expect(has(w, "door_buried", "obb_free")).toEqual([]);
    expect(who(w, "obb")).toBeUndefined();
  });
});

describe("저택 지하의 사람들", () => {
  it("싸우지 않고 말로 끝낸다: 진짜 두목이 떠나면 마을의 붉은 망토도 흩어진다", () => {
    const { w, p } = start(2, "payroll");
    lucky(w);
    run(w, 3);
    meet(w, p, "corin");
    chat(w, p, "마지막 장", "지금 나가요");
    meet(w, p, "dunya");
    chat(w, p, "외워 들려준다", "지금 떠나면");
    meet(w, p, "hester");
    chat(w, p, "당신도 들어 있어요");
    run(w, 40);
    expect(has(w, "hester_ring", "apple_word", "manor_free", "town_free")).toEqual([]);
    expect(p.mode).toBe("adventure");
    expect(cloaks(w)).toEqual([]);
    const town = new World(mapOf("phandalin"), 1);
    town.addPlayer(DEFAULT_HERO);
    for (const f of w.party.flags) town.party.flags.add(f);
    town.spawnFolk();
    run(town, 20);
    expect([...town.ents.values()].filter((e) => ["pol", "idris", "oda", "torv"].includes(e.who ?? ""))).toEqual([]);
  });
  it("측량사를 쓰러뜨려도 반지는 책상에서 나온다", () => {
    const { w, p } = start(2);
    run(w, 3);
    const h = who(w, "hester");
    w.fight.provoke(h, p);
    w.fight.harm(p, h, 99, "물리", { die: 10, bonus: 0, dc: 0, ok: true, dx: 0, dz: 1, push: 0 });
    run(w, 30);
    expect(has(w, "hester_dead", "manor_free")).toEqual([]);
    w.fight.groups.length = 0;
    thing(w, p, "draftdesk");
    chat(w, p, "서랍을 연다");
    expect(has(w, "hester_ring", "apple_word")).toEqual([]);
  });
  it("성문의 보그는 반지를 보면 비켜선다", () => {
    const w = new World(mapOf("castle"), 1), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    w.party.flags.add("hester_ring");
    run(w, 2);
    meet(w, p, "vog");
    chat(w, p, "붉은 돌이 박힌 반지");
    expect(has(w, "castle_guest", "pact_gate")).toEqual([]);
  });
  it("셋째 광부까지 올려 보내면 천막촌으로 돌아온다", () => {
    const { w, p } = start(2, "manor_key", "hester_freed");
    lucky(w);
    run(w, 3);
    thing(w, p, "celljory"), chat(w, p, "열쇠로");
    thing(w, p, "cellpetra"), chat(w, p, "열쇠로");
    run(w, 8);
    meet(w, p, "jory"), chat(w, p, "다리를 다시", "괜찮아요");
    meet(w, p, "petra"), chat(w, p, "먼저 올라가요");
    meet(w, p, "obb"), chat(w, p, "호지에게 말해");
    run(w, 20);
    expect(has(w, "jory_free", "petra_free", "obb_free")).toEqual([]);
    expect(w.tale.state.tale).toContain("miners.all");
    const town = new World(mapOf("phandalin"), 1);
    for (const f of w.party.flags) town.party.flags.add(f);
    town.addPlayer(DEFAULT_HERO);
    town.arrive();
    for (const id of ["jory", "petra", "obb"] as const) expect(who(town, id), id).toBeTruthy();
    const q = town.party.all()[0];
    meet(town, q, "jory"), chat(town, q);
  });
});

describe("세는 것", () => {
  it("비석과 기도서를 맞춰 이름을 알아내면 싸우지 않고 셈이 끝난다", () => {
    const { w, p } = start(2, "crypt_rest");
    run(w, 3);
    thing(w, p, "famplaque"), chat(w, p, "지나간다");
    thing(w, p, "fambook"), chat(w, p, "비석의 이름들과");
    expect(has(w, "child_name")).toEqual([]);
    meet(w, p, "counter"), chat(w, p, "니아. 열셋째", "이제 세지");
    run(w, 5);
    expect(has(w, "counter_rest", "manor_key")).toEqual([]);
    expect(who(w, "counter").away).toBeGreaterThan(0);
  });
  it("신발을 난 할멈에게 보이면 이름의 임자를 만난다", () => {
    const w = new World(mapOf("phandalin"), 1), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    for (const f of ["shoe_found", "counter_met", "nan_met"]) w.party.flags.add(f);
    run(w, 2);
    meet(w, p, "nan"), chat(w, p, "신발을 놓는다", "아직 당신을");
    expect(has(w, "child_name", "nan_shoe", "nan_word")).toEqual([]);
  });
  it("비밀을 하나 팔면 하나를 듣고, 곁에서 들은 사람은 사과를 받지 못하면 떠난다", () => {
    const sell = (d20: number, ...pick: string[]) => {
      const { w, p } = start(2, "surina_truth", "surina_told");
      run(w, 3);
      const s = pal(w, p, "surina");
      w.fight.d20 = () => d20;
      meet(w, p, "counter");
      s.x = p.x + 0.8, s.z = p.z;
      chat(w, p, "다른 사람의 비밀", "수리나가", ...pick, "맨 아래의 문");
      run(w, 5);
      return w;
    };
    const good = sell(20, "먼저 물었어야"), bad = sell(1, "먼저 물었어야");
    expect(has(good, "counter_paid", "door_secret", "surina_in")).toEqual([]);
    expect(good.party.flags.has("counter_owes")).toBe(false);
    expect(has(bad, "counter_paid", "surina_sore", "surina_camp")).toEqual([]);
    expect(bad.party.flags.has("surina_in")).toBe(false);
  });
  it("값을 낸 뒤에는 지나가도 부르지 않는다", () => {
    const walk = (...flags: string[]) => {
      const { w, p } = start(2, "counter_met", ...flags);
      w.teleport(p.id, 60.4, 33.6);
      for (let i = 0; i < 240 && p.mode !== "combat"; i++) w.setInput(p.id, { mx: 0, mz: p.z < 44 ? 1 : 0, run: false }), run(w, 1);
      return p.mode;
    };
    expect(walk("counter_paid")).toBe("adventure");
    expect(walk()).toBe("combat");
  });
});

describe("계단 밑의 싸움", () => {
  it("세는 것은 맞아도 하던 공격을 멈추지 않는다", () => {
    const { w, p } = start(2, "counter_met");
    run(w, 3);
    const e = who(w, "counter");
    w.teleport(p.id, e.x, e.z - 1.2);
    p.hp = p.maxHp = 200;
    w.fight.turn(e, p);
    run(w, 300, () => !!e.swing);
    expect(e.swing).not.toBeNull();
    w.fight.harm(p, e, 3, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    expect(e.swing).not.toBeNull();
  });
});

describe("탈리스와 옛 문", () => {
  it("먼저 말을 걸고, 하늘을 보여 주기로 하면 일행이 된다", () => {
    const { w, p } = start(2);
    w.teleport(p.id, 21, 76.6);
    run(w, 60, () => !!p.talk);
    expect(p.talk).not.toBeNull();
    chat(w, p, "불을 끈다", "뭘 하고", "안쪽에 별이", "직접 보면", "하늘을 보여");
    expect(has(w, "tallis_in", "tallis_dark")).toEqual([]);
    expect(who(w, "tallis").bot).toBeTruthy();
  });
  it("로완이 손을 대면 빛이 돌지만 열리지는 않는다", () => {
    const { w, p } = start(2);
    run(w, 3);
    w.teleport(p.id, 63, 66.4);
    pal(w, p, "rowan");
    thing(w, p, "olddoor"), chat(w, p, "로완에게");
    run(w, 6);
    expect(has(w, "door_lit", "door_rowan")).toEqual([]);
    expect(w.works.set).toContain("door_lit");
  });
});

describe("대본과 저장", () => {
  it("맵에 선 사람은 모두 제 장면이 있고, 처음 만났을 때 할 말이 있다", () => {
    for (const f of map.folk!) {
      const { w, p } = start();
      run(w, 2);
      expect(w.talks.opens(p, f.who as SceneId), f.who).toBe(true);
    }
  });
  it("저장했다가 이어도 열린 문과 떠난 사람이 그대로다", () => {
    const { w, p } = start(9, "cell_hurt", "door_buried", "shore_w", "shore_e", "corin_gone");
    run(w, 10);
    const save = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!, v = new World(map, 3);
    restore(v, save);
    run(v, 10);
    expect(who(v, "corin")).toBeUndefined();
    expect(v.works.set).toContain("door_buried");
    expect([...v.things.all.values()].filter((t) => t.flag?.startsWith("shore")).every((t) => t.open || t.hp <= 0)).toBe(true);
  });
});
