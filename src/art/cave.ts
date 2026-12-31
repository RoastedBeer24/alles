// 굴속의 바닥 그림. 맨 바위 바닥에 넓은 판이 갈라져 있고, 자주 다니는 데는 흙이 다져졌고, 못가는 젖어 있다.
// 바위 속(rock이 양수인 곳)은 벽 가장자리만 조금 밝고 곧 어둠에 잠긴다. 카메라가 위에서 보므로 바위의 윗면이 보이기 때문이다.
// ground.ts처럼 어느 픽셀이든 맵 위의 자리만 보고 색을 정한다.

import { at } from "pixelfx";
import { fbm, noise2, rand } from "../sim/noise";
import type { Box, Field } from "../sim/field";
import { STEP } from "../sim/field";
import { heightAt, type GameMap } from "../sim/map";
import { pavedAt, STONE } from "./masonry";
import { DEEP, nearCliffs, TILE, type Soil } from "./ground";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

/** 바위 속의 어둠. 하늘(sky "cave")의 먼 색과 같다. */
const DARK = [5, 6, 11];
const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const ss = (a: number, b: number, v: number) => {
  const t = cl((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** 갈라진 바닥 판: 흩뜨린 격자에서 가장 가까운 두 씨앗. 판의 번호와 틈까지의 거리를 준다. */
const CRACK = { id: 0, gap: 0 };
function slab(x: number, z: number, size: number): typeof CRACK {
  const gx = Math.floor(x / size), gz = Math.floor(z / size);
  let a = 1e9, b = 1e9, id = 0;
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const cx = gx + i, cz = gz + j, dx = (cx + 0.15 + rand(cx, cz, 201) * 0.7) * size - x, dz = ((cz + 0.15 + rand(cx, cz, 202) * 0.7) * size - z) * 1.35, d = Math.sqrt(dx * dx + dz * dz);
      if (d < a) (b = a), (a = d), (id = cx * 131 + cz * 57);
      else if (d < b) b = d;
    }
  CRACK.id = id;
  CRACK.gap = b - a;
  return CRACK;
}

const half = (a: number, b: number) => ((a & 0xfefefe) >>> 1) + ((b & 0xfefefe) >>> 1);

export function paintCave(map: Soil, box: Box): Pix {
  const X0 = Math.round(box.x0 * TILE), Y0 = Math.round(box.z0 * TILE), W = Math.round(box.x1 * TILE) - X0, H = Math.round(box.z1 * TILE) - Y0, pix = makePix(W, H), D = pix.data;
  // 넓은 얼룩과 판은 2픽셀 간격으로 구한다. 도트가 굵어지지 않게 잔점은 픽셀마다 따로 얹는다
  const CELL = TILE * STEP, cols = W / CELL + 1, rows = H / CELL + 1, near = nearCliffs(map.cliffs, box, 0.5), land = { ...map, cliffs: near } as unknown as GameMap;
  const inX = (i: number) => Math.max(0, Math.min(map.w, box.x0 + i * STEP)), inZ = (j: number) => Math.max(0, Math.min(map.h, box.z0 + j * STEP));
  const grid = (fn: (x: number, z: number) => number) => {
    const d = new Float32Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) d[j * cols + i] = fn(inX(i), inZ(j));
    return d;
  };
  const read = (f: Field) => grid((x, z) => f.at(x, z));
  const side = new Int8Array(near.length), E = 0.3;
  const sideAt = (x: number, z: number) => near.forEach((c, k) => (side[k] = c.f.at(x, z) > 0 ? 1 : -1));
  const gradX = grid((x, z) => (sideAt(x, z), (heightAt(land, x + E, z, side) - heightAt(land, x - E, z, side)) / (2 * E)));
  const ledge = near.find((c) => c.f.data !== map.cave!.rock.data) ?? null;
  const fields = [read(map.base), read(map.paint.path), read(map.cave!.rock), gradX, ledge ? read(ledge.f) : grid(() => 9), ledge ? read(ledge.rise) : grid(() => 0)];
  // 파도가 치는 맵은 물이 가장 높이 찼을 때의 깊이를 적어 두고, 수면을 그리는 쪽이 지금의 높이를 뺀다
  const surge = map.surge ?? 0, mark = (wd: number) => 250 - Math.round(cl((wd + surge) / (DEEP + surge)) * 200);
  const WL = map.waterLevel ?? -99, val = new Float32Array(fields.length), line = map.cave!.stream?.line ?? [];
  const brook = (x: number, z: number) => {
    let d = 99;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, t = cl(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1));
      d = Math.min(d, Math.hypot(ax + dx * t - x, az + dz * t - z));
    }
    return d;
  };
  // 쌓은 바닥의 종류는 사이를 잇지 않고 가까운 격자의 값을 그대로 쓴다
  const built = map.cave!.built, kinds = built ? grid((x, z) => built.at(x, z)) : null, laid = { ramp: C.rock, t: 0 };
  const flights = (map.cave!.steps ?? []).filter((s) => s.x1 > box.x0 && s.x0 < box.x1 && s.z1 > box.z0 && s.z0 < box.z1);
  const damp = grid((x, z) => (line.length ? brook(x, z) : 99));
  for (let ly = 0; ly < H; ly++)
    for (let lx = 0; lx < W; lx++) {
      const px = X0 + lx, py = Y0 + ly, ci = Math.min(cols - 2, (lx / CELL) | 0), cj = Math.min(rows - 2, (ly / CELL) | 0), fu = (lx + 0.5) / CELL - ci, fv = (ly + 0.5) / CELL - cj, k = cj * cols + ci, o = (ly * W + lx) * 4;
      const mix = (d: Float32Array) => {
        const a = d[k] + (d[k + 1] - d[k]) * fu, b = d[k + cols] + (d[k + cols + 1] - d[k + cols]) * fu;
        return a + (b - a) * fv;
      };
      for (let n = 0; n < fields.length; n++) val[n] = mix(fields[n]);
      const x = px / TILE, z = py / TILE, inside = val[2], speck = rand(px, py, 1), wd = WL - val[0], kind = kinds ? Math.round(kinds[k + (fu > 0.5 ? 1 : 0) + (fv > 0.5 ? cols : 0)]) : 0;
      let c: number, alpha = 255;
      if (inside > 1.5) {
        (D[o] = DARK[0]), (D[o + 1] = DARK[1]), (D[o + 2] = DARK[2]), (D[o + 3] = 255);
        continue;
      }
      const blot = fbm(x * 0.33, z * 0.33, 7), s = slab(x + noise2(x * 0.9, z * 0.9, 3) * 0.24, z + noise2(x * 0.9, z * 0.9, 4) * 0.24, 1.5), gap = s.gap, tint = rand(s.id, 7, 203);
      let t = 0.36 + blot * 0.2 + (tint - 0.5) * 0.12, ramp = C.rock;
      if (inside > 0 && kind) {
        // 쌓은 벽의 윗면: 갓돌이 한 줄 놓이고, 그 너머는 채워 넣은 흙이라 곧 어둡다
        const cap = inside < 0.34;
        t = cap ? 0.6 + (speck - 0.5) * 0.12 - (((px + (py >> 3) * 9) % 18 === 0) || inside > 0.29 ? 0.3 : 0) : 0.34 + (speck - 0.5) * 0.14;
        c = at(cap ? STONE[kind] : C.dirt, cl(t));
        const dim = cap ? 0.62 : 0.34 * (1 - ss(0.34, 1.3 + blot * 0.3, inside));
        for (let n = 0; n < 3; n++) D[o + n] = Math.round(DARK[n] + (((c >>> (n * 8)) & 255) - DARK[n]) * dim);
        D[o + 3] = 255;
        continue;
      }
      if (inside > 0) {
        // 바위의 윗면: 벽 끝의 모서리만 빛을 받고 안쪽은 어둠이다
        t = inside < 0.09 ? 0.62 : 0.4 - inside * 0.2 + (speck - 0.5) * 0.1;
        c = at(C.rock, cl(t));
        const dim = (inside < 0.09 ? 0.5 : 0.36) * (1 - ss(0.1, 1.35 + blot * 0.3, inside));
        for (let n = 0; n < 3; n++) D[o + n] = Math.round(DARK[n] + (((c >>> (n * 8)) & 255) - DARK[n]) * dim);
        D[o + 3] = 255;
        continue;
      }
      const p = val[1] + noise2(x * 0.9, z * 0.9, 5) * 0.3 + (noise2(x * 2.6, z * 2.6, 6) * 0.5) * 0.4;
      if (wd > 0) {
        ramp = C.bed;
        t = 0.8 - cl(wd / 0.6) * 0.5 + blot * 0.12;
        if (speck > 0.92) (ramp = C.rock), (t = 0.5 - cl(wd) * 0.4);
        alpha = mark(wd);
      } else if (kind && !(p > 0.12 + speck * 0.24) && pavedAt(kind, px, py, x, z, laid)) {
        (ramp = laid.ramp), (t = laid.t);
        // 돌계단: 디딤판은 밝고, 단의 코는 닳아 빛나고, 앞면은 어둡다
        const s = flights.find((q) => x > q.x0 && x < q.x1 && z > q.z0 && z < q.z1);
        if (s) {
          const f = ((z - s.z0) * 32) % 16;
          t = f < 10 ? 0.42 + f * 0.012 + (rand(px >> 2, Math.floor((z - s.z0) * 2), 9) - 0.5) * 0.08 : f < 12 ? 0.74 : 0.17 + (speck - 0.5) * 0.06;
        }
      } else if (p > 0.12 + speck * 0.24) {
        // 다져진 흙. 판의 윤곽이 희미하게 비친다
        ramp = C.dirt;
        t = 0.4 + fbm(x * 0.5, z * 0.9, 13) * 0.13 + (gap < 0.05 ? -0.08 : 0);
        if (speck < 0.03) t -= 0.14;
        else if (speck > 0.985) (ramp = C.rock), (t = 0.5 + rand(px, py, 2) * 0.25);
      } else {
        if (gap < 0.045) t -= 0.24;
        else if (gap < 0.1) t += rand(px >> 1, py, 5) < 0.6 ? 0.09 : 0;
        if (speck < 0.04) t -= 0.1;
        else if (speck > 0.965) t += 0.1;
        // 판이 떨어져 나간 자리의 자갈
        if (tint > 0.86 && speck > 0.55) t += (rand(px >> 1, py >> 1, 8) - 0.5) * 0.34;
      }
      // 물가와 냇가는 젖어서 어둡고, 이끼가 낀다
      const wetness = Math.max(ss(-0.3, -0.02, wd), 1 - ss(0.95, 1.9, mix(damp)));
      if (wd <= 0 && wetness > 0) {
        t -= wetness * 0.12;
        if (noise2(x * 1.7, z * 1.7, 9) > 0.62 - wetness * 0.5 && speck > 0.42) (ramp = C.moss), (t = 0.16 + speck * 0.3);
      }
      // 턱 끝은 닳아서 밝고, 턱 밑과 벽 밑은 그늘진다
      if (val[5] > 0.2) {
        const f = val[4];
        if (f > 0 && f < 0.1) t += 0.16;
        else if (f <= 0) t -= 0.2 * (1 - ss(0, 0.5, -f - 0.16 * val[5]));
      }
      if (wd <= 0) {
        t -= 0.17 * (1 - ss(0.35, 1.1, -inside));
        t += Math.max(-0.07, Math.min(0.07, val[3] * 0.16));
      }
      if (surge && wd > -surge) alpha = mark(wd);
      c = at(ramp, cl(t));
      // 불빛 아래에서 붉게 뜨지 않도록 흙에 돌가루의 회색을 섞는다
      if (ramp === C.dirt) c = half(c, at(C.rock, cl(t * 0.92)));
      (D[o] = c & 255), (D[o + 1] = (c >>> 8) & 255), (D[o + 2] = (c >>> 16) & 255), (D[o + 3] = alpha);
    }
  for (const s of map.paint.scorch)
    for (let py = Math.max(Y0, Math.floor((s.z - s.r) * TILE)); py < Math.min(Y0 + H, (s.z + s.r) * TILE); py++)
      for (let px = Math.max(X0, Math.floor((s.x - s.r * 1.3) * TILE)); px < Math.min(X0 + W, (s.x + s.r * 1.3) * TILE); px++) {
        const x = px / TILE, z = py / TILE, d = Math.hypot(x - s.x, (z - s.z) / 0.62) / s.r + noise2(x * 1.7, z * 1.7, 41) * 0.22;
        if (d > 1 || rand(px, py, 3) > ((1 - d) / 0.55) * 1.2) continue;
        const c = at(C.char, 0.25 + rand(px, py, 4) * 0.5), o = ((py - Y0) * W + px - X0) * 4;
        (D[o] = c & 255), (D[o + 1] = (c >>> 8) & 255), (D[o + 2] = (c >>> 16) & 255);
      }
  return pix;
}
