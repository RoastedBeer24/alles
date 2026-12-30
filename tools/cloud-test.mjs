// 로그인, 초대, 서버 저장, 다른 PC끼리 잇기를 흉내 서버에서 처음부터 끝까지 해 본다.
//   npx vite build --mode emu && tools/emu.sh node tools/cloud-test.mjs            바로 잇기 (WebRTC)
//   npx vite build --mode emu && tools/emu.sh node tools/cloud-test.mjs --relay    WebRTC가 막힌 곳: 서버를 거친다
// 브라우저의 방(context)을 따로 열어 서로 다른 PC처럼 저장소를 나눈다. 그림은 records/cloud/에 남는다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const RELAY = process.argv.includes("--relay"), PORT = RELAY ? 4196 : 4195, U = `http://localhost:${PORT}/?shot`, S = RELAY ? "records/cloud-relay/" : "records/cloud/";
mkdirSync(S, { recursive: true });
const srv = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--mode", "emu", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => srv.kill());
for (let i = 0; i < 100 && !(await fetch(U).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
await fetch("http://127.0.0.1:9000/.json?ns=demo-alles-default-rtdb", { method: "DELETE", headers: { Authorization: "Bearer owner" } });
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] }), errs = [];
let bad = 0;
const check = (what, ok, more = "") => (console.log(ok ? "된다" : "안 된다", "|", what, more), ok || bad++);

const pc = async (name) => {
  const c = await br.newContext({ viewport: { width: 1100, height: 680 } });
  if (RELAY) await c.addInitScript(() => delete window.RTCPeerConnection);
  else await c.addInitScript(() => { const P = window.RTCPeerConnection; window.__pcs = []; window.RTCPeerConnection = class extends P { constructor(o) { super(o); window.__pcs.push(this); } }; });
  const p = await c.newPage();
  p.on("pageerror", (e) => errs.push(`${name}: ${e}`));
  p.on("console", (m) => (m.type() === "error" || (!RELAY && m.text().includes("못했다"))) && errs.push(`${name}: ${m.text()}`));
  await p.goto(U);
  await p.waitForFunction(() => window.__game && window.__login, null, { timeout: 60000 });
  await p.evaluate(() => window.__game.ready.then(() => window.__game.front()));
  return p;
};
const run = (n, ...ps) => Promise.all(ps.map((p) => p.evaluate(async (n) => { for (let i = 0; i < n; i++) { window.__game.tick(); await new Promise((r) => setTimeout(r, 33)); } }, n)));
const shot = async (p, f) => { await p.evaluate(() => { for (let i = 0; i < 25; i++) window.__game.tick(); window.__game.step(1); }); await p.screenshot({ path: `${S}${f}.png` }); };
const text = (p) => p.locator(".title-screen").innerText();
const see = (p, t, ms = 9000) => p.waitForFunction((t) => document.querySelector(".title-screen").innerText.includes(t), t, { timeout: ms }).then(() => true, () => false);
const tap = (p, t) => p.getByRole("button", { name: t }).first().click({ timeout: 8000 });
const login = (p, m) => p.evaluate((m) => window.__login(m).then(() => {}), m);
const hero = (p, name, cls) => p.evaluate(([name, cls]) => { const r = window.__game.title.roster; r.add({ ...window.__game.world.party.all()[0].hero, name, cls }); window.__game.title.refresh(); }, [name, cls]);
const crew = (p) => p.evaluate(() => { const g = window.__game, me = g.session.playerId; return [...g.view.shown()].filter((q) => q.e.kind === "player" && !q.e.npc).map((q) => `${q.e.hero.name}${q.e.id === me ? "*" : ""}${q.e.level}`).sort().join(" "); });

const [a, b] = await Promise.all([pc("주인"), pc("친구")]);
check("로그인하기 전에는 놀 수 없다", (await see(a, "구글로 로그인")) && (await text(a)).includes("구글로 로그인") && !(await text(a)).includes("캐릭터 만들기"));
await shot(a, "1-gate");
await login(a, "host.one@gmail.com");
check("처음 들어온 사람이 주인이 된다", await see(a, "친구 초대"));
await login(b, "b.friend@gmail.com");
check("초대받지 않으면 막힌다", await see(b, "초대받지 않은 계정"));
await shot(b, "2-stranger");
await tap(a, "친구 초대");
await a.locator("input.mail").fill("b.friend@gmail.com");
await tap(a, "초대하기");
check("초대한 사람이 명단에 나온다", await see(a, "b.friend@gmail.com"));
await shot(a, "3-club");
await tap(a, "돌아가기");
await tap(b, "다른 계정으로");
await see(b, "구글로 로그인");
await login(b, "b.friend@gmail.com");
check("초대받으면 들어온다", await see(b, "새 캐릭터"));
await Promise.all([hero(a, "아렌", "fighter"), hero(b, "미라", "wizard")]);
await shot(a, "4-menu");

