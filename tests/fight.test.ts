import { describe, expect, it } from "vitest";
import { createAmbushSite } from "../src/maps/ambush-site";
import { Field } from "../src/sim/field";
import type { GameMap, PropInst } from "../src/sim/map";
import { type ItemId, LEVEL_HP, SPARE_GOLD } from "../src/sim/items";
import { Nav } from "../src/sim/nav";
import { PARRY, qualityOf, REST, ROUND_TICKS, SAVE_ROLL_TICKS, STAMINA, STATS, SURPRISE_TICKS, TURN } from "../src/sim/rules";
import { makeShape, uprightBox } from "../src/sim/shape";
import type { InputCmd, Kind, SimEvent } from "../src/sim/types";
import { turnGap, World } from "../src/sim/world";

type Foe = { kind: Kind; x: number; z: number; yaw: number; group: number; carry?: ItemId[]; hide?: boolean };
/** 24 x 24 평지. 플레이어는 (12, 12)에서 시작한다. */
function field(foes: Foe[], props: PropInst[] = [], ledge = 0): GameMap {
  const w = 24, h = 24, zero = Field.constant(w, h, 0);
  return {
    id: "test",
    name: "시험", w, h, base: zero, bounds: Field.from(w, h, (x, z) => Math.min(x - 1, w - 1 - x, z - 1, h - 1 - z)), waterLevel: null,
    cliffs: ledge ? [{ f: Field.from(w, h, (_x, z) => 9 - z), bench: Field.constant(w, h, ledge), rise: Field.constant(w, h, ledge), reach: 60, box: { x0: -1, z0: -1, x1: w + 1, z1: h + 1 } }] : [],
    props, spawn: { x: 12, z: 12 }, ambient: [], foes, paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: w, z0: 0, z1: h },
  };
}
const wall = (x: number, z: number, hx: number, hz: number): PropInst => ({ kind: "crate", variant: 0, x, z, solid: { x, z, yaw: 0, scale: 1, shape: makeShape([uprightBox(hx, 2, hz)], { tall: true }) } });
/** yaw 0은 북쪽(-z)을 본다. */
const NORTH = 0, SOUTH = Math.PI;
const foe = (x: number, z: number, yaw = SOUTH, kind: Kind = "goblin", group = 0): Foe => ({ kind, x, z, yaw, group });

function play(map: GameMap, seed = 1) {
  const w = new World(map, seed), id = w.addPlayer(), log: SimEvent[] = [];
  let input: Partial<InputCmd> = {};
  const me = () => w.ents.get(id)!;
  return {
    w, id, me, log,
    foes: () => [...w.ents.values()].filter((e) => e.mind),
    hold: (i: Partial<InputCmd>) => (input = i),
    run(n: number, until?: () => boolean) {
      for (let i = 0; i < n && !until?.(); i++) {
        w.setInput(id, { mx: 0, mz: 0, run: false, ...input });
        w.step();
        log.push(...w.snapshot().events);
      }
    },
    of: <K extends SimEvent["kind"]>(k: K) => log.filter((e): e is Extract<SimEvent, { kind: K }> => e.kind === k),
  };
}

describe("타격의 질", () => {
  it("방어도를 못 넘으면 스치고, 20이면 치명타다", () => {
    expect(qualityOf(9, 5, 15)).toBe("graze");
    expect(qualityOf(10, 5, 15)).toBe("hit");
    expect(qualityOf(20, 5, 30)).toBe("crit");
  });

  it("닿으면 반드시 피해가 들어가고, 스침은 온전한 피해보다 약하다", () => {
    const sum = { graze: [0, 0], hit: [0, 0], crit: [0, 0] };
    for (let seed = 1; seed <= 120; seed++) {
      const g = play(field([foe(12, 11, NORTH)]), seed);
      g.hold({ attack: true, ax: 12, az: 11 });
      g.run(8);
      const h = g.of("hit")[0];
      expect(h.dmg).toBeGreaterThan(0);
      sum[h.quality][0] += h.dmg;
      sum[h.quality][1]++;
    }
    const avg = (k: keyof typeof sum) => sum[k][0] / sum[k][1];
    expect(avg("graze")).toBeLessThan(avg("hit"));
    expect(avg("hit")).toBeLessThan(avg("crit"));
  });
});

describe("기본 공격", () => {
  it("겨눈 쪽의 가까운 적 하나만 맞는다", () => {
    const g = play(field([foe(12, 11, NORTH), foe(12.3, 10.9, NORTH), foe(12, 13, SOUTH, "goblin", 1)]));
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(8);
    expect(g.of("hit")).toHaveLength(1);
    expect(g.foes()[2].hp).toBe(STATS.goblin.hp);
  });

  it("모험 상태에서는 빈 땅을 눌러도 휘두르지 않고, 무기를 뽑으면 휘두른다", () => {
    const g = play(field([]));
    g.hold({ attack: true, ax: 15, az: 12 });
    g.run(20);
    expect(g.of("windup")).toHaveLength(0);
    g.w.act(g.id, { kind: "draw" });
    g.run(2);
    expect(g.me().mode).toBe("combat");
    g.run(60);
    // 누르고 있으면 셋째까지 이어지고 다시 처음부터
    expect(g.of("windup").slice(0, 4).map((e) => e.blow)).toEqual([0, 1, 2, 0]);
  });

  it("구르기는 휘두르던 것을 끊는다", () => {
    const g = play(field([]));
    g.w.act(g.id, { kind: "draw" });
    g.run(2);
    g.hold({ attack: true, ax: 15, az: 12 });
    g.run(3);
    expect(g.me().act).toBe("attack");
    g.w.act(g.id, { kind: "roll" });
    g.hold({});
    g.run(1);
    expect(g.me().act).toBe("roll");
    expect(g.of("swing")).toHaveLength(0);
  });
});

