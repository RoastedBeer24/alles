// 걸음: 길 찾기가 알려 준 쪽으로 몸을 옮긴다. 동료와 적이 함께 쓴다.
// 길 찾기는 땅만 본다. 곁의 사람과 불길을 비켜 가고, 뛸 자리에서 뛰고, 걸렸을 때 빠져나오는 일은 여기서 한다.

import { DT } from "./types";
import type { Fight, Spot } from "./fight";
import type { Way } from "./nav";
import { fixed, tough } from "./rules";
import { RUN_SPEED, turnGap, turnTo, type Ent, type World } from "./world";

/** 곧장 갈 수 없을 때 틀어 보는 각도. */
const TURNS = [0, 0.45, -0.45, 0.9, -0.9, 1.35, -1.35];
/** 활과 주문을 쏘기 좋은 거리. */
const NOCK = { min: 3.4, best: 5.4, max: 7 };
/** 돌아가는 길이 이만큼 더 멀면 막은 물건을 부순다 (칸). */
const DETOUR = 6;
/** 이만큼 앞의 사람을 비켜 간다. */
const AHEAD = 1.3;
/** 걸으며 한 틱에 돌아설 수 있는 각도. */
const BEND = 0.45;

export class Legs {
  constructor(private world: World, private fight: Fight) {}

  /** (x, z, y)로 한 걸음 옮긴다. 갈 길이 없으면 null. past는 비켜 가지 않을 상대 (쫓는 적이나 따르는 사람). */
  go(e: Ent, x: number, z: number, y: number, run: boolean, key: number, past = 0): Way | null {
    const way = this.fight.nav.way(key, e.x, e.z, e.y, x, z, y, this.world.climbs.can(e));
    if (!way) return e.jam++, null;
    if (way.climb !== undefined) return this.grip(e, way.climb), way;
    if (way.leap) {
      this.world.leap(e, way.leap.x, way.leap.z, way.leap.low);
      if (!e.grounded) return way;
    }
    this.toward(e, way.dx, way.dz, run, past);
    return way;
  }

  /** 싸울 때의 걸음. 상자나 통이 길을 막아 갈 수 없거나 한참 돌아야 하면, 곧장 가며 부순다. */
  charge(e: Ent, x: number, z: number, y: number, run: boolean, key: number, past = 0): Way | null {
    const f = this.fight, w = this.world, ropes = w.climbs.can(e), way = f.nav.way(key, e.x, e.z, e.y, x, z, y, ropes), crow = Math.hypot(x - e.x, z - e.z);
    if ((way && way.left < crow + DETOUR) || !w.things.all.size) return this.go(e, x, z, y, run, key, past);
    const cut = f.rubble.way(key, e.x, e.z, e.y, x, z, y, ropes);
    if (!cut || (way && way.left < cut.left + DETOUR)) return this.go(e, x, z, y, run, key, past);
    let box = null, near = 1.15;
    for (const t of w.things.all.values()) {
      const d = Math.hypot(t.x - e.x, t.z - e.z);
      if (t.state === "rest" && !tough(t.kind) && !fixed(t.kind) && d < near && Math.abs(t.y - e.y) < 0.9 && ((t.x - e.x) * cut.dx + (t.z - e.z) * cut.dz) / (d || 1) > 0.5) (box = t), (near = d);
    }
    if (box) return f.smash(e, box), cut;
    if (cut.climb !== undefined) return this.grip(e, cut.climb), cut;
    if (cut.leap) {
      w.leap(e, cut.leap.x, cut.leap.z, cut.leap.low);
      if (!e.grounded) return cut;
    }
    this.toward(e, cut.dx, cut.dz, run, past);
    return cut;
  }

  /** 줄을 잡는다. 앞사람이 매달려 있으면 밑에서 기다린다. */
  private grip(e: Ent, gate: number): void {
    e.jam = 0;
    e.input = { ...e.input, mx: 0, mz: 0, run: false };
    this.world.climbs.start(e, gate);
  }

