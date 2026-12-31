// 사이가 트였는가: 칼, 폭발, 손, 불은 벽을 지나지 못한다. 보이는 것(sense.ts의 clear)과 달리 실제 높이로 재므로 낮은 울타리나 계산대 너머로는 닿는다.
// 판정하는 쪽(sense.ts)과 미리 보여 주는 쪽(src/ui/aim.ts)이 같은 계산을 쓴다.

import { type Flags, footing } from "./deck";
import { heightAt, inRock, type GameMap, type Solid, solidTop } from "./map";
import { BULK } from "./rules";

interface Spot {
  x: number;
  y: number;
  z: number;
}
export type Slab = Solid & { baseY: number };
export type SlabsAt = (x: number, z: number) => Iterable<Slab> | undefined;

/** 손과 칼과 불길이 지나는 높이, 재는 간격, 모서리에 살짝 걸린 것을 봐주는 폭. */
const HIGH = 0.75, STEP = 0.1, SIDE = 0.22;

function ray(m: GameMap, at: SlabsAt, a: Spot, b: Spot, ox: number, oz: number, high: number): boolean {
  const dx = b.x + ox - a.x, dz = b.z + oz - a.z, n = Math.ceil(Math.hypot(dx, dz) / STEP), y0 = a.y + high, dy = b.y - a.y;
  for (let i = 1; i < n; i++) {
    const k = i / n, x = a.x + dx * k, z = a.z + dz * k, y = y0 + dy * k;
    if (heightAt(m, x, z) > y || inRock(m, x, z)) return false;
    for (const q of at(x, z) ?? []) if (!q.shape.soft && q.baseY < y && q.baseY + solidTop(q, x, z) > y) return false;
  }
  return true;
}

/** a에서 b로 칼이나 불길이 닿는가. 곧은 선이 막혀도 몸의 한쪽이라도 드러나 있으면 닿는다. */
export function reaches(m: GameMap, at: SlabsAt, a: Spot, b: Spot, high = HIGH): boolean {
  if (ray(m, at, a, b, 0, 0, high)) return true;
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  if (l < 0.05) return true;
  const px = (-(b.z - a.z) / l) * SIDE, pz = ((b.x - a.x) / l) * SIDE;
  return ray(m, at, a, b, px, pz, high) || ray(m, at, a, b, -px, -pz, high);
}

/** a에서 (x, z)로 가다가 벽에 막히면 그 앞에서 멈춘 자리. 가리킨 바닥에 터뜨리는 주문이 쓴다. */
export function upTo(m: GameMap, at: SlabsAt, a: Spot, x: number, z: number, flags?: Flags): [number, number] {
  const n = Math.ceil(Math.hypot(x - a.x, z - a.z) / 0.25);
  for (let i = n; i > 0; i--) {
    const px = a.x + ((x - a.x) * i) / n, pz = a.z + ((z - a.z) * i) / n;
    if (reaches(m, at, a, { x: px, y: footing(m, px, pz, a.y + 1, flags), z: pz })) return [px, pz];
  }
  return [a.x, a.z];
}

const kept = new WeakMap<GameMap, SlabsAt>();
/** 맵에 처음부터 서 있는 벽과 큰 물건만 담은 칸. 손님의 화면에는 규칙의 세계가 없으므로 이것으로 미리 본다. */
export function slabsOf(m: GameMap): SlabsAt {
  const old = kept.get(m);
  if (old) return old;
  const grid = new Map<number, Slab[]>(), key = (x: number, z: number) => Math.floor(z) * 4096 + Math.floor(x);
  for (const p of m.props) {
    const s = p.solid;
    if (!s || p.loose || p.if || p.not || s.shape.soft || BULK[p.kind]) continue;
    const b: Slab = { ...s, baseY: s.y ?? heightAt(m, s.x, s.z) }, r = s.shape.reach * s.scale;
    for (let z = Math.floor(s.z - r); z <= Math.floor(s.z + r); z++)
      for (let x = Math.floor(s.x - r); x <= Math.floor(s.x + r); x++) {
        const k = key(x, z), list = grid.get(k);
        if (list) list.push(b);
        else grid.set(k, [b]);
      }
  }
  const at: SlabsAt = (x, z) => grid.get(key(x, z));
  kept.set(m, at);
  return at;
}
