// 파도 메아리 동굴의 장치: 때마다 차고 빠지는 물과 메아리, 레일 위의 광차, 고인 가스, 파도에 일어나는 죽은 이들, 쇠를 먹는 벌레,
// 풀무의 바퀴, 별의 불, 긴 휴식마다 다가오는 의식 (docs/act1/mine.md).
// 자리는 맵이 적고(MapWorks.mine), 여기서는 언제 어떻게 움직이는지만 정한다. works.ts가 틱마다 부른다.

import { PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import type { Group } from "./fight";
import { heightAt } from "./map";
import { MASS, PHYS } from "./rules";
import type { Thing } from "./things";
import { DT } from "./types";
import { yawOf, type Ent, type World } from "./world";

interface Spot { x: number; z: number }
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);
const ease = (k: number) => k * k * (3 - 2 * k);

/** 파도의 한 바퀴 (틱): 잠잠하다가, 물이 빠지고, 두 번 울리며 밀려와, 차 있다가, 쓸려 나간다. */
export const TIDE = { calm: 1650, draw: 150, rise: 120, hold: 300, ebb: 240, first: 900,
  /** 둘째 울림이 돌아오기까지. */
  echo: 48,
  /** 빠졌을 때의 깊이, 찼을 때의 높이. 불을 키우면 더 자주, 더 높이 온다. */
  low: -0.25, high: 0.72, fed: 0.84, hurry: 0.5,
  /** 물살이 틱마다 미는 힘, 밀려올 때의 근력 내성과 피해. */
  force: 0.013, drag: 0.009, dc: 12, dice: [1, 6] as [number, number] };
/** 파도에 일어나는 두 패. */
const DEAD = ["delvers", "raiders"];
/** 광차: 미끄러지는 정도, 멎어 있을 수 있는 비탈, 가장 빠른 속도, 밀며 올라탈 때의 속도, 태운 사람이 서는 높이. */
export const CART = { grip: 0.13, hold: 0.02, top: 8.5, kick: 4, deck: 0.34, /** 쇠로 된 모서리는 벽을 쪼갠다. */ ram: 2.7, reach: 1.35, nose: 0.62 };
/** 풀무의 바퀴: 닿는 거리와 피해. */
const FAN = { r: 1.35, dice: [2, 6] as [number, number], every: 14, push: 2 };
/** 별의 불이 주문을 키우는 거리. */
const STAR = 8;

const DRAW = ["횃불이 모두 못 쪽으로 눕는다. 바닥의 물이 소리 없이 빠져나간다.", "젖은 바닥이 드러난다. 산이 숨을 들이쉰다.", "물이 못으로 물러간다. 곧 돌아온다는 뜻이다."];
const BOOM = ["파도 소리가 두 번 울린다. 바다는 나흘 길이나 떨어져 있다.", "쿵. 그리고 한 박자 뒤에, 쿵. 뼛속까지 같은 소리가 두 번 지난다.", "소리가 온 벽을 돌아 두 번 돌아온다. 그동안은 제 발소리도 들리지 않는다."];
/** 울림이 지날 때 단 위의 사람들이 하는 말. */
const HUSH: Partial<Record<string, string[]>> = {
  emil: ["…기다려요. 산이 말하는 중이니까.", "두 번. 언제나 두 번이에요."],
  renka: ["발밑 봐! 물 들어온다!", "횃불 지켜! 하나도 꺼뜨리지 마!"],
  ella: ["엄마야. …아니, 짐은 놀라지 않았노라.", "이 소리에 맞춰서 대사를 하라고요?"],
};

