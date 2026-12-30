// 네버윈터 숲에 사는 이와 재가 된 사람들, 살필 자리, 드나드는 길, 재바람과 용의 장치. 말은 src/story/forest*.ts, 소품은 forest-places.ts에 있다.

import type { GameMap } from "../sim/map";
import type { Mood } from "./forest";
import { SPIRE, THUNDER, TOLL, within } from "./forest-places";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);
const S = Math.PI;

export function settle(map: GameMap, mood: Mood): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  type TellAt = NonNullable<GameMap["tells"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });
  const spot = (id: string, house: string, x: number, z: number, r: number): TellAt => ({ id, ...within(house, x, z), r });
  /** 재가 아직 걷는 땅인가. */
  const walks = mood === "forest" || mood === "drift", tame = { tame: true };

  map.foes = [
    ...(walks ? [
      ...band(0, "plaza", 80, 52, [["ashen", 70, 55, tame], ["ashen", 88, 56.4, tame], ["ashen", 78, 49.4, tame]]),
      ...band(1, "lane", 112, 60, [["ashen", 107, 57.4, tame], ["ashen", 116, 60, tame]]),
      ...band(2, "mill", 60, 66, [["ashen", 66.4, 65, tame], ["ashen", 57.4, 62.4, tame]]),
    ] : []),
    ...(mood === "meadow" ? [] : [
      ...band(3, "vale", 164, 124, [["blight", 171.4, 129.6, { hide: true }], ["blight", 176.8, 127.4, { hide: true }], ["blight", 174.2, 132.8, { hide: true }]]),
      ...band(4, "vale", 172, 130, [["blight", 180.2, 130.4, { hide: true }], ["blight", 178.2, 137, { hide: true }]]),
    ]),
  ];
  // 무리마다의 레벨. 일행을 따라 오르지 않는다
  const lv: Record<string, number> = { plaza: 4, lane: 4, mill: 4, vale: 6 };
  for (const f of map.foes) f.lv = lv[f.band!];
  map.folk = [
    // ---- 숲지기의 것들
    at("reshana", THUNDER.x - 8.6, THUNDER.z + 5.4, 122, 101),
    at("reshana", THUNDER.x - 8.6, THUNDER.z + 5.4, 122, 101, { if: "reshana_left", back: true }),
    at("mossy", THUNDER.x - 11.8, THUNDER.z + 6.4, 120, 101),
    at("limp", 54.4, 144.4, 50, 141, { hurt: true, not: "limp_free" }),
    at("limp", 47.2, 141.4, 47, 146, { if: "limp_free", sits: true }),
    at("pirn", 213.6, 114.6, 208, 110, { not: "pirn_home" }),
    // ---- 재꾼. 도레트는 어머니를 찾은 뒤로 빵집 앞을 떠나지 않는다
    ...(mood === "forest" ? [
      at("doret", 145.8, 47.2, 148, 53, { not: "doret_mother" }),
      at("hask", 136.6, 49.6, 136.4, 47.4),
      at("willa", 150.8, 48.6, 148, 49.6),
      at("juno", 146.4, 42.4, 146.6, 43.6),
      at("tolm", 152.6, 53, 148, 49.6),
      at("reeve", 160.8, 48.4, 160, 40),
    ] : []),
    ...(mood === "grove" ? [] : [at("doret", 104.4, 75.4, 102, 74, { if: "doret_mother", back: true })]),
    // ---- 재가 된 사람들
    ...(walks ? [at("orsa", 58, 47.6, 70, 52), at("maud", 101.6, 75, 98, 80), (({ x, z }) => at("brann", x, z, x, z + 4))(within("horse", -4.6, -3))] : []),
    at("irsas", SPIRE.x + 10, SPIRE.z + 4, 203, 34),
  ];
  map.tells = [
    // ---- 살아 있는 숲
    { id: "forestview", x: 111, z: 153, r: 5 },
    { id: "forestsign", x: 114.4, z: 154.6, r: 1.8 },
    { id: "leftcart", x: 104.4, z: 149.6, r: 3 },
    { id: "calling", x: 114, z: 128, r: 4 },
    { id: "highpath", x: 12, z: 102, r: 4 },
    { id: "burrowyard", x: 45, z: 142, r: 4 },
    spot("burrowmap", "burrow", 2.6, -2, 1.7),
    { id: "valeview", x: 165, z: 124, r: 3.6 },
    { id: "valespring", x: 181.4, z: 125, r: 2.2 },
    { id: "pirnrocks", x: 208, z: 110.6, r: 3 },
    { id: "vinegate", x: 233.6, z: 87.6, r: 2.4 },
    // ---- 경계
    { id: "ashline", x: 115.6, z: 102, r: 4 },
    { id: "thunderhail", x: 122.4, z: 101, r: 4 },
    { id: "thunderdead", x: THUNDER.x - 5, z: THUNDER.z + 5, r: 12 },
    { id: "thunderleaf", x: THUNDER.x - 5, z: THUNDER.z + 5, r: 6 },
    // ---- 묻힌 마을
    { id: "villageview", x: 88, z: 68, r: 5 },
    { id: "villagegreen", x: 86, z: 64, r: 8 },
    { id: "ashsquare", x: 80, z: 54, r: 5 },
    { id: "ashwell", x: 75, z: 56, r: 1.9 },
    { id: "lastbell", x: TOLL.x, z: TOLL.z + 1.2, r: 2.8 },
    spot("midwifein", "midwife", -1, 1.6, 2.4),
    spot("midwifebox", "midwife", 4.4, -1.2, 1.6),
    spot("innsupper", "horse", 0, 2, 2.6),
    spot("wheelin", "wheel", -1.4, 1.4, 2.2),
    spot("bakeryin", "bakery", 0, 1.4, 2),
    spot("herbshelf", "herbs", 1.8, -1.9, 1.5),
    spot("shrinepews", "warden", -1.4, 1.6, 2.2),
    { id: "wardengraves", x: 83, z: 29.6, r: 2.6 },
    { id: "roofonly", x: 35, z: 60.4, r: 3 },
    // ---- 재꾼과 망루
    { id: "digcamp", x: 148, z: 55, r: 4 },
    { id: "mimic", x: 176, z: 52, r: 4 },
    { id: "irsashail", x: 206, z: 32.6, r: 4 },
    { id: "spireroot", x: SPIRE.x, z: SPIRE.z + 4, r: 2.4 },
    { id: "voicejars", x: 207.6, z: 34.6, r: 1.7 },
    { id: "woodtrail", x: 7.6, z: 18, r: 2.6 }, { id: "woodtrailroot", x: 7.6, z: 18, r: 2.6 }, { id: "woodtrailshut", x: 8.4, z: 18, r: 3.4 }, { id: "afterwood", x: 109, z: 154, r: 6 },
  ];
  map.places = [
    { id: "gate", name: "숲 어귀", x: 111, z: 156, icon: "sign" },
    { id: "burrow", name: "숲지기의 움막", x: 45, z: 140.4, icon: "house" },
    { id: "vale", name: "병든 골", x: 174, z: 131, icon: "den" },
    { id: "thunder", name: "천둥나무", x: THUNDER.x - 5, z: THUNDER.z + 5, icon: "stone" },
    { id: "square", name: "선더트리 광장", x: 80, z: 54, icon: "house" },
    { id: "bell", name: "마지막 종", x: TOLL.x, z: TOLL.z + 3, icon: "tower" },
    { id: "midwife", name: "산파의 집", x: 55, z: 46, icon: "house" },
    { id: "inn", name: "밤색 말 여관", x: 106, z: 50, icon: "house" },
    { id: "bakery", name: "빵집", x: 101, z: 74.4, icon: "house" },
    { id: "camp", name: "재꾼의 천막", x: 148, z: 48, icon: "tent" },
    { id: "spire", name: "용의 망루", x: 205, z: 32, icon: "tower" },
    { id: "hideout", name: "개울가 바위틈", x: 213, z: 114, icon: "cave" },
    { id: "oldtrail", name: "재에 묻힌 굴", x: 7.2, z: 18, icon: "cave" },
    { id: "vines", name: "덩굴이 엉킨 문", x: 233.6, z: 87.6, icon: "sign" },
  ];
  map.exit = { x: 109, z: 160 };
  // 번호는 바꾸지 않는다. 앞의 셋은 땅이 바뀔 때 저절로 쓰인다 (shift)
  const turn = (to: string, label: string) => ({ x: THUNDER.x - 7, z: THUNDER.z + 6, r: 0, to, at: { x: THUNDER.x - 7, z: THUNDER.z + 6, yaw: 0 }, label, stay: true });
  map.gates = [
    turn("meadow", "종소리가 숲 끝까지 퍼진다"), turn("grove", "뿌리가 마을을 덮는다"), turn("drift", "재가 남쪽으로 흐른다"),
    { x: 109.4, z: 160.6, r: 2, dir: [0, 1], to: "phandalin", at: { x: 170.4, z: 45, yaw: S / 2 }, label: "판달린으로 떠나기 (하룻길)" },
    { x: 6, z: 101.6, r: 2, dir: [-1, 0], to: "wilds", at: { x: 50.4, z: 131.4, yaw: S }, way: true, label: "높은 숲길로 떠나기 (벼락 맞은 나무)" },
    { x: 234.9, z: 87.6, r: 1.8, dir: [1, 0], to: "castle", at: { x: 70, z: 41.4, yaw: S }, if: "warden_way", way: true, label: "숲지기의 길로 떠나기 (하룻길)" },
    { x: 7.2, z: 18, r: 1.9, dir: [-1, 0], to: "mine", at: { x: 5.6, z: 6.4, yaw: Math.PI }, if: "wood_path", way: true, label: "뿌리 밑의 굴로 들어가기 (파도 메아리 동굴)" },
  ];
  const all = [{ flag: "bell_tolled", gate: 0 }, { flag: "village_rooted", gate: 1 }, { flag: "ash_loosed", gate: 2 }];
  if (mood === "forest") map.shift = all;
  if (mood === "drift") map.shift = [all[0]];
  map.works = {
    ...(walks ? { ash: {
      lee: [{ x: THUNDER.x - 3, z: THUNDER.z + 2, r: 9 }, { x: 175, z: 131, r: 18 }],
      walks: {
        plaza: [[70, 55], [79, 49.4], [90, 54.4], [88, 58.6], [79, 59], [72, 51]],
        lane: [[107, 57.4], [116, 60], [122, 57], [112, 61.4]],
        mill: [[66.4, 65], [57.4, 62.4], [50.4, 61.4], [62, 60.6]],
      },
      pace: { orsa: [[66, 50.4], [76, 53.4], [88, 53], [76, 53.4], [66, 50.4], [58, 47.6]] },
    } } : {}),
    rout: { flag: "diggers_left", beat: ["beat_diggers"], side: "digger", spare: { doret: "doret_mother" } },
    shots: [{ flag: "tower_down", x: SPIRE.x + 8, z: SPIRE.z + 4, r: 4.6 }],
  };
}
