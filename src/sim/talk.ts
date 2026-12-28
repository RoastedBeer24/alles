// 대화: 대본(src/story)을 읽어 한 마디씩 나아가고, 선택지의 판정을 굴린다. 대화하는 동안에도 세상은 흐른다.

import { SCENES, type SceneId } from "../story/ambush";
import { PEOPLE } from "../story/cast";
import type { Beat, Cond, Effect, Npc, Opt } from "../story/types";
import type { SkillName } from "./hero";
import { skillBonus } from "./items";
import { newBot } from "./party";
import { TALK } from "./rules";
import type { TalkState } from "./types";
import { turnTo, yawOf, type Ent, type World } from "./world";

export interface Talk {
  /** 말하는 상대의 id. 혼자만의 장면이면 0. */
  to: number;
  scene: SceneId;
  beat: string;
  lines: Beat["lines"];
  at: number;
  /** 지금 고를 수 있는 것: [대본에서의 번호, 선택지]. */
  opts: [number, Opt][];
  /** 이 마디의 결과를 아직 치르지 않았다. */
  due: boolean;
  roll: { opt: Opt; skill: SkillName; dice: number[]; die: number; bonus: number; dc: number; ok: boolean; tick: number; again: boolean } | null;
}

export class Talks {
  constructor(private world: World) {}

  private meets(p: Ent, c?: Cond): boolean {
    if (!c) return true;
    const h = p.hero!, party = this.world.party, f = party.flags;
    return (!c.flag || f.has(c.flag)) && (!c.not || !f.has(c.not)) && (!c.cls || c.cls.includes(h.cls)) && (!c.race || c.race.includes(h.race)) && (!c.back || c.back.includes(h.back)) && (!c.role || c.role.includes(h.role))
      && (!c.with || !!this.beside(p, c.with)) && (!c.potion || p.potions > 0);
  }

  /** 곁에 서 있는 일행 who. */
  private beside(p: Ent, who: Npc): Ent | null {
    return this.world.party.all().find((e) => e.who === who && e !== p && e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < TALK.near) ?? null;
  }

