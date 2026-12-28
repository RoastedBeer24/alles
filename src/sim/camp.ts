// 야영지: 불가에 모여 앉고, 모두 자리에 누우면 밤이 지나간다. 긴 휴식은 여기서만 한다.
// 야영지에서만 돌며, 다른 맵에서는 아무 일도 하지 않는다. 맵에 적힌 자리(GameMap.camp)를 읽는다.

import { NIGHTS, QUIET } from "../story/camp";
import { BARKS, PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { CAMP, REST } from "./rules";
import type { NightState } from "./types";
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

  constructor(private world: World) {}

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

  lie(p: Ent): void {
    const b = this.bed(p), w = this.world;
    if (!b || p.abed || !p.grounded || p.talk || !w.things.putDown(p)) return;
    w.fight.rouse(p);
    // 머리가 베개에 닿도록 발치로 조금 내려 눕는다
    const x = b.x + Math.sin(b.yaw) * 0.26, z = b.z + Math.cos(b.yaw) * 0.26;
    Object.assign(p, { abed: true, sneak: false, swing: null, task: null, input: { mx: 0, mz: 0, run: false }, yaw: b.yaw, x, z, y: w.floor(x, z) });
  }

  /** 밤이 지나가는 동안에는 아무도 움직이지 못한다. */
  get busy(): boolean {
    return this.phase === "fall" || this.phase === "night" || this.phase === "dawn";
  }

  step(): void {
    const w = this.world;
    if (!w.map.camp) return;
    this.t++;
    const all = this.sleepers();
    if (this.phase === "eve") {
      for (const p of all) if (p.abed && (Math.hypot(p.input.mx, p.input.mz) > 0.1 || p.mode === "combat")) p.abed = false;
      if (!all.length || !all.every((p) => p.abed) || !w.fight.calm()) return;
      this.night = NIGHTS.find((n) => !w.party.flags.has(`night_${n.scene}`) && w.talks.meets(all[0], n.if) && (!n.who || this.find(n.who))) ?? null;
      this.text = this.night ? "밤이 깊어 간다" : QUIET[w.party.nights % QUIET.length];
      return this.go("fall");
    }
    if (this.phase === "fall" && this.t >= (this.night ? CAMP.fall : CAMP.quiet)) {
      if (!this.night) return this.dawn();
      w.party.flags.add(`night_${this.night.scene}`);
      this.go("night");
      all[0].abed = !this.night.who;
      const to = this.night.who ? this.find(this.night.who) : null;
      return w.talks.open(all[0], this.night.scene, to);
    }
    if (this.phase === "night" && !this.sleepers().some((p) => p.talk)) return this.dawn();
    if (this.phase === "dawn" && this.t >= CAMP.dawn) {
      for (const p of w.ents.values()) p.abed = false;
      this.go("morn");
    }
  }

  private find(who: Npc): Ent | null {
    return [...this.world.ents.values()].find((e) => e.who === who && e.hp > 0 && !e.mind) ?? null;
  }

  private go(phase: Phase): void {
    this.phase = phase;
    this.t = 0;
  }

  /** 아침이 된다. 보급품이 모자라면 절반만 되찾는다. */
  private dawn(): void {
    const w = this.world, party = w.party, full = party.purse.food >= CAMP.food;
    if (full) party.purse.food -= CAMP.food;
    for (const e of w.ents.values()) {
      if (e.mind || !e.hero || e.hp <= 0) continue;
      const most = e.sheet.slots;
      e.hp = full ? e.maxHp : Math.min(e.maxHp, e.hp + Math.ceil(e.maxHp / 2));
      const slots = Math.min(most, e.slots + Math.ceil(most / 2));
      w.fight.cast.recover(e, true);
      if (!full) e.slots = slots;
      e.rests = full ? REST.times : Math.max(1, e.rests);
      e.buffs.clear();
    }
    party.luck = true;
    party.nights++;
    party.flags.add("slept");
    this.text = full ? "아침이 밝았다" : "배를 곯은 채 아침을 맞았다";
    w.events.push({ kind: "slept", tick: w.tick, full, food: full ? CAMP.food : 0 });
    this.go("dawn");
  }

  state(): NightState | null {
    const w = this.world;
    if (!w.map.camp) return null;
    const all = this.sleepers();
    return { dawn: this.phase === "dawn" || this.phase === "morn", dark: this.phase === "fall" || this.phase === "dawn" || (this.phase === "night" && !!this.night?.dark), text: this.phase === "night" ? "" : this.text, abed: [all.filter((p) => p.abed).length, all.length] };
  }
}
