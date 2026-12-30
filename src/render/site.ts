// 지금 서 있는 곳: 맵 하나에 딸린 것들(땅, 소품, 나무, 늘 켜진 이펙트)을 묶어 세우고 치운다.
// 넓은 맵은 한꺼번에 다 그릴 수 없으므로, 카메라가 움직일 때마다 그 둘레의 것만 세워 둔다.

import * as THREE from "three";
import { buildCatalog } from "../art/catalog";
import { heightAt, solidTop, type GameMap, type PropInst, type Solid } from "../sim/map";
import { type Fire, firesOf } from "../sim/traces";
import { Ashfall } from "./ashfall";
import { Blaze } from "./blaze";
import { CaveLayer } from "./cave";
import type { FxLayer } from "./fx";
import { FallingLeaves } from "./leaves";
import { Bins, type Frame } from "./near";
import { NatureModels } from "./nature-models";
import { PropModels, type LooseModels } from "./prop-models";
import { PropLayer } from "./sprites";
import { SIGHT, Terrain } from "./terrain";

/** 카메라가 이만큼 움직일 때마다 둘레를 다시 고른다 (칸). 보이는 범위보다 그만큼 넉넉히 세워 둔다. */
const MOVE = 4;

let catalog: ReturnType<typeof buildCatalog> | null = null;

export class Site {
  readonly group = new THREE.Group();
  readonly terrain: Terrain;
  readonly models: PropModels;
  readonly nature: NatureModels;
  /** 굴속이면 그 불빛과 냇물. */
  readonly cave: CaveLayer | null;
  /** 잿빛 땅이 있는 맵이면 내리는 재. */
  readonly ash: Ashfall | null;
  /** 황야면 풀불. */
  readonly blaze: Blaze | null;
  private props: PropLayer;
  private leaves: FallingLeaves;
  private solids: Bins<PropInst>;
  private fires = new Map<number, { end(): void }>();
  private at: { x: number; z: number } | null = null;
  private lines: THREE.LineSegments | null = null;
  private movedKey = "";
  /** 이야기에 따라 생기거나 사라지는 소품만. 틱마다 수만 개를 훑지 않게. */
  private gated: { p: PropInst; i: number }[];

  constructor(readonly map: GameMap, aniso: number, private fx: FxLayer, private loose: LooseModels) {
    this.hearths = firesOf(map);
    this.gated = map.props.flatMap((p, i) => (p.if || p.not ? [{ p, i }] : []));
    this.terrain = new Terrain(map, aniso);
    this.props = new PropLayer(map, (catalog ??= buildCatalog()));
    this.models = new PropModels(map);
    this.nature = new NatureModels(map);
    this.leaves = new FallingLeaves(map);
    this.solids = new Bins(map.props.filter((p) => p.solid), (p) => p.solid!);
    this.group.add(this.terrain.group, this.props.group, this.models.group, this.nature.group, this.leaves.mesh);
    this.cave = map.cave || map.lamps ? new CaveLayer(map) : null;
    if (this.cave) this.group.add(this.cave.group);
    this.ash = map.paint.ash ? new Ashfall(map) : null;
    if (this.ash) this.group.add(this.ash.mesh);
    this.blaze = map.paint.moor ? new Blaze(map) : null;
    if (this.blaze) this.group.add(this.blaze.group);
    // 움직이는 물건의 선은 물건에 붙여 함께 움직인다
    const known = new Set<string>();
    for (const { solid: s, loose: l, kind, variant } of map.props) {
      if (!s || !l || known.has(`${kind}:${variant}`)) continue;
      known.add(`${kind}:${variant}`);
      loose.outline(kind, variant, outline({ ...s, x: 0, z: 0, yaw: 0 }, 0));
    }
  }

  /** 옮겨진 돌과 통나무를 본래 자리에서 지운다. things는 움직이는 물건들. */
  moved(things: { from: number; kind: string }[], raised: string[], out: number[] = []): void {
    this.snuff(out);
    const gate = this.map.cave?.stream?.flag;
    if (this.cave) this.cave.full = gate ? raised.includes(gate) : !things.some((t) => t.kind === "dam");
    if (this.cave) this.cave.raised = raised;
    const gone = [...things.filter((t) => t.from >= 0).map((t) => t.from), ...this.gated.filter(({ p }) => (p.if && !raised.includes(p.if)) || (p.not && raised.includes(p.not))).map(({ i }) => i), ...this.doused], key = gone.join();
    if (key === this.movedKey) return;
    this.movedKey = key;
    const set = new Set(gone);
    this.nature.hide(set);
    this.models.hide(set);
  }

