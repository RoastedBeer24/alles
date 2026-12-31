// 길 찾기: 맵을 반 칸 간격의 점으로 훑어 두고, 목표에서 거꾸로 퍼져 나가며 거리를 잰다.
// 지형은 여전히 연속이다. 점들은 어느 쪽으로 돌아가야 하는지 가늠할 때만 쓴다.
// 이웃한 점 사이를 지나갈 수 있는지는 몸이 걷는 규칙(world.ts의 free)을 잘게 밟아 보고 정한다. 비탈을 오르지 못하면서 길이라고 부르지 않기 위해서다.
// 걸어서는 못 가도 뛰면 되는 자리(턱 아래, 쓰러진 나무 너머)는 뜀으로 잇는다.
// 넓은 맵을 한꺼번에 훑지 않는다: 처음 들여다보는 자리를 그때 훑고, 거리도 찾는 이에게 닿으면 거기서 멈춘다.

import type { GameMap } from "./map";

const STEP = 0.5;
/** 잘게 밟아 보는 간격과, 그 사이에 오를 수 있는 높이. 달리는 몸이 한 틱에 나아가는 양보다 조금 짧다. */
const TREAD = 0.125, RISE = 0.21;
/** 걸어서 내려설 수 있는 턱 (world.ts의 DROP_MAX보다 조금 낮다). */
const FALL = 0.85;
/** 서 있는 이의 발 높이가 점의 높이와 이보다 다르면 다른 층에 있는 것이다. */
const LEVEL = 0.42;
const FAR = 1e9;
/** 한 번에 훑는 크기 (점). */
const BLOCK = 32;
/** 아직 훑지 않은 점. */
const UNSEEN = 2;
/** 가까운 목표라면 이보다 먼 길은 재지 않는다 (한 칸 옆이 10, 대각선이 14). */
const LIMIT = 1200;
/** 거리를 재 둔 목표를 이만큼만 간직한다. */
const KEEP = 20;
const NEAR = [[1, 0, 10], [-1, 0, 10], [0, 1, 10], [0, -1, 10], [1, 1, 14], [1, -1, 14], [-1, 1, 14], [-1, -1, 14]] as const;
/** NEAR에서 반대쪽 방향의 번호. */
const BACK = [1, 0, 3, 2, 7, 6, 5, 4];

/** 뜀: 오를 수 있는 높이, 내려갈 수 있는 높이, 가장 먼 거리(점), 다치지 않는 높이. */
const LEAP = { up: 0.78, down: 3.9, far: 5, safe: 1.75 };
/** 뜀의 솟는 빠르기: 보통 뜀과, 턱에서 내려설 때의 낮은 뜀. 앞으로는 초당 이만큼 나아간다. */
export const HOP = { high: 6.95, low: 3.2, pace: 4.4 };
const G = 24, DT = 1 / 30;

export interface Walkable {
  map: GameMap;
  floor(x: number, z: number): number;
  clear(x: number, z: number, y: number): boolean;
  /** 둘레에 물건이나 암벽이 있어 꼼꼼히 밟아 봐야 하는가. 없으면 언제나 밟아 본다. */
  rough?(x: number, z: number): boolean;
}

/** 밧줄이나 바위턱으로 이어진 두 자리 (climb.ts). gate는 맵의 gates에서 몇 번째인가. */
export interface Link { gate: number; x: number; z: number; y: number; to: { x: number; z: number; y: number }; cost: number }

/** 지금 할 걸음. leap가 있으면 그 자리로 뛰고, climb가 있으면 그 줄을 잡는다. left는 남은 거리(칸). */
export interface Way {
  dx: number;
  dz: number;
  leap: { x: number; z: number; low: boolean } | null;
  climb?: number;
  left: number;
}

/** 한 목표에서 거꾸로 퍼져 나간 거리. 필요한 데까지만 퍼지고, 더 먼 이가 물으면 이어서 퍼진다. */
interface Flood {
  cell: number;
  dist: Int32Array;
  /** 목표로 가는 다음 점. 뛰어야 하면 음수(-1 - 점)로 적는다. */
  via: Int32Array;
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
  private bumpy: Uint8Array;
  /** 여덟 방향마다 한 비트: 알아봤는지, 걸어갈 수 있는지. */
  private asked: Uint8Array;
  private open: Uint8Array;
  /** 점마다, 그리로 뛰어올 수 있는 점과 드는 품. */
  private hops = new Map<number, [number, number][]>();
  /** 그리로 뛰어올 데가 없다고 알아본 점. 대부분이 그렇다. */
  private flat: Uint8Array;
  private fields = new Map<number, Flood>();
  /** 줄을 타고 닿는 점마다, 어디서 오는가. */
  private ropes = new Map<number, { from: number; cost: number; gate: number }[]>();
  private links: Link[] = [];
  private tied = true;

