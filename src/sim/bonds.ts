// 관계와 소문. 있었던 일(깃발)을 보고 누가 알게 되었는지, 저마다 어떻게 여기는지, 말이 어디까지 퍼졌는지를 셈한다.
//
// 본 사람과 들은 사람만 안다. 소문은 사람이 드나드는 길을 따라 하룻밤에 한 지역씩 간다. 숫자는 여기서만 쓰고 화면에는 단계의 이름만 보낸다.
// 자료(어떤 일을 누가 어떻게 여기는가)는 src/story/deeds.ts에 있다.

import { PEOPLE } from "../story/cast";
import { bearing, BLUNT, DEEDS, deedOf, gossips, type Hand, harmless, hearsay, isPal, type Land, PALS, TIES, vouch, weigh } from "../story/deeds";
import type { Answer, Line, Npc, Pal } from "../story/types";
import { REGIONS } from "../maps/realm";
import type { GameMap } from "./map";
import { BOND } from "./rules";
import { isKey } from "./save";
import type { SkillName } from "./hero";
import type { Ent, World } from "./world";

/** 저지른 사람의 자리. "*"는 다 함께 한 일이다. 판을 연 사람은 "", 손님은 저마다의 열쇠. */
type Seat = string;
interface Event {
  by: Seat;
  /** 그때 곁에 있던 사람들. */
  near: Seat[];
  night: number;
  tick: number;
  /** 소문이 닿은 곳: 몇 사람을 건넜는가. */
  lands: Map<Land, number>;
  /** 노래나 다른 이야기로 누그러뜨렸다. */
  soft: boolean;
  /** 누가 한 짓인지 아무도 보지 못했다. 소문은 "누군가"로 돈다. */
  hid: boolean;
  /** 여기서는 말이 더 나오지 않는다: 우리를 믿는 사람이 덮어 주었거나, 겁을 먹고 입을 다물었다. */
  shut: Set<Land>;
  /** 이 일을 두고 누군가와 이야기한 밤. 하루에 한 번만 붙잡힌다. */
  aired?: number;
  /** 겪은 사람 말고는 본 사람이 없다. */
  alone?: boolean;
  /** 누구 짓인지 모르는 도둑질에서, 주인이 의심하는 사람들. */
  sus?: Set<Seat>;
}
interface Memory {
  night: number;
  /** 0은 겪거나 본 것, 1부터는 건너 들은 것. */
  hop: number;
  /** 누구의 사과를 받았는가. "*"는 모두 (옛 저장). */
  sorry: Set<Seat>;
  /** 이 사람이 우리에게 그 이야기를 꺼냈다. */
  told: boolean;
  /** 듣고도 믿지 않고 우리 편을 들었다. */
  kept?: boolean;
}
/** 화면에 보내는 것. */
export interface BondState {
  /** 사람이 조종하는 캐릭터들의 id. 단계는 이 차례로 적는다. */
  seats: number[];
  /** left는 등을 돌리고 떠난 동료. */
  people: { who: Npc; left?: true; stage: number[]; why: string[]; heart: number[] }[];
  /** 우리 귀에 들어온 소문: [일, 부풀었는가, 닿은 곳, 형편 (0 그대로, 1 순해졌다, 2 누구 짓인지 모른다)]. */
  talk: [string, boolean, Land[], 0 | 1 | 2][];
  ties: [string, number][];
}
const NONE: BondState = { seats: [], people: [], talk: [], ties: [] };

/** 사람이 드나드는 길. 닫히면 소문도 가지 않는다. */
const LANES: [Land, Land, ((has: (f: string) => boolean) => boolean)?][] = [
  ["wilds", "phandalin"],
  ["lair", "wilds", (h) => !h("gurz_dead")],
  ["phandalin", "tor", (h) => !h("camp_burnt")],
  ["wilds", "tor", (h) => !h("iso_dead")],
  ["phandalin", "forest", (h) => !h("ash_loosed")],
  ["castle", "phandalin", (h) => !h("valen_dead")],
  ["tor", "castle", (h) => !h("horde_gone") && !h("camp_burnt")],
  ["manor", "phandalin", (h) => !h("town_free") || h("jory_free") || h("petra_free")],
  ["mine", "phandalin", (h) => h("mine_in")],
];
const SOCIAL: SkillName[] = ["설득", "기만", "공연", "통찰"];

const pardons = (m: Memory, seat: Seat): boolean => m.sorry.has(seat) || m.sorry.has("*");

export const landOf = (map: GameMap): Land | null => {
  const id = map.site ?? map.id;
  return REGIONS.some((r) => r.id === id) ? (id as Land) : null;
};

export class Bonds {
  /** 있었던 일. 이름마다 한 번뿐이다. */
  readonly deeds = new Map<string, Event>();
  private minds = new Map<Npc, Map<string, Memory>>();
  /** 이야기를 나눠 본 사람들. */
  readonly met = new Set<Npc>();
  /** 마음: 누가 누구와 어디까지 갔는가. 한 사람은 한 사람하고만. 1 눈치챔, 2 마음을 말함, 3 함께, -1 거절. */
  readonly hearts = new Map<Pal, { seat: Seat; step: number }>();
  /** 밤 장면을 넘기는 사람들. 저장하지 않는다 (설정에서 온다). */
  readonly tame = new Set<Seat>();
  /** 화면에 보내는 것. 바뀔 때만 새 객체가 된다. */
  state: BondState = NONE;

