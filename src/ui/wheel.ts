// 행동 휠: 상호작용 키를 길게 누르면 커서 둘레에 도넛이 열린다. 끌어서 고르고, 떼면 실행한다.
// 여는 동안에도 게임은 흐르고 걸을 수 있다. 겨눈 자리는 누른 순간의 커서에 묶어 둔다.

import { icon, type IconName } from "../art/icons";
import { countOf } from "../sim/food";
import type { Action, EntityState } from "../sim/types";
import { el } from "./dom";
import { ORDERS } from "./party";
import { KNACKS } from "../sim/knack";
import { small } from "../sim/rules";
import type { Order } from "../sim/party";
import type { PartyState } from "../sim/types";
import { ui } from "./scale";
import { type Act, settings, TOUCH } from "./settings";

export interface Pie {
  name: string;
  note: string;
  icon: IconName;
  action: Action;
  /** 이 행동에 따로 배정된 키. */
  act?: Act;
  count?: number;
  off?: string;
}
/** 이보다 길게 누르면 휠이 열린다 (밀리초). */
const HOLD = 200;
const DEAD = 30, GAP = 0.022;
/** 고를 것이 많으면 도넛이 커진다. 그림이 서로 겹치지 않는 크기로. */
const sizeOf = (n: number): [number, number] => (n > 12 ? [72 + (n - 12) * 7, 146 + (n - 12) * 8] : [46, 124]);
const NS = "http://www.w3.org/2000/svg";