  constructor(private world: Walkable) {
    this.w = Math.floor(world.map.w / STEP) + 1;
    this.h = Math.floor(world.map.h / STEP) + 1;
    const n = this.w * this.h;
    this.y = new Float32Array(n);
    this.ok = new Uint8Array(n).fill(UNSEEN);
    this.bumpy = new Uint8Array(n);
    this.asked = new Uint8Array(n);
    this.open = new Uint8Array(n);
    this.flat = new Uint8Array(n);
  }

  /** 오르내릴 수 있는 줄들을 다시 적는다. */
  join(links: Link[]): void {
    this.links = links;
    this.ropes.clear();
    this.tied = false;
    for (const f of this.fields.values()) this.wipe(f, -1);
  }

  /** 줄의 두 끝을 점에 맨다. 처음 물을 때 한다: 둘레의 땅을 훑어야 해서 맵을 열 때 하면 느리다. */
  private tie(): boolean {
    if (this.tied) return this.links.length > 0;
    this.tied = true;
    for (const l of this.links) {
      const c = this.foot(l.to.x, l.to.z, l.to.y), list = this.ropes.get(c) ?? [];
      list.push({ from: this.foot(l.x, l.z, l.y), cost: l.cost, gate: l.gate });
      this.ropes.set(c, list);
    }
    return this.links.length > 0;
  }

  /** (x, z) 둘레 r 안을 다시 훑는다. 상자가 옮겨지거나 부서졌을 때 부른다. */
  rescan(x: number, z: number, r: number): void {
    const at = (v: number, m: number) => Math.max(0, Math.min(m - 1, v)), i0 = at(Math.floor((x - r) / STEP), this.w), j0 = at(Math.floor((z - r) / STEP), this.h), i1 = at(Math.ceil((x + r) / STEP), this.w), j1 = at(Math.ceil((z + r) / STEP), this.h);
    this.scan(i0, j0, i1, j1);
    for (let j = Math.max(0, j0 - 1); j <= Math.min(this.h - 1, j1 + 1); j++) this.asked.fill(0, j * this.w + Math.max(0, i0 - 1), j * this.w + Math.min(this.w - 1, i1 + 1) + 1);
    const m = LEAP.far + 1;
    for (let j = Math.max(0, j0 - m); j <= Math.min(this.h - 1, j1 + m); j++) for (let i = Math.max(0, i0 - m); i <= Math.min(this.w - 1, i1 + m); i++) this.hops.delete(j * this.w + i), (this.flat[j * this.w + i] = 0);
    for (const f of this.fields.values()) this.wipe(f, -1);
  }

