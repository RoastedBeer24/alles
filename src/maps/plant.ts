// 넓은 맵에 자연물을 심는다: 숲과 외딴 나무, 암벽 밑의 바위, 덤불과 풀포기, 물가의 부들과 돌.
// 같은 자리에는 언제나 같은 것이 난다. 사람 손이 닿은 것은 맵마다 따로 놓는다.

import { rand } from "pixelfx";
import { fbm, noise2 } from "../sim/noise";
import type { Field } from "../sim/field";
import { Ground, groundAt, inBounds, solidTop, waterDepth, wallHeight, type GameMap, type PropInst, type Solid } from "../sim/map";
import { BATTER } from "../sim/world";
import { walk, type Pt } from "./shape";
import { LOOSE, placeFor, solidFor } from "./solids";

/** 놓은 것을 나눠 담는 칸의 크기와, 넉넉히 재는 가장 큰 폭. */
const CELL = 4, PAD = 1.2, WIDE = 4096;
const cellOf = (x: number, z: number) => Math.floor(z / CELL) * WIDE + Math.floor(x / CELL);

export class Planter {
  /** open(x, z)는 비워 둘 자리에서 떨어진 정도 (음수면 비워 둔다). */
  private placed = new Map<number, Solid[]>();

  constructor(private map: GameMap, private open: (x: number, z: number) => number) {}

  /** solid가 false면 부딪히지 않는 장식으로 둔다. turn은 놓는 각도 (없으면 저절로 정해진다). */
  put(kind: string, x: number, z: number, variant = 0, flip = false, solid = true, turn?: number, y?: number): PropInst | null {
    const m = this.map;
    if (!(x > 0.5 && z > 0.5 && x < m.w - 0.5 && z < m.h - 0.5)) return null;
    const place = placeFor(kind, variant, x, z, flip);
    if (place && turn !== undefined) place.yaw = turn;
    if (place && y !== undefined) place.y = y;
    const body = solid ? solidFor(kind, variant, x, z, place) : undefined;
    if (turn !== undefined && body && body.shape.reach > 0.6 && kind !== "shell") this.keep(body);
    const p: PropInst = { kind, x, z, variant, flip, place, solid: body, loose: solid && LOOSE.includes(kind) };
    m.props.push(p);
    return p;
  }

  /** 손으로 놓은 것을, 닿을 수 있는 칸마다 적어 둔다. */
  private keep(s: Solid): void {
    const r = s.shape.reach * s.scale + PAD;
    for (let z = Math.floor((s.z - r) / CELL); z <= Math.floor((s.z + r) / CELL); z++)
      for (let x = Math.floor((s.x - r) / CELL); x <= Math.floor((s.x + r) / CELL); x++) {
        const k = z * WIDE + x, list = this.placed.get(k);
        if (list) list.push(s);
        else this.placed.set(k, [s]);
      }
  }

  /** 손으로 놓은 것이 차지한 자리인가. pad(PAD까지)만큼 넉넉히 잰다. */
  private taken(x: number, z: number, pad: number): boolean {
    return !!this.placed.get(cellOf(x, z))?.some((s) => Math.hypot(s.x - x, s.z - z) < s.shape.reach * s.scale + pad && (pad > 0.5 || solidTop(s, x, z) > 0.02));
  }

  private ash(x: number, z: number): number {
    return this.map.paint.ash?.at(x, z) ?? 0;
  }

  /** 가장 가까운 암벽까지의 거리. 벽 위쪽이면 양수, 밑동 쪽이면 벽이 앞으로 나온 만큼을 뺀다. */
  cliffGap(x: number, z: number): number {
    let m = 99;
    for (const c of this.map.cliffs) {
      const wall = wallHeight(c, x, z);
      if (wall < 0.2) continue;
      const f = c.f.at(x, z);
      m = Math.min(m, f > 0 ? f : -f - BATTER * wall);
    }
    return m;
  }

