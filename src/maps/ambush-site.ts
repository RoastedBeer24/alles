// 트라이보어 길의 습격 현장. 1막의 첫 장면.
// 숲길 한가운데 불탄 마차가 서 있다. 북쪽은 언덕 비탈이고 군데군데 암벽이 드러나 있으며, 남동쪽으로 개울이 흐른다.
// 칸을 찍는 대신 곡선 몇 개로 지형을 정한다: 길, 오솔길, 물길, 비탈의 밑자락, 암벽선. 같은 코드에서는 언제나 같은 맵이 나온다.

import { fbm, noise2, rand } from "pixelfx";
import { Field } from "../sim/field";
import { Ground, groundAt, heightAt, inBounds, wallHeight, waterDepth, type Cliff, type FxSpot, type GameMap } from "../sim/map";
import { BATTER } from "../sim/world";
import { curve, dist, nearest, signedDist, smooth, walk, type Pt } from "./shape";
import { solidFor } from "./solids";

const W = 60, H = 40;

// ---- 지형을 정하는 선들 (x는 동쪽, z는 남쪽)

/** 큰길: 서쪽에서 동쪽으로 느슨하게 굽는다. */
const ROAD = curve([[-3, 24.4], [6, 22.8], [14, 22.5], [22, 23.4], [30, 24.6], [38, 24.2], [46, 22.8], [54, 22.9], [63, 23.8]]);
/** 길에서 언덕 위로 올라가는 오솔길. 단이 끊긴 오르막 두 곳을 비스듬히 타고 오른다. */
export const TRAIL_POINTS: Pt[] = [[20.6, 23.2], [20.5, 20.8], [20.8, 18.8], [21.4, 16.8], [22.7, 15.2], [25.4, 14.5], [28.0, 14.4], [29.9, 13.5], [30.6, 11.8], [30.0, 10.0], [28.2, 8.9], [25.0, 8.7]];
const TRAIL = curve(TRAIL_POINTS);
/** 개울: 동쪽에서 흘러와 남쪽으로 꺾여 나간다. */
const STREAM = curve([[63, 26.6], [55, 27.9], [49.5, 28.3], [45.6, 30.0], [43.0, 33.2], [41.4, 37.2], [40.8, 43]]);
/** 언덕 비탈의 밑자락. 이 선의 북쪽으로 땅이 올라간다. */
const TOE = curve([[-3, 20.2], [8, 19.6], [16, 19.9], [24, 20.7], [32, 20.9], [40, 19.6], [50, 19.2], [63, 19.8]]);
/**
 * 단. 언덕은 완만한 비탈에 단이 쌓여 높아지고, 단의 앞면이 암벽이다. 선은 맵을 가로지르고 북쪽이 높다.
 * step은 단의 높이이자 벽의 높이. gaps는 단이 끊기는 오르막: [선 위의 x, 반폭].
 * 오르막에서는 벽의 윗선이 내려와 벽이 없어지고, 선의 앞 front부터 뒤 back까지 풀 비탈이 두 단을 잇는다.
 */
