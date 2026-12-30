// 가방 창을 실제로 열고 끌어 보는 시험: 키, 고정된 크기, 옮기기, 늘리기, 기억하기. 그림은 records/bag에 남긴다.
// 먼저 npx vite build를 돌려 둔다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const PORT = 4194, OUT = "records/bag";
mkdirSync(OUT, { recursive: true });
const srv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const bad = [];
const ok = (what, v, note = "") => (console.log(v ? "  ok " : "FAIL ", what, note), v || bad.push(what));
const near = (a, b) => ["x", "y", "width", "height"].every((k) => Math.abs(a[k] - b[k]) <= 1);
try {
  await new Promise((r) => setTimeout(r, 1500));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const start = async (p) => {
    p.on("pageerror", (e) => bad.push(e.message) && console.log("오류", e.message));
    await p.goto(`http://localhost:${PORT}/?shot=1`);
    await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
    await p.evaluate(async () => {
      const g = window.__game;
      await g.ready;
      g.set({ post: false, scale: 0.5 });
      g.play({});
      g.peace();
      g.step(3);
      const w = g.world, me = w.ents.get(g.session.playerId);
      (me.gold = 128), (me.potions = 3), (me.flasks = 2), (me.food = { apple: 2, bread: 3, ham: 1, meat: 2 });
      g.step(2);
    });
  };
  const desk = async () => {
    const p = await ctx.newPage();
    await start(p);
    const bag = p.locator(".bag"), box = () => bag.boundingBox(), step = () => p.evaluate(() => window.__game.step(2));
    const fill = (n) => p.evaluate((n) => {
      const g = window.__game, me = g.world.ents.get(g.session.playerId);
      me.bag = g.items.slice(0, n);
      g.step(2);
    }, n);
    const open = () => bag.evaluate((e) => e.classList.contains("on"));
    await p.keyboard.press("Tab");
    await step();
    ok("Tab으로 열린다", await open());
    await p.keyboard.press("Tab");
    ok("Tab으로 닫힌다", !(await open()));
    await p.keyboard.press("Tab");
    const first = await box();
    let same = true;
    for (const n of [0, 1, 6, 99]) {
      await fill(n);
      for (const t of ["가방", "기술", "인물", "가방"]) {
        await bag.locator(".tabs button", { hasText: t }).click();
        await step();
        same &&= near(await box(), first);
        if (n === 6 || (n === 0 && t === "가방")) await p.screenshot({ path: `${OUT}/${n}-${t}.png` });
      }
    }
    ok("담긴 것과 갈피가 바뀌어도 크기가 그대로다", same, JSON.stringify(first));
    // 무엇을 골라도 목록이 움직이지 않는다
    const list = bag.locator(".list"), rows = bag.locator(".row"), count = await rows.count();
    let still = true;
    await list.evaluate((e) => (e.scrollTop = 60));
    const top = await list.evaluate((e) => [e.scrollTop, e.getBoundingClientRect().height]);
    for (let i = 4; i < Math.min(count, 14); i++) {
      await rows.nth(i).evaluate((e) => e.click());
      await step();
      const now = await list.evaluate((e) => [e.scrollTop, e.getBoundingClientRect().height]);
      still &&= now[0] === top[0] && now[1] === top[1];
    }
    ok("무엇을 골라도 목록이 제자리다", still, `${count}개, ${top}`);
    await p.screenshot({ path: `${OUT}/full.png` });
    const drag = async (x, y, dx, dy) => {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
      await step();
      await p.mouse.move(x + dx, y + dy, { steps: 3 });
      await p.mouse.up();
      await step();
    };
    let r = await box();
    await drag(r.x + r.width / 2, r.y + 18, -150, 60);
    let q = await box();
    ok("머리를 끌면 옮겨진다", near(q, { ...r, x: r.x - 150, y: r.y + 60 }), JSON.stringify(q));
    r = q;
    await drag(r.x + r.width - 5, r.y + r.height - 5, 90, 40);
    q = await box();
    ok("모서리를 끌면 늘어난다", near(q, { ...r, width: r.width + 90, height: r.height + 40 }), JSON.stringify(q));
    await drag(q.x + q.width - 5, q.y + q.height - 5, -900, -600);
    q = await box();
    ok("가장 작은 크기에서 멈춘다", q.width === 660 && q.height === 400, JSON.stringify(q));
    await p.screenshot({ path: `${OUT}/small.png` });
    await drag(q.x, q.y + 200, -60, 0);
    ok("왼쪽 변을 끌어도 늘어난다", near(await box(), { ...q, x: q.x - 60, width: 720 }), JSON.stringify(await box()));
    q = await box();
    await p.close();
    const p2 = await ctx.newPage();
    await start(p2);
    await p2.keyboard.press("Tab");
    await p2.evaluate(() => window.__game.step(2));
    ok("다시 열어도 자리와 크기를 기억한다", near(await p2.locator(".bag").boundingBox(), q));
    await p2.setViewportSize({ width: 900, height: 500 });
    await p2.waitForTimeout(200);
    const s = await p2.locator(".bag").boundingBox();
    ok("화면이 작아지면 안으로 들어온다", s.x >= 0 && s.y >= 0 && s.x + s.width <= 900 && s.y + s.height <= 500, JSON.stringify(s));
    await p2.setViewportSize({ width: 1440, height: 900 });
    await p2.waitForTimeout(200);
    ok("화면이 돌아오면 제자리로 간다", near(await p2.locator(".bag").boundingBox(), q));
    await p2.locator(".bag .head").dblclick({ position: { x: 320, y: 10 } });
    ok("머리를 두 번 누르면 처음 자리로 돌아간다", near(await p2.locator(".bag").boundingBox(), first));
    await p2.keyboard.press("Escape");
    ok("Esc로 닫힌다", !(await p2.locator(".bag").evaluate((e) => e.classList.contains("on"))));
    await p2.close();
  };
  // 폰 (시험용 터치)
  const phone = async ([name, width, height]) => {
    const c = await b.newContext({ viewport: { width, height }, deviceScaleFactor: 1, hasTouch: true, isMobile: true }), t = await c.newPage();
    await start(t);
    await t.evaluate(() => (window.__game.bag.toggle(true), window.__game.step(2)));
    const k = await t.locator(".bag").boundingBox();
    ok(`${name}: 화면을 채운다`, k.width === width - 12 && k.height === height - 12, JSON.stringify(k));
    await t.screenshot({ path: `${OUT}/${name}.png` });
    await c.close();
  };
  await Promise.all([desk(), phone(["phone", 390, 780]), phone(["phone-wide", 780, 360])]);
  await b.close();
} finally {
  try {
    process.kill(-srv.pid);
  } catch {
    // 이미 끝났다
  }
}
console.log(bad.length ? `실패 ${bad.length}` : "모두 통과");
process.exit(bad.length ? 1 : 0);
