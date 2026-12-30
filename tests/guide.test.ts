// 처음 하는 사람을 위한 도움말: 필요할 때 한 가지씩, 이미 해 본 일은 말하지 않는다.
import { beforeAll, describe, expect, it, vi } from "vitest";
import { mapOf } from "../src/maps";
import { DEFAULT_HERO } from "../src/sim/hero";
import { World } from "../src/sim/world";
import { ACTS } from "../src/ui/settings";
import { type Lesson, Lessons, LESSONS, type Scene } from "../src/ui/guide";

let base: Scene;
beforeAll(() => {
  const w = new World(mapOf("camp"), 1), id = w.addPlayer(DEFAULT_HERO), s = (w.step(), w.snapshot()), me = s.entities.find((e) => e.id === id)!;
  base = { me: { ...me, near: null, hp: me.maxHp, rests: 2 }, all: [me], squad: s.party, trek: 0, bag: false, book: false, camp: false };
});
const scene = (me: Partial<Scene["me"]> = {}, more: Partial<Scene> = {}): Scene => ({ ...base, ...more, me: { ...base.me, ...me } });
const pass = (q: Lessons, s: Scene, sec: number, hold = false) => { const out: string[] = []; for (let t = 0; t < sec; t += 0.1) { q.update(0.1, s, hold); const id = q.now?.id; if (id && out.at(-1) !== id) out.push(id); } return out; };

describe("도움말", () => {
  it("글에 적은 키는 모두 있는 조작이다", () => {
    for (const l of LESSONS) for (const [, k] of l.text.matchAll(/\{(\w+)\}/g)) expect(Object.hasOwn(ACTS, k), `${l.id}: ${k}`).toBe(true);
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
  });
  it("걷기부터 알려 주고, 해내면 칭찬하고 치운다", () => {
    const q = new Lessons();
    expect(pass(q, scene(), 4)).toEqual(["move"]);
    pass(q, scene({ speed: 6 }), 0.2);
    expect(q.did).toBe(true);
    pass(q, scene(), 2);
    expect(q.now).toBeNull();
    expect(pass(q, scene(), 60)).toEqual([]);
  });
  it("알려 주기 전에 스스로 했으면 말하지 않는다", () => {
    const q = new Lessons();
    pass(q, scene({ speed: 6 }), 0.2);
    expect(pass(q, scene(), 30)).toEqual([]);
  });
  it("하지 않아도 두 번까지만 말한다", () => {
    const keep = vi.fn(), q = new Lessons({}, keep);
    let n = 0, was: Lesson | null = null;
    for (let i = 0; i < 1200; i++) q.update(0.1, scene(), false), q.now && q.now !== was && n++, (was = q.now);
    expect(n).toBe(2);
    expect(keep).toHaveBeenCalled();
  });
  it("싸움이 나면 급한 것이 끼어들고, 싸우는 중에는 한가한 말을 하지 않는다", () => {
    const q = new Lessons();
    pass(q, scene(), 4);
    expect(pass(q, scene({ mode: "combat" }), 2).at(-1)).toBe("attack");
    expect(pass(q, scene({ mode: "combat", act: "attack", bag: ["dagger" as never] }), 40).every((id) => LESSONS.find((l) => l.id === id)!.hot)).toBe(true);
  });
  it("이야기하거나 창을 연 동안에는 띄우지 않는다", () => {
    expect(pass(new Lessons(), scene(), 30, true)).toEqual([]);
  });
});
