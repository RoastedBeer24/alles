// 땅의 모양. 반 칸 간격의 격자로 땅을 덮되, 절벽선이 지나는 칸은 그 선을 따라 잘라 윗단과 아랫단으로 나누고
// 잘린 자리에 벽을 세운다. 그래서 절벽이 격자가 아니라 곡선을 따라 선다.
// 숫자만 만든다: 화면(Three.js)을 모르므로 다른 스레드에서도 돈다 (land-worker.ts). 화면에 올리는 일은 terrain.ts가 한다.

import { paintCave } from "../art/cave";
import { CLIFF, FRINGE, nearCliffs, paintGround, SKIRT, type Soil } from "../art/ground";
import { type Box, Field, STEP } from "../sim/field";
import { heightAt, wallHeight, waterDepth, type Cliff, type GameMap } from "../sim/map";
import { BATTER } from "../sim/world";
import { PITCH, PX, STAND } from "./angle";

/** 땅 한 조각의 크기 (칸). */
export const CHUNK = 24;
/** 바닥 그림은 조각보다 이만큼 넓게 그린다. 가장자리에서 옆 그림이 비치지 않게 한다. */
export const APRON = 0.5;

export interface Mesh {
  pos: Float32Array;
  uv: Float32Array;
  nor: Float32Array;
}
/** 땅 한 조각을 그리는 데 드는 것. */
export interface Piece {
  /** 바닥 그림. */
  pix: Uint8Array;
  w: number;
  h: number;
  top: Mesh;
  water: Mesh;
}

/** 맵에서 바닥을 그리는 데 드는 값만 추린다. */
export const soilOf = (m: GameMap): Soil => ({
  w: m.w, h: m.h, base: m.base, cliffs: m.cliffs, waterLevel: m.waterLevel, surge: m.surge, paint: m.paint, cave: m.cave,
  stones: m.props.filter((p) => p.kind === "rock" && waterDepth(m, p.x, p.z) >= 0.03).map((p) => ({ x: p.x, z: p.z, r: p.solid ? 0.42 : 0.3 })),
});

/** 다른 스레드로 건너온 맵에는 읽는 방법이 빠져 있다. 되살린다. */
export function revive(s: Soil): Soil {
  const fix = (o: unknown) => {
    if (!o || typeof o !== "object" || ArrayBuffer.isView(o)) return;
    if ((o as Field).data instanceof Float32Array) Object.setPrototypeOf(o, Field.prototype);
    else for (const v of Object.values(o)) fix(v);
  };
  fix(s);
  return s;
}

export class Tris {
  pos: number[] = [];
  uv: number[] = [];
  nor: number[] = [];
  /** 꼭짓점 하나: [x, y, z, u, v, nx, ny, nz]. */
  tri(a: number[], b: number[], c: number[]) {
    for (const v of [a, b, c]) {
      this.pos.push(v[0], v[1], v[2]);
      this.uv.push(v[3], v[4]);
      this.nor.push(v[5], v[6], v[7]);
    }
  }
  mesh(): Mesh {
    return { pos: new Float32Array(this.pos), uv: new Float32Array(this.uv), nor: new Float32Array(this.nor) };
  }
}

interface P2 {
  x: number;
  z: number;
}
interface Poly {
  pts: P2[];
  /** 절벽마다 이 조각이 어느 쪽 땅인가 (1: 윗단, -1: 아랫단, 0: 벽이 없는 자리). */
  side: Int8Array;
}
/** 벽을 세울 선분. 절벽선을 칸마다 자른 토막이다. */
interface Seg {
  a: P2;
  b: P2;
}

const SLOPE_LIGHT = 0.5;
/** 벽면 그림의 픽셀 밀도를 바닥과 맞춘다: 가로는 길이 1당 32픽셀, 세로는 비스듬히 보는 만큼 눌러서. */
const WALL_U = 32 / CLIFF.w, WALL_V = (32 * Math.cos(PITCH)) / CLIFF.h;