  private hands = new Map<string, Seat>();
  private faces = new Map<string, number>();
  /** 이 판에 앉은 적이 있는 자리. */
  private sat = new Set<Seat>();
  private count = -1;
  private stale = true;
  private last = "";

  constructor(private world: World) {}

  // ---- 자리

  seatOf(e: Ent): Seat {
    return this.world.party.self(e).seat;
  }
  /** 사람이 이끄는 캐릭터들. */
  private people(): Ent[] {
    return this.world.party.all().filter((e) => !e.bot);
  }
  private has = (f: string): boolean => this.world.party.flags.has(f);

  // ---- 있었던 일

  /** p가 이 표시를 세웠다. 일이 되면 그 사람의 일로 적는다. */
  hand(flag: string, p: Ent): void {
    this.hands.set(flag, this.seatOf(p));
  }

  /** 표시를 훑어 새로 일어난 일을 적는다. quiet면 알리지 않는다. */
  scan(quiet = false): void {
    for (const [id, d] of Object.entries(DEEDS)) {
      const flags = d.if ?? [id];
      if (this.deeds.has(id) || !flags.every(this.has) || d.not?.some(this.has)) continue;
      this.happen(id, this.hands.get(flags[flags.length - 1]) ?? "*", quiet);
    }
    this.hands.clear();
  }

  private happen(id: string, by: Seat, quiet = false, land?: Land | null, hid = false): void {
    const w = this.world, d = deedOf(id)!, party = w.party, own = id.includes("."), at = land === undefined ? d.at : land;
    const loud = !!d.word && !!d.told && (!d.by || d.by.some((q) => !this.has(`${q}_dead`)));
    this.deeds.set(id, { by, near: this.people().map((e) => this.seatOf(e)), night: party.nights, tick: w.tick, lands: new Map(loud && at ? [[at, 1]] : []), soft: false, hid, shut: new Set() });
    this.stale = true;
    const seen = new Set<Npc>();
    for (const e of w.ents.values()) if (e.bot && e.who && e.hp > 0) seen.add(e.who);
    if (quiet) for (const q of PALS) if (this.has(`${q}_camp`) || this.has(`${q}_in`)) seen.add(q);
    for (const [q, n] of Object.entries(d.to ?? {}) as [Npc, number][]) if (own || Math.abs(n) >= 3 || this.has(`${q}_in`) || this.has(`${q}_camp`) || [...w.ents.values()].some((e) => e.who === q && !e.mind)) seen.add(q);
    // 곁에서 본 사람들
    const me = this.people().find((e) => by === "*" || this.seatOf(e) === by);
    if (!quiet && !own && me) for (const q of w.ents.values()) if (q.npc && !q.stunned && Math.hypot(q.x - me.x, q.z - me.z) < BOND.sight && w.fight.senses.sees(q, me)) seen.add(q.npc);
    // 함께 있던 동료는 아무렇지 않게 여긴 일도 기억한다. 나중에 본 대로 말해 줄 수 있다
    for (const q of seen) if (weigh(q, id) || (!own && isPal(q) && this.has(`${q}_in`))) this.learn(q, id, 0);
    if (!quiet) this.tell([...seen].filter(isPal), id);
  }

  /** 싸우지 않는 사람에게 손을 댔다. 누가 그랬는지 본 사람이 없으면 "누군가"의 짓으로 돈다. */
  deal(how: "slay" | "strike" | "shove", e: Ent, by: Ent): void {
    const w = this.world, who = e.who, id = `${how}:${who}`, s = w.fight.senses, at = landOf(w.map);
    if (!who || by.mind || by.npc || this.deeds.has(id) || (!harmless(who) && !isPal(who))) return;
    // 굴속은 어두워서 가까이 있어야 얼굴을 알아본다
    const face = w.map.sky === "cave" ? BOND.dim : BOND.sight, seat = this.seatOf(by);
    const near = [...w.ents.values()].filter((q) => q !== e && q.npc && !q.stunned && gossips(q.npc) && Math.hypot(q.x - e.x, q.z - e.z) < BOND.sight), saw = near.filter((q) => Math.hypot(q.x - by.x, q.z - by.z) < face && s.sees(q, by));
    // 본 사람이 모두 우리를 믿는 사람들이면, 못 본 것으로 해 준다. 사람이 죽은 일은 덮어 주지 않는다
    const kept = how === "strike" && isPal(who) && saw.length > 0 && saw.every((q) => this.stage(q.npc!, seat) >= 3);
    if (kept) w.events.push({ kind: "bark", tick: w.tick, by: saw[0].id, text: BLUNT.includes(saw[0].npc!) ? "난 아무것도 못 봤어. 그렇게 알아." : "저는 아무것도 못 봤어요. 그렇게 해요." });
    if (how === "slay") {
      // 맞은 일을 말할 사람이 이제 없다
      const hit = this.deeds.get(`strike:${who}`);
      if (hit?.alone && !saw.length) hit.lands.clear();
    }
    // 겪은 사람이 살아 있으면 그 사람이 말한다. 죽은 사람은 나중에라도 발견된다
    const tells = how === "slay" ? true : !isPal(who) || saw.length > 0;
    this.happen(id, seat, false, tells && !kept ? at : null, how === "slay" && !saw.length);
    this.deeds.get(id)!.alone = !saw.length;
  }