// 방을 열고 들어간다
await tap(a, "모험을 떠난다");
await a.waitForFunction(() => !window.__game.title.open);
await run(3, a);
await a.evaluate(() => window.__game.act("leave"));
await run(5, a);
await a.evaluate(() => { const g = window.__game, w = g.world; w.fight.gain(w.ents.get(g.session.playerId), 400); g.menu.toggle(true); });
await tap(a, "함께");
await tap(a, "방 열기");
await a.waitForFunction(() => window.__game.host?.ways.includes("인터넷"));
await a.waitForTimeout(1600);
await shot(a, "5-room");
const code = await a.evaluate(() => (window.__game.menu.toggle(false), window.__game.host.code));
await tap(b, "친구의 판에 들어가기");
await b.locator(".door input").fill(code);
await tap(b, "들어가기");
const t0 = Date.now();
for (let i = 0; i < 40 && (await b.evaluate(() => window.__game.title.open)); i++) await run(8, a, b);
check("다른 PC에서 들어온다", (await crew(b)) === "미라*2 아렌2", `${await crew(b)}, ${((Date.now() - t0) / 1000).toFixed(1)}초`);
if (await b.evaluate(() => window.__game.title.open)) {
  console.log("방의 상태", JSON.stringify(await (await fetch("http://127.0.0.1:9000/rooms.json?ns=demo-alles-default-rtdb", { headers: { Authorization: "Bearer owner" } })).json()).slice(0, 900), await a.evaluate(() => [window.__game.host?.ways, window.__game.host?.guests.length, window.__game.world.party.all().length, window.__game.session.paused]));
  console.log("통로", await b.evaluate((code) => { const o = window.__game.title.cloud.openers[0]; return Promise.race([o(code, "guest", () => {}).then((w) => (w ? w.name + w.rate : "없음"), (e) => String(e)), new Promise((r) => setTimeout(() => r("아직"), 12000))]); }, code));
  console.log("들어가지 못했다:", await b.locator(".news").innerText(), errs);
  process.exit(1);
}
const way = await b.evaluate(() => window.__game.session.way);
check(RELAY ? "서버를 거쳐 이어진다" : "바로 이어진다", way === (RELAY ? "서버를 거쳐" : "인터넷"), way);
const lag = await Promise.all([run(150, a), b.evaluate(async () => {
  const g = window.__game, x = () => g.view.shown().find((q) => q.e.id === g.session.playerId), out = [];
  for (let k = 0; k < 4; k++) {
    g.act("jump");
    const t = performance.now(), y = x().e.y;
    while (x().e.y < y + 0.03 && performance.now() - t < 1500) { g.tick(); await new Promise((r) => setTimeout(r, 16)); }
    out.push(Math.round(performance.now() - t));
    for (let i = 0; i < 40; i++) { g.tick(); await new Promise((r) => setTimeout(r, 33)); }
  }
  return out;
})]).then((r) => r[1]);
console.log("누르고 보이기까지 (밀리초)", lag);
await shot(b, "6-guest");
if (!RELAY) {
  await b.evaluate(() => window.__pcs.forEach((c) => c.close()));
  await b.evaluate(() => window.__game.input({ mx: 1, mz: 0, run: false }));
  const at = () => a.evaluate(() => window.__game.world.party.all().find((e) => e.seat)?.x ?? NaN), x = await at();
  await run(45, a, b);
  await b.evaluate(() => window.__game.input(null));
  check("하던 도중에 바로 잇기가 끊겨도 서버를 거쳐 이어진다", (await at()) > x + 1 && (await b.evaluate(() => window.__game.session.way)) === "서버를 거쳐", `${((await at()) - x).toFixed(1)}칸`);
}

