// 아무 입력이나 넣으며 오래 돌려 보는 봇. 사람이 하지 않을 짓까지 해 보며 규칙이 멎거나 어긋나는 자리를 찾는다.
//
//   npm run fuzz                        맵마다 네 판씩 (씨앗 1~4, 6000틱)
//   npm run fuzz -- 5 8 12000           씨앗 5~8, 12000틱
//   npm run fuzz -- 16 16 12000 low     한 맵만
//
// 찾는 것: 예외, 숫자가 아닌 값, 맵 밖이나 땅속, 소품에 끼인 채 머무는 인물, 손님에게 보낸 것과 다른 화면,
// 저장했다가 열면 달라지는 것. 같은 씨앗이면 늘 같은 판이 나오므로 찾은 줄을 그대로 되풀이해 볼 수 있다.

import { spawn } from "node:child_process";
import { mapOf, MAP_IDS } from "../src/maps/index";
import { apply, diff, flatten, unflatten } from "../src/net/codec";
import { CLASSES } from "../src/sim/classes";
import { FOOD_IDS } from "../src/sim/food";
import { FEATS, PATHS } from "../src/sim/growth";
import { BACKS, DEFAULT_HERO, type Hero, RACES } from "../src/sim/hero";
import { ITEMS } from "../src/sim/items";
import { heightAt, inBounds } from "../src/sim/map";
import { camped, moved, restful, restore, type Save, saveOf, tidySave } from "../src/sim/save";
import { SHOPS } from "../src/sim/trade";
import type { Action, Snapshot } from "../src/sim/types";
import { World } from "../src/sim/world";

type MapId = (typeof MAP_IDS)[number];
type Spot = { x: number; z: number };
type Rows = Parameters<typeof apply>[1];

