// 변장: 벗긴 옷을 걸치고 그 편인 척한다.
//
// 멀리서는 옷만 본다. 가까이에서 얼굴을 한참 들여다본 사람은 기만으로 굴려 한 번 따진다. 통하면 그 사람은 다시 묻지 않고,
// 들키면 그 사람과 곁에서 함께 본 사람에게는 하룻밤 동안 그 옷이 통하지 않는다. 옷이 모자란 동료는 끌고 가는 사람인 척하지만, 그만큼 의심을 산다.
// 짐승과 괴물은 옷을 보지 않는다. 누가 보았는가는 모두 sense.ts에 묻는다.

import { PEOPLE } from "../story/cast";
import { harmless } from "../story/deeds";
import type { Npc } from "../story/types";
import type { Garb, Hero } from "./hero";
import { skillBonus } from "./items";
import { type Ent, type World, yawOf } from "./world";

export type Suit = "cloak" | "zhent" | "sellsword";
export const SUITS: Record<Suit, { name: string; note: string; garb: Garb; from: Garb[]; sides: string[]; main: number; accent: number; mutter: string[]; doubt: string[]; wise: string[] }> = {
  cloak: {
    name: "붉은 망토", note: "판달린의 불량배들이 두르는 망토. 안쪽에 남의 이름이 적혀 있다.", garb: "bandit", from: ["bandit", "chief"], sides: ["cloak"], main: 7, accent: 13,
    mutter: ["(말소리가 뚝 끊긴다)", "…오늘은 낸 날인데.", "(문고리를 잡고 이쪽을 살핀다)", "저 망토는 못 보던 얼굴인데."],
    doubt: ["어이. 너 누구 밑이야?", "처음 보는 낯짝인데. 언제 들어왔어?"], wise: ["그 망토, 내 옆자리 놈 거잖아!", "가짜다! 이놈 우리 식구 아니야!"],
  },
  zhent: {
    name: "젠타림 겉옷", note: "검은 바탕에 날개 달린 뱀. 돈을 낼 사람만 좋아하는 무늬다.", garb: "zhent", from: ["zhent", "captain"], sides: ["zhent"], main: 13, accent: 13,
    mutter: ["젠타림이다. 눈 마주치지 마.", "(장부에 적힌 빚을 속으로 세어 보는 얼굴이다)", "저 뱀 무늬, 이 동네에 또 늘었네."],
    doubt: ["소속.", "어느 조인가. 명부에서 본 기억이 없다."], wise: ["명부에 없는 얼굴이다. 잡아라.", "그 옷은 돌려받아야겠군."],
  },
  sellsword: {
    name: "용병대의 겉옷", note: "여러 번 기운 비늘옷과 목도리. 품삯을 받은 만큼만 튼튼하다.", garb: "sellsword", from: ["sellsword"], sides: ["hired", "envoy"], main: 0, accent: 10,
    mutter: ["용병은 싫어. 값이 맞으면 누구 편도 되거든.", "(지갑을 안주머니로 옮긴다)"],
    doubt: ["너, 어느 조야? 밥때에 못 봤는데.", "교대라고? 누가 보냈어?"], wise: ["우리 옷 입고 밥 축내러 온 놈이다!", "그 목도리, 어디서 났어!"],
  },
};
export const SUIT_IDS = Object.keys(SUITS) as Suit[];
export const isSuit = (v: unknown): v is Suit => typeof v === "string" && Object.hasOwn(SUITS, v);
export const GUISE = {
  /** 이 안에서 얼굴을 들여다본다. 그 틱이 look을 넘으면 따진다. */
  near: 2.6, look: 45, every: 5,
  dc: 10, red: 4, face: 4, sneak: 3, lone: 2, mates: 6,
  /** 옷이 없는 동료가 이 안에 있으면 함께 데려가는 사람으로 본다. */
  tow: 5.5,
  most: 4,
  /** 주문으로 바꾼 얼굴이 가는 틱. */
  mask: 30 * 180,
};
/** 옷을 갈아입은 모습. 이름과 얼굴은 그대로다. */
export function clothed(h: Hero, suit: Suit): Hero {
  const s = SUITS[suit];
  return { ...h, garb: s.garb, looks: { ...h.looks, main: s.main, accent: s.accent } };
}
/** 이 옷차림에서 벗길 수 있는 옷. */
export const suitOf = (g: Garb | undefined): Suit | null => (g && SUIT_IDS.find((s) => SUITS[s].from.includes(g))) || null;
const sideSuit = (who: Npc): Suit | null => SUIT_IDS.find((s) => SUITS[s].sides.includes(PEOPLE[who].side ?? "")) ?? null;
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export interface Cloth {
  suit: Suit;
  /** 피가 묻었다. 물에 들어가거나 하룻밤 자면 빠진다. */
  red: boolean;
  /** 걸친 사람. 가방에 있으면 0. */
  by: number;
}
/** 저장: 옷마다 [무엇, 피, 걸친 사람이 일행의 몇 번째인가 + 1], 얼굴을 아는 사람들. */
export interface SavedGuise {
  rack: [number, number, number][];
  faces: string[];
}

