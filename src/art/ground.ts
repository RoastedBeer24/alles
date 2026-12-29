// 지형 텍스처. 바닥을 조각마다 한 장(길이 1당 32픽셀)으로 그리고, 절벽 벽면은 이어 붙는 띠로 그린다.
// 어느 픽셀이든 맵 위의 자리만 보고 색을 정하므로, 조각을 따로 그려도 이웃한 조각과 이어진다.
// 바닥의 종류는 칸이 아니라 맵의 연속인 값(길의 범위, 물의 깊이, 절벽까지의 거리)에서 픽셀마다 정한다.
// 경계에서는 두 재질이 얼룩과 점으로 섞이며 넘어가서, 어디에도 반듯한 이음매가 없다.
// 픽셀 수가 많아서 화가를 거치지 않고 바이트에 직접 쓴다.

import { at, fbm, noise2, rand, tileNoise } from "pixelfx";
import { type Box, type Field, STEP } from "../sim/field";
import { heightAt, touches, type Cliff, type GameMap } from "../sim/map";
import { BATTER } from "../sim/world";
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
const cl2 = (v: number, m: number) => (v < -m ? -m : v > m ? m : v);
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
  Red,
  Ash,
  Straw,
  Heath,
  Peat,
}
const RAMPS = [C.grass, C.autumn, C.dirt, C.mud, C.rock, C.moss, C.rock, C.wood, C.char, C.bed, C.rug, C.ash, C.straw, C.heath, C.peat];
const green = (m: number) => m === M.Grass || m === M.Litter;

/** 바닥을 그리는 데 드는 값만 추린 맵. 다른 스레드로 보낼 수 있다. */
export type Soil = Pick<GameMap, "w" | "h" | "base" | "cliffs" | "waterLevel" | "surge" | "paint" | "cave"> & {
  /** 물에 잠긴 돌. 둘레를 얕은 것으로 적는다. */
  stones: { x: number; z: number; r: number }[];
};

/** box에서 pad 안에 닿는 암벽들. */
export const nearCliffs = (cliffs: Cliff[], b: Box, pad: number) => cliffs.filter(({ box: c }) => c.x0 < b.x1 + pad && c.x1 > b.x0 - pad && c.z0 < b.z1 + pad && c.z1 > b.z0 - pad);

