// 와이번 토르 황야의 집과 소품, 벼랑을 오르내리는 자리. 땅의 모양은 tor.ts, 모델은 src/art/model/heath.ts, 들어갈 수 있는 집의 모델은 town.ts에 있다.

import { rand } from "pixelfx";
import { HOMES } from "../art/model/town";
import type { Box } from "../sim/field";
import { heightAt, type Gate, type GameMap, type Lamp } from "../sim/map";
import type { Planter } from "./plant";

/** 들어갈 수 있는 집: 앞벽(남쪽)의 한가운데가 (x, z)다. */
interface Hut { id: string; name: string; kind: number; x: number; z: number; box: Box; door: number }
export const HOUSES: Hut[] = [
  hut("fold", "양치기의 돌집", "fold", 227.5, 187),
  hut("warhide", "대장의 천막", "warhide", 160, 67),
  hut("howe", "묻힌 왕의 무덤", "howe", 270, 46),
];
function hut(id: string, name: string, model: string, x: number, z: number): Hut {
  const kind = HOMES.findIndex((h) => h.name === model), h = HOMES[kind];
  return { id, name, kind, x, z, box: { x0: x - h.w / 64, x1: x + h.w / 64, z0: z - h.d / 32, z1: z }, door: x + h.doors[0].at / 32 };
}
export const within = (id: string, x: number, z: number): { x: number; z: number } => { const h = HOUSES.find((q) => q.id === id)!; return { x: h.x + x, z: (h.box.z0 + h.box.z1) / 2 + z }; };

/** 진의 모닥불, 도전의 돌, 오거의 말뚝, 봉화대, 둥지, 볼라가 밧줄을 맨 벼랑 끝, 엎어진 마차, 사냥패의 불. */
export const FIRE = { x: 152.6, z: 88 }, RING = { x: 118.6, z: 122, r: 6.4 }, STAKE = { x: 209, z: 103.4 }, BEACON = { x: 46.4, z: 55 }, NEST = { x: 155, z: 25 }, LEDGE = { x: 245.4, z: 116.4 }, WRECK = { x: 251, z: 153 }, HUNT = { x: 165, z: 180 }, BRIDGE = { x: 79.2, z: 140.4 };
/** 나무와 바위를 심지 않는 빈터: [x, z, 반지름] (배치도의 눈금). */
export const CLEAR: [number, number, number][] = [[122, 70, 23], [37, 46, 8], [146, 112, 12], [200, 90, 8], [95, 97, 8], [167, 83, 9], [216, 34, 9], [132, 145, 8], [124, 21, 11], [182, 150, 10], [200, 122, 6], [103, 21, 6]];

/** 벼랑을 짚거나 밧줄을 타고 오르내리는 자리 (배치도의 눈금): [낮은 쪽, 높은 쪽, 하는 말, 걸리는 것, 깃발]. */
const CLIMBS: { from: [number, number]; to: [number, number]; how: "ledge" | "longrope"; if?: string }[] = [
  { from: [88, 30], to: [110, 20], how: "ledge" }, { from: [174, 28], to: [144, 14], how: "ledge" }, { from: [70, 44], to: [52, 42], how: "ledge" },
  { from: [101, 62], to: [97, 36], how: "ledge" }, { from: [84, 95], to: [48, 88], how: "ledge" }, { from: [163, 84], to: [186, 72], how: "ledge" },
  { from: [186, 101], to: [201, 90], how: "longrope", if: "tor_rope" },
];
/** 낮은 데서 높은 데로 걸어가며 벽을 찾는다: 밑에 설 자리, 위에 설 자리, 벽이 보는 쪽. */
function wallOn(map: GameMap, a: [number, number], b: [number, number]) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]) * 1.25, ux = ((b[0] - a[0]) * 1.25) / len, uz = ((b[1] - a[1]) * 1.25) / len, at = (d: number) => heightAt(map, a[0] * 1.25 + ux * d, a[1] * 1.25 + uz * d);
  let d = 0;
  while (d < len && at(d + 0.25) - at(d) < 1.6) d += 0.25;
  const p = (k: number) => ({ x: a[0] * 1.25 + ux * k, z: a[1] * 1.25 + uz * k });
  return { foot: p(d - 1.5), lip: p(d + 0.25), top: p(d + 2), yaw: Math.atan2(-ux, -uz), high: at(d + 1.2) };
}
export function climbs(map: GameMap): Gate[] {
  return CLIMBS.flatMap((c) => {
    const w = wallOn(map, c.from, c.to), rope = c.how === "longrope", more = c.if ? { if: c.if } : {};
    return [
      { ...w.foot, r: 1.5, to: "tor", at: { ...w.top, yaw: w.yaw }, ...more, climb: rope ? "rope" : "rock", label: rope ? "밧줄을 타고 올라가기" : "바위턱을 짚고 올라가기" },
      { ...w.top, r: 1.4, to: "tor", at: { ...w.foot, yaw: w.yaw + Math.PI }, ...more, climb: rope ? "rope" : "rock", label: rope ? "밧줄을 타고 내려가기" : "바위턱을 짚고 내려가기" },
    ];
  });
}

