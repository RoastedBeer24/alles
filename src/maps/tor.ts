// 와이번 토르 황야. 배치도는 docs/act1/tor.md의 "말굽 고원": 말굽처럼 휜 능선이 움푹한 분지를 감싼다.
// 분지에는 오크의 진이 있고, 능선 위에 봉화대 언덕과 와이번의 둥지가 한 단씩 더 솟아 있다. 남서쪽은 늪이다.
// 정해진 차례가 없다: 문 셋 가운데 어디로 들어와도 모든 곳에 닿고, 비탈 말고도 밧줄과 바위와 뛰어내리기로 오르내린다.
// 마른 풀이 크게 타면 같은 땅이 검게 바뀐다 (cinder). 저장에서는 둘 다 tor와 한자리를 쓴다.

import { fbm, noise2 } from "pixelfx";
import { Field } from "../sim/field";
import type { Cliff, GameMap } from "../sim/map";
import { hem } from "./hem";
import { Planter } from "./plant";
import { curve, dist, inside, lengthOf, nearest, smooth, type Pt } from "./shape";
import { settle } from "./tor-folk";
import { CLEAR, HOUSES, raise } from "./tor-places";

const W = 300, H = 206, WATER = -0.12, LOW = 0.95;
/** 배치도의 한 눈금은 1.25칸이다. */
const T = (list: Pt[]): Pt[] => list.map(([x, z]) => [x * 1.25, z * 1.25]);
const loop = (list: Pt[]) => curve(T(list), true, 8), path = (list: Pt[]) => curve(T(list));

/** 높은 땅: 능선, 그 위의 둥지 바위와 봉화대 언덕. 비탈은 바깥에서 시작해 벼랑 끝에 닿는다. */
const RISES: { h: number; edge: Pt[]; ramps: { line: Pt[]; half: number }[] }[] = [
  { h: 5.6, edge: loop([[-20, 100], [-20, -20], [260, -20], [260, 112], [236, 119], [208, 114], [192, 94], [183, 68], [162, 50], [124, 43], [90, 47], [68, 60], [58, 82], [44, 98], [18, 103]]),
    ramps: [{ line: path([[30, 121], [30.4, 111], [31, 99.6]]), half: 3.1 }, { line: path([[223, 136], [222.4, 127], [221, 115.4]]), half: 3.1 }, { line: path([[157, 73], [161.4, 63], [162.6, 48.6]]), half: 2.9 }] },
  { h: 4.6, edge: loop([[98, 25], [100, -20], [150, -20], [152, 24], [128, 32]]), ramps: [{ line: path([[143.4, 41], [143.6, 35], [142.6, 26.4]]), half: 2.3 }] },
  { h: 4, edge: loop([[20, 56], [22, 34], [50, 30], [60, 44], [46, 60], [30, 64]]), ramps: [{ line: path([[50, 75], [48, 67], [45, 59]]), half: 2.3 }] },
];
/** 샘은 분지 서쪽 벼랑 밑에서 솟아 늪으로 들고, 늪의 물은 남쪽으로 나간다. */
export const BROOKS: Pt[][] = [path([[80, 54.5], [83, 64], [84, 76], [78, 96], [62, 114], [55, 131]]), path([[62, 146], [66, 158], [62, 172]])];
export const ROADS: { line: Pt[]; half: number }[] = [
  { line: path([[98, 172], [100, 152], [112, 134], [120, 114], [120, 92], [122, 76]]), half: 2 },
  { line: path([[-6, 113], [18, 116], [44, 114], [76, 112], [104, 120], [114, 130]]), half: 1.8 },
  { line: path([[114, 134], [152, 122], [190, 132], [223, 137], [222.4, 127], [221, 114], [215, 95], [206, 72], [192, 50], [172, 36], [152, 38]]), half: 1.5 },
  { line: path([[216, 94], [230, 86], [246, 82]]), half: 1.7 },
  { line: path([[30, 118], [30.4, 110], [31, 99], [36, 84], [50, 75], [48, 66], [44, 57], [38, 48]]), half: 1.3 },
  { line: path([[36, 84], [58, 68], [68, 46], [92, 38], [122, 38], [152, 38]]), half: 1.1 },
  { line: path([[44, 114], [44, 132], [58, 142], [80, 146], [99, 154]]), half: 0.9 },
  { line: path([[104, 148], [140, 154], [182, 152], [208, 144], [223, 135]]), half: 1.2 },
  { line: path([[124, 74], [148, 77], [157, 72], [161.4, 62], [162, 48], [156, 39], [144, 41], [143.6, 34], [141, 24], [134, 18]]), half: 1.2 },
  // 샛길: 도전의 돌, 오거의 구덩이, 벼랑 끝, 무덤
  { line: path([[119, 100], [108, 97], [97, 97]]), half: 1 },
  { line: path([[148, 77], [158, 82], [166, 84]]), half: 0.9 },
  { line: path([[211, 86], [204, 89], [199, 90]]), half: 0.7 },
  { line: path([[199, 60], [208, 50], [215, 42]]), half: 0.6 },
];
/** 보랏빛 히스가 덮은 땅과 늪. */
const HEATH = [loop([[-20, 30], [24, 20], [50, 80], [20, 96], [-20, 92]]), loop([[196, 20], [260, 10], [260, 70], [224, 78], [200, 56]]), loop([[128, 134], [170, 128], [186, 146], [150, 160], [122, 152]]), loop([[132, 100], [160, 98], [176, 108], [160, 118], [138, 114]])];
const BOG = loop([[14, 129], [40, 122], [70, 125], [84, 136], [70, 150], [36, 152], [14, 144]]);
/** 늪에서 발이 빠지지 않는 등성이. 부들이 이 위에만 선다. */
export const FIRM: Pt[][] = [path([[44, 118], [44, 132], [58, 142], [80, 146], [96, 152]]), path([[44, 132], [32, 134], [22, 140], [12, 140]]), path([[58, 142], [48, 147], [40, 154]]), path([[60, 126], [66, 133], [58, 142]])];

