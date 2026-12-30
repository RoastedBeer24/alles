// 길에서의 말: 걷는 동안 동료들이 서로 주고받거나 혼자 툭 던지는 말 (글은 src/story/chatter.ts).
//
// 걸은 시간만 센다. 살금살금 걷거나, 적이 가깝거나, 누가 이야기하는 중이면 입을 다물고, 말하다가도 그런 일이 생기면 그친다.
// 되풀이되는 한마디(ASIDES)는 정한 뒤 조금 있다가 말한다. 그 사이에 화면 쪽의 AI가 같은 뜻을 다른 말로 바꿔 넣을 수 있다 (put).
// 규칙은 AI가 있는지 모른다. 제때 오지 않으면 적힌 말이 나올 뿐이다.

import { type Aside, ASIDES, type Chat, CHATS } from "../story/chatter";
import { deedOf, VALUES, weigh } from "../story/deeds";
import { REMARKS } from "../story/quips";
import type { Pal } from "../story/types";
import { CHAT } from "./rules";
import type { Ent, World } from "./world";

/** 곧 말할 한마디. */
export interface Cue {
  no: number;
  who: Pal;
  why: Aside;
  text: string;
  /** 곁에 있는 다른 동료들. */
  band: Pal[];
}

export class Chats {
  /** 사람마다 마지막 말 뒤로 걸은 틱. */
  private walked = new Map<number, number>();
  private queue: { by: number; text: string; at: number; cue?: Cue }[] = [];
  private lead = 0;
  private no = 0;
  private busy = 0;

  constructor(private world: World) {}

  /** AI가 바꿔 말해도 되는, 아직 하지 않은 한마디. */
  get cue(): Cue | null {
    return this.queue[0]?.cue ?? null;
  }
  /** 그 한마디를 바꾼다. 이미 말했거나 없던 일이 되었으면 false. */
  put(no: number, text: string): boolean {
    const q = this.queue[0];
    if (q?.cue?.no !== no || !text || text.length > CHAT.long) return false;
    q.text = text;
    return true;
  }

  private band(p: Ent): Ent[] {
    return this.world.party.all().filter((e) => e.bot?.leader === p.id && e.who && Object.hasOwn(ASIDES, e.who) && e.hp > 0 && !e.lifted && !e.talk && Math.hypot(e.x - p.x, e.z - p.z) < CHAT.near);
  }
  /** 소리 내어 떠들어도 되는 때인가. */
  private easy(p: Ent): boolean {
    const w = this.world;
    if (w.map.camp || p.hp <= 0 || p.mode === "combat" || p.sneak || p.talk || p.climb || p.lifted || w.camp.busy) return false;
    if (w.party.all().some((q) => (q.talk || q.mode === "combat") && Math.hypot(q.x - p.x, q.z - p.z) < CHAT.foe)) return false;
    return !w.fight.groups.some((g) => !w.fight.truce(g) && g.foes.some((e) => e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < CHAT.foe));
  }

  /** 되풀이되는 순간의 한마디를 하나 정한다. */
  aside(p: Ent, why: Aside): void {
    const w = this.world, band = this.band(p);
    if (this.queue.length || !band.length || w.map.camp) return;
    // 주사위를 쓰지 않는다. 떠드는 일이 다음 판정의 눈을 바꾸면 안 된다
    const e = band[Math.floor(w.tick / 11) % band.length], who = e.who as Pal, lines = ASIDES[who][why];
    const text = lines[Math.floor(w.tick / 17) % lines.length];
    this.lead = p.id;
    this.walked.set(p.id, 0);
    this.queue = [{ by: e.id, text, at: w.tick + CHAT.wait, cue: { no: ++this.no, who, why, text, band: band.filter((q) => q !== e).map((q) => q.who as Pal) } }];
  }

