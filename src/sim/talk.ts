// 대화: 대본(src/story)을 읽어 한 마디씩 나아가고, 선택지의 판정을 굴린다. 대화하는 동안에도 세상은 흐른다.

import { countOf, FOODS, meatOf, mix, type Pantry, rollFood, take } from "./food";
import { SCENES, type SceneId } from "../story";
import { PEOPLE } from "../story/cast";
import { quipOf } from "../story/quips";
import { FINDS, WAKES } from "../story/night";
import { CRIES } from "../story/theft";
import { PALS } from "../story/deeds";
import type { Beat, Cond, Effect, Line, Npc, Opt, Pal, Quip, Scene } from "../story/types";
import type { SkillName } from "./hero";
import { type ItemId, floorOf, skillBonus } from "./items";
import { stamp } from "./log";
import { newBot } from "./party";
import { CAMP, HEED, SNEAK, TALK } from "./rules";
import type { TalkOpt, TalkState } from "./types";
import { turnTo, yawOf, type Ent, type World } from "./world";

/** 판정을 지켜본 동료의 반응. mark는 지난 대화에 적는 이름이다. */
export interface Seen { by: Npc; mark: string; quip: Quip }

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
  /** 이번 대화에서 이미 적은 자리. 되돌아온 물음을 지난 대화에 거듭 적지 않는다. */
  told: Set<string>;
  /** 상대가 먼저 꺼낸 소문이나 기색. 첫 마디의 앞에 붙는다. */
  hail: { line: Line; mark: string } | null;
  /** 이야기하고 있는 소문 (src/story/gossip.ts의 장면). 끝나면 하려던 이야기로 이어진다. */
  matter?: string;
  roll: { no: number; opt: Opt; react: Seen | null; skill: SkillName; dice: number[]; die: number; bonus: number; dc: number; ok: boolean; tick: number; again: boolean } | null;
}

/** 첫 지역 밖의 지역에 발을 들인 깃발. */
const AFAR = ["phandalin_in", "castle_in", "forest_in", "manor_in", "tor_in", "mine_in"];

const beatOf = (scene: SceneId, id: string): Beat => (SCENES[scene].beats as Record<string, Beat>)[id];
const turns = (list?: Effect[]): boolean => !!list?.some((e) => "turn" in e || ("theft" in e && (e.theft === "fight" || e.theft === "row")) || ("night" in e && (e.night === "fight" || e.night === "row")) || ("parley" in e && e.parley === "fight"));
/** 이 마디로 들어서면 끝내 어떻게 되는가: 싸움이 나거나, 고를 것 없이 끝나거나, 이어진다. */
function fate(scene: SceneId, to?: string): "fight" | "end" | "on" {
  for (let i = 0; to && i < 20; i++) {
    const b = beatOf(scene, to);
    if (turns(b.do)) return "fight";
    if (b.opts) return "on";
    to = b.to;
  }
  return to ? "on" : "end";
}
/** 거듭 벌어지는 장면. 무엇을 골랐는지 기억하지 않는다. */
const PASSING = new Set<SceneId>(["word", "caught", "captive", "parley", "doorstep", "nightcall", "intruder"]);
/** 고르면 벌어질 일. */
export function outcome(scene: SceneId, o: Opt): Pick<TalkOpt, "ends" | "fight"> {
  if (turns(o.do)) return { ends: true, fight: "sure" };
  // 소문 이야기는 끝나도 본래의 이야기로 이어진다
  if (scene === "word") return { ends: false, fight: "" };
  const c = o.check, [ok, no] = c ? [fate(scene, c.ok), fate(scene, c.no)] : [fate(scene, o.to), fate(scene, o.to)];
  return { ends: ok !== "on" && no !== "on", fight: ok === "fight" && no === "fight" ? "sure" : no === "fight" ? "fail" : "" };
}

export class Talks {
  constructor(private world: World) {}