export function raise(map: GameMap, plant: Planter, burnt: boolean): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y)!;
  const lamp = (x: number, z: number, y: number, power: number, r: number, color = "#ffae5c") => map.lamps!.push({ x, z, y, color, power, r } satisfies Lamp);
  const fire = (x: number, z: number, glow = 1.6) => (map.ambient.push({ fx: "fire/campfire", x, z, glow: 0 }), lamp(x, z, 0.9, 26 * glow, 13, "#ff9a4a"));
  const E = -Math.PI / 2, W = Math.PI / 2;

  // ---- 집
  for (const h of HOUSES) {
    const z = (h.box.z0 + h.box.z1) / 2, y = heightAt(map, h.x, z);
    put("shell", h.x, z, 0, h.kind, y);
    put("lid", h.x, z, 0, h.kind, y);
    // 천막 안은 맨땅에 붉은 천 한 장이다
    if (h.id === "warhide") map.paint.floors!.push({ x0: h.x - 3.4, x1: h.x + 1.6, z0: h.z - 4.4, z1: h.z - 1.4, floor: "red", worn: 0.2 });
    else map.paint.floors!.push({ ...h.box, floor: h.id === "fold" ? "wood" : "stone", ...(h.id === "fold" ? { neat: true } : { worn: 0.35 }) });
  }
  const inside = (id: string, list: [kind: string, x: number, z: number, turn?: number, variant?: number][], lights: [number, number, string?][] = []) => {
    for (const [kind, x, z, turn = 0, variant = 0] of list) { const p = within(id, x, z); put(kind, p.x, p.z, turn, variant); }
    for (const [x, z, c] of lights) { const p = within(id, x, z); lamp(p.x, p.z, 1.5, 20, 9, c); }
  };
  inside("fold", [
    ["table", 0.4, 0.4, 0.05], ["stool", -1, 0.5], ["stool", 1.7, 0.6], ["shelf", 0.4, -2.95, 0, 0], ["chest", -4.6, 1.8, 0.1], ["water", -4.7, -0.4], ["bed", 3.9, -1.6], ["stool", 4.4, 1.6], ["sack", -4.2, 0.6],
  ], [[-2.8, -1.9, "#ff8a3a"]]);
  inside("warhide", [
    ["bed", 4.2, -2, 0.05], ["chest", 3.6, 1.8, W * 0.9], ["table", -1.4, -0.6, 0.06], ["stool", -3, -0.4], ["warbanner", -4.4, -2.9, 0.1], ["rack", 0.8, -3.2], ["brazier", -4.3, 1.6], ["drum", 1.3, 2.4],
  ], [[-3.6, 1.2, "#ff8a3a"], [3.6, 0, "#ffb070"]]);
  // 무덤: 어귀의 방, 부족들의 방, 왕의 방
  inside("howe", [
    ["relief", -3.9, 4.6, W, 0], ["relief", 3.9, 4.6, E, 1], ["brazier", -3.2, 0], ["menhir", 3.3, -0.4, 0.4, 1], ["relief", -2.9, -1.68, 0, 2], ["bones", 2.4, 1.4, 0.6],
    ["menhir", -3.6, -5.6, 0.2, 0], ["menhir", 3.6, -5.6, 1.3, 2],
  ], [[0, 4.4, "#b9c4e6"], [-2.8, 0.3, "#8fb4ff"], [0, -4, "#8fb4ff"]]);
  { const p = within("howe", 0, -4.3); put("kingbox", p.x, p.z, 0, 0).not = "king_open"; put("kingbox", p.x, p.z, 0, 1).if = "king_open"; }
  for (const [x, z, v] of [[263.6, 48, 0], [276.6, 48.4, 2], [261, 53, 1], [279.6, 54.4, 0]] as const) put("menhir", x, z, x, v);

  // ---- 들머리와 몰이꾼의 길: 양의 뼈로 만든 표식
  for (const [x, z, t] of [[14.6, 138.6, 0.7], [15.4, 148.4, 1.1], [118.4, 193.6, -0.2], [129.6, 194.4, 0.3], [287.4, 101.4, -0.9], [277, 113.6, -0.4]] as const) put("bonesign", x, z, t);
  put("signpost", 21, 139.4); put("signpost", 131.4, 188.6); put("bones", 24, 149.6, 0.4); put("bones", 114, 190, 1.2);
  for (const k of [-1, 0, 1]) put("bridge", BRIDGE.x + k * 2, BRIDGE.z - k * 0.14, 0.07, 0, 0.62);

  // ---- 오크의 진
  for (const [x, z, t, v] of [[131, 79, 0.9, 0], [143, 70, 0.5, 1], [178.4, 77, -0.7, 0], [133, 98, 1.5, 1], [174.6, 101.6, -1.7, 0]] as const) put("hidetent", x, z, t, v);
  fire(FIRE.x, FIRE.z, 2);
  for (const [x, z, t] of [[149.4, 90, 0.8], [155.8, 90.2, -0.8], [152.4, 84.4, 0.1]] as const) put("log", x, z, t);
  put("warstone", 161.4, 76.4, -0.5); put("warbanner", 165.4, 74.4, -0.2); put("warbanner", 154.4, 68.6, 0.2);
  put("meatrack", 142.6, 81, 0.2); put("meatrack", 146.4, 101.6, -0.1); put("hideframe", 138, 89.4, 0.6); put("hideframe", 168.6, 95.4, -0.4); put("hideframe", 171.6, 88.6, -0.9);
  put("cookpot", 144.6, 95.4); put("water", 146.4, 94); put("water", 147.2, 94.6); put("crate", 170, 83, 0.3); put("crate", 171.4, 82.4, -0.1, 1); put("barrel", 171.4, 84.4); put("oil", 173, 83.2); put("oil", 136.4, 85.4);
  put("rack", 164.6, 81.4, -0.6); put("drum", 158.4, 78, 0.2); put("hay", 128.6, 88.4, 0.4); put("hay", 127.6, 90.8, 1.2); put("bones", 140.4, 76.4, 0.6); put("bones", 162.6, 98.4, 1.9);
  for (const [x, z, t] of [[135.6, 83.6, 0.4], [173, 80.6, -0.6], [137.4, 100.6, 1.1], [170.4, 99.4, -0.5]] as const) put("bedroll", x, z, t, 1);
  for (const [x, z] of [[147.6, 74.4], [170.8, 73.4], [141, 103.4], [164, 104.4]]) put("torch", x, z), map.ambient.push({ fx: "alles/flame", x, z, lift: 1.2, glow: 0 }), lamp(x, z, 1.5, 16, 8);
  // 소를 가두는 울
  for (let i = 0; i < 7; i++) put("fence", 160.4 + i * 2.1, 124.4 + Math.sin(i * 0.5) * 0.4, 0.04 * i, 0);
  put("manger", 168, 126.6, 0.05); put("manger", 172.4, 126.8, -0.04);

  // ---- 도전의 돌
  for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.2; if (i !== 0) put("menhir", RING.x + Math.cos(a) * (RING.r + 1.4), RING.z + Math.sin(a) * (RING.r + 1.4) * 0.86, -a, i % 3); }
  put("warbanner", RING.x - 1, RING.z - RING.r - 2.6, 0);

  // ---- 오거의 구덩이
  put("chainpost", STAKE.x, STAKE.z, 0.3, 0).not = "ogre_free"; put("chainpost", STAKE.x, STAKE.z, 0.3, 1).if = "ogre_free";
  for (const [x, z, t] of [[202.4, 97.6, 0.4], [204.4, 97, 0.1], [214.4, 97.2, -0.2], [216.6, 98.4, -0.7], [217.8, 100.4, -1.3], [218, 107, 1.8]] as const) put("palisade", x, z, t);
  for (const [x, z, t] of [[213.6, 107.6, 0.3], [205.4, 107, 1.4], [215, 103, 2.2], [203.6, 101.6, 0.8]] as const) put("bones", x, z, t);
  put("water", 203.4, 105);

  // ---- 봉화대
  put("beacon", BEACON.x, BEACON.z, 0, 0).not = "beacon_lit"; put("beacon", BEACON.x, BEACON.z, 0, 1).if = "beacon_lit";
  put("hidetent", 38.4, 52, 0.7, 0); put("bedroll", 41.6, 56.6, 0.4, 1); put("log", 50.6, 58.4, -0.5); put("hay", 52, 53.4, 0.5); put("water", 41, 60); put("crate", 43, 60.6, 0.2);

  // ---- 와이번의 둥지
  put("nest", NEST.x, NEST.z); put("eggs", NEST.x + 0.4, NEST.z - 0.6).not = "eggs_gone";
  for (const [x, z, t] of [[147.6, 28.6, 0.3], [163.4, 23, 1.6], [150, 20.4, 0.9]] as const) put("bones", x, z, t);
  put("tor", 140.6, 13.4, 0.3, 0); put("tor", 172, 14, 1.2, 1);

  // ---- 벼랑 끝: 돌무덤 열하나 가운데 셋만 찼다
  for (let i = 0; i < 11; i++) put("howl", 243.6 + (i % 6) * 2.5, 103.4 + Math.floor(i / 6) * 3.6 + Math.sin(i * 1.7) * 0.3, (rand(i, 1901) - 0.5) * 0.2, i < 3 ? 0 : 1);
  put("bedroll", 257.6, 113.6, 0.5); put("cookpot", 255, 115.4); put("crate", 259, 111.6, 0.2);

  // ---- 골짜기의 마차
  put("wagonover", WRECK.x, WRECK.z, 0.25); put("coffer", 246.6, 157, 0.4); put("sack", 249.4, 158); put("crate", 255.6, 157, 0.5, 1); put("barrelDown", 257, 152, 0.4); put("bones", 243, 152.4, 1.1);

  // ---- 양치기의 돌집: 울이 둘렀는데 양은 넷뿐이다
  for (let i = 0; i < 6; i++) put("fence", 236.4 + i * 2.1, 182.4, 0.02 * i);
  for (let i = 0; i < 5; i++) if (i !== 3) put("fence", 248.4, 183.6 + i * 2.1, W);
  for (let i = 0; i < 6; i++) if (i !== 1) put("fence", 237.4 + i * 2.1, 193.4, 0);
  put("manger", 242, 184.4); put("hay", 245.6, 185, 0.5); put("hay", 234, 184.6, 1); put("water", 233.4, 187); put("stump", 221, 189.4); put("log", 218.6, 188.4, 0.4); put("scarecrow", 251.4, 191);

  // ---- 현상금 사냥패의 야영
  fire(HUNT.x, HUNT.z, 1.4);
  put("tent", 160.4, 176.4, 0.5, 1); put("tent", 170.4, 176.8, -0.5, 0); put("earline", 165.2, 175.4); put("log", 162.4, 181.6, 0.8); put("log", 167.6, 181.8, -0.8);
  put("bedroll", 158.8, 180.4, 0.6); put("bedroll", 171.6, 180.6, -0.6, 1); put("crate", 172.6, 178.4, 0.2); put("rack", 157.4, 177.6, 0.9); put("trap", 176, 184.6, 0.3); put("trap", 154.4, 185, 1);

  // ---- 늪에 가라앉은 것
  put("sunken", 27.4, 164.6, 0.4); put("boat-over", 76.6, 172, 0.7); put("deadtree", 33, 178); put("deadtree", 84, 158.6); put("deadtree", 60.4, 186); put("bones", 47.6, 187.4, 0.4);
  if (!burnt) for (const [x, z] of [[24, 172], [64, 164.6], [88, 168.6], [40, 160.4]]) lamp(x, z, 0.9, 9, 6, "#8fe0c8");

  // 물이 빨려 드는 바위틈 (파도 메아리 동굴의 지붕)
  for (const [x, z, t, v] of [[31.4, 161.6, 0.4, 0], [36, 161.4, 1.8, 2], [33.8, 160.6, 0.9, 1]] as const) put("rock", x, z, t, v);
  put("howl", 33.6, 162.6, 0, 2);

  // ---- 바위 탑: 멀리서도 보이는 길잡이
  for (const [x, z, v] of [[82, 55, 0], [222.6, 64.6, 1], [17.6, 97.6, 2], [287, 75, 0], [237.6, 32.6, 1], [198, 20, 2], [94, 22, 1], [66, 24, 2], [190, 166, 2], [212, 145, 1], [74, 105, 2], [104, 172, 0], [282, 178, 0], [30, 24, 0]] as const) put("tor", x, z, x * 1.3, v);

  // ---- 벼랑을 오르내리는 자리
  for (const c of CLIMBS) {
    const w = wallOn(map, c.from, c.to), p = put(c.how, w.lip.x, w.lip.z, w.yaw, 0, w.high);
    if (c.if) p.if = c.if;
  }
}
