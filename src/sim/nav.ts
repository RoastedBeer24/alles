// 길 찾기: 맵을 반 칸 간격의 점으로 훑어 두고, 목표에서 거꾸로 퍼져 나가며 거리를 잰다.
// 지형은 여전히 연속이다. 점들은 적이 어느 쪽으로 돌아가야 하는지 가늠할 때만 쓴다.
// 넓은 맵을 한꺼번에 훑지 않는다: 처음 들여다보는 자리를 그때 훑고, 거리도 찾는 이에게 닿으면 거기서 멈춘다.

import type { GameMap } from "./map";

const STEP = 0.5;
/** 이웃한 두 점의 높이 차이가 이보다 크면 걸어서 오가지 못한다. */
const CLIMB = 0.42;
const FAR = 1e9;
/** 한 번에 훑는 크기 (점). */
const BLOCK = 32;
/** 아직 훑지 않은 점. */
const UNSEEN = 2;
/** 이보다 먼 곳까지는 재지 않는다 (한 칸 옆이 10, 대각선이 14). */
const LIMIT = 900;
const NEAR = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]] as const;

export interface Walkable {
  map: GameMap;
  floor(x: number, z: number): number;
  clear(x: number, z: number, y: number): boolean;
}

/** 한 목표에서 거꾸로 퍼져 나간 거리. 필요한 데까지만 퍼지고, 더 먼 이가 물으면 이어서 퍼진다. */
interface Flood {
  cell: number;
  dist: Int32Array;
  /** 거리마다의 통. 가까운 통부터 비운다. */
  bins: number[][];
  /** 지금 비우고 있는 통. 이보다 가까운 거리는 모두 정해졌다. */
  d: number;
  /** 적은 자리들. 다음 목표로 옮길 때 이만큼만 지운다. */
  wrote: number[];
}

export class Nav {
  private w: number;
  private h: number;
  private y: Float32Array;
  private ok: Uint8Array;
  private fields = new Map<number, Flood>();

  constructor(private world: Walkable) {
    this.w = Math.floor(world.map.w / STEP) + 1;
    this.h = Math.floor(world.map.h / STEP) + 1;
    this.y = new Float32Array(this.w * this.h);
    this.ok = new Uint8Array(this.w * this.h).fill(UNSEEN);
  }

  /** (x, z) 둘레 r 안을 다시 훑는다. 상자가 옮겨지거나 부서졌을 때 부른다. */
  rescan(x: number, z: number, r: number): void {
    this.scan(Math.max(0, Math.floor((x - r) / STEP)), Math.max(0, Math.floor((z - r) / STEP)), Math.min(this.w - 1, Math.ceil((x + r) / STEP)), Math.min(this.h - 1, Math.ceil((z + r) / STEP)));
    for (const f of this.fields.values()) f.cell = -1;
  }

  /** 그 점에 설 수 있는가. 처음 보는 자리면 둘레를 훑는다. */
  private stand(c: number): boolean {
    if (this.ok[c] === UNSEEN) {
      const i = c % this.w, j = (c - i) / this.w, i0 = i - (i % BLOCK), j0 = j - (j % BLOCK);
      this.scan(i0, j0, Math.min(this.w - 1, i0 + BLOCK - 1), Math.min(this.h - 1, j0 + BLOCK - 1));
    }
    return this.ok[c] === 1;
  }

