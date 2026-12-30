// 싸움 밖의 재주: 클래스마다 하나씩, 걸어 다닐 때 쓴다. 칸도 기력도 들지 않고, 한 번 쓰면 잠깐 쉬어야 한다. 짧은 휴식을 하면 바로 다시 쓴다.
//
// 재주는 길을 하나 더 낼 뿐이다. 이것으로만 열리는 문은 두지 않는다. 아무것도 없는 데에 쓰면 헛수고로 치지 않고 쓰기 전으로 돌린다.

import { harmless } from "../story/deeds";
import type { ClassId } from "./classes";
import { suitOf } from "./guise";
import { skillBonus } from "./items";
import { heightAt } from "./map";
import { isBeast, isBig, isMute, STATS } from "./rules";
import { type SimEvent, TICK_HZ } from "./types";
import type { Ent, World } from "./world";

export interface Knack {
  name: string;
  note: string;
  /** 다시 쓰기까지 (초). */
  wait: number;
  len: number;
}
export const KNACKS: Record<ClassId, Knack> = {
  wizard: { name: "마법사의 손", note: "여덟 걸음 안의 문, 불, 주머니, 잠기지 않은 살림을 보이지 않는 손으로 만진다. 소리가 나지 않는다.", wait: 6, len: 22 },
  sorcerer: { name: "유령 소리", note: "가리킨 자리에서 발소리나 휘파람이 들리게 한다. 가까운 이가 보러 간다.", wait: 12, len: 16 },
  warlock: { name: "딴 얼굴", note: "눈앞에 있는 사람의 차림을 그대로 뒤집어쓴다. 옷이 없어도 되지만 삼 분이면 풀린다.", wait: 200, len: 30 },
  bard: { name: "홀리기", note: "한 사람의 마음을 잠시 붙든다. 그동안 당신이 하는 일을 좋게 보고, 이야기의 판정이 유리해진다. 풀리면 저도 안다.", wait: 90, len: 30 },
  druid: { name: "짐승과 말하기", note: "아직 덤비지 않은 짐승에게 말을 걸어 달랜다. 한동안 길을 내준다.", wait: 90, len: 30 },
  ranger: { name: "흔적 읽기", note: "발자국과 꺾인 풀을 읽어, 멀지 않은 무리의 자리를 지도에 적는다.", wait: 60, len: 45 },
  cleric: { name: "시신에게 묻기", note: "말을 할 줄 알던 시신에게 한 번 묻는다. 아는 것을 지도에 적는다.", wait: 45, len: 45 },
  paladin: { name: "신성 감지", note: "스무 걸음 안의 죽지 못한 것과 숨어 있는 것을 느낀다.", wait: 45, len: 30 },
  rogue: { name: "뒷골목의 눈", note: "둘레의 살림을 훑어 자물쇠와 주인, 이미 빈 것을 알아본다.", wait: 20, len: 20 },
  fighter: { name: "상대 재기", note: "보이는 적의 레벨과 방어도, 남은 체력을 가늠한다.", wait: 15, len: 20 },
  monk: { name: "고른 숨", note: "삼십 초 동안 달려도 소리가 나지 않고, 떨어져도 다치지 않는다. 도약이 멀어진다.", wait: 75, len: 20 },
  barbarian: { name: "괴력", note: "이십 초 동안 분노했을 때처럼 무거운 것을 든다. 자물쇠를 부수는 일도 쉬워진다.", wait: 75, len: 16 },
};
/** 손을 들어 외는 이들. 나머지는 몸을 낮춰 살핀다. */
export const CHANTS: ClassId[] = ["wizard", "sorcerer", "warlock", "bard", "druid", "paladin"];
const REACH = { hand: 8, sound: 12, copy: 14, charm: 6, beast: 9, trail: 45, corpse: 2, holy: 20, nooks: 14, foes: 24 };
/** 홀린 마음과 달랜 짐승이 이만큼 간다 (틱). */
const CHARM = 60 * TICK_HZ, CALM = 180 * TICK_HZ;
const DEAD: Record<"foe" | "stash" | "none", string[]> = {
  foe: ["…저쪽에… 더 있어…", "우리 편은… 거기서… 기다려…"],
  stash: ["…묻어 뒀어… 이제… 못 써…", "땅에… 내 몫이… 있어…"],
  none: ["…추워…", "…아무것도… 몰라…", "…누가… 내 이름을…"],
};
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
type Mark = Extract<SimEvent, { kind: "read" }>["marks"][number];
/** 미친 자리와, 할 일. 할 일이 없는 자리면 null. */
interface Plan { x: number; y: number; z: number; run: () => { die: number; bonus: number; dc: number; ok: boolean } | void }

