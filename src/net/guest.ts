// 들어간 쪽. 월드를 돌리지 않고, 조작을 보내고 받은 스냅샷을 차례로 보여 준다.

import { isMap, type MapId, mapOf } from "../maps";
import type { Hero } from "../sim/hero";
import type { GameMap } from "../sim/map";
import { type Action, DT, type InputCmd, type SimEvent, type Snapshot } from "../sim/types";
import { apply, type Rows, type Told, unflatten } from "./codec";
import { type No, VERSION } from "./host";
import type { Session } from "./session";
import { type Opener, OPENERS, type Wire } from "./wire";

/** 대답이 없으면 그만두는 시간과, 이어진 뒤 끊긴 것으로 보는 시간 (초). */
const SEEK = 15, LOST = 12;
/** 이보다 많이 밀리면 한꺼번에 따라잡는다 (틱). */
const FAR = 24;

interface Play {
  n: number;
  you: number;
  rows: Rows;
  events: SimEvent[];
  /** 판이 새로 세워진 뒤의 첫 장. */
  fresh: boolean;
  /** 어느 맵의 장면인가. */
  map: MapId;
}

export class GuestSession implements Session {
  playerId = 0;
  paused = false;
  onSnapshot: (s: Snapshot) => void = () => {};
  /** 판이 새로 세워졌다. 화면에 남은 것을 치운다. */
  onFresh: () => void = () => {};
  /** 이어졌거나 끊겼다. */
  onState: (state: "on" | "off", why: No | "none" | "lost") => void = () => {};
  /** 마지막으로 소식을 들은 뒤 흐른 시간 (초). */
  quiet = 0;
  private from = Array.from({ length: 12 }, () => Math.floor(Math.random() * 36).toString(36)).join("");
  private wires: Wire[] = [];
  private wire: Wire | null = null;
  private over = false;
  private era = 0;
  private newest = 0;
  private got = new Map<number, Rows>();
  private queue: Play[] = [];
  private now = 0;
  private span = DT;
  private acc = 0;
  private cmd: InputCmd = { mx: 0, mz: 0, run: false };
  private acts: [number, Action][] = [];
  private count = 0;
  private sent = 1;
  private urgent = false;

  constructor(public map: GameMap, readonly key: string, private hero: Hero, code: string, openers: Opener[] = OPENERS, private uid = "") {
    for (const open of openers) {
      let wire: Wire | null = null;
      void open(code, "guest", (text) => wire && this.hear(text, wire)).then((w) => {
        wire = w;
        if (w) this.over || this.wire ? w.close() : this.wires.push(w);
        this.sent = 1;
      });
    }
  }

  /** 지금 쓰는 통로의 이름. */
  get way(): string {
    return this.wire?.name ?? "";
  }

  get on(): boolean {
    return this.now > 0;
  }

  private hear(text: string, wire: Wire): void {
    let m: { v: number; to: string; no?: No; map: string; era: number; n: number; b: number; you: number; done: number; ev: [number, SimEvent[]][]; s: Told };
    try {
      m = JSON.parse(text) as typeof m;
    } catch {
      return;
    }
    if (this.over || !m || m.to !== this.from || (this.wire && this.wire !== wire)) return;
    if (m.no) return this.end(m.no);
    if (m.v !== VERSION || !isMap(m.map)) return this.end("old");
    if (!this.wire) {
      this.wire = wire;
      for (const w of this.wires) if (w !== wire) w.close();
      this.wires = [wire];
    }
    this.quiet = 0;
    const fresh = m.era !== this.era;
    // 뒤늦게 온 앞 판의 글이거나 이미 지난 것
    if (m.era < this.era || (!fresh && m.n <= this.newest)) return;
    const base = m.b ? (fresh ? undefined : this.got.get(m.b)) : null;
    if (base === undefined) return;
    if (fresh) this.got.clear();
    const rows = apply(m.s, base), heard = this.newest;
    this.era = m.era;
    this.newest = m.n;
    for (const n of this.got.keys()) if (n < m.b) this.got.delete(n);
    this.got.set(m.n, rows);
    this.acts = this.acts.filter(([i]) => i > m.done);
    this.queue.push({ n: m.n, you: m.you, rows, events: m.ev.filter(([n]) => n > heard).flatMap(([, e]) => e), fresh, map: m.map });
  }

