// 트라이보어 길의 습격 현장. 1막의 첫 장면.
// 숲길 한가운데 불탄 마차가 서 있다. 북쪽은 언덕 비탈이고 군데군데 암벽이 드러나 있으며, 남동쪽으로 개울이 흐른다.
// 칸을 찍는 대신 곡선 몇 개로 지형을 정한다: 길, 오솔길, 물길, 비탈의 밑자락, 암벽선. 같은 코드에서는 언제나 같은 맵이 나온다.

import { fbm, noise2, rand } from "pixelfx";
import { Field } from "../sim/field";
import { Ground, groundAt, heightAt, inBounds, touches, wallHeight, waterDepth, type Cliff, type FxSpot, type GameMap } from "../sim/map";
import { BATTER } from "../sim/world";
import { boxOf, curve, dist, lengthOf, nearest, signedDist, smooth, walk, type Pt } from "./shape";
import { LOOSE, placeFor, solidFor } from "./solids";

const W = 60, H = 40;

// ---- 지형을 정하는 선들 (x는 동쪽, z는 남쪽)

/** 큰길: 서쪽에서 동쪽으로 느슨하게 굽는다. */
const ROAD = curve([[-3, 24.4], [6, 22.8], [14, 22.5], [22, 23.4], [30, 24.6], [38, 24.2], [46, 22.8], [54, 22.9], [63, 23.8]]);
/** 길에서 언덕 위로 올라가는 오솔길. 암벽 사이의 골을 따라 굽이굽이 오른다. */
const TRAIL = curve([[20.6, 23.2], [20.3, 20.6], [21.0, 18.2], [21.3, 16.0], [22.8, 14.7], [26.2, 14.3], [29.2, 13.8], [30.3, 11.7], [30.0, 9.6], [27.6, 8.7], [24.4, 8.9]]);
/** 개울: 동쪽에서 흘러와 남쪽으로 꺾여 나간다. */
const STREAM = curve([[63, 26.6], [55, 27.9], [49.5, 28.3], [45.6, 30.0], [43.0, 33.2], [41.4, 37.2], [40.8, 43]]);
/** 언덕 비탈의 밑자락. 이 선의 북쪽으로 땅이 올라간다. */
const TOE = curve([[-3, 20.2], [8, 19.6], [16, 19.9], [24, 20.7], [32, 20.9], [40, 19.6], [50, 19.2], [63, 19.8]]);
/**
 * 암벽들. 선의 북쪽이 높다. peak는 단의 높이이자 가운데 벽의 높이, reach는 단이 비탈로 되돌아가는 거리.
 * taper가 있으면 양 끝 그만큼의 길이에 걸쳐 단이 낮아져 윗선이 땅에 닿는다. 끝을 돌아 단 위에 걸어 오른다.
 */
const CRAGS: { line: Pt[]; peak: number; reach: number; taper: number }[] = [
  { line: curve([[7.2, 17.7], [11, 16.9], [15, 17.3], [18.4, 16.6]]), peak: 1.7, reach: 5, taper: 3.2 },
  { line: curve([[24.2, 18.0], [27.4, 18.4], [31, 17.6], [35, 18.0], [39.6, 16.9]]), peak: 2.5, reach: 6.5, taper: 3.8 },
  { line: curve([[43.6, 16.5], [47, 17.4], [51.6, 16.7]]), peak: 1.6, reach: 5, taper: 2.8 },
  { line: curve([[10.8, 12.3], [15, 11.4], [19.5, 11.9], [24.2, 11.2], [27.0, 11.6]]), peak: 2.2, reach: 6, taper: 3.4 },
  { line: curve([[33.2, 11.2], [36.4, 12.0], [40, 11.4], [45, 12.2], [49.2, 11.5]]), peak: 2.6, reach: 6.5, taper: 3.8 },
  // 맨 뒤의 벽. 맵을 가로질러 막는다.
  { line: curve([[-3, 6.6], [8, 6.0], [18, 6.9], [28, 6.2], [38, 7.0], [48, 6.1], [63, 6.6]]), peak: 3.2, reach: 8, taper: 0 },
  // 길 남쪽 둔덕의 남쪽 낭떠러지. 나머지 쪽은 비탈이라 걸어 올라간다.
  { line: curve([[31.3, 32.7], [32.7, 33.7], [34.4, 34.1], [36.1, 33.7], [37.3, 32.8]]), peak: 1.4, reach: 2.4, taper: 2.2 },
];
const KNOLL_K = CRAGS.length - 1;
const KNOLL = { x: 34.2, z: 31.7 };