  /** (dx, dz) 쪽으로 걷되, 사람과 불길은 비켜 간다. */
  toward(e: Ent, dx: number, dz: number, run: boolean, past = 0): void {
    const w = this.world;
    // 걸으려는데 나아가지 못한 틱. 오래 걸리면 한동안 옆으로 튼다
    e.jam = e.speed < 0.4 ? e.jam + 1 : Math.max(0, e.jam - 2);
    if (e.veer !== 0) e.veer -= Math.sign(e.veer);
    else if (e.jam > 14 && e.jam % 15 === 0) e.veer = (e.jam / 15 + e.id) % 2 ? 11 : -11;
    const near: Ent[] = [];
    for (const q of w.ents.values()) if (q !== e && q.id !== past && q.hp > 0 && !q.lifted && Math.abs(q.x - e.x) < AHEAD && Math.abs(q.z - e.z) < AHEAD && Math.abs(q.y - e.y) < 0.9) near.push(q);
    const bias = e.veer ? Math.sign(e.veer) * 1.35 : 0, hot = (x: number, z: number) => w.ground.hot(x, z, w.floor(x, z)), burning = hot(e.x, e.z);
    let best = -1e9, bx = dx, bz = dz;
    for (const a of TURNS) {
      const c = Math.cos(a), s = Math.sin(a), mx = dx * c - dz * s, mz = dx * s + dz * c;
      let v = Math.cos(a - bias);
      if (!w.free(e, e.x + mx * 0.2, e.z + mz * 0.2)) {
        if (a !== 0) continue;
        v -= 0.7;
      }
      if (!burning && (hot(e.x + mx * 0.4, e.z + mz * 0.4) || hot(e.x + mx * 0.9, e.z + mz * 0.9))) v -= 1.6;
      for (const q of near) {
        const ox = q.x - e.x, oz = q.z - e.z, d = Math.hypot(ox, oz) || 0.01, on = (ox * mx + oz * mz) / d;
        // 같은 쪽으로 가는 사람은 막지 않는다
        if (on < 0.55 || d > AHEAD || (q.speed > 0.8 && q.input.mx * mx + q.input.mz * mz > 0.6)) continue;
        v -= (AHEAD - d) * on * 1.1;
      }
      if (v > best + 1e-6) (best = v), (bx = mx), (bz = mz);
      // 앞이 트였으면 더 볼 것 없다
      if (a === 0 && !bias && v > 0.99) break;
    }
    [bx, bz] = this.bend(e, bx, bz);
    // 가파른 데서는 달리는 걸음이 턱에 걸린다. 걸어서 오른다
    if (run) {
      const s = RUN_SPEED * e.pace * DT;
      if (!w.free(e, e.x + bx * s, e.z + bz * s) && w.free(e, e.x + bx * s * 0.57, e.z + bz * s * 0.57)) run = false;
    }
    e.input = { ...e.input, mx: bx, mz: bz, run };
  }

  /** 둘러본다: 정해 둔 쪽으로 천천히 돌아선다. 걸으면 그만둔다. */
  scan(e: Ent, pace: number): void {
    if (e.scan === null) return;
    if (e.speed > 0.3 || Math.abs(turnGap(e.yaw, e.scan)) < 0.02) return void (e.scan = null);
    e.yaw = turnTo(e.yaw, e.scan, pace);
  }

  /** 모서리에서 두 갈래를 번갈아 고르며 떨지 않게, 트인 데서는 가던 쪽에서 조금씩만 돌아선다. */
  bend(e: Ent, mx: number, mz: number): [number, number] {
    const w = this.world, was = e.course;
    if (was && w.tick - was.t < 4 && e.speed > 0.5) {
      const from = Math.atan2(was.z, was.x), d = turnGap(from, Math.atan2(mz, mx)), most = e.mode === "combat" ? BEND * 1.6 : BEND;
      if (Math.abs(d) > most) {
        const a = from + Math.sign(d) * most, x = Math.cos(a), z = Math.sin(a), far = RUN_SPEED * DT * 1.5;
        if (w.free(e, e.x + x * far, e.z + z * far) && !w.ground.hot(e.x + x * 0.4, e.z + z * 0.4, w.floor(e.x + x * 0.4, e.z + z * 0.4))) (mx = x), (mz = z);
      }
    }
    e.course = { x: mx, z: mz, t: w.tick };
    return [mx, mz];
  }

  /** 쏠 자리: 상대가 보이고 알맞게 멀다. 높은 데를 좋아하고, 제 편과 겹쳐 서지 않는다. */
  perch(e: Ent, t: Spot, mates: Ent[], threats: Ent[] = []): Spot | null {
    return this.fight.nav.seek(-e.id, e.x, e.z, e.y, 13, (x, z, y, far) => {
      const l = Math.hypot(x - t.x, z - t.z);
      if (l < NOCK.min || l > NOCK.max) return null;
      let v = far * 0.8 + Math.abs(l - NOCK.best) * 0.5 - Math.max(-1, Math.min(2.5, y - t.y)) * 0.8;
      if (mates.some((q) => q !== e && Math.hypot(q.x - x, q.z - z) < 1.1)) v += 2.5;
      for (const q of threats) v += Math.max(0, 3 - Math.hypot(q.x - x, q.z - z)) * 1.2;
      return v;
    }, (x, z, y) => !this.world.ground.hot(x, z, y) && this.fight.sees({ x, z, y }, t));
  }

  /** 숨을 자리: t에게 보이지 않는 가까운 곳. */
  cover(e: Ent, t: Spot): Spot | null {
    return this.fight.nav.seek(-e.id, e.x, e.z, e.y, 9, (x, z, _y, far) => far + Math.abs(Math.hypot(x - t.x, z - t.z) - 4) * 0.2, (x, z, y) => !this.fight.sees(t, { x, z, y }), 90);
  }

  /** (dx, dz) 쪽으로 물러설 수 있으면 그쪽, 막혔으면 가까운 트인 쪽을 고른다. 사방이 막혔으면 null. */
  open(e: Ent, dx: number, dz: number, far = 0.9): [number, number] | null {
    const w = this.world;
    for (const a of TURNS) {
      const c = Math.cos(a), s = Math.sin(a), mx = dx * c - dz * s, mz = dx * s + dz * c, x = e.x + mx * far, z = e.z + mz * far, y = w.floor(x, z);
      if (Math.abs(y - e.y) < 0.6 && w.clear(x, z, y) && w.free(e, e.x + mx * 0.2, e.z + mz * 0.2) && !w.ground.hot(x, z, y)) return [mx, mz];
    }
    return null;
  }
}