export class Knacks {
  private asked = new Set<number>();

  constructor(private world: World) {}

  /** 다시 쓸 수 있을 때까지 (초). */
  wait(p: Ent): number {
    return p.hero && !p.mind && !p.npc ? Math.max(0, p.knackAt - this.world.tick) / TICK_HZ : 0;
  }
  private refuse(p: Ent, why: "wait" | "target"): void {
    this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why });
  }

  use(p: Ent): void {
    if (!p.hero || p.task || p.hold || p.roll > 0 || p.prone > 0 || !p.grounded || p.talk || p.mode === "combat" || p.hp <= 0 || p.climb || p.lifted || this.world.map.camp) return;
    if (p.knackAt > this.world.tick) return this.refuse(p, "wait");
    const at = this.plan(p);
    if (!at) return this.refuse(p, "target");
    p.swing = null;
    this.world.fight.rouse(p);
    const n = KNACKS[p.hero.cls].len;
    this.world.fight.cast.begin(p, "knack", at.x, at.z, n + 6, n);
  }

  /** 손짓이 끝났다 (cast.ts). 그사이에 자리가 바뀌었을 수 있어 다시 찾는다. */
  done(p: Ent, x: number, z: number): void {
    const w = this.world, at = this.plan(p, x, z), cls = p.hero!.cls;
    if (!at) return this.refuse(p, "target");
    p.knackAt = w.tick + KNACKS[cls].wait * TICK_HZ;
    const r = at.run() ?? { die: 0, bonus: 0, dc: 0, ok: true };
    w.events.push({ kind: "knack", tick: w.tick, by: p.id, what: cls, ...r, x: at.x, y: at.y, z: at.z });
  }

  private read(p: Ent, marks: Mark[]): void {
    this.world.events.push({ kind: "read", tick: this.world.tick, by: p.id, marks });
  }
  private roll(p: Ent, skill: "설득" | "조련", dc: number) {
    const die = this.world.fight.d20(p, 0), bonus = skillBonus(p.hero!, skill, p.level);
    return { die, bonus, dc, ok: die === 20 || (die !== 1 && die + bonus >= dc) };
  }
  private closest<T extends { x: number; z: number }>(list: T[], x: number, z: number): T | undefined {
    return list.sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0];
  }

  private plan(p: Ent, x = p.input.ax ?? p.x, z = p.input.az ?? p.z): Plan | null {
    const w = this.world, f = w.fight, s = f.senses, here = { x: p.x, y: p.y, z: p.z }, all = [...w.ents.values()];
    const near = (e: { x: number; z: number }, r: number) => gap(e, p) < r;
    const on = (e: Ent, run: Plan["run"]): Plan => ({ x: e.x, y: e.y, z: e.z, run });
    switch (p.hero!.cls) {
      case "wizard": {
        type Grip = { x: number; y: number; z: number; run: () => void };
        const list: Grip[] = [
          ...w.things.drops.map((d) => ({ x: d.x, y: d.y, z: d.z, run: () => ((w.things.drops = w.things.drops.filter((q) => q !== d)), f.pocket(p, d.loot, d)) })),
          ...w.traces.fires.map((q, i) => ({ x: q.x, y: q.y, z: q.z, run: () => w.traces.turn(i, w.traces.out.has(i), p.id) })),
          ...[...w.things.all.values()].filter((t) => t.hinge).map((t) => ({ x: t.x, y: t.y, z: t.z, run: () => w.things.swing(t, p.id) })),
          ...w.theft.loose().map(([n, i]) => ({ x: n.x, y: heightAt(w.map, n.x, n.z), z: n.z, run: () => w.theft.lift(p, i) })),
        ].filter((q) => near(q, REACH.hand) && Math.hypot(q.x - x, q.z - z) < 1.2 && Math.abs(q.y - p.y) < 4 && s.clear(p, q));
        return this.closest(list, x, z) ?? null;
      }
      case "sorcerer": {
        const d = Math.hypot(x - p.x, z - p.z), k = Math.min(1, REACH.sound / (d || 1)), at = { x: p.x + (x - p.x) * k, z: p.z + (z - p.z) * k };
        if (d < 1) return null;
        const y = w.floor(at.x, at.z);
        return { ...at, y, run: () => w.traces.noise({ ...at, y }, 11, p.id) };
      }
      case "warlock": {
        const e = this.closest(all.filter((q) => q !== p && q.hp > 0 && !!suitOf(q.hero?.garb) && near(q, REACH.copy) && s.clear(p, q)), x, z);
        return e ? on(e, () => w.guise.mask(p, suitOf(e.hero!.garb)!)) : null;
      }
      case "bard": {
        const e = this.closest(all.filter((q) => q.hp > 0 && !q.away && !q.asleep && !q.stunned && !q.lifted && !q.charm && !isMute(q.kind) && !isBig(q.kind) && (q.npc ? w.talks.speaks(q) : !!q.mind && !q.mind.lot && q.mind.group.state !== "fight" && !q.mind.hidden) && near(q, REACH.charm) && s.clear(p, q)), x, z);
        return e ? on(e, () => this.beguile(p, e)) : null;
      }
      case "druid": {
        const e = this.closest(all.filter((q) => q.hp > 0 && !!q.mind && isBeast(q.kind) && !q.mind.hidden && !["fight", "flee"].includes(q.mind.group.state) && (q.mind.group.hush ?? 0) < w.tick && near(q, REACH.beast) && s.clear(p, q)), x, z);
        if (!e) return null;
        return on(e, () => {
          const r = this.roll(p, "조련", 9 + Math.floor(e.level / 2) + (isBig(e.kind) ? 3 : 0)), g = e.mind!.group;
          if (r.ok) f.pause(g, w.tick + CALM);
          else for (const q of g.foes) if (q.hp > 0) q.wary = Math.max(q.wary, 0.5);
          return r;
        });
      }
      case "ranger": {
        const posts = f.groups.filter((g) => !g.held && g.state !== "fight" && !f.truce(g)).flatMap((g) => g.foes.filter((q) => q.hp > 0 && !q.seenBy.length && !q.soar).slice(0, 1).map((q) => ({ q, n: g.foes.filter((o) => o.hp > 0).length })))
          .filter(({ q }) => gap(q, p) > 8 && near(q, REACH.trail) && !w.mercy.known(q)).sort((a, b) => gap(a.q, p) - gap(b.q, p)).slice(0, 2);
        if (!posts.length) return null;
        return { ...here, run: () => {
          for (const { q } of posts) w.mercy.mark({ x: q.x, z: q.z, kind: "foe" });
          // 발자국이 난 쪽을 가까운 땅에 짚어 준다
          this.read(p, posts.map(({ q, n }) => {
            const d = gap(q, p), k = Math.min(1, 3 / d), mx = p.x + (q.x - p.x) * k, mz = p.z + (q.z - p.z) * k;
            return { x: mx, y: heightAt(w.map, mx, mz) + 0.3, z: mz, text: `${q.who ? "신발 자국" : STATS[q.kind].name}${n > 1 ? ` ${n < 4 ? "두셋" : "여럿"}` : " 하나"} · ${d < 18 ? "가깝다" : d < 32 ? "조금 멀다" : "멀다"}` };
          }));
        } };
      }
      case "cleric": {
        const e = this.closest(all.filter((q) => q.hp <= 0 && !!q.mind && !q.mind.lot && !isMute(q.kind) && !this.asked.has(q.id) && near(q, REACH.corpse)), x, z);
        return e ? on(e, () => {
          this.asked.add(e.id);
          const news = w.mercy.news(e), list = DEAD[news];
          w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: list[(w.tick + e.id) % list.length] });
          if (news !== "none") w.mercy.hint(e, news);
          w.chat.aside(p, "dead");
        }) : null;
      }
      case "paladin": {
        return { ...here, run: () => {
          const odd = (q: Ent) => isMute(q.kind) && !isBeast(q.kind), list = all.filter((q) => q.hp > 0 && !!q.mind && near(q, REACH.holy) && (odd(q) || q.mind.hidden > 0));
          for (const q of list) if (q.mind!.hidden) f.reveal(q, p);
          this.read(p, list.map((q) => ({ x: q.x, y: q.y + 1.3, z: q.z, text: odd(q) ? STATS[q.kind].name : "숨은 것", bad: true as const })));
        } };
      }
      case "rogue": {
        const marks = w.theft.signs(p, REACH.nooks);
        return marks.length ? { ...here, run: () => this.read(p, marks) } : null;
      }
      case "fighter": {
        const foes = all.filter((q) => q.hp > 0 && !!q.mind && !q.mind.lot && !q.mind.hidden && near(q, REACH.foes) && s.clear(p, q)).sort((a, b) => gap(a, p) - gap(b, p)).slice(0, 8);
        return foes.length ? { ...here, run: () => this.read(p, foes.map((q) => ({ x: q.x, y: q.y + 1.3, z: q.z, text: `레벨 ${q.level} · 방어도 ${q.sheet.ac} · 체력 ${q.hp}`, ...(q.level > p.level + 1 ? { bad: true as const } : {}) }))) } : null;
      }
      case "monk": return { ...here, run: () => f.cast.put(p, p, "stride", 30 * TICK_HZ) };
      case "barbarian": return { ...here, run: () => f.cast.put(p, p, "might", 20 * TICK_HZ) };
    }
  }

  // ---- 홀리기

  charmed(e: Ent | undefined, p: Ent): boolean {
    return !!e?.charm && e.charm.by === p.id && e.charm.til > this.world.tick;
  }
  private beguile(p: Ent, e: Ent) {
    const w = this.world, r = this.roll(p, "설득", 9 + Math.floor(e.level / 2) + e.sheet.mods.wis);
    if (r.ok) e.charm = { by: p.id, til: w.tick + CHARM };
    else this.wise(e, p);
    return r;
  }
  /** 홀렸던 것을 알았다. */
  private wise(e: Ent, p: Ent | undefined): void {
    const w = this.world;
    e.charm = null;
    if (e.hp <= 0) return;
    const bark = (text: string): void => void w.events.push({ kind: "bark", tick: w.tick, by: e.id, text });
    if (e.mind) {
      e.wary = Math.max(e.wary, 0.6);
      return bark("…방금 내 머리에 뭘 한 거지?");
    }
    if (!e.npc || !p) return;
    bark(harmless(e.npc) ? "…잠깐. 내가 왜 웃고 있었지?" : "방금 그거, 주문이지. 한 번 더 하면 손목을 가져간다.");
    w.bonds.beguile(e.npc, p);
  }
  /** 길을 나서면 홀린 사람도 깬다. */
  wake(): void {
    for (const e of this.world.ents.values()) if (e.charm) this.wise(e, this.world.ents.get(e.charm.by));
  }

  step(): void {
    const w = this.world;
    if (w.tick % 15) return;
    for (const e of w.ents.values()) {
      if (!e.charm) continue;
      const p = w.ents.get(e.charm.by);
      // 싸움이 붙으면 바로 깬다. 이야기하는 동안에는 말이 끝날 때까지 간다
      if (e.mode === "combat" || e.hp <= 0) e.charm = null;
      else if (w.tick >= e.charm.til && p?.talk?.to !== e.id) this.wise(e, p);
    }
  }
}
