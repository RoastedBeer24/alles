// 만든 캐릭터의 목록. 이 브라우저에만 저장한다. 레벨과 장비까지 이어지는 저장은 5단계(멀티와 저장)에서 붙인다.

import { CLASSES } from "../sim/classes";
import { ABILS, BACKS, HAIRS, type Hero, RACES, ROLES } from "../sim/hero";

const STORE = "alles.heroes.1";
export const MOST = 8;

/** 저장된 것이 지금의 규칙에 맞는 캐릭터인가. 손댄 값이나 옛 값이면 버린다. */
function valid(h: unknown): h is Hero {
  const o = h as Hero;
  return !!o && typeof o.name === "string" && o.name.length > 0 && o.name.length <= 12 && o.race in RACES && o.cls in CLASSES && o.back in BACKS && o.role in ROLES && (o.sex === "f" || o.sex === "m")
    && !!o.abil && ABILS.every((a) => Number.isInteger(o.abil[a]) && o.abil[a] >= 3 && o.abil[a] <= 20) && HAIRS.some(([id]) => id === o.hair) && Number.isInteger(o.skin) && Number.isInteger(o.hairColor);
}

export class Roster {
  list: Hero[] = [];
  /** 저장이 막힌 곳이면 false. */
  kept = true;

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]") as unknown;
      if (Array.isArray(raw)) this.list = raw.filter(valid).slice(0, MOST);
    } catch {
      this.kept = false;
    }
  }

  private save(): void {
    try {
      localStorage.setItem(STORE, JSON.stringify(this.list));
    } catch {
      this.kept = false;
    }
  }

  /** 맨 앞에 둔다. 맨 앞이 마지막으로 한 캐릭터다. */
  use(h: Hero): void {
    this.list = [h, ...this.list.filter((q) => q !== h)].slice(0, MOST);
    this.save();
  }

  drop(h: Hero): void {
    this.list = this.list.filter((q) => q !== h);
    this.save();
  }
}
