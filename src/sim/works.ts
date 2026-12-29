// 맵에 딸린 장치: 경보를 울리는 북, 터지면 아래를 휩쓰는 둑, 취해 잠드는 잔치, 묶인 짐승.
// 자리와 이름은 맵이 적고(GameMap.works), 여기서는 그것이 언제 어떻게 움직이는지만 정한다.

import { STATS } from "./rules";
import { heightAt } from "./map";
import type { Thing } from "./things";
import { turnTo, yawOf, type Block, type Ent, type World } from "./world";
import type { Group } from "./fight";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 북: 치는 간격(틱)과, 몇 번 울려야 경보가 되는가. */
const BEAT = { every: 24, times: 3, reach: 1.5 };
/** 물살: 이어지는 틱, 턱에서 떨어지기까지, 앞머리가 퍼지는 빠르기(틱마다 칸), 피해, 밀리는 거리. */
export const FLOOD = { ticks: 210, fall: 16, pace: 0.34, dice: [2, 6] as [number, number], push: 2.6 };
/** 잠든 고블린이 깨는 거리: 싸우는 소리, 뛰는 소리. */
const WAKE = { fight: 6, run: 2.2 };

export class Works {
  /** 물살이 남은 틱. */
  flood = 0;
  private by = 0;
  private hit = new Set<number>();
  private beats = 0;
  private wait = 0;
  private drunk = 0;
  /** 맵에 막 들어섰다. 이미 있었던 일은 소리 없이 맞춰 둔다. */
  private fresh = true;

  constructor(private world: World) {}

  private get data() {
    return this.world.map.works;
  }

  /** 깃발에 따라 나타나고 사라지는 소품의 블록 (PropInst의 if와 not). */
  private shown = new Map<number, Block>();
  /** 그 가운데 지금 서 있는 깃발. */
  set: string[] = [];

  /** 깃발에 맞춰 다리를 놓거나 걷고, 쏟아진 돌을 쌓는다. */
  swap(): void {
    const w = this.world, flags = w.party.flags, set = new Set<string>();
    w.map.props.forEach((p, i) => {
      if (!p.if && !p.not) return;
      for (const f of [p.if, p.not]) if (f && flags.has(f)) set.add(f);
      const on = (!p.if || flags.has(p.if)) && !(p.not && flags.has(p.not)), b = this.shown.get(i), s = p.solid;
      if (on === !!b || !s) return;
      if (b) return w.removeBlock(b), void this.shown.delete(i);
      const n: Block = { ...s, baseY: s.y ?? heightAt(w.map, s.x, s.z) };
      this.shown.set(i, n);
      w.addBlock(n);
      // 그 밑에 있던 사람은 옆으로 비켜난다
      for (const e of w.ents.values()) if (e.y < n.baseY - 1 && gap(e, n) < s.shape.reach) (e.x = n.x + (e.x < n.x ? -1 : 1) * (s.shape.reach + 0.6)), (e.y = w.floor(e.x, e.z));
    });
    if ([...set].sort().join() !== this.set.join()) this.set = [...set].sort();
  }

  reset(): void {
    this.fresh = true;
    this.leg.clear();
    this.flood = this.beats = this.wait = this.drunk = 0;
    const d = this.data;
    for (const f of [d?.drum?.flag, d?.nap?.flag]) if (f) this.world.party.flags.delete(f);
  }

  step(): void {
    const w = this.world, d = this.data, flags = w.party.flags;
    if (this.fresh || w.tick % 5 === 0) this.swap();
    if (!d) return void (this.fresh = false);
    if (this.fresh || w.tick % 5 === 0) for (const t of [...w.things.all.values()]) if (t.flag && flags.has(t.flag) && !t.open) w.things.give(t, this.fresh);
    this.fresh = false;
    if (this.flood > 0) this.sweep();
    if (this.leg.size && w.tick % 10 === 0) this.flock();
    if (d.nap && w.tick % 10 === 0) this.nap();
    if (d.post && w.tick % 10 === 0 && w.fight.players().some((p) => p.hp > 0 && p.z < d.post!.z)) for (const g of w.fight.groups) if (g.band === d.post.band) g.tame = false;
  }

  // ---- 북

  private get drum(): Thing | null {
    return [...this.world.things.all.values()].find((t) => t.kind === "drum") ?? null;
  }

  /** 싸움이 난 초병 가운데 북에 가까운 고블린이 북을 치러 간다. 맡은 일이 있으면 true. */
  duty(g: Group, e: Ent): boolean {
    const w = this.world, d = this.data?.drum;
    if (!d || g.band !== d.band || w.party.flags.has(d.flag)) return false;
    const t = this.drum;
    if (!t) return false;
    const crew = g.foes.filter((q) => q.hp > 0 && !q.hero && !q.lifted && (q.kind === "goblin" || q.kind === "archer")).sort((a, b) => gap(a, t) - gap(b, t) || a.id - b.id);
    if (crew[0] !== e) return false;
    if (gap(e, t) > BEAT.reach) {
      // 갈 길이 막히면 그냥 싸운다
      const a = Math.atan2(e.x - t.x, e.z - t.z), x = t.x + Math.sin(a) * 1.1, z = t.z + Math.cos(a) * 1.1;
      if (this.beats === 0 && this.wait === 0) (this.wait = 1), this.bark(e, "북! 북 쳐라!");
      return w.fight.march(e, x, z);
    }
    e.yaw = turnTo(e.yaw, yawOf(t.x - e.x, t.z - e.z), 0.3);
    if (++this.wait % BEAT.every) return true;
    w.events.push({ kind: "drum", tick: w.tick, by: e.id, x: t.x, y: t.y, z: t.z });
    if (++this.beats >= BEAT.times) this.raise(g);
    return true;
  }

