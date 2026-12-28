// 밀고 들고 던지고 부술 수 있는 물건: 상자, 통, 기름통, 물통, 화염병.
// 가만히 있을 때는 다른 소품과 똑같이 부딪히는 블록이고, 움직이는 동안에는 블록에서 빠져 스스로 날아간다.

import { inBounds, type PropInst } from "./map";
import { HOIST, liftOf, PARRY, THROW } from "./rules";
import type { Shape } from "./shape";
import { DT, type DropState, type ThingKind, type ThingState } from "./types";
import type { Loot } from "./items";
import type { SavedDrop, SavedThing } from "./save";
import type { Block, Ent, World } from "./world";

const G = 16;
/** 미끄러지는 물건의 속도가 틱마다 줄어드는 정도. */
const GRIND = 0.86;
const HP: Record<ThingKind, number> = { crate: 7, barrel: 7, barrelDown: 7, oil: 5, water: 5, flask: 1, body: 1e9 };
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
  /** 들린 몸이면 그 사람의 id. */
  ent: number;
  /** 맵에 적힌 물건 가운데 몇 번째인가. 나중에 생긴 것은 -1. */
  n: number;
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

  /** 맵에 적힌 움직이는 물건. 저장은 이 순서로 물건을 가리킨다. */
  private listed(): PropInst[] {
    return this.world.map.props.filter((p) => p.loose && p.solid);
  }

  spawn(): void {
    this.listed().forEach((p, n) => this.add(p.kind as ThingKind, p.variant, p.solid!.x, p.solid!.z, p.solid!.yaw, p.solid!.shape, n));
  }

  /** 모두 멈춰 있거나 손에 들려 있다. */
  still(): boolean {
    return [...this.all.values()].every((t) => (t.state === "rest" || t.state === "held") && !t.fuse);
  }

  /** 물건을 모두 적는다 (save.ts). 들고 있는 것은 내려놓은 것으로 친다. 쌓인 것은 아래부터 적는다. */
  pack(): { of: number; list: SavedThing[] } {
    const list = [...this.all.values()].filter((t) => t.n >= 0).map((t) => {
      const e = t.state === "held" ? this.world.ents.get(t.by) : null, at = e ? (this.spot(e) ?? e) : t;
      return { y: at.y, row: [t.n, at.x, at.z, t.yaw, t.hp] as SavedThing };
    });
    return { of: this.listed().length, list: list.sort((a, b) => a.y - b.y || a.row[0] - b.row[0]).map((q) => q.row) };
  }

  unpack({ of, list }: { of: number; list: SavedThing[] }, drops: SavedDrop[]): void {
    const props = this.listed(), inside = (x: number, z: number) => inBounds(this.world.map, x, z);
    this.drops = drops.filter((d) => inside(d.x, d.z)).map((d) => ({ id: this.nextId++, x: d.x, y: this.world.floor(d.x, d.z), z: d.z, loot: { ...d.loot, items: [...d.loot.items] } }));
    if (of !== props.length) return;
    this.empty();
    const seen = new Set<number>();
    for (const [n, x, z, yaw, hp] of list) {
      const p = props[n];
      if (!p || seen.has(n) || !inside(x, z) || hp <= 0) continue;
      seen.add(n);
      const t = this.add(p.kind as ThingKind, p.variant, x, z, yaw, p.solid!.shape, n);
      t.hp = Math.min(t.hp, hp);
    }
  }

  private empty(): void {
    for (const t of this.all.values()) this.lift(t);
    this.all.clear();
  }

  /** 처음 놓인 대로 되돌린다. */
  reset(): void {
    this.empty();
    this.drops = [];
    this.spawn();
  }

  add(kind: ThingKind, variant: number, x: number, z: number, yaw: number, shape: Shape, n = -1): Thing {
    const t: Thing = { id: this.nextId++, kind, variant, x, y: this.world.floor(x, z), z, yaw, spin: 0, vx: 0, vy: 0, vz: 0, state: "rest", by: 0, thrown: false, peak: 0, hp: HP[kind], fuse: 0, shape, block: null, ent: 0, n };
    this.all.set(t.id, t);
    if (kind !== "flask" && kind !== "body") this.settle(t);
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

  // ---- 몸 들기: 들린 몸은 손에 든 물건 하나에 매달려 함께 움직인다

  hoist(p: Ent, t: Ent): void {
    const w = this.world, k = this.add("body", 0, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 });
    k.ent = t.id;
    k.peak = 0;
    t.lifted = p.id;
    (t.swing = null), (t.aim = null), (t.task = null), (t.fly = 0), (t.roll = 0), (t.prone = 0), (t.kx = t.kz = 0), (t.vy = 0);
    if (t.hold) this.putDown(t, true);
    this.take(p, k);
    this.haul(k);
    w.fight.cast.drop(t);
  }

  private haul(t: Thing): void {
    const e = this.world.ents.get(t.ent);
    if (!e) return;
    (e.x = t.x), (e.y = t.y), (e.z = t.z), (e.yaw = t.yaw + Math.PI / 2);
  }

  /** 손을 놓았다. 몸은 그 자리에서 제 무게로 떨어진다. */
  private loose(t: Thing): void {
    const w = this.world, e = w.ents.get(t.ent);
    this.remove(t);
    if (!e) return;
    e.lifted = 0;
    e.y = Math.max(t.y, w.floor(t.x, t.z));
    e.grounded = false;
    e.vy = 0;
    e.peak = e.y;
  }

  /** 든 것의 무게에 따라 느려지는 걸음. */
  burden(e: Ent): number {
    const t = this.held(e), b = t && this.world.ents.get(t.ent);
    return b ? THROW.slow * (1.1 - 0.5 * Math.min(1, this.world.fight.weigh(b) / liftOf(e.hero?.abil.str ?? 10, e.buffs.has("rage")))) : THROW.slow;
  }

  /** 들린 채로 이따금 버둥거린다. 이기면 빠져나와 곧바로 선다. */
  private squirm(t: Thing, holder: Ent): boolean {
    const w = this.world, e = w.ents.get(t.ent);
    if (!e) return this.remove(t), true;
    if (e.hp <= 0 || !e.mind || ++t.peak % HOIST.every !== 0 || e.stunned) return false;
    if (w.fight.wrest(holder, e, false)) return false;
    e.mind.wait = 20;
    this.loose(t);
    return true;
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

  /** 발치에 물건을 놓을 자리. */
  private spot(e: Ent): { x: number; y: number; z: number } | null {
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4, Math.PI]) {
      const a = e.yaw + turn, x = e.x - Math.sin(a) * 0.72, z = e.z - Math.cos(a) * 0.72, y = this.world.floor(x, z);
      if (Math.abs(y - e.y) <= 0.6 && this.world.clear(x, z, y)) return { x, y, z };
    }
    return null;
  }

  /** 발치에 내려놓는다. 놓을 자리가 없으면 놓지 않는다. force면 어디든 놓는다. */
  putDown(e: Ent, force = false): boolean {
    const t = this.held(e), w0 = this.world;
    if (!t) return true;
    if (t.kind === "flask") {
      e.flasks++;
      this.remove(t);
      e.hold = 0;
      return true;
    }
    if (t.kind === "body") {
      const a = e.yaw, x = e.x - Math.sin(a) * 0.6, z = e.z - Math.cos(a) * 0.6;
      if (w0.clear(x, z, Math.max(e.y, w0.floor(x, z)))) (t.x = x), (t.z = z), (t.y = e.y + 0.3);
      else (t.x = e.x), (t.z = e.z), (t.y = e.y);
      w0.events.push({ kind: "putDown", tick: w0.tick, by: e.id, what: t.kind, x: t.x, y: e.y, z: t.z });
      this.loose(t);
      e.hold = 0;
      return true;
    }
    const at = this.spot(e);
    if (at) {
      Object.assign(t, at, { yaw: e.yaw });
      e.hold = 0;
      this.settle(t);
      this.world.events.push({ kind: "putDown", tick: this.world.tick, by: e.id, what: t.kind, ...at });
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
        if (t.kind === "body" && !this.squirm(t, e)) this.haul(t);
        continue;
      }
      if (t.state === "slide") this.slide(t);
      else if (t.kind === "body") this.hurl(t);
      else this.fly(t);
    }
  }

  /** 길목에 선 상대. */
  private bump(t: Thing, r: number): Ent | null {
    for (const e of this.world.ents.values()) if (e.hp > 0 && !e.npc && !e.lifted && e.id !== t.by && Math.hypot(e.x - t.x, e.z - t.z) < r && t.y < e.y + 1.1 && t.y > e.y - 0.7) return e;
    return null;
  }

  /** 던져진 몸. 부딪히거나 땅에 닿으면 거기서 떨어진다. */
  private hurl(t: Thing): void {
    const w = this.world, e = w.ents.get(t.ent);
    if (!e) return this.remove(t);
    for (let i = 0; i < 2; i++) {
      t.vy -= (G * DT) / 2;
      const nx = t.x + (t.vx * DT) / 2, nz = t.z + (t.vz * DT) / 2;
      t.y += (t.vy * DT) / 2;
      t.peak = Math.max(t.peak, t.y);
      let hit: Ent | null = null;
      for (const q of w.ents.values()) if (q !== e && q.hp > 0 && !q.npc && !q.safe && !q.lifted && q.id !== t.by && Math.hypot(q.x - t.x, q.z - t.z) < 0.6 && t.y < q.y + 1.1 && t.y > q.y - 0.7) hit = q;
      const fl = w.floor(nx, nz), wall = !w.clear(nx, nz, Math.max(t.y, fl)) || fl > t.y + 0.3;
      if (!wall) (t.x = nx), (t.z = nz);
      if (!hit && !wall && fl <= t.y) continue;
      const { vx, vz, by } = t, drop = t.peak - Math.min(t.y, w.floor(t.x, t.z)), prop = this.near(t.x + (vx / 20), t.z + (vz / 20), Math.max(e.y - HAND, w.floor(t.x, t.z)), 0.8);
      t.y = Math.max(t.y, w.floor(t.x, t.z));
      this.haul(t);
      this.loose(t);
      if (prop) this.hurt(prop, 6, by, vx, vz);
      w.events.push({ kind: "knock", tick: w.tick, by, what: "body", x: t.x, y: t.y, z: t.z, dx: 0, dz: 0 });
      return w.fight.slam(by, e, hit, drop, vx, vz);
    }
    t.yaw += 0.5;
    this.haul(t);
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
    return [...this.all.values()].filter((t) => t.kind !== "body").map((t) => ({ id: t.id, kind: t.kind, variant: t.variant, x: t.x, y: t.y, z: t.z, yaw: t.yaw, spin: t.spin, by: t.state === "held" ? t.by : 0, lit: t.fuse > 0 }));
  }
}
