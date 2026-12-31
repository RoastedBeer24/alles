// 딛고 서는 다리와 부두와 무너진 담의 윗면. 땅의 높이(heightAt)는 다리 밑의 물바닥을 말하므로, 바닥에 깔리는 것과 겨누는 것은 여기에 묻는다.
// 규칙과 화면이 같은 값을 읽는다.

import { type GameMap, heightAt, type Solid, solidTop } from "./map";

/** 윗면이 평평한 발판. 놓인 높이(solid.y)가 곧 윗면이다. */
const DECKS = new Set(["bridge", "hangbridge", "pier", "sluice", "deck", "toppled"]);
/** 널 사이의 틈을 메우는 폭. */
const GAP = [[0, 0], [0.12, 0], [-0.12, 0], [0, 0.12], [0, -0.12]];

interface Deck {
  s: Solid;
  y: number;
  r: number;
  if?: string;
  not?: string;
}
/** 세워진 이야기 표시. 들어 올리는 다리는 내려와 있을 때만 발판이다. */
export type Flags = { has(flag: string): boolean };

const kept = new WeakMap<GameMap, Deck[]>();
const decksOf = (m: GameMap): Deck[] => {
  let list = kept.get(m);
  if (!list) kept.set(m, (list = m.props.flatMap((p) => (DECKS.has(p.kind) && p.solid?.y !== undefined ? [{ s: p.solid, y: p.solid.y, r: p.solid.shape.reach * p.solid.scale, if: p.if, not: p.not }] : []))));
  return list;
};

/** (x, z)에 놓인 발판의 윗면. 없으면 null. */
export function deckAt(m: GameMap, x: number, z: number, flags?: Flags): number | null {
  let top: number | null = null;
  for (const d of decksOf(m)) {
    if (Math.hypot(x - d.s.x, z - d.s.z) > d.r + 0.12 || (d.if && !flags?.has(d.if)) || (d.not && flags?.has(d.not))) continue;
    if ((top === null || d.y > top) && GAP.some(([a, b]) => solidTop(d.s, x + a, z + b) > -0.45)) top = d.y;
  }
  return top;
}

/** (x, z)에서 y쯤의 높이에 있는 몸이 딛는 면: 발판이 있으면 그 윗면, 없으면 땅. y를 주지 않으면 위에서 내려다본 면이다. */
export function footing(m: GameMap, x: number, z: number, y = Infinity, flags?: Flags): number {
  const g = heightAt(m, x, z), d = deckAt(m, x, z, flags);
  return d !== null && d > g && d <= y + 0.7 ? d : g;
}
