// 밤: 잠자리에서 "밤에 나선다"를 고르면 온다. 다시 자면 아침이다. 굴속과 지하에는 밤낮이 없다.
//
// 사람들은 저마다의 밤 자리(GameMap.night)에 눕거나 졸거나, 깨어 제 할 일을 한다. 자는 사람은 보지 못하고, 듣는 것도 절반이다.
// 빗장을 지른 집은 두드리거나, 따거나, 부수어야 열린다. 들어간 뒤에 주인의 눈에 띄면 변명을 해야 한다.
// 적도 한 무리에 하나만 남기고 잔다. 고블린과 짐승은 밤에 더 잘 다닌다.

import { PEOPLE } from "../story/cast";
import { harmless, isPal } from "../story/deeds";
import { landOf } from "./bonds";
import { EAVES, NAPS, SHY, STIR } from "../story/night";
import type { Npc, Night as Deed } from "../story/types";
import type { Group } from "./fight";
import { heightAt, houseAt, inBounds, type NightSpot } from "./map";
import { HEED, isMute, MANNERS, NIGHT, SNEAK } from "./rules";
import type { Thing } from "./things";
import { type Ent, type World, yawOf } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 자는 꼴: 앉아 존다, 바닥에 누웠다, 침대에 누웠다. */
export const NOD = 1, FLOOR = 2, BED = 3;
const HOW = { chair: NOD, floor: FLOOR, bed: BED } as const;

export class Night {
  /** 이 맵이 밤의 모습으로 바뀌어 있다. */
  shown = false;
  /** 빗장이 풀린 집, 들어와도 좋다는 말을 들은 집. */
  private open = new Set<number>();
  private welcome = new Set<number>();
  /** 오늘 밤 깨어 있기로 한 사람. */
  private risen = new Set<Npc>();
  /** 깨우지 말라고 한 사람. */
  readonly cross = new Set<Npc>();
  /** 두드리는 소리를 듣고 문으로 가는 사람. */
  private calls = new Map<number, { by: number; door: number; til: number }>();
  /** 나가겠다고 한 사람에게 주는 말미와, 이미 한 번 따진 집. */
  private grace = new Map<number, number>();
  private faced = new Set<number>();
  /** 깨어난 틱. */
  private up = new Map<number, number>();
  /** 돌아다니는 사람이 지금 가는 자리. */
  private leg = new Map<number, { i: number; til: number }>();
  /** 지금 손을 댄 문. */
  private at = new Map<number, number>();
  private hp = new Map<number, number>();
  /** 엿듣는 이야기. */
  private ear: { id: string; k: number; next: number } | null = null;
  /** 들켜서 오늘 밤은 입을 다문 이야기. */
  private hushed = new Set<string>();
  /** 밤길에 나선 것을 두고 동료가 한마디 할 틱. */
  private out = 0;
  private packs = new Map<number, { x: number; z: number }>();

  constructor(private world: World) {}

  /** 지금 이 땅이 밤인가. */
  get on(): boolean {
    return this.world.party.flags.has("dark") && !this.world.map.camp && !this.world.map.cave;
  }

  // ---- 자리

  /** 이 사람의 밤 자리. 없으면 낮과 같다. */
  spot(who: Npc): NightSpot | null {
    const f = this.world.party.flags, m = this.world.map;
    const s = m.night?.folk[who]?.find((q) => [q.if ?? []].flat().every((k) => f.has(k)) && ![q.not ?? []].flat().some((k) => f.has(k)));
    return s ?? (NAPS[m.site ?? m.id]?.includes(who) || (m.night && isPal(who) && f.has(`${who}_left`)) ? { how: "chair" } : null);
  }