  /** 훔치는 것을 본 동료는 저마다 다르게 여긴다. 주인마다 한 번이다. */
  pilfer(own: Npc, by: Ent): void {
    const id = `${harmless(own) || isPal(own) ? "filch" : "fleece"}:${own}`;
    if (!this.deeds.has(id)) this.happen(id, this.seatOf(by), false, null);
  }
  /** 밤에 남이 자는 집에 들어갔다. 곁의 동료만 안다. */
  prowl(own: Npc, by: Ent): void {
    if (!this.deeds.has(`prowl:${own}`)) this.happen(`prowl:${own}`, this.seatOf(by), false, null);
  }
  /** 남의 집에 있다가 saw의 눈에 띄었다. land가 있으면 그 고장에 말이 돈다. */
  intrude(own: Npc, saw: Npc, by: Ent, land: Land | null): void {
    const id = `breakin:${own}`, seat = this.seatOf(by);
    this.harm("breakin", own, seat, land);
    if (land) this.deeds.get(id)!.lands.set(land, this.deeds.get(id)!.lands.get(land) ?? 1);
    if (saw !== own) this.learn(saw, id, 0);
  }
  /** 무릎 꿇은 자를 살려 보냈거나(spare) 베었다(reap). 지역마다 한 번 적힌다. */
  captive(how: "spare" | "reap", by: Ent): void {
    const at = landOf(this.world.map), id = `${how}:${at}`;
    if (at && !this.deeds.has(id)) this.happen(id, this.seatOf(by), false, at);
  }
  /** 살려 보낸 이야기가 도는 만큼 순순히 항복한다. 벤 이야기가 돌면 그만큼 버틴다. */
  lenient(): number {
    const at = landOf(this.world.map), told = (how: string) => [...this.deeds].filter(([id, ev]) => id.startsWith(how) && !!at && ev.lands.has(at)).length;
    return Math.max(-3, Math.min(3, told("spare:") - 2 * told("reap:")));
  }
  /** 도둑맞은 것을 알았다. hid면 누구 짓인지 모르고, 그날 드나든 사람(sus)을 의심한다. */
  stolen(own: Npc, seat: Seat, land: Land | null, hid: boolean, sus: Seat[] = []): void {
    const id = `steal:${own}`, was = this.deeds.get(id);
    if (!was) this.happen(id, seat, false, land, hid);
    else if (!hid) was.hid = false;
    const ev = this.deeds.get(id)!, m = this.minds.get(own)?.get(id);
    if (ev.hid) for (const s of sus) (ev.sus ??= new Set()).add(s);
    // 주인은 다음에 만났을 때 도둑맞은 이야기를 꺼낸다
    if (ev.hid && m) m.told = false;
    this.stale = true;
  }
  /** 손을 대다 들켰다. 가져간 것은 없다. */
  paw(own: Npc, saw: Npc, seat: Seat): void {
    this.harm("paw", own, seat, null);
    if (saw !== own) this.learn(saw, `paw:${own}`, 0);
  }

  /** 홀렸다가 깨어났다. */
  beguile(who: Npc, by: Ent): void {
    this.harm("charm", who, this.seatOf(by), landOf(this.world.map));
  }
  private learn(who: Npc, id: string, hop: number): boolean {
    const m = this.minds.get(who) ?? new Map<string, Memory>();
    this.minds.set(who, m);
    if (m.has(id) || this.has(`${who}_dead`)) return false;
    m.set(id, { night: this.world.party.nights, hop, sorry: new Set(), told: hop === 0 });
    this.stale = true;
    return true;
  }

  // ---- 셈

