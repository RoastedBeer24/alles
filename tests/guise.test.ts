import { describe, expect, it } from "vitest";
import { GUISE, SUIT_IDS } from "../src/sim/guise";
import { play, reopen } from "./stage";

describe("변장", () => {
  it("쓰러진 붉은 망토에게서 옷을 챙겨 걸치면 모습이 바뀌고, 벗으면 돌아온다", () => {
    const g = play();
    expect(g.w.guise.take(g.me, "cloak", true)).toBe(true);
    g.w.act(g.id, { kind: "guise", suit: "cloak" });
    expect(g.me.guise).toBe("cloak");
    expect(g.w.party.flags.has("cloak_worn")).toBe(true);
    g.run(1);
    const s = g.w.snapshot();
    expect(s.entities.find((e) => e.id === g.id)!.guise).toBe("cloak");
    expect(s.party.rack).toEqual([[SUIT_IDS.indexOf("cloak"), 1, g.id]]);
    g.w.act(g.id, { kind: "guise", suit: null });
    expect(g.me.guise).toBeNull();
    expect(g.w.party.flags.has("cloak_worn")).toBe(false);
  });
  it("같은 옷을 입은 편은 속고, 얼굴을 들여다보면 한 번 따진다", () => {
    const g = play(), oda = g.who("oda");
    g.w.guise.take(g.me, "cloak", false);
    g.w.guise.wear(g.me, "cloak");
    expect(g.w.guise.fools(oda, g.me)).toBe(true);
    g.die(19);
    g.face("oda");
    g.run(400, () => g.log.some((e) => e.kind === "garb" && e.how === "pass"));
    expect(g.log.some((e) => e.kind === "garb" && e.how === "pass")).toBe(true);
    expect(g.w.guise.fools(oda, g.me)).toBe(true);
    expect(GUISE.look).toBeGreaterThan(0);
  });
  it("들통나면 그 사람에게는 더 통하지 않는다", () => {
    const g = play(), oda = g.who("oda");
    g.w.guise.take(g.me, "cloak", true);
    g.w.guise.wear(g.me, "cloak");
    g.die(1, 1, 1);
    g.face("oda");
    g.run(400, () => g.log.some((e) => e.kind === "garb" && e.how === "fail"));
    expect(g.log.some((e) => e.kind === "garb" && e.how === "fail")).toBe(true);
    expect(g.w.guise.fools(oda, g.me)).toBe(false);
  });
  it("망토를 걸치면 들머리의 두 사람이 돈을 받지 않는다", () => {
    const g = play();
    g.w.guise.take(g.me, "cloak", false);
    g.w.guise.wear(g.me, "cloak");
    g.w.talks.open(g.me, "pol", g.who("pol"));
    g.run(900, () => { const t = g.me.talk; if (t && !t.opts.length) g.w.act(g.id, { kind: "say", n: -1 }); else if (t && t.at < t.lines.length - 1) g.w.act(g.id, { kind: "say", n: -1 }); return !!t && !!t.opts.length && t.at === t.lines.length - 1; });
    const n = g.me.talk!.opts.findIndex(([, o]) => o.if?.guise === "cloak");
    expect(n).toBeGreaterThanOrEqual(0);
    g.w.act(g.id, { kind: "say", n });
    g.run(200, () => (g.me.talk && g.w.act(g.id, { kind: "say", n: -1 }), !g.me.talk));
    expect(g.w.party.flags.has("toll_paid")).toBe(true);
  });
  it("저장하고 열어도 걸친 옷이 남는다", () => {
    const g = play();
    g.w.guise.take(g.me, "zhent", true);
    g.w.guise.wear(g.me, "zhent");
    const { w: world, me } = reopen(g.w, g.id);
    expect(me.guise).toBe("zhent");
    expect(world.guise.rack).toHaveLength(1);
    expect(world.guise.rack[0].red).toBe(true);
  });
});
