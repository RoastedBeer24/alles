import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { MAP_IDS, isMap, mapOf } from "../src/maps";
import { heightAt, inBounds } from "../src/sim/map";
import { World } from "../src/sim/world";

// 맵마다 되풀이해서 생기던 실수를 잡는다: 비탈에 뜬 나무, 벽에 갇힌 사람, 막힌 문 너머.
describe.each(MAP_IDS)("맵 %s", (id) => {
  const map = mapOf(id), w = new World({ ...map, props: map.props.filter((p) => !p.if && !p.loose) }, 1);
  const free = (x: number, z: number, m = map, v = w) => inBounds(m, x, z) && v.clear(x, z, v.floor(x, z));

  it("나무와 덤불과 바위의 밑동이 뜨지 않는다", () => {
    const up: string[] = [];
    for (const p of map.props) {
      if (!["pine", "broadleaf", "autumn", "bush", "rock"].includes(p.kind) || !p.solid || !p.place) continue;
      const s = p.solid, y = p.place.y ?? heightAt(map, s.x, s.z), r = 0.3 * s.scale;
      const low = Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => heightAt(map, s.x + Math.cos((k * Math.PI) / 4) * r, s.z + Math.sin((k * Math.PI) / 4) * r)));
      if (y - low > 0.25) up.push(`${p.kind} ${s.x.toFixed(1)},${s.z.toFixed(1)} ${(y - low).toFixed(2)}`);
      expect(s.y).toBe(p.place.y);
    }
    expect(up).toEqual([]);
  });

  it("사람과 적이 벽이나 소품 속에 서 있지 않다", () => {
    const bad = [...(map.folk ?? []).map((f) => ({ n: f.who as string, x: f.x, z: f.z })), ...(map.foes ?? []).map((f) => ({ n: f.kind as string, x: f.x, z: f.z }))].filter((f) => !free(f.x, f.z));
    expect(bad).toEqual([]);
  });

  it("문은 있는 맵으로 이어지고, 나선 자리가 막혀 있지 않다", () => {
    for (const g of map.gates ?? []) {
      expect(isMap(g.to), g.label).toBe(true);
      if (!isMap(g.to) || g.stay) continue;
      const m = mapOf(g.to), v = new World({ ...m, props: m.props.filter((p) => !p.if && !p.loose) }, 1);
      expect(free(g.at.x, g.at.z, m, v), `${g.label} → ${g.to} ${g.at.x},${g.at.z}`).toBe(true);
    }
  });
});

describe("뽑은 모델", () => {
  const dir = "src/art/model/", names = readdirSync(dir).filter((f) => f.endsWith(".gltf"));
  it("모두 편집용 파일과 짝이 맞고, 동작의 이름이 겹치지 않는다", () => {
    for (const f of names) {
      expect(() => readFileSync(dir + f.replace(".gltf", ".bbmodel")), f).not.toThrow();
      const anims = ((JSON.parse(readFileSync(dir + f, "utf8")).animations ?? []) as { name: string }[]).map((a) => a.name);
      expect(new Set(anims).size, f).toBe(anims.length);
    }
  });
});
