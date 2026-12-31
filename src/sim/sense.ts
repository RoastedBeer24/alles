// 눈과 귀: 살아 있는 것은 모두 저마다의 시야와 청각으로만 남을 알아챈다. 적, 주민, 동료 후보, 짐승, 함께 싸우는 동료가 같은 계산을 쓴다.
// 보지도 듣지도 못한 것에는 누구도 반응하지 않는다. 반응을 새로 넣을 때는 거리만 재지 말고 여기에 묻는다.

import { GALE } from "./ashes";
import { heightAt, inRock } from "./map";
import type { Thing } from "./things";
import { eyeOf, HEAR, NIGHT, SNEAK, type Sight } from "./rules";
import { reaches, type Slab, type SlabsAt, upTo } from "./wall";
import { topAt, turnGap, yawOf, type Ent, type World } from "./world";

interface Spot {
  x: number;
  y: number;
  z: number;
}
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 덤불 속에 있으면 이 안에서만 보인다. */
const BUSH_SIGHT = 2.2, SMOKE_SIGHT = 3.6;
/** 사이로 칼도 불길도 드나드는 창살과 쇠격자, 그리고 낮은 광차. */
const BARS = (t: Thing | undefined) => !t || t.kind === "cell" || t.kind === "minecart" || (t.kind === "door" && (t.variant & ~1) === 4);

export class Senses {
  constructor(private world: World) {}

  eye(e: Ent): Sight {
    const s = eyeOf(e.kind, !!e.npc || !!e.mind);
    // 연기 속에서도, 재바람 속에서는 멀리 보지 못한다
    if (this.world.works.heath.smoky(e.x, e.z)) return { ...s, range: s.range * 0.4 };
    return this.world.works.ash.caught(e) ? { ...s, range: s.range * GALE.sight } : s;
  }

  /** b가 a의 시야 각도 안에 있는가. */
  inCone(a: Ent, b: Spot): boolean {
    return Math.abs(turnGap(a.yaw, yawOf(b.x - a.x, b.z - a.z))) < this.eye(a).half;
  }

  /** a의 자리에서 b의 자리가 보이는가. 땅과 물건이 가린다. 방향은 따지지 않는다. */
  clear(a: Spot, b: Spot): boolean {
    const d = gap(a, b), n = Math.ceil(d / 0.3), y0 = a.y + 0.75, y1 = b.y + 0.7;
    for (let i = 1; i < n; i++) {
      const k = i / n, x = a.x + (b.x - a.x) * k, z = a.z + (b.z - a.z) * k, y = y0 + (y1 - y0) * k;
      if (heightAt(this.world.map, x, z) > y || inRock(this.world.map, x, z)) return false;
      if (this.world.blocks(x, z)?.some((q) => !q.shape.soft && topAt(q, x, z) > y)) return false;
    }
    return true;
  }

  /** a에서 b로 칼과 손과 불길이 닿는가. 벽과 닫힌 문이 막고, 부술 수 있는 물건과 쇠창살은 막지 않는다. own은 스스로를 가리지 않는 물건의 id. */
  open(a: Spot, b: Spot, own = 0, high?: number): boolean {
    return reaches(this.world.map, this.slabs(own), a, b, high);
  }
  private slabs(own = 0): SlabsAt {
    const w = this.world, all = w.things.all;
    return (x, z) => w.blocks(x, z)?.filter((q): q is typeof q & Slab => !q.thing || (!!q.tough && q.thing !== own && !BARS(all.get(q.thing))));
  }
  /** a에서 (x, z)로 던진 주문이 벽을 넘지 못하고 멈추는 자리. */
  upTo(a: Spot, x: number, z: number): [number, number] {
    return upTo(this.world.map, this.slabs(), a, x, z, this.world.party.flags);
  }

  /** a의 눈에 b가 들어온다. k는 숨어 다니는 상대에게 줄어드는 거리. */
  sees(a: Ent, b: Ent, k = 1): boolean {
    if (a.slumber || a.nod) return false;
    const d = gap(a, b), veil = this.world.inBush(b.x, b.z, b.y) ? BUSH_SIGHT : this.world.works.heath.smoky(b.x, b.z) ? SMOKE_SIGHT : 99, r = Math.min(veil, this.eye(a).range) * k * (a.mind || a.npc ? this.world.traces.dark(a, b) : 1);
    return d < r && this.inCone(a, b) && this.clear(a, b);
  }

  /** a의 눈에 바닥에 쓰러진 몸 b가 들어온다. 누운 몸은 낮아서 통이나 상자 하나에도 가려진다. */
  spots(a: Ent, b: Ent): boolean {
    if (a.slumber || a.nod) return false;
    const d = gap(a, b), r = (this.world.inBush(b.x, b.z, b.y) ? 1.1 : this.eye(a).range * 0.9) * this.world.traces.dark(a, b);
    return d < r && this.inCone(a, b) && this.clear(a, { x: b.x, y: b.y - 0.5, z: b.z });
  }

  /** b가 내는 소리가 a에게 들린다. quiet면 숨죽이는 데 성공했다. 싸우는 소리는 멀리 간다. */
  hears(a: Ent, b: Ent, quiet = false): boolean {
    // 파도의 울림이 지나는 동안에는 바로 곁의 소리만 들린다
    if (this.world.works.mine.loud) return gap(a, b) < 1.1;
    const eye = this.eye(a), loud = b.swing || (b.task && !["search", "pick", "pocket", "knack"].includes(b.task.kind)) ? HEAR.fight : b.speed < 0.3 ? 0 : b.speed > 4.2 && !b.buffs.has("stride") ? HEAR.run : HEAR.walk;
    // 자는 귀에는 절반쯤만 닿는다. 숨죽인 걸음은 닿지 않는다
    if (a.slumber || a.nod) return !(b.sneak && quiet) && gap(a, b) < Math.max(eye.near, loud * (eye.ears ?? 1)) * NIGHT.near;
    return gap(a, b) < (b.sneak ? eye.near * (quiet ? 0.6 : 1) : Math.max(eye.near, loud * (eye.ears ?? 1)));
  }

  /** 멀리서 다가오는 사람을 알아보고 말을 걸 만한가. 숨어 다니는 사람은 부르지 않는다. */
  notices(a: Ent, b: Ent): boolean {
    return !b.sneak && !a.stunned && !a.slumber && (this.hears(a, b) || (this.inCone(a, b) && this.clear(a, b)));
  }

  /** a가 b를 보거나 들어 알아챌 수 있는가. quiet는 은신 판정의 결과 (숨지 않았으면 false). */
  aware(a: Ent, b: Ent, quiet = false): boolean {
    return this.hears(a, b, quiet) || this.world.works.heath.smells(a, b) || this.sees(a, b, !b.sneak ? 1 : quiet ? SNEAK.sight : SNEAK.fail);
  }
}
