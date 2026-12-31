// 사람에게 손을 대는 일. 일행은 투덜대고 말지만, 남은 두 번까지 참고 세 번째에는 덤비거나 달아난다.
// 던지는 것은 한 번으로 충분하다. 밀리거나 들려 옮겨진 사람은 조용해지면 제자리로 걸어 돌아간다.

import { LURES, PEOPLE } from "../story/cast";
import { complaint, TEASED, type Touch } from "../story/touch";
import type { Pal } from "../story/types";
import { isMute, MANNERS } from "./rules";
import { type Ent, type World, yawOf } from "./world";

export class Manners {
  private quiet = 0;
  constructor(private world: World) {}

  /** by가 e에게 손을 댔다. 참지 못하고 돌아섰거나 달아나면 true. 옮기기 전에 불러야 제자리를 안다. */
  nudge(e: Ent, by: Ent, how: Touch): boolean {
    const w = this.world;
    if (e.hp <= 0 || by.mind || by.npc) return false;
    if (e.bot && e.who) {
      if (w.tick < this.quiet && how !== "throw") return false;
      const lines = TEASED[e.who as Pal]?.[how];
      this.quiet = w.tick + MANNERS.quiet;
      if (lines) this.say(e, lines[(w.tick + e.id) % lines.length]);
      return false;
    }
    if (!e.npc || e.away) return false;
    if (w.tick - e.soreAt > MANNERS.forget) e.sore = 0;
    e.home ??= { x: e.x, z: e.z, yaw: e.heed?.yaw ?? e.yaw, sits: e.resting > 0 };
    e.soreAt = w.tick;
    e.soreBy = by.id;
    e.wary = 1;
    e.asleep = false;
    for (const q of w.party.all()) if (q.talk?.to === e.id) w.talks.cut(q);
    if (w.fight.hostile(by, e)) return this.snap(e, by);
    e.sore += how === "throw" ? MANNERS.last : how === "hit" ? 2 : 1;
    if (e.sore >= 2) w.bonds.deal("shove", e, by);
    if (e.sore >= MANNERS.last) return this.snap(e, by);
    // 정신을 잃은 사람은 옮겨져도 모른다. 신음은 한다
    this.say(e, complaint(e.npc, e.sore - 1));
    return false;
  }

  /** 참는 것이 끝났다. */
  private snap(e: Ent, by: Ent): boolean {
    const w = this.world, holder = w.ents.get(e.lifted);
    if (holder) w.things.putDown(holder, true);
    e.home = null;
    e.resting = 0;
    if (PEOPLE[e.npc!].brave || w.fight.hostile(by, e)) w.fight.provoke(e, by);
    else w.fight.spook(e, by);
    return true;
  }

  private say(e: Ent, text: string): void {
    this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text });
  }

  /** 곁에서 불이 나면 물러선다. 꺼지면 제자리로 돌아간다(back). 불을 놓는 것을 본 사람은 따진다. 물러서는 중이면 true. */
  scorched(e: Ent): boolean {
    const w = this.world;
    if (!w.ground.list.length || e.hp <= 0 || e.lifted || e.stunned || e.slumber || e.abed || !e.grounded) return false;
    const p = w.ground.fire(e, MANNERS.heat);
    if (!p) return false;
    if (this.yells(e)) {
      const by = w.ents.get(p.by), seen = !!by && !by.mind && !by.npc && !w.fight.inFight(by) && w.fight.senses.sees(e, by);
      this.yell(e, seen ? "arson" : "fire");
      if (seen) {
        if (w.tick - e.soreAt > MANNERS.forget) e.sore = 0;
        (e.soreBy = by.id), e.sore++;
        if (e.sore >= MANNERS.last) return this.snap(e, by);
      }
    }
    if (PEOPLE[e.npc!].stuck || w.party.all().some((q) => q.talk?.to === e.id)) return false;
    e.home ??= { x: e.x, z: e.z, yaw: e.heed?.yaw ?? e.yaw, sits: e.resting > 0 };
    (e.soreAt = w.tick), (e.resting = 0);
    return this.recoil(e, p), true;
  }
  /** 불에서 물러서고, 다 물러섰으면 불을 바라본다. */
  recoil(e: Ent, p: { x: number; z: number; r: number }): void {
    const dx = e.x - p.x, dz = e.z - p.z, d = Math.hypot(dx, dz) || 1, near = d < p.r + MANNERS.heat - 0.3;
    e.input = { mx: near ? dx / d : 0, mz: near ? dz / d : 0, run: false };
    if (!near) e.yaw = yawOf(-dx, -dz);
  }
  /** 불을 보고 한 번 소리칠 때가 되었는가. */
  yells(e: Ent): boolean {
    if (this.world.tick < (this.cried.get(e.id) ?? 0)) return false;
    return this.cried.set(e.id, this.world.tick + MANNERS.cry), true;
  }
  yell(e: Ent, why: "fire" | "arson"): void {
    if (isMute(e.kind)) return;
    const set = LURES[why], lines = e.hero ? set.folk : set.brute;
    this.say(e, lines[(this.world.tick + e.id) % lines.length]);
  }
  private cried = new Map<number, number>();

  /** 제자리로 걸어 돌아가는 중이면 true. */
  back(e: Ent): boolean {
    const h = e.home, w = this.world;
    if (!h || e.lifted) return !!e.lifted;
    if (e.stunned || w.tick - e.soreAt < MANNERS.wait || !e.grounded || e.prone > 0 || w.party.all().some((q) => q.talk?.to === e.id)) {
      e.input = { mx: 0, mz: 0, run: false };
      return false;
    }
    const far = Math.hypot(h.x - e.x, h.z - e.z), go = far > 0.25 && w.tick - e.soreAt < MANNERS.wait + MANNERS.walk ? w.fight.nav.toward(-1000 - e.id, e.x, e.z, e.y, h.x, h.z, w.floor(h.x, h.z)) : null;
    if (go) return (e.input = { mx: go[0] * MANNERS.pace, mz: go[1] * MANNERS.pace, run: false }), true;
    // 다 왔거나, 갈 길이 없으면 여기가 새 자리다
    e.input = { mx: 0, mz: 0, run: false };
    if (far <= 0.3) (e.resting = h.sits ? 1 : 0), e.heed && (e.heed.yaw = h.yaw);
    else if (e.heed) e.heed.yaw = e.yaw;
    e.home = null;
    return false;
  }
}