  private bark(e: Ent, text: string): void {
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text });
  }

  /** 경보가 울렸다: 이름이 적힌 무리가 모여들고, 자던 놈들은 깨고, 달래지 않은 짐승은 사나워진다. */
  private raise(from: Group): void {
    const w = this.world, d = this.data!;
    w.party.flags.add(d.drum!.flag);
    if (d.nap) this.rouse(d.nap.band);
    for (const g of w.fight.groups) {
      if (g === from || g.state === "fight") continue;
      if (g.band === d.kennel) g.tame = false;
      if (g.band && d.drum!.calls[g.band] && !w.fight.truce(g)) this.leg.set(g, 0), this.send(g, 0);
    }
  }

  /** 불려 가는 무리가 지금 향하는 길목. */
  private leg = new Map<Group, number>();
  private send(g: Group, i: number): void {
    const [x, z] = this.data!.drum!.calls[g.band!][i];
    this.world.fight.summon(g, { x, z, y: this.world.floor(x, z) });
  }
  /** 길목에 닿으면 다음 길목으로 보낸다. 먼 길은 한 번에 찾지 못한다. */
  private flock(): void {
    for (const [g, i] of [...this.leg]) {
      const alive = g.foes.filter((e) => e.hp > 0), path = this.data!.drum!.calls[g.band!], [x, z] = path[i];
      if (!alive.length || g.state === "fight" || !this.world.fight.groups.includes(g)) this.leg.delete(g);
      else if (alive.some((e) => gap(e, { x, z }) < 3.6)) i + 1 < path.length ? (this.leg.set(g, i + 1), this.send(g, i + 1)) : this.leg.delete(g);
    }
  }

  // ---- 둑

  /** 둑이 터졌다. */
  burst(by: number): void {
    if (!this.data?.flood || this.fresh) return;
    this.flood = FLOOD.ticks;
    this.by = by;
    this.hit.clear();
    const [x, z] = this.data.flood.line[0];
    this.world.events.push({ kind: "flood", tick: this.world.tick, by, x, y: this.world.floor(x, z), z });
  }

  private sweep(): void {
    const w = this.world, f = this.data!.flood!, t = FLOOD.ticks - this.flood--, [fx, fz] = f.line[f.line.length - 1];
    if (t > FLOOD.fall + 90) return;
    for (const e of [...w.ents.values()]) {
      if (e.hp <= 0 || e.npc || e.lifted || this.hit.has(e.id)) continue;
      let dx = 0, dz = 0;
      if (e.y > w.floor(fx, fz + 2) + 1.6) {
        // 위층: 냇물의 길목에 선 사람은 턱 아래로 쓸려 간다
        const p = f.line.find(([x, z]) => Math.hypot(e.x - x, e.z - z) < 1.5);
        if (!p) continue;
        (dx = (fx - e.x) * 0.25), (dz = 1);
      } else {
        const far = Math.hypot(e.x - fx, e.z - fz), { x, z, rx, rz } = f.pool;
        if (far > (t - FLOOD.fall) * FLOOD.pace || Math.hypot((e.x - x) / rx, (e.z - z) / rz) > 1) continue;
        (dx = (e.x - fx) / (far || 1)), (dz = (e.z - fz) / (far || 1));
      }
      this.hit.add(e.id);
      const by = w.ents.get(this.by) ?? null, l = Math.hypot(dx, dz) || 1;
      w.events.push({ kind: "splash", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z });
      w.fight.harm(by && w.fight.hostile(by, e) ? by : null, e, w.fight.dice.roll(...FLOOD.dice), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: dx / l, dz: dz / l, push: FLOOD.push });
    }
  }

  // ---- 잔치

  /** 가까이서 가만히 기다리면 잔치가 저문다. 잠든 놈들은 곁에서 싸우거나 뛰어야 깬다. */
  private nap(): void {
    const w = this.world, d = this.data!, n = d.nap!, flags = w.party.flags, g = w.fight.groups.find((q) => q.band === n.band && q.foes.some((e) => e.hp > 0));
    if (!g || g.state !== "calm" || w.fight.truce(g)) return;
    const ps = w.fight.players().filter((p) => p.hp > 0);
    if (!flags.has(n.flag)) {
      if (d.drum && flags.has(d.drum.flag)) return;
      if (ps.some((p) => gap(p, g.foes[0]) < n.near)) this.drunk += 10;
      if (this.drunk < n.ticks || g.foes.some((e) => e.hp > 0 && e.wary > 0.2)) return;
      flags.add(n.flag);
      const e = g.foes.find((q) => q.hp > 0)!;
      this.bark(e, "딸꾹. 한 잔만… 더…");
    }
    for (const e of g.foes) if (e.hp > 0 && w.fight.idle(e)) (e.mind!.doze = true), (e.resting = 1), (e.wary = 0);
    if (g.foes.some((e) => e.mind!.doze && e.hp > 0 && ps.some((p) => gap(p, e) < (p.swing || p.task ? WAKE.fight : p.speed > 4.2 ? WAKE.run : 0)))) this.rouse(n.band);
  }

  /** 잠든 무리를 깨운다. */
  rouse(band: string): void {
    const n = this.data?.nap;
    if (n?.band !== band) return;
    this.world.party.flags.delete(n.flag);
    this.drunk = 0;
    for (const g of this.world.fight.groups) if (g.band === band) for (const e of g.foes) if (e.mind!.doze) (e.mind!.doze = false), (e.resting = 0), (e.mind!.idle = STATS[e.kind].blows[0].len);
  }
}