  /** 막 세운 사람을 밤 자리로 옮긴다. */
  place(e: Ent): void {
    const s = this.on && e.npc ? this.spot(e.npc) : null;
    if (!s) return;
    if (s.x !== undefined) (e.x = s.x), (e.z = s.z!), (e.yaw = s.yaw ?? e.yaw), (e.y = this.world.floor(e.x, e.z)), (e.resting = 0);
    if (s.how !== "up") this.lay(e, HOW[s.how]);
  }
  private lay(e: Ent, how: number): void {
    e.slumber = how;
    e.wary = 0;
    e.sightK = 0;
    e.input = { mx: 0, mz: 0, run: false };
    if (e.heed) (e.heed.yaw = e.yaw), (e.heed.until = 0);
    if (how === NOD) e.resting = 1;
    // 매트리스 위에 눕는다
    if (how === BED) e.y = heightAt(this.world.map, e.x, e.z) + NIGHT.mattress;
    e.act = how === NOD ? "rest" : "sleep";
    e.actT = how === NOD ? 0.5 : 0;
    this.hp.set(e.id, e.hp);
  }

  /** 밤이 오거나 날이 밝았다. 이 맵에 서 있는 사람들을 옮긴다. */
  turn(): void {
    const w = this.world;
    if (this.shown === this.on) return;
    const keep = new Map([...w.ents.values()].filter((e) => e.npc && !e.away && !e.soar && e.hp > 0).map((e) => [e.npc!, e]));
    for (const p of w.ents.values()) if (p.hold) w.things.putDown(p, true);
    for (const e of keep.values()) w.ents.delete(e.id);
    this.dress(this.on);
    w.arrive();
    for (const e of w.ents.values()) {
      const was = e.npc && keep.get(e.npc);
      if (was && was !== e) (e.hp = Math.min(e.maxHp, was.hp)), (e.stunned = was.stunned), this.hp.set(e.id, e.hp);
    }
    w.works.swap();
  }
  /** 문을 닫고 빗장을 지르거나, 아침이 되어 도로 연다. */
  private dress(on: boolean): void {
    const w = this.world, doors = [...w.things.all.values()].filter((t) => t.hinge && w.map.night);
    this.shown = on;
    for (const s of [this.open, this.welcome, this.risen, this.cross, this.calls, this.grace, this.faced, this.up, this.leg, this.hushed]) s.clear();
    this.ear = null;
    if (on) for (const t of doors) t.open && w.things.swing(t, 0, true);
    else for (const t of doors) !t.open && w.things.swing(t, 0, true);
    if (on) this.bed(), (this.out = w.tick + 90);
    else for (const g of w.fight.groups) this.rouse(g, false);
  }

  /** 맵에 들어섰다. 남겨 둔 것이 있으면 이어서, 없으면 지금의 때에 맞춘다. */
  load(was: number[] | undefined): void {
    const w = this.world;
    if (!was) return void (this.on && (this.dress(true), w.works.swap()));
    if (!this.on) return this.dress(false);
    this.shown = true;
    for (const n of was) (n >= 100 ? this.welcome : this.open).add(n % 100);
    this.bed();
    w.works.swap();
  }
  pack(): number[] | null {
    return this.shown ? [...[...this.open], ...[...this.welcome].map((h) => h + 100)].sort((a, b) => a - b) : null;
  }

  // ---- 적

  /** 싸우지 않는 무리는 하나만 남기고 잔다. 밤눈이 밝은 것과 제 일이 있는 무리는 깨어 있다. */
  private bed(): void {
    const w = this.world;
    for (const g of w.fight.groups) {
      if (g.state !== "calm" || g.foes.length < 2 || (g.band && w.map.night?.wake?.includes(g.band))) continue;
      g.foes.filter((e) => e.hp > 0 && NIGHT.sleeps.includes(e.kind) && !e.who).slice(1).forEach((e) => ((e.mind!.doze = true), (e.resting = 1), (e.wary = 0), (e.nod = true)));
    }
  }
  /** 자던 무리가 깨어난다. scare면 허둥지둥 일어난다. */
  rouse(g: Group, scare = true): void {
    for (const e of g.foes) {
      if (!e.nod) continue;
      e.nod = false;
      e.mind!.doze = false;
      e.resting = 0;
      if (scare && e.hp > 0) e.prone = Math.max(e.prone, NIGHT.rise);
    }
  }

  // ---- 잠과 깸

