// 방을 연 쪽. 이 브라우저의 월드에 손님을 앉히고, 손님의 조작을 넣고, 틱마다 달라진 것을 보낸다.
//
// 글은 빠질 수 있다. 손님이 어디까지 받았는지(ack)를 늘 알려 오므로, 그 뒤로 달라진 것과 일어난 일을 모두 담아 보내면
// 몇 장이 빠져도 다음 한 장으로 따라잡는다. 다시 보내 달라고 하거나 순서를 맞출 일이 없다.

import { rawOf, readGrow } from "../sim/growth";
import { type FoodId, FOODS } from "../sim/food";
import { isSuit } from "../sim/guise";
import { seat, unseat } from "../sim/guests";
import { ITEMS, type ItemId } from "../sim/items";
import { isKey, tidyHero } from "../sim/save";
import { type Good, isShop } from "../sim/trade";
import { type Action, type SimEvent, type Snapshot, TICK_HZ } from "../sim/types";
import { diff, type Flat, flatten, lean } from "./codec";
import type { Npc } from "../story/types";
import type { HostSession } from "./session";
import { type Opener, OPENERS, type Wire } from "./wire";

/** 규칙이나 형식이 바뀌면 올린다. 다른 판끼리는 잇지 않는다. */
export const VERSION = 10;
export type No = "full" | "old" | "closed" | "same";
/** 이만큼 조용하면 손을 놓은 것으로 보고, 더 지나면 떠난 것으로 본다 (틱). */
const HUSH = TICK_HZ / 2, GONE = TICK_HZ * 12;
/** 되짚어 볼 수 있게 남겨 두는 틱. */
const KEEP = 150;

interface Guest {
  from: string;
  key: string;
  name: string;
  /** 지금 조종하는 캐릭터. */
  id: number;
  wire: Wire;
  /** 받았다고 알려 온 번호와, 들어온 때의 번호. 그 앞의 일은 알리지 않는다. */
  ack: number;
  since: number;
  /** 마지막으로 치른 행동의 번호. */
  done: number;
  quiet: number;
  /** 다음에 보낼 번호. */
  next: number;
}

const ORDERS = ["free", "focus", "guard", "hold"];
const PLAIN = ["lie", "night", "jump", "roll", "draw", "potion", "surge", "loot", "sneak", "parry", "rest", "camp", "interact", "shove", "grab", "flask", "pebble", "pry", "pocket", "mercy", "finish", "parley", "knack", "vial", "hurl", "leap", "bonus", "leave"];
/** 손님이 보낸 행동. 현장을 되돌리거나 규칙을 바꾸는 것은 판을 연 사람만 한다. */
export function tidyAction(v: unknown): Action | null {
  const a = (v && typeof v === "object" ? v : {}) as Record<string, unknown>, int = (x: unknown) => typeof x === "number" && Number.isInteger(x);
  if (typeof a.kind !== "string") return null;
  if (PLAIN.includes(a.kind)) return { kind: a.kind } as Action;
  if (a.kind === "skill" && int(a.n)) return { kind: "skill", n: a.n as number };
  if (a.kind === "meal" && typeof a.food === "string" && Object.hasOwn(FOODS, a.food) && int(a.n)) return { kind: "meal", food: a.food as FoodId, n: a.n as number };
  // 값과 거리는 가게가 다시 따진다
  if (a.kind === "buy" && isShop(a.shop) && typeof a.item === "string" && (a.item === "potion" || a.item === "flask" || Object.hasOwn(ITEMS, a.item) || Object.hasOwn(FOODS, a.item))) return { kind: "buy", shop: a.shop, item: a.item as Good };
  if (a.kind === "sell" && isShop(a.shop) && typeof a.item === "string" && Object.hasOwn(ITEMS, a.item)) return { kind: "sell", shop: a.shop, item: a.item as ItemId };
  if (a.kind === "trek" && typeof a.to === "string" && a.to.length < 24) return { kind: "trek", to: a.to };
  if (a.kind === "table") return { kind: "table", auto: a.auto === true };
  if (a.kind === "say" && int(a.n)) return { kind: "say", n: a.n as number, ...(typeof a.at === "string" && a.at.length < 100 ? { at: a.at } : {}) };
  if (a.kind === "equip" && typeof a.item === "string" && Object.hasOwn(ITEMS, a.item)) return { kind: "equip", item: a.item as ItemId, ...(int(a.who) ? { who: a.who as number } : {}) };
  if (a.kind === "guise" && (a.suit === null || isSuit(a.suit))) return { kind: "guise", suit: a.suit, ...(int(a.who) ? { who: a.who as number } : {}) };
  if (a.kind === "grow") {
    const g = readGrow(a);
    return g && { kind: "grow", ...g, ...(int(a.who) ? { who: a.who as number } : {}) };
  }
  if (a.kind === "command" && ORDERS.includes(a.order as string)) return { kind: "command", order: a.order } as Action;
  if (a.kind === "thrift") return { kind: "thrift", on: !!a.on };
  if (a.kind === "tame") return { kind: "tame", on: a.on === true };
  if (a.kind === "control") return int(a.to) ? { kind: "control", to: a.to as number } : { kind: "control", back: a.back === true };
  return null;
}

