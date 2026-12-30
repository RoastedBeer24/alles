// 크래그모 성에 사는 이들, 살필 자리, 드나드는 길, 성의 장치. 말은 src/story/castle.ts, 소품은 castle-places.ts에 있다.

import type { GameMap } from "../sim/map";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);
/** 정문을 통과한 손님을 모른 척해 주는 무리들. */
export const GUESTS = ["gate", "yard", "winch", "barracks", "kennel", "crown", "chapel"];

export function garrison(map: GameMap): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  map.foes = [
    // 남쪽: 왕의 고블린
    ...band(0, "gate", 59, 96, [["goblin", 56, 85.6], ["archer", 62.2, 85.4]]),
    ...band(1, "yard", 60, 74, [["goblin", 57.4, 72.8, { carry: ["scimitar"] }], ["goblin", 62.8, 75.4], ["archer", 66, 72], ["goblin", 55.6, 76.4]]),
    ...band(2, "winch", 60, 60, [["goblin", 58.8, 53], ["archer", 65, 53]]),
    ...band(3, "barracks", 41, 63, [["goblin", 35, 62.4], ["goblin", 39.6, 65.2], ["archer", 38.4, 61.2], ["goblin", 43.4, 61.4], ["goblin", 36.6, 65.6], ["archer", 41.4, 60.8]]),
    ...band(4, "kennel", 84, 80, [["wolf", 80.4, 83.6], ["wolf", 87, 83.2]]),
    ...band(5, "crown", 84, 68, [["goblin", 82, 65.4], ["goblin", 95.4, 69], ["archer", 80.8, 69.4], ["goblin", 91.8, 66.2]]),
    // 북쪽: 예배당의 복사와, 탑에 갇힌 짐승
    ...band(6, "chapel", 48, 24, [["goblin", 45.6, 21.4], ["goblin", 51.4, 21.6]]),
    ...band(7, "beast", 30, 74, [["owlbear", 24.4, 74]]),
    // 무너진 서쪽 벽 밑: 황야에서 온 오크들. 성으로 떠난 뒤 사흘째에는 싸움이 끝나 있다
    ...band(8, "siege", 24, 50, ([["orc", 12.4, 56.8], ["orc", 15.4, 58.4], ["hurler", 10.4, 64.4], ["orc", 18, 56.4], ["hurler", 13.4, 61.4]] as const).map(([k, x, z]) => [k, x, z, { when: { flag: "orcs_march", not: "siege_done" } }])),
  ];
  for (const f of map.foes) if (["gate", "crown", "chapel", "beast", "siege"].includes(f.band!)) f.tame = true;
  // 무리마다의 레벨. 일행을 따라 오르지 않는다
  const lv: Record<string, number> = { gate: 5, yard: 6, winch: 5, barracks: 6, kennel: 6, crown: 7, chapel: 6, beast: 7, siege: 5 };
  for (const f of map.foes) f.lv = lv[f.band!];
  map.folk = [
    at("vog", 59, 87, 59, 96),
    at("tik", 60.4, 71.2, 60, 74),
    at("urg", 88, 63.4, 84, 69),
    at("zra", 48.4, 21, 48, 26),
    at("pella", 110.6, 72.2, 109.6, 74),
    at("otto", 114.6, 73.4, 116, 71.4),
    at("valen", 87, 22.8, 84, 28, { not: "rowan_moved" }),
    at("hanel", 72.6, 29.4, 68, 34, { not: "rowan_moved" }),
    at("kol", 64.6, 32.6, 62, 38, { not: "rowan_moved" }),
    at("isra", 78.6, 31.4, 74, 36, { not: "rowan_moved" }),
    at("den", 102.4, 30.4, 98, 33, { not: "rowan_moved" }),
    at("adan", 90, 40, 90, 44, { sits: true, hurt: true }),
    at("rowan", 110, 27.6, 104, 30, { not: "rowan_moved" }),
    at("karga", 14.6, 55.6, 22, 50, { if: "orcs_march", not: "siege_done", back: true }),
    at("gureum", 140.6, 77.4, 130, 66),
  ];
  map.tells = [
    { id: "aftercastle", x: 17, z: 102, r: 7 },
    // ---- 성 밖과 정문
    { id: "castleroad", x: 17, z: 104, r: 5 },
    { id: "castleview", x: 47, z: 102.6, r: 3 },
    { id: "voghail", x: 59, z: 91.6, r: 3.4 },
    { id: "rockrope", x: 62.8, z: 88.4, r: 1.5 },
    { id: "gureumhail", x: 139, z: 78, r: 5 },
    { id: "westfall", x: 15, z: 52.6, r: 3 },
    { id: "warpathend", x: 10, z: 62, r: 3.4 },
    { id: "siegefield", x: 14, z: 57, r: 5 },
    { id: "emptytower", x: 101, z: 31, r: 3 },
    // ---- 남쪽
    { id: "castleyard", x: 59.4, z: 78, r: 4 },
    { id: "wager", x: 60.4, z: 73.4, r: 2.4 },
    { id: "barrackbar", x: 48.4, z: 64, r: 1.5 },
    { id: "winch", x: 57.4, z: 53.2, r: 1.8 },
    { id: "riftview", x: 62, z: 51.4, r: 2.6 },
    { id: "wolfyard", x: 84, z: 79.4, r: 2 },
    { id: "beastden", x: 31.4, z: 74, r: 1.7 },
    { id: "catapult", x: 40.4, z: 80, r: 2.4 },
    { id: "kinghall", x: 76.6, z: 66, r: 3 },
    { id: "kinghail", x: 84.6, z: 66.8, r: 3 },
    { id: "kingcoffer", x: 91.4, z: 64, r: 1.4 },
    { id: "kitchen", x: 108.4, z: 70, r: 2.6 },
    { id: "stewpot", x: 109.6, z: 75.2, r: 1.5 },
    { id: "toppled", x: 121.6, z: 66, r: 3 },
    // ---- 틈
    { id: "riftfloor", x: 70, z: 41.4, r: 4 },
    { id: "jail", x: 88, z: 43, r: 4 },
    { id: "ladder", x: 101.4, z: 44.4, r: 2 },
    // ---- 북쪽
    { id: "northcourt", x: 66, z: 32, r: 4 },
    { id: "guestroom", x: 84, z: 26, r: 2.6 },
    { id: "envoychest", x: 90.4, z: 18.8, r: 1.4 },
    { id: "chapel", x: 56, z: 23.4, r: 2.6 },
    { id: "altar", x: 48, z: 20.4, r: 1.4 },
    { id: "towerfoot", x: 101, z: 31, r: 3 },
    { id: "towerdoor", x: 104, z: 29.6, r: 1.6 },
    { id: "towerwall", x: 112.6, z: 33.8, r: 1.8 },
    { id: "tallies", x: 111.4, z: 25.4, r: 1.6 },
    { id: "stopthem", x: 92, z: 32, r: 6 },
  ];
  map.places = [
    { id: "gatehouse", name: "정문", x: 59, z: 89, icon: "fight" },
    { id: "yard", name: "바깥뜰", x: 60, z: 74, icon: "tent" },
    { id: "barracks", name: "막사", x: 38, z: 63, icon: "house" },
    { id: "beast", name: "짐승의 탑", x: 25, z: 74, icon: "den" },
    { id: "catapult", name: "투석기", x: 38, z: 78.6, icon: "wheel" },
    { id: "kennels", name: "늑대 우리", x: 84, z: 84, icon: "den" },
    { id: "throne", name: "왕의 홀", x: 88, z: 66, icon: "gold" },
    { id: "kitchen", name: "부엌", x: 113, z: 71, icon: "house" },
    { id: "bridge", name: "들어 올리는 다리", x: 62, z: 50, icon: "wheel" },
    { id: "jail", name: "드러난 감옥", x: 88, z: 41, icon: "cell" },
    { id: "guestroom", name: "손님방", x: 84, z: 21, icon: "tent" },
    { id: "chapel", name: "예배당", x: 48, z: 21, icon: "shrine" },
    { id: "tower", name: "로완의 탑", x: 110, z: 27, icon: "tower" },
    { id: "westwall", name: "무너진 서쪽 벽", x: 14, z: 53, icon: "sign" },
    { id: "gureum", name: "물가의 야영", x: 142, z: 77, icon: "tent" },
  ];
  map.exit = { x: 16, z: 103.6 };
  // 번호는 바꾸지 않는다. 새 길은 뒤에 붙인다
  map.gates = [
    { x: 9.6, z: 104, r: 2, dir: [-1, 0], to: "lair", at: { x: 77.6, z: 87, yaw: 0 }, not: "phandalin_in", label: "소굴 쪽으로 떠나기 (사흘 걸리는 길)" },
    { x: 101.4, z: 43.4, r: 1.5, to: "castle", at: { x: 101.4, z: 36.4, yaw: 0 }, climb: "rope", label: "사다리를 타고 올라가기" },
    { x: 101.4, z: 37.2, r: 1.5, to: "castle", at: { x: 101.4, z: 44, yaw: Math.PI }, climb: "rope", label: "사다리를 타고 내려가기" },
    { x: 47, z: 42.6, r: 1.6, to: "castle", at: { x: 47, z: 50, yaw: Math.PI }, climb: "rope", label: "밧줄을 타고 올라가기" },
    { x: 47, z: 49.4, r: 1.5, to: "castle", at: { x: 47, z: 42, yaw: 0 }, climb: "rope", label: "밧줄을 타고 내려가기" },
    { x: 124.4, z: 57, r: 1.8, to: "castle", at: { x: 118.4, z: 54.4, yaw: Math.PI / 2 }, climb: "crawl", label: "쓰러진 탑 밑으로 기어가기" },
    { x: 119.2, z: 55, r: 1.8, to: "castle", at: { x: 125.4, z: 57.4, yaw: -Math.PI / 2 }, climb: "crawl", label: "쓰러진 탑 밑으로 기어가기" },
    { x: 112.6, z: 33.8, r: 1.5, to: "castle", at: { x: 110.4, z: 30.2, yaw: 0 }, if: "tower_rope", climb: "window", label: "창으로 올라가기" },
    { x: 111.6, z: 30.8, r: 1.1, to: "castle", at: { x: 112.6, z: 34, yaw: Math.PI }, if: "tower_rope", climb: "window", label: "창으로 내려가기" },
    { x: 9.6, z: 104, r: 2, dir: [-1, 0], to: "phandalin", at: { x: 172.6, z: 49.6, yaw: Math.PI / 2 }, if: "phandalin_in", way: true, label: "판달린으로 떠나기 (사흘 걸리는 길)" },
    { x: 63, z: 41.4, r: 1.6, dir: [-1, 0], to: "forest", at: { x: 231.4, z: 87.6, yaw: Math.PI / 2 }, if: "warden_way", way: true, label: "숲지기의 길로 떠나기 (네버윈터 숲)" },
    { x: 8, z: 61.8, r: 1.6, dir: [-1, 0], to: "tor", at: { x: 291.6, z: 105.6, yaw: Math.PI / 2 }, label: "전쟁길로 떠나기 (와이번 토르 황야)" },
  ];
  map.works = {
    post: { band: "gate", z: 88 },
    wild: "beast",
    guests: GUESTS,
    feud: {
      flag: "feud", over: ["feud_king", "feud_envoy"],
      teams: [["gate", "yard", "winch", "barracks", "crown"], ["envoy"]],
      calls: { crown: [[73, 66], [62, 60], [62, 51.6], [62, 38]], yard: [[60, 62], [62, 51.6], [62, 38]], winch: [[62, 51.6], [62, 38]], barracks: [[52, 64], [60, 58], [62, 51.6], [62, 38]], envoy: [[84, 30], [66, 32], [62, 38], [62, 51]] },
    },
    rocks: { flag: "rocks_fell", band: "gate", x: 59, z: 89.2, r: 2.4 },
    shots: [{ flag: "shot_hall", x: 84, z: 67.4, r: 4.6 }, { flag: "shot_north", x: 72, z: 31, r: 4.6 }, { flag: "shot_gate", x: 59, z: 86, r: 4 }],
  };
}