  /** seat가 이 일에 진 몫. who가 누구 짓인지 모른 채 듣기만 했으면, 전부터 우리를 겪어 본 사람만 의심한다. */
  private share(id: string, seat: Seat, who?: Npc, hop = 0): number {
    const ev = this.deeds.get(id), theft = id.startsWith("steal:");
    // 도둑맞은 주인은 그날 제 집에서 본 사람부터 의심한다. 애먼 사람일 수도 있다
    if (theft && ev?.hid && who && !hop && ev.sus?.has(seat)) return 0.5;
    if (ev?.hid && (hop || theft) && who) return ev.by === seat && [...(this.minds.get(who) ?? [])].some(([q, m]) => q !== id && !m.hop && q.includes(":") && this.deeds.get(q)?.by === seat) ? 0.5 : 0;
    return !ev ? 0 : ev.by === "*" || ev.by === seat ? 1 : ev.near.includes(seat) ? 0.5 : 0;
  }
  /** 이 사람이 seat를 어떻게 여기는가. 밖으로는 단계만 내보낸다. */
  score(who: Npc, seat: Seat): number {
    let direct = 0, heard = 0, grave = false;
    for (const [id, m] of this.minds.get(who) ?? []) {
      const d = deedOf(id), n = weigh(who, id) * this.share(id, seat, who, m.hop), old = this.world.party.nights - m.night;
      if (!d || !n || m.kept) continue;
      const fade = d.size === 1 ? (old > 10 ? 0.4 : old > 5 ? 0.7 : 1) : d.size === 2 && old > 10 ? 0.75 : 1;
      const eased = n > 0 ? 1 : pardons(m, seat) ? (d.size === 4 ? 0.4 : 0.25) : this.deeds.get(id)?.soft && m.hop ? 0.5 : 1;
      if (n <= -4 && !pardons(m, seat)) grave = true;
      if (m.hop) heard += n * fade * eased * 0.8;
      else direct += n * fade * eased;
    }
    // 건너 들은 말만으로는 각별해지지 않는다
    const sum = direct + Math.max(-5, Math.min(4, heard));
    return grave ? Math.min(BOND.cold, sum) : sum;
  }
  stage(who: Npc, seat: Seat): number {
    const n = this.score(who, seat);
    return n <= BOND.hate ? 0 : n <= BOND.cold ? 1 : n < BOND.warm ? 2 : n < BOND.dear ? 3 : 4;
  }
  /** 일행 가운데 가장 나은 사이. 동료는 한 사람을 보고서라도 남는다. */
  best(who: Npc): number {
    const all = this.people();
    return all.length ? Math.max(...all.map((e) => this.stage(who, this.seatOf(e)))) : 2;
  }
  /** 다시 볼 수 없게 된 사람. 마음은 남아도 길을 막지는 않는다. */
  private lost(who: Pal): boolean {
    return this.has(`${who}_dead`) || (this.has(`${who}_gone`) && !this.has(`${who}_in`) && !this.has(`${who}_camp`));
  }
  /** 이 자리의 사람이 who 말고 마음을 나누는 사람이 있는가. */
  torn(who: Pal, seat: Seat): boolean {
    return [...this.hearts].some(([q, h]) => q !== who && h.seat === seat && h.step >= 2 && !this.lost(q));
  }
  heart(who: Pal, seat: Seat): number {
    const h = this.hearts.get(who);
    return h?.seat === seat ? h.step : 0;
  }

  /** 판정의 난이도가 사이에 따라 달라지는 만큼. */
  sway(p: Ent, who: Npc | null, skill: SkillName): number {
    if (!who || (isPal(who) && this.has(`${who}_in`) && skill === "통찰")) return 0;
    if (skill === "위협") return [...(this.minds.get(who) ?? [])].filter(([id]) => deedOf(id)?.fierce).length >= 2 ? -2 : 0;
    if (!SOCIAL.includes(skill) || skill === "통찰") return 0;
    const s = this.stage(who, this.seatOf(p));
    return s >= 3 ? -2 : s <= 1 ? 2 : 0;
  }
  /** 물건값이 사이에 따라 달라지는 만큼. */
  price(p: Ent, who: Npc): number {
    return BOND.price[this.stage(who, this.seatOf(p))];
  }

  // ---- 소문

  /** 이 지역에 도는 말 가운데 아직 듣지 못한 것을 who가 듣는다. */
  hear(who: Npc, seat: Seat): void {
    const at = landOf(this.world.map), now = this.world.party.nights;
    if (!at || !gossips(who)) return;
    for (const [id, ev] of this.deeds) {
      const hop = ev.lands.get(at);
      if (hop === undefined || (now - ev.night > BOND.stale && deedOf(id)!.size < 4) || (hop === 1 && this.fresh(ev))) continue;
      if (ev.shut.has(at) || !weigh(who, id)) continue;
      // 우리를 믿는 사람은 건너온 말보다 우리를 믿는다. 그 고장에서는 말이 거기서 멎는다
      const kept = weigh(who, id) < 0 && deedOf(id)!.size < 4 && !ev.hid && this.share(id, seat) > 0 && this.stage(who, seat) >= 3;
      if (!this.learn(who, id, hop) || !kept) continue;
      const m = this.minds.get(who)!.get(id)!;
      m.kept = true;
      m.sorry.add(seat);
      ev.shut.add(at);
    }
  }
  /** 말이 돌기에는 너무 방금 있었던 일이다. */
  private fresh(ev: Event): boolean {
    return ev.night === this.world.party.nights && this.world.tick - ev.tick < BOND.first;
  }

