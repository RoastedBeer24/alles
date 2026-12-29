// 지도 그림: 맵의 값(높이, 물, 길, 숲, 암벽, 소품)을 위에서 내려다본 한 장으로 그린다.
// 맵을 고치면 지도도 저절로 바뀐다. 넓은 맵은 한 번에 그리면 화면이 멎으므로 조금씩 나누어 그린다.

import { at, noise2 } from "pixelfx";
import { type Floor, type GameMap, houseAt, inRock, type PropInst, touches } from "../sim/map";
import { shapeTop } from "../sim/shape";
import { HOMES } from "./model/town";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

/** 4x4 순서 디더. 색띠의 경계가 점으로 섞인다. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
export const dither = (px: number, py: number) => BAYER[(py & 3) * 4 + (px & 3)];

const cl = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const TREES: Record<string, { ramp: number[]; r: number }> = { broadleaf: { ramp: C.leaf, r: 1.15 }, pine: { ramp: C.pine, r: 0.95 }, autumn: { ramp: C.autumn, r: 1.15 }, fade: { ramp: C.fade, r: 1.05 }, snag: { ramp: C.char, r: 0.5 }, thicket: { ramp: C.moss, r: 1.3 }, windfall: { ramp: C.bark, r: 1.2 }, bush: { ramp: C.leaf, r: 0.5 }, deadtree: { ramp: C.bark, r: 0.8 } };
/** 지붕을 얹어 그리는 집들. */
const ROOFS: Record<string, number[]> = { inn: C.autumn, mill: C.autumn, cabin: C.bark, barn: C.autumn, tomb: C.rock, tent: C.cloth, cave: C.rock, "cave-low": C.rock };
const STONE = ["rock", "crag", "ashbank", "menhir", "ruin", "rubble", "cairn", "grave", "well", "dwarfwall", "stalagmite", "throne", "vent", "shrine", "totem", "turret", "gatearch", "cwall", "rwall", "heap", "pillar", "altar", "oven", "toppled", "toll", "spire", "buried"];
/** 지도에 그릴 만큼 크지 않거나, 옮겨 다니는 것. */
const SKIP = ["tuft", "reed", "arrow", "sack", "lamp", "torch", "bones", "glowcap", "rope", "trap", "crate", "barrel", "barrelDown", "oil", "water", "drum", "stump", "bedroll", "cookpot", "signpost", "scarecrow", "brazier", "banner", "ladder", "bridge-up", "bridge-down", "lid", "stilt", "flag", "barrier", "dune", "voices", "stillfolk"];
const FLOOR = ["bridge", "pier", "hangbridge", "deck", "toppled"];
/** 들어갈 수 있는 집의 지붕 빛깔 (HOMES의 이름). */
const TOWN: Record<string, number[]> = { inn: C.autumn, hall: C.autumn, shrine: C.pine, exchange: C.rock, smith: C.rock, tavern: C.bark, farm: C.cloth, "cot-0": C.cloth, burrow: C.moss, ...Object.fromEntries([0, 1, 2, 3].map((k) => [`husk-${k}`, C.fade])) };
/** 깐 바닥의 빛깔. */
const LAID: Record<Floor["floor"], [ramp: number[], tone: number]> = { wood: [C.bark, 0.62], red: [C.autumn, 0.34], tile: [C.rock, 0.66], stone: [C.rock, 0.56] };

export class Atlas {
  readonly pix: Pix;
  /** 1칸이 지도의 몇 픽셀인가. */
  readonly scale: number;
  done = false;
  private job: Generator<void>;

  constructor(readonly map: GameMap) {
    this.scale = map.w > 200 ? 2 : 3;
    this.pix = makePix(Math.round(map.w * this.scale), Math.round(map.h * this.scale));
    this.job = this.draw();
  }

  /** ms만큼만 더 그린다. now는 시계. */
  work(ms: number, now: () => number): void {
    const until = now() + ms;
    while (!this.done && now() < until) this.done = !!this.job.next().done;
  }

  private put(px: number, py: number, c: number): void {
    const { w, h, data } = this.pix;
    if (px < 0 || py < 0 || px >= w || py >= h) return;
    const i = (py * w + px) * 4;
    data[i] = c & 255;
    data[i + 1] = (c >>> 8) & 255;
    data[i + 2] = (c >>> 16) & 255;
    data[i + 3] = 255;
  }

