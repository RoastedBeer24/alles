// 기술이 닿을 자리와 맞을 상대를 미리 셈한다. 화면의 조준 표시가 쓴다. 규칙은 cast.ts와 같다.

import { PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { type BuffId, type Form, formOf, SKILLS, type SkillId } from "./classes";
import { perksOf } from "./growth";
import { type Hero, RACES } from "./hero";
import { type Gear, ITEMS, sheetOf } from "./items";
import { type Flags, footing } from "./deck";
import { type GameMap, heightAt, inBounds, solidTop } from "./map";
import { FALL_UNIT, fixed, heft, HOIST, isBig, LEAP, liftOf, massOf, NOISE, PHYS, SHOVE, shoveOf, small, SPLASH, THROW, WEIGHT } from "./rules";
import type { EntityState, Kind, ThingKind, ThingState } from "./types";

export interface AimShape {
  kind: "circle" | "cone" | "line";
  x: number;
  z: number;
  /** 원은 반지름, 부채꼴과 선은 길이. */
  r: number;
  yaw: number;
  arc: number;
  /** 닿을 수 있는 거리를 알리는 테두리만 그린다. */
  faint?: boolean;
  /** 따로 칠할 색. 없으면 조준의 색이다. */
  tint?: string;
}
export interface AimPlan {
  shapes: AimShape[];
  /** 맞거나 혜택을 받을 상대. friend면 아군이다. */
  on: { id: number; friend: boolean; good: boolean }[];
  /** 겨눌 상대가 있어야 하는데 없다. */
  lost: boolean;
}
/** 밀기와 들기의 조준. */
export interface HandPlan extends AimPlan {
  /** 지금 지정된 것. 사람이면 body, 물건이면 thing. */
  body: number;
  thing: number;
  /** 이길 확률 (0..1). 굴리지 않으면 1. */
  odds: number;
  /** 밀려나 멈출 자리. 턱에서 떨어지면 drop만큼 낮다. */
  end: { x: number; z: number; drop: number } | null;
  /** 들기에 모자란 근력. */
  need: number;
}
/** 커서에서 이만큼 안에 있는 상대를 고른다. */
export const PICK = { foe: 1.8, friend: 1.4 };
/** 누르고 있어도 겨눌 것이 없는 기술. 누르는 순간 나간다. */
export const instant = (id: SkillId): boolean => {
  const f = SKILLS[id].form;
  return f.kind === "surge" || (f.kind === "heal" && !f.range) || (f.kind === "zone" && !f.range) || (f.kind === "buff" && !f.range && !f.party);
};

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function planAim(me: EntityState, id: SkillId, ax: number, az: number, move: { x: number; z: number }, all: EntityState[], friendly: boolean): AimPlan {
  const f: Form = formOf(id, me.level), foes = all.filter((e) => (e.foe ? e.seenBy.includes(me.id) : e.npc && me.bare) && !e.lifted && e.hp > 0), down = friendly ? all.filter((e) => e.lot === "out" && !e.lifted) : [], pals = all.filter((e) => !e.foe && !e.npc && e.saves[1] < 3);
  const out: AimPlan = { shapes: [], on: [], lost: false };
  let dx = ax - me.x, dz = az - me.z, l = Math.hypot(dx, dz);
  if (l < 0.05) (dx = -Math.sin(me.yaw)), (dz = -Math.cos(me.yaw)), (l = 1);
  const ux = dx / l, uz = dz / l, yaw = Math.atan2(-ux, -uz);
  const ring = (r: number, faint = false, x = me.x, z = me.z) => out.shapes.push({ kind: "circle", x, z, r, yaw: 0, arc: 4, faint });
  // 주문 조형: 제 폭발은 일행을 비켜 간다
  const spare = !!me.hero && perksOf(me.hero, me.level).sculpt > 0;
  const hurt = (test: (e: EntityState) => boolean, self = false) => {
    // 무릎 꿇었거나 기절한 적도 휩쓸린다
    for (const e of [...foes, ...down]) if ((friendly || !e.lot) && test(e)) out.on.push({ id: e.id, friend: false, good: false });
    if (friendly && !spare) for (const e of pals) if (e.hp > 0 && (self || e.id !== me.id) && test(e)) out.on.push({ id: e.id, friend: true, good: false });
  };
  const one = (list: EntityState[], range: number, near: number) => {
    let best: EntityState | null = null;
    for (const e of list) {
      const d = Math.hypot(e.x - ax, e.z - az);
      if (gap(e, me) <= range && d < near) (best = e), (near = d);
    }
    return best;
  };
  switch (f.kind) {
    case "bolt": {
      const at = (e: EntityState) => (e.x - me.x) * ux + (e.z - me.z) * uz;
      let hit: EntityState | undefined;
      for (let i = 0; i < f.n; i++) {
        const t = (i - (f.n - 1) / 2) * 0.35;
        if (!f.sure) {
          out.shapes.push({ kind: "line", x: me.x, z: me.z, r: 9, yaw: yaw - t, arc: 0 });
          continue;
        }
        // 빗나가지 않는 것은 저마다 나는 쪽에서 가까운 상대를 따라간다 (fight.ts의 ahead와 같은 셈)
        const c = Math.cos(t), n = Math.sin(t), bx = ux * c - uz * n, bz = ux * n + uz * c;
        let to: EntityState | null = null, score = 1e9;
        for (const e of foes) {
          const d = gap(e, me), a = d > 0.05 ? Math.acos(Math.max(-1, Math.min(1, ((e.x - me.x) * bx + (e.z - me.z) * bz) / d))) : 0;
          if (d <= 11 && a <= 0.9 && d + a * 8 <= score) (score = d + a * 8), (to = e);
        }
        if (to && !out.on.some((q) => q.id === to!.id)) out.on.push({ id: to.id, friend: false, good: false });
        out.shapes.push({ kind: "line", x: me.x, z: me.z, r: to ? Math.max(0.6, gap(to, me)) : 9, yaw: to ? Math.atan2(me.x - to.x, me.z - to.z) : yaw - t, arc: 0 });
      }
      // 길목에 처음 걸리는 상대
      if (!f.sure) hit = foes.filter((e) => (!e.lot || Math.hypot(e.x - ax, e.z - az) < 1) && at(e) > 0 && at(e) < 14 && Math.abs((e.x - me.x) * uz - (e.z - me.z) * ux) < 0.34).sort((p, q) => at(p) - at(q))[0];
      if (hit) {
        out.on.push({ id: hit.id, friend: false, good: false });
        if (f.burst) {
          const r = f.burst.r;
          ring(r, false, hit.x, hit.z);
          hurt((e) => e.id !== hit.id && gap(e, hit) < r, true);
        }
      }
      break;
    }
    case "burst": {
      ring(f.range, true);
      if (f.one) {
        const t = one(foes, f.range, PICK.foe);
        if (t) out.on.push({ id: t.id, friend: false, good: false });
        else out.lost = true;
        break;
      }
      const k = Math.min(1, f.range / l), x = me.x + dx * k, z = me.z + dz * k;
      ring(f.r, false, x, z);
      hurt((e) => Math.hypot(e.x - x, e.z - z) < f.r + 0.15, true);
      break;
    }
    case "cone":
      out.shapes.push({ kind: "cone", x: me.x, z: me.z, r: f.r, yaw, arc: f.arc });
      hurt((e) => { const d = gap(e, me); return d < f.r + 0.15 && (d < 0.3 || ((e.x - me.x) * ux + (e.z - me.z) * uz) / d > Math.cos(f.arc)); });
      break;
    case "line":
      for (const k of [-1, 1]) out.shapes.push({ kind: "line", x: me.x + uz * f.w * k, z: me.z - ux * f.w * k, r: f.r, yaw, arc: 0 });
      hurt((e) => { const k = (e.x - me.x) * ux + (e.z - me.z) * uz; return k > 0 && k < f.r && Math.abs((e.x - me.x) * uz - (e.z - me.z) * ux) < f.w + 0.15; });
      break;
    case "zone": {
      // 자리를 지키는 주문은 적만 다친다
      const k = f.range ? Math.min(1, f.range / l) : 0, x = me.x + dx * k, z = me.z + dz * k;
      if (f.range) ring(f.range, true);
      ring(f.r, false, x, z);
      for (const e of foes) if (!e.lot && Math.hypot(e.x - x, e.z - z) < f.r + 0.15) out.on.push({ id: e.id, friend: false, good: false });
      break;
    }
    case "ring":
      ring(f.r);
      f.buff?.[0] === "fear" ? foes.forEach((e) => gap(e, me) < f.r + 0.15 && out.on.push({ id: e.id, friend: false, good: false })) : hurt((e) => gap(e, me) < f.r + 0.15);
      break;
    case "heal": {
      ring(f.range, true);
      if (f.party) {
        for (const e of pals) if (e.hp < e.maxHp && gap(e, me) < f.range) out.on.push({ id: e.id, friend: true, good: true });
        out.lost = !out.on.length;
        break;
      }
      const t = one(pals.filter((e) => e.id !== me.id && e.hp < e.maxHp), f.range, PICK.friend) ?? (me.hp < me.maxHp ? me : null);
      if (t) out.on.push({ id: t.id, friend: true, good: true });
      else out.lost = true;
      break;
    }
    case "buff": {
      if (f.party) {
        ring(9, true);
        for (const e of pals) if (e.hp > 0 && gap(e, me) < 9) out.on.push({ id: e.id, friend: true, good: true });
        break;
      }
      const range = f.range ?? 8;
      ring(range, true);
      const t = f.foe ? one(foes, range, PICK.foe) : (one(pals.filter((e) => e.id !== me.id && e.hp > 0), range, PICK.friend) ?? me);
      if (t) out.on.push({ id: t.id, friend: !f.foe, good: !f.foe });
      else out.lost = true;
      break;
    }
    case "dash": {
      const m = Math.hypot(move.x, move.z), way = m > 0.1 ? Math.atan2(-move.x, -move.z) : yaw;
      out.shapes.push({ kind: "line", x: me.x, z: me.z, r: f.dist, yaw: way, arc: 0 });
      ring(0.4, false, me.x - Math.sin(way) * f.dist, me.z - Math.cos(way) * f.dist);
      break;
    }
    case "strike": {
      const r = sheetOf(me.kind, me.level, me.gear, me.hero).reach, arc = f.wide ?? 1.15;
      out.shapes.push({ kind: "cone", x: me.x, z: me.z, r, yaw, arc });
      const near = foes.filter((e) => { const d = gap(e, me); return d < r + 0.3 && (d < 0.3 || ((e.x - me.x) * ux + (e.z - me.z) * uz) / d > Math.cos(arc)); }).sort((a, b) => gap(a, me) - gap(b, me));
      for (const e of f.wide ? near : near.slice(0, 1)) out.on.push({ id: e.id, friend: false, good: false });
      break;
    }
  }
  return out;
}

/** 겨누는 동안 커서 곁에 적는 설명. */
export function aimNote(me: EntityState, id: SkillId): string {
  const f = formOf(id, me.level), s = sheetOf(me.kind, me.level, me.gear, me.hero), save = { str: "근력", dex: "민첩", con: "건강", int: "지능", wis: "지혜", cha: "매력" };
  const dice = (d: [number, number] | null, plus = 0) => (d ? `${d[0]}d${d[1]}${plus ? `+${plus}` : ""}` : "");
  switch (f.kind) {
    case "bolt": return `${f.n > 1 ? `${f.n}발 · ` : ""}${dice(f.dice, f.plus === "mod" ? (f.type === "물리" && f.look !== "frost" ? s.mods.dex : s.magic.mod) : (f.plus ?? 0))} ${f.type}${f.sure ? " · 반드시 맞는다" : ""}`;
    case "burst": case "cone": case "ring": case "line": case "zone": return [f.dice && `${dice(f.dice)} ${f.type}${f.kind === "zone" ? ` · ${f.ticks / 30}초` : ""}`, `${save[f.save]} 내성 ${s.magic.dc}`].filter(Boolean).join(" · ");
    case "heal": return f.pool ? "남은 만큼 회복" : `${f.party ? "모두 " : ""}${f.plus === "level3" ? me.level * 3 : dice(f.dice, (f.plus === "level" ? me.level : s.magic.mod) + s.perks.heal)} 회복`;
    case "strike": return `${f.n > 1 ? `${f.n}번 · ` : ""}${dice(s.dice, s.mod)}${f.extra ? ` +${dice(f.extra)}` : ""}`;
    case "dash": return `${f.dist}칸`;
    default: return "";
  }
}

// ---- 밀기와 들기: 고르는 규칙은 cast.ts와 fight.ts도 여기 것을 쓴다

type At = { x: number; y: number; z: number };

/** 겨눈 쪽의 가까운 사람이나 물건. 물건이 더 가까우면 물건을 민다. 박힌 돌(wild)은 달리 밀 것이 없을 때만 짚는다. */
export function pickShove<E extends At, T extends At, W extends At = T>(me: At & { yaw: number }, ax: number, az: number, bodies: Iterable<E>, things: Iterable<T>, wild: Iterable<W> = []): { body: E | null; thing: T | W | null; fx: number; fz: number } {
  const l = Math.hypot(ax - me.x, az - me.z), fx = l > 0.1 ? (ax - me.x) / l : -Math.sin(me.yaw), fz = l > 0.1 ? (az - me.z) / l : -Math.cos(me.yaw);
  const score = (q: At) => {
    const d = gap(me, q), c = d > 0.05 ? ((q.x - me.x) * fx + (q.z - me.z) * fz) / d : 1;
    return d > SHOVE.reach || Math.abs(q.y - me.y) > 1 || (c < SHOVE.wide && d > 0.5) ? 1e9 : d + (1 - c) * 1.4;
  };
  let body: E | null = null, thing: T | W | null = null, near = 1e8;
  for (const e of bodies) if (score(e) < near) (body = e), (near = score(e));
  for (const t of things) if (score(t) < near) (thing = t), (near = score(t));
  if (!body && !thing) for (const t of wild) if (score(t) < near) (thing = t), (near = score(t));
  return { body: thing ? null : body, thing, fx, fz };
}

/** 밀 상대를 고른다. 적과 물건이 먼저고, 일행과 남은 커서로 가리켰거나 달리 밀 것이 없을 때만 민다. */
export function shoveWhom<E extends At & { hp: number; foe?: unknown; mind?: unknown }, T extends At, W extends At = T>(me: At & { yaw: number }, ax: number, az: number, bodies: E[], things: T[], wild: W[] = []): ReturnType<typeof pickShove<E, T, W>> {
  const foe = (e: E) => !!(e.foe ?? e.mind) && e.hp > 0, mild = bodies.filter((e) => !foe(e) && e.hp > 0), low = bodies.filter((e) => e.hp <= 0);
  const aimed = pickShove<E, T, W>(me, ax, az, mild.filter((e) => Math.hypot(e.x - ax, e.z - az) < 0.5), []);
  if (aimed.body) return aimed;
  const first = pickShove<E, T, W>(me, ax, az, bodies.filter(foe), things);
  // 쓰러진 몸은 맞설 적이 없을 때, 커서로 짚거나 달리 밀 것이 없으면 민다
  const laid = first.body ? first : pickShove<E, T, W>(me, ax, az, low.filter((e) => Math.hypot(e.x - ax, e.z - az) < 0.5), []);
  if (laid.body) return laid;
  if (first.body || first.thing) return first;
  const next = pickShove<E, T, W>(me, ax, az, mild, []);
  return next.body ? next : pickShove<E, T, W>(me, ax, az, low, [], wild);
}
/** 몸을 밀면 가는 거리. 늘어진 몸은 바닥에 끌려 덜 간다. */
export const shoveFar = (lift: number, e: { hp: number }, pounds: number): number => SHOVE.dist * shoveOf(lift, pounds) * (e.hp > 0 ? 1 : SHOVE.limp);
/** 이 몸을 미는 데 모자란 근력. 꿈쩍이라도 하면 0. */
export function needShove(hero: Hero | null, raging: boolean, pounds: number): number {
  const str = hero?.abil.str ?? 10;
  let n = str;
  while (SHOVE.dist * shoveOf(liftOf(n, raging), pounds) < SHOVE.least) n++;
  return n > str ? n : 0;
}

/** 가까우면서 커서에도 가까운 몸. */
export function pickBody<E extends At>(me: At, ax: number, az: number, reach: number, bodies: Iterable<E>): E | null {
  let best: E | null = null, score = 1e9;
  for (const e of bodies) {
    if (gap(e, me) > reach || Math.abs(e.y - me.y) > 1) continue;
    const s = gap(e, me) + Math.hypot(e.x - ax, e.z - az) * 0.3;
    if (s < score) (score = s), (best = e);
  }
  return best;
}

/** 손이 닿는, 커서에 가장 가까운 물건. */
export function pickThing<T extends At>(me: At, ax: number, az: number, reach: number, things: Iterable<T>): T | null {
  let best: T | null = null, score = 1e9;
  for (const t of things) {
    const s = Math.hypot(t.x - ax, t.z - az);
    if (gap(t, me) <= reach && Math.abs(t.y - me.y) <= 1.1 && s < score) (score = s), (best = t);
  }
  return best;
}

/** 몸의 무게. 키가 작은 종족은 가볍고, 무거운 갑옷은 무겁다. */
export function weighOf(e: { kind: Kind; hero: Hero | null; gear: Gear | null }): number {
  const k = e.hero ? RACES[e.hero.race].size ** 2 : 1, armor = e.gear?.armor ? ITEMS[e.gear.armor].weight! : 0;
  return Math.round(WEIGHT[e.kind] * k + armor * 12);
}

/** 들기에 모자란 근력. 들 수 있으면 0. */
export function needFor(hero: Hero | null, raging: boolean, heavy: number): number {
  const str = hero?.abil.str ?? 10;
  let n = str;
  while (liftOf(n, raging) < heavy) n++;
  return n > str ? n : 0;
}

/** 밀기에 모자란 근력. 드는 무게의 두 배까지 민다. */
export const needPush = (hero: Hero | null, raging: boolean, heavy: number) => needFor(hero, raging, heavy / 2);

/** 던질 수 있는 가장 먼 거리. */
export const tossFar = (str: number, light: boolean) => THROW.far + Math.max(0, str) * THROW.plus + (light ? 1.5 : 0);
/** 무게가 load인 것을 던질 수 있는 거리. 몸은 무거울수록 가까이 떨어진다. */
export function tossOf(e: { hero: Hero | null }, str: number, raging: boolean, kind: ThingKind, load: number): number {
  const far = tossFar(str, small(kind));
  return small(kind) ? far : Math.max(1.6, far * (1.1 - (kind === "body" ? 0.85 : 0.8) * Math.min(1, load / liftOf(e.hero?.abil.str ?? 10, raging))));
}

const sheet = (e: EntityState) => sheetOf(e.kind, e.level, e.gear, e.hero);
const raging = (e: EntityState) => e.buffs.some((b) => b.id === "rage" || b.id === "might");
/** d20에 bonus를 더해 dc를 넘을 확률. adv면 두 번 굴린다. */
const chance = (dc: number, bonus: number, adv: boolean): number => {
  const p = Math.max(0, Math.min(1, (21 - (dc - bonus)) / 20));
  return adv ? 1 - (1 - p) ** 2 : p;
};
/** 밀거나 붙잡을 때 이길 확률. 싸움에 들지 않았거나 굳어 있는 상대는 방심하고 있다. */
const contest = (me: EntityState, t: EntityState, brace = 0) => (!t.foe && !t.npc ? 1 : chance(10 + Math.max(sheet(t).mods.str, sheet(t).mods.dex) + brace, sheet(me).brawn, t.npc || (t.foe && (t.mode !== "combat" || t.stunned))));

/** 몸의 둘레 여덟 자리. 규칙(world.ts의 hits)이 벽에 닿는지 재는 것과 같다. */
const RIM = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 0.22, Math.sin((i * Math.PI) / 4) * 0.22]);
/** 발 높이 y인 것이 (x, z)에서 소품의 옆면에 걸리는가를 묻는 함수. (cx, cz)에서 far 안의 소품만 본다. */
function barred(m: GameMap, cx: number, cz: number, far: number, flags?: Flags, skip?: (i: number) => boolean): (x: number, z: number, y: number) => boolean {
  const near = m.props.flatMap((p, i) => {
    const q = p.solid;
    if (!q || q.shape.soft || (p.if && !flags?.has(p.if)) || (p.not && flags?.has(p.not)) || skip?.(i) || Math.hypot(q.x - cx, q.z - cz) > far + q.shape.reach * q.scale + 0.5) return [];
    return [{ q, base: q.y ?? heightAt(m, q.x, q.z), k: 1 - (q.shape.give ?? 0) / 0.22 }];
  });
  return (x, z, y) => near.some(({ q, base, k }) => Math.hypot(q.x - x, q.z - z) < q.shape.reach * q.scale + 0.25 && RIM.some(([a, b]) => { const t = solidTop(q, x + a * k, z + b * k); return q.shape.tall ? t > 0.25 : base + t > y + 0.3; }));
}