  /** 말을 걸었을 때 상대가 먼저 보이는 기색 하나. 새로운 것이 없으면 null. */
  greet(p: Ent, who: Npc): { line: Line; mark: string; matter: string } | null {
    const first = !this.met.has(who), mine = this.has(`${who}_in`) || this.has(`${who}_camp`), seat = this.seatOf(p);
    this.met.add(who);
    this.stale = true;
    if (mine || !gossips(who)) return null;
    this.hear(who, seat);
    const list = [...(this.minds.get(who) ?? [])].filter(([id, m]) => m.hop && !m.told && deedOf(id)?.told && !deedOf(id)!.to?.[who]).sort((a, b) => Math.abs(weigh(who, b[0])) - Math.abs(weigh(who, a[0])) || (this.deeds.get(b[0])?.tick ?? 0) - (this.deeds.get(a[0])?.tick ?? 0));
    const key = `${who}|${seat}`, now = this.stage(who, seat), was = this.faces.get(key) ?? 2;
    this.faces.set(key, now);
    const lost = this.minds.get(who)?.get(`steal:${who}`);
    if (lost && !lost.told && this.veiled(`steal:${who}`)) {
      const id = `steal:${who}`;
      lost.told = true;
      return { line: hearsay(who, id, 1, false, true)!, mark: `^${who}/${id}/30`, matter: this.moot(who, id, seat) };
    }
    if (list.length) {
      const [id, m] = list[0], ev = this.deeds.get(id)!, form = m.kept ? 2 : ev.hid ? 3 : m.hop >= 3 ? 1 : 0;
      m.told = true;
      return { line: m.kept ? vouch(who, id) : hearsay(who, id, m.hop, first, ev.hid)!, mark: `^${who}/${id}/${form}${first ? 1 : 0}`, matter: this.moot(who, id, seat) };
    }
    // 직접 겪은 일로 등을 돌린 사람과도 그 이야기를 할 수 있다
    const sore = now <= 1 ? [...(this.minds.get(who) ?? [])].find(([id, m]) => !m.hop && this.moot(who, id, seat)) : undefined, text = now !== was || sore ? bearing(who, now) : null;
    return text ? { line: { by: "n", text }, mark: `^${who}//${now}`, matter: sore?.[0] ?? "" } : null;
  }
  /** 이 일을 두고 할 말이 있는가. 있으면 그 이름, 없으면 빈 글. */
  private moot(who: Npc, id: string, seat: Seat): string {
    const ev = this.deeds.get(id), m = this.minds.get(who)?.get(id), mine = ev && (ev.hid ? ev.by === seat : this.share(id, seat) > 0);
    if (!ev || !m || !mine || weigh(who, id) >= 0 || pardons(m, seat) || (ev.soft && m.hop) || ev.aired === this.world.party.nights) return "";
    ev.aired = this.world.party.nights;
    return id;
  }
  /** 누구 짓인지 아직 모르는 일이다. */
  veiled(id: string): boolean {
    return !!this.deeds.get(id)?.hid;
  }
  /** 이 동료가 직접 보았고, 우리를 위해 말해 줄 마음이 있다. 그 일을 잘못이라 여기거나 우리를 꺼리면 나서지 않는다. */
  backs(who: Npc, id: string, seat: Seat): boolean {
    const m = this.minds.get(who)?.get(id);
    return m?.hop === 0 && (weigh(who, id) >= 0 || pardons(m, seat)) && this.stage(who, seat) >= 2;
  }
  /** 소문을 꺼낸 사람에게 한 대답의 결과 (src/story/gossip.ts). */
  answer(what: Answer, who: Npc, id: string, p: Ent): void {
    const ev = this.deeds.get(id), m = this.minds.get(who)?.get(id), at = landOf(this.world.map), seat = this.seatOf(p);
    if (!ev || !m) return;
    if (what === "sorry" || what === "clear") m.sorry.add(seat);
    // 스스로 말한 것은 용서와 다르다. 이 사람은 이제 당사자에게서 들었다
    if (what === "confess") m.hop = 0;
    if (what === "clear" || what === "confess") ev.soft = true;
    if (what === "confess" || what === "slip") ev.hid = false;
    if (what === "hushed" && at) ev.shut.add(at);
    if (what === "hushed" || what === "defied") this.harm("gag", who, seat, what === "defied" ? at : null);
    if (what === "caught") this.harm("lie", who, seat, null);
    if (ev.lands.size) this.heard.add(id);
    this.stale = true;
  }
  /** 말로 저지른 일. 같은 사람에게는 한 번만 적힌다. */
  private harm(how: Hand, who: Npc, seat: Seat, land: Land | null): void {
    const id = `${how}:${who}`;
    if (!this.deeds.has(id)) this.happen(id, seat, false, land);
    this.learn(who, id, 0);
  }
  /** 이 고장에 도는, 싸움으로 난 이름의 수. 적들이 듣고 겁을 먹거나 단단히 채비한다. */
  dread(): number {
    const at = landOf(this.world.map);
    return !at ? 0 : Math.min(BOND.dread, [...this.deeds].filter(([id, ev]) => deedOf(id)?.fierce && ev.lands.has(at) && !this.fresh(ev)).length);
  }

