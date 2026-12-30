import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mapOf } from "../src/maps";
import { chartOf, readChart, writeChart } from "../src/sim/chart";
import { DEFAULT_HERO } from "../src/sim/hero";
import { inBounds, inRock } from "../src/sim/map";
import { moved, restore, saveOf, tidySave, type Save } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { World } from "../src/sim/world";
import { goalOf, type Has, QUESTS, stateOf } from "../src/story/quests";
import { TELLS } from "../src/story/tells";

const start = (id: "wilds" | "lair" | "camp" = "wilds") => {
  const w = new World(mapOf(id), 3), p = w.ents.get(w.addPlayer(DEFAULT_HERO))!;
  return { w, p };
};
/** 깃발을 세우고 기록이 적히게 한다. */
const say = (w: World, ...flags: string[]) => {
  for (const f of flags) f[0] === "~" ? w.party.done.add(f) : w.party.flags.add(f);
  w.events = [];
  w.tale.write();
  return w.events.filter((e): e is SimEvent & { kind: "quest" } => e.kind === "quest").map((e) => `${e.quest}:${e.state}`);
};
/** 조건이 묻는 이름을 모두 모은다. 있다고도, 없다고도 답해 본다. */
const asked = () => {
  const out = new Set<string>(), probes: Has[] = [];
  for (const mode of [() => true, () => false, (n: string) => n.length % 2 === 0, (n: string) => n.endsWith("_met"), (n: string) => !n.endsWith("_dead") && !n.endsWith("_gone")])
    probes.push((...names) => (names.forEach((n) => out.add(n)), names.every(mode)));
  for (const q of Object.values(QUESTS)) for (const c of [...q.entries, ...q.goals]) for (const h of probes) c.if(h);
  return out;
};

describe("임무 기록의 글", () => {
  it("조건이 묻는 깃발은 모두 이야기 어딘가에서 선다", () => {
    const src = [...readdirSync("src/story"), ...readdirSync("src/sim"), ...readdirSync("src/maps")].filter((f) => f.endsWith(".ts") && f !== "quests.ts")
      .map((f) => ["src/story/", "src/sim/", "src/maps/"].flatMap((d) => { try { return [readFileSync(d + f, "utf8")]; } catch { return []; } }).join("\n")).join("\n");
    const bad: string[] = [];
    for (const n of asked()) {
      if (n[0] === "~") {
        const t = TELLS[n.slice(1)];
        if (!t || !(t.lines || t.hail)) bad.push(n);
        continue;
      }
      // 사람의 죽음과 떠남은 규칙이 이름을 붙여 세운다
      if (/_(dead|gone|spared)$/.test(n) || src.includes(`"${n}"`) || (n.startsWith("beat_") && src.includes(`band: "${n.slice(5)}"`))) continue;
      bad.push(n);
    }
    expect(bad).toEqual([]);
  });

  it("표시가 가리키는 자리는 맵에 있고, 걸어갈 수 있는 곳 가까이 있다", () => {
    for (const q of Object.values(QUESTS)) for (const g of q.goals) for (const at of g.at ?? []) {
      const [m, id] = at.split(":");
      expect(mapOf(m as "wilds").places!.some((p) => p.id === id), at).toBe(true);
    }
    for (const id of ["wilds", "low", "lair", "camp"] as const) {
      const m = mapOf(id), ids = m.places!.map((p) => p.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const p of m.places!) {
        let near = false;
        for (let r = 0; r < 5 && !near; r += 0.5) for (let a = 0; a < 12; a++) near ||= inBounds(m, p.x + Math.cos(a) * r, p.z + Math.sin(a) * r);
        expect(near, `${id}:${p.id}`).toBe(true);
      }
    }
  });

  it("끝나지 않은 임무에는 끝나는 길이 있거나, 뒤로 이어진다", () => {
    for (const [id, q] of Object.entries(QUESTS)) expect(q.entries.some((e) => e.end) || ["cargo", "wall"].includes(id), id).toBe(true);
  });
});