  /** 깃발 가운데 "camp"는 야영지에 있다는 뜻이고, "late"는 첫 지역을 떠나 본 적이 있다는 뜻이다 (며칠은 지났다). */
  meets(p: Ent, c?: Cond): boolean {
    if (!c) return true;
    const h = p.hero!, party = this.world.party, f = new Set(party.flags);
    if (this.world.map.camp) f.add("camp");
    if (AFAR.some((q) => f.has(q))) f.add("late");
    const b = this.world.bonds, seat = b.seatOf(p);
    if (c.bond && (b.stage(c.bond[0], seat) < c.bond[1] || b.stage(c.bond[0], seat) > (c.bond[2] ?? 4))) return false;
    if (c.love && (b.heart(c.love[0], seat) < c.love[1] || b.heart(c.love[0], seat) > (c.love[2] ?? 3))) return false;
    if (c.single && b.hearts.has(c.single) && b.hearts.get(c.single)!.step > 0 && b.hearts.get(c.single)!.seat !== seat) return false;
    if ((c.torn && !b.torn(c.torn, seat)) || (c.free && b.torn(c.free, seat)) || (c.owes && !b.owes(c.owes, seat)) || (c.tame !== undefined && b.tame.has(seat) !== c.tame)) return false;
    if ((c.dear || c.cross || c.faced) && !this.nightly(p, c)) return false;
    if ((c.theirs && !this.world.theft.theirs(p)) || (c.fee && !(this.world.theft.fee(p) > 0 && p.gold >= this.world.theft.fee(p)))) return false;
    if ((c.bound ?? c.brute ?? c.quizzed ?? c.news ?? c.losing ?? c.toll) !== undefined && !this.world.mercy.meets(p, c)) return false;
    if ((c.guise && !this.world.guise.worn(p, this.world.ents.get(p.talk?.to ?? 0) ?? null, c.guise)) || (c.charmed && !this.world.knack.charmed(this.world.ents.get(p.talk?.to ?? 0), p))) return false;
    if (c.veiled && !b.veiled(p.talk?.matter ?? "")) return false;
    if (c.seen && !party.all().some((e) => e.who && e !== p && b.backs(e.who, p.talk?.matter ?? "", seat) && !!this.beside(p, e.who))) return false;
    if (c.buzz && !(c.buzz === "bad" ? b.smeared : b.abuzz)) return false;
    return [c.flag ?? []].flat().every((q) => f.has(q)) && ![c.not ?? []].flat().some((q) => f.has(q)) && (!c.cls || c.cls.includes(h.cls)) && (!c.race || c.race.includes(h.race)) && (!c.back || c.back.includes(h.back)) && (!c.role || c.role.includes(h.role))
      && (!c.at || c.at === this.world.map.id) && (!c.under || p.level < c.under) && (!c.with || !!this.beside(p, c.with)) && (!c.potion || p.potions > 0) && p.gold >= (c.gold ?? 0) && countOf(p.food) >= (c.food ?? 0) && meatOf(p.food) >= (c.meat ?? 0) && (!c.here || [...this.world.ents.values()].some((e) => e.who === c.here && e.hp > 0 && !e.mind)) && (!c.none || ![...this.world.ents.values()].some((e) => e.who === c.none && e.hp > 0)) && (c.room === undefined || c.room === party.all().length < CAMP.crew);
  }

  private nightly(p: Ent, c: Cond): boolean {
    const to = this.world.ents.get(p.talk?.to ?? this.facing), n = this.world.night, b = this.world.bonds;
    return !!to?.npc && (!c.dear || b.stage(to.npc, b.seatOf(p)) >= 3) && (!c.cross || n.isCross(to)) && (!c.faced || n.isFaced(to));
  }
  /** 막 말을 걸려는 상대. 장면의 첫 마디를 고를 때 쓴다. */
  private facing = 0;

  /** 곁에 서 있는 일행 who. */
  private beside(p: Ent, who: Npc): Ent | null {
    return this.world.party.all().find((e) => e.who === who && e !== p && e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < TALK.near) ?? null;
  }

  /** 이 사람에게 건넬 말이 있다. 장면의 이름은 사람의 이름과 같다. */
  speaks(e: Ent): boolean {
    return !!e.who && Object.hasOwn(SCENES, e.who);
  }
  /** 이 장면에 지금 들어갈 마디가 있다. */
  opens(p: Ent, scene: SceneId): boolean {
    return (SCENES[scene].start as { if?: Cond }[]).some((s) => this.meets(p, s.if));
  }
  greet(p: Ent, to: Ent): void {
    if (this.speaks(to)) this.open(p, to.who as SceneId, to);
  }