/** 격자 한 칸을 절벽선마다 자른다. cut에는 잘린 자리의 선분을 넘긴다. */
function cutCell(cliffs: Cliff[], x0: number, z0: number, cut?: (k: number, a: P2, b: P2) => void): Poly[] {
  const K = cliffs.length, x1 = x0 + STEP, z1 = z0 + STEP;
  // 위에서 볼 때 반시계: 북서, 남서, 남동, 북동
  let polys: Poly[] = [{ pts: [{ x: x0, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }], side: new Int8Array(K) }];
  for (let k = 0; k < K; k++) {
    const c = cliffs[k];
    if (Math.max(wallHeight(c, x0, z0), wallHeight(c, x1, z0), wallHeight(c, x0, z1), wallHeight(c, x1, z1)) < 0.02) continue;
    const next: Poly[] = [];
    for (const poly of polys) {
      const hi: P2[] = [], lo: P2[] = [], line: P2[] = [], n = poly.pts.length;
      for (let e = 0; e < n; e++) {
        const a = poly.pts[e], b = poly.pts[(e + 1) % n], fa = c.f.at(a.x, a.z), fb = c.f.at(b.x, b.z);
        (fa > 0 ? hi : lo).push(a);
        if (fa > 0 !== fb > 0) {
          const t = fa / (fa - fb), q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
          hi.push(q);
          lo.push(q);
          line.push(q);
        }
      }
      const mk = (pts: P2[], s: number) => {
        const side = poly.side.slice();
        side[k] = s;
        next.push({ pts, side });
      };
      if (hi.length >= 3) mk(hi, 1);
      if (lo.length >= 3) mk(lo, -1);
      if (line.length === 2 && hi.length >= 3 && lo.length >= 3) cut?.(k, line[0], line[1]);
    }
    polys = next;
  }
  return polys;
}

/** 땅 한 조각: 윗면과 수면의 메시, 바닥 그림. */
export function pieceOf(soil: Soil, box: Box): Piece {
  const cliffs = nearCliffs(soil.cliffs, box, 0.5), map = { ...soil, cliffs } as unknown as GameMap;
  const area = { x0: box.x0 - APRON, z0: box.z0 - APRON, x1: box.x1 + APRON, z1: box.z1 + APRON }, W = area.x1 - area.x0, H = area.z1 - area.z0;
  const top = new Tris(), water = new Tris(), WL = soil.waterLevel, E = 0.3;
  /** 윗면의 꼭짓점: 높이와, 주변 기울기에서 구한 면의 방향. */
  const vert = (p: P2, side: ArrayLike<number>): number[] => {
    const y = heightAt(map, p.x, p.z, side);
    const gx = (heightAt(map, p.x + E, p.z, side) - heightAt(map, p.x - E, p.z, side)) / (2 * E);
    const gz = (heightAt(map, p.x, p.z + E, side) - heightAt(map, p.x, p.z - E, side)) / (2 * E);
    // 비탈이 빛을 받는 차이를 절반쯤만 준다. 그대로 두면 해를 등진 비탈이 시커먼 덩어리가 된다.
    const sx = gx * SLOPE_LIGHT, sz = gz * SLOPE_LIGHT, l = Math.hypot(sx, 1, sz);
    return [p.x, y, p.z, (p.x - area.x0) / W, (p.z - area.z0) / H, -sx / l, 1 / l, -sz / l];
  };
  for (let z0 = box.z0; z0 < box.z1; z0 += STEP)
    for (let x0 = box.x0; x0 < box.x1; x0 += STEP) {
      const x1 = x0 + STEP, z1 = z0 + STEP;
      for (const poly of cutCell(cliffs, x0, z0)) {
        const v = poly.pts.map((p) => vert(p, poly.side));
        for (let e = 1; e + 1 < v.length; e++) top.tri(v[0], v[e], v[e + 1]);
      }
      if (WL !== null && Math.min(map.base.at(x0, z0), map.base.at(x1, z0), map.base.at(x0, z1), map.base.at(x1, z1)) < WL + 0.03 + (soil.surge ?? 0)) {
        const q = (x: number, z: number) => [x, WL, z, 0, 0, 0, 1, 0];
        water.tri(q(x0, z0), q(x0, z1), q(x1, z1));
        water.tri(q(x0, z0), q(x1, z1), q(x1, z0));
      }
    }
  const pix = soil.cave ? paintCave(soil, area) : paintGround(soil, area);
  return { pix: new Uint8Array(pix.data.buffer as ArrayBuffer, pix.data.byteOffset, pix.data.byteLength), w: pix.w, h: pix.h, top: top.mesh(), water: water.mesh() };
}

/** 벽과, 벼랑 끝의 풀, 밑동의 돌무더기. */
export interface Walls {
  /** 벽의 재료마다 따로 (Cave.built). 0은 바위다. */
  cliff: Tris[];
  fringe: Tris;
  skirt: Tris;
}