/** (dx, dz)로 far만큼 밀리면 어디서 멈추는가. 벽과 물건 앞에서 멈추고, 턱 너머로는 떨어진다. grip을 주면 비탈에서 더 가거나 덜 가는 것까지 셈한다. */
function slideTo(m: GameMap, things: ThingState[], from: { x: number; y: number; z: number; id: number }, dx: number, dz: number, far: number, flags?: Flags, grip = 0): { x: number; z: number; drop: number } {
  // 이미 옮겨진 돌과, 지금 밀리는 돌의 본래 자리는 비어 있다
  const gone = new Set(things.filter((t) => t.from >= 0 && (t.id > 0 || t.id === from.id)).map((t) => t.from)), most = grip ? far * 2 + 2 : far;
  const at = (x: number, z: number, y: number) => footing(m, x, z, y, flags), top = at(from.x, from.z, from.y), bar = barred(m, from.x, from.z, most, flags, (i) => !!m.props[i].loose || gone.has(i));
  let x = from.x, z = from.z, y = top, left = far * (grip || 1), air = -1, vy = 0;
  for (let d = 0; d < most && left > 0; d += 0.1) {
    const nx = x + dx * 0.1, nz = z + dz * 0.1, fl = at(nx, nz, y), rise = fl - y;
    if (!inBounds(m, nx + dx * 0.25, nz + dz * 0.25) || at(nx + dx * 0.25, nz + dz * 0.25, y) - Math.max(y, top) > 0.45 || bar(nx, nz, y)) break;
    if (things.some((t) => t.id > 0 && t.id !== from.id && !t.by && !small(t.kind) && Math.abs(t.y - y) < 0.6 && Math.hypot(t.x - nx, t.z - nz) < 0.5)) break;
    (x = nx), (z = nz);
    if (grip && (air >= 0 || rise < -0.25)) {
      // 턱을 넘으면 그 빠르기로 날아가 떨어진다
      const dt = 0.1 / Math.max(0.6, Math.sqrt(2 * PHYS.gravity * left));
      air = 1;
      vy += PHYS.gravity * dt;
      y -= vy * dt;
      if (y > fl) continue;
      y = fl;
      break;
    }
    left -= grip ? grip * 0.1 + 0.8 * rise : 0.1;
    y = fl;
  }
  return { x, z, drop: Math.max(0, top - Math.max(at(x, z, y), (m.waterLevel ?? -99) - 0.6)) };
}

