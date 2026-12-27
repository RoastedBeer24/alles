// 트라이보어 길의 습격 현장. 1막의 첫 장면.
// 숲길 한가운데 불탄 마차가 서 있고, 북쪽은 계단식 언덕, 남동쪽은 개울이다.
// 손으로 찍은 타일 대신 규칙으로 만든다. 같은 코드에서는 언제나 같은 맵이 나온다.

import { noise2, rand } from "pixelfx";
import { Ground, Ramp, type FxSpot, type GameMap, type PropInst } from "../sim/map";

const W = 60, H = 40;
/** 걸어 다닐 수 있는 범위. 그 바깥은 빽빽한 숲이다. */
const PLAY = { x0: 9, x1: 51, z0: 7, z1: 36 };

// ---- 지형을 정하는 선들

/** 길의 중심선: 서쪽에서 동쪽으로 완만하게 굽는다. */
const roadZ = (x: number) => 23.5 + 1.4 * Math.sin(x * 0.16 + 0.8);

/** 첫째 단(높이 1)의 남쪽 끝. 경사로 둘레는 반듯하게 편다. */
function edge1(x: number): number {
  if (x >= 18 && x <= 23) return 17;
  return Math.round(17 + 1.7 * Math.sin(x * 0.21 + 0.5) + 0.9 * Math.sin(x * 0.57 + 2));
}
/** 둘째 단(높이 2)의 남쪽 끝. */
function edge2(x: number): number {
  if (x >= 28 && x <= 33) return 12;
  return Math.round(12 + 1.3 * Math.sin(x * 0.27 + 1.7) + 0.7 * Math.sin(x * 0.71));
}

const STREAM: [number, number][] = [[60, 27], [53, 28.5], [47, 29], [43, 31], [41, 35], [40.5, 41]];
/** 길에서 언덕 위로 올라가는 오솔길. */
const TRAIL: [number, number][] = [[20.5, 23], [20.5, 15.2], [24, 13.9], [31, 13.6], [31, 10], [27.5, 9]];

function distToLine(pts: [number, number][], x: number, z: number): number {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    const d = Math.hypot(x - ax - dx * t, z - az - dz * t);
    if (d < best) best = d;
  }
  return best;
}

const RAMPS: [number, number][] = [[20, 16], [21, 16], [30, 11], [31, 11]];
const WAGON = { x: 27, z: roadZ(27) - 0.15 };
const CAMP = { x: 16.5, z: 29.5 };

function levelOf(tx: number, tz: number): number {
  // 물이 닿는 칸은 모두 낮춘다. 물가의 진흙까지 함께 내려앉아 둑이 물에서 한 걸음 떨어진다.
  if (distToLine(STREAM, tx + 0.5, tz + 0.5) < 1.95) return -0.25;
  if (tz < 3) return 4;
  if (tz < 7) return 3;
  if (tz < edge2(tx)) return 2;
  if (tz < edge1(tx)) return 1;
  return 0;
}

