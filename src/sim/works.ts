// 맵에 딸린 장치: 경보를 울리는 북, 터지면 아래를 휩쓰는 둑, 취해 잠드는 잔치, 묶인 짐승, 매단 돌과 투석기, 사이가 틀어진 두 패.
// 자리와 이름은 맵이 적고(GameMap.works), 여기서는 그것이 언제 어떻게 움직이는지만 정한다.

import { PEOPLE } from "../story/cast";
import { MANNERS, STATS } from "./rules";
import { heightAt, type MapWorks } from "./map";
import type { Thing } from "./things";
import { turnTo, yawOf, type Block, type Ent, type World } from "./world";
import type { Group } from "./fight";
import { Ashes } from "./ashes";
import { Heath } from "./heath";
import { Mine } from "./mine";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 북: 치는 간격(틱)과, 몇 번 울려야 경보가 되는가. */
const BEAT = { every: 24, times: 3, reach: 1.5 };
/** 물살: 이어지는 틱, 턱에서 떨어지기까지, 앞머리가 퍼지는 빠르기(틱마다 칸), 피해, 밀리는 거리. */
export const FLOOD = { ticks: 210, fall: 16, pace: 0.34, dice: [2, 6] as [number, number], push: 2.6 };
/** 잠든 고블린이 깨는 거리: 싸우는 소리, 뛰는 소리. */
const WAKE = { fight: 6, run: 2.2 };
/** 마을 싸움에서 쓰러진 제 편이 다시 일어나는 죽음 내성의 난이도와, 일어나며 하는 말. */
const HEARTEN = 6, RISE = ["…이겼어? 정말로?", "아야. 천국치고는 바닥이 딱딱한데.", "누가 내 손 좀 잡아 줘.", "종소리가 아직도 귀에서 울려."];
/** 매단 돌과 투석기의 돌: 피해와 민첩 내성, 초병이 밧줄을 끊기까지, 날아가는 데 걸리는 틱. */
export const STONES = { dice: [3, 8] as [number, number], dc: 13, cut: 45, fly: 50 };