const WATER_LEVEL = -0.12;
const CAMP = { x: 16.5, z: 29.5 };
/** 개울이 넓어져 웅덩이를 이루는 자리. */
const POOL = { x: 45.4, z: 30.3 };

/** 큰길이 x를 지날 때의 z. */
function roadZ(x: number): number {
  for (let i = 1; i < ROAD.length; i++) if (ROAD[i][0] >= x) return ROAD[i - 1][1] + ((ROAD[i][1] - ROAD[i - 1][1]) * (x - ROAD[i - 1][0])) / (ROAD[i][0] - ROAD[i - 1][0]);
  return ROAD[ROAD.length - 1][1];
}
const WAGON = { x: 27, z: roadZ(27) - 0.15 };

export function createAmbushSite(): GameMap {
  const F = (fn: (x: number, z: number) => number) => Field.from(W, H, fn);

  // ---- 높이
  const pool = (x: number, z: number) => Math.exp(-((x - POOL.x) ** 2 + (z - POOL.z) ** 2) / 5);
  /** 물길의 반폭. 여울에서는 좁고 웅덩이에서 넓다. */
  const streamHalf = (x: number, z: number, along: number) => 0.62 + 0.2 * Math.sin(along * 0.5) + 0.12 * noise2(along * 0.4, 0, 9) + 0.95 * pool(x, z);
  /** 골짜기 바닥: 물가보다 넉넉히 높은 데서 완만하게 굽이친다. */
  const valley = (x: number, z: number) => 0.45 + 0.3 * fbm(x * 0.06, z * 0.06, 5) + 0.06 * noise2(x * 0.23, z * 0.23, 6);
  /** 북쪽 언덕: 밑자락에서 멀어질수록 높아진다. 군데군데 등성이와 골이 져서 비탈이 밋밋하지 않다. */
  const hill = (x: number, z: number) => {
    const n = nearest(TOE, x, z), d = n.d * n.side;
    return 6.0 * smooth(-1, 19, d) * (1 + 0.16 * fbm(x * 0.07, z * 0.05, 17)) + 0.12 * smooth(0, 3, d) * noise2(x * 0.3, z * 0.3, 18);
  };
  /** 둔덕: 길 남쪽에 불룩 솟았다. */
  const knoll = (x: number, z: number) => 1.15 * (1 - smooth(0.4, 4.0, Math.hypot(x - KNOLL.x, (z - KNOLL.z) * 1.1) + 0.5 * noise2(x * 0.5, z * 0.5, 44)));
  /** 길을 고르기 전의 바탕 높이. */
  const rough = F((x, z) => {
    const n = nearest(STREAM, x, z), hw = streamHalf(x, z, n.along);
    const land = Math.max(valley(x, z), WATER_LEVEL + 0.34) + hill(x, z) + knoll(x, z);
    // 물속은 가운데가 깊은 그릇 모양이고, 물가는 둑 없이 완만하게 땅으로 올라온다
    if (n.d <= hw) return WATER_LEVEL - (0.2 + 0.26 * pool(x, z)) * (1 - (n.d / hw) ** 2);
    return WATER_LEVEL + (land - WATER_LEVEL) * smooth(0, 2.4, n.d - hw);
  });

  const cliffs: Cliff[] = CRAGS.map(({ line, peak, reach, taper }, k) => {
    const len = lengthOf(line);
    const tall = (x: number, z: number) => peak * (1 + 0.16 * noise2(x * 0.22, z * 0.22, 30 + k));
    // 선에서 reach만큼 떨어지면 아무것도 바꾸지 않는다. 울퉁불퉁하게 흔든 만큼 조금 넉넉히 잡는다.
    const box = boxOf(line, reach + 0.6), G = (fn: (x: number, z: number) => number) => Field.over(box, fn);
    const ends = (along: number) => (taper ? smooth(0, taper, along) * smooth(0, taper, len - along) : 1);
    return {
      // 선을 조금 울퉁불퉁하게 흔들어서, 매끈한 호가 아니라 들쭉날쭉한 바위 턱이 되게 한다
      f: G((x, z) => signedDist(line, x, z).f + 0.3 * noise2(x * 0.55, z * 0.55, 60 + k) + 0.13 * noise2(x * 1.25, z * 1.25, 70 + k)),
      // 벽은 끝으로 갈수록 낮아지다 땅에 묻힌다. 0보다 조금 아래까지 내려야 깔끔하게 끊긴다.
      rise: G((x, z) => tall(x, z) * ends(nearest(line, x, z).along) - (taper ? 0.06 : 0)),
      // 단은 벽과 함께 양 끝으로 낮아진다: 윗선이 내려와 땅에 닿고, 벽 앞의 땅은 그대로다
      bench: G((x, z) => tall(x, z) * ends(nearest(line, x, z).along)),
      reach,
      box,
    };
  });

  // ---- 오솔길 고르기: 길이 지나는 자리는 둔덕을 깎고 골을 메워, 길을 따라 고르게 오르도록 한다
  const unpaved = { base: rough, cliffs } as GameMap;
  const grade: number[] = [], run: number[] = [];
  TRAIL.forEach((p, i) => {
    run.push(i ? run[i - 1] + Math.hypot(p[0] - TRAIL[i - 1][0], p[1] - TRAIL[i - 1][1]) : 0);
    grade.push(heightAt(unpaved, p[0], p[1]));
  });
  // 양 끝은 그대로 두고 사이를 여러 번 고른다
  for (let pass = 0; pass < 1500; pass++) for (let i = 1; i + 1 < grade.length; i++) grade[i] += 0.5 * ((grade[i - 1] + grade[i + 1]) / 2 - grade[i]);
  const gradeAt = (along: number) => {
    let i = 1;
    while (i < run.length - 1 && run[i] < along) i++;
    const t = Math.max(0, Math.min(1, (along - run[i - 1]) / (run[i] - run[i - 1] || 1)));
    return grade[i - 1] + (grade[i] - grade[i - 1]) * t;
  };
  const base = F((x, z) => {
    const n = nearest(TRAIL, x, z);
    let w = 1 - smooth(0.6, 3.0, n.d);
    if (w <= 0) return rough.at(x, z);
    // 벽 바로 앞뒤는 건드리지 않는다. 벽의 높이는 암벽이 정한다.
    for (const c of cliffs) if (touches(c, x, z)) w *= 1 - smooth(0, 0.6, c.rise.at(x, z)) * (1 - smooth(0.3, 1.4, Math.abs(c.f.at(x, z))));
    return rough.at(x, z) + w * (gradeAt(n.along) - heightAt(unpaved, x, z));
  });

  /** 걸어 다닐 수 있는 범위. 그 바깥은 빽빽한 숲이고, 북쪽은 맨 뒤의 암벽이 막는다. */
  const bounds = F((x, z) => Math.min(x - 8.6, 51.4 - x, 36.2 - z, z - 5) + 1.1 * noise2(x * 0.25, z * 0.25, 11));

  // ---- 바닥 그림을 정하는 값
  const road = F((x, z) => dist(ROAD, x, z));
  const path = F((x, z) => {
    const t = nearest(TRAIL, x, z);
    // 오솔길은 폭이 들쭉날쭉하고, 큰길과 만나는 어귀에서 넓게 벌어진다. 큰길도 가장자리가 반듯하지 않다.
    const trail = 0.5 + 0.14 * noise2(t.along * 0.6, 0, 81) + 0.55 * (1 - smooth(0, 2.4, t.along)) - t.d;
    return Math.max(1.22 + 0.22 * noise2(x * 0.3, z * 0.3, 82) - dist(ROAD, x, z), trail, 1.15 - Math.hypot(x - CAMP.x, (z - CAMP.z) * 1.25));
  });
  const forest = F((x, z) => {
    const n = nearest(TOE, x, z), up = smooth(5, 13, n.d * n.side) * 0.6;
    const edge = 1 - (bounds.at(x, z) + 1.4) / 3, back = smooth(-1, 1, cliffs[5].f.at(x, z));
    return Math.max(0, Math.min(1, Math.max(edge, up, back)));
  });
  // 바위는 땅에 칠하지 않고 소품으로 놓는다. 땅에는 암벽 밑의 돌부스러기만 그린다.
  const rock = Field.constant(W, H, 0);
  const flow = {
    along: F((x, z) => nearest(STREAM, x, z).along),
    across: F((x, z) => {
      const n = nearest(STREAM, x, z);
      return n.d * n.side;
    }),
  };

  const map: GameMap = {
    id: "ambush",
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
    paint: { path, road, forest, rock, flow, scorch: [{ x: WAGON.x + 0.4, z: WAGON.z + 0.1, r: 3.0 }, { x: CAMP.x, z: CAMP.z, r: 0.8 }] },
    view: { x0: 18, x1: 42, z0: 9, z1: 33 },
  };

  // ---- 소품
  const props = map.props;
  /** solid가 false면 부딪히지 않는 장식으로 둔다. */
  const put = (kind: string, x: number, z: number, variant = 0, flip = false, solid = true) => {
    if (!(x > 0.5 && z > 0.5 && x < W - 0.5 && z < H - 0.5)) return;
    const place = placeFor(kind, variant, x, z, flip);
    props.push({ kind, x, z, variant, flip, place, solid: solid ? solidFor(kind, variant, x, z, place) : undefined, loose: solid && LOOSE.includes(kind) });
  };
  /** 가장 가까운 암벽까지의 거리. 벽 위쪽이면 양수, 밑동 쪽이면 벽이 앞으로 나온 만큼을 뺀다. */
  const cliffGap = (x: number, z: number) =>
    cliffs.reduce((m, c) => {
      const wall = wallHeight(c, x, z);
      if (wall < 0.2) return m;
      const f = c.f.at(x, z);
      return Math.min(m, f > 0 ? f : -f - BATTER * wall);
    }, 99);
  /** 사람이 다니는 자리에서 떨어진 정도. 음수면 비워 둔다. */
  const clearOf = (x: number, z: number) =>
    Math.min(
      road.at(x, z) - 2.3,
      dist(TRAIL, x, z) - 1.5,
      Math.hypot(x - CAMP.x, z - CAMP.z) - 2.6,
      // 마차 둘레는 비워 둔다. 앞쪽(남쪽)의 나무는 마차를 가리므로 더 넓게 비운다.
      Math.hypot(x - WAGON.x, (z - WAGON.z) * (z > WAGON.z ? 0.55 : 1)) - 5,
    );

  // 나무: 흩뜨린 격자. 가장자리와 언덕 위는 빽빽하고 길 둘레는 성기다.
  const CELL = 1.55;
  for (let gz = 0; gz * CELL < H; gz++)
    for (let gx = 0; gx * CELL < W; gx++) {
      const x = (gx + 0.15 + rand(gx, gz, 1) * 0.7) * CELL, z = (gz + 0.15 + rand(gx, gz, 2) * 0.7) * CELL;
      if (waterDepth(map, x, z) > -0.3 || cliffGap(x, z) < 0.9 || clearOf(x, z) < 0 || Math.hypot(x - KNOLL.x, z - KNOLL.z) < 3.3) continue;
      // 시작하는 자리의 앞(남쪽)에 나무가 서면 주인공이 가린 채로 시작한다
      if (Math.abs(x - map.spawn.x) < 2.4 && z > map.spawn.z - 0.5 && z < map.spawn.z + 4.4) continue;
      const y = heightAt(map, x, z), f = forest.at(x, z);
      const density = f > 0.55 ? 0.95 : f > 0.3 ? 0.55 : y > 2.4 ? 0.3 : y > 1 ? 0.2 : 0.13;
      if (rand(gx, gz, 3) > density) continue;
      const pine = rand(gx, gz, 4) < (y > 4 ? 0.85 : y > 2 ? 0.5 : 0.2);
      const kind = pine ? "pine" : rand(gx, gz, 5) < 0.3 ? "autumn" : "broadleaf";
      put(kind, x, z, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5, inBounds(map, x, z));
    }

  // 암벽 밑에 굴러떨어진 바위. 벽의 밑동에 바짝 붙는다.
  cliffs.forEach((c, k) => {
    walk(CRAGS[k].line, 1.1, (x, z, nx, nz, i) => {
      const wall = wallHeight(c, x, z);
      if (wall < 0.6 || rand(i, k, 33) > 0.34) return;
      // 선의 왼쪽(북쪽)이 높으므로 반대쪽으로 내려놓는다
      const off = BATTER * wall + 0.45 + 0.3 * noise2(x * 0.55, z * 0.55, 60 + k) + rand(i, k, 36) * 0.3;
      const px = x - nx * off, pz = z - nz * off;
      if (waterDepth(map, px, pz) > -0.2 || clearOf(px, pz) < -1.2) return;
      put("rock", px, pz, Math.floor(rand(i, k, 34) * 3), rand(i, k, 35) < 0.5);
    });
  });
  // 벽이 땅에 묻히는 양 끝에는 바위나 덤불이 놓여, 뾰족하게 끝나는 자리를 가린다
  cliffs.forEach((c, k) => {
    const { line, taper } = CRAGS[k];
    if (!taper) return;
    let last = 0;
    walk(line, 0.25, (x, z, nx, nz, i) => {
      const wall = wallHeight(c, x, z), edge = last < 0.3 !== wall < 0.3;
      last = wall;
      if (!edge || i === 0) return;
      const px = x - nx * 0.35, pz = z - nz * 0.35;
      if (rand(k, i, 71) < 0.6) put("rock", px, pz, rand(k, i, 72) < 0.5 ? 0 : 2, rand(k, i, 73) < 0.5);
      else put("bush", px, pz + 0.1, Math.floor(rand(k, i, 72) * 3), rand(k, i, 73) < 0.5);
    });
  });
  // 둔덕 위: 바위 몇 덩이와 소나무 한 그루가 윤곽을 만든다
  put("rock", KNOLL.x - 1.0, KNOLL.z - 0.3, 1);
  put("rock", KNOLL.x + 1.4, KNOLL.z + 0.6, 0, true);
  put("rock", KNOLL.x - 0.1, KNOLL.z + 1.2, 2);
  put("rock", KNOLL.x + 0.2, KNOLL.z - 0.2, 3, true);
  put("pine", KNOLL.x + 0.6, KNOLL.z - 1.1, 2);

  // 물가와 물속의 돌, 물가의 부들
  walk(STREAM, 0.7, (x, z, nx, nz, i) => {
    const hw = streamHalf(x, z, i * 0.7 + 0.35), side = rand(i, 37) < 0.5 ? 1 : -1;
    if (rand(i, 38) < 0.3) {
      const off = hw + 0.2 + rand(i, 39) * 0.7;
      put("rock", x + nx * side * off, z + nz * side * off, 3 + Math.floor(rand(i, 40) * 2), rand(i, 41) < 0.5);
    } else if (rand(i, 42) < 0.3) {
      // 여울에 놓인 돌
      const off = (rand(i, 43) - 0.5) * hw * 1.4;
      put("rock", x + nx * off, z + nz * off, rand(i, 44) < 0.35 ? 3 : 4, rand(i, 41) < 0.5);
    }
    for (let k = 0; k < 2; k++) {
      if (rand(i, 50 + k) > 0.34) continue;
      const s2 = k ? 1 : -1, off = hw - 0.05 + rand(i, 52 + k) * 0.45;
      put("reed", x + nx * s2 * off + (rand(i, 54 + k) - 0.5) * 0.5, z + nz * s2 * off, Math.floor(rand(i, 56 + k) * 3), rand(i, 58 + k) < 0.5);
    }
  });

  // 덤불과 풀포기
  for (let tz = 1; tz < H - 1; tz++)
    for (let tx = 1; tx < W - 1; tx++) {
      const x = tx + 0.2 + rand(tx, tz, 31) * 0.6, z = tz + 0.25 + rand(tx, tz, 32) * 0.5;
      const g = groundAt(map, x, z);
      if (g !== Ground.Grass && g !== Ground.Forest) continue;
      const gap = cliffGap(x, z);
      if (gap > 0.7 && clearOf(x, z) > 0.2 && waterDepth(map, x, z) < -0.25 && rand(tx, tz, 38) < 0.07) put("bush", x, z, Math.floor(rand(tx, tz, 39) * 3), rand(tx, tz, 40) < 0.5);
      // 풀포기는 한 자리에 최대 둘
      for (let k = 0; k < 2; k++) {
        if (rand(tx, tz, 41 + k) > (g === Ground.Forest ? 0.3 : 0.5)) continue;
        const fx = tx + 0.08 + rand(tx, tz, 43 + k) * 0.84, fz = tz + 0.08 + rand(tx, tz, 45 + k) * 0.84;
        if (groundAt(map, fx, fz) !== g || cliffGap(fx, fz) < 0.25 || path.at(fx, fz) > 0.02 || waterDepth(map, fx, fz) > -0.18) continue;
        const v = rand(tx, tz, 47 + k);
        put("tuft", fx, fz, v < 0.62 ? Math.floor(v * 6.4) : v < 0.88 ? 4 + (Math.floor(v * 97) % 2) : 6 + (Math.floor(v * 97) % 2), rand(tx, tz, 49 + k) < 0.5);
      }
    }

  // 습격 현장
  const wz = WAGON.z;
  put("wagon", WAGON.x, wz);
  put("crate", 24.9, wz + 1.05, 0);
  put("crate", 29.3, wz - 1.25, 1);
  put("crate", 25.55, wz + 1.3, 1);
  put("barrel", 29.6, wz + 0.85, 0);
  put("barrelDown", 24.3, wz - 1.05, 0);
  put("sack", 26.5, wz + 1.5, 0);
  put("sack", 23.6, wz + 0.5, 1, true);
  put("debris", 22.4, wz - 0.6, 0);
  put("debris", 30.6, wz + 0.2, 0, true);
  put("debris", 28.2, wz + 1.7, 0);
  for (let i = 0; i < 11; i++) {
    const a = rand(i, 61) * Math.PI * 2, d = 1.8 + rand(i, 62) * 2.6;
    put("arrow", WAGON.x + Math.cos(a) * d * 1.3, wz + Math.sin(a) * d * 0.75, i % 4, rand(i, 63) < 0.5);
  }
  put("signpost", 14.6, roadZ(14.6) - 2.0);
  // 길가의 야영 흔적
  put("log", CAMP.x - 1.25, CAMP.z + 0.35, 0);
  put("log", CAMP.x + 1.2, CAMP.z - 0.2, 0, true);
  put("stump", CAMP.x + 0.2, CAMP.z - 1.2, 0);
  put("sack", CAMP.x - 0.7, CAMP.z - 0.9, 0);
  // 고블린들이 상단에서 끌어다 놓은 것들. 던지고 터뜨릴 거리다.
  put("oil", CAMP.x + 2.5, CAMP.z - 0.7, 0);
  put("water", CAMP.x - 2.3, CAMP.z + 1.3, 0);
  put("crate", CAMP.x - 2.6, CAMP.z + 0.3, 1);
  put("oil", 28.5, 13.6, 0);
  put("crate", 26.7, 12.4, 0);
  put("barrel", 31.3, 13.1, 0);
  put("oil", 22.9, wz + 1.25, 0);
  put("water", 40.4, 24.9, 0);

  const ambient: FxSpot[] = [
    { fx: "fire/campfire", x: CAMP.x, z: CAMP.z, glow: 0.7 },
  ];
  map.ambient = ambient;
  // 남아서 짐을 뒤지는 고블린들. 야영지의 넷, 언덕 위의 우두머리와 졸개 넷, 개울가의 궁수와 늑대 둘.
  const look = (x: number, z: number, tx: number, tz: number) => Math.atan2(x - tx, z - tz);
  map.foes = [
    { kind: "goblin", x: CAMP.x - 0.2, z: CAMP.z + 1.35, group: 0, yaw: look(0, 1, 0, 0) },
    { kind: "goblin", x: CAMP.x - 1.9, z: CAMP.z - 0.9, group: 0, yaw: look(-1, -0.6, 0, 0) },
    { kind: "archer", x: CAMP.x + 1.9, z: CAMP.z + 1.1, group: 0, yaw: look(0, 0, 0.6, 1) },
    { kind: "goblin", x: CAMP.x - 0.4, z: CAMP.z - 2.2, group: 0, yaw: look(0, -1, -0.5, 0), carry: ["scimitar"] },
    { kind: "goblin", x: 25.6, z: 13.2, group: 1, yaw: look(0, 0, -1, -0.2) },
    { kind: "archer", x: 28.2, z: 11.6, group: 1, yaw: look(0, 0, -0.4, 1) },
    { kind: "archer", x: 30.6, z: 14.2, group: 1, yaw: look(0, 0, -1, 0.6) },
    { kind: "wolf", x: 42.6, z: 27.0, group: 2, yaw: look(0, 0, 0.4, 1), carry: ["fang"] },
    { kind: "goblin", x: 27.4, z: 14.6, group: 1, yaw: look(0, 0, -1, 0.4) },
    { kind: "boss", x: 29.4, z: 12.4, group: 1, yaw: look(0, 0, 0, 1), carry: ["greatsword", "splint"] },
    { kind: "wolf", x: 41.6, z: 25.6, group: 2, yaw: look(0, 0, 1, 0.5) },
    { kind: "archer", x: 41.6, z: 19.5, group: 2, yaw: look(0, 0, -0.5, 1), hide: true },
  ];
  // 살아남은 사람들과, 버려진 고블린
  map.folk = [
    { who: "surina", x: 26.75, z: 24.8, yaw: look(0, 0, -0.5, 1), sits: true, hurt: true },
    { who: "vistra", x: 15.8, z: 21.5, yaw: look(0, 0, 1, 0.8) },
    { who: "nib", x: 23.4, z: 27.6, yaw: look(0, 0, -0.2, -1), hurt: true },
  ];
  map.tells = [
    { id: "wreck", x: WAGON.x, z: WAGON.z + 1.6, r: 3.6 },
    { id: "arrows", x: WAGON.x + 3.6, z: WAGON.z + 1.9, r: 1.3 },
    { id: "sign", x: 14.6, z: roadZ(14.6) - 1.6, r: 1.5 },
    { id: "smoke", x: 19.6, z: 26.8, r: 2.6 },
    { id: "creek", x: 38.6, z: 23.6, r: 3 },
    { id: "hill", x: 25.4, z: 17.4, r: 2.6 },
  ];
  map.gates = [{ x: 49.8, z: roadZ(49.8), r: 2.2, to: "wilds", at: { x: 14, z: 183.4, yaw: -Math.PI / 2 }, label: "트라이보어 길 외곽으로 떠나기" }];
  map.exit = { x: 12, z: 23.4 };
  // 세워 둘 자리의 높이를 한 번 읽어 맵이 온전한지 확인한다
  if (!Number.isFinite(heightAt(map, map.spawn.x, map.spawn.z))) throw new Error("맵의 높이를 구할 수 없다");
  return map;
}
