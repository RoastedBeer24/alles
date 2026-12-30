// 트라이보어 길 외곽에 사는 사람과 고블린, 그리고 살필 것들의 자리. 말은 src/story/wilds-*.ts, 소품은 wilds-places.ts에 있다.

import type { GameMap } from "../sim/map";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export function settle(map: GameMap, low: boolean): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  map.foes = [
    // 끌려간 마차의 뒤처리꾼, 갈대를 헤치는 둘
    ...band(0, "cart", 78, 141, [["goblin", 77.8, 142.8, { carry: ["scimitar"] }], ["goblin", 80.6, 140.6], ["archer", 73.2, 141.2]]),
    ...band(1, "reeds", 114, 130, [["goblin", 110.4, 130.4], ["goblin", 111.6, 127]]),
    // 초소: 불가의 넷과 활 셋
    ...band(2, "post", 139.4, 52.4, [["goblin", 137.6, 53.4], ["goblin", 141.4, 53.4], ["archer", 144.2, 49], ["goblin", 139.8, 50.6], ["goblin", 132, 55.4], ["archer", 146.4, 49.6], ["archer", 133.6, 48.4, { carry: ["shortsword"] }]]),
    // 늑대 골: 우두머리가 덫에 걸려 있는 동안 다가오지 않는다
    ...band(3, "wolves", 35, 95, [["wolf", 29.6, 94.4, { tame: true }], ["wolf", 40.2, 93.6, { tame: true }], ["wolf", 32.4, 89.4, { tame: true }]]),
    // 소굴의 정문을 지키는 셋
    ...band(4, "mouth", 229, 58, [["goblin", 227.4, 51.6], ["goblin", 231.6, 51.8], ["archer", 234.2, 52.4]]),
    // 물레방아가 멎자 곡식을 받으러 온 넷
    ...band(5, "raid", 262, 186, [["goblin", 251, 193.4], ["goblin", 252.6, 195], ["archer", 249.4, 195.2], ["goblin", 254, 193.2]]).map((f) => ({ ...f, when: { flag: "sluice_open", not: "mill_ally" } })),
  ];
  // 무리마다의 레벨. 일행을 따라 오르지 않는다
  const lv: Record<string, number> = { post: 2, wolves: 2, mouth: 3, raid: 3 };
  for (const f of map.foes) f.lv = lv[f.band!];
  map.folk = [
    at("surina", 52.6, 174.2, 53, 178, { sits: true, hurt: true }),
    at("nib", 80, 153, 79, 158, { hurt: true }),
    at("vistra", 134, 181.4, 134, 178),
    at("cora", 120.6, 126.8, 118, 125, { if: "cora_out" }),
    at("naivara", 91.6, 78, 92, 84),
    at("naivara", 266, 110.4, 268, 108, { if: "naivara_left", back: true }),
    at("callista", 305, 138.8, 304, 142, { sits: true }),
    at("grik", 125.8, 56, 121, 57.4),
    at("greyjaw", 35, 95.4, 35, 99, { hurt: true }),
    at("tomben", 257, 187.8, 260, 190),
    at("eilda", 265.4, 188.2, 262, 190),
    at("doran", 253.4, 189.2, 256, 191, { if: "doran_out", hurt: true }),
    at("brum", 301.4, 136.6, 300, 141),
    at("fibs", 299.4, 142, 302, 144),
    at("dorrin", 296, 139.2, 298, 142, { sits: true }),
    at("rask", 334.6, 120.4, 329, 122),
    at("sela", 335.6, 118.4, 330, 118),
    at("gort", 335.8, 123.6, 330, 123),
    at("morgan", 312.8, 24.4, 312, 28, { sits: true }),
    at("pike", 316.8, 23.4, 314, 27),
    at("wren", 310.6, 24.8, 311, 28),
  ];
  map.tells = [
    // ---- 서쪽: 습격 현장, 무덤, 갈림길
    { id: "convoy", x: 50.5, z: 174.4, r: 4 },
    { id: "arrows", x: 55.6, z: 176.8, r: 1.5 },
    { id: "graves", x: 24.4, z: 197.2, r: 2.6 },
    { id: "fork", x: 88.8, z: 165.6, r: 2.4 },
    { id: "deadtree", x: 50, z: 128.2, r: 2 },
    { id: "highmark", x: 50, z: 128.2, r: 3 },
    { id: "barkmark", x: 50, z: 128.6, r: 2 },
    { id: "westroad", x: 14, z: 184.4, r: 3 },
    { id: "cartear", x: 80, z: 150, r: 3 },
    { id: "coffer", x: 79.6, z: 142.6, r: 1.6 },
    { id: "boat", x: 118.2, z: 125.2, r: 2 },
    { id: "corahail", x: 118.2, z: 125.2, r: 4 },
    { id: "lake", x: 108, z: 133, r: 3 },
    { id: "rockhail", x: 92, z: 82.4, r: 4.6 },
    { id: "rockview", x: 92, z: 79, r: 2.6 },
    { id: "wolfden", x: 35, z: 100.6, r: 3.6 },
    { id: "hollow", x: 21, z: 57.4, r: 6 },
    { id: "hollowlist", x: 20.8, z: 58.6, r: 2 },
    // ---- 북쪽: 초소와 덫, 소굴
    { id: "grikhail", x: 121.4, z: 58.6, r: 4 },
    { id: "coins", x: 142.6, z: 45.6, r: 1.6 },
    { id: "traps", x: 115.6, z: 40.6, r: 3 },
    { id: "nest", x: 107.2, z: 45, r: 2 },
    { id: "sunk", x: 142, z: 82.6, r: 2.6 },
    { id: "lairfront", x: 229.4, z: 57, r: 5 },
    { id: "lairlow", x: 201.6, z: 50.6, r: 3.4 },
    { id: "lairvent", x: 236, z: 20.6, r: 2.6 },
    // ---- 남쪽과 가운데
    { id: "shrine", x: 134, z: 184, r: 3 },
    { id: "offering", x: 134, z: 179.8, r: 1.4 },
    { id: "clearing", x: 121.4, z: 160, r: 3 },
    { id: "pier", x: 193, z: 144, r: 3 },
    { id: "isle", x: 183, z: 109.4, r: 4 },
    { id: "tomb", x: 183, z: 107, r: 2 },
    { id: "sluice", x: 229, z: 136, r: 2.4 },
    { id: "mill", x: 261, z: 190.6, r: 4 },
    { id: "scarecrow", x: 243.6, z: 208.4, r: 1.8 },
    // ---- 동쪽: 여관, 검문, 오두막, 절벽 위
    { id: "cairn", x: 268, z: 108.2, r: 1.8 },
    { id: "inn", x: 302, z: 143, r: 4.4 },
    { id: "raskhail", x: 330.4, z: 121.6, r: 3.6 },
    { id: "ledger", x: 333.2, z: 118.4, r: 1.3 },
    { id: "eastroad", x: 349, z: 121, r: 3.4 },
    { id: "cabin", x: 322, z: 180.4, r: 3 },
    { id: "bunk", x: 322.8, z: 178.6, r: 1.4 },
    { id: "stones", x: 322, z: 63, r: 2.4 },
    { id: "towerview", x: 313.4, z: 29, r: 3.4 },
    { id: "stake", x: 302.6, z: 35.8, r: 1.8 },
  ];
  map.places = [
    { id: "convoy", name: "습격 현장", x: 50.5, z: 174, icon: "wreck" },
    { id: "graves", name: "길가의 무덤", x: 24.4, z: 197, icon: "grave" },
    { id: "fork", name: "갈림길", x: 88.8, z: 165.6, icon: "sign" },
    { id: "cart", name: "끌려간 마차", x: 79, z: 143, icon: "wreck" },
    { id: "boat", name: "뒤집힌 배", x: 118, z: 125, icon: "water" },
    { id: "rocks", name: "바위 그늘", x: 92, z: 79, icon: "stone" },
    { id: "wolfden", name: "늑대 골", x: 35, z: 96, icon: "den" },
    { id: "hollow", name: "숲지기의 쉼터", x: 21, z: 57, icon: "tent" },
    { id: "post", name: "고블린 초소", x: 139, z: 52, icon: "fight" },
    { id: "lair", name: "크래그모 소굴", x: 229.4, z: 50.6, icon: "cave" },
    { id: "lairlow", name: "물에 잠긴 굴", x: 200.8, z: 50.2, icon: "cave" },
    { id: "lairvent", name: "연기 나는 틈", x: 236, z: 20.4, icon: "cave" },
    { id: "shrine", name: "티모라의 사당", x: 134, z: 184, icon: "shrine" },
    { id: "clearing", name: "숲속 빈터", x: 121.4, z: 160, icon: "tent" },
    { id: "pier", name: "나루", x: 193, z: 144, icon: "water" },
    { id: "isle", name: "섬의 무덤", x: 183, z: 107, icon: "grave" },
    { id: "sluice", name: "수문", x: 229, z: 136, icon: "wheel" },
    { id: "mill", name: "톰벤의 방앗간", x: 261, z: 190, icon: "wheel" },
    { id: "cairn", name: "돌무더기 길표", x: 268, z: 108, icon: "sign" },
    { id: "inn", name: "세 갈래 여관", x: 302, z: 143, icon: "house" },
    { id: "check", name: "젠타림 검문소", x: 333, z: 121, icon: "fight" },
    { id: "eastroad", name: "판달린 가는 길", x: 352, z: 121, icon: "sign" },
    { id: "cabin", name: "빈 오두막", x: 322, z: 180, icon: "house" },
    { id: "stones", name: "속삭이는 선돌", x: 322, z: 63, icon: "stone" },
    { id: "tower", name: "무너진 파수탑", x: 313, z: 28, icon: "tower" },
    { id: "drove", name: "몰이꾼의 길", x: 299.4, z: 212, icon: "sign" },
    { id: "westroad", name: "끊긴 큰길", x: 13, z: 184, icon: "sign" },
  ];
  // 절벽 위와 아래를 잇는 밧줄. 이미 있는 문의 번호는 바꾸지 않는다 (shift가 0번이다)
  map.gates = [
    ...(map.gates ?? []),
    { x: 302.6, z: 35.8, r: 1.8, to: "wilds", at: { x: 303, z: 42.2, yaw: Math.PI }, if: "rope_down", climb: "rope", label: "밧줄을 타고 내려가기" },
    { x: 303, z: 42.2, r: 1.8, to: "wilds", at: { x: 302.6, z: 35, yaw: 0 }, if: "rope_down", climb: "rope", label: "밧줄을 타고 올라가기" },
    { x: 229.4, z: 50.6, r: 1.7, dir: [0, -1], to: "lair", at: { x: 76.4, z: 87.4, yaw: 0 }, label: "소굴로 들어가기" },
    { x: 200.8, z: 50.2, r: 1.8, dir: [0, -1], to: "lair", at: { x: 18.4, z: 86.8, yaw: 0 }, if: "sluice_open", label: "물길 굴로 들어가기" },
    { x: 236, z: 20.4, r: 1.7, to: "lair", at: { x: 87, z: 12, yaw: Math.PI }, label: "굴뚝으로 뛰어내리기" },
    { x: 352.4, z: 121, r: 2.4, dir: [1, 0], to: "phandalin", at: { x: 9, z: 116, yaw: -Math.PI / 2 }, label: "판달린으로 떠나기" },
    { x: 50, z: 124.4, r: 1.7, dir: [0, -1], to: "forest", at: { x: 10.8, z: 102, yaw: -Math.PI / 2 }, if: "high_way", way: true, label: "높은 숲길로 떠나기 (네버윈터 숲)" },
    { x: 299.4, z: 213.6, r: 1.9, dir: [0, 1], to: "tor", at: { x: 123.6, z: 197, yaw: 0 }, label: "몰이꾼의 길로 떠나기 (황야까지 하루 반)" },
  ];
  // 물이 빠지면 나루의 풍경이 달라진다
  if (low) map.tells.push({ id: "causeway", x: 191.6, z: 137, r: 3 });
}
