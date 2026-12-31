// 밀고 들고 던지고 부술 수 있는 물건: 상자, 통, 기름통, 물통, 화염병. 돌과 통나무는 손댄 뒤로만 여기에 든다 (boulders.ts).
// 가만히 있을 때는 다른 소품과 똑같이 부딪히는 블록이고, 움직이는 동안에는 블록에서 빠져 스스로 날아간다.

import { pickThing } from "./aim";
import { mighty } from "./fight";
import { currentAt } from "./flow";
import { heightAt, inBounds, type PropInst } from "./map";
import { fixed, heft, HOIST, isBeast, liftOf, massOf, PARRY, PHYS, small, THROW, tossDice, tough } from "./rules";
import { wildNear, wildOf } from "./boulders";
import { type Shape, shapeTop, TALL } from "./shape";
import { DT, type DropState, type ThingKind, type ThingState } from "./types";
import { type ItemId, ITEMS, type Loot } from "./items";
import type { SavedDrop, SavedThing } from "./save";
import { topAt, turnTo, yawOf, type Block, type Ent, type World } from "./world";

const G = PHYS.gravity;
/** 누운 통의 반지름. */
const ROUND = 0.2;
const TURN = Math.PI * 2;
const clamp = (v: number, k: number): number => Math.max(-k, Math.min(k, v));
const HP: Record<ThingKind, number> = { crate: 7, barrel: 7, barrelDown: 7, oil: 5, water: 5, flask: 1, pebble: 1, vial: 1, arm: 1, body: 1e9, rock: 1e9, log: 1e9, drum: 12, dam: 18, cell: 18, door: 22, shoring: 16, minecart: 1e9 };
/** 돌벽과 쇠로 된 것은 나무 문보다 질기다: 쇠격자, 금 간 벽, 풀무의 바퀴. */
const DOORS: Record<number, number> = { 4: 34, 6: 44, 8: 38 };
/** 물에 뜨는 것. 물이 가득 든 통은 가라앉는다. */
const FLOATS: ReadonlySet<ThingKind> = new Set<ThingKind>(["crate", "barrel", "barrelDown", "oil", "log"]);
/** 불이 옮겨붙어 타는 것과, 옮겨붙기까지 달궈지는 틱, 다 타는 틱, 불길의 반지름. */
/** 이보다 빠르게 빠져나가는 것 위에서는 함께 가지 못하고 떨어진다 (초속). */
const CARRY = 2.6;
const WOOD: ReadonlySet<ThingKind> = new Set<ThingKind>(["crate", "barrel", "barrelDown"]);
const BURN = { catch: 45, ticks: 6 * 30, r: 0.42 };
/** 상자와 통의 밑동 가장자리. */
const RIM = [[0.24, 0.24], [0.24, -0.24], [-0.24, 0.24], [-0.24, -0.24], [0.24, 0], [-0.24, 0], [0, 0.24], [0, -0.24]];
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
  /** 앞으로 구른 각도. */
  spin: number;
  /** 바닥에서 맴도는 빠르기 (라디안/초). 한쪽으로 치우쳐 밀리면 생긴다. */
  twist: number;
  vx: number;
  vy: number;
  vz: number;
  state: "rest" | "slide" | "fly" | "held";
  /** 들고 있거나 마지막으로 움직인 사람. */
  by: number;
  /** 사람이 던져 아직 어디에도 닿지 않았다. */
  thrown: boolean;
  /** 이번에 움직이며 부딪힌 사람. 한 사람을 잇달아 치지 않는다. */
  met: number;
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
  /** 맵에 박혀 있던 돌이나 통나무면 몇 번째 소품이었나. 아니면 -1. */
  from: number;
  /** 부서지거나 열리면 서는 깃발. 이야기에서 이 깃발이 먼저 서도 부서진다. */
  flag: string;
  /** 문이 열린 우리. */
  open: boolean;
  /** 던지려고 뽑아 든 무기. */
  item?: ItemId;
  /** 실려 있는 광차의 id. 바닥에 있으면 0. */
  on: number;
  /** 무엇에 얹혀 함께 갈 때, 그것에서 떨어진 자리. */
  ox: number;
  oy: number;
  oz: number;
  /** 딛고 있던 것이 치워졌는지 바로 살핀다. */
  wake: boolean;
  /** 낀 채로 움직이지 못한 틱. */
  jam: number;
  /** 기울어 넘어간 횟수. 좁은 틈에서 끝없이 흔들리지 않게 센다. */
  tips: number;
  /** 타고 있다. char는 탄 틱, heat는 곁불에 달궈진 틱, (fx, fz)는 마지막으로 불길을 놓은 자리. */
  lit: boolean;
  char: number;
  heat: number;
  fx: number;
  fz: number;
  /** 사람이 여닫는 집의 문. */
  hinge: boolean;
  /** 열린 뒤의 모양. */
  ajar: Shape | null;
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
  /** own은 던진 무기의 주인. 밟고 지나가면 도로 집는다. */
  drops: (Omit<DropState, "arm"> & { loot: Loot; own?: number; /** 떨어지는 빠르기. */ vy?: number })[] = [];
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
  pack(): { of: number; list: SavedThing[]; wild?: SavedThing[] } {
    const where = (t: Thing) => {
      const e = t.state === "held" ? this.world.ents.get(t.by) : null;
      return e ? (this.spot(e) ?? e) : t;
    };
    const list = [...this.all.values()].filter((t) => t.n >= 0).map((t) => {
      const at = where(t);
      return { y: at.y, row: [t.n, at.x, at.z, t.yaw, t.hp, ...(t.char ? [t.lit ? -t.char : t.char] : [])] as SavedThing };
    });
    // 돌은 본래 있던 자리로 알아본다. 같은 땅의 다른 모습(low)에서는 소품의 차례가 다르다
    const wild = [...this.all.values()].filter((t) => t.from >= 0).map((t): SavedThing => {
      const b = this.world.wild.get(t.from)!, at = where(t);
      return [b.x, b.z, at.x, at.z, t.yaw];
    });
    return { of: this.listed().length, list: list.sort((a, b) => a.y - b.y || a.row[0] - b.row[0]).map((q) => q.row), ...(wild.length ? { wild } : {}) };
  }

  unpack({ of, list, wild = [] }: { of: number; list: SavedThing[]; wild?: SavedThing[] }, drops: SavedDrop[]): void {
    const props = this.listed(), inside = (x: number, z: number) => inBounds(this.world.map, x, z);
    this.drops = drops.filter((d) => inside(d.x, d.z)).map((d) => ({ id: this.nextId++, x: d.x, y: this.world.floor(d.x, d.z), z: d.z, loot: { ...d.loot, items: [...d.loot.items] } }));
    this.empty();
    for (const [ox, oz, x, z, yaw] of wild) {
      const q = wildOf(this.world.map).find((t) => Math.hypot(t.x - ox, t.z - oz) < 0.05), t = q && inside(x, z) ? this.pluck(q.id) : null;
      if (!t) continue;
      this.lift(t);
      (t.x = x), (t.z = z), (t.yaw = yaw), (t.y = this.bed(t.kind, x, z));
      this.settle(t);
    }
    if (of !== props.length) return this.spawn();
    const seen = new Set<number>();
    for (const [n, x, z, yaw, hp, char = 0] of list) {
      const p = props[n];
      if (!p || seen.has(n) || !inside(x, z) || hp <= 0) continue;
      seen.add(n);
      const t = this.add(p.kind as ThingKind, p.variant, x, z, yaw, p.solid!.shape, n);
      t.hp = Math.min(t.hp, hp);
      if (char && WOOD.has(t.kind)) (t.char = Math.min(BURN.ticks - 1, Math.round(Math.abs(char)))), (t.lit = char < 0);
    }
  }

  private empty(): void {
    for (const t of this.all.values()) this.lift(t), this.bury(t);
    this.all.clear();
  }

  // ---- 맵에 박힌 돌과 통나무 (boulders.ts)

  /** (x, z)에서 far 안에 박혀 있는 것. */
  wild(x: number, z: number, far: number): ThingState[] {
    return wildNear(this.world.map, this.all.values(), x, z, far);
  }

  /** 박혀 있던 것을 움직이는 물건으로 만든다. id는 음수의 번호. */
  pluck(id: number): Thing | null {
    const q = wildOf(this.world.map).find((t) => t.id === id), b = q && this.world.wild.get(q.from);
    if (!q || !b || [...this.all.values()].some((t) => t.from === q.from)) return null;
    this.world.removeBlock(b);
    const t = this.add(q.kind, q.variant, q.x, q.z, q.yaw, b.shape);
    t.from = q.from;
    return t;
  }

  /** 본래의 자리에 도로 박는다. */
  private bury(t: Thing): void {
    const b = this.world.wild.get(t.from);
    if (b) this.world.addBlock(b);
  }

  /** 처음 놓인 대로 되돌린다. */
  reset(): void {
    this.empty();
    this.drops = [];
    this.spawn();
  }

  add(kind: ThingKind, variant: number, x: number, z: number, yaw: number, shape: Shape, n = -1): Thing {
    const p = n >= 0 ? this.listed()[n] : null;
    const t: Thing = { id: this.nextId++, kind, variant, x, y: this.bed(kind, x, z), z, yaw, spin: 0, twist: 0, vx: 0, vy: 0, vz: 0, state: "rest", by: 0, thrown: false, met: 0, peak: 0, hp: (kind === "door" && DOORS[variant]) || HP[kind], fuse: 0, on: 0, shape, block: null, ent: 0, n, from: -1, flag: p?.flag ?? "", open: false, ox: 0, oy: 0, oz: 0, wake: false, jam: 0, tips: 0, lit: false, char: 0, heat: 0, fx: 0, fz: 0, hinge: !!p?.hinge, ajar: p?.ajar ?? null };
    this.all.set(t.id, t);
    // 집의 문은 열어 두고 산다
    if (t.hinge) return this.unbar(t), t;
    if (!small(kind) && kind !== "body") this.settle(t);
    return t;
  }

  /** 물건이 놓이는 높이: 바닥, 또는 뜨는 물건이면 물 위. */
  private bed(kind: ThingKind, x: number, z: number): number {
    const fl = this.world.floor(x, z), wl = this.world.level;
    return wl !== null && FLOATS.has(kind) && heightAt(this.world.map, x, z) < wl ? Math.max(fl, wl - PHYS.sink) : fl;
  }

  /** 땅에 놓아 블록으로 만든다. */
  private settle(t: Thing): void {
    t.state = "rest";
    t.vx = t.vy = t.vz = t.met = t.twist = t.jam = 0;
    // 누운 통은 구르다 멈춘 그대로 둔다
    if (t.kind !== "barrelDown") t.spin = 0;
    t.thrown = false;
    t.block = this.mold(t);
    this.world.addBlock(t.block);
  }
  private mold(t: Thing): Block {
    return { x: t.x, z: t.z, yaw: t.yaw, scale: 1, shape: t.shape, baseY: t.y, thing: t.id, tough: tough(t.kind) || fixed(t.kind), ...(t.hinge && !t.open ? { hinge: true } : {}) };
  }

  /** 블록에서 빼낸다. */
  private lift(t: Thing): void {
    if (t.block) this.world.removeBlock(t.block);
    // 위에 얹혀 있던 것은 곧바로 떨어진다
    if (t.block) for (const q of this.all.values()) if (q !== t && q.state === "rest" && q.y > t.y + 0.1 && Math.hypot(q.x - t.x, q.z - t.z) < t.shape.reach + 0.4) q.wake = true;
    t.block = null;
  }

  private remove(t: Thing): void {
    this.lift(t);
    this.bury(t);
    this.all.delete(t.id);
    const e = this.world.ents.get(t.by);
    if (e?.hold === t.id) e.hold = 0;
    this.spill(t, t.vx, t.vz);
  }

  /** (x, z)에서 far 안의, (ax, az)에 가까운 놓인 물건. */
  near(x: number, z: number, y: number, far: number, ax = x, az = z): Thing | null {
    return pickThing({ x, y, z }, ax, az, far, [...this.all.values()].filter((t) => t.state === "rest"));
  }

  // ---- 몸 들기: 들린 몸은 손에 든 물건 하나에 매달려 함께 움직인다

  hoist(p: Ent, t: Ent): void {
    const w = this.world, k = this.add("body", 0, p.x, p.z, p.yaw, { boxes: [], reach: 0.1 });
    k.ent = t.id;
    k.peak = 0;
    t.lifted = p.id;
    t.asleep = false;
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
    e.asleep = false;
    e.y = Math.max(t.y, w.floor(t.x, t.z));
    e.grounded = false;
    e.vy = 0;
    e.peak = e.y;
  }

  /** 든 것이 제 힘에 견주어 얼마나 무거운가: 0(가볍거나 빈손)에서 1(겨우 든다)까지. */
  strain(e: Ent): number {
    const t = this.held(e);
    return t && !small(t.kind) ? Math.min(1, this.world.fight.load(t) / liftOf(e.hero?.abil.str ?? 10, mighty(e))) : 0;
  }
  /** 든 것의 무게에 따라 느려지는 걸음. 한 손에 쥐는 것은 걸음을 막지 않는다. */
  burden(e: Ent): number {
    const t = this.held(e);
    return t && !small(t.kind) ? THROW.slow * (1.15 - 0.6 * this.strain(e)) : 0.92;
  }

  /** 들린 채로 이따금 버둥거린다. 이기면 빠져나와 곧바로 선다. */
  private squirm(t: Thing, holder: Ent): boolean {
    const w = this.world, e = w.ents.get(t.ent);
    if (!e) return this.remove(t), true;
    if (e.hp <= 0 || !(e.mind || e.npc) || ++t.peak % HOIST.every !== 0 || e.stunned || w.mercy.helpless(e)) return false;
    // 들고 돌아다니면 참던 사람도 참지 않는다
    if (e.npc && w.manners.nudge(e, holder, "lift")) return true;
    if (w.fight.wrest(holder, e, false)) return false;
    if (e.mind) e.mind.wait = 20;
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
    if (small(t.kind)) {
      if (t.kind === "flask") e.flasks++;
      else if (t.kind === "vial") e.potions++;
      else if (t.item) w0.fight.pocket(e, { gold: 0, potions: 0, flasks: 0, items: [t.item] }, e, true);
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
    Object.assign(t, { state: "fly", x: e.x, y: e.y + HAND, z: e.z, vx: v.vx, vy: v.vy, vz: v.vz, thrown: true, met: 0, peak: e.y + HAND, by: e.id, tips: 0 });
    this.world.events.push({ kind: "toss", tick: this.world.tick, by: e.id, what: t.kind, x: e.x, y: e.y + HAND, z: e.z });
  }

  /** 터지거나 얻어맞아 dist만큼 밀려난다. 무거울수록 덜 밀리고, 누운 통은 굴러간다. */
  push(t: Thing, dx: number, dz: number, dist: number, by: number): void {
    this.press(t, dx, dz, dist * heft(massOf(t) * 2), by);
  }
  /** 바닥을 따라 꼭 dist만큼 밀려날 빠르기로 떠민다. */
  press(t: Thing, dx: number, dz: number, dist: number, by: number): void {
    if (!fixed(t.kind)) this.nudge(t, dx, dz, Math.sqrt(2 * PHYS.grip * G * dist), by);
  }

  /** 달려와 부딪힌 발에 누운 통이 구른다. 굴대와 나란히 부딪히면 구르지 않는다. 구르는 통이 남을 치어도 시비가 되지 않게, 부딪힌 이의 짓으로 적지 않는다. */
  kick(e: Ent, dx: number, dz: number): void {
    const id = this.world.blocker(e.x + dx, e.z + dz, e.y)?.thing, t = id ? this.all.get(id) : null, l = Math.hypot(dx, dz);
    if (t?.kind !== "barrelDown" || t.state !== "rest" || l < 0.12) return;
    const fx = -Math.sin(t.yaw), fz = -Math.cos(t.yaw), k = (dx * fx + dz * fz) / l;
    if (Math.abs(k) < 0.45 || (t.x - e.x) * dx + (t.z - e.z) * dz <= 0) return;
    this.nudge(t, fx * Math.sign(k), fz * Math.sign(k), (l / DT) * Math.abs(k) * 0.9, 0);
    t.met = e.id;
  }

  /** 폭발에 휩쓸려 떠오른다. */
  heave(t: Thing, dx: number, dz: number, dist: number, by: number): void {
    if (fixed(t.kind)) return;
    if (t.kind !== "minecart") this.lift(t);
    this.push(t, dx, dz, dist, by);
    if (t.kind === "minecart") return;
    Object.assign(t, { state: "fly", vy: 3.4 * heft(massOf(t) * 2), peak: t.y });
  }

  /** 초속 v로 움직이기 시작한다. */
  private nudge(t: Thing, dx: number, dz: number, v: number, by: number): void {
    // 광차는 레일이 가는 쪽으로만 구른다
    if (t.kind === "minecart") return void (t.state === "rest" && this.world.works.mine.shove(t, dx, dz, v, by));
    // 얹힌 것은 함께 간다. 그 무게까지 밀어야 하니 덜 밀린다. 실려 가던 중이면 저보다 위에 있던 것을 데리고 떨어져 나온다
    const pile = t.on ? [...this.all.values()].filter((q) => q !== t && q.on === t.on && q.oy > t.oy + 0.1 && Math.hypot(q.ox - t.ox, q.oz - t.oz) < t.shape.reach) : this.pile(t);
    const feet = [t, ...pile].flatMap((q) => this.atop(q).map((e) => [e, q] as const)), load = pile.reduce((n, q) => n + massOf(q), 0) + feet.reduce((n, [e]) => n + this.world.fight.weigh(e), 0);
    t.on = 0;
    for (const q of pile) (q.on = t.id), (q.ox = q.x - t.x), (q.oy = q.y - t.y), (q.oz = q.z - t.z), this.lift(q);
    this.lift(t);
    v *= Math.sqrt(massOf(t) / (massOf(t) + load));
    // 가운데를 비껴 밀면 그만큼 돌아간다
    // 올라선 사람도 실려 간다. 갑자기 세게 빠져나가면 발밑에서 미끄러져 나온다
    for (const [e, q] of feet) this.feet.set(e.id, { t: q.id, oy: e.y - q.y, go: v < CARRY });
    const p = this.world.ents.get(by), off = p && Math.hypot(t.x - p.x, t.z - p.z) < 1.4 ? dx * (t.z - p.z) - dz * (t.x - p.x) : 0;
    Object.assign(t, { state: "slide", by, met: 0, tips: 0, thrown: false, vx: dx * v, vy: 0, vz: dz * v, twist: clamp(-off * v * 2.4, 5) });
    this.world.events.push({ kind: "knock", tick: this.world.tick, by, what: t.kind, x: t.x, y: t.y, z: t.z, dx, dz });
  }

  /** 무게 mass인 것이 speed로 와서 부딪혔다. 받은 힘만큼 밀리고, 세면 부서진다. 부딪힌 쪽에 남는 빠르기의 비율을 돌려준다. */
  shoved(t: Thing, dx: number, dz: number, speed: number, mass: number, by: number): number {
    const m = massOf(t), e = PHYS.bounce;
    if (!this.dent(t, speed, by) && !fixed(t.kind)) this.nudge(t, dx, dz, Math.min(PHYS.top, ((1 + e) * mass * speed) / (mass + m)), by);
    return (mass - e * m) / (mass + m);
  }

  /** 초속 v로 무엇에 부딪혀 상한다. 부서졌으면 true. */
  private dent(t: Thing, v: number, by: number, hit: Ent | null = null): boolean {
    if (v < 2.5 || tough(t.kind)) return false;
    t.hp -= PHYS.brittle[t.kind] * v * v;
    if (t.hp > 0) return false;
    this.shatter(t, by, hit);
    return true;
  }

  // ---- 광차와 물 (mine.ts)

  /** 광차가 구르기 시작한다. 위에 놓인 것은 함께 간다. */
  board(t: Thing): void {
    this.lift(t);
    for (const q of this.all.values()) if (q !== t && q.state === "rest" && !fixed(q.kind) && q.kind !== "minecart" && Math.hypot(q.x - t.x, q.z - t.z) < 0.5 && q.y > t.y + 0.15 && q.y < t.y + 1.2) this.lift(q), (q.on = t.id);
  }
  /** 실은 것을 광차의 자리로 옮긴다. */
  carry(t: Thing): void {
    for (const q of this.all.values()) if (q.on === t.id) (q.x = t.x), (q.z = t.z), (q.y = t.y + 0.34);
  }
  /** 광차가 멎었다. k만큼의 힘으로 실은 것이 앞으로 쏟아진다. */
  unload(t: Thing, k: number): void {
    const { vx, vz, by } = t;
    this.settle(t);
    for (const q of [...this.all.values()]) if (q.on === t.id) {
      q.on = 0;
      if (k) Object.assign(q, { state: "fly", vx: vx * k, vz: vz * k, vy: 2.6, thrown: false, met: 0, by, peak: q.y });
      else (q.y = this.bed(q.kind, q.x, q.z)), this.settle(q);
    }
  }
  /** 무거운 것이 들이받았다. 길이 트였으면 true. */
  batter(t: Thing, dx: number, dz: number, v: number, mass: number, by: number): boolean {
    if (v < 1.5) return false;
    if (fixed(t.kind)) return this.hurt(t, (mass * v) / 60, by, dx, dz), t.open || !this.all.has(t.id);
    if (t.kind === "minecart") return this.nudge(t, dx, dz, v * 0.8, by), false;
    this.shoved(t, dx, dz, v, mass, by);
    return true;
  }
  /** 물이 오르내리는 동안 뜨는 것을 수면에 맞춘다. flow가 있으면 물살이 그쪽으로 민다. */
  float(flow: ((p: { x: number; z: number }) => [number, number]) | null): void {
    const w = this.world, m = w.map, wl = w.level!;
    for (const t of this.all.values()) {
      if (t.on || t.state !== "rest" || !FLOATS.has(t.kind) || !t.block) continue;
      const ground = heightAt(m, t.x, t.z), deep = wl - PHYS.sink - ground;
      // 쌓아 올린 것과 물 밖의 것은 그대로다
      if (t.y > Math.max(ground, wl) + 0.1 || (deep <= 0 && t.y - ground < 0.02)) continue;
      const y = Math.max(ground, wl - PHYS.sink);
      if (y > t.y || t.y - y < 0.3) t.block.baseY = t.y = y;
      if (!flow || deep < 0.08 || (w.tick + t.id) % 24) continue;
      const [x, z] = flow(t);
      this.lift(t);
      Object.assign(t, { state: "slide", by: 0, met: 0, thrown: false, vx: x * 0.75, vy: 0, vz: z * 0.75 });
    }
  }

  /** 얻어맞는다. */
  hurt(t: Thing, dmg: number, by: number, dx = 0, dz = 0): void {
    if (!tough(t.kind)) t.hp -= dmg;
    if (t.hp <= 0) return this.shatter(t, by, null);
    this.world.events.push({ kind: "knock", tick: this.world.tick, by, what: t.kind, x: t.x, y: t.y, z: t.z, dx, dz });
  }

  /** 불이 닿았다. 기름통은 잠깐 뒤에 터진다. */
  ignite(t: Thing, by: number): void {
    if (WOOD.has(t.kind)) return this.kindle(t, by);
    if (t.kind === "oil" && !t.fuse) (t.fuse = 9), by && (t.by = t.state === "held" ? t.by : by);
  }

  /** 이야기에서 부수거나 연 것을 맞춘다. quiet면 이미 지난 일이라 소리도 물살도 없다. */
  give(t: Thing, quiet: boolean): void {
    if (!quiet) return this.shatter(t, 0, null);
    if (t.ajar) this.unbar(t);
    else this.remove(t);
  }

  /** 우리의 문이 열린다. */
  private unbar(t: Thing): void {
    this.lift(t);
    (t.open = true), (t.variant |= 1), (t.hp = 1e9), (t.shape = t.ajar!);
    this.settle(t);
  }

  // ---- 집의 문

  /** 손이 닿는 문. 열려 있는 문은 바짝 다가서야 잡힌다. */
  doorBy(p: { x: number; y: number; z: number }): Thing | null {
    return [...this.all.values()].filter((t) => t.hinge && Math.abs(t.y - p.y) < 0.8 && Math.hypot(t.x - p.x, t.z - p.z) < (t.open ? 1.25 : 1.6)).sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0] ?? null;
  }
  /** 여닫는다. 문틀에 사람이나 물건이 걸려 있으면 닫히지 않는다. */
  swing(t: Thing | undefined, by: number, quiet = false): void {
    const w = this.world, p = t && w.map.props.filter((q) => q.loose && q.solid)[t.n];
    if (!t?.hinge || !p) return;
    if (t.open) {
      if (!quiet && ([...w.ents.values()].some((e) => Math.hypot(e.x - t.x, e.z - t.z) < 0.85 && Math.abs(e.z - t.z) < 0.5) || [...this.all.values()].some((q) => q !== t && q.block && Math.hypot(q.x - t.x, q.z - t.z) < 0.9)))
        return void w.events.push({ kind: "refuse", tick: w.tick, by, why: "stuck" });
      this.lift(t);
      (t.open = false), (t.variant &= ~1), (t.hp = HP.door), (t.shape = p.solid!.shape);
      this.settle(t);
    } else this.unbar(t);
    if (!quiet) w.events.push({ kind: "hinge", tick: w.tick, by, open: t.open, x: t.x, y: t.y + 0.6, z: t.z });
  }
  /** 닫힌 문에 다가선 사람은 제 손으로 연다. 짐승은 열지 못한다. */
  private knob(): void {
    const w = this.world, shut = [...this.all.values()].filter((t) => t.hinge && !t.open);
    if (!shut.length) return;
    for (const e of w.ents.values()) {
      const { mx, mz } = e.input;
      if (e.hp <= 0 || e.lifted || !(mx || mz) || (!e.bot && !e.npc && (!e.mind || isBeast(e.kind)))) continue;
      const t = shut.find((q) => !q.open && Math.hypot(q.x - e.x, q.z - e.z) < 1.05 && Math.abs(q.y - e.y) < 0.8 && (q.x - e.x) * mx + (q.z - e.z) * mz > 0);
      if (t && !w.night.bolted(t, e)) this.swing(t, e.id);
    }
  }
  /** 닫아 둔 문의 번호 (save.ts). */
  shutDoors(): number[] {
    return [...this.all.values()].filter((t) => t.hinge && !t.open).map((t) => t.n);
  }
  shutAll(list: number[] | undefined): void {
    for (const t of [...this.all.values()]) if (t.hinge && t.open && list?.includes(t.n)) this.swing(t, 0, true);
  }

  /** 부서진다. hit은 던져서 바로 맞힌 상대. */
  shatter(t: Thing, by: number, hit: Ent | null): void {
    if (!this.all.has(t.id)) return;
    const w = this.world, { x, y, z } = t, thrown = t.thrown;
    if (t.open) return;
    if (t.ajar) this.unbar(t);
    else this.remove(t);
    if (t.item) {
      // 던진 무기: 맞은 이만 다치고, 그 발치에 떨어진다
      const W = ITEMS[t.item].weapon!;
      if (hit) w.fight.crash(by, hit, x, z, y, t.vx, t.vz, W.dice, false);
      else w.events.push({ kind: "putDown", tick: w.tick, by, what: "arm", x, y, z });
      const at = hit ? { x: hit.x, z: hit.z } : { x, z }, me = w.ents.get(by);
      // 깊은 틈으로 떨어질 것 같으면 가장자리에 걸린다
      if (me) for (let i = 0; i < 40 && (!inBounds(w.map, at.x, at.z) || w.floor(at.x, at.z) < me.y - 3); i++) (at.x += (me.x - at.x) * 0.12), (at.z += (me.z - at.z) * 0.12);
      return void this.drops.push({ id: this.nextId++, x: at.x, y: w.floor(at.x, at.z), z: at.z, loot: { gold: 0, potions: 0, flasks: 0, items: [t.item] }, own: by });
    }
    w.events.push({ kind: "shatter", tick: w.tick, by, what: t.kind, x, y, z });
    if (t.flag) w.party.flags.add(t.flag);
    if (t.kind === "dam") w.works.burst(by);
    if (fixed(t.kind)) return;
    if (t.kind === "pebble") return;
    if (t.kind === "vial") return w.fight.splash(x, z, y, by);
    if (thrown && t.kind !== "flask") w.fight.crash(by, hit, x, z, y, t.vx, t.vz, tossDice(t));
    if (t.kind === "oil") w.ground.add("oil", x, z, 1.8, 60 * 30, by);
    else if (t.kind === "water") w.ground.add("water", x, z, 1.9, 60 * 30, by);
    else if (t.kind === "flask") w.fight.flame(x, z, 1.2, by);
    else {
      const loot = w.fight.crateLoot();
      if (loot) this.drops.push({ id: this.nextId++, x, y: w.floor(x, z), z, loot });
    }
  }

  /** 땅에 놓인 꾸러미 하나를 둔다. */
  lay(x: number, z: number, loot: Loot): void {
    this.drops.push({ id: this.nextId++, x, y: this.world.floor(x, z), z, loot });
  }

  /** 상자 위에 놓였던 꾸러미는 상자가 치워지면 떨어진다. */
  private sag(): void {
    const w = this.world;
    for (const d of this.drops) {
      if (!d.vy && (w.tick + d.id) % 6 !== 0) continue;
      const fl = w.floor(d.x, d.z);
      if (d.y <= fl + 0.03) {
        d.vy = 0;
        continue;
      }
      d.vy = (d.vy ?? 0) + G * DT;
      d.y = Math.max(fl, d.y - d.vy * DT);
      if (d.y === fl) d.vy = 0;
    }
  }

  step(): void {
    const w = this.world;
    if (w.tick % 3 === 0) this.knob();
    this.sag();
    // 던진 무기는 주인이 밟고 지나가면 도로 집는다. 싸우는 중에도 그렇다
    if (w.tick % 5 === 0) for (const d of this.drops) {
      const e = d.own ? w.ents.get(d.own) : undefined;
      if (!e || e.hp <= 0 || e.gear?.weapon || e.hold || Math.hypot(e.x - d.x, e.z - d.z) > 0.7 || Math.abs(e.y - d.y) > 0.8) continue;
      this.drops = this.drops.filter((q) => q !== d);
      w.fight.pocket(e, d.loot, d);
      break;
    }
    for (const [id, f] of this.feet) {
      const t = this.all.get(f.t);
      if (!t || t.state === "held" || (t.state === "rest" && !t.on)) this.feet.delete(id);
    }
    for (const t of [...this.all.values()]) {
      if (t.fuse > 0 && --t.fuse === 0) {
        const { x, z } = t, by = t.by;
        this.remove(t);
        w.fight.explode(x, z, by);
        continue;
      }
      if (t.lit && this.smolder(t)) continue;
      if (t.on) continue;
      if (t.kind === "minecart" && t.state !== "rest") {
        if (!w.works.mine.roll(t)) this.settle(t);
        continue;
      }
      if (t.state === "rest") {
        // 딛고 있던 것이 치워졌으면 떨어진다
        if (t.wake || (w.tick + t.id) % 10 === 0) {
          t.wake = false;
          // 재는 동안만 잠깐 빼낸다. 길 찾기에는 알리지 않는다: 알리면 재 둔 길이 모두 지워지고, 물건이 없는 자리로 적힌다
          const was = t.block;
          if (was) w.removeBlock(was, false);
          t.block = null;
          const fl = this.bed(t.kind, t.x, t.z);
          if (t.y - fl > 0.05 && was) w.fight?.nav.rescan(was.x, was.z, was.shape.reach + 0.6);
          if (t.y - fl > 0.05) Object.assign(t, { state: "fly", thrown: false, met: 0, peak: t.y, vx: 0, vy: 0, vz: 0 });
          else (t.block = this.mold(t)), w.addBlock(t.block, false);
        }
        continue;
      }
      if (t.state !== "held") this.part(t);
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
      const { vx, vz, x, z } = t;
      if (t.state === "slide") this.sweep(t), this.slide(t), this.ferry(t, t.x - x, t.z - z), this.tow(t, vx, vz);
      else if (t.kind === "body") this.hurl(t);
      else this.fly(t);
    }
  }

  /** 일행이 움직인 것인가. 남들 사이의 싸움에 날아다니는 것은 구경하는 사람을 비켜 간다. */
  private ours(id: number): boolean {
    const e = this.world.ents.get(id);
    return !!e && !e.mind && !e.npc;
  }

  /** 길목에 선 상대. */
  private bump(t: Thing, r: number): Ent | null {
    // 미끄러지는 것보다 높은 데에 선 사람은 치이지 않는다
    const top = Math.max(0.3, shapeTop(t.shape, 0, 0));
    for (const e of this.world.ents.values()) if (e.hp > 0 && (!e.npc || this.ours(t.by)) && !e.lifted && e.id !== t.by && e.id !== t.met && this.feet.get(e.id)?.t !== t.id && Math.hypot(e.x - t.x, e.z - t.z) < r && !(t.state === "slide" && e.y > t.y + top - 0.08) && t.y < e.y + 1.1 && t.y > e.y - 0.7) return e;
    return null;
  }

  // ---- 쌓인 것, 기운 것, 타는 것

  /** 움직이는 것 위에 올라선 사람: 무엇의 위에, 얼마나 높이. go가 아니면 발밑에서 빠져나가는 중이다. */
  private feet = new Map<number, { t: number; oy: number; go: boolean }>();
  private atop(t: Thing): Ent[] {
    const b = t.block;
    return b ? [...this.world.ents.values()].filter((e) => e.grounded && !e.lifted && !e.aboard && Math.hypot(e.x - t.x, e.z - t.z) < t.shape.reach && Math.abs(topAt(b, e.x, e.z) - e.y) < 0.08) : [];
  }
  /** 움직이는 것에 올라선 사람의 발이 닿는 높이. */
  deck(e: Ent): number | null {
    const f = this.feet.get(e.id), t = f?.go ? this.all.get(f.t) : null;
    return t && (t.state === "slide" || t.on) && Math.hypot(e.x - t.x, e.z - t.z) < t.shape.reach ? t.y + f!.oy : null;
  }
  /** 바닥을 쓸고 가다 쓰러진 몸에 닿으면 앞으로 민다. 그 무게만큼 느려진다. */
  private sweep(t: Thing): void {
    const w = this.world, v = Math.hypot(t.vx, t.vz);
    if (v < 0.4) return;
    for (const e of w.ents.values()) {
      if (e.hp > 0 && !w.mercy.helpless(e) || e.lifted || !e.grounded || Math.abs(e.y - t.y) > 0.35) continue;
      const dx = e.x - t.x, dz = e.z - t.z;
      if (Math.hypot(dx, dz) > 0.55 || dx * t.vx + dz * t.vz <= 0) continue;
      const m = massOf(t), k = Math.max(0.8, 1 - (0.25 * w.fight.weigh(e)) / (m + w.fight.weigh(e)));
      (t.vx *= k), (t.vz *= k), (e.kx = t.vx * DT), (e.kz = t.vz * DT);
    }
  }
  private ferry(t: Thing, dx: number, dz: number): void {
    if (this.feet.size) for (const [id, f] of this.feet) {
      const e = this.world.ents.get(id);
      if (f.go && e?.grounded && (f.t === t.id || this.all.get(f.t)?.on === t.id) && this.world.free(e, e.x + dx, e.z + dz)) (e.x += dx), (e.z += dz);
    }
  }

  /** t 위에 얹힌 것. 그 위에 또 얹힌 것까지 아래부터 적는다. */
  private pile(t: Thing): Thing[] {
    const b = t.block;
    if (!b) return [];
    const on = [...this.all.values()].filter((q) => q !== t && q.block && q.state === "rest" && !q.on && !fixed(q.kind) && q.kind !== "minecart" && Math.hypot(q.x - t.x, q.z - t.z) < t.shape.reach && q.y > t.y + 0.1 && Math.abs(topAt(b, q.x, q.z) - q.y) < 0.08);
    return on.flatMap((q) => [q, ...this.pile(q)]);
  }

  /** 얹혀 가던 것이 떨어져 나온다. 가던 빠르기는 그대로 남는다. */
  private spill(t: Thing, vx: number, vz: number, vy = 0): void {
    for (const q of this.all.values()) if (q.on === t.id) {
      q.on = 0;
      Object.assign(q, { state: "fly", vx, vz, vy, thrown: false, met: 0, by: t.by, peak: q.y });
    }
  }

  /** 얹힌 것을 함께 옮긴다. 밑의 것이 갑자기 멎거나 떨어지면 앞으로 쏟아지고, 조용히 멎으면 그대로 얹혀 있다. */
  private tow(t: Thing, vx: number, vz: number): void {
    const list = [...this.all.values()].filter((q) => q.on === t.id);
    if (!list.length) return;
    if (!this.all.has(t.id) || t.state === "fly" || Math.hypot(t.vx - vx, t.vz - vz) > (t.state === "rest" ? 1.2 : 0.9)) return this.spill(t, vx * 0.8, vz * 0.8, 0.6);
    for (const q of list) (q.x = t.x + q.ox), (q.z = t.z + q.oz), (q.y = t.y + q.oy);
    if (t.state !== "rest") return;
    for (const q of list.sort((a, b) => a.oy - b.oy)) {
      const y = this.bed(q.kind, q.x, q.z);
      q.on = 0;
      // 사이에 끼어 있던 것이 빠졌으면 그만큼 떨어진다
      if (q.y - y > 0.15) Object.assign(q, { state: "fly", vx: 0, vz: 0, vy: 0, thrown: false, met: 0, peak: q.y });
      else (q.y = y), this.settle(q);
    }
  }

  /** 가운데가 받침 밖으로 나가 있으면 기울 쪽. 바닥에 놓였거나 잘 얹혔으면 null. */
  private lean(t: Thing): [number, number] | null {
    const w = this.world, top = (x: number, z: number) => Math.max(heightAt(w.map, x, z), ...(w.blocks(x, z) ?? []).filter((b) => !b.shape.soft && b.thing !== t.id).map((b) => topAt(b, x, z)).filter((y) => y < TALL));
    if (t.y - heightAt(w.map, t.x, t.z) < 0.15 || top(t.x, t.z) > t.y - 0.06 || (w.level !== null && t.y <= w.level)) return null;
    let x = 0, z = 0;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      if (top(t.x + Math.cos(a) * 0.2, t.z + Math.sin(a) * 0.2) > t.y - 0.06) (x -= Math.cos(a)), (z -= Math.sin(a));
    }
    const l = Math.hypot(x, z);
    return l > 0.1 ? [x / l, z / l] : null;
  }

  /** 움직이던 것이 멎는다. 반 넘게 허공에 나가 있으면 멎지 않고 그쪽으로 넘어간다. */
  private rest(t: Thing): void {
    const out = t.kind === "minecart" ? null : this.lean(t);
    if (out && t.tips < 3) {
      t.tips++;
      Object.assign(t, { state: "slide", vx: out[0] * 1.6, vz: out[1] * 1.6, vy: 0, twist: 0 });
      return;
    }
    this.ease(t);
    this.settle(t);
  }

  /** 모서리가 벽이나 이웃한 것에 박힌 채 멎지 않게 조금 비켜 놓는다. */
  private ease(t: Thing): void {
    if (t.shape.reach > 0.5 || small(t.kind)) return;
    const w = this.world, c = Math.cos(t.yaw), n = Math.sin(t.yaw);
    for (let k = 0; k < 6; k++) {
      let x = 0, z = 0;
      for (const [a, b] of RIM) {
        if (shapeTop(t.shape, a, b) < 0.1) continue;
        const dx = a * c + b * n, dz = b * c - a * n, px = t.x + dx, pz = t.z + dz;
        if (heightAt(w.map, px, pz) > t.y + 0.2 || w.blocks(px, pz)?.some((q) => !q.shape.soft && q.baseY < t.y + 0.3 && topAt(q, px, pz) > t.y + 0.2)) (x -= dx), (z -= dz);
      }
      const l = Math.hypot(x, z);
      if (l < 0.02) return;
      const nx = t.x + (x / l) * 0.03, nz = t.z + (z / l) * 0.03;
      if (!w.clear(nx, nz, t.y) || Math.abs(this.bed(t.kind, nx, nz) - t.y) > 0.12) return;
      (t.x = nx), (t.z = nz), (t.y = this.bed(t.kind, nx, nz));
    }
  }

  /** 불길이 곁에 있다. 나무로 된 것은 한참 달궈져야 옮겨붙는다. */
  warm(t: Thing, by: number): void {
    if (WOOD.has(t.kind) && t.state !== "held" && !t.lit && (t.heat += 5) >= BURN.catch) this.kindle(t, by);
    else if (!WOOD.has(t.kind)) this.ignite(t, by);
  }
  private kindle(t: Thing, by: number): void {
    const w = this.world;
    if (t.lit || t.state === "held" || (w.depth(t.x, t.z) > 0.1 && t.y < w.level!)) return;
    t.lit = true;
    if (t.state === "rest") t.by = by;
    this.lick(t);
  }
  /** 타는 것 밑의 불길. 옮겨 가면 자취를 남기고 따라붙는다. */
  private lick(t: Thing): void {
    (t.fx = t.x), (t.fz = t.z);
    this.world.ground.flicker(t.x, t.y, t.z, BURN.r, 45, t.by);
  }
  /** 물이나 냉기가 덮쳤다. 그을린 자국은 남는다. */
  quench(x: number, z: number, r: number): void {
    for (const t of this.all.values()) if (Math.hypot(t.x - x, t.z - z) < r + 0.3) (t.lit = false), (t.heat = 0);
  }
  /** 한 틱 탄다. 다 타서 무너졌으면 true. */
  private smolder(t: Thing): boolean {
    if ((this.world.depth(t.x, t.z) > 0.1 && t.y < this.world.level!) || this.world.ground.damp(t.x, t.z, t.y)) return (t.lit = false), (t.heat = 0), false;
    t.char++;
    if (t.char % 30 === 0 || Math.hypot(t.x - t.fx, t.z - t.fz) > 0.35) this.lick(t);
    if (t.char < BURN.ticks) return false;
    this.shatter(t, t.by, null);
    return true;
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
      for (const q of w.ents.values()) if (q !== e && q.hp > 0 && (!q.npc || this.ours(t.by)) && !q.safe && !q.lifted && q.id !== t.by && Math.hypot(q.x - t.x, q.z - t.z) < 0.6 && t.y < q.y + 1.1 && t.y > q.y - 0.7) hit = q;
      const fl = w.floor(nx, nz), wall = !w.clear(nx, nz, Math.max(t.y, fl)) || fl > t.y + 0.3;
      if (!wall) (t.x = nx), (t.z = nz);
      if (!hit && !wall && fl <= t.y) continue;
      const { vx, vz, by } = t, drop = t.peak - Math.min(t.y, w.floor(t.x, t.z)), prop = this.near(t.x + (vx / 20), t.z + (vz / 20), Math.max(e.y - HAND, w.floor(t.x, t.z)), 0.8);
      t.y = Math.max(t.y, w.floor(t.x, t.z));
      this.haul(t);
      this.loose(t);
      // 가던 힘이 남아 바닥에서 미끄러지고, 벽이나 사람에게는 되튄다
      const left = (hit || wall ? -0.2 : 0.45) * DT, l = Math.hypot(vx, vz) || 1;
      (e.kx = vx * left), (e.kz = vz * left);
      if (prop) this.shoved(prop, vx / l, vz / l, l, w.fight.weigh(e), by);
      w.events.push({ kind: "knock", tick: w.tick, by, what: "body", x: t.x, y: t.y, z: t.z, dx: 0, dz: 0 });
      return w.fight.slam(by, e, hit, drop, vx, vz);
    }
    // 사람은 접시처럼 돌지 않는다. 던진 힘에 천천히 돌아눕는다
    t.yaw += 0.13;
    this.haul(t);
  }

  /** (x, z)로 가는 길을 막는 것: 다른 물건이거나 벽. 벽이면 되튈 방향을 함께 준다. */
  private wall(t: Thing, nx: number, nz: number): { thing: Thing | null; sx: number; sz: number } {
    const w = this.world, y = t.y, id = w.blocker(nx, nz, y)?.thing, other = id ? this.all.get(id) : null;
    if (other) return { thing: other, sx: 1, sz: 1 };
    // 한 축씩 움직여 보고 막히는 쪽만 되튄다
    const x = w.clear(nx, t.z, y) && w.floor(nx, t.z) - y <= 0.28, z = w.clear(t.x, nz, y) && w.floor(t.x, nz) - y <= 0.28;
    return { thing: null, sx: x && !z ? 1 : -1, sz: z && !x ? 1 : -1 };
  }

  /** 막힌 것에 부딪혔다. 부서졌으면 true. */
  private crash(t: Thing, nx: number, nz: number): boolean {
    const w = this.world, { thing, sx, sz } = this.wall(t, nx, nz), v = Math.hypot(t.vx, t.vz);
    if (thing) {
      // 가운데끼리 이은 쪽으로 힘을 나눈다
      const l = Math.hypot(thing.x - t.x, thing.z - t.z) || 1, ux = (thing.x - t.x) / l, uz = (thing.z - t.z) / l, along = t.vx * ux + t.vz * uz;
      if (along <= 0.3) return (t.vx *= 0.5), (t.vz *= 0.5), false;
      const left = along > 1 ? this.shoved(thing, ux, uz, along, massOf(t), t.by) : 0;
      t.vx += ux * along * (left - 1);
      t.vz += uz * along * (left - 1);
      return this.dent(t, along, t.by);
    }
    const hard = Math.hypot(sx < 0 ? t.vx : 0, sz < 0 ? t.vz : 0);
    // 벽에 쓸리며 돈다
    t.twist = clamp(t.twist * -0.4 + (sx < 0 ? Math.sign(t.vx) * t.vz : 0) - (sz < 0 ? Math.sign(t.vz) * t.vx : 0), 5);
    t.vx *= sx < 0 ? -PHYS.bounce : 0.8;
    t.vz *= sz < 0 ? -PHYS.bounce : 0.8;
    if (hard > 2) w.events.push({ kind: "knock", tick: w.tick, by: t.by, what: t.kind, x: t.x, y: t.y, z: t.z, dx: t.vx / (v || 1), dz: t.vz / (v || 1) });
    return this.dent(t, hard, t.by);
  }

  /** 사람을 치었다. 무게만큼 나누어 밀리고, 물건은 느려진다. 부서졌으면 true. */
  private strike(t: Thing, e: Ent): boolean {
    const w = this.world, v = Math.hypot(t.vx, t.vz), l = v || 1, m = massOf(t), q = w.fight.weigh(e), hard = Math.hypot(v, t.vy);
    t.met = e.id;
    if (this.dent(t, hard, t.by, e)) return true;
    if (t.thrown) w.fight.crash(t.by, e, t.x, t.z, t.y, t.vx, t.vz, tossDice(t), false);
    else w.fight.ram(t.by, e, t.vx / l, t.vz / l, hard, m);
    const left = Math.max(-0.2, (m - PHYS.bounce * q) / (m + q));
    t.vx *= left;
    t.vz *= left;
    t.thrown = false;
    return false;
  }

  /** 바닥에서 미끄러지거나 구른다. */
  private slide(t: Thing): void {
    const w = this.world, m = w.map, wl = w.level, afloat = wl !== null && FLOATS.has(t.kind) && t.y <= wl - PHYS.sink + 0.02 && heightAt(m, t.x, t.z) < wl - PHYS.sink - 0.02;
    const rolls = t.kind === "barrelDown" && !afloat, h = 0.25;
    if (!afloat) {
      // 비탈이 끌어내린다
      t.vx -= ((heightAt(m, t.x + h, t.z) - heightAt(m, t.x - h, t.z)) / (2 * h)) * G * DT * 0.8;
      t.vz -= ((heightAt(m, t.x, t.z + h) - heightAt(m, t.x, t.z - h)) / (2 * h)) * G * DT * 0.8;
    }
    // 떠 있으면 물살과의 차이만큼만 물이 붙잡는다
    const [cu, cv] = afloat ? currentAt(m, t.x, t.z) : [0, 0], run = Math.hypot(cu, cv) * 0.85;
    let v = Math.hypot(t.vx, t.vz);
    if (rolls && v > 0.2) {
      // 굴대가 가는 쪽과 직각이 되도록 돌아눕는다
      const a = yawOf(t.vx, t.vz), back = Math.cos(a - t.yaw) < 0;
      t.yaw = turnTo(t.yaw, back ? a + Math.PI : a, 0.25);
      t.spin += ((back ? -1 : 1) * v * DT) / ROUND;
    } else {
      // 던져져 구르던 것은 구르던 쪽으로 마저 넘어가 바로 선다. 반도 못 굴렀으면 도로 눕는다
      const goal = Math.ceil(t.spin / TURN - 0.4) * TURN, gap = goal - t.spin;
      t.spin = Math.abs(gap) < 0.05 ? 0 : t.spin + Math.sign(gap) * Math.min(Math.abs(gap), Math.max(0.12, Math.min(0.34, Math.abs(gap) * 0.32)));
      t.yaw += t.twist * DT;
      t.twist *= afloat ? 0.97 : 0.88;
    }
    const drag = (afloat ? PHYS.afloat : rolls ? PHYS.roll : PHYS.grip) * G * DT, keep = v > 0 ? Math.min(PHYS.top, Math.max(0, v - drag)) / v : 0;
    if (run > 0.15) {
      const x = t.vx - cu * 0.85, z = t.vz - cv * 0.85, d = Math.hypot(x, z), left = d > 0 ? Math.max(0, d - drag) / d : 0;
      t.vx = cu * 0.85 + x * left;
      t.vz = cv * 0.85 + z * left;
      v = Math.hypot(t.vx, t.vz);
    } else {
      t.vx *= keep;
      t.vz *= keep;
      v *= keep;
      if (v < 0.12) {
        // 다 넘어간 뒤에 멎는다
        if (rolls || t.spin === 0) return this.rest(t);
        t.vx = t.vz = 0;
      }
    }
    // 느린 것은 사람을 치지 못하고 발치에서 멎는다
    const foot = v <= 1.4 && !afloat ? this.bump(t, 0.5) : null;
    if (foot && (foot.x - t.x) * t.vx + (foot.z - t.z) * t.vz > 0) return (t.vx = t.vz = 0), void ((rolls || t.spin === 0) && this.rest(t));
    const nx = t.x + t.vx * DT, nz = t.z + t.vz * DT, fl = this.bed(t.kind, nx, nz);
    if (fl - t.y > 0.28 || !w.clear(nx, nz, t.y)) {
      // 떠내려가다 걸리면 거기 멎는다
      // 비탈에서 무엇에 기댄 통도 거기 멎는다. 끝없이 밀며 떨지 않는다
      const gone = this.crash(t, nx, nz);
      if (!gone && t.state === "slide" && !w.clear(t.x, t.z, t.y)) w.shed(t, 0.12), (t.y = Math.max(t.y, this.bed(t.kind, t.x, t.z)));
      // 옴짝달싹 못 하게 낀 것은 거기 멎는다
      if (!gone && t.state === "slide" && ++t.jam > 20) return this.rest(t);
      if (!gone && t.state === "slide" && Math.hypot(t.vx, t.vz) < (run > 0.15 ? run + 0.3 : 0.35)) (t.vx = t.vz = 0), (rolls || t.spin === 0) && this.rest(t);
      return;
    }
    (t.x = nx), (t.z = nz), (t.jam = 0);
    if (t.y - fl > 0.25) return void Object.assign(t, { state: "fly", thrown: false, peak: t.y, vy: 0 });
    t.y = fl;
    const e = v > 1.4 ? this.bump(t, 0.6) : null;
    if (e && !e.safe) this.strike(t, e);
  }

  /** 날아간다. 땅에 닿으면 튀고, 힘이 빠지면 미끄러지거나 구르다 멈춘다. */
  private fly(t: Thing): void {
    const w = this.world;
    // 두 번에 나눠 움직여 얇은 것을 뚫고 지나가지 않게 한다
    for (let i = 0; i < 2; i++) {
      t.vy -= (G * DT) / 2;
      const nx = t.x + (t.vx * DT) / 2, nz = t.z + (t.vz * DT) / 2;
      t.y += (t.vy * DT) / 2;
      t.peak = Math.max(t.peak, t.y);
      t.spin += Math.min(8, Math.hypot(t.vx, t.vz) * 0.9) * (DT / 2);
      const e = this.bump(t, 0.5);
      if (e && e.parry > 0 && t.thrown) {
        // 받아치면 던진 쪽으로 돌아간다
        e.parry = 0;
        e.parried = PARRY.pose;
        (t.by = e.id), (t.vx = -t.vx), (t.vz = -t.vz), (t.vy = Math.abs(t.vy) + 2);
        continue;
      }
      if (e && !e.safe && this.strike(t, e)) return;
      const fl = this.bed(t.kind, nx, nz);
      if (fl > t.y + 0.3 || !w.clear(nx, nz, Math.max(t.y, fl))) {
        if (this.crash(t, nx, nz)) return;
        this.slip(t);
        // 벼랑 밑동에 파묻히지 않고 벽을 타고 비껴 떨어진다
        w.shed(t, 0.2);
        // 벽에 부딪혀도 아래로는 계속 떨어진다
        const here = this.bed(t.kind, t.x, t.z);
        if (t.y > here) continue;
        t.y = here;
      } else {
        (t.x = nx), (t.z = nz);
        if (fl <= t.y) continue;
        t.y = fl;
      }
      return this.touch(t);
    }
  }

  /** 함께 움직이던 둘이 겹치면 서로 비켜 난다. 놓인 것끼리는 블록이 막지만, 움직이는 것에는 블록이 없다. */
  private part(t: Thing): void {
    if (small(t.kind) || t.kind === "body" || t.kind === "minecart") return;
    for (const q of this.all.values()) {
      if (q === t || q.on || (q.state !== "slide" && q.state !== "fly") || small(q.kind) || q.kind === "body" || q.kind === "minecart" || Math.abs(q.y - t.y) > 0.44) continue;
      const dx = t.x - q.x, dz = t.z - q.z, l = Math.hypot(dx, dz);
      if (l > 0.5) continue;
      // 꼭 포개졌으면 번호로 쪽을 가른다
      const s = t.id < q.id ? 1 : -1, ux = l > 0.02 ? dx / l : s, uz = l > 0.02 ? dz / l : 0, x = t.x + ux * 0.05, z = t.z + uz * 0.05;
      if (this.world.clear(x, z, t.y) && inBounds(this.world.map, x, z) && heightAt(this.world.map, x, z) <= t.y + 0.2) (t.x = x), (t.z = z);
      if (t.vx * ux + t.vz * uz < 0.5) (t.vx += ux * 0.3), (t.vz += uz * 0.3);
    }
  }

  /** 떨어지다 다른 물건의 옆구리에 걸치면 그 바깥으로 미끄러져 내린다. */
  private slip(t: Thing): void {
    const id = this.world.blocker(t.x, t.z, t.y)?.thing, q = id ? this.all.get(id) : null;
    if (!q) return;
    const l = Math.hypot(t.x - q.x, t.z - q.z), ux = l > 0.02 ? (t.x - q.x) / l : 1, uz = l > 0.02 ? (t.z - q.z) / l : 0, x = t.x + ux * 0.04, z = t.z + uz * 0.04, b = this.world.blocker(x, z, t.y);
    if ((!b || b.thing === q.id) && inBounds(this.world.map, x, z) && this.bed(t.kind, x, z) <= t.y + 0.1) (t.x = x), (t.z = z);
    // 좁은 틈에 끼면 옆의 것을 밀어내며 들어앉는다
    else if (q.state === "rest" && !fixed(q.kind) && q.kind !== "minecart" && massOf(q) < 150) this.press(q, -ux, -uz, 0.12, 0);
  }

  /** 땅이나 물에 닿았다. */
  private touch(t: Thing): void {
    const w = this.world, wl = w.level, v = -t.vy, wet = wl !== null && heightAt(w.map, t.x, t.z) < wl - 0.12 && t.y < wl;
    if (wet) {
      // 물이 힘을 받아 준다
      if (v > 1.5) w.events.push({ kind: "splash", tick: w.tick, by: t.by, x: t.x, y: wl!, z: t.z });
      if (small(t.kind)) return this.shatter(t, t.by, null);
      return void Object.assign(t, { state: "slide", thrown: false, vy: 0, vx: t.vx * 0.5, vz: t.vz * 0.5 });
    }
    // 던진 채로 부서지면 조각이 둘레를 때린다 (shatter)
    if (this.dent(t, v, t.by) || (small(t.kind) && (this.shatter(t, t.by, null), true))) return;
    // 부서지지 않는 돌은 떨어진 자리에서 둘레를 친다
    if (t.thrown && tough(t.kind)) w.fight.crash(t.by, null, t.x, t.z, t.y, t.vx, t.vz, tossDice(t));
    t.thrown = false;
    if (v > 2.4) w.events.push({ kind: "knock", tick: w.tick, by: t.by, what: t.kind, x: t.x, y: t.y, z: t.z, dx: 0, dz: 0 });
    const on = t.kind === "barrelDown" ? 0.8 : 0.5;
    t.vx *= on;
    t.vz *= on;
    if (v > 2.4) t.vy = v * PHYS.bounce;
    else Object.assign(t, { state: "slide", vy: 0 });
  }

  states(): ThingState[] {
    return [...this.all.values()].filter((t) => t.kind !== "body").map((t) => ({ id: t.id, kind: t.kind, variant: t.variant, x: t.x, y: t.y, z: t.z, yaw: t.yaw, spin: t.spin, by: t.state === "held" ? t.by : 0, lit: t.fuse > 0, char: Math.round((t.char / BURN.ticks) * 10) / 10, from: t.from }));
  }
}
