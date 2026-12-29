// 지도 한 장: 맵의 그림(src/art/atlas.ts)에 가 보지 않은 곳을 덮은 것. 큰 지도와 구석의 작은 지도가 함께 쓴다.
// 가 본 곳이 늘면 바뀐 자리만 다시 덮는다.

import { Atlas, dither } from "../art/atlas";
import { markOf, type MarkName } from "../art/marks";
import { chartOf, readChart } from "../sim/chart";
import type { GameMap } from "../sim/map";
import type { EntityState } from "../sim/types";
import { goalOf, QUESTS } from "../story/quests";

const sheets = new Map<string, Sheet>();
export const sheetFor = (map: GameMap): Sheet => {
  let s = sheets.get(map.id);
  if (!s) sheets.set(map.id, (s = new Sheet(map)));
  return s;
};

export class Sheet {
  readonly canvas = document.createElement("canvas");
  readonly scale: number;
  private atlas: Atlas;
  private g: CanvasRenderingContext2D;
  private bits: Uint8Array | null = null;
  private text = "";
  /** 그림이 다 되어 볼 수 있다. */
  ready = false;

  constructor(readonly map: GameMap) {
    this.atlas = new Atlas(map);
    this.scale = this.atlas.scale;
    this.canvas.width = this.atlas.pix.w;
    this.canvas.height = this.atlas.pix.h;
    this.g = this.canvas.getContext("2d")!;
  }

  /** 가 본 곳을 고치고, 덜 그린 그림을 ms만큼 더 그린다. */
  update(chart: string, ms: number): void {
    if (chart !== this.text) {
      const bits = readChart(this.map, chart), was = this.bits;
      if (!bits) return;
      this.text = chart;
      this.bits = bits;
      if (this.ready && was) return this.spread(was);
      if (this.ready) this.cover(0, 0, this.canvas.width, this.canvas.height);
    }
    if (this.ready || !this.bits) return;
    this.atlas.work(ms, () => performance.now());
    if (!this.atlas.done) return;
    this.ready = true;
    this.cover(0, 0, this.canvas.width, this.canvas.height);
  }

  /** 가 본 곳인가. */
  been(x: number, z: number): boolean {
    const { cell, cols } = chartOf(this.map);
    return !!this.bits?.[Math.floor(z / cell) * cols + Math.floor(x / cell)];
  }

  /** 달라진 칸들의 둘레만 다시 덮는다. */
  private spread(was: Uint8Array): void {
    const { cell, cols } = chartOf(this.map), c = cell * this.scale;
    let x0 = 1e9, y0 = 1e9, x1 = -1, y1 = -1;
    this.bits!.forEach((b, k) => {
      if (b === was[k]) return;
      const i = k % cols, j = Math.floor(k / cols);
      (x0 = Math.min(x0, i)), (y0 = Math.min(y0, j)), (x1 = Math.max(x1, i)), (y1 = Math.max(y1, j));
    });
    if (x1 < 0) return;
    const X = Math.max(0, (x0 - 1) * c), Y = Math.max(0, (y0 - 1) * c);
    this.cover(X, Y, Math.min(this.canvas.width, (x1 + 2) * c) - X, Math.min(this.canvas.height, (y1 + 2) * c) - Y);
  }

  private cover(X: number, Y: number, w: number, h: number): void {
    const { cell, cols, rows } = chartOf(this.map), c = cell * this.scale, src = this.atlas.pix, bits = this.bits!, img = this.g.createImageData(w, h);
    const lit = (i: number, j: number) => (i < 0 || j < 0 || i >= cols || j >= rows ? 0 : bits[j * cols + i]);
    for (let y = 0; y < h; y++) {
      const v = (Y + y + 0.5) / c - 0.5, j = Math.floor(v), fy = v - j;
      for (let x = 0; x < w; x++) {
        const u = (X + x + 0.5) / c - 0.5, i = Math.floor(u), fx = u - i, o = (y * w + x) * 4, k = ((Y + y) * src.w + X + x) * 4;
        const on = (lit(i, j) * (1 - fx) + lit(i + 1, j) * fx) * (1 - fy) + (lit(i, j + 1) * (1 - fx) + lit(i + 1, j + 1) * fx) * fy, d = dither(X + x, Y + y);
        if (on + d * 0.55 > 0.5) (img.data[o] = src.data[k]), (img.data[o + 1] = src.data[k + 1]), (img.data[o + 2] = src.data[k + 2]);
        // 덮인 곳은 결이 있는 어두운 종이처럼 보인다
        else if (d > 0.4) (img.data[o] = 32), (img.data[o + 1] = 27), (img.data[o + 2] = 40);
        else (img.data[o] = 22), (img.data[o + 1] = 18), (img.data[o + 2] = 29);
        img.data[o + 3] = 255;
      }
    }
    this.g.putImageData(img, X, Y);
  }
}

