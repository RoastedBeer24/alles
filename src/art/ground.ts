// 지형 텍스처. 맵 전체의 바닥을 한 장(칸당 32픽셀)으로 그리고, 절벽과 개울가 벽은 이어 붙는 띠로 그린다.
// 픽셀 수가 많아서 화가를 거치지 않고 바이트에 직접 쓴다.

import { at, fbm, hash, noise2, rand, tileNoise } from "pixelfx";
import { Ground, type GameMap } from "../sim/map";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

export const TILE = 32;

/** 알파는 색이 아니라 표시로 쓴다: 물이 덮이는 픽셀은 255, 나머지는 254. 수면 셰이더가 이걸 읽는다. */
export const WATER_ALPHA = 255, LAND_ALPHA = 254;
const set = (pix: Pix, i: number, c: number, a = LAND_ALPHA) => {
  pix.data[i] = c & 255;
  pix.data[i + 1] = (c >>> 8) & 255;
  pix.data[i + 2] = (c >>> 16) & 255;
  pix.data[i + 3] = a;
};
const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const soft = (g: number) => g === Ground.Grass || g === Ground.Forest;

export function paintGround(map: GameMap): Pix {
  const W = map.w * TILE, H = map.h * TILE, pix = makePix(W, H), gid = new Uint8Array(W * H);
  // 1) 바닥 종류를 정한다. 2픽셀 격자로 구한 뒤 경계를 한 픽셀씩 흩뜨려 편다 (전부 구하면 너무 느리다).
  const gw = W >> 1, gh = H >> 1, half = new Uint8Array(gw * gh);
  for (let gy = 0; gy < gh; gy++)
    for (let gx = 0; gx < gw; gx++) {
      const x = (gx * 2 + 1) / TILE, z = (gy * 2 + 1) / TILE;
      half[gy * gw + gx] = map.groundAt(x + noise2(x * 3.1, z * 3.1, 91) * 0.07, z + noise2(x * 3.1, z * 3.1, 92) * 0.07);
    }
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const j = hash(px, py, 90);
      gid[py * W + px] = half[Math.min(gh - 1, (py + (j & 1)) >> 1) * gw + Math.min(gw - 1, (px + ((j >> 1) & 1)) >> 1)];
    }
  // 넓게 퍼지는 얼룩은 4픽셀 간격으로만 구해 두고 그 사이는 이어서 쓴다 (전부 구하면 느리다).
  const bw = (W >> 2) + 2, bh = (H >> 2) + 2, patch = new Float32Array(bw * bh), patch2 = new Float32Array(bw * bh);
  for (let by = 0; by < bh; by++)
    for (let bx = 0; bx < bw; bx++) {
      const x = (bx * 4) / TILE, z = (by * 4) / TILE;
      patch[by * bw + bx] = fbm(x * 0.33, z * 0.33, 7) + noise2(x * 1.9, z * 1.9, 8) * 0.22;
      patch2[by * bw + bx] = fbm(x * 0.5, z * 0.9, 13);
    }
  const sample = (f: Float32Array, px: number, py: number) => {
    const bx = px >> 2, by = py >> 2, u = (px & 3) / 4, v = (py & 3) / 4, i = by * bw + bx;
    const a = f[i] + (f[i + 1] - f[i]) * u, b = f[i + bw] + (f[i + bw + 1] - f[i + bw]) * u;
    return a + (b - a) * v;
  };
  const G = (px: number, py: number) => gid[Math.min(H - 1, Math.max(0, py)) * W + Math.min(W - 1, Math.max(0, px))];

  // 2) 색을 입힌다
  for (let py = 0; py < H; py++)
    for (let px = 0; px < W; px++) {
      const x = px / TILE, z = py / TILE, g = gid[py * W + px], i = (py * W + px) * 4;
      const speck = rand(px, py, 1), blade = rand(px, py >> 1, 6);
      const pa = sample(patch, px, py), pb = sample(patch2, px, py);
      let c: number;
      if (soft(g)) {
        const forest = g === Ground.Forest;
        let t = (forest ? 0.2 : 0.4) + pa * 0.3;
        // 풀잎: 세로로 두 픽셀짜리 밝은 줄과 어두운 줄
        if (blade < 0.035) t += 0.16;
        else if (blade < 0.07) t -= 0.14;
        // 흙이나 물 바로 위쪽 풀은 그늘지고, 아래쪽은 밝은 풀끝이 선다
        const below = G(px, py + 1), above = G(px, py - 1);
        if (!soft(below)) t -= 0.22;
        else if (!soft(G(px, py + 2)) && speck > 0.5) t -= 0.14;
        if (!soft(above)) t += 0.14;
        c = at(C.grass, cl(t));
        // 숲 바닥의 낙엽
        if (forest && speck > 0.985) c = at(C.autumn, 0.3 + rand(px, py, 2) * 0.4);
      } else if (g === Ground.Dirt) {
        let t = 0.46 + pb * 0.32;
        // 바퀴 자국 두 줄
        const off = Math.abs(map.roadOffset(x, z));
        if (Math.abs(off - 0.6) < 0.06 + noise2(x * 1.3, z * 1.3, 15) * 0.04) t -= 0.2;
        if (soft(G(px, py - 1)) || soft(G(px, py - 2))) t -= 0.18; // 풀이 드리운 그늘
        if (speck < 0.03) t -= 0.16;
        c = at(C.dirt, cl(t));
        if (speck > 0.988) c = at(C.rock, 0.5 + rand(px, py, 2) * 0.35); // 자갈
        else if (speck > 0.976 && rand(px - 1, py, 1) > 0.5) c = at(C.dirt, cl(t + 0.22));
      } else if (g === Ground.Mud) {
        let t = 0.5 + pb * 0.4;
        if (speck < 0.05) t -= 0.2;
        if (soft(G(px, py - 1))) t -= 0.2;
        c = at(C.mud, cl(t));
        if (speck > 0.985) c = at(C.rock, 0.4 + rand(px, py, 2) * 0.3);
      } else if (g === Ground.Rock) {
        // 드러난 암반: 넓은 얼룩에 드문드문 금이 간다
        let t = 0.44 + pa * 0.26 + (blade < 0.05 ? -0.12 : blade > 0.95 ? 0.1 : 0);
        const crack = noise2(x * 1.5, z * 2.3, 77);
        if (Math.abs(crack) < 0.03) t -= 0.3;
        else if (crack < 0.075 && crack > 0) t += 0.13; // 금 옆의 밝은 모서리
        if (soft(G(px, py - 1))) t -= 0.16;
        if (soft(G(px, py + 1))) t += 0.1;
        c = at(C.rock, cl(t));
        if (speck > 0.975 && pa > 0.1) c = at(C.moss, 0.4 + rand(px, py, 2) * 0.4);
      } else {
        // 개울 바닥. 물결은 렌더러가 위에 덮는다.
        let t = 0.2 + pb * 0.16;
        if (G(px, py - 1) !== Ground.Water || G(px, py - 2) !== Ground.Water) t -= 0.12;
        c = at(C.water, cl(t));
        if (speck > 0.975) c = at(C.rock, 0.3 + rand(px, py, 2) * 0.25);
      }
      set(pix, i, c, g === Ground.Water ? WATER_ALPHA : LAND_ALPHA);
    }

  // 경사로: 통나무를 받쳐 만든 흙 계단. 층이 보여야 비탈로 읽힌다.
  for (let tz = 0; tz < map.h; tz++)
    for (let tx = 0; tx < map.w; tx++) {
      if (!map.ramp[tz * map.w + tx]) continue;
      for (let v = 0; v < TILE; v++)
        for (let u = 0; u < TILE; u++) {
          const px = tx * TILE + u, py = tz * TILE + v, r = v % 8;
          const edge = (u < 2 && !map.ramp[tz * map.w + tx - 1]) || (u > 29 && !map.ramp[tz * map.w + tx + 1]);
          let c: number;
          if (r === 0) c = at(C.wood, 0.78 + (rand(px >> 2, py, 7) - 0.5) * 0.2);
          else if (r === 1) c = at(C.wood, 0.42 + (rand(px >> 2, py, 7) - 0.5) * 0.2);
          else if (r === 2) c = at(C.dirt, 0.12);
          else c = at(C.dirt, cl(0.3 + r * 0.06 + sample(patch2, px, py) * 0.2 + (rand(px, py, 8) < 0.06 ? -0.16 : 0)));
          if (edge) c = at(C.wood, r < 2 ? 0.55 : 0.3);
          set(pix, (py * W + px) * 4, c);
        }
    }

  // 3) 그을린 자리
  for (const s of map.scorch) {
    const x0 = Math.max(0, Math.floor((s.x - s.r - 1) * TILE)), x1 = Math.min(W - 1, Math.ceil((s.x + s.r + 1) * TILE));
    const y0 = Math.max(0, Math.floor((s.z - s.r * 0.62 - 1) * TILE)), y1 = Math.min(H - 1, Math.ceil((s.z + s.r * 0.62 + 1) * TILE));
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const x = px / TILE, z = py / TILE;
        // 비스듬히 내려다보므로 세로로 눌린 타원
        const d = Math.hypot(x - s.x, (z - s.z) / 0.62) / s.r + noise2(x * 1.7, z * 1.7, 41) * 0.22;
        if (d > 1) continue;
        const k = cl((1 - d) / 0.55), i = (py * W + px) * 4;
        if (k > 0.75 || rand(px, py, 3) < k * 0.8) set(pix, i, at(C.char, 0.25 + rand(px, py, 4) * 0.5 + (1 - k) * 0.25));
        else {
          pix.data[i] *= 0.72; pix.data[i + 1] *= 0.7; pix.data[i + 2] *= 0.72;
        }
      }
  }

  // 4) 절벽 밑동의 그늘
  for (let tz = 1; tz < map.h; tz++)
    for (let tx = 0; tx < map.w; tx++) {
      const here = map.level[tz * map.w + tx], north = map.level[(tz - 1) * map.w + tx];
      if (map.ramp[(tz - 1) * map.w + tx] || map.ramp[tz * map.w + tx] || north - here < 0.9) continue;
      for (let v = 0; v < 9; v++)
        for (let u = 0; u < TILE; u++) {
          const px = tx * TILE + u, py = tz * TILE + v;
          if (v >= 4 && (v >= 7 ? (px + py) % 2 === 0 || rand(px, py, 5) < 0.5 : (px + py) % 2 === 0)) continue;
          const i = (py * W + px) * 4, k = v < 2 ? 0.52 : 0.68;
          pix.data[i] *= k; pix.data[i + 1] *= k; pix.data[i + 2] *= k + 0.06;
        }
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
      set(pix, (y * W + x) * 4, c, 255);
    }
  return pix;
}

/** 개울가의 낮은 둑: 128 x 8. */
export function paintBank(): Pix {
  const W = CLIFF_W, H = 8, pix = makePix(W, H);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const lip = 2 + (rand(x >> 1, 71) < 0.4 ? 1 : 0);
      let c: number;
      if (y < lip) c = at(C.mud, cl(0.85 - y * 0.2 + (rand(x, y, 62) - 0.5) * 0.2));
      else c = at(C.mud, cl(0.42 - ((y - lip) / H) * 0.5 + (rand(x, y, 63) - 0.5) * 0.18 + (rand(x >> 3, 64) - 0.5) * 0.14));
      if (y >= lip && rand(x, y, 65) > 0.95) c = at(C.rock, 0.35);
      set(pix, (y * W + x) * 4, c, 255);
    }
  return pix;
}
