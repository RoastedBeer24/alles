// 만든 캐릭터의 목록. 이 브라우저에 저장한다. 로그인하면 계정마다 따로 두고, 서버의 것과 합친다 (home이 그 창구다).
// 캐릭터마다 하던 진행은 saves.ts가 id로 찾아 담는다.

import type { Hero } from "../sim/hero";
import { tidyHero } from "../sim/save";
import type { Home } from "../cloud/firebase";
import { DT } from "../sim/types";
import { dropSave, dropSpare, keepSpare, putRaw, rawSave } from "./saves";

const STORE = "alles.heroes.1";
export const MOST = 8;
/** 기기마다 따로 만든 것을 합치면 여덟을 넘을 수 있다. 그래도 버리지는 않는다. */
const HOLD = 40;

export interface Slot {
  id: string;
  hero: Hero;
  /** 마지막으로 하거나 고친 때. 기기끼리 견줄 때 쓴다. */
  at: number;
}
const newId = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 36).toString(36)).join("");

export class Roster {
  /** 맨 앞이 마지막으로 한 캐릭터다. */
  list: Slot[] = [];
  /** 저장이 막힌 곳이면 false. */
  kept = true;
  private store = STORE;
  private told: (id: string, raw: string) => void = () => {};

  /** 다른 창에서 목록이 바뀌었다. */
  onChange: () => void = () => {};

  constructor() {
    this.load();
    // 창 둘을 띄워도 서로의 캐릭터를 지우지 않게, 다른 창이 고치면 다시 읽는다
    window.addEventListener("storage", (e) => e.key === this.store && (this.load(), this.onChange()));
  }

  private load(): void {
    let fresh = false;
    const old = this.list;
    this.list = [];
    try {
      const raw = JSON.parse(localStorage.getItem(this.store) ?? "[]") as unknown;
      for (const r of Array.isArray(raw) ? raw.slice(0, HOLD) : []) {
        const hero = tidyHero(r), id = (r as { id?: unknown } | null)?.id, known = typeof id === "string" && /^[a-z0-9]{4,20}$/.test(id) && !this.list.some((s) => s.id === id);
        if (!hero) continue;
        // 진행을 저장하기 전에 만든 캐릭터에는 id가 없다
        fresh ||= !known;
        const slot = old.find((s) => s.id === id) ?? { id: known ? (id as string) : newId(), hero, at: 0 };
        slot.hero = hero;
        slot.at = Number((r as { at?: unknown }).at) || 0;
        this.list.push(slot);
      }
    } catch {
      this.kept = false;
    }
    if (fresh) this.save();
  }

  get full(): boolean {
    return this.list.length >= MOST;
  }

  private save(): void {
    try {
      localStorage.setItem(this.store, JSON.stringify(this.list.map((s) => ({ ...s.hero, id: s.id, at: s.at }))));
    } catch {
      this.kept = false;
    }
  }

  /** 이 캐릭터를 고쳤다. */
  private touch(s: Slot): void {
    s.at = Date.now();
    this.save();
    this.told(s.id, JSON.stringify({ ...s.hero, at: s.at }));
  }

  add(hero: Hero): Slot {
    const s = { id: newId(), hero, at: 0 };
    this.list = [s, ...this.list];
    this.touch(s);
    return s;
  }

  /** 맨 앞에 둔다. */
  use(s: Slot): void {
    this.list = [s, ...this.list.filter((q) => q !== s)];
    this.touch(s);
  }

  /** 고친 모습으로 바꾼다. */
  change(s: Slot, hero: Hero): void {
    s.hero = hero;
    this.touch(s);
  }

  drop(s: Slot): void {
    this.list = this.list.filter((q) => q !== s);
    dropSave(s.id);
    dropSpare(s.id);
    this.save();
    this.told(s.id, JSON.stringify({ gone: true, at: Date.now() }));
  }

  /** 서버와 맞추는 쪽(src/cloud/firebase.ts)에 내어 주는 창구. */
  readonly home: Home = {
    enter: (uid) => {
      const guest = this.store === STORE ? this.list : [];
      this.store = uid ? `${STORE}.${uid}` : STORE;
      this.load();
      // 로그인하기 전에 만든 캐릭터는 처음 들어온 계정의 것이 된다
      if (uid && guest.length) {
        this.list.push(...guest.filter((g) => !this.list.some((s) => s.id === g.id)));
        this.save();
        try {
          localStorage.removeItem(STORE);
        } catch {
          // 막힌 곳에는 지울 것도 없다
        }
      }
    },
    heroes: () => this.list.map((s) => ({ id: s.id, at: s.at, raw: JSON.stringify({ ...s.hero, at: s.at }) })),
    merge: (there) => {
      for (const { id, raw } of there) {
        let r: { gone?: boolean; at?: number };
        try {
          r = JSON.parse(raw) as typeof r;
        } catch {
          continue;
        }
        const s = this.list.find((q) => q.id === id), at = Number(r.at) || 0, hero = r.gone ? null : tidyHero(r);
        if (r.gone) this.list = this.list.filter((q) => q !== s);
        else if (hero && !s) this.list.push({ id, hero, at });
        else if (hero && s && at > s.at) (s.hero = hero), (s.at = at);
      }
      this.list.sort((a, b) => b.at - a.at);
      this.save();
    },
    onHero: (f) => (this.told = f),
    save: rawSave,
    putSave: putRaw,
    far: (raw) => {
      try {
        return Number((JSON.parse(raw) as { tick?: number }).tick) * DT || 0;
      } catch {
        return 0;
      }
    },
    dropSave,
    spare: keepSpare,
  };
}