/** 긴 휴식이 끝났다. 동굴을 한 번이라도 본 뒤부터 의식이 하루씩 다가온다. 알릴 말을 돌려준다. */
export function mineDawn(flags: Set<string>): string | null {
  if (!flags.has("mine_in")) return null;
  // 끝난 자리를 지키는 사람은 없다
  // 지키기로 한 문은 떠난 뒤에 닫힌다
  if (flags.has("star_kept") && flags.has("seal_open")) flags.delete("seal_open"), flags.add("seal_shut");
  if (["rite_over", "rite_done", "seal_open", "star_done"].some((f) => flags.has(f))) {
    flags.delete("stage_rowan");
    return flags.add("rite_left"), flags.add("ella_gone"), null;
  }
  const day = ["mine_1", "mine_2", "mine_3"].find((f) => !flags.has(f));
  if (!day) return null;
  flags.add(day);
  if (day === "mine_1") return "밤새 동쪽 산에서 못 박는 소리가 났다. 파도 동굴의 단을 짓는 소리다. 아직 이틀은 걸릴 것 같다.";
  if (day === "mine_2") return flags.add("rite_soon"), "망치 소리가 그쳤다. 파도 동굴의 의식은 내일이다. 하룻밤을 더 쉬면 당신 없이 치러진다.";
  for (const f of ["rite_done", "crowned", "rite_left", "ella_gone"]) flags.add(f);
  flags.delete("stage_rowan");
  return "새벽에 산이 한 번 울렸다. 아침에는 소문이 먼저 와 있다. 봉인의 문이 열렸고, 네버윈터에 왕이 돌아왔다고 한다.";
}
/** 앞 지역에서 맺은 사이가 찾아온다. 앞에 적힌 사람부터, 한 번에 한 사람만. any 가운데 하나라도 있었고 not이 없어야 온다. */
export const CALLS: { who: Npc; any: string[]; not: string[] }[] = [
  { who: "irsas", any: ["irsas_owes"], not: ["irsas_dead", "irsas_scared"] },
  { who: "karga", any: ["karga_ally", "horde_word", "tor_peace"], not: ["karga_dead"] },
  { who: "grun", any: ["grun_ally", "grun_fed"], not: ["grun_dead"] },
  { who: "urg", any: ["urg_deal"], not: ["urg_dead"] },
  { who: "idris", any: ["town_free", "idris_fear"], not: ["idris_dead"] },
  { who: "felik", any: ["felik_met"], not: ["felik_dead"] },
];
const called = (who: string) => `call_${who}`;
/** 동굴에 들어설 때 정해지는 것: 넘겨진 로완은 의식이 끝날 때까지 단상에 서 있다. */
export function mineEnter(flags: Set<string>): void {
  if (flags.has("rowan_given") && !["rowan_dead", "rowan_in", "rowan_camp", "rite_left", "rite_over"].some((f) => flags.has(f))) flags.add("stage_rowan");
}
/** 대본이 읽는 것 가운데 이 규칙이 세우는 것. */
export const MINE_FLAGS = ["mine_1", "mine_2", "mine_3", "rite_soon", "rite_done", "crowned", "rite_left", "gas_burnt", "guards_bare", "camp_raided", "wit_dead", "seal_shut", ...CALLS.map((c) => called(c.who)), "stage_rowan"];

interface Run { rail: string; s: number; v: number; by: number }

export class Mine {
  private clock = TIDE.first;
  /** 지금의 수면이 평소보다 높은 만큼. */
  swell = 0;
  /** 울림이 지나는 중이다: 다른 소리는 들리지 않는다. */
  loud = false;
  /** 파도가 와 있어 죽은 이들이 일어나 있다. */
  awake = false;
  private runs = new Map<number, Run>();
  private stirred = new Set<Group>();
  private gone = new Set<number>();
  private lengths = new Map<string, number[]>();
  private up = false;
  private vents = 0;
  private fresh = true;

  constructor(private world: World) {}

  private get data() {
    return this.world.map.works?.mine;
  }

  reset(): void {
    this.clock = TIDE.first;
    this.swell = 0;
    this.loud = this.awake = false;
    this.runs.clear();
    this.stirred.clear();
    this.gone.clear();
    this.lengths.clear();
    this.vents = 0;
    this.fresh = true;
  }

  step(): void {
    const w = this.world, d = this.data;
    if (!d) return void (this.swell = 0);
    if (this.fresh) this.settle();
    this.tide();
    if (this.swell !== 0) this.current();
    this.fan();
    if (w.tick % 10 === 0) {
      this.dead();
      this.vapor();
      this.gnaw();
      this.call();
    }
  }

