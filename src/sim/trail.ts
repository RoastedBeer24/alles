// 지나온 길: 일행이 걸은 자리에 점을 남기고, 이어 걸은 점끼리 잇는다. 지도에서 "여기로 간다"를 고르면 이 길로만 간다.
// 그래서 눈으로만 본 곳이나 뛰어내리기만 한 벼랑 위로는 갈 수 없고, 그사이에 끊긴 길(들린 다리, 찬 물)로도 갈 수 없다.
// 가는 길에 적이 있으면 그 앞에서 멈춘다.

import { REGIONS } from "../maps/realm";
import { TRAIL } from "./rules";
import type { Ent, World } from "./world";

interface Crumb { x: number; z: number; y: number; to: Set<number> }

export class Trail {
  private crumbs: Crumb[] = [];
  /** 사람마다 마지막으로 밟은 점과 그때의 자리. */
  private last = new Map<number, { n: number; x: number; z: number }>();
  /** 지금 여기서 갈 수 있는 곳: 맵의 자리는 id, 이웃한 지역은 "@지역". 지도가 읽는다. */
  open: string[] = [];

  constructor(private world: World) {}

  step(): void {
    const w = this.world;
    if (w.map.camp) return;
    if (w.tick % TRAIL.every === 0) for (const e of w.party.all()) if (!e.bot) this.mark(e);
    if (w.tick % TRAIL.look === 0) this.look();
  }

  /** 지금 선 자리를 길에 적는다. */
  mark(e: Ent): void {
    if (e.hp <= 0 || !e.grounded || e.lifted || e.climb || e.fly > 0) return;
    const w = this.world, was = this.last.get(e.id), y = w.floor(e.x, e.z);
    const from = was && Math.hypot(was.x - e.x, was.z - e.z) < TRAIL.leap ? was.n : -1;
    let near = -1, best: number = TRAIL.join;
    this.crumbs.forEach((c, i) => {
      const d = Math.hypot(c.x - e.x, c.z - e.z);
      if (d < best && Math.abs(c.y - y) < 1.2 && this.level(e.x, e.z, y, c)) (best = d), (near = i);
    });
    const a = this.crumbs[from];
    if (near < 0 && a && Math.hypot(a.x - e.x, a.z - e.z) < TRAIL.gap && Math.abs(a.y - y) < 1.2) return void (was!.x = e.x, was!.z = e.z);
    if (near < 0) {
      if (this.crumbs.length >= TRAIL.most) return;
      near = this.crumbs.push({ x: e.x, z: e.z, y, to: new Set() }) - 1;
    }
    if (a && from !== near) {
      a.to.add(near);
      // 뛰어내린 벼랑은 도로 오르지 못한다. 줄을 탔거나 걸어 내려온 비탈은 되돌아간다
      if (a.y - y < TRAIL.drop || this.roped(a, this.crumbs[near])) this.crumbs[near].to.add(from);
    }
    this.last.set(e.id, { n: near, x: e.x, z: e.z });
  }

  /** 두 점 사이에 줄이나 바위턱이 있는가. */
  private roped(a: Crumb, b: Crumb): boolean {
    const near = (p: Crumb, x: number, z: number) => Math.hypot(p.x - x, p.z - z) < TRAIL.gap + 2;
    return !!this.world.map.gates?.some((g) => g.climb && ((near(a, g.x, g.z) && near(b, g.at.x, g.at.z)) || (near(b, g.x, g.z) && near(a, g.at.x, g.at.z))));
  }

  /** 턱이나 벽 없이 곧장 걸어갈 수 있는가. */
  private level(x: number, z: number, y: number, c: Crumb): boolean {
    const w = this.world, n = Math.ceil(Math.hypot(c.x - x, c.z - z) / 0.4);
    let h = y;
    for (let i = 1; i <= n; i++) {
      const px = x + ((c.x - x) * i) / n, pz = z + ((c.z - z) * i) / n, f = w.floor(px, pz);
      if (Math.abs(f - h) > 0.6 || !w.clear(px, pz, f)) return false;
      h = f;
    }
    return true;
  }

  /** 점에 지금도 설 수 있는가. 다리가 들렸거나 물이 찼으면 바닥이 다르다. */
  private stands(c: Crumb): boolean {
    const w = this.world;
    return Math.abs(w.floor(c.x, c.z) - c.y) < 0.9 && w.clear(c.x, c.z, w.floor(c.x, c.z)) && !w.ground.hot(c.x, c.z, c.y);
  }

