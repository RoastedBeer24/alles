// 겨누기: 기술, 밀기, 들기 · 던지기 키를 누르고 있으면 닿을 자리와 지정될 상대가 보이고, 떼면 나간다. 짧게 누르면 곧바로 나간다.

import { aimNote, type AimPlan, type HandPlan, instant, planAim, planGrab, planLeap, planShove, planToss, weighOf } from "../sim/aim";
import { costOf, formOf, SKILLS, type SkillId } from "../sim/classes";
import { type Flags, footing } from "../sim/deck";
import type { GameMap } from "../sim/map";
import { FALL_UNIT, HOIST, LEAP, liftOf, massOf, small, STATS, tossDice } from "../sim/rules";
import { reaches, slabsOf, upTo } from "../sim/wall";
import type { Action, EntityState, ThingKind, ThingState } from "../sim/types";
import { PEOPLE } from "../story/cast";
import { el } from "./dom";
import { ui } from "./scale";
import { type Act, keyJosa, settings, TOUCH } from "./settings";

/** 이보다 길게 누르면 범위가 보인다 (밀리초). */
const HOLD = 160;

const THING: Record<ThingKind, string> = { crate: "상자", barrel: "통", barrelDown: "누운 통", oil: "기름통", water: "물통", flask: "화염병", pebble: "돌멩이", vial: "회복 물약", arm: "무기", body: "몸", drum: "북", dam: "둑", cell: "우리", door: "문", shoring: "버팀목", minecart: "광차", rock: "바위", log: "통나무" };
const thingName = (t: { kind: ThingKind; variant: number }) => (t.kind === "door" && t.variant > 3 ? ["쇠격자", "금 간 벽", "풀무 바퀴", "문", "문"][(t.variant - 4) >> 1] : t.kind === "rock" && t.variant > 2 ? ["돌덩이", "돌"][t.variant - 3] : THING[t.kind]);
const nameOf = (e: EntityState) => (e.who ? PEOPLE[e.who].name : (e.hero?.name ?? STATS[e.kind].name));
/** 겨누는 동안 읽는 세상. */
export interface AimScene {
  all: EntityState[];
  things: ThingState[];
  map: GameMap;
  /** 세워진 이야기 표시. 들어 올리는 다리가 내려와 있는지 안다. */
  flags: Flags;
}

export class Aim {
  readonly root = el("div", "aim");
  private on: { act: Act; since: number } | null = null;
  private me: EntityState | null = null;
  plan: (AimPlan & { tint: string }) | null = null;

  constructor(private act: (a: Action) => void) {
    this.root.append(el("b"), el("span"), el("small"));
  }

  private hand(act: Act): act is "shove" | "grab" | "leap" {
    return act === "shove" || act === "grab" || act === "leap";
  }
  private of(act: Act): SkillId | null {
    if (this.hand(act)) return null;
    const list = this.me?.arts ?? [];
    return (act === "bonus" ? list[list.length - 1]?.id : list.slice(0, -1)[Number(act.slice(5)) - 1]?.id) ?? null;
  }
  private fire(act: Act): void {
    this.act(this.hand(act) ? { kind: act } : act === "bonus" ? { kind: "bonus" } : { kind: "skill", n: Number(act.slice(5)) - 1 });
  }

  /** 누르고 있는 기술. */
  get skill(): SkillId | null {
    return this.on && this.of(this.on.act);
  }
  /** 겨누는 중인가 (범위가 보이고 있는가). */
  get open(): boolean {
    return !!this.plan;
  }

  press(act: Act): void {
    this.cancel();
    const id = this.of(act);
    if (!this.hand(act) && (!id || instant(id))) return this.fire(act);
    this.on = { act, since: performance.now() };
  }

  /** 뗐거나, 겨누는 중에 공격 단추를 눌렀다. */
  release(act?: Act): void {
    const o = this.on;
    if (!o || (act && act !== o.act)) return;
    this.cancel();
    this.fire(o.act);
  }

  cancel(): void {
    this.on = this.plan = null;
    this.root.classList.remove("on");
  }

  /** 시험 도구에서 바로 열 수 있게 한다. */
  show(): void {
    if (this.on) this.on.since = -1e9;
  }