describe("모험 상태와 전투 상태", () => {
  it("앞에 있으면 들키고, 등 뒤에 가만히 있으면 들키지 않는다", () => {
    const front = play(field([foe(12, 8, SOUTH)])), behind = play(field([foe(12, 10, NORTH)]));
    front.run(60);
    expect(front.me().mode).toBe("combat");
    expect(front.of("initiative")[0].surprise).toBe(false);
    behind.run(40);
    expect(behind.me().mode).toBe("adventure");
  });

  it("벽 뒤에 있으면 보이지 않는다", () => {
    const g = play(field([foe(12, 8, SOUTH)], [wall(12, 10, 3, 0.4)]));
    g.run(60);
    expect(g.me().mode).toBe("adventure");
  });

  it("먼저 덮치면 기습이 되어 적이 잠시 움직이지 못한다", () => {
    const g = play(field([foe(12, 11, NORTH), foe(14, 9, NORTH)]));
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(8);
    expect(g.of("initiative")[0]).toMatchObject({ surprise: true, first: true });
    g.hold({});
    const other = g.foes()[1], x = other.x, z = other.z;
    g.run(SURPRISE_TICKS - 10);
    expect(other.stunned).toBe(true);
    expect(Math.hypot(other.x - x, other.z - z)).toBeLessThan(0.05);
    g.run(40);
    expect(other.stunned).toBe(false);
  });

  it("같은 무리는 함께 덤비고, 다른 무리는 그대로 있다", () => {
    const g = play(field([foe(12, 8, SOUTH), foe(10, 3, NORTH), foe(3, 21, NORTH, "goblin", 1)]));
    g.run(40);
    expect(g.foes().map((e) => e.mode)).toEqual(["combat", "combat", "adventure"]);
  });

  it("모두 쓰러뜨리면 경험치를 받고 모험 상태로 돌아온다", () => {
    const g = play(field([foe(12, 11, NORTH)]));
    g.me().hp = g.me().maxHp = 200;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(300, () => g.of("end").length > 0);
    expect(g.of("end")[0]).toMatchObject({ won: true, xp: STATS.goblin.xp });
    expect(g.me().xp).toBe(STATS.goblin.xp);
    g.hold({});
    g.run(40);
    expect(g.me().mode).toBe("adventure");
  });

  it("보이지 않는 곳에 숨어 버티면 적이 포기하고 제자리로 돌아간다", () => {
    // 오른쪽 아래 구석을 벽으로 막아 두고 그 안으로 옮겨 놓는다
    const g = play(field([foe(12, 8, SOUTH)], [wall(19, 17, 4, 0.4), wall(15, 20, 0.4, 3.4)]));
    g.run(40);
    expect(g.me().mode).toBe("combat");
    g.w.teleport(g.id, 20, 21);
    g.run(600, () => g.of("end").length > 0);
    expect(g.of("end")[0]).toMatchObject({ won: false, xp: 0 });
    g.run(300);
    expect(g.me().mode).toBe("adventure");
    expect(Math.hypot(g.foes()[0].x - 12, g.foes()[0].z - 8)).toBeLessThan(0.7);
  });
});

describe("적의 공격", () => {
  it("다가와 때린다. 구르는 순간에는 맞지 않는다", () => {
    const g = play(field([foe(12, 9, SOUTH)]));
    g.run(400, () => g.of("hit").length > 0);
    expect(g.of("hit")[0].to).toBe(g.id);
    const d = play(field([foe(12, 9, SOUTH)]));
    d.run(400, () => d.foes()[0].swing?.t === STATS.goblin.blows[0].hit - 3);
    d.w.act(d.id, { kind: "roll" });
    d.run(5);
    expect(d.of("hit")).toHaveLength(0);
  });

  it("제대로 맞은 적은 하던 공격이 끊긴다", () => {
    let cut = 0;
    for (let seed = 1; seed < 40; seed++) {
      const g = play(field([foe(12, 11.1, SOUTH)]), seed);
      g.run(300, () => !!g.foes()[0].swing);
      const f = g.foes()[0];
      f.hp = 100;
      g.hold({ attack: true, ax: f.x, az: f.z });
      g.run(6);
      const h = g.of("hit").find((e) => e.to === f.id);
      if (!h) continue;
      expect(!!f.swing).toBe(h.quality === "graze");
      if (h.quality !== "graze") cut++;
    }
    expect(cut).toBeGreaterThan(5);
  });

  it("궁수는 떨어져서 쏘고, 화살은 벽에 막힌다", () => {
    const g = play(field([foe(12, 6.5, SOUTH, "archer")]));
    g.run(300, () => g.of("hit").length > 0);
    expect(g.of("hit").length).toBeGreaterThan(0);
    expect(Math.hypot(g.foes()[0].x - g.me().x, g.foes()[0].z - g.me().z)).toBeGreaterThan(3);
  });

  it("벽을 돌아서 쫓아온다", () => {
    const m = field([foe(12, 8, SOUTH)], [wall(12, 10, 3, 0.4)]), g = play(m);
    g.me().hp = g.me().maxHp = 500;
    // 옆으로 나와 들킨 다음 벽 뒤로 숨는다
    g.w.teleport(g.id, 16.5, 9);
    g.run(90, () => g.me().mode === "combat");
    expect(g.me().mode).toBe("combat");
    g.w.teleport(g.id, 12, 11.4);
    g.run(260, () => g.of("hit").length > 0);
    expect(g.of("hit").length).toBeGreaterThan(0);
  });
});

