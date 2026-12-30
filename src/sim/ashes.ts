// 잿빛 숲의 장치: 이따금 부는 재바람, 마지막 하루를 되풀이하며 걷는 재가 된 사람들, 날아가 버리는 용 (docs/act1/forest.md).
// 자리는 맵이 적고(MapWorks.ash), 여기서는 언제 어떻게 움직이는지만 정한다. works.ts가 틱마다 부른다.

import { PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { houseAt } from "./map";
import { isWinged, MANNERS, STATS } from "./rules";
import { yawOf, type Ent, type World } from "./world";
import type { Group } from "./fight";

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** 재바람의 한 바퀴 (틱): 잠잠하다가, 새소리가 그치고, 불어오고, 잦아든다. */
export const GALE = { calm: 2400, hush: 180, rise: 60, blow: 600, fall: 120, ash: 0.45,
  /** 처음 들어섰을 때 이만큼은 이미 지나 있다. */
  first: 1100,
  /** 줄어드는 시야, 빨라지는 재의 걸음과 여느 때의 느린 걸음, 숨이 돌아오는 빠르기. */
  sight: 0.5, pace: 1.45, stroll: 0.55, breath: 0.4 };
const ROUND = GALE.calm + GALE.hush + GALE.rise + GALE.blow + GALE.fall;
/** 길을 막고 선 사람을 이만큼 참는다 (틱). */
const PATIENCE = 110;
/** 용이 싸움을 버리는 체력과, 날아올라 사라지기까지의 틱. */
export const WING = { quit: 0.4, ticks: 78 };

const HUSH = ["새소리가 뚝 그친다.", "숲이 숨을 멈춘다. 북쪽 하늘이 눕는다.", "새가 울다 만다. 이제 그 뜻을 안다. 지붕을 찾아야 한다."];
const BLOW = ["재바람이다. 앞이 허옇게 지워지고, 숨에서 화덕 맛이 난다.", "재가 옆으로 내린다. 눈을 가늘게 떠도 몇 걸음 앞이 끝이다.", "바람 소리 속에 걸음 소리가 섞인다. 빨라진 걸음이다."];

export class Ashes {
  private clock = GALE.first;
  /** 재바람의 세기 (0..1). */
  gale = 0;
  private legs = new Map<number, { i: number; wait: number; cross: number }>();
  private rising = new Map<number, number>();

  constructor(private world: World) {}

  private get data() {
    return this.world.map.works?.ash;
  }

  reset(): void {
    this.clock = GALE.first;
    this.gale = 0;
    this.legs.clear();
    this.rising.clear();
  }

  /** 재바람을 온몸으로 맞는 자리인가. 집 안과 천둥나무 밑은 괜찮다. */
  open(x: number, z: number): boolean {
    const m = this.world.map, d = this.data;
    return !!d && (m.paint.ash?.at(x, z) ?? 0) > GALE.ash && houseAt(m, x, z) < 0 && !d.lee.some((l) => gap(l, { x, z }) < l.r);
  }
  /** 재바람 속에 있다: 멀리 보지 못하고 숨이 더디 돌아온다. */
  caught(e: { x: number; z: number }): boolean {
    return this.gale > 0.5 && this.open(e.x, e.z);
  }

  step(): void {
    const w = this.world;
    if (this.data) this.blow();
    if (w.tick % 3 === 0) this.damp();
    if (this.data && w.tick % 10 === 0) {
      for (const [band, stops] of Object.entries(this.data.walks)) for (const g of w.fight.groups) if (g.band === band) this.walk(g, stops);
      for (const e of w.ents.values()) if (e.npc && !e.away && this.data.pace?.[e.npc]) this.pace(e, this.data.pace[e.npc]!);
    }
    for (const e of [...w.ents.values()]) if (e.kind === "drake") this.wing(e);
  }

  // ---- 재바람

  private blow(): void {
    const w = this.world, t = (this.clock = (this.clock + 1) % ROUND), up = GALE.calm + GALE.hush;
    this.gale = t < up ? 0 : t < up + GALE.rise ? (t - up) / GALE.rise : t < ROUND - GALE.fall ? 1 : (ROUND - t) / GALE.fall;
    if (t !== GALE.calm && t !== up) return;
    const lines = t === up ? BLOW : HUSH, n = Math.floor(w.tick / ROUND) % lines.length;
    for (const p of w.party.all()) {
      if (p.bot || (w.map.paint.ash?.at(p.x, p.z) ?? 0) < GALE.ash * 0.6) continue;
      if (!p.talk) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: lines[n], tag: "", found: false });
      w.events.push({ kind: "gale", tick: w.tick, by: p.id, on: t === up, x: p.x, y: p.y, z: p.z });
    }
  }

  // ---- 재가 된 사람들

  /** 정해진 자리를 차례로 돈다. 앞을 막고 비키지 않으면 덤빈다. */
  private walk(g: Group, stops: [number, number][]): void {
    const w = this.world, fast = this.gale > 0.5;
    for (const e of g.foes) if (e.hp > 0) e.pace = fast ? GALE.pace : g.state === "calm" ? GALE.stroll : 1;
    if (g.state !== "calm") return;
    // 싸움이 가라앉으면 하루가 처음부터 다시 시작된다
    g.tame = true;
    g.foes.forEach((e, n) => {
      if (e.hp <= 0 || e.asleep || e.lifted || e.mind!.pry) return;
      const m = e.mind!, l = this.legs.get(e.id) ?? this.legs.set(e.id, { i: (n * 2) % stops.length, wait: 0, cross: 0 }).get(e.id)!, [x, z] = stops[l.i], near = w.fight.players().filter((q) => q.hp > 0 && gap(q, e) < 1.3);
      // 가려던 자리를 누가 차지하고 있으면 그 앞에 서서 기다린다
      if (gap(e, { x, z }) > 0.8 || near.some((q) => gap(q, { x, z }) < 0.8)) {
        (m.homeX = x), (m.homeZ = z);
        const p = e.speed < 0.25 ? near[0] : undefined;
        l.cross = p ? l.cross + 10 : Math.max(0, l.cross - 5);
        if (p && l.cross === 60) w.events.push({ kind: "tell", tick: w.tick, by: w.party.lead(p).id, text: "재가 된 사람이 당신 앞에서 멈춘다. 감긴 눈이 당신이 선 자리를 본다. 비켜 달라는 뜻이다.", tag: "", found: false });
        if (p && l.cross > PATIENCE) (l.cross = 0), w.fight.engage(g, p, false);
      } else if ((l.wait -= 10) <= 0) (l.i = (l.i + 1) % stops.length), (l.wait = 60 + ((e.id * 37 + l.i * 53) % 90)), (m.homeYaw = e.yaw);
    });
  }

  /** 말 상대인 사람도 제 하루를 걷는다. 말을 걸면 멈춘다. */
  private pace(e: Ent, stops: [number, number][]): void {
    const w = this.world;
    if (e.home || e.asleep || e.lifted || w.party.all().some((q) => q.talk?.to === e.id)) return;
    const l = this.legs.get(e.id) ?? this.legs.set(e.id, { i: 0, wait: 90, cross: 0 }).get(e.id)!;
    if ((l.wait -= 10) > 0) return;
    const [x, z] = stops[l.i];
    l.i = (l.i + 1) % stops.length;
    l.wait = 120;
    e.home = { x, z, yaw: yawOf(x - e.x, z - e.z), sits: false };
    e.soreAt = w.tick - MANNERS.wait;
  }

  /** 물에 젖은 재는 굳는다. */
  private damp(): void {
    const w = this.world;
    for (const e of [...w.ents.values()]) {
      if (e.kind !== "ashen" || e.hp <= 0) continue;
      const p = w.ground.list.find((q) => q.kind === "water" && q.left !== 0 && gap(q, e) < q.r + 0.1 && Math.abs(q.y - e.y) < 0.7);
      if (p || w.wet(e) > 0.05) this.harden(e, w.ents.get(p?.by ?? 0) ?? null);
    }
  }

  private harden(e: Ent, by: Ent | null): void {
    const w = this.world, own = e.npc;
    if (own) w.fight.enlist(e, w.fight.bandOf(`ash_${own}`));
    const g = e.mind!.group, lone = g.state !== "fight" && !g.foes.some((q) => q !== e && q.hp > 0);
    w.events.push({ kind: "splash", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z });
    w.fight.harm(lone ? null : by, e, e.hp, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
    // 싸움이 끝날 때 함께 세지 않으면 여기서 준다
    if (g.state !== "fight" && !own) w.fight.bounty(e);
  }

  // ---- 용

  /** 날 수 있는가. 재를 뒤집어썼거나 재바람이 불면 땅에 붙어 있다. */
  aloft(e: Ent): boolean {
    return this.gale < 0.3 && !this.world.party.flags.has(`${e.who}_ashed`);
  }

  private wing(e: Ent): void {
    const w = this.world, flags = w.party.flags;
    if (!e.mind || e.hp <= 0 || e.hp > e.maxHp * WING.quit || !this.aloft(e) || e.swing || e.lifted || !e.who) return;
    const who = e.who;
    w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: "그만! 이 탑은 너희나 가져! …내 목소리만은 안 줘!" });
    w.fight.yields(e);
    flags.add(`${who}_fled`);
    this.fly(e);
  }

  /** 날아오르기 시작한다. */
  private fly(e: Ent): void {
    e.away = 1;
    e.home = null;
    e.prone = e.hurt = 0;
    this.rising.set(e.id, 0);
    this.world.party.flags.add(`${e.npc as Npc}_gone`);
  }

  /** 떠나는 용의 한 걸음: 걷지 않고 난다. 용이 아니면 false. */
  rise(e: Ent): boolean {
    if (!e.npc || !isWinged(PEOPLE[e.npc].kind ?? "goblin")) return false;
    const w = this.world, t = this.rising.get(e.id);
    e.input = { mx: 0, mz: 0, run: false };
    if (t === undefined) return this.fly(e), true;
    this.rising.set(e.id, t + 1);
    if (t < 12) return true;
    if (t === 12) w.events.push({ kind: "swing", tick: w.tick, by: e.id, blow: 3, x: e.x, y: e.y, z: e.z, yaw: e.yaw });
    e.grounded = false;
    // 떨어지는 힘을 이기고 점점 빨리 오른다
    e.vy = Math.min(9, 2 + (t - 12) * 0.16) + 1;
    if (t > WING.ticks) this.rising.delete(e.id), w.ents.delete(e.id);
    return true;
  }
}