  /** 우리가 한 일을 본 동료가, 이야기가 끝나고 조금 걸은 뒤에 한마디 한다. 한 번 한 말은 다시 하지 않는다. */
  remark(p: Ent, who: Pal, id: string): void {
    const done = this.world.party.done, v = VALUES[who], good = weigh(who, id) > 0;
    // 그 일의 까닭 가운데 이 사람이 마음에 두는 것
    const t = (deedOf(id)?.traits ?? []).find((q) => (good ? v.likes : v.hates).includes(q)) ?? (deedOf(id)?.traits ?? []).find((q) => q === "filch" || q === "fleece" || q === "spare" || q === "reap" || q === "prowl"), k = (REMARKS[who][t!] ?? []).findIndex((_, i) => !done.has(`rmk:${who}.${t}.${i}`));
    if (t && k >= 0 && !this.after.some((q) => q.who === who || q.id === id)) this.after.push({ p: p.id, who, id, text: REMARKS[who][t]![k], key: `rmk:${who}.${t}.${k}`, from: this.world.tick });
  }
  private after: { p: number; who: Pal; id: string; text: string; key: string; from: number }[] = [];
  /** 미뤄 둔 한마디를 할 때가 되었는가. */
  private recall(): boolean {
    const w = this.world, q = this.after[0], p = q && w.ents.get(q.p), e = p && this.band(p).find((b) => b.who === q.who);
    if (!q) return false;
    // 너무 지난 일은 새삼 꺼내지 않는다
    if (!p || w.tick - q.from > CHAT.stale) return this.after.shift(), false;
    if (!e || w.tick - q.from < CHAT.wait || !this.easy(p)) return false;
    this.after.shift();
    w.party.done.add(q.key);
    this.lead = p.id;
    this.walked.set(p.id, 0);
    this.queue = [{ by: e.id, text: q.text, at: w.tick }];
    return true;
  }

  /** 지금 나눌 수 있는, 아직 하지 않은 잡담. 이 땅의 이야기가 먼저다. */
  private pick(p: Ent, band: Ent[]): Chat | null {
    const w = this.world, here = w.map.site ?? w.map.id;
    const able = CHATS.filter((c) => (!c.at || c.at === here) && !w.party.done.has(`chat:${c.id}`) && c.lines.every(([who]) => band.some((e) => e.who === who)) && w.talks.meets(p, c.if));
    const near = able.filter((c) => c.at), list = near.length ? near : able;
    return list.length ? list[Math.floor(w.tick / 13) % list.length] : null;
  }

  private begin(p: Ent, c: Chat, band: Ent[]): void {
    let at = this.world.tick;
    this.world.party.done.add(`chat:${c.id}`);
    this.lead = p.id;
    this.queue = c.lines.map(([who, text]) => {
      const q = { by: band.find((e) => e.who === who)!.id, text, at };
      at += CHAT.gap + text.length * CHAT.letter;
      return q;
    });
  }

  step(): void {
    const w = this.world;
    if (this.queue.length) {
      const p = w.ents.get(this.lead), q = this.queue[0], e = w.ents.get(q.by);
      // 한마디는 싸움이 막 끝난 때 정해지기도 한다. 그래서 말할 때가 되어서야 형편을 본다
      if ((q.cue ? w.tick >= q.at : w.tick % 5 === 0) && (!p || !e || e.hp <= 0 || !e.bot || !this.easy(p))) return void (this.queue = []);
      if (w.tick < q.at || !e) return;
      this.queue.shift();
      this.busy = w.tick + CHAT.gap + q.text.length * CHAT.letter;
      w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: q.text });
      return;
    }
    if (w.tick % CHAT.every || w.map.camp || w.tick < this.busy || this.recall()) return;
    for (const p of w.party.all()) {
      if (p.bot || p.speed < 0.8) continue;
      const n = (this.walked.get(p.id) ?? 0) + CHAT.every;
      this.walked.set(p.id, n);
      if (n < CHAT.first || w.tick < this.busy || !this.easy(p)) continue;
      const band = this.band(p);
      if (!band.length) continue;
      const c = this.pick(p, band);
      // 이 땅에 들어서서 처음 하는 말은 일찍, 나머지는 뜸하게
      if (c && (n >= CHAT.pause || (c.at && !this.met(c.at)))) return this.walked.set(p.id, 0), this.begin(p, c, band);
      if (!c && n >= CHAT.pause * 2) return this.aside(p, "road");
    }
  }
  /** 이 땅의 이야기를 하나라도 했는가. */
  private met(at: string): boolean {
    return CHATS.some((c) => c.at === at && this.world.party.done.has(`chat:${c.id}`));
  }
}