/** 버팀목이 부러지고 천장이 내려앉기까지. */
export const SAG = 54;
/** 내달리는 말: 피해, 밀리는 거리, 부딪는 거리, 아무리 늦어도 사라지는 틱. */
export const TRAMPLE = { dice: [2, 6] as [number, number], push: 1.6, r: 1.05, ticks: 1200 };
/** 통행세를 내지 않고 지나가는 사람을 한 번 부른 뒤, 덤비기까지 참는 틱. */
const TOLL = 75;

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

  /** 재바람과 재가 된 사람들, 용. */
  readonly ash: Ashes;
  /** 황야의 바람과 불, 털소 떼와 와이번. */
  readonly heath: Heath;
  /** 폐광의 파도와 광차, 죽은 이들. */
  readonly mine: Mine;
  constructor(private world: World) {
    this.ash = new Ashes(world);
    this.heath = new Heath(world);
    this.mine = new Mine(world);
  }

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
    // 모델에 붙은 것이 달라지는 표시 (와이번의 날개에 박힌 창끝)
    if (w.map.paint.moor && flags.has("spear_out")) set.add("spear_out");
    if (w.night?.on) set.add("dark");
    if ([...set].sort().join() !== this.set.join()) this.set = [...set].sort();
  }

  /** 이 무리가 어느 패인가. 사이가 틀어지지 않았거나 상관없는 무리면 -1. */
  team(band: string | undefined): number {
    return this.fraying && band ? this.data!.feud!.teams.findIndex((t) => t.includes(band)) : -1;
  }
  /** 일행의 편에 서서 나온 무리인가. */
  friends(band: string | undefined): boolean {
    return !!this.data?.feud?.foe && this.team(band) === 1;
  }
  /** 두 패가 싸우는 중이다. */
  get fraying(): boolean {
    const f = this.data?.feud, flags = this.world.party.flags;
    return !!f && flags.has(f.flag) && !f.over.some((o) => flags.has(o));
  }
  /** 저희끼리 싸울 수 있는 무리가 이 맵에 있다. */
  get torn(): boolean {
    return this.fraying || this.mine.awake || (!!this.data?.wild && this.world.party.flags.has(`${this.data.wild}_out`));
  }
  /** 대화나 살피기가 깃발을 세웠다. 장치를 움직인 사람을 적어 둔다. */
  cue(by: number): void {
    this.by = by;
  }

  reset(): void {
    this.fresh = true;
    this.ash.reset();
    this.heath.reset();
    this.mine.reset();
    this.rope = this.sagging = 0;
    this.spilled = false;
    this.herd.clear();
    this.flying = [];
    this.shotAt.clear();
    if (this.data?.feud) for (const f of [this.data.feud.flag, ...this.data.feud.over]) this.world.party.flags.delete(f);
    this.leg.clear();
    this.flood = this.beats = this.wait = this.drunk = 0;
    const d = this.data;
    for (const f of [d?.drum?.flag, d?.nap?.flag]) if (f) this.world.party.flags.delete(f);
  }

  step(): void {
    const w = this.world, d = this.data, flags = w.party.flags;
    if (this.fresh || w.tick % 5 === 0) this.swap();
    this.ash.step();
    this.heath.step();
    this.mine.step();
    if (!d) return void (this.fresh = false);
    if (this.fresh || w.tick % 5 === 0) for (const t of [...w.things.all.values()]) if (t.flag && flags.has(t.flag) && !t.open) w.things.give(t, this.fresh);
    if (d.flood?.flag) this.spill(d.flood.flag);
    if (d.sag) this.creak(d.sag);
    if (d.stampede) this.loose(d.stampede);
    if (d.rocks) this.net();
    if (d.shots) this.volley();
    this.fresh = false;
    if (this.flood > 0) this.sweep();
    if (w.tick % 10 === 0) {
      if (d.wild && flags.has(`${d.wild}_out`)) for (const g of w.fight.groups) if (g.band === d.wild) g.tame = false;
      if (d.hush && flags.has(d.hush.flag) && !flags.has(`${d.wild}_out`)) for (const g of w.fight.groups) if (g.band === d.hush.band && g.state === "calm") g.tame = true;
      if (this.fraying) this.feud();
      if (d.wild && flags.has(`${d.wild}_out`)) this.savage(d.wild);
    }
    if (this.leg.size && w.tick % 10 === 0) this.flock();
    if (d.rout && w.tick % 10 === 0) this.quit(d.rout);
    if (d.toll && w.tick % 10 === 0) d.toll.forEach((t, i) => this.gate(t, i));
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

  private path(g: Group): [number, number][] {
    return (this.fraying && this.data!.feud!.calls[g.band!]) || this.data!.drum?.calls[g.band!] || [];
  }

  /** 불려 가는 무리가 지금 향하는 길목. */
  private leg = new Map<Group, number>();
  private send(g: Group, i: number): void {
    const [x, z] = this.path(g)[i];
    this.world.fight.summon(g, { x, z, y: this.world.floor(x, z) });
  }
  /** 길목에 닿으면 다음 길목으로 보낸다. 먼 길은 한 번에 찾지 못한다. */
  private flock(): void {
    for (const [g, i] of [...this.leg]) {
      const alive = g.foes.filter((e) => e.hp > 0), path = this.path(g), [x, z] = path[i];
      if (!alive.length || g.state === "fight" || !this.world.fight.groups.includes(g)) this.leg.delete(g);
      else if (alive.some((e) => gap(e, { x, z }) < 3.6)) i + 1 < path.length ? (this.leg.set(g, i + 1), this.send(g, i + 1)) : this.leg.delete(g);
    }
  }

  // ---- 두 패의 싸움

  private marched = new Set<Group>();
  /** 저마다 제 패로 나서서 만나는 자리로 간다. 한 패가 모두 쓰러지면 끝난다. */
  private feud(): void {
    const w = this.world, f = this.data!.feud!, flags = w.party.flags;
    for (const e of [...w.ents.values()]) {
      const who = e.npc, call = who ? f.rally?.[who] : undefined, spot = who ? f.hide?.[who] : undefined;
      const band = who && !e.away && !e.talk ? (call ? (flags.has(call[0]) ? call[1] : undefined) : PEOPLE[who].band) : undefined;
      if (band && this.team(band) >= 0) w.fight.enlist(e, w.fight.bandOf(band));
      // 싸울 줄 모르는 사람은 가까운 집으로 피했다가, 끝나면 제자리로 돌아온다
      else if (who && spot && !e.away) (this.fled.get(e.id) ?? this.fled.set(e.id, e.home ?? { x: e.x, z: e.z, yaw: e.yaw, sits: e.resting > 0 })), (e.resting = 0), (e.home = { x: spot[0], z: spot[1], yaw: e.yaw, sits: false }), (e.soreAt = w.tick - MANNERS.wait);
    }
    if (f.foe) for (const g of w.fight.groups) if (f.teams[0].includes(g.band!)) (g.tame = false), flags.delete(`pact_${g.band}`);
    // 함께 나선 마을 사람은 일행의 편이다. 난장판에서 잘못 맞아도 등을 돌리지는 않는다
    if (f.foe) for (const g of w.fight.groups) if (f.teams[1].includes(g.band!)) g.tame = true;
    const left = [0, 0];
    for (const g of w.fight.groups) {
      const side = this.team(g.band), path = f.calls[g.band!], alive = g.foes.filter((e) => e.hp > 0);
      if (side < 0 || !path || !alive.length) continue;
      left[side]++;
      if (g.state !== "fight" && !this.leg.has(g) && !this.marched.has(g)) this.marched.add(g), this.leg.set(g, 0), this.send(g, 0);
      // 모이는 자리에 닿고도 상대를 못 찾았으면 가장 가까운 상대를 찾아 나선다. 일행을 노리는 싸움에서만 그런다
      else if (f.foe && g.state !== "fight" && !this.leg.has(g) && w.tick % 60 === 0) {
        const rivals = [...w.fight.groups.filter((q) => this.team(q.band) === 1 - side).flatMap((q) => q.foes), ...(side ? [] : w.fight.players())].filter((e) => e.hp > 0);
        const near = rivals.sort((a, b) => gap(a, alive[0]) - gap(b, alive[0]) || a.id - b.id)[0];
        if (!near) continue;
        // 길 찾기가 닿지 않게 먼 상대라면, 제 길목을 따라 모이는 자리로 간다
        const i = path.reduce((b, q, k) => (gap(alive[0], { x: q[0], z: q[1] }) < gap(alive[0], { x: path[b][0], z: path[b][1] }) ? k : b), 0);
        if (gap(alive[0], near) < 30) w.fight.summon(g, near);
        else if (i < path.length - 1 || gap(alive[0], { x: path[i][0], z: path[i][1] }) > 3.6) this.leg.set(g, i), this.send(g, i);
      }
    }
    if (left[0] && (left[1] || f.foe)) return;
    if (f.foe) this.wake(f.teams[1]);
    // 살아남은 쪽은 싸움을 거두고, 나섰던 인물은 다시 말 상대가 된다
    flags.add(f.over[left[0] ? 0 : 1]);
    this.marched.clear();
    this.leg.clear();
    for (const [id, home] of this.fled) { const e = w.ents.get(id); if (e?.npc) (e.home = home), (e.soreAt = w.tick - MANNERS.wait); }
    this.fled.clear();
  }
  private fled = new Map<number, NonNullable<Ent["home"]>>();

  /** 이긴 뒤, 쓰러졌던 제 편을 흔들어 깨운다. 저마다 죽음 내성을 굴리고, 못 넘긴 사람은 정말로 죽는다. */
  private wake(bands: string[]): void {
    const w = this.world;
    for (const g of w.fight.groups.filter((q) => bands.includes(q.band!))) for (const e of [...g.foes]) {
      if (e.hp > 0 || !e.who || e.lifted || w.fight.d20(e) < HEARTEN) continue;
      w.party.flags.delete(`${e.who}_dead`);
      w.party.flags.delete(`${e.who}_spared`);
      e.mind!.lot = "";
      const { homeX: x, homeZ: z, homeYaw: yaw } = e.mind!;
      e.hp = Math.ceil(e.maxHp / 4);
      w.fight.pacify(e);
      Object.assign(e, { home: { x, z, yaw, sits: false }, soreAt: w.tick, spoils: null, downFor: 0 });
      this.bark(e, RISE[e.id % RISE.length]);
    }
  }

  // ---- 길을 막은 사람들

  private warned: number[] = [];
  /** 값을 내지 않고 지나가려는 사람을 본다. 한 번 부르고, 듣지 않으면 덤빈다. */
  private gate(t: NonNullable<MapWorks["toll"]>[number], i: number): void {
    const w = this.world, flags = w.party.flags;
    const heard = this.warned[i] ?? 0;
    if ((t.met && !flags.has(t.met)) || t.paid.some((f) => flags.has(f))) return void (this.warned[i] = 0);
    const guards = [...w.ents.values()].filter((e) => e.npc && !e.away && PEOPLE[e.npc].band === t.band);
    const inside = w.fight.players().filter((p) => !p.bot && p.hp > 0 && !p.talk && p.x > t.box.x0 && p.x < t.box.x1 && p.z > t.box.z0 && p.z < t.box.z1 && !guards.some((g) => w.guise.fools(g, p)));
    const sees = (e: Ent, p: Ent) => (heard ? gap(e, p) < 12 && w.fight.sees(e, p) : w.fight.senses.aware(e, p, p.sneak)), g = guards.find((e) => inside.some((p) => sees(e, p)));
    if (!g) return void (this.warned[i] = Math.max(0, heard - 5));
    if (!heard) this.bark(g, t.say);
    // 한 번 본 사람은 눈으로 좇는다. 등 뒤로 지나가도 놓치지 않는다
    const it = inside.find((p) => sees(g, p))!;
    g.yaw = yawOf(it.x - g.x, it.z - g.z);
    this.warned[i] = heard + 10;
    if (heard + 10 > TOLL) (this.warned[i] = 0), w.fight.turn(g, it);
  }

  /** 우두머리를 잃거나 마을이 되찾아지면, 남은 패거리는 짐을 싼다. */
  private quit(r: NonNullable<MapWorks["rout"]>): void {
    const w = this.world, flags = w.party.flags;
    if (!flags.has(r.flag) && r.beat.some((f) => flags.has(f)) && !this.fraying) for (const f of [r.flag, ...(r.also ?? [])]) flags.add(f);
    if (!flags.has(r.flag)) return;
    for (const e of [...w.ents.values()]) if (e.npc && !e.away && PEOPLE[e.npc].side === r.side && !flags.has(r.spare?.[e.npc] ?? "") && !w.party.all().some((p) => p.talk?.to === e.id)) (e.away = 1), (e.resting = 0), flags.add(`${e.npc}_gone`), this.fresh || (w.tick + e.id) % 2 || this.bark(e, "튀어! 짐은 두고 튀어!");
  }

  /** 풀려난 짐승이 덤벼들면, 곁에 있던 사람들도 무기를 든다. */
  private savage(band: string): void {
    const w = this.world, g = w.fight.groups.find((q) => q.band === band && q.foes.some((e) => e.hp > 0));
    if (!g) return;
    for (const e of [...w.ents.values()]) {
      const own = e.npc && !e.away && !e.talk ? PEOPLE[e.npc].band : undefined;
      if (!own || !g.foes.some((q) => q.hp > 0 && gap(q, e) < 7 && w.fight.sees(q, e))) continue;
      const h = w.fight.bandOf(own);
      w.fight.enlist(e, h);
      w.fight.clash(g, h);
    }
  }

  // ---- 떨어지는 돌

  private rope = 0;
  private dropped = true;
  /** 정문 위에 매단 돌: 깃발이 서면 떨어지고, 싸우는 초병은 밑에 온 일행에게 떨어뜨린다. */
  private net(): void {
    const w = this.world, r = this.data!.rocks!, flags = w.party.flags, down = flags.has(r.flag);
    if (down) {
      if (!this.dropped && !this.fresh) this.boulder(r.x, r.z, r.r, this.rope >= STONES.cut ? null : (w.ents.get(this.by) ?? null));
      this.dropped = true;
      return void (this.rope = 0);
    }
    this.dropped = false;
    const g = w.fight.groups.find((q) => q.band === r.band && q.state === "fight"), under = !!g && w.fight.players().some((p) => p.hp > 0 && gap(p, r) < r.r), e = g?.foes.find((q) => q.hp > 0 && !q.stunned && !q.lifted && q.prone <= 0);
    if (!under || !e) return void (this.rope = Math.max(0, this.rope - 1));
    if (++this.rope === 1) this.bark(e, "밧줄 끊어! 돌 떨어뜨려라!");
    if (this.rope >= STONES.cut) flags.add(r.flag);
  }

  private flying: { x: number; z: number; r: number; left: number }[] = [];
  private shotAt = new Set<string>();
  /** 투석기: 쏜 돌은 조금 뒤에 떨어진다. */
  private volley(): void {
    const w = this.world;
    for (const s of this.data!.shots!) {
      if (!w.party.flags.has(s.flag) || this.shotAt.has(s.flag)) continue;
      this.shotAt.add(s.flag);
      if (!this.fresh) this.flying.push({ x: s.x, z: s.z, r: s.r, left: STONES.fly });
    }
    for (const s of this.flying) if (--s.left === 0) this.boulder(s.x, s.z, s.r, null);
    this.flying = this.flying.filter((s) => s.left > 0);
  }

  /** 큰 돌이 떨어져 둘레의 모두를 친다. 누구 짓인지 모르면 by가 없다. */
  private boulder(x: number, z: number, r: number, by: Ent | null): void {
    const w = this.world, y = w.floor(x, z);
    w.events.push({ kind: "boulder", tick: w.tick, by: by?.id ?? 0, x, y, z, r });
    // 말 상대인 사람은 다치기만 하고 쓰러지지는 않는다
    for (const e of w.ents.values()) if (e.npc && e.hp > 0 && gap(e, { x, z }) < r && !(by && w.fight.hostile(by, e))) e.hp = Math.max(1, Math.ceil(e.hp - w.fight.dice.roll(...STONES.dice)));
    w.fight.blast(by?.id ?? 0, x, z, r, STONES.dice, "물리", { save: "dex", dc: STONES.dc, push: 1.4 });
    w.fight.alarm({ x, y, z }, 16);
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

  private spilled = false;
  /** 수문이 열렸다. 다시 닫을 수는 없다. */
  private spill(flag: string): void {
    const on = this.world.party.flags.has(flag);
    if (on && !this.spilled) this.burst(this.by);
    this.spilled = on;
  }

  /** 말 상대이던 사람이 장치에 휘말렸다. 제 편을 건드린 사람에게 덤빈다. */
  private embroil(e: Ent): void {
    const w = this.world, by = w.ents.get(this.by) ?? w.party.all()[0];
    if (by && e.npc) w.fight.turn(e, by);
  }

  private sweep(): void {
    const w = this.world, f = this.data!.flood!, t = FLOOD.ticks - this.flood--, [fx, fz] = f.line[f.line.length - 1];
    if (t > FLOOD.fall + 120) return;
    for (const e of [...w.ents.values()]) {
      if (e.hp <= 0 || (e.npc && !f.flag) || e.lifted || this.hit.has(e.id)) continue;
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
      if (e.npc && PEOPLE[e.npc].band !== f.band) {
        e.hp = Math.max(1, e.hp - w.fight.dice.roll(...FLOOD.dice));
        w.events.push({ kind: "splash", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z });
        if (f.wet) w.party.flags.add(f.wet);
        continue;
      }
      this.embroil(e);
      const by = w.ents.get(this.by) ?? null, l = Math.hypot(dx, dz) || 1;
      w.events.push({ kind: "splash", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z });
      w.fight.harm(by && w.fight.hostile(by, e) ? by : null, e, w.fight.dice.roll(...FLOOD.dice), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: dx / l, dz: dz / l, push: FLOOD.push });
    }
  }

  // ---- 버팀목

  private sagging = 0;
  /** 버팀목이 모두 부러졌다: 삐걱거리다가 천장이 내려앉는다. 그 사이에 비켜날 수 있다. */
  private creak(s: NonNullable<MapWorks["sag"]>): void {
    const w = this.world, flags = w.party.flags;
    if (flags.has(s.flag)) return void (this.sagging = 0);
    if (!s.need.every((f) => flags.has(f))) return;
    if (this.fresh) return void flags.add(s.flag);
    const p = w.fight.players().find((q) => q.hp > 0);
    // 밧줄을 당긴 사람이 아직 말을 듣고 있으면 기다린다
    if (!this.sagging && w.fight.players().some((q) => q.talk && gap(q, { x: s.at[0][0], z: s.at[0][1] }) < 14)) return;
    if (++this.sagging === 1 && p) this.bark(p, "무너진다! 물러서!");
    if (this.sagging % 12 === 6) w.events.push({ kind: "drum", tick: w.tick, by: 0, x: s.at[0][0], y: w.floor(...s.at[0]), z: s.at[0][1] });
    if (this.sagging < SAG) return;
    for (const [x, z] of s.at) this.boulder(x, z, s.r, w.ents.get(this.by) ?? null);
    flags.add(s.flag);
  }

  // ---- 말

  private herd = new Map<number, { leg: number; ticks: number; hit: Set<number> }>();
  private loose(s: NonNullable<MapWorks["stampede"]>): void {
    const w = this.world;
    if (!w.party.flags.has(s.flag)) return;
    for (const e of [...w.ents.values()]) {
      if (e.npc && e.kind === "horse" && this.fresh) w.ents.delete(e.id);
      else if (e.npc && e.kind === "horse" && !this.herd.has(e.id)) this.herd.set(e.id, { leg: 0, ticks: 0, hit: new Set() }), (e.away = 1), (e.pace = 1);
    }
  }
  /** 내달리는 말의 한 걸음. 내달리는 말이 아니면 false. */
  gallop(e: Ent): boolean {
    if (this.ash.rise(e)) return true;
    const w = this.world, s = this.data?.stampede, run = this.herd.get(e.id);
    if (!s || !run || !e.npc) return false;
    // 앞의 말이 길목을 비울 때까지 조금씩 늦게 나선다
    const turn = [...this.herd.keys()].indexOf(e.id);
    if (++run.ticks < 24 + turn * 12) return (e.input = { mx: 0, mz: 0, run: false }), true;
    const [x, z] = s.path[run.leg], far = Math.hypot(x - e.x, z - e.z);
    if (far < 1.4 && ++run.leg >= s.path.length) return w.ents.delete(e.id), true;
    const d = w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, x, z, w.floor(x, z)) || ([(x - e.x) / (far || 1), (z - e.z) / (far || 1)] as const);
    e.input = { mx: d[0], mz: d[1], run: true };
    if (run.ticks > TRAMPLE.ticks) w.ents.delete(e.id);
    for (const q of [...w.ents.values()]) {
      if (q === e || q.hp <= 0 || q.lifted || q.kind === "horse" || run.hit.has(q.id) || gap(q, e) > TRAMPLE.r || Math.abs(q.y - e.y) > 1) continue;
      run.hit.add(q.id);
      if (q.npc && (PEOPLE[q.npc].side !== s.side || !PEOPLE[q.npc].brave)) continue;
      this.embroil(q);
      const dx = q.x - e.x, dz = q.z - e.z, l = Math.hypot(dx, dz) || 1;
      w.fight.harm(null, q, w.fight.dice.roll(...TRAMPLE.dice), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: dx / l, dz: dz / l, push: TRAMPLE.push });
      if (q.hp > 0) w.fight.cast.topple(q);
    }
    return true;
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
    if (!n || n.band !== band) return;
    this.world.party.flags.delete(n.flag);
    this.drunk = 0;
    for (const g of this.world.fight.groups) if (g.band === band) for (const e of g.foes) if (e.mind!.doze) (e.mind!.doze = false), (e.resting = 0), (e.mind!.idle = STATS[e.kind].blows[0].len);
  }
}
