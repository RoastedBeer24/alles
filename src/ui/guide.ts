// 처음 하는 사람을 위한 도움말. 한꺼번에 늘어놓지 않고, 그 일이 필요해진 순간에 한 가지씩만 알려 준다.
// 이미 해 본 일은 알려 주지 않는다: 보여 주지 않은 사이에 스스로 했으면 배운 것으로 친다.
// 무엇을 배웠는지는 이 브라우저에만 적는다.

import type { EntityState, Snapshot } from "../sim/types";
import { btn, el } from "./dom";
import { pending } from "./grow";
import { type Act, keyJosa, settings, TOUCH } from "./settings";

/** 도움말이 보는 것. */
export interface Scene {
  me: EntityState;
  all: readonly EntityState[];
  squad: Snapshot["party"];
  /** 지도에서 골라 갈 수 있는 곳의 수. */
  trek: number;
  /** 지금 열린 창. */
  bag: boolean;
  book: boolean;
  camp: boolean;
}
export interface Lesson {
  id: string;
  title: string;
  /** 글. {키 이름}은 지금 배정된 키로 바뀌고, 바로 뒤의 조사도 그 키에 맞춰진다. */
  text: string;
  /** 알려 줄 때와, 배운 때. */
  when(s: Scene): boolean;
  done(s: Scene): boolean;
  /** 싸우는 중에 급한 것. 다른 것을 밀어낸다. */
  hot?: true;
}
const fight = (s: Scene) => s.me.mode === "combat" && s.me.hp > 0, calm = (s: Scene) => s.me.mode !== "combat" && s.me.hp > 0;
const does = (...k: string[]) => (s: Scene) => calm(s) && !!s.me.near && k.includes(s.me.near.does);
const dist = (a: EntityState, b: EntityState) => Math.hypot(a.x - b.x, a.z - b.z);
const pals = (s: Scene) => s.all.filter((e) => e.bot && !e.foe && !e.npc);

