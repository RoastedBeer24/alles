// 만든 캐릭터의 목록. 이 브라우저에만 저장한다. 레벨과 장비까지 이어지는 저장은 5단계(멀티와 저장)에서 붙인다.

import { CLASSES } from "../sim/classes";
import { tidyLooks } from "../sim/appearance";
import { ABILS, BACKS, type Hero, RACES, ROLES } from "../sim/hero";

const STORE = "alles.heroes.1";
export const MOST = 8;

/** 저장된 것이 지금의 규칙에 맞는 캐릭터인가. 손댄 값이면 버린다. */
function valid(h: unknown): h is Hero {
  const o = h as Hero;
  return !!o && typeof o.name === "string" && o.name.length > 0 && o.name.length <= 12 && o.race in RACES && o.cls in CLASSES && o.back in BACKS && o.role in ROLES && (o.sex === "f" || o.sex === "m")
    && !!o.abil && ABILS.every((a) => Number.isInteger(o.abil[a]) && o.abil[a] >= 3 && o.abil[a] <= 20);
}
/** 외형은 버리지 않고 고쳐서 받는다. 외형 칸이 없던 때의 캐릭터는 머리 모양만 이어받고 나머지는 종족의 첫 모습이 된다. */
function mend(h: Hero): Hero {
  const { hair, skin: _s, hairColor: _c, ...rest } = h as Hero & { hair?: string; skin?: number; hairColor?: number };
  return { ...rest, looks: tidyLooks(h.looks ?? (h.race === "dragonborn" ? {} : { hair }), h.race, h.sex, RACES[h.race].skins.length) };
}

export class Roster {
  list: Hero[] = [];
  /** 저장이 막힌 곳이면 false. */
  kept = true;

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "[]") as unknown;
      if (Array.isArray(raw)) this.list = raw.filter(valid).slice(0, MOST).map(mend);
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

  /** 고친 모습으로 바꾼다. */
  change(from: Hero, to: Hero): void {
    this.list = this.list.map((q) => (q === from ? to : q));
    this.save();
  }

  drop(h: Hero): void {
    this.list = this.list.filter((q) => q !== h);
    this.save();
  }
}