  /** 아침: 야영지의 사람들이 어제 일을 나누고, 소문이 한 지역씩 간다. */
  dawn(): void {
    const p = this.world.party, home = PALS.filter((q) => this.has(`${q}_in`) || this.has(`${q}_camp`));
    for (const [id, ev] of this.deeds) {
      if (ev.night === p.nights - 1 && !id.includes(".")) for (const q of home) if (weigh(q, id)) this.learn(q, id, 1);
      if (p.nights - ev.night > BOND.stale || !ev.lands.size) continue;
      const was = new Map(ev.lands);
      for (const [a, b, open] of LANES) {
        if (open && !open(this.has)) continue;
        for (const [from, to] of [[a, b], [b, a]] as const) if (was.has(from) && !ev.shut.has(from) && !ev.lands.has(to)) ev.lands.set(to, was.get(from)! + 1);
      }
    }
    // 하룻밤이 지나면 사과를 다시 생각해 볼 만하다
    for (const q of PALS) {
      p.flags.delete(`${q}_think`);
      // 풀린 일이다. 다음에 또 틀어지면 다시 말부터 꺼낸다
      if (!this.has(`${q}_left`) && this.best(q) >= 2) p.flags.delete(`${q}_warned`);
    }
    for (const f of ["callista_sang", "nan_spun"]) p.flags.delete(f);
    this.stale = true;
  }

  /** 난 할멈에게 묻는다: 이 지역에 도는 말을 우리도 알게 된다. */
  listen(): void {
    const at = landOf(this.world.map);
    for (const [id, ev] of this.deeds) if (at && ev.lands.has(at)) this.heard.add(id);
    this.stale = true;
  }
  /** 우리가 들은 우리 이야기. */
  readonly heard = new Set<string>();
  /** 가장 나쁜 소문을 누그러뜨린다. */
  hush(): void {
    const bad = [...this.deeds].filter(([id, ev]) => ev.lands.size && !ev.soft && deedOf(id)?.word === -1).sort((a, b) => deedOf(b[0])!.size - deedOf(a[0])!.size)[0];
    if (bad) (bad[1].soft = true), this.heard.add(bad[0]);
    this.stale = true;
  }
  /** 노래로 부른다: 가장 좋은 소문이 한 지역씩 더 가고, 나쁜 소문은 우스갯소리가 된다. */
  sing(): void {
    this.hush();
    const good = [...this.deeds].filter(([id, ev]) => ev.lands.size && deedOf(id)?.word === 1).sort((a, b) => b[1].tick - a[1].tick)[0];
    if (!good) return;
    const was = new Map(good[1].lands);
    for (const [a, b, open] of LANES) {
      if (open && !open(this.has)) continue;
      for (const [from, to] of [[a, b], [b, a]] as const) if (was.has(from) && !good[1].lands.has(to)) good[1].lands.set(to, was.get(from)! + 1);
    }
    this.heard.add(good[0]);
  }
  /** 우리에 관한 말이 이 지역에 도는가. */
  get abuzz(): boolean {
    const at = landOf(this.world.map);
    return !!at && [...this.deeds.values()].some((ev) => ev.lands.has(at));
  }
  get smeared(): boolean {
    return [...this.deeds].some(([id, ev]) => ev.lands.size && !ev.soft && deedOf(id)?.word === -1);
  }

  /** p의 사과를 받아들인다. 큰 잘못은 절반만 풀린다. 남의 몫까지 사과할 수는 없다. */
  atone(who: Npc, p: Ent): void {
    for (const [id, m] of this.minds.get(who) ?? []) if (weigh(who, id) < 0) m.sorry.add(this.seatOf(p));
    this.stale = true;
  }
  /** seat의 사람이 뉘우칠 일이 남아 있는가. */
  owes(who: Npc, seat: Seat): boolean {
    return [...(this.minds.get(who) ?? [])].some(([id, m]) => !pardons(m, seat) && weigh(who, id) < 0 && this.share(id, seat, who, m.hop) > 0);
  }
  /** only면 다른 사람과의 마음은 접는다. */
  love(who: Pal, p: Ent, step: number, only = false): void {
    const seat = this.seatOf(p);
    if (only) for (const [q, h] of this.hearts) if (q !== who && h.seat === seat && h.step > 0) h.step = -1;
    this.hearts.set(who, { seat, step });
    this.stale = true;
  }

  /** 두 동료의 사이: -1 껄끄러움, 0 그저 그럼, 1 가까움. */
  tie(id: string): number {
    const t = TIES[id], n = !t ? 0 : t.from + t.by.reduce((a, [flag, k]) => a + (this.has(flag) ? k : 0), 0);
    return n >= 2 ? 1 : n <= -1 ? -1 : 0;
  }

  /** 두 동료의 사이. 정해 둔 쌍이 아니면 0. */
  between(a: Pal, b: Pal): number {
    const id = Object.keys(TIES).find((q) => TIES[q].two.includes(a) && TIES[q].two.includes(b));
    return id ? this.tie(id) : 0;
  }

  // ---- 알림