export interface GoalMark {
  /** "임무.할일". */
  key: string;
  quest: string;
  text: string;
  x: number;
  z: number;
  /** 다른 곳에 있어서, 그리로 가는 길목을 가리킨다. */
  away: boolean;
}
/** 할 일의 자리를 지금 있는 맵 위에 찍는다. 다른 맵의 일이면 그리로 나가는 길목에 찍는다. */
export function goalMarks(map: GameMap, goals: string[], from: { x: number; z: number }): GoalMark[] {
  const here = map.site ?? map.id, out: GoalMark[] = [];
  for (const key of goals) {
    const g = goalOf(key), quest = key.split(".")[0];
    if (!g?.at) continue;
    const near = g.at.filter((a) => a.startsWith(`${here}:`)).map((a) => map.places?.find((p) => `${here}:${p.id}` === a)).filter((p) => !!p);
    for (const p of near) out.push({ key, quest, text: g.text, x: p.x, z: p.z, away: false });
    if (near.length) continue;
    const sites = g.at.map((a) => a.split(":")[0]), gates = (map.gates ?? []).filter((q) => (!q.if || q.if === q.to) && q.to !== here && sites.includes(q.to));
    const q = gates.sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
    if (q) out.push({ key, quest, text: g.text, x: q.x, z: q.z, away: true });
  }
  return out;
}

export interface Seen {
  e: EntityState;
  x: number;
  z: number;
  /** 숨어 있지 않다. */
  seen: boolean;
}
/** 지도에 점으로 찍을 사람들. 일행은 어디에 있든 보이고, 다른 사람은 눈에 들어오는 거리에서만 보인다. */
const SIGHT = 24;
export const inSight = (all: Seen[], me: EntityState): Seen[] =>
  all.filter(({ e, x, z, seen }) => seen && e.id !== me.id && !e.lifted && (!(e.foe || e.npc) || Math.hypot(x - me.x, z - me.z) < SIGHT));

/** 지도 위에 사람을 점으로 찍는다. 보이지 않는 적은 부르는 쪽에서 뺀다. */
export function dot(g: CanvasRenderingContext2D, e: EntityState, x: number, y: number, self: boolean, k: number): void {
  if (self) {
    // 보는 쪽을 가리키는 화살촉
    g.save();
    g.translate(x, y);
    g.rotate(-e.yaw);
    g.beginPath();
    g.moveTo(0, -7 * k);
    g.lineTo(5 * k, 5.5 * k);
    g.lineTo(0, 2.6 * k);
    g.lineTo(-5 * k, 5.5 * k);
    g.closePath();
    g.lineWidth = 3 * k;
    g.strokeStyle = "#0e0b14";
    g.stroke();
    g.fillStyle = "#ffe08a";
    g.fill();
    g.restore();
    return;
  }
  if (e.hp <= 0 && (e.foe || e.npc)) return;
  const r = (e.foe ? 3 : 3.4) * k;
  g.fillStyle = "#0e0b14";
  g.fillRect(x - r - k, y - r - k, (r + k) * 2, (r + k) * 2);
  g.fillStyle = e.foe ? "#e0503c" : e.npc ? "#efe6c4" : e.bot ? "#6fc0d8" : "#9ad06a";
  g.fillRect(x - r, y - r, r * 2, r * 2);
}
export function stampMark(g: CanvasRenderingContext2D, name: MarkName, x: number, y: number, k: number, dim = false): void {
  g.drawImage(markOf(name, dim), Math.round(x - 5.5 * k), Math.round(y - 5.5 * k), 11 * k, 11 * k);
}

// ---- 화면에 띄워 둘 임무. 이 브라우저에만 남는다.

const STORE = "alles.track.1";
export const track = {
  id: ((): string => {
    try {
      return localStorage.getItem(STORE) ?? "";
    } catch {
      return "";
    }
  })(),
  set(id: string): void {
    this.id = id;
    try {
      localStorage.setItem(STORE, id);
    } catch {
      // 저장이 막힌 곳에서는 창을 닫을 때까지만 남는다
    }
  },
  /** 고른 임무가 끝났으면 큰 줄기, 그것도 없으면 할 일이 있는 아무 임무. */
  now(goals: string[]): string {
    const open = new Set(goals.map((g) => g.split(".")[0]));
    return open.has(this.id) ? this.id : (Object.keys(QUESTS).find((q) => QUESTS[q].main && open.has(q)) ?? [...open][0] ?? "");
  },
};