/** 도약의 거리. */
export const leapFar = (str: number, has: (b: BuffId) => boolean): number => LEAP.far + Math.max(0, str) * LEAP.plus + (has("stride") ? LEAP.stride : 0) + (has("rage") || has("might") ? LEAP.might : 0);
/** (ax, az)로 far 안에서 뛰면 어디에 내려서는가. 뛰는 높이보다 높은 턱과 벽 앞에서 멈춘다. 골짜기는 건넌다. */
export function leapTo(m: GameMap, from: At, ax: number, az: number, far: number, flags?: Flags): { x: number; z: number; drop: number } {
  const l = Math.hypot(ax - from.x, az - from.z) || 1, d = Math.min(l, far), dx = (ax - from.x) / l, dz = (az - from.z) / l;
  const bar = barred(m, from.x, from.z, d, flags);
  let end = 0;
  for (let s = 0.1; s <= d + 1e-6; s += 0.1) {
    const x = from.x + dx * s, z = from.z + dz * s, k = s / d, up = from.y + LEAP.steep * Math.min(1, 4 * k * (1 - k) + (k > 0.5 ? 0 : 0.05));
    if (!inBounds(m, x + dx * 0.25, z + dz * 0.25)) break;
    if (heightAt(m, x, z) > up + 0.35 || bar(x, z, up + 0.05)) break;
    end = s;
  }
  const x = from.x + dx * end, z = from.z + dz * end;
  return { x, z, drop: Math.max(0, from.y - Math.max(footing(m, x, z, from.y + 0.6, flags), (m.waterLevel ?? -99) - 0.6)) };
}

