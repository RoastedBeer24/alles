import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { DEFAULT_HERO } from "../src/sim/hero";
import { ITEMS } from "../src/sim/items";
import { houseAt, inBounds } from "../src/sim/map";
import { newBot } from "../src/sim/party";
import { TALK } from "../src/sim/rules";
import { restore, saveOf, tidySave } from "../src/sim/save";
import { resale, SHOPS, TRADE, WORTH } from "../src/sim/trade";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

const map = mapOf("phandalin");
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
const cloaks = (w: World) => [...w.ents.values()].filter((e) => ["pol", "gemma", "rik", "idris", "torv", "nils", "oda", "sten"].includes(e.who ?? "") && e.hp > 0 && !e.away);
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
    for (const g of map.gates!) if (g.to === "phandalin" && open(g.label) && (!g.if || w.party.flags.has(g.if)) && near(g.x, g.z, g.r)) seed(g.at.x, g.at.z);
  }
  return near;
};

describe("판달린의 땅", () => {
  it("들머리에서 모든 집 안과 사람, 살필 자리, 길목에 닿는다", () => {
    const { w } = start(), reach = spread(w);
    expect(map.tells!.filter((t) => !reach(t.x, t.z, t.r)).map((t) => t.id)).toEqual([]);
    expect(map.gates!.filter((g) => !reach(g.x, g.z, g.r)).map((g) => g.label)).toEqual([]);
    expect(map.folk!.filter((f) => !reach(f.x, f.z, 1.6)).map((f) => f.who)).toEqual([]);
    for (const f of map.folk!) expect(inBounds(map, f.x, f.z) && w.clear(f.x, f.z, w.floor(f.x, f.z)), `${f.who} ${f.x},${f.z}`).toBe(true);
    for (const h of map.houses!) expect(reach((h.x0 + h.x1) / 2, (h.z0 + h.z1) / 2, 2.4), h.name).toBe(true);
  });
  it("소품은 모두 그릴 것이 있다", () => {
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !["sack", "tuft", "wheat"].includes(k) && !["grass", "fern", "flower", "reed", "arrow"].some((g) => k.startsWith(g)))).toEqual([]);
  });
  it("성으로 가는 길은 자리를 알아야 열리고, 다녀온 사람은 판달린으로 돌아온다", () => {
    const north = map.gates!.find((g) => g.to === "castle")!, back = mapOf("castle").gates!;
    expect(north.if).toBe("castle");
    expect(back[0].not).toBe("phandalin_in");
    expect(back.filter((g) => g.to === "phandalin").at(-1)).toMatchObject({ to: "phandalin", if: "phandalin_in", x: back[0].x, z: back[0].z });
    const { w, p } = start();
    w.teleport(p.id, north.x, north.z);
    run(w, 3);
    expect(w.snapshot().entities.find((e) => e.id === p.id)!.near?.does).not.toBe("gate");
    w.party.flags.add("castle");
    run(w, 3);
    expect(w.snapshot().entities.find((e) => e.id === p.id)!.near).toMatchObject({ does: "gate", label: north.label });
  });
});