/** box 안의 바닥을 그린다. 모서리는 반 칸 단위여야 한다. */
export function paintGround(map: Soil, box: Box): Pix {
  const X0 = Math.round(box.x0 * TILE), Y0 = Math.round(box.z0 * TILE), W = Math.round(box.x1 * TILE) - X0, H = Math.round(box.z1 * TILE) - Y0, pix = makePix(W, H);
  const mat = new Uint8Array(W * H), tone = new Float32Array(W * H), depth = new Float32Array(W * H);

  // 넓게 퍼지는 얼룩은 4픽셀 간격으로만 구해 두고 그 사이는 이어서 쓴다 (전부 구하면 느리다).
  const bw = (W >> 2) + 2, bh = (H >> 2) + 2;
  const lattice = (fn: (x: number, z: number) => number) => {
    const f = new Float32Array(bw * bh);
    for (let by = 0; by < bh; by++) for (let bx = 0; bx < bw; bx++) f[by * bw + bx] = fn((X0 + bx * 4) / TILE, (Y0 + by * 4) / TILE);
    return f;
  };
  const sample = (f: Float32Array, u0: number, v0: number) => {
    const bx = u0 >> 2, by = v0 >> 2, u = (u0 & 3) / 4, v = (v0 & 3) / 4, i = by * bw + bx;
    const a = f[i] + (f[i + 1] - f[i]) * u, b = f[i + bw] + (f[i + bw + 1] - f[i + bw]) * u;
    return a + (b - a) * v;
  };
  const patch = lattice((x, z) => fbm(x * 0.33, z * 0.33, 7) + noise2(x * 1.9, z * 1.9, 8) * 0.22); // 풀과 바위의 밝고 어두운 얼룩
  const patch2 = lattice((x, z) => fbm(x * 0.5, z * 0.9, 13)); // 흙의 얼룩
  const wobble = lattice((x, z) => noise2(x * 0.9, z * 0.9, 3)); // 경계선의 굽이
  const clump = lattice((x, z) => noise2(x * 2.6, z * 2.6, 5) * 0.5 + 0.5); // 섞이는 자리의 덩어리 (0..1)
  const crack = lattice((x, z) => noise2(x * 0.7, z * 3.1, 77)); // 바위의 결: 가로로 길게 눕는다

  // 맵의 값들은 반 칸(16픽셀) 격자에 적혀 있다. 격자 한 칸씩 네 귀퉁이를 읽어 그 안의 픽셀을 채운다.
  const CELL = TILE * STEP, cols = W / CELL + 1, rows = H / CELL + 1;
  const near = nearCliffs(map.cliffs, box, 0.5), K = near.length, land = { ...map, cliffs: near } as unknown as GameMap;
  const grid = (fn: (x: number, z: number) => number) => {
    const d = new Float32Array(cols * rows);
    // 맵 밖은 가장자리의 값을 늘여 쓴다
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) d[j * cols + i] = fn(Math.max(0, Math.min(map.w, box.x0 + i * STEP)), Math.max(0, Math.min(map.h, box.z0 + j * STEP)));
    return d;
  };
  const read = (f: Field) => grid((x, z) => f.at(x, z));
  // 땅의 높이와 기울기. 암벽을 사이에 두고 재면 턱이 기울기로 잡히므로, 그 자리가 속한 쪽의 땅만 따라가며 잰다.
  const side = new Int8Array(K), E = 0.3;
  const sideAt = (x: number, z: number) => near.forEach((c, k) => (side[k] = c.f.at(x, z) > 0 ? 1 : -1));
  const hgt = grid((x, z) => heightAt(land, x, z));
  const gradX = grid((x, z) => (sideAt(x, z), (heightAt(land, x + E, z, side) - heightAt(land, x - E, z, side)) / (2 * E)));
  const gradZ = grid((x, z) => (sideAt(x, z), (heightAt(land, x, z + E, side) - heightAt(land, x, z - E, side)) / (2 * E)));

  const fields = [read(map.base), read(map.paint.path), read(map.paint.road), read(map.paint.forest), read(map.paint.rock), hgt, gradX, gradZ, grid((x, z) => map.paint.ash?.at(x, z) ?? 0)];
  const CF = fields.length;
  // 벽이 닿지 않는 자리는 벽이 없는 것으로 적는다
  for (const c of near) fields.push(read(c.f), grid((x, z) => (touches(c, x, z) ? c.rise.at(x, z) : -1)));
  const moor = map.paint.moor, MF = fields.length;
  if (moor) fields.push(read(moor.dry), read(moor.heath), read(moor.mire), moor.char ? read(moor.char) : grid(() => 0));
  const NF = fields.length, corner = new Float32Array(NF * 4), val = new Float32Array(NF);
  const WL = map.waterLevel ?? -99;
  const rooms = (map.paint.floors ?? []).filter((r) => r.x0 < box.x1 && r.x1 > box.x0 && r.z0 < box.z1 && r.z1 > box.z0);
  /** 깐 바닥의 재질과 밝기. 가장자리와 군데군데는 깨져 나가 흙과 풀이 드러난다. */
  const paved = (px: number, py: number, x: number, z: number, pa: number, cm: number): [M, number] | null => {
    const r = rooms.find((q) => (q.round ? Math.hypot(x - (q.x0 + q.x1) / 2, z - (q.z0 + q.z1) / 2) < (q.x1 - q.x0) / 2 : x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1));
    if (!r) return null;
    const edge = r.round ? (r.x1 - r.x0) / 2 - Math.hypot(x - (r.x0 + r.x1) / 2, z - (r.z0 + r.z1) / 2) : Math.min(x - r.x0, r.x1 - x, z - r.z0, r.z1 - z);
    if (!r.neat && (r.worn ? pa * 0.7 + cm * 0.5 + r.worn > 0.95 + Math.min(1.2, edge) * 0.2 : pa > 0.44 + Math.min(1, edge) * 0.16 && cm > 0.42)) return null;
    const grit = (rand(px, py, 1) - 0.5) * 0.08;
    if (r.floor === "wood") {
      const row = Math.floor(py / 7), off = Math.floor(rand(row, 211) * 60), i = Math.floor((px + off) / 60), fy = py - row * 7, fx = (px + off) - i * 60;
      if (!r.neat && rand(row, i, 212) < 0.05) return [M.Dirt, 0.2 + grit]; // 빠진 널
      return [M.Wood, 0.4 + (rand(row, i, 213) - 0.5) * 0.16 + noise2(px * 0.05, row * 3.7, 214) * 0.07 - (fy === 6 ? 0.2 : 0) - (fx === 0 ? 0.18 : 0) + (fy === 0 ? 0.05 : 0) - ((fx === 3 || fx === 57) && (fy === 1 || fy === 4) ? 0.14 : 0) + grit];
    }
    // 융단: 문에서 왕좌까지 가운데를 지난다
    if (r.floor === "red") {
      const mid = (r.z0 + r.z1) / 2, d = Math.min(Math.abs(z - mid - 0.4) - 1.25, Math.max(Math.abs(x - (r.x0 + r.x1) / 2 - 0.5) - 1.25, z - mid)), worn = pa + cm * 0.3;
      if (d < 0 && worn < 0.5) return d > -0.16 ? [M.Red, 0.92 + grit] : d > -0.24 ? [M.Red, 0.1] : [M.Red, 0.42 + pa * 0.16 + (((px + py) & 3) === 0 ? 0.07 : 0) + grit];
    }
    const big = r.floor === "tile" ? 18 : 26, row = Math.floor(py / big), off = r.floor === "tile" ? 0 : (row & 1) * 13, i = Math.floor((px + off) / big), fx = px + off - i * big, fy = py - row * big, seam = fx === 0 || fy === 0, chip = rand(i, row, 221);
    if (seam) return chip < 0.4 && !r.neat ? [M.Moss, 0.3 + grit] : [M.Rock, 0.16 + grit];
    if (chip < 0.05 && !r.neat) return [M.Dirt, 0.3 + grit];
    const base = r.floor === "tile" ? ((i + row) & 1 ? 0.62 : 0.4) : 0.48;
    return [M.Rock, base + (chip - 0.5) * 0.12 + (fx === 1 || fy === 1 ? 0.07 : 0) - (fx === big - 1 || fy === big - 1 ? 0.07 : 0) - (chip > 0.8 && Math.abs(fx - fy * (chip - 0.4) * 2) < 1 ? 0.2 : 0) + noise2(px * 0.12, py * 0.12, 222) * 0.05 + grit];
  };

  for (let cj = 0; cj < rows - 1; cj++)
    for (let ci = 0; ci < cols - 1; ci++) {
      for (let n = 0; n < NF; n++) {
        const d = fields[n], k = cj * cols + ci;
        corner[n * 4] = d[k];
        corner[n * 4 + 1] = d[k + 1];
        corner[n * 4 + 2] = d[k + cols];
        corner[n * 4 + 3] = d[k + cols + 1];
      }
      for (let v = 0; v < CELL; v++)
        for (let u = 0; u < CELL; u++) {
          const lx = ci * CELL + u, ly = cj * CELL + v, px = X0 + lx, py = Y0 + ly, fu = (u + 0.5) / CELL, fv = (v + 0.5) / CELL, i = ly * W + lx;
          for (let n = 0; n < NF; n++) {
            const a = corner[n * 4] + (corner[n * 4 + 1] - corner[n * 4]) * fu, b = corner[n * 4 + 2] + (corner[n * 4 + 3] - corner[n * 4 + 2]) * fu;
            val[n] = a + (b - a) * fv;
          }
          const speck = rand(px, py, 1), blade = rand(px, py >> 1, 6);
          const pa = sample(patch, lx, ly), pb = sample(patch2, lx, ly), wob = sample(wobble, lx, ly), cm = sample(clump, lx, ly);
          const wd = WL - val[0], forest = val[3];

          // 암벽: 벽 위쪽 끝까지의 거리와, 밑동까지의 거리 (밑동은 벽 높이에 비례해 앞으로 나와 있다)
          let top = 9, foot = 9;
          for (let k = 0; k < K; k++) {
            const f = val[CF + k * 2], rise = val[CF + k * 2 + 1];
            if (rise < 0.14) continue;
            if (f > 0) top = Math.min(top, f);
            else foot = Math.min(foot, -f - BATTER * rise);
          }
          // 비탈: 가파른 정도와, 해를 받는 정도 (해는 남서쪽에 낮게 떠 있다)
          const gx = val[6], gz = val[7], steep = Math.hypot(gx, gz);
          const lit = top < 0.3 || foot < 0.3 ? 0 : cl2((gx * 0.83 - gz * 0.55) * 0.22 + (cm - 0.5) * 0.08, 0.1) + (rand(px, py, 9) - 0.5) * 0.12;

          let m: M = M.Grass, t = 0;
          const p = val[1] + wob * 0.26 + (cm - 0.5) * 0.14; // 길의 안쪽인 정도
          // 바위가 드러나는 자리는 맵이 정한 곳뿐이다. 암벽 밑에 돌바닥을 칠하면 벽과 땅 사이에 파인 띠가 생겨 보이므로, 풀이 벽까지 닿는다.
          const rocky = val[4] > 0.05 ? val[4] + pa * 0.3 : 0;
          depth[i] = wd;
          const laid = rooms.length ? paved(px, py, px / TILE, py / TILE, pa, cm) : null;
          if (laid) [m, t] = laid;
          else if (wd > 0) {
            // 물속 바닥. 얕은 곳은 모래와 자갈이 밝게 비치고, 깊어질수록 푸르게 가라앉는다. 물결은 렌더러가 위에 덮는다.
            m = M.Bed;
            t = 0.86 - cl(wd / (DEEP * 1.3)) * 0.7 + pb * 0.12;
            if (speck > 0.9 - (wd < 0.12 ? 0.12 : 0)) (m = M.Pebble), (t = cl(0.6 - wd * 1.3) * (0.5 + rand(px, py, 2) * 0.5));
            else if (speck < 0.06) t -= 0.14;
          } else if (wd > -0.035 + (cm - 0.5) * 0.04) {
            // 물이 닿는 젖은 자리. 좁은 띠이고, 군데군데 끊긴다.
            m = M.Mud;
            t = 0.62 + pb * 0.3 + (speck < 0.08 ? -0.2 : 0);
            if (speck > 0.8) (m = M.Pebble), (t = 0.26 + rand(px, py, 2) * 0.3);
          } else if (wd > -0.11 + wob * 0.05 && cm < 0.62 + (wd + 0.11) * 5) {
            // 물가의 자갈밭. 풀이 덩어리째 끼어든다.
            m = M.Dirt;
            t = 0.56 + pb * 0.3 + (speck < 0.05 ? -0.16 : 0);
            if (speck > 0.86) (m = M.Pebble), (t = 0.3 + rand(px, py, 2) * 0.36);
          } else if (val[2] > 1.7 ? p > 0.22 || (p > -0.42 && cm < (p + 0.42) / 0.64 - 0.05) : p > 0.2 || (p > -0.36 && cm < (p + 0.36) / 0.56 - 0.06)) {
            // (오솔길은 가운데만 닳았고, 넓은 가장자리에는 풀이 덩어리째 파고든다)
            // 흙길. 가장자리에서는 덩어리째 풀과 섞인다.
            m = M.Dirt;
            t = 0.44 + pb * 0.32 + (p > 0.3 ? Math.min(0.07, (p - 0.3) * 0.2) : 0);
            // 바퀴 자국 두 줄
            if (val[2] < 1.2 && Math.abs(val[2] - 0.6) < 0.06 + sample(crack, lx, ly) * 0.035) t -= 0.2;
            if (speck < 0.03) t -= 0.16;
            if (speck > 0.988) (m = M.Pebble), (t = 0.5 + rand(px, py, 2) * 0.35);
            else if (speck > 0.976 && rand(px - 1, py, 1) > 0.5) t += 0.22;
          } else if (rocky > 0.62 || (rocky > 0.42 && cm < (rocky - 0.42) / 0.2)) {
            // 드러난 암반: 가로로 누운 결을 따라 층이 지고, 틈마다 이끼와 풀이 낀다
            m = M.Rock;
            const cr = sample(crack, lx, ly), layer = Math.floor((cr + 1) * 3.5);
            t = 0.4 + pa * 0.2 + ((layer * 37) % 5) * 0.035 + (blade < 0.05 ? -0.1 : blade > 0.95 ? 0.1 : 0);
            const edge = (cr + 1) * 3.5 - layer; // 층의 경계
            if (edge < 0.07) t -= 0.26;
            else if (edge < 0.16) t += 0.12;
            if (speck > 0.93 - (edge < 0.12 ? 0.3 : 0) && pa > -0.2) (m = M.Moss), (t = 0.4 + rand(px, py, 2) * 0.4);
            else if (cm > 0.8 && rocky < 0.9) (m = M.Grass), (t = 0.36 + pa * 0.3); // 바위 사이로 올라온 풀
          } else {
            // 풀. 숲으로 갈수록 어둡고, 길 가까이는 밟혀서 누렇다.
            m = M.Grass;
            t = 0.42 - forest * 0.22 + pa * 0.3;
            // 풀잎: 세로로 두 픽셀짜리 밝은 줄과 어두운 줄
            if (blade < 0.035) t += 0.16;
            else if (blade < 0.07) t -= 0.14;
            if (top < 0.12) t += 0.14; // 벼랑 끝의 풀은 볕을 받는다
            if (speck > 0.995 - forest * 0.012) (m = M.Litter), (t = 0.3 + rand(px, py, 2) * 0.4); // 낙엽
            else if (p > -0.9 && speck < 0.01 + (p + 0.9) * 0.09) (m = M.Dirt), (t = 0.4 + rand(px, py, 2) * 0.12); // 길가로 갈수록 풀이 성기고 흙이 드러난다
          }
          // 황야: 마른 풀과 히스가 덩어리째 얼룩지고, 늪은 검은 이탄에 물이끼가 낀다. 탄 땅은 검고 재가 희끗하다
          if (moor && !laid && wd <= 0) {
            const dry = val[MF], heath = val[MF + 1], mire = val[MF + 2], char = val[MF + 3];
            if (mire > 0.04 && mire + (cm - 0.5) * 0.9 + pa * 0.2 > 0.42) {
              const moss = pa * 0.8 + (cm - 0.5) * 0.7 > 0.12;
              m = moss ? M.Moss : M.Peat;
              t = moss ? 0.4 + pa * 0.26 + (blade < 0.1 ? 0.14 : 0) : 0.42 + pb * 0.3 + (speck < 0.06 ? -0.16 : speck > 0.97 ? 0.2 : 0);
            } else if (green(m)) {
              // 마른 풀: 쓸린 결을 따라 짙고 옅은 다발이 눕고, 밑의 흙이 드문드문 비친다
              const tuft = noise2((px * 1.7 + py * 0.5) / TILE, (py * 3.1) / TILE, 171), lay = noise2((px * 0.55 + py * 0.2) / TILE, (py * 0.9) / TILE, 172);
              if (heath > 0.03 && heath * 1.1 + (cm - 0.5) * 1.3 + tuft * 0.5 + pa * 0.4 > 0.72) {
                const bloom = tuft + (speck - 0.5) * 0.9 > 0.2;
                m = bloom ? M.Heath : speck < 0.2 ? M.Moss : M.Heath;
                t = (bloom ? 0.56 : 0.3) + pa * 0.16 + (blade < 0.06 ? 0.12 : blade < 0.12 ? -0.1 : 0) + (speck > 0.94 ? 0.16 : 0);
              } else if (dry + (cm - 0.5) * 0.5 + pa * 0.36 > 0.36) {
                m = tuft < -0.52 && speck > 0.4 ? M.Dirt : M.Straw;
                t = m === M.Dirt ? 0.42 + pb * 0.1 : 0.47 + pa * 0.16 + lay * 0.12 + Math.round(tuft * 2.4) * 0.05 - forest * 0.14 + (blade < 0.05 ? 0.13 : blade < 0.1 ? -0.11 : 0);
              } else if (dry > 0.1 && m === M.Grass) t -= 0.03;
            }
            if (char > 0.03 && (green(m) || m === M.Straw || m === M.Heath) && char + (cm - 0.5) * 0.5 + pa * 0.2 > 0.45) {
              m = speck > 0.94 || (pa > 0.16 && speck > 0.72) ? M.Ash : M.Char;
              t = m === M.Ash ? 0.36 + rand(px, py, 2) * 0.3 : 0.5 + pa * 0.4 + (blade < 0.08 ? -0.24 : blade > 0.95 ? 0.3 : 0);
            }
          }
          // 재: 풀과 낙엽을 덩어리째 덮는다. 길은 밟혀 다져진 재가 되고, 군데군데 흙이 드러난다
          const ash = val[8];
          if (ash > 0.02 && !laid && wd <= -0.03 && m !== M.Rock) {
            const cover = ash * 1.5 - 0.25 + pa * 0.34 + (cm - 0.5) * 0.5, trod = m === M.Dirt || m === M.Pebble || m === M.Mud;
            if (trod ? cover > 0.62 + (cm > 0.6 ? 0.5 : 0) : cover > 0.5) {
              // 바람이 쓸고 간 결이 비스듬히 눕는다
              const drift = Math.sin((px * 0.32 + py * 0.95) * 0.16 + pb * 5 + wob * 2.2);
              t = trod ? 0.4 + pb * 0.16 + (speck < 0.04 ? -0.12 : speck > 0.97 ? 0.1 : 0) : 0.62 + pa * 0.13 + (drift > 0.86 ? 0.09 : drift < -0.86 ? -0.09 : 0) + (speck < 0.02 ? -0.2 : speck > 0.975 ? 0.12 : (speck - 0.5) * 0.05);
              m = M.Ash;
            } else if (cover > 0 && speck < cover * 0.5) (t = 0.5 + rand(px, py, 2) * 0.2), (m = M.Ash); // 풀잎에 앉은 재
            else if (m === M.Grass) t -= cl(cover) * 0.1;
          }
          // 비탈의 명암: 해를 받는 비탈은 밝고 등진 비탈은 어둡다. 이게 있어야 땅의 높낮이가 눈에 읽힌다.
          if (m !== M.Bed) t += lit;
          // 암벽 밑동의 그늘. 벽에 바짝 붙은 좁은 자리에만 점점이 흩어진다.
          if (foot < 0.2 && m !== M.Bed) t -= (1 - Math.max(0, foot) / 0.2) * (0.06 + speck * 0.16);
          tone[i] = t;
          mat[i] = m;
        }
    }

  // 그을린 자리
  for (const s of map.paint.scorch) {
    const x0 = Math.max(X0, Math.floor((s.x - s.r - 1) * TILE)), x1 = Math.min(X0 + W - 1, Math.ceil((s.x + s.r + 1) * TILE));
    const y0 = Math.max(Y0, Math.floor((s.z - s.r * 0.62 - 1) * TILE)), y1 = Math.min(Y0 + H - 1, Math.ceil((s.z + s.r * 0.62 + 1) * TILE));
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const x = px / TILE, z = py / TILE, i = (py - Y0) * W + px - X0;
        // 비스듬히 내려다보므로 세로로 눌린 타원
        const d = Math.hypot(x - s.x, (z - s.z) / 0.62) / s.r + noise2(x * 1.7, z * 1.7, 41) * 0.22;
        if (d > 1) continue;
        const k = cl((1 - d) / 0.55);
        if (k > 0.75 || rand(px, py, 3) < k * 0.8) (mat[i] = M.Char), (tone[i] = 0.25 + rand(px, py, 4) * 0.5 + (1 - k) * 0.25);
        else tone[i] -= 0.16;
      }
  }

  // 물에 잠긴 돌 둘레는 얕은 것으로 적어 둔다. 수면 셰이더가 그 둘레에 물살을 그린다.
  for (const pr of map.stones) {
    const R = pr.r, cx = pr.x * TILE - X0, cy = (pr.z - R * 0.4) * TILE - Y0, rp = R * TILE;
    for (let py = Math.max(0, Math.floor(cy - rp)); py <= Math.min(H - 1, cy + rp); py++)
      for (let px = Math.max(0, Math.floor(cx - rp * 1.5)); px <= Math.min(W - 1, cx + rp * 1.5); px++) {
        const d = Math.hypot((px - cx) / 1.5, py - cy) / rp, i = py * W + px;
        if (d < 1 && depth[i] > 0) depth[i] = Math.min(depth[i], 0.012 + d * d * 0.09);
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
        else if (!G(px, py + 2) && rand(X0 + px, Y0 + py, 1) > 0.5) t -= 0.14;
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

export const CLIFF = { w: 256, h: 128 };
/**
 * 암벽의 벽면: 256 x 128. 가로로 이어 붙고, 위에서부터 벽의 높이만큼만 쓴다 (낮은 벽은 윗부분만 보인다).
 * 반듯한 돌담이 아니라 금이 가서 조각난 바위다: 세로로 길쭉한 조각들이 제각각의 각도로 빛을 받는다.
 * 맨 위에는 풀이 늘어진다. bare면 풀도 이끼도 없는 굴속의 벽이고, dusty면 풀 대신 재가 쌓였다.
 */
/** 벼랑 끝과 밑동을 덮은 것: 풀, 재, 마른 풀. */
export type Dusty = boolean | "straw";
const TOP = (d: Dusty, ash: number[], green: number[]) => (d === "straw" ? C.straw : d ? ash : green);
export function paintCliff(bare = false, dusty: Dusty = false): Pix {
  const { w: W, h: H } = CLIFF, pix = makePix(W, H);
  // 조각의 씨앗: 흩뜨린 격자. 가로로는 한 바퀴 돌아 이어진다.
  const GX = 9, GY = 3, cw = W / GX, ch = H / GY;
  const seeds: { x: number; y: number; tone: number; big: boolean; id: number }[] = [];
  for (let j = -1; j <= GY; j++)
    for (let i = 0; i < GX; i++) {
      // 몇 조각은 크고 밝게 튀어나오고, 몇은 깊이 들어가 어둡다
      const r = rand(i, j, 84), big = r < 0.22;
      seeds.push({ x: (i + 0.15 + rand(i, j, 81) * 0.7) * cw, y: (j + 0.1 + rand(i, j, 82) * 0.8) * ch, tone: 0.33 + rand(i, j, 83) * 0.2 + (big ? 0.1 : r > 0.8 ? -0.12 : 0), big, id: seeds.length });
    }
  const wrap = (d: number) => (d > W / 2 ? d - W : d < -W / 2 ? d + W : d);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      // 금이 반듯하지 않게 자리를 조금 흔든다
      const qx = x + tileNoise(x / 16, y / 16, 16, 0, 86) * 3.5, qy = y + tileNoise(x / 16, y / 16, 16, 0, 87) * 3.5;
      let d1 = 1e9, d2 = 1e9, s1 = seeds[0], s2 = seeds[0];
      for (const sd of seeds) {
        // 세로로 길쭉한 조각이 되도록 세로 거리를 덜 친다. 큰 조각은 더 넓게 차지한다.
        const dx = wrap(qx - sd.x), dy = (qy - sd.y) * 0.4, d = (dx * dx + dy * dy) * (sd.big ? 0.62 : 1);
        if (d < d1) (d2 = d1), (s2 = s1), (d1 = d), (s1 = sd);
        else if (d < d2) (d2 = d), (s2 = sd);
      }
      const gap = Math.sqrt(d2) - Math.sqrt(d1); // 이웃 조각과의 경계까지
      const nx = wrap(s2.x - s1.x), ny = s2.y - s1.y; // 이웃 조각이 있는 쪽
      // 조각마다 면의 밝기가 다르고, 세로로 물 흐른 자국이 진다
      const lx = wrap(qx - s1.x) / cw;
      let t = s1.tone - lx * 0.1 - (y / H) * 0.1 + tileNoise(x / 4, y / 21.33, 64, 0, 55) * 0.11 + tileNoise(x / 8, y / 8, 32, 0, 56) * 0.06;
      // 경계의 절반쯤은 깊은 금이고, 나머지는 면이 꺾이는 모서리일 뿐이다
      const deep = rand(Math.min(s1.id, s2.id), Math.max(s1.id, s2.id), 85) < 0.55;
      if (deep && gap < 1.2) t -= 0.3;
      else if (gap < (deep ? 2.8 : 1.6)) t += nx > 0 || ny > 0 ? -0.13 : 0.15; // 오른쪽·아래 모서리는 그늘지고, 왼쪽·위 모서리는 빛난다
      // 가로로 가는 잔금
      if (tileNoise(x / 32, y / 3.2, 8, 0, 88) > 0.62 && rand(x >> 3, y, 89) < 0.7) t -= 0.14;
      if (rand(x, y, 57) < 0.035) t -= 0.11;
      else if (rand(x, y, 58) < 0.02) t += 0.09;
      let cc = at(C.rock, cl(t));
      // 위를 향한 턱에는 이끼와 풀이 앉는다
      if (!bare && deep && gap < 3 && ny < -10 && Math.abs(nx) < -ny * 0.5 && tileNoise(x / 12.8, y / 10, 20, 0, 58) > 0.1) cc = at(TOP(dusty, C.ash, gap < 1.5 ? C.grass : C.moss), 0.34 + rand(x, y, 59) * 0.4);
      // 맨 위로 늘어진 풀
      const hang = 3 + Math.floor(rand(x >> 1, 60) * 4) + (rand(x >> 2, 61) < 0.3 ? 3 : 0);
      if (bare) {
        if (y < 2) cc = at(C.rock, cl(t + 0.2));
      } else if (y < hang) cc = at(TOP(dusty, C.ash, C.grass), cl(0.66 - (y / hang) * 0.42 + (rand(x, y, 62) - 0.5) * 0.16));
      else if (y <= hang + 1) cc = at(C.rock, y === hang ? 0.08 : 0.2); // 풀 밑의 그늘
      set(pix, (y * W + x) * 4, cc);
    }
  return pix;
}

export const FRINGE = { w: 128, h: 12 };
/** 벼랑 끝에 웃자란 풀. 벽 위에 세워서, 반듯한 벼랑선을 풀잎으로 흐트러뜨린다. */
export function paintFringe(dusty: Dusty = false): Pix {
  const { w: W, h: H } = FRINGE, pix = makePix(W, H);
  for (let x = 0; x < W; x++) {
    // 풀은 포기를 이루어 자란다: 포기 가운데가 길다
    const clumpK = tileNoise(x / 10.667, 0, 12, 0, 91) * 0.5 + 0.5, tall = Math.round(1 + clumpK * 5 + rand(x, 92) * 4.5);
    for (let k = 0; k < tall && k < H; k++) {
      const y = H - 1 - k, tip = k / Math.max(1, tall - 1);
      set(pix, (y * W + x) * 4, at(TOP(dusty, C.fade, C.grass), cl(0.4 + tip * 0.36 + (rand(x, 93) - 0.5) * 0.2)));
    }
  }
  return pix;
}

export const SKIRT = { w: 256, h: 14 };
/**
 * 암벽 밑동에 쌓인 돌무더기와 그 사이로 자란 풀. 벽 앞에 세워서, 벽과 땅이 만나는 반듯한 선을 덮는다.
 * 돌은 크기가 제각각인 둥근 덩어리이고, 사이사이가 비어 벽이 들여다보인다.
 */
export function paintSkirt(bare = false, dusty: Dusty = false): Pix {
  const { w: W, h: H } = SKIRT, pix = makePix(W, H);
  // 풀: 포기를 이루어 낮게 깔린다
  if (!bare) for (let x = 0; x < W; x++) {
    const k = tileNoise(x / 16, 0, 16, 0, 101) * 0.5 + 0.5, tall = Math.round(1 + k * 5 + rand(x, 102) * 3);
    for (let j = 0; j < tall && j < H; j++) set(pix, ((H - 1 - j) * W + x) * 4, at(TOP(dusty, C.ash, C.grass), cl(0.26 + (j / Math.max(1, tall - 1)) * 0.36 + (rand(x, 103) - 0.5) * 0.18)));
  }
  // 돌: 위는 밝고 아래와 오른쪽은 어둡다. 가로로 한 바퀴 돌아 이어진다.
  for (let n = 0, x0 = 3; x0 < W - 4; n++) {
    const r = rand(n, 104), rw = r < 0.2 ? 9 + Math.floor(rand(n, 105) * 5) : 3 + Math.floor(rand(n, 105) * 5), rh = Math.min(H - 1, Math.max(2, Math.round(rw * (0.55 + rand(n, 106) * 0.3))));
    const mossy = !bare && rand(n, 107) < 0.3;
    for (let j = 0; j < rh; j++) {
      // 위로 갈수록 좁아지는 둥근 윤곽
      const v = j / rh, half = (rw / 2) * Math.sqrt(1 - v * v * 0.85), skew = (rand(n, 108) - 0.5) * 2 * v;
      for (let i = Math.round(-half + skew); i <= Math.round(half + skew); i++) {
        const x = x0 + (rw >> 1) + i, y = H - 1 - j;
        if (x < 0 || x >= W) continue;
        const edge = Math.abs(i - skew) > half - 1 || j === rh - 1;
        let t = 0.3 + v * 0.3 - (i / rw) * 0.16 + (rand(x, y, 109) - 0.5) * 0.08;
        if (j === 0) t -= 0.16;
        let c = at(C.rock, cl(edge && i > 0 ? t - 0.14 : t));
        if (mossy && v > 0.6 && rand(x, y, 110) < 0.7) c = at(TOP(dusty, C.ash, C.moss), 0.35 + rand(x, y, 111) * 0.35);
        set(pix, (y * W + x) * 4, c);
      }
    }
    x0 += rw + 1 + Math.floor(rand(n, 112) ** 2 * 26);
  }
  return pix;
}
