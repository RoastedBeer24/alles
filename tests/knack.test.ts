import { describe, expect, it } from "vitest";
import { CLASSES, type ClassId } from "../src/sim/classes";
import { KNACKS } from "../src/sim/knack";
import { saveOf } from "../src/sim/save";
import { play, reopen } from "./stage";

const use = (g: ReturnType<typeof play>, x: number, z: number) => {
  g.hold({ ax: x, az: z });
  g.run(1);
  g.w.act(g.id, { kind: "knack" });
  g.run(120, () => g.log.some((e) => e.kind === "knack"));
  return g.log.find((e) => e.kind === "knack");
};
const foe = (g: ReturnType<typeof play>, kind: "goblin" | "wolf" | "skeleton", dx: number, dz: number) => {
  const band = g.w.fight.bandless(), e = g.w.addFoe(kind, g.me.x + dx, g.me.z + dz, 0);
  (g.w.fight as unknown as { arm(e: unknown, g: unknown): void }).arm(e, band);
  return e;
};

describe("싸움 밖의 재주", () => {
  it("직업마다 하나씩 있다", () => {
    for (const c of Object.keys(CLASSES) as ClassId[]) expect(KNACKS[c].note.length).toBeGreaterThan(10);
  });
  it("쓰면 한동안 쉬어야 한다", () => {
    const g = play("wilds", { cls: "monk" });
    g.w.fight.clearFoes();
    expect(use(g, g.me.x + 3, g.me.z)).toBeTruthy();
    expect(g.me.buffs.has("stride")).toBe(true);
    expect(g.w.knack.wait(g.me)).toBeGreaterThan(30);
    const n = g.log.filter((e) => e.kind === "knack").length;
    g.w.act(g.id, { kind: "knack" });
    g.run(120);
    expect(g.log.filter((e) => e.kind === "knack")).toHaveLength(n);
  });
  it("마법사는 떨어져서 줍고, 파이터는 상대를 잰다", () => {
    const g = play("wilds", { cls: "wizard" });
    g.w.fight.clearFoes();
    g.w.things.lay(g.me.x + 4, g.me.z, { gold: 7, potions: 0, flasks: 0, items: [] });
    const was = g.me.gold;
    use(g, g.me.x + 4, g.me.z);
    expect(g.me.gold).toBe(was + 7);
    const f = play("wilds", { cls: "fighter" });
    f.w.fight.clearFoes();
    foe(f, "goblin", 5, 0).mind!.doze = true;
    use(f, f.me.x + 5, f.me.z);
    expect(f.log.some((e) => e.kind === "read" && /방어도/.test(e.marks[0]?.text ?? ""))).toBe(true);
  });
  it("홀린 사람과의 판정은 유리하고, 풀리면 안다", () => {
    const g = play("phandalin", { cls: "bard" }), pol = g.who("yeva");
    g.die(18);
    g.face("yeva", 2);
    use(g, pol.x, pol.z);
    expect(g.w.knack.charmed(pol, g.me)).toBe(true);
    pol.charm!.til = g.w.tick;
    g.run(40);
    expect(g.w.knack.charmed(pol, g.me)).toBe(false);
    expect(g.log.some((e) => e.kind === "bark" && e.by === pol.id)).toBe(true);
  });
  it("바바리안은 잠시 더 무거운 것을 든다", () => {
    const g = play("wilds", { cls: "barbarian" });
    g.w.fight.clearFoes();
    use(g, g.me.x, g.me.z + 2);
    expect(g.me.buffs.has("might")).toBe(true);
  });
});

describe("던지기와 도약", () => {
  const aim = (g: ReturnType<typeof play>, x: number, z: number) => (g.hold({ ax: x, az: z }), g.run(1));
  it("던진 물약은 깨진 자리의 모두를 낫게 한다", () => {
    const g = play("wilds");
    g.w.fight.clearFoes();
    g.me.hp = 1;
    const has = g.me.potions;
    expect(has).toBeGreaterThan(0);
    g.w.act(g.id, { kind: "vial" });
    expect(g.me.potions).toBe(has - 1);
    expect(saveOf(g.w, g.id).party.potions).toBe(has);
    aim(g, g.me.x + 0.6, g.me.z);
    g.w.act(g.id, { kind: "grab" });
    g.run(200, () => g.log.some((e) => e.kind === "heal"));
    expect(g.me.hp).toBeGreaterThan(1);
  });
  it("던진 무기는 맞히고 떨어지며, 밟고 지나가면 도로 집는다", () => {
    const g = play("wilds");
    g.w.fight.clearFoes();
    const e = foe(g, "goblin", 3, 0), arm = g.me.gear!.weapon!;
    e.mind!.doze = true;
    const hp = e.hp;
    g.w.act(g.id, { kind: "hurl" });
    expect(g.me.gear!.weapon).toBeNull();
    // 쥔 채로 저장하면 찬 것으로 친다
    expect(saveOf(g.w, g.id).crew[0].gear.weapon).toBe(arm);
    aim(g, e.x, e.z);
    g.w.act(g.id, { kind: "grab" });
    g.run(200, () => g.w.things.drops.some((d) => d.loot.items.includes(arm)));
    expect(e.hp).toBeLessThan(hp);
    expect(reopen(g.w, g.id).me.gear!.weapon).toBeNull();
    const d = g.w.things.drops.find((q) => q.loot.items.includes(arm))!;
    g.w.teleport(g.id, d.x, d.z);
    g.run(20);
    expect(g.me.gear!.weapon).toBe(arm);
    expect(g.me.bag).not.toContain(arm);
  });
  it("도약은 근력만큼 멀리 가고, 고른 숨을 쉬면 더 간다", () => {
    const far = (stride: boolean) => {
      const g = play("wilds");
      g.w.fight.clearFoes();
      if (stride) g.w.fight.cast.put(g.me, g.me, "stride", 600);
      const x = g.me.x, z = g.me.z;
      let best = 0;
      for (const [dx, dz] of [[9, 0], [-9, 0], [0, 9], [0, -9]]) {
        g.w.teleport(g.id, x, z);
        g.run(5);
        aim(g, x + dx, z + dz);
        g.w.act(g.id, { kind: "leap" });
        g.run(60);
        best = Math.max(best, Math.hypot(g.me.x - x, g.me.z - z));
      }
      return best;
    };
    const a = far(false), b = far(true);
    expect(a).toBeGreaterThan(2);
    expect(b).toBeGreaterThan(a + 0.6);
  });
});