describe("겨누기", () => {
  it("적은 한순간에 돌아서지 않는다", () => {
    for (let seed = 1; seed <= 8; seed++) {
      const g = play(field([foe(12, 6.5, SOUTH, "archer"), foe(10, 7, SOUTH)]), seed);
      g.me().hp = g.me().maxHp = 900;
      g.run(60);
      const last = new Map(g.foes().map((e) => [e.id, e.yaw]));
      for (let i = 0; i < 500; i++) {
        g.hold({ mx: Math.sin(i * 0.07), mz: Math.cos(i * 0.05), run: true });
        if (i % 40 === 0) g.w.act(g.id, { kind: "roll" });
        g.run(1);
        for (const e of g.foes()) {
          expect(Math.abs(turnGap(last.get(e.id)!, e.yaw))).toBeLessThanOrEqual(e.swing && e.swing.t > 1 ? TURN.melee + 1e-9 : TURN.free + 1e-9);
          last.set(e.id, e.yaw);
        }
      }
    }
  });

  it("조준하는 동안 옆으로 구르면 화살이 빗나간다. 가만히 있으면 맞는다", () => {
    const shots = (dodge: boolean) => {
      let hit = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const g = play(field([foe(12, 6.5, SOUTH, "archer")]), seed);
        g.run(400, () => (g.foes()[0].swing?.t ?? 0) === 12);
        if (dodge) {
          g.hold({ mx: 1 });
          g.run(1);
          g.w.act(g.id, { kind: "roll" });
          g.run(12);
          g.hold({});
        }
        g.run(45);
        hit += g.of("hit").length ? 1 : 0;
      }
      return hit;
    };
    expect(shots(false)).toBeGreaterThan(17);
    expect(shots(true)).toBeLessThan(3);
  });
});

describe("적끼리는 맞지 않는다", () => {
  it("화살과 칼은 제 편을 지나친다", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = play(field([foe(12, 6.5, SOUTH, "archer"), foe(12, 9, SOUTH), foe(11, 8, SOUTH), foe(13, 8, SOUTH, "wolf")]), seed);
      g.me().hp = g.me().maxHp = 9000;
      g.run(900);
      expect(g.of("hit").length).toBeGreaterThan(5);
      expect(g.of("hit").every((e) => e.to === g.id)).toBe(true);
    }
  });
});

describe("늑대", () => {
  it("떨어진 데서 뛰어들어 문다. 옆으로 구르면 피한다", () => {
    const bites = (dodge: boolean) => {
      let n = 0;
      for (let seed = 1; seed <= 20; seed++) {
        const g = play(field([foe(12, 8, SOUTH, "wolf")]), seed);
        g.me().hp = g.me().maxHp = 900;
        g.run(400, () => g.foes()[0].swing?.t === STATS.wolf.blows[0].hit - 7 && g.foes()[0].swing?.n === 0);
        const f = g.foes()[0];
        expect(Math.hypot(f.x - 12, f.z - 12)).toBeGreaterThan(1);
        if (dodge) {
          const s = f.swing!;
          g.hold({ mx: -s.dz, mz: s.dx });
          g.run(1);
          g.w.act(g.id, { kind: "roll" });
        }
        g.run(10);
        n += g.of("hit").length ? 1 : 0;
      }
      return n;
    };
    expect(bites(false)).toBeGreaterThan(17);
    expect(bites(true)).toBeLessThan(3);
  });

  it("곁에 제 편이 있으면 유리함을 받고, 혼자면 받지 못한다", () => {
    const adv = (foes: Foe[]) => {
      const h = [3, 4, 5].flatMap((seed) => {
        const g = play(field(foes), seed);
        g.me().hp = g.me().maxHp = 9000;
        g.run(1500);
        return g.of("hit");
      });
      return h.filter((e) => e.adv).length / h.length;
    };
    expect(adv([foe(12, 9, SOUTH, "wolf")])).toBe(0);
    expect(adv([foe(12, 9, SOUTH, "wolf"), foe(14, 9, SOUTH, "wolf"), foe(10, 9, SOUTH, "wolf")])).toBeGreaterThan(0.1);
  });

  it("제대로 물리면 가끔 넘어지고, 구르면 일찍 일어난다", () => {
    let trips = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const g = play(field([foe(12, 9, SOUTH, "wolf")]), seed);
      g.me().hp = g.me().maxHp = 900;
      g.run(1500, () => g.of("trip").length > 0);
      if (!g.of("trip").length) continue;
      trips++;
      g.hold({ mx: 1 });
      g.run(12);
      expect(g.me().act).toBe("prone");
      g.w.act(g.id, { kind: "roll" });
      g.run(2);
      expect(g.me().act).toBe("roll");
    }
    expect(trips).toBeGreaterThan(5);
  });
});

