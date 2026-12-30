// 오르내리기: 밧줄, 사다리, 바위턱, 무너진 틈을 제 손발로 지난다. 화면이 어두워지지 않고, 싸우는 중에도 한 사람씩 탈 수 있다.
// 매달린 동안에는 아무것도 하지 못하고, 얻어맞으면 떨어진다. 동료와 적도 같은 줄을 탄다 (nav.ts의 links).

import { heightAt, type Gate } from "./map";
import { DT } from "./types";
import { modOf } from "./hero";
import { isMute } from "./rules";
import type { Link } from "./nav";
import { BATTER, yawOf, type Ent, type World } from "./world";

/** 초당 나아가는 거리: 옆으로, 줄이나 사다리를 오를 때, 바위턱을 오를 때, 내려올 때, 틈을 기어갈 때. */
const PACE = { side: 2.6, rope: 1.8, rock: 1.45, down: 2.7, crawl: 1.7 };
/** 벽에 붙은 몸이 벽에서 떨어진 거리. */
const HUG = 0.2;
/** 앞사람이 이만큼은 올라가야 뒤따라 잡는다 (칸). */
const SPACE = 1.1;

type How = NonNullable<Gate["climb"]>;
interface Knot { x: number; y: number; z: number }
/** 한 줄의 길. wall은 같은 벽의 위아래 줄을 묶는 이름. */
interface Path { how: How; knots: Knot[]; up: boolean; yaw: number; wall: string; end: Knot }
export interface Climb { gate: number; knots: Knot[]; i: number; at: number; done: number }

const far = (a: Knot, b: Knot) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

export class Climbs {
  private paths = new Map<number, Path>();
  private open = "";

  constructor(private world: World) {}

  /** 그 길목이 제 발로 지나는 줄이면 그 길. */
  path(gate: number): Path | null {
    const w = this.world, g = w.map.gates?.[gate];
    if (!g?.climb) return null;
    let p = this.paths.get(gate);
    if (!p) this.paths.set(gate, (p = this.trace(g, g.climb)));
    return p;
  }

  private trace(g: Gate, how: How): Path {
    const w = this.world, m = w.map, l = Math.hypot(g.at.x - g.x, g.at.z - g.z), ux = (g.at.x - g.x) / l, uz = (g.at.z - g.z) / l;
    const p = (d: number, y?: number): Knot => ({ x: g.x + ux * d, z: g.z + uz * d, y: y ?? w.floor(g.x + ux * d, g.z + uz * d) });
    const wall = `${Math.round((g.x + g.at.x) / 6)},${Math.round((g.z + g.at.z) / 6)}`, y0 = heightAt(m, g.x, g.z), y1 = heightAt(m, g.at.x, g.at.z);
    if (how === "crawl") return { how, knots: [p(l)], up: false, yaw: yawOf(ux, uz), wall, end: p(l) };
    if (how === "window") {
      const sill = Math.max(y0, y1) + 1.25;
      return { how: "window", knots: [p(l * 0.36), p(l * 0.42, sill), p(l * 0.62, sill), p(l)], up: true, yaw: yawOf(ux, uz), wall, end: p(l) };
    }
    // 낮은 데서 높은 데로 훑으며 벽을 찾는다. 중간에 턱이 있으면 그 턱을 딛고 다시 오른다
    const up = y1 > y0, s = up ? 1 : -1, q = (d: number, y?: number) => p(up ? d : l - d, y), h = (d: number) => heightAt(m, q(d, 0).x, q(d, 0).z);
    const walls: { d: number; low: number; high: number }[] = [];
    for (let d = 0; d < l - 0.05; d += 0.05) {
      const rise = h(d + 0.05) - h(d), last = walls[walls.length - 1];
      if (rise < 0.25) continue;
      if (last && d - last.d < 0.12) (last.d = d + 0.05), (last.high = h(d + 0.1));
      else walls.push({ d: d + 0.025, low: h(d), high: h(d + 0.1) });
    }
    /** 짐이나 사다리의 살이 아니라 땅을 딛는가. */
    const stands = (d: number) => d >= 0 && d <= l && w.clear(q(d).x, q(d).z, q(d).y) && q(d).y - h(d) < 0.3;
    const lean = (k: (typeof walls)[number]) => HUG + BATTER * (k.high - k.low);
    let foot = walls[0].d - lean(walls[0]) - 0.16, top = walls[walls.length - 1].d + 0.5;
    while (foot > 0 && !stands(foot)) foot -= 0.1;
    while (top < l && !stands(top)) top += 0.1;
    const knots = [q(Math.max(0, foot))];
    for (const k of walls) knots.push(q(k.d - lean(k), Math.min(k.low, h(k.d - lean(k)))), q(k.d - HUG, k.high - 0.12), q(k.d + 0.2, k.high));
    knots.push(q(Math.min(l, top)));
    if (!up) knots.reverse();
    return { how, knots, up, yaw: yawOf(ux * s, uz * s), wall, end: knots[knots.length - 1] };
  }