/** 앞에 적은 것이 먼저다. */
export const LESSONS: Lesson[] = [
  { id: "aid", hot: true, title: "동료가 쓰러졌다", text: "곁에 서서 {interact}를 누르면 일으킬 수 있다.", when: (s) => s.me.hp > 0 && pals(s).some((e) => e.hp <= 0 && dist(e, s.me) < 14), done: (s) => s.me.act === "aid" },
  { id: "potion", hot: true, title: "많이 다쳤다", text: "{potion}로 회복 물약을 마신다. 마시는 동안에는 잠깐 물러서 있는 편이 좋다.", when: (s) => fight(s) && s.me.potions > 0 && s.me.hp < s.me.maxHp * 0.45, done: () => false },
  { id: "wind", hot: true, title: "숨이 찼다", text: "칼을 쉬지 않고 휘두르면 숨이 찬다. 잠깐 물러서면 돌아온다.", when: (s) => fight(s) && s.me.winded, done: () => false },
  { id: "attack", hot: true, title: "싸움이 났다", text: "{attack}으로 공격한다. 겨눈 쪽으로 휘두른다.", when: fight, done: (s) => s.me.act === "attack" },
  { id: "roll", hot: true, title: "붉은 선 밖으로", text: "바닥의 붉은 범위가 곧 맞을 자리다. {run}를 짧게 눌러 구르면 벗어난다.", when: (s) => fight(s) && s.all.some((e) => e.foe && e.hp > 0 && dist(e, s.me) < 5), done: (s) => s.me.act === "roll" },
  { id: "skill", hot: true, title: "기술", text: "{skill1}부터 숫자 키로 기술을 쓴다. 누르고 있으면 범위와 대상을 먼저 볼 수 있다.", when: (s) => fight(s) && s.me.arts.some((a) => a.wait <= 0), done: (s) => s.me.mode === "combat" && !!s.me.art },
  { id: "move", title: "걷기", text: "{up} {left} {down} {right}로 걷고, {run}를 누르고 있으면 달린다. {jump}로 뛰어오른다.", when: calm, done: (s) => s.me.speed > 4.6 },
  { id: "talk", title: "말 걸기", text: "{interact}로 말을 건다. 고른 말에 따라 싸움이 나기도, 피하기도 한다.", when: does("talk"), done: (s) => !!s.me.talk },
  { id: "sill", title: "드나드는 곳", text: "굴이나 길 끝처럼 이름이 뜨는 곳은 그대로 걸어 들어간다. 일행이 모여 있어야 한다.", when: (s) => s.me.near?.does === "gate" && !!s.me.near.walk, done: () => false },
  { id: "climb", title: "오르내리는 길", text: "{interact}로 줄이나 바위턱을 탄다. {jump}를 누르면 손을 놓는다.", when: (s) => s.me.near?.does === "gate" && s.me.act !== "climb" && !!s.me.near.climb, done: (s) => s.me.act === "climb" },
  { id: "hand", title: "손을 쓰는 일", text: "{interact}를 길게 누르면 할 수 있는 일이 둥글게 펼쳐진다. 밀기는 {shove}, 들기와 던지기는 {grab}다.", when: does("grab", "hoist", "loot", "pick"), done: (s) => !!s.me.hold },
  { id: "theft", title: "남의 것", text: "주인이 있는 물건이다. 보는 눈이 없을 때 {interact}로 뒤지거나 자물쇠를 딴다. {interact}를 길게 누르면 힘으로 부수거나 주머니를 털 수도 있다. 들켜도 말로 풀 길은 있다.", when: (s) => does("search")(s) && !!s.me.near?.own, done: (s) => s.me.act === "work" },
  { id: "mercy", title: "죽이지 않아도 된다", text: "{mercy}로 살려 두기를 켜면 근접 공격이 숨을 끊지 않는다. {interact}를 길게 눌러 싸우다 말고 무기를 내릴 수도 있다.", when: (s) => fight(s) && s.me.xp > 0 && s.all.some((e) => e.foe && e.hp > 0 && e.hp < e.maxHp * 0.5 && dist(e, s.me) < 8), done: (s) => s.me.soft },
  { id: "captive", title: "무릎 꿇은 적", text: "{interact}로 말을 걸어 놓아주거나, 캐묻거나, 묶어 둔다. 무기를 들고 치면 벨 수도 있다. 그냥 두면 달아나고, 묶어 두어도 제 편이 찾으면 풀어 준다.", when: (s) => calm(s) && s.all.some((e) => e.lot === "yield" && dist(e, s.me) < 8), done: (s) => !!s.me.talk },
  { id: "sneak", title: "아직 들키지 않았다", text: "{sneak}로 몸을 낮추면 덜 보인다. 등 뒤로 돌아가거나, 그냥 지나가도 된다.", when: (s) => calm(s) && s.all.some((e) => e.foe && e.hp > 0 && e.wary < 0.3 && dist(e, s.me) < 16), done: (s) => s.me.sneak },
  { id: "pebble", title: "눈을 돌리는 법", text: "{pebble}으로 돌멩이를 주워 {grab}로 던지면, 하나가 소리 난 데를 보러 간다. 불을 끄면 어두워진 만큼 덜 보인다.", when: (s) => calm(s) && s.me.sneak && s.all.some((e) => e.foe && e.hp > 0 && dist(e, s.me) < 14), done: (s) => s.me.hold === "pebble" },
  { id: "corpse", title: "흔적", text: "쓰러진 동료를 보면 둘레를 뒤진다. {grab}로 들어 덤불이나 물, 통 뒤에 두면 들키지 않는다.", when: (s) => calm(s) && s.all.some((e) => e.foe && e.hp <= 0 && dist(e, s.me) < 6) && s.all.some((e) => e.foe && e.hp > 0 && dist(e, s.me) < 24), done: (s) => s.me.hold === "body" },
  { id: "guise", title: "남의 옷", text: "{bag}으로 가방을 열어 챙긴 옷을 걸치면 그 편인 척할 수 있다. 얼굴을 오래 보이면 따져 묻고, 피가 묻은 옷은 더 의심을 산다.", when: (s) => calm(s) && s.squad.rack.length > 0 && !s.me.guise, done: (s) => !!s.me.guise },
  { id: "knack", title: "싸움 밖의 재주", text: "{knack}로 직업마다 하나씩 있는 재주를 쓴다. 무엇인지는 {interact}를 길게 눌러 본다.", when: (s) => calm(s) && s.me.xp > 0 && s.me.knack <= 0, done: (s) => s.me.knack > 0 },
  { id: "leap", title: "건너뛰기", text: "{leap}를 누르고 있으면 뛰어내릴 자리가 보이고, 떼면 뛴다. 힘이 셀수록 멀리 간다.", when: (s) => calm(s) && s.me.xp > 60 && s.me.speed > 3, done: (s) => s.me.act === "jump" && s.me.speed > 5 },
  { id: "grow", title: "레벨이 올랐다", text: "{bag}으로 가방을 열고 성장 탭에서 길과 재주를 고른다. 급하지 않다.", when: (s) => calm(s) && pending(s.me.hero, s.me.level) > 0, done: () => false },
  { id: "pals", title: "동료가 생겼다", text: "{order}로 지시를 내린다. {swap}으로 동료를 직접 움직일 수도 있다.", when: (s) => calm(s) && pals(s).length > 0, done: (s) => s.squad.order !== "free" },
  { id: "rest", title: "숨 돌리기", text: "{rest}로 잠깐 앉아 쉬면 체력이 돌아온다. 하루에 두 번뿐이고, 적이 가까우면 쉴 수 없다.", when: (s) => calm(s) && s.me.rests > 0 && s.me.hp < s.me.maxHp * 0.6, done: (s) => s.me.resting > 0 },
  { id: "camp", title: "지친 하루", text: "{camp}로 야영지에 간다. 밥을 먹고 자면 모두 회복하지만, 그사이 세상의 일도 하루 나아간다.", when: (s) => calm(s) && !s.camp && s.me.rests <= 0, done: (s) => s.camp },
  { id: "night", title: "자지 않아도 된다", text: "저녁상이나 {interact} 휠에서 '밤에 나선다'를 고르면 왔던 자리로 돌아간다. 사람들은 잠들고 문은 잠기고, 어두운 만큼 덜 보인다. 다시 자면 아침이다.", when: (s) => s.camp && !!s.squad.night?.out && s.me.xp > 100, done: (s) => s.squad.dark },
  { id: "map", title: "길 찾기", text: "{map}로 지도, {quests}로 임무 기록을 연다. 갈 곳은 정해져 있지 않다.", when: (s) => calm(s) && s.me.xp > 0, done: (s) => s.book },
  { id: "trek", title: "아는 길은 금방 간다", text: "{map}로 지도를 열고 가 본 곳을 고르면, 걸어 본 길을 따라 바로 간다.", when: (s) => calm(s) && s.trek >= 3, done: () => false },
  { id: "bag", title: "챙긴 것", text: "{bag}으로 가방을 연다. 무기와 갑옷을 바꾸고, 기술의 설명을 읽는다.", when: (s) => calm(s) && s.me.bag.length > 0, done: (s) => s.bag },
];

