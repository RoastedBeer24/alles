// 새 게임부터 동굴의 끝까지 혼자 가 보는 봇. 맵을 오가며 말하고, 살피고, 싸우고, 야영지에서 잔다.
// 싸움은 이긴 것으로 치고 넘어간다 (난이도는 여기서 재지 않는다). 걷는 자리는 순간이동이지만 문은 열려 있는 것만 지난다.
//
//   npm run campaign                씨앗 1~8
//   npm run campaign -- 9 24        씨앗 9~24
//   npm run campaign -- 101 108    100이 넘는 씨앗은 만나는 사람을 거의 다 쓰러뜨린다
//   npm run campaign -- one 3       한 판. 들은 말을 모두 records/campaign/3.txt에 적는다
//
// 보는 것: 지역에 들어설 때와 나올 때의 레벨과 어림 시간, 끝맺지 못한 임무, 예외와 어긋남.

import type { BondState } from "../src/sim/bonds";
import { PEOPLE } from "../src/story/cast";
import { STAGES } from "../src/story/deeds";
import { spawn } from "node:child_process";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mapOf } from "../src/maps/index";
import { CLASSES } from "../src/sim/classes";
import { BACKS, DEFAULT_HERO, type Hero, RACES } from "../src/sim/hero";
import { restful, camped, moved, restore, type Save, saveOf, tidySave } from "../src/sim/save";
import { World } from "../src/sim/world";
import { SCENES, type SceneId } from "../src/story/index";
import { QUESTS, stateOf } from "../src/story/quests";
import { TELLS } from "../src/story/tells";

type Style = "말" | "칼" | "섞어" | "다";
interface Leg { at: string; n: number; from: number; to: number; min: number; fights: number }
export interface Run { bonds: BondState; seed: number; style: Style; cls: string; legs: Leg[]; open: string[]; done: number; found: string[]; min: number; level: number; nights: number; size: number; stuck: string; gold: number; end: string; text: string[]; flags: string[]; tale: string[]; log: string[] }

const ENDS = ["star_done", "star_given"];