/** 한 판을 돌리고 찾은 것을 줄마다 적어 돌려준다. 비어 있으면 탈이 없다. */
export function play(id: MapId, seed: number, ticks: number): { found: string[]; note: string } {
  let r = (Math.imul(seed, 2654435761) >>> 0) || 1;
  const rnd = () => ((r ^= r << 13), (r >>>= 0), (r ^= r >>> 17), (r ^= r << 5), (r >>>= 0) / 4294967296);
  const pick = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
  const found: string[] = [], times = new Map<string, number>();
  const say = (what: string, more: string) => {
    const n = (times.get(what) ?? 0) + 1;
    times.set(what, n);
    if (n <= 2) found.push(`${what}: ${more}`);
  };

  const cls = pick(Object.keys(CLASSES)) as Hero["cls"];
  let w = new World(mapOf(id), seed), goal: Spot | null = null, base: ReturnType<typeof flatten> | null = null, rows: Rows = null, talks = 0, saves = 0, trips = 0;
  let me = w.addPlayer({ ...DEFAULT_HERO, cls, race: pick(Object.keys(RACES)) as Hero["race"], back: pick(Object.keys(BACKS)) as Hero["back"] });
  w.fight.gain(w.ents.get(me)!, pick([0, 300, 900, 6500, 23000, 85000]), true);
  Object.assign(w.party.purse, { gold: 200, flasks: 5, potions: 5 });
  const held = new Map<number, number>();
  const enter = (next: World, as: number) => ((w = next), (me = as), (rows = base = null), (goal = null), held.clear());

  const spots = (): Spot[] => [...[...w.ents.values()].filter((e) => e.id !== me), ...(w.map.tells ?? []), ...(w.map.gates ?? []), ...Array.from({ length: 8 }, () => pick(w.map.props)).filter((p) => p?.solid)];
  const deeds = (): Action =>
    pick([
      ...["night", "lie", "jump", "roll", "draw", "potion", "surge", "loot", "sneak", "parry", "rest", "interact", "interact", "interact", "shove", "grab", "grab", "flask", "pebble", "pry", "pocket", "mercy", "parley", "pocket", "knack", "knack", "vial", "hurl", "leap", "leap", "bonus", "lie", "wake"].map((kind) => ({ kind })),
      { kind: "skill", n: Math.floor(rnd() * 6) }, { kind: "skill", n: Math.floor(rnd() * 11) }, { kind: "skill", n: Math.floor(rnd() * 11) },
      { kind: "grow", path: pick(Object.keys(PATHS)), boons: [pick(Object.keys(FEATS)), "con+con", pick(Object.keys(FEATS))] }, { kind: "equip", item: pick(Object.keys(ITEMS)) },
      { kind: "buy", shop: pick(Object.keys(SHOPS)), item: pick([...Object.keys(ITEMS), ...FOOD_IDS, "potion", "flask"]) }, { kind: "sell", shop: pick(Object.keys(SHOPS)), item: pick(Object.keys(ITEMS)) },
      { kind: "command", order: pick(["free", "focus", "guard", "hold"]) }, { kind: "table", auto: rnd() < 0.5 }, { kind: "meal", food: pick(FOOD_IDS), n: 1 }, { kind: "thrift", on: rnd() < 0.5 }, { kind: "guise", suit: pick(["cloak", "zhent", "sellsword", null]) },
    ]) as unknown as Action;

  const look = (t: number) => {
    for (const e of w.ents.values()) {
      const who = `${e.kind} ${e.who ?? ""} (${e.x.toFixed(1)}, ${e.z.toFixed(1)}) ${t}틱`;
      if (![e.x, e.y, e.z, e.hp, e.yaw].every(Number.isFinite)) say("숫자가 아닌 값", who);
      if (e.hp > e.maxHp + 0.01) say("체력이 넘친다", `${who} ${e.hp}/${e.maxHp}`);
      if (!e.lifted && !inBounds(w.map, e.x, e.z)) say("맵 밖", who);
      if (e.y < heightAt(w.map, e.x, e.z) - 0.4) say("땅속", who);
      if (t % 150) continue;
      const bad = e.hp > 0 && e.grounded && !e.lifted && !e.resting && e.act === "none" && !w.clear(e.x, e.z, e.y);
      held.set(e.id, bad ? (held.get(e.id) ?? 0) + 1 : 0);
      if (held.get(e.id) === 3) say("끼임", who);
    }
  };

  /** 저장했다가 열어도 같아야 하는 것. 걸어서 떠나는 중인 사람은 열면 이미 떠나 있으므로 견주지 않는다. */
  const gist = (s: Save) => ({
    crew: s.crew.map((c) => [c.who, c.xp, Math.round(c.hp), c.gear]), gold: s.party.gold, food: s.party.food, flags: [...s.party.flags].sort(), log: JSON.stringify(s.log ?? ""),
    foes: Object.fromEntries(Object.entries(s.sites).map(([k, v]) => [k, v!.foes.map((f) => [f.kind, f.who ?? "", Math.round(f.hp)])])),
  });
  const keep = () => {
    saves++;
    const a = saveOf(w, me), b = tidySave(JSON.parse(JSON.stringify(a)));
    if (!b) return say("저장을 읽지 못한다", w.map.id);
    const again = new World(mapOf(b.at), 1), as = restore(again, b), was = gist(a) as Record<string, unknown>, now = gist(saveOf(again, as)) as Record<string, unknown>;
    for (const k of Object.keys(was)) if (JSON.stringify(was[k]) !== JSON.stringify(now[k])) say(`열면 달라진다 (${k})`, `${JSON.stringify(was[k]).slice(0, 160)} → ${JSON.stringify(now[k]).slice(0, 160)}`);
    // 이어서 하거나, 야영지나 이웃 맵으로 떠난다
    const trip = rnd() < 0.4 ? camped(b) : w.map.gates?.length ? moved(b, pick(w.map.gates)) : null;
    if (!trip) return enter(again, as);
    trips++;
    const next = new World(mapOf(trip.at), trip.dice);
    enter(next, restore(next, trip));
    const p = w.ents.get(me)!;
    if (!w.clear(p.x, p.z, w.floor(p.x, p.z))) say("들어선 자리가 막혔다", `${trip.at} (${p.x}, ${p.z})`);
  };

  const go = (t: number): boolean => {
    const p = w.ents.get(me);
    if (!p) return say("조종하던 사람이 사라졌다", `${t}틱`), false;
    if (t % 300 === 0) {
      const to = (goal = pick(spots()));
      for (let k = 0; to && rnd() < 0.95 && k < 12; k++) {
        const a = rnd() * 6.28, d = 0.8 + rnd() * 2, x = to.x + Math.cos(a) * d, z = to.z + Math.sin(a) * d;
        if (inBounds(w.map, x, z) && w.clear(x, z, w.floor(x, z))) { w.teleport(me, x, z); break; }
      }
    }
    const talk = p.talk && w.talks.state(p);
    if (talk) {
      talks++;
      w.act(me, { kind: "say", n: talk.roll || !talk.opts.length ? -1 : Math.floor(rnd() * talk.opts.length) });
    } else if (p.hp <= 0 && w.party.all().every((q) => q.hp <= 0)) return false;
    else if (goal) {
      const dx = goal.x - p.x, dz = goal.z - p.z, l = Math.hypot(dx, dz) || 1;
      if (t % 10 === 0) w.setInput(me, { mx: l > 1 ? dx / l : rnd() - 0.5, mz: l > 1 ? dz / l : rnd() - 0.5, run: rnd() < 0.5, ax: goal.x + rnd() - 0.5, az: goal.z + rnd() - 0.5, attack: rnd() < 0.12 });
      if (rnd() < 0.06) w.act(me, deeds());
    }
    // 셋 가운데 두 판은 오래 버티게 해서 더 먼 데까지 가 본다
    if (t % 25 === 0 && seed % 3) for (const q of w.party.all()) if (q.hp > 0) q.hp = q.maxHp;
    w.step();
    const s = w.snapshot();
    if (t % 5 === 0) {
      const f = flatten(s);
      rows = apply(JSON.parse(diff(f, base)), rows);
      base = f;
      if (t % 200 === 0 && told(unflatten(rows!, s.events)) !== told(unflatten(apply(JSON.parse(diff(f, null)), null)!, s.events))) say("손님의 화면이 다르다", `${t}틱`);
    }
    if (t % 10 === 0) look(t);
    if (t % 900 === 899 && restful(w)) keep();
    return true;
  };
  let t = 0;
  try {
    while (t < ticks && go(t)) t++;
  } catch (e) {
    say("예외", ((e as Error).stack ?? String(e)).split("\n").slice(0, 5).join(" | "));
  }
  return { found, note: `${cls}, ${t}틱, 말 ${talks}, 저장 ${saves}, 옮김 ${trips}, 표시 ${w.party.flags.size}` };
}

