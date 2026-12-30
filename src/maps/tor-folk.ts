// 와이번 토르 황야에 사는 이들, 살필 자리, 드나드는 길, 황야의 장치. 말은 src/story/tor*.ts, 움직임은 src/sim/heath.ts, 소품은 tor-places.ts에 있다.

import type { GameMap } from "../sim/map";
import { BEACON, climbs, FIRE, LEDGE, NEST, RING, STAKE } from "./tor-places";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);
/** 진에 사는 무리들. 하나를 치면 모두가 나선다. */
export const HORDE = ["camp", "guards"];

export function settle(map: GameMap, burnt: boolean): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  map.foes = [
    ...(burnt ? [] : [
      ...band(0, "camp", FIRE.x, FIRE.z, [["orc", 144.6, 88.4], ["orc", 163.6, 90.6], ["orc", 148.4, 97.6], ["hurler", 157.6, 98.4], ["orc", 170, 82.6]]),
      ...band(1, "guards", 128, 122, [["orc", 140, 110.4], ["hurler", 160, 112.8]]),
      ...band(2, "beacon", 46, 72, [["hurler", 49.4, 57.8], ["orc", 43.6, 58.4]]),
      ...band(3, "patrol", 196, 118, [["orc", 196.4, 112.6], ["orc", 199.4, 115.4], ["hurler", 193.6, 116]]),
    ]),
    ...band(4, "herd", 160, 137, [["rothe", 175, 137.5], ["rothe", 188, 135.6], ["rothe", 182.4, 143], ["rothe", 194.4, 141], ["rothe", 170.4, 143.6]]),
    ...band(5, "drowned", 27, 160, [["blight", 34.4, 161.4, { hide: true }], ["blight", 24.6, 168, { hide: true }], ["blight", 20.6, 161, { hide: true }]]),
    ...band(6, "strays", 66, 118, [["wolf", 70.4, 112], ["wolf", 74, 115.4]]),
  ];
  const lv: Record<string, number> = { camp: 5, guards: 5, beacon: 4, patrol: 5, herd: 4, drowned: 5, strays: 4 };
  for (const f of map.foes) f.lv = lv[f.band!];
  for (const f of map.foes) if (["herd", ...HORDE].includes(f.band!)) f.tame = true;

  map.folk = [
    ...(burnt ? [] : [
      at("karga", 158.8, 74.6, FIRE.x, FIRE.z, { not: "orcs_march" }),
      at("nuga", 147.4, 82.6, FIRE.x, FIRE.z, { sits: true }),
      at("tarsh", 135.4, 96.4, 126, 108),
      at("bo", 150.8, 80.4, 147.4, 82.6),
      at("mung", STAKE.x + 1.2, STAKE.z + 1.4, 214, 108, { not: "ogre_free" }),
      at("mung", 234.4, 194.4, 238, 190, { if: "mung_shepherd", back: true }),
      at("iso", 227.4, 191.4, 222, 197),
      at("clover", 240.4, 188.6, 236, 190, { not: "lamb_1" }),
      at("cotton", 242.8, 190.6, 238, 192, { not: "lamb_2" }),
      at("pebble", 239.6, 191.8, 236, 194, { not: "lamb_3" }),
      at("button", 237.4, 189.4, 232, 192),
      at("talon", NEST.x, NEST.z + 1.6, NEST.x, NEST.z + 8),
    ]),
    at("vola", LEDGE.x, LEDGE.z, LEDGE.x + 3, LEDGE.z + 6, { not: "vola_leads" }),
    at("vola", LEDGE.x, LEDGE.z, LEDGE.x + 3, LEDGE.z + 6, { if: "vola_left", back: true }),
    ...(burnt ? [] : [at("vola", 156.6, 79.4, FIRE.x, FIRE.z, { if: "vola_leads", back: true })]),
    at("heda", 166.4, 178.4, 160, 184, { not: "hunters_gone" }),
    at("rolf", 162.6, 182.4, 165, 180, { sits: true, not: "hunters_gone" }),
    at("minka", 168.6, 181.6, 165, 180, { not: "hunters_gone" }),
    at("jaro", 160.6, 178.8, 165, 180, { sits: true, not: "hunters_gone" }),
    at("ilse", 171.6, 178, 176, 172, { not: "hunters_gone" }),
    at("felik", 236, 152.5, 251, 153),
    // 로완을 싣고 성에서 내려온 마차. 굴대가 부러져 전쟁길 가에 하루를 서 있다
    at("valen", 266.4, 108.6, 258, 108, { if: "rowan_moved" }),
    at("hanel", 273.6, 112.4, 280, 118, { if: "rowan_moved" }),
    at("kol", 263.6, 104, 258, 100, { if: "rowan_moved" }),
    at("rowan", 271.6, 105.6, 266, 108, { if: "rowan_moved" }),
  ];

  map.tells = [
    { id: "torgate", x: 122, z: 192, r: 6 }, { id: "torwest", x: 14, z: 142, r: 6 }, { id: "toreast", x: 288, z: 104.6, r: 6 },
    { id: "bonesign", x: 128.4, z: 186, r: 2.2 }, { id: "campsight", x: 144, z: 128, r: 9 }, { id: "campedge", x: 143, z: 106, r: 6 }, { id: "warstone", x: 161.4, z: 76.4, r: 2 },
    { id: "ringstones", x: RING.x, z: RING.z, r: 6 }, { id: "pit", x: STAKE.x, z: STAKE.z, r: 7 }, { id: "ridge", x: 204, z: 58, r: 7 }, { id: "ridgewest", x: 60, z: 104, r: 7 },
    { id: "beaconfire", x: BEACON.x, z: BEACON.z, r: 2.4 }, { id: "beaconview", x: 42, z: 62, r: 6 }, { id: "beaconslab", x: 51.6, z: 53.6, r: 1.8 },
    { id: "herdfield", x: 178, z: 140, r: 13 }, { id: "nestclimb", x: 178, z: 47, r: 6 }, { id: "nestloot", x: 163.4, z: 21.4, r: 2.4 }, { id: "eggs", x: NEST.x, z: NEST.z, r: 2.2 },
    { id: "cairns", x: 240, z: 112, r: 5 }, { id: "wreckroad", x: 243, z: 158, r: 7 }, { id: "leadchest", x: 249.4, z: 156, r: 2.2 }, { id: "foldyard", x: 226, z: 195, r: 6 },
    { id: "earline", x: 158, z: 184, r: 3 }, { id: "bogedge", x: 56, z: 146, r: 6 }, { id: "bogfire", x: 40, z: 172, r: 6 }, { id: "sunken", x: 27.4, z: 164.6, r: 2.2 },
    { id: "howedoor", x: 270, z: 50.6, r: 2.4 }, { id: "howein", x: 270, z: 45, r: 4 }, { id: "coffin", x: 270, z: 41.4, r: 1.8 }, { id: "warpath", x: 262, z: 118, r: 6 },
    { id: "heathwagon", x: 266, z: 110, r: 9 }, { id: "ashland", x: 150, z: 130, r: 40 }, { id: "eggcamp", x: 140.4, z: 104, r: 2.4 }, { id: "egghunt", x: 158, z: 187.4, r: 2.4 }, { id: "emptycamp", x: 152.6, z: 91, r: 8 }, { id: "convoyoff", x: 268, z: 109, r: 10 },
    { id: "boghole", x: 33.6, z: 162.6, r: 2.4 }, { id: "afterheath", x: 120, z: 140, r: 9 },
  ];
  map.places = [
    { id: "camp", name: "오크의 진", x: FIRE.x, z: FIRE.z, icon: "fight" }, { id: "ring", name: "도전의 돌", x: RING.x, z: RING.z, icon: "stone" }, { id: "pit", name: "오거의 구덩이", x: STAKE.x, z: STAKE.z, icon: "den" },
    { id: "beacon", name: "봉화대", x: BEACON.x, z: BEACON.z, icon: "tower" }, { id: "nest", name: "와이번의 둥지", x: NEST.x, z: NEST.z, icon: "den" }, { id: "ledge", name: "벼랑 끝", x: LEDGE.x, z: LEDGE.z, icon: "grave" },
    { id: "wreck", name: "골짜기의 마차", x: 251, z: 153, icon: "wreck" }, { id: "fold", name: "양치기의 돌집", x: 227.5, z: 187, icon: "house" }, { id: "hunt", name: "사냥패의 야영", x: 165, z: 180, icon: "tent" },
    { id: "bog", name: "늪", x: 50, z: 162, icon: "water" }, { id: "howe", name: "묻힌 왕의 무덤", x: 270, z: 46, icon: "grave" }, { id: "warpath", name: "전쟁길", x: 268, z: 108, icon: "sign" },
    { id: "boghole", name: "늪의 물구멍", x: 33.6, z: 162.6, icon: "cave" },
  ];

  map.exit = { x: 123.6, z: 197 };
  const ways = climbs(map), top = ways[13];
  map.tells.push({ id: "ridgerope", x: top.x, z: top.z, r: 2.2 });
  map.gates = [
    ...ways,
    { x: 123.6, z: 200, r: 2.6, dir: [0, 1], to: "wilds", at: { x: 299.4, z: 209, yaw: 0 }, label: "몰이꾼의 길로 떠나기 (트라이보어 길, 하루 반)" },
    { x: 5.4, z: 142.6, r: 2.4, dir: [-1, 0], to: "phandalin", at: { x: 169.4, z: 128, yaw: Math.PI / 2 }, label: "판달린으로 떠나기 (하룻길)" },
    { x: 294.6, z: 105.6, r: 2.4, dir: [1, 0], to: "castle", at: { x: 10.6, z: 64, yaw: -Math.PI / 2 }, label: "전쟁길을 따라 떠나기 (크래그모 성, 이틀)" },
    { x: 33.6, z: 162.6, r: 1.9, to: "mine", at: { x: 170.6, z: 6, yaw: Math.PI / 4 }, if: "boghole", way: true, label: "늪의 물구멍으로 내려가기 (파도 메아리 동굴)" },
  ];
  map.works = {
    moor: {
      camp: { x: FIRE.x, z: FIRE.z + 2, r: 27, bands: [...HORDE, "patrol", "beacon"], leave: [[146, 120], [161, 138.5], [184.5, 155], [205, 177], [227, 163.5], [255, 165.5], [275.5, 144.5], [282, 118], [288, 112]] },
      ring: RING, wyvern: "talon", nest: [NEST.x, NEST.z + 1.6],
      graze: [[180, 139], [196, 150], [166, 146], [150, 154], [176, 156]],
      beacon: {
        beacon_one: {
          camp: [[131.5, 114.5], [109.5, 135.5], [84.5, 148.5], [63.5, 159], [49, 135.5], [41, 111], [60, 92]],
          guards: [[133.5, 122], [111.5, 133.5], [86.5, 146.5], [65.5, 161], [51, 137.5], [40, 113.5], [44, 96]],
          patrol: [[182.5, 118.5], [161, 139.5], [138.5, 158], [109.5, 162], [79, 162], [56, 151], [41.5, 128], [38, 118]],
        },
        beacon_two: {
          camp: [[145.5, 120.5], [161.5, 139], [185.5, 153.5], [213, 156], [239.5, 164.5], [265, 157], [275, 134.5], [270, 118]],
          guards: [[171.5, 137.5], [193.5, 154], [222, 159], [249, 166.5], [275.5, 162.5], [275, 134.5], [272, 122]],
          patrol: [[222.5, 134.5], [247, 148], [276, 147.5], [271, 121.5], [264, 114]],
        },
      },
    },
    rout: { flag: "camp_fled", beat: ["camp_burnt", "horde_gone"], side: "orc" },
  };
}
