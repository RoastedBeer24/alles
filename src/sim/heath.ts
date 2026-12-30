// 와이번 토르 황야의 장치: 도는 바람, 마른 풀을 타고 번지는 불과 연기, 놀라 내달리는 털소 떼, 하늘에서 사냥하는 와이번,
// 봉화를 보고 움직이는 무리, 단둘이 겨루는 도전, 긴 휴식마다 나아가는 일 (docs/act1/tor.md).
// 자리는 맵이 적고(MapWorks.moor), 여기서는 언제 어떻게 움직이는지만 정한다. works.ts가 틱마다 부른다.

import type { Group } from "./fight";
import { type GameMap, heightAt, houseAt, waterDepth } from "./map";
import { isBeast } from "./rules";
import { PEOPLE } from "../story/cast";
import type { Npc } from "../story/types";
import { DT } from "./types";
import { turnTo, yawOf, type Ent, type World } from "./world";

interface Spot { x: number; z: number }
const gap = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

// ---- 바람

/** 바람이 불어 가는 쪽 (라디안, +x에서 +z로)과, 한 방향이 이어지는 틱, 돌아서는 데 걸리는 틱. */
const WINDS = [0.4, 1.1, 0.1, -0.7, -0.2, 2.4, 3.3, 0.7], WIND = { hold: 5400, turn: 420, smell: 9 };
/** 지금의 바람. 틱만으로 정해져서 모든 화면이 같은 바람을 본다. */
export function windAt(tick: number): { x: number; z: number; a: number } {
  const i = Math.floor(tick / WIND.hold), k = Math.min(1, (tick % WIND.hold) / WIND.turn), now = WINDS[i % WINDS.length], was = i ? WINDS[(i - 1) % WINDS.length] : now;
  let d = now - was;
  d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2;
  const a = was + d * k * k * (3 - 2 * k);
  return { x: Math.cos(a), z: Math.sin(a), a };
}

// ---- 풀불

/** 불의 칸 하나의 크기와, 번지기를 굴리는 간격, 한 칸이 타는 틱, 다 탄 뒤에도 연기가 나는 틱. */
export const BLAZE = { cell: 2, every: 10, burn: 200, smoke: 330, down: 0.21, side: 0.055, up: 0.018, climb: 0.3,
  /** 마른 풀의 이만큼이 타면 땅이 통째로 검게 바뀐다. */
  most: 0.42 };
const ABC = "ABC";
export const cellsOf = (m: GameMap) => ({ cols: Math.ceil(m.w / BLAZE.cell), rows: Math.ceil(m.h / BLAZE.cell) });
/** 탄 자리를 글에서 읽는다: 0 멀쩡함, 1 타는 중, 2 탄 자리. 크기가 다르면 null. */
export function readBurn(m: GameMap, text: string): Uint8Array | null {
  const { cols, rows } = cellsOf(m), out = new Uint8Array(cols * rows);
  let at = 0;
  for (const [, c, n] of text.matchAll(/([ABC])(\d*)/g)) {
    const len = n ? Number(n) : 1;
    if (at + len > out.length) return null;
    out.fill(ABC.indexOf(c), at, at + len);
    at += len;
  }
  return at === out.length ? out : null;
}
export function writeBurn(cells: Uint8Array): string {
  let out = "";
  for (let i = 0, j = 0; i < cells.length; i = j) {
    while (j < cells.length && cells[j] === cells[i]) j++;
    out += ABC[cells[i]] + (j - i > 1 ? j - i : "");
  }
  return out;
}
export const isBurn = (v: unknown): v is string => typeof v === "string" && v.length < 60000 && /^([ABC]\d*)+$/.test(v);

// ---- 털소와 와이번

/** 떼: 놀란 채 내달리는 틱, 풀을 옮겨 다니는 간격, 겁내는 거리, 밟혔을 때. */
const HERD = { run: 260, graze: 1500, fire: 10, noise: 12, dice: [2, 8] as [number, number], push: 1.7, r: 1.35, pace: 1.45 };
/** 와이번: 첫 사냥까지와 다음 사냥까지, 나는 높이와 빠르기, 도는 반지름과 틱, 내리꽂는 틱, 싸움을 버리는 체력. */
export const SKY = { first: 2700, rest: 6000, angry: 2700, alt: 9, pace: 9.5, ring: 7.5, circle: 150, dive: 26, quit: 0.4, nest: 0.25, r: 1.7, dice: [3, 8] as [number, number], dc: 14, feed: 520, bored: 1800 };
type Flight = { step: "rise" | "cruise" | "circle" | "dive" | "feed" | "home"; t: number; prey: number; a: number; alt: number; at: Spot; lost: number; from: Spot & { y: number } };

