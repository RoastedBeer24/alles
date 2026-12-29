import { describe, expect, it } from "vitest";
import { MAP_IDS, mapOf } from "../src/maps";
import { DEFAULT_HERO, type Hero } from "../src/sim/hero";
import { inBounds } from "../src/sim/map";
import { recall } from "../src/sim/log";
import { restore, type Save, saveOf, tidySave } from "../src/sim/save";
import type { SimEvent } from "../src/sim/types";
import { type Ent, World } from "../src/sim/world";
import { SCENES } from "../src/story";
import { TELLS } from "../src/story/tells";
import type { Beat } from "../src/story/types";

type Told = Extract<SimEvent, { kind: "tell" }>;
const hero: Hero = { ...DEFAULT_HERO, name: "시험이", role: "porter" };
const spot = (id: string, map = mapOf("ambush")) => map.tells!.find((t) => t.id === id)!;
function site(h: Hero = hero) {
  const w = new World(mapOf("ambush")), id = w.addPlayer(h);
  return { w, id, me: w.ents.get(id)! };
}
const run = (w: World, n: number): Told[] => {
  const out: Told[] = [];
  for (let i = 0; i < n; i++) w.step(), out.push(...w.snapshot().events.filter((e): e is Told => e.kind === "tell"));
  return out;
};
const go = (w: World, p: Ent, id: string) => (w.teleport(p.id, spot(id).x, spot(id).z), run(w, 12));
/** 판정의 눈을 정한다. */
const fix = (w: World, n: number) => { w.fight.d20 = () => n; };

describe("걸어 다닐 때의 내레이션", () => {
  it("맵에 적힌 자리마다 글이 있고, 자리는 맵 안에 있다", () => {
    for (const id of MAP_IDS) for (const t of mapOf(id).tells ?? []) {
      expect(TELLS[t.id], `${id}/${t.id}`).toBeTruthy();
      expect(inBounds(mapOf(id), t.x, t.z), t.id).toBe(true);
    }
    for (const [id, t] of Object.entries(TELLS)) {
      expect(id).toMatch(/^[a-zA-Z]{1,24}$/);
      expect(!!t.check, id).toBe(!!t.found);
      for (const l of [...(t.lines ?? []), ...(t.found ?? [])]) expect(l.text.length, l.text).toBeLessThan(90);
    }
  });

  it("들어서면 한 번만 말하고, 나만의 앎에는 까닭이 붙는다", () => {
    const { w, me } = site();
    fix(w, 1);
    const told = go(w, me, "wreck");
    expect(told.map((t) => t.tag)).toEqual(["", "짐꾼"]);
    expect(told.every((t) => !t.found)).toBe(true);
    w.teleport(me.id, 5, 24);
    run(w, 12);
    expect(go(w, me, "wreck")).toEqual([]);
  });

  it("조용한 판정은 성공했을 때만 알린다", () => {
    const { w, me } = site(), xp = me.xp;
    fix(w, 20);
    const told = go(w, me, "wreck").filter((t) => t.found);
    expect(told).toMatchObject([{ tag: "지각" }]);
    expect(w.party.flags.has("saw_nails")).toBe(true);
    expect(me.xp).toBeGreaterThan(xp);
  });

  it("F로 살피는 것은 살피기 전에는 말하지 않는다", () => {
    const { w, me } = site();
    fix(w, 1);
    expect(go(w, me, "sign")).toEqual([]);
    expect(w.fight.prompt(me)).toMatchObject({ does: "look", label: "이정표 읽기" });
    w.act(me.id, { kind: "interact" });
    expect(run(w, 1)).toHaveLength(1);
    expect(w.fight.prompt(me)?.does).not.toBe("look");
  });

  it("장면은 곁의 친구도 듣고, 알아챈 것은 그 사람만 듣는다", () => {
    const { w, me } = site(), other = w.ents.get(w.addPlayer({ ...hero, name: "친구", role: "guard" }))!, s = spot("wreck");
    other.seat = "friend";
    w.fight.d20 = (e) => (e === me ? 20 : 1);
    w.teleport(other.id, s.x + s.r + 3, s.z + 1);
    const told = go(w, me, "wreck"), of = (id: number) => told.filter((t) => t.by === id);
    expect(of(other.id).map((t) => t.tag)).toEqual([""]);
    expect(of(me.id).some((t) => t.found)).toBe(true);
    // 나중에 들어선 친구는 장면을 다시 듣지 않지만, 제 눈으로 판정은 한다
    w.fight.d20 = () => 20;
    expect(go(w, other, "wreck")).toMatchObject([{ by: other.id, found: true }]);
  });

  it("지난 대화에 남고, 저장했다 이어도 되풀이하지 않는다", () => {
    const { w, me } = site();
    fix(w, 20);
    go(w, me, "wreck");
    expect(w.party.log.map((r) => recall(r.say))).toContainEqual({ scene: null, kind: "line", by: "n", text: TELLS.wreck.found![0].text, mood: "calm", own: true });
    const s = tidySave(JSON.parse(JSON.stringify(saveOf(w, me.id))) as Save)!, w2 = new World(mapOf("ambush")), id = restore(w2, s);
    fix(w2, 20);
    expect(w2.party.log.length).toBe(w.party.log.length);
    expect(go(w2, w2.ents.get(id)!, "wreck")).toEqual([]);
  });
});

describe("지난 대화의 자리", () => {
  it("대본과 내레이션의 모든 줄을 적은 자리에서 도로 읽는다", () => {
    const lost: string[] = [];
    for (const [id, sc] of Object.entries(SCENES))
      for (const [k, b] of Object.entries(sc.beats as Record<string, Beat>)) {
        b.lines.forEach((_, i) => recall(`${id}/${k}.${i}`) ?? lost.push(`${id}/${k}.${i}`));
        b.opts?.forEach((o, i) => {
          recall(`${id}/${k}>${i}`) ?? lost.push(`${id}/${k}>${i}`);
          if (o.check) for (const who of Object.keys(o.check.react ?? {})) recall(`${id}/${k}!${i}+${who}`) ?? lost.push(`${id}/${k}!${i}+${who}`);
        });
      }
    for (const [id, t] of Object.entries(TELLS)) t.lines?.forEach((_, i) => recall(`~${id}.${i}`) ?? lost.push(`~${id}.${i}`));
    expect(lost).toEqual([]);
  });
});
