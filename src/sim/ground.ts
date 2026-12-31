// 바닥 효과: 기름, 불, 물, 얼음, 전기, 독. 둥근 자리들이고, 서로 닿으면 반응한다 (docs/design.md 9장).

import { SURFACE } from "./rules";
import { DT, type PatchKind, type PatchState } from "./types";
import type { DmgType } from "./classes";
import type { Ent, World } from "./world";

interface Patch extends Omit<PatchState, "left"> {
  /** 남은 틱. -1이면 사라지지 않는다. */
  left: number;
  by: number;
  /** 불이 옮겨붙기까지 남은 틱. */
  fuse: number;
  /** 개울의 물 위에 생긴 것이라 물 밖에는 미치지 않는다. */
  river: boolean;
  /** 전기가 가시면 돌아갈 상태와 남은 틱. */
  then: number;
}
interface Disc {
  x: number;
  y: number;
  z: number;
  r: number;
  river?: boolean;
}
/** 다리 위의 것과 그 밑의 물은 서로 닿지 않는다. */
const near = (a: Disc, b: Disc) => Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r - 0.1 && Math.abs(a.y - b.y) < 1.2 && !(a.river && b.y > a.y + 0.25) && !(b.river && a.y > b.y + 0.25);
/** 밟으면 다치는 것들. */
const HOT: PatchKind[] = ["fire", "ember", "shock", "poison"];

/** 재와 녹룡은 독에 다치지 않는다. */
const proof = (e: Ent, k: PatchKind) => k === "poison" && (e.kind === "drake" || e.kind === "ashen");

export class Ground {
  list: Patch[] = [];
  private nextId = 1;

  constructor(private world: World) {
    this.reset();
  }

  reset(): void {
    this.list = [];
    // 모닥불은 꺼지지 않는 불씨다. 밀려 들어가면 데고, 기름이 닿으면 옮겨붙는다.
    for (const a of this.world.map.ambient) if (a.fx === "fire/campfire") this.put("ember", a.x, a.z, 0.42, -1, 0);
  }

  /** 모닥불 하나를 끄거나 다시 피운다. */
  hearth(x: number, z: number, on: boolean): void {
    this.list = this.list.filter((p) => p.kind !== "ember" || Math.hypot(p.x - x, p.z - z) > 0.5);
    if (on) this.put("ember", x, z, 0.42, -1, 0);
  }

  private put(kind: PatchKind, x: number, z: number, r: number, left: number, by: number, river = false): Patch {
    const p: Patch = { id: this.nextId++, kind, x, z, y: river ? this.world.level! : this.world.top(x, z), r, left, by, fuse: 0, river, then: 0 };
    this.list.push(p);
    return p;
  }

  private tell(what: "ignite" | "douse" | "freeze" | "melt" | "electrify" | "spill" | "blast", p: { x: number; y: number; z: number; r: number }, by: number): void {
    this.world.events.push({ kind: "react", tick: this.world.tick, by, what, x: p.x, y: p.y, z: p.z, r: p.r });
  }

  /** (x, z)에 뿌린 것이 물에 떨어지는가. 다리 위는 물이 아니다. */
  private afloat(x: number, z: number): boolean {
    return this.world.depth(x, z) > 0.03 && this.world.top(x, z) < this.world.level!;
  }

  /** 새로 깐다. 이미 있는 것과 바로 반응한다. */
  add(kind: PatchKind, x: number, z: number, r: number, left: number, by: number): void {
    const wet = this.afloat(x, z), y = this.world.top(x, z);
    if (kind === "fire") {
      this.touch("불", x, z, r, by);
      // 물 위에서는 불이 붙지 않는다
      if (wet || this.list.some((p) => (p.kind === "water" || p.kind === "shock") && near(p, { x, y, z, r: 0.1 }))) return this.tell("douse", { x, y, z, r }, by);
    }
    if (kind === "ice") return this.touch("냉기", x, z, r, by);
    if (wet && kind === "water") return;
    const p = this.put(kind, x, z, r, left, by);
    this.tell(kind === "fire" ? "ignite" : "spill", p, by);
    if (kind === "water") {
      for (const q of this.list) if (q.kind === "fire" && near(q, p)) this.douse(q, by);
      this.world.things.quench(x, z, r);
      this.world.works.heath.quench(x, z, r);
      this.world.traces?.sweep(x, z, r, false, by);
    } else if (kind === "oil" || kind === "poison") {
      const f = this.list.find((q) => (q.kind === "fire" || q.kind === "ember") && near(q, p));
      if (f) p.fuse = 6;
    }
    // 끝없이 쌓이지 않게 오래된 것부터 치운다
    const extra = this.list.filter((q) => q.left >= 0);
    if (extra.length > 24) this.list.splice(this.list.indexOf(extra[0]), 1);
  }