const SHADOW = ["그림자 하나가 풀밭을 가로지른다. 구름보다 빠르다.", "머리 위의 해가 한 번 꺼졌다 켜진다. 무언가가 돌고 있다."];
const LOST = ["그림자가 두 바퀴를 돌고, 흥미를 잃은 듯 멀어진다.", "날갯소리가 능선 너머로 작아진다. 당신은 참고 있던 숨을 쉰다."];
/** 긴 휴식이 지날 때마다 황야에서 일어나는 일. 큰일은 하루 앞서 알린다. */
const DAWNS: { flag: string; text: string; also: (h: (f: string) => boolean) => string[] }[] = [
  { flag: "moor_1", text: "새벽에 황야 쪽에서 북소리가 들렸다. 오크들이 도끼를 간다는 소문이다.", also: (h) => lamb(h, 1) },
  { flag: "moor_2", text: "봉화대에 밤새 불이 없었다. 황야의 오크들이 내일이면 움직일 것 같다.", also: (h) => [...lamb(h, 2), ...(h("beat_beacon") ? [] : ["beacon_dead"]), ...(stays(h) ? [] : ["march_soon"])] },
  { flag: "moor_3", text: "동쪽 하늘에 먼지가 길게 선다. 오크들이 성으로 떠났다. 그 길로 마차 한 대가 거꾸로 온다고 한다.", also: (h) => [...lamb(h, 3), ...(stays(h) ? [] : ["orcs_march"]), ...(taken(h) ? [] : ["rowan_moved"])] },
  { flag: "moor_4", text: "먼 데서 무너지는 소리가 한 번 났다. 크래그모 성 쪽이다.", also: (h) => [...(h("orcs_march") ? ["siege_done"] : []), ...(h("rowan_moved") && !taken(h) ? ["rowan_given"] : [])] },
];
/** 대본이 읽는 것 가운데 황야의 규칙이 세우는 것. */
export const HEATH_FLAGS = ["beacon_dead", "orcs_march", "rowan_moved", "rowan_given", "siege_done", "lamb_1", "lamb_2", "lamb_3", "heath_burnt", "camp_burnt", "camp_stampeded", "herd_hunted", "elders_dead", "duel_won", "duel_lost", "duel_ran", "duel_foul", "talon_driven", "talon_out", ...DAWNS.map((d) => d.flag)];
/** 진에서 싸우지 않는 이들. 누구든 죽으면 볼라는 잊지 않는다. */
const ELDERS = ["nuga_dead", "tarsh_dead", "bo_dead"];
/** 와이번이 밤마다 물어 가는 이소의 양. 밤을 새워 주거나, 고기를 걸어 두거나, 와이번이 떠나면 줄지 않는다. */
const lamb = (h: (f: string) => boolean, i: number) => (["iso_watch", "iso_bait", "talon_calm", "talon_gone", "talon_dead", "heath_burnt"].some(h) ? [] : [`lamb_${i}`]);
/** 오크들이 성으로 갈 까닭이 없어졌다. */
const stays = (h: (f: string) => boolean) => ["horde_gone", "vola_leads", "camp_fled", "karga_dead", "tor_peace", "feud_king"].some(h);
/** 로완의 일이 이미 정해졌다. */
const taken = (h: (f: string) => boolean) => ["rowan_saved", "rowan_given", "rowan_dead", "rowan_met", "feud", "feud_king", "feud_envoy", "valen_dead", "valen_gone", "valen_walk"].some(h);

/** 긴 휴식이 끝났다. 황야를 한 번이라도 본 뒤부터 하루씩 나아간다. 알릴 말을 돌려준다. */
export function heathDawn(flags: Set<string>): string | null {
  if (!flags.has("tor_in")) return null;
  const has = (f: string) => flags.has(f), d = DAWNS.find((q) => !flags.has(q.flag));
  if (!d) return null;
  const also = d.also(has);
  flags.add(d.flag);
  for (const f of also) flags.add(f);
  if (d.flag === "moor_3" && !also.length) return null;
  if (d.flag === "moor_3" && !also.includes("orcs_march")) return "황야의 전쟁길로 마차 한 대가 지나간다는 소문이다. 창이 막힌 마차다.";
  if (d.flag === "moor_4") return also.includes("siege_done") ? d.text : null;
  if (d.flag === "moor_2" && !also.includes("march_soon")) return null;
  return d.text;
}

export class Heath {
  private cells = new Uint8Array(0);
  private fuel: Uint8Array | null = null;
  private stock = 1;
  private burnt = 0;
  private live = new Map<number, { left: number; by: number }>();
  /** 연기를 내는 칸과 남은 틱. */
  private fumes = new Map<number, number>();
  private smoke = new Uint8Array(0);
  /** 화면과 저장에 적는 글. 황야가 아니면 빈 글. */
  text = "";
  private dirty = false;

  private fled = 0;
  private from: Spot = { x: 0, z: 0 };
  private scarer = 0;
  private trod = new Set<number>();
  private pasture = 0;

  private sky: Flight | null = null;
  private next = 0;
  private hunts = 0;
  private treks = new Map<Group, { path: [number, number][]; until: number; homes: Map<number, [number, number]>; at: Map<number, number> }>();
  private refuge = new Map<number, Spot & { bx: number; bz: number }>();
  private out = 0;
  private left = false;
  /** 겨루기가 끝나고 숨을 고른 뒤에 건넬 말. */
  private after: { who: Npc; by: number; at: number } | null = null;
  private fresh = true;

  constructor(private world: World) {
    this.reset();
  }

  private get data() {
    return this.world.map.works?.moor;
  }

  reset(): void {
    const w = this.world, { cols, rows } = cellsOf(w.map);
    this.cells = new Uint8Array(this.data ? cols * rows : 0);
    this.smoke = new Uint8Array(this.cells.length);
    this.live.clear();
    this.fumes.clear();
    this.burnt = this.fled = this.hunts = this.out = 0;
    this.treks.clear();
    this.after = null;
    this.refuge.clear();
    this.trod.clear();
    if (this.sky) for (const e of w.ents.values()) e.soar = false;
    this.sky = null;
    this.next = 0;
    this.fresh = true;
    this.text = this.data ? writeBurn(this.cells) : "";
  }