const TINT = { mark: "#ffe08a", bad: "#ff7a5a", way: "#a8dcf4" };
const mark = (q: { x: number; z: number }, tint = TINT.mark, r = 0.42): AimShape => ({ kind: "circle", x: q.x, z: q.z, r, yaw: 0, arc: 4, tint });
const blank = (): HandPlan => ({ shapes: [], on: [], lost: false, body: 0, thing: 0, odds: 1, end: null, need: 0 });

/** 밀기: 손이 닿는 부채꼴, 밀릴 상대, 밀려나 멈출 자리. */
export function planShove(me: EntityState, ax: number, az: number, all: EntityState[], things: ThingState[], m: GameMap, flags?: Flags): HandPlan {
  const out = blank(), bodies = all.filter((e) => e.id !== me.id && (!e.foe || e.hp <= 0 || e.seenBy.includes(me.id)) && !e.lifted);
  const { body, thing, fx, fz } = shoveWhom(me, ax, az, bodies, things.filter((t) => t.id > 0 && !t.by && !small(t.kind)), things.filter((t) => t.id < 0)), yaw = Math.atan2(-fx, -fz);
  out.shapes.push({ kind: "cone", x: me.x, z: me.z, r: SHOVE.reach, yaw, arc: Math.acos(SHOVE.wide) });
  const t = body ?? thing;
  if (!t) return (out.lost = true), out;
  const lift = liftOf(me.hero?.abil.str ?? 10, raging(me));
  let far = body ? shoveFar(lift, body, weighOf(body)) : 0, grip = 0;
  if (body) {
    out.body = body.id;
    out.odds = body.hp > 0 && !(body.lot && body.lot !== "yield") ? contest(me, body, isBig(body.kind) ? SHOVE.brace : 0) : 1;
    out.on.push({ id: body.id, friend: !body.foe && !body.npc, good: false });
    out.need = needShove(me.hero, raging(me), weighOf(body));
    if (out.need) return out;
  } else if (thing) {
    out.thing = thing.id;
    out.need = needPush(me.hero, raging(me), massOf(thing));
    out.shapes.push(mark(thing, out.need ? TINT.bad : TINT.mark, 0.66));
    if (out.need) return out;
    // 누운 통은 굴러서 훨씬 멀리 간다
    grip = thing.kind === "barrelDown" ? PHYS.roll : PHYS.grip;
    far = SHOVE.slide * shoveOf(lift, massOf(thing) * 2) * (thing.kind === "barrelDown" ? PHYS.grip / PHYS.roll : 1);
  }
  out.end = slideTo(m, things, t, fx, fz, far, flags, grip);
  const l = Math.hypot(out.end.x - t.x, out.end.z - t.z), tint = out.end.drop >= FALL_UNIT ? TINT.bad : TINT.way;
  if (l > 0.5) out.shapes.push({ kind: "line", x: t.x, z: t.z, r: l, yaw, arc: 0, tint });
  out.shapes.push(mark(out.end, tint, 0.34));
  return out;
}

