// 맵에 놓인 돌과 통나무. 손대기 전에는 다른 소품처럼 박혀 있고, 들거나 밀면 그때부터 움직이는 물건(things.ts)이 된다.
// 수백 개나 되므로 처음부터 움직이는 물건으로 두지 않는다. 그 사이의 것은 번호를 음수(-1 - 맵의 몇 번째 소품)로 적는다.

import { heightAt, type GameMap } from "./map";
import { BULK } from "./rules";
import type { ThingKind, ThingState } from "./types";

const known = new WeakMap<GameMap, ThingState[]>();
/** 맵에 박힌 돌과 통나무 모두. */
export function wildOf(map: GameMap): ThingState[] {
  let list = known.get(map);
  if (!list) {
    list = map.props.flatMap((p, i) => {
      const bulk = BULK[p.kind], s = p.solid;
      return bulk && s && !p.loose ? [{ id: -1 - i, kind: p.kind as ThingKind, variant: p.variant % bulk.length, x: s.x, y: s.y ?? heightAt(map, s.x, s.z), z: s.z, yaw: s.yaw, spin: 0, by: 0, lit: false, char: 0, from: i }] : [];
    });
    known.set(map, list);
  }
  return list;
}

/** (x, z)에서 far 안에 아직 박혀 있는 것. things는 이미 움직이는 물건들이다. */
export function wildNear(map: GameMap, things: Iterable<{ from: number }>, x: number, z: number, far: number): ThingState[] {
  const near = wildOf(map).filter((t) => Math.abs(t.x - x) <= far && Math.abs(t.z - z) <= far);
  if (!near.length) return near;
  const gone = new Set<number>();
  for (const t of things) if (t.from >= 0) gone.add(t.from);
  return near.filter((t) => !gone.has(t.from));
}
