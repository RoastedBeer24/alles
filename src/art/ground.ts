// 지형 텍스처. 맵 전체의 바닥을 한 장(길이 1당 32픽셀)으로 그리고, 절벽 벽면은 이어 붙는 띠로 그린다.
// 바닥의 종류는 칸이 아니라 맵의 연속인 값(길의 범위, 물의 깊이, 절벽까지의 거리)에서 픽셀마다 정한다.
// 경계에서는 두 재질이 얼룩과 점으로 섞이며 넘어가서, 어디에도 반듯한 이음매가 없다.
// 픽셀 수가 많아서 화가를 거치지 않고 바이트에 직접 쓴다.

import { at, fbm, noise2, rand, tileNoise } from "pixelfx";
import { STEP, type Field } from "../sim/field";
import { SLOPE_REACH, type GameMap } from "../sim/map";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

export const TILE = 32;

/**
 * 알파는 색이 아니라 물의 깊이를 적는 데 쓴다. 255는 땅이고, 250(물가)에서 50(깊은 곳)까지가 물이다.
 * 수면 셰이더가 이걸 읽어 물을 덮고 물가에 거품을 그린다.
 */
export const DEEP = 0.3;
const set = (pix: Pix, i: number, c: number, a = 255) => {
  pix.data[i] = c & 255;
  pix.data[i + 1] = (c >>> 8) & 255;
  pix.data[i + 2] = (c >>> 16) & 255;
  pix.data[i + 3] = a;
};
const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const enum M {
  Grass,
  Litter,
  Dirt,
  Mud,
  Rock,
  Moss,
  Pebble,
  Wood,
  Char,
  Bed,
}
const RAMPS = [C.grass, C.autumn, C.dirt, C.mud, C.rock, C.moss, C.rock, C.wood, C.char, C.water];
const green = (m: number) => m === M.Grass || m === M.Litter;

