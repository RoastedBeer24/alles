// 크래그모 소굴에 사는 고블린과 갇힌 사람, 살필 자리, 드나드는 길. 말은 src/story/lair.ts, 소품은 lair-places.ts에 있다.

import type { GameMap } from "../sim/map";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export function people(map: GameMap): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  map.foes = [
    // 초병: 스캅과 함께 정문을 본다
    ...band(0, "guard", 76.4, 90, [["goblin", 80.8, 80], ["archer", 71, 80.4]]),
    ...band(1, "pen", 100, 80, [["wolf", 98.4, 72.8, { tame: true }], ["wolf", 103, 72.4, { tame: true }], ["wolf", 101, 76.8, { tame: true }]]),
    // 못가를 도는 하나와, 턱 위의 활잡이 셋
    ...band(2, "rounds", 60, 74, [["goblin", 46.4, 71], ["archer", 48.6, 69.8]]),
    ...band(3, "ledge", 66, 66, [["archer", 44, 43], ["archer", 72.6, 42.2], ["archer", 82, 42]]),
    // 잔치: 불가에서 마시는 셋, 고기를 맡은 둘
    ...band(4, "feast", 107, 44, [["goblin", 104, 43.4], ["goblin", 109.6, 45.2], ["goblin", 107.4, 41]]),
    ...band(5, "cooks", 107, 48, [["goblin", 113, 41.4, { carry: ["scimitar"] }], ["archer", 112.6, 44.6]]),
    ...band(6, "jail", 16, 60, [["goblin", 18.4, 63.6], ["goblin", 12, 64.2]]),
    ...band(7, "abacus", 20, 32, [["goblin", 14.6, 27.6], ["archer", 25.6, 29.8, { carry: ["leather"] }]]),
    ...band(8, "throne", 80, 22, [["goblin", 71, 14.4], ["goblin", 86.6, 17.6], ["archer", 87.4, 11.8]]),
  ];
  // 말이 통하는 무리는 먼저 덤비지 않는다. 초병은 허락 없이 지나가면 덤빈다 (works.post)
  for (const f of map.foes) if (f.band === "abacus" || f.band === "guard" || f.band === "throne") f.tame = true;
  // 무리마다의 레벨. 일행을 따라 오르지 않는다
  const lv: Record<string, number> = { guard: 2, pen: 2, rounds: 2, ledge: 3, feast: 3, cooks: 3, jail: 2, abacus: 3, throne: 4 };
  for (const f of map.foes) f.lv = lv[f.band!];
  map.folk = [
    at("skab", 76.8, 81.8, 76.4, 90),
    at("mok", 23.6, 24.6, 22, 30),
    at("gurz", 76, 12, 78, 20),
    at("maren", 10.4, 59, 12, 66, { sits: true }),
    at("tam", 16.4, 57.6, 17, 66, { sits: true }),
  ];
  map.tells = [
    // ---- 아래층
    { id: "lairin", x: 76.4, z: 86.4, r: 3 },
    { id: "skabhail", x: 76.8, z: 84.4, r: 3 },
    { id: "drum", x: 84.2, z: 77.4, r: 1.7 },
    { id: "guardtable", x: 79, z: 77.6, r: 1.4 },
    { id: "kennel", x: 100.6, z: 74.6, r: 4.6 },
    { id: "wolfpen", x: 100.6, z: 74.6, r: 2.6 },
    { id: "lairpond", x: 66, z: 71.6, r: 4 },
    { id: "bridge", x: 66, z: 61.4, r: 2 },
    { id: "fallfoot", x: 56, z: 51.4, r: 3.4 },
    { id: "creekin", x: 19.4, z: 80, r: 3.4 },
    { id: "cells", x: 16, z: 63, r: 5 },
    { id: "cellmaren", x: 10.6, z: 61, r: 1.5 },
    { id: "celltam", x: 16.4, z: 59.6, r: 1.5 },
    { id: "emptycage", x: 22.2, z: 61.2, r: 1.6 },
    // ---- 잔치 굴과 위층
    { id: "feast", x: 102.4, z: 47.4, r: 3.4 },
    { id: "feastnap", x: 105, z: 45.6, r: 4.6 },
    { id: "casks", x: 114.2, z: 40.4, r: 1.7 },
    { id: "westramp", x: 25.4, z: 44, r: 3 },
    { id: "ledge", x: 62, z: 42.6, r: 4 },
    { id: "dam", x: 55.4, z: 33.4, r: 2 },
    { id: "mokhail", x: 22, z: 27.4, r: 3.2 },
    { id: "abacus", x: 24.4, z: 24.6, r: 1.3 },
    // ---- 우두머리의 방과 그 너머
    { id: "bosshall", x: 73, z: 21, r: 3.4 },
    { id: "gurzhail", x: 76.6, z: 15.4, r: 3.6 },
    { id: "chimney", x: 87, z: 12, r: 2.4 },
    { id: "letter", x: 75, z: 9.8, r: 1.5 },
    { id: "hoard", x: 108.6, z: 19.4, r: 3.4 },
    { id: "coracrate", x: 104.8, z: 18.2, r: 1.4 },
    { id: "doranchest", x: 109, z: 17, r: 1.4 },
    { id: "digpath", x: 30, z: 15.4, r: 2.4 },
    { id: "dwarfwall", x: 41.6, z: 7.6, r: 2.4 },
  ];
  map.places = [
    { id: "gate", name: "정문", x: 76.4, z: 88, icon: "cave" },
    { id: "castleway", name: "성으로 가는 갈림길", x: 79.1, z: 87.8, icon: "sign" },
    { id: "townway", name: "판달린으로 가는 길", x: 74.4, z: 87.6, icon: "sign" },
    { id: "lowgate", name: "물길 굴", x: 18, z: 88, icon: "cave" },
    { id: "drum", name: "경보의 북", x: 84, z: 77, icon: "fight" },
    { id: "kennel", name: "늑대 우리", x: 100.6, z: 74.6, icon: "den" },
    { id: "pond", name: "큰 못", x: 66, z: 71, icon: "water" },
    { id: "cells", name: "포로 우리", x: 16, z: 61, icon: "cell" },
    { id: "feast", name: "잔치 굴", x: 107, z: 44, icon: "fight" },
    { id: "dam", name: "둑", x: 55.4, z: 33.4, icon: "wheel" },
    { id: "mok", name: "셈방", x: 22, z: 26, icon: "gold" },
    { id: "hall", name: "구르즈의 방", x: 76, z: 14, icon: "fight" },
    { id: "hoard", name: "창고", x: 108.6, z: 19, icon: "gold" },
    { id: "dwarfwall", name: "드워프의 돌벽", x: 41.6, z: 7.6, icon: "stone" },
  ];
  map.exit = { x: 76.4, z: 88.6 };
  // 번호는 바꾸지 않는다. 새 길은 뒤에 붙인다
  map.gates = [
    { x: 76.4, z: 89.2, r: 1.8, dir: [0, 1], to: "wilds", at: { x: 229.4, z: 52.4, yaw: Math.PI }, label: "정문으로 떠나기" },
    { x: 18, z: 89, r: 1.8, dir: [0, 1], to: "wilds", at: { x: 201.4, z: 51.6, yaw: Math.PI }, if: "sluice_open", label: "물길 굴로 떠나기" },
    { x: 68.4, z: 48.4, r: 1.5, to: "lair", at: { x: 68.4, z: 43.4, yaw: 0 }, climb: "rope", label: "밧줄을 타고 올라가기" },
    { x: 68.4, z: 43.8, r: 1.5, to: "lair", at: { x: 68.4, z: 48.8, yaw: Math.PI }, climb: "rope", label: "밧줄을 타고 내려가기" },
    { x: 79.1, z: 87.8, r: 1.4, ask: true, to: "castle", at: { x: 15, z: 104, yaw: -Math.PI / 2 }, if: "castle", way: true, label: "크래그모 성으로 떠나기 (사흘 걸리는 길)" },
    { x: 74.4, z: 87.6, r: 1.4, ask: true, to: "phandalin", at: { x: 9, z: 116, yaw: -Math.PI / 2 }, if: "castle_name", way: true, label: "판달린으로 떠나기 (이틀 걸리는 길)" },
  ];
}