describe("고블린의 기술", () => {
  const used = (kind: Kind, z: number, ticks = 900) => {
    const n = new Set<number>();
    for (let seed = 1; seed <= 6; seed++) {
      const g = play(field([foe(12, z, SOUTH, kind)]), seed);
      g.me().hp = g.me().maxHp = 9000;
      g.run(ticks);
      for (const e of g.of("swing")) n.add(e.blow);
    }
    return [...n].sort();
  };

  it("근접병은 베기, 되베기, 몸을 던져 찌르기를 쓴다", () => expect(used("goblin", 9)).toEqual([0, 1, 2]));
  it("궁수는 떨어져서 조준 사격과 세 발 연사를 쓴다", () => expect(used("archer", 7)).toEqual([0, 2, 3, 4]));

  it("궁수는 붙으면 활로 밀쳐 내고 물러난다", () => {
    const g = play(field([foe(12, 11.2, SOUTH, "archer")]), 2);
    g.me().hp = g.me().maxHp = 900;
    g.run(120, () => g.of("hit").length > 0);
    expect(g.of("hit")[0].blow).toBe(1);
    g.run(25);
    const f = g.foes()[0];
    expect(Math.hypot(f.x - g.me().x, f.z - g.me().z)).toBeGreaterThan(1.8);
  });
});

describe("고블린 우두머리", () => {
  it("곁의 졸개를 끌어다 한 번 대신 맞히고, 다음 공격은 제가 맞는다", () => {
    const g = play(field([foe(12, 10.8, SOUTH, "boss"), foe(12.6, 10.2, SOUTH)]), 2);
    const [boss, minion] = g.foes();
    g.me().hp = g.me().maxHp = minion.hp = minion.maxHp = 900;
    g.run(60, () => g.of("initiative").length > 0);
    minion.x = boss.x + 0.6;
    minion.z = boss.z;
    g.hold({ attack: true, ax: boss.x, az: boss.z });
    g.run(40, () => g.of("hit").some((e) => e.by === g.id));
    expect(g.of("shield")).toHaveLength(1);
    expect(boss.hp).toBe(STATS.boss.hp);
    expect(minion.hp).toBeLessThan(900);
  });

  it("두 번 잇달아 벤다", () => {
    const g = play(field([foe(12, 11, SOUTH, "boss")]), 4);
    g.me().hp = g.me().maxHp = 900;
    g.run(500, () => g.of("swing").filter((e) => e.by !== g.id).length >= 2);
    expect(g.of("swing").map((e) => e.blow)).toEqual([0, 1]);
  });

  it("뛰어올라 내려선 자리 둘레를 내려찍는다. 자리를 벗어나면 맞지 않는다", () => {
    const go = (flee: boolean) => {
      const g = play(field([foe(12, 9, SOUTH, "boss")]), 6);
      g.me().hp = g.me().maxHp = 900;
      g.run(300, () => g.foes()[0].swing?.n === 2 && !g.foes()[0].grounded);
      const { aim } = g.foes()[0];
      expect(aim).not.toBeNull();
      if (flee) g.hold({ mx: 1, run: true });
      g.run(20, () => g.of("swing").length > 0);
      const at = g.of("swing")[0];
      expect(Math.hypot(at.x - aim!.x, at.z - aim!.z)).toBeLessThan(0.1);
      return g.of("hit").length;
    };
    expect(go(false)).toBe(1);
    expect(go(true)).toBe(0);
  });

  it("호령하면 졸개들이 서두른다. 졸개가 없으면 호령하지 않는다", () => {
    const go = (foes: Foe[]) => {
      const g = play(field(foes), 3);
      g.me().hp = g.me().maxHp = 9000;
      g.run(500, () => g.of("order").length > 0);
      return g;
    };
    const g = go([foe(12, 9, SOUTH, "boss"), foe(9, 7), foe(15, 7)]);
    expect(g.of("order")).toHaveLength(1);
    expect(g.foes().slice(1).every((e) => e.rushing > 0)).toBe(true);
    expect(go([foe(12, 9, SOUTH, "boss")]).of("order")).toHaveLength(0);
  });

  it("쓰러지면 남은 졸개들이 얼어붙는다", () => {
    const g = play(field([foe(12, 11, SOUTH, "boss"), foe(9, 8, SOUTH), foe(15, 8, SOUTH, "archer")]), 5);
    g.foes()[0].hp = 1;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(60, () => g.of("rout").length > 0);
    expect(g.of("rout")).toHaveLength(1);
    expect(g.foes().slice(1).every((e) => e.stunned)).toBe(true);
    g.run(100);
    expect(g.foes().slice(1).every((e) => !e.stunned)).toBe(true);
  });
});