export function paintGround(map: GameMap): Pix {
  const W = map.w * TILE, H = map.h * TILE, pix = makePix(W, H);
  const mat = new Uint8Array(W * H), tone = new Float32Array(W * H), depth = new Float32Array(W * H);

  // 넓게 퍼지는 얼룩은 4픽셀 간격으로만 구해 두고 그 사이는 이어서 쓴다 (전부 구하면 느리다).
  const bw = (W >> 2) + 2, bh = (H >> 2) + 2;
  const lattice = (fn: (x: number, z: number) => number) => {
    const f = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) f[by * bw + bx] = fn((bx * 4) / TILE, (by * 4) / TILE);
    return f;
  };
  const sample = (f: Float32Array, px: number, py: number) => {
    const bx = px >> 2, by = py >> 2, u = (px & 3) / 4, v = (py & 3) / 4, i = by * bw + bx;
    const a = f[i] + (f[i + 1] - f[i]) * u, b = f[i + bw] + (f[i + bw + 1] - f[i + bw]) * u;
    return a + (b - a) * v;
  };
  const patch = lattice((x, z) => fbm(x * 0.33, z * 0.33, 7) + noise2(x * 1.9, z * 1.9, 8) * 0.22); // 풀과 바위의 밝고 어두운 얼룩
  const patch2 = lattice((x, z) => fbm(x * 0.5, z * 0.9, 13)); // 흙의 얼룩
  const wobble = lattice((x, z) => noise2(x * 0.9, z * 0.9, 3)); // 경계선의 굽이
  const clump = lattice((x, z) => noise2(x * 2.6, z * 2.6, 5) * 0.5 + 0.5); // 섞이는 자리의 덩어리 (0..1)
  const crack = lattice((x, z) => noise2(x * 0.7, z * 3.1, 77)); // 바위의 결: 가로로 길게 눕는다

  // 맵의 값들은 반 칸(16픽셀) 격자에 적혀 있다. 격자 한 칸씩 네 귀퉁이를 읽어 그 안의 픽셀을 채운다.
  const K = map.cliffs.length, fields: Field[] = [map.base, map.paint.path, map.paint.road, map.paint.forest, map.paint.rock];
  for (const c of map.cliffs) fields.push(c.f, c.rise, c.soft);
  const NF = fields.length, corner = new Float32Array(NF * 4), val = new Float32Array(NF);
  const CELL = TILE * STEP, cols = fields[0].cols, rows = fields[0].rows;
  const WL = map.waterLevel ?? -99;

  for (let cj = 0; cj < rows - 1; cj++)
    for (let ci = 0; ci < cols - 1; ci++) {
      for (let n = 0; n < NF; n++) {
        const d = fields[n].data, k = cj * cols + ci;
        corner[n * 4] = d[k];
        corner[n * 4 + 1] = d[k + 1];
        corner[n * 4 + 2] = d[k + cols];
        corner[n * 4 + 3] = d[k + cols + 1];
      }
      for (let v = 0; v < CELL; v++)
        for (let u = 0; u < CELL; u++) {
          const px = ci * CELL + u, py = cj * CELL + v, fu = (u + 0.5) / CELL, fv = (v + 0.5) / CELL, i = py * W + px;
          for (let n = 0; n < NF; n++) {
            const a = corner[n * 4] + (corner[n * 4 + 1] - corner[n * 4]) * fu, b = corner[n * 4 + 2] + (corner[n * 4 + 3] - corner[n * 4 + 2]) * fu;
            val[n] = a + (b - a) * fv;
          }
          const x = (px + 0.5) / TILE, z = (py + 0.5) / TILE;
          const speck = rand(px, py, 1), blade = rand(px, py >> 1, 6);
          const pa = sample(patch, px, py), pb = sample(patch2, px, py), wob = sample(wobble, px, py), cm = sample(clump, px, py);
          const wd = WL - val[0], forest = val[3];

          // 절벽: 벽의 위쪽 끝과 밑동까지의 거리, 그리고 비탈
          let top = 9, foot = 9, slope = 0, slopeF = 0;
          for (let k = 0; k < K; k++) {
            const f = val[5 + k * 3], rise = val[6 + k * 3], soft = val[7 + k * 3], wall = rise * (1 - soft);
            if (wall > 0.14) {
              if (f > 0) top = Math.min(top, f);
              else foot = Math.min(foot, -f);
            }
            if (rise > 0 && soft > slope && Math.abs(f) < SLOPE_REACH) {
              slope = soft;
              slopeF = f;
            }
          }

          let m: M = M.Grass, t = 0;
          const p = val[1] + wob * 0.26 + (cm - 0.5) * 0.14; // 길의 안쪽인 정도
          const rocky = Math.max(val[4] + pa * 0.3, foot < 0.5 ? 0.95 - foot * 1.6 + wob * 0.2 : 0);
          depth[i] = wd;
          if (wd > 0) {
            // 물속 바닥. 얕은 곳은 밝고 자갈이 비친다. 물결은 렌더러가 위에 덮는다.
            m = M.Bed;
            t = 0.4 - cl(wd / DEEP) * 0.26 + pb * 0.1;
            if (speck > 0.96 - (wd < 0.1 ? 0.05 : 0)) (m = M.Pebble), (t = 0.26 + rand(px, py, 2) * 0.22);
          } else if (wd > -0.055 + (cm - 0.5) * 0.03) {
            // 젖은 물가
            m = M.Mud;
            t = 0.3 + pb * 0.3 + (speck < 0.06 ? -0.14 : 0);
            if (speck > 0.9) (m = M.Pebble), (t = 0.34 + rand(px, py, 2) * 0.34);
          } else if (wd > -0.17 + wob * 0.05 && cm < 0.62 + (wd + 0.17) * 3) {
            // 물가의 자갈밭. 풀이 덩어리째 끼어든다.
            m = M.Dirt;
            t = 0.5 + pb * 0.3 + (speck < 0.05 ? -0.16 : 0);
            if (speck > 0.84) (m = M.Pebble), (t = 0.4 + rand(px, py, 2) * 0.4);
          } else if (p > 0.2 || (p > -0.32 && cm < (p + 0.32) / 0.52 - 0.06)) {
            // 흙길. 가장자리에서는 덩어리째 풀과 섞인다.
            m = M.Dirt;
            t = 0.46 + pb * 0.32 + (p < 0.2 ? -0.07 : 0);
            // 바퀴 자국 두 줄
            if (val[2] < 1.2 && Math.abs(val[2] - 0.6) < 0.06 + sample(crack, px, py) * 0.035) t -= 0.2;
            if (speck < 0.03) t -= 0.16;
            if (speck > 0.988) (m = M.Pebble), (t = 0.5 + rand(px, py, 2) * 0.35);
            else if (speck > 0.976 && rand(px - 1, py, 1) > 0.5) t += 0.22;
            // 비탈길에는 통나무를 가로질러 박아 디딤을 만들었다. 등고선을 따라 휜다.
            if (slope > 0.5 && p > 0.05) {
              const s = (slopeF + SLOPE_REACH) / 0.62, fr = s - Math.floor(s);
              if (fr > 0.89) (m = M.Wood), (t = 0.74 + (rand(px >> 2, Math.floor(s), 7) - 0.5) * 0.2 - (fr > 0.95 ? 0 : 0.3));
              else if (fr > 0.81) t -= 0.3; // 통나무 밑의 그늘
              else t += (fr - 0.4) * 0.14; // 디딤마다 위쪽이 밝다
            }
          } else if (rocky > 0.62 || (rocky > 0.42 && cm < (rocky - 0.42) / 0.2)) {
            // 드러난 암반: 가로로 누운 결을 따라 층이 지고, 틈마다 이끼와 풀이 낀다
            m = M.Rock;
            const cr = sample(crack, px, py), layer = Math.floor((cr + 1) * 3.5);
            t = 0.4 + pa * 0.2 + ((layer * 37) % 5) * 0.035 + (blade < 0.05 ? -0.1 : blade > 0.95 ? 0.1 : 0);
            const edge = (cr + 1) * 3.5 - layer; // 층의 경계
            if (edge < 0.07) t -= 0.26;
            else if (edge < 0.16) t += 0.12;
            if (speck > 0.93 - (edge < 0.12 ? 0.3 : 0) && pa > -0.2) (m = M.Moss), (t = 0.4 + rand(px, py, 2) * 0.4);
            else if (cm > 0.8 && rocky < 0.9) (m = M.Grass), (t = 0.36 + pa * 0.3); // 바위 사이로 올라온 풀
            else if (foot < 0.5 && speck < 0.12) (m = M.Dirt), (t = 0.3 + rand(px, py, 2) * 0.2); // 절벽 밑은 흙과 돌이 섞인다
          } else {
            // 풀. 숲으로 갈수록 어둡고, 길 가까이는 밟혀서 누렇다.
            m = M.Grass;
            t = 0.42 - forest * 0.22 + pa * 0.3 - (p > -0.7 ? (p + 0.7) * 0.12 : 0);
            // 풀잎: 세로로 두 픽셀짜리 밝은 줄과 어두운 줄
            if (blade < 0.035) t += 0.16;
            else if (blade < 0.07) t -= 0.14;
            if (top < 0.1) t += 0.14; // 절벽 끝의 풀은 볕을 받는다
            if (speck > 0.995 - forest * 0.012) (m = M.Litter), (t = 0.3 + rand(px, py, 2) * 0.4); // 낙엽
            else if (p > -0.5 && speck < 0.012) (m = M.Dirt), (t = 0.4); // 길가에 드러난 흙
          }
          // 절벽 밑동의 그늘
          if (foot < 0.42 && m !== M.Bed) t -= (1 - foot / 0.42) * 0.3;
          tone[i] = t;
          mat[i] = m;
        }
    }

  // 그을린 자리
  for (const s of map.paint.scorch) {
    const x0 = Math.max(0, Math.floor((s.x - s.r - 1) * TILE)), x1 = Math.min(W - 1, Math.ceil((s.x + s.r + 1) * TILE));
    const y0 = Math.max(0, Math.floor((s.z - s.r * 0.62 - 1) * TILE)), y1 = Math.min(H - 1, Math.ceil((s.z + s.r * 0.62 + 1) * TILE));
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const x = px / TILE, z = py / TILE, i = py * W + px;
        // 비스듬히 내려다보므로 세로로 눌린 타원
        const d = Math.hypot(x - s.x, (z - s.z) / 0.62) / s.r + noise2(x * 1.7, z * 1.7, 41) * 0.22;
        if (d > 1) continue;
        const k = cl((1 - d) / 0.55);
        if (k > 0.75 || rand(px, py, 3) < k * 0.8) (mat[i] = M.Char), (tone[i] = 0.25 + rand(px, py, 4) * 0.5 + (1 - k) * 0.25);
        else tone[i] -= 0.16;
      }
  }

  // 재질이 만나는 자리: 풀은 흙 위로 도톰하게 올라와 있어서, 아래쪽 끝이 그늘지고 위쪽 끝은 밝다
  const G = (px: number, py: number) => green(mat[Math.min(H - 1, Math.max(0, py)) * W + Math.min(W - 1, Math.max(0, px))]);
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const i = py * W + px, m = mat[i];
      let t = tone[i];
      if (green(m)) {
        if (!G(px, py + 1)) t -= 0.22;
        else if (!G(px, py + 2) && rand(px, py, 1) > 0.5) t -= 0.14;
        if (!G(px, py - 1)) t += 0.14;
      } else if (m !== M.Bed && m !== M.Char && m !== M.Wood) {
        if (G(px, py - 1) || G(px, py - 2)) t -= 0.18; // 풀이 드리운 그늘
        else if (m === M.Rock && G(px, py + 1)) t += 0.1;
      }
      const wd = depth[i];
      set(pix, i * 4, at(RAMPS[m], cl(t)), wd > 0 ? 250 - Math.round(cl(wd / DEEP) * 200) : 255);
    }
  return pix;
}