  private end(why: No | "none" | "lost"): void {
    if (this.over) return;
    this.over = true;
    for (const w of this.wires) w.close();
    this.onState("off", why);
  }

  /** 나간다. */
  leave(): void {
    if (this.over) return;
    this.over = true;
    const ws = this.wires;
    for (const w of ws) w.send(JSON.stringify({ v: VERSION, to: "host", from: this.from, bye: 1 }));
    setTimeout(() => ws.forEach((w) => w.close()), 400);
  }

  sendInput(cmd: InputCmd): void {
    const c = this.cmd;
    // 걷기 시작하거나 멈추는 것은 기다리지 않고 보낸다
    if (c.mx !== cmd.mx || c.mz !== cmd.mz || !!c.attack !== !!cmd.attack || c.run !== cmd.run) this.urgent = true;
    this.cmd = cmd;
  }

  sendAction(a: Action): void {
    if (this.over || !this.on) return;
    this.acts.push([++this.count, a]);
    this.urgent = true;
  }

  private send(): void {
    const { mx, mz, run, attack, ax, az } = this.cmd, r = (v: number, k: number) => Math.round(v * k) / k;
    const text = JSON.stringify({
      v: VERSION, to: "host", from: this.from, key: this.key, ...(this.wire ? {} : { hero: this.hero, ...(this.uid ? { uid: this.uid } : {}) }), era: this.era, ack: this.newest,
      in: { mx: r(mx, 1000), mz: r(mz, 1000), run, attack: !!attack, ...(ax === undefined || az === undefined ? {} : { ax: r(ax, 100), az: r(az, 100) }) }, acts: this.acts.slice(0, 24),
    });
    for (const w of this.wires) w.send(text);
  }

  advance(seconds: number): void {
    if (this.over) return;
    this.quiet += seconds;
    if (this.quiet > (this.on ? LOST : SEEK)) return this.end(this.on ? "lost" : "none");
    this.sent += seconds;
    const every = this.wire ? 1 / this.wire.rate : 0.5;
    if (this.sent >= every - 0.004 || (this.urgent && this.sent >= every / 2)) {
      this.sent = 0;
      this.urgent = false;
      this.send();
    }
    this.play(seconds);
  }

  /** 받은 장면을 제 빠르기로 넘긴다. 늦게 오면 마지막 장면에서 기다리고, 밀려 있으면 티 나지 않게 조금 빨리 돌린다. */
  private play(seconds: number): void {
    const last = this.queue[this.queue.length - 1], lag = last ? last.n - this.now : 0;
    this.acc += seconds * (this.queue.length > 3 ? 1.35 : this.queue.length > 1 ? 1.12 : 1);
    if (this.on && lag > FAR) this.acc = 1e9;
    while (this.queue.length && (this.acc >= this.span || !this.on || this.queue[0].fresh)) {
      const q = this.queue.shift()!, first = !this.on;
      this.acc = this.acc > 1e8 ? this.acc : Math.max(0, this.acc - this.span);
      this.span = q.fresh ? DT : (q.n - this.now) * DT;
      this.now = q.n;
      if (q.fresh) {
        this.acc = 0;
        // 방을 연 사람이 다른 맵으로 옮겼다
        if (q.map !== this.map.id) this.map = mapOf(q.map);
        this.onFresh();
      }
      this.playerId = q.you;
      this.onSnapshot(unflatten(q.rows, q.events));
      if (first) this.onState("on", "none");
    }
    // 다음 장이 아직 오지 않았다
    if (this.acc > this.span) this.acc = this.span;
  }

  get alpha(): number {
    return Math.min(1, this.acc / this.span);
  }
}
