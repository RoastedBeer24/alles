// 성장: 레벨이 오르며 고르는 길과 단련, 그리고 1레벨부터 12레벨까지 얻는 것의 차례. 가방의 한 갈래로 열린다.
// 고르는 동안은 여기에만 적어 두고, 정한다고 누를 때 한꺼번에 보낸다.

import { glyph } from "../art/icons";
import { CLASSES, SKILLS } from "../sim/classes";
import { advise, advised, type Boon, boonLevels, boonsAt, boonText, canTake, due, type FeatId, FEATS, type Gain, GAINS, type Grow, growInto, MAX_LEVEL, nextBoon, PATH_LEVEL, type PathId, PATHS, pathsOf, rawOf } from "../sim/growth";
import { type Abil, ABIL_NAME, ABILS, type Hero, modOf } from "../sim/hero";
import { maxHpOf } from "../sim/items";
import type { Action, EntityState } from "../sim/types";
import { btn, el } from "./dom";

/** 고를 것이 남아 있는가. 화면 아래의 알림이 이것을 읽는다. */
export const pending = (h: Hero | null, level: number): number => {
  if (!h) return 0;
  const d = due(h, level);
  return Number(d.path) + d.boons;
};
/** 이 레벨에 얻는 것의 이름들. */
export function news(h: Hero, level: number): string[] {
  const path = h.grow?.path ? (PATHS[h.grow.path].gains[level] ?? []) : [];
  return [...(GAINS[h.cls][level] ?? []), ...path].map((g) => g.name).concat(level === PATH_LEVEL && !h.grow?.path ? ["길 고르기"] : [], boonLevels(h.cls).includes(level) ? ["단련"] : []);
}

export class GrowPage {
  /** 고르고 있는 것. 없으면 지금 그대로다. */
  private draft: Grow | null = null;
  private who = 0;
  private half: Abil | null = null;
  constructor(private act: (a: Action) => void, private redraw: () => void) {}

  /** 창을 닫거나 다른 사람을 고르면 고르던 것을 버린다. */
  forget(): void {
    this.draft = null;
    this.half = null;
  }

  draw(me: EntityState, calm: boolean, camp: boolean): HTMLElement {
    if (this.who !== me.id) this.forget(), (this.who = me.id);
    const box = el("section", "grow"), now = me.hero!, raw = rawOf(now);
    box.dataset.s = `grow-${me.id}`;
    const h = this.draft ? growInto(raw, this.draft, me.level) : now, left = due(h, me.level), more = Number(left.path) + left.boons;
    const set = (g: Partial<Grow>) => ((this.draft = { path: h.grow?.path ?? null, boons: h.grow?.boons ?? [], ...g }), (this.half = null), this.redraw());
    if (more || this.draft) {
      const pick = el("div", "picking");
      pick.append(el("h4", "", more ? `고를 것이 ${more}가지 남았다` : "다 골랐다"));
      if (left.path) pick.append(this.paths(h, (path) => set({ path })));
      else if (left.boons) pick.append(this.boons(h, (b) => set({ boons: [...(h.grow?.boons ?? []), b] }), me.level));
      if (this.draft) pick.append(this.chosen(h, set));
      const foot = el("div", "foot"), changed = JSON.stringify(h.grow) !== JSON.stringify(now.grow);
      if (more) foot.append(this.key(btn("", "추천대로 채우기", () => ((this.draft = { ...advise(h, me.level).grow! }), this.redraw())), "advise"));
      if (this.draft) foot.append(this.key(btn("", "그만두기", () => (this.forget(), this.redraw())), "drop"));
      const go = this.key(btn("do", calm ? (more ? "여기까지 정하기" : "이대로 정하기") : "싸우는 동안에는 정할 수 없다", () => (this.act({ kind: "grow", path: h.grow!.path, boons: h.grow!.boons, who: me.id }), this.forget())), "go");
      go.disabled = !calm || !changed;
      foot.append(go);
      pick.append(foot);
      box.append(pick);
    } else if (h.grow?.path || h.grow?.boons.length) {
      const again = el("div", "again");
      if (camp) again.append(this.key(btn("", "처음부터 다시 고르기", () => set({ path: null, boons: [] })), "again"), el("small", "", "야영지에서는 언제든 바꿀 수 있다"));
      else again.append(el("small", "", "고른 것은 야영지에서 바꿀 수 있다"));
      box.append(again);
    }
    box.append(this.steps(h, me.level));
    return box;
  }

  private key(b: HTMLButtonElement, name: string): HTMLButtonElement {
    b.dataset.f = `grow-${name}`;
    return b;
  }

  /** 길 둘을 나란히 놓고, 앞으로 얻을 것까지 보여 준다. */
  private paths(h: Hero, take: (p: PathId) => void): HTMLElement {
    const row = el("div", "ways");
    for (const id of pathsOf(h.cls)) {
      const p = PATHS[id], b = this.key(btn("way", "", () => take(id)), id), list = el("ul");
      for (const [l, gains] of Object.entries(p.gains))
        for (const g of gains) {
          const li = el("li");
          li.append(el("i", "", l), el("b", "", g.name), el("span", "", g.note));
          list.append(li);
        }
      const name = el("strong", "", p.name);
      if (advised(h.cls) === id) name.append(el("em", "", "추천"));
      b.append(name, el("span", "note", p.note), list);
      row.append(b);
    }
    return row;
  }