/** 도약: 뛸 수 있는 둘레와, 내려설 자리. */
export function planLeap(me: EntityState, ax: number, az: number, m: GameMap, flags?: Flags): HandPlan & { far: number } {
  const far = leapFar(sheet(me).mods.str, (b) => me.buffs.some((q) => q.id === b)), out = { ...blank(), far }, end = leapTo(m, me, ax, az, far, flags), l = Math.hypot(end.x - me.x, end.z - me.z), tint = end.drop >= FALL_UNIT ? TINT.bad : TINT.way;
  out.end = end;
  out.lost = l < LEAP.least;
  out.shapes.push({ kind: "circle", x: me.x, z: me.z, r: far, yaw: 0, arc: 4 });
  if (!out.lost) out.shapes.push({ kind: "line", x: me.x, z: me.z, r: l, yaw: Math.atan2(-(end.x - me.x), -(end.z - me.z)), arc: 0, tint }, mark(end, tint, 0.42));
  return out;
}

/** 빈손의 들기: 손이 닿는 둘레와, 들릴 것. */
export function planGrab(me: EntityState, ax: number, az: number, all: EntityState[], things: ThingState[]): HandPlan {
  const out = blank(), far = (q: { x: number; z: number }) => Math.hypot(q.x - ax, q.z - az);
  out.shapes.push({ kind: "circle", x: me.x, z: me.z, r: THROW.reach, yaw: 0, arc: 4 });
  const thing = pickThing(me, ax, az, THROW.reach, things.filter((t) => !t.by && !small(t.kind) && !fixed(t.kind))), body = pickHoist(me, ax, az, all.filter((e) => e.id !== me.id && !e.lifted), me.mode === "combat");
  const t = thing && (!body || far(thing) <= far(body)) ? thing : body;
  if (!t) return (out.lost = true), out;
  const load = t === thing ? massOf(thing) : weighOf(body!);
  out.need = needFor(me.hero, raging(me), load);
  if (t === thing) out.thing = t.id;
  else (out.body = t.id), (out.odds = body!.hp > 0 ? contest(me, body!) : 1);
  out.shapes.push(mark(t, out.need ? TINT.bad : TINT.mark, t === thing ? 0.66 : 0.42));
  // 들고 나면 던질 수 있는 거리
  if (!out.need) out.shapes.push({ kind: "circle", x: me.x, z: me.z, r: tossOf(me, sheet(me).mods.str, raging(me), t === thing ? thing.kind : "body", load), yaw: 0, arc: 4, faint: true });
  return out;
}

