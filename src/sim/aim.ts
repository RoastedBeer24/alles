// 기술이 닿을 자리와 맞을 상대를 미리 셈한다. 화면의 조준 표시가 쓴다. 규칙은 cast.ts와 같다.

import { type Form, SKILLS, type SkillId } from "./classes";
import { sheetOf } from "./items";
import type { EntityState } from "./types";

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
}
export interface AimPlan {
  shapes: AimShape[];
  /** 맞거나 혜택을 받을 상대. friend면 아군이다. */
  on: { id: number; friend: boolean; good: boolean }[];
  /** 겨눌 상대가 있어야 하는데 없다. */
  lost: boolean;
}
/** 커서에서 이만큼 안에 있는 상대를 고른다. */
export const PICK = { foe: 1.8, friend: 1.4 };
/** 누르고 있어도 겨눌 것이 없는 기술. 누르는 순간 나간다. */
export const instant = (id: SkillId): boolean => {
  const f = SKILLS[id].form;
  return f.kind === "surge" || (f.kind === "heal" && !f.range) || (f.kind === "buff" && !f.range && !f.party);
};

const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export function planAim(me: EntityState, id: SkillId, ax: number, az: number, move: { x: number; z: number }, all: EntityState[], friendly: boolean): AimPlan {
  const f: Form = SKILLS[id].form, foes = all.filter((e) => e.kind !== "player" && !e.npc && !e.lifted && e.hp > 0 && e.seenBy.includes(me.id)), pals = all.filter((e) => e.kind === "player" && !e.npc && e.saves[1] < 3);
  const out: AimPlan = { shapes: [], on: [], lost: false };
  let dx = ax - me.x, dz = az - me.z, l = Math.hypot(dx, dz);
  if (l < 0.05) (dx = -Math.sin(me.yaw)), (dz = -Math.cos(me.yaw)), (l = 1);
  const ux = dx / l, uz = dz / l, yaw = Math.atan2(-ux, -uz);
  const ring = (r: number, faint = false, x = me.x, z = me.z) => out.shapes.push({ kind: "circle", x, z, r, yaw: 0, arc: 4, faint });
  const hurt = (test: (e: EntityState) => boolean, self = false) => {
    for (const e of foes) if (test(e)) out.on.push({ id: e.id, friend: false, good: false });
    if (friendly) for (const e of pals) if (e.hp > 0 && (self || e.id !== me.id) && test(e)) out.on.push({ id: e.id, friend: true, good: false });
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
      if (!f.sure) hit = foes.filter((e) => at(e) > 0 && at(e) < 14 && Math.abs((e.x - me.x) * uz - (e.z - me.z) * ux) < 0.34).sort((p, q) => at(p) - at(q))[0];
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
    case "ring":
      ring(f.r);
      hurt((e) => gap(e, me) < f.r + 0.15);
      break;
    case "heal": {
      ring(f.range, true);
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
  const f = SKILLS[id].form, s = sheetOf(me.kind, me.level, me.gear, me.hero), save = { str: "근력", dex: "민첩", con: "건강", int: "지능", wis: "지혜", cha: "매력" };
  const dice = (d: [number, number] | null, plus = 0) => (d ? `${d[0]}d${d[1]}${plus ? `+${plus}` : ""}` : "");
  switch (f.kind) {
    case "bolt": return `${f.n > 1 ? `${f.n}발 · ` : ""}${dice(f.dice, f.plus === "mod" ? (f.type === "물리" && f.look !== "frost" ? s.mods.dex : s.magic.mod) : (f.plus ?? 0))} ${f.type}${f.sure ? " · 반드시 맞는다" : ""}`;
    case "burst": case "cone": case "ring": return [f.dice && `${dice(f.dice)} ${f.type}`, `${save[f.save]} 내성 ${s.magic.dc}`].filter(Boolean).join(" · ");
    case "heal": return f.pool ? "남은 만큼 회복" : `${dice(f.dice, f.plus === "level" ? me.level : s.magic.mod)} 회복`;
    case "strike": return `${f.n > 1 ? `${f.n}번 · ` : ""}${dice(s.dice, s.mod)}${f.extra ? ` +${dice(f.extra)}` : ""}`;
    case "dash": return `${f.dist}칸`;
    default: return "";
  }
}