  private *draw(): Generator<void> {
    const { w, h } = this.pix, s = this.scale, m = this.map;
    // 높이를 먼저 재 두고, 이웃과의 차이로 비탈의 빛을 정한다 (북서쪽에서 비춘다)
    let above = new Float32Array(w + 1);
    for (let py = 0; py < h; py++) {
      const row = new Float32Array(w + 1);
      for (let px = 0; px < w; px++) {
        const x = (px + 0.5) / s, z = (py + 0.5) / s, y = m.base.at(x, z);
        row[px + 1] = y;
        this.put(px, py, this.ground(px, py, x, z, y, px && py ? (y - row[px] + (y - above[px + 1])) * s : 0));
      }
      row[0] = row[1];
      above = row;
      yield;
    }
    // 집과 돌과 다리를 놓고, 나무는 남쪽 것이 앞에 오게 그 위에 덮는다
    const things = m.props.filter((p) => !TREES[p.kind] && !SKIP.includes(p.kind) && (!p.if || p.kind === "deck") && !p.flag && (p.kind === "shell" || houseAt(m, p.x, p.z) < 0)), trees = m.props.filter((p) => TREES[p.kind]).sort((a, b) => a.z - b.z);
    for (const p of things) this.thing(p), yield;
    for (const [i, p] of trees.entries()) {
      this.tree(p);
      if (i % 60 === 0) yield;
    }
  }

  private ground(px: number, py: number, x: number, z: number, y: number, slope: number): number {
    const m = this.map, d = dither(px, py), out = m.bounds.at(x, z), n = noise2(x * 0.22, z * 0.22, 7);
    if (m.cave) {
      const r = m.cave.rock.at(x, z);
      // 벽: 굴 쪽 가장자리만 밝고, 안으로 갈수록 캄캄하다
      if (inRock(m, x, z)) return r < 0.6 ? at(C.rock, 0.95) : at(C.rock, cl(0.42 - r * 0.09 + d * 0.12, 0, 0.42));
      if (r > -0.35) return at(C.rock, 0.12);
    }
    const laid = m.paint.floors?.find((r) => (r.round ? Math.hypot(x - (r.x0 + r.x1) / 2, z - (r.z0 + r.z1) / 2) < (r.x1 - r.x0) / 2 : x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1));
    if (laid && (!laid.worn || (noise2(x * 0.5, z * 0.5, 19) + 1) / 2 + d * 0.3 > laid.worn)) {
      const [ramp, tone] = LAID[laid.floor], seam = laid.floor === "wood" ? py % 3 === 0 : laid.floor === "red" ? false : ((px >> 2) + (py >> 2)) % 2 === 0;
      return at(ramp, tone + (seam ? -0.07 : 0) + d * 0.05);
    }
    const wet = m.waterLevel === null ? -1 : m.waterLevel - y;
    if (wet > 0.03) return wet < 0.12 ? at(C.water, 0.92) : at(C.water, cl(0.72 - wet * 0.22 + d * 0.14 + n * 0.05, 0.12, 0.8));
    for (const s of m.cave?.stream ? [m.cave.stream] : []) {
      let near = 1e9;
      for (let i = 1; i < s.line.length; i++) near = Math.min(near, toLine(x, z, s.line[i - 1], s.line[i]));
      if (near < s.w) return at(C.water, near > s.w - 0.3 ? 0.85 : 0.6 + d * 0.12);
    }
    // 암벽: 높은 쪽 끝은 밝은 띠, 아래쪽은 어두운 벽면
    for (const c of m.cliffs) {
      if (!touches(c, x, z)) continue;
      const rise = c.rise.at(x, z);
      if (rise < 0.35) continue;
      const f = c.f.at(x, z), face = Math.min(1.7, 0.7 + rise * 0.35);
      if (f > 0 && f < 0.5) return at(C.rock, 0.95);
      if (f <= 0 && f > -face) return at(C.rock, 0.42 + (f / face) * 0.3 + (px % 3 === 0 ? -0.08 : 0) + d * 0.06);
    }
    if (wet > -0.09) return at(C.bed, 0.8 + d * 0.1);
    const lit = cl(slope * -0.22, -0.2, 0.2) + cl((y - 0.6) * 0.035, -0.08, 0.14), path = m.paint.path.at(x, z);
    const dim = out > 0 ? 0 : -0.16;
    if (path > -0.3 && (m.paint.ash?.at(x, z) ?? 0) > 0.6) return at(C.ash, (path > 0.05 ? 0.48 : 0.56) + d * 0.08 + dim);
    if (path > 0.05) return at(C.dirt, 0.72 + lit * 0.6 + d * 0.1 + n * 0.05 + dim);
    if (path > -0.3) return at(C.dirt, 0.4 + d * 0.1 + dim);
    if ((m.paint.ash?.at(x, z) ?? 0) + d * 0.5 + n * 0.16 > 0.5) return at(C.ash, 0.68 + lit + d * 0.08 + n * 0.06 + dim);
    const rock = m.paint.rock.at(x, z), forest = m.paint.forest.at(x, z);
    if (m.cave) return at(C.rock, 0.5 + lit + d * 0.12 + n * 0.1);
    if (rock > 0.55 + d * 0.3) return at(C.rock, 0.58 + lit + d * 0.12 + n * 0.08 + dim);
    const moor = m.paint.moor;
    if (moor) {
      if ((moor.char?.at(x, z) ?? 0) + d * 0.3 > 0.5) return at(C.char, 0.8 + lit + d * 0.2 + n * 0.1 + dim);
      if (moor.mire.at(x, z) + d * 0.6 > 0.5) return at(C.peat, 0.6 + lit + d * 0.2 + n * 0.1 + dim);
      if (moor.heath.at(x, z) + d * 0.4 + n * 0.2 > 0.6) return at(C.heath, 0.52 + lit + d * 0.14 + n * 0.08 + dim);
      if (moor.dry.at(x, z) + d * 0.3 > 0.45) return at(C.straw, 0.58 + lit + d * 0.13 + n * 0.08 + dim);
    }
    return at(C.grass, 0.62 + lit - forest * 0.22 + d * 0.13 + n * 0.08 + dim);
  }

