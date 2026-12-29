// 다 놓은 소품을 땅에 앉힌다. 맵을 만든 뒤 한 번만 부른다 (index.ts).

import { heightAt, type GameMap } from "../sim/map";
import type { Shape } from "../sim/shape";

/** 비탈에 서면 밑동의 낮은 쪽이 뜨는 것들. 그만큼 땅에 묻는다. */
const ROOTED = new Set(["rock", "bush", "pine", "broadleaf", "autumn", "snag", "fade", "buried", "dune", "stalagmite", "stump", "tent", "tallgrass", "tor", "hidetent", "howl"]);
/** 묻는 깊이의 한도 (칸). */
const DEEP = 0.5;
/** 끝을 겹쳐 잇는 것들. 똑같은 평면에 서면 겹친 자리가 깜빡인다. */
const LINKED = new Set(["fence", "palisade", "hangbridge", "barrier", "stallrail", "ironbars", "cwall", "rwall"]);
const HAIR = 0.002;

/** 땅에 닿는 블록들의 귀퉁이 (모양의 좌표). */
const FEET = new Map<Shape, [number, number][]>();
function feet(s: Shape): [number, number][] {
  let out = FEET.get(s);
  if (!out) {
    out = [];
    for (const { m, c, h } of s.boxes)
      for (let i = 0; i < 8; i++) {
        const p = [i & 1 ? h[0] : -h[0], i & 2 ? h[1] : -h[1], i & 4 ? h[2] : -h[2]], at = [0, 1, 2].map((k) => c[k] + m[k] * p[0] + m[3 + k] * p[1] + m[6 + k] * p[2]);
        if (at[1] < 0.1) out.push([at[0], at[2]]);
      }
    // 바깥쪽 여덟 귀퉁이면 넉넉하다
    out = [0, 1, 2, 3, 4, 5, 6, 7].flatMap((k) => {
      const a = (k * Math.PI) / 4, best = out!.reduce<[number, number] | null>((b, q) => (!b || q[0] * Math.cos(a) + q[1] * Math.sin(a) > b[0] * Math.cos(a) + b[1] * Math.sin(a) ? q : b), null);
      return best ? [best] : [];
    });
    FEET.set(s, out);
  }
  return out;
}

export function seat(map: GameMap): GameMap {
  map.props.forEach((p, i) => {
    const at = p.place, s = p.solid;
    if (!at || p.loose) return;
    if (ROOTED.has(p.kind) && s && at.y === undefined) {
      const y = heightAt(map, at.x, at.z), c = Math.cos(at.yaw) * at.scale, n = Math.sin(at.yaw) * at.scale;
      const low = Math.min(...feet(s.shape).map(([x, z]) => heightAt(map, at.x + c * x + n * z, at.z - n * x + c * z)));
      if (y - low > 0.02) at.y = s.y = Math.max(y - DEEP, low);
    } else if (LINKED.has(p.kind)) {
      const k = (i % 3) * HAIR, y = (at.y ?? heightAt(map, at.x, at.z)) + k;
      at.x += Math.sin(at.yaw) * k;
      at.z += Math.cos(at.yaw) * k;
      at.y = y;
      if (s) Object.assign(s, { x: at.x, z: at.z, y });
    }
  });
  return map;
}
