// 화면 오른쪽 위: 작은 지도, 따라가는 임무의 할 일, 임무 기록의 알림.
// 작은 지도는 늘 북쪽이 위다. 보이지 않는 적은 찍지 않는다.

import type { GameMap } from "../sim/map";
import type { BookState } from "../sim/tale";
import type { EntityState, SimEvent } from "../sim/types";
import { PEOPLE } from "../story/cast";
import { STAGES } from "../story/deeds";
import type { Npc } from "../story/types";
import { goalOf, QUESTS } from "../story/quests";
import { btn, el } from "./dom";
import { ui } from "./scale";
import { settings, TOUCH } from "./settings";
import { dot, goalMarks, inSight, type Seen, sheetFor, stampMark, track } from "./sheet";

/** 동료들이 방금 일을 어떻게 여겼는가. stage가 0보다 작으면 사이의 이름은 그대로다. */
interface Mind { kind: "mind"; who: Npc[]; good: boolean; stage: number }
type News = (SimEvent & { kind: "quest" }) | Mind;
const HEAD = { new: "새 임무", add: "임무 기록이 늘었다", done: "임무를 마쳤다", fail: "임무가 끝났다" };
const SIZE = TOUCH ? 96 : 176;
/** 알림 하나가 떠 있는 시간과, 한꺼번에 떠 있는 수. */
const STAY = 6, MOST = 3;

export class Minimap {
  readonly root = el("div", "corner");
  private box = btn("mini", "", () => this.onOpen("지도"));
  private canvas = el("canvas");
  private todo = btn("todo", "", () => this.onOpen("임무"));
  private news = el("div", "cards");
  private queue: News[] = [];
  private cards: { root: HTMLElement; left: number }[] = [];
  private key = "";

  constructor(private onOpen: (tab: "지도" | "임무" | "사람들", quest?: string) => void, private ring: () => void) {
    this.box.setAttribute("aria-label", "지도 열기");
    this.box.append(this.canvas, el("i", "north", "북"));
    this.root.append(this.box, this.todo, this.news);
  }

  event(ev: SimEvent, me = 0): void {
    if (ev.kind === "mind") return void (ev.by === me && this.mind(ev.who, ev.good, ev.stage));
    if (ev.kind !== "quest") return;
    // 같은 임무의 소식이 밀려 있으면 하나로 합친다
    const was = this.queue.find((q) => q.kind === "quest" && q.quest === ev.quest) as (News & { kind: "quest" }) | undefined;
    if (was) was.state = was.state === "new" && ev.state === "add" ? "new" : ev.state;
    else this.queue.push({ ...ev });
  }

  /** 같은 일을 같은 쪽으로 여긴 사람은 한 장에 모은다. */
  private mind(who: Npc, good: boolean, stage: number): void {
    const was = stage < 0 && this.queue.find((q): q is Mind => q.kind === "mind" && q.stage < 0 && q.good === good);
    if (was) was.who.includes(who) || was.who.push(who);
    else this.queue.push({ kind: "mind", who: [who], good, stage });
  }

  clear(): void {
    this.cards.forEach((c) => c.root.remove());
    this.cards = [];
    this.key = "";
  }
  /** 다른 판을 열었다. 밀린 소식도 버린다. */
  forget(): void {
    this.queue = [];
    this.clear();
  }