  /** 타는 물건을 핥는 작은 불길. 바닥에 까는 불과 달리 소리도 없고, 곁의 것을 한꺼번에 태우지 않는다. */
  flicker(x: number, y: number, z: number, r: number, left: number, by: number): void {
    const old = this.list.find((p) => p.kind === "fire" && Math.hypot(p.x - x, p.z - z) < 0.12 && Math.abs(p.y - y) < 0.3);
    if (old) return void (old.left = Math.max(old.left, left));
    this.put("fire", x, z, r, left, by).y = y;
    this.world.works.heath.light(x, z, r, by);
  }

  /** 고인 물이나 얼음 위인가. */
  damp(x: number, z: number, y: number): boolean {
    return this.list.some((p) => (p.kind === "water" || p.kind === "shock" || p.kind === "ice") && this.inside(p, x, z, y));
  }

  private douse(p: Patch, by: number): void {
    this.tell("douse", p, by);
    p.left = 0;
  }

  /** 차오른 물이 불을 덮고 기름을 쓸어 간다. */
  drown(): void {
    for (const p of this.list) if (p.left > 0 && !p.river && (p.kind === "fire" || p.kind === "oil") && this.world.depth(p.x, p.z) > 0.06 && p.y < this.world.level!) p.kind === "fire" ? this.douse(p, p.by) : (p.left = Math.min(p.left, 40));
  }

  /** 어떤 피해가 이 자리를 휩쓸었다. */
  touch(type: DmgType, x: number, z: number, r: number, by: number): void {
    const at = { x, y: this.world.top(x, z), z, r };
    if (type === "불") {
      this.world.works?.heath.light(x, z, r, by);
      this.world.traces?.sweep(x, z, r, true, by);
      for (const p of this.list) {
        if (!near(p, at) || p.left === 0) continue;
        if (p.kind === "oil" && !p.fuse) this.light(p, by);
        else if (p.kind === "poison") this.blow(p, by);
        else if (p.kind === "ice") {
          this.tell("melt", p, by);
          p.river ? (p.left = 0) : ((p.kind = "water"), (p.left = 40 * 30));
        }
      }
      for (const t of this.world.things.all.values()) if (Math.hypot(t.x - x, t.z - z) < r + 0.35 && this.world.fight.senses.open({ x, y: this.world.floor(x, z), z }, t, t.id)) this.world.things.ignite(t, by);
    } else if (type === "냉기") {
      let made = false;
      this.world.traces.sweep(x, z, r, false, by);
      this.world.works.heath.quench(x, z, r);
      this.world.things.quench(x, z, r);
      for (const p of this.list) {
        if (!near(p, at) || p.left === 0) continue;
        if (p.kind === "water" || p.kind === "shock") (p.kind = "ice"), (p.left = SURFACE.ice), (p.by = by), this.tell("freeze", p, by), (made = true);
        else if (p.kind === "fire") this.douse(p, by);
      }
      if (!made && this.afloat(x, z)) this.tell("freeze", this.put("ice", x, z, Math.max(1.3, r), SURFACE.ice, by, true), by);
    } else if (type === "번개") {
      for (const p of this.list) if (p.kind === "water" && near(p, at)) (p.then = Math.max(30, p.left - SURFACE.shocked)), (p.kind = "shock"), (p.left = SURFACE.shocked), (p.by = by), this.tell("electrify", p, by);
      if (this.afloat(x, z)) this.tell("electrify", this.put("shock", x, z, Math.max(2.4, r), SURFACE.shocked, by, true), by);
    }
  }

  private light(p: Patch, by: number): void {
    p.kind = "fire";
    p.left = SURFACE.burn;
    p.by = by || p.by;
    p.fuse = 0;
    this.tell("ignite", p, p.by);
  }

  /** 독구름에 불이 붙었다. */
  private blow(p: Patch, by: number): void {
    p.left = 0;
    this.tell("blast", p, by);
    this.world.fight.flash(p.x, p.z, p.r, [2, 6], by);
    // 한 굴에 고인 가스는 이어 터진다
    for (const q of this.list) if (q.kind === "poison" && q.left !== 0 && Math.hypot(q.x - p.x, q.z - p.z) < q.r + p.r + 1) this.blow(q, by);
  }

