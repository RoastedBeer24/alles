// 창 넷으로 3~4인 플레이를 해 본다: 셋이 차례로 들어가기, 동료가 자리를 내주기, 다섯째는 막히기, 함께 싸우기, 맵 옮기기, 한 사람이 떠나기.
//   npx vite build && node tools/crew.mjs
// 그림은 records/crew/에 남는다. 둘이서 하는 자세한 시험은 duo.mjs.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4193, U = `http://localhost:${PORT}/?shot`, S = "records/crew/";
mkdirSync(S, { recursive: true });
const srv = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => srv.kill());
for (let i = 0; i < 100 && !(await fetch(U).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), errs = [];
let bad = 0;
const check = (what, ok, more = "") => (console.log(`${Math.round((Date.now() - from) / 1000)}초`, ok ? "된다" : "안 된다", "|", what, more), ok || bad++);
const abil = { str: 14, dex: 14, con: 14, int: 12, wis: 12, cha: 10 };
const who = (name, cls, race, sex, id) => ({ name, race, cls, sex, back: "folk", role: "guard", abil, id });
const heroes = [who("아렌", "fighter", "human", "m", "aaaa1"), who("미라", "wizard", "elf", "f", "bbbb2"), who("도윤", "cleric", "dwarf", "m", "cccc3"), who("세나", "rogue", "halfling", "f", "dddd4"), who("하람", "bard", "human", "m", "eeee5")];
const c = await br.newContext({ viewport: { width: 800, height: 500 } });
await c.addInitScript((l) => localStorage.getItem("alles.heroes.1") || localStorage.setItem("alles.heroes.1", JSON.stringify(l)), heroes);
// 여러 창이 같은 큰 파일을 한꺼번에 읽으면 브라우저의 캐시가 엉킨다. 캐시를 거치지 않게 건넨다
await c.route("**/*", async (r) => r.fulfill({ response: await r.fetch() }));
const open = async (n) => {
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(`${n}: ${e}`));
  p.on("console", (m) => m.type() === "error" && errs.push(`${n}: ${m.text()}`));
  await p.goto(U);
  await p.waitForFunction(() => window.__game, null, { timeout: 25000, polling: 200 }).catch((x) => { console.log(n, errs, x.message); process.exit(1); });
  await p.evaluate(() => window.__game.ready.then(() => window.__game.front()));
  return p;
};
// 소프트웨어로 그리므로 창 넷을 한꺼번에 띄우면 서로 굶는다. 둘씩 띄운다
const all = [];
for (const two of [heroes.slice(0, 2), heroes.slice(2, 4)]) all.push(...(await Promise.all(two.map((h) => open(h.name)))));
const [a, b, d, e] = all, from = Date.now();
const run = (n, ...ps) => Promise.all((ps.length ? ps : all).map((p) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.__game.tick(); await new Promise((r) => setTimeout(r, 4)); } }, n)));
const shot = async (p, f) => { await p.evaluate(() => window.__game.step(1)); await p.screenshot({ path: `${S}${f}.png` }); };
const tap = (p, t) => p.getByText(t, { exact: true }).first().click({ timeout: 8000 });
const names = (p) => p.evaluate(() => [...window.__game.view.shown()].filter((q) => q.e.kind === "player" && !q.e.npc).map((q) => q.e.hero.name).sort().join(" "));
await a.locator("button.main").click();
await run(5, a);
for (let i = 0; i < 5 && (await a.evaluate(() => document.body.classList.contains("talking"))); i++) await a.keyboard.press("Escape"), await run(4, a);
// 둘을 동료로 데리고 있다
await a.evaluate(() => { const w = window.__game.world, me = w.ents.get(window.__game.session.playerId); for (const n of ["surina", "vistra"]) { const q = w.summon(n, me); w.talks.join(me, q); } });
await run(5, a);
await a.evaluate(() => window.__game.menu.toggle(true));
await tap(a, "함께");
await shot(a, "1-solo");
await tap(a, "방 열기");
await a.waitForTimeout(150);
const code = await a.evaluate(() => window.__game.host.code);
const enter = async (p, name) => { await tap(p, "친구의 판에 들어가기"); await run(2, p); await p.locator(".door input").fill(code); await p.locator(".bring button", { hasText: name }).click(); await tap(p, "들어가기"); };
await enter(b, "미라");
await run(30);
check("한 사람이 들어오면 넷이 된다", (await names(a)).split(" ").length === 4, await names(a));
await enter(d, "도윤");
await run(40);
check("두 사람이면 동료 하나가 비킨다", (await names(a)) === "도윤 미라 수리나 아렌", await names(a));
await shot(a, "2-aside");
await enter(e, "세나");
await run(50);
check("세 사람이면 넷 모두 사람이다", (await names(a)) === "도윤 미라 세나 아렌", await names(a));
check("모두가 같은 일행을 본다", new Set(await Promise.all(all.map(names))).size === 1);
await shot(a, "3-host-menu");
await a.evaluate(() => window.__game.menu.toggle(false));
await run(60);
await Promise.all(all.map((p, i) => shot(p, `4-${i}`)));
const f = await open("하람");
all.push(f);
await enter(f, "하람");
await run(60);
check("다섯째는 들어오지 못한다", (await f.locator(".news").innerText()).includes("찼다"), await f.locator(".news").innerText());
await f.close();
all.pop();
// 함께 싸운다
await a.evaluate(() => { const g = window.__game, w = g.world, me = w.ents.get(g.session.playerId), q = [...w.ents.values()].filter((e) => e.mind).sort((p, q) => Math.hypot(p.x - me.x, p.z - me.z) - Math.hypot(q.x - me.x, q.z - me.z))[0]; w.party.all().forEach((e, i) => w.settleAt(e, q.x + [-2, 1.8, -1, 1][i], q.z + [1.5, 2, 2.6, 2.8][i])); w.fight.engage(q.mind.group, me, false); });
const aim = (p) => p.evaluate(() => { const g = window.__game, l = [...g.view.shown()], me = l.find((q) => q.e.id === g.session.playerId), f = l.filter((q) => q.e.foe && q.e.hp > 0).sort((x, y) => Math.hypot(x.x - me.x, x.z - me.z) - Math.hypot(y.x - me.x, y.z - me.z))[0]; if (!f) return g.input(null); const dx = f.x - me.x, dz = f.z - me.z, d = Math.hypot(dx, dz); g.input({ mx: d > 1.1 ? dx / d : 0, mz: d > 1.1 ? dz / d : 0, run: false, attack: true, ax: f.x, az: f.z }); });
for (let i = 0; i < 12; i++) { await Promise.all(all.map(aim)); await run(8); if (i === 2) await Promise.all(all.map((p, i) => shot(p, `5-${i}`))); }
await Promise.all(all.map((p) => p.evaluate(() => window.__game.input(null))));
check("싸움 뒤에도 모두 이어져 있다", new Set(await Promise.all(all.map(names))).size === 1 && (await a.evaluate(() => window.__game.host.guests.length)) === 3);
// 적을 치우고 다른 맵으로 함께 떠난다
await a.evaluate(() => { const w = window.__game.world; for (const g of w.fight.groups) for (const e of g.foes) e.hp > 0 && ((e.hp = 0), w.fight.fell(e)); for (const e of w.party.all()) e.hp = e.maxHp; });
await run(120);
await a.evaluate(() => { const g = window.__game, w = g.world, me = w.ents.get(g.session.playerId); for (const e of w.party.all()) e !== me && w.standBy(e, me); w.map.gates = [{ x: me.x, z: me.z, r: 2, to: "wilds", at: { x: 52, z: 176.5, yaw: 0 }, label: "떠나기" }]; w.act(me.id, { kind: "interact" }); });
for (let i = 0; i < 40; i++) { await run(10); if ((await Promise.all(all.map((p) => p.evaluate(() => window.__game.map.id === "wilds" && !document.getElementById("veil").className)))).every(Boolean)) break; }
await run(20);
check("넷이 함께 맵을 옮긴다", new Set(await Promise.all(all.map(names))).size === 1 && (await names(e)) === "도윤 미라 세나 아렌", await names(e));
await Promise.all(all.map((p, i) => shot(p, `6-${i}`)));
// 한 사람이 떠나면 동료가 돌아온다
await e.close();
all.pop();
await run(420);
await shot(b, "7-left");
await run(640);
const end = await names(a);
check("자리가 나면 동료가 돌아온다", end.split(" ").length === 4 && end.includes("도윤") && !end.includes("세나"), end);
await shot(a, "8-back");
check("오류가 없다", !errs.length, errs.join(" / "));
await br.close();
process.exit(bad ? 1 : 0);