  private hearths: Fire[];
  /** 누가 끈 불꽃의 그림. */
  private cold = new Set<number>();
  private outKey = "";
  /** 꺼진 모습으로 갈아 끼운 등불과 횃불. */
  private doused: number[] = [];
  /** 끄고 켠 불을 그림에도 옮긴다. */
  private snuff(out: number[]): void {
    const key = out.join();
    if (key === this.outKey) return;
    this.outKey = key;
    const list = out.map((i) => this.hearths[i]).filter(Boolean);
    this.cold = new Set(list.map((f) => f.flame));
    if (this.cave) this.cave.out = new Set(list.flatMap((f) => f.lamps));
    this.models.cool(list.filter((f) => f.camp || f.prop >= 0));
    this.doused = list.filter((f) => f.prop >= 0).map((f) => f.prop);
    if (this.frame) this.kindle(this.frame);
  }
  private frame: Frame | null = null;

  /** 카메라가 (x, z)를 본다. */
  focus(x: number, z: number): void {
    if (this.at && Math.hypot(x - this.at.x, z - this.at.z) < MOVE) return;
    this.at = { x, z };
    const f: Frame = { x0: x - SIGHT.west - MOVE, x1: x + SIGHT.east + MOVE, z0: z - SIGHT.north - MOVE, z1: z + SIGHT.south + MOVE };
    this.terrain.focus(x, z);
    this.props.show(f);
    this.models.show(f);
    this.nature.show(f);
    this.leaves.show(f);
    this.kindle((this.frame = f));
    if (this.lines) this.draw();
  }

  /** 화면 둘레의 불꽃을 피우고, 멀어졌거나 꺼진 것은 거둔다. */
  private kindle(f: Frame): void {
    this.map.ambient.forEach((a, i) => {
      const near = !this.cold.has(i) && a.x > f.x0 && a.x < f.x1 && a.z > f.z0 && a.z < f.z1, on = this.fires.get(i);
      if (near && !on) this.fires.set(i, this.fx.spawn(a.fx, a.x, heightAt(this.map, a.x, a.z), a.z, { lift: a.lift, glow: a.glow, seed: i + 1, stay: true }));
      else if (!near && on) {
        on.end();
        this.fires.delete(i);
      }
    });
  }

  /** 둘레의 땅과 모델이 다 갖춰지면 끝난다. */
  whole(): Promise<unknown> {
    return Promise.all([this.terrain.whole(), this.models.ready, this.nature.ready]);
  }

  /** (x, z)에 있는 덤불이나 밀. */
  bush(x: number, z: number): (Solid & { kind: string }) | null {
    for (const { solid: s, kind } of this.solids.within(x - 2, z - 2, x + 2, z + 2)) if (s!.shape.soft && Math.hypot(s!.x - x, s!.z - z) < s!.shape.reach * s!.scale * 0.85) return { ...s!, kind };
    return null;
  }

  /** 부딪히는 범위의 선. */
  set showSolids(on: boolean) {
    if (on === !!this.lines) return;
    if (on) {
      this.lines = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, fog: false }));
      this.lines.renderOrder = 10;
      this.lines.frustumCulled = false;
      this.group.add(this.lines);
      this.draw();
    } else {
      this.group.remove(this.lines!);
      this.lines!.geometry.dispose();
      this.lines = null;
    }
  }

  /** 올라설 수 있는 낮은 것은 노랑, 못 넘는 것은 빨강, 헤치고 가는 덤불은 초록. */
  private draw(): void {
    const pts: number[] = [], cols: number[] = [], a = this.at;
    if (a)
      for (const { solid, loose } of this.solids.within(a.x - 22, a.z - 24, a.x + 22, a.z + 16)) {
        if (loose) continue;
        const s = solid!, c = s.shape.soft ? [0.4, 1, 0.4] : s.shape.tall ? [1, 0.25, 0.2] : [1, 0.85, 0.2], ring = outline(s, s.y ?? heightAt(this.map, s.x, s.z));
        ring.forEach((p, i) => (pts.push(...p, ...ring[(i + 1) % ring.length]), cols.push(...c, ...c)));
      }
    const g = this.lines!.geometry;
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
  }

  get count(): number {
    return this.props.count + this.models.count + this.nature.count;
  }

  dispose(): void {
    for (const f of this.fires.values()) f.end();
    this.fires.clear();
    this.showSolids = false;
    this.terrain.dispose();
    this.props.dispose();
    this.leaves.dispose();
    this.ash?.dispose();
    this.blaze?.dispose();
    this.cave?.dispose();
    this.group.removeFromParent();
  }
}

/** 물건의 높이를 촘촘히 재어, 걸어서 못 넘는 자리의 테두리를 그 높이에 그린다. */
function outline(s: Solid, y: number): number[][] {
  const R = s.shape.reach * s.scale, N = 72;
  return Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    let d = R;
    while (d > 0 && solidTop(s, s.x + dx * d, s.z + dz * d) < 0.12) d -= 0.01;
    const x = s.x + dx * d, z = s.z + dz * d;
    return [x, y + Math.min(1, Math.max(0, solidTop(s, x, z))), z];
  });
}