const STORE = "alles.guide.1";
/** 조건이 이만큼 이어져야 띄우고, 이만큼 떠 있고, 다음 것까지 이만큼 쉰다 (초). 두 번 보여 주었으면 그만한다. */
const HOLD = 0.7, STAY = 13, REST = 7, TWICE = 2;

/** 무엇을 언제 알려 줄지 정한다. 화면과는 따로다. */
export class Lessons {
  /** 본 횟수. 배웠으면 9. */
  readonly seen: Record<string, number>;
  now: Lesson | null = null;
  /** 지금 것을 해냈다. 잠깐 칭찬하고 치운다. */
  did = false;
  private left = 0;
  private rest = 2;
  private held = new Map<string, number>();

  constructor(seen: Record<string, number> = {}, private keep: (seen: Record<string, number>) => void = () => {}) {
    this.seen = { ...seen };
  }

  private learn(l: Lesson, n: number): void {
    this.seen[l.id] = n;
    this.keep(this.seen);
  }
  private shut(): void {
    if (this.now && !this.did && ++this.seen[this.now.id] >= TWICE) this.learn(this.now, 9);
    this.now = null;
    this.did = false;
    this.rest = REST;
  }

  /** hold면 새것을 띄우지 않는다 (대화, 어둠, 열린 창). */
  update(dt: number, s: Scene, hold: boolean): void {
    for (const l of LESSONS) {
      const open = (this.seen[l.id] ?? 0) < TWICE;
      if (open && l.done(s)) {
        this.learn(l, 9);
        if (l === this.now) (this.did = true), (this.left = 1.4);
      }
      this.held.set(l.id, open && !hold && l.when(s) ? (this.held.get(l.id) ?? 0) + dt : 0);
    }
    this.rest -= dt;
    if (this.now) {
      this.left -= dt;
      // 때가 지난 말은 오래 두지 않는다
      if (!this.did && this.left > 3 && this.held.get(this.now.id) === 0) this.left = 3;
      if (this.left <= 0 || (hold && !this.did)) this.shut();
    }
    const next = LESSONS.find((l) => l !== this.now && (this.held.get(l.id) ?? 0) >= HOLD && (l.hot || s.me.mode !== "combat"));
    if (!next || hold || (this.now ? !next.hot || this.now.hot : this.rest > (next.hot ? REST - 1.5 : 0))) return;
    if (this.now) this.shut();
    this.now = next;
    this.did = false;
    this.left = STAY;
    this.seen[next.id] ??= 0;
  }
}

