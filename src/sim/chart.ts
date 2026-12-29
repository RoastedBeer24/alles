// 가 본 곳: 일행의 눈이 닿은 자리를 성긴 격자에 적는다. 지도와 구석의 작은 지도가 읽는다.
// 굴속에서는 바위에 막히지 않은 곳만 보인다.

import { type GameMap, inRock } from "./map";
import { CHART } from "./rules";
import type { World } from "./world";

const ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";

/** 격자의 크기. 굴속은 길이 좁아서 촘촘하다. */
export function chartOf(m: GameMap): { cell: number; cols: number; rows: number } {
  const cell = m.cave ? CHART.fine : CHART.cell;
  return { cell, cols: Math.ceil(m.w / cell), rows: Math.ceil(m.h / cell) };
}
/** 글을 칸마다 0과 1로 푼다. 이 맵의 것이 아니면 null. */
export function readChart(m: GameMap, text: string): Uint8Array | null {
  const { cols, rows } = chartOf(m), n = cols * rows, out = new Uint8Array(n);
  if (text.length !== Math.ceil(n / 6)) return null;
  for (let i = 0; i < text.length; i++) {
    const v = ABC.indexOf(text[i]);
    if (v < 0) return null;
    for (let b = 0; b < 6 && i * 6 + b < n; b++) out[i * 6 + b] = (v >> b) & 1;
  }
  return out;
}
export function writeChart(bits: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bits.length; i += 6) {
    let v = 0;
    for (let b = 0; b < 6; b++) if (bits[i + b]) v |= 1 << b;
    out += ABC[v];
  }
  return out;
}
/** 저장에 적힌 것이 지도로 읽을 만한 글인가. 크기는 맵을 열 때 견준다. */
export const isChart = (v: unknown): v is string => typeof v === "string" && v.length < 4000 && /^[\w-]+$/.test(v);

export class Chart {
  private bits: Uint8Array;
  private grid: ReturnType<typeof chartOf>;
  /** 화면과 저장에 적는 글. */
  text: string;
  private fresh = true;

  constructor(private world: World) {
    this.grid = chartOf(world.map);
    this.bits = new Uint8Array(this.grid.cols * this.grid.rows);
    this.text = writeChart(this.bits);
  }

  step(): void {
    if (!this.fresh && this.world.tick % CHART.every) return;
    this.fresh = false;
    for (const e of this.world.party.all()) if (e.hp > 0) this.look(e.x, e.z);
  }

  /** (x, z)에 서서 둘러본다. */
  look(x: number, z: number): void {
    const { cell, cols, rows } = this.grid, map = this.world.map, r = map.cave ? CHART.dim : CHART.far;
    let more = false;
    for (let j = Math.max(0, Math.floor((z - r) / cell)); j <= Math.min(rows - 1, Math.floor((z + r) / cell)); j++)
      for (let i = Math.max(0, Math.floor((x - r) / cell)); i <= Math.min(cols - 1, Math.floor((x + r) / cell)); i++) {
        const k = j * cols + i, cx = (i + 0.5) * cell, cz = (j + 0.5) * cell;
        if (this.bits[k] || Math.hypot(cx - x, cz - z) > r || !this.open(x, z, cx, cz)) continue;
        this.bits[k] = 1;
        more = true;
      }
    if (more) this.text = writeChart(this.bits);
  }

  /** 바위에 막히지 않고 그 칸의 앞까지 눈이 닿는가. */
  private open(x: number, z: number, cx: number, cz: number): boolean {
    const m = this.world.map;
    if (!m.cave) return true;
    const d = Math.hypot(cx - x, cz - z), n = Math.floor(d - CHART.skin);
    for (let i = 1; i <= n; i++) if (inRock(m, x + ((cx - x) * i) / d, z + ((cz - z) * i) / d)) return false;
    return true;
  }

  /** 저장된 것을 읽는다. 지도가 없던 때의 저장이면 해설을 들은 자리들을 가 본 곳으로 친다. */
  load(text: string | undefined, been: boolean): void {
    const bits = text ? readChart(this.world.map, text) : null;
    if (bits) {
      this.bits = bits;
      this.text = text!;
    } else if (been) for (const t of this.world.map.tells ?? []) if (this.world.party.done.has(`~${t.id}`)) this.look(t.x, t.z);
    this.fresh = true;
  }
}
