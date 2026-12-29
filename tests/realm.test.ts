// 세계 지도: 맵에 낸 길이 빠짐없이 적혀 있고, 가 본 곳과 들은 곳만 보인다.

import { describe, expect, it } from "vitest";
import { paintRealm } from "../src/art/realm";
import { type MapId, mapOf } from "../src/maps";
import { known, PARCH, REGIONS, ROADS } from "../src/maps/realm";

const has = (...f: string[]) => (n: string) => f.includes(n);

describe("세계 지도", () => {
  it("맵을 잇는 문은 모두 길로 적혀 있다", () => {
    const drawn = new Set(ROADS.flatMap((r) => r.gates)), real = new Set<string>();
    for (const r of REGIONS) {
      // 폐광은 아직 맵이 없다
      if (r.id === "mine") continue;
      const map = mapOf(r.id as MapId);
      expect(map.mark, r.id).toBe(r.mark);
      expect(map.name).toBe(r.name);
      // 판달린에 들르기 전에만 있는 옛길은 뺀다
      for (const g of map.gates ?? []) if ((mapOf(g.to as MapId).site ?? g.to) !== (map.site ?? r.id) && !(g.not === "phandalin_in")) real.add(`${r.id}>${g.to}:${g.if ?? ""}`);
    }
    // 소굴과 성을 바로 잇는 길은 판달린을 모를 때의 지름길이라 그리지 않는다
    expect([...real].filter((g) => !drawn.has(g) && g !== "lair>castle:castle")).toEqual([]);
    expect([...drawn].filter((g) => !real.has(g))).toEqual([]);
  });
  it("처음에는 떠나온 길과 가려던 마을만 안다", () => {
    expect(known(has("wilds"), [])).toEqual(["wilds!", "phandalin", "0#", "1#"]);
  });
  it("들으면 윤곽이, 가 보면 색이 들고, 샛길은 걸어 보아야 적힌다", () => {
    expect(known(has("wilds", "castle_name"), [])).toContain("castle");
    expect(known(has("wilds"), ["lair"])).toContain("lair");
    const a = known(has("wilds", "phandalin_in", "castle_in", "warden_way"), []);
    expect(a).toContain("castle!");
    expect(a).not.toContain("9#");
    expect(known(has("wilds", "tor_in"), [])).toContain("9#");
    expect(known(has("wilds", "phandalin_in"), [])).not.toContain("9#");
    expect(known(has("forest_in", "warden_way"), [])).toContain("7#");
  });
  it("모르는 땅은 빈 양피지다", () => {
    const none = paintRealm([]).data, all = paintRealm(REGIONS.map((r) => `${r.id}!`)).data, near = ([x, y]: [number, number]) => { let n = 0; for (let j = -8; j < 8; j++) for (let i = -8; i < 8; i++) { const k = ((y + j) * PARCH.w + x + i) * 4; if (none[k] !== all[k]) n++; } return n; };
    for (const r of REGIONS) expect(near(r.at), r.id).toBeGreaterThan(100);
  });
});
