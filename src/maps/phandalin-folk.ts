// 판달린의 사람들과 붉은 망토, 살필 자리, 드나드는 길, 마을의 장치. 하는 말은 src/story/phandalin.ts에 있다.

import type { GameMap, NightSpot } from "../sim/map";
import { HOUSES, OWNERS, within } from "./phandalin-places";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export function settle(map: GameMap): void {
  type Folk = NonNullable<GameMap["folk"]>[number];
  type TellAt = NonNullable<GameMap["tells"]>[number];
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });
  /** 집 안에 선 사람. 자리는 집의 한가운데에서 잰다. */
  const home = (who: Folk["who"], id: string, x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => { const p = within(id, x, z), q = within(id, tx, tz); return at(who, p.x, p.z, q.x, q.z, more); };
  const spot = (id: string, house: string, x: number, z: number, r: number): TellAt => ({ id, ...within(house, x, z), r });
  const free: Partial<Folk> = { not: "town_free" };

  map.folk = [
    // ---- 마을 사람
    home("hilde", "inn", -2.6, -3.2, -2.6, 2),
    home("felik", "inn", -1.3, -3.2, -1.3, 2, { if: "felik_sent", back: true }),
    home("roywyn", "inn", 6.9, 2.3, 6, 4.5),
    home("pella", "inn", -7.4, -2.9, -7.4, -4.5, { if: "pella_free", back: true }),
    home("otto", "inn", 0.4, 1.4, 2.7, -1, { if: "otto_free", back: true }),
    home("adan", "inn", -3.7, 3.4, 0, 5, { if: "adan_free", back: true }),
    // 우리에게 등을 돌리고 떠난 동료들
    home("surina", "inn", 6.6, -2.8, 0, 0, { if: "surina_left", back: true }), home("vistra", "inn", 2.9, 3.2, 2.7, -1, { if: "vistra_left", back: true }), home("cora", "inn", -6.6, 2.4, -5, 0, { if: "cora_left", back: true }), home("callista", "inn", 1.8, -0.9, 1, 2, { if: "callista_left", back: true }),
    home("rowan", "inn", 7.2, 4.6, 3, 2, { if: "rowan_left", back: true }), home("gureum", "inn", -3.2, 0.6, -1, 1, { if: "gureum_left", back: true }), home("roywyn", "inn", 6.9, 2.3, 6, 4.5, { if: "roywyn_left", back: true }), home("tallis", "inn", -6.2, -1.2, -4, 1, { if: "tallis_left", back: true }),
    home("barsen", "shop", -0.6, -2.7, -0.6, 3),
    home("dagna", "smith", -0.6, 0.5, -0.6, 4),
    home("mirna", "exchange", -3.4, -1.7, -3.4, 3),
    home("bekk", "exchange", 2.5, 1.5, -1, 3),
    home("harlan", "hall", -1.4, -2, -1, 3),
    home("cedric", "hall", 5.4, -1.6, 4, 2),
    home("yeva", "shrine", 0, -1.7, 0, 4),
    at("nan", 98.6, 86.2, 96, 82),
    at("maren", 80.4, 81.4, 84, 83, { if: "maren_free", back: true }),
    at("tam", 82.2, 80.8, 84, 83, { if: "tam_free", back: true }),
    at("mila", 63, 126.6, 66, 123),
    // ---- 저택 지하에서 돌아온 이들
    at("jory", 164.4, 111.4, 168, 109, { if: "jory_free", back: true }),
    at("petra", 166.6, 112.2, 168, 109, { if: "petra_free", back: true }),
    at("obb", 169.4, 111.8, 168, 109, { if: "obb_free", back: true }),
    at("pepper", 49.8, 121.6, 48, 126, { if: "horses_home", back: true }),
    at("bramble", 51.6, 123.6, 50, 128, { if: "horses_home", back: true }),
    at("honey", 49.8, 126, 49, 130, { if: "horses_home", back: true }),
    at("edran", 15.4, 64.6, 22, 60),
    // 재가 흘러오면 천막촌은 다시 떠난다
    at("grun", 166.2, 107.4, 168, 109, { not: "ash_loosed" }),
    at("asha", 170.6, 106.8, 168, 109, { not: "ash_loosed" }),
    at("pirn", 171.8, 108.4, 168, 109, { if: "pirn_home", not: "ash_loosed", back: true }),
    at("westra", 137.8, 46.6, 137, 44),
    at("westra", 137.8, 46.6, 137, 44, { if: "westra_left", back: true }),
    // ---- 붉은 망토
    at("pol", 36.8, 114.4, 30, 116, free),
    at("gemma", 36.6, 118, 30, 116, free),
    home("rik", "smith", 0.6, 3.1, -0.6, 0.5, free),
    home("idris", "tavern", 5.8, 1.2, 3, 1.6, free),
    home("torv", "tavern", -2.6, -0.4, -5.4, 1, free),
    home("nils", "tavern", -3.2, 2.9, -4.8, 2.2, free),
    at("oda", 94.6, 21.6, 95, 30, free),
    at("sten", 98.2, 21, 97, 30, free),
  ];
  // 밤의 자리. 적지 않은 사람은 낮과 같다. 침대에는 머리가 베개에 닿게 발치로 조금 내려 눕는다
  const bed = (id: string, x: number, z: number): NightSpot => ({ ...within(id, x, z + 0.26), yaw: 0, how: "bed" });
  const mat = (x: number, z: number, yaw: number): NightSpot => ({ x: x + Math.sin(yaw) * 0.2, z: z + Math.cos(yaw) * 0.2, yaw, how: "floor" });
  const nod: NightSpot = { how: "chair" }, deal = ["cedric_quit", "cedric_dead", "mirna_dead", "rowan_sold_town", "mine_map", "vault_open", "deal_heard"];
  // 붉은 망토 둘이 저택의 짐을 동쪽 통나무 앞까지 지고 갔다가 빈손으로 돌아온다
  const haul: [number, number, number][] = [[94.6, 23, 300], [88, 23, 0], [82, 30, 0], [80.6, 40, 0], [84, 49, 0], [89.6, 56, 0], [92, 70, 0], [91, 79, 0], [106, 84, 0], [130, 86.2, 0], [150, 86, 0], [154, 96, 0], [156, 106, 0], [153, 117, 0], [169, 119.6, 360]];
  const trip = [...haul, ...haul.slice(1, -1).reverse()], beside = trip.map(([x, z, n]): [number, number, number] => [x + 0.5, z + 0.9, n]), walk = { how: "up" as const, not: ["town_free", "logs_open"] };
  map.night = {
    shut: HOUSES.map((h, i) => (["shop", "exchange", "hall", "farm", "elder"].includes(h.id) && OWNERS[h.id] ? i : -1)).filter((i) => i >= 0),
    wake: ["tavern", "tollgate"],
    folk: {
      hilde: [{ how: "up" }], felik: [nod], roywyn: [bed("inn", 8.4, 4)], pella: [bed("inn", 6, -3.7)], otto: [bed("inn", 8.4, -3.7)], adan: [nod],
      barsen: [bed("shop", 5.5, 2.8)], dagna: [{ how: "up", not: ["dagna_blades", "town_free"] }, bed("smith", 5, -2.9)],
      mirna: [{ x: 155.2, z: 77.2, yaw: look(155.2, 77.2, 153.6, 76.4), how: "up", not: deal }, nod], bekk: [nod],
      cedric: [{ x: 153.6, z: 76.4, yaw: look(153.6, 76.4, 155.2, 77.2), how: "up", not: deal }, bed("hall", 7, -3)], harlan: [nod],
      yeva: [bed("shrine", -3.9, 3.3)], mila: [bed("farm", 3.6, -2.3)], edran: [bed("elder", 3.7, -2)],
      nan: [{ x: 141, z: 46, yaw: look(141, 46, 139.6, 43.6), how: "up" }], maren: [bed("carter", -3.2, -2)], tam: [{ ...within("carter", -0.6, 0.6), yaw: 0.6, how: "chair" }],
      jory: [mat(166.6, 104.6, 0.4)], petra: [mat(169, 104.4, -0.3)], obb: [nod], grun: [nod], asha: [nod], pirn: [nod],
      pol: [nod], rik: [{ ...within("tavern", 7, 3.2), yaw: 0.2, how: "floor" }],
      oda: [{ ...walk, x: 94.6, z: 23, yaw: 0, path: trip, mate: "sten" }], sten: [{ ...walk, x: 95.1, z: 23.9, yaw: 0, path: beside, mate: "oda" }],
    },
  };
  map.tells = [
    // ---- 들머리와 광장
    { id: "phandalinview", x: 16, z: 116, r: 5 },
    { id: "tollhail", x: 31.6, z: 116, r: 4 },
    { id: "townplaza", x: 74, z: 84, r: 5 },
    { id: "townfree", x: 84, z: 84, r: 8 },
    { id: "bell", x: 90, z: 83.8, r: 1.8 },
    { id: "notice", x: 70.6, z: 81.8, r: 1.6 },
    { id: "well", x: 84, z: 87.8, r: 1.6 },
    // ---- 집 안
    spot("innhall", "inn", 0, 2, 2.6),
    spot("gnomedesk", "inn", 5.4, 3.4, 1.3),
    spot("shopin", "shop", 0, 2.4, 2.4),
    spot("rikhail", "smith", 0, 5, 3),
    spot("coalbin", "smith", -4.4, 2.4, 1.3),
    spot("exchangein", "exchange", -3, 2, 2.4),
    spot("vault", "exchange", 5.4, 1.3, 1.3),
    spot("hallin", "hall", 0.4, 3, 2.2),
    spot("emptyjail", "hall", -5.8, 0.4, 1.8),
    spot("cedricbox", "hall", 6.4, 0.2, 1.3),
    spot("shrinein", "shrine", 0, 3, 2),
    spot("tavernin", "tavern", 0, 2, 2.2),
    // ---- 낮은 밭
    { id: "haystack", x: 60.8, z: 128, r: 1.9 },
    { id: "ashtown", x: 167, z: 110, r: 6 },
    { id: "campfolk", x: 164, z: 112, r: 4 },
    spot("emptyhouse", "hut", 0, 0.6, 2),
    spot("carterhome", "carter", -0.4, 0.4, 1.8),
    { id: "eastbend", x: 171, z: 119.4, r: 4 },
    { id: "heathfork", x: 158, z: 124, r: 4 },
    { id: "eastlogs", x: 172, z: 119.4, r: 1.8 },
    { id: "horsesback", x: 50, z: 129.6, r: 4 },
    // ---- 윗마을과 저택
    { id: "orchardstone", x: 9, z: 70.6, r: 2 },
    spot("elderhome", "elder", 1.6, 1.4, 1.8),
    spot("minerhome", "miner", 1.6, 1.4, 1.8),
    spot("hunterhome", "hunter", 0, 0.4, 1.8),
    spot("rangerhome", "ranger", 1.6, 1.4, 1.8),
    spot("loom", "widow", 0, 0.4, 1.8),
    { id: "graveyard", x: 137, z: 51.4, r: 3.4 },
    { id: "guardgrave", x: 135.6, z: 45.8, r: 1.6 },
    { id: "creekrope", x: 111.8, z: 42, r: 2.6 },
    { id: "culvertmouth", x: 117.4, z: 38, r: 3 },
    { id: "manorview", x: 81, z: 37, r: 4 },
    { id: "hatch", x: 96, z: 11.4, r: 1.8 },
    { id: "payroll", x: 104.8, z: 9.8, r: 1.4 },
    { id: "northroad", x: 170, z: 50.4, r: 4 },
    { id: "oldrail", x: 171, z: 122.6, r: 4 },
    { id: "aftertown", x: 84, z: 84, r: 9 }, { id: "afterking", x: 88, z: 80, r: 7 }, { id: "aftertents", x: 168, z: 109, r: 7 }, { id: "afterpay", x: 36, z: 112, r: 7 },
  ];
  map.places = [
    { id: "gate", name: "들머리", x: 34, z: 116, icon: "sign" },
    { id: "plaza", name: "광장", x: 84, z: 84, icon: "water" },
    { id: "inn", name: "돌언덕 여관", x: 75.4, z: 73, icon: "house" },
    { id: "shop", name: "바르센네 잡화점", x: 47, z: 77, icon: "house" },
    { id: "smith", name: "대장간", x: 110.4, z: 73, icon: "house" },
    { id: "exchange", name: "광산 거래소", x: 144, z: 78, icon: "gold" },
    { id: "hall", name: "이장의 회관", x: 62, z: 44.4, icon: "house" },
    { id: "shrine", name: "행운의 성소", x: 104, z: 45.4, icon: "shrine" },
    { id: "tavern", name: "잠자는 거인", x: 160, z: 44.6, icon: "fight" },
    { id: "graves", name: "옛 근위대의 묘지", x: 137.4, z: 44, icon: "grave" },
    { id: "orchard", name: "에드란의 과수원", x: 13, z: 72, icon: "house" },
    { id: "farm", name: "밀라의 농장", x: 70, z: 122, icon: "house" },
    { id: "tents", name: "천막촌", x: 168, z: 109, icon: "tent" },
    { id: "culvert", name: "물 나오는 굴", x: 118, z: 34.8, icon: "cave" },
    { id: "manor", name: "트레센다 저택", x: 96, z: 14, icon: "tower" },
    { id: "heathroad", name: "황야 가는 길", x: 172, z: 128.6, icon: "sign" },
    { id: "eastroad", name: "막힌 산길", x: 172, z: 119.4, icon: "sign" },
    { id: "north", name: "북쪽 숲길", x: 174, z: 49, icon: "sign" },
    { id: "minetrack", name: "광산 옛길", x: 174, z: 123.4, icon: "cave" },
  ];
  map.exit = { x: 8, z: 116 };
  // 번호는 바꾸지 않는다. 새 길은 뒤에 붙인다
  map.gates = [
    { x: 6.8, z: 116, r: 2, dir: [-1, 0], to: "wilds", at: { x: 348.6, z: 121, yaw: Math.PI / 2 }, label: "트라이보어 길로 떠나기" },
    { x: 174, z: 49, r: 2, dir: [1, 0], to: "castle", at: { x: 15, z: 104, yaw: -Math.PI / 2 }, if: "castle", way: true, label: "크래그모 성으로 떠나기 (사흘 걸리는 길)" },
    { x: 117.6, z: 35.4, r: 1.7, dir: [0, -1], to: "phandalin", at: { x: 86.4, z: 12.6, yaw: Math.PI }, if: "culvert", label: "물 나오는 굴로 기어들기" },
    { x: 85.4, z: 13.4, r: 1.5, to: "phandalin", at: { x: 117.4, z: 37.4, yaw: Math.PI }, if: "culvert", label: "굴을 타고 개울로 내려가기" },
    { x: 112.6, z: 42, r: 1.5, to: "phandalin", at: { x: 116.8, z: 42, yaw: Math.PI / 2 }, climb: "rope", label: "밧줄을 타고 개울로 내려가기" },
    { x: 116.4, z: 42, r: 1.4, to: "phandalin", at: { x: 111.8, z: 42, yaw: Math.PI / 2 }, climb: "rope", label: "밧줄을 타고 올라가기" },
    // 저택 지하로 들어가는 세 길
    { x: 96, z: 11.4, r: 1.8, to: "manor", at: { x: 62.5, z: 7.4, yaw: Math.PI }, if: "hatch_open", way: true, label: "뚜껑문 아래로 내려가기" },
    { x: 119.2, z: 39, r: 1.3, to: "manor", at: { x: 123.4, z: 47, yaw: Math.PI / 2 }, if: "culvert", way: true, label: "굴의 옆길로 기어들기" },
    { x: 171.6, z: 119.4, r: 2, dir: [1, 0], to: "manor", at: { x: 123.4, z: 73.2, yaw: Math.PI / 2 }, if: "logs_open", way: true, label: "산길 끝의 마차굴로 들어가기" },
    { x: 174, z: 44, r: 1.7, dir: [1, 0], to: "forest", at: { x: 110.4, z: 155.6, yaw: 0 }, label: "네버윈터 숲으로 떠나기 (하룻길)" },
    { x: 173.4, z: 128.6, r: 1.9, dir: [1, 0], to: "tor", at: { x: 8.4, z: 142.4, yaw: -Math.PI / 2 }, label: "와이번 토르 황야로 떠나기 (하룻길)" },
    { x: 174, z: 123.4, r: 1.8, dir: [1, 0], to: "mine", at: { x: 90, z: 125.4, yaw: 0 }, if: "logs_open", way: true, label: "광산 옛길로 떠나기 (파도 메아리 동굴, 하룻길)" },
  ];
  const up: [number, number][] = [[89.4, 56], [92, 72], [90, 81]];
  map.works = {
    toll: [
      { band: "tollgate", box: { x0: 34.8, z0: 102, x1: 54, z1: 126 }, met: "toll_met", paid: ["toll_paid", "cloak_in", "town_free"], say: "어이! 돈 내고 가야지!" },
      { band: "manor", box: { x0: 81, z0: 7, x1: 111, z1: 22.6 }, paid: ["cloak_in", "oda_ok", "town_free"], say: "거기 누구야! 저택은 닫혔다고!" },
    ],
    rout: { flag: "town_free", beat: ["beat_tavern", "cloaks_bought", "bell_won"], side: "cloak" },
    // 종이 울리면 붉은 망토는 광장으로 몰려오고, 약속한 사람들이 저마다 제 집에서 나온다
    feud: {
      flag: "bell_rung", over: ["bell_lost", "bell_won"], foe: true,
      teams: [["tollgate", "square", "tavern", "manor"], ["town", "townup", "townwest", "towneast"]],
      calls: {
        tollgate: [[46, 102], [50.4, 91], [66, 84], [84, 84]],
        square: [[106, 82], [92, 84]],
        tavern: [[148.4, 53], [122, 54], ...up],
        manor: [[82, 30], [80.4, 40], [83, 48], ...up],
        town: [[88, 84]],
        townup: [[122, 54], ...up],
        townwest: [[54, 85], [72, 84.6], [86, 84]],
        towneast: [[156, 105], [154, 96], [150, 86], [130, 86.4], [106, 84], [92, 84]],
      },
      rally: { dagna: ["dagna_ally", "town"], adan: ["adan_ally", "town"], yeva: ["yeva_ally", "townup"], westra: ["westra_ally", "townup"], barsen: ["barsen_ally", "townwest"], edran: ["edran_ally", "townwest"], grun: ["grun_ally", "towneast"], asha: ["asha_ally", "towneast"] },
      hide: { nan: [73.4, 74.2], maren: [71.6, 74.2], tam: [76.4, 73.6] },
    },
  };
}
