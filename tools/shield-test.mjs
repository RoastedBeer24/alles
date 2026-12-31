// 브라우저가 끼어들지 않는지 실제로 눌러 보는 시험: 단축키, 확대, 오른쪽 메뉴, 옆 단추, 글 쓰는 칸, 전체 화면. 그림은 records/shield에 남긴다.
// 먼저 npx vite build를 돌려 둔다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");

const PORT = 4197, OUT = "records/shield";
mkdirSync(OUT, { recursive: true });
const srv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const bad = [];
const ok = (what, v, note = "") => (console.log(v ? "  ok " : "FAIL ", what, note), v || bad.push(what));
try {
  await new Promise((r) => setTimeout(r, 1500));
  const b = await chromium.launch(), ctx = await b.newContext({ viewport: { width: 960, height: 600 }, deviceScaleFactor: 1 }), p = await ctx.newPage();
  p.on("pageerror", (e) => bad.push(e.message) && console.log("오류", e.message));
  // 그림이 아니라 입력을 보는 시험이다. 화면을 가볍게 하고 드문드문 그린다
  await p.addInitScript(() => {
    localStorage.getItem("alles.settings.1") || localStorage.setItem("alles.settings.1", JSON.stringify({ opt: { post: false, scale: 0.5, guide: false } }));
    window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 500);
  });
  await p.goto(`http://localhost:${PORT}/`);
  await p.locator(".front nav button").first().waitFor({ timeout: 60000 });
  // 버블의 맨 끝에서, 막혔는지를 적는다
  await p.evaluate(() => {
    window.__seen = {};
    for (const k of ["keydown", "keyup", "contextmenu", "mousedown", "mouseup", "wheel", "dragstart"]) window.addEventListener(k, (e) => (window.__seen[`${k}:${e.code ?? e.button ?? ""}`] = e.defaultPrevented));
  });
  const seen = (k) => p.evaluate((k) => window.__seen[k], k), full = () => p.evaluate(() => !!document.fullscreenElement);
  await p.screenshot({ path: `${OUT}/title.png` });
  await p.locator(".front nav button", { hasText: "새 캐릭터 만들기" }).click();
  const name = p.locator("input.name");
  await name.fill("가나다");
  await name.press("Control+a");
  ok("이름 칸에서는 모두 고르기가 된다", (await seen("keydown:KeyA")) === false);
  await name.press("Control+s");
  ok("이름 칸에서도 저장 창은 막는다", (await seen("keydown:KeyS")) === true);
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  await p.locator(".front nav button", { hasText: "준비된 캐릭터로" }).click();
  await p.waitForFunction(() => !document.body.classList.contains("titled"));
  await p.waitForTimeout(1500);
  for (const [k, c] of [["Control+s", "KeyS"], ["Control+f", "KeyF"], ["Control+d", "KeyD"], ["Control+p", "KeyP"], ["F1", "F1"], ["F3", "F3"], ["Alt+d", "KeyD"], ["Alt+ArrowLeft", "ArrowLeft"]]) {
    await p.evaluate(() => (window.__seen = {}));
    await p.keyboard.press(k);
    ok(`${k}를 막는다`, (await seen(`keydown:${c}`)) === true);
  }
  await p.keyboard.press("Alt");
  ok("Alt가 크롬의 메뉴로 가지 않는다", (await seen("keydown:AltLeft")) === true && (await seen("keyup:AltLeft")) === true);
  await p.mouse.move(480, 260);
  for (const [button, n] of [["middle", 1], ["right", 2]]) {
    await p.mouse.click(480, 260, { button });
    ok(`${button} 단추`, (await seen(n === 2 ? "contextmenu:2" : "mousedown:1")) === true);
  }
  await p.evaluate(() => document.querySelector("#hud").dispatchEvent(new MouseEvent("mouseup", { button: 3, bubbles: true, cancelable: true })));
  ok("옆 단추로 뒤로 가지 않는다", (await seen("mouseup:3")) === true);
  await p.keyboard.down("Control");
  await p.mouse.wheel(0, 100);
  await p.keyboard.up("Control");
  await p.waitForTimeout(100);
  ok("Ctrl+휠로 확대되지 않는다", (await p.evaluate(() => Object.entries(window.__seen).find(([k]) => k.startsWith("wheel"))?.[1])) === true);
  // 전체 화면
  await p.keyboard.press("F11");
  await p.waitForFunction(() => document.fullscreenElement, null, { timeout: 3000 }).catch(() => {});
  ok("F11이 게임의 전체 화면을 켠다", await full());
  ok("다음에도 전체 화면으로 시작한다", (await p.evaluate(() => JSON.parse(localStorage.getItem("alles.settings.1")).opt.full)) === true);
  // 첫 장면의 대화와 열려 있는 창부터 하나씩 닫힌다
  const menu = p.locator(".menu.on");
  for (let i = 0; i < 6 && !(await menu.count()); i++) await p.keyboard.press("Escape"), await p.waitForTimeout(900);
  ok("전체 화면에서 Esc가 설정 창을 연다", (await menu.count()) === 1 && (await full()), `전체 화면 ${await full()}`);
  await p.locator(".menu .tabs button", { hasText: "화면" }).click();
  await p.screenshot({ path: `${OUT}/menu.png` });
  if (!(await full())) await p.locator(".menu label", { hasText: "전체 화면" }).locator("input").click();
  await p.waitForTimeout(400);
  ok("설정의 칸이 지금을 보여 준다", (await full()) && (await p.locator(".menu label", { hasText: "전체 화면" }).locator("input").isChecked()));
  await p.locator(".menu label", { hasText: "전체 화면" }).locator("input").click();
  await p.waitForTimeout(400);
  ok("설정에서 끈다", !(await full()) && !(await p.locator(".menu label", { hasText: "전체 화면" }).locator("input").isChecked()));
  // 휠은 카메라를 당기고 물리고, 다른 창으로 나가면 멈춘다
  await p.keyboard.press("Escape");
  await p.waitForFunction(() => !document.querySelector(".menu.on"));
  await p.mouse.move(480, 260);
  for (let i = 0; i < 3; i++) await p.mouse.wheel(0, 100);
  await p.waitForTimeout(900);
  const far = await p.evaluate(() => JSON.parse(localStorage.getItem("alles.settings.1")).opt.view);
  ok("휠로 카메라가 멀어지고 저장된다", far > 1, String(far));
  const away = () => p.evaluate(() => document.querySelector(".away").classList.contains("on"));
  const leave = async (gone) => (await p.evaluate((g) => ((document.hasFocus = () => !g), window.dispatchEvent(new Event("blur"))), gone), await p.waitForTimeout(700));
  await leave(false);
  ok("잠깐 스친 것으로는 멈추지 않는다", !(await away()));
  await leave(true);
  ok("다른 창으로 나가면 멈춘다", await away());
  await p.screenshot({ path: `${OUT}/away.png` });
  await p.mouse.click(480, 260);
  await p.waitForTimeout(200);
  ok("누르면 이어진다", !(await away()));
  await leave(true);
  await p.keyboard.press("Escape");
  await p.waitForTimeout(700);
  ok("Esc로도 이어지고 설정 창은 열리지 않는다", !(await away()) && !(await menu.count()));
  await b.close();
} finally {
  process.kill(-srv.pid);
}
console.log(bad.length ? `실패 ${bad.length}: ${bad.join(", ")}` : "모두 통과");
process.exit(bad.length ? 1 : 0);