  /** 저장된 탄 자리를 읽는다. 타던 자리는 그사이 다 탄 것으로 친다. */
  load(text: string | undefined): void {
    const got = this.data && text ? readBurn(this.world.map, text) : null;
    if (!got) return;
    this.cells = got.map((v) => (v ? 2 : 0));
    this.burnt = this.cells.reduce((n, v) => n + (v ? 1 : 0), 0);
    this.text = writeBurn(this.cells);
  }

  step(): void {
    const d = this.data, w = this.world;
    if (!d) return;
    if (!this.next) this.next = w.tick + SKY.first;
    if (this.fresh) this.settleIn();
    this.fresh = false;
    if ((this.live.size || this.fumes.size) && w.tick % BLAZE.every === 0) this.spread();
    if (this.live.size) this.sear();
    if (this.dirty && w.tick % 15 === 0) (this.text = writeBurn(this.cells)), (this.dirty = false);
    if (w.tick % 10 === 0) w.night.on || this.graze(), this.trek(), this.shy();
    if (this.fled > 0) this.trample();
    this.fly();
    this.referee();
  }

  /** 맵에 들어섰을 때, 그사이 떠난 무리와 죽은 파수를 맞춘다. */
  private settleIn(): void {
    const f = this.world.fight, d = this.data!, flags = this.world.party.flags;
    this.left = flags.has("orcs_march") || flags.has("camp_fled");
    if (flags.has("orcs_march") || flags.has("camp_fled")) for (const b of d.camp.bands) f.dismiss(b);
    if (flags.has("beacon_dead")) f.rout("beacon", 9);
    // 타는 동안 자리를 떴어도 돌아와 보면 다 탄 뒤다
    this.fuels();
    if (this.burnt > this.stock * BLAZE.most) flags.add("heath_burnt");
  }

  // ---- 불

  private at(x: number, z: number): number {
    const { cols, rows } = cellsOf(this.world.map), i = Math.floor(x / BLAZE.cell), j = Math.floor(z / BLAZE.cell);
    return i < 0 || j < 0 || i >= cols || j >= rows ? -1 : j * cols + i;
  }
  private mid(k: number): Spot {
    const { cols } = cellsOf(this.world.map);
    return { x: (k % cols + 0.5) * BLAZE.cell, z: (Math.floor(k / cols) + 0.5) * BLAZE.cell };
  }

  /** 탈 것이 있는 칸: 마른 풀이 서 있고, 길도 물도 바위도 아니다. */
  private fuels(): Uint8Array {
    if (this.fuel) return this.fuel;
    const m = this.world.map, p = m.paint, moor = p.moor!, out = new Uint8Array(this.cells.length);
    for (let k = 0; k < out.length; k++) {
      const { x, z } = this.mid(k);
      if (moor.char || moor.dry.at(x, z) < 0.42 || p.path.at(x, z) > -0.35 || waterDepth(m, x, z) > 0 || houseAt(m, x, z) >= 0 || m.bounds.at(x, z) < -2 || p.rock.at(x, z) > 0.5) continue;
      out[k] = 1;
    }
    this.stock = Math.max(1, out.reduce((n, v) => n + v, 0));
    return (this.fuel = out);
  }