export function run(seed: number, tell = false): Run {
  let r = (Math.imul(seed, 2654435761) >>> 0) || 1;
  const rnd = () => ((r ^= r << 13), (r >>>= 0), (r ^= r >>> 17), (r ^= r << 5), (r >>>= 0) / 4294967296);
  const pick = <T>(l: readonly T[]): T => l[Math.floor(rnd() * l.length)];
  const style: Style = seed > 100 ? "다" : (["말", "칼", "섞어"] as const)[seed % 3], cls = Object.keys(CLASSES)[seed % 12] as Hero["cls"];
  const text: string[] = [], found: string[] = [], legs: Leg[] = [], seen = new Map<string, number>(), been = new Map<string, number>(), heard = new Set<string>();
  let w = new World(mapOf("wilds"), seed), secs = 0, fights = 0, said = 0;
  let me = w.addPlayer({ ...DEFAULT_HERO, cls, race: pick(Object.keys(RACES)) as Hero["race"], back: pick(Object.keys(BACKS)) as Hero["back"] });
  const p = () => w.ents.get(me)!, site = () => w.map.site ?? w.map.id, note = (s: string) => tell && text.push(s);
  const say = (s: string) => found.length < 40 && !found.includes(s) && found.push(s);

  const step = (n: number) => {
    for (let i = 0; i < n; i++) {
      for (const q of w.party.all()) if (q.hp < q.maxHp) q.hp = q.maxHp;
      w.events.length = 0;
      w.step();
      for (const e of w.events) if (tell && e.kind === "tell") note(`    ~ ${e.text}`);
    }
  };
  /** 싸움이 붙었으면 이길 때까지 쓰러뜨린다. */
  const fight = () => {
    for (let k = 0; k < 60 && p().mode === "combat"; k++) {
      const foes = [...w.ents.values()].filter((e) => e.mind && e.hp > 0 && e.mind.group.with.size && w.fight.hostile(p(), e));
      if (!foes.length) { step(10); continue; }
      if (!k) fights++, (secs += 25 + foes.length * 9), note(`  [싸움: ${foes.map((f) => (f.who ? PEOPLE[f.who].name : f.kind)).join(", ")}]`);
      for (const f of foes) w.fight.harm(p(), f, 400, "역장", { die: 15, bonus: 5, dc: 0, ok: false, dx: 0, dz: 0, push: 0, soft: true });
      step(12);
    }
    if (p().mode === "combat") say(`싸움이 끝나지 않는다: ${w.map.id} ${[...w.ents.values()].filter((e) => e.mind?.group.with.size && e.hp > 0).map((e) => e.who ?? e.kind).slice(0, 4)}`), step(400);
    w.fight.loot(p());
  };
  const talk = () => {
    for (let i = 0; i < 160 && p().talk; i++) {
      const t = p().talk!, l = t.lines[t.at];
      heard.add(`${t.scene}/${t.beat}`);
      if (t.roll) { step(75); note(`      (${t.roll.skill} ${t.roll.die}+${t.roll.bonus}/${t.roll.dc} ${t.roll.ok ? "성공" : "실패"})`); w.talks.say(p(), -1); continue; }
      if (l) note(`    ${l.by === "n" ? "·" : PEOPLE[l.by].name + ":"} ${l.text}`), said++, (secs += 1 + l.text.length * 0.07);
      if (t.at < t.lines.length - 1 || !t.opts.length) { w.talks.say(p(), -1); continue; }
      const violent = (o: (typeof t.opts)[number][1]) => (o.do ?? []).some((e) => "turn" in e || "rouse" in e);
      let list = t.opts.map((o, n) => ({ n, o: o[1], new: !w.party.done.has(`${t.scene}.${t.beat}.${o[0]}`) && !seen.has(`${t.scene}.${t.beat}.${o[0]}`) }));
      if (style !== "칼") { const calm = list.filter((x) => !violent(x.o)); if (calm.length) list = calm; }
      const fresh = list.filter((x) => x.new), c = pick(fresh.length ? fresh : list.filter((x) => !x.o.to).length ? list.filter((x) => !x.o.to) : list);
      seen.set(`${t.scene}.${t.beat}.${t.opts[c.n][0]}`, 1);
      note(`  > ${c.o.text}`);
      secs += 3;
      w.talks.say(p(), c.n);
      if (i > 150) say(`말이 끝나지 않는다: ${t.scene}.${t.beat}`), w.talks.close(p());
    }
  };
  const goTo = (x: number, z: number, near = 1.1) => {
    secs += (Math.hypot(x - p().x, z - p().z) * 1.35) / 5;
    for (let k = 0; k < 14; k++) {
      const a = rnd() * 6.28, d = near + k * 0.12, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d;
      if (tx > 1 && tz > 1 && tx < w.map.w - 1 && tz < w.map.h - 1 && w.clear(tx, tz, w.floor(tx, tz))) return w.teleport(me, tx, tz);
    }
    w.teleport(me, x, z);
  };
  const settle = () => { for (let i = 0; i < 8; i++) { talk(); fight(); if (!p().talk && p().mode !== "combat") break; } };
  let size = 0;
  const shift = (s: Save | null) => {
    const raw = JSON.stringify(s), t = s && tidySave(JSON.parse(raw));
    size = Math.max(size, raw.length);
    if (!t) return say(`옮기지 못했다: ${w.map.id}`), false;
    w = new World(mapOf(t.at), t.dice);
    me = restore(w, t);
    step(3);
    return true;
  };
  /** 숨을 돌린다. 적의 눈앞이면 문 쪽으로 물러난다. */
  const calm = () => {
    for (let i = 0; i < 40 && !restful(w); i++) {
      settle();
      if (i > 3) { const g = pick([w.map.spawn, ...(w.map.gates ?? []).filter((q) => !q.stay)]); goTo(g.x, g.z); }
      step(20);
    }
    return restful(w);
  };

  /** 갈 데마다 들른다. 새로 할 일이 없을 때까지, 많아도 세 바퀴. */
  const explore = () => {
    for (let lap = 0; lap < 3; lap++) {
      let did = 0;
      const stops = [
        ...(w.map.tells ?? []).map((s, i) => ({ x: s.x, z: s.z, tell: i, who: null as string | null, band: null as string | null })),
        ...[...w.ents.values()].filter((e) => e.npc).map((e) => ({ x: e.x, z: e.z, tell: -1, who: e.npc as string, band: null })),
        ...(style === "말" ? [] : w.fight.groups.filter((g) => !g.held && g.foes.some((f) => f.hp > 0) && (style !== "섞어" || rnd() < 0.6)).map((g) => ({ x: g.foes[0].x, z: g.foes[0].z, tell: -1, who: null, band: g.band ?? "?" }))),
      ];
      while (stops.length) {
        const q = p();
        stops.sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z));
        const s = stops.shift()!;
        if (s.tell >= 0) {
          const spot = w.map.tells![s.tell], t = TELLS[spot.id];
          if (lap && !(t.look && t.scene && w.talks.opens(q, t.scene as SceneId))) continue;
          const key = `t${w.map.id}${spot.id}`;
          if ((seen.get(key) ?? 0) > 1) continue;
          seen.set(key, (seen.get(key) ?? 0) + 1);
          goTo(s.x, s.z, Math.min(0.5, spot.r * 0.4));
          const before = w.party.done.size + w.party.flags.size;
          step(6);
          if (t.look && !q.talk && q.mode !== "combat") w.tells.look(p());
          settle();
          if (w.party.done.size + w.party.flags.size > before) did++;
        } else if (s.who) {
          const e = [...w.ents.values()].find((f) => f.npc === s.who && f.hp > 0 && !f.away);
          if (!e || !w.talks.speaks(e) || !w.talks.opens(q, s.who as SceneId)) continue;
          const key = `n${s.who}${w.party.flags.size}`;
          if (seen.has(key)) continue;
          seen.set(key, 1);
          goTo(e.x, e.z, 1.1);
          step(6);
          settle();
          if (w.ents.get(e.id)?.npc && p().mode !== "combat" && !p().talk) note(`  [${PEOPLE[s.who as "nib"].name}에게 말을 건다]`), w.talks.greet(p(), e);
          const before = w.party.flags.size;
          settle();
          if (style === "다" && rnd() < 0.8) {
            const v = w.ents.get(e.id);
            for (let k = 0; k < 6 && v && v.hp > 0 && !v.away && w.ents.has(e.id); k++) w.fight.harm(p(), v, 400, "역장", { die: 15, bonus: 5, dc: 0, ok: false, dx: 0, dz: 0, push: 0, soft: true }), step(12), settle();
            note(`  [${PEOPLE[s.who as "nib"].name}: ${v && v.hp <= 0 ? "쓰러졌다" : "살아 있다"}]`);
          }
          if (w.party.flags.size > before) did++;
        } else {
          const g = w.fight.groups.find((h) => !h.held && (h.band ?? "?") === s.band && h.foes.some((f) => f.hp > 0));
          if (!g || w.fight.truce(g)) continue;
          const f = g.foes.find((h) => h.hp > 0)!;
          goTo(f.x, f.z, 2.5);
          w.fight.engage(g, p(), false);
          step(2);
          settle();
          did++;
        }
        // 우리와 금 간 벽은 두들겨 부순다
        if (style !== "말") for (const t of [...w.things.all.values()]) if (["cell", "door", "crack"].includes(t.kind) && Math.hypot(t.x - p().x, t.z - p().z) < 7 && rnd() < 0.8) for (let k = 0; k < 40 && w.things.all.has(t.id); k++) w.fight.smash(p(), t);
        if (w.map.shift?.some((h) => w.party.flags.has(h.flag))) {
          const h = w.map.shift.find((q2) => w.party.flags.has(q2.flag))!;
          if (calm() && shift(moved(saveOf(w, me), w.map.gates![h.gate]))) return explore();
        }
      }
      if (!did) break;
    }
  };
  const sleep = () => {
    if (!calm() || !shift(camped(saveOf(w, me)))) return;
    note(`\n--- 야영지, ${w.party.nights + 1}번째 밤`);
    for (const e of [...w.ents.values()]) if (e.npc && w.talks.speaks(e) && e.hp > 0 && w.talks.opens(p(), e.who as SceneId) && rnd() < 0.7) goTo(e.x, e.z), w.talks.greet(p(), e), settle();
    for (const e of w.party.all()) if (e.bot && e.who && w.talks.opens(p(), e.who as SceneId) && rnd() < 0.7) goTo(e.x, e.z), w.talks.greet(p(), e), settle();
    const b = w.map.camp!.beds[0], nights = w.party.nights;
    w.party.purse.food = { ...w.party.purse.food, bread: 30 } as typeof w.party.purse.food;
    w.camp.lay(true);
    step(20);
    for (let k = 0; k < 5 && w.party.nights === nights; k++) {
      w.teleport(me, b.x, b.z);
      w.camp.lie(p(), true);
      for (let i = 0; i < 40 && w.party.nights === nights; i++) step(10), talk();
    }
    if (w.party.nights === nights) say("야영지에서 잠들지 못한다");
    step(120);
    talk();
    secs += 90;
    if (calm()) shift(camped(saveOf(w, me)));
  };

  let stuck = "", after = 0, tired = 0;
  try {
    step(3);
    for (let n = 0; n < 34; n++) {
      const from = p().xp, t0 = secs, f0 = fights, at = site();
      note(`\n========== ${w.map.name} (레벨 ${p().level}, ${Math.round(secs / 60)}분째)`);
      explore();
      been.set(at, (been.get(at) ?? 0) + 1);
      legs.push({ at, n: been.get(at)!, from, to: p().xp, min: (secs - t0) / 60, fights: fights - f0 });
      if ((tired += fights - f0) >= 4 || rnd() < 0.3) (tired = 0), sleep();
      if (ENDS.some((f) => w.party.flags.has(f)) && ++after > 5) break;
      if (!calm()) { stuck = `${w.map.id}에서 떠나지 못한다 (${w.party.all().filter((q) => q.hp <= 0 || !q.grounded || q.talk || q.lifted || q.mode === "combat").map((q) => `${q.who ?? "나"} 체력 ${q.hp} ${q.grounded ? "" : "공중"} ${q.mode} ${q.act} (${q.x.toFixed(1)}, ${q.z.toFixed(1)}, ${q.y.toFixed(1)})`)} 조용 ${w.fight.calm()} 물건 ${w.things.still()} 무리 ${w.fight.groups.filter((g) => g.state !== "calm" || g.foes.some((f) => f.hp > 0 && (f.lifted || f.wary >= 0.3))).map((g) => `${g.band}/${g.state}/${g.foes.map((f) => `${f.who ?? f.kind}:${f.hp}/${f.wary.toFixed(2)}@${f.x.toFixed(0)},${f.z.toFixed(0)}`)}`)})`; break; }
      const open = (w.map.gates ?? []).filter((g) => !g.stay && (!g.if || w.party.flags.has(g.if)) && (!g.not || !w.party.flags.has(g.not)) && g.to !== "camp");
      if (!open.length) { stuck = `${w.map.id}에 나갈 문이 없다`; break; }
      const often = (to: string) => been.get(mapOf(to as "wilds").site ?? to) ?? 0, few = Math.min(...open.map((g) => often(g.to)));
      const g = pick(rnd() < 0.8 ? open.filter((h) => often(h.to) === few) : open);
      secs += (Math.hypot(g.x - p().x, g.z - p().z) * 1.35) / 5 + 6;
      if (!shift(moved(saveOf(w, me), g))) { stuck = `${g.to}로 가지 못했다`; break; }
    }
  } catch (e) {
    say("예외: " + ((e as Error).stack ?? String(e)).split("\n").slice(0, 5).join(" | "));
  }
  const tale = w.tale.state.tale, open = Object.keys(QUESTS).filter((q) => stateOf(q, tale) === "open");
  const goals = w.tale.state.goals;
  return { seed, style, cls, legs, open: open.map((q) => `${q}(${goals.filter((g) => g.startsWith(q + ".")).map((g) => g.slice(q.length + 1)).join(",") || "할 일 없음"})`), done: Object.keys(QUESTS).filter((q) => ["done", "fail"].includes(stateOf(q, tale) ?? "")).length,
    found, min: secs / 60, level: p()?.level ?? 0, nights: w.party.nights, size, stuck, gold: w.party.purse.gold, end: ENDS.find((f) => w.party.flags.has(f)) ?? "", text, flags: [...w.party.flags], tale, log: [...heard], bonds: w.bonds.state };
}