  update(me: EntityState, { all, things, map, flags }: AimScene, at: { x: number; z: number } | null, move: { mx: number; mz: number }, mouse: { x: number; y: number }): void {
    this.me = me;
    if (!this.on) return;
    const { act, since } = this.on, id = this.of(act), hand = this.hand(act);
    if ((!id && !hand) || me.hp <= 0 || me.talk || (me.hold && !hand) || me.lifted) return this.cancel();
    if (!at || performance.now() - since < HOLD) return;
    // 벽 너머의 것은 지정되지 않는다
    const slabs = slabsOf(map), open = (q: { x: number; y: number; z: number }) => Math.hypot(q.x - me.x, q.z - me.z) > 12 || reaches(map, slabs, me, q);
    if (act === "leap") return this.paint(...this.leaping(me, planLeap(me, at.x, at.z, map, flags)), mouse);
    if (hand) return this.paint(...(act === "shove" ? this.shoving(me, planShove(me, at.x, at.z, all.filter(open), things.filter(open), map, flags), all, things) : me.hold ? this.tossing(me, planToss(me, at.x, at.z, all, settings.opt.friendly), things, all) : this.grabbing(me, planGrab(me, at.x, at.z, all.filter(open), things.filter(open)), all, things)), mouse);
    const d = SKILLS[id!], art = me.arts.find((a) => a.id === id)!, form = formOf(id!, me.level), spot = (form.kind === "burst" && !form.one) || form.kind === "zone";
    const [ax, az] = spot ? upTo(map, slabs, me, at.x, at.z, flags) : [at.x, at.z], from = { x: ax, y: footing(map, ax, az, me.y + 1, flags), z: az };
    const plan = planAim(me, id!, ax, az, { x: move.mx, z: move.mz }, ["cone", "line", "ring", "strike"].includes(form.kind) ? all.filter((e) => e.id === me.id || open(e)) : spot ? all.filter((e) => reaches(map, slabs, from, e)) : all, settings.opt.friendly);
    const pals = plan.on.filter((q) => q.friend && !q.good).length;
    const bad = art.wait > 0.05 ? `${art.wait.toFixed(1)}초 뒤` : art.left === 0 ? "더는 쓸 수 없다" : d.cost === "slot" && me.slots[0] < costOf(art.id) ? "주문 슬롯이 모자라다" : d.cost === "ki" && me.ki[0] < costOf(art.id) ? "기가 모자라다" : plan.lost ? "겨눈 상대가 없다" : pals ? "아군이 범위 안에 있다" : "";
    this.paint(plan, d.name, aimNote(me, id!), bad, d.tint, mouse);
  }

  private shoving(me: EntityState, p: HandPlan, all: EntityState[], things: ThingState[]): [HandPlan, string, string, string, string] {
    const t = all.find((e) => e.id === p.body), k = things.find((q) => q.id === p.thing), who = t ? nameOf(t) : k ? thingName(k) : "";
    const far = p.end && (t ?? k) ? Math.hypot(p.end.x - (t ?? k)!.x, p.end.z - (t ?? k)!.z) : 0;
    const note = !who || p.need ? "" : [t && (p.odds < 1 || t.npc) && `성공 ${Math.round(p.odds * 100)}%`, p.end && p.end.drop >= FALL_UNIT ? `아래로 떨어진다 (${Math.floor(p.end.drop / FALL_UNIT)}d6)` : p.end && far < 0.2 ? "바로 막힌다" : `${far.toFixed(1)}칸 밀린다`, t?.npc && "싫어할 것이다"].filter(Boolean).join(" · ");
    const bad = p.need ? `너무 무겁다 (근력 ${p.need} 필요)` : me.hold ? "손에 든 것이 있다" : me.bonusWait > 0.05 ? `${me.bonusWait.toFixed(1)}초 뒤` : p.lost ? "밀 것이 없다" : t?.who && PEOPLE[t.who].stuck ? "묶여 있어 밀리지 않는다" : "";
    return [p, who ? `밀기: ${who}` : "밀기", note, bad, "#ffd9a0"];
  }