  private settle(): void {
    const w = this.world, d = this.data!, flags = w.party.flags;
    this.fresh = false;
    if (!flags.has("gas_burnt") && !flags.has("gas_clear")) for (const [x, z, r] of d.gas) w.ground.add("poison", x, z, r, -1, 0);
    this.vents = w.ground.list.filter((p) => p.kind === "poison" && p.left < 0).length;
    // 이미 쓰러뜨린 이들은 다시 일어나지 않는다
    for (const g of w.fight.groups) if (this.dying(g.band)) for (const e of g.foes) if (e.hp <= 0) this.gone.add(e.id);
  }

  /** 대장간에 한 번 들어선 뒤에 한 사람, 불을 정한 뒤에 또 한 사람이 온다. 앞에 온 사람과 이야기를 마쳐야 다음이 온다. */
  private call(): void {
    const w = this.world, flags = w.party.flags, came = CALLS.filter((c) => flags.has(called(c.who)));
    if (!flags.has(came.length ? "star_done" : "forge_in") || came.length > 1 || came.some((c) => !flags.has(`met_${c.who}`))) return;
    const next = CALLS.find((c) => !came.includes(c) && c.any.some((f) => flags.has(f)) && !c.not.some((f) => flags.has(f)));
    if (!next) return;
    flags.add(called(next.who));
    w.arrive();
    const e = [...w.ents.values()].find((q) => q.npc === next.who);
    if (e) w.events.push({ kind: "tell", tick: w.tick, by: w.party.all().find((p) => !p.bot)?.id ?? 0, text: "홀 쪽에서 발소리가 난다. 이 굴의 것이 아닌, 아는 발소리다.", tag: "", found: false });
  }

  // ---- 파도

  private tide(): void {
    const w = this.world, flags = w.party.flags;
    if (flags.has("star_slept")) return void ((this.loud = this.awake = false), (this.swell += (0 - this.swell) * 0.03), Math.abs(this.swell) < 0.01 && (this.swell = 0));
    const fed = flags.has("star_fed"), high = fed ? TIDE.fed : TIDE.high, calm = Math.round(TIDE.calm * (fed ? TIDE.hurry : 1));
    const a = calm + TIDE.draw, b = a + TIDE.rise, c = b + TIDE.hold, end = c + TIDE.ebb;
    const t = (this.clock = (this.clock + 1) % end);
    this.swell = t < calm ? 0 : t < a ? TIDE.low * ease((t - calm) / TIDE.draw) : t < b ? TIDE.low + (high - TIDE.low) * ease((t - a) / TIDE.rise) : t < c ? high : high * (1 - ease((t - c) / TIDE.ebb));
    this.loud = t >= a && t < c;
    this.awake = t >= a && !flags.has("dead_rest");
    const n = Math.floor(w.tick / 600);
    if (t === calm) this.tell("draw", DRAW[n % DRAW.length]);
    else if (t === a) this.tell("boom", BOOM[n % BOOM.length]), this.crash(high), this.gasp(n);
    else if (t === a + TIDE.echo) this.tell("boom", null);
    else if (t === c) this.tell("ebb", null);
  }

