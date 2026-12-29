import { describe, expect, it } from "vitest";
import { MAP_IDS, type MapId, mapOf } from "../src/maps";
import { MODELS } from "../src/maps/solids";
import { BRIDGES, SLUICE } from "../src/maps/wilds";
import { type GameMap, inBounds, waterDepth } from "../src/sim/map";
import { World } from "../src/sim/world";

const map = mapOf("wilds"), w = new World(map);
/** 걸어서 닿는 점들 (반 칸 간격). */
const S = 0.5, W = Math.floor(map.w / S);
const spread = (map: GameMap, w: World) => {
  const y = new Map<number, number>(), at = (i: number, j: number) => j * W + i, i0 = Math.round(map.spawn.x / S), j0 = Math.round(map.spawn.z / S), q = [[i0, j0]];
  y.set(at(i0, j0), w.floor(i0 * S, j0 * S));
  for (let k = 0; k < q.length; k++) {
    const [i, j] = q[k], h = y.get(at(i, j))!;
    for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const n = at(i + a, j + b), x = (i + a) * S, z = (j + b) * S;
      if (y.has(n) || !inBounds(map, x, z)) continue;
      const f = w.floor(x, z);
      if (Math.abs(f - h) > 0.42 || !w.clear(x, z, f)) continue;
      y.set(n, f);
      q.push([i + a, j + b]);
    }
  }
  return y;
};
const walked = spread(map, w);
const reach = (x: number, z: number, r = 1, on = walked) => {
  for (let j = Math.floor((z - r) / S); j <= (z + r) / S; j++) for (let i = Math.floor((x - r) / S); i <= (x + r) / S; i++) if (on.has(j * W + i)) return true;
  return false;
};

describe("트라이보어 길 외곽", () => {
  it("모든 장소에 걸어서 닿는다", () => {
    const places = { 습격현장: [52, 176], 무덤: [24, 198], 끌려간마차: [77, 143], 갈대밭: [116, 126], 벼락나무: [50, 129], 망보는바위: [92, 80], 사당: [134, 182], 야영지: [122, 157], 늑대골: [33, 92], 초소: [140, 53], 덫: [116, 37], 방앗간: [262, 188], 밀밭: [247.4, 206], 수문: [227.7, 139], 수문건너: [232.4, 129.6], 나루: [193, 142.4], 여관: [303, 138], 검문: [334, 121], 판달린쪽: [350, 121], 오두막: [322, 180], 길표: [268, 109], 선돌: [322, 63], 파수탑: [314, 25], 정문: [229.4, 50], 물길굴: [203, 50], 굴뚝: [236, 21] };
    expect(Object.entries(places).filter(([, [x, z]]) => !reach(x, z)).map(([n]) => n)).toEqual([]);
  });

  it("섬에는 그냥 걸어서 갈 수 없다", () => {
    expect(reach(183, 109, 3)).toBe(false);
  });

  it("물이 빠지면 나루에서 섬까지, 물길 굴 안쪽까지 걸어서 간다", () => {
    const low = mapOf("low"), on = spread(low, new World(low));
    for (const [x, z] of [[192, 138], [188.6, 130], [189.4, 123], [183, 109], [203, 50], [262, 188], [303, 138]]) expect(reach(x, z, 1, on), `${x}, ${z}`).toBe(true);
    expect(waterDepth(low, 188.6, 130)).toBeLessThan(0.1);
    expect(waterDepth(map, 188.6, 130)).toBeGreaterThan(0.6);
  });

  it("다리와 수문은 물에 젖지 않고 건넌다", () => {
    for (const b of [...BRIDGES, SLUICE]) for (let u = -b.half; u <= b.half; u += 0.5) {
      const x = b.x + Math.cos(b.yaw) * u, z = b.z - Math.sin(b.yaw) * u, y = w.floor(x, z);
      expect(w.clear(x, z, y), `${x.toFixed(1)}, ${z.toFixed(1)}`).toBe(true);
      expect(w.wet({ x, y, z })).toBeLessThan(0);
    }
    expect(waterDepth(map, BRIDGES[1].x, BRIDGES[1].z)).toBeGreaterThan(0.3);
  });

  it("맵에 놓은 것은 모두 그릴 것이 있다", () => {
    const flat = ["tuft", "reed", "sack", "arrow", "debris"];
    expect([...new Set(map.props.map((p) => p.kind))].filter((k) => !MODELS[k] && !flat.includes(k))).toEqual([]);
  });
});

describe("맵 사이의 길", () => {
  it("나가는 자리와 도착하는 자리에 설 수 있다", () => {
    for (const id of MAP_IDS) for (const g of mapOf(id).gates ?? []) {
      const from = new World(mapOf(id)), to = new World(mapOf(g.to as MapId));
      // 이야기가 여는 문은 열린 채로 잰다
      if (g.if) from.party.flags.add(g.if), from.addPlayer(), from.step();
      for (const [q, x, z] of [[from, g.x, g.z], [to, g.at.x, g.at.z]] as const) expect(q.clear(x, z, q.floor(x, z)), `${id} → ${g.to} (${x}, ${z})`).toBe(true);
    }
  });
});