/** 온 맵의 절벽을 세운다. 선을 따라 무늬가 끊기지 않게 한 번에 세우고, 조각마다 나눠 담는다. 열쇠는 조각의 번호 "i,j". */
export function wallsOf(map: GameMap): Map<string, Walls> {
  const K = map.cliffs.length, segs: Seg[][] = map.cliffs.map(() => []), out = new Map<string, Walls>();
  const bin = (x: number, z: number): Walls => {
    const key = `${Math.floor(Math.max(0, Math.min(map.w - 0.01, x)) / CHUNK)},${Math.floor(Math.max(0, Math.min(map.h - 0.01, z)) / CHUNK)}`;
    let w = out.get(key);
    if (!w) out.set(key, (w = { cliff: [new Tris(), new Tris(), new Tris(), new Tris()], fringe: new Tris(), skirt: new Tris() }));
    return w;
  };
  // 절벽선이 지나는 칸만 자른다
  const done = new Set<number>(), cols = Math.round(map.w / STEP), rows = Math.round(map.h / STEP);
  for (const { box, f } of map.cliffs)
    for (let j = Math.max(0, Math.floor(box.z0 / STEP)); j < Math.min(rows, box.z1 / STEP); j++)
      for (let i = Math.max(0, Math.floor(box.x0 / STEP)); i < Math.min(cols, box.x1 / STEP); i++) {
        const x = i * STEP, z = j * STEP, a = f.at(x, z) > 0;
        if ((f.at(x + STEP, z) > 0 === a && f.at(x, z + STEP) > 0 === a && f.at(x + STEP, z + STEP) > 0 === a) || done.has(j * cols + i)) continue;
        done.add(j * cols + i);
        const at = { x0: x, z0: z, x1: x + STEP, z1: z + STEP }, near = nearCliffs(map.cliffs, at, 0.5);
        cutCell(near, x, z, (k, a, b) => segs[map.cliffs.indexOf(near[k])].push({ a, b }));
      }
  // 토막들을 이어 긴 선으로 만들고, 선을 따라 무늬가 끊기지 않게 세운다
  const side = new Int8Array(K);
  for (let k = 0; k < K; k++) {
    const c = map.cliffs[k];
    for (const line of chain(segs[k])) {
      // 높은 쪽이 왼쪽에 오도록 방향을 맞춘다
      const mid = Math.floor(line.length / 2) - (line.length > 1 ? 1 : 0), dx = line[mid + 1].x - line[mid].x, dz = line[mid + 1].z - line[mid].z;
      const l0 = Math.hypot(dx, dz) || 1;
      if (c.f.at((line[mid].x + line[mid + 1].x) / 2 + (dz / l0) * 0.2, (line[mid].z + line[mid + 1].z) / 2 - (dx / l0) * 0.2) < 0) line.reverse();
      const n = line.length, closed = Math.hypot(line[0].x - line[n - 1].x, line[0].z - line[n - 1].z) < 1e-4;
      let total = 0;
      const along = line.map((p, i) => (i === 0 ? 0 : (total += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z))));
      // 닫힌 선은 무늬가 한 바퀴 돌아 딱 맞게 이어지도록 늘이거나 줄인다
      const lap = 1 / WALL_U, uScale = closed ? Math.max(1, Math.round(total / lap)) / (total / lap) : 1;
      const nl = Math.hypot(1, BATTER), FH = FRINGE.h * PX * STAND, SH = SKIRT.h * PX * STAND;
      const ring = line.map((p, i) => {
        // 그 자리에서 높은 쪽을 가리키는 방향: 앞뒤 토막의 평균
        const a = line[i > 0 ? i - 1 : closed ? n - 2 : 0], b = line[i < n - 1 ? i + 1 : closed ? 1 : n - 1];
        const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1, nx = tz / tl, nz = -tx / tl;
        side.fill(0);
        side[k] = 1;
        const yTop = heightAt(map, p.x, p.z, side);
        side[k] = -1;
        const tall = yTop - heightAt(map, p.x, p.z, side), fx = p.x - nx * tall * BATTER, fz = p.z - nz * tall * BATTER;
        // 밑동은 땅에 조금 묻는다. 비탈진 땅에서도 틈이 보이지 않는다.
        const yFoot = Math.min(heightAt(map, fx, fz, side), yTop - tall) - 0.12, u = along[i] * uScale * WALL_U;
        // 벽면은 위로 갈수록 안쪽으로 기울었으므로 살짝 하늘을 본다
        const N = [-nx / nl, BATTER / nl, -nz / nl];
        // 풀은 벼랑 끝에서 조금 안쪽에 선다. 바위가 드러난 곳에는 세우지 않는다.
        const gx = p.x + nx * 0.03, gz = p.z + nz * 0.03, gu = (along[i] * 32) / FRINGE.w;
        // 벽면의 굴곡: 허리께가 군데군데 불룩 나오거나 들어가서, 벽이 판자처럼 반듯하지 않다
        const made = map.cave?.built ? Math.round(map.cave.built.at(Math.round((fx - nx * 0.4) * 2) / 2, Math.round((fz - nz * 0.4) * 2) / 2)) : 0;
        const bulge = 0.5 * BATTER * tall + (made ? 0 : 1) * Math.min(tall * 0.3, 0.13) * Math.sin(along[i] * 2.1 + k * 1.7) * Math.sin(along[i] * 0.83 + k), yMid = yTop - tall * 0.5;
        // 밑동의 돌무더기와 풀은 벽 앞의 땅 위에 선다
        const sx = fx - nx * 0.07, sz = fz - nz * 0.07, sy = heightAt(map, sx, sz, side) - 0.03, su = (along[i] * 32) / SKIRT.w;
        return {
          m: [p.x - nx * bulge, yMid, p.z - nz * bulge, u, (yTop - yMid) * WALL_V, ...N],
          s0: [sx, sy, sz, su, 1, 0, 0.8, 0.6],
          s1: [sx, sy + SH, sz, su, 0, 0, 0.8, 0.6],
          tall, made,
          grassy: !map.cave && map.paint.rock.at(p.x + nx * 0.3, p.z + nz * 0.3) < 0.5,
          t: [p.x, yTop, p.z, u, 0, ...N],
          f: [fx, yFoot, fz, u, (yTop - yFoot) * WALL_V, ...N],
          g0: [gx, yTop - 0.02, gz, gu, 1, 0, 0.8, 0.6],
          g1: [gx, yTop - 0.02 + FH, gz, gu, 0, 0, 0.8, 0.6],
        };
      });
      for (let i = 0; i + 1 < n; i++) {
        const a = ring[i], b = ring[i + 1];
        if (Math.max(a.tall, b.tall) < 0.015) continue;
        const to = bin((a.t[0] + b.t[0]) / 2, (a.t[2] + b.t[2]) / 2);
        const wall = to.cliff[a.made];
        wall.tri(a.f, b.f, b.m);
        wall.tri(a.f, b.m, a.m);
        wall.tri(a.m, b.m, b.t);
        wall.tri(a.m, b.t, a.t);
        if (Math.min(a.tall, b.tall) > 0.3 && !a.made) {
          to.skirt.tri(a.s0, b.s0, b.s1);
          to.skirt.tri(a.s0, b.s1, a.s1);
        }
        if (a.grassy && b.grassy && Math.min(a.tall, b.tall) > 0.12) {
          to.fringe.tri(a.g0, b.g0, b.g1);
          to.fringe.tri(a.g0, b.g1, a.g1);
        }
      }
    }
  }
  return out;
}