  private leaping(me: EntityState, p: HandPlan & { far: number }): [HandPlan, string, string, string, string] {
    const d = Math.hypot(p.end!.x - me.x, p.end!.z - me.z), hot = me.mode === "combat", heavy = me.hold && !small(me.hold);
    const note = [`${d.toFixed(1)} / ${p.far.toFixed(1)}칸`, p.end!.drop >= FALL_UNIT && !me.buffs.some((b) => b.id === "stride") && `아래로 떨어진다 (${Math.floor(p.end!.drop / FALL_UNIT)}d6)`].filter(Boolean).join(" · ");
    return [p, "도약", note, heavy ? "손에 든 것이 있다" : hot && me.bonusWait > 0.05 ? `${me.bonusWait.toFixed(1)}초 뒤` : hot && me.stamina < LEAP.cost ? "숨이 모자라다" : p.lost ? "바로 앞이 막혔다" : "", "#a8dcf4"];
  }

  private grabbing(me: EntityState, p: HandPlan, all: EntityState[], things: ThingState[]): [HandPlan, string, string, string, string] {
    const t = all.find((e) => e.id === p.body), k = things.find((q) => q.id === p.thing), who = t ? nameOf(t) : k ? thingName(k) : "";
    const load = t ? weighOf(t) : k ? massOf(k) : 0, live = !!t && t.hp > 0, can = liftOf(me.hero?.abil.str ?? 10, me.buffs.some((b) => b.id === "rage" || b.id === "might"));
    const note = who ? [live && (t!.foe || t!.npc) && `성공 ${Math.round(p.odds * 100)}%`, `무게 ${load} / ${can}`, live && t!.npc && "싫어할 것이다"].filter(Boolean).join(" · ") : "";
    const bad = p.need ? `너무 무겁다 (근력 ${p.need} 필요)` : live && me.bonusWait > 0.05 ? `${me.bonusWait.toFixed(1)}초 뒤` : p.lost ? "들 것이 없다" : "";
    return [p, who ? `들기: ${who}` : "들기", note, bad, "#ffd9a0"];
  }

  private tossing(me: EntityState, p: HandPlan, things: ThingState[], all: EntityState[]): [HandPlan, string, string, string, string] {
    const k = things.find((t) => t.by === me.id), body = me.hold === "body" ? all.find((e) => e.lifted && Math.hypot(e.x - me.x, e.z - me.z) < 0.3) : undefined, kg = body ? weighOf(body) : 0;
    const str = me.hero ? Math.max(0, Math.floor((me.hero.abil.str - 10) / 2)) : 0, dice = me.hold === "flask" ? "1d6 불" : me.hold === "pebble" ? "소리로 주의를 끈다" : me.hold === "vial" ? "모두 2d4+2 회복" : `${(k ? tossDice(k) : kg > 150 ? HOIST.huge : kg > 70 ? HOIST.heavy : HOIST.dice).join("d")}${str ? `+${str}` : ""} 물리`;
    return [p, `던지기: ${k ? thingName(k) : THING[me.hold!]}`, `${Math.hypot(p.end!.x - me.x, p.end!.z - me.z).toFixed(1)} / ${me.toss.toFixed(1)}칸 · ${dice}`, p.on.some((q) => q.friend) ? "아군이 범위 안에 있다" : "", "#ffd9a0"];
  }

  private paint(plan: AimPlan, title: string, text: string, bad: string, tint: string, mouse: { x: number; y: number }): void {
    this.plan = { ...plan, tint };
    const stop = settings.short(settings.key("parry"));
    const [name, note, tip] = [...this.root.children] as HTMLElement[];
    name.textContent = title;
    note.textContent = text;
    tip.textContent = bad || (TOUCH ? "끌어서 겨누고, 떼면 쓴다" : `떼면 쓴다 · ${stop}${keyJosa(stop, "으로", "로")} 그만두기`);
    this.root.classList.add("on");
    this.root.classList.toggle("bad", !!bad);
    const at = ui.at(mouse);
    this.root.style.transform = `translate(${Math.min(ui.w - 210, at.x + 22)}px, ${Math.min(ui.h - 80, at.y + 14)}px)`;
  }
}
