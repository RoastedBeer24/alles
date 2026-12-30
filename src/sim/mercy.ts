// 죽이지 않고 이기기: 때려눕히기, 항복, 붙잡은 적의 뒷일, 싸우다 말고 말로 풀기.
//
// 때려눕힌 적은 체력이 0이고 얼마 뒤에 깨어난다. 무릎 꿇은 적은 제 무리에서 나와 혼자만의 무리(held)에 들고,
// 그 무리는 싸우지도 세지도 않는다. 누가 찾아 풀어 주는지는 traces.ts와 sense.ts의 눈을 따른다.

import { PEOPLE } from "../story/cast";
import { PLEAS } from "../story/mercy";
import { harmless, isPal } from "../story/deeds";
import { pickBody } from "./aim";
import type { Captive, Npc, Parley } from "../story/types";
import type { Fight, Group } from "./fight";
import type { Loot } from "./items";
import { isBeast, isBig, isMute, MERCY, TALK, TRACE } from "./rules";
import type { Prompt } from "./types";
import { type Ent, type World, turnTo, yawOf } from "./world";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
/** 0 이상 1 미만. 전투의 주사위를 쓰지 않는다: 항복을 가늠하는 일이 다음 공격의 눈을 바꾸면 안 된다. */
const chance = (a: number, b: number, k: number): number => {
  let h = (Math.round(a * 10) * 374761393 + Math.round(b * 10) * 668265263 + k * 974711) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
/** 무리를 이끄는 사람들. 이들의 항복은 저마다의 장면이 맡는다. */
const HEADS: Npc[] = ["rask", "morgan", "skab", "mok", "gurz", "urg", "valen", "zra", "vog", "cedric", "idris", "hester", "gaspa", "heda", "karga", "emil", "nuga", "tarsh", "bo", "iso", "counter", "rik", "pol"];

/** 지도에 적어 둔 들은 자리. foe는 적이 있다는 곳, stash는 숨겨 둔 것이 있다는 곳 (거짓일 수도 있다). */
export interface Mark { x: number; z: number; kind: "foe" | "stash" }
export type News = "foe" | "stash" | "none";
interface Case { to: number; news: News }
interface Pause { groups: Group[]; to: number }

export class Mercy {
  marks: Mark[] = [];
  /** 스냅샷에 싣는 글. 바뀔 때만 새로 만든다. */
  text: number[][] = [];
  /** 이 맵에서 숨겨 둔 것을 이미 들었다. */
  private dug = false;
  private cases = new Map<number, Case>();
  private pauses = new Map<number, Pause>();

  constructor(private world: World) {}
  private get fight(): Fight {
    return this.world.fight;
  }

  // ---- 때려눕히기

  /** 이 사람의 손이 살살 때리는가. 동료는 이끄는 사람을 따른다. */
  soft(a: Ent): boolean {
    return !a.mind && !a.npc && this.world.party.lead(a).soft;
  }
  toggle(p: Ent): void {
    p.soft = !p.soft;
  }
  /** 말을 하거나 피가 도는 것은 기절한다. 뼈와 재와 용은 살살 다룰 수 없다. */
  spares(a: Ent, t: Ent): boolean {
    return !!t.mind && this.soft(a) && (!isMute(t.kind) || isBeast(t.kind));
  }
  /** 때려눕혔다. 죽지 않았으니 시신을 뒤지고 드는 것은 같아도, 때가 되면 일어난다. */
  floored(t: Ent): void {
    const m = t.mind!;
    m.lot = "out";
    m.wake = this.world.tick + MERCY.out + Math.floor(chance(t.x, t.z, t.id) * MERCY.more);
    m.night = this.world.party.nights;
    this.part(t);
  }
  /** 이름 있는 자가 이 이야기에서 빠진다. 죽지는 않았다. 어느 패에도 들지 않은 사람은 정신이 들면 제자리로 돌아간다. */
  private part(t: Ent): void {
    if (t.who && !this.returns(t.who)) this.world.party.flags.add(`${t.who}_dead`).add(`${t.who}_spared`);
  }
  /** 마을 사람과 동료 후보는 맞고 쓰러져도 제 삶으로 돌아간다. */
  private returns(who: Npc): boolean {
    return isPal(who) || harmless(who);
  }
  private rejoin(t: Ent): void {
    if (t.who) for (const s of ["_dead", "_spared"]) this.world.party.flags.delete(`${t.who}${s}`);
  }

  // ---- 항복

  /** 싸울 마음이 꺾였는가. 한 싸움에 한 번 가늠한다. 곁에 도울 무리나 우두머리가 있으면 버틴다. */
  begs(g: Group, e: Ent, alive: Ent[]): boolean {
    const m = e.mind!, all = g.foes.length + (g.ceded ?? 0);
    if (m.begged || g.duel || isMute(e.kind) || isBig(e.kind) || e.lifted || (e.who && HEADS.includes(e.who))) return false;
    if (!(all >= 2 && alive.length <= Math.max(1, Math.floor(all / 3))) && !(e.hp <= e.maxHp * MERCY.hurt && alive.length <= Math.max(1, all / 2))) return false;
    if (alive.some((q) => q !== e && (isBig(q.kind) || (q.who && HEADS.includes(q.who))))) return false;
    if (!this.fight.players().some((p) => p.hp > 0 && g.with.has(p.id) && gap(p, e) < MERCY.near)) return false;
    if (this.fight.groups.some((q) => q !== g && !q.held && q.state === "calm" && !this.fight.truce(q) && q.foes.some((f) => f.hp > 0 && !isBeast(f.kind) && gap(f, e) < MERCY.help))) return false;
    m.begged = true;
    const base = e.hero ? MERCY.folk : e.kind === "goblin" || e.kind === "archer" ? MERCY.goblin : MERCY.orc, name = this.world.bonds;
    if (chance(e.x, e.z, e.id * 31 + this.world.tick) >= base + MERCY.name * (name.dread() + name.lenient())) return false;
    this.yield(e);
    return true;
  }

  /** 제 무리에서 빼내 혼자만의 무리에 넣는다. */
  private hold(e: Ent): void {
    const f = this.fight, was = e.mind!.group;
    if (was.held) return;
    was.foes = was.foes.filter((q) => q !== e);
    was.ceded = (was.ceded ?? 0) + 1;
    const g = f.bandless();
    g.held = true;
    g.foes.push(e);
    e.mind!.group = g;
  }
  /** 다른 무리에 넣는다. */
  private lend(e: Ent, g: Group, heal = true): void {
    const f = this.fight, was = e.mind!.group, m = e.mind!;
    was.foes = was.foes.filter((q) => q !== e);
    if (was.held) f.groups = f.groups.filter((q) => q !== was);
    g.foes.push(e);
    Object.assign(m, { group: g, lot: "", bound: false, begged: false, wake: 0, fear: 0, feared: false, delay: 30, pry: null });
    g.edge = this.world.tick + TRACE.edge;
    if (heal) e.hp = Math.max(e.hp, Math.ceil(e.maxHp * MERCY.wakes));
    e.stunned = false;
    this.rejoin(e);
  }

  yield(e: Ent): void {
    const f = this.fight, m = e.mind!, w = this.world;
    this.hold(e);
    f.quell(e);
    Object.assign(m, { lot: "yield", bound: false, homeX: e.x, homeZ: e.z, homeYaw: e.yaw, since: w.tick, night: w.party.nights });
    f.reward(e);
    this.part(e);
    this.say(e, "yield");
    w.events.push({ kind: "yield", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z });
  }

  /** 저항하지 못하는 적: 무릎을 꿇었거나, 묶였거나, 놓여나 달아나는 중이거나, 기절해 누웠다. 사람이 제 뜻으로만 다치게 한다. */
  helpless(e: Ent): boolean {
    return !!e.mind && (!!e.mind.group.held || (e.hp <= 0 && e.mind.lot === "out"));
  }
  /** 저항하지 못하는 채로 맞고도 살았다. 묶이지 않았으면 도로 일어나 싸운다. */
  struck(e: Ent, by: Ent): void {
    const m = e.mind!, f = this.fight;
    if (m.lot !== "yield") return;
    if (m.bound) return void (this.world.tick - (m.since ?? 0) > 60 && ((m.since = this.world.tick), this.say(e, "bear")));
    const g = f.bandless();
    this.lend(e, g, false);
    m.begged = m.betrayed = true;
    this.say(e, "turn");
    f.engage(g, by, false);
  }
  /** 커서에 가까운, 손이 닿는 저항하지 못하는 적. */
  atHand(p: Ent): Ent | null {
    return pickBody(p, p.input.ax ?? p.x, p.input.az ?? p.z, TALK.reach, [...this.world.ents.values()].filter((e) => !e.lifted && this.helpless(e)));
  }
  /** 숨통을 끊으려고 몸을 숙인다. */
  finish(p: Ent): void {
    const w = this.world;
    if (p.task || p.hold || !p.grounded || p.roll > 0 || p.prone > 0 || p.talk || p.lifted || p.hp <= 0) return;
    const e = this.atHand(p);
    if (!e) return void w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "target" });
    this.fight.rouse(p);
    p.swing = null;
    this.fight.cast.begin(p, "finish", e.x, e.z, 24, 15, null, e.id);
  }
  finished(p: Ent, id: number): void {
    const e = this.world.ents.get(id);
    if (e && this.helpless(e) && !e.lifted && gap(e, p) < TALK.reach + 0.5) this.fight.slay(e, p);
  }

  /** 살아서 무릎을 꿇었거나 묶여 있다. */
  captive(e: Ent): boolean {
    return e.hp > 0 && e.mind?.lot === "yield";
  }
  /** 화면에 알리는 처지. */
  lot(e: Ent): "" | "out" | "yield" | "tied" {
    const m = e.mind;
    return !m || !m.lot || m.lot === "free" ? "" : m.bound ? "tied" : m.lot;
  }
  private say(e: Ent, why: keyof typeof PLEAS): void {
    if (isMute(e.kind)) return;
    const lines = PLEAS[why][e.hero ? "folk" : "brute"];
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: lines[(this.world.tick + e.id) % lines.length] });
  }
  /** 쓰러진 제 편을 보고 하는 말 (traces.ts). 죽은 것이 아니면 다르다. */
  sights(e: Ent, d: Ent): boolean {
    if (!d.mind?.lot) return false;
    if (d.hp <= 0) this.say(e, "limp");
    return true;
  }

  // ---- 붙잡은 뒤

  prompt(e: Ent): Prompt {
    return { does: "bind", to: e.id, x: e.x, y: e.y, z: e.z, label: e.mind?.bound ? "흔들어 깨우기" : "기절한 자 묶기" };
  }
  /** 기절해 누워 있다. 뒤질 것은 이미 챙겼다. */
  limp(e: Ent): boolean {
    return e.hp <= 0 && e.mind?.lot === "out" && !e.spoils && !isBeast(e.kind);
  }
  bind(e: Ent, p: Ent): void {
    if (!e.mind?.lot) return;
    if (e.mind.bound && e.hp <= 0) return this.sitUp(e);
    if (!e.mind.bound) this.world.guise.strip(p, e, false);
    e.mind.bound = true;
    e.mind.night = this.world.party.nights;
    if (e.hp <= 0) this.hold(e);
  }

  talk(p: Ent, e: Ent): void {
    this.cases.set(p.id, { to: e.id, news: this.news(e) });
    this.world.talks.open(p, "captive", e);
    if (p.talk?.scene !== "captive") this.cases.delete(p.id);
  }
  /** 지금 이야기하는 상대에 대한 조건 (talk.ts). */
  meets(p: Ent, c: { bound?: boolean; brute?: boolean; quizzed?: boolean; losing?: boolean; toll?: boolean; news?: News | "some" }): boolean {
    const k = this.cases.get(p.id), at = this.pauses.get(p.id), e = this.world.ents.get(p.talk?.to ?? k?.to ?? at?.to ?? 0);
    if (c.bound !== undefined && c.bound !== !!e?.mind?.bound) return false;
    if (c.brute !== undefined && c.brute !== !e?.hero) return false;
    if (c.quizzed !== undefined && c.quizzed !== !!e?.mind?.told) return false;
    if (c.news && (c.news === "some" ? (k?.news ?? "none") === "none" : c.news !== (k?.news ?? "none"))) return false;
    if (c.losing !== undefined) {
      const gs = at?.groups ?? [], up = gs.reduce((a, g) => a + g.foes.filter((q) => q.hp > 0).length, 0), all = gs.reduce((a, g) => a + g.foes.length + (g.ceded ?? 0), 0), led = gs.some((g) => g.foes.some((q) => q.hp > 0 && (isBig(q.kind) || (q.who && HEADS.includes(q.who)))));
      if (led || c.losing !== up <= all / 2) return false;
    }
    if (c.toll && !(this.fee(p) > 0 && p.gold >= this.fee(p))) return false;
    return true;
  }

  /** 이 사람이 아는 것. */
  news(e: Ent): News {
    return this.posts(e).length ? "foe" : !this.dug && this.nest(e) ? "stash" : "none";
  }
  /** 아직 모르는 적의 자리. 가까운 셋까지. */
  private posts(e: Ent): Mark[] {
    const f = this.fight;
    return f.groups.filter((g) => !g.held && g.state !== "fight" && !f.truce(g)).flatMap((g) => {
      const up = g.foes.filter((q) => q.hp > 0 && !isBeast(q.kind) && !q.seenBy.length);
      return up.length ? [{ x: up[0].x, z: up[0].z, kind: "foe" as const }] : [];
    }).filter((m) => gap(m, e) > 8 && !this.marks.some((q) => gap(q, m) < 3)).sort((a, b) => gap(a, e) - gap(b, e)).slice(0, 3);
  }
  /** 무언가 묻어 둘 만한, 걸어갈 수 있는 자리. */
  private nest(e: Ent, near = 7): { x: number; z: number } | null {
    return this.fight.nav.seek(-7000 - e.id, e.x, e.z, e.y, 13, (x, z, _y, far) => Math.abs(far - near) + chance(x, z, 9) * 3, (x, z) => gap({ x, z }, e) > 4, 1);
  }
  private write(): void {
    this.text = this.marks.map((q) => [Math.round(q.x * 10), Math.round(q.z * 10), q.kind === "foe" ? 0 : 1]);
  }
  /** 이미 적어 둔 자리다. */
  known(at: { x: number; z: number }): boolean {
    return this.marks.some((q) => gap(q, at) < 3);
  }
  /** 들은 것을 지도에 적는다. 숨긴 것이면 그 자리에 묻는다. */
  hint(e: Ent, what: "foe" | "stash"): void {
    if (what === "foe") return void this.posts(e).forEach((q) => this.mark(q));
    const at = this.nest(e);
    if (!at) return;
    this.dug = true;
    this.mark({ ...at, kind: "stash" });
    const r = chance(at.x, at.z, 5), loot: Loot = { gold: 12 + Math.floor(r * 18) + 2 * e.level, potions: r < 0.5 ? 1 : 0, flasks: r > 0.7 ? 1 : 0, items: [] };
    this.world.things.lay(at.x, at.z, loot);
  }
  mark(m: Mark): void {
    this.marks = [...this.marks.filter((q) => gap(q, m) > 1), m].slice(-12);
    this.write();
  }

  /** 놓아준 자, 묶어 둔 자, 벤 자. 들은 말은 지도에 적는다. */
  settle(p: Ent, id: number, what: Captive): void {
    const w = this.world, f = this.fight, e = w.ents.get(id), k = this.cases.get(p.id);
    if (!e || !this.captive(e)) return;
    const m = e.mind!;
    if (what === "free") {
      m.lot = "free";
      m.bound = false;
      m.since = w.tick;
      this.say(e, "free");
      w.bonds.captive("spare", p);
    } else if (what === "tie") this.bind(e, p);
    else if (what === "slay") f.slay(e, p);
    else if (!m.told) {
      m.told = true;
      if (what === "tell" && k && k.news !== "none") this.hint(e, k.news);
      else if (what === "lie") {
        // 제 편이 기다리는 데로 보낸다. 그럴 만한 데가 없으면 빈 땅을 가리킨다
        const trap = this.posts(e)[0], at = trap ?? this.nest(e, 11);
        if (at) this.mark({ x: at.x, z: at.z, kind: "stash" });
      }
    }
  }

  /** 붙잡힌 이와 놓여난 이의 몸을 움직인다 (fight.ts가 held 무리마다 부른다). */
  think(g: Group): void {
    const e = g.foes[0], w = this.world, m = e?.mind;
    if (!e || !m || e.hp <= 0 || e.lifted) return;
    e.wary = 0;
    // 묶이지 않았으면 무릎걸음으로라도 불을 피한다
    const hot = m.bound ? null : w.ground.flee(e);
    if (hot) return void (e.input = { mx: hot[0], mz: hot[1], run: false });
    if (m.lot !== "free") return void (e.input = { mx: 0, mz: 0, run: false });
    // 우리에게서 멀어진다
    const from = w.party.all().filter((p) => p.hp > 0).sort((a, b) => gap(a, e) - gap(b, e))[0] ?? e, t = w.tick - (m.since ?? 0);
    if (t % 45 === 0 || !m.spot || gap(m.spot, e) < 0.8) m.spot = this.fight.nav.seek(-7000 - e.id, e.x, e.z, e.y, 12, (x, z, _y, far) => far * 0.2 - Math.hypot(from.x - x, from.z - z), () => true, 1);
    if (m.spot) this.fight.march(e, m.spot.x, m.spot.z);
  }

  /** 자리를 뜬다. 보고 있는 눈이 있으면 기다린다. */
  private slip(e: Ent, near: number): boolean {
    const w = this.world;
    if (e.lifted || w.party.all().some((p) => p.hp > 0 && (gap(p, e) < near || p.talk?.to === e.id) && (gap(p, e) < 6 || w.fight.sees(p, e)))) return false;
    const g = e.mind!.group;
    g.foes = g.foes.filter((q) => q !== e);
    if (g.held) this.fight.groups = this.fight.groups.filter((q) => q !== g);
    w.ents.delete(e.id);
    return true;
  }

  /** 저장에서 되살린다. */
  recall(e: Ent, s: { lot?: "out" | "yield"; bound?: true; told?: true; night?: number }, g: Group): void {
    if (s.lot === "yield" || s.bound) g.held = true;
    Object.assign(e.mind!, { lot: s.lot, bound: !!s.bound, told: !!s.told, night: s.night ?? 0, since: this.world.tick, wake: this.world.tick + MERCY.out, paid: true });
  }

  /** 정신이 들었다: 가까운 제 편에게 가거나, 제자리로 돌아가거나, 조용히 사라진다. */
  private wake(e: Ent): void {
    const m = e.mind!, w = this.world, f = this.fight;
    if (e.lifted || f.players().some((p) => f.inFight(p) && gap(p, e) < 20)) return;
    if (e.who && this.returns(e.who)) {
      // 패거리가 없는 사람은 맞은 일을 기억한 채 제 삶으로 돌아간다
      e.hp = Math.ceil(e.maxHp / 2);
      m.lot = "";
      e.spoils = null;
      e.home = { x: m.homeX, z: m.homeZ, yaw: m.homeYaw, sits: false };
      w.party.flags.delete(`${e.who}_foe`);
      return f.pacify(e);
    }
    if (m.bound) return this.sitUp(e);
    const mate = isBeast(e.kind) || e.who ? undefined : f.groups.filter((g) => !g.held && g !== m.group && g.state === "calm" && !f.truce(g) && g.foes.some((q) => q.hp > 0 && !isMute(q.kind) && gap(q, e) < MERCY.mates))[0];
    if (mate) return e.spoils = null, this.lend(e, mate), this.say(e, "saved");
    this.slip(e, 14);
  }

  /** 묶인 채로 깨어나 앉는다. */
  private sitUp(e: Ent): void {
    e.hp = Math.max(1, Math.ceil(e.maxHp * MERCY.wakes));
    e.mind!.lot = "yield";
    e.spoils = null;
  }

  /** 기절한 채로 물에 잠겨 있으면 숨이 막힌다. 막히기 전에 한 번 알린다. */
  private drown(e: Ent): void {
    const m = e.mind!, w = this.world;
    if (e.lifted || !e.grounded || w.wet(e) < MERCY.under) return void (m.gasp = 0);
    const was = m.gasp ?? 0, tell = (text: string) => { for (const p of w.party.all()) if (!p.bot && p.hp > 0 && gap(p, e) < 14) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text, tag: "", found: false }); };
    m.gasp = was + 10;
    if (!was) tell("기절한 몸이 물에 엎드려 있다. 코 밑에서 거품이 올라온다. 오래 두면 숨이 막힌다.");
    else if (m.gasp > MERCY.drown) tell("거품이 멎었다."), this.fight.slay(e, null);
  }

  /** 제 편이 곁에 왔다. 깨우고 풀어 준다. */
  private rescue(e: Ent): boolean {
    const f = this.fight;
    for (const g of f.groups) {
      if (g.held || g.state === "fight" || f.truce(g)) continue;
      const q = g.foes.find((q) => q !== e && q.hp > 0 && !isMute(q.kind) && !q.mind!.doze && !q.mind!.hidden && !q.lifted && gap(q, e) < 1.7 && Math.abs(q.y - e.y) < 0.9);
      if (!q) continue;
      e.spoils = null;
      this.lend(e, g);
      this.say(e, "saved");
      return true;
    }
    return false;
  }

  // ---- 싸우다 말고

  /** 무기를 내리고 말을 건다. 맞선 무리마다 말이 통하는 이가 있어야 한다. */
  parley(p: Ent): void {
    const f = this.fight, w = this.world, no = () => w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why: "deaf" });
    if (!f.inFight(p) || p.hold || p.roll > 0 || p.prone > 0 || !p.grounded) return;
    const groups = f.groups.filter((g) => g.state === "fight" && g.with.has(p.id));
    let to: Ent | null = null;
    for (const g of groups) {
      const voice = g.foes.filter((q) => q.hp > 0 && !isMute(q.kind) && !q.stunned && !q.lifted && gap(q, p) < MERCY.call && f.sees(q, p)).sort((a, b) => gap(a, p) - gap(b, p))[0];
      if (!voice || g.duel || g.parleyed || f.torn(g)) return void no();
      if (!to || gap(voice, p) < gap(to, p)) to = voice;
    }
    if (!to) return void no();
    for (const g of groups) {
      g.parleyed = true;
      f.pause(g, w.tick + 1e7);
    }
    this.pauses.set(p.id, { groups, to: to.id });
    w.talks.open(p, "parley", to);
    if (p.talk?.scene !== "parley") this.agree(p, "fight");
  }
  /** 얼마를 주면 보내 주는가. */
  fee(p: Ent): number {
    return (this.pauses.get(p.id)?.groups ?? []).reduce((a, g) => a + g.foes.reduce((b, e) => b + (e.hp > 0 ? 3 + 2 * e.level : 0), 0), 0);
  }
  agree(p: Ent, how: Parley): void {
    const at = this.pauses.get(p.id), w = this.world, f = this.fight;
    if (!at) return;
    if (how === "pay") p.gold = Math.max(0, p.gold - this.fee(p));
    this.pauses.delete(p.id);
    for (const g of at.groups) {
      if (g.state !== "calm" || !g.foes.some((e) => e.hp > 0)) continue;
      if (how === "fight") (g.hush = 0), f.engage(g, p, false);
      else if (how === "feign") g.hush = w.tick + MERCY.feign;
      else if (how === "pass" || how === "pay") g.hush = w.tick + MERCY.grace;
      else {
        // 물러난 것도 이긴 것이다
        const up = g.foes.filter((e) => e.hp > 0);
        g.hush = 0;
        f.win(g, p);
        for (const e of up) {
          this.hold(e);
          f.quell(e);
          this.part(e);
          Object.assign(e.mind!, { lot: "free", since: w.tick, paid: true });
        }
      }
    }
  }
  /** 말이 오가는 동안에는 그 자리에서 이쪽을 본다. */
  heeds(g: Group): boolean {
    for (const [id, at] of this.pauses) {
      const p = this.world.ents.get(id);
      if (!p || !at.groups.includes(g)) continue;
      for (const e of g.foes) if (e.hp > 0) e.yaw = turnTo(e.yaw, yawOf(p.x - e.x, p.z - e.z), 0.1);
      return true;
    }
    return false;
  }

  step(): void {
    const w = this.world;
    for (const id of [...this.pauses.keys()]) {
      const p = w.ents.get(id);
      if (!p) this.pauses.delete(id);
      else if (p.talk?.scene !== "parley") this.agree(p, "fight");
    }
    for (const id of [...this.cases.keys()]) if (w.ents.get(id)?.talk?.scene !== "captive") this.cases.delete(id);
    if (w.tick % 10) return;
    for (const e of [...w.ents.values()]) {
      const m = e.mind;
      if (!m?.lot) continue;
      if (e.hp <= 0 && m.lot === "out") this.drown(e);
      if (!m.lot) continue;
      const old = m.night < w.party.nights;
      if (m.lot === "free") w.tick - (m.since ?? 0) > MERCY.gone ? this.slip(e, 0) : this.slip(e, 11);
      else if (!this.rescue(e)) {
        if (e.hp <= 0) (w.tick >= m.wake || old) && this.wake(e);
        // 묶이지 않은 채 혼자 남겨졌거나, 하룻밤이 지났다
        else if ((!m.bound && w.tick - (m.since ?? 0) > MERCY.wait) || old) this.slip(e, 14);
      }
    }
    // 가 본 자리는 지운다
    const ps = w.party.all().filter((p) => p.hp > 0);
    const left = this.marks.filter((q) => !ps.some((p) => gap(p, q) < (q.kind === "foe" ? 6 : 1.6)));
    if (left.length < this.marks.length) (this.marks = left), this.write();
  }

  // ---- 저장: [x×10, z×10, 0 적 | 1 숨긴 것], 묻어 둔 것을 이미 들었으면 [0, 0, 2]

  pack(): number[][] {
    return [...this.text, ...(this.dug ? [[0, 0, 2]] : [])];
  }
  load(rows: number[][] | undefined): void {
    this.dug = !!rows?.some((r) => r[2] === 2);
    this.marks = (rows ?? []).filter((r) => r[2] < 2).map(([x, z, k]) => ({ x: x / 10, z: z / 10, kind: k ? "stash" : "foe" }));
    this.write();
    this.cases.clear();
    this.pauses.clear();
  }
}
