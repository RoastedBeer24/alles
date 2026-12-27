// 트라이보어 길의 습격 현장. 1막의 첫 장면.
// 숲길 한가운데 불탄 마차가 서 있고, 북쪽은 단구를 이루며 높아지는 언덕, 남동쪽은 개울이다.
// 칸을 찍는 대신 곡선 몇 개로 지형을 정한다: 길, 오솔길, 물길, 절벽선. 같은 코드에서는 언제나 같은 맵이 나온다.

import { fbm, noise2, rand } from "pixelfx";
import { Field } from "../sim/field";
import { Ground, groundAt, heightAt, inBounds, SLOPE_REACH, wallHeight, waterDepth, type Cliff, type FxSpot, type GameMap } from "../sim/map";
import { curve, dist, inside, nearest, smooth, walk, type Pt } from "./shape";

const W = 60, H = 40;

// ---- 지형을 정하는 선들 (x는 동쪽, z는 남쪽)

/** 큰길: 서쪽에서 동쪽으로 느슨하게 굽는다. */
const ROAD = curve([[-3, 24.4], [6, 22.8], [14, 22.5], [22, 23.4], [30, 24.6], [38, 24.2], [46, 22.8], [54, 22.9], [63, 23.8]]);
/** 길에서 언덕 위로 올라가는 오솔길. */
const TRAIL = curve([[20.6, 23.2], [20.2, 19.6], [20.9, 16.6], [22.2, 14.9], [25.6, 14.3], [29.6, 13.9], [31.6, 12.2], [31.2, 10.2], [28.6, 9.0]]);
/** 개울: 동쪽에서 흘러와 남쪽으로 꺾여 나간다. */
const STREAM = curve([[63, 26.4], [55, 27.8], [49, 28.4], [45, 30.2], [42.2, 33.6], [41, 37.5], [40.6, 43]]);
/** 절벽선들. 선의 북쪽이 높다. 뒤의 둘은 올라갈 수 없는 배경이다. */
const TERRACES: { line: Pt[]; rise: number }[] = [
  { line: curve([[-3, 17.6], [5, 18.3], [11, 16.8], [17, 16.3], [23, 17.3], [29, 18.4], [35, 17.2], [41, 15.8], [47, 16.6], [53, 18.1], [63, 17.3]]), rise: 1.0 },
  { line: curve([[-3, 12.4], [7, 11.5], [14, 12.7], [21, 13.1], [27, 12.1], [33, 11.3], [39, 12.4], [46, 13.0], [53, 11.7], [63, 12.3]]), rise: 1.0 },
  { line: curve([[-3, 7.0], [8, 6.2], [18, 7.2], [28, 6.4], [38, 7.3], [48, 6.3], [63, 6.9]]), rise: 1.3 },
  { line: curve([[-3, 3.2], [12, 2.6], [26, 3.5], [40, 2.7], [63, 3.3]]), rise: 1.3 },
];
/** 길 남쪽에 솟은 바위 언덕. 올라갈 수 없다. */
const KNOLL = curve([[31.3, 31.5], [32.5, 29.9], [34.9, 29.5], [36.7, 30.7], [36.5, 32.6], [34.5, 33.7], [32.3, 33.2]], true);

const WATER_LEVEL = -0.12;
const CAMP = { x: 16.5, z: 29.5 };

/** 큰길이 x를 지날 때의 z. */
function roadZ(x: number): number {
  for (let i = 1; i < ROAD.length; i++) if (ROAD[i][0] >= x) return ROAD[i - 1][1] + ((ROAD[i][1] - ROAD[i - 1][1]) * (x - ROAD[i - 1][0])) / (ROAD[i][0] - ROAD[i - 1][0]);
  return ROAD[ROAD.length - 1][1];
}
const WAGON = { x: 27, z: roadZ(27) - 0.15 };

/** 한 선이 다른 선을 넘는 지점들. 오솔길이 절벽을 넘는 자리를 찾는다. */
function crossings(path: Pt[], line: Pt[]): Pt[] {
  const out: Pt[] = [];
  let prev = nearest(line, path[0][0], path[0][1]).side;
  for (let i = 1; i < path.length; i++) {
    const s = nearest(line, path[i][0], path[i][1]).side;
    if (s !== prev) out.push([(path[i][0] + path[i - 1][0]) / 2, (path[i][1] + path[i - 1][1]) / 2]);
    prev = s;
  }
  return out;
}