// 주인이 나가면 친구가 이어받는다
await a.evaluate(() => window.__game.front());
for (let i = 0; i < 60 && !(await b.evaluate(() => window.__game.title.open)); i++) await run(8, b);
check("주인이 나가면 친구에게 알린다", (await text(b)).includes("방이 닫혔다") || (await text(b)).includes("끊겼다"));
await b.evaluate(() => window.__game.title.back());
await b.waitForFunction(() => window.__game.title.cloud.shared.length === 1, null, { timeout: 9000 }).catch(() => {});
await b.evaluate(() => window.__game.title.cloud.sync());
await tap(b, "캐릭터 고르기");
check("함께하던 판이 친구에게도 보인다", await see(b, "아렌과 함께하던 판"));
await shot(b, "7-shared");
await tap(b, "아렌과 함께하던 판");
await b.waitForFunction(() => !window.__game.title.open);
await run(5, b);
check("친구가 제 캐릭터로 이어서 연다", (await crew(b)) === "미라*2", await crew(b));
await a.evaluate(() => window.__game.title.refresh());
await tap(a, "이어하기");
check("남이 하는 동안에는 겹쳐 열 수 없다", await see(a, "미라의 차례"));
await shot(a, "8-taken");
await a.evaluate(() => window.__game.title.back());
await b.evaluate(() => window.__game.menu.toggle(true));
await tap(b, "함께");
await tap(b, "방 열기");
await b.waitForFunction(() => window.__game.host?.ways.includes("인터넷"));
await b.evaluate(() => window.__game.menu.toggle(false));
check("친구가 방을 열면 메인 화면에 뜬다", await see(a, "미라의 판에 들어가기"));
await shot(a, "9-live");
await tap(a, "미라의 판에 들어가기");
for (let i = 0; i < 40 && (await a.evaluate(() => window.__game.title.open)); i++) await run(8, a, b);
check("처음 연 사람이 손님으로 들어온다", (await crew(a)) === "미라2 아렌*2", await crew(a));
await a.evaluate(() => window.__game.front());
await run(20, b);
await b.evaluate(() => window.__game.front());
await b.waitForTimeout(800);

// 다른 PC에서 같은 계정으로
const a2 = await pc("주인의 다른 PC");
await login(a2, "host.one@gmail.com");
check("다른 PC에서도 캐릭터와 진행이 따라온다", (await see(a2, "이어하기")) && (await text(a2)).includes("아렌"));
await tap(a2, "이어하기");
await a2.waitForFunction(() => !window.__game.title.open);
await run(4, a2);
check("친구가 한 데까지 이어진다", (await crew(a2)) === "아렌*2", await crew(a2));
await a2.evaluate(() => window.__game.front());
await a2.waitForTimeout(500);

// 밀려난 진행을 되살리고, 함께하던 판에서 스스로 빠진다
await b.evaluate(() => { window.__game.title.back(); return window.__game.title.cloud.sync(); });
await b.evaluate(() => { const id = window.__game.title.cloud.shared[0].id, raw = JSON.parse(localStorage.getItem("alles.save.1." + id)); raw.tick += 30 * 60 * 25; localStorage.setItem("alles.spare.1." + id, JSON.stringify(raw)); });
await tap(b, "캐릭터 고르기");
check("밀려난 진행이 보인다", await see(b, "밀려난 진행"));
await shot(b, "10-spare");
await tap(b, "밀려난 진행");
await shot(b, "11-spare-sure");
await tap(b, "되살리기");
check("되살리면 그 진행이 되고, 앞의 것이 그 자리에 남는다", await b.evaluate(() => { const id = window.__game.title.cloud.shared[0].id, t = (k) => JSON.parse(localStorage.getItem(k + id)).tick; return t("alles.save.1.") - t("alles.spare.1.") === 45000; }));
await tap(b, "이 판에서 빠지기");
await shot(b, "12-leave");
await tap(b, "정말 빠진다");
await b.waitForFunction(() => !window.__game.title.cloud.shared.length, null, { timeout: 9000 }).catch(() => {});
check("빠지면 그 판이 목록에서 사라진다", !(await text(b)).includes("함께하던 판"), await b.evaluate(() => window.__game.title.news));
await b.evaluate(() => window.__game.title.cloud.sync());
check("다시 맞춰도 돌아오지 않는다", await b.evaluate(() => !window.__game.title.cloud.shared.length && !Object.keys(localStorage).some((k) => k.startsWith("alles.save.1.") && k.length > 13 && !window.__game.title.roster.list.some((s) => k.endsWith(s.id)))));
await a2.evaluate(() => { const r = window.__game.title.roster; r.drop(r.list[0]); });
await a2.waitForTimeout(500);
await a.evaluate(() => window.__game.title.cloud.sync());
check("지운 캐릭터는 다른 PC에서도 사라진다", !(await a.evaluate(() => window.__game.title.roster.list.some((s) => s.hero.name === "아렌"))));
console.log("오류", errs);
console.log(bad ? `${bad}가지가 안 된다` : "모두 된다");
await br.close();
process.exit(bad || errs.length ? 1 : 0);