export class Host {
  readonly guests: Guest[] = [];
  private wires: Wire[] = [];
  private closed = false;
  private n = 0;
  /** 판을 새로 세울 때마다 오른다. 앞 판에서 받은 것은 견줄 바탕이 되지 못한다. */
  private era = 1;
  private flats = new Map<number, Flat>();
  private log: [number, SimEvent[]][] = [];
  private told = { n: -1, by: new Map<number, string>() };
  /** 손님이 들고 났다. */
  onGuest: (name: string, come: boolean, key: string, uid: string) => void = () => {};

  constructor(private session: HostSession, readonly code: string, openers: Opener[] = OPENERS) {
    for (const open of openers) {
      let wire: Wire | null = null;
      void open(code, "host", (text) => wire && this.hear(text, wire)).then((w) => {
        wire = w;
        if (w) this.closed ? w.close() : this.wires.push(w);
      });
    }
  }

  /** 지금 열려 있는 통로의 이름. */
  get ways(): string[] {
    return this.wires.map((w) => w.name);
  }

  /** 판을 새로 세웠다 (싸우기 전으로 돌아갔다). 있던 손님을 다시 앉힌다. */
  bind(session: HostSession, heroes: ReturnType<Host["heroes"]>): void {
    this.session = session;
    this.era++;
    this.flats.clear();
    this.log = [];
    for (const g of [...this.guests]) {
      const was = heroes.get(g.key), hero = tidyHero(was?.hero), id = hero && seat(session.world, g.key, hero, session.playerId);
      if (id) {
        (g.id = id), (g.ack = 0), (g.since = g.next = this.n);
        // 데리고 다니던 동료는 새 땅에서도 그 사람을 따른다
        for (const e of session.world.party.all()) if (e.bot && e.who && was!.crew.includes(e.who)) e.bot.leader = id;
      }
      else this.dismiss(g, "closed");
    }
  }

  /** 손님마다의 캐릭터와 데리고 있는 동료 (bind에 넘긴다). 단련이 더해진 능력치를 넘기면 앉힐 때 한 번 더 더해진다. */
  heroes(): Map<string, { hero: unknown; crew: Npc[] }> {
    const p = this.session.world.party, all = p.all();
    return new Map(all.filter((e) => e.seat).map((e) => [e.seat, { hero: rawOf(e.hero!), crew: all.flatMap((q) => (q.who && p.self(q) === e ? [q.who] : [])) }]));
  }

  private say(w: Wire, to: string, no: No): void {
    w.send(JSON.stringify({ v: VERSION, to, no }), to);
  }