  /** 나무. 숲은 빽빽하고, 들판에는 몇 그루씩 모여 선다. high(x, z)는 소나무가 많은 정도 (0..1), thin은 솎는 정도. */
  trees(high: (x: number, z: number) => number, cell = 1.7, thin = 1): void {
    const { map, open } = this;
    for (let gz = 0; gz * cell < map.h; gz++)
      for (let gx = 0; gx * cell < map.w; gx++) {
        const x = (gx + 0.12 + rand(gx, gz, 1) * 0.76) * cell, z = (gz + 0.12 + rand(gx, gz, 2) * 0.76) * cell;
        const f = map.paint.forest.at(x, z), grove = smoothUp(fbm(x * 0.075, z * 0.075, 61), 0.18, 0.5);
        const density = f > 0.72 ? 0.9 : f > 0.4 ? 0.6 : f > 0.12 ? 0.26 : 0.03 + 0.42 * grove;
        if (rand(gx, gz, 3) > density * thin || open(x, z) < 0 || waterDepth(map, x, z) > -0.3 || this.cliffGap(x, z) < 0.9 || this.taken(x, z, 1.2)) continue;
        // 숲마다 많은 나무가 다르다
        const mood = noise2(x * 0.03, z * 0.03, 62) * 0.35, pine = rand(gx, gz, 4) < 0.18 + high(x, z) * 0.6 + mood;
        const ash = map.paint.ash?.at(x, z) ?? 0;
        // 재가 깊은 데는 타고 남은 줄기만 드문드문 서 있고, 가장자리에서는 시들어 간다
        if (ash > 0.3) {
          const k = rand(gx, gz, 8), dead = ash > 0.55 + k * 0.3;
          if (dead && k > 0.42) continue;
          this.put(dead ? "snag" : "fade", x, z, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5, inBounds(map, x, z));
          continue;
        }
        const kind = pine ? "pine" : rand(gx, gz, 5) < 0.26 + noise2(x * 0.04, z * 0.04, 63) * 0.4 ? "autumn" : "broadleaf";
        this.put(kind, x, z, Math.floor(rand(gx, gz, 6) * 4), rand(gx, gz, 7) < 0.5, inBounds(map, x, z));
      }
  }

  /** 암벽 밑에 굴러떨어진 바위와, 벽이 땅에 묻히는 끝을 가리는 바위와 덤불. */
  scree(lines: Pt[][]): void {
    const { map, open } = this;
    map.cliffs.forEach((c, k) => {
      let last = 0;
      walk(lines[k], 0.25, (x, z, nx, nz, i) => {
        const wall = wallHeight(c, x, z), edge = last < 0.3 !== wall < 0.3;
        last = wall;
        if (edge && i > 0) {
          const px = x - nx * 0.35, pz = z - nz * 0.35;
          if (rand(k, i, 71) < 0.6) this.put("rock", px, pz, rand(k, i, 72) < 0.5 ? 0 : 2, rand(k, i, 73) < 0.5);
          else this.put("bush", px, pz + 0.1, Math.floor(rand(k, i, 72) * 3), rand(k, i, 73) < 0.5);
          return;
        }
        if (i % 5 || wall < 0.6 || rand(i, k, 33) > 0.36) return;
        const off = BATTER * wall + 0.5 + 0.34 * noise2(x * 0.5, z * 0.5, 60 + k) + rand(i, k, 36) * 0.5, px = x - nx * off, pz = z - nz * off;
        if (waterDepth(map, px, pz) > -0.2 || open(px, pz) < -1.2) return;
        this.put("rock", px, pz, Math.floor(rand(i, k, 34) * 3), rand(i, k, 35) < 0.5);
      });
    });
  }