describe("전리품", () => {
  const slain = (carry: ItemId[], seed = 1) => {
    const g = play(field([{ ...foe(12, 11, NORTH), carry }]), seed);
    g.foes()[0].hp = 1;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(10);
    g.hold({});
    return g;
  };

  it("쓰러진 적을 뒤져 한 번만 얻는다. 싸우는 동안에는 안 된다", () => {
    const g = play(field([{ ...foe(12, 11, NORTH), carry: ["scimitar"] }, foe(12, 9, NORTH)]), 1);
    g.foes()[0].hp = 1;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(10);
    g.hold({});
    expect(g.foes()[0].hp).toBe(0);
    g.w.act(g.id, { kind: "loot" });
    expect(g.me().bag).toEqual([]);
    g.w.act(g.id, { kind: "interact" });
    expect(g.me().bag).toEqual([]);
    g.foes()[1].hp = 0;
    g.run(90);
    expect(g.me().mode).toBe("adventure");
    const dead = g.foes()[0];
    g.w.teleport(g.id, dead.x, dead.z + 1);
    g.w.act(g.id, { kind: "loot" });
    g.w.act(g.id, { kind: "loot" });
    g.run(1);
    expect(g.of("loot")).toHaveLength(1);
    expect(g.me().bag).toEqual(["scimitar"]);
    expect(g.me().gold).toBeGreaterThan(0);
  });

  it("시신을 눌러도 뒤진다. 멀면 안 된다", () => {
    const g = slain(["scimitar"]), dead = g.foes()[0];
    g.run(90);
    g.w.teleport(g.id, dead.x, dead.z + 3);
    g.hold({ attack: true, ax: dead.x, az: dead.z });
    g.run(2);
    expect(g.of("loot")).toHaveLength(0);
    g.w.teleport(g.id, dead.x, dead.z + 1);
    g.run(2);
    expect(g.of("loot")).toHaveLength(1);
  });

  it("장비를 바꾸면 숫자가 바뀌고, 이미 가진 것은 금화가 된다", () => {
    const g = slain(["greatsword", "longsword"]);
    g.run(90);
    g.w.teleport(g.id, g.foes()[0].x, g.foes()[0].z + 1);
    g.w.act(g.id, { kind: "loot" });
    expect(g.me().bag).toEqual(["greatsword"]);
    expect(g.me().gold).toBeGreaterThan(SPARE_GOLD);
    g.w.act(g.id, { kind: "equip", item: "greatsword" });
    expect(g.me().gear!.weapon).toBe("greatsword");
    expect(g.me().bag).toEqual(["longsword"]);
    expect(g.me().sheet.dice).toEqual([2, 6]);
    g.w.act(g.id, { kind: "equip", item: "splint" });
    expect(g.me().gear!.armor).toBe("chain");
  });

  it("가벼운 칼은 빠르고 무거운 칼은 느리다", () => {
    const count = (item: ItemId) => {
      const g = play(field([foe(12, 11, NORTH)]), 3);
      g.me().bag = ["scimitar", "greatsword", "longsword"];
      g.w.act(g.id, { kind: "equip", item });
      g.foes()[0].hp = 99999;
      g.me().hp = g.me().maxHp = 99999;
      g.hold({ attack: true, ax: 12, az: 11 });
      g.run(60);
      return g.of("windup").filter((e) => e.by === g.id).length;
    };
    expect(count("scimitar")).toBeGreaterThan(count("longsword"));
    expect(count("longsword")).toBeGreaterThan(count("greatsword"));
  });
});

describe("레벨", () => {
  it("경험치가 차면 오르고 체력이 가득 찬다. 다시 시작해도 남는다", () => {
    const g = play(field([foe(12, 11, NORTH, "boss")]));
    g.me().xp = 100;
    g.me().hp = 5;
    g.foes()[0].hp = 1;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(10);
    g.hold({});
    expect(g.of("level")).toHaveLength(1);
    expect(g.me()).toMatchObject({ level: 2, maxHp: STATS.player.hp + LEVEL_HP, hp: STATS.player.hp + LEVEL_HP });
    g.run(90);
    g.w.act(g.id, { kind: "reset" });
    g.run(1);
    expect(g.me()).toMatchObject({ level: 2, hp: STATS.player.hp + LEVEL_HP });
  });

  it("행동 연쇄는 2레벨부터 전투마다 한 번, 더 빠르고 지치지 않는다", () => {
    const go = (level: number) => {
      const g = play(field([foe(12, 11, NORTH)]), 3);
      g.w.fight.gain(g.me(), level > 1 ? 300 : 0);
      g.foes()[0].hp = 99999;
      g.me().hp = g.me().maxHp = 99999;
      g.hold({ attack: true, ax: 12, az: 11 });
      g.run(3);
      g.w.act(g.id, { kind: "surge" });
      g.w.act(g.id, { kind: "surge" });
      g.run(100);
      return g;
    };
    const one = go(1), two = go(2), blows = (g: typeof one) => g.of("windup").filter((e) => e.by === g.id).length;
    expect(one.of("surge")).toHaveLength(0);
    expect(two.of("surge")).toHaveLength(1);
    expect(blows(two)).toBeGreaterThan(blows(one));
    expect(two.me().stamina).toBe(STAMINA.max);
    expect(one.me().stamina).toBeLessThan(STAMINA.max);
  });
});

describe("타격의 멈춤", () => {
  it("닿는 순간 때린 쪽과 맞은 쪽이 함께 굳고, 구르기로 풀 수 있다", () => {
    const g = play(field([foe(12, 11, NORTH)]));
    g.foes()[0].hp = g.foes()[0].maxHp = 90;
    g.hold({ attack: true, ax: 12, az: 11 });
    g.run(20, () => g.of("hit").length > 0);
    expect(g.me().still && g.foes()[0].still).toBe(true);
    g.w.act(g.id, { kind: "roll" });
    g.run(1);
    expect(g.me().still).toBe(false);
    expect(g.me().act).toBe("roll");
  });
});

