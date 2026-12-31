// 편의: 키 이름 뒤의 조사, 휠에 펼치는 것, 늘 달리기, 한 번에 줍기.
import { describe, expect, it } from "vitest";
import type { EntityState } from "../src/sim/types";
import { LESSONS, phrase } from "../src/ui/guide";
import { Keys } from "../src/ui/input";
import { keyJosa, settings } from "../src/ui/settings";
import { pies } from "../src/ui/wheel";
import { play } from "./stage";

describe("키 이름 뒤의 조사", () => {
  it("읽는 소리의 받침을 따른다", () => {
    const by = (k: string) => k + keyJosa(k, "으로", "로");
    expect(["F", "R", "M", "Shift", "Space", "Tab", "PgDn", "왼쪽 클릭", "1", "2", "3", "L"].map(by)).toEqual(["F로", "R로", "M으로", "Shift로", "Space로", "Tab으로", "PgDn으로", "왼쪽 클릭으로", "1로", "2로", "3으로", "L로"]);
    expect(["R", "M", "F", "Tab"].map((k) => k + keyJosa(k, "을", "를"))).toEqual(["R을", "M을", "F를", "Tab을"]);
  });
  it("도움말의 조사도 배정된 키를 따라 바뀐다", () => {
    const say = (text: string, key: string) => phrase(text, () => key).map((q) => q.text).join("");
    expect(say("{bag}으로 연다", "F")).toBe("F로 연다");
    expect(say("{bag}으로 연다", "M")).toBe("M으로 연다");
    expect(say("{bag}를 누른다", "Tab")).toBe("Tab을 누른다");
    expect(say("{left}{down} 걷는다", "A")).toBe("AA 걷는다");
    // 어떤 도움말도 글자를 잃지 않는다
    for (const l of LESSONS) expect(phrase(l.text, () => "F").filter((q) => q.key).length, l.id).toBe([...l.text.matchAll(/\{\w+\}/g)].length);
  });
});

describe("행동 휠", () => {
  const me = (near: EntityState["near"], mode: "combat" | "adventure") => {
    const { w, id } = play("ambush");
    return { ...w.snapshot().entities.find((e) => e.id === id)!, near, mode } as EntityState;
  };
  it("싸울 때는 쓸 수 있는 것만 펼친다", () => {
    const calm = pies(me(null, "adventure")).map((p) => p.name), fight = pies(me(null, "combat"));
    expect(fight.length).toBeLessThan(calm.length - 3);
    expect(fight.some((p) => p.off === "싸우는 중이다")).toBe(false);
  });
  it("앞에 없는 것은 적지 않는다", () => {
    expect(pies(me(null, "adventure")).some((p) => p.name === "부수어 열기" || p.name === "뒤지기")).toBe(false);
  });
});

describe("늘 달리기", () => {
  it("싸우지 않을 때만 뒤집힌다", () => {
    const keys = Object.create(Keys.prototype) as Keys & Record<string, unknown>;
    Object.assign(keys, { enabled: true, calm: true, down: new Set(), clicked: false });
    const was = settings.opt.dash;
    try {
      settings.opt.dash = false;
      expect(keys.cmd().run).toBe(false);
      settings.opt.dash = true;
      expect(keys.cmd().run).toBe(true);
      keys.calm = false;
      expect(keys.cmd().run).toBe(false);
    } finally {
      settings.opt.dash = was;
    }
  });
});

describe("한 번에 줍기", () => {
  it("손 닿는 시신을 한 번에 뒤지고, 겹친 장비는 금화가 된다", () => {
    const g = play("ambush"), { w, id, me } = g;
    for (const e of [...w.ents.values()]) if (e !== me) w.ents.delete(e.id);
    w.fight.groups.length = 0;
    g.run(2);
    const body = (dx: number, alive = false) => {
      const e = w.addFoe("goblin", me.x + dx, me.z, 0);
      if (!alive) e.hp = 0;
      e.spoils = { gold: 3, potions: 1, flasks: 0, items: ["scimitar"] };
      return e;
    };
    const near = [body(0.6), body(-0.6)], far = body(5);
    me.bag.length = 0;
    const gold = me.gold, potions = me.potions;
    w.act(id, { kind: "loot" });
    g.run(1);
    expect(near.map((e) => e.spoils)).toEqual([null, null]);
    expect(far.spoils).not.toBeNull();
    expect(me.bag).toEqual(["scimitar"]);
    expect(me.potions).toBe(potions + 2);
    expect(me.gold).toBeGreaterThan(gold + 6);
    expect(g.log.filter((ev) => ev.kind === "loot")).toHaveLength(1);
  });
});