  /** 말을 건다. */
  open(p: Ent, scene: SceneId, to: Ent | null): void {
    if (p.talk || p.hp <= 0 || !p.hero) return;
    const start = SCENES[scene].start.find((s) => this.meets(p, s.if));
    if (!start) return;
    // 상대 하나와는 한 사람만 이야기한다
    if (to && [...this.world.ents.values()].some((e) => e.talk?.to === to.id)) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "busy" });
    this.world.fight.rouse(p);
    p.swing = p.task = null;
    p.input = { mx: 0, mz: 0, run: false };
    if (to) p.yaw = yawOf(to.x - p.x, to.z - p.z);
    p.talk = { to: to?.id ?? 0, scene, beat: "", lines: [], at: 0, opts: [], due: false, roll: null };
    this.world.events.push({ kind: "talk", tick: this.world.tick, by: p.id, on: true });
    this.enter(p, start.to);
  }

  close(p: Ent): void {
    const t = p.talk;
    if (!t) return;
    this.pay(p);
    // 결과가 대화를 이미 끝냈을 수 있다
    if (!p.talk) return;
    p.talk = null;
    this.world.events.push({ kind: "talk", tick: this.world.tick, by: p.id, on: false });
  }

  /** 싸움이 끼어들었다. 남은 결과는 버린다. */
  cut(p: Ent): void {
    if (!p.talk) return;
    p.talk = null;
    this.world.events.push({ kind: "talk", tick: this.world.tick, by: p.id, on: false });
  }

  private enter(p: Ent, id: string): void {
    const t = p.talk!, b: Beat = (SCENES[t.scene].beats as Record<string, Beat>)[id];
    t.beat = id;
    t.at = 0;
    t.roll = null;
    t.due = !!b.do;
    t.lines = b.lines.filter((l) => this.meets(p, l.if));
    t.opts = (b.opts ?? []).map((o, i): [number, Opt] => [i, o]).filter(([i, o]) => this.meets(p, o.if) && !this.world.party.done.has(`${t.scene}.${id}.${i}`));
    this.shown(p);
  }

  /** 고를 것이 있는 마디는 마지막 줄이 보일 때 결과를 치른다. */
  private shown(p: Ent): void {
    const t = p.talk!;
    if (t.opts.length && t.at >= t.lines.length - 1) this.pay(p);
  }

  private pay(p: Ent): void {
    const t = p.talk!;
    if (!t.due) return;
    t.due = false;
    this.run(p, (SCENES[t.scene].beats as Record<string, Beat>)[t.beat].do ?? []);
  }

  private go(p: Ent, to?: string): void {
    if (!p.talk) return;
    if (to) this.enter(p, to);
    else this.close(p);
  }

  /** n이 음수면 다음으로 넘기고, 아니면 그 번호를 고른다. */
  say(p: Ent, n: number): void {
    const t = p.talk;
    if (!t) return;
    const beat = (SCENES[t.scene].beats as Record<string, Beat>)[t.beat], party = this.world.party;
    if (t.roll) {
      const r = t.roll;
      if (this.world.tick - r.tick < TALK.roll) return;
      if (n === 0 && this.lucky(p)) {
        party.luck = false;
        r.again = true;
        return this.toss(p, r.opt);
      }
      if (n < 0) this.go(p, r.ok ? r.opt.check!.ok : r.opt.check!.no);
      return;
    }
    if (t.at < t.lines.length - 1) {
      if (n >= 0) return;
      t.at++;
      return this.shown(p);
    }
    if (!t.opts.length) {
      if (n >= 0) return;
      this.pay(p);
      return this.go(p, beat.to);
    }
    const o = t.opts[n];
    if (!o) return;
    if (o[1].once || o[1].check) party.done.add(`${t.scene}.${t.beat}.${o[0]}`);
    if (o[1].do) this.run(p, o[1].do);
    if (!p.talk) return;
    if (o[1].check) this.toss(p, o[1]);
    else this.go(p, o[1].to);
  }

  private lucky(p: Ent): boolean {
    const r = p.talk?.roll;
    return !!r && !r.ok && !r.again && this.world.party.luck && (p.who === "vistra" || !!this.beside(p, "vistra"));
  }

  private toss(p: Ent, opt: Opt): void {
    const c = opt.check!, f = this.world.fight, again = !!p.talk!.roll?.again;
    const dice = this.meets(p, c.adv) && c.adv ? [f.d20(p), f.d20(p)] : [f.d20(p)], die = Math.max(...dice), bonus = skillBonus(p.hero!, c.skill);
    p.talk!.roll = { opt, skill: c.skill, dice, die, bonus, dc: c.dc, ok: die === 20 || (die !== 1 && die + bonus >= c.dc), tick: this.world.tick, again };
    this.world.events.push({ kind: "check", tick: this.world.tick, by: p.id, die, ok: p.talk!.roll.ok });
  }

  private run(p: Ent, list: Effect[]): void {
    const w = this.world, party = w.party, to = w.ents.get(p.talk?.to ?? 0);
    const spoil = (o: { gold?: number; potions?: number }) => w.events.push({ kind: "loot", tick: w.tick, by: p.id, gold: o.gold ?? 0, potions: o.potions ?? 0, flasks: 0, items: [], spare: [], x: p.x, y: p.y, z: p.z });
    for (const e of list) {
      if ("flag" in e) party.flags.add(e.flag);
      else if ("clear" in e) party.flags.delete(e.clear);
      else if ("xp" in e) for (const q of party.all()) w.fight.gain(q, e.xp);
      else if ("potion" in e) (p.potions = Math.max(0, p.potions + e.potion)), e.potion > 0 && spoil({ potions: e.potion });
      else if ("gold" in e) (p.gold += e.gold), spoil({ gold: e.gold });
      else if ("unveil" in e) w.fight.unveil();
      else if (!to) continue;
      else if ("heal" in e) {
        w.events.push({ kind: "heal", tick: w.tick, by: to.id, dmg: to.maxHp - to.hp, x: to.x, y: to.y, z: to.z });
        to.hp = to.maxHp;
      } else if ("join" in e) this.join(p, to);
      else if ("leave" in e) to.away = 1;
      else if ("turn" in e) {
        this.cut(p);
        w.fight.turn(to, p);
        return;
      }
    }
  }

  /** 일행이 된다. 레벨은 이끄는 사람을 따라잡는다. */
  join(p: Ent, e: Ent): void {
    const w = this.world, lead = w.party.lead(p);
    if (!e.npc || !e.hero) return;
    const hurt = e.hp < e.maxHp;
    e.npc = null;
    e.resting = 0;
    e.bot = newBot(lead.id);
    e.potions = 1;
    e.flasks = 0;
    w.party.share(e);
    w.fight.gain(e, Math.max(0, lead.xp - e.xp), true);
    if (hurt) e.hp = Math.ceil(e.maxHp * 0.6);
    w.events.push({ kind: "join", tick: w.tick, by: p.id, to: e.id });
  }

  /** 한 틱: 상대는 말하는 사람을 보고, 멀어지거나 싸움이 나면 대화가 끝난다. */
  step(): void {
    const w = this.world;
    for (const e of w.ents.values()) {
      const t = e.talk;
      if (t) {
        const to = w.ents.get(t.to);
        if (e.hp <= 0 || e.mode === "combat" || (t.to && (!to || to.hp <= 0 || to.mode === "combat"))) {
          this.cut(e);
          w.events.push({ kind: "cutoff", tick: w.tick, by: e.id });
          continue;
        }
        if (to && !to.mind) to.yaw = turnTo(to.yaw, yawOf(e.x - to.x, e.z - to.z), 0.16);
      }
      if (e.npc && e.away) this.wander(e);
      else if (e.npc && !e.resting) {
        // 가까이 온 사람을 돌아본다
        const p = w.party.all().find((q) => q.hp > 0 && !q.bot && Math.hypot(q.x - e.x, q.z - e.z) < 3.2);
        if (p && w.tick % 2 === 0) e.yaw = turnTo(e.yaw, yawOf(p.x - e.x, p.z - e.z), 0.12);
      }
    }
  }

  /** 자리를 떠난다. 멀어지면 사라진다. */
  private wander(e: Ent): void {
    const w = this.world, exit = w.map.exit ?? { x: 1, z: e.z }, d = w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, exit.x, exit.z, w.floor(exit.x, exit.z));
    e.away++;
    e.stunned = false;
    e.input = d ? { mx: d[0], mz: d[1], run: false } : { mx: 0, mz: 0, run: false };
    if (e.away > 420 || w.party.all().every((p) => Math.hypot(p.x - e.x, p.z - e.z) > 11)) w.ents.delete(e.id);
  }

  state(p: Ent): TalkState | null {
    const t = p.talk;
    if (!t) return null;
    const last = t.at >= t.lines.length - 1, r = t.roll;
    return {
      who: t.scene === "wake" ? null : t.scene, to: t.to, beat: t.beat, last,
      line: t.lines[t.at] ? { by: t.lines[t.at].by, name: t.lines[t.at].by === "n" ? "" : PEOPLE[t.lines[t.at].by as Npc].name, text: t.lines[t.at].text, mood: t.lines[t.at].mood ?? "calm" } : null,
      opts: last && !r ? t.opts.map(([, o]) => ({ text: o.text, tag: o.tag ?? "", skill: o.check?.skill ?? null, dc: o.check?.dc ?? 0, bonus: o.check ? skillBonus(p.hero!, o.check.skill) : 0, adv: !!o.check?.adv && this.meets(p, o.check.adv) })) : [],
      roll: r && { skill: r.skill, dice: r.dice, die: r.die, bonus: r.bonus, dc: r.dc, ok: r.ok, since: r.tick, luck: this.lucky(p) },
    };
  }
}