  /** busy면 알림을 미룬다 (대화 중이거나 화면이 가려져 있을 때). */
  update(dt: number, map: GameMap, chart: string, book: BookState, me: EntityState, all: Iterable<Seen>, told: number[][], busy: boolean, fast: boolean): void {
    const on = settings.opt.minimap, sheet = sheetFor(map);
    this.root.classList.toggle("off", !on);
    sheet.update(chart, fast ? 20 : 3);
    this.goals(book, me.mode === "combat");
    if (on) this.draw(map, book, me, all, told);
    for (const c of this.cards) (c.left -= dt), c.root.classList.toggle("gone", c.left < 0.4);
    this.cards = this.cards.filter((c) => c.left > 0 || (c.root.remove(), false));
    if (busy || this.cards.length >= MOST || !this.queue.length || this.cards.some((c) => c.left > STAY - 0.5)) return;
    const ev = this.queue.shift()!, mind = ev.kind === "mind", b = btn(`card ${mind ? `mind ${ev.good ? "good" : "bad"}` : ev.state}`, "", () => (mind ? this.onOpen("사람들", ev.who[0]) : this.onOpen("임무", ev.quest)));
    if (mind) b.append(el("small", "", ev.stage >= 0 ? "사이가 달라졌다" : ev.good ? "좋게 여긴다" : "못마땅해한다"), el("b", "", ev.stage >= 0 ? `${PEOPLE[ev.who[0]].name} · ${STAGES[ev.stage]}` : ev.who.map((q) => PEOPLE[q].name).join(", ")));
    else b.append(el("small", "", HEAD[ev.state]), el("b", "", QUESTS[ev.quest]?.title ?? ""), ...(TOUCH ? [] : [el("kbd", "", settings.key("quests"))]));
    this.news.append(b);
    this.cards.push({ root: b, left: STAY });
    this.ring();
  }

  private goals(book: BookState, fight: boolean): void {
    const id = track.now(book.goals), lines = book.goals.filter((g) => g.startsWith(`${id}.`)).map((g) => goalOf(g)?.text ?? ""), key = `${fight}|${id}|${lines.join("|")}`;
    if (key === this.key) return;
    this.key = key;
    this.todo.classList.toggle("gone", !lines.length || fight);
    this.todo.replaceChildren(el("b", "", QUESTS[id]?.title ?? ""), ...lines.slice(0, 2).map((t) => el("span", "", t)), ...(lines.length > 2 ? [el("small", "", `그 밖에 ${lines.length - 2}가지`)] : []));
  }

  private draw(map: GameMap, book: BookState, me: EntityState, all: Iterable<Seen>, told: number[][]): void {
    const dpr = Math.min(2, (window.devicePixelRatio || 1) * ui.k), n = Math.round(SIZE * dpr), sheet = sheetFor(map);
    if (this.canvas.width !== n) (this.canvas.width = this.canvas.height = n), (this.canvas.style.width = this.canvas.style.height = `${SIZE}px`);
    const g = this.canvas.getContext("2d")!, k = 2 * dpr, list = [...all], self = list.find((a) => a.e.id === me.id), cx = self?.x ?? me.x, cz = self?.z ?? me.z;
    g.imageSmoothingEnabled = false;
    g.fillStyle = "#16121d";
    g.fillRect(0, 0, n, n);
    // 지도의 픽셀이 화면의 픽셀에 맞게 떨어지도록 반올림한다
    const ox = Math.round(n / 2 - cx * sheet.scale * k), oy = Math.round(n / 2 - cz * sheet.scale * k), at = (x: number, z: number) => [ox + x * sheet.scale * k, oy + z * sheet.scale * k];
    if (sheet.ready) g.drawImage(sheet.canvas, ox, oy, sheet.canvas.width * k, sheet.canvas.height * k);
    const u = TOUCH ? dpr * 0.8 : dpr, id = track.now(book.goals);
    for (const p of map.places ?? []) if (sheet.been(p.x, p.z)) stampMark(g, p.icon, ...(at(p.x, p.z) as [number, number]), u);
    for (const [x, z, kind] of told) stampMark(g, kind ? "rumor" : "told", ...(at(x / 10, z / 10) as [number, number]), u);
    for (const { e, x, z } of inSight(list, me)) dot(g, e, ...(at(x, z) as [number, number]), false, u);
    // 따라가는 임무의 할 일은 가장자리에 붙여서라도 보인다
    const rim = 10 * dpr;
    for (const q of goalMarks(map, book.goals, me).sort((a, b) => Number(a.quest === id) - Number(b.quest === id))) {
      const [x, y] = at(q.x, q.z), dx = x - n / 2, dy = y - n / 2, far = Math.max(Math.abs(dx), Math.abs(dy)) / (n / 2 - rim);
      if (far > 1 && q.quest !== id) continue;
      stampMark(g, "goal", n / 2 + dx / Math.max(1, far), n / 2 + dy / Math.max(1, far), u * (q.quest === id ? 1.4 : 1), q.quest !== id);
    }
    dot(g, me, n / 2, n / 2, true, u);
  }
}
