// 밀고 들고 던지고 부술 수 있는 물건: 상자, 통, 기름통, 물통, 화염병.
// 가만히 있을 때는 다른 소품과 똑같이 부딪히는 블록이고, 움직이는 동안에는 블록에서 빠져 스스로 날아간다.

import { type PropInst } from "./map";
import { PARRY, THROW } from "./rules";
import type { Shape } from "./shape";
import { DT, type DropState, type ThingKind, type ThingState } from "./types";
import type { Loot } from "./items";
import type { Block, Ent, World } from "./world";

const G = 16;
/** 미끄러지는 물건의 속도가 틱마다 줄어드는 정도. */
const GRIND = 0.86;
const HP: Record<ThingKind, number> = { crate: 7, barrel: 7, barrelDown: 7, oil: 5, water: 5, flask: 1 };
/** 던진 것이 손을 떠나는 높이. */
export const HAND = 1.05;

export interface Thing {
  id: number;
  kind: ThingKind;
  variant: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  spin: number;
  vx: number;
  vy: number;
  vz: number;
  state: "rest" | "slide" | "fly" | "held";
  /** 들고 있거나 마지막으로 움직인 사람. */
  by: number;
  /** 던진 것이면 닿는 순간 부서진다. */
  thrown: boolean;
  peak: number;
  hp: number;
  /** 불이 붙어 터지기까지 남은 틱. */
  fuse: number;
  shape: Shape;
  block: Block | null;
}

/** 손에서 (dx, dz)만큼 떨어지고 rise만큼 높은 곳에 닿는 첫 속도와 걸리는 시간(초). 미리 보는 곡선도 같은 식을 쓴다. */
export function lob(dx: number, dz: number, rise: number): { vx: number; vy: number; vz: number; time: number } {
  const time = Math.max(0.32, Math.hypot(dx, dz) / THROW.speed);
  return { vx: dx / time, vz: dz / time, vy: rise / time + (G * time) / 2, time };
}
/** t초 뒤의 자리. */
export const lobAt = (v: ReturnType<typeof lob>, t: number): [number, number, number] => [v.vx * t, v.vy * t - (G * t * t) / 2, v.vz * t];

export class Things {
  readonly all = new Map<number, Thing>();
  drops: (DropState & { loot: Loot })[] = [];
  private nextId = 1;

  constructor(private world: World) {}

  spawn(props: PropInst[]): void {
    for (const p of props) if (p.loose && p.solid) this.add(p.kind as ThingKind, p.variant, p.solid.x, p.solid.z, p.solid.yaw, p.solid.shape);
  }

  /** 처음 놓인 대로 되돌린다. */
  reset(): void {
    for (const t of this.all.values()) this.lift(t);
    this.all.clear();
    this.drops = [];
    this.spawn(this.world.map.props);
  }

  add(kind: ThingKind, variant: number, x: number, z: number, yaw: number, shape: Shape): Thing {
    const t: Thing = { id: this.nextId++, kind, variant, x, y: this.world.floor(x, z), z, yaw, spin: 0, vx: 0, vy: 0, vz: 0, state: "rest", by: 0, thrown: false, peak: 0, hp: HP[kind], fuse: 0, shape, block: null };
    this.all.set(t.id, t);
    if (kind !== "flask") this.settle(t);
    return t;
  }

  /** 땅에 놓아 블록으로 만든다. */
  private settle(t: Thing): void {
    t.state = "rest";
    t.vx = t.vy = t.vz = t.spin = 0;
    t.thrown = false;
    t.block = { x: t.x, z: t.z, yaw: t.yaw, scale: 1, shape: t.shape, baseY: t.y, thing: t.id };
    this.world.addBlock(t.block);
  }

  /** 블록에서 빼낸다. */
  private lift(t: Thing): void {
    if (t.block) this.world.removeBlock(t.block);
    t.block = null;
  }

  private remove(t: Thing): void {
    this.lift(t);
    this.all.delete(t.id);
    const e = this.world.ents.get(t.by);
    if (e?.hold === t.id) e.hold = 0;
  }

  /** (x, z)에서 far 안의, (ax, az)에 가까운 놓인 물건. */
  near(x: number, z: number, y: number, far: number, ax = x, az = z): Thing | null {
    let best: Thing | null = null, score = 1e9;
    for (const t of this.all.values()) {
      if (t.state !== "rest" || Math.hypot(t.x - x, t.z - z) > far || Math.abs(t.y - y) > 1.1) continue;
      const s = Math.hypot(t.x - ax, t.z - az);
      if (s < score) (score = s), (best = t);
    }
    return best;
  }