export class Guises {
  rack: Cloth[] = [];
  /** 옷을 갈아입지 않은 얼굴로 우리와 이야기해 본 사람들. */
  readonly faces = new Set<Npc>();
  /** 들여다본 틱과 그 결과: "보는 사람:걸친 사람". */
  private looked = new Map<string, { t: number; ok: boolean | null }>();
  private muttered = new Set<string>();
  private night = 0;
  text: number[][] = [];

  constructor(private world: World) {}

  private write(): void {
    this.text = this.rack.map((c) => [SUIT_IDS.indexOf(c.suit), c.red ? 1 : 0, c.by]);
  }
  private say(p: Ent, how: "take" | "wear" | "off" | "wash" | "mask" | "fade", suit: Suit): void {
    this.world.events.push({ kind: "garb", tick: this.world.tick, by: p.id, how, suit, die: 0, bonus: 0, dc: 0, x: p.x, y: p.y, z: p.z });
  }

  // ---- 옷

  /** 옷 한 벌을 챙긴다. 이미 넉넉하면 피 묻은 것과만 바꾼다. */
  take(p: Ent, suit: Suit, red: boolean): boolean {
    const mine = this.rack.filter((c) => c.suit === suit), old = red ? undefined : mine.find((c) => c.red);
    if (mine.length < GUISE.most) this.rack.push({ suit, red, by: 0 });
    else if (old) old.red = false;
    else return false;
    this.write();
    this.say(p, "take", suit);
    return true;
  }
  /** 쓰러진 사람에게서 벗긴다. 죽은 사람의 옷에는 피가 묻어 있다. */
  strip(p: Ent, e: Ent, red: boolean): void {
    const s = suitOf(e.hero?.garb);
    if (s) this.take(p, s, red);
  }

  /** 걸치거나(suit) 벗는다(null). */
  wear(p: Ent, suit: Suit | null): void {
    if (p.mode === "combat" || p.hp <= 0 || !p.hero) return;
    const was = p.guise, had = this.rack.find((c) => c.by === p.id), it = suit && (this.rack.find((c) => c.suit === suit && !c.by && !c.red) ?? this.rack.find((c) => c.suit === suit && !c.by));
    if (suit && !it) return;
    if (had) had.by = 0;
    p.mask = 0;
    if (it) it.by = p.id;
    p.guise = suit;
    this.write();
    if (was || suit) this.say(p, suit ? "wear" : "off", (suit ?? was)!);
    this.flag();
    if (!suit) return;
    // 갈아입는 것을 본 사람은 속지 않는다
    for (const e of this.world.ents.values()) if (e.who && e.hp > 0 && SUITS[suit].sides.includes(PEOPLE[e.who].side ?? "") && this.world.fight.senses.sees(e, p)) this.looked.set(`${e.id}:${p.id}`, { t: 0, ok: false });
    this.world.chat.aside(p, "guise");
  }
  /** 주문으로 남의 차림을 덮어쓴다. */
  mask(p: Ent, suit: Suit): void {
    this.wear(p, null);
    p.guise = suit;
    p.mask = this.world.tick + GUISE.mask;
    this.say(p, "mask", suit);
    this.flag();
    this.world.chat.aside(p, "guise");
  }
  /** 저택 지하의 이야기는 누가 망토를 걸쳤는가를 이 표시로 읽는다. */
  private flag(): void {
    const f = this.world.party.flags, on = this.world.party.all().some((e) => e.guise === "cloak");
    on ? f.add("cloak_worn") : f.delete("cloak_worn");
  }