describe("판달린의 규칙", () => {
  it("통행세를 내지 않고 지나가면 한 번 부른 뒤에 덤비고, 내면 보내 준다", () => {
    const pass = (...flags: string[]) => {
      const { w, p } = start(3, "toll_met", ...flags);
      w.teleport(p.id, 35.2, 116);
      const log = run(w, 25);
      w.teleport(p.id, 43, 113);
      log.push(...run(w, 150, () => p.mode === "combat"));
      return { fight: p.mode === "combat", bark: log.some((e) => e.kind === "bark" && e.text.includes("돈 내고")) };
    };
    expect(pass()).toEqual({ fight: true, bark: true });
    expect(pass("toll_paid")).toEqual({ fight: false, bark: false });
  });
  it("저택은 등 뒤로 숨어들 수 있지만, 불빛 앞에 서면 들킨다", () => {
    const stay = (x: number, z: number, sneak: boolean) => {
      const { w, p } = start(3);
      w.teleport(p.id, x, z);
      p.sneak = sneak;
      run(w, 150, () => p.mode === "combat");
      return p.mode;
    };
    expect(stay(86.4, 12, true)).toBe("adventure");
    expect(stay(95.4, 22.4, false)).toBe("combat");
  });
  it("가게에서 사고판다: 값을 치르고, 하나뿐인 장비는 한 번만 팔린다", () => {
    const { w, p } = start();
    w.party.purse.gold = 60;
    meet(w, p, "dagna");
    chat(w, p, "물건을 볼게요");
    const shop = run(w, 1).concat(w.snapshot().events).find((e) => e.kind === "shop");
    expect(w.trade.wares(p, "dagna").map(([id]) => id)).toContain("mace");
    expect(shop === undefined || shop.kind === "shop").toBe(true);
    w.act(p.id, { kind: "buy", shop: "dagna", item: "mace" });
    expect(w.party.purse.gold).toBe(45);
    expect(w.party.purse.bag).toContain("mace");
    expect(w.trade.wares(p, "dagna").map(([id]) => id)).not.toContain("mace");
    w.act(p.id, { kind: "buy", shop: "dagna", item: "scale" });
    expect(w.party.purse.bag).not.toContain("scale");
    w.act(p.id, { kind: "sell", shop: "dagna", item: "mace" });
    expect(w.party.purse.gold).toBe(45 + resale("mace"));
    // 숨긴 물건은 믿어야 내놓고, 멀리서는 살 수 없다
    expect(w.trade.wares(p, "dagna").map(([id]) => id)).not.toContain("keenblade");
    w.party.flags.add("dagna_trust");
    expect(w.trade.wares(p, "dagna").map(([id]) => id)).toContain("keenblade");
    w.teleport(p.id, 84, 84);
    w.act(p.id, { kind: "buy", shop: "dagna", item: "shortsword" });
    expect(w.party.purse.bag).not.toContain("shortsword");
  });
  it("사서 되팔아 돈을 벌 수는 없다", () => {
    for (const s of Object.values(SHOPS)) for (const q of s.wares) if (q.id in ITEMS) expect(Math.round(q.price * TRADE.thanks), q.id).toBeGreaterThan(resale(q.id as keyof typeof WORTH));
  });
  it("여관에서 묵으면 값을 치르고 모두 되찾는다", () => {
    const { w, p } = start();
    w.party.purse.gold = 12;
    p.hp = 2;
    meet(w, p, "hilde");
    chat(w, p, "방 하나 주세요");
    run(w, 900, () => p.hp === p.maxHp && !w.camp.busy);
    expect(p.hp).toBe(p.maxHp);
    expect(w.party.purse.gold).toBe(2);
    expect(w.camp.busy).toBe(false);
  });
  it("장부를 보여 주면 이드리스가 물러나고, 붉은 망토가 모두 떠난다", () => {
    const { w, p } = start(1, "payroll", "castle_name");
    lucky(w);
    meet(w, p, "idris");
    chat(w, p, "품삯 장부를 읽었어요");
    run(w, 60);
    expect(w.party.flags.has("town_free")).toBe(true);
    expect(w.party.flags.has("castle")).toBe(true);
    expect(cloaks(w)).toEqual([]);
  });
  it("종을 치면 약속한 사람들이 나와 함께 싸우고, 이기면 마을이 풀려난다", () => {
    const allies = ["dagna", "barsen", "yeva", "edran", "grun", "asha", "westra"] as Npc[], pals = ["surina", "vistra"] as Npc[];
    const w = new World({ ...map, tells: [], folk: [...map.folk!, ...pals.map((q, i) => ({ who: q, x: 86 + i, z: 88, yaw: 0 }))] }, 5), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    for (const f of ["bell_hint", "toll_paid", ...allies.map((q) => `${q}_ally`)]) w.party.flags.add(f);
    w.teleport(p.id, 88, 86);
    for (const id of pals) w.talks.join(p, who(w, id));
    for (const e of w.party.all()) w.fight.gain(e, 900), (e.hp = e.maxHp);
    run(w, 5);
    w.talks.open(p, "bell", null);
    chat(w, p, "종을 친다");
    expect(w.party.flags.has("bell_rung")).toBe(true);
    // 주인공도 제 몫을 싸우게 동료의 머리를 단다
    p.bot = newBot(p.id);
    lucky(w);
    const seen = new Set<string>();
    run(w, 30 * 200, () => {
      if (w.tick % 15 === 0) for (const e of w.ents.values()) if (e.who && !e.npc && e.hp > 0) seen.add(e.who);
      return w.party.flags.has("town_free");
    });
    expect([...seen]).toEqual(expect.arrayContaining([...allies, "idris", "pol"]));
    expect(w.party.flags.has("bell_won")).toBe(true);
    expect(w.party.flags.has("town_free")).toBe(true);
    // 나섰던 사람은 제자리로 걸어 돌아간 뒤에 다시 말 상대가 된다
    run(w, 270);
    // 싸우다 무릎 꿇은 자는 처분을 기다린다
    expect(cloaks(w).filter((e) => !w.mercy.captive(e))).toEqual([]);
    // 쓰러졌던 사람도 (죽음 내성을 넘기면) 일어나 다시 말 상대가 된다
    for (const id of allies) expect([who(w, id)?.npc, w.party.flags.has(`${id}_dead`)], id).toEqual([id, false]);
  }, 60000);
  it("함께 나선 사람은 우리 편의 공격에 잘못 스쳐도 등을 돌리지 않고, 끝나면 다시 말 상대가 된다", () => {
    const w = new World(map, 3), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!, e = who(w, "edran");
    for (const f of ["bell_hint", "toll_paid", "edran_ally"]) w.party.flags.add(f);
    w.teleport(p.id, 88, 86);
    run(w, 5);
    w.talks.open(p, "bell", null);
    chat(w, p, "종을 친다");
    run(w, 5);
    expect(e.mind).toBeTruthy();
    w.fight.harm(p, e, 1, "불", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 0, push: 0 });
    run(w, 5);
    expect(w.party.flags.has("edran_foe")).toBe(false);
    expect(e.mind!.group.with.has(p.id)).toBe(false);
    for (const c of cloaks(w)) w.fight.slay(c, p);
    run(w, 400, () => w.party.flags.has("town_free") && !!e.npc);
    expect([w.party.flags.has("town_free"), e.npc]).toEqual([true, "edran"]);
  }, 60000);
  it("로완을 넘기면 로완과 구름이 떠나고, 아직 만나지 않은 웨스트라는 제자리에 남는다", () => {
    const { p, w } = (() => {
      const folk = (["rowan", "gureum"] as Npc[]).map((q, i) => ({ who: q, x: map.spawn.x + 1 + i, z: map.spawn.z, yaw: 0 }));
      const w = new World({ ...map, folk: [...map.folk!, ...folk] }, 1), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
      return { w, p };
    })();
    for (const f of ["rowan_met", "rowan_saved", "gureum_met", "cedric_met"]) w.party.flags.add(f);
    for (const id of ["rowan", "gureum"] as Npc[]) w.talks.join(p, who(w, id));
    run(w, 5);
    const gold = w.party.purse.gold;
    const c = who(w, "cedric");
    w.teleport(p.id, c.x + 0.9, c.z + 0.5);
    for (const id of ["rowan", "gureum"] as Npc[]) w.standBy(who(w, id), p);
    meet(w, p, "cedric");
    chat(w, p, "로완은 우리와", "백오십 닢, 받죠");
    expect([who(w, "rowan"), who(w, "gureum")]).toEqual([undefined, undefined]);
    expect(who(w, "westra")?.npc).toBe("westra");
    expect(w.party.purse.gold).toBe(gold + 150);
    for (const f of ["rowan_gone", "gureum_gone", "gureum_chase"]) expect(w.party.flags.has(f), f).toBe(true);
    expect(w.party.flags.has("westra_gone")).toBe(false);
  });
  it("풀어 준 사람은 마을에 돌아와 있고, 저장을 읽어도 하나뿐이다", () => {
    const { w, p } = start(1, "pella_free", "maren_free", "adan_free");
    w.arrive();
    expect(houseAt(map, who(w, "pella").x, who(w, "pella").z)).toBeGreaterThanOrEqual(0);
    expect(who(w, "otto")).toBeUndefined();
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!, v = new World(map, 2);
    restore(v, s);
    v.arrive();
    for (const id of ["pella", "maren", "adan", "hilde"] as Npc[]) expect([...v.ents.values()].filter((e) => e.who === id).length, id).toBe(1);
  });
});
