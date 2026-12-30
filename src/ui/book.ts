// 지도와 임무 기록을 한 창에 담는다. 지도(M)는 끌고 휠로 키우며, 더 줄이면 세계 지도로 넘어간다.
// 임무(J)는 왼쪽에서 고르고 오른쪽에서 읽는다.
// 글은 src/story/quests.ts에 있고, 무엇이 적혔는지는 스냅샷의 book이 알려 준다.

import { bend, paintRealm } from "../art/realm";
import { mapName } from "../maps";
import { PARCH, type Region, REGIONS, ROADS } from "../maps/realm";
import type { GameMap } from "../sim/map";
import type { BondState } from "../sim/bonds";
import type { BookState } from "../sim/tale";
import type { EntityState } from "../sim/types";
import { PEOPLE } from "../story/cast";
import { bearing, deedOf, hearsay, isPal, REFUGE, STAGES, TIES, VALUES, weigh } from "../story/deeds";
import type { Npc } from "../story/types";
import { goalOf, lineOf, QUESTS, stateOf } from "../story/quests";
import { btn, el } from "./dom";
import { ui } from "./scale";
import { settings, TOUCH } from "./settings";
import { dot, type GoalMark, goalMarks, type Sheet, sheetFor, inSight, stampMark, type Seen, track } from "./sheet";
import { Frame } from "./window";
import "./book.css";

export type BookTab = "지도" | "임무" | "사람들";
const MOST = 8;
const END = { done: "마쳤다", fail: "끝났다" };

export class Book {
  readonly root = el("div", "panel book");
  private head = el("div", "head");
  private body = el("div", "body");
  private chart = el("div", "chart");
  private canvas = el("canvas");
  private tip = el("div", "tip");
  private quests = el("div", "quests");
  open = false;
  tab: BookTab = "지도";
  private key = "";
  private pick = "";
  /** 사람들 쪽에서 고른 사람. "*"는 떠도는 말. */
  private soul = "";
  /** 지난번에 읽은 줄의 수. 늘어난 임무에는 점을 찍는다. */
  private read = new Map<string, number>();
  /** 지도에서 보는 자리(맵 좌표)와, 그림 한 픽셀의 크기(CSS 픽셀). 0이면 아직 정하지 않았다. */
  private look = { x: 0, z: 0, zoom: 0 };
  private map: GameMap | null = null;
  private marks: GoalMark[] = [];
  private mouse: { x: number; y: number } | null = null;
  private focus = "";
  /** 세계 지도를 펴 두었는가. */
  private wide = false;
  private parch = document.createElement("canvas");
  private drawn = "";
  private here = "";
  private spun = 0;
  private known: string[] = [];
  private tools = el("div", "zoomer");

  /** 고른 곳: 맵의 자리면 id, 이웃한 지역이면 "@지역". */
  private goal = "";
  /** 고른 곳에 겹쳐 있던 임무. 카드에서 펼 수 있다. */
  private errand = "";
  private card = el("div", "tip go");