describe("스태미나", () => {
  const armed = () => {
    const g = play(field([]));
    g.w.act(g.id, { kind: "draw" });
    g.run(2);
    return g;
  };
  it("모험 상태에서는 달리고 굴러도 닳지 않는다", () => {
    const g = play(field([]));
    g.hold({ mx: 1, run: true });
    g.w.act(g.id, { kind: "roll" });
    g.run(40);
    expect(g.me().stamina).toBe(STAMINA.max);
  });

  it("전투 상태에서는 세 번 구르면 네 번째는 막히고, 쉬면 다시 구른다", () => {
    const g = armed();
    let rolls = 0;
    for (let i = 0; i < 4; i++) {
      // 차오를 틈을 주지 않고 잇달아 구른다
      g.me().cool = 0;
      g.w.act(g.id, { kind: "roll" });
      rolls += g.me().roll > 0 ? 1 : 0;
      g.run(13);
    }
    expect(rolls).toBe(3);
    expect(g.of("tired").length).toBeGreaterThan(0);
    g.run(60);
    g.w.act(g.id, { kind: "roll" });
    expect(g.me().roll).toBeGreaterThan(0);
  });

  it("바닥나면 걷는 빠르기로 떨어지고, 숨을 고르면 다시 달린다", () => {
    const g = armed();
    g.me().stamina = 1;
    g.hold({ mx: 1, run: true });
    g.run(8);
    expect(g.me().winded).toBe(true);
    expect(g.me().speed).toBeLessThan(3.5);
    g.run(45);
    expect(g.me().speed).toBeGreaterThan(5);
  });

  it("바닥나도 공격은 나가지만 느리다", () => {
    const time = (stamina: number) => {
      const g = play(field([foe(12, 11, NORTH)]));
      g.me().stamina = stamina;
      g.w.act(g.id, { kind: "draw" });
      g.me().mode = "combat";
      g.hold({ attack: true, ax: 12, az: 11 });
      let n = 0;
      while (!g.of("hit").length && n < 60) g.run(1), n++;
      return n;
    };
    expect(time(0)).toBeGreaterThan(time(100));
    expect(time(0)).toBeLessThan(14);
  });
});

describe("시야", () => {
  const seen = (f: Foe, props: PropInst[] = []) => {
    const g = play(field([f], props));
    // 플레이어는 남쪽(+z)을 보고 시작한다
    g.run(6);
    return g.foes()[0].seenBy.includes(g.id);
  };
  it("앞에 있는 적은 보이고, 등 뒤나 벽 뒤의 적은 보이지 않는다", () => {
    expect(seen(foe(12, 20, SOUTH))).toBe(true);
    expect(seen(foe(12, 5, NORTH))).toBe(false);
    expect(seen(foe(12, 10, NORTH))).toBe(true);
    expect(seen(foe(12, 20, SOUTH), [wall(12, 16, 3, 0.4)])).toBe(false);
  });

  it("돌아서면 보이고, 다시 등지면 잠시 뒤 사라진다", () => {
    const g = play(field([foe(12, 5, NORTH)]));
    g.me().yaw = NORTH;
    g.run(6);
    expect(g.foes()[0].seenBy).toEqual([g.id]);
    g.me().yaw = SOUTH;
    g.run(10);
    expect(g.foes()[0].seenBy).toEqual([g.id]);
    g.run(30);
    expect(g.foes()[0].seenBy).toEqual([]);
  });

  it("궁수는 근접병보다 멀리 보지만 좁게 본다", () => {
    const found = (kind: Kind, x: number, z: number) => {
      const g = play(field([foe(x, z, SOUTH, kind)]));
      // 두리번거리지 않게 고개를 붙들어 둔다
      for (let i = 0; i < 90 && !g.of("initiative").length; i++) {
        g.foes()[0].yaw = SOUTH;
        g.run(1);
      }
      return g.of("initiative").length > 0;
    };
    // 정면으로 8칸
    expect(found("goblin", 12, 4)).toBe(false);
    expect(found("archer", 12, 4)).toBe(true);
    // 옆으로 비낀 자리 (정면에서 55도쯤)
    expect(found("goblin", 8.3, 9.4)).toBe(true);
    expect(found("archer", 8.3, 9.4)).toBe(false);
  });
});