  /** 손과 발로 오를 줄 아는가. 짐승과 말 못 하는 것, 줄이 버티지 못하는 덩치는 아니다. */
  can(e: Ent): boolean {
    return !isMute(e.kind) && e.kind !== "ogre" && e.kind !== "king" && !e.npc;
  }

  /** 지금 잡을 수 있는 줄인가. 앞사람이 매달려 있으면 조금 기다린다. */
  free(e: Ent, gate: number): boolean {
    const p = this.path(gate);
    if (!p) return false;
    for (const q of this.world.ents.values()) {
      const c = q !== e && q.climb, o = c && this.path(c.gate);
      if (c && o && o.wall === p.wall && (o.up !== p.up || c.gate !== gate || c.done < SPACE)) return false;
    }
    return true;
  }

  /** 줄을 잡는다. */
  start(e: Ent, gate: number): boolean {
    const p = this.path(gate), w = this.world;
    if (!p || !this.can(e) || !e.grounded || e.hp <= 0 || e.roll > 0 || e.prone > 0 || e.hurt > 0 || e.fly > 0 || e.lifted || e.aboard || e.talk || e.abed || e.buffs.has("held") || e.climb || !this.free(e, gate)) return false;
    if (e.hold && !w.things.putDown(e)) return false;
    e.swing = e.task = null;
    e.resting = 0;
    e.sneak = p.how === "crawl" && e.sneak;
    e.kx = e.kz = e.vy = 0;
    e.grounded = false;
    e.climb = { gate, knots: [{ x: e.x, y: e.y, z: e.z }, ...p.knots], i: 0, at: 0, done: 0 };
    return true;
  }

  /** 손을 놓는다. 벽에 매달려 있었으면 그대로 떨어진다. */
  drop(e: Ent): void {
    const c = e.climb, w = this.world;
    if (!c) return;
    e.climb = null;
    const p = this.path(c.gate)!;
    if (p.how === "crawl" || p.how === "window") {
      // 틈에 낀 채로 두지 않는다: 가까운 쪽 끝으로 나온다
      const a = c.knots[0], b = p.end, k = Math.hypot(e.x - a.x, e.z - a.z) < Math.hypot(e.x - b.x, e.z - b.z) ? a : b;
      (e.x = k.x), (e.z = k.z);
      if (p.how === "crawl") e.y = w.floor(e.x, e.z);
    }
    else {
      // 벽과 줄에서 몸을 떼며 떨어진다
      const s = Math.sin(p.yaw), k = Math.cos(p.yaw);
      for (let d = 0; d < 1.4 && w.floor(e.x + s * d, e.z + k * d) > e.y + 0.05; d += 0.05) if (w.floor(e.x + s * (d + 0.05), e.z + k * (d + 0.05)) <= e.y + 0.05) (e.x += s * (d + 0.05)), (e.z += k * (d + 0.05)), (d = 9);
    }
    e.vy = 0;
    e.peak = e.y;
    e.grounded = Math.abs(e.y - w.floor(e.x, e.z)) < 0.05;
    if (e.grounded) e.y = w.floor(e.x, e.z);
  }