const CLIFF_W = 128;
/**
 * 절벽 벽면: 128 x 64. 가로로 이어 붙는다. 위 32픽셀은 풀이 늘어진 맨 윗단, 아래 32픽셀은 그 밑의 암벽이다.
 */
export function paintCliff(): Pix {
  const W = CLIFF_W, H = 64, pix = makePix(W, H);
  const BAND = [6, 9, 7, 10, 6, 11, 7, 8]; // 지층의 두께, 합 64
  const starts: number[] = [];
  BAND.reduce((y, h) => (starts.push(y), y + h), 0);
  // 지층마다 세로 금의 위치를 불규칙하게 정한다
  const cracks = BAND.map((_, b) => {
    const xs: number[] = [];
    for (let x = Math.floor(rand(b, 52) * 20); x < W - 6; x += 9 + Math.floor(rand(b, xs.length, 53) * 30)) xs.push(x);
    return xs;
  });
  const TAU = Math.PI * 2;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // 지층의 경계가 물결친다 (가로로 이어 붙도록 주기를 맞춘다)
      const wave = Math.sin((x / W) * TAU * 2 + y * 0.21) * 1.3 + Math.sin((x / W) * TAU * 5 + 1.7) * 0.8;
      const yy = Math.min(H - 1, Math.max(0, Math.round(y + wave)));
      let band = 0;
      while (band < 7 && yy >= starts[band + 1]) band++;
      const v = yy - starts[band], bh = BAND[band], xs = cracks[band];
      let block = 0;
      while (block < xs.length - 1 && x >= xs[block + 1]) block++;
      if (x < xs[0]) block = xs.length - 1; // 왼쪽 끝은 오른쪽 끝 덩어리와 이어진다
      const du = (x - xs[block] + W) % W;
      let t = 0.34 + rand(band, block, 54) * 0.22 - (y / H) * 0.1 + tileNoise(x / 8, y / 8, 16, 0, 55) * 0.14;
      if (v === 0) t += 0.2; // 지층의 윗모서리
      else if (v === bh - 1) t -= 0.26; // 아랫모서리의 그늘
      if (du === 0 && rand(band, block, 56) < 0.8) t -= 0.24; // 세로 금
      else if (du === 1) t += 0.08;
      if (rand(x, y, 57) < 0.045) t -= 0.13;
      let c = at(C.rock, cl(t));
      // 이끼
      if (tileNoise(x / 10.667, y / 7, 12, 0, 58) > 0.4 && v < 3) c = at(C.moss, 0.3 + rand(x, y, 59) * 0.5);
      // 맨 위로 늘어진 풀
      const hang = 4 + Math.floor(rand(x, 60) * 3) + (rand(x >> 1, 61) < 0.3 ? 2 : 0);
      if (y < hang) c = at(C.grass, cl(0.62 - (y / hang) * 0.4 + (rand(x, y, 62) - 0.5) * 0.16));
      else if (y === hang) c = at(C.rock, 0.12); // 풀 밑의 그늘
      set(pix, (y * W + x) * 4, c);
    }
  return pix;
}
