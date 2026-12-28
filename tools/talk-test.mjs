// 대화 창을 진짜 마우스와 키보드로 해 본다: 휠 선택, 판정과 동료의 한마디, 지난 대화, 말소리, 이어하기, 눈뜨는 장면.
//   npx vite build && node tools/talk-test.mjs [폴더]      그림은 records/talk/에 남는다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4196, OUT = process.argv[2] ?? "records/talk", U = `http://localhost:${PORT}/?shot`;
mkdirSync(OUT, { recursive: true });
const srv = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => srv.kill());
for (let i = 0; i < 100; i++) { if (await fetch(U).then((r) => r.ok, () => false)) break; await new Promise((r) => setTimeout(r, 100)); }
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"] });
let bad = 0;
const ok = (what, yes, more = "") => (yes || bad++, console.log(yes ? "  맞음" : "✗ 틀림", what, more));
const open = async () => {
  const c = await br.newContext({ viewport: { width: 1366, height: 700 } }), p = await c.newPage();
  p.on("pageerror", (e) => ok("오류 없음", false, String(e)));
  p.on("console", (m) => m.type() === "error" && ok("오류 없음", false, m.text()));
  // 말소리는 첫째 울림(Q 5)을 음절마다 하나씩 만든다. 몇 번 만들었는지 센다
  await p.addInitScript(() => { window.__made = []; const f = BaseAudioContext.prototype.createBiquadFilter; BaseAudioContext.prototype.createBiquadFilter = function () { const q = f.call(this); window.__made.push(q); return q; }; });
  await p.goto(U);
  await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await p.evaluate(() => window.__game.ready);
  return p;
};
const tick = (p, n) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__game.tick(); }, n);
const shot = async (p, f) => { await p.evaluate(() => window.__game.step(1)); await p.screenshot({ path: `${OUT}/${f}.png` }); };
const st = (p) => p.evaluate(() => { const g = window.__game, t = g.talk; return { on: t.pick, n: t.state?.opts.length ?? 0, roll: t.state?.roll ?? null, beat: t.state?.beat, aside: t.aside?.text ?? null, left: t.cast.left?.e.who ?? t.cast.left?.e.kind, right: t.cast.right?.e.who ?? null, past: g.past.open, tone: window.__made.filter((q) => q.type === "bandpass" && q.Q.value === 5).length, log: g.world.party.log.length }; });
/** 비스트라를 데리고 니브와 이야기를 연다. */
const begin = (p) => p.evaluate(() => {
  const g = window.__game;
  g.play({ cls: "rogue", back: "urchin", role: "passenger" });
  const w = g.world, me = w.ents.get(g.session.playerId), who = (n) => [...w.ents.values()].find((e) => e.who === n);
  w.fight.clearFoes(); g.act("leave"); g.step(5);
  const nib = who("nib"), v = who("vistra");
  w.teleport(me.id, nib.x - 1.2, nib.z + 0.4);
  v.hp = v.maxHp; w.talks.join(me, v);
  w.teleport(v.id, nib.x - 1.6, nib.z + 1.6);
  w.talks.open(me, "nib", nib); g.step(3);
});
const toOpts = async (p) => { for (let i = 0; i < 12 && !(await st(p)).n; i++) { await p.keyboard.press("f"); await tick(p, 3); await p.keyboard.press("f"); await tick(p, 3); } await p.keyboard.press("f"); await tick(p, 6); };