  private tell(pals: Pal[], id: string): void {
    // 자잘한 도둑질에는 아무렇지 않게 여기는 동료도 한마디 한다
    const w = this.world, petty = /^(filch|fleece|spare|reap|prowl):/.test(id);
    for (const p of this.people()) {
      const share = this.share(id, this.seatOf(p));
      if (share) for (const who of pals) if (this.has(`${who}_in`) && weigh(who, id)) w.events.push({ kind: "mind", tick: w.tick, by: p.id, who, good: weigh(who, id) > 0, stage: -1 });
      // 가장 크게 여기는 한 사람만 입을 연다
      const say = share >= 1 && pals.filter((who) => this.has(`${who}_in`) && (Math.abs(weigh(who, id)) >= 2 || petty)).sort((a, b) => Math.abs(weigh(b, id)) - Math.abs(weigh(a, id)))[0];
      if (say) w.chat.remark(p, say, id);
    }
  }
  /** 단계가 바뀐 사람을 알린다. */
  private shift(quiet: boolean): void {
    const w = this.world;
    for (const p of this.people())
      for (const who of PALS) {
        if (!this.has(`${who}_in`) && !this.has(`${who}_camp`)) continue;
        const seat = this.seatOf(p), key = `${who}|${seat}`, now = this.stage(who, seat), was = this.faces.get(key) ?? 2;
        this.faces.set(key, now);
        if (now !== was && !quiet) w.events.push({ kind: "mind", tick: w.tick, by: p.id, who, good: now > was, stage: now });
      }
  }

  /** 새로 앉은 사람에게, 이미 서 있던 사이는 새 소식이 아니다. */
  private settle(): void {
    for (const e of this.people()) {
      const seat = this.seatOf(e);
      if (this.sat.has(seat)) continue;
      this.sat.add(seat);
      for (const who of this.met) if (!this.faces.has(`${who}|${seat}`)) this.faces.set(`${who}|${seat}`, this.stage(who, seat));
    }
  }

  step(): void {
    const { flags } = this.world.party;
    if (this.world.tick % BOND.every) return;
    if (flags.size !== this.count) (this.count = flags.size), this.scan();
    this.write();
  }

  private write(quiet = false): void {
    const seats = this.people();
    if (seats.map((e) => e.id).join() !== this.state.seats.join()) this.stale = true;
    if (!this.stale) return;
    this.stale = false;
    this.settle();
    this.shift(quiet);
    const at = seats.map((e) => this.seatOf(e));
    const known = (Object.keys(PEOPLE) as Npc[]).filter((q) => (this.met.has(q) || this.has(`${q}_in`) || this.has(`${q}_camp`)) && gossips(q) && !this.has(`${q}_dead`));
    const people = known.map((who) => ({
      who, ...(this.has(`${who}_left`) && isPal(who) ? { left: true as const } : {}), stage: at.map((s) => this.stage(who, s)), heart: isPal(who) ? at.map((s) => this.heart(who, s)) : [],
      why: [...(this.minds.get(who) ?? [])].filter(([id, m]) => !(this.veiled(id) && (m.hop || (id.startsWith("steal:") && at.every((s) => !this.share(id, s, who))))) && !!weigh(who, id) && (m.told || (isPal(who) && m.hop < 2 && !!id))).slice(-8).map(([id, m]) => (weigh(who, id) < 0 && at.some((s) => this.share(id, s, who, m.hop)) && at.every((s) => !this.share(id, s, who, m.hop) || pardons(m, s)) ? `~${id}` : id)),
    }));
    for (const m of this.minds.values()) for (const [id, q] of m) if (q.told && q.hop) this.heard.add(id);
    const talk = [...this.heard].flatMap((id): BondState["talk"] => { const ev = this.deeds.get(id); return ev?.lands.size ? [[id, Math.max(...ev.lands.values()) >= 3, [...ev.lands.keys()], ev.hid ? 2 : ev.soft ? 1 : 0]] : []; });
    const ties = Object.keys(TIES).filter((id) => TIES[id].two.every((q) => this.has(`${q}_in`) || this.has(`${q}_camp`))).map((id): [string, number] => [id, this.tie(id)]);
    const next: BondState = { seats: seats.map((e) => e.id), people, talk, ties }, text = JSON.stringify(next);
    if (text !== this.last) (this.last = text), (this.state = next);
  }

  // ---- 저장