const levels = (xp: number): string => { const w = new World(mapOf("camp"), 1), e = w.ents.get(w.addPlayer(DEFAULT_HERO))!; w.fight.gain(e, xp, true); return String(e.level); };
/** 지금까지 돌린 판을 모두 모아 본다. */
function sum(): void {
  const all = readdirSync("records/campaign").filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(`records/campaign/${f}`, "utf8")) as Run);
  console.log(`${all.length}판, 끝을 본 판 ${all.filter((o) => o.end).length}, 레벨 ${Math.min(...all.map((o) => o.level))}~${Math.max(...all.map((o) => o.level))}, 시간 ${Math.round(all.reduce((n, o) => n + o.min, 0) / all.length)}분`);
  const at = new Map<string, number[][]>();
  for (const o of all) for (const l of o.legs) if (l.n === 1) (at.get(l.at) ?? at.set(l.at, []).get(l.at)!).push([Number(levels(l.from)), Number(levels(l.to)), l.min, l.to - l.from]);
  const mid = (l: number[]) => [...l].sort((a, b) => a - b)[l.length >> 1];
  console.log("\n처음 들어선 지역: 들어설 때와 나올 때의 레벨 (가운데, 가장 낮은 때~높은 때), 분, 경험치");
  for (const [k, l] of at) console.log(`  ${k.padEnd(10)} ${l.length}판  ${mid(l.map((q) => q[0]))} (${Math.min(...l.map((q) => q[0]))}~${Math.max(...l.map((q) => q[0]))}) → ${mid(l.map((q) => q[1]))}  ${Math.round(mid(l.map((q) => q[2])))}분  ${mid(l.map((q) => q[3]))}`);
  console.log("\n임무: 끝 / 실패 / 열린 채 / 시작 안 함, 한 번도 적히지 않은 줄");
  for (const [id, q] of Object.entries(QUESTS)) {
    const n = (s: string | null) => all.filter((o) => stateOf(id, o.tale) === s).length, never = q.entries.filter((e) => !all.some((o) => o.tale.includes(`${id}.${e.id}`))).map((e) => e.id);
    console.log(`  ${id.padEnd(12)} ${n("done")} / ${n("fail")} / ${n("open")} / ${n(null)}   ${never.join(" ")}`);
  }
  const heard = new Set(all.flatMap((o) => o.log));
  console.log("\n한 번도 들리지 않은 대목");
  for (const [id, s] of Object.entries(SCENES)) {
    const miss = Object.keys(s.beats).filter((b) => !heard.has(`${id}/${b}`));
    if (miss.length) console.log(`  ${id}: ${miss.length === Object.keys(s.beats).length ? "전부" : miss.join(" ")}`);
  }
  const found = new Map<string, number>();
  for (const o of all) for (const f of [...o.found, ...(o.stuck ? [`막힘: ${o.stuck}`] : [])]) found.set(f, (found.get(f) ?? 0) + 1);
  console.log("\n찾은 것");
  for (const [f, n] of found) console.log(`  ${n}판 ${f}`);
}

