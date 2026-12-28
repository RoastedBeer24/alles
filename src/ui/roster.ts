// 만든 캐릭터의 목록. 이 브라우저에 저장한다. 캐릭터마다 하던 진행은 saves.ts가 id로 찾아 담는다.

import type { Hero } from "../sim/hero";
import { tidyHero } from "../sim/save";
import { dropSave } from "./saves";

const STORE = "alles.heroes.1";
export const MOST = 8;

export interface Slot {
  id: string;
  hero: Hero;
}
const newId = () => Array.from({ length: 10 }, () => Math.floor(Math.random() * 36).toString(36)).join("");

export class Roster {
  /** 맨 앞이 마지막으로 한 캐릭터다. */
  list: Slot[] = [];
  /** 저장이 막힌 곳이면 false. */
  kept = true;

  /** 다른 창에서 목록이 바뀌었다. */
  onChange: () => void = () => {};

  constructor() {
    this.load();
    // 창 둘을 띄워도 서로의 캐릭터를 지우지 않게, 다른 창이 고치면 다시 읽는다
    window.addEventListener("storage", (e) => e.key === STORE && (this.load(), this.onChange()));
  }

  private load(): void {
    let fresh = false;
    const old = this.list;
    this.list = [];
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]") as unknown;
      for (const r of Array.isArray(raw) ? raw.slice(0, MOST) : []) {
        const hero = tidyHero(r), id = (r as { id?: unknown } | null)?.id, known = typeof id === "string" && /^[a-z0-9]{4,20}$/.test(id) && !this.list.some((s) => s.id === id);
        if (!hero) continue;
        // 진행을 저장하기 전에 만든 캐릭터에는 id가 없다
        fresh ||= !known;
        const slot = old.find((s) => s.id === id) ?? { id: known ? (id as string) : newId(), hero };
        slot.hero = hero;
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
      localStorage.setItem(STORE, JSON.stringify(this.list.map((s) => ({ ...s.hero, id: s.id }))));
    } catch {
      this.kept = false;
    }
  }

  add(hero: Hero): Slot {
    const s = { id: newId(), hero };
    this.list = [s, ...this.list];
    this.save();
    return s;
  }

  /** 맨 앞에 둔다. */
  use(s: Slot): void {
    this.list = [s, ...this.list.filter((q) => q !== s)];
    this.save();
  }

  /** 고친 모습으로 바꾼다. */
  change(s: Slot, hero: Hero): void {
    s.hero = hero;
    this.save();
  }

  drop(s: Slot): void {
    this.list = this.list.filter((q) => q !== s);
    dropSave(s.id);
    this.save();
  }
}