const PAIRS: [string, string][] = [["으로", "로"], ["을", "를"], ["이다", "다"]];
/** 글을 조각으로: 키는 따로 떼고, 뒤의 조사는 그 키를 읽는 소리에 맞춘다. */
export function phrase(text: string, name: (act: Act) => string): { key?: true; text: string }[] {
  return text.split(/(\{\w+\}(?:으로|로|을|를|이다|다)?(?![가-힣]))/).flatMap((part) => {
    const m = /^\{(\w+)\}(.*)$/.exec(part);
    if (!m) return part.split(/(\{\w+\})/).filter(Boolean).map((q) => (q[0] === "{" ? { key: true as const, text: name(q.slice(1, -1) as Act) } : { text: q }));
    const key = name(m[1] as Act), pair = PAIRS.find((q) => q.includes(m[2]));
    return [{ key: true as const, text: key }, ...(pair ? [{ text: keyJosa(key, ...pair) }] : [])];
  });
}

export class Guide {
  readonly root = el("div", "guide");
  private lessons: Lessons;
  private key = "";
  /** 꺼 둔 적이 있다. 다시 켜면 처음부터 알려 준다. */
  private off = false;

  constructor() {
    let seen: Record<string, number> = {};
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, unknown>;
      for (const l of LESSONS) if (typeof raw?.[l.id] === "number") seen[l.id] = raw[l.id] as number;
    } catch {
      seen = {};
    }
    this.lessons = new Lessons(seen, (s) => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch { /* 저장이 막힌 곳이면 이번 판에만 기억한다 */ } });
    this.root.setAttribute("role", "status");
  }

  private again(): void {
    for (const k of Object.keys(this.lessons.seen)) delete this.lessons.seen[k];
    try { localStorage.removeItem(STORE); } catch { /* 막힌 곳이면 지울 것도 없다 */ }
  }

  update(dt: number, s: Scene, hold: boolean): void {
    if (TOUCH || !settings.opt.guide) {
      this.off = true;
      this.root.classList.remove("on");
      return void (this.key = "");
    }
    if (this.off) (this.off = false), this.again();
    const q = this.lessons;
    q.update(dt, s, hold);
    const key = q.now ? `${q.now.id}${q.did}` : "";
    if (key === this.key) return;
    this.key = key;
    this.root.classList.toggle("on", !!q.now);
    this.root.classList.toggle("did", q.did);
    if (!q.now) return;
    const off = btn("off", "도움말 끄기", () => settings.set("guide", false));
    this.root.replaceChildren(el("b", "", q.now.title), this.words(q.now.text), off);
  }
  private words(text: string): HTMLElement {
    const p = el("p");
    for (const q of phrase(text, (a) => settings.key(a))) p.append(q.key ? el("kbd", "", q.text) : q.text);
    return p;
  }
}
