// 사람과 드워프가 쌓은 벽과 바닥: 1 벽돌, 2 판석, 3 드워프의 돌 (Cave.built).
// 벽은 절벽 벽면과 같은 크기로 이어 붙는 띠이고, 바닥은 맵 위의 픽셀 자리만 보고 색을 정한다.

import { at, tileNoise } from "pixelfx";
import { noise2, rand } from "../sim/noise";
import { CLIFF } from "./ground";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

const cl = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const STONE = [C.rock, C.brick, C.rock, C.slate];
/** 벽돌 한 장의 가로와 세로. 텍스처(256×128)를 나누어떨어지게 한다. */
const SIZE = [[0, 0], [16, 8], [32, 16], [64, 32]];

/** 쌓은 벽 한 장. 맨 위의 갓돌과 돌의 줄이 이어진다. */
export function paintMasonry(kind: 1 | 2 | 3): Pix {
  const { w: W, h: H } = CLIFF, pix = makePix(W, H), [bw, bh] = SIZE[kind], n = W / bw, ramp = STONE[kind];
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const row = Math.floor(y / bh), off = row & 1 ? bw / 2 : 0, i = Math.floor(((x + off) % W) / bw) % n, fx = (x + off) % bw, fy = y % bh, r = rand(i, row, 300 + kind), grit = (rand(x, y, 301) - 0.5) * 0.08;
      const stain = tileNoise(x / 16, y / 42.7, 16, 0, 302) * 0.1 + tileNoise(x / 8, y / 8, 32, 0, 303) * 0.05;
      let t = 0.5 + (r - 0.5) * (kind === 1 ? 0.26 : 0.16) + stain + grit - (y / H) * 0.08, c = ramp;
      if (kind === 3) {
        // 큰 돌마다 안쪽으로 한 단 파인 테두리. 둘째 줄에는 각진 무늬를 새긴 띠가 두른다
        const e = Math.min(fx, bw - 1 - fx, fy, bh - 1 - fy);
        if (row === 1) {
          const u = x % 16, v = fy, zig = Math.abs(u - 8) + 8;
          t = v < 3 || v > bh - 4 ? 0.62 : v === 3 || v === bh - 4 ? 0.2 : Math.abs(v - zig) < 1.5 ? 0.24 : Math.abs(v - zig - 2) < 1.2 ? 0.7 : Math.abs(v - zig - 7) < 1 ? 0.3 : 0.46;
          t += stain + grit;
        } else if (e === 0) t = 0.12;
        else if (e < 4) t += fy < 4 || fx < 4 ? 0.12 : -0.1;
        else if (e === 4) t -= 0.16;
        else if (r > 0.75 && Math.abs(fx - bw / 2) + Math.abs(fy - bh / 2) * 1.5 < 8.5) t += Math.abs(fx - bw / 2) + Math.abs(fy - bh / 2) * 1.5 > 6.5 ? -0.18 : 0.06;
      } else {
        const seam = fx === 0 || fy === 0, ragged = rand(x >> 1, y >> 1, 304) < 0.12;
        if (seam) t = kind === 1 ? 0.18 : 0.13;
        else if (fx === 1 || fy === 1) t += 0.09;
        else if (fx === bw - 1 || fy === bh - 1) t -= 0.11;
        if (ragged && (fx < 2 || fy < 2)) t -= 0.1;
        // 회칠이 떨어지고 벽돌이 빠진 자리
        if (kind === 1 && r < 0.05) t = 0.14 + grit;
        if (kind === 1 && r > 0.9) c = C.rock;
        // 판석 줄눈에는 이끼가 낀다
        if (kind === 2 && (fy < 2 || fx < 2) && tileNoise(x / 12.8, y / 12.8, 20, 0, 305) > 0.18 && rand(x, y, 306) < 0.6) (c = C.moss), (t = 0.2 + rand(x, y, 307) * 0.4);
        if (kind === 2 && r > 0.82 && Math.abs(fx - 9 - fy * (r - 0.7) * 3) < 0.8 && fy > 2) t -= 0.18;
      }
      // 갓돌
      if (y < 5) (c = kind === 1 ? C.rock : ramp), (t = (y === 4 ? 0.2 : 0.66 - y * 0.05) + ((x % (bw * 1.5)) | 0 ? 0 : -0.3) + grit);
      const o = (y * W + x) * 4, v = at(c, cl(t));
      (pix.data[o] = v & 255), (pix.data[o + 1] = (v >>> 8) & 255), (pix.data[o + 2] = (v >>> 16) & 255), (pix.data[o + 3] = 255);
    }
  return pix;
}

/** 쌓은 바닥의 한 픽셀: [색 묶음, 밝기]. 깨진 자리는 null을 주어 밑의 흙과 바위가 드러나게 한다. */
export function pavedAt(kind: number, px: number, py: number, x: number, z: number, out: { ramp: number[]; t: number }): boolean {
  const grit = (rand(px, py, 1) - 0.5) * 0.07, wear = noise2(x * 0.45, z * 0.45, 311) * 0.5 + noise2(x * 1.7, z * 1.7, 312) * 0.25;
  out.ramp = STONE[kind];
  const [bw, bh] = kind === 1 ? [20, 10] : kind === 2 ? [30, 20] : [64, 40], row = Math.floor(py / bh), off = row & 1 ? bw >> 1 : 0, i = Math.floor((px + off) / bw), fx = px + off - i * bw, fy = py - row * bh, r = rand(i, row, 313 + kind);
  if (wear > (kind === 3 ? 0.62 : 0.5) || r < (kind === 1 ? 0.02 : 0.01)) return false;
  let t = 0.43 + (r - 0.5) * (kind === 1 ? 0.2 : 0.13) + noise2(x * 0.3, z * 0.3, 314) * 0.07 + grit;
  if (fx === 0 || fy === 0) {
    out.t = 0.13 + grit;
    if (kind === 2 && r < 0.45) (out.ramp = C.moss), (out.t = 0.28 + grit);
    return true;
  }
  if (fx === 1 || fy === 1) t += 0.07;
  if (fx === bw - 1 || fy === bh - 1) t -= 0.07;
  if (kind === 1 && r > 0.93) out.ramp = C.rock;
  if (kind === 2 && r > 0.8 && Math.abs(fx - 6 - fy * (r - 0.6) * 4) < 1) t -= 0.18;
  if (kind === 3) {
    const e = Math.min(fx, bw - fx, fy, bh - fy);
    if (e === 5) t -= 0.13;
    else if (e === 6) t += 0.05;
    if (r > 0.86 && e > 6 && Math.abs(Math.abs(fx - bw / 2) * 0.7 + Math.abs(fy - bh / 2) - 9) < 1) t -= 0.16;
  }
  out.t = t;
  return true;
}
