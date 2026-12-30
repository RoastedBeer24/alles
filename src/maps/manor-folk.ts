// 저택 지하의 사람과 뼈, 살필 자리, 드나드는 길, 장치. 말은 src/story/manor*.ts, 소품은 manor-places.ts에 있다.

import type { GameMap } from "../sim/map";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export function cellar(map: GameMap): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number][]): Foe[] => list.map(([kind, x, z]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  // 납골당을 지키는 뼈. 제단을 보고 앉아 있으므로 등 뒤로 지나갈 수 있다
  map.foes = band(0, "crypt", 28.4, 52, [["skeleton", 20, 45], ["skeleton", 31.4, 46], ["skeleton", 36.6, 44.6], ["skeleton", 25.4, 42.6], ["skeleton", 15.6, 48.6]]);
  // 무리마다의 레벨. 일행을 따라 오르지 않는다
  const lv: Record<string, number> = { crypt: 5 };
  for (const f of map.foes) f.lv = lv[f.band!];
  map.folk = [
    // ---- 위층
    at("corin", 36, 18, 44, 18.6),
    at("benna", 24, 17.4, 34, 18),
    at("dunya", 92, 17, 80, 18),
    at("ulf", 86.4, 17.4, 80, 18.4),
    at("hester", 117.6, 14.8, 112, 18),
    at("gav", 111.6, 13, 106, 16.6),
    // ---- 가운데 층
    at("counter", 62.5, 37.4, 62.5, 30),
    at("jory", 53.4, 41, 51.2, 45, { sits: true, hurt: true }),
    at("petra", 73, 41.6, 74.8, 45),
    // ---- 아래층
    at("hodge", 73, 78, 66, 74),
    at("lisk", 81, 76.6, 74, 74),
    at("obb", 70.4, 82.4, 69.6, 86),
    at("osk", 116.8, 75.4, 112, 73),
    at("pepper", 109.4, 68.2, 109.4, 64),
    at("bramble", 113.8, 68.2, 113.8, 64),
    at("honey", 118.2, 68.2, 118.2, 64),
    at("tallis", 17, 73, 25, 77),
  ];
  map.tells = [
    // ---- 위층
    { id: "manorfoot", x: 62.5, z: 11, r: 3 },
    { id: "underhatch", x: 62.5, z: 4, r: 1.8 },
    { id: "corinhail", x: 45, z: 19, r: 3 },
    { id: "winecellar", x: 30, z: 13, r: 3 },
    { id: "dunyahail", x: 79, z: 19, r: 3 },
    { id: "cloakpeg", x: 79.9, z: 10.6, r: 1.5 },
    { id: "hesterhail", x: 109, z: 16.4, r: 2.6 },
    { id: "draftdesk", x: 118.4, z: 14.2, r: 1.7 },
    // ---- 가운데 층
    { id: "thirteensteps", x: 62.5, z: 25.6, r: 2.4 },
    { id: "counterhail", x: 62.5, z: 33.6, r: 3 },
    { id: "cryptstep", x: 28.2, z: 35.4, r: 2.4 },
    { id: "famplaque", x: 13, z: 38.2, r: 1.6 },
    { id: "fambook", x: 28.4, z: 49, r: 1.6 },
    { id: "tombrob", x: 22, z: 42.6, r: 1.4 },
    { id: "celljory", x: 51.2, z: 44.6, r: 1.5 },
    { id: "cellpetra", x: 74.8, z: 44.6, r: 1.5 },
    { id: "guardbook", x: 62.4, z: 58.8, r: 1.6 },
    { id: "railing", x: 56, z: 61.4, r: 2 },
    { id: "cisternhall", x: 102, z: 38, r: 4 },
    { id: "spillway", x: 98.4, z: 38.4, r: 1.6 },
    { id: "littleshoe", x: 125, z: 47, r: 1.6 },
    // ---- 아래층
    { id: "deephall", x: 91.8, z: 71, r: 3 },
    { id: "deephallwest", x: 36, z: 71.6, r: 3 },
    { id: "hodgehail", x: 72, z: 74, r: 6 },
    { id: "olddoor", x: 63, z: 65.6, r: 2 },
    { id: "olddoorpost", x: 66.6, z: 67, r: 1.8 },
    { id: "digpit", x: 93, z: 82.4, r: 3.4 },
    { id: "stablesmell", x: 110, z: 75, r: 3 },
    { id: "underlogs", x: 126, z: 73.2, r: 1.8 },
    { id: "crevicepath", x: 12.2, z: 60, r: 2 },
    { id: "tallishail", x: 20, z: 76, r: 5 },
    { id: "sunkdoor", x: 63, z: 69, r: 4 },
  ];
  map.places = [
    { id: "stairs", name: "뚜껑문 아래", x: 62.5, z: 10.6, icon: "sign" },
    { id: "wine", name: "술 창고", x: 29, z: 16, icon: "house" },
    { id: "bunks", name: "붉은 망토의 숙소", x: 90, z: 16, icon: "tent" },
    { id: "study", name: "측량사의 방", x: 118, z: 14.6, icon: "gold" },
    { id: "crypt", name: "납골당", x: 27, z: 44, icon: "grave" },
    { id: "count", name: "열세 계단", x: 62.5, z: 36, icon: "fight" },
    { id: "cells", name: "감방", x: 63, z: 48, icon: "cell" },
    { id: "cistern", name: "저수조", x: 102, z: 44, icon: "water" },
    { id: "olddoor", name: "옛 문", x: 63, z: 65, icon: "stone" },
    { id: "dig", name: "파다 만 굴", x: 92, z: 82, icon: "wheel" },
    { id: "stable", name: "지하 마구간", x: 114, z: 72, icon: "house" },
    { id: "crevice", name: "갈라진 틈", x: 17, z: 76, icon: "cave" },
  ];
  map.exit = { x: 62.5, z: 4 };
  // 번호는 바꾸지 않는다. 새 길은 뒤에 붙인다
  map.gates = [
    { x: 62.5, z: 3.6, r: 1.7, dir: [0, -1], to: "phandalin", at: { x: 96, z: 13, yaw: Math.PI }, if: "hatch_open", way: true, label: "뚜껑문으로 올라가기" },
    { x: 126.6, z: 47, r: 1.5, dir: [1, 0], to: "phandalin", at: { x: 119.4, z: 39, yaw: Math.PI }, label: "물길을 따라 개울로 나가기" },
    { x: 126.6, z: 73.2, r: 1.8, dir: [1, 0], to: "phandalin", at: { x: 169.4, z: 118.6, yaw: Math.PI / 2 }, if: "logs_open", way: true, label: "마차굴로 나가기" },
    { x: 63, z: 65.4, r: 1.7, dir: [0, -1], to: "mine", at: { x: 6, z: 69.6, yaw: -Math.PI / 2 }, if: "olddoor_open", not: "door_buried", way: true, label: "옛 문 너머로 들어가기 (파도 메아리 동굴)" },
  ];
  const DEEP: [number, number] = [101.2, 71];
  map.works = {
    toll: [
      { band: "cellar", box: { x0: 12, z0: 8, x1: 45, z1: 24 }, met: "corin_met", paid: ["cellar_ok", "cloak_worn", "manor_free"], say: "어이, 얘기 안 끝났는데!" },
      { band: "bunks", box: { x0: 80, z0: 8, x1: 109, z1: 23 }, met: "dunya_met", paid: ["bunks_ok", "cloak_worn", "manor_free"], say: "셋." },
      { band: "count", box: { x0: 56.8, z0: 38, x1: 69, z1: 62 }, met: "counter_met", paid: ["counter_paid", "counter_gone"], say: "아가. 비밀을 아직 안 냈잖니." },
      { band: "dig", box: { x0: 44, z0: 64, x1: 104, z1: 88 }, met: "hodge_met", paid: ["manor_pass", "cloak_worn", "manor_free"], say: "거기 서. 삽도 없는 놈이." },
    ],
    // 진짜 두목을 잃으면 마을의 붉은 망토도 흩어진다
    rout: { flag: "manor_free", beat: ["hester_dead", "hester_turned"], side: "cloak", also: ["town_free"] },
    wild: "crypt",
    hush: { band: "crypt", flag: "crypt_rest" },
    flood: { flag: "spill_open", band: "dig", wet: "miners_wet", line: [...map.cave!.stream!.line.slice(0, -1), DEEP], pool: { x: 82, z: 78, rx: 24, rz: 12 } },
    sag: { need: ["shore_w", "shore_e"], flag: "door_buried", at: [[63, 66.4], [57.6, 67], [68.4, 67]], r: 3.2 },
    stampede: { flag: "horses_out", side: "cloak", path: [[109, 75], [101, 79.6], [90, 80], [78, 77.6], [66, 76], [57, 78], [68, 80.4], [80, 79], [92, 80], [101, 79.6], [110, 75], [120, 73], [127, 73.2]] },
  };
}