  private boons(h: Hero, take: (b: Boon) => void, level: number): HTMLElement {
    const box = el("div", "boons"), n = (h.grow?.boons.length ?? 0) + 1, best = nextBoon(h), abil = el("div", "abils");
    box.append(el("p", "note", `단련 ${n} / ${boonsAt(h.cls, level)} · 능력치에 점수 둘을 나누거나, 재주를 하나 익힌다`));
    for (const a of ABILS) {
      // 두 번 누른다: 같은 것을 누르면 +2, 다른 것을 누르면 +1씩
      const b = this.key(btn(this.half === a ? "on" : "", "", () => {
        if (!this.half) return (this.half = a), this.redraw();
        const [p, q] = [this.half, a].sort((x, y) => ABILS.indexOf(x) - ABILS.indexOf(y)) as [Abil, Abil];
        take(`${p}+${q}`);
      }), a);
      b.disabled = this.half ? !canTake(h, `${this.half}+${a}`) : !ABILS.some((q) => canTake(h, `${a}+${q}`));
      const at = h.abil[a] + (this.half === a ? 1 : 0), v = modOf(at);
      b.append(el("small", "", ABIL_NAME[a]), el("b", "", String(at)), el("span", "", v < 0 ? `−${-v}` : `+${v}`));
      if (CLASSES[h.cls].main === a) b.classList.add("main");
      abil.append(b);
    }
    box.append(abil, el("small", "tip", this.half ? `${ABIL_NAME[this.half]} +1. 하나 더 고른다 (같은 것을 누르면 +2)` : `추천: ${boonText(best, ABIL_NAME).name}`));
    const feats = el("div", "feats");
    for (const id of Object.keys(FEATS) as FeatId[]) {
      if (!canTake(h, id)) continue;
      const b = this.key(btn(`feat${best === id ? " best" : ""}`, "", () => take(id)), id);
      b.append(el("b", "", FEATS[id].name), el("span", "note", FEATS[id].note));
      feats.append(b);
    }
    box.append(feats);
    return box;
  }

  /** 고른 것을 늘어놓는다. 누르면 그것부터 다시 고른다. */
  private chosen(h: Hero, set: (g: Partial<Grow>) => void): HTMLElement {
    const row = el("div", "chosen"), g = h.grow!;
    if (g.path) row.append(this.key(btn("", `${PATHS[g.path].name} ✕`, () => set({ path: null })), "no-path"));
    g.boons.forEach((b, i) => row.append(this.key(btn("", `${boonText(b, ABIL_NAME).name} ✕`, () => set({ boons: g.boons.slice(0, i) })), `no-${i}`)));
    return row;
  }

  /** 1레벨부터 12레벨까지. 아직 오지 않은 것은 흐리게. */
  private steps(h: Hero, level: number): HTMLElement {
    const list = el("ol", "ladder"), at = boonLevels(h.cls);
    for (let l = 1; l <= MAX_LEVEL; l++) {
      const row = el("li", l > level ? "later" : l === level ? "now" : ""), body = el("div");
      const add = (name: string, note: string, cls = "", g?: Gain) => {
        const d = el("div", `got ${cls}`), t = el("span");
        t.append(el("b", "", name), el("span", "note", note));
        if (g?.learn) d.append(glyph(SKILLS[g.learn].glyph, SKILLS[g.learn].tint, 2));
        d.append(t);
        body.append(d);
      };
      if (l === 1) add(CLASSES[h.cls].name, [...CLASSES[h.cls].skills, CLASSES[h.cls].bonus].map((s) => SKILLS[s].name).join(", "));
      for (const g of GAINS[h.cls][l] ?? []) add(g.name, g.note, "", g);
      if (l === PATH_LEVEL && !h.grow?.path) add("길을 고른다", pathsOf(h.cls).map((p) => PATHS[p].name).join(" · "), "open");
      if (h.grow?.path) for (const g of PATHS[h.grow.path].gains[l] ?? []) add(g.name, g.note, "way", g);
      const i = at.indexOf(l), b = h.grow?.boons[i];
      if (i >= 0) b ? add(boonText(b, ABIL_NAME).name, boonText(b, ABIL_NAME).note, "boon") : add("단련", "능력치에 점수 둘, 또는 재주 하나", "open");
      // 얻는 것이 적은 레벨에도 체력과 자원은 오른다
      if (!body.childElementCount) add("몸이 단단해진다", `최대 체력 +${maxHpOf(h, l) - maxHpOf(h, l - 1)}`, "plain");
      row.append(el("span", "lv", String(l)), body);
      list.append(row);
    }
    return list;
  }
}