  private tell(phase: "draw" | "boom" | "ebb", text: string | null): void {
    const w = this.world, d = this.data!;
    for (const p of w.party.all()) {
      if (p.bot) continue;
      const near = Math.hypot((p.x - d.pool.x) / d.pool.rx, (p.z - d.pool.z) / d.pool.rz) < 1.35;
      if (text && near && !p.talk) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text, tag: "", found: false });
      w.events.push({ kind: "tide", tick: w.tick, by: p.id, phase, near, x: p.x, y: p.y, z: p.z });
    }
  }

  /** 울림이 지날 때 곁의 사람들이 한마디씩 한다. */
  private gasp(n: number): void {
    const w = this.world;
    for (const e of w.ents.values()) {
      const says = e.npc ? HUSH[e.npc] : undefined;
      if (says && !e.away && !e.talk && w.party.all().some((p) => gap(p, e) < 14)) return void w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: says[n % says.length] });
    }
  }

  /** 밀려오는 앞머리가 낮은 데 선 사람을 넘어뜨린다. */
  private crash(high: number): void {
    const w = this.world;
    for (const e of [...w.ents.values()]) {
      if (e.hp <= 0 || e.lifted || e.aboard || !e.grounded || this.dying(e.mind?.group.band) || w.map.waterLevel! + high - e.y < 0.42) continue;
      if (e.npc) continue;
      const s = w.fight.cast.save(e, "str", TIDE.dc), [dx, dz] = this.away(e);
      if (s.ok) continue;
      w.fight.harm(null, e, w.fight.dice.roll(...TIDE.dice), "물리", { ...s, dc: TIDE.dc, dx, dz, push: 0 });
      if (e.hp > 0) w.fight.cast.topple(e);
    }
  }

  private away(p: Spot): [number, number] {
    const d = this.data!.pool, x = (p.x - d.x) / d.rx, z = (p.z - d.z) / d.rz, l = Math.hypot(x, z) || 1;
    return [x / l, z / l];
  }

  /** 차오를 때는 못에서 밖으로, 빠질 때는 못으로 민다. 뜨는 것은 함께 오르내린다. */
  private current(): void {
    const w = this.world, t = this.clock, end = TIDE.rise + TIDE.hold + TIDE.ebb, fed = w.party.flags.has("star_fed"), a = Math.round(TIDE.calm * (fed ? TIDE.hurry : 1)) + TIDE.draw;
    const dir = t < a ? -0.4 : t < a + TIDE.rise ? 1 : t >= a + end - TIDE.ebb ? -1 : 0;
    if (dir) for (const e of w.ents.values()) {
      const deep = e.hp > 0 && e.grounded && !e.lifted && !e.aboard && !e.npc ? w.wet(e) : 0;
      if (deep < 0.12) continue;
      const [x, z] = this.away(e), k = (dir > 0 ? TIDE.force : TIDE.drag) * dir * Math.min(1, deep / 0.5) * Math.min(1.4, 170 / w.fight.weigh(e));
      e.kx += x * k;
      e.kz += z * k;
    }
    w.things.float(dir ? (p) => { const [x, z] = this.away(p); return [x * dir, z * dir]; } : null);
    if (w.tick % 6 === 0) w.ground.drown();
  }

  // ---- 파도에 일어나는 이들

  dying(band: string | undefined): boolean {
    return !!this.data && !!band && DEAD.includes(band);
  }

  /** 죽은 이들은 저희끼리, 그리고 산 사람의 무리와 싸운다. */
  rivals(g: Group, h: Group): boolean {
    const a = this.dying(g.band), b = this.dying(h.band);
    if (!a && !b) return false;
    return a && b ? g.band !== h.band && this.awake : this.awake && (a ? h : g).band !== "rust";
  }

  /** 누운 뼈를 건드렸다. */
  rouse(g: Group): void {
    if (!this.dying(g.band)) return;
    // 건드린 무리만 일어난다. 멀리 누운 같은 패는 그대로 잔다
    this.stirred.add(g);
    for (const e of g.foes) if (e.hp > 0) this.stand(e);
  }

  /** 일행의 손에 쓰러진 이는 다시 일어나지 않는다. */
  fallen(e: Ent, by: Ent | null): void {
    if (!this.dying(e.mind?.group.band)) return;
    if (by && !by.mind) this.gone.add(e.id);
    else e.spoils = null;
  }
  laid(g: Group): void {
    for (const e of g.foes) this.gone.add(e.id);
  }

  private stand(e: Ent): void {
    e.mind!.doze = false;
    e.resting = 0;
  }

  private dead(): void {
    const w = this.world, f = w.fight, flags = w.party.flags, rose = this.awake && !this.up;
    this.up = this.awake;
    if (flags.has("dead_rest")) return void DEAD.forEach((b) => f.dismiss(b));
    for (const g of f.groups) {
      if (!this.dying(g.band)) continue;
      if (g.state !== "fight") this.stirred.delete(g);
      const up = this.awake || this.stirred.has(g);
      for (const e of g.foes) {
        if (up && e.hp <= 0 && this.awake && !this.gone.has(e.id) && !e.lifted) Object.assign(e, { hp: e.maxHp, downFor: 0, spoils: null, act: "none", actT: 0, wary: 0 });
        if (e.hp <= 0) continue;
        if (up) e.mind!.doze && this.stand(e);
        else if (!e.lifted) {
          if (!e.mind!.doze) (e.mind!.homeX = e.x), (e.mind!.homeZ = e.z), (e.mind!.homeYaw = e.yaw), (e.swing = null), (e.aim = null);
          (e.mind!.doze = true), (e.resting = 1), (e.wary = 0);
        }
      }
      if (!up && g.state === "fight") f.lull(g);
      if (this.awake) this.assault(g);
      // 일어나면 마주 누워 있던 패를 향해 걸어간다
      if (rose && g.state === "calm") {
        const mid = (h: Group) => { const l = h.foes.filter((e) => e.hp > 0); return l.length ? { x: l.reduce((n, e) => n + e.x, 0) / l.length, z: l.reduce((n, e) => n + e.z, 0) / l.length } : null; };
        const here = mid(g), foe = here && f.groups.filter((h) => h.band !== g.band && this.dying(h.band)).flatMap((h) => mid(h) ?? []).sort((a, b) => gap(a, here) - gap(b, here))[0];
        if (foe && gap(foe, here) < 26) f.summon(g, { ...foe, y: w.floor(foe.x, foe.z) } as Ent);
      }
    }
  }

  /** 죽은 이들이 산 사람의 자리에 들이닥쳤다. */
  private assault(g: Group): void {
    const w = this.world, f = w.fight, foes = g.foes.filter((e) => e.hp > 0);
    for (const e of [...w.ents.values()]) {
      const who = e.npc, p = who ? PEOPLE[who] : null;
      if (!p || e.away || !foes.some((q) => gap(q, e) < 8 && f.sees(q, e))) continue;
      if (p.side === "witness") w.party.flags.add("wit_dead");
      if (!p.band || e.talk || w.party.all().some((q) => q.talk?.to === e.id)) continue;
      w.party.flags.add("camp_raided");
      const h = f.bandOf(p.band);
      f.enlist(e, h);
      f.clash(g, h);
    }
  }

  // ---- 가스

  /** 고인 가스가 반 넘게 타 버렸으면 막장이 열린다. 풀무의 바람을 돌리면 흩어진다. */
  private vapor(): void {
    const w = this.world, flags = w.party.flags;
    if (!this.vents) return;
    const left = w.ground.list.filter((p) => p.kind === "poison" && p.left < 0);
    if (flags.has("gas_clear")) for (const p of left) p.left = 1;
    else if (left.length <= this.vents / 2) flags.add("gas_burnt"), w.works.swap();
    if (flags.has("gas_clear") || flags.has("gas_burnt")) this.vents = 0;
  }

  // ---- 풀무의 바퀴

  /** 돌고 있는 바퀴에 다가서면 날개에 얻어맞는다. */
  private fan(): void {
    const w = this.world, d = this.data!.fan;
    if (w.tick % FAN.every || w.party.flags.has(d.flag)) return;
    const y = heightAt(w.map, d.x, d.z);
    for (const e of [...w.ents.values()]) {
      const l = gap(e, d);
      if (e.hp <= 0 || e.npc || e.lifted || e.safe || l > FAN.r || Math.abs(e.y - y) > 1.2) continue;
      w.fight.harm(null, e, w.fight.dice.roll(...FAN.dice), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: (e.x - d.x) / (l || 1), dz: (e.z - d.z) / (l || 1), push: FAN.push });
    }
  }

  /** 별의 불 곁에서 쓴 주문은 크게 번진다. */
  starry(p: Spot): boolean {
    const d = this.data;
    return !!d && !this.world.party.flags.has("star_slept") && gap(p, d.star) < STAR;
  }

  // ---- 쇠를 먹는 벌레

  /** 못을 물려 주면 뒤를 따라다니며 쇠붙이를 먹는다. */
  private gnaw(): void {
    const w = this.world, f = w.fight, flags = w.party.flags;
    if (!flags.has("rust_lured")) return;
    const lead = w.party.all().find((p) => !p.bot && p.hp > 0);
    for (const g of f.groups) {
      if (g.band !== "rust" || g.state === "fight") continue;
      g.tame = true;
      g.foes.forEach((e, i) => {
        if (e.hp <= 0 || e.lifted) return;
        const m = e.mind!, iron = [...w.things.all.values()].find((t) => t.kind === "door" && !t.open && t.variant === 4 && gap(t, e) < 5);
        if (iron && gap(iron, e) < 1.5) return (e.yaw = yawOf(iron.x - e.x, iron.z - e.z)), w.things.hurt(iron, 4, e.id, 0, 0);
        const at = iron ?? lead;
        if (!at || (!iron && gap(at, e) > 26)) return;
        const l = gap(at, e) || 1, far = iron ? 0.8 : 1.9 + i * 0.8;
        // 쇠에는 입이 닿는 데까지 다가선다
        if (l > far + (iron ? 0.6 : 0.8)) (m.homeX = at.x + ((e.x - at.x) / l) * far), (m.homeZ = at.z + ((e.z - at.z) / l) * far);
        if (l > 6) f.march(e, m.homeX, m.homeZ);
      });
      // 갑옷 입은 사람들 곁을 지나가면 갑옷이 남아나지 않는다
      for (const e of w.ents.values()) {
        if (e.hp <= 0 || !e.who || e.bot || PEOPLE[e.who].side !== "hired" || e.buffs.has("rust") || !g.foes.some((q) => q.hp > 0 && gap(q, e) < 3.4)) continue;
        f.cast.put(g.foes[0], e, "rust", 54000);
        flags.add("guards_bare");
        w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: ["내 투구! 투구가 과자처럼 부서져!", "떼! 이거 떼! 품삯보다 비싼 갑옷이야!", "…왜 갑자기 시원하지?"][e.id % 3] });
      }
    }
  }

  // ---- 광차

  private line(rail: string): [number, number][] {
    return this.data!.rails[rail];
  }
  private marks(rail: string): number[] {
    let m = this.lengths.get(rail);
    if (!m) {
      m = [0];
      const l = this.line(rail);
      for (let i = 1; i < l.length; i++) m.push(m[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]));
      this.lengths.set(rail, m);
    }
    return m;
  }
  /** 길을 따라 s만큼 간 자리와 방향. */
  private spot(rail: string, s: number): { x: number; z: number; dx: number; dz: number } {
    const m = this.marks(rail), l = this.line(rail);
    let i = 1;
    while (i < l.length - 1 && m[i] < s) i++;
    const d = m[i] - m[i - 1] || 1e-6, k = Math.max(0, Math.min(1, (s - m[i - 1]) / d)), dx = l[i][0] - l[i - 1][0], dz = l[i][1] - l[i - 1][1];
    return { x: l[i - 1][0] + dx * k, z: l[i - 1][1] + dz * k, dx: dx / d, dz: dz / d };
  }

  /** (dx, dz)로 초속 v만큼 떠밀렸다. 레일이 가는 쪽으로만 구른다. 구르기 시작했으면 true. */
  shove(t: Thing, dx: number, dz: number, v: number, by: number, drive = false): boolean {
    if (!this.data) return false;
    let best: Run | null = null, most = 0.12;
    for (const rail of Object.keys(this.data.rails)) {
      const m = this.marks(rail), l = this.line(rail);
      for (let i = 1; i < l.length; i++) {
        const [ax, az] = l[i - 1], ex = l[i][0] - ax, ez = l[i][1] - az, len = m[i] - m[i - 1] || 1e-6, k = Math.max(0, Math.min(1, ((t.x - ax) * ex + (t.z - az) * ez) / (len * len))), off = Math.hypot(ax + ex * k - t.x, az + ez * k - t.z);
        if (off > 0.7) continue;
        const along = (ex * dx + ez * dz) / len, s = m[i - 1] + len * k, room = along > 0 ? this.next(rail, 1) || s < m.at(-1)! - 0.2 : this.next(rail, 0) || s > 0.2;
        const good = Math.abs(along) - off * 0.4;
        if (room && good > most) (most = good), (best = { rail, s, v: (drive ? Math.sign(along) : along) * v, by });
      }
    }
    if (!best || Math.abs(best.v) < 0.35) return false;
    const w = this.world;
    this.runs.set(t.id, best);
    w.things.board(t);
    Object.assign(t, { state: "slide", by, met: 0, thrown: false });
    w.events.push({ kind: "knock", tick: w.tick, by, what: t.kind, x: t.x, y: t.y, z: t.z, dx, dz });
    return true;
  }

  /** 길의 끝(end 1)이나 처음(end 0)에 이어진 길. 갈림목은 손잡이가 놓인 쪽으로 이어진다. */
  private next(rail: string, end: 0 | 1): string | null {
    for (const j of this.data!.joints) {
      if (end && j.from === rail) return this.world.party.flags.has(j.flag) ? j.on : j.off;
      if (!end && (j.on === rail || j.off === rail)) return j.from;
    }
    return null;
  }

  /** 레일 위를 구르는 한 틱. things.ts가 부른다. 구르는 중이 아니면 false. */
  roll(t: Thing): boolean {
    const w = this.world, r = this.runs.get(t.id);
    if (!r) return false;
    const y = (s: number) => { const p = this.spot(r.rail, s); return heightAt(w.map, p.x, p.z); };
    const slope = (y(r.s + 0.5) - y(r.s - 0.5)) / 1, was = r.v;
    r.v -= slope * PHYS.gravity * DT * 0.7;
    r.v = Math.sign(r.v) * Math.min(CART.top, Math.max(0, Math.abs(r.v) - CART.grip * DT));
    // 비탈에서 뒤로 되구르기 시작하는 순간에는 멎지 않는다
    if (Math.abs(r.v) < 0.1 && Math.abs(slope) < CART.hold) return this.stop(t, 0), true;
    if (was && !r.v) r.v = -Math.sign(slope) * 0.12;
    r.s += r.v * DT;
    const len = this.marks(r.rail).at(-1)!;
    if (r.s > len || r.s < 0) {
      const end = r.s > len ? 1 : 0, to = this.next(r.rail, end);
      if (!to) return (r.s = end ? len : 0), this.hit(t, r), true;
      const over = end ? r.s - len : r.s;
      r.rail = to;
      r.s = end ? over : this.marks(to).at(-1)! + over;
    }
    const at = this.spot(r.rail, r.s), way = Math.sign(r.v) || 1, dx = at.dx * way, dz = at.dz * way, fast = Math.abs(r.v);
    (t.vx = dx * fast), (t.vz = dz * fast);
    // 앞을 막은 것
    const nx = at.x + dx * CART.nose, nz = at.z + dz * CART.nose, base = heightAt(w.map, at.x, at.z), wall = w.blocker(nx, nz, base + 0.05);
    if (wall && wall.thing !== t.id) {
      const other = wall.thing ? w.things.all.get(wall.thing) : null;
      if (!other || !w.things.batter(other, dx, dz, fast, MASS.minecart * (other.kind === "door" ? CART.ram : 1), r.by)) return this.hit(t, r), true;
      r.v *= 0.8;
    }
    (t.x = at.x), (t.z = at.z), (t.y = base), (t.yaw = Math.atan2(-at.dz, at.dx)), (t.spin += r.v * DT * 5);
    if (fast > 1.4) for (const e of [...w.ents.values()]) {
      if (e.hp <= 0 || e.lifted || e.aboard || e.safe || (e.npc && !(w.ents.get(r.by) && !w.ents.get(r.by)!.mind)) || Math.hypot(e.x - t.x, e.z - t.z) > 0.85 || Math.abs(e.y - t.y) > 0.8 || (e.x - t.x) * dx + (e.z - t.z) * dz < -0.2 || (e.id === r.by && fast < 4)) continue;
      if (t.met === e.id && w.tick % 20) continue;
      t.met = e.id;
      // 비스듬히 튕겨 내 레일 옆으로 보낸다
      const side = Math.sign((e.x - t.x) * -dz + (e.z - t.z) * dx) || 1;
      w.fight.ram(r.by, e, dx * 0.7 - dz * side * 0.7, dz * 0.7 + dx * side * 0.7, fast, MASS.minecart);
      r.v *= 0.93;
    }
    w.things.carry(t);
    for (const e of w.ents.values()) if (e.aboard === t.id) this.seat(e, t);
    if (w.tick % 9 === 0 && fast > 2) w.events.push({ kind: "trundle", tick: w.tick, by: r.by, x: t.x, y: t.y, z: t.z, v: fast });
    return true;
  }

  private seat(e: Ent, t: Thing): void {
    if (e.hp <= 0 || e.lifted || !e.grounded) return void (e.aboard = 0);
    (e.x = t.x), (e.z = t.z), (e.y = e.peak = t.y + CART.deck), (e.vy = 0), (e.kx = e.kz = 0);
  }

  /** 무엇에 들이받고 멎었다. 탄 사람과 실은 것은 앞으로 쏟아진다. */
  private hit(t: Thing, r: Run): void {
    const w = this.world, v = Math.abs(r.v);
    w.events.push({ kind: "knock", tick: w.tick, by: r.by, what: t.kind, x: t.x, y: t.y, z: t.z, dx: t.vx / (v || 1), dz: t.vz / (v || 1) });
    if (v > 3) w.fight.alarm(t, 14);
    this.stop(t, v);
  }

  private stop(t: Thing, v: number): void {
    const w = this.world, { vx, vz } = t, l = Math.hypot(vx, vz) || 1;
    this.runs.delete(t.id);
    w.things.unload(t, v > 1.5 ? 0.75 : 0);
    for (const e of [...w.ents.values()]) {
      if (e.aboard !== t.id) continue;
      this.leave(e, vx / l, vz / l);
      if (v > 4.5) w.fight.harm(null, e, w.fight.dice.d(6), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: vx / l, dz: vz / l, push: 0.8 }), e.hp > 0 && w.fight.cast.topple(e);
    }
  }

  /** 곁의 광차. 멎어 있고 탈 사람이 없어야 한다. */
  cart(p: Ent): Thing | null {
    if (!this.data || !p.grounded) return null;
    let best: Thing | null = null;
    for (const t of this.world.things.all.values()) if (t.kind === "minecart" && t.state === "rest" && Math.abs(t.y - p.y) < 0.8 && gap(t, p) < CART.reach && (!best || gap(t, p) < gap(best, p))) best = t;
    return best;
  }

  /** 광차를 밀면서 올라탄다. 서 있던 쪽의 반대로 구른다. */
  ride(p: Ent, t: Thing): void {
    const l = gap(p, t) || 1, dx = (t.x - p.x) / l, dz = (t.z - p.z) / l;
    if (!this.shove(t, dx, dz, CART.kick, p.id, true)) return void this.world.events.push({ kind: "refuse", tick: this.world.tick, by: p.id, why: "stuck" });
    (p.swing = null), (p.roll = 0);
    p.aboard = t.id;
    p.yaw = yawOf(dx, dz);
    this.seat(p, t);
  }

  /** 옆으로 내려선다. */
  leave(e: Ent, dx = 0, dz = 0): void {
    const w = this.world, t = w.things.all.get(e.aboard);
    e.aboard = 0;
    if (!t) return;
    const face = dx || dz ? Math.atan2(dx, dz) : Math.atan2(Math.sin(t.yaw + Math.PI / 2), Math.cos(t.yaw + Math.PI / 2));
    for (const far of [0.95, 1.3]) for (const turn of [Math.PI / 2, -Math.PI / 2, 0.8, -0.8, 0, Math.PI, 2.4, -2.4]) {
      const x = t.x + Math.sin(face + turn) * far, z = t.z + Math.cos(face + turn) * far, y = w.floor(x, z);
      if (Math.abs(y - t.y) < 0.6 && w.clear(x, z, y)) return void ((e.x = x), (e.z = z), (e.y = e.peak = y), (e.grounded = true));
    }
  }

  /** 탄 사람이 뛰어내렸거나 광차가 사라졌다. 아직 타고 있으면 true. */
  aboard(e: Ent): boolean {
    const w = this.world, t = w.things.all.get(e.aboard), r = t && this.runs.get(t.id);
    if (t && r && e.grounded && e.hp > 0 && e.hurt <= 0) return true;
    // 달리던 힘이 남는다
    if (t && r) (e.kx = t.vx * DT * 0.7), (e.kz = t.vz * DT * 0.7), !e.grounded || this.leave(e);
    e.aboard = 0;
    return false;
  }
}