  // ---- 속이기

  /** e의 편이 입는 옷을 p가 걸쳤거나, 걸친 사람에게 붙어 있다. 그 옷을 걸친 사람을 돌려준다. */
  private cover(e: Ent, p: Ent): Ent | null {
    const side = e.who && PEOPLE[e.who].side;
    if (!side || p.mind || p.npc) return null;
    const fits = (q: Ent) => !!q.guise && SUITS[q.guise].sides.includes(side);
    if (fits(p)) return p;
    const lead = this.world.party.lead(p);
    return lead !== p && fits(lead) && !p.drawn && gap(lead, p) < GUISE.tow ? lead : null;
  }
  /** e는 p를 제 편으로 여긴다. */
  fools(e: Ent, p: Ent): boolean {
    if (e.mind?.group.state === "fight" || p.mode === "combat") return false;
    if (this.world.knack.charmed(e, p)) return true;
    const q = this.cover(e, p);
    return !!q && this.looked.get(`${e.id}:${q.id}`)?.ok !== false;
  }
  /** 이야기하는 상대가 p의 옷에 속고 있다. */
  worn(p: Ent, to: Ent | null, suit: Suit): boolean {
    return p.guise === suit && (!to || this.looked.get(`${to.id}:${p.id}`)?.ok !== false);
  }
  /** 말까지 섞고 넘어갔다. 이 사람은 이제 얼굴을 들여다보지 않는다. */
  assure(p: Ent, to: number): void {
    this.looked.set(`${to}:${p.id}`, { t: 0, ok: true });
  }
  /** 옷을 갈아입지 않은 얼굴을 보였다. */
  met(p: Ent, to: Ent | null): void {
    if (to?.who && sideSuit(to.who) && !(p.guise && this.worn(p, to, p.guise))) this.faces.add(to.who);
  }

