// 파도 메아리 동굴에 있는 이들, 살필 자리, 드나드는 길, 동굴의 장치.
// 말은 src/story/mine*.ts, 움직임은 src/sim/mine.ts, 소품은 mine-places.ts에 있다.

import type { GameMap } from "../sim/map";

/** (x, z)에 선 사람이 (tx, tz)를 보는 각도. */
const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);

export function crew(map: GameMap, rails: Record<string, [number, number][]>): void {
  type Foe = NonNullable<GameMap["foes"]>[number];
  type Folk = NonNullable<GameMap["folk"]>[number];
  const band = (group: number, name: string, tx: number, tz: number, list: [Foe["kind"], number, number, Partial<Foe>?][]): Foe[] => list.map(([kind, x, z, more]) => ({ kind, x, z, yaw: look(x, z, tx, tz), group, band: name, ...more }));
  const at = (who: Folk["who"], x: number, z: number, tx: number, tz: number, more: Partial<Folk> = {}): Folk => ({ who, x, z, yaw: look(x, z, tx, tz), ...more });

  // 이백 년 전에 서로 밀고 밀리던 자리에 그대로 누워 있다. 못의 서쪽 끝과 동쪽 끝에서 한 패씩 마주 본다
  map.foes = [
    ...band(0, "delvers", 66, 66, [["delver", 51.6, 62.4], ["delver", 50, 69.8], ["delver", 54.6, 73.6]]),
    ...band(1, "raiders", 54, 67, [["raider", 62.4, 68.8], ["raider", 63.6, 76], ["raider", 60.4, 61.8]]),
    ...band(3, "raiders", 114, 67, [["raider", 130.4, 63.2], ["raider", 128.6, 72.4]]),
    ...band(4, "delvers", 128, 67, [["delver", 117.4, 66.2], ["delver", 119.6, 75.4]]),
    // 막사의 침상에서 일어나는 이들. 상대가 없으니 찾아 나선다
    ...band(5, "delvers", 37, 93, [["delver", 43.4, 99.8], ["delver", 38.6, 104.6]]),
    ...band(2, "rust", 160, 60, [["rust", 164.6, 69.8], ["rust", 168.6, 71.6]]),
  ];
  const lv: Record<string, number> = { delvers: 7, raiders: 7, rust: 7 };
  for (const f of map.foes) f.lv = lv[f.band!];
  for (const f of map.foes) if (f.band === "rust") f.tame = true;

  const left = { not: "rite_left" };
  map.folk = [
    // 귀족의 야영지: 새 금화를 받은 용병들
    at("gaspa", 98.8, 112.4, 97, 116, left),
    at("dill", 94.8, 118.6, 97, 116, { sits: true, ...left }),
    at("odil", 88.2, 106.8, 90, 112, left),
    at("marcel", 92.6, 106.8, 90, 112, left),
    at("finch", 87.6, 121.2, 90, 128, left),
    // 증인들의 천막
    at("bruno", 60.6, 114.4, 66, 112, left),
    at("adela", 53.4, 117.6, 58, 114, left),
    at("ino", 56.2, 121, 54, 116, left),
    at("perr", 57.4, 118.8, 54, 116, left),
    // 봉인의 문 앞
    at("emil", 86.8, 41.4, 90, 48, left),
    at("renka", 99, 42.8, 90, 48, left),
    at("ross", 72.4, 42.6, 80, 46, left),
    at("yuta", 107, 43.6, 100, 46, left),
    at("kamil", 94.6, 57.4, 90, 64, left),
    at("ella", 92.4, 40.8, 90, 48, { not: "stage_rowan" }),
    at("rowan", 92.4, 40.8, 90, 48, { if: "stage_rowan", back: true }),
    // 물레방아
    at("bella", 137.6, 25, 131, 20, left),
    at("tod", 146.6, 26, 150, 22, { sits: true, ...left }),
    // 문 안쪽
    at("brina", 87.2, 15.2, 90, 20, { not: "brina_out" }),
    // 앞 지역에서 맺은 사이. 누가 언제 오는지는 src/sim/mine.ts의 CALLS가 정한다
    ...(["irsas", "karga", "grun", "urg", "idris", "felik"] as const).map((who) => at(who, 93, 87, 90, 80, { if: `call_${who}`, not: `met_${who}`, back: true })),
  ];

  map.tells = [
    { id: "minegate", x: 90, z: 123, r: 5 }, { id: "minewest", x: 9, z: 69, r: 5 }, { id: "minebog", x: 165, z: 10, r: 6 }, { id: "minewood", x: 8, z: 14, r: 5 }, { id: "minelogs", x: 90, z: 126.6, r: 2.6 }, { id: "minewoodroot", x: 8, z: 14, r: 5 }, { id: "minewoodshut", x: 7, z: 10, r: 5 }, { id: "minewestx", x: 9, z: 69, r: 5 }, { id: "noblecampoff", x: 92, z: 113, r: 9 },
    { id: "noblecamp", x: 92, z: 113, r: 9 }, { id: "noblewagon", x: 80.6, z: 118.6, r: 2.8 }, { id: "witnesstent", x: 56, z: 117, r: 6 }, { id: "witnesschest", x: 48.4, z: 118.2, r: 1.8 },
    { id: "campswitch", x: 92.9, z: 116.9, r: 1.6 }, { id: "forkswitch", x: 17.2, z: 65.2, r: 1.6 }, { id: "minefork", x: 21, z: 66, r: 7 },
    { id: "echohall", x: 90, z: 86, r: 8 }, { id: "echowest", x: 52, z: 66, r: 6 }, { id: "echoeast", x: 128, z: 66, r: 6 }, { id: "echobones", x: 62, z: 64, r: 2 }, { id: "echoboat", x: 60, z: 79.6, r: 2.2 },
    { id: "ritedais", x: 90, z: 44, r: 8 }, { id: "ritemirror", x: 94.8, z: 36.6, r: 1.7 }, { id: "ritethrone", x: 90, z: 39.2, r: 2 }, { id: "sealfront", x: 90, z: 32.4, r: 2.6 }, { id: "ritetable", x: 108.6, z: 40.4, r: 1.9 },
    { id: "deadhall", x: 38, z: 101, r: 7 }, { id: "deadroster", x: 37, z: 94, r: 1.7 }, { id: "deadbell", x: 40.4, z: 94.6, r: 1.6 }, { id: "deadhelms", x: 33.8, z: 94.4, r: 1.7 },
    { id: "gasmouth", x: 141, z: 105, r: 5 }, { id: "gascage", x: 138.4, z: 101.6, r: 1.7 }, { id: "gaschest", x: 159.2, z: 108.6, r: 2 },
    { id: "rustden", x: 160, z: 67, r: 7 }, { id: "rustscrap", x: 166, z: 63.8, r: 1.9 },
    { id: "wheelroom", x: 142, z: 26, r: 7 }, { id: "wheelgear", x: 135.4, z: 19.2, r: 2 }, { id: "windeast", x: 124, z: 19.6, r: 3.4 },
    { id: "wizardhall", x: 46, z: 25, r: 7 }, { id: "wizardlectern", x: 46, z: 21, r: 1.7 }, { id: "wizardshelf", x: 51.6, z: 18.4, r: 2 }, { id: "windwest", x: 56.4, z: 19.6, r: 2.2 },
    { id: "drainbars", x: 65.6, z: 28.6, r: 2.2 }, { id: "starpit", x: 13.4, z: 23, r: 2.6 }, { id: "starhole", x: 15, z: 25, r: 7 },
    { id: "forgein", x: 90, z: 21, r: 9 }, { id: "starfire", x: 90, z: 13.4, r: 2.8 }, { id: "forgebed", x: 75, z: 15.4, r: 2 },
  ];
  map.places = [
    { id: "noblecamp", name: "귀족의 야영지", x: 90, z: 113, icon: "tent" }, { id: "witness", name: "증인들의 천막", x: 54, z: 118, icon: "tent" }, { id: "hall", name: "메아리 홀", x: 90, z: 68, icon: "water" },
    { id: "dais", name: "봉인의 문", x: 90, z: 38, icon: "shrine" }, { id: "barracks", name: "죽은 이들의 막사", x: 37, z: 100, icon: "grave" }, { id: "fork", name: "광차 갈림목", x: 21, z: 66, icon: "sign" },
    { id: "gas", name: "가스 찬 갱", x: 148, z: 104, icon: "den" }, { id: "rust", name: "녹벌레 굴", x: 162, z: 68, icon: "den" }, { id: "wheel", name: "물레방아", x: 142, z: 22, icon: "wheel" },
    { id: "wizards", name: "마법사들의 방", x: 46, z: 23, icon: "house" }, { id: "star", name: "별이 박힌 자리", x: 14, z: 24, icon: "stone" }, { id: "forge", name: "마법 대장간", x: 90, z: 14, icon: "gold" },
  ];

  map.exit = { x: 90, z: 126 };
  map.gates = [
    { x: 90, z: 128.2, r: 2.4, dir: [0, 1], to: "phandalin", at: { x: 171.6, z: 123.2, yaw: Math.PI / 2 }, if: "logs_open", way: true, label: "광산 옛길로 나가기 (판달린의 동쪽 산길)" },
    { x: 2.6, z: 69.8, r: 2, dir: [-1, 0], to: "manor", at: { x: 63, z: 67.6, yaw: Math.PI }, not: "door_buried", way: true, label: "옛 문으로 나가기 (저택 지하)" },
    { x: 174.4, z: 2.6, r: 2.4, dir: [0.75, -0.66], to: "tor", at: { x: 33.6, z: 165.6, yaw: Math.PI }, way: true, label: "뿌리를 타고 늪으로 오르기 (와이번 토르 황야)" },
    { x: 4.8, z: 2.8, r: 2.2, dir: [0, -1], to: "forest", at: { x: 10.4, z: 18, yaw: -Math.PI / 2 }, if: "wood_path", way: true, label: "뿌리 밑의 굴로 나가기 (네버윈터 숲)" },
  ];
  map.works = {
    mine: {
      pool: { x: 90, z: 72, rx: 41, rz: 17 }, rails,
      joints: [{ from: "trunk", flag: "sw_camp", off: "east", on: "west" }, { from: "west", flag: "sw_fork", off: "north", on: "hall" }],
      gas: [[147, 104.6, 2.6], [151, 101.6, 2.4], [152.6, 107, 2.6], [156, 105, 2], [144, 108.4, 2]],
      fan: { x: 119.6, z: 19.4, flag: "fan_stopped" }, star: { x: 90, z: 12 },
    },
  };
}