  /** 황야: 무리 지어 선 키 큰 마른 풀, 드문 바위, 풀포기와 히스. 늪에는 부들이 뭍의 등성이에만 선다 (firm은 등성이까지의 거리). */
  moor(firm: Field): void {
    const { map, open } = this, { dry, heath, mire, char } = map.paint.moor!, path = map.paint.path;
    for (let tz = 1; tz < map.h - 1; tz++)
      for (let tx = 1; tx < map.w - 1; tx++) {
        const x = tx + 0.2 + rand(tx, tz, 131) * 0.6, z = tz + 0.25 + rand(tx, tz, 132) * 0.5, wd = waterDepth(map, x, z), f = firm.at(x, z), soft = mire.at(x, z);
        // 부들은 단단한 땅을 가리킨다
        if (f < 1.9 && f > 0.7 && wd > -0.6 && wd < 0.02 && !this.taken(x, z, 0)) for (let k = 0; k < 2; k++) if (rand(tx, tz, 133 + k) < 0.5) this.put("reed", x + k * 0.4 - 0.2, z + rand(tx, tz, 135 + k) * 0.6 - 0.3, Math.floor(rand(tx, tz, 137 + k) * 3), rand(tx, tz, 139 + k) < 0.5, false);
        if (wd > -0.2 || soft > 0.3) continue;
        const d = dry.at(x, z), burnt = (char?.at(x, z) ?? 0) > 0.45, h = heath.at(x, z), room = open(x, z), gap = this.cliffGap(x, z);
        // 키 큰 풀은 무리를 짓는다. 몸을 숨길 수 있고, 불이 가장 잘 붙는다
        const stand = noise2(x * 0.075, z * 0.075, 141) + 0.3 * noise2(x * 0.3, z * 0.3, 142);
        if (!burnt && d > 0.5 && stand > 0.34 && room > 0.4 && gap > 0.5 && rand(tx, tz, 143) < 0.62 && !this.taken(x, z, 0.5)) this.put("tallgrass", x, z, Math.floor(rand(tx, tz, 144) * 2), rand(tx, tz, 145) < 0.5);
        else if (room > 0.5 && gap > 0.8 && rand(tx, tz, 146) > 0.9955 && !this.taken(x, z, 0.6)) this.put("rock", x, z, Math.floor(rand(tx, tz, 147) * 5), rand(tx, tz, 148) < 0.5);
        const lush = 0.34 + 0.4 * noise2(x * 0.14, z * 0.14, 149);
        for (let k = 0; k < 2; k++) {
          const fx = tx + 0.08 + rand(tx, tz, 151 + k) * 0.84, fz = tz + 0.08 + rand(tx, tz, 153 + k) * 0.84;
          if (rand(tx, tz, 155 + k) > lush * (burnt ? 0.4 : 1) || path.at(fx, fz) > 0.02 || waterDepth(map, fx, fz) > -0.18 || this.cliffGap(fx, fz) < 0.25 || this.taken(fx, fz, 0)) continue;
          const v = rand(tx, tz, 157 + k), purple = h * 1.3 + noise2(fx * 0.4, fz * 0.4, 159) * 0.4 > 0.6;
          this.put("straw", fx, fz, burnt ? 7 + Math.floor(v * 1.99) : purple ? 4 + Math.floor(v * 2.99) : Math.floor(v * 3.99), rand(tx, tz, 160 + k) < 0.5, false);
        }
      }
  }