  /** go는 지도에서 고른 곳으로 떠나라고 알린다. */
  constructor(private go: (to: string) => void) {
    this.root.setAttribute("role", "dialog");
    this.root.setAttribute("aria-label", "지도와 임무");
    const zoom = (by: number) => this.zoom(by, this.canvas.clientWidth / 2, this.canvas.clientHeight / 2);
    this.tools.append(btn("near", "+", () => zoom(1.5)), btn("near", "−", () => zoom(1 / 1.5)), btn("near", "내 자리", () => (this.look.zoom = 0)), btn("over", "세계 지도", () => this.spread(!this.wide)));
    this.chart.append(this.canvas, this.tools, this.tip, this.card);
    this.root.append(this.head, this.body);
    if (!TOUCH) new Frame(this.root, this.head, "alles.book.1", { w: 1000, h: 640 }, { w: 560, h: 380 });
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      const p = this.spot(e);
      // 한 번에 굴리다가 넘어가 버리지 않게, 잠깐 쉬었다 굴릴 때만 넘긴다
      const rest = e.timeStamp - this.spun > 300;
      this.spun = e.timeStamp;
      if (this.wide) return void (rest && e.deltaY < 0 && this.spread(false));
      if (rest && e.deltaY > 0 && this.look.zoom && this.look.zoom <= this.least() * 1.01) return this.spread(true);
      this.zoom(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y);
    }, { passive: false });
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button) return;
      this.canvas.setPointerCapture(e.pointerId);
      const from = { ...this.look }, s = this.sheet;
      let far = false;
      const move = (m: PointerEvent) => {
        const dx = (m.clientX - e.clientX) / ui.k, dy = (m.clientY - e.clientY) / ui.k;
        far ||= Math.hypot(dx, dy) > 4;
        if (!far || !s || this.wide) return;
        this.canvas.classList.add("drag");
        (this.look.x = from.x - dx / (from.zoom * s.scale)), (this.look.z = from.z - dy / (from.zoom * s.scale));
      };
      const up = () => {
        this.canvas.removeEventListener("pointermove", move);
        this.canvas.classList.remove("drag");
        for (const k of ["pointerup", "pointercancel"]) this.canvas.removeEventListener(k, up);
        const p = this.spot(e);
        if (far) return;
        if (this.wide) {
          const r = this.region(p.x, p.y);
          return r?.id === this.here ? this.spread(false) : this.choose(r && this.known.includes(`${r.id}!`) ? `@${r.id}` : "");
        }
        const at = this.place(p.x, p.y), on = this.over(p.x, p.y);
        this.choose(at?.id ?? "", on?.quest ?? "");
        if (on && !at) this.show("임무", on.quest);
      };
      this.canvas.addEventListener("pointermove", move);
      for (const k of ["pointerup", "pointercancel"]) this.canvas.addEventListener(k, up);
    });
    this.canvas.addEventListener("pointermove", (e) => (this.mouse = this.spot(e)));
    this.canvas.addEventListener("pointerleave", () => (this.mouse = null));
  }

  /** 키 배정이 바뀌면 글자를 다시 쓴다. */
  sync(): void {
    this.key = "";
  }

  /** 그 쪽을 편다. 이미 펴져 있으면 닫는다. */
  toggle(tab: BookTab, on = !(this.open && this.tab === tab)): void {
    this.open = on;
    this.tab = tab;
    this.key = "";
    this.mouse = null;
    this.focus = "";
    this.choose("");
    this.look.zoom = 0;
    this.spread(false);
    this.root.classList.toggle("on", on);
    document.body.classList.toggle("booked", on);
  }
  close(): void {
    if (this.open) this.toggle(this.tab, false);
  }
  show(tab: BookTab, quest = ""): void {
    this.toggle(tab, true);
    if (quest) tab === "사람들" ? (this.soul = quest) : (this.pick = quest);
  }
  /** 새 판을 열었다. 이미 적힌 것은 읽은 것으로 친다. */
  forget(): void {
    this.read.clear();
    this.fresh = true;
    this.pick = "";
  }
  private fresh = true;

  private get sheet(): Sheet | null {
    return this.map && sheetFor(this.map);
  }

  private told: number[][] = [];
  update(map: GameMap, book: BookState, bonds: BondState, me: EntityState, all: Iterable<Seen>, told: number[][] = []): void {
    this.told = told;
    if (this.map !== map) (this.map = map), (this.look.zoom = 0);
    if (this.fresh && book.tale.length) {
      this.fresh = false;
      for (const id of Object.keys(QUESTS)) this.read.set(id, this.linesOf(id, book).length);
    }
    if (!this.open) return;
    const key = JSON.stringify([this.tab, this.wide, this.pick, track.id, map.id, this.tab === "임무" && [book.tale, book.goals], this.tab === "사람들" && [this.soul, me.id, bonds]]);
    if (key !== this.key) {
      const at = (document.activeElement as HTMLElement | null)?.dataset?.f;
      this.key = key;
      const tabs = el("div", "tabs");
      for (const [t, act] of [["지도", "map"], ["임무", "quests"], ["사람들", null]] as const) {
        const b = btn(t === this.tab ? "on" : "", TOUCH || !act ? t : `${t} ${settings.key(act)}`, () => this.show(t));
        b.dataset.f = `tab-${t}`;
        tabs.append(b);
      }
      this.head.replaceChildren(tabs, el("b", "where", this.tab !== "지도" ? "" : this.wide ? "세계 지도" : map.name), btn("close", TOUCH ? "닫기" : "닫기 Esc", () => this.close()));
      if (this.tab === "지도") this.body.replaceChildren(this.chart);
      else this.tab === "사람들" ? this.souls(bonds, me) : this.write(book), this.body.replaceChildren(this.quests);
      if (at) this.root.querySelector<HTMLElement>(`[data-f="${at}"]`)?.focus({ preventScroll: true });
    }
    if (this.tab !== "지도") return;
    if (this.wide) this.realm(map, book);
    else this.draw(map, book, me, all);
  }

  // ---- 바로 가기

  private trek: string[] = [];
  /** 마우스가 가리킨 자리. */
  private place(x: number, y: number) {
    return this.map?.places?.find((q) => { const [a, b] = this.toView(q.x, q.z); return this.sheet!.been(q.x, q.z) && Math.hypot(a - x, b - y) < 12; }) ?? null;
  }
  /** 고른 곳의 이름과, 갈 수 있으면 가는 단추를 띄운다. */
  private choose(to: string, quest = ""): void {
    this.goal = to;
    this.errand = quest;
    this.card.dataset.key = "";
    this.card.classList.toggle("on", !!to);
  }
  private offer(x: number, y: number, name: string): void {
    const ok = this.trek.includes(this.goal), key = `${this.goal}${ok}`, camp = this.here === "camp";
    if (this.card.dataset.key !== key) {
      this.card.dataset.key = key;
      const way = this.goal[0] === "@" ? ROADS.find((r, i) => this.known.includes(`${i}#`) && r.ends.includes(this.here) && r.ends.includes(this.goal.slice(1))) : null;
      this.card.replaceChildren(el("b", "", name), el("span", "", ok ? way?.text ?? "걸어 본 길로 간다" : camp ? "야영지에서 돌아간 뒤에 떠날 수 있다" : way ? "그리로 난 길까지 걸어 본 적이 없거나, 길이 막혔다" : this.goal[0] === "@" ? "바로 이어진 길을 모른다. 이웃한 곳을 거쳐 간다" : "거기까지 걸어 본 길이 없거나, 이미 그 근처다"), ...(ok ? [btn("", way ? "떠난다" : "여기로 간다", () => this.go(this.goal))] : []), ...(this.errand ? [btn("errand", "임무 보기", () => this.show("임무", this.errand))] : []));
    }
    Object.assign(this.card.style, { left: `${Math.max(8, Math.min(this.canvas.clientWidth - 250, x + 14))}px`, top: `${Math.max(8, Math.min(this.canvas.clientHeight - this.card.offsetHeight - 8, y + 12))}px` });
  }

  // ---- 세계 지도

  private spread(on: boolean): void {
    this.choose("");
    this.wide = on;
    this.tools.classList.toggle("wide", on);
    this.canvas.classList.toggle("wide", on);
    this.tools.querySelector(".over")!.textContent = on ? "지역 지도" : "세계 지도";
    this.tip.classList.remove("on");
  }
  /** 양피지를 창에 맞추는 크기와 놓이는 자리. */
  private fit(): { k: number; x: number; y: number } {
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight, k = Math.min(w / PARCH.w, h / PARCH.h);
    return { k, x: (w - PARCH.w * k) / 2, y: (h - PARCH.h * k) / 2 };
  }
  private region(x: number, y: number): Region | null {
    const f = this.fit(), u = (x - f.x) / f.k, v = (y - f.y) / f.k;
    // 겹친 자리에서는 그림이 가까운 쪽
    return REGIONS.filter((r) => (this.known.includes(r.id) || this.known.includes(`${r.id}!`)) && Math.abs(u - r.at[0]) < r.wide[0] * 0.8 && Math.abs(v - r.at[1]) < r.wide[1] * 0.8)
      .sort((a, b) => Math.hypot(u - a.at[0], v - a.at[1]) - Math.hypot(u - b.at[0], v - b.at[1]))[0] ?? null;
  }
  private road(x: number, y: number): (typeof ROADS)[number] | null {
    const f = this.fit(), u = (x - f.x) / f.k, v = (y - f.y) / f.k;
    return ROADS.find((r, i) => this.known.includes(`${i}#`) && bend(r.line, 8).some(([a, b]) => Math.hypot(a - u, b - v) < 5)) ?? null;
  }

  private realm(map: GameMap, book: BookState): void {
    const c = this.canvas, dpr = Math.min(2, (window.devicePixelRatio || 1) * ui.k), w = this.chart.clientWidth, h = this.chart.clientHeight, g = c.getContext("2d")!, key = book.realm.join();
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) (c.width = Math.round(w * dpr)), (c.height = Math.round(h * dpr));
    this.known = book.realm;
    this.trek = book.trek;
    this.here = map.site ?? map.id;
    if (key !== this.drawn) {
      this.drawn = key;
      const pix = paintRealm(book.realm);
      (this.parch.width = pix.w), (this.parch.height = pix.h);
      const img = new ImageData(pix.w, pix.h);
      img.data.set(pix.data);
      this.parch.getContext("2d")!.putImageData(img, 0, 0);
    }
    const f = this.fit(), at = ([x, y]: readonly [number, number]): [number, number] => [f.x + x * f.k, f.y + y * f.k], now = track.now(book.goals), beat = performance.now() / 260;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#16121d";
    g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    g.drawImage(this.parch, f.x, f.y, PARCH.w * f.k, PARCH.h * f.k);
    const size = Math.max(11, Math.min(17, f.k * 6)), face = getComputedStyle(document.body).fontFamily;
    g.textAlign = "center";
    g.lineJoin = "round";
    for (const r of REGIONS) {
      const been = book.realm.includes(`${r.id}!`);
      if (!been && !book.realm.includes(r.id)) continue;
      const [x, y] = at([r.at[0], r.at[1] + 11]), ty = y + size;
      g.font = `${been ? 700 : 500} ${size}px ${face}`;
      g.lineWidth = 4;
      g.strokeStyle = "rgba(214,188,142,0.92)";
      g.strokeText(r.name, x, ty);
      g.fillStyle = been ? "#2c1a14" : "#59402c";
      g.fillText(r.name, x, ty);
      const goals = book.goals.filter((q) => goalOf(q)?.at?.some((a) => a.startsWith(`${r.id}:`))), mine = goals.some((q) => q.startsWith(`${now}.`));
      if (goals.length) stampMark(g, "goal", ...at([r.at[0] + 17, r.at[1] - 10]), Math.max(1.4, f.k * (mine ? 0.8 : 0.6)), !mine);
      if (r.id === this.here) {
        // 일행이 있는 곳: 위에서 까닥이는 화살
        const [px, py] = at([r.at[0], r.at[1] - 13]), q = Math.max(1, f.k * 0.55), up = Math.round(2 * Math.sin(beat)) * q;
        g.beginPath();
        for (const [i, [dx, dy]] of ([[0, 0], [-6, -8], [-2.5, -8], [-2.5, -15], [2.5, -15], [2.5, -8], [6, -8]] as const).entries()) i ? g.lineTo(px + dx * q, py + dy * q + up) : g.moveTo(px, py + up);
        g.closePath();
        (g.lineWidth = 3 * q), (g.strokeStyle = "#0e0b14"), g.stroke();
        (g.fillStyle = "#e2493a"), g.fill();
      }
    }
    const m = this.mouse, on = m && this.region(m.x, m.y), way = m && !on && this.road(m.x, m.y);
    this.canvas.classList.toggle("point", !!on && (on.id === this.here || book.realm.includes(`${on.id}!`)));
    this.tip.classList.toggle("on", !!(on || way) && `@${on?.id}` !== this.goal);
    const to = REGIONS.find((r) => `@${r.id}` === this.goal);
    if (to) this.offer(...at(to.at), to.name);
    if (!m) return;
    if (on) {
      const been = book.realm.includes(`${on.id}!`), goals = book.goals.filter((q) => goalOf(q)?.at?.some((a) => a.startsWith(`${on.id}:`)));
      this.tip.replaceChildren(el("b", "", on.name), el("span", "", been ? on.about : on.rumor), ...(on.level ? [el("small", "", `레벨 ${on.level[0]}~${on.level[1]}의 일행에게 알맞다`)] : []), ...goals.slice(0, 4).map((q) => el("span", "errand", `◆ ${goalOf(q)!.text}`)));
    } else if (way) {
      const name = (id: string) => REGIONS.find((r) => r.id === id)!.name;
      this.tip.replaceChildren(el("b", "", way.ends.map(name).join(" · ")), el("span", "", way.text));
    }
    if (on || way) Object.assign(this.tip.style, { left: `${Math.min(w - 250, m.x + 16)}px`, top: `${Math.min(h - this.tip.offsetHeight - 8, m.y + 14)}px` });
  }

  // ---- 지도

  private zoom(by: number, x: number, y: number): void {
    const s = this.sheet, w = this.canvas.clientWidth, h = this.canvas.clientHeight, was = this.look.zoom;
    if (!s || !was) return;
    const now = Math.max(this.least(), Math.min(MOST, was * by));
    // 가리킨 자리가 제자리에 있게 한다
    this.look.x += ((x - w / 2) / s.scale) * (1 / was - 1 / now);
    this.look.z += ((y - h / 2) / s.scale) * (1 / was - 1 / now);
    this.look.zoom = now;
  }
  /** 온 지도가 들어오는 크기. */
  private least(): number {
    const s = this.sheet!;
    return Math.min(MOST, this.canvas.clientWidth / s.canvas.width, this.canvas.clientHeight / s.canvas.height);
  }
  private toView(x: number, z: number): [number, number] {
    const k = this.look.zoom * this.sheet!.scale;
    return [this.canvas.clientWidth / 2 + (x - this.look.x) * k, this.canvas.clientHeight / 2 + (z - this.look.z) * k];
  }
  private over(x: number, y: number): GoalMark | null {
    return this.marks.find((q) => { const [a, b] = this.toView(q.x, q.z); return Math.hypot(a - x, b - y) < 14; }) ?? null;
  }

  /** 마우스가 지도의 어디에 있는가 (UI의 px). */
  private spot(e: MouseEvent): { x: number; y: number } {
    const r = this.canvas.getBoundingClientRect();
    return ui.at({ x: e.clientX - r.left, y: e.clientY - r.top });
  }

  private draw(map: GameMap, book: BookState, me: EntityState, all: Iterable<Seen>): void {
    const c = this.canvas, dpr = Math.min(2, (window.devicePixelRatio || 1) * ui.k), w = this.chart.clientWidth, h = this.chart.clientHeight, s = this.sheet!, g = c.getContext("2d")!;
    if (!w || !h) return;
    if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) (c.width = Math.round(w * dpr)), (c.height = Math.round(h * dpr));
    this.marks = goalMarks(map, book.goals, me);
    const list = [...all], self = list.find((a) => a.e.id === me.id) ?? me, l = this.look, least = this.least();
    if (!l.zoom) {
      // 임무에서 찾아왔으면 그 자리를, 아니면 내가 선 자리를 가운데에 둔다
      const to = this.marks.find((q) => q.key === this.focus) ?? self;
      Object.assign(l, { x: to.x, z: to.z, zoom: Math.min(MOST, Math.max(least, map.w > 200 ? 2 : 2.5)) });
    }
    l.zoom = Math.max(least, l.zoom);
    // 지도가 창보다 작은 쪽은 가운데에, 큰 쪽은 끝을 넘지 않게
    const keep = (v: number, all: number, view: number) => (view >= all ? all / 2 : Math.max(view / 2, Math.min(all - view / 2, v)));
    l.x = keep(l.x, map.w, w / (l.zoom * s.scale));
    l.z = keep(l.z, map.h, h / (l.zoom * s.scale));
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.fillStyle = "#16121d";
    g.fillRect(0, 0, w, h);
    g.imageSmoothingEnabled = false;
    const [ox, oy] = this.toView(0, 0);
    if (s.ready) g.drawImage(s.canvas, Math.round(ox), Math.round(oy), s.canvas.width * l.zoom, s.canvas.height * l.zoom);
    else return;
    const k = l.zoom >= 3 ? 2 : l.zoom >= 1.6 ? 1.5 : 1, id = track.now(book.goals), taken: [number, number, number, number][] = [];
    const spots = (map.places ?? []).filter((p) => s.been(p.x, p.z));
    for (const p of spots) stampMark(g, p.icon, ...this.toView(p.x, p.z), k);
    for (const [x, z, kind] of this.told) stampMark(g, kind ? "rumor" : "told", ...this.toView(x / 10, z / 10), k);
    for (const { e, x, z } of inSight(list, me)) dot(g, e, ...this.toView(x, z), false, 1);
    for (const q of [...this.marks].sort((a, b) => Number(a.quest === id) - Number(b.quest === id))) {
      const [x, y] = this.toView(q.x, q.z);
      if (q.quest === id) (g.strokeStyle = "rgba(255,224,138,0.75)"), (g.lineWidth = 1.5), g.beginPath(), g.arc(x, y - 1, 13 + 2 * Math.sin(performance.now() / 260), 0, Math.PI * 2), g.stroke();
      stampMark(g, "goal", x, y, q.quest === id ? 2 : 1.5, q.quest !== id);
    }
    dot(g, me, ...this.toView(self.x, self.z), true, 1.3);
    // 이름은 겹치면 뒤엣것을 쉰다
    g.font = `600 12px ${getComputedStyle(document.body).fontFamily}`;
    g.textAlign = "center";
    g.lineJoin = "round";
    for (const p of spots) {
      const [x, y] = this.toView(p.x, p.z), tw = g.measureText(p.name).width / 2 + 4, ty = y + 6 * k + 11, box: [number, number, number, number] = [x - tw, ty - 12, x + tw, ty + 4];
      if (taken.some((t) => t[0] < box[2] && t[2] > box[0] && t[1] < box[3] && t[3] > box[1])) continue;
      taken.push(box);
      g.lineWidth = 4;
      g.strokeStyle = "rgba(14,11,20,0.9)";
      g.strokeText(p.name, x, ty);
      g.fillStyle = "#f3e9cd";
      g.fillText(p.name, x, ty);
    }
    const m = this.mouse, on = m && this.over(m.x, m.y), to = this.goal && spots.find((p) => p.id === this.goal);
    this.trek = book.trek;
    this.here = map.site ?? map.id;
    if (to) this.offer(...this.toView(to.x, to.z), to.name);
    this.canvas.classList.toggle("point", !!on || !!(m && this.place(m.x, m.y)));
    this.tip.classList.toggle("on", !!on);
    if (on && m) {
      this.tip.replaceChildren(el("b", "", QUESTS[on.quest].title), el("span", "", on.text), ...(on.away ? [el("small", "", "이 길목으로 나간다")] : []));
      Object.assign(this.tip.style, { left: `${Math.min(w - 250, m.x + 16)}px`, top: `${Math.min(h - 80, m.y + 14)}px` });
    }
  }

  // ---- 임무

  private linesOf(quest: string, book: BookState) {
    return book.tale.flatMap((k) => { const l = lineOf(k); return l?.quest === quest ? [l] : []; });
  }

  /** 만난 사람들: 나를 어떻게 여기는지, 그렇게 여기는 까닭, 떠도는 말. 숫자는 없다. */
  private souls(b: BondState, me: EntityState): void {
    const list = el("nav", "names"), page = el("section", "page"), seat = Math.max(0, b.seats.indexOf(me.id)), was = this.quests.querySelector<HTMLElement>(".names")?.scrollTop ?? 0;
    const at = (q: BondState["people"][number]) => q.stage[seat] ?? 2, word = (q: BondState["people"][number]) => ((q.heart[seat] ?? 0) >= 2 ? "연인" : STAGES[at(q)]), pals = b.people.filter((q) => isPal(q.who)), folk = b.people.filter((q) => !isPal(q.who) && (at(q) !== 2 || q.why.length)).sort((p, q) => Math.abs(at(q) - 2) - Math.abs(at(p) - 2));
    if (this.soul !== "*" && !b.people.some((q) => q.who === this.soul)) this.soul = pals[0]?.who ?? folk[0]?.who ?? "*";
    const tag = (text: string, s: number) => { const e = el("em", "", text); e.dataset.s = String(s); return e; };
    for (const [title, qs] of [["동료", pals], ["만난 사람들", folk]] as const) {
      if (!qs.length) continue;
      list.append(el("h4", "", title));
      for (const q of qs) {
        const o = btn(q.who === this.soul ? "on" : "", "", () => (this.soul = q.who));
        o.dataset.f = `soul-${q.who}`;
        o.append(el("span", "", PEOPLE[q.who].name), tag(word(q), (q.heart[seat] ?? 0) >= 2 ? 4 : at(q)));
        list.append(o);
      }
    }
    const rest = b.people.length - pals.length - folk.length;
    if (rest) list.append(el("small", "rest", folk.length ? `그 밖의 ${rest}명과는 보통이다` : `만난 ${rest}명과는 아직 보통이다`));
    list.append(el("h4", "", "소문"));
    const o = btn(this.soul === "*" ? "on" : "", "", () => (this.soul = "*"));
    o.dataset.f = "soul-*";
    o.append(el("span", "", "떠도는 말"), el("em", "", b.talk.length ? String(b.talk.length) : ""));
    list.append(o);
    this.soul === "*" ? this.rumors(b, page) : this.portrait(b, b.people.find((q) => q.who === this.soul)!, seat, word, page);
    this.quests.replaceChildren(list, page);
    list.scrollTop = was;
  }
  private portrait(b: BondState, q: BondState["people"][number], seat: number, word: (q: BondState["people"][number]) => string, page: HTMLElement): void {
    const who: Npc = q.who, s = q.stage[seat] ?? 2, top = el("div", "top"), end = el("span", "end", word(q));
    end.dataset.s = String((q.heart[seat] ?? 0) >= 2 ? 4 : s);
    top.append(el("h3", "", PEOPLE[who].name), end);
    page.append(top, el("p", "role", PEOPLE[who].title), el("p", "", bearing(who, s) ?? "아직은 서로를 지켜보는 사이다."));
    if (q.left && isPal(who)) page.append(el("p", "bad", `우리에게 등을 돌리고 떠났다. ${REFUGE[who]}에 있다고 한다.`));
    const why = el("ul", "why"), told = q.why.flatMap((raw) => {
      const sorry = raw[0] === "~", id = sorry ? raw.slice(1) : raw, d = deedOf(id), n = weigh(who, id);
      return d && n ? [{ text: d.text, n, sorry }] : [];
    });
    page.append(el("h4", "", "마음에 둔 일"));
    for (const t of told.reverse()) {
      const li = el("li", t.n < 0 ? "bad" : "", `${t.text}.`);
      if (t.sorry) li.append(el("small", "", isPal(who) ? "사과를 받아들였다" : "이야기하고 풀었다"));
      why.append(li);
    }
    if (!told.length) why.append(el("li", "none", "아직 이렇다 할 일이 없다."));
    page.append(why);
    if (!isPal(who)) return;
    page.append(el("h4", "", "귀히 여기는 것"), el("p", "", `${VALUES[who].love}.`), el("h4", "", "참지 못하는 것"), el("p", "", `${VALUES[who].hate}.`));
    const ties = b.ties.filter(([id]) => TIES[id]?.two.includes(who));
    if (ties.length) page.append(el("h4", "", "동료와의 사이"), ...ties.map(([id, n]) => el("p", "", TIES[id].text[n + 1])));
  }
  private rumors(b: BondState, page: HTMLElement): void {
    const top = el("div", "top"), ul = el("ul", "why");
    top.append(el("h3", "", "떠도는 말"));
    page.append(top, el("p", "", b.talk.length ? "우리 귀에까지 돌아온 우리의 이야기다. 소문은 사람이 드나드는 길을 따라 하룻밤에 한 고장씩 간다." : "우리 이야기가 어떻게 도는지 아직 들은 것이 없다. 판달린 광장의 난 할멈이라면 알 것이다."));
    for (const [id, big, lands, how] of [...b.talk].reverse()) {
      const d = deedOf(id);
      if (!d?.told) continue;
      const li = el("li", d.word === -1 ? "bad" : "", hearsay("nan", id, big ? 3 : 1, false, how === 2)!.text);
      li.append(el("small", "", lands.map((l) => REGIONS.find((r) => r.id === l)?.name ?? "").filter(Boolean).join(", ") + ["", " · 말이 순해졌다", " · 누구 짓인지는 모른다"][how]));
      ul.append(li);
    }
    page.append(ul);
  }

  private write(book: BookState): void {
    const list = el("nav", "names"), page = el("section", "page"), ids = Object.keys(QUESTS).filter((q) => stateOf(q, book.tale)), open = ids.filter((q) => stateOf(q, book.tale) === "open"), shut = ids.filter((q) => !open.includes(q));
    // 최근에 소식이 있던 임무가 위로 온다. 큰 줄기는 늘 맨 위다
    const late = (q: string) => (QUESTS[q].main ? 1e9 : book.tale.reduce((at, k, i) => (k.startsWith(`${q}.`) ? i : at), -1));
    open.sort((a, b) => late(b) - late(a));
    shut.sort((a, b) => late(b) - late(a));
    if (!ids.includes(this.pick)) this.pick = track.now(book.goals) || (open[0] ?? shut[0] ?? "");
    const now = track.now(book.goals), was = this.quests.querySelector<HTMLElement>(".names")?.scrollTop ?? 0;
    for (const [title, qs] of [["진행 중", open], ["끝난 일", shut]] as const) {
      if (!qs.length) continue;
      list.append(el("h4", "", title));
      for (const q of qs) {
        const st = stateOf(q, book.tale), b = btn(`${q === this.pick ? "on" : ""}${st === "open" ? "" : " shut"}`, "", () => (this.pick = q));
        b.dataset.f = `quest-${q}`;
        b.append(el("span", "", QUESTS[q].title));
        if (q === now) b.append(el("i", "follow", "◆"));
        if (this.linesOf(q, book).length > (this.read.get(q) ?? 0) && q !== this.pick) b.append(el("i", "new", "새 글"));
        list.append(b);
      }
    }
    const q = this.pick;
    if (!q) page.append(el("p", "none", "아직 적힌 것이 없다."));
    else {
      const lines = this.linesOf(q, book), st = stateOf(q, book.tale)!, goals = book.goals.filter((g) => g.startsWith(`${q}.`)), top = el("div", "top");
      this.read.set(q, lines.length);
      top.append(el("h3", "", QUESTS[q].title));
      if (st !== "open") top.append(el("span", `end ${st}`, END[st]));
      else {
        const b = btn(q === now ? "on" : "", q === now ? "◆ 따라가는 중" : "이 임무 따라가기", () => track.set(q));
        b.dataset.f = "track";
        b.title = "작은 지도 아래에 할 일을 띄워 둔다";
        top.append(b);
      }
      page.append(top);
      if (goals.length) {
        const ul = el("ul", "goals");
        for (const g of goals) {
          const o = goalOf(g)!, li = el("li", ""), marked = this.map && goalMarks(this.map, [g], { x: 0, z: 0 })[0], t = el("div", "");
          t.append(el("span", "", o.text));
          const far = o.at?.[0].split(":")[0], here = this.map?.site ?? this.map?.id;
          if (far && far !== here && !o.at!.some((a) => a.startsWith(`${here}:`))) t.append(el("small", "", mapName(far)));
          li.append(t);
          if (marked) {
            const b = btn("", "지도에서 보기", () => (this.show("지도"), (this.focus = g)));
            b.dataset.f = `goal-${g}`;
            li.append(b);
          }
          ul.append(li);
        }
        page.append(el("h4", "", "할 일"), ul);
      }
      const ol = el("ol", "lines");
      for (const l of lines) ol.append(el("li", l.end ?? "", l.text));
      page.append(el("h4", "", "있었던 일"), ol);
    }
    this.quests.replaceChildren(list, page);
    list.scrollTop = was;
  }
}
