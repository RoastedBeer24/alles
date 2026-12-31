import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { solidFor, placeFor } from "../src/maps/solids";
import { BUFFS, CLASSES, type ClassId, SKILLS, type SkillId } from "../src/sim/classes";
import { Field } from "../src/sim/field";
import { ABILS, BUDGET, DEFAULT_HERO, type Hero, modOf, RACES, rollScores, spent } from "../src/sim/hero";
import { canUse, gearFor, LEVEL_XP, maxHpOf, sheetOf } from "../src/sim/items";
import type { GameMap, PropInst } from "../src/sim/map";
import { ROUND_TICKS, SHOVE, STATS } from "../src/sim/rules";
import { Dice } from "../src/sim/rng";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";

type Foe = { kind: Kind; x: number; z: number; yaw: number; group: number };
function field(foes: Foe[] = [], props: PropInst[] = [], ledge = 0, wet = false): GameMap {
  const w = 24, h = 24, zero = Field.constant(w, h, 0);
  return {
    // wet이면 z < 10 이 얕은 물이다
    id: "test",
    name: "시험", w, h, base: wet ? Field.from(w, h, (_x, z) => Math.max(-0.1, Math.min(0, (z - 10) * 0.2))) : zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: wet ? -0.02 : null,
    // ledge면 z > 9 가 높은 쪽이다
    cliffs: ledge ? [{ f: Field.from(w, h, (_x, z) => z - 9), bench: Field.constant(w, h, ledge), rise: Field.constant(w, h, ledge), reach: 60, box: { x0: -1, z0: -1, x1: w + 1, z1: h + 1 } }] : [],
    props, spawn: { x: 12, z: 12 }, ambient: [], foes, paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const foe = (x: number, z: number, kind: Kind = "goblin", group = 0, yaw = 0): Foe => ({ kind, x, z, yaw, group });
const loose = (kind: string, x: number, z: number): PropInst => {
  const place = { ...placeFor(kind, 0, x, z, false)!, x, z };
  return { kind, variant: 0, x, z, place, solid: solidFor(kind, 0, x, z, place), loose: true };
};
const hero = (cls: ClassId, more: Partial<Hero> = {}): Hero => {
  const c = CLASSES[cls], abil = { ...c.base };
  abil[c.boost[0]] += 2;
  abil[c.boost[1]] += 1;
  return { ...DEFAULT_HERO, cls, abil, race: "human", ...more };
};
function play(map: GameMap, h?: Hero, seed = 1) {
  const w = new World(map, seed), id = w.addPlayer(h), log: SimEvent[] = [];
  let input: Partial<InputCmd> = {};
  return {
    w, id, log, me: () => w.ents.get(id)!, foes: () => [...w.ents.values()].filter((e) => e.mind), things: () => [...w.things.all.values()],
    hold(i: Partial<InputCmd>) {
      input = i;
      // 겨눈 쪽을 본다. 보이지 않는 적은 고를 수 없다
      const e = w.ents.get(id)!;
      if (i.ax !== undefined && !i.mx && !i.mz) e.yaw = Math.atan2(e.x - i.ax, e.z - i.az!);
    },
    run(n: number, until?: () => boolean) {
      for (let i = 0; i < n && !until?.(); i++) {
        w.setInput(id, { mx: 0, mz: 0, run: false, ...input });
        w.step();
        log.push(...w.snapshot().events);
      }
    },
    act(a: Parameters<World["act"]>[1]) {
      w.setInput(id, { mx: 0, mz: 0, run: false, ...input });
      w.act(id, a);
    },
    of: <K extends SimEvent["kind"]>(k: K) => log.filter((e): e is Extract<SimEvent, { kind: K }> => e.kind === k),
  };
}
const CLS = Object.keys(CLASSES) as ClassId[];

describe("캐릭터 만들기", () => {
  it("클래스마다의 기본 능력치는 27점 안이고, 처음 장비를 다룰 수 있다", () => {
    for (const c of CLS) {
      expect(spent(CLASSES[c].base), c).toBe(BUDGET);
      expect(ABILS.every((a) => CLASSES[c].base[a] >= 8 && CLASSES[c].base[a] <= 15)).toBe(true);
      const g = gearFor(hero(c));
      for (const i of Object.values(g)) if (i) expect(canUse(hero(c), i), `${c} ${i}`).toBe(true);
    }
  });

  it("아무것도 고르지 않은 주인공은 표에 적힌 파이터와 같다", () => {
    const s = sheetOf("player", 1, gearFor(DEFAULT_HERO)), t = STATS.player;
    expect([s.ac, s.hit, s.mod, s.dice, s.reach, maxHpOf(DEFAULT_HERO, 1)]).toEqual([t.ac, t.hit, t.mod, t.dice, t.reach, t.hp]);
  });

  it("클래스마다 체력과 방어도가 다르고, 상식적인 범위에 있다", () => {
    for (const c of CLS) {
      const h = hero(c), s = sheetOf("player", 1, gearFor(h), h);
      expect(maxHpOf(h, 1), c).toBeGreaterThanOrEqual(7);
      expect(s.ac, c).toBeGreaterThanOrEqual(12);
      expect(s.ac, c).toBeLessThanOrEqual(18);
      expect(s.hit, c).toBeGreaterThanOrEqual(3);
      expect(s.skills.length, c).toBeGreaterThan(0);
    }
  });

  it("능력치 굴림은 3에서 18 사이이고, 씨앗이 같으면 같다", () => {
    const a = rollScores(new Dice(5));
    expect(a).toEqual(rollScores(new Dice(5)));
    expect(a.every((n) => n >= 3 && n <= 18)).toBe(true);
    expect(modOf(8)).toBe(-1);
    expect(modOf(15)).toBe(2);
  });

  it("위저드는 갑옷을 입지 못한다", () => {
    const g = play(field(), hero("wizard"));
    g.me().bag = ["splint"];
    g.act({ kind: "equip", item: "splint" });
    g.run(1);
    expect(g.me().gear!.armor).toBe("robe");
    expect(g.of("refuse")[0].why).toBe("class");
  });
});

describe("기술", () => {
  it("열두 클래스의 모든 기술이 3레벨에서 탈 없이 나간다", () => {
    for (const c of CLS)
      for (const race of ["human", "dragonborn"] as const) {
        const h = hero(c, { race }), n = CLASSES[c].skills.length + 1;
        for (let k = 0; k <= n; k++) {
          const g = play(field([foe(12, 10.7), foe(12.6, 10.4)]), h, k + 3);
          g.me().xp = LEVEL_XP[2];
          g.w.fight.gain(g.me(), 0);
          g.me().hp = 5;
          g.hold({ ax: 12, az: 10.7 });
          g.run(8);
          g.act(k === n ? { kind: "bonus" } : { kind: "skill", n: k });
          g.run(60);
          expect(Number.isFinite(g.me().x) && Number.isFinite(g.me().hp), `${c} ${k}`).toBe(true);
          const id = k === n ? CLASSES[c].bonus : g.me().sheet.skills[k];
          if (id && id !== "surge") expect(g.of("art").some((e) => e.id === id), `${c} ${id}`).toBe(true);
        }
      }
  });

  it("슬롯을 다 쓰면 주문이 나가지 않고, 쉬면 돌아온다", () => {
    const g = play(field([foe(12, 6)]), hero("wizard"));
    g.hold({ ax: 14, az: 20 });
    for (let i = 0; i < 3; i++) g.act({ kind: "skill", n: 0 }), g.run(100);
    expect(g.of("art").filter((e) => e.id === "missile").length).toBe(2);
    expect(g.of("refuse").some((e) => e.why === "slot")).toBe(true);
    g.w.fight.cast.recover(g.me());
    expect(g.me().slots).toBe(1);
  });

  it("터지는 주문은 상대가 없으면 가리킨 바닥에 떨어진다", () => {
    const g = play(field([foe(12, 6)]), hero("wizard")), x = g.me().x + 3, z = g.me().z + 2;
    g.w.fight.clearFoes();
    g.hold({ ax: x, az: z });
    g.act({ kind: "skill", n: 2 });
    g.run(60);
    const b = g.of("burst")[0];
    expect(Math.hypot(b.x - x, b.z - z)).toBeLessThan(0.5);
  });

  it("마법 화살은 빗나가지 않고 셋 다 맞는다", () => {
    const g = play(field([foe(12, 7)]), hero("wizard"));
    g.foes()[0].hp = 60;
    g.hold({ ax: 12, az: 7 });
    g.run(8);
    g.act({ kind: "skill", n: 0 });
    g.run(90);
    expect(g.of("harm").filter((e) => e.type === "역장")).toHaveLength(3);
  });

  it("분노하면 물리 피해를 절반만 받고, 가까이서 더 세게 때린다", () => {
    const g = play(field(), hero("barbarian"));
    g.act({ kind: "bonus" });
    g.run(20);
    expect(g.me().buffs.has("rage")).toBe(true);
    const was = g.me().hp;
    g.w.fight.harm(null, g.me(), 8, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    expect(g.me().hp).toBe(was - 4);
  });

  it("집중은 하나만 유지되고, 크게 맞으면 깨진다", () => {
    const g = play(field([foe(12, 9)]), hero("warlock"), 2);
    g.hold({ ax: 12, az: 9 });
    g.run(6);
    g.act({ kind: "bonus" });
    g.run(12);
    expect(g.foes()[0].buffs.get("mark")?.by).toBe(g.id);
    g.me().hp = g.me().maxHp = 200;
    g.w.fight.harm(null, g.me(), 90, "불", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    expect(g.me().focus).toBeNull();
    expect(g.foes()[0].buffs.has("mark")).toBe(false);
  });

  it("얽어매기에 걸리면 걷지 못한다", () => {
    let held = 0;
    for (let seed = 1; seed < 12; seed++) {
      const g = play(field([foe(12, 6.5)]), hero("druid"), seed);
      g.hold({ ax: 12, az: 6.5 });
      g.run(8);
      g.act({ kind: "skill", n: 1 });
      g.run(20);
      const e = g.foes()[0];
      if (!e.buffs.has("held")) continue;
      held++;
      const z = e.z;
      g.run(40);
      expect(Math.abs(e.z - z)).toBeLessThan(0.05);
    }
    expect(held).toBeGreaterThan(3);
  });

  it("안개 걸음은 사이의 벽을 지나친다", () => {
    const g = play(field(), hero("wizard"));
    g.me().xp = LEVEL_XP[2];
    g.w.fight.gain(g.me(), 0);
    g.hold({ ax: 12, az: 4 });
    g.act({ kind: "skill", n: 3 });
    g.run(8);
    expect(g.me().z).toBeCloseTo(12 - 5.5, 1);
  });

  it("활과 캔트립은 멀리 있는 적을 맞힌다", () => {
    for (const c of ["ranger", "wizard", "sorcerer", "warlock"] as const) {
      const g = play(field([foe(12, 6)]), hero(c));
      g.hold({ ax: 12, az: 6 });
      g.run(6);
      g.hold({ ax: 12, az: 6, attack: true });
      g.run(75);
      expect(g.of("hit").length, c).toBeGreaterThan(0);
      expect(g.of("hit")[0].arrow).toBe(true);
    }
  });

  it("하프오크는 한 번 버티고, 티플링은 불을 절반만 받는다", () => {
    const o = { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 };
    const a = play(field(), hero("fighter", { race: "halforc" }));
    a.w.fight.harm(null, a.me(), 99, "불", o);
    expect(a.me().hp).toBe(1);
    a.w.fight.harm(null, a.me(), 99, "불", o);
    expect(a.me().hp).toBe(0);
    const b = play(field(), hero("fighter", { race: "tiefling" })), was = b.me().hp;
    b.w.fight.harm(null, b.me(), 6, "불", o);
    expect(b.me().hp).toBe(was - 3);
  });

  it("모든 기술과 효과에 이름과 설명이 있다", () => {
    for (const d of Object.values(SKILLS)) expect(d.name && d.note && d.len >= d.hit).toBeTruthy();
    for (const d of Object.values(BUFFS)) expect(d.name && d.note).toBeTruthy();
    for (const c of CLS) for (const s of [...CLASSES[c].skills, CLASSES[c].bonus] as SkillId[]) expect(SKILLS[s]).toBeTruthy();
    expect(Object.keys(RACES)).toHaveLength(10);
  });
});

describe("밀기", () => {
  it("이기면 멀리 밀려나고, 못 이기면 비틀거리기만 한다", () => {
    const far: Record<string, number[]> = { true: [], false: [] };
    for (let seed = 1; seed <= 24; seed++) {
      const g = play(field([foe(12, 11)]), undefined, seed), z = g.foes()[0].z;
      g.hold({ ax: 12, az: 11 });
      g.act({ kind: "shove" });
      g.run(20);
      const e = g.of("shove")[0];
      expect(e.to).toBe(g.foes()[0].id);
      expect(e.ok).toBe(e.die + e.bonus >= e.dc);
      far[String(e.ok)].push(z - g.foes()[0].z);
    }
    expect(Math.min(...far.true)).toBeGreaterThan(SHOVE.dist * 0.8);
    if (far.false.length) expect(Math.max(...far.false)).toBeLessThan(0.8);
  });

  it("절벽 끝에서 밀면 떨어져서 다친다", () => {
    let fell = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = play(field([foe(12, 9.9)], [], 4), undefined, seed), e = g.foes()[0];
      g.w.teleport(g.id, 12, 10.9);
      g.hold({ ax: 12, az: 9.9 });
      g.act({ kind: "shove" });
      g.run(60);
      if (!g.of("shove")[0].ok) continue;
      expect(e.y).toBeLessThan(0.1);
      expect(g.log.some((q) => q.kind === "fallDamage" && q.by === e.id)).toBe(true);
      fell++;
    }
    expect(fell).toBeGreaterThan(5);
  });

  it("한 라운드에 한 번이고, 통은 밀려 미끄러진다", () => {
    const g = play(field([], [loose("barrel", 12, 11.2)])), t = g.things()[0], z = t.z;
    g.hold({ ax: 12, az: 11 });
    g.act({ kind: "shove" });
    g.run(60);
    expect(z - t.z).toBeGreaterThan(1);
    expect(t.state).toBe("rest");
    expect(g.w.floor(t.x, t.z)).toBeGreaterThan(0.4);
    expect(g.w.floor(12, z)).toBe(0);
    expect(g.me().bonus).toBeLessThan(ROUND_TICKS);
  });
});

describe("들고 던지기", () => {
  it("들었다가 내려놓으면 다시 부딪히는 물건이 된다", () => {
    const g = play(field([], [loose("crate", 12, 11)]));
    g.act({ kind: "interact" });
    g.run(3);
    expect(g.w.snapshot().entities[0].hold).toBe(null);
    g.act({ kind: "grab" });
    g.run(3);
    expect(g.w.snapshot().entities[0].hold).toBe("crate");
    expect(g.w.floor(12, 11)).toBe(0);
    g.act({ kind: "interact" });
    g.run(3);
    const t = g.things()[0];
    expect(t.state).toBe("rest");
    expect(g.w.floor(t.x, t.z)).toBeGreaterThan(0.3);
  });

  it("던지면 겨눈 자리의 적이 맞고 통은 부서진다", () => {
    const g = play(field([foe(12, 8)], [loose("barrel", 12, 13)]));
    g.act({ kind: "grab" });
    g.run(3);
    g.hold({ ax: 12, az: 8, attack: true });
    g.run(40);
    expect(g.of("toss")).toHaveLength(1);
    expect(g.of("shatter")).toHaveLength(1);
    expect(g.of("harm").some((e) => e.to === g.foes()[0].id && e.dmg > 0)).toBe(true);
    expect(g.things()).toHaveLength(0);
  });

  it("때리면 부서진다", () => {
    const g = play(field([], [loose("crate", 12, 11)]));
    g.act({ kind: "draw" });
    g.hold({ ax: 12, az: 11, attack: true });
    g.run(120, () => !g.things().length);
    expect(g.of("shatter")).toHaveLength(1);
    expect(g.w.floor(12, 11)).toBe(0);
  });

  it("처음으로 되돌리면 부서진 물건도 돌아온다", () => {
    const g = play(field([], [loose("crate", 12, 11)]));
    g.w.things.shatter(g.things()[0], 0, null);
    expect(g.things()).toHaveLength(0);
    g.act({ kind: "reset" });
    expect(g.things()).toHaveLength(1);
    expect(g.w.floor(12, 11)).toBeGreaterThan(0.3);
  });
});

describe("바닥 효과", () => {
  const kinds = (g: ReturnType<typeof play>) => g.w.ground.list.map((p) => p.kind);

  it("기름에 불이 닿으면 타오르고, 이어진 기름으로 번진다", () => {
    const g = play(field());
    g.w.ground.add("oil", 6, 6, 1.5, 900, 0);
    g.w.ground.add("oil", 8.4, 6, 1.5, 900, 0);
    g.w.ground.touch("불", 5, 6, 0.4, 0);
    expect(kinds(g)).toEqual(["fire", "oil"]);
    g.run(20);
    expect(kinds(g)).toEqual(["fire", "fire"]);
  });

  it("기름통에 불이 붙으면 잠깐 뒤에 터져 둘레를 다치게 한다", () => {
    const g = play(field([foe(12, 6)], [loose("oil", 12, 7)]));
    g.w.ground.touch("불", 12, 7, 0.3, g.id);
    expect(g.of("explode")).toHaveLength(0);
    g.run(14);
    expect(g.of("explode")).toHaveLength(1);
    expect(g.of("harm").some((e) => e.to === g.foes()[0].id && e.type === "불")).toBe(true);
    expect(kinds(g)).toContain("fire");
  });

  it("물은 불을 끄고, 얼고, 번개를 흘린다", () => {
    const g = play(field());
    g.w.ground.add("fire", 6, 6, 1.2, 240, 0);
    g.w.ground.add("water", 6.5, 6, 1.5, 900, 0);
    g.run(1);
    expect(kinds(g)).toEqual(["water"]);
    g.w.ground.touch("번개", 6.5, 6, 0.3, 0);
    expect(kinds(g)).toEqual(["shock"]);
    g.run(130);
    expect(kinds(g)).toEqual(["water"]);
    g.w.ground.touch("냉기", 6.5, 6, 0.3, 0);
    expect(kinds(g)).toEqual(["ice"]);
    g.w.ground.touch("불", 6.5, 6, 0.3, 0);
    expect(kinds(g)).toEqual(["water"]);
  });

  it("개울에서는 불이 붙지 않고, 번개가 흐른다", () => {
    const g = play(field([], [], 0, true));
    g.w.ground.add("fire", 12, 6, 1.2, 240, 0);
    expect(kinds(g)).toEqual([]);
    g.w.ground.touch("번개", 12, 6, 0.3, 0);
    expect(kinds(g)).toEqual(["shock"]);
    g.w.teleport(g.id, 12.5, 6);
    const was = g.me().hp;
    g.run(3);
    expect(g.me().hp).toBeLessThan(was);
  });

  it("불 위에 서 있으면 데고, 적은 제 발로 들어가지 않는다", () => {
    const g = play(field([foe(12, 6, "goblin", 0, Math.PI)])), e = g.foes()[0];
    g.w.ground.add("fire", 12, 9, 1.4, 900, 0);
    g.run(200);
    expect(g.of("harm").filter((q) => q.to === e.id)).toHaveLength(0);
    const h = play(field());
    h.w.ground.add("fire", 12, 12, 1, 240, 0);
    h.run(3);
    expect(h.of("harm")).toHaveLength(1);
  });

  it("얼음 위에서 뛰면 미끄러질 수 있다", () => {
    let slips = 0;
    for (let seed = 1; seed < 12; seed++) {
      const g = play(field(), undefined, seed);
      g.w.ground.add("water", 12, 9, 2, 900, 0);
      g.w.ground.touch("냉기", 12, 9, 1, 0);
      g.hold({ mz: -1, run: true });
      g.run(30);
      slips += g.of("slip").length;
    }
    expect(slips).toBeGreaterThan(2);
  });
});

it("같은 입력이면 모든 클래스에서 같은 결과가 나온다", () => {
  for (const c of ["wizard", "druid", "rogue"] as const) {
    const once = () => {
      const g = play(createAmbushSite(), hero(c), 7);
      for (let i = 0; i < 12; i++) {
        g.hold({ mx: Math.cos(i), mz: Math.sin(i), run: i % 2 === 0, ax: 16 + i, az: 26, attack: i % 3 === 0 });
        g.act(i % 4 === 0 ? { kind: "shove" } : i % 4 === 1 ? { kind: "skill", n: i % 3 } : i % 4 === 2 ? { kind: "flask" } : { kind: "interact" });
        g.run(20);
      }
      return JSON.stringify(g.w.snapshot());
    };
    expect(once()).toBe(once());
  }
});

describe("이펙트의 때", () => {
  it("모으는 앞부분을 건너뛰어, 피해가 들어가는 순간에 터진다", async () => {
    const { LEAD } = await import("../src/render/fx"), { createFx, createFrame, clearFrame } = await import("pixelfx");
    const names = new Set(Object.values(SKILLS).flatMap((d) => (d.form.kind === "burst" || d.form.kind === "ring") && d.form.fx.includes("/") && !d.form.fx.startsWith("alles/") ? [d.form.fx] : []));
    for (const n of [...names, "nature/healing-bloom"]) {
      const mod = await import(/* @vite-ignore */ `pixelfx/fx/${n}`), [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin, fx = createFx(mod, { seed: 3 }), f = createFrame(w, h, -ox, -oy), lead = LEAD[n] ?? 0;
      const glow: number[] = [];
      for (let t = 0; t < lead + 0.8; t += 1 / 30) {
        fx.update(1 / 30), clearFrame(f), fx.draw(f);
        let s = 0;
        for (let k = 0; k < f.light.length; k += 7) s += (f.light[k] & 255) + ((f.light[k] >>> 8) & 255) + ((f.light[k] >>> 16) & 255) + (f.color[k] >>> 24);
        glow.push(s);
      }
      const at = Math.round(lead * 30);
      expect(Math.max(...glow.slice(at, at + 8)) / Math.max(...glow), n).toBeGreaterThan(0.45);
    }
  }, 20_000);
});