  /** 자던 사람을 일으킨다. 침대 옆의 빈 자리에 선다. */
  wake(e: Ent, by: Ent | null): void {
    if (!e.slumber) return;
    const w = this.world, bed = e.slumber === BED;
    e.slumber = 0;
    e.sightK = 1;
    e.resting = 0;
    e.asleep = false;
    this.up.set(e.id, w.tick);
    if (bed && !e.lifted && e.hp > 0) w.settleAt(e, ...this.beside(e, by));
    if (by && !e.lifted) e.yaw = yawOf(by.x - e.x, by.z - e.z);
    if (e.heed && by) (e.heed.until = w.tick + HEED.ticks), (e.heed.at = { x: by.x, z: by.z });
  }
  /** 침대에서 내려설 자리. 부른 사람 쪽을 먼저 본다. */
  private beside(e: Ent, by: Ent | null): [number, number] {
    const w = this.world, home = houseAt(w.map, e.x, e.z), all: [number, number][] = [];
    for (const d of [1, 1.3, 1.7]) for (let i = 0; i < 12; i++) all.push([e.x + Math.cos((i * Math.PI) / 6) * d, e.z + Math.sin((i * Math.PI) / 6) * d]);
    const y = heightAt(w.map, e.x, e.z), ok = all.filter(([x, z]) => houseAt(w.map, x, z) === home && Math.abs(w.floor(x, z) - y) < 0.2 && w.clear(x, z, w.floor(x, z)) && !(by && Math.hypot(by.x - x, by.z - z) < 0.6));
    return (by ? ok.sort((a, b) => Math.hypot(a[0] - by.x, a[1] - by.z) - Math.hypot(b[0] - by.x, b[1] - by.z)) : ok)[0] ?? [e.x, e.z];
  }

  /** 자는 사람을 흔들어 깨운다. */
  shake(p: Ent, e: Ent): void {
    if (isMute(e.kind) || !e.npc) return this.wake(e, p);
    this.wake(e, p);
    this.world.talks.open(p, "nightcall", e);
  }

