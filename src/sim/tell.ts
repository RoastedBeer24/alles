// 걸어 다닐 때의 내레이션: 맵에 적힌 자리(GameMap.tells)에 들어서거나 F로 살피면 해설자가 한 줄씩 말한다.
// 장면은 가까이 있는 모두에게, 나만의 앎과 조용한 판정은 알아챈 사람에게만 간다.

import { PEOPLE } from "../story/cast";
import { TELLS, type TellLine } from "../story/tells";
import type { Cond } from "../story/types";
import { CLASSES } from "./classes";
import { BACKS, type Hero, RACES, ROLES } from "./hero";
import { floorOf, skillBonus } from "./items";
import { inBounds, waterDepth } from "./map";
import { TELL } from "./rules";
import type { SceneId } from "../story";
import { yawOf, type Ent, type World } from "./world";

/** 나만의 앎이면 그 까닭의 이름. */
export function reason(c: Cond | undefined, h: Hero): string {
  return c?.cls ? CLASSES[h.cls].name : c?.race ? RACES[h.race].name : c?.back ? BACKS[h.back].name : c?.role ? ROLES[h.role].name : "";
}

/** 땅마다 가장자리를 막고 있는 것. */
const RIMS: Record<string, string> = { wilds: "rimwild", forest: "rimforest", phandalin: "rimtown", castle: "rimcastle", tor: "rimheath", cinder: "rimcinder" };

export class Tells {
  constructor(private world: World) {}
  /** 가장자리를 밀고 있는 동안 (사람마다). */
  private press = new Map<number, number>();

  /** 맵의 끝을 밀고 있으면 더 나아가지 못하는 까닭을 한 번 말한다. */
  private brink(p: Ent): void {
    const m = this.world.map, { mx, mz } = p.input, l = Math.hypot(mx, mz), x = p.x + (mx / l) * 1.6, z = p.z + (mz / l) * 1.6;
    if (l < 0.5 || m.cave || inBounds(m, x, z) || m.gates?.some((g) => g.r > 0 && Math.hypot(g.x - p.x, g.z - p.z) < g.r + 2)) return void this.press.delete(p.id);
    const n = (this.press.get(p.id) ?? 0) + 1;
    this.press.set(p.id, n);
    if (n !== 5) return;
    const wet = [0, 1.4].some((d) => waterDepth(m, x + (mx / l) * d, z + (mz / l) * d) > 0.25), site = RIMS[m.site ?? m.id];
    const id = wet ? "rimwater" : (m.paint.ash?.at(p.x, p.z) ?? 0) > 0.45 ? "rimash" : site;
    if (id && !this.world.party.done.has(this.mine(id, p))) this.tell(p, id);
  }

  private get spots() {
    return this.world.map.tells ?? [];
  }

  /** p를 조종하는 사람의 일행: 자신과 따르는 동료. */
  private band(p: Ent): Ent[] {
    return [p, ...this.world.party.all().filter((e) => e.bot?.leader === p.id && e.hp > 0 && Math.hypot(e.x - p.x, e.z - p.z) < TELL.band)];
  }
  /** 사람마다의 표. 다른 동료를 조종해도 같은 사람이다. */
  private mine(id: string, p: Ent): string {
    const all = this.world.party.all(), own = [p, ...all.filter((e) => e.bot?.leader === p.id)].find((e) => !e.who);
    return `~${id}/${own?.seat || "me"}`;
  }

  /** 살필 수 있는 것. 한 번 살핀 것은 다시 묻지 않는다. */
  near(p: Ent): { i: number; x: number; z: number; label: string } | null {
    const w = this.world;
    for (const [i, s] of this.spots.entries()) {
      const t = TELLS[s.id];
      if (t.look && Math.hypot(s.x - p.x, s.z - p.z) < s.r && (t.scene ? w.talks.opens(p, t.scene) : !w.party.done.has(this.mine(s.id, p))) && w.talks.meets(p, t.if)) return { i, x: s.x, z: s.z, label: t.look };
    }
    return null;
  }

  look(p: Ent): void {
    const s = this.near(p);
    if (!s) return;
    p.yaw = yawOf(s.x - p.x, s.z - p.z);
    const scene = TELLS[this.spots[s.i].id].scene;
    if (scene) return this.world.talks.open(p, scene, null);
    this.tell(p, this.spots[s.i].id);
  }

  step(): void {
    const w = this.world;
    if (!this.spots.length || w.tick % 5) return;
    for (const p of w.party.all()) {
      if (p.bot || p.hp <= 0 || p.mode === "combat" || p.talk || p.abed || p.lifted) continue;
      this.brink(p);
      for (const s of this.spots) {
        if (Math.hypot(s.x - p.x, s.z - p.z) > s.r || TELLS[s.id].look || w.party.done.has(this.mine(s.id, p)) || !w.talks.meets(p, TELLS[s.id].if)) continue;
        const who = TELLS[s.id].hail;
        if (who) {
          // 말을 걸 사람이 자리에 없으면 다음을 기다린다
          const e = [...w.ents.values()].find((q) => q.npc === who && q.hp > 0 && !q.away && Math.hypot(q.x - p.x, q.z - p.z) < TELL.hail && w.fight.senses.notices(q, p));
          if (!e || !w.talks.opens(p, who as SceneId)) continue;
          w.party.done.add(`~${s.id}`);
          w.party.done.add(this.mine(s.id, p));
          w.talks.greet(p, e);
        } else this.tell(p, s.id);
        break;
      }
    }
  }

  private tell(p: Ent, id: string): void {
    const w = this.world, t = TELLS[id], done = w.party.done;
    done.add(this.mine(id, p));
    // 장면은 처음 온 사람이 곁의 사람들과 함께 듣는다
    if (t.lines && !done.has(`~${id}`)) {
      done.add(`~${id}`);
      for (const q of w.party.all()) if (q === p || (!q.bot && q.hp > 0 && !q.talk && q.mode !== "combat" && Math.hypot(q.x - p.x, q.z - p.z) < TELL.hear)) this.speak(q, id, ".", t.lines);
      w.talks.run(p, t.do ?? []);
    }
    if (!t.check || !t.found) return;
    const c = t.check;
    for (const e of this.band(p)) {
      const sum = floorOf(e, c.skill, w.fight.d20(e)) + skillBonus(e.hero!, c.skill, e.level);
      if (sum < c.dc) continue;
      this.speak(p, id, "+", t.found, e.who && e !== p ? `${PEOPLE[e.who].name} · ${c.skill}` : c.skill);
      // 두 사람이 따로 알아채도 얻는 것은 한 번이다
      if (!done.has(`~${id}/+`)) done.add(`~${id}/+`), w.talks.run(p, t.win ?? []);
      return;
    }
  }

  private speak(p: Ent, id: string, mark: "." | "+", lines: TellLine[], tag = ""): void {
    const w = this.world, h = p.hero!;
    for (const [i, l] of lines.entries()) {
      if (!w.talks.meets(p, l.if)) continue;
      const why = tag || reason(l.if, h), say = `~${id}${mark}${i}`;
      w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: l.text, tag: why, found: mark === "+" });
      if (!w.party.log.some((r) => r.say === say)) w.party.note(say, h.name);
    }
  }
}