const gap = (b: { x0: number; z0: number; x1: number; z1: number }, x: number, z: number) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.z0 - z, 0, z - b.z1));

export function createTor(burnt = false): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn), near = { d: 0, side: 1, along: 0 };
  const flats = HOUSES.map((h) => h.box);
  const homes = F((x, z) => Math.min(9, ...flats.map((b) => gap(b, x, z))));
  const creek = F((x, z) => Math.min(...BROOKS.map((b) => dist(b, x, z, 12))));
  const road = F((x, z) => Math.min(9, ...ROADS.map((r) => dist(r.line, x, z, 11) - r.half)));
  const within = (l: Pt[], x: number, z: number, far = 30) => nearest(l, x, z, near, far).d * (inside(l, x, z) ? 1 : -1);
  const firm = F((x, z) => Math.min(...FIRM.map((l) => dist(l, x, z, 8))) + 0.5 * noise2(x * 0.4, z * 0.4, 44));
  const bog = F((x, z) => within(BOG, x, z) + 3 * noise2(x * 0.09, z * 0.09, 41));
  /** 발이 빠지는 정도 (0..1). */
  const mire = F((x, z) => smooth(0, 3, bog.at(x, z)) * smooth(1.2, 2.4, firm.at(x, z)));
  // 늪의 웅덩이. 뭍의 등성이와 가장자리에는 없다
  const pool = F((x, z) => smooth(0.02, 0.4, noise2(x * 0.13, z * 0.17, 42) + 0.4 * noise2(x * 0.34, z * 0.4, 43)) * smooth(2, 5, bog.at(x, z)) * smooth(1.8, 3.4, firm.at(x, z)));
  const wet = F((x, z) => Math.max(1.75 * (1 + 0.22 * noise2(x * 0.24, z * 0.24, 21)) - creek.at(x, z), pool.at(x, z) * 2.2 - 0.6 - 7 * smooth(3, -5, bog.at(x, z))));

  const edges = RISES.map(({ edge }, k) => F((x, z) => within(edge, x, z, 16) + 0.75 * noise2(x * 0.28, z * 0.28, 61 + k) + 0.24 * noise2(x * 1.2, z * 1.2, 91 + k)));
  const climbs = RISES.map(({ h, ramps }) => F((x, z) => {
    let y = 0;
    for (const r of ramps) {
      const n = nearest(r.line, x, z, near, 13);
      if (n.d < 13) y = Math.max(y, h * smooth(0, 1, (n.along / lengthOf(r.line)) * 0.98 + 0.03) - 0.62 * Math.max(0, n.d - r.half));
    }
    return y;
  }));
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) return WATER - 0.04 - 0.32 * smooth(0, 1.5, w);
    const m = smooth(-2, 3, bog.at(x, z)), calm = smooth(0, 5, road.at(x, z)) * smooth(0.4, 4, homes.at(x, z)) * (1 - m) * smooth(0, 5, clearing(x, z));
    // 너른 들이 느리게 굽이친다. 벼랑 가까이에서는 잠잠하다
    const still = Math.min(...edges.map((e) => smooth(1, 8, Math.abs(e.at(x, z)))));
    let y = LOW + 0.05 * noise2(x * 0.3, z * 0.3, 51) * calm + (0.9 * fbm(x * 0.028, z * 0.028, 5) + 0.2) * calm * (0.35 + 0.65 * still);
    // 늪은 수면보다 겨우 높고, 등성이만 도드라진다
    y += (WATER + 0.13 + 0.1 * (1 - mire.at(x, z)) + 0.03 * noise2(x * 0.7, z * 0.7, 52) - y) * m;
    return WATER + (y - WATER) * smooth(0, 2.4, -w) + 0.02 * smooth(0, 0.6, -w) + climbs[0].at(x, z) + climbs[1].at(x, z) + climbs[2].at(x, z);
  });
  const all = { x0: -1, z0: -1, x1: W + 1, z1: H + 1 };
  const cliffs: Cliff[] = RISES.map(({ h, edge }, k) => {
    const bench = F((x, z) => Math.max(0, h - climbs[k].at(x, z)));
    const box = k ? { x0: Math.min(...edge.map((p) => p[0])) - 3, z0: Math.min(...edge.map((p) => p[1])) - 3, x1: Math.max(...edge.map((p) => p[0])) + 3, z1: Math.max(...edge.map((p) => p[1])) + 3 } : all;
    return { f: edges[k], bench, rise: F((x, z) => (bench.at(x, z) < 0.18 ? 0 : bench.at(x, z))), reach: 1e6, box };
  });
  const bounds = F((x, z) => Math.min(x - 4.4, W - 4.4 - x, H - 4.6 - z, z - 4.4) + 0.9 * noise2(x * 0.2, z * 0.2, 11));

  // ---- 바닥 그림
  const yards = F((x, z) => {
    let y = -3;
    for (const [cx, cz, rx, rz] of [[122, 72, 21, 12], [128, 50.4, 5.6, 4], [95, 97, 5.4, 4.6], [167, 83, 8, 5.4], [38, 46, 5, 4], [131, 146, 5, 3.4], [182, 151, 6, 2.6], [122, 21, 6, 4], [198, 90.4, 4, 2.4], [215.6, 39, 3, 1.6]])
      y = Math.max(y, (1 - Math.hypot((x / 1.25 - cx) / rx, (z / 1.25 - cz) / rz)) * Math.min(rx, rz) * 1.25 + 1.5 * noise2(x * 0.2, z * 0.2, 83) + 0.5 * noise2(x * 0.6, z * 0.6, 84));
    return y;
  });
  const track = F((x, z) => Math.max(-3, yards.at(x, z), 0.42 * noise2(x * 0.26, z * 0.26, 82) - road.at(x, z)));
  // 봉우리로 갈수록 풀이 성기고 물가에는 푸르다. 나머지는 모두 바싹 마른 풀이다
  const dry = F((x, z) => smooth(0.4, 4.5, creek.at(x, z) - 1) * smooth(1, -4, bog.at(x, z)) * (0.82 + 0.3 * noise2(x * 0.05, z * 0.05, 71)));
  const heath = F((x, z) => {
    let d = -9;
    for (const l of HEATH) d = Math.max(d, within(l, x, z, 24));
    return smooth(-5, 6, d + 8 * noise2(x * 0.05, z * 0.05, 72) + 3 * noise2(x * 0.17, z * 0.17, 73)) * smooth(0.5, 3, road.at(x, z)) * smooth(2, -3, bog.at(x, z));
  });
  const char = burnt ? F((x, z) => smooth(0.3, 0.6, dry.at(x, z)) * smooth(0.2, 1.4, road.at(x, z)) * smooth(-0.62, -0.3, noise2(x * 0.05, z * 0.05, 74)) * smooth(0, 1.2, homes.at(x, z) - 0.6)) : undefined;
  const forest = F((x, z) => {
    const side = Math.min(x, W - x, z, H - z), n = noise2(x * 0.07, z * 0.07, 25);
    return Math.max(0, Math.min(1, 0.55 * smooth(9, 2, side) + 0.5 * smooth(0.5, 0.8, n))) * smooth(1.4, 5, road.at(x, z)) * smooth(0, 4, clearing(x, z)) * smooth(1.4, 5, homes.at(x, z)) * smooth(2, -4, bog.at(x, z));
  });
  const map: GameMap = {
    id: burnt ? "cinder" : "tor", name: "와이번 토르 황야", site: "tor", mark: "tor_in", w: W, h: H, base, cliffs, bounds, waterLevel: WATER, sky: "moor",
    props: [], spawn: { x: 123.6, z: 197 }, ambient: [], lamps: [], houses: HOUSES.map((h) => ({ name: h.name, ...h.box })),
    paint: { path: track, road: Field.constant(W, H, 9), forest, rock: Field.constant(W, H, 0), moor: { dry, heath, mire, char }, dusty: "straw", flow: { along: F((x, z) => (creek.at(x, z) < 11 ? nearest(BROOKS[z > 170 ? 1 : 0], x, z, near).along : x * 0.4)), across: F((x, z) => (creek.at(x, z) < 11 ? ((n) => n.d * n.side)(nearest(BROOKS[z > 170 ? 1 : 0], x, z, near)) : z)) }, scorch: [], floors: [] },
    view: { x0: 14, x1: W - 14, z0: 12, z1: H - 10 },
  };
  const plant = new Planter(map, (x, z) => Math.min(road.at(x, z) - 0.7, -track.at(x, z) - 0.3, clearing(x, z), homes.at(x, z) - 1.4, 1.5 - bog.at(x, z)));
  raise(map, plant, burnt);
  plant.trees((x, z) => 0.55 + smooth(1, 5, edges[0].at(x, z)) * 0.3, 2.2, 0.34);
  plant.scree(RISES.map((r) => r.edge));
  plant.moor(firm);
  plant.cover();
  map.props = map.props.filter((p) => !["tuft", "straw"].includes(p.kind) || homes.at(p.x, p.z) > 0.3);
  settle(map, burnt);
  hem(map, plant, (x, z) => (edges[0].at(x, z) > 0 ? 0.62 : 0.2));
  return map;
}
/** 비워 둘 자리에서 떨어진 거리. */
const clearing = (x: number, z: number) => Math.min(...CLEAR.map(([cx, cz, r]) => Math.hypot(x - cx * 1.25, z - cz * 1.25) - r * 1.25));