describe("쓰러짐과 회복", () => {
  it("쓰러지면 한 라운드마다 죽음 내성을 굴려 일어나거나 죽는다", () => {
    const ends = new Set<string>();
    for (let seed = 1; seed <= 12; seed++) {
      const g = play(field([]), seed);
      g.me().hp = 0;
      g.run(ROUND_TICKS * 6);
      const last = g.of("save").at(-1)!;
      ends.add(last.result);
      expect(g.me().hp).toBe(last.result === "up" ? 1 : 0);
    }
    expect([...ends].sort()).toEqual(["dead", "up"]);
  });

  it("죽음 내성의 결과는 주사위가 멈춘 뒤에 적용된다", () => {
    const g = play(field([]), 3);
    g.me().hp = 0;
    g.run(ROUND_TICKS + 30, () => g.of("save").length > 0);
    g.run(SAVE_ROLL_TICKS - 2);
    expect(g.me().saves).toEqual([0, 0]);
    g.run(4);
    expect(g.me().saves[0] + g.me().saves[1] + g.me().hp).toBeGreaterThan(0);
  });

  it("물약은 체력을 채우고, 6초가 지나야 또 마신다", () => {
    const g = play(field([]));
    g.me().hp = 1;
    g.w.act(g.id, { kind: "potion" });
    expect(g.me().hp).toBeGreaterThanOrEqual(5);
    g.me().hp = 1;
    g.w.act(g.id, { kind: "potion" });
    expect(g.me().hp).toBe(1);
    g.run(ROUND_TICKS);
    g.w.act(g.id, { kind: "potion" });
    expect(g.me()).toMatchObject({ potions: 0 });
  });

  it("다시 시작하면 적이 되살아난다. 싸우는 중에는 안 된다", () => {
    const g = play(field([foe(12, 8, SOUTH)]));
    g.run(40);
    g.w.act(g.id, { kind: "reset" });
    expect(g.of("reset")).toHaveLength(0);
    g.me().hp = 0;
    g.w.act(g.id, { kind: "reset" });
    expect(g.me().hp).toBe(STATS.player.hp);
    expect(g.foes()).toHaveLength(1);
    expect(g.foes()[0].mode).toBe("adventure");
  });

  it("높은 데서 떨어지면 다친다", () => {
    const g = play(field([], [], 2.4));
    g.w.teleport(g.id, 12, 8.3);
    g.hold({ mz: 1, run: true });
    g.run(3);
    g.w.act(g.id, { kind: "jump" });
    g.run(40);
    expect(g.of("fallDamage")).toHaveLength(1);
    expect(g.me().hp).toBeLessThan(STATS.player.hp);
  });
});

describe("습격 현장의 적", () => {
  const map = createAmbushSite();
  it("온전한 자리에 서 있고, 시작 지점까지 걸어올 수 있다", () => {
    const w = new World(map), nav = new Nav(w);
    for (const f of map.foes!) {
      expect(w.clear(f.x, f.z, w.floor(f.x, f.z)), `${f.kind} ${f.x},${f.z}`).toBe(true);
      expect(nav.toward(-1, f.x, f.z, w.floor(f.x, f.z), map.spawn.x, map.spawn.z, w.floor(map.spawn.x, map.spawn.z)), `${f.kind} ${f.x},${f.z}`).not.toBeNull();
    }
  });
  it("절벽 바로 밑에 있으면 벽에 붙어 있지 않고 돌아서 올라온다", () => {
    const map = createAmbushSite(), w = new World(map, 77), id = w.addPlayer(), me = w.ents.get(id)!, foes = [...w.ents.values()].filter((e) => e.mind);
    const g = foes.find((e) => e.kind === "goblin" && e.z < 16)!;
    for (const e of foes) if (e !== g) e.hp = 0;
    w.teleport(id, 22.64, 11.36);
    me.hp = me.maxHp = 9999;
    (g.x = 22.8), (g.z = 12.3), (g.y = w.floor(22.8, 12.3));
    expect(me.y - g.y).toBeGreaterThan(1.5);
    // 혼자 남았다고 빌지 않게 한다
    g.mind!.begged = true;
    let hit = false;
    for (let i = 0; i < 900 && !hit; i++) {
      w.step();
      hit = w.snapshot().events.some((e) => e.kind === "hit" && e.to === id);
    }
    expect(hit).toBe(true);
  });

  it("시작하자마자 들키지는 않는다", () => {
    for (let seed = 1; seed <= 6; seed++) {
      const g = play(map, seed);
      g.run(900);
      expect(g.me().mode, `씨앗 ${seed}`).toBe("adventure");
    }
  });
});