const TIERS: { line: Pt[]; step: number; gaps: [number, number][]; front: number; back: number }[] = [
  {
    line: curve([[-3, 17.9], [7.2, 17.7], [11, 16.9], [15, 17.3], [18.4, 16.9], [21.3, 17.5], [24.2, 18.0], [27.4, 18.4], [31, 17.6], [35, 18.0], [39.6, 17.0], [41.8, 16.7], [44, 16.7], [47, 17.4], [51.6, 16.7], [63, 17.2]]),
    step: 1.85, gaps: [[21.2, 1.7], [41.8, 1.4]], front: 1.5, back: 5.4,
  },
  {
    line: curve([[-3, 12.6], [10.8, 12.3], [15, 11.4], [19.5, 11.9], [24.2, 11.3], [27.0, 11.6], [30.1, 11.9], [33.2, 11.4], [36.4, 12.0], [40, 11.4], [45, 12.2], [49.2, 11.5], [63, 11.9]]),
    step: 1.55, gaps: [[30.1, 1.6]], front: 1.6, back: 4.5,
  },
  // 맨 뒤의 벽. 맵을 가로질러 막는다.
  { line: curve([[-3, 6.6], [8, 6.0], [18, 6.9], [28, 6.2], [38, 7.0], [48, 6.1], [63, 6.6]]), step: 3.2, gaps: [], front: 1, back: 1 },
];
const BACK_K = TIERS.length - 1;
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
  /** 북쪽 언덕의 바탕: 밑자락에서 멀어질수록 완만하게 높아진다. 높이의 대부분은 단이 쌓여서 생긴다. */
  const hill = (x: number, z: number) => {
    const n = nearest(TOE, x, z), d = n.d * n.side;
    return 1.7 * smooth(-1, 19, d) * (1 + 0.16 * fbm(x * 0.07, z * 0.05, 17)) + 0.12 * smooth(0, 3, d) * noise2(x * 0.3, z * 0.3, 18);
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

  const cliffs: Cliff[] = TIERS.map(({ line, step, gaps, front, back }, k) => {
    const tall = (x: number, z: number) => step * (1 + 0.14 * noise2(x * 0.22, z * 0.22, 30 + k));
    const at = gaps.map(([gx, half]) => ({ along: nearest(line, gx, line.reduce((b, p) => (Math.abs(p[0] - gx) < Math.abs(b[0] - gx) ? p : b))[1]).along, half }));
    /** 오르막인 정도 (0: 벽, 1: 오르막 한가운데). 벽에서 뒤로 물러날수록 넓게 번져서, 오르막의 옆구리가 완만한 풀 비탈이 된다. */
    const open = (along: number, f: number) => at.reduce((q, g) => Math.max(q, 1 - smooth(g.half, g.half + 1.7 + 0.5 * Math.max(0, f), Math.abs(along - g.along))), 0);
    /** 오르막의 비탈: 선의 앞에서 뒤로 가며 아랫단에서 윗단까지 오른다. */
    const ramp = (f: number) => {
      const t = Math.max(0, Math.min(1, (f + front) / (front + back)));
      return 0.5 * (t + t * t * (3 - 2 * t));
    };
    const part = (x: number, z: number) => {
      const n = signedDist(line, x, z), q = open(n.along, n.f);
      return { q, r: ramp(n.f), s: tall(x, z) };
    };
    return {
      // 선을 조금 울퉁불퉁하게 흔들어서, 매끈한 호가 아니라 들쭉날쭉한 바위 턱이 되게 한다
      f: F((x, z) => signedDist(line, x, z).f + 0.3 * noise2(x * 0.55, z * 0.55, 60 + k) + 0.13 * noise2(x * 1.25, z * 1.25, 70 + k)),
      rise: F((x, z) => {
        const p = part(x, z);
        return p.s * (1 - p.q);
      }),
      bench: F((x, z) => {
        const p = part(x, z);
        return p.s * (1 - p.q + p.q * p.r);
      }),
    };
  });

  // ---- 오솔길 고르기: 길이 지나는 자리는 잔 굴곡만 눌러 준다. 오르내림은 지형을 그대로 따른다.
  const unpaved = { base: rough, cliffs } as GameMap;
  const grade: number[] = [], run: number[] = [];
  TRAIL.forEach((p, i) => {
    run.push(i ? run[i - 1] + Math.hypot(p[0] - TRAIL[i - 1][0], p[1] - TRAIL[i - 1][1]) : 0);
    grade.push(heightAt(unpaved, p[0], p[1]));
  });
  for (let pass = 0; pass < 30; pass++) for (let i = 1; i + 1 < grade.length; i++) grade[i] += 0.5 * ((grade[i - 1] + grade[i + 1]) / 2 - grade[i]);
  const gradeAt = (along: number) => {
    let i = 1;
    while (i < run.length - 1 && run[i] < along) i++;
    const t = Math.max(0, Math.min(1, (along - run[i - 1]) / (run[i] - run[i - 1] || 1)));
    return grade[i - 1] + (grade[i] - grade[i - 1]) * t;
  };
  const base = F((x, z) => {
    const n = nearest(TRAIL, x, z);
    let w = 0.7 * (1 - smooth(0.35, 1.5, n.d));
    if (w <= 0) return rough.at(x, z);
    // 벽 바로 앞뒤는 건드리지 않는다. 벽의 높이는 암벽이 정한다.
    for (const c of cliffs) if (c.rise.at(x, z) > 0.05) w *= smooth(0.3, 1.4, Math.abs(c.f.at(x, z)));
    return rough.at(x, z) + w * (gradeAt(n.along) - heightAt(unpaved, x, z));
  });

  /** 걸어 다닐 수 있는 범위. 그 바깥은 빽빽한 숲이고, 북쪽은 맨 뒤의 암벽이 막는다. */
  const bounds = F((x, z) => Math.min(x - 8.6, 51.4 - x, 36.2 - z, z - 5) + 1.1 * noise2(x * 0.25, z * 0.25, 11));

  // ---- 바닥 그림을 정하는 값
  const road = F((x, z) => dist(ROAD, x, z));
  const path = F((x, z) => {
    const t = nearest(TRAIL, x, z);
    // 오솔길은 폭이 들쭉날쭉하고, 큰길과 만나는 어귀에서 넓게 벌어진다. 큰길도 가장자리가 반듯하지 않다.
    const trail = 0.52 + 0.13 * noise2(t.along * 0.6, 0, 81) + 0.55 * (1 - smooth(0, 2.4, t.along)) - t.d;
    return Math.max(1.22 + 0.22 * noise2(x * 0.3, z * 0.3, 82) - dist(ROAD, x, z), trail, 1.15 - Math.hypot(x - CAMP.x, (z - CAMP.z) * 1.25));
  });
  const forest = F((x, z) => {
    const n = nearest(TOE, x, z), up = smooth(5, 13, n.d * n.side) * 0.6;
    const edge = 1 - (bounds.at(x, z) + 1.4) / 3, back = smooth(-1, 1, cliffs[BACK_K].f.at(x, z));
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
    if (x > 0.5 && z > 0.5 && x < W - 0.5 && z < H - 0.5) props.push({ kind, x, z, variant, flip, solid: solid ? solidFor(kind, variant, x, z, flip) : undefined });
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
      const y = heightAt(map, x, z), f = forest.at(x, z);
      const density = f > 0.55 ? 0.95 : f > 0.3 ? 0.55 : y > 2.4 ? 0.3 : y > 1 ? 0.2 : 0.13;
      if (rand(gx, gz, 3) > density) continue;
      const pine = rand(gx, gz, 4) < (y > 4 ? 0.85 : y > 2 ? 0.5 : 0.2);
      const kind = pine ? "pine" : rand(gx, gz, 5) < 0.3 ? "autumn" : "broadleaf";
      put(kind, x, z, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5, inBounds(map, x, z));
    }

  // 암벽 밑에 굴러떨어진 바위. 벽의 밑동에 바짝 붙는다.
  cliffs.forEach((c, k) => {
    walk(TIERS[k].line, 1.1, (x, z, nx, nz, i) => {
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
    const { line, gaps } = TIERS[k];
    if (!gaps.length) return;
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
        if (groundAt(map, fx, fz) !== g || cliffGap(fx, fz) < 0.25 || path.at(fx, fz) > -0.15 || waterDepth(map, fx, fz) > -0.18) continue;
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

  /** 마차 모델의 한가운데. */
  const WX = WAGON.x + 0.4, WZ = wz - 0.64;
  const ambient: FxSpot[] = [
    // 마차의 짐칸 안 여러 자리에서 불이 타오른다. 깊이가 서로 달라서 마차의 벽과 포장이 불을 앞뒤로 가른다.
    // 자리는 마차 모델(src/art/model/props.ts)의 짐칸에 맞춘 값이다: 앞(동쪽)으로 기울었으므로 앞쪽 불이 더 낮다.
    { fx: "alles/wreck-fire-main", x: WX + 0.4, z: WZ, lift: 0.64, glow: 1.1 },
    { fx: "alles/wreck-fire-mid", x: WX - 0.42, z: WZ - 0.14, lift: 0.78 },
    { fx: "alles/wreck-fire-mid", x: WX + 0.05, z: WZ + 0.22, lift: 0.7 },
    { fx: "alles/wreck-fire-small", x: WX + 1.1, z: WZ + 0.05, lift: 0.52 },
    { fx: "fire/campfire", x: CAMP.x, z: CAMP.z, glow: 0.7 },
  ];
  map.ambient = ambient;
  // 세워 둘 자리의 높이를 한 번 읽어 맵이 온전한지 확인한다
  if (!Number.isFinite(heightAt(map, map.spawn.x, map.spawn.z))) throw new Error("맵의 높이를 구할 수 없다");
  return map;
}
