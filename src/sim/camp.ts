// 야영지: 불가에 모여 앉고, 모두 자리에 누우면 밤이 지나간다. 긴 휴식은 여기서만 한다.
// 야영지에서만 돌며, 다른 맵에서는 아무 일도 하지 않는다. 맵에 적힌 자리(GameMap.camp)를 읽는다.

import { autoMeal, countOf, fillOf, type FoodId, FOODS, mix, type Pantry, within } from "./food";
import { NIGHTS, QUIET } from "../story/camp";
import { BARKS, PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { houseAt } from "./map";
import { CAMP, REST } from "./rules";
import type { NightState } from "./types";
import { heathDawn } from "./heath";
import { mineDawn } from "./mine";
import { yawOf, type Ent, type World } from "./world";

/** 저녁(모여 앉음) → 어두워짐 → 밤의 일 → 밝아 옴 → 아침. */
type Phase = "eve" | "fall" | "night" | "dawn" | "morn";
/** 야영지에 제 자리가 있는 사람들. 언제나 같은 자리에 앉는다. */
const SEATED = (Object.keys(PEOPLE) as Npc[]).filter((w) => Object.hasOwn(BARKS, w));

export class Camp {
  phase: Phase = "eve";
  private t = 0;
  /** 밤에 있을 일. */
  private night: (typeof NIGHTS)[number] | null = null;
  private text = "";

  /** 저녁상에 올린 것. 가방에서 빠지는 것은 아침이다. */
  private set: Pantry = {};
  /** 야영지가 아니라 여관방에서 보내는 밤이다. */
  private inn = false;

  constructor(private world: World) {}

  /** 지금 상에 있는 것. 그사이 가방에서 없어진 것은 상에서도 빠진다. */
  get table(): Pantry {
    return within(this.set, this.world.party.purse.food);
  }

  /** 저녁이고, 솥 곁이다. */
  pot(p: Ent): { x: number; y: number; z: number } | null {
    const c = this.world.map.camp;
    return c && this.phase === "eve" && Math.hypot(c.fire.x - p.x, c.fire.z - p.z) < CAMP.pot ? { ...c.fire, y: this.world.floor(p.x, p.z) } : null;
  }

  supper(p: Ent): void {
    this.world.events.push({ kind: "supper", tick: this.world.tick, by: p.id });
  }

  serve(id: FoodId, n: number): void {
    if (this.phase !== "eve" || !Object.hasOwn(FOODS, id) || !Number.isFinite(n)) return;
    this.set = within({ ...this.table, [id]: Math.max(0, Math.floor(n)) }, this.world.party.purse.food);
  }

  lay(auto: boolean): void {
    if (this.phase === "eve") this.set = auto ? autoMeal(this.world.party.purse.food, this.table) : {};
  }

  /** 불가의 제 자리. */
  seat(who: Npc | null): { x: number; z: number; yaw: number } | null {
    const c = this.world.map.camp, i = who ? SEATED.indexOf(who) : -1;
    if (!c || i < 0) return null;
    const s = c.seats[i % c.seats.length];
    return { ...s, yaw: yawOf(c.fire.x - s.x, c.fire.z - s.z) };
  }

  /** p의 곁에 있는 잠자리. */
  bed(p: Ent): { x: number; z: number; yaw: number } | null {
    const c = this.world.map.camp;
    if (!c || this.phase !== "eve") return null;
    return c.beds.find((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.1 && ![...this.world.ents.values()].some((e) => e !== p && e.abed && Math.hypot(e.x - b.x, e.z - b.z) < 0.6)) ?? null;
  }

  /** 사람이 조종하는, 서 있는 캐릭터들. 모두 누워야 밤이 된다. */
  private sleepers(): Ent[] {
    return this.world.party.all().filter((e) => !e.bot && e.hp > 0);
  }

  /** 자리에 눕는다. 더 차릴 수 있는데 상이 모자라면 먼저 저녁상을 보여 준다 (sure면 그대로 눕는다). */
  lie(p: Ent, sure = false): void {
    const b = this.bed(p), w = this.world;
    if (!b || p.abed || !p.grounded || p.talk || !w.things.putDown(p)) return;
    if (!sure && fillOf(this.table) < CAMP.need && countOf(mix(w.party.purse.food, this.table, -1))) return this.supper(p);
    w.fight.rouse(p);
    // 머리가 베개에 닿도록 발치로 조금 내려 눕는다
    const x = b.x + Math.sin(b.yaw) * 0.26, z = b.z + Math.cos(b.yaw) * 0.26;
    Object.assign(p, { abed: true, sneak: false, swing: null, task: null, input: { mx: 0, mz: 0, run: false }, yaw: b.yaw, x, z, y: w.floor(x, z) });
  }

  /** 값을 치르고 여관방에 묵는다. 사람이 조종하는 캐릭터가 모두 같은 집에 있어야 한다. */
  lodge(p: Ent, price: number): void {
    const w = this.world, house = houseAt(w.map, p.x, p.z), no = (why: "apart" | "gold") => w.events.push({ kind: "refuse", tick: w.tick, by: p.id, why });
    if (this.inn || w.map.camp || p.mode === "combat") return;
    if (!w.fight.calm() || this.sleepers().some((e) => houseAt(w.map, e.x, e.z) !== house)) return void no("apart");
    if (w.party.purse.gold < price) return void no("gold");
    w.party.purse.gold -= price;
    for (const e of this.sleepers()) w.talks.cut(e), w.fight.rouse(e), Object.assign(e, { input: { mx: 0, mz: 0, run: false } });
    this.inn = true;
    this.night = null;
    this.text = "지붕 아래의 밤";
    this.go("fall");
  }

  /** 밤이 지나가는 동안에는 아무도 움직이지 못한다. */
  get busy(): boolean {
    return this.phase === "fall" || this.phase === "night" || this.phase === "dawn";
  }

  step(): void {
    const w = this.world;
    if (!w.map.camp && !this.inn) return;
    this.t++;
    const all = this.sleepers();
    if (this.phase === "eve") {
      for (const p of all) if (p.abed && (Math.hypot(p.input.mx, p.input.mz) > 0.1 || p.mode === "combat")) p.abed = false;
      if (!all.length || !all.every((p) => p.abed) || !w.fight.calm()) return;
      // 떠나겠다는 말은 모두에게서 마음이 멀어졌을 때만, 둘만의 밤은 그 사람에게만 온다
      // 동료를 조종한 채 누워도 밤을 겪는 것은 본 캐릭터다
      const souls = all.map((p) => w.party.self(p)).filter((p) => p.hp > 0), fits = (n: (typeof NIGHTS)[number]) => (n.again ? souls.every((p) => w.talks.meets(p, n.if)) : souls.some((p) => w.talks.meets(p, n.if)));
      const due = NIGHTS.filter((n) => souls.length && (n.again || !w.party.flags.has(`${n.back ? "rest" : "night"}_${n.scene}`)) && (!n.who || this.find(n.who)) && fits(n));
      this.night = (due[0]?.who && !due[0].again && w.party.nights % 2 && w.talks.meets(souls[0], { flag: "late" }) ? due.at(-1) : due[0]) ?? null;
      this.text = this.night ? "밤이 깊어 간다" : QUIET[w.party.nights % QUIET.length];
      return this.go("fall");
    }
    if (this.phase === "fall" && this.t >= (this.night ? CAMP.fall : CAMP.quiet)) {
      if (!this.night) return this.dawn();
      w.party.flags.add(`night_${this.night.scene}`);
      if (this.night.back) w.party.flags.add(`rest_${this.night.scene}`);
      this.go("night");
      for (const p of all) this.swap(p);
      const up = this.sleepers(), p = up.find((q) => w.talks.meets(q, this.night!.if)) ?? up[0];
      p.abed = !this.night.who;
      const to = this.night.who ? this.find(this.night.who) : null;
      return w.talks.open(p, this.night.scene, to);
    }
    if (this.phase === "night" && !this.sleepers().some((p) => p.talk)) return this.dawn();
    if (this.phase === "dawn" && this.t >= CAMP.dawn && this.inn) {
      this.inn = false;
      return this.go("eve");
    }
    if (this.phase === "dawn" && this.t >= CAMP.dawn) {
      for (const p of w.ents.values()) p.abed = false;
      this.go("morn");
    }
  }

  /** 어두운 동안 본 캐릭터가 동료와 자리를 바꾸어 눕는다. */
  private swap(p: Ent): void {
    const at = (e: Ent) => ({ x: e.x, y: e.y, z: e.z, yaw: e.yaw }), me = this.world.party.self(p), [a, b] = [at(p), at(me)];
    if (me === p || me.hp <= 0 || this.world.party.handBack(p) !== me) return;
    Object.assign(p, b, { abed: false });
    Object.assign(me, a, { abed: true, sneak: false, swing: null, task: null });
  }

  private find(who: Npc): Ent | null {
    return [...this.world.ents.values()].find((e) => e.who === who && e.hp > 0 && !e.mind) ?? null;
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  /** 아침이 된다. 굶으면 절반만, 상을 채운 만큼 더 되찾는다. */
  private dawn(): void {
    const w = this.world, party = w.party, ate = this.inn ? {} : this.table, part = this.inn ? 1 : Math.min(1, fillOf(ate) / CAMP.need), full = part >= 1, back = 0.5 + part / 2;
    party.purse.food = mix(party.purse.food, ate, -1);
    this.set = {};
    for (const e of w.ents.values()) {
      if (e.mind || !e.hero || e.hp <= 0) continue;
      const most = e.sheet.slots;
      e.hp = full ? e.maxHp : Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp * back));
      const slots = Math.min(most, e.slots + Math.ceil(most * back));
      w.fight.cast.recover(e, true);
      if (!full) e.slots = slots;
      e.rests = full ? REST.times : Math.max(1, e.rests);
      e.buffs.clear();
    }
    party.luck = true;
    party.nights++;
    party.flags.add("slept");
    w.bonds.dawn();
    // 미뤄 둔 이야기는 하룻밤을 건너고 다시 온다
    for (const f of [...party.flags]) if (f.startsWith("rest_") && f !== `rest_${this.night?.scene}`) party.flags.delete(f);
    const words = [heathDawn(party.flags), mineDawn(party.flags)], p0 = party.all().find((p) => !p.bot);
    if (p0) for (const word of words) if (word) w.events.push({ kind: "tell", tick: w.tick, by: p0.id, text: word, tag: "", found: false });
    this.text = full ? "아침이 밝았다" : part > 0 ? "조금 허기진 채 아침을 맞았다" : "배를 곯은 채 아침을 맞았다";
    w.events.push({ kind: "slept", tick: w.tick, full, part, food: ate });
    this.go("dawn");
  }

  state(): NightState | null {
    const w = this.world;
    if (this.inn) return { dawn: false, dark: true, text: this.text, abed: [0, 0], table: {}, eve: false };
    if (!w.map.camp) return null;
    const all = this.sleepers();
    return { dawn: this.phase === "dawn" || this.phase === "morn", dark: this.phase === "fall" || this.phase === "dawn" || (this.phase === "night" && !!this.night?.dark), text: this.phase === "night" ? "" : this.text, abed: [all.filter((p) => p.abed).length, all.length], table: this.table, eve: this.phase === "eve" };
  }
}