  /** 한 틱 나아간다. 아직 매달려 있으면 true. */
  hang(e: Ent): boolean {
    const c = e.climb!, p = this.path(c.gate)!, tight = p.how === "crawl";
    if (e.hp <= 0 || e.prone > 0 || e.tossed || e.fly > 0 || (e.hurt > 0 && !tight) || e.buffs.has("held")) return this.drop(e), false;
    e.kx = e.kz = 0;
    const slow = e.buffs.has("slow") ? 0.5 : 1, arm = e.hero ? 1 + Math.max(-0.3, Math.min(0.4, modOf(e.hero.abil.str) * 0.07)) : 1;
    let left = DT;
    while (left > 0 && c.i < c.knots.length - 1) {
      const a = c.knots[c.i], b = c.knots[c.i + 1], l = far(a, b), rise = b.y - a.y, steep = Math.abs(rise) > 0.6 * l;
      const v = (tight ? PACE.crawl : !steep ? PACE.side : rise < 0 ? PACE.down : p.how === "rock" ? PACE.rock * arm : PACE.rope * arm) * slow, step = Math.min(v * left, l - c.at);
      c.at += step;
      c.done += step;
      left -= step / v + 1e-9;
      if (c.at >= l - 1e-6) (c.i += 1), (c.at = 0);
      else {
        const k = c.at / l;
        (e.x = a.x + (b.x - a.x) * k), (e.y = a.y + rise * k), (e.z = a.z + (b.z - a.z) * k);
      }
      e.yaw = steep ? p.yaw : l > 0.05 && !(c.i > 0 && c.i < c.knots.length - 2) ? yawOf(b.x - a.x, b.z - a.z) : p.how === "window" ? e.yaw : p.yaw;
    }
    if (c.i < c.knots.length - 1) return true;
    const b = c.knots[c.knots.length - 1];
    e.climb = null;
    (e.x = b.x), (e.z = b.z), (e.y = this.world.floor(b.x, b.z));
    e.vy = 0;
    e.peak = e.y;
    e.grounded = true;
    e.jam = 0;
    return false;
  }

  /** 벽에 매달려 있는가 (걸어서 줄로 다가가거나 위에 올라선 뒤가 아니라). */
  gripping(e: Ent): boolean {
    const c = e.climb;
    if (!c || c.i >= c.knots.length - 1) return false;
    const a = c.knots[c.i], b = c.knots[c.i + 1];
    return Math.abs(b.y - a.y) > 0.6 * far(a, b) && this.path(c.gate)!.how !== "crawl";
  }

  /** 열려 있는 줄을 길 찾기에 알린다. 깃발이 바뀌었을 때만 다시 적는다. */
  tell(): void {
    const w = this.world, gates = w.map.gates ?? [], open = gates.flatMap((g, i) => (g.climb && this.stands(g) ? [i] : [])), key = open.join();
    if (key === this.open) return;
    this.open = key;
    const links: Link[] = open.map((i) => {
      const p = this.path(i)!, g = gates[i];
      let long = 0;
      for (let k = 1; k < p.knots.length; k++) long += far(p.knots[k - 1], p.knots[k]);
      return { gate: i, x: g.x, z: g.z, y: w.floor(g.x, g.z), to: p.end, cost: Math.round((long / (p.up || p.how === "crawl" ? 1.7 : 2.7)) * 5 * 20 + 60) };
    });
    w.fight.nav.join(links);
    w.fight.rubble.join(links);
  }

  /** 깃발이 맞아 지금 있는 길목인가. */
  stands(g: Gate): boolean {
    const f = this.world.party.flags;
    return (!g.if || f.has(g.if)) && !(g.not && f.has(g.not));
  }
}