type Body = At & { who: Npc | null; npc: unknown; hp: number; foe?: unknown; mind?: unknown; seenBy: number[] };
const isFoe = (e: Body) => !!(e.foe ?? e.mind);
/** 들 몸을 고른다: 쓰러진 사람, 보이는 적, 그리고 커서로 가리킨 일행이나 남. 싸우는 동안에는 적이 먼저다. */
export function pickHoist<E extends Body>(me: At & { id: number }, ax: number, az: number, all: E[], fight: boolean): E | null {
  const able = all.filter((e) => e.hp <= 0 || !(e.who && PEOPLE[e.who].stuck)), at = (e: E) => Math.hypot(e.x - ax, e.z - az) < HOIST.point;
  const mine = pickBody(me, ax, az, HOIST.reach, able.filter((e) => e.hp > 0 && !isFoe(e) && at(e))), rest = pickBody(me, ax, az, HOIST.reach, able.filter((e) => e.hp <= 0 || (isFoe(e) && e.seenBy.includes(me.id))));
  return !mine || (rest && (fight || Math.hypot(rest.x - ax, rest.z - az) <= Math.hypot(mine.x - ax, mine.z - az))) ? rest : mine;
}

/** 든 것을 던지기: 던질 수 있는 거리와, 떨어질 자리에서 맞을 상대. 날아가는 곡선은 화면이 따로 그린다. */
export function planToss(me: EntityState, ax: number, az: number, all: EntityState[], friendly: boolean): HandPlan {
  const out = blank(), l = Math.hypot(ax - me.x, az - me.z) || 1, k = Math.min(1, me.toss / l), x = me.x + (ax - me.x) * k, z = me.z + (az - me.z) * k, r = me.hold === "body" ? 0.6 : me.hold === "flask" ? 1.2 : me.hold === "vial" ? SPLASH : me.hold === "arm" ? 0.4 : me.hold === "pebble" ? 0.35 : THROW.splash;
  out.end = { x, z, drop: 0 };
  out.shapes.push({ kind: "circle", x: me.x, z: me.z, r: me.toss, yaw: 0, arc: 4, faint: true });
  // 돌멩이는 맞히는 것이 아니라 들려주는 것이다
  if (me.hold === "pebble") out.shapes.push({ kind: "circle", x, z, r: NOISE.knock! * 1.2, yaw: 0, arc: 4, faint: true });
  for (const e of all) {
    if (e.id === me.id || e.lifted || e.hp <= 0 || Math.hypot(e.x - x, e.z - z) > r) continue;
    if (e.foe ? e.seenBy.includes(me.id) : e.npc ? me.bare || me.hold === "flask" : friendly) out.on.push({ id: e.id, friend: !e.foe && !e.npc, good: false });
  }
  return out;
}