await Promise.all([
  (async () => {
    const p = await open();
    await begin(p); await toOpts(p);
    let s = await st(p);
    ok("처음에는 아무것도 짚지 않는다", s.on === -1 && s.n > 4, JSON.stringify([s.on, s.n]));
    await p.keyboard.press("f"); await tick(p, 3);
    ok("짚지 않고 F를 눌러도 골라지지 않는다", (await st(p)).beat === s.beat);
    await p.mouse.move(400, 200);
    const seen = [];
    for (const d of [100, 100, 100, -100]) { await p.mouse.wheel(0, d); await p.waitForTimeout(60); seen.push((await st(p)).on); }
    ok("휠로 옮겨 짚는다", seen.join() === "0,1,2,1", seen.join());
    await shot(p, "wheel");
    await p.keyboard.press("f"); await tick(p, 4);
    s = await st(p);
    ok("F로 정하면 판정이 구른다", !!s.roll, JSON.stringify(s.roll));
    ok("비스트라가 지켜본다", s.roll?.react?.by === "vistra" && !s.aside);
    await shot(p, "roll");
    await tick(p, 60); s = await st(p);
    ok("주사위가 멈추면 동료가 왼쪽에 서서 한마디 한다", !!s.aside && s.left === "vistra", s.aside);
    await p.evaluate(() => window.__game.step(20)); await shot(p, "quip");
    await p.keyboard.press("f"); await tick(p, 80); await p.waitForTimeout(50); s = await st(p);
    ok("한마디가 끝나면 주인공이 돌아온다", !s.aside && s.left === "player", s.left);
    await p.keyboard.press("l"); await tick(p, 2);
    s = await st(p); ok("L로 지난 대화가 열린다", s.past, `${s.log}줄`);
    await p.waitForTimeout(100); await shot(p, "log");
    await p.keyboard.press("Escape"); await tick(p, 2);
    s = await st(p); ok("Esc는 지난 대화만 닫는다", !s.past && !!s.beat);
    await p.keyboard.press("Escape"); await tick(p, 10);
    ok("다시 Esc를 누르면 자리를 뜬다", !(await st(p)).beat);
    await p.keyboard.press("l"); await tick(p, 2); ok("대화 밖에서도 L로 열린다", (await st(p)).past);
    await p.keyboard.press("l"); await tick(p, 2); ok("L로 닫힌다", !(await st(p)).past);
  })(),
  (async () => {
    const p = await open();
    await begin(p); await p.mouse.click(300, 200); await p.waitForTimeout(100); await tick(p, 2);
    const run = async () => { const a = (await st(p)).tone; for (let i = 0; i < 24; i++) { await tick(p, 1); await p.waitForTimeout(28); } return (await st(p)).tone - a; };
    // 지문이 나오는 동안에는 조용하고, 말이 나오는 동안에는 소리가 난다
    const line = () => p.evaluate(() => window.__game.talk.state?.line?.by);
    let quiet = null, loud = null;
    for (let i = 0; i < 14 && (quiet === null || loud === null); i++) {
      const by = await line(); if (!by) break;
      if (by === "n" ? quiet === null : loud === null) { const n = await run(); by === "n" ? (quiet = n) : (loud = n); }
      await p.evaluate(() => { const t = window.__game.talk; if (t.state?.opts.length && t.shown >= t.full.length) t.choose(t.state.opts.length > 1 ? 4 : 0); else t.next(); }); await tick(p, 2);
    }
    ok("지문은 조용하고 말에는 소리가 난다", quiet === 0 && loud >= 4, JSON.stringify([quiet, loud]));
    await p.evaluate(() => { const g = window.__game; g.act("leave"); g.menu.toggle(true); g.step(2); });
    for (const t of ["화면", "소리"]) { await p.getByText(t, { exact: true }).first().click(); await shot(p, t === "화면" ? "set-view" : "set-sound"); }
    await p.getByText("화면", { exact: true }).first().click(); await p.getByText("바로", { exact: true }).click(); await p.evaluate(() => window.__game.menu.toggle(false));
    await begin(p);
    ok("글자 속도 '바로'면 한꺼번에 나온다", await p.evaluate(() => window.__game.talk.shown === window.__game.talk.full.length && window.__game.talk.full.length > 5));
  })(),
  (async () => {
    const p = await open();
    await p.evaluate(() => { const g = window.__game; g.play({ cls: "wizard", race: "elf", sex: "f", back: "folk", role: "guard" }); g.act("wake"); g.step(40); });
    await p.waitForTimeout(200); await p.evaluate(() => window.__game.step(20));
    const s = await st(p); ok("눈뜨는 장면에는 주인공만 선다", s.left === "player" && s.right === null, JSON.stringify([s.left, s.right, s.beat]));
    await shot(p, "wake");
  })(),
]);
console.log(bad ? `${bad}개 틀림` : "모두 맞는다");
await br.close();
process.exit(bad ? 1 : 0);