export function pies(me: EntityState, camp = false, out = false, low = false): Pie[] {
  const own = me.hero && KNACKS[me.hero.cls], other = (k: string) => (me.hold && me.hold !== k ? "손에 든 것이 있다" : undefined);
  const fight = me.mode === "combat", cool = me.bonusWait > 0 ? `${me.bonusWait.toFixed(1)}초 뒤` : undefined;
  // 싸우는 중에는 싸움에 쓸 것만 펼친다. 급할 때 고를 것이 적어야 손이 맞는다
  const list: (Pie | false)[] = [
    { name: "밀기", note: "가리킨 쪽의 사람이나 물건을 밀친다", icon: "shove", action: { kind: "shove" }, act: "shove", off: me.hold ? "손에 든 것이 있다" : cool },
    me.hold && !small(me.hold) ? { name: "내려놓기", note: "발치에 내려놓는다. 던지려면 들기 · 던지기 키나 공격 단추를 누른다", icon: "crate", action: { kind: "interact" } } : { name: "들기", note: "통과 상자, 돌과 바위, 시신, 일행과 적까지. 무거울수록 근력이 있어야 한다", icon: "crate", action: { kind: "grab" }, act: "grab", off: me.hold ? "손에 든 것이 있다" : undefined },
    { name: me.hold === "flask" ? "화염병 넣기" : "화염병", note: "꺼내 들고 겨눈 다음 던진다", icon: "flask", action: { kind: "flask" }, act: "flask", count: me.flasks, off: me.hold === "flask" ? undefined : me.hold ? "손에 든 것이 있다" : me.flasks ? undefined : "남은 것이 없다" },
    { name: me.hold === "pebble" ? "돌멩이 버리기" : "돌멩이", note: "주워 들고 던진다. 떨어진 자리로 귀가 쏠린다. 거듭하면 속지 않는다", icon: "pebble", action: { kind: "pebble" }, act: "pebble", off: me.hold && me.hold !== "pebble" ? "손에 든 것이 있다" : undefined },
    { name: "회복 물약", note: "2d4+2만큼 회복한다", icon: "potion", action: { kind: "potion" }, act: "potion", count: me.potions, off: me.potions ? cool : "남은 것이 없다" },
    { name: me.hold === "vial" ? "물약 넣기" : "물약 던지기", note: "꺼내 들고 겨눈 다음 던진다. 깨진 자리의 모두가 함께 낫는다", icon: "vial", action: { kind: "vial" }, act: "vial", count: me.potions, off: other("vial") ?? (me.hold === "vial" || me.potions ? (me.hold ? undefined : cool) : "남은 것이 없다") },
    { name: me.hold === "arm" ? "무기 거두기" : "무기 던지기", note: "찬 무기를 고쳐 쥐고 던진다. 떨어진 자리를 밟고 지나가면 도로 집는다", icon: "hurl", action: { kind: "hurl" }, act: "hurl", off: other("arm") ?? (me.hold === "arm" || (me.gear?.weapon && me.gear.weapon !== "fists") ? undefined : "던질 무기가 없다") },
    ...(own ? [{ name: own.name, note: own.note, icon: "knack", action: { kind: "knack" }, act: "knack", off: fight ? "싸우는 중이다" : me.knack > 0 ? `${Math.ceil(me.knack)}초 뒤` : undefined } as Pie] : []),
    { name: me.sneak ? "일어서기" : "은신", note: "몸을 낮추고 숨어 다닌다", icon: "sneak", action: { kind: "sneak" }, act: "sneak", off: fight ? "싸우는 중이다" : undefined },
    { name: "짧은 휴식", note: "체력과 기술을 되찾는다", icon: "rest", action: { kind: "rest" }, act: "rest", count: me.rests, off: fight ? "싸우는 중이다" : me.rests ? undefined : "모두 썼다" },
    camp ? { name: "길로 돌아가기", note: "야영지를 떠나 왔던 자리로 간다", icon: "camp", action: { kind: "camp" }, act: "camp", off: fight ? "싸우는 중이다" : undefined }
      : { name: "야영지로", note: "긴 휴식을 할 수 있는 곳으로 떠난다. 둘레에 적이 없어야 한다", icon: "camp", action: { kind: "camp" }, act: "camp", count: countOf(me.food), off: fight ? "싸우는 중이다" : undefined },
    ...(out ? [{ name: "밤에 나선다", note: "자지 않고 해가 지기를 기다려 왔던 자리로 돌아간다. 사람들은 잠들고, 잠들지 않는 것들이 깨어난다", icon: "moon", action: { kind: "night" } } as Pie] : []),
    { name: "무기 뽑기 · 넣기", note: "싸울 채비를 한다", icon: "longsword", action: { kind: "draw" }, act: "draw", off: fight ? "싸우는 중이다" : undefined },
    { name: me.soft ? "살려 두기 끄기" : "살려 두기", note: me.soft ? "이제 근접 공격으로도 숨을 끊는다" : "근접 공격으로 쓰러진 적은 죽지 않고 기절한다. 활과 주문은 가리지 못한다", icon: "fists", action: { kind: "mercy" }, act: "mercy" },
    ...(low ? [{ name: "숨통 끊기", note: "저항하지 못하는 적의 숨을 끊는다. 동료들은 본 것을 잊지 않는다", icon: "shortsword", action: { kind: "finish" }, off: me.hold ? "손에 든 것이 있다" : undefined } as Pie] : []),
    ...(fight ? [{ name: "무기를 내린다", note: "싸움을 멈추고 말을 건다. 한 싸움에 한 번뿐이다", icon: "hand", action: { kind: "parley" } } as Pie] : []),
    me.near?.does === "search" && { name: "부수어 열기", note: "잠긴 궤짝이나 서랍을 힘으로 연다. 소리가 멀리 간다", icon: "warhammer", action: { kind: "pry" }, off: fight ? "싸우는 중이다" : undefined },
    { name: "주머니 털기", note: "등 뒤에서 손을 넣는다. 숨어 있으면 유리하다", icon: "gold", action: { kind: "pocket" }, off: fight ? "싸우는 중이다" : me.hold ? "손에 든 것이 있다" : undefined },
    (me.near?.does === "loot" || me.near?.does === "pick") && { name: "뒤지기", note: "가까운 시신이나 바닥의 주머니에서 쓸 만한 것을 챙긴다", icon: "hand", action: { kind: "loot" } },
  ];
  return list.filter((p): p is Pie => !!p && !(fight && p.off === "싸우는 중이다"));
}

/** 동료에게 내리는 지시. */
export function orders(party: PartyState): Pie[] {
  const pics: Record<Order, IconName> = { free: "longsword", focus: "longbow", guard: "chain", hold: "hand" };
  return [
    ...(Object.keys(ORDERS) as Order[]).map((o): Pie => ({ name: ORDERS[o].name, note: ORDERS[o].note + (party.order === o ? " (지금)" : ""), icon: pics[o], action: { kind: "command", order: o } })),
    { name: party.thrift ? "주문 쓰게 하기" : "주문 아끼기", note: party.thrift ? "지금은 위급할 때만 주문 슬롯을 쓴다" : "지금은 쓸 수 있으면 바로 쓴다", icon: "firewand", action: { kind: "thrift", on: !party.thrift } },
  ];
}

export class Wheel {
  readonly root = el("div", "wheel");
  open = false;
  /** 누른 순간의 커서. 휠이 열린 동안 겨눈 자리로 쓴다. */
  from: { x: number; y: number } | null = null;
  private since = 0;
  private at = { x: 0, y: 0 };
  private pick = -1;
  private key = "";
  private list: Pie[] = [];
  private label = el("div", "hub");

  /** tap은 짧게 눌렀을 때 하는 일. */
  constructor(private act: (a: Action) => void, private tap: Action, private title: string) {}

  press(x: number, y: number): void {
    this.from = this.at = ui.at({ x, y });
    this.since = performance.now();
  }