  pack(): string[] {
    const out: string[] = [];
    for (const [id, e] of this.deeds) out.push(["d", id, e.by, e.near.join(","), e.night, e.tick, [...e.lands].map(([l, h]) => `${l}:${h}${e.shut.has(l) ? "!" : ""}`).join(","), (e.soft ? 1 : 0) + (e.hid ? 2 : 0), ...(e.sus?.size ? [[...e.sus].join(",")] : [])].join("|"));
    for (const [who, m] of this.minds) for (const [id, q] of m) out.push(["m", who, id, q.night, q.hop, q.sorry.has("*") ? 1 : q.sorry.size ? `s${[...q.sorry].join(",")}` : 0, q.told ? 1 : 0].join("|"));
    for (const who of this.met) out.push(`k|${who}`);
    for (const id of this.heard) out.push(`h|${id}`);
    for (const [who, h] of this.hearts) out.push(["l", who, h.seat, h.step].join("|"));
    return out;
  }
  /** 저장된 것을 읽는다. 없던 때의 저장이면 있었던 일에서 되짚는다. */
  load(rows: string[] | undefined): void {
    this.deeds.clear();
    this.minds.clear();
    rows = rows && tidyBonds(rows);
    for (const s of [this.met, this.heard, this.hearts, this.faces, this.sat]) s.clear();
    for (const row of rows ?? []) {
      const [k, a, ...r] = row.split("|");
      if (k === "d") this.deeds.set(a, { by: r[0], near: r[1].split(","), night: +r[2], tick: +r[3], lands: new Map(r[4] ? r[4].split(",").map((q) => q.split(":")).map(([l, h]) => [l as Land, parseInt(h)]) : []), soft: !!(+r[5] & 1), hid: !!(+r[5] & 2), ...(r[6] === undefined ? {} : { sus: new Set(r[6].split(",")) }), shut: new Set((r[4] ?? "").split(",").filter((q) => q.endsWith("!")).map((q) => q.split(":")[0] as Land)) });
      else if (k === "m") {
        const m = this.minds.get(a as Npc) ?? new Map<string, Memory>();
        this.minds.set(a as Npc, m.set(r[0], { night: +r[1], hop: +r[2], sorry: new Set(r[3] === "1" ? ["*"] : r[3][0] === "s" ? r[3].slice(1).split(",") : []), told: r[4] === "1" }));
      } else if (k === "k") this.met.add(a as Npc);
      else if (k === "h") this.heard.add(a);
      else if (k === "l") this.hearts.set(a as Pal, { seat: r[0], step: +r[1] });
    }
    if (!rows) for (const f of this.world.party.flags) if (f.endsWith("_met") && Object.hasOwn(PEOPLE, f.slice(0, -4))) this.met.add(f.slice(0, -4) as Npc);
    this.count = this.world.party.flags.size;
    this.scan(!rows);
    this.stale = true;
    this.write(true);
  }
  /** 싸우기 전으로 돌아갔다. 없던 일이 된 표시(undone)에 딸린 일을 지운다. 이야기가 스스로 거둔 표시의 일은 남는다. */
  reset(undone: Set<string>): void {
    for (const id of [...this.deeds.keys()]) {
      const d = deedOf(id)!, hand = id.split(":");
      if (hand[1] ? !this.has(`${hand[1]}_${hand[0] === "slay" ? "dead" : "foe"}`) && (hand[0] === "slay" || hand[0] === "strike") : (d.if ?? [id]).some((f) => undone.has(f) && !this.has(f))) {
        this.deeds.delete(id);
        this.heard.delete(id);
        for (const m of this.minds.values()) m.delete(id);
      }
    }
    this.count = -1;
    this.stale = true;
  }
}

// ---- 읽은 것을 다듬기

const isSeat = (v: string): boolean => v === "" || v === "*" || isKey(v);
const isDeed = (v: string): boolean => v.length < 60 && !!deedOf(v);
const isNum = (v: string | undefined, most = 1e9): boolean => !!v && /^\d{1,10}$/.test(v) && +v <= most;
const isWho = (v: string): boolean => Object.hasOwn(PEOPLE, v);
/** 저장된 줄 가운데 읽을 수 있는 것만. */
export function tidyBonds(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.slice(0, 4000).filter((s): s is string => {
    if (typeof s !== "string" || s.length > 400) return false;
    const r = s.split("|");
    if (r[0] === "d") return (r.length === 8 || (r.length === 9 && r[8].split(",").every((s) => s !== "*" && isSeat(s)))) && isDeed(r[1]) && isSeat(r[2]) && r[3].split(",").every(isSeat) && isNum(r[4], 9999) && isNum(r[5]) && (!r[6] || r[6].split(",").every((q) => /^[a-z]+:\d!?$/.test(q) && REGIONS.some((g) => g.id === q.split(":")[0])));
    if (r[0] === "m") return r.length === 7 && isWho(r[1]) && isDeed(r[2]) && isNum(r[3], 9999) && isNum(r[4], 9) && (/^[01]$/.test(r[5]) || (r[5][0] === "s" && r[5].slice(1).split(",").every((s) => s !== "*" && isSeat(s))));
    if (r[0] === "k") return r.length === 2 && isWho(r[1]);
    if (r[0] === "h") return r.length === 2 && isDeed(r[1]);
    return r[0] === "l" && r.length === 4 && isPal(r[1]) && isSeat(r[2]) && r[2] !== "*" && /^(-1|[1-3])$/.test(r[3]);
  });
}
/** 판의 주인이 바뀌었다: 앞의 주인은 제 열쇠로, 새 주인은 빈자리로 적는다. */
export function reseat(rows: string[] | undefined, own: string, key: string): string[] | undefined {
  const to = (s: string) => (s === "" ? own : s === key ? "" : s);
  return rows?.map((row) => {
    const r = row.split("|");
    if (r[0] === "d") (r[2] = to(r[2])), (r[3] = r[3].split(",").map(to).join(",")), r[8] !== undefined && (r[8] = r[8].split(",").map(to).join(","));
    else if (r[0] === "l") r[2] = to(r[2]);
    else if (r[0] === "m" && r[5][0] === "s") r[5] = `s${r[5].slice(1).split(",").map(to).join(",")}`;
    return r.join("|");
  });
}