  private inside(p: Patch, x: number, z: number, y: number, pad = 0): boolean {
    return Math.hypot(p.x - x, p.z - z) < p.r + pad && Math.abs(y - p.y) < 0.6 && (!p.river || this.world.depth(x, z) > 0.03);
  }

  /** 밟으면 다치는 자리인가. 적은 제 발로 들어가지 않는다. */
  hot(x: number, z: number, y: number, e?: Ent): boolean {
    return this.world.works.heath.burns(x, z) || this.list.some((p) => HOT.includes(p.kind) && !(e && proof(e, p.kind)) && this.inside(p, x, z, y, 0.1));
  }

  /** 발치까지 번진 불. 늘 그 자리에 있는 모닥불은 치지 않는다. */
  fire(e: Ent, far: number): { x: number; z: number; r: number; by: number } | null {
    let best: Patch | null = null, near = far;
    for (const p of this.list) {
      const d = Math.hypot(e.x - p.x, e.z - p.z) - p.r;
      if (p.kind === "fire" && d < near && Math.abs(p.y - e.y) < 1 && this.world.fight.senses.open(p, e)) (best = p), (near = d);
    }
    return best;
  }

  /** 다치는 자리에 서 있으면 빠져나갈 방향. */
  flee(e: Ent): [number, number] | null {
    const p = this.list.find((q) => HOT.includes(q.kind) && !proof(e, q.kind) && this.inside(q, e.x, e.z, e.y));
    if (!p) return this.world.works.heath.burns(e.x, e.z) ? this.world.works.heath.away(e.x, e.z) : null;
    const d = Math.hypot(e.x - p.x, e.z - p.z);
    return d > 0.05 ? [(e.x - p.x) / d, (e.z - p.z) / d] : [1, 0];
  }

  /** 걸음이 느려지는 정도. */
  /** 발이 땅을 먹는 정도: 얼음과 기름 위에서는 slick. 잘 넘어지지 않는 사람은 그 가운데쯤이다. */
  grip(e: Ent, slick: number): number {
    for (const p of this.list) if ((p.kind === "oil" || p.kind === "ice") && this.inside(p, e.x, e.z, e.y)) return e.sheet.perks.sure ? 0.5 : slick;
    return 1;
  }

  drag(e: Ent): number {
    if (!e.grounded || !this.list.length || e.sheet.perks.sure) return 1;
    let k = 1;
    for (const p of this.list) if ((p.kind === "oil" || p.kind === "ice") && this.inside(p, e.x, e.z, e.y)) k = Math.min(k, p.kind === "oil" ? SURFACE.oilSlow : SURFACE.iceSlow);
    return k;
  }

  step(): void {
    const w = this.world, f = w.fight;
    for (const p of [...this.list]) {
      if (p.left > 0) p.left--;
      if (p.left === 0) {
        if (p.kind === "shock" && !p.river) (p.kind = "water"), (p.left = p.then);
        else continue;
      }
      // 불은 닿아 있는 기름과 독구름으로 번진다
      if ((p.kind === "fire" || p.kind === "ember") && (w.tick + p.id) % 5 === 0) {
        for (const q of this.list) if ((q.kind === "oil" || q.kind === "poison") && !q.fuse && q.left !== 0 && near(p, q)) q.fuse = 7;
        for (const t of w.things.all.values()) if (t.state !== "held" && Math.hypot(t.x - p.x, t.z - p.z) < p.r + 0.2 && Math.abs(t.y - p.y) < 0.6) w.things.warm(t, p.by);
      }
      if (p.fuse > 0 && --p.fuse === 0) p.kind === "oil" ? this.light(p, p.by) : this.blow(p, p.by);
    }
    this.list = this.list.filter((p) => p.left !== 0);
    for (const e of w.ents.values()) {
      if ((e.hp <= 0 && !w.mercy.helpless(e)) || e.npc || e.lifted || !e.grounded) continue;
      for (const p of this.list) {
        if (!this.inside(p, e.x, e.z, e.y)) continue;
        if (HOT.includes(p.kind)) {
          if (w.tick >= e.sting && !e.safe && !proof(e, p.kind) && f.senses.open(p, e)) f.scald(e, p.kind as "fire", p.by);
        } else if ((p.kind === "ice" || p.kind === "oil") && e.speed > 4 && w.tick >= e.slipAt && e.roll <= 0 && !e.sheet.perks.sure) f.slip(e);
      }
    }
  }

  states(): PatchState[] {
    return this.list.map((p) => ({ id: p.id, kind: p.kind, x: p.x, y: p.y, z: p.z, r: p.r, left: p.left < 0 ? -1 : p.left * DT }));
  }
}
