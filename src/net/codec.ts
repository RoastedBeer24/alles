// 스냅샷을 글로 바꾸고 되돌린다. 손님이 이미 받은 것과 견주어 달라진 칸만 적는다.
//
// 한 줄은 [id, 칸 번호, 값, 칸 번호, 값, ...]이다. 소수는 화면에서 티가 나지 않을 만큼만 남긴다.

import type { BondState } from "../sim/bonds";
import type { BookState } from "../sim/tale";
import type { DropState, EntityState, LogRow, PartyState, PatchState, ShotState, SimEvent, Snapshot, ThingState } from "../sim/types";

/** 칸마다 소수점 아래 몇 자리까지 보내는가. 여기 적힌 순서가 곧 칸 번호다. */
type Digits<T> = Record<keyof T, number>;
const ENTITY: Digits<EntityState> = {
  id: 0, kind: 0, x: 3, y: 3, z: 3, facing: 0, yaw: 2, speed: 2, mode: 0, act: 0, actT: 3, blow: 0, safe: 0, front: 2, hp: 0, maxHp: 0, still: 0, wary: 2, seenBy: 0, stunned: 0, stamina: 0, winded: 0, rollWait: 1, bonusWait: 1, potions: 0, xp: 0, level: 0, gold: 0, gear: 0, bag: 0,
  surge: 1, surgeReady: 0, sneak: 0, soft: 0, guise: 0, knack: 1, lot: 0, reactWait: 1, resting: 3, rests: 0, sightK: 2, aim: 2, rush: 0, loot: 0, saves: 0, saveWait: 1, hero: 2, art: 0, hold: 0, toss: 1, lifted: 0, who: 0, npc: 0, bot: 0, near: 2, talk: 0, buffs: 1, slots: 0, ki: 0, arts: 1, flasks: 0, foe: 0, bare: 0, food: 0, dim: 0,
};
const THING: Digits<ThingState> = { id: 0, kind: 0, variant: 0, x: 3, y: 3, z: 3, yaw: 2, spin: 2, by: 0, lit: 0, char: 1, from: 0 };
const PATCH: Digits<PatchState> = { id: 0, kind: 0, x: 2, y: 3, z: 2, r: 2, left: 1 };
const SHOT: Digits<ShotState> = { id: 0, x: 3, y: 3, z: 3, dx: 3, dy: 3, dz: 3, stuck: 0, look: 0 };
const DROP: Digits<DropState> = { id: 0, x: 2, y: 3, z: 2, arm: 0 };
const LOG: Digits<LogRow> = { id: 0, say: 0, by: 0, seat: 0 };
const LISTS = [["entities", ENTITY], ["things", THING], ["patches", PATCH], ["shots", SHOT], ["drops", DROP], ["log", LOG]] as const;
const COLS = LISTS.map(([, d]) => Object.entries(d) as [string, number][]);

/** 값을 글로. 소수는 자리를 줄인다. */
export function lean(v: unknown, digits: number): string {
  const k = 10 ** digits;
  if (typeof v === "number") return String(Math.round(v * k) / k || 0);
  if (v === null || typeof v !== "object") return JSON.stringify(v ?? null);
  return JSON.stringify(v, (_, n) => (typeof n === "number" ? Math.round(n * k) / k || 0 : n));
}

/** 글로 바꾼 스냅샷: 목록마다 id → 칸들. */
export interface Flat {
  tick: number;
  rows: Map<number, string[]>[];
  party: string;
  book: string;
  bonds: string;
  chart: string;
  heath: string;
  /** 동굴의 물 높이. 쉬지 않고 바뀌므로 일행의 정보에서 떼어 이것만 소수로 보낸다. */
  tide: string;
}
export function flatten(s: Snapshot): Flat {
  return {
    tick: s.tick,
    rows: LISTS.map(([name], i) => new Map((s[name] as { id: number }[]).map((r) => [r.id, COLS[i].map(([key, d]) => {
      // 죽음 내성의 남은 시간은 쓰러진 일행에게만 뜻이 있다. 시신마다 매 틱 보내지 않는다
      const idle = key === "saveWait" && ((r as EntityState).hp > 0 || (r as EntityState).kind !== "player");
      return idle ? "0" : lean((r as unknown as Record<string, unknown>)[key], d);
    })]))),
    party: lean({ ...s.party, tide: 0 }, 2),
    tide: lean(s.party.tide, 2),
    book: JSON.stringify(s.book),
    bonds: JSON.stringify(s.bonds),
    chart: s.chart,
    heath: s.heath,
  };
}

/** base를 가진 사람에게 보낼 글. base가 없으면 모두 적는다. */
export function diff(now: Flat, base: Flat | null): string {
  const lists = now.rows.map((rows, i) => {
    const old = base?.rows[i], out: string[] = [];
    for (const [id, cells] of rows) {
      const was = old?.get(id);
      let row = "";
      for (let c = 1; c < cells.length; c++) if (!was || was[c] !== cells[c]) row += `,${c},${cells[c]}`;
      if (row) out.push(`[${id}${row}]`);
    }
    const gone = old ? [...old.keys()].filter((id) => !rows.has(id)) : [];
    return `[[${out}],[${gone}]]`;
  });
  return `{"t":${now.tick},"l":[${lists}]${base?.party === now.party ? "" : `,"p":${now.party}`}${base?.tide === now.tide ? "" : `,"w":${now.tide}`}${base?.book === now.book ? "" : `,"q":${now.book}`}${base?.bonds === now.bonds ? "" : `,"b":${now.bonds}`}${base?.chart === now.chart ? "" : `,"c":"${now.chart}"`}${base?.heath === now.heath ? "" : `,"m":"${now.heath}"`}}`;
}

/** 받은 것을 되돌린 꼴. 바뀌지 않은 값은 앞의 것과 같은 객체다. */
export interface Rows {
  tick: number;
  lists: Map<number, Record<string, unknown>>[];
  party: PartyState;
  book: BookState;
  bonds: BondState;
  chart: string;
  heath: string;
}
interface Told {
  t: number;
  l: [(unknown[])[], number[]][];
  p?: PartyState;
  q?: BookState;
  b?: BondState;
  c?: string;
  m?: string;
  w?: number;
}
/** base 위에 받은 것을 얹는다. base는 건드리지 않는다. */
export function apply(told: Told, base: Rows | null): Rows {
  const party = told.p ?? base!.party, tide = told.w ?? base!.party.tide;
  return {
    tick: told.t,
    lists: LISTS.map((_, i) => {
      const [rows, gone] = told.l[i], out = new Map(base?.lists[i]);
      for (const id of gone) out.delete(id);
      for (const [id, ...cells] of rows as [number, ...unknown[]][]) {
        const r: Record<string, unknown> = { ...(out.get(id) ?? { id }) };
        for (let c = 0; c < cells.length; c += 2) r[COLS[i][cells[c] as number][0]] = cells[c + 1];
        out.set(id, r);
      }
      return out;
    }),
    party: party.tide === tide ? party : { ...party, tide },
    book: told.q ?? base!.book,
    bonds: told.b ?? base!.bonds,
    chart: told.c ?? base!.chart,
    heath: told.m ?? base!.heath,
  };
}
export function unflatten(r: Rows, events: SimEvent[]): Snapshot {
  const out: Record<string, unknown> = { tick: r.tick, party: r.party, book: r.book, bonds: r.bonds, chart: r.chart, heath: r.heath, events };
  LISTS.forEach(([name], i) => (out[name] = [...r.lists[i].values()]));
  return out as unknown as Snapshot;
}
export type { Told };