/** 바닥에 깔린 것은 차례에 뜻이 없다. 손님에게는 나중에 생긴 것이 뒤에 붙는다. */
const told = (s: Snapshot): string => JSON.stringify({ ...s, patches: [...s.patches].sort((a, b) => a.id - b.id) });

const args = process.argv.slice(2);
if (process.argv[1]?.endsWith("fuzz.ts")) {
  if (args[0] === "one") {
    const { found, note } = play(args[1] as MapId, Number(args[2]), Number(args[3]));
    for (const f of found) console.log(`[${args[1]}/${args[2]}] ${f}`);
    console.log(`[${args[1]}/${args[2]}] ${found.length ? "" : "탈 없음 "}(${note})`);
  } else {
    const [from, to, ticks] = [args[0] ?? "1", args[1] ?? "4", args[2] ?? "6000"], jobs: string[][] = [];
    for (let s = Number(from); s <= Number(to); s++) for (const m of args[3] ? [args[3]] : MAP_IDS) jobs.push(["one", m, String(s), ticks]);
    const next = (): void => {
      const j = jobs.shift();
      if (j) spawn(process.execPath, [...process.execArgv, process.argv[1], ...j], { stdio: "inherit" }).on("exit", next);
    };
    for (let i = 0; i < 4; i++) next();
  }
}