/** 끝이 맞닿는 토막들을 이어 긴 선들로 만든다. */
function chain(segs: Seg[]): P2[][] {
  const key = (p: P2) => `${Math.round(p.x * 2e4)},${Math.round(p.z * 2e4)}`;
  const ends = new Map<string, number[]>();
  segs.forEach((s, i) => {
    for (const p of [s.a, s.b]) {
      const k = key(p), l = ends.get(k);
      if (l) l.push(i);
      else ends.set(k, [i]);
    }
  });
  const used = new Uint8Array(segs.length), out: P2[][] = [];
  const grow = (start: number): P2[] => {
    used[start] = 1;
    const line = [segs[start].a, segs[start].b];
    // 뒤로, 그다음 앞으로 이어 나간다
    for (const front of [false, true]) {
      for (;;) {
        const tip = front ? line[0] : line[line.length - 1], cand = (ends.get(key(tip)) ?? []).find((i) => !used[i]);
        if (cand === undefined) break;
        used[cand] = 1;
        const s = segs[cand], other = key(s.a) === key(tip) ? s.b : s.a;
        if (front) line.unshift(other);
        else line.push(other);
      }
    }
    return line;
  };
  // 끝이 열린 선부터 잡아야 한 줄로 이어진다
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    const open = (ends.get(key(segs[i].a)) ?? []).length === 1 || (ends.get(key(segs[i].b)) ?? []).length === 1;
    if (open) out.push(grow(i));
  }
  for (let i = 0; i < segs.length; i++) if (!used[i]) out.push(grow(i));
  return out;
}
