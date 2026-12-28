// 대화 창을 여러 화면 크기로 찍고, 넘치거나 가리는 곳이 없는지 잰다.
//   npx vite build && node tools/talk-shot.mjs [저장할 폴더]
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4197, OUT = process.argv[2] ?? "records/talk";
mkdirSync(OUT, { recursive: true });
const srv = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => srv.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
// 이름을 주면 그 크기만 찍는다: node tools/talk-shot.mjs records/talk 1920
const only = process.argv[3];
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
let bad = 0;
const SIZES = [[1899, 819], [1920, 1080], [1366, 650], [1280, 560], [844, 390, true]];
await Promise.all(SIZES.filter(([w]) => !only || String(w) === only).map(async ([w, h, touch]) => {
  const p = await br.newPage({ viewport: { width: w, height: h }, isMobile: !!touch, hasTouch: !!touch });
  p.on("pageerror", (e) => (bad++, console.log("오류", String(e))));
  await p.goto(`http://localhost:${PORT}/?shot`);
  await p.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await p.evaluate(() => window.__game.ready.then(() => { window.__game.play({ cls: "rogue", back: "urchin", role: "passenger" }); window.__game.world.fight.clearFoes(); window.__game.act("leave"); window.__game.step(10); }));
  for (const who of ["nib", "surina"]) {
    const m = await p.evaluate((who) => {
      const g = window.__game, w = g.world, to = [...w.ents.values()].find((e) => e.who === who), me = w.ents.get(g.session.playerId);
      g.act("leave"); g.step(4);
      g.teleport(to.x - 0.9, to.z + 0.5); g.step(2);
      w.talks.open(me, who, to); g.step(60);
      return !!me.talk;
    }, who);
    // 반신의 모델이 서기를 기다린다
    await p.waitForTimeout(200);
    await p.evaluate(() => window.__game.step(20));
    if (!m) { bad++; console.log("대화가 열리지 않았다", who); continue; }
    for (const at of ["line", "opts"]) {
      if (at === "opts") await p.evaluate(() => { const g = window.__game, me = g.world.ents.get(g.session.playerId); for (let i = 0; i < 12 && me.talk && !(g.talk.state?.opts.length); i++) { g.talk.next(); g.step(4); g.talk.next(); g.step(4); } g.talk.next(); g.step(80); });
      const r = await p.evaluate(() => {
        const q = (s) => document.querySelector(`.talk ${s}`), box = q(".main").getBoundingClientRect(), over = [...document.querySelectorAll(".talk .main, .talk .opts, .talk .box")].filter((e) => e.scrollHeight > e.clientHeight + 1 && getComputedStyle(e).overflowY !== "visible").map((e) => `${e.className} +${e.scrollHeight - e.clientHeight}`);
        const l = q(".leave").getBoundingClientRect(), hit = [...document.querySelectorAll(".talk .text, .talk .opts button")].some((e) => { const b = e.getBoundingClientRect(); return b.width && b.right > l.left && b.left < l.right && b.bottom > l.top && b.top < l.bottom; });
        return { n: document.querySelectorAll(".talk .opts button").length, top: Math.round(box.top), h: Math.round(box.height), over, hit };
      });
      // 폰은 화면이 낮아 선택지가 넘치는 것이 정상이다
      if ((r.over.length && !touch) || r.hit) bad++;
      console.log(`${w}x${h} ${who} ${at}: 선택지 ${r.n}, 창 ${r.h}px (위 ${r.top})${r.over.length ? ` | 넘침 ${r.over}` : ""}${r.hit ? " | 단추가 글을 가린다" : ""}`);
      await p.screenshot({ path: `${OUT}/${w}-${who}-${at}.png` });
    }
  }
  await p.close();
}));
await br.close();
console.log(bad ? `${bad}곳이 어긋난다` : "모두 맞는다");
process.exit(bad ? 1 : 0);