  private doubt(e: Ent, p: Ent): void {
    const w = this.world, s = SUITS[p.guise!], key = `${e.id}:${p.id}`, red = !p.mask && this.rack.some((c) => c.by === p.id && c.red);
    const bare = w.party.all().filter((q) => q !== p && q.hp > 0 && !(q.guise && s.sides.includes(PEOPLE[e.who!].side ?? "")) && gap(q, p) < GUISE.mates && w.fight.senses.sees(e, q)).length;
    const dc = GUISE.dc + Math.floor(e.level / 4) + (red ? GUISE.red : 0) + (this.faces.has(e.who!) ? GUISE.face : 0) + (p.sneak ? GUISE.sneak : 0) + GUISE.lone * Math.min(2, bare);
    const die = w.fight.d20(p, 0), bonus = skillBonus(p.hero!, "기만", p.level), ok = die === 20 || (die !== 1 && die + bonus >= dc);
    e.yaw = yawOf(p.x - e.x, p.z - e.z);
    w.events.push({ kind: "garb", tick: w.tick, by: p.id, how: ok ? "pass" : "fail", suit: p.guise!, die, bonus, dc, x: p.x, y: p.y, z: p.z });
    const line = ok ? s.doubt : s.wise;
    w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: line[(w.tick + e.id) % line.length] });
    this.looked.set(key, { t: 0, ok });
    if (ok) {
      const done = `guise:${e.who}`;
      if (!w.party.done.has(done)) w.party.done.add(done), w.fight.award(15 + 5 * e.level);
      return;
    }
    // 곁에서 듣고 있던 제 편도 안다
    this.faces.add(e.who!);
    for (const q of w.ents.values()) if (q !== e && q.who && q.hp > 0 && s.sides.includes(PEOPLE[q.who].side ?? "") && gap(q, e) < 6) this.looked.set(`${q.id}:${p.id}`, { t: 0, ok: false });
    if (e.mind) e.wary = Math.max(e.wary, 0.6);
  }

  step(): void {
    const w = this.world;
    if (w.party.nights !== this.night) {
      this.night = w.party.nights;
      this.looked.clear();
      this.muttered.clear();
      if (this.rack.some((c) => c.red)) {
        for (const c of this.rack) c.red = false;
        this.write();
      }
    }
    if (w.tick % GUISE.every) return;
    for (const p of w.party.all()) {
      if (!p.guise) continue;
      if (p.mask && w.tick >= p.mask) {
        this.say(p, "fade", p.guise);
        p.guise = null;
        p.mask = 0;
        this.flag();
        continue;
      }
      const c = this.rack.find((q) => q.by === p.id);
      if (c?.red && w.wet(p) > 0.25) (c.red = false), this.write(), this.say(p, "wash", c.suit);
      if (p.bot || p.hp <= 0 || p.lifted || w.map.camp) continue;
      const s = SUITS[p.guise];
      for (const e of w.ents.values()) {
        if (!e.who || e.hp <= 0 || e.away || e.asleep || e.stunned || e.lifted || (!e.npc && !e.mind) || e.talk) continue;
        const d = gap(e, p);
        if (d > 9) continue;
        const ours = s.sides.includes(PEOPLE[e.who].side ?? "");
        if (!ours) {
          // 여느 사람들은 그 옷을 보고 하던 말을 멈춘다
          if (d < 3.4 && e.npc && !p.talk && harmless(e.npc) && !this.muttered.has(`${e.who}:${p.guise}`) && w.fight.senses.sees(e, p)) {
            this.muttered.add(`${e.who}:${p.guise}`);
            w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: s.mutter[(w.tick / 5 + e.id) % s.mutter.length | 0] });
          }
          continue;
        }
        const key = `${e.id}:${p.id}`, k = this.looked.get(key) ?? { t: 0, ok: null };
        // 싸움을 본 사람에게 그 옷은 이제 소용없다
        if (p.mode === "combat" || e.mind?.group.state === "fight") {
          if (w.fight.senses.sees(e, p)) this.looked.set(key, { t: 0, ok: false });
          continue;
        }
        if (k.ok !== null || p.talk) continue;
        const t = d < GUISE.near && !(e.charm && e.charm.til > w.tick) && w.fight.senses.sees(e, p) ? k.t + GUISE.every * (p.input.run && p.speed > 4 ? 2 : 1) : Math.max(0, k.t - GUISE.every);
        this.looked.set(key, { t, ok: null });
        if (t >= GUISE.look) return this.doubt(e, p);
      }
    }
  }

  // ---- 저장

  pack(crew: Ent[]): SavedGuise | null {
    if (!this.rack.length && !this.faces.size && !crew.some((e) => e.mask)) return null;
    return { rack: this.rack.map((c) => [SUIT_IDS.indexOf(c.suit), c.red ? 1 : 0, c.by ? crew.findIndex((e) => e.id === c.by) + 1 : 0]), faces: [...this.faces] };
  }
  load(s: SavedGuise | undefined, crew: Ent[]): void {
    this.night = this.world.party.nights;
    this.rack = (s?.rack ?? []).map(([suit, red, i]) => ({ suit: SUIT_IDS[suit], red: !!red, by: crew[i - 1]?.id ?? 0 }));
    this.faces.clear();
    for (const q of s?.faces ?? []) this.faces.add(q as Npc);
    // 옷을 따로 지니지 않던 때에 망토를 걸친 판
    if (!s && this.world.party.flags.has("cloak_worn") && crew[0]) this.rack.push({ suit: "cloak", red: false, by: (crew.find((e) => !e.bot) ?? crew[0]).id });
    for (const c of this.rack) if (c.by) this.world.ents.get(c.by)!.guise = c.suit;
    // 주문으로 꾸민 모습은 길을 나서면 풀린다
    if (s) this.flag();
    this.write();
  }
}

export function tidyGuise(v: unknown): SavedGuise {
  const o = v && typeof v === "object" ? (v as Record<string, unknown>) : {}, list = (q: unknown) => (Array.isArray(q) ? q : []);
  const rack = list(o.rack).filter((r): r is number[] => Array.isArray(r) && r.length === 3 && r.every(Number.isInteger) && r[0] >= 0 && r[0] < SUIT_IDS.length && r[2] >= 0 && r[2] <= 4).slice(0, GUISE.most * SUIT_IDS.length);
  // 한 사람이 두 벌을 걸치지 않는다
  const seen = new Set<number>(), out = rack.map(([a, b, c]): [number, number, number] => [a, b ? 1 : 0, c && !seen.has(c) ? (seen.add(c), c) : 0]);
  const faces = list(o.faces).filter((q): q is string => typeof q === "string" && Object.hasOwn(PEOPLE, q)).slice(0, 200);
  return { rack: out, faces };
}
