// 임무 창의 "사람들"과 사이의 알림, 둘만의 밤을 실제로 열어 보는 시험. 먼저 빌드한다.
//   npx vite build && node tools/bond-test.mjs        (사진은 records/bond)
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4197, URL_ = `http://localhost:${PORT}/?shot`, bad = [];
const ok = (what, v) => (console.log(v ? "  ○" : "  ×", what), v || bad.push(what));
mkdirSync("records/bond", { recursive: true });
const sv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 40 && !(await fetch(URL_).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 150));
  const p = await br.newPage({ viewport: { width: 1280, height: 720 } });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => bad.push(`오류: ${e.message}`));
  await p.goto(URL_);
  await p.waitForFunction(() => window.__game);
  const step = (n = 3) => p.evaluate((k) => void window.__game.step(k), n), shot = (n) => p.screenshot({ path: `records/bond/${n}.png` });
  const press = async (k) => (await p.keyboard.press(k), step());
  const on = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden"; }, sel);

  console.log("사람들");
  await p.evaluate(async () => {
    const g = window.__game;
    await g.ready;
    g.play();
    const f = g.world.party.flags;
    for (const t of g.map.tells) g.world.party.done.add(`~${t.id}/me`);
    g.world.fight.clearFoes();
    await g.whole();
    g.step(10);
    // 두 사람이 일행이 되어 좋은 일과 나쁜 일을 함께 겪는다
    const me = g.world.party.all().find((e) => !e.bot), q = [...g.world.ents.values()].filter((e) => e.who === "vistra" || e.who === "surina");
    for (const e of q) g.world.talks.join(me, e), f.add(`${e.who}_met`), f.add(`${e.who}_in`);
    g.step(200);
    for (const n of ["stole_offering", "mill_robbed"]) f.add(n);
    g.step(200);
  });
  const cards = await p.textContent(".cards");
  for (let i = 0; i < 30 && !/못마땅해한다|사이가 달라졌다/.test(await p.textContent(".cards")); i++) await p.waitForTimeout(100), await step(6);
  ok("동료가 어떻게 여기는지 알린다", /못마땅해한다|사이가 달라졌다/.test(cards + (await p.textContent(".cards"))));
  ok("일행 칸에 사이의 이름이 있다", /등 돌림|경계|보통|호감|각별/.test(await p.textContent(".party")));
  await shot("mind");
  await press("KeyJ");
  await p.locator(".book [data-f=\"tab-사람들\"]").click();
  await step();
  ok("만난 동료가 적혀 있다", (await p.textContent(".quests .names")).includes("비스트라"));
  await p.locator(".quests .names button", { hasText: "비스트라" }).click();
  await step();
  const soul = await p.textContent(".quests .page");
  ok("그렇게 여기는 까닭이 적혀 있다", soul.includes("헌금을 훔쳤다"));
  ok("숫자는 보이지 않는다", !/\d/.test(soul));
  await shot("people");
  await p.locator(".quests [data-f=\"soul-*\"]").click();
  await step();
  ok("떠도는 말을 따로 편다", (await p.textContent(".quests .page")).includes("떠도는 말"));
  await shot("rumor");
  await press("Escape");

  console.log("소문 앞에서");
  const town = (fn) => p.evaluate(async (fn) => {
    const g = window.__game;
    g.play();
    g.world.party.flags.add("vistra_met"), g.world.party.flags.add("vistra_in");
    g.go("phandalin", 30, 40);
    await g.whole();
    g.step(12);
    const w = g.world, me = w.party.all().find((e) => !e.bot), at = [...w.ents.values()].find((e) => e.who === "barsen");
    if (fn === "bad") w.party.flags.add("mill_robbed"), w.bonds.hand("mill_robbed", me), g.step(12);
    else w.bonds.happen("slay:mila", "", false, "phandalin", true);
    w.party.nights++, w.bonds.dawn();
    (me.x = at.x + 0.8), (me.z = at.z + 0.9);
    w.talks.open(me, "barsen", at);
    g.step(3);
    for (let i = 0; i < 6 && !w.talks.state(me).opts.length; i++) w.talks.say(me, -1), g.step(2);
    return [me.talk.scene, me.talk.beat, w.talks.state(me).opts.length];
  }, fn);
  const settle = async () => { await p.waitForTimeout(1500); await step(20); await p.waitForTimeout(700); await step(4); await p.waitForTimeout(2500); };
  const first = String(await town("bad"));
  ok("나쁜 말을 들은 사람은 그 이야기부터 한다", first.startsWith("word,said"));
  await settle();
  await shot("gossip");
  ok("고를 말이 보인다", /변명은 안 할게요/.test(await p.textContent(".talk")));
  ok("대답을 하고 나면 하려던 이야기로 이어진다", await p.evaluate(() => { const g = window.__game, w = g.world, me = w.party.all().find((e) => !e.bot); w.talks.say(me, 0); for (let i = 0; i < 6 && me.talk?.scene === "word"; i++) w.talks.say(me, -1), g.step(1); const s = me.talk?.scene; w.talks.close(me); g.step(2); return s === "barsen"; }));
  ok("누구 짓인지 모르는 일은 달리 묻는다", String(await town("hid")).startsWith("word,someone"));
  await settle();
  await shot("someone");
  await p.evaluate(() => { const g = window.__game, me = g.world.party.all().find((e) => !e.bot); g.world.talks.close(me); g.step(2); });

  console.log("둘만의 밤");
  const evening = (tame) => p.evaluate(async (tame) => {
    const g = window.__game;
    g.settings.set("tame", tame);
    g.play();
    const f = g.world.party.flags;
    for (const n of ["surina_met", "surina_camp", "surina_truth"]) f.add(n);
    g.go("camp", 18.3, 30.3);
    await g.whole();
    g.step(12);
    const w = g.world, me = w.party.all().find((e) => !e.bot);
    w.bonds.love("surina", me, 2);
    w.bonds.stage = () => 4;
    for (const n of ["riftsurina", "heartsurina", "vowsurina", "dream", "tally", "firewatch"]) w.party.flags.add(`night_${n}`);
    me.abed = true;
    for (let i = 0; i < 400 && !me.talk; i++) g.step(2);
    return me.talk && [me.talk.scene, me.talk.beat];
  }, tame);
  const read = async (tag) => {
    const seen = [];
    for (let i = 0; i < 60; i++) {
      const t = await p.evaluate(() => { const g = window.__game, e = g.world.party.all().find((q) => !q.bot), s = e.talk && g.world.talks.state(e); return s && { text: s.line?.text ?? "", opts: s.opts.length }; });
      if (!t) break;
      seen.push(t.text);
      if (i === 2) { await p.waitForTimeout(700); await step(2); await shot(tag); }
      await p.evaluate((n) => { window.__game.act({ kind: "say", n }); window.__game.step(2); }, t.opts ? 0 : -1);
    }
    return seen;
  };
  const night = await evening(false);
  ok("세 번째 밤이 온다", night?.[0] === "nightsurina");
  const long = await read("night");
  ok("밤이 지나고 이야기가 끝난다", long.length > 5);
  const calm = await evening(true);
  ok("넘기기를 켜면 짧은 말로 온다", calm?.[0] === "nightsurina");
  const brief = await read("night-brief");
  ok("넘긴 밤은 더 짧다", brief.length > 0 && brief.length < long.length);
  console.log(`    그대로 ${long.length}줄, 넘기면 ${brief.length}줄`);
  await p.evaluate(async () => { const g = window.__game; g.settings.set("tame", false); g.play(); await g.whole(); g.step(5); });
  await p.waitForTimeout(1500);
  ok("설정에 단추가 있다", await p.evaluate(() => (window.__game.menu.toggle(true), [...document.querySelectorAll(".menu button")].find((b) => b.textContent.includes("놀이"))?.click(), window.__game.step(1), document.querySelector(".menu").textContent.includes("밤 장면 넘기기"))));
  await shot("menu");
} catch (e) {
  bad.push(String(e));
} finally {
  await br.close();
  try {
    process.kill(-sv.pid);
  } catch {
    // 이미 끝났다
  }
}
console.log(bad.length ? `실패 ${bad.length}: ${bad.join(" / ")}` : "모두 통과");
process.exit(bad.length ? 1 : 0);