const args = process.argv.slice(2);
if (process.argv[1]?.endsWith("campaign.ts")) {
  if (args[0] === "one") {
    const o = run(Number(args[1]), true);
    mkdirSync("records/campaign", { recursive: true });
    writeFileSync(`records/campaign/${o.seed}.txt`, o.text.join("\n"));
    writeFileSync(`records/campaign/${o.seed}.json`, JSON.stringify({ ...o, text: undefined }));
    console.log([
      `[${o.seed}] ${o.cls}, ${o.style}, ${Math.round(o.min)}분, 레벨 ${o.level}, 밤 ${o.nights}, 저장 ${Math.round(o.size / 1000)}천 자, 금화 ${o.gold}, 끝 ${o.end || "못 봄"}, 임무 끝 ${o.done} 열림 ${o.open.length}${o.stuck ? `, 막힘: ${o.stuck}` : ""}`,
      "   " + o.legs.map((l) => `${l.at}${l.n > 1 ? l.n : ""} ${levels(l.from)}→${levels(l.to)} ${Math.round(l.min)}분`).join(" · "),
      "   열린 임무: " + o.open.join(" "),
      "   사이: " + STAGES.map((n, i) => [n, o.bonds.people.filter((q) => q.stage[0] === i).map((q) => PEOPLE[q.who].name + (q.heart[0] ? `(${q.heart[0]})` : ""))] as const).filter(([, l]) => l.length).map(([n, l]) => `${n} ${l.join(" ")}`).join(" / "),
      "   떠난 사람: " + (o.flags.filter((f) => f.endsWith("_left")).join(" ") || "없음") + " · 밤: " + o.flags.filter((f) => /^night_(rift|tie|heart|vow|night)/.test(f)).map((f) => f.slice(6)).join(" "),
      ...o.found.map((f) => "   ! " + f),
    ].join("\n"));
  } else if (args[0] === "sum") {
    sum();
  } else {
    const jobs = Array.from({ length: Number(args[1] ?? 8) - Number(args[0] ?? 1) + 1 }, (_, i) => String(Number(args[0] ?? 1) + i));
    const next = (): void => { const j = jobs.shift(); if (j) spawn(process.execPath, [...process.execArgv, process.argv[1], "one", j], { stdio: "inherit" }).on("exit", next); };
    for (let i = 0; i < 4; i++) next();
  }
}