  /** 손을 뗐다: 짧게 눌렀으면 곁의 것과 어울리고, 휠이 열려 있으면 고른 것을 한다. */
  release(): void {
    if (!this.from) return;
    const p = this.open ? this.list[this.pick] : null;
    if (!this.open) this.act(this.tap);
    else if (p && !p.off) this.act(p.action);
    this.close();
  }

  close(): void {
    this.open = false;
    this.from = null;
    this.key = "";
    this.root.classList.remove("on");
    document.body.classList.remove("wheeling");
  }

  /** 시험 도구와 느린 화면에서도 바로 열 수 있게 한다. */
  show(): void {
    this.since = -1e9;
  }

  update(me: EntityState, mouse: { x: number; y: number }, list: () => Pie[]): void {
    if (!this.from) return;
    if (me.hp <= 0) return this.close();
    if (!this.open) {
      if (performance.now() - this.since < HOLD) return;
      this.open = true;
      // 화면 밖으로 나가지 않게 민다
      const m = sizeOf(list().length)[1] + 20;
      this.at = { x: Math.max(m, Math.min(ui.w - m, this.from.x)), y: Math.max(m, Math.min(ui.h - m, this.from.y)) };
      this.root.style.left = `${this.at.x}px`;
      this.root.style.top = `${this.at.y}px`;
      this.root.classList.add("on");
      document.body.classList.add("wheeling");
    }
    this.list = list();
    const to = ui.at(mouse), dx = to.x - this.from.x, dy = to.y - this.from.y, n = this.list.length;
    this.pick = Math.hypot(dx, dy) < DEAD ? -1 : Math.round((Math.atan2(dx, -dy) / (2 * Math.PI)) * n + n) % n;
    const key = JSON.stringify([this.pick, this.list.map((p) => [p.name, p.count, p.off])]);
    if (key === this.key) return;
    this.key = key;
    this.draw();
  }

  private draw(): void {
    const n = this.list.length, [INNER, OUTER] = sizeOf(n), svg = document.createElementNS(NS, "svg"), R = OUTER + 4;
    svg.setAttribute("viewBox", `${-R} ${-R} ${2 * R} ${2 * R}`);
    svg.setAttribute("width", String(2 * R));
    svg.setAttribute("height", String(2 * R));
    // 이름이 놓이는 가운데는 어둡게 깐다. 그러지 않으면 아래의 인물과 풀에 글자가 묻힌다
    const hub = document.createElementNS(NS, "circle");
    hub.setAttribute("r", String(INNER - 3));
    hub.setAttribute("class", "core");
    svg.append(hub);
    const parts: Element[] = [svg];
    this.list.forEach((p, i) => {
      const a = ((i - 0.5) / n) * 2 * Math.PI + GAP, b = ((i + 0.5) / n) * 2 * Math.PI - GAP, on = i === this.pick, out = on ? OUTER + 3 : OUTER;
      const at = (r: number, t: number) => `${(Math.sin(t) * r).toFixed(1)} ${(-Math.cos(t) * r).toFixed(1)}`;
      const path = document.createElementNS(NS, "path");
      path.setAttribute("d", `M${at(INNER, a)}L${at(out, a)}A${out} ${out} 0 0 1 ${at(out, b)}L${at(INNER, b)}A${INNER} ${INNER} 0 0 0 ${at(INNER, a)}Z`);
      path.setAttribute("class", `pie${on ? " on" : ""}${p.off ? " off" : ""}`);
      svg.append(path);
      const mid = (i / n) * 2 * Math.PI, r = (INNER + OUTER) / 2 + 2, tag = el("div", `pic${p.off ? " off" : ""}`);
      tag.style.transform = `translate(-50%, -50%) translate(${Math.sin(mid) * r}px, ${-Math.cos(mid) * r}px)`;
      tag.append(icon(p.icon, 2));
      if (p.count !== undefined) tag.append(el("b", "", String(p.count)));
      if (p.act && settings.binds[p.act]) tag.append(el("small", "", settings.short(settings.key(p.act))));
      parts.push(tag);
    });
    const p = this.list[this.pick];
    this.label.style.width = `${INNER * 2 - 14}px`;
    this.label.replaceChildren(el("b", "", p ? p.name : this.title), ...(p?.off ? [el("small", "", p.off)] : []));
    parts.push(this.label);
    const tip = el("div", "tip", p ? p.note : `끌어서 고르고, 떼면 실행한다${TOUCH ? "" : ` · ${settings.key("parry")}이나 Esc로 그만둔다`}`);
    tip.style.top = `${OUTER + 12}px`;
    parts.push(tip);
    this.root.replaceChildren(...parts);
  }
}