  private scan(i0: number, j0: number, i1: number, j1: number): void {
    const world = this.world;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const k = j * this.w + i, x = i * STEP, z = j * STEP;
        this.y[k] = world.floor(x, z);
        this.ok[k] = world.clear(x, z, this.y[k]) ? 1 : 0;
      }
  }

  private cell(x: number, z: number): number {
    const i = Math.max(0, Math.min(this.w - 1, Math.round(x / STEP))), j = Math.max(0, Math.min(this.h - 1, Math.round(z / STEP)));
    return j * this.w + i;
  }

  /** 발 높이까지 맞는 가장 가까운 점. 절벽 가장자리에서는 바로 옆 점이 벼랑 위아래로 갈린다. */
  private foot(x: number, z: number, y: number): number {
    const c = this.cell(x, z);
    if (this.stand(c) && Math.abs(this.y[c] - y) <= CLIMB) return c;
    let best = c, score = 1e9;
    for (const [di, dj] of NEAR) {
      const i = (c % this.w) + di, j = Math.floor(c / this.w) + dj;
      if (i < 0 || j < 0 || i >= this.w || j >= this.h) continue;
      const n = j * this.w + i, d = Math.hypot(i * STEP - x, j * STEP - z);
      if (this.stand(n) && Math.abs(this.y[n] - y) <= CLIMB && d < score) (score = d), (best = n);
    }
    return best;
  }

  private level(c: number, y: number): boolean {
    this.stand(c);
    return Math.abs(this.y[c] - y) <= CLIMB;
  }

  private edge(a: number, b: number): boolean {
    if (!this.stand(b)) return false;
    if (this.ok[a] === UNSEEN) this.stand(a);
    return Math.abs(this.y[a] - this.y[b]) <= CLIMB;
  }

  /** 곧장 걸어갈 수 있는가. */
  straight(x0: number, z0: number, x1: number, z1: number, from = this.cell(x0, z0)): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (STEP / 2)), end = this.cell(x1, z1);
    let at = from;
    for (let i = 1; i <= n; i++) {
      const c = this.cell(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
      if (c === at) continue;
      // 목표가 물건에 바싹 붙어 서 있을 수 있으므로 마지막 점은 막혀 있어도 된다
      if (c === end ? (this.stand(at), this.stand(c), Math.abs(this.y[at] - this.y[c]) > CLIMB) : !this.edge(at, c)) return false;
      at = c;
    }
    return true;
  }

  /** 목표 cell에서 잰 거리. 적어도 from까지는 정해져 있다. */
  private field(key: number, cell: number, from: number): Int32Array {
    let f = this.fields.get(key);
    if (!f) this.fields.set(key, (f = { cell: -1, dist: new Int32Array(this.w * this.h).fill(FAR), bins: [], d: 0, wrote: [] }));
    const dist = f.dist;
    if (f.cell !== cell) {
      for (const c of f.wrote) dist[c] = FAR;
      f.cell = cell;
      f.d = 0;
      f.bins = [[cell]];
      f.wrote = [cell];
      dist[cell] = 0;
    }
    const { bins, wrote } = f;
    for (; f.d < bins.length && f.d < LIMIT && f.d <= dist[from]; f.d++) {
      const d = f.d;
      for (const c of bins[d] ?? []) {
        if (dist[c] !== d) continue;
        const i = c % this.w, j = (c - i) / this.w;
        for (const [di, dj, cost] of NEAR) {
          const ni = i + di, nj = j + dj;
          if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue;
          const n = nj * this.w + ni;
          if (dist[n] <= d + cost || !this.edge(c, n)) continue;
          if (di && dj && !(this.edge(c, c + di) && this.edge(c, c + dj * this.w))) continue;
          if (dist[n] === FAR) wrote.push(n);
          dist[n] = d + cost;
          (bins[d + cost] ??= []).push(n);
        }
      }
    }
    return dist;
  }

  /** (x0, z0)에서 (x1, z1)로 가려면 지금 어느 쪽으로 걸어야 하는가. 갈 길이 없으면 null. y0과 y1은 발 높이, key는 목표마다 다른 번호. */
  toward(key: number, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number): [number, number] | null {
    const unit = (dx: number, dz: number): [number, number] => {
      const l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    const from = this.foot(x0, z0, y0), to = this.foot(x1, z1, y1);
    if (from === to || (this.level(this.cell(x1, z1), y1) && this.straight(x0, z0, x1, z1, from))) return unit(x1 - x0, z1 - z0);
    const dist = this.field(key, to, from);
    let at = from;
    // 몇 점 앞을 보고 걸어야 걸음이 꺾이지 않는다
    let best = -1;
    for (let hop = 0; hop < 4; hop++) {
      const i = at % this.w, j = (at - i) / this.w;
      let next = -1, d = dist[at];
      for (const [di, dj] of NEAR) {
        const ni = i + di, nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= this.w || nj >= this.h) continue;
        const n = nj * this.w + ni;
        if (dist[n] < d) (d = dist[n]), (next = n);
      }
      if (next < 0) break;
      const nx = (next % this.w) * STEP, nz = Math.floor(next / this.w) * STEP;
      if (hop > 0 && !this.straight(x0, z0, nx, nz, from)) break;
      best = next;
      at = next;
    }
    return best < 0 ? null : unit((best % this.w) * STEP - x0, Math.floor(best / this.w) * STEP - z0);
  }
}