  /** p가 선 자리에서 길을 따라 닿는 점과, 거기까지의 앞 점. */
  private reach(p: { x: number; z: number; y: number }): Map<number, number> {
    const far = new Map<number, number>(), dist = new Map<number, number>(), queue: number[] = [], done = new Set<number>();
    this.crumbs.forEach((c, i) => {
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d < TRAIL.gap + 2 && Math.abs(c.y - p.y) < 2 && this.stands(c) && (d < 1 || this.level(p.x, p.z, p.y, c))) far.set(i, -1), dist.set(i, d), queue.push(i);
    });
    while (queue.length) {
      let k = 0;
      for (let i = 1; i < queue.length; i++) if (dist.get(queue[i])! < dist.get(queue[k])!) k = i;
      const n = queue.splice(k, 1)[0], c = this.crumbs[n];
      if (done.has(n)) continue;
      done.add(n);
      for (const m of c.to) {
        const q = this.crumbs[m], d = dist.get(n)! + Math.hypot(q.x - c.x, q.z - c.z);
        if (done.has(m) || d >= (dist.get(m) ?? Infinity) || !this.stands(q)) continue;
        dist.set(m, d), far.set(m, n), queue.push(m);
      }
    }
    return far;
  }

  /** (x, z)에서 가장 가까운, 닿는 점. */
  private by(far: Map<number, number>, x: number, z: number, r: number): number {
    let at = -1, best = r;
    for (const n of far.keys()) {
      const d = Math.hypot(this.crumbs[n].x - x, this.crumbs[n].z - z);
      if (d < best) (best = d), (at = n);
    }
    return at;
  }

  /** 이웃한 지역으로 난 문 가운데 열려 있고 가 본 곳으로 가는 것. */
  private doors(): { id: string; gate: number }[] {
    const { map, party } = this.world, has = (f: string) => party.flags.has(f);
    return (map.gates ?? []).flatMap((g, gate) => {
      const r = !g.stay && !g.climb && g.to !== "camp" && g.to !== (map.site ?? map.id) && (!g.if || has(g.if)) && (!g.not || !has(g.not)) && REGIONS.find((q) => q.id === g.to);
      return r && has(r.mark) ? [{ id: `@${r.id}`, gate }] : [];
    });
  }

  private look(): void {
    const w = this.world, p = w.party.all().find((e) => !e.bot);
    if (!p?.grounded || p.hp <= 0) return;
    const far = this.reach(p), out: string[] = [];
    for (const s of w.map.places ?? []) if (Math.hypot(s.x - p.x, s.z - p.z) > TRAIL.here && this.by(far, s.x, s.z, TRAIL.spot) >= 0) out.push(s.id);
    for (const d of this.doors()) if (!out.includes(d.id) && this.by(far, w.map.gates![d.gate].x, w.map.gates![d.gate].z, w.map.gates![d.gate].r + TRAIL.gap) >= 0) out.push(d.id);
    if (out.join() !== this.open.join()) this.open = out;
  }

  /** p에서 to까지 길을 따라간다. 닿는 자리와, 적 때문에 앞에서 멈췄는지를 돌려준다. 길이 없으면 null. */
  route(p: Ent, to: string): { x: number; z: number; name: string; gate: number; cut: boolean } | null {
    const w = this.world, far = this.reach(p), spot = w.map.places?.find((s) => s.id === to), best = { n: -1, gate: -1 };
    if (spot) best.n = this.by(far, spot.x, spot.z, TRAIL.spot);
    else for (const d of this.doors()) {
      // 같은 곳으로 가는 문이 여럿이면 가까운 쪽
      const g = w.map.gates![d.gate], n = d.id === to ? this.by(far, g.x, g.z, g.r + TRAIL.gap) : -1;
      if (n >= 0 && (best.n < 0 || this.steps(far, n) < this.steps(far, best.n))) (best.n = n), (best.gate = d.gate);
    }
    if (best.n < 0) return null;
    const way: number[] = [];
    for (let n = best.n; n >= 0; n = far.get(n)!) way.unshift(n);
    const foes = w.fight.groups.filter((g) => !w.fight.truce(g)).flatMap((g) => g.foes.filter((e) => e.hp > 0));
    const bad = way.findIndex((n) => foes.some((e) => Math.hypot(e.x - this.crumbs[n].x, e.z - this.crumbs[n].z) < TRAIL.foe && Math.abs(e.y - this.crumbs[n].y) < 5));
    const name = spot?.name ?? "", end = bad < 0 ? best.n : bad ? way[bad - 1] : -1;
    if (end < 0) return { x: p.x, z: p.z, name, gate: -1, cut: true };
    return { x: this.crumbs[end].x, z: this.crumbs[end].z, name, gate: bad < 0 ? best.gate : -1, cut: bad >= 0 };
  }
  private steps(far: Map<number, number>, n: number): number {
    let k = 0;
    for (; n >= 0; n = far.get(n)!) k++;
    return k;
  }

  /** 저장에 적는 글. 점마다 "x,z,y" 뒤에 앞서 적은 점으로 난 길을 붙인다. 몇 점 앞인지만 적고, 한쪽으로만 난 길에는 방향을 단다. */
  pack(): string {
    const n = (v: number) => Math.round(v * 5).toString(36);
    return this.crumbs.map((c, i) => {
      let out = `${n(c.x)},${n(c.z)},${n(c.y)}`;
      for (let k = Math.max(0, i); k-- > 0; ) {
        const go = c.to.has(k), come = this.crumbs[k].to.has(i);
        if (go || come) out += `${go && come ? "=" : go ? ">" : "<"}${(i - k).toString(36)}`;
      }
      return out;
    }).join(";");
  }
  load(text: string | undefined): void {
    this.crumbs = [];
    this.last.clear();
    if (!text) return;
    for (const [i, part] of text.split(";").entries()) {
      const [x, z, y] = part.split(/[=<>]/)[0].split(",").map((v) => parseInt(v, 36) / 5), c: Crumb = { x, z, y, to: new Set() };
      this.crumbs.push(c);
      for (const [, way, back] of part.matchAll(/([=<>])([0-9a-z]+)/g)) {
        const k = i - parseInt(back, 36), o = this.crumbs[k];
        if (!o || o === c) continue;
        if (way !== "<") c.to.add(k);
        if (way !== ">") o.to.add(i);
      }
    }
  }
}

/** 저장에 적힌 것이 길로 읽을 만한 글인가. */
export const isTrail = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length < 60000 && /^-?[0-9a-z]+,-?[0-9a-z]+,-?[0-9a-z]+([=<>][0-9a-z]+)*(;-?[0-9a-z]+,-?[0-9a-z]+,-?[0-9a-z]+([=<>][0-9a-z]+)*)*$/.test(v) && v.split(";").length <= TRAIL.most;