  private warmed = new Set<number>();
  private oven: { block: number; at: number } | null = null;
  /** 한 틱에 조금씩, 사람 둘레의 땅부터 미리 재 둔다. 처음 가는 길을 찾을 때 한꺼번에 몰려 멈칫하지 않게 한다. 결과는 달라지지 않는다. 다 쟀으면 true. */
  warm(near: { x: number; z: number }[], hard = 14, all = 260): boolean {
    if (!near.length) return true;
    const bw = Math.ceil(this.w / BLOCK), bh = Math.ceil(this.h / BLOCK);
    if (!this.oven) {
      let best = -1, score = 1e9;
      for (let k = 0; k < bw * bh; k++) {
        if (this.warmed.has(k)) continue;
        const x = ((k % bw) + 0.5) * BLOCK * STEP, z = (Math.floor(k / bw) + 0.5) * BLOCK * STEP, d = Math.min(...near.map((p) => Math.hypot(p.x - x, p.z - z)));
        if (d < score) (score = d), (best = k);
      }
      if (best < 0) return true;
      this.oven = { block: best, at: 0 };
      this.warmed.add(best);
    }
    const o = this.oven, i0 = (o.block % bw) * BLOCK, j0 = Math.floor(o.block / bw) * BLOCK;
    for (; o.at < BLOCK * BLOCK && hard > 0 && all > 0; o.at++, all--) {
      const i = i0 + (o.at % BLOCK), j = j0 + Math.floor(o.at / BLOCK), c = j * this.w + i;
      if (i >= this.w || j >= this.h || !this.stand(c) || !this.bumpy[c]) continue;
      hard--;
      for (let k = 0; k < NEAR.length; k++) {
        const n = this.beside(c, NEAR[k][0], NEAR[k][1]);
        if (n >= 0) this.edge(n, c, BACK[k]);
      }
      if (!this.flat[c]) this.into(c);
    }
    if (o.at >= BLOCK * BLOCK) this.oven = null;
    return false;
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
        this.bumpy[k] = !world.rough || world.rough(x, z) ? 1 : 0;
      }
  }

  private cell(x: number, z: number): number {
    const i = Math.max(0, Math.min(this.w - 1, Math.round(x / STEP))), j = Math.max(0, Math.min(this.h - 1, Math.round(z / STEP)));
    return j * this.w + i;
  }

  private px(c: number): number {
    return (c % this.w) * STEP;
  }
  private pz(c: number): number {
    return Math.floor(c / this.w) * STEP;
  }

  /** c에서 (di, dj)만큼 떨어진 점. 맵 밖이면 -1. */
  private beside(c: number, di: number, dj: number): number {
    const i = (c % this.w) + di, j = Math.floor(c / this.w) + dj;
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i;
  }

  /** 발 높이까지 맞는 가장 가까운 점. 절벽 가장자리에서는 바로 옆 점이 벼랑 위아래로 갈린다. */
  private foot(x: number, z: number, y: number): number {
    const c = this.cell(x, z);
    if (this.stand(c) && Math.abs(this.y[c] - y) <= LEVEL) return c;
    let best = c, score = 1e9;
    for (const [di, dj] of NEAR) {
      const n = this.beside(c, di, dj);
      if (n < 0 || !this.stand(n) || Math.abs(this.y[n] - y) > LEVEL) continue;
      const d = Math.hypot(this.px(n) - x, this.pz(n) - z);
      if (d < score) (score = d), (best = n);
    }
    return best;
  }

  private level(c: number, y: number): boolean {
    this.stand(c);
    return Math.abs(this.y[c] - y) <= LEVEL;
  }

  /** a에서 k번째 이웃 b로 걸어갈 수 있는가. 내려서기만 되는 턱도 있으므로 방향이 있다. */
  private edge(a: number, b: number, k: number): boolean {
    const bit = 1 << k;
    if (!(this.asked[a] & bit)) {
      this.asked[a] |= bit;
      if (this.tread(a, b)) this.open[a] |= bit;
      else this.open[a] &= ~bit;
    }
    return (this.open[a] & bit) !== 0;
  }

  private tread(a: number, b: number): boolean {
    if (!this.stand(a) || !this.stand(b)) return false;
    const x0 = this.px(a), z0 = this.pz(a), dx = this.px(b) - x0, dz = this.pz(b) - z0, l = Math.hypot(dx, dz), n = Math.ceil(l / TREAD), up = this.y[b] - this.y[a];
    if (up > l * 1.5 || up < -FALL) return false;
    if (!this.bumpy[a] && !this.bumpy[b]) return Math.abs(up) <= l * 1.5;
    let y = this.y[a];
    for (let i = 1; i <= n; i++) {
      const x = x0 + (dx * i) / n, z = z0 + (dz * i) / n;
      if (!this.world.clear(x, z, y)) return false;
      const f = this.world.floor(x, z);
      if (f - y > RISE || y - f > FALL) return false;
      y = f;
    }
    return true;
  }

  /** 곧장 걸어갈 수 있는가. */
  straight(x0: number, z0: number, x1: number, z1: number, from = this.cell(x0, z0)): boolean {
    const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (STEP / 2)), end = this.cell(x1, z1);
    let at = from;
    for (let i = 1; i <= n; i++) {
      const c = this.cell(x0 + ((x1 - x0) * i) / n, z0 + ((z1 - z0) * i) / n);
      if (c === at) continue;
      const di = (c % this.w) - (at % this.w), dj = Math.floor(c / this.w) - Math.floor(at / this.w), k = NEAR.findIndex((q) => q[0] === di && q[1] === dj);
      if (k < 0) return false;
      // 목표가 물건에 바싹 붙어 서 있을 수 있으므로 마지막 점은 막혀 있어도 된다
      if (!this.edge(at, c, k) && !(c === end && !this.stand(c) && Math.abs(this.y[at] - this.y[c]) <= LEVEL)) return false;
      at = c;
    }
    return true;
  }

  // ---- 뜀

  /** c로 뛰어올 수 있는 점들. 걸어서 이어진 쪽은 보지 않는다. */
  private into(c: number): [number, number][] {
    let list = this.hops.get(c);
    if (list) return list;
    this.hops.set(c, (list = []));
    if (!this.stand(c)) return list;
    const w = this.world, y = this.y[c];
    for (let k = 0; k < NEAR.length; k++) {
      const [di, dj, cost] = NEAR[k], first = this.beside(c, di, dj);
      if (first < 0 || this.edge(first, c, BACK[k])) continue;
      const far = cost > 10 ? LEAP.far - 1 : LEAP.far;
      for (let n = 1; n <= far; n++) {
        const a = this.beside(c, di * n, dj * n);
        if (a < 0) break;
        const up = this.stand(a) ? y - this.y[a] : 1e9, low = up < -0.5;
        if (n > 1 && up <= LEAP.up && up >= -LEAP.down && ((low && this.fly(a, c, true)) || this.fly(a, c, false))) {
          list.push([a, (low ? 25 : 60) + cost * n + Math.max(0, Math.ceil((-up - LEAP.safe) / 2)) * 260]);
          break;
        }
        // 아무리 뛰어도 넘지 못할 것이 가로막으면 그 너머는 볼 것 없다
        if (!w.clear(this.px(a), this.pz(a), Math.max(y, this.y[a]) + LEAP.down)) break;
      }
    }
    if (!list.length) this.flat[c] = 1;
    return list;
  }

  /** a에서 뛰어 c에 내려설 수 있는가. */
  private fly(a: number, c: number, low: boolean): boolean {
    const w = this.world, x1 = this.px(c), z1 = this.pz(c);
    let x = this.px(a), z = this.pz(a), y = this.y[a], vy = low ? HOP.low : HOP.high;
    for (let i = 0; i < 40; i++) {
      const l = Math.hypot(x1 - x, z1 - z), s = Math.min(l, HOP.pace * DT);
      if (l > 1e-6) (x += ((x1 - x) / l) * s), (z += ((z1 - z) / l) * s);
      if (!w.clear(x, z, y)) return false;
      vy -= G * DT;
      const f = w.floor(x, z);
      if (f > y + 0.06) return false;
      y += vy * DT;
      if (y <= f) return Math.hypot(x1 - x, z1 - z) < 0.3;
    }
    return false;
  }

  // ---- 거리 재기

  private wipe(f: Flood, cell: number): void {
    for (const c of f.wrote) f.dist[c] = FAR;
    f.cell = cell;
    f.d = 0;
    f.bins = cell < 0 ? [] : [[cell]];
    f.wrote = cell < 0 ? [] : [cell];
    if (cell >= 0) (f.dist[cell] = 0), (f.via[cell] = cell);
  }

  /** 목표 cell에서 잰 거리. 적어도 from까지는 정해져 있다. from이 없으면 limit까지 모두 잰다. */
  private field(key: number, cell: number, from = -1, limit = LIMIT, ropes = false): Flood {
    let f = this.fields.get(key);
    if (f) this.fields.delete(key);
    else if (this.fields.size >= KEEP) {
      // 가장 오래 쓰지 않은 것을 지우고 그 자리를 다시 쓴다
      const old = this.fields.keys().next().value!;
      f = this.fields.get(old)!;
      this.fields.delete(old);
      this.wipe(f, -1);
    } else f = { cell: -1, dist: new Int32Array(this.w * this.h).fill(FAR), via: new Int32Array(this.w * this.h), bins: [], d: 0, wrote: [] };
    this.fields.set(key, f);
    if (f.cell !== cell) this.wipe(f, cell);
    const { bins, wrote, dist, via } = f;
    const put = (n: number, v: number, by: number) => {
      if (dist[n] <= v) return;
      if (dist[n] === FAR) wrote.push(n);
      dist[n] = v;
      via[n] = by;
      (bins[v] ??= []).push(n);
    };
    for (; f.d < bins.length && f.d < limit && (from < 0 || f.d <= dist[from]); f.d++) {
      const d = f.d;
      for (const c of bins[d] ?? []) {
        if (dist[c] !== d) continue;
        for (let k = 0; k < NEAR.length; k++) {
          const n = this.beside(c, NEAR[k][0], NEAR[k][1]);
          if (n >= 0 && dist[n] > d + NEAR[k][2] && (this.edge(n, c, BACK[k]) || (d === 0 && !this.stand(c) && this.stand(n) && Math.abs(this.y[n] - this.y[c]) <= LEVEL))) put(n, d + NEAR[k][2], c);
        }
        if (this.bumpy[c] && !this.flat[c]) for (const [n, cost] of this.into(c)) put(n, d + cost, -1 - c);
        if (ropes) for (const r of this.ropes.get(c) ?? []) put(r.from, d + r.cost, -1 - c);
      }
    }
    return f;
  }

  /** (x0, z0)에서 (x1, z1)로 가려면 지금 무엇을 해야 하는가. 갈 길이 없으면 null. y0과 y1은 발 높이, key는 목표마다 다른 번호. ropes면 밧줄과 바위턱도 길로 친다. */
  way(key: number, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number, ropes = false): Way | null {
    const go = (x: number, z: number, left: number, leap: Way["leap"] = null): Way => {
      const l = Math.hypot(x - x0, z - z0) || 1;
      return { dx: (x - x0) / l, dz: (z - z0) / l, leap, left };
    };
    const from = this.foot(x0, z0, y0), to = this.foot(x1, z1, y1), crow = Math.hypot(x1 - x0, z1 - z0);
    if (from === to || (this.level(this.cell(x1, z1), y1) && this.straight(x0, z0, x1, z1, from))) return go(x1, z1, crow);
    ropes &&= this.tie();
    // 줄을 탈 줄 아는 이의 거리는 따로 재 둔다
    // 멀리서 불려 온 이는 그만큼 멀리까지 재야 돌아오는 길이 잡힌다
    const { dist, via } = this.field(ropes ? key + 0.5 : key, to, from, Math.max(LIMIT, crow * 36), ropes);
    if (dist[from] >= FAR) return null;
    const left = dist[from] / 20;
    // 뛸 자리에 섰으면 뛴다
    if (via[from] < 0) {
      const c = -1 - via[from], ax = this.px(from), az = this.pz(from), rope = ropes && this.ropes.get(c)?.find((r) => r.from === from);
      if (rope) return { ...go(ax, az, left), ...(Math.hypot(ax - x0, az - z0) < 0.6 ? { climb: rope.gate } : {}) };
      if (Math.hypot(ax - x0, az - z0) > 0.22) return go(ax, az, left);
      return go(this.px(c), this.pz(c), left, { x: this.px(c), z: this.pz(c), low: this.y[c] - this.y[from] < -0.5 && this.fly(from, c, true) });
    }
    // 몇 점 앞을 보고 걸어야 걸음이 꺾이지 않는다
    let best = via[from];
    for (let hop = 0, at = best; hop < 12 && via[at] >= 0 && at !== to; hop++) {
      at = via[at];
      if (!this.straight(x0, z0, this.px(at), this.pz(at), from)) break;
      best = at;
    }
    // 바로 옆 점인데 이미 그 위에 있으면 그다음 점으로
    return go(this.px(best), this.pz(best), left);
  }

  /** way의 방향만. */
  toward(key: number, x0: number, z0: number, y0: number, x1: number, z1: number, y1: number): [number, number] | null {
    const w = this.way(key, x0, z0, y0, x1, z1, y1);
    return w && [w.dx, w.dz];
  }

  /** e가 reach칸 안에서 걸어갈 만한 자리들. rate가 낮은 자리부터 test를 물어 처음 맞는 자리를 고른다. rate가 null이면 뺀다. */
  seek(key: number, x: number, z: number, y: number, reach: number, rate: (x: number, z: number, y: number, far: number) => number | null, test: (x: number, z: number, y: number) => boolean, tries = 24): { x: number; z: number; y: number } | null {
    const c0 = this.foot(x, z, y), f = this.field(key, c0, -1, reach * 20), list: [number, number][] = [];
    for (const c of f.wrote) {
      const i = c % this.w;
      // 한 칸에 하나씩만 본다
      if (c !== c0 && (i & 1 || Math.floor(c / this.w) & 1)) continue;
      if (f.dist[c] > reach * 20) continue;
      const v = rate(this.px(c), this.pz(c), this.y[c], f.dist[c] / 20);
      if (v !== null) list.push([v, c]);
    }
    list.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [, c] of list.slice(0, tries)) if (test(this.px(c), this.pz(c), this.y[c])) return { x: this.px(c), z: this.pz(c), y: this.y[c] };
    return null;
  }
}