describe("은신", () => {
  it("숨어서 등 뒤로 다가가 치면 기습이 되고, 치는 순간 은신이 풀린다", () => {
    const g = play(field([foe(12, 6, NORTH)]), 3);
    g.w.act(g.id, { kind: "sneak" });
    g.hold({ mz: -1 });
    g.run(200, () => g.me().z < 7.1);
    expect(g.me().sneak).toBe(true);
    expect(g.of("initiative")).toHaveLength(0);
    g.hold({ attack: true, ax: 12, az: 6 });
    g.run(20);
    expect(g.of("initiative")[0].surprise).toBe(true);
    expect(g.me().sneak).toBe(false);
  });

  it("숨으면 걸을 때보다 느리고, 달리기를 눌러도 빨라지지 않는다", () => {
    const g = play(field([]));
    g.hold({ mz: -1, run: true });
    g.w.act(g.id, { kind: "sneak" });
    g.run(30);
    expect(g.me().speed).toBeGreaterThan(0.5);
    expect(g.me().speed).toBeLessThan(2.5);
  });

  it("무리마다 한 번만 굴리고, 성공하면 앞에서도 늦게 들킨다", () => {
    const seenAt = (sneak: boolean, ok: boolean | null) => {
      const ts: number[] = [];
      for (let seed = 1; seed <= 40; seed++) {
        const g = play(field([foe(12, 7.7, SOUTH), foe(13, 7.7, SOUTH)]), seed);
        if (sneak) g.w.act(g.id, { kind: "sneak" });
        g.run(300, () => g.of("initiative").length > 0);
        expect(g.of("stealth").length).toBeLessThanOrEqual(1);
        if (ok === null || g.of("stealth")[0]?.ok === ok) ts.push(g.w.tick);
      }
      return ts.reduce((a, b) => a + b, 0) / ts.length;
    };
    const plain = seenAt(false, null), good = seenAt(true, true), bad = seenAt(true, false);
    expect(good).toBeGreaterThan(bad * 1.5);
    expect(bad).toBeGreaterThanOrEqual(plain);
  });

  it("싸우는 중에는 숨을 수 없다", () => {
    const g = play(field([foe(12, 10, SOUTH)]));
    g.run(200, () => g.of("initiative").length > 0);
    g.w.act(g.id, { kind: "sneak" });
    expect(g.me().sneak).toBe(false);
  });

  it("숨은 적은 보고 있어도 보이지 않다가, 코앞이면 드러난다", () => {
    const g = play(field([{ ...foe(12, 9, NORTH), hide: true }]));
    g.me().yaw = NORTH;
    g.foes()[0].mind!.search = 1e9;
    g.run(20);
    expect(g.w.snapshot().entities.find((e) => e.kind === "goblin")!.seenBy).not.toContain(g.id);
    g.hold({ mz: -1 });
    g.run(60, () => g.of("spot").length > 0);
    expect(g.of("spot")[0].die).toBe(0);
    g.run(2);
    expect(g.w.snapshot().entities.find((e) => e.kind === "goblin")!.seenBy).toContain(g.id);
  });
});

describe("받아치기", () => {
  /** 적의 공격이 닿기 before틱 전에 누른다. */
  const duel = (before: number, seed = 1, kind: Kind = "goblin") => {
    const g = play(field([foe(12, 10.8, SOUTH, kind)]), seed), blows = STATS[kind].blows;
    let pressed = -1;
    for (let i = 0; i < 600 && !g.of("hit").length && !g.of("parry").length; i++) {
      const s = g.foes()[0].swing;
      if (pressed < 0 && s && !blows[s.n].cry && s.t === blows[s.n].hit - before) (pressed = i), g.w.act(g.id, { kind: "parry" });
      g.run(1);
    }
    return g;
  };

  it("맞기 직전에 누르면 피해 없이 막고, 때린 적이 빈틈을 보인다", () => {
    const g = duel(4);
    expect(g.of("parry")).toHaveLength(1);
    expect(g.of("hit")).toHaveLength(0);
    expect(g.me().hp).toBe(g.me().maxHp);
    expect(g.foes()[0].stunned).toBe(true);
    expect(g.me().react).toBeGreaterThan(ROUND_TICKS - 5);
    g.w.act(g.id, { kind: "parry" });
    expect(g.me().parry).toBe(0);
    g.run(PARRY.daze + 5);
    expect(g.foes()[0].stunned).toBe(false);
  });

  it("너무 일찍 누르면 맞는다", () => {
    const g = duel(PARRY.window + 5);
    expect(g.of("parry")).toHaveLength(0);
    expect(g.of("hit").length).toBeGreaterThan(0);
  });

  it("화살도 쳐 낸다", () => {
    const g = play(field([foe(12, 6, SOUTH, "archer")]));
    g.run(900, () => {
      if (g.w.snapshot().shots.some((s) => !s.stuck && Math.hypot(s.x - 12, s.z - 12) < 2)) g.w.act(g.id, { kind: "parry" });
      return g.of("parry").length + g.of("hit").length > 0;
    });
    expect(g.of("parry")[0]?.arrow).toBe(true);
    expect(g.me().hp).toBe(g.me().maxHp);
  });
});

describe("짧은 휴식", () => {
  it("끝까지 쉬면 레벨만큼 히트 다이스를 굴려 회복하고 횟수가 준다", () => {
    const g = play(field([]));
    g.me().hp = 1;
    g.me().level = 2;
    g.w.act(g.id, { kind: "rest" });
    g.run(REST.ticks + 2);
    const r = g.of("rested")[0];
    expect(r.dice).toHaveLength(2);
    expect(g.me().hp).toBe(Math.min(g.me().maxHp, 1 + r.dice[0] + r.dice[1] + 2 * REST.mod));
    expect(g.me().rests).toBe(REST.times - 1);
  });

  it("움직이면 그만두고 횟수는 줄지 않는다", () => {
    const g = play(field([]));
    g.me().hp = 1;
    g.w.act(g.id, { kind: "rest" });
    g.run(30);
    g.hold({ mx: 1 });
    g.run(5);
    expect(g.me().resting).toBe(0);
    expect(g.me().hp).toBe(1);
    expect(g.me().rests).toBe(REST.times);
    expect(g.of("rest").map((e) => e.why)).toEqual(["start", "stop"]);
  });

  it("적이 가깝거나 체력이 가득하면 쉴 수 없다", () => {
    const g = play(field([foe(12, 8, NORTH)]));
    g.w.act(g.id, { kind: "rest" });
    g.me().hp = 1;
    g.w.act(g.id, { kind: "rest" });
    g.run(1);
    expect(g.of("rest").map((e) => e.why)).toEqual(["full", "near"]);
  });
});