  /** 말을 건다. */
  open(p: Ent, scene: SceneId, to: Ent | null): void {
    if (p.talk || p.hp <= 0 || !p.hero) return;
    this.facing = to?.id ?? 0;
    const start = SCENES[scene].start.find((s) => this.meets(p, s.if));
    if (!start) return;
    // 상대 하나, 물건 하나와는 한 사람만 이야기한다
    if ([...this.world.ents.values()].some((e) => e.talk && (to ? e.talk.to === to.id : e.talk.scene === scene))) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "busy" });
    this.world.fight.rouse(p);
    this.world.guise.met(p, to);
    p.swing = p.task = null;
    p.input = { mx: 0, mz: 0, run: false };
    if (to) p.yaw = yawOf(to.x - p.x, to.z - p.z);
    const first = scene === "caught" ? (["$", CRIES] as const) : scene === "nightcall" ? (["~", WAKES] as const) : scene === "intruder" ? (["#", FINDS] as const) : null, cry = to?.who && first?.[1][to.who];
    const hail: Talk["hail"] & { matter?: string } | null = cry ? { line: { by: to!.who!, text: cry, mood: "surprise" }, mark: `${first![0]}${to!.who}` } : to && to.who === scene ? this.world.bonds.greet(p, to.who) : null;
    p.talk = { to: to?.id ?? 0, scene, beat: "", lines: [], at: 0, opts: [], due: false, told: new Set(), hail, roll: null };
    this.world.events.push({ kind: "talk", tick: this.world.tick, by: p.id, on: true });
    // 나쁜 말을 들은 사람과는 그 이야기부터 한다
    if (hail?.matter) (p.talk.matter = hail.matter), (p.talk.scene = "word");
    this.enter(p, hail?.matter ? SCENES.word.start.find((s) => this.meets(p, (s as { if?: Cond }).if))!.to : start.to);
  }

  /** 소문 이야기가 끝났다. 하려던 이야기로 이어진다. */
  private resume(p: Ent): void {
    const t = p.talk!, scene = this.world.ents.get(t.to)?.who as SceneId | undefined, start = scene && (SCENES[scene].start as Scene["start"]).find((s) => this.meets(p, s.if));
    if (!start) return this.close(p);
    t.scene = scene;
    t.matter = undefined;
    t.hail = null;
    this.enter(p, start.to);
  }

  /** 지난 대화에 적는다. */
  private note(p: Ent, mark: string): void {
    const t = p.talk!, say = "^$~#".includes(mark[0]) ? mark : stamp(t.scene, t.beat, mark);
    if (t.told.has(say)) return;
    t.told.add(say);
    this.world.party.note(say, p.hero!.name, this.world.bonds.seatOf(p));
  }
  /** 지금 보이는 줄을 적는다. */
  private heard(p: Ent): void {
    const t = p.talk!, l = t.lines[t.at];
    if (l && l === t.hail?.line) this.note(p, t.hail.mark);
    else if (l) this.note(p, `.${beatOf(t.scene, t.beat).lines.indexOf(l)}`);
  }

  /** 자리를 뜬다. 이미 정해진 일은 없던 일이 되지 않는다: 굴린 판정의 결과와, 고를 것 없이 이어지는 뒷이야기를 마저 치른다. */
  close(p: Ent): void {
    const r = p.talk?.roll;
    if (r) p = this.enter(p, r.ok ? r.opt.check!.ok : r.opt.check!.no);
    for (let i = 0; i < 12 && p.talk; i++) {
      p = this.pay(p);
      // 결과가 대화를 이미 끝냈을 수 있다
      if (!p.talk) return;
      const to = p.talk.opts.length ? undefined : beatOf(p.talk.scene, p.talk.beat).to;
      if (!to) break;
      p = this.enter(p, to);
    }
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

  /** 마디로 들어선다. again이면 이미 물어본 것이라 결과를 다시 치르지 않는다. 이야기를 잇는 사람을 돌려준다 (조종하던 동료가 떠나면 본 캐릭터로 바뀐다). */
  private enter(p: Ent, id: string, again = false): Ent {
    const t = p.talk!, b = beatOf(t.scene, id);
    t.beat = id;
    t.at = 0;
    t.roll = null;
    t.due = !!b.do && !again;
    t.lines = [...(t.hail && !t.told.size ? [t.hail.line] : []), ...b.lines.filter((l) => this.meets(p, l.if))];
    t.opts = (b.opts ?? []).map((o, i): [number, Opt] => [i, o]).filter(([i, o]) => this.meets(p, o.if) && !(o.check && this.asked(t, i)));
    // 끼워 넣은 것은 헤어지고 나서는 선택지의 앞에 보인다
    const up = t.opts.filter(([, o]) => o.up);
    if (up.length) (t.opts = t.opts.filter(([, o]) => !o.up)), t.opts.splice(Math.max(0, t.opts.findIndex(([, o]) => o.to === "dismiss")), 0, ...up);
    this.heard(p);
    return this.shown(p);
  }

  private asked(t: Talk, i: number): boolean {
    return !PASSING.has(t.scene) && this.world.party.done.has(`${t.scene}.${t.beat}.${i}`);
  }

  /** 고를 것이 있는 마디는 마지막 줄이 보일 때 결과를 치른다. */
  private shown(p: Ent): Ent {
    const t = p.talk!;
    return t.opts.length && t.at >= t.lines.length - 1 ? this.pay(p) : p;
  }

  private pay(p: Ent): Ent {
    const t = p.talk!;
    if (!t.due) return p;
    t.due = false;
    return this.run(p, this.fresh(`${t.scene}.${t.beat}!`, beatOf(t.scene, t.beat).do ?? []));
  }

  /** 같은 자리에서 경험치와 선물은 한 번만 받는다. 값을 치르고 받는 것은 거래라서 몇 번이든 된다. */
  private fresh(key: string, list: Effect[]): Effect[] {
    const gift = (e: Effect) => ("gold" in e && e.gold > 0) || ("potion" in e && e.potion > 0) || ("food" in e && e.food > 0) || "item" in e;
    if (!list.some((e) => "xp" in e || gift(e))) return list;
    const done = this.world.party.done, trade = list.some((e) => ("gold" in e && e.gold < 0) || ("potion" in e && e.potion < 0) || ("food" in e && e.food < 0) || "meat" in e);
    if (!done.has(key)) return done.add(key), list;
    return list.filter((e) => !("xp" in e) && (trade || !gift(e)));
  }

  private go(p: Ent, to?: string, again = false): void {
    if (!p.talk) return;
    if (to) this.enter(p, to, again);
    else if (p.talk.scene === "word" || (p.talk.scene === "nightcall" && this.world.night.isUp(this.world.ents.get(p.talk.to)))) this.resume(p);
    else this.close(p);
  }

  /** n이 음수면 다음으로 넘기고, 아니면 그 번호를 고른다. */
  say(p: Ent, n: number, at?: string): void {
    const t = p.talk;
    // 답이 늦게 오는 손님이 잇달아 누르면, 보지도 못한 다음 물음에까지 대답한 셈이 된다
    if (!t || (at !== undefined && at !== this.spot(t))) return;
    const beat = beatOf(t.scene, t.beat), party = this.world.party;
    if (t.roll) {
      const r = t.roll;
      if (this.world.tick - r.tick < TALK.roll) return;
      if (n === 0 && this.lucky(p)) {
        party.luck = false;
        r.again = true;
        return this.toss(p, r.no, r.opt);
      }
      if (n >= 0) return;
      const sign = r.ok ? "+" : "-";
      this.note(p, `=${r.no}${sign}${Math.max(0, r.die + r.bonus)}`);
      if (r.react) this.note(p, `!${r.no}${sign}${r.react.mark}`);
      return this.go(p, r.ok ? r.opt.check!.ok : r.opt.check!.no);
    }
    if (t.at < t.lines.length - 1) {
      if (n >= 0) return;
      t.at++;
      this.heard(p);
      return void this.shown(p);
    }
    if (!t.opts.length) {
      if (n >= 0) return;
      return this.go(this.pay(p), beat.to);
    }
    const o = t.opts[n];
    if (!o) return;
    const again = !!o[1].once && this.asked(t, o[0]);
    // 옷을 믿고 한 이야기가 끝났으면 그 사람은 다시 따지지 않는다
    if (o[1].if?.guise) this.world.guise.assure(p, t.to);
    this.note(p, `>${o[0]}`);
    if ((o[1].once || o[1].check) && !PASSING.has(t.scene)) party.done.add(`${t.scene}.${t.beat}.${o[0]}`);
    if (o[1].do && !again) p = this.run(p, this.fresh(`${t.scene}.${t.beat}.${o[0]}!`, o[1].do));
    if (!p.talk) return;
    if (o[1].check) this.toss(p, o[0], o[1]);
    else this.go(p, o[1].to, again);
  }

  private lucky(p: Ent): boolean {
    const r = p.talk?.roll;
    return !!r && !r.ok && !r.again && this.world.party.luck && (p.who === "vistra" || !!this.beside(p, "vistra"));
  }

  /** 판정을 지켜본 동료의 반응. 여럿이면 나온 눈이 고른다. */
  private react(p: Ent, opt: Opt, ok: boolean, die: number): Seen | null {
    const t = p.talk!, all = opt.check!.react ?? {}, list = (Object.keys(all) as Npc[]).filter((who) => this.beside(p, who) && (!p.talk!.matter || this.world.bonds.backs(who, p.talk!.matter, this.world.bonds.seatOf(p))));
    if (list.length) {
      const by = list[die % list.length];
      return { by, mark: by, quip: all[by]![ok ? 0 : 1] };
    }
    // 이 장면에 써 둔 반응이 없으면, 곁에 있던 동료가 제 말투로 한마디 한다. 둘만의 이야기와 야영지에서는 끼어들지 않는다
    if (this.world.map.camp || (SCENES[t.scene] as Scene).own) return null;
    const near = PALS.filter((q) => q !== t.scene && this.world.ents.get(t.to)?.who !== q && q !== p.who && this.beside(p, q)), star = die === 20 || die === 1;
    // 방금 말한 사람은 한 번 쉬고, 가끔은 아무도 말하지 않는다
    const free = near.filter((q) => q !== this.spoke || near.length === 1);
    if (!free.length || (!star && die % 5 === 0)) return null;
    const by = free[(die + this.quips) % free.length], k = star ? "x" : String(this.quips % 2);
    this.quips++;
    this.spoke = by;
    return { by, mark: `${by}.${k}`, quip: quipOf(by, opt.check!.skill, ok, k)! };
  }

  /** 써 두지 않은 반응을 몇 번 했는가, 누가 마지막으로 했는가. */
  private quips = 0;
  private spoke: Pal | null = null;

  /** 상대가 나를 어떻게 여기는지가 난이도에 보태진다. */
  private sway(p: Ent, skill: SkillName): number {
    const who = this.world.ents.get(p.talk!.to)?.who ?? null;
    return this.world.bonds.sway(p, who, skill);
  }

  private toss(p: Ent, no: number, opt: Opt): void {
    const c = { ...opt.check!, dc: opt.check!.dc + this.sway(p, opt.check!.skill) }, f = this.world.fight, again = !!p.talk!.roll?.again;
    const dice = (c.adv && this.meets(p, c.adv)) || this.world.knack.charmed(this.world.ents.get(p.talk!.to), p) ? [f.d20(p), f.d20(p)] : [f.d20(p)], die = floorOf(p, c.skill, Math.max(...dice)), bonus = skillBonus(p.hero!, c.skill, p.level), ok = die === 20 || (die !== 1 && die + bonus >= c.dc);
    p.talk!.roll = { no, opt, react: this.react(p, opt, ok, die), skill: c.skill, dice, die, bonus, dc: c.dc, ok, tick: this.world.tick, again };
    this.world.events.push({ kind: "check", tick: this.world.tick, by: p.id, die, ok: p.talk!.roll.ok });
  }

  /** 대본에 적힌 결과를 치르고, 이야기를 잇는 사람을 돌려준다. */
  run(p: Ent, list: Effect[]): Ent {
    const w = this.world, party = w.party, to = w.ents.get(p.talk?.to ?? 0);
    const spoil = (o: { gold?: number; potions?: number; food?: Pantry; items?: ItemId[] }) => w.events.push({ kind: "loot", tick: w.tick, by: p.id, gold: o.gold ?? 0, potions: o.potions ?? 0, flasks: 0, food: o.food ?? {}, items: o.items ?? [], spare: [], x: p.x, y: p.y, z: p.z });
    // 떠날 사람을 누가 조종하고 있으면 먼저 손을 뗀다. 그대로 지우면 조종할 캐릭터가 없어진다
    const free = (q?: Ent | null) => { const me = q && party.handBack(q); if (q && q === p && me) p = me; };
    for (const e of list) {
      if ("flag" in e) w.bonds.hand(e.flag, p), party.flags.add(e.flag), w.works.cue(p.id);
      else if ("garb" in e) w.guise.take(p, e.garb, false), w.guise.wear(p, e.garb);
      else if ("atone" in e) w.bonds.atone(e.atone, p);
      else if ("love" in e) w.bonds.love(e.love, p, e.step, e.only);
      else if ("rumor" in e) w.bonds[e.rumor]();
      else if ("word" in e) to?.who && p.talk?.matter && w.bonds.answer(e.word, to.who, p.talk.matter, p);
      else if ("theft" in e) {
        const rough = e.theft === "fight" || e.theft === "run" || e.theft === "row";
        if (rough) this.cut(p);
        w.theft.settle(p, e.theft);
        if (rough) return p;
      }
      else if ("night" in e) {
        const rough = e.night === "fight" || e.night === "run" || e.night === "row", at = p.talk?.to ?? 0;
        // 문을 두드리거나 부순 뒤에는 바로 움직일 수 있어야 한다
        if (rough || !at) w.night.act(p, e.night), p.talk && this.cut(p);
        else w.night.act(p, e.night);
        if (rough || !at) return p;
      }
      else if ("mercy" in e) {
        const at = p.talk?.to ?? 0;
        if (e.mercy === "slay") this.cut(p);
        w.mercy.settle(p, at, e.mercy);
        if (e.mercy === "slay") return p;
      } else if ("parley" in e) {
        if (e.parley === "fight") this.cut(p);
        w.mercy.agree(p, e.parley);
        if (e.parley === "fight") return p;
      }
      else if ("clear" in e) party.flags.delete(e.clear);
      else if ("xp" in e) w.fight.award(e.xp);
      else if ("wear" in e) { for (const q of party.all()) if (q.hp > 0) q.hp = Math.max(1, q.hp - Math.round(q.maxHp * e.wear)); }
      else if ("starlit" in e) for (const q of party.all()) q.buffs.delete("rust"), w.fight.cast.put(q, q, "starlit", 54000);
      else if ("potion" in e) (p.potions = Math.max(0, p.potions + e.potion)), e.potion > 0 && spoil({ potions: e.potion });
      else if ("gold" in e) (p.gold = Math.max(0, p.gold + e.gold)), e.gold > 0 && spoil({ gold: e.gold });
      else if ("meat" in e) p.food = mix(p.food, take(p.food, -e.meat, (id) => FOODS[id].meat), -1);
      else if ("food" in e) {
        const got = e.food > 0 ? (e.what ? { [e.what]: e.food } : rollFood("shop", e.food, w.fight.dice)) : null;
        p.food = got ? mix(p.food, got) : mix(p.food, take(p.food, -e.food), -1);
        if (got) spoil({ food: got });
      }
      else if ("item" in e) party.purse.bag.includes(e.item) || (party.purse.bag.push(e.item), spoil({ items: [e.item] }));
      else if ("gone" in e) w.fight.dismiss(e.gone);
      else if ("off" in e) {
        const q = [...w.ents.values()].find((r) => r.npc === e.off);
        party.flags.add(`${e.off}_gone`);
        // 말하던 사람이라면 몇 걸음 걷다가 사라진다
        if (q && q !== to) w.ents.delete(q.id);
        else if (q && !q.away) q.away = 400;
      } else if ("rout" in e) w.fight.rout(e.rout, e.n);
      else if ("send" in e) {
        const q = party.all().find((r) => r.who === e.send);
        free(q);
        if (q) this.part(q), party.flags.delete(`${e.send}_in`);
      }
      else if ("unveil" in e) w.fight.unveil();
      else if ("rouse" in e) {
        const foe = [...w.ents.values()].find((r) => r.npc && r.hp > 0 && PEOPLE[r.npc].band === e.rouse);
        this.cut(p);
        if (foe) w.fight.turn(foe, p);
      }
      else if ("shop" in e) this.cut(p), w.trade.open(p, e.shop);
      else if ("lodge" in e) this.cut(p), w.camp.lodge(p, e.lodge);
      else if ("dusk" in e) this.cut(p), w.camp.lodge(p, e.dusk, true);
      else if ("lose" in e) {
        // 일행이거나 야영지에 있을 때만 떠난다. 아직 만나지 않은 사람은 제자리에 그대로 있다
        const q = [...w.ents.values()].find((r) => r.who === e.lose);
        if (!(q && !q.npc) && !["_in", "_camp"].some((f) => party.flags.has(`${e.lose}${f}`))) continue;
        free(q);
        if (q?.bot) party.part(q);
        if (q) w.ents.delete(q.id);
        for (const f of ["_in", "_camp"]) party.flags.delete(`${e.lose}${f}`);
        party.flags.add(`${e.lose}_gone`);
      }
      else if (!to) continue;
      else if ("heal" in e) {
        w.events.push({ kind: "heal", tick: w.tick, by: to.id, dmg: to.maxHp - to.hp, x: to.x, y: to.y, z: to.z });
        to.hp = to.maxHp;
      } else if ("join" in e) this.join(p, to);
      else if ("leave" in e) to.away = 1;
      else if ("walk" in e) (to.home = { x: e.walk[0], z: e.walk[1], yaw: Math.PI, sits: false }), (to.resting = 0), (to.soreAt = w.tick);
      else if ("part" in e) free(to), this.part(to);
      else if ("quit" in e) free(to), this.quit(to);
      else if ("duel" in e) {
        this.cut(p);
        w.works.heath.challenge(to, p);
        return p;
      }
      else if ("turn" in e) {
        this.cut(p);
        w.fight.turn(to, p);
        return p;
      }
    }
    // 이야기 때문에 나타나는 사람이 있다
    if (list.some((e) => "flag" in e)) w.arrive(), w.fight.muster();
    return p;
  }

  /** 일행에서 빠져 야영지에 머문다. 길에서 헤어지면 걸어서 떠난다. */
  part(e: Ent): void {
    const party = this.world.party;
    if (!e.bot || !e.who) return;
    this.world.fight.undress(e);
    party.part(e);
    party.flags.add(`${e.who}_camp`);
    if (this.world.map.camp) e.resting = 1;
    else e.away = 1;
  }

  /** 등을 돌리고 떠난다. 짐은 두고 가고, 제 갈 곳에 머문다 (맵의 `_left` 자리). */
  private quit(e: Ent): void {
    const party = this.world.party, who = e.who as Pal;
    if (e.bot) this.world.fight.undress(e), party.part(e);
    for (const f of ["_in", "_camp"]) party.flags.delete(`${who}${f}`);
    party.flags.add(`${who}_left`);
    this.world.bonds.hearts.delete(who);
    e.resting = 0;
    e.away = 380;
  }

  /** 일행이 된다. 레벨은 이끄는 사람을 따라잡는다. */
  join(p: Ent, e: Ent): void {
    const w = this.world, lead = w.party.lead(p);
    if (!e.npc || !e.hero) return;
    w.party.flags.delete(`${e.npc}_camp`);
    w.party.flags.delete(`aside_${e.npc}`);
    if (w.party.all().length >= CAMP.crew) {
      // 자리가 없으면 야영지에서 기다린다
      w.party.flags.delete(`${e.npc}_in`);
      w.party.flags.add(`${e.npc}_camp`);
      if (!w.map.camp) e.away = 1;
      return;
    }
    const hurt = e.hp < e.maxHp;
    e.npc = null;
    e.resting = 0;
    e.bot = newBot(lead.id);
    // 제 물약은 처음 올 때 한 번만 보탠다. 헤어졌다 다시 만날 때마다 늘지 않는다
    const first = `${e.who}.joined`;
    e.potions = w.party.done.has(first) ? 0 : 1;
    w.party.done.add(first);
    e.flasks = 0;
    e.food = {};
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
      else if (e.npc && !e.asleep && !e.soar && !w.manners.scorched(e) && !w.night.lead(e) && !w.traces.lead(e) && !(w.traces.strays(e) ? false : w.manners.back(e))) this.heed(e);
    }
  }

  /** 가까이 온 사람을 보거나 들으면 돌아본다. 등 뒤로 숨죽여 다가가면 모른다. 쓰러져 정신을 잃은 사람은 알아채지 못한다. */
  private heed(e: Ent): void {
    const w = this.world, h = (e.heed ??= { yaw: e.yaw, until: 0, at: null, veil: new Map() });
    if (e.stunned) return;
    // 알아챈 쪽을 잠시 보다가 제 볼일로 돌아간다. 앉아 쉬는 사람은 몸을 돌리지 않는다
    if (!e.resting) e.yaw = turnTo(e.yaw, h.at && w.tick < h.until ? yawOf(h.at.x - e.x, h.at.z - e.z) : h.yaw, h.at && w.tick < h.until ? 0.14 : 0.05);
    if ((w.tick + e.id) % 3) return;
    if (w.party.all().some((q) => q.talk?.to === e.id)) return void ((h.until = w.tick + HEED.ticks), (e.wary = 0));
    let gain = -0.08, best: Ent | null = null, near = HEED.range;
    e.sightK = 1;
    for (const q of w.party.all()) {
      const d = Math.hypot(q.x - e.x, q.z - e.z);
      if (q.hp <= 0 || q.bot || d > (q.sneak ? 9 : HEED.range)) continue;
      const quiet = q.sneak && w.fight.hush(q, h.veil, () => 10 + e.sheet.seek);
      if (q.sneak) e.sightK = Math.min(e.sightK, quiet ? SNEAK.sight : SNEAK.fail);
      if (d > near || !w.fight.senses.aware(e, q, quiet)) continue;
      (near = d), (best = q), (gain = q.sneak ? 0.16 : 1);
    }
    e.wary = Math.max(0, Math.min(1, e.wary + gain));
    if (best && e.wary >= 1) (h.until = w.tick + HEED.ticks), (h.at = { x: best.x, z: best.z });
  }

  /** 자리를 떠난다. 멀어지면 사라진다. */
  private wander(e: Ent): void {
    if (this.world.works.gallop(e)) return;
    // 나갈 곳이 적혀 있지 않은 넓은 맵에서는 사람들에게서 멀어진다
    const w = this.world, from = w.party.all()[0] ?? e, far = Math.hypot(e.x - from.x, e.z - from.z) || 1, exit = w.map.exit ?? { x: e.x + ((e.x - from.x) / far) * 7, z: e.z + ((e.z - from.z) / far) * 7 };
    const d = !w.map.exit ? ([(e.x - from.x) / far, (e.z - from.z) / far] as const) : w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, exit.x, exit.z, w.floor(exit.x, exit.z));
    e.away++;
    e.stunned = false;
    e.input = d ? { mx: d[0], mz: d[1], run: false } : { mx: 0, mz: 0, run: false };
    if (e.away > 420 || w.party.all().every((p) => Math.hypot(p.x - e.x, p.z - e.z) > 11)) w.ents.delete(e.id);
  }

  private spot(t: Talk): string {
    return `${t.scene}/${t.beat}.${t.at}${t.roll ? `=${t.roll.no}@${t.roll.tick}` : ""}`;
  }
  state(p: Ent): TalkState | null {
    const t = p.talk;
    if (!t) return null;
    const last = t.at >= t.lines.length - 1, r = t.roll, bonus = (n: SkillName) => skillBonus(p.hero!, n, p.level);
    // 서툰 기술은 난이도를 가늠하지 못하고, 눈치가 없으면 싸움이 날 것을 모른다
    const seen = (n: SkillName, dc: number) => (bonus(n) >= TALK.sense ? dc : 0), wary = bonus("통찰") >= TALK.sense;
    return {
      who: this.world.ents.get(t.to)?.who ?? null, to: t.to, beat: t.beat, at: this.spot(t), last,
      line: t.lines[t.at] ? { by: t.lines[t.at].by, name: t.lines[t.at].by === "n" ? "" : PEOPLE[t.lines[t.at].by as Npc].name, text: t.lines[t.at].text, mood: t.lines[t.at].mood ?? "calm" } : null,
      opts: last && !r ? t.opts.map(([i, o]) => {
        const c = o.check, f = outcome(t.scene, o);
        return { text: o.text, tag: o.if?.fee ? `${this.world.theft.fee(p)}닢` : o.if?.toll ? `${this.world.mercy.fee(p)}닢` : (o.tag ?? ""), skill: c?.skill ?? null, dc: c ? seen(c.skill, c.dc + this.sway(p, c.skill)) : 0, sway: c && seen(c.skill, 1) ? this.sway(p, c.skill) : 0, bonus: c ? bonus(c.skill) : 0, adv: !!c?.adv && this.meets(p, c.adv), old: !!o.once && this.asked(t, i), ends: f.ends, fight: wary ? f.fight : "" };
      }) : [],
      roll: r && { skill: r.skill, dice: r.dice, die: r.die, bonus: r.bonus, dc: seen(r.skill, r.dc), ok: r.ok, since: r.tick, luck: this.lucky(p), react: r.react && { by: r.react.by, text: r.react.quip[0], mood: r.react.quip[1] } },
    };
  }
}