describe("임무의 진행", () => {
  it("첫 지역에 들어서면 큰 줄기의 임무가 시작되고 할 일이 생긴다", () => {
    const { w } = start();
    w.step();
    for (let i = 0; i < 12; i++) w.step();
    expect(w.tale.state.tale).toContain("cargo.wake");
    expect(w.tale.state.goals).toContain("cargo.track");
    expect(w.snapshot().book).toBe(w.tale.state);
  });

  it("알게 된 차례대로 적히고, 임무마다 한 번만 알린다", () => {
    const { w } = start();
    say(w);
    expect(say(w, "tomben_met")).toEqual(["mill:new"]);
    expect(say(w, "mill_robbed", "mill_ally")).toEqual(["mill:add"]);
    expect(say(w)).toEqual([]);
    expect(say(w, "beat_post")).toEqual(["post:done", "mill:done"]);
    expect(stateOf("mill", w.tale.state.tale)).toBe("done");
    // 끝난 임무에는 더 적지 않는다
    expect(say(w, "tomben_dead")).toEqual([]);
  });

  it("모르는 채로 실패한 임무는 적지 않는다", () => {
    const { w } = start();
    say(w);
    expect(say(w, "morgan_dead", "greyjaw_dead", "cora_dead")).toEqual([]);
    expect(say(w, "greyjaw_free")).toEqual(["wolf:done"]);
  });

  it("누구든 죽거나 떠나도 임무는 끝맺거나 할 일이 남는다", () => {
    const met = ["surina_met", "vistra_met", "cora_met", "cora_zhent", "naivara_met", "guide_hint", "tomben_met", "doran_met", "morgan_met", "rask_met", "dorrin_hint", "grik_met", "~wolfden", "~cells", "maren_met", "tam_met", "gurz_met", "mok_met", "mok_hint", "isle_hint", "three_ways"];
    for (const end of ["dead", "gone"]) {
      const { w } = start();
      say(w, ...met);
      say(w, ...["surina", "vistra", "cora", "naivara", "tomben", "doran", "morgan", "rask", "dorrin", "grik", "greyjaw", "maren", "tam", "gurz", "mok"].map((n) => `${n}_${end}`), "beat_post");
      const { tale, goals } = w.tale.state;
      for (const id of Object.keys(QUESTS)) if (stateOf(id, tale) === "open") expect(goals.some((g) => g.startsWith(`${id}.`)), `${end} ${id}`).toBe(true);
      for (const g of goals) expect(goalOf(g), g).toBeTruthy();
      // 사라진 사람을 찾아가라고 하지 않는다
      for (const g of ["chiefs.hear", "chiefs.choose", "chiefs.strike", "chiefs.share", "zhent.drink", "captives.open"]) expect(goals, end).not.toContain(g);
    }
  });

  it("싸우기 전으로 돌아가면 이겨서 끝난 임무가 다시 열린다", () => {
    const { w, p } = start();
    say(w, "grik_met");
    say(w, "beat_post");
    expect(stateOf("post", w.tale.state.tale)).toBe("done");
    p.hp = 0;
    w.fight.reset(p);
    expect(stateOf("post", w.tale.state.tale)).toBe("open");
    expect(w.tale.state.goals).toContain("post.pass");
  });

  it("저장하면 적힌 차례까지 남고, 기록이 없던 저장에서는 되짚어 적되 알리지 않는다", () => {
    const { w, p } = start();
    for (let i = 0; i < 5; i++) w.step();
    say(w, "morgan_met");
    say(w, "boots");
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, p.id))))!, a = new World(mapOf("wilds"), 1);
    restore(a, s);
    expect(a.tale.state.tale).toEqual(w.tale.state.tale);
    const { tale: _, ...party } = s.party, b = new World(mapOf("wilds"), 1);
    restore(b, tidySave({ ...s, party })!);
    expect([...b.tale.state.tale].sort()).toEqual([...w.tale.state.tale].sort());
    expect(b.events.some((e) => e.kind === "quest")).toBe(false);
    // 없는 줄은 버린다
    expect(tidySave({ ...s, party: { ...s.party, tale: ["cargo.wake", "없는.줄", 3] } })!.party.tale).toEqual(["cargo.wake"]);
  });

  it("소굴에 들어서면 들어가는 길의 임무가 끝난다", () => {
    const { w, p } = start();
    for (let i = 0; i < 5; i++) w.step();
    say(w, "three_ways");
    const gate = w.map.gates!.find((g) => g.to === "lair")!, n = new World(mapOf("lair"), 1);
    restore(n, tidySave(moved(saveOf(w, p.id), gate))!);
    expect(n.events.filter((e) => e.kind === "quest").map((e) => (e as { quest: string }).quest)).toContain("ways");
    expect(stateOf("ways", n.tale.state.tale)).toBe("done");
  });
});