export function createAmbushSite(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);

  // ---- 높이
  /** 물길의 반폭. 굽이에서 넓어져 작은 웅덩이를 이룬다. */
  const streamHalf = (x: number, z: number, along: number) => 1.1 + 0.3 * Math.sin(along * 0.45) + 0.75 * Math.exp(-((x - 45) ** 2 + (z - 30.4) ** 2) / 7);
  // 물가보다 넉넉히 높은 데서 완만하게 굽이친다
  const hills = (x: number, z: number) => 0.45 + 0.3 * fbm(x * 0.06, z * 0.06, 5) + 0.06 * noise2(x * 0.23, z * 0.23, 6);
  const base = F((x, z) => {
    const n = nearest(STREAM, x, z), hw = streamHalf(x, z, n.along), land = Math.max(hills(x, z), WATER_LEVEL + 0.34);
    // 물속은 가운데가 깊은 그릇 모양이고, 물가는 둑 없이 완만하게 땅으로 올라온다
    if (n.d <= hw) return WATER_LEVEL - 0.3 * (1 - (n.d / hw) ** 2);
    return WATER_LEVEL + (land - WATER_LEVEL) * smooth(0, 2.6, n.d - hw);
  });

  const cliffs: Cliff[] = TERRACES.map(({ line, rise }, k) => {
    const ramps = crossings(TRAIL, line);
    return {
      f: F((x, z) => {
        const n = nearest(line, x, z);
        return n.d * n.side;
      }),
      rise: F((x, z) => rise * (1 + 0.14 * noise2(x * 0.09, z * 0.09, 30 + k))),
      // 오솔길이 넘는 자리에서는 벽이 스러지고 비탈이 된다
      soft: F((x, z) => ramps.reduce((m, [rx, rz]) => Math.max(m, 1 - smooth(SLOPE_REACH + 0.3, 5.2, Math.hypot(x - rx, z - rz))), 0)),
    };
  });
  const knollF = F((x, z) => dist(KNOLL, x, z) * (inside(KNOLL, x, z) ? 1 : -1));
  // 바위 언덕은 평평한 판이 아니라 가운데가 불룩한 둔덕이다
  for (let i = 0; i < base.data.length; i++) base.data[i] += 0.55 * smooth(-0.2, 1.9, knollF.data[i]);
  cliffs.push({
    f: knollF,
    rise: F((x, z) => 0.7 + 0.25 * noise2(x * 0.5, z * 0.5, 44)),
    soft: Field.constant(W, H, 0),
  });
  const KNOLL_K = cliffs.length - 1;

  /** 걸어 다닐 수 있는 범위. 그 바깥은 빽빽한 숲이고, 북쪽은 셋째 절벽이 막는다. */
  const bounds = F((x, z) => Math.min(x - 8.6, 51.4 - x, 36.2 - z, z - 5) + 1.1 * noise2(x * 0.25, z * 0.25, 11));

  // ---- 바닥 그림을 정하는 값
  const road = F((x, z) => dist(ROAD, x, z));
  const path = F((x, z) => Math.max(1.3 - dist(ROAD, x, z), 0.52 - dist(TRAIL, x, z), 1.15 - Math.hypot(x - CAMP.x, (z - CAMP.z) * 1.25)));
  const forest = F((x, z) => {
    const edge = 1 - (bounds.at(x, z) + 1.4) / 3, deep = smooth(-1.5, 2.5, cliffs[1].f.at(x, z)) * 0.45, back = smooth(-1, 1, cliffs[2].f.at(x, z));
    return Math.max(0, Math.min(1, Math.max(edge, deep, back)));
  });
  const rock = F((x, z) => Math.max(smooth(-0.6, 0.3, cliffs[KNOLL_K].f.at(x, z)) * (0.62 + 0.3 * noise2(x * 0.8, z * 0.8, 45)), smooth(0.74, 0.88, noise2(x * 0.42, z * 0.42, 21)) * 0.8));

  const map: GameMap = {
    name: "트라이보어 길 · 습격 현장",
    w: W,
    h: H,
    base,
    cliffs,
    bounds,
    waterLevel: WATER_LEVEL,
    props: [],
    spawn: { x: 22.3, z: roadZ(22.3) + 1.1 },
    ambient: [],
    paint: { path, road, forest, rock, scorch: [{ x: WAGON.x + 0.4, z: WAGON.z + 0.1, r: 3.0 }, { x: CAMP.x, z: CAMP.z, r: 0.8 }] },
    view: { x0: 18, x1: 42, z0: 15, z1: 33 },
  };

  // ---- 소품
  const props = map.props;
  const put = (kind: string, x: number, z: number, r = 0, variant = 0, flip = false) => {
    if (x > 0.5 && z > 0.5 && x < W - 0.5 && z < H - 0.5) props.push({ kind, x, z, r, variant, flip });
  };
  /** 몇째 단인가 (0: 길이 있는 맨 아랫단). */
  const level = (x: number, z: number) => TERRACES.reduce((n, _, k) => n + (cliffs[k].f.at(x, z) > 0 ? 1 : 0), 0);
  /** 가장 가까운 절벽 벽까지의 거리. */
  const cliffGap = (x: number, z: number) => cliffs.reduce((m, c) => (wallHeight(c, x, z) > 0.2 ? Math.min(m, Math.abs(c.f.at(x, z))) : m), 99);
  /** 사람이 다니는 자리에서 떨어진 정도. 음수면 비워 둔다. */
  const clearOf = (x: number, z: number) =>
    Math.min(
      road.at(x, z) - 2.3,
      dist(TRAIL, x, z) - 1.5,
      Math.hypot(x - CAMP.x, z - CAMP.z) - 2.6,
      // 마차 둘레는 비워 둔다. 앞쪽(남쪽)의 나무는 마차를 가리므로 더 넓게 비운다.
      Math.hypot(x - WAGON.x, (z - WAGON.z) * (z > WAGON.z ? 0.55 : 1)) - 5,
    );

  // 나무: 흩뜨린 격자. 가장자리와 윗단은 빽빽하고 길 둘레는 성기다.
  const CELL = 1.55;
  for (let gz = 0; gz * CELL < H; gz++)
    for (let gx = 0; gx * CELL < W; gx++) {
      const x = (gx + 0.15 + rand(gx, gz, 1) * 0.7) * CELL, z = (gz + 0.15 + rand(gx, gz, 2) * 0.7) * CELL;
      if (waterDepth(map, x, z) > -0.26 || cliffGap(x, z) < 0.8 || clearOf(x, z) < 0 || cliffs[KNOLL_K].f.at(x, z) > -0.6) continue;
      const l = level(x, z), f = forest.at(x, z);
      const density = f > 0.55 ? 0.95 : f > 0.3 ? 0.6 : l >= 2 ? 0.36 : l === 1 ? 0.2 : 0.13;
      if (rand(gx, gz, 3) > density) continue;
      const pine = l >= 2 || rand(gx, gz, 4) < 0.22;
      const kind = pine ? "pine" : rand(gx, gz, 5) < 0.3 ? "autumn" : "broadleaf";
      put(kind, x, z, inBounds(map, x, z) ? 0.32 : 0, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5);
    }

  // 절벽 밑에 굴러떨어진 바위
  cliffs.forEach((c, k) => {
    const line = k === KNOLL_K ? KNOLL : TERRACES[k].line;
    walk(line, 1.2, (x, z, nx, nz, i) => {
      if (wallHeight(c, x, z) < 0.5 || rand(i, k, 33) > 0.3) return;
      // 낮은 쪽으로 반 걸음
      const s = c.f.at(x + nx * 0.4, z + nz * 0.4) < 0 ? 1 : -1, off = 0.42 + rand(i, k, 36) * 0.25;
      put("rock", x + nx * s * off, z + nz * s * off, 0.34, Math.floor(rand(i, k, 34) * 3), rand(i, k, 35) < 0.5);
    });
  });
  // 바위 언덕 위: 큰 바위 몇 덩이와 소나무 한 그루가 윤곽을 만든다
  put("rock", 33.4, 31.0, 0, 1);
  put("rock", 35.3, 31.9, 0, 0, true);
  put("rock", 34.2, 32.6, 0, 2);
  put("pine", 34.6, 30.9, 0, 2);

  // 물가와 물속의 돌
  walk(STREAM, 0.8, (x, z, nx, nz, i) => {
    const hw = streamHalf(x, z, i * 0.8 + 0.4), side = rand(i, 37) < 0.5 ? 1 : -1;
    if (rand(i, 38) < 0.32) {
      const off = hw + 0.25 + rand(i, 39) * 0.8;
      put("rock", x + nx * side * off, z + nz * side * off, 0.26, 3 + Math.floor(rand(i, 40) * 2), rand(i, 41) < 0.5);
    } else if (rand(i, 42) < 0.22) {
      const off = (rand(i, 43) - 0.5) * hw * 1.3;
      put("rock", x + nx * off, z + nz * off, 0, 4, rand(i, 41) < 0.5);
    }
  });

  // 덤불과 풀포기
  for (let tz = 1; tz < H - 1; tz++)
    for (let tx = 1; tx < W - 1; tx++) {
      const x = tx + 0.2 + rand(tx, tz, 31) * 0.6, z = tz + 0.25 + rand(tx, tz, 32) * 0.5;
      const g = groundAt(map, x, z);
      if (g !== Ground.Grass && g !== Ground.Forest) continue;
      const gap = cliffGap(x, z);
      if (gap > 0.7 && clearOf(x, z) > 0.2 && waterDepth(map, x, z) < -0.25 && rand(tx, tz, 38) < 0.07)
        put("bush", x, z, inBounds(map, x, z) ? 0.3 : 0, Math.floor(rand(tx, tz, 39) * 3), rand(tx, tz, 40) < 0.5);
      // 풀포기는 한 자리에 최대 둘
      for (let k = 0; k < 2; k++) {
        if (rand(tx, tz, 41 + k) > (g === Ground.Forest ? 0.3 : 0.5)) continue;
        const fx = tx + 0.08 + rand(tx, tz, 43 + k) * 0.84, fz = tz + 0.08 + rand(tx, tz, 45 + k) * 0.84;
        if (groundAt(map, fx, fz) !== g || cliffGap(fx, fz) < 0.25 || path.at(fx, fz) > -0.15 || waterDepth(map, fx, fz) > -0.18) continue;
        const v = rand(tx, tz, 47 + k);
        put("tuft", fx, fz, 0, v < 0.62 ? Math.floor(v * 6.4) : v < 0.88 ? 4 + (Math.floor(v * 97) % 2) : 6 + (Math.floor(v * 97) % 2), rand(tx, tz, 49 + k) < 0.5);
      }
    }

  // 습격 현장
  const wz = WAGON.z;
  put("wagon", WAGON.x, wz, 0);
  put("_block", WAGON.x - 0.95, wz - 0.1, 0.72);
  put("_block", WAGON.x + 0.1, wz - 0.1, 0.72);
  put("_block", WAGON.x + 1.1, wz - 0.05, 0.6);
  put("crate", 24.9, wz + 1.05, 0.36, 0);
  put("crate", 29.3, wz - 1.25, 0.36, 1);
  put("crate", 25.55, wz + 1.3, 0.36, 1);
  put("barrel", 29.6, wz + 0.85, 0.3, 0);
  put("barrelDown", 24.3, wz - 1.05, 0.34, 0);
  put("sack", 26.5, wz + 1.5, 0.28, 0);
  put("sack", 23.6, wz + 0.5, 0.28, 1, true);
  put("debris", 22.4, wz - 0.6, 0, 0);
  put("debris", 30.6, wz + 0.2, 0, 0, true);
  put("debris", 28.2, wz + 1.7, 0, 0);
  for (let i = 0; i < 11; i++) {
    const a = rand(i, 61) * Math.PI * 2, d = 1.8 + rand(i, 62) * 2.6;
    put("arrow", WAGON.x + Math.cos(a) * d * 1.3, wz + Math.sin(a) * d * 0.75, 0, i % 4, rand(i, 63) < 0.5);
  }
  put("signpost", 14.6, roadZ(14.6) - 2.0, 0.16);
  // 길가의 야영 흔적
  put("log", CAMP.x - 1.25, CAMP.z + 0.35, 0.36, 0);
  put("log", CAMP.x + 1.2, CAMP.z - 0.2, 0.36, 0, true);
  put("stump", CAMP.x + 0.2, CAMP.z - 1.2, 0.3, 0);
  put("sack", CAMP.x - 0.7, CAMP.z - 0.9, 0.26, 0);

  const ambient: FxSpot[] = [
    // 마차의 포장 위로 불길이 길게 타오른다
    { fx: "alles/wreck-fire", x: WAGON.x - 0.2, z: wz, lift: 1.3, glow: 1.1 },
    { fx: "fire/campfire", x: CAMP.x, z: CAMP.z, glow: 0.7 },
  ];
  map.ambient = ambient;
  // 세워 둘 자리의 높이를 한 번 읽어 맵이 온전한지 확인한다
  if (!Number.isFinite(heightAt(map, map.spawn.x, map.spawn.z))) throw new Error("맵의 높이를 구할 수 없다");
  return map;
}
