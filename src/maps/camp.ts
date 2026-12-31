// 야영지: 숲속의 작은 빈터. 어느 지역에서 와도 같은 곳이다. 불을 둘러 앉을 자리와 잠자리가 있다.
// 뒤(북쪽)는 바위 턱이 바람을 막고, 앞(남쪽)으로는 못이 달빛을 받는다.

import { fbm, noise2 } from "../sim/noise";
import { Field } from "../sim/field";
import type { Cliff, GameMap } from "../sim/map";
import { Planter } from "./plant";
import { boxOf, curve, lengthOf, nearest, signedDist, smooth, type Pt } from "./shape";

const W = 48, H = 40, WATER = -0.1;
/** 불이 있는 한가운데. */
const FIRE = { x: 24, z: 19.6 };
const LEDGE = curve([[9, 14.5], [13, 11.4], [18, 10.4], [24, 10.9], [30, 10.2], [35.5, 11.6], [39, 14.6]]);
const POND = { x: 33.5, z: 28.6, rx: 5.6, rz: 3.2 };
/** 들어오는 길. */
const TRACK = curve([[24.4, 20.6], [22, 23.6], [18.4, 26], [14, 28.6], [8, 31]]);

export function createCamp(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);
  const near = { d: 0, side: 1, along: 0 }, long = lengthOf(LEDGE), box = boxOf(LEDGE, 8);
  const G = (fn: (x: number, z: number) => number) => Field.over(box, fn);
  const tall = (x: number, z: number) => {
    const along = nearest(LEDGE, x, z, near).along;
    return 2.5 * (1 + 0.14 * noise2(x * 0.2, z * 0.2, 7)) * smooth(0, 4, along) * smooth(0, 4, long - along);
  };
  const cliffs: Cliff[] = [{ f: G((x, z) => signedDist(LEDGE, x, z).f + 0.3 * noise2(x * 0.5, z * 0.5, 61) + 0.13 * noise2(x * 1.25, z * 1.25, 91)), rise: G((x, z) => tall(x, z) - 0.06), bench: G(tall), reach: 7.4, box }];
  const fire = F((x, z) => Math.hypot(x - FIRE.x, (z - FIRE.z) * 1.12));
  const wet = F((x, z) => (1 - Math.hypot((x - POND.x) / POND.rx, (z - POND.z) / POND.rz) + 0.14 * noise2(x * 0.3, z * 0.3, 21)) * 4);
  const track = F((x, z) => nearest(TRACK, x, z, near, 8).d);
  const base = F((x, z) => {
    const w = wet.at(x, z);
    if (w > 0) return WATER - 0.05 - 0.4 * smooth(0, 1.8, w);
    const calm = 1 - smooth(5, 10, fire.at(x, z));
    const land = 0.3 + Math.max(0, fbm(x * 0.06, z * 0.06, 5) + 0.15) * 1.5 * (1 - 0.9 * calm);
    return WATER + (land - WATER) * smooth(0, 3, -w) + 0.03 * smooth(0, 0.6, -w);
  });
  const edge = (x: number, z: number) => Math.min(x - 8, W - 8 - x, z - 5, H - 7 - z) + 1.2 * noise2(x * 0.25, z * 0.25, 11);
  const map: GameMap = {
    id: "camp", name: "야영지", w: W, h: H, base, cliffs, waterLevel: WATER, sky: "night",
    bounds: F((x, z) => Math.min(edge(x, z), 1.1 - wet.at(x, z))),
    props: [], ambient: [{ fx: "fire/campfire", ...FIRE, glow: 1.5 }], spawn: { x: 22.4, z: 22.9 },
    paint: {
      path: F((x, z) => Math.max(3.4 + 0.7 * noise2(x * 0.4, z * 0.4, 82) - fire.at(x, z), 0.6 + 0.2 * noise2(x * 0.5, z * 0.5, 81) - track.at(x, z))),
      road: Field.constant(W, H, 9),
      forest: F((x, z) => Math.max(0, Math.min(1, Math.max(smooth(9, 13, fire.at(x, z)) * (1 - smooth(-1.6, 0.4, wet.at(x, z))) * 0.85, 1 - (edge(x, z) + 1.2) / 3)))),
      rock: Field.constant(W, H, 0), scorch: [{ ...FIRE, r: 0.9 }],
    },
    view: { x0: 20, x1: 28, z0: 15, z1: 24 },
  };
  const plant = new Planter(map, (x, z) => Math.min(fire.at(x, z) - 7.4, track.at(x, z) - 1.4, z > FIRE.z && Math.abs(x - FIRE.x) < 7 ? fire.at(x, z) - 11 : 9));
  // 천막 둘은 바위 턱을 등지고, 잠자리는 천막 앞과 불가에 있다
  plant.put("tent", 19.2, 14.4, 0, false, true, 0.32);
  plant.put("tent", 28.6, 14.2, 1, false, true, -0.3);
  const beds: Pt[] = [[20.9, 17.3], [27.2, 17.1], [19.4, 19.6], [28.7, 19.4]];
  const lay = beds.map(([x, z], i) => ({ x, z, yaw: Math.atan2(FIRE.x - x, FIRE.z - z) + (i % 2 ? 0.25 : -0.25) }));
  // 발을 불 쪽으로 두고 눕는다
  lay.forEach((b, i) => plant.put("bedroll", b.x, b.z, i % 2, false, true, b.yaw));
  plant.put("cookpot", FIRE.x, FIRE.z, 0, false, true, 0);
  plant.put("log", 24.1, 22.0, 0);
  plant.put("log", 26.6, 21.4, 0, true);
  plant.put("stump", 21.4, 21.1, 0);
  for (const [kind, x, z, v] of [["crate", 31.4, 18, 0], ["crate", 32, 19.1, 1], ["barrel", 30.5, 17.2, 0], ["water", 16.6, 16.8, 0], ["sack", 17.2, 17.8, 0], ["sack", 32.5, 18.1, 1]] as const) plant.put(kind, x, z, v);
  plant.trees(() => 0.55, 1.6);
  plant.scree([LEDGE]);
  plant.cover();
  map.camp = {
    fire: FIRE, beds: lay,
    seats: [[22.7, 18.2], [25.4, 18.1], [22.2, 20.3], [25.9, 20.3], [21.6, 19.0], [26.5, 19.2], [23.3, 17.7], [24.8, 21.3], [20.9, 20.6], [27.2, 20.4], [23.2, 21.6], [24.2, 17.3]].map(([x, z]) => ({ x, z })),
  };
  map.places = [{ id: "fire", name: "모닥불", ...FIRE, icon: "tent" }];
  map.tells = [{ id: "camp", x: FIRE.x, z: FIRE.z, r: 6 }, { id: "pond", x: POND.x - POND.rx * 0.9, z: POND.z - 1.6, r: 2 }];
  return map;
}