export function createAmbushSite(): GameMap {
  const level = new Float32Array(W * H), ramp = new Uint8Array(W * H), solid = new Uint8Array(W * H);
  for (let tz = 0; tz < H; tz++)
    for (let tx = 0; tx < W; tx++) {
      const i = tz * W + tx;
      level[i] = levelOf(tx, tz);
      if (tx < PLAY.x0 || tx >= PLAY.x1 || tz < PLAY.z0 || tz >= PLAY.z1) solid[i] = 1;
    }
  for (const [tx, tz] of RAMPS) {
    const i = tz * W + tx;
    level[i] = level[i + W]; // 남쪽 칸의 높이에서 시작해 북쪽으로 한 단 오른다
    ramp[i] = Ramp.North;
  }
  const lv = (tx: number, tz: number) => (tx < 0 || tz < 0 || tx >= W || tz >= H ? 0 : level[tz * W + tx]);
  const isRamp = (tx: number, tz: number) => tx >= 0 && tz >= 0 && tx < W && tz < H && ramp[tz * W + tx] !== 0;

  const streamD = (x: number, z: number) => distToLine(STREAM, x, z);
  const roadOffset = (x: number, z: number) => z - roadZ(x);
  /** 숲의 빽빽함 (0..1). 가장자리로 갈수록 짙다. */
  const forest = (x: number, z: number) => {
    const edge = Math.min(x - PLAY.x0, PLAY.x1 - x, z - PLAY.z0, PLAY.z1 - z);
    return Math.max(0, Math.min(1, 1 - (edge + 1.5 + noise2(x * 0.3, z * 0.3, 11) * 1.6) / 3));
  };

  const groundAt = (x: number, z: number): Ground => {
    const sd = streamD(x, z);
    if (sd < 1.12) return Ground.Water;
    if (sd < 1.55) return Ground.Mud;
    const ro = Math.abs(roadOffset(x, z)), wob = noise2(x * 0.9, z * 0.9, 3) * 0.28;
    if (ro < 1.4 + wob) return Ground.Dirt;
    if (ro < 1.75 + wob) return noise2(x * 2.1, z * 2.1, 5) > 0 ? Ground.Mud : Ground.Grass;
    if (distToLine(TRAIL, x, z) < 0.5 + wob * 0.8) return Ground.Dirt;
    if (Math.hypot(x - CAMP.x, z - CAMP.z) < 1.1 + wob) return Ground.Dirt;
    const tx = Math.floor(x), tz = Math.floor(z);
    // 절벽 끝과 밑동에는 바위가 드러난다
    const here = lv(tx, tz), drop = here - lv(tx, tz + 1), rise = lv(tx, tz - 1) - here;
    if (drop >= 0.9 && z - tz > 0.62 + wob * 0.4) return Ground.Rock;
    if (rise >= 0.9 && z - tz < 0.3 + wob * 0.5 && !isRamp(tx, tz - 1)) return Ground.Rock;
    if (noise2(x * 0.42, z * 0.42, 21) > 0.78) return Ground.Rock;
    if (forest(x, z) > 0.35 || here >= 3) return Ground.Forest;
    return Ground.Grass;
  };

  // ---- 소품
  const props: PropInst[] = [];
  const put = (kind: string, x: number, z: number, r = 0, variant = 0, flip = false) => props.push({ kind, x, z, r, variant, flip });
  const clearOf = (x: number, z: number) =>
    Math.min(
      Math.abs(roadOffset(x, z)) - 2.4,
      streamD(x, z) - 2.2,
      distToLine(TRAIL, x, z) - 1.5,
      Math.hypot(x - CAMP.x, z - CAMP.z) - 2.6,
      // 마차 둘레는 비워 둔다. 앞쪽(남쪽)의 나무는 마차를 가리므로 더 넓게 비운다.
      Math.hypot(x - WAGON.x, (z - WAGON.z) * (z > WAGON.z ? 0.55 : 1)) - 5,
    );

  // 나무: 흩뜨린 격자. 가장자리는 빽빽하고 안쪽은 성기다.
  const CELL = 1.55;
  for (let gz = 0; gz * CELL < H; gz++)
    for (let gx = 0; gx * CELL < W; gx++) {
      const x = (gx + 0.15 + rand(gx, gz, 1) * 0.7) * CELL, z = (gz + 0.15 + rand(gx, gz, 2) * 0.7) * CELL;
      const tx = Math.floor(x), tz = Math.floor(z);
      if (tx < 0 || tz < 1 || tx >= W || tz >= H) continue;
      const l = lv(tx, tz);
      if (l < 0 || isRamp(tx, tz) || isRamp(tx, tz + 1) || isRamp(tx, tz - 1)) continue;
      // 절벽 끝에 걸친 나무는 어색하다
      if (lv(tx, tz + 1) !== l && z - tz > 0.55) continue;
      const f = forest(x, z), open = clearOf(x, z);
      if (open < 0) continue;
      const density = f > 0.3 ? 0.95 : l >= 3 ? 0.95 : l === 2 ? 0.34 : l === 1 ? 0.2 : 0.13;
      if (rand(gx, gz, 3) > density) continue;
      const pine = l >= 2 || rand(gx, gz, 4) < 0.22;
      const kind = pine ? "pine" : rand(gx, gz, 5) < 0.3 ? "autumn" : "broadleaf";
      put(kind, x, z, solid[tz * W + tx] ? 0 : 0.32, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5);
    }

  // 바위, 덤불, 풀포기
  for (let tz = 1; tz < H - 1; tz++)
    for (let tx = 1; tx < W - 1; tx++) {
      const l = lv(tx, tz);
      if (isRamp(tx, tz)) continue;
      const x = tx + 0.2 + rand(tx, tz, 31) * 0.6, z = tz + 0.25 + rand(tx, tz, 32) * 0.5;
      const g = groundAt(x, z), sd = streamD(x, z);
      const footOfCliff = lv(tx, tz - 1) - l >= 0.9 && !isRamp(tx, tz - 1);
      if (l >= 0 && footOfCliff && rand(tx, tz, 33) < 0.3) put("rock", tx + 0.5, tz + 0.42, 0.34, Math.floor(rand(tx, tz, 34) * 3), rand(tx, tz, 35) < 0.5);
      else if (sd > 1.2 && sd < 2.1 && rand(tx, tz, 36) < 0.3) put("rock", x, z, 0.26, 3 + Math.floor(rand(tx, tz, 34) * 2), rand(tx, tz, 35) < 0.5);
      else if (l < 0 && rand(tx, tz, 37) < 0.16) put("rock", x, z, 0, 4, rand(tx, tz, 35) < 0.5);
      if (g !== Ground.Grass && g !== Ground.Forest) continue;
      if (clearOf(x, z) > 0.2 && rand(tx, tz, 38) < 0.07) put("bush", x, z, 0.3, Math.floor(rand(tx, tz, 39) * 3), rand(tx, tz, 40) < 0.5);
      // 풀포기는 한 칸에 최대 둘
      for (let k = 0; k < 2; k++) {
        if (rand(tx, tz, 41 + k) > (g === Ground.Forest ? 0.3 : 0.5)) continue;
        const fx = tx + 0.08 + rand(tx, tz, 43 + k) * 0.84, fz = tz + 0.08 + rand(tx, tz, 45 + k) * 0.84;
        if (groundAt(fx, fz) !== g) continue;
        const v = rand(tx, tz, 47 + k);
        put("tuft", fx, fz, 0, v < 0.62 ? Math.floor(v * 6.4) : v < 0.88 ? 4 + Math.floor(v * 97) % 2 : 6 + Math.floor(v * 97) % 2, rand(tx, tz, 49 + k) < 0.5);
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

  return {
    name: "트라이보어 길 · 습격 현장",
    w: W,
    h: H,
    level,
    ramp,
    solid,
    props,
    spawn: { x: 22.3, z: roadZ(22.3) + 1.1 },
    ambient,
    groundAt,
    roadOffset,
    scorch: [{ x: WAGON.x + 0.4, z: wz + 0.1, r: 3.0 }, { x: CAMP.x, z: CAMP.z, r: 0.8 }],
    view: { x0: 18, x1: 42, z0: 15, z1: 33 },
  };
}
