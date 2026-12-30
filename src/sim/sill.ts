// 문턱. 굴의 어귀, 길의 끝, 바닥의 구멍처럼 다른 곳으로 이어지는 자리는 키를 누르지 않고 걸어 들어간다.
// 나서는 쪽으로 걸어 문턱을 넘으면 떠나고, 막 도착해 문턱 위에 선 사람은 한 번 물러서야 다시 나설 수 있다.

import type { Gate } from "./map";
import type { Ent, World } from "./world";

/** 다시 두드려 보는 사이의 틱. */
const KNOCK = 12;
/** 이만큼 물러서야 문턱에서 벗어난 것으로 친다. */
const BACK = 0.4;

/** 한 사람이 밟고 있는 문턱. told는 떠날 수 없는 까닭을 이미 들었다는 뜻, shut은 물러설 때까지 나서지 않는다는 뜻. */
interface Step { gate: number; told: boolean; shut: boolean; wait: number }

export class Sills {
  private on = new Map<number, Step | null>();
  /** 문마다의 문턱: dir이 있으면 그쪽으로 이만큼 나아간 선, 없으면 한가운데에서의 반지름. */
  private lines = new Map<number, number>();

  constructor(private world: World) {}

  /** 걸어 들어가는 문인가. */
  static walks = (g: Gate): boolean => g.r > 0 && !g.climb && !g.ask && !g.stay;

  step(): void {
    const w = this.world, gates = w.map.gates;
    if (!gates?.length) return;
    for (const e of w.party.all()) {
      if (e.bot) {
        this.on.delete(e.id);
        continue;
      }
      const fresh = !this.on.has(e.id), i = gates.findIndex((g, k) => Sills.walks(g) && w.climbs.stands(g) && this.over(e, g, k, this.on.get(e.id)?.gate === k ? BACK : 0));
      let s = this.on.get(e.id) ?? null;
      if (i < 0) s = null;
      else if (s?.gate !== i) s = { gate: i, told: false, shut: fresh, wait: 0 };
      this.on.set(e.id, s);
      if (!s || s.shut || (s.wait > 0 && s.wait--) || !this.heads(e, gates[i])) continue;
      s.wait = KNOCK;
      const n = w.events.length;
      w.depart(e, i, s.told);
      s.told = true;
      if (w.events.slice(n).some((v) => v.kind === "travel")) s.shut = true;
    }
  }

  /** 문턱을 넘어섰는가. slack만큼 너그럽게 본다. */
  private over(e: Ent, g: Gate, i: number, slack: number): boolean {
    const x = e.x - g.x, z = e.z - g.z;
    if (Math.hypot(x, z) > g.r + 2 || Math.abs(this.world.floor(g.x, g.z) - e.y) > 1.6) return false;
    const line = this.line(g, i);
    if (!g.dir) return Math.hypot(x, z) < line + slack;
    return x * g.dir[0] + z * g.dir[1] > line - slack && Math.abs(x * g.dir[1] - z * g.dir[0]) < g.r + slack;
  }

  /** 제 발로 그쪽으로 가고 있는가. */
  private heads(e: Ent, g: Gate): boolean {
    const { mx, mz } = e.input;
    if (Math.hypot(mx, mz) < 0.3 || e.hp <= 0 || e.talk || e.lifted || e.aboard || e.climb || e.tossed || e.hurt > 0 || e.prone > 0) return false;
    return g.dir ? mx * g.dir[0] + mz * g.dir[1] > 0.25 * Math.hypot(mx, mz) : true;
  }

  /** 문이 막다른 벽에 바짝 붙어 있어도 닿도록, 설 수 있는 데까지에서 문턱을 정한다. */
  private line(g: Gate, i: number): number {
    const had = this.lines.get(i);
    if (had !== undefined) return had;
    const w = this.world, y = w.floor(g.x, g.z), stand = (x: number, z: number) => {
      const f = w.floor(x, z);
      return Math.abs(f - y) < 1.6 && w.clear(x, z, f, true);
    };
    let l = g.r;
    if (g.dir) {
      // 가운데와 그 양옆의 세 줄을 따라가 보고, 가장 먼저 막히는 데보다 조금 앞에 긋는다
      const [dx, dz] = g.dir;
      l = 0;
      for (const b of [-0.5, 0, 0.5]) {
        let a = -g.r, on = false;
        for (; a <= g.r; a += 0.1) {
          const ok = stand(g.x + dx * a + dz * b, g.z + dz * a - dx * b);
          if (on && !ok) break;
          on ||= ok;
        }
        if (on) l = Math.min(l, a - 0.45);
      }
      l = Math.max(l, 0.6 - g.r);
    } else {
      for (let a = -g.r; a <= g.r; a += 0.2) for (let b = -g.r; b <= g.r; b += 0.2) if (stand(g.x + a, g.z + b)) l = Math.min(l, Math.hypot(a, b));
      l = Math.min(g.r, l + 0.6);
    }
    this.lines.set(i, l);
    return l;
  }
}