  /** at에서 난 소리에 자던 사람들이 깬다. */
  stir(at: { x: number; z: number }, r: number, by: number): void {
    const w = this.world, who = w.ents.get(by) ?? null, home = houseAt(w.map, at.x, at.z);
    if (!this.shown) return;
    for (const e of w.ents.values()) {
      // 벽 하나를 사이에 두면 더 작게 들린다
      const k = houseAt(w.map, e.x, e.z) === home ? NIGHT.ear : NIGHT.wall;
      if (gap(e, at) > r * k || e.hp <= 0) continue;
      if (e.slumber && e.npc && !this.up.has(e.id)) this.start(e, who);
      else if (e.nod && e.mind) (e.nod = false), (e.mind.doze = false), (e.resting = 0), (e.mind.idle = 90), (e.yaw = yawOf(at.x - e.x, at.z - e.z));
    }
  }
  /** 놀라 깬다. */
  private start(e: Ent, by: Ent | null): void {
    this.wake(e, by);
    if (e.npc && !isMute(e.kind)) this.say(e, STIR[SHY.includes(e.npc) ? "soft" : "blunt"]);
  }
  private say(e: Ent, list: readonly string[]): void {
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: list[(this.world.tick + e.id) % list.length] });
  }

  /** 밤에는 이 사람을 여기서 움직인다. 움직였으면 true (talk.ts가 부른다). */
  lead(e: Ent): boolean {
    const w = this.world;
    if (!this.shown || !e.npc || e.hp <= 0) return false;
    if (e.slumber) return this.drowse(e), true;
    if (e.home || e.lifted || e.stunned || w.traces.strays(e)) return false;
    const busy = w.party.all().some((p) => p.talk?.to === e.id), c = this.calls.get(e.id);
    if (c) return this.answer(e, c), true;
    const s = this.spot(e.npc);
    if (!s) return false;
    if (s.path) return !busy && this.walk(e, s);
    if (s.how === "up" || this.risen.has(e.npc) || busy) return false;
    // 깨어난 사람은 조용해지면 도로 눕는다. 남이 집 안에 있는 동안에는 눕지 않는다
    const home = houseAt(w.map, e.x, e.z), t = this.up.get(e.id) ?? 0, x = s.x ?? e.x, z = s.z ?? e.z;
    if (w.tick - t < NIGHT.settle || Math.hypot(x - e.x, z - e.z) > NIGHT.reach || e.heed && e.heed.until > w.tick) return false;
    if (home >= 0 && !this.welcome.has(home) && this.shut(home) && w.party.all().some((p) => p.hp > 0 && houseAt(w.map, p.x, p.z) === home)) return false;
    this.up.delete(e.id);
    (e.x = x), (e.z = z), (e.yaw = s.yaw ?? e.yaw), (e.y = w.floor(x, z));
    this.lay(e, HOW[s.how]);
    return true;
  }
  /** 자는 동안에도 가까운 소리는 듣는다. */
  private drowse(e: Ent): void {
    const w = this.world, h = (e.heed ??= { yaw: e.yaw, until: 0, at: null, veil: new Map() });
    e.input = { mx: 0, mz: 0, run: false };
    if (e.mind || e.away || e.lifted || e.home || e.prone > 0 || e.hp < (this.hp.get(e.id) ?? e.hp)) return this.wake(e, w.ents.get(e.soreBy) ?? null);
    if ((w.tick + e.id) % 3 || isMute(e.kind)) return;
    let gain = -0.05, best: Ent | null = null;
    for (const p of w.party.all()) {
      if (p.hp <= 0 || p.bot || gap(p, e) > 7 || (this.welcome.has(houseAt(w.map, e.x, e.z)) && !w.fight.inFight(p))) continue;
      const quiet = p.sneak && w.fight.hush(p, h.veil, () => NIGHT.dc + e.sheet.seek);
      if (!w.fight.senses.hears(e, p, quiet)) continue;
      (gain = p.sneak ? 0.05 : p.speed > 4.2 || p.swing ? 0.3 : 0.09), (best = p);
    }
    e.wary = Math.max(0, Math.min(1, e.wary + gain));
    if (best && e.wary >= 1) this.start(e, best);
  }

  /** 정해진 자리들을 오간다. */
  private walk(e: Ent, s: NightSpot): boolean {
    const w = this.world, path = s.path!, l = this.leg.get(e.id) ?? { i: s.from ?? 0, til: 0 }, [x, z, wait] = path[l.i % path.length];
    this.leg.set(e.id, l);
    const stop = () => ((e.input = { mx: 0, mz: 0, run: false }), false);
    // 함께 걷는 사람이 뒤처지면 기다린다
    const mate = s.mate && [...w.ents.values()].find((q) => q.npc === s.mate && q.hp > 0 && !q.away), m = mate ? this.leg.get(mate.id)?.i ?? l.i : l.i, ahead = (l.i - m + path.length) % path.length;
    if (mate && ahead > 0 && ahead < path.length / 2) return stop();
    if (w.tick < l.til || (e.heed && e.heed.until > w.tick)) return stop();
    const far = Math.hypot(x - e.x, z - e.z), go = far > 0.5 ? w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, x, z, w.floor(x, z)) : null;
    if (!go) return (l.i = (l.i + 1) % path.length), (l.til = w.tick + wait), stop();
    e.input = { mx: go[0] * MANNERS.pace, mz: go[1] * MANNERS.pace, run: false };
    // 몇 걸음마다 둘레를 본다
    if ((w.tick + e.id) % 12 === 0) {
      const p = w.party.all().find((q) => !q.bot && q.hp > 0 && gap(q, e) < HEED.range && w.fight.senses.notices(e, q));
      if (p) (e.heed ??= { yaw: e.yaw, until: 0, at: null, veil: new Map() }), (e.heed.until = w.tick + HEED.ticks), (e.heed.at = { x: p.x, z: p.z }), (l.til = w.tick + HEED.ticks);
    }
    if (e.heed) e.heed.yaw = e.yaw;
    return true;
  }
  /** 멀리 있어도 멈춰 두지 않을 사람. */
  roams(e: Ent): boolean {
    return this.shown && !!e.npc && !e.slumber && (this.calls.has(e.id) || this.up.has(e.id) || !!this.spot(e.npc)?.path);
  }

  // ---- 문

  /** 밤에 잠그고 자는 집인가. 주인이 없는 집은 아무도 잠그지 않았다. */
  private owner(house: number): Npc | null {
    const h = this.world.map.houses?.[house], f = this.world.party.flags;
    return h?.own && ["_dead", "_foe", "_gone", "_in", "_camp"].every((s) => !f.has(`${h.own}${s}`)) ? h.own : null;
  }
  private shut(house: number): boolean {
    return this.shown && house >= 0 && !!this.world.map.night?.shut.includes(house) && !!this.owner(house);
  }
  /** 안에서 빗장을 지른 문이고, p는 밖에 있다. */
  bolted(t: Thing, p: { x: number; z: number }): boolean {
    const h = houseAt(this.world.map, t.x, t.z);
    return !!t.hinge && !t.open && this.shut(h) && !this.open.has(h) && houseAt(this.world.map, p.x, p.z) !== h;
  }
  /** 잠긴 문 앞에 섰다. 열쇠가 있으면 그냥 연다. */
  door(p: Ent, t: Thing): void {
    const h = houseAt(this.world.map, t.x, t.z);
    this.at.set(p.id, t.id);
    if (this.world.party.flags.has(`key_${this.owner(h)}`)) return this.unbar(h, t, p);
    this.world.talks.open(p, "doorstep", null);
  }
  /** 보이지 않는 손은 안쪽에서 빗장을 든다. */
  unlatch(t: Thing, p: Ent): void {
    this.bolted(t, p) ? this.unbar(houseAt(this.world.map, t.x, t.z), t, p) : this.world.things.swing(t, p.id);
  }
  private unbar(h: number, t: Thing, p: Ent): void {
    this.open.add(h);
    if (!t.open) this.world.things.swing(t, p.id);
  }

  /** 대본에 적힌 밤의 결말 (talk.ts). */
  act(p: Ent, how: Deed): void {
    const w = this.world, t = w.things.all.get(this.at.get(p.id) ?? 0), h = t ? houseAt(w.map, t.x, t.z) : -1, at = t && { x: t.x, y: t.y, z: t.z };
    const to = w.ents.get(p.talk?.to ?? 0), house = to ? houseAt(w.map, to.x, to.z) : -1;
    if (how === "knock" && t && at) {
      const own = this.owner(h), e = [...w.ents.values()].find((q) => q.npc === own && houseAt(w.map, q.x, q.z) === h && q.hp > 0 && !q.stunned);
      w.events.push({ kind: "knock", tick: w.tick, by: p.id, what: "door", x: t.x, y: t.y + 0.6, z: t.z, dx: 0, dz: 0 });
      if (!e) return void w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: "두드리는 소리가 빈방을 한 바퀴 돌고 온다. 나오는 사람은 없다.", tag: "", found: false });
      this.wake(e, null);
      this.say(e, STIR[SHY.includes(e.npc!) ? "come" : "gruff"]);
      return void this.calls.set(e.id, { by: p.id, door: t.id, til: w.tick + NIGHT.call });
    }
    if (how === "slip" && t) return this.unbar(h, t, p);
    if (how === "click" && at) return w.traces.noise(at, NIGHT.click, p.id);
    if ((how === "bash" || how === "thud") && t && at) {
      w.events.push({ kind: "knock", tick: w.tick, by: p.id, what: "door", x: t.x, y: t.y + 0.6, z: t.z, dx: 0, dz: 0 });
      if (how === "bash") this.unbar(h, t, p);
      return w.traces.noise(at, how === "bash" ? NIGHT.bash : NIGHT.thud, p.id);
    }
    if (!to?.npc) return;
    if (how === "up") return void (this.risen.add(to.npc), house >= 0 && (this.open.add(house), this.welcome.add(house)));
    // 깨운 사람이 나갈 동안은 도둑으로 보지 않는다
    if (how === "bed") return void (this.grace.set(house, w.tick + NIGHT.grace), this.cross.add(to.npc), this.up.set(to.id, w.tick - NIGHT.settle + 40));
    const own = this.owner(house) ?? to.npc, seat = p;
    this.faced.add(house);
    if (how === "stay") return void this.welcome.add(house);
    if (how === "out") return void (this.grace.set(house, w.tick + NIGHT.grace), w.bonds.intrude(own, to.npc, seat, null));
    if (how === "clean") return void this.grace.set(house, w.tick + NIGHT.grace);
    w.bonds.intrude(own, to.npc, seat, how === "cow" ? null : landOf(w.map));
    if (how === "cow") return void this.welcome.add(house);
    if (how === "fight") return w.fight.turn(to, p);
    PEOPLE[to.npc].brave || isPal(to.npc) ? w.fight.turn(to, p) : w.fight.spook(to, p);
  }
  /** 이 사람을 오늘 밤 이미 깨워 보았고, 싫다고 했다. */
  isCross(e: Ent | undefined): boolean {
    return !!e?.npc && this.cross.has(e.npc);
  }
  /** 들어오지 말아야 할 집에서 이미 한 번 마주쳤다. */
  isFaced(e: Ent | undefined): boolean {
    return !!e && this.faced.has(houseAt(this.world.map, e.x, e.z));
  }
  /** 깨어 있기로 한 사람과는 하려던 이야기로 이어진다. */
  isUp(e: Ent | undefined): boolean {
    return !!e?.npc && this.risen.has(e.npc);
  }

  /** 두드리는 소리를 듣고 나와 문을 연다. */
  private answer(e: Ent, c: { by: number; door: number; til: number }): void {
    const w = this.world, t = w.things.all.get(c.door), p = w.ents.get(c.by), stop = () => (e.input = { mx: 0, mz: 0, run: false }), done = () => (this.calls.delete(e.id), this.up.set(e.id, w.tick), stop());
    if (!t || w.tick > c.til) return void done();
    const x = t.x, z = t.z - 1, far = Math.hypot(x - e.x, z - e.z), go = far > 0.55 ? w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, x, z, w.floor(x, z)) : null;
    if (go) return void (e.input = { mx: go[0] * MANNERS.pace, mz: go[1] * MANNERS.pace, run: false });
    done();
    if (far > 1.6) return;
    this.open.add(houseAt(w.map, t.x, t.z));
    if (!t.open) w.things.swing(t, e.id);
    e.yaw = yawOf(t.x - e.x, t.z - e.z);
    if (p && p.hp > 0 && !p.talk && !p.bot && gap(p, e) < NIGHT.hail) w.talks.open(p, "nightcall", e);
    else this.say(e, STIR.none);
  }

  // ---- 한 틱

  step(): void {
    const w = this.world;
    if (this.shown !== this.on) this.turn();
    if (w.party.flags.delete("daybreak")) {
      const p = w.party.all().find((q) => !q.bot);
      if (p) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: "걷는 동안 날이 밝았다. 이슬에 젖은 신발이 길 위에 자국을 남긴다.", tag: "", found: false });
    }
    if (!this.shown) return;
    if (this.out && w.tick >= this.out) {
      const p = w.party.all().find((q) => !q.bot && q.hp > 0);
      this.out = 0;
      if (p) w.chat.aside(p, "night");
    }
    // 맞거나 들리거나 적이 된 사람은 더 자지 않는다
    for (const e of w.ents.values()) if (e.slumber && (e.mind || !e.npc || e.hp <= 0 || e.lifted || e.prone > 0 || e.stunned)) this.wake(e, w.ents.get(e.soreBy) ?? null);
    if (w.tick % 6 === 0) {
      // 열린 문은 누구에게나 열려 있다
      for (const t of w.things.all.values()) if (t.hinge && t.open) this.open.add(houseAt(w.map, t.x, t.z));
      this.guard();
      this.footfall();
    }
    if (w.tick % 10 === 0) this.listen();
    if (w.tick % NIGHT.roam === 0) this.hunt();
  }

  /** 자는 집에 들어온 사람을 본다. */
  private guard(): void {
    const w = this.world;
    for (const p of w.party.all()) {
      if (p.bot || p.hp <= 0) continue;
      const h = houseAt(w.map, p.x, p.z), own = this.shut(h) && !this.welcome.has(h) ? this.owner(h) : null;
      if (!own) continue;
      w.bonds.prowl(own, p);
      if (p.talk || w.fight.inFight(p) || w.tick < (this.grace.get(h) ?? 0)) continue;
      const q = [...w.ents.values()].find((e) => e.npc && e.hp > 0 && !e.away && !e.slumber && !e.stunned && !e.lifted && !this.calls.has(e.id) && !isMute(e.kind) && houseAt(w.map, e.x, e.z) === h && (e.npc === own || (!isPal(e.npc) && harmless(e.npc) === harmless(own))) && !w.party.all().some((r) => r.talk?.to === e.id) && w.fight.senses.sees(e, p, p.sneak ? SNEAK.sight : 1));
      if (q) (p.task = null), w.talks.open(p, "intruder", q);
    }
  }
  /** 자는 적의 곁에서 뛰거나 싸우면 깬다. */
  private footfall(): void {
    const w = this.world;
    for (const g of w.fight.groups) {
      if (!g.foes.some((e) => e.nod)) continue;
      if (g.state !== "calm") { this.rouse(g); continue; }
      for (const e of g.foes) if (e.nod && w.party.all().some((p) => p.hp > 0 && w.fight.senses.hears(e, p, p.sneak))) (e.nod = false), (e.mind!.doze = false), (e.resting = 0), (e.mind!.idle = 60);
    }
  }
  /** 늑대는 밤에 굴에서 멀리 나와 돈다. */
  private hunt(): void {
    const w = this.world;
    w.fight.groups.forEach((g, i) => {
      if (g.band || g.state !== "calm" || !g.foes.length || g.foes.some((e) => e.kind !== "wolf" || e.asleep)) return;
      const den = this.packs.get(i) ?? { x: g.foes[0].mind!.homeX, z: g.foes[0].mind!.homeZ }, a = (w.tick / NIGHT.roam) * 2.4 + i;
      this.packs.set(i, den);
      g.foes.forEach((e, k) => {
        const x = den.x + Math.cos(a + k * 0.2) * (NIGHT.range - k), z = den.z + Math.sin(a + k * 0.2) * (NIGHT.range - k);
        if (inBounds(w.map, x, z) && Math.abs(w.floor(x, z) - e.y) < 1.5 && w.clear(x, z, w.floor(x, z))) (e.mind!.homeX = x), (e.mind!.homeZ = z);
      });
    });
  }

  // ---- 엿듣기

  /** 밤에 만난 두 사람의 이야기. 들키지 않고 가까이 있어야 끝까지 듣는다. */
  private listen(): void {
    const w = this.world, f = w.party.flags, here = w.map.site ?? w.map.id;
    const pair = (id: string) => { const q = EAVES[id], all = q.who.map((n) => [...w.ents.values()].find((e) => e.npc === n && e.hp > 0 && !e.slumber && !e.away)); return all.every((e) => !!e) ? (all as Ent[]) : null; };
    const near = (two: Ent[], r: number) => w.party.all().find((p) => !p.bot && p.hp > 0 && !p.talk && two.some((e) => gap(e, p) < r));
    const spied = (two: Ent[]) => w.party.all().some((p) => p.hp > 0 && !p.sneak && two.some((e) => gap(e, p) < HEED.range && w.fight.senses.notices(e, p)));
    if (!this.ear) {
      for (const [id, q] of Object.entries(EAVES)) {
        if (q.at !== here || f.has(q.flag) || this.hushed.has(id) || ![q.not ?? []].flat().every((k) => !f.has(k))) continue;
        const two = pair(id), p = two && gap(two[0], two[1]) < 4 && near(two, NIGHT.listen);
        if (!p || spied(two)) continue;
        this.ear = { id, k: 0, next: w.tick + 20 };
        return void w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: q.lead, tag: "", found: false });
      }
      return;
    }
    const q = EAVES[this.ear.id], two = pair(this.ear.id), p = two && near(two, NIGHT.listen + 3);
    if (!two || !p) return void (this.ear = null);
    if (spied(two)) {
      this.hushed.add(this.ear.id);
      this.say(two[0], [q.hush]);
      return void (this.ear = null);
    }
    if (w.tick < this.ear.next) return;
    const l = q.lines[this.ear.k++];
    if (l) {
      const e = two[q.who.indexOf(l[0])];
      w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: l[1] });
      return void (this.ear.next = w.tick + 45 + l[1].length * 2);
    }
    this.ear = null;
    w.bonds.hand(q.flag, p);
    for (const k of [q.flag, ...(q.also ?? [])]) f.add(k);
    w.fight.award(q.xp);
    w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: q.end, tag: "엿들음", found: true });
  }
}
