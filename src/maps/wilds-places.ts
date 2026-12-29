// 트라이보어 길 외곽에 사람과 고블린이 세워 둔 것들. 땅의 모양은 wilds.ts, 장소마다의 내용은 docs/act1/first-region.md에 있다.

import { rand } from "pixelfx";
import type { GameMap } from "../sim/map";
import type { Planter } from "./plant";
import type { Pt } from "./shape";

/** 다리와 수문: 물 위에 놓인 널길. yaw는 길의 방향, half는 길이의 절반, wide는 폭의 절반. */
export interface Span {
  x: number;
  z: number;
  half: number;
  yaw: number;
  wide: number;
}
/** 널길의 윗면 높이. */
export const DECK = 0.2;

export function dress(map: GameMap, plant: Planter, bridges: Span[], gate: Span, low = false): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y);
  /** 선을 따라 두 칸짜리 토막을 이어 놓는다. skip 번째 토막은 비운다. */
  const line = (kind: string, pts: Pt[], skip: number[] = [], variant = 0) =>
    pts.slice(1).reduce((k, [x1, z1], i) => {
      const [x0, z0] = pts[i], len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 2));
      for (let j = 0; j < n; j++, k++) if (!skip.includes(k)) put(kind, x0 + ((x1 - x0) * (j + 0.5)) / n, z0 + ((z1 - z0) * (j + 0.5)) / n, Math.atan2(z0 - z1, x1 - x0), variant);
      return k;
    }, 0);

  // ---- 물 위
  for (const b of bridges) {
    const n = Math.ceil(b.half);
    for (let i = 0; i < n; i++) {
      const u = -n + 1 + i * 2;
      put("bridge", b.x + Math.cos(b.yaw) * u, b.z - Math.sin(b.yaw) * u, b.yaw, 0, DECK);
    }
  }
  put("sluice", gate.x, gate.z, gate.yaw, low ? 1 : 0, DECK + 0.1);
  for (let i = 0; i < 4; i++) put("pier", 193, 146.4 - i * 1.5, Math.PI / 2, 0, DECK - 0.05);
  put("boat", 195.2, 142.4, 1.35, 0, low ? -0.3 : -0.24);
  // 섬으로 가는 돌길의 디딤돌. 물이 빠져야 보인다
  if (low) [[192.4, 140.4], [190.8, 135.2], [188.6, 130.4], [189.2, 125.6], [188.2, 121]].forEach(([x, z], i) => put("rubble", x + (i % 2 ? 2.5 : -2.5), z, i * 1.3));
  put("lamp", 191.4, 147.2, Math.PI);

  // ---- 습격 현장
  put("wagon", 50.5, 172.6);
  put("crate", 47.4, 175.2);
  put("crate", 46.2, 174.6, 0.5, 1);
  put("barrelDown", 45, 172.2);
  put("barrel", 54.8, 174.4);
  put("sack", 48.6, 176.2);
  for (let i = 0; i < 12; i++) plant.put("arrow", 50 + (rand(i, 61) - 0.5) * 11, 175 + (rand(i, 62) - 0.5) * 7, i % 4, rand(i, 63) < 0.5, false);
  put("signpost", 88.8, 164.4);
  put("signpost", 292.2, 152.6);
  put("signpost", 293.4, 180.6);

  // ---- 얕은 무덤 다섯
  [[21.6, 195.4], [23.4, 195.9], [25.2, 195.3], [27, 196.1], [24.4, 199]].forEach(([x, z], i) => put("grave", x, z, (rand(i, 71) - 0.5) * 0.3));

  // ---- 끌려간 마차
  put("wagon", 75, 139.4);
  put("coffer", 79.6, 141.8, -0.3);
  put("crate", 77.6, 144.4, 0.7, 1);
  put("oil", 72.4, 142.4);
  put("sack", 73.6, 143.6);
  put("barrel", 82, 139);

  // ---- 갈대밭의 뒤집힌 배, 가라앉은 배
  put("boat-over", 118.2, 124.4, 0.5);
  put("crate", 115.6, 126.2, 0.4);
  put("boat", 142, 84.6, 0.4, 0, -0.62);

  // ---- 망보는 바위
  put("log", 90.2, 79.4, 0.4);
  put("bedroll", 93.4, 79.2, 0.9);

  // ---- 티모라의 사당
  put("shrine", 134, 178.6);
  put("lamp", 130.8, 180, 0);
  put("log", 131, 185, 0.5);
  put("stump", 137.8, 183.4);

  // ---- 야영지 터
  put("log", 119.6, 158.4, 1.3);
  put("log", 123.2, 155.8, 0.2);
  put("stump", 124.6, 158.8);

  // ---- 늑대 골
  put("rock", 29.4, 91, 0, 1);
  put("rock", 37.4, 91.4, 1, 0);
  put("trap", 35.6, 94.8, 0.4);

  // ---- 고블린 초소: 숲길 위에 목책을 두르고 양쪽에 문을 냈다
  line("palisade", [[129, 60.4], [128.4, 52], [130, 43.6], [138, 40.6], [147, 42.4], [151, 49], [150.6, 60.4]], [2, 23]);
  line("palisade", [[131, 60.8], [137, 61.6], [143, 61.6], [149, 61]]);
  put("watchtower", 145.6, 46.4);
  put("tent", 134.4, 45.8, 0.3, 1);
  put("tent", 139.6, 44.2, -0.15, 0);
  put("totem", 127.2, 58.8);
  put("totem", 152.4, 59.8);
  put("cage", 147.4, 52, -0.5);
  put("log", 137.4, 50.4, 0.3);
  put("log", 141.4, 49.2, -0.6);
  put("oil", 132.6, 49.4);
  put("oil", 148, 56.8);
  put("crate", 143, 45, 0.3);
  put("crate", 142, 44.4, 0.9, 1);
  put("barrel", 131.6, 51);

  // ---- 덫이 깔린 숲, 벼락 맞은 나무, 까마귀 둥지 아래, 돌려진 길표
  [[113, 34.6], [117.4, 33.6], [115, 38.2], [119.8, 37.4], [111.6, 38.4]].forEach(([x, z], i) => put("trap", x, z, i * 1.1));
  put("deadtree", 50, 126.6);
  put("cairn", 268, 107, -0.5);
  put("cairn", 90.6, 133, 0.3);

  // ---- 물방앗간
  put("mill", 268.6, 182.6);
  put("millwheel", 271.95, 182.6, 0, 0, -0.35);
  put("barn", 254.4, 184.2);
  put("well", 260.6, 186.8, 0.3);
  put("hay", 250.6, 188.6, 0.4);
  put("hay", 251.8, 189.9, 1.5);
  put("hay", 258.4, 183.8, -0.3);
  put("sack", 265.2, 186.2);
  put("sack", 264.4, 186.6, 0, 1);
  put("crate", 270.4, 186.4, 0.3);
  put("lamp", 263.6, 185.6, Math.PI);
  line("fence", [[247, 194], [247, 180], [249, 179.2]]);

  // ---- 밀밭과 허수아비
  for (let j = 0; j < 9; j++)
    for (let i = 0; i < 17; i++) {
      // 두 줄 건너 한 줄은 고랑이고, 길 하나가 가운데로 지난다
      const x = 238.6 + i * 1.02, z = 202 + j * 1.35;
      if (Math.abs(x - 247.4) < 0.9 || rand(i, j, 81) < 0.05 || (Math.abs(x - 243.6) < 1.1 && Math.abs(z - 207.4) < 1)) continue;
      plant.put("wheat", x, z, i + j);
    }
  put("scarecrow", 243.6, 207.4, 0.1);
  line("fence", [[237.2, 200.4], [257, 200.4]], [4, 5]);
  line("fence", [[257, 200.4], [257, 214.6], [237.2, 214.6], [237.2, 200.4]]);

  // ---- 세 갈래 여관
  put("inn", 303.4, 131.2);
  put("table", 306.4, 137.2, 0.05);
  put("table", 297.4, 137.8, -0.2);
  put("lamp", 311.4, 134.8, Math.PI);
  put("lamp", 294.2, 142.6, 0);
  put("barrel", 309.9, 132.4);
  put("barrel", 310.9, 131.8);
  put("water", 293.4, 134.6);
  put("crate", 292.4, 133.6, 0.3, 1);
  put("hay", 290.6, 133, 0.7);
  put("well", 292.6, 138.4, 0.2);
  line("fence", [[284, 140], [284, 128.4], [294, 126.4]], [3]);
  put("signpost", 311.8, 139);

  // ---- 젠타림 검문
  put("barrier", 337.4, 121.6, Math.PI / 2 + 0.1);
  line("palisade", [[336.4, 117.6], [337.4, 104.4]]);
  line("palisade", [[338.6, 125.4], [340, 137.8]]);
  put("tent", 332, 113.4, 0.3, 0);
  put("tent", 344.4, 114, -0.3, 1);
  put("table", 333.2, 117.2, 0.15);
  put("lamp", 335.2, 118.8, Math.PI);
  put("lamp", 336.6, 125.8, Math.PI);
  put("crate", 342.2, 117.2, 0.2);
  put("crate", 343.4, 117.6, 0.8, 1);
  put("barrel", 341, 116.8);
  put("cage", 346, 126.4, -0.4);

  // ---- 속삭이는 선돌: 여섯이 둥글게 서고 하나는 누웠다
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + 0.3;
    put("menhir", 322 + Math.cos(a) * 4.6, 61 + Math.sin(a) * 3.7, (rand(i, 91) - 0.5) * 0.5, i % 3);
  }
  put("rock", 322.2, 61.2, 0.4, 1);

  // ---- 무너진 파수탑
  put("ruin", 314, 19.4);
  line("rubble", [[306.6, 22.6], [309, 26.4]]);
  put("rubble", 320.6, 25, 2.6);
  put("stump", 301.6, 34.8, 0.4);
  put("log", 312.4, 25.6, 0.2);
  put("bedroll", 317.2, 24.6, 1.2, 1);
  put("bedroll", 309.4, 23, -1.1);

  // ---- 소굴의 세 입구
  put("cave", 229.4, 47.3);
  put("totem", 226.2, 50.2);
  put("totem", 232.6, 50);
  put("cage", 235.6, 50.6, -0.3);
  put("cave-low", 200.4, 47.2, 0, 0, -0.35);
  put("vent", 236, 18.6);

  // ---- 섬의 옛 무덤
  put("tomb", 183, 104.6);
  [[176.6, 108.8, 0], [189.6, 109, 2], [178.4, 112, 1]].forEach(([x, z, v], i) => put("menhir", x, z, (i - 1) * 0.3, v));

  // ---- 빈 사냥꾼 오두막
  put("cabin", 322, 175.6);
  put("log", 325.6, 180, 0.3);
  put("stump", 318.2, 180.4);
  put("barrel", 318.6, 176.4);
  line("fence", [[327, 176], [331, 178], [331.6, 183]]);

  map.ambient.push(
    { fx: "fire/campfire", x: 139.4, z: 52.4, glow: 0.8 },
    { fx: "fire/campfire", x: 314.4, z: 23.6, glow: 0.8 },
    { fx: "fire/campfire", x: 121.4, z: 158.6, glow: 0.7 },
    { fx: "fire/campfire", x: 340.6, z: 128.4, glow: 0.7 },
  );
}
