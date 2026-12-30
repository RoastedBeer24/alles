import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { MANNERS, SHOVE } from "../src/sim/rules";
import type { Action, SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import type { Npc } from "../src/story/types";

const strong = { ...DEFAULT_HERO, abil: { ...DEFAULT_HERO.abil, str: 18 } };
const start = (seed = 1) => {
  const w = new World(mapOf("wilds"), seed), p = w.ents.get(w.addPlayer(strong))!;
  w.fight.clearFoes();
  return { w, p };
};
const run = (w: World, n: number, stop = () => false) => {
  const out: SimEvent[] = [];
  for (let i = 0; i < n && !stop(); i++) w.step(), out.push(...w.snapshot().events);
  return out;
};
const who = (w: World, id: Npc) => [...w.ents.values()].find((e) => e.who === id)!;
/** 곁으로 가서 그 사람을 겨눈다. 밀려날 쪽이 트인 방향을 고른다. */
const beside = (w: World, p: Ent, t: Ent) => {
  let best = [0, -1];
  for (let a = 0; a < 6.3; a += 0.4) {
    let n = 0;
    const c = Math.cos(a), s = Math.sin(a);
    if (!w.clear(t.x + c * 0.9, t.z + s * 0.9, t.y)) continue;
    while (n < 14 && w.clear(t.x - c * n * 0.25, t.z - s * n * 0.25, t.y) && Math.abs(w.floor(t.x - c * n * 0.25, t.z - s * n * 0.25) - t.y) < 0.5) n++;
    if (n > best[1]) best = [a, n];
  }
  w.teleport(p.id, t.x + Math.cos(best[0]) * 0.9, t.z + Math.sin(best[0]) * 0.9);
  aim(p, t);
};
const aim = (p: Ent, t: { x: number; z: number }) => (p.input = { mx: 0, mz: 0, run: false, ax: t.x, az: t.z });
const act = (w: World, p: Ent, t: Ent, kind: "shove" | "grab") => (aim(p, t), w.act(p.id, { kind } as Action), run(w, SHOVE.len + 2));
const said = (evs: SimEvent[], e: Ent) => evs.flatMap((v) => (v.kind === "bark" && v.by === e.id ? [v.text] : []));
const join = (w: World, p: Ent, id: Npc) => (w.talks.join(p, who(w, id)), who(w, id));

describe("사람에게 손대기", () => {
  it("일행은 버티지 않고 밀리고, 투덜대기만 한다", () => {
    const { w, p } = start(), t = join(w, p, "vistra");
    beside(w, p, t);
    w.party.order = "hold";
    const x = t.x, z = t.z, evs = act(w, p, t, "shove");
    expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(1);
    expect(said(evs, t)).toHaveLength(1);
    expect(t.mind).toBeNull();
  });

  it("일행을 들어 던질 수 있고, 싸움이 나지 않는다", () => {
    const { w, p } = start(), t = join(w, p, "vistra");
    beside(w, p, t);
    act(w, p, t, "grab");
    expect(t.lifted).toBe(p.id);
    const to = { x: 2 * t.x - p.x, z: 2 * t.z - p.z };
    aim(p, { x: p.x + (p.x - to.x) * 3, z: p.z + (p.z - to.z) * 3 });
    w.act(p.id, { kind: "grab" });
    run(w, 90);
    expect(t.lifted).toBe(0);
    expect(t.hp).toBeGreaterThan(0);
    expect(p.mode).toBe("adventure");
  });

  it("아군 오폭을 끄면 던져도 다치지 않는다", () => {
    const { w, p } = start(), t = join(w, p, "vistra"), hp = (w.party.friendly = false, t.hp);
    beside(w, p, t);
    act(w, p, t, "grab");
    aim(p, { x: p.x + 2, z: p.z });
    w.act(p.id, { kind: "grab" });
    run(w, 60);
    expect(t.hp).toBeGreaterThanOrEqual(hp);
  });

  it("커서로 가리키지 않은 일행은 들지 않는다", () => {
    const { w, p } = start(), t = join(w, p, "vistra");
    beside(w, p, t);
    aim(p, { x: p.x + (p.x - t.x) * 3, z: p.z + (p.z - t.z) * 3 });
    w.act(p.id, { kind: "grab" });
    run(w, 3);
    expect(t.lifted).toBe(0);
  });

  it("남은 두 번 참고 세 번째에 돌아선다. 시간이 지나면 잊는다", () => {
    const { w, p } = start(), t = who(w, "brum");
    for (const n of [1, 2]) {
      beside(w, p, t);
      p.bonus = 0;
      const evs = act(w, p, t, "shove");
      expect(said(evs, t), String(n)).toHaveLength(1);
      expect(t.npc).toBe("brum");
      expect(t.sore).toBe(n);
    }
    t.soreAt -= MANNERS.forget;
    beside(w, p, t);
    p.bonus = 0;
    act(w, p, t, "shove");
    expect(t.sore).toBe(1);
    for (let i = 0; i < 2; i++) beside(w, p, t), (p.bonus = 0), act(w, p, t, "shove");
    expect(t.mind?.group.state).toBe("fight");
    expect(w.party.flags.has("brum_foe")).toBe(true);
  });

  it("겁 많은 사람은 싸우지 않고 달아난다", () => {
    const { w, p } = start(), t = who(w, "fibs");
    t.sore = 2;
    t.soreAt = w.tick;
    beside(w, p, t);
    act(w, p, t, "shove");
    expect(t.mind).toBeNull();
    expect(t.away).toBeGreaterThan(0);
    expect(w.party.flags.has("fibs_gone")).toBe(true);
  });

  it("밀려난 사람은 제자리로 걸어 돌아가 하던 대로 있는다", () => {
    const { w, p } = start(), t = who(w, "brum"), x = t.x, z = t.z, sits = t.resting > 0;
    w.fight.d20 = () => 20;
    beside(w, p, t);
    act(w, p, t, "shove");
    run(w, 10);
    expect(Math.hypot(t.x - x, t.z - z)).toBeGreaterThan(0.6);
    run(w, 600, () => !t.home);
    expect(Math.hypot(t.x - x, t.z - z)).toBeLessThan(0.4);
    expect(t.resting > 0).toBe(sits);
  });

  it("들고 돌아다니면 오래 참지 않고, 던지면 바로 싸움이다", () => {
    const { w, p } = start(), t = who(w, "eilda");
    w.fight.d20 = (e) => (e === p ? 20 : 1);
    beside(w, p, t);
    act(w, p, t, "grab");
    expect(t.lifted).toBe(p.id);
    run(w, 200, () => !t.lifted);
    expect(t.lifted).toBe(0);
    expect(t.away).toBeGreaterThan(0);

    const g = start(2), q = who(g.w, "brum");
    g.w.fight.d20 = (e) => (e === g.p ? 20 : 1);
    g.p.sheet = { ...g.p.sheet };
    beside(g.w, g.p, q);
    act(g.w, g.p, q, "grab");
    expect(q.lifted).toBe(g.p.id);
    aim(g.p, { x: g.p.x + 2, z: g.p.z });
    g.w.act(g.p.id, { kind: "grab" });
    run(g.w, 60);
    expect(q.mind?.group.state).toBe("fight");
    expect(q.hp).toBeLessThan(q.maxHp);
  });

  it("덫에 걸린 늑대는 밀리지도 들리지도 않는다", () => {
    const { w, p } = start(), t = who(w, "greyjaw"), x = t.x;
    beside(w, p, t);
    act(w, p, t, "shove");
    expect(t.x).toBeCloseTo(x, 1);
    p.bonus = 0;
    act(w, p, t, "grab");
    expect(t.lifted).toBe(0);
  });

  it("들린 사람은 뛰어서 빠져나온다", () => {
    const { w, p } = start(), b = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
    beside(w, p, b);
    act(w, p, b, "grab");
    expect(b.lifted).toBe(p.id);
    w.act(b.id, { kind: "jump" });
    expect(b.lifted).toBe(0);
    expect(p.hold).toBe(0);
  });

  it("던진 물건에 맞으면 참았다가, 또 맞으면 돌아선다", () => {
    const { w, p } = start(), t = who(w, "brum");
    beside(w, p, t);
    const hit = () => w.fight.crash(p.id, t, t.x, t.z, t.y, 3, 0);
    hit();
    expect(t.npc).toBe("brum");
    expect(t.hp).toBe(t.maxHp);
    hit();
    expect(t.mind).not.toBeNull();
  });

  it("발치에 터진 불과 무거운 돌은 한 번에 돌아서게 하고, 곁을 그슬린 불은 한 번 참는다", () => {
    const a = start(), t = who(a.w, "brum");
    a.w.fight.flame(t.x + 1.1, t.z, 1.2, a.p.id);
    expect(t.npc).toBe("brum");
    a.w.fight.flame(t.x + 0.2, t.z, 1.2, a.p.id);
    expect(t.mind).not.toBeNull();
    const b = start(), u = who(b.w, "brum");
    b.w.fight.crash(b.p.id, u, u.x, u.z, u.y, 3, 0, [3, 6]);
    expect(u.mind).not.toBeNull();
    expect(u.hp).toBeLessThan(u.maxHp);
  });

  it("돌멩이는 힘이 세어도 따끔할 뿐이다", () => {
    const { w, p } = start(), t = who(w, "brum");
    w.fight.provoke(t, p);
    w.fight.crash(p.id, t, t.x, t.z, t.y, 3, 0, [1, 1], false);
    expect(t.maxHp - t.hp).toBe(1);
  });
});