  /** 불이 닿았다. 마른 풀이면 옮겨붙는다. 동료는 조심하므로 동료의 불은 옮겨붙지 않는다. */
  light(x: number, z: number, r: number, by: number): void {
    if (!this.data || this.world.ents.get(by)?.bot) return;
    const n = Math.ceil(r / BLAZE.cell), was = this.live.size;
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) {
      const k = this.at(x + i * BLAZE.cell, z + j * BLAZE.cell);
      if (k >= 0 && gap(this.mid(k), { x, z }) < r + BLAZE.cell * 0.6) this.kindle(k, by);
    }
    if (!was && this.live.size) {
      const p = this.world.party.all().find((q) => !q.bot && gap(q, { x, z }) < 24);
      if (p) this.world.events.push({ kind: "tell", tick: this.world.tick, by: p.id, text: "마른 풀에 불이 옮겨붙는다. 바람이 부는 쪽으로 눕더니, 달리기 시작한다.", tag: "", found: false });
    }
  }
  private kindle(k: number, by: number): void {
    if (!this.fuels()[k] || this.cells[k]) return;
    this.cells[k] = 1;
    this.burnt++;
    this.live.set(k, { left: BLAZE.burn, by });
    this.fumes.set(k, BLAZE.smoke);
    this.dirty = true;
  }
  /** 물이나 냉기가 불을 끈다. */
  quench(x: number, z: number, r: number): void {
    for (const k of [...this.live.keys()]) if (gap(this.mid(k), { x, z }) < r + 0.8) this.live.delete(k), this.fumes.delete(k), (this.cells[k] = 2), (this.dirty = true);
  }

  private spread(): void {
    const w = this.world, { cols, rows } = cellsOf(w.map), wind = windAt(w.tick), dice = w.fight.dice, fuel = this.fuels();
    for (const [k, c] of [...this.live]) {
      const i = k % cols, j = Math.floor(k / cols), at = this.mid(k);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const q = k + b * cols + a;
        if ((!a && !b) || i + a < 0 || i + a >= cols || j + b < 0 || j + b >= rows || !fuel[q] || this.cells[q]) continue;
        const on = (a * wind.x + b * wind.z) / Math.hypot(a, b), to = this.mid(q);
        let p = on > 0.6 ? BLAZE.down : on > -0.3 ? BLAZE.side : BLAZE.up;
        // 벼랑은 더디게 넘는다
        if (Math.abs(heightAt(w.map, to.x, to.z) - heightAt(w.map, at.x, at.z)) > 1.6) p *= BLAZE.climb;
        if (dice.range(0, 1) < p) this.kindle(q, c.by);
      }
      if ((c.left -= BLAZE.every) <= 0) this.live.delete(k), (this.cells[k] = 2), (this.dirty = true);
      for (const t of w.things.all.values()) if (t.state !== "held" && gap(t, at) < 1.4) w.things.ignite(t, c.by);
    }
    for (const [k, left] of this.fumes) left <= BLAZE.every ? this.fumes.delete(k) : this.fumes.set(k, left - BLAZE.every);
    if (w.tick % 30 === 0) this.billow(wind);
    if (this.live.size) return;
    if (!w.party.flags.has("heath_burnt") && this.burnt > this.stock * BLAZE.most) {
      w.party.flags.add("heath_burnt");
      for (const p of w.party.all()) if (!p.bot) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: "불이 저 혼자 꺼진다. 더 태울 것이 없어서다. 황야가 검다. 끝에서 끝까지.", tag: "", found: false });
    }
  }

  /** 연기는 바람을 타고 불 앞쪽으로 깔린다. */
  private billow(wind: Spot): void {
    this.smoke.fill(0);
    for (const k of this.fumes.keys()) {
      const at = this.mid(k);
      for (let d = 0; d <= 9; d += 1.8) for (const s of d > 3 ? [-1.6, 0, 1.6] : [0]) {
        const q = this.at(at.x + wind.x * d - wind.z * s, at.z + wind.z * d + wind.x * s);
        if (q >= 0) this.smoke[q] = 1;
      }
    }
  }
  /** 연기 속이다: 멀리 보지 못하고, 밖에서도 보이지 않는다. */
  smoky(x: number, z: number): boolean {
    return this.fumes.size > 0 && this.smoke[this.at(x, z)] === 1;
  }
  burns(x: number, z: number): boolean {
    return this.live.size > 0 && this.live.has(this.at(x, z));
  }
  /** 타는 자리에서 빠져나갈 쪽: 이미 탄 자리나 풀이 없는 자리로. */
  away(x: number, z: number): [number, number] {
    let best = 1e9, out: [number, number] = [-windAt(this.world.tick).x, -windAt(this.world.tick).z];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
      for (let d = 1; d < 9; d++) {
        if (this.burns(x + dx * d, z + dz * d)) continue;
        const cost = d + (this.fuels()[this.at(x + dx * d, z + dz * d)] && !this.cells[this.at(x + dx * d, z + dz * d)] ? 2.5 : 0);
        if (cost < best) (best = cost), (out = [dx, dz]);
        break;
      }
    }
    return out;
  }
  private sear(): void {
    const w = this.world;
    for (const e of w.ents.values()) {
      if (e.hp <= 0 || e.npc || e.lifted || e.soar || !e.grounded || e.safe || w.tick < e.sting || !this.burns(e.x, e.z)) continue;
      w.fight.scald(e, "fire", this.live.get(this.at(e.x, e.z))!.by);
    }
  }
  /** 가장 가까운 불. */
  private fireBy(p: Spot, far: number): Spot | null {
    let best: Spot | null = null;
    for (const k of this.live.keys()) {
      const q = this.mid(k), d = gap(q, p);
      if (d < far) (far = d), (best = q);
    }
    return best;
  }

  /** 불이 다가오면 사람들은 풀이 없는 데로 비켜났다가, 꺼지면 돌아온다. 진까지 번지면 오크들은 황야를 버린다. */
  private shy(): void {
    const w = this.world, d = this.data!, flags = w.party.flags;
    if (this.live.size && !flags.has("camp_burnt")) {
      let near = 0;
      for (const k of this.live.keys()) if (gap(this.mid(k), d.camp) < d.camp.r) near++;
      if (near > 14) {
        flags.add("camp_burnt");
      }
    }
    // 진을 버리거나, 떠나라는 말을 들었거나, 성으로 나섰다
    if (!this.left && ["camp_burnt", "horde_gone", "orcs_march"].some((f) => flags.has(f))) {
      this.left = true;
      for (const g of w.fight.groups) if (d.camp.bands.includes(g.band ?? "") && g.state === "calm") this.treks.set(g, { path: d.camp.leave, until: 1e12, homes: new Map(), at: new Map() });
    }
    for (const e of w.ents.values()) {
      if (!e.npc || e.away || e.soar || e.hp <= 0 || e.lifted || e.npc === d.wyvern) continue;
      const r = this.refuge.get(e.id), fire = this.live.size ? this.fireBy(e, r ? 7 : 5) : null;
      if (fire && !w.party.all().some((q) => q.talk?.to === e.id)) {
        const [dx, dz] = this.burns(e.x, e.z) ? this.away(e.x, e.z) : [(e.x - fire.x) / (gap(e, fire) || 1), (e.z - fire.z) / (gap(e, fire) || 1)];
        this.refuge.set(e.id, { x: e.x + dx * 4, z: e.z + dz * 4, bx: r?.bx ?? e.x, bz: r?.bz ?? e.z });
        e.resting = 0;
        w.fight.legs.toward(e, dx, dz, true);
      } else if (r && !fire) {
        e.input = { mx: 0, mz: 0, run: false };
        if (this.live.size) continue;
        this.refuge.delete(e.id);
        e.home = { x: r.bx, z: r.bz, yaw: e.yaw, sits: false };
      }
    }
  }

  // ---- 냄새

  /** 짐승은 바람을 타고 온 냄새로도 사람을 안다. */
  smells(a: Ent, b: Ent): boolean {
    if (!this.data || !isBeast(a.kind) || isBeast(b.kind)) return false;
    const d = gap(a, b), w = windAt(this.world.tick);
    return d < WIND.smell && ((a.x - b.x) * w.x + (a.z - b.z) * w.z) / (d || 1) > 0.72 && !this.smoky(a.x, a.z);
  }
  /** 늪에 발이 빠지는 정도. 무거울수록 깊이 빠진다. */
  mire(e: Ent): number {
    const m = this.world.map.paint.moor?.mire.at(e.x, e.z) ?? 0;
    return m < 0.05 || !e.grounded ? 1 : 1 - m * (0.28 + 0.42 * Math.min(1, Math.max(0, this.world.fight.weigh(e) - 40) / 200));
  }

  // ---- 털소 떼

  private herd(): Ent[] {
    return this.world.fight.groups.flatMap((g) => (g.band === "herd" ? g.foes.filter((e) => e.hp > 0) : []));
  }
  /** 진의 오크 하나를 치면 모두가 나선다. 곁에 있던 이들은 곧바로, 먼 이들은 부르는 소리를 듣고 온다. 단둘이 겨루는 것은 구경한다. */
  muster(g: Group, p: Ent, r: number): void {
    const w = this.world, camp = this.data?.camp;
    if (!camp || g.duel || g.foes.some((e) => e.who === "vola")) return;
    const own = (h: Group) => camp.bands.includes(h.band ?? "") || h.foes.some((e) => e.who && PEOPLE[e.who].side === "orc");
    if (!own(g)) return;
    const near = (e: Ent) => e.hp > 0 && g.foes.some((q) => gap(q, e) < r);
    for (const e of [...w.ents.values()]) if (e.npc && !e.away && PEOPLE[e.npc].side === "orc" && PEOPLE[e.npc].brave && near(e)) w.fight.against(e, g);
    for (const h of w.fight.groups) if (h !== g && h.state !== "fight" && own(h) && h.foes.some(near)) w.fight.engage(h, p, false);
  }

  /** 털소를 건드렸다. 덤비지 않고 떼가 함께 달아난다. */
  startled(g: Group, by: Ent): boolean {
    if (!this.data || g.band !== "herd") return false;
    this.panic(by, by.id);
    return true;
  }
  /** at에서 멀어지는 쪽으로 내달린다. */
  panic(at: Spot, by: number): void {
    const all = this.herd();
    if (!all.length) return;
    if (this.fled <= 0) {
      this.trod.clear();
      const e = all[0];
      this.world.events.push({ kind: "bark", tick: this.world.tick, by: e.id, text: "므어어어!" });
    }
    this.fled = HERD.run;
    this.from = { x: at.x, z: at.z };
    this.scarer = by;
  }
  /** 놀란 떼의 한 걸음. 털소가 아니거나 풀을 뜯는 중이면 false. */
  bolt(g: Group, e: Ent): boolean {
    if (g.band !== "herd" || this.fled <= 0) return void (e.pace = e.kind === "rothe" ? 1 : e.pace), false;
    const w = this.world;
    // 떼는 흩어지지 않고 같은 쪽으로 몰린다
    const all = this.herd(), cx = all.reduce((n, q) => n + q.x, 0) / all.length, cz = all.reduce((n, q) => n + q.z, 0) / all.length, l = Math.hypot(cx - this.from.x, cz - this.from.z) || 1;
    const ux = (cx - this.from.x) / l, uz = (cz - this.from.z) / l, side = (e.x - cx) * -uz + (e.z - cz) * ux, pull = Math.abs(side) < 1.2 ? 0 : Math.max(-0.55, Math.min(0.55, -side * 0.14));
    const dx = ux - uz * pull, dz = uz + ux * pull;
    e.pace = HERD.pace;
    w.fight.legs.toward(e, dx, dz, true);
    (e.mind!.homeX = e.x), (e.mind!.homeZ = e.z);
    return true;
  }
  private trample(): void {
    const w = this.world, d = this.data!, all = this.herd();
    if (--this.fled <= 0) return;
    for (const e of all) {
      if (e.speed < 2.2) continue;
      if (gap(e, d.camp) < 15) w.party.flags.add("camp_stampeded");
      for (const q of [...w.ents.values()]) {
        if (q.kind === "rothe" || q.hp <= 0 || q.lifted || q.soar || q.safe || this.trod.has(q.id) || gap(q, e) > HERD.r || Math.abs(q.y - e.y) > 1) continue;
        this.trod.add(q.id);
        if (q.npc) continue;
        const dx = q.x - e.x, dz = q.z - e.z, l = Math.hypot(dx, dz) || 1;
        w.fight.harm(null, q, w.fight.dice.roll(...HERD.dice), "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: dx / l, dz: dz / l, push: HERD.push });
        if (q.hp > 0) w.fight.cast.topple(q);
        else if (q.mind && this.scarer && !w.ents.get(this.scarer)?.mind) w.fight.bounty(q);
      }
    }
  }
  /** 풀을 뜯으며 천천히 옮겨 다닌다. 불과 싸우는 소리에 놀란다. */
  private graze(): void {
    const w = this.world, d = this.data!, all = this.herd();
    if (!all.length) return void (w.fight.groups.some((g) => g.band === "herd") && w.party.flags.add("herd_hunted"));
    const mid = { x: all.reduce((n, q) => n + q.x, 0) / all.length, z: all.reduce((n, q) => n + q.z, 0) / all.length };
    const fire = this.fireBy(mid, HERD.fire + 6);
    if (fire) return this.panic(fire, 0);
    if (this.fled > 0) return;
    const loud = w.fight.players().find((p) => (p.swing || p.task) && w.fight.inFight(p) && gap(p, mid) < HERD.noise);
    if (loud) return this.panic(loud, loud.id);
    if (w.tick - this.pasture < HERD.graze) return;
    this.pasture = w.tick;
    const stop = d.graze[Math.floor(w.tick / HERD.graze) % d.graze.length];
    all.forEach((e, i) => ((e.mind!.homeX = stop[0] + Math.cos(i * 2.4) * (1.6 + i * 0.7)), (e.mind!.homeZ = stop[1] + Math.sin(i * 2.4) * (1.4 + i * 0.6))));
  }

  // ---- 봉화

  /** 봉화를 보고 나선 이가 떠나온 자리. */
  homeOf(g: Group, e: Ent): [number, number] | null {
    return this.treks.get(g)?.homes.get(e.id) ?? null;
  }

  private trek(): void {
    const w = this.world, d = this.data!, flags = w.party.flags;
    if (ELDERS.some((f) => flags.has(f) && !flags.has(f.replace("_dead", "_spared")))) flags.add("elders_dead");
    for (const [flag, calls] of Object.entries(d.beacon)) {
      if (!flags.has(flag) || flags.has(`${flag}_out`)) continue;
      flags.add(`${flag}_out`);
      for (const g of w.fight.groups) if (g.band && calls[g.band] && g.state === "calm" && !this.treks.has(g)) this.treks.set(g, { path: calls[g.band], until: w.tick + 7200, homes: new Map(), at: new Map() });
    }
    for (const [g, t] of this.treks) {
      const alive = g.foes.filter((e) => e.hp > 0);
      if (g.state === "fight") continue;
      if (!alive.length) { this.treks.delete(g); continue; }
      if (!t.homes.size) for (const e of alive) t.homes.set(e.id, [e.mind!.homeX, e.mind!.homeZ]);
      if (w.tick > t.until) {
        for (const e of alive) [e.mind!.homeX, e.mind!.homeZ] = t.homes.get(e.id) ?? [e.x, e.z];
        this.treks.delete(g);
        continue;
      }
      // 저마다 제 걸음으로 점을 하나씩 밟아 간다
      let done = 0;
      alive.forEach((e, i) => {
        const at = t.at.get(e.id) ?? 0, to = t.path[at];
        const x = to[0] + (i % 3 - 1) * 1.1, z = to[1] + Math.floor(i / 3) * 1.1;
        (e.mind!.homeX = x), (e.mind!.homeZ = z);
        if (gap(e, { x, z }) > 2.6 && gap(e, { x: to[0], z: to[1] }) > 2.6) return;
        if (at < t.path.length - 1) t.at.set(e.id, at + 1);
        else done++;
      });
      // 황야를 버리고 떠나는 무리는 보는 눈이 없어지면 사라진다
      if (t.until > 1e11 && done && w.party.all().every((p) => alive.every((e) => gap(p, e) > 22))) w.fight.dismiss(g.band!), this.treks.delete(g);
    }
  }

  // ---- 도전

  /** 도전을 받아들인다. 돌까지 아직 못 갔으면 먼저 간다. */
  challenge(e: Ent, p: Ent): void {
    const w = this.world, ring = this.data?.ring;
    if (!ring || gap(e, ring) > ring.r || gap(p, ring) > ring.r) return w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: "도전은 둥근 돌 안에서만 센다. 두 사람 다 돌 안에 서야 한다.", tag: "", found: false }), undefined;
    for (const f of ["duel_lost", "duel_foul", "duel_ran"]) w.party.flags.delete(f);
    w.fight.duel(e, p);
  }

  /** 둥근 돌 안에서 단둘이 겨룬다. 끼어들면 도전은 깨지고, 돌 밖으로 나가면 진다. */
  private referee(): void {
    const w = this.world, d = this.data!, g = w.fight.groups.find((q) => q.duel), a = this.after;
    if (a && w.tick >= a.at) {
      const p = w.ents.get(a.by), e = [...w.ents.values()].find((q) => q.who === a.who);
      if (!p || !e || e.mind || e.hp <= 0 || w.tick > a.at + 300 || p.talk) this.after = null;
      else if (p.mode !== "combat" && p.hp > 0) (this.after = null), w.talks.open(p, a.who, e);
    }
    if (!g) return void (this.out = 0);
    const p = w.ents.get(g.duel!), e = g.foes[0], flags = w.party.flags;
    if (g.state !== "fight" || !p) return this.verdict(g, e, p, false);
    if (p.hp <= 0) return this.verdict(g, e, p, false);
    if (e.hp <= e.maxHp * 0.25) return this.verdict(g, e, p, true);
    this.out = gap(p, d.ring) > d.ring.r + 1.2 ? this.out + 1 : 0;
    if (this.out === 20) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text: "발이 돌을 넘었다. 둘러선 오크들이 셋을 세기 시작한다.", tag: "", found: false });
    if (this.out > 110) return flags.add("duel_ran"), this.verdict(g, e, p, false);
  }
  private verdict(g: Group, e: Ent, p: Ent | undefined, won: boolean): void {
    const w = this.world, who = e.who!, flags = w.party.flags;
    flags.add(won ? "duel_won" : "duel_lost");
    if (!won) flags.delete("duel_won");
    g.duel = 0;
    if (g.state === "fight") w.fight.yields(e, won);
    else w.fight.pacify(e);
    flags.delete(`${who}_foe`);
    e.stunned = false;
    if (p && p.hp <= 0) w.fight.raise(null, p.id);
    if (!won) e.hp = e.maxHp;
    if (p && !p.bot) this.after = { who, by: p.id, at: w.tick + 30 };
  }

  // ---- 와이번

  /** 하늘에서 보이는 자리인가: 지붕 밑도, 연기 속도, 덤불에 엎드린 것도 아니다. */
  private open(p: Ent): boolean {
    return p.hp > 0 && houseAt(this.world.map, p.x, p.z) < 0 && !this.smoky(p.x, p.z) && !(p.sneak && this.world.inBush(p.x, p.z, p.y));
  }
  /** 멀리 있는 사람에게도 들리도록 일행에게 알린다. */
  private warn(at: Spot, far: number, text: string): void {
    const w = this.world;
    for (const p of w.party.all()) if (!p.bot && !p.talk && gap(p, at) < far) w.events.push({ kind: "tell", tick: w.tick, by: p.id, text, tag: "", found: false });
  }

  private choose(e: Ent): number {
    const w = this.world, flags = w.party.flags, angry = flags.has("eggs_gone"), calm = flags.has("talon_calm");
    const people = calm ? [] : w.fight.players().filter((p) => this.open(p) && p.mode !== "combat" && !p.talk && gap(p, e) < 170);
    const lead = people.find((p) => !p.bot);
    if (lead && (angry || (this.hunts > 0 && this.hunts % 2 === 1))) return lead.id;
    const meat = [...w.ents.values()].filter((q) => q.kind === "rothe" && houseAt(w.map, q.x, q.z) < 0).sort((a, b) => a.hp - b.hp || gap(a, e) - gap(b, e));
    // 떼를 다 잃을 때까지 먹지는 않는다
    if (this.herd().length > 2 || meat.some((q) => q.hp <= 0)) return meat[0]?.id ?? 0;
    return lead?.id ?? 0;
  }

  private fly(): void {
    const w = this.world, d = this.data!, flags = w.party.flags;
    const e = [...w.ents.values()].find((q) => q.who === d.wyvern);
    if (!e) return void (this.sky = null);
    if (e.hp <= 0) return void ((e.soar = false), (this.sky = null));
    const nest = { x: d.nest[0], z: d.nest[1] };
    if (e.mind) return this.brawl(e, nest);
    if (e.away) return;
    const s = this.sky;
    if (!s) {
      if (w.night.on || w.tick < this.next || e.lifted || e.prone > 0 || w.party.all().some((p) => p.talk?.to === e.id || (p.hp > 0 && gap(p, e) < 9))) return;
      const prey = this.choose(e);
      this.hunts++;
      this.next = w.tick + (flags.has("eggs_gone") ? SKY.angry : SKY.rest);
      if (prey) this.launch(e, prey);
      return;
    }
    s.t++;
    const prey = w.ents.get(s.prey), wind = this.wing;
    switch (s.step) {
      case "rise":
        s.alt = Math.min(SKY.alt, s.alt + 0.16);
        wind(e, 0, 0);
        this.hang(e, s.from.y + s.alt);
        if (s.t > 56) (s.step = s.prey ? "cruise" : "home"), (s.t = 0);
        return;
      case "cruise": {
        if (!prey || (prey.hp > 0 && prey.kind !== "rothe" && !this.open(prey) && ++s.lost > 50)) return this.turnBack(e, s);
        const l = gap(e, prey) || 1;
        this.glide(e, prey, SKY.pace);
        this.hang(e, w.floor(e.x, e.z) + SKY.alt);
        if (l > SKY.ring) return;
        (s.step = "circle"), (s.t = 0), (s.a = Math.atan2(e.z - prey.z, e.x - prey.x));
        if (prey.kind !== "rothe") this.warn(prey, 26, SHADOW[this.hunts % SHADOW.length]);
        else this.warn(prey, 40, "털소 떼가 한꺼번에 고개를 든다. 하늘 쪽이다.");
        return;
      }
      case "circle": {
        if (!prey) return this.turnBack(e, s);
        s.a += (SKY.pace / SKY.ring) * DT;
        this.glide(e, { x: prey.x + Math.cos(s.a) * SKY.ring, z: prey.z + Math.sin(s.a) * SKY.ring }, SKY.pace * 1.15);
        this.hang(e, w.floor(prey.x, prey.z) + SKY.alt - Math.min(4.8, s.t * 0.05));
        if (prey.kind !== "rothe" && !this.open(prey) && ++s.lost > 45) return this.turnBack(e, s);
        if (s.t < SKY.circle) return;
        (s.step = "dive"), (s.t = 0), (s.at = { x: prey.x, z: prey.z }), (s.from = { x: e.x, z: e.z, y: e.y });
        w.events.push({ kind: "swing", tick: w.tick, by: e.id, blow: 4, x: e.x, y: e.y, z: e.z, yaw: e.yaw });
        if (prey.kind === "rothe" && prey.hp > 0) this.panic(e, 0);
        return;
      }
      case "dive": {
        // 끝까지 따라오지는 못한다. 마지막 순간에 비키면 땅을 찍는다
        if (prey && s.t < SKY.dive * (prey.kind === "rothe" ? 1 : 0.45)) s.at = { x: prey.x, z: prey.z };
        const k = Math.min(1, s.t / SKY.dive), y = w.floor(s.at.x, s.at.z);
        e.yaw = yawOf(s.at.x - s.from.x, s.at.z - s.from.z);
        (e.x = s.from.x + (s.at.x - s.from.x) * k), (e.z = s.from.z + (s.at.z - s.from.z) * k), (e.y = s.from.y + (y - s.from.y) * k * k);
        if (k >= 1) this.slam(e, s, prey);
        return;
      }
      case "feed": {
        const p = w.fight.players().find((q) => q.hp > 0 && !q.sneak && gap(q, e) < 5.5);
        if (p && s.lost === 0) (s.lost = 1), w.events.push({ kind: "bark", tick: w.tick, by: e.id, text: "쉬이이이…" });
        if (p && !flags.has("talon_calm") && gap(p, e) < 2.8) return (this.sky = null), w.fight.turn(e, p);
        if (s.t > SKY.feed) this.launch(e, 0);
        return;
      }
      case "home": {
        const l = gap(e, nest), y = w.floor(nest.x, nest.z);
        if (l > 0.4) this.glide(e, nest, Math.min(SKY.pace, 2 + l * 1.4));
        this.hang(e, y + Math.min(SKY.alt, l * 0.9));
        if (l > 0.4 || e.y > y + 0.35) return;
        (e.x = nest.x), (e.z = nest.z), (e.y = y), (e.soar = false), (e.grounded = true), (e.vy = 0), (this.sky = null);
        if (e.heed) e.heed.yaw = e.yaw;
        return;
      }
    }
  }

  /** 바람을 받는 동안의 몸. */
  private wing = (e: Ent, mx: number, mz: number): void => {
    e.input = { mx, mz, run: false };
    e.soar = true;
    e.grounded = false;
    e.vy = 0;
    e.home = null;
  };
  private hang(e: Ent, y: number): void {
    e.y += Math.max(-0.3, Math.min(0.22, y - e.y));
    e.peak = e.y;
  }
  private glide(e: Ent, to: Spot, pace: number): void {
    const l = gap(e, to) || 1, step = Math.min(l, pace * DT);
    this.wing(e, 0, 0);
    e.yaw = turnTo(e.yaw, yawOf(to.x - e.x, to.z - e.z), 0.12);
    (e.x += ((to.x - e.x) / l) * step), (e.z += ((to.z - e.z) / l) * step);
  }
  private launch(e: Ent, prey: number): void {
    this.sky = { step: "rise", t: 0, prey, a: 0, alt: 0, at: { x: e.x, z: e.z }, lost: 0, from: { x: e.x, z: e.z, y: e.y } };
    e.resting = 0;
    this.wing(e, 0, 0);
    this.world.events.push({ kind: "swing", tick: this.world.tick, by: e.id, blow: 3, x: e.x, y: e.y, z: e.z, yaw: e.yaw });
  }
  private turnBack(e: Ent, s: Flight): void {
    (s.step = "home"), (s.t = 0);
    this.warn(e, 26, LOST[this.hunts % LOST.length]);
  }

  /** 내려찍는다. */
  private slam(e: Ent, s: Flight, prey: Ent | undefined): void {
    const w = this.world;
    (e.soar = false), (e.grounded = true), (e.y = w.floor(e.x, e.z)), (e.vy = 0);
    w.events.push({ kind: "land", tick: w.tick, by: e.id, x: e.x, y: e.y, z: e.z, drop: 6, hard: true, wet: false });
    const beef = prey?.kind === "rothe";
    if (beef) {
      if (prey.hp > 0 && gap(prey, e) < 2.6) w.fight.harm(null, prey, prey.hp, "물리", { die: 0, bonus: 0, dc: 0, ok: false, dx: 0, dz: 1, push: 0 });
      return void ((s.step = "feed"), (s.t = 0), (s.lost = 0));
    }
    for (const [t, ok] of w.fight.blast(0, e.x, e.z, SKY.r, SKY.dice, "물리", { save: "dex", dc: SKY.dc, push: 1.4, spare: e.id })) if (!ok && t.hp > 0) w.fight.cast.topple(t);
    this.sky = null;
    const p = prey && prey.hp > 0 ? prey : w.fight.players().filter((q) => q.hp > 0).sort((a, b) => gap(a, e) - gap(b, e))[0];
    if (p && gap(p, e) < 20) w.fight.turn(e, p);
    else this.launch(e, 0);
  }

  /** 땅에서 싸우는 동안. 다치거나 놓치면 날아서 돌아간다. */
  private brawl(e: Ent, nest: Spot): void {
    const w = this.world, g = e.mind!.group, flags = w.party.flags;
    this.sky = null;
    e.soar = false;
    const home = gap(e, nest) < 16 && !flags.has("eggs_gone"), low = e.hp <= e.maxHp * (home ? SKY.nest : SKY.quit);
    if (e.swing || e.lifted || e.prone > 0 || !(low || g.state !== "fight")) return;
    const won = g.state === "fight" && low, paid = flags.has("talon_driven");
    if (won) flags.add("talon_driven");
    w.fight.yields(e, won && !paid);
    flags.delete(`${e.who}_foe`);
    if (won && home) {
      // 둥지를 버린다
      this.warn(e, 60, "와이번이 둥지를 한 번 돌아본다. 그러고는 날아오른다. 이번에는 돌아오지 않을 것이다.");
      e.away = 1;
      return void flags.add(`${e.who}_gone`);
    }
    if (won) this.warn(e, 40, "와이번이 피를 털며 떠오른다. 북쪽, 봉우리 쪽이다.");
    this.next = w.tick + SKY.rest;
    this.launch(e, 0);
  }
}