  held(e: Ent): Thing | null {
    return (e.hold && this.all.get(e.hold)) || null;
  }

  take(e: Ent, t: Thing): void {
    this.lift(t);
    t.state = "held";
    t.by = e.id;
    e.hold = t.id;
    this.world.events.push({ kind: "grab", tick: this.world.tick, by: e.id, what: t.kind, x: e.x, y: e.y, z: e.z });
  }

  /** 발치에 내려놓는다. 놓을 자리가 없으면 놓지 않는다. force면 어디든 놓는다. */
  putDown(e: Ent, force = false): boolean {
    const t = this.held(e);
    if (!t) return true;
    if (t.kind === "flask") {
      e.flasks++;
      this.remove(t);
      e.hold = 0;
      return true;
    }
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
      const a = e.yaw + turn, x = e.x - Math.sin(a) * 0.72, z = e.z - Math.cos(a) * 0.72, y = this.world.floor(x, z);
      if (Math.abs(y - e.y) > 0.6 || !this.world.clear(x, z, y)) continue;
      (t.x = x), (t.z = z), (t.y = y), (t.yaw = e.yaw);
      e.hold = 0;
      this.settle(t);
      this.world.events.push({ kind: "putDown", tick: this.world.tick, by: e.id, what: t.kind, x, y, z });
      return true;
    }
    if (force) {
      e.hold = 0;
      (t.x = e.x), (t.z = e.z), (t.y = e.y);
      this.settle(t);
    }
    return force;
  }

  /** 든 것을 (ax, az)로 던진다. */
  toss(e: Ent, ax: number, az: number): void {
    const t = this.held(e);
    if (!t) return;
    const [x, z] = this.world.fight.tossSpot(e, ax, az), v = lob(x - e.x, z - e.z, this.world.floor(x, z) - (e.y + HAND));
    e.hold = 0;
    Object.assign(t, { state: "fly", x: e.x, y: e.y + HAND, z: e.z, vx: v.vx, vy: v.vy, vz: v.vz, thrown: true, peak: e.y + HAND, by: e.id });
    this.world.events.push({ kind: "toss", tick: this.world.tick, by: e.id, what: t.kind, x: e.x, y: e.y + HAND, z: e.z });
  }

  /** 바닥을 따라 dist만큼 밀려나게 한다. */
  push(t: Thing, dx: number, dz: number, dist: number, by: number): void {
    this.lift(t);
    t.state = "slide";
    t.by = by;
    t.vx = dx * dist * (1 - GRIND);
    t.vz = dz * dist * (1 - GRIND);
    this.world.events.push({ kind: "knock", tick: this.world.tick, by, what: t.kind, x: t.x, y: t.y, z: t.z, dx, dz });
  }

  /** 얻어맞는다. */
  hurt(t: Thing, dmg: number, by: number, dx = 0, dz = 0): void {
    t.hp -= dmg;
    if (t.hp <= 0) return this.shatter(t, by, null);
    this.world.events.push({ kind: "knock", tick: this.world.tick, by, what: t.kind, x: t.x, y: t.y, z: t.z, dx, dz });
  }

  /** 불이 닿았다. 기름통은 잠깐 뒤에 터진다. */
  ignite(t: Thing, by: number): void {
    if (t.kind === "oil" && !t.fuse) (t.fuse = 9), by && (t.by = t.state === "held" ? t.by : by);
  }

  /** 부서진다. hit은 던져서 바로 맞힌 상대. */
  shatter(t: Thing, by: number, hit: Ent | null): void {
    if (!this.all.has(t.id)) return;
    const w = this.world, { x, y, z } = t, thrown = t.thrown;
    this.remove(t);
    w.events.push({ kind: "shatter", tick: w.tick, by, what: t.kind, x, y, z });
    if (thrown && t.kind !== "flask") w.fight.crash(by, hit, x, z, y, t.vx, t.vz);
    if (t.kind === "oil") w.ground.add("oil", x, z, 1.8, 60 * 30, by);
    else if (t.kind === "water") w.ground.add("water", x, z, 1.9, 60 * 30, by);
    else if (t.kind === "flask") w.fight.flame(x, z, 1.2, by);
    else {
      const loot = w.fight.crateLoot();
      if (loot) this.drops.push({ id: this.nextId++, x, y: w.floor(x, z), z, loot });
    }
  }

  step(): void {
    const w = this.world;
    for (const t of [...this.all.values()]) {
      if (t.fuse > 0 && --t.fuse === 0) {
        const { x, z } = t, by = t.by;
        this.remove(t);
        w.fight.explode(x, z, by);
        continue;
      }
      if (t.state === "rest") {
        // 딛고 있던 것이 치워졌으면 떨어진다
        if ((w.tick + t.id) % 10 === 0) {
          this.lift(t);
          const fl = w.floor(t.x, t.z);
          if (t.y - fl > 0.05) Object.assign(t, { state: "fly", thrown: false, peak: t.y, vy: 0 });
          else (t.block = { x: t.x, z: t.z, yaw: t.yaw, scale: 1, shape: t.shape, baseY: t.y, thing: t.id }), w.addBlock(t.block, false);
        }
        continue;
      }
      if (t.state === "held") {
        const e = w.ents.get(t.by);
        if (!e || e.hp <= 0) {
          if (e) this.putDown(e, true);
          else this.remove(t);
          continue;
        }
        (t.x = e.x), (t.y = e.y + HAND), (t.z = e.z), (t.yaw = e.yaw);
        continue;
      }
      if (t.state === "slide") this.slide(t);
      else this.fly(t);
    }
  }

  /** 길목에 선 상대. */
  private bump(t: Thing, r: number): Ent | null {
    for (const e of this.world.ents.values()) if (e.hp > 0 && e.id !== t.by && Math.hypot(e.x - t.x, e.z - t.z) < r && t.y < e.y + 1.1 && t.y > e.y - 0.7) return e;
    return null;
  }

  private slide(t: Thing): void {
    const w = this.world, nx = t.x + t.vx, nz = t.z + t.vz, l = Math.hypot(t.vx, t.vz);
    if (l < 0.012) return this.settle(t);
    const fl = w.floor(nx, nz);
    if (fl - t.y > 0.28 || !w.clear(nx, nz, t.y)) return this.settle(t);
    (t.x = nx), (t.z = nz);
    const e = l > 0.05 ? this.bump(t, 0.6) : null;
    if (e) {
      w.fight.ram(t.by, e, t.vx / l, t.vz / l, l);
      t.vx *= 0.3;
      t.vz *= 0.3;
    }
    t.vx *= GRIND;
    t.vz *= GRIND;
    if (t.y - fl > 0.25) Object.assign(t, { state: "fly", thrown: false, peak: t.y, vx: t.vx / DT, vz: t.vz / DT, vy: 0 });
    else t.y = fl;
  }

  private fly(t: Thing): void {
    const w = this.world;
    // 두 번에 나눠 움직여 얇은 것을 뚫고 지나가지 않게 한다
    for (let i = 0; i < 2; i++) {
      t.vy -= (G * DT) / 2;
      const nx = t.x + (t.vx * DT) / 2, nz = t.z + (t.vz * DT) / 2;
      t.y += (t.vy * DT) / 2;
      t.peak = Math.max(t.peak, t.y);
      t.spin += (t.thrown ? 7 : 3) * (DT / 2);
      const e = this.bump(t, 0.5);
      if (e && e.parry > 0 && t.thrown) {
        // 받아치면 던진 쪽으로 돌아간다
        e.parry = 0;
        e.parried = PARRY.pose;
        (t.by = e.id), (t.vx = -t.vx), (t.vz = -t.vz), (t.vy = Math.abs(t.vy) + 2);
        continue;
      }
      if (e && !e.safe) return t.thrown ? this.shatter(t, t.by, e) : (w.fight.ram(t.by, e, 0, 1, 0.3), this.shatter(t, t.by, null));
      const fl = w.floor(nx, nz);
      if (fl > t.y || !w.clear(nx, nz, Math.max(t.y, fl))) {
        // 땅이나 벽에 닿았다
        if (fl <= t.y + 0.3) (t.x = nx), (t.z = nz);
        t.y = Math.max(t.y, w.floor(t.x, t.z));
        if (t.thrown || t.peak - t.y > 1) return this.shatter(t, t.by, null);
        t.y = w.floor(t.x, t.z);
        return this.settle(t);
      }
      (t.x = nx), (t.z = nz);
    }
  }

  states(): ThingState[] {
    return [...this.all.values()].map((t) => ({ id: t.id, kind: t.kind, variant: t.variant, x: t.x, y: t.y, z: t.z, yaw: t.yaw, spin: t.spin, by: t.state === "held" ? t.by : 0, lit: t.fuse > 0 }));
  }
}
