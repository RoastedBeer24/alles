// 월드: 입력을 받아 한 틱씩 나아간다. 순수 로직이며 같은 입력에는 같은 결과가 나온다.

import { heightAt, inBounds, type GameMap, type PropInst } from "./map";
import { DT, type Action, type EntityState, type Facing, type InputCmd, type SimEvent, type Snapshot } from "./types";

export const WALK_SPEED = 3.2;
export const RUN_SPEED = 5.6;
export const BODY_RADIUS = 0.3;
/** 한 걸음에 오르내릴 수 있는 높이. 비탈은 넘고 절벽은 못 넘는다. */
const MAX_STEP = 0.25;
/** 막혔을 때 비켜 가 볼 각도들. 가까운 각도부터 본다. 절벽이나 바위의 굽은 면을 타고 미끄러지게 된다. */
const DEFLECT = [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2].map((a) => [Math.cos(a), Math.sin(a)]);
/** 소품을 나눠 담는 칸 번호를 만들 때 쓰는 폭. 맵보다 넉넉하면 된다. */
const GRID_W = 4096;
const NO_INPUT: InputCmd = { mx: 0, mz: 0, run: false };

interface Ent extends EntityState {
  input: InputCmd;
}

export class World {
  tick = 0;
  private nextId = 1;
  private ents = new Map<number, Ent>();
  private events: SimEvent[] = [];
  /** 충돌하는 소품을 칸별로 나눠 담아 둔다. */
  private grid = new Map<number, PropInst[]>();

  constructor(readonly map: GameMap) {
    for (const p of map.props) {
      if (p.r <= 0) continue;
      const x0 = Math.floor(p.x - p.r - BODY_RADIUS), x1 = Math.floor(p.x + p.r + BODY_RADIUS);
      const z0 = Math.floor(p.z - p.r - BODY_RADIUS), z1 = Math.floor(p.z + p.r + BODY_RADIUS);
      for (let tz = z0; tz <= z1; tz++)
        for (let tx = x0; tx <= x1; tx++) {
          const k = tz * GRID_W + tx, list = this.grid.get(k);
          if (list) list.push(p);
          else this.grid.set(k, [p]);
        }
    }
  }

  addPlayer(): number {
    const id = this.nextId++, n = this.ents.size;
    // 일행은 시작 지점 둘레에 조금씩 떨어져 선다
    const x = this.map.spawn.x + (n % 2) * 0.9 - (n > 1 ? 0.45 : 0), z = this.map.spawn.z + Math.floor(n / 2) * 0.9;
    this.ents.set(id, { id, kind: "player", x, z, y: heightAt(this.map, x, z), facing: 0, speed: 0, mode: "adventure", input: NO_INPUT });
    return id;
  }

  removePlayer(id: number): void {
    this.ents.delete(id);
  }

  setInput(id: number, cmd: InputCmd): void {
    const e = this.ents.get(id);
    if (!e) return;
    const mx = Number.isFinite(cmd.mx) ? Math.max(-1, Math.min(1, cmd.mx)) : 0;
    const mz = Number.isFinite(cmd.mz) ? Math.max(-1, Math.min(1, cmd.mz)) : 0;
    e.input = { mx, mz, run: !!cmd.run };
  }

  act(id: number, a: Action): void {
    const e = this.ents.get(id);
    if (!e) return;
    if (a.kind === "cast") {
      if (!Number.isFinite(a.x) || !Number.isFinite(a.z)) return;
      const x = Math.max(0, Math.min(this.map.w - 0.001, a.x)), z = Math.max(0, Math.min(this.map.h - 0.001, a.z));
      this.events.push({ kind: "cast", tick: this.tick, by: id, fx: String(a.fx), x, z, y: heightAt(this.map, x, z) });
    }
  }

  teleport(id: number, x: number, z: number): void {
    const e = this.ents.get(id);
    if (!e) return;
    e.x = x;
    e.z = z;
    e.y = heightAt(this.map, x, z);
  }

  /** 그 자리에 설 수 있는가. fromY에서 한 걸음에 갈 수 있는 높이인지도 본다. */
  private free(x: number, z: number, fromY: number): boolean {
    const m = this.map, r = BODY_RADIUS;
    if (!inBounds(m, x - r, z) || !inBounds(m, x + r, z) || !inBounds(m, x, z - r) || !inBounds(m, x, z + r)) return false;
    const y = heightAt(m, x, z);
    if (Math.abs(y - fromY) > MAX_STEP) return false;
    // 몸의 가장자리가 절벽 위나 아래로 걸치지 않게 한다
    if (Math.abs(heightAt(m, x - r, z) - y) > MAX_STEP || Math.abs(heightAt(m, x + r, z) - y) > MAX_STEP) return false;
    if (Math.abs(heightAt(m, x, z - r) - y) > MAX_STEP || Math.abs(heightAt(m, x, z + r) - y) > MAX_STEP) return false;
    const list = this.grid.get(Math.floor(z) * GRID_W + Math.floor(x));
    if (list)
      for (const p of list) {
        const dx = x - p.x, dz = z - p.z, rr = p.r + r;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
    return true;
  }

  step(): void {
    this.tick++;
    for (const e of this.ents.values()) {
      let { mx, mz } = e.input;
      const len = Math.hypot(mx, mz);
      if (len < 0.05) {
        e.speed = 0;
        continue;
      }
      if (len > 1) {
        mx /= len;
        mz /= len;
      }
      const sp = e.input.run ? RUN_SPEED : WALK_SPEED, dx = mx * sp * DT, dz = mz * sp * DT;
      const ox = e.x, oz = e.z;
      if (this.free(e.x + dx, e.z + dz, e.y)) {
        e.x += dx;
        e.z += dz;
      } else {
        // 막히면 가려던 방향에서 조금씩 틀어 본다. 많이 틀수록 느려지고, 정면으로 부딪히면 멈춘다.
        for (const [c, sn] of DEFLECT) {
          const tx = (dx * c - dz * sn) * c, tz = (dx * sn + dz * c) * c;
          if (!this.free(e.x + tx, e.z + tz, e.y)) continue;
          e.x += tx;
          e.z += tz;
          break;
        }
      }
      e.y = heightAt(this.map, e.x, e.z);
      e.speed = Math.hypot(e.x - ox, e.z - oz) / DT;
      e.facing = (Math.abs(mx) > Math.abs(mz) + 0.01 ? (mx > 0 ? 2 : 3) : mz > 0 ? 0 : 1) as Facing;
    }
  }

  snapshot(): Snapshot {
    const entities: EntityState[] = [];
    for (const e of this.ents.values()) entities.push({ id: e.id, kind: e.kind, x: e.x, y: e.y, z: e.z, facing: e.facing, speed: e.speed, mode: e.mode });
    const events = this.events;
    this.events = [];
    return { tick: this.tick, entities, events };
  }
}