  /** 덤불, 드문 바위, 풀포기와 꽃. 물가에는 부들과 돌. */
  cover(): void {
    const { map, open } = this, path = map.paint.path, moor = map.paint.moor;
    for (let tz = 1; tz < map.h - 1; tz++)
      for (let tx = 1; tx < map.w - 1; tx++) {
        const x = tx + 0.2 + rand(tx, tz, 31) * 0.6, z = tz + 0.25 + rand(tx, tz, 32) * 0.5, wd = waterDepth(map, x, z);
        if (wd > -0.2) {
          this.shore(tx, tz, wd);
          continue;
        }
        const g = groundAt(map, x, z);
        // 마른 황야에는 푸른 것이 물가에만 난다
        if (moor && (moor.dry.at(x, z) > 0.3 || moor.mire.at(x, z) > 0.2 || (moor.char?.at(x, z) ?? 0) > 0.2)) continue;
        if (g !== Ground.Grass && g !== Ground.Forest) continue;
        const ash = map.paint.ash?.at(x, z) ?? 0, dead = ash > 0.35 + rand(tx, tz, 30) * 0.3;
        const f = map.paint.forest.at(x, z), gap = this.cliffGap(x, z), room = open(x, z);
        // 숲 가장자리에 덤불이 많다
        const edge = f > 0.08 && f < 0.6 ? 0.16 : 0.045;
        if (gap > 0.7 && room > 0.2 && !this.taken(x, z, 0.6)) {
          const r = rand(tx, tz, 38);
          if (r < edge * (dead ? 0.6 : 1)) this.put("bush", x, z, dead ? 3 + Math.floor(rand(tx, tz, 39) * 2) : Math.floor(rand(tx, tz, 39) * 3), rand(tx, tz, 40) < 0.5);
          else if (r > 0.992 && !dead) this.put("rock", x, z, Math.floor(rand(tx, tz, 39) * 5), rand(tx, tz, 40) < 0.5);
        }
        // 풀은 고르게 나지 않고 우거진 데와 성긴 데가 있다. 꽃은 몰려 핀다.
        const lush = 0.36 + 0.34 * noise2(x * 0.14, z * 0.14, 64), bloom = noise2(x * 0.09, z * 0.09, 65);
        for (let k = 0; k < 2; k++) {
          if (rand(tx, tz, 41 + k) > (g === Ground.Forest ? lush * 0.6 : lush) * (dead ? 0.34 : 1)) continue;
          const fx = tx + 0.08 + rand(tx, tz, 43 + k) * 0.84, fz = tz + 0.08 + rand(tx, tz, 45 + k) * 0.84;
          if (path.at(fx, fz) > 0.02 || waterDepth(map, fx, fz) > -0.18 || this.cliffGap(fx, fz) < 0.25 || this.taken(fx, fz, 0)) continue;
          const v = rand(tx, tz, 47 + k), flower = 0.06 + Math.max(0, bloom) * 0.5;
          this.put("tuft", fx, fz, dead ? 8 + Math.floor(v * 2.99) : v > flower ? Math.floor(((v - flower) / (1 - flower)) * 3.99) : v < flower * 0.6 ? 4 + (Math.floor(v * 997) % 2) : 6 + (Math.floor(v * 997) % 2), rand(tx, tz, 49 + k) < 0.5, false);
        }
      }
  }

  private shore(tx: number, tz: number, wd: number): void {
    const { map } = this, reedy = noise2(tx * 0.1, tz * 0.1, 66);
    for (let k = 0; k < 3; k++) {
      const x = tx + rand(tx, tz, 80 + k), z = tz + rand(tx, tz, 83 + k), d = waterDepth(map, x, z);
      if (d < -0.12 || d > 0.2 || map.paint.path.at(x, z) > -0.2 || this.taken(x, z, 0)) continue;
      if (rand(tx, tz, 86 + k) < 0.12 + Math.max(0, reedy) * 1.1) (map.paint.moor?.mire.at(x, z) ?? 0) < 0.1 && this.put("reed", x, z, Math.floor(rand(tx, tz, 89 + k) * 3), rand(tx, tz, 92 + k) < 0.5, false);
      else if (k === 0 && rand(tx, tz, 95) < 0.1 && this.ash(x, z) < 0.5) this.put("rock", x, z, 3 + Math.floor(rand(tx, tz, 96) * 2), rand(tx, tz, 97) < 0.5);
    }
    if (wd > 0.1 && wd < 0.4 && rand(tx, tz, 98) < 0.03 && this.ash(tx, tz) < 0.5) this.put("rock", tx + 0.5, tz + 0.5, rand(tx, tz, 99) < 0.4 ? 3 : 4, false);
  }
}

const smoothUp = (v: number, a: number, b: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