  private hear(text: string, wire: Wire): void {
    let m: Record<string, unknown>;
    try {
      m = JSON.parse(text) as Record<string, unknown>;
    } catch {
      return;
    }
    if (this.closed || !m || m.to !== "host" || typeof m.from !== "string") return;
    if (m.v !== VERSION) return this.say(wire, m.from, "old");
    let g = this.guests.find((q) => q.from === m.from);
    if (m.bye) return void (g && this.leave(g));
    if (!g) {
      const hero = tidyHero(m.hero), w = this.session.world;
      if (!hero || !isKey(m.key)) return;
      // 판을 연 캐릭터와 같은 캐릭터로는 들어올 수 없다
      if (m.key === this.session.own) return this.say(wire, m.from, "same");
      // 창을 새로 고쳐 다시 들어온 사람은 앞의 자리를 물려받는다
      const old = this.guests.find((q) => q.key === m.key);
      if (old) this.leave(old, true);
      const id = seat(w, m.key, hero, this.session.playerId);
      if (!id) return this.say(wire, m.from, "full");
      g = { from: m.from, key: m.key, name: hero.name, id, wire, ack: 0, since: this.n, done: 0, quiet: 0, next: this.n };
      this.guests.push(g);
      if (!old) this.onGuest(g.name, true, g.key, typeof m.uid === "string" ? m.uid : "");
    }
    // 여러 통로로 함께 들려도 처음 이어진 것만 쓴다
    if (g.wire !== wire) return;
    g.quiet = 0;
    if (m.era === this.era && typeof m.ack === "number" && m.ack > g.ack && m.ack <= this.n) g.ack = m.ack;
    const w = this.session.world;
    if (m.in && typeof m.in === "object") w.setInput(g.id, m.in as Parameters<typeof w.setInput>[1]);
    for (const p of Array.isArray(m.acts) ? m.acts.slice(0, 64) : []) {
      const [i, raw] = Array.isArray(p) ? (p as [unknown, unknown]) : [];
      if (typeof i !== "number" || i <= g.done) continue;
      g.done = i;
      const a = tidyAction(raw);
      if (a) w.act(g.id, a);
    }
  }

  private leave(g: Guest, hush = false): void {
    const i = this.guests.indexOf(g);
    if (i < 0) return;
    this.guests.splice(i, 1);
    unseat(this.session.world, g.key, g.id, this.session.playerId);
    if (!hush) this.onGuest(g.name, false, g.key, "");
  }
  private dismiss(g: Guest, no: No): void {
    this.say(g.wire, g.from, no);
    this.leave(g);
  }

  /** 월드가 한 틱 나아갔다. */
  push(s: Snapshot): void {
    this.n++;
    if (!this.guests.length) return void (this.flats.size && (this.flats.clear(), (this.log = [])));
    for (const ev of s.events) if (ev.kind === "control") for (const g of this.guests) if (g.id === ev.by) g.id = ev.to;
    if (s.events.length) this.log.push([this.n, s.events]);
    this.flats.set(this.n, flatten(s));
    this.flats.delete(this.n - KEEP);
    while (this.log.length && this.log[0][0] < this.n - KEEP * 2) this.log.shift();
    for (const g of [...this.guests]) {
      if (++g.quiet === HUSH) this.session.world.setInput(g.id, { mx: 0, mz: 0, run: false });
      if (g.quiet > GONE) this.dismiss(g, "closed");
      else if (this.n >= g.next) this.tell(g);
    }
  }

  /** 그 번호 뒤로 달라진 것. 여럿이 같은 데까지 받았으면 한 번만 셈한다. */
  private since(ack: number): string {
    if (this.told.n !== this.n) this.told = { n: this.n, by: new Map() };
    const was = this.told.by.get(ack) ?? diff(this.flats.get(this.n)!, this.flats.get(ack) ?? null);
    this.told.by.set(ack, was);
    return was;
  }

  private tell(g: Guest): void {
    const base = this.flats.get(g.ack) ?? null, heard = Math.max(g.ack, g.since);
    // 모두 담은 글은 크다. 받았다는 대답이 올 때까지 잇달아 보내지 않는다
    g.next = this.n + (base ? Math.max(1, Math.round(TICK_HZ / g.wire.rate)) : TICK_HZ / 2);
    const news = this.log.filter(([n]) => n > heard);
    g.wire.send(`{"v":${VERSION},"to":"${g.from}","era":${this.era},"map":"${this.session.map.id}","n":${this.n},"b":${base ? g.ack : 0},"you":${g.id},"done":${g.done},"ev":${lean(news, 3)},"s":${this.since(base ? g.ack : 0)}}`, g.from);
  }

  /** 방을 닫는다. 손님의 캐릭터는 거두어 둔다. */
  close(): void {
    if (this.closed) return;
    for (const g of [...this.guests]) this.dismiss(g, "closed");
    this.closed = true;
    const wires = this.wires;
    this.wires = [];
    setTimeout(() => wires.forEach((w) => w.close()), 400);
  }
}