  private thing(p: PropInst): void {
    const place = p.solid ?? p.place, shape = p.solid?.shape;
    if (!place || !shape) return;
    const s = this.scale, r = shape.reach * place.scale + 0.3, c = Math.cos(place.yaw), n = Math.sin(place.yaw), roof = p.kind === "shell" ? (TOWN[HOMES[p.variant].name] ?? C.bark) : ROOFS[p.kind];
    const stone = STONE.includes(p.kind), ramp = roof ?? (stone ? C.rock : p.kind === "wheat" || p.kind === "hay" ? C.gold : C.wood);
    // 지붕은 벽이 두른 네모를 덮는다
    let bx = 0, bz = 0;
    if (roof) for (const b of shape.boxes) (bx = Math.max(bx, Math.abs(b.c[0]) + b.h[0] * Math.abs(b.m[0]) + b.h[1] * Math.abs(b.m[3]))), (bz = Math.max(bz, Math.abs(b.c[2]) + b.h[2] * Math.abs(b.m[8]) + b.h[1] * Math.abs(b.m[5])));
    const hit = (px: number, py: number): number => {
      const dx = ((px + 0.5) / s - place.x) / place.scale, dz = ((py + 0.5) / s - place.z) / place.scale, lx = dx * c - dz * n, lz = dx * n + dz * c;
      if (!roof) return shapeTop(shape, lx, lz);
      if (Math.abs(lx) > bx || Math.abs(lz) > bz) return -1e9;
      // 용마루에서 양쪽으로 기운 지붕
      return bx > bz ? 2 - lz / bz : 2 - lx / bx;
    };
    const x0 = Math.floor((place.x - r) * s), x1 = Math.ceil((place.x + r) * s), y0 = Math.floor((place.z - r) * s), y1 = Math.ceil((place.z + r) * s);
    const flat = FLOOR.includes(p.kind) || p.kind === "wheat";
    for (let py = y0; py <= y1; py++)
      for (let px = x0; px <= x1; px++) {
        const v = hit(px, py);
        if (v < -1e8) {
          // 선 물건에는 검은 테두리를 두른다
          if (!flat && (hit(px, py - 1) > -1e8 || hit(px - 1, py) > -1e8 || hit(px + 1, py) > -1e8 || hit(px, py + 1) > -1e8)) this.put(px, py, at(C.char, 0.2));
          continue;
        }
        if (roof) this.put(px, py, at(ramp, (v > 2 ? 0.86 : 0.6) + (Math.abs(v - 2) < 0.12 ? 0.14 : 0) + dither(px, py) * 0.06));
        else this.put(px, py, at(ramp, flat ? 0.68 + dither(px, py) * 0.3 : cl(0.6 + v * 0.12, 0.6, 0.9)));
      }
  }

  private tree(p: PropInst): void {
    const { ramp, r } = TREES[p.kind], s = this.scale, k = (p.place?.scale ?? 1) * r * s, cx = p.x * s, cy = (p.z - 0.2) * s;
    const dim = this.map.bounds.at(p.x, p.z) > 0 ? 0 : -0.12;
    for (let py = Math.floor(cy - k); py <= Math.ceil(cy + k); py++)
      for (let px = Math.floor(cx - k); px <= Math.ceil(cx + k); px++) {
        const dx = (px + 0.5 - cx) / k, dy = (py + 0.5 - cy) / k, d = Math.max(Math.abs(dx), Math.abs(dy)) * 0.45 + Math.hypot(dx, dy) * 0.55;
        if (d > 1) continue;
        // 위쪽이 밝고, 아래 가장자리는 그늘이다
        this.put(px, py, at(ramp, d > 0.72 && dy > 0 ? 0.16 + dim * 0.5 : cl(0.62 - (dx + dy) * 0.24 + dither(px, py) * 0.1 + dim, 0.1, 0.95)));
      }
  }
}

function toLine(x: number, z: number, a: [number, number], b: [number, number]): number {
  const dx = b[0] - a[0], dz = b[1] - a[1], t = cl(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1));
  return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t);
}