describe("가 본 곳", () => {
  const seen = (w: World, x: number, z: number) => {
    const { cell, cols } = chartOf(w.map);
    return !!readChart(w.map, w.chart.text)![Math.floor(z / cell) * cols + Math.floor(x / cell)];
  };
  it("둘러본 자리만 밝고, 돌아다니면 넓어진다", () => {
    const { w, p } = start();
    w.step();
    expect(seen(w, p.x, p.z)).toBe(true);
    expect(seen(w, 302, 143)).toBe(false);
    w.teleport(p.id, 302, 146);
    for (let i = 0; i < 12; i++) w.step();
    expect(seen(w, 302, 143)).toBe(true);
  });

  it("굴속에서는 바위 너머가 보이지 않는다", () => {
    const { w } = start("lair"), m = w.map, q = m.gates![0];
    w.chart.look(76.4, 86);
    const { cell, cols } = chartOf(m), bits = readChart(m, w.chart.text)!;
    let lit = 0;
    bits.forEach((b, i) => {
      if (!b) return;
      lit++;
      const x = ((i % cols) + 0.5) * cell, z = (Math.floor(i / cols) + 0.5) * cell, d = Math.hypot(x - 76.4, z - 86);
      // 벽은 앞면만 보인다: 눈길이 바위 속을 두 칸 넘게 지나지 않는다
      let deep = 0;
      for (let t = 0; t < d; t += 0.25) if (inRock(m, 76.4 + ((x - 76.4) * t) / d, 86 + ((z - 86) * t) / d)) deep += 0.25;
      expect(deep).toBeLessThan(3);
    });
    expect(lit).toBeGreaterThan(8);
    expect(q).toBeTruthy();
  });

  it("글로 적고 되읽으며, 다른 맵의 것이나 망가진 것은 읽지 않는다", () => {
    const m = mapOf("wilds"), { cols, rows } = chartOf(m), bits = new Uint8Array(cols * rows).map((_, i) => Number(i % 7 === 0));
    expect(readChart(m, writeChart(bits))).toEqual(bits);
    expect(readChart(mapOf("lair"), writeChart(bits))).toBeNull();
    expect(readChart(m, "!".repeat(writeChart(bits).length))).toBeNull();
    expect(writeChart(bits).length).toBeLessThan(900);
  });

  it("맵마다 따로 남고, 물이 빠진 땅에서도 그대로 이어진다", () => {
    const { w, p } = start();
    for (let i = 0; i < 5; i++) w.step();
    const was = w.chart.text, go = (s: Save, to: "lair" | "low" | "wilds", x: number, z: number) => {
      const n = new World(mapOf(to), 1), id = restore(n, tidySave(JSON.parse(JSON.stringify(moved(s, { x: 0, z: 0, r: 1, to, at: { x, z, yaw: 0 }, label: "" }))))!);
      return { n, id };
    };
    const a = go(saveOf(w, p.id), "lair", 76.4, 86);
    expect(a.n.elsewhere.wilds.chart).toBe(was);
    a.n.step();
    a.n.party.flags.add("sluice_open");
    const b = go(saveOf(a.n, a.id), "wilds", 229.4, 54);
    expect(b.n.map.id).toBe("wilds");
    expect(seen(b.n, 50, 174)).toBe(seen(w, 50, 174));
    expect(b.n.elsewhere.lair.chart).toBe(a.n.chart.text);
  });

  it("지도가 없던 저장에서는 해설을 들은 자리가 밝다", () => {
    const { w, p } = start();
    for (let i = 0; i < 5; i++) w.step();
    w.party.done.add("~inn");
    const s = saveOf(w, p.id);
    delete s.sites.wilds.chart;
    const n = new World(mapOf("wilds"), 1);
    restore(n, tidySave(s)!);
    expect(seen(n, 302, 143)).toBe(true);
    expect(seen(n, 313, 28)).toBe(false);
  });
});
