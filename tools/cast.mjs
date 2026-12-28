// 인물을 한 줄로 세워 찍고(records/cast/line-*.png), 얼굴 그림을 표정마다 모아 찍는다(faces.png).
//   npm run cast            모두
//   npm run cast -- cora rask     이름을 적은 사람만
//   SHOT_SKIP_BUILD=1 을 붙이면 이미 빌드된 dist를 쓴다

import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = Number(process.env.SHOT_PORT ?? 4185), OUT = "records/cast", want = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build", { stdio: "ignore" });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 40; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => setTimeout(r, 150));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.log("  오류:", e.message));
  await page.addInitScript(() => localStorage.setItem("alles.settings.1", JSON.stringify({ binds: {}, opt: { help: false, fps: false } })));
  await page.goto(`http://localhost:${PORT}/?shot`);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  const all = await page.evaluate(() => window.__game.people), who = want.length ? want : all, ROW = 5;
  await page.evaluate(async () => { const g = window.__game; g.play(); g.peace(); g.go("wilds", 303, 141); g.step(30); await g.whole(); g.set({ post: false }); });
  for (let i = 0; i < who.length; i += ROW) {
    await page.evaluate(([row]) => {
      const g = window.__game, w = g.world;
      w.map.folk = row.map((who, k) => ({ who, x: 303 + (k - (row.length - 1) / 2) * 1.25, z: 137.6, yaw: Math.PI + (k % 2 ? 0.35 : -0.35) }));
      w.spawnFolk();
      g.step(20);
    }, [who.slice(i, i + ROW)]);
    await page.waitForTimeout(500);
    await page.evaluate(() => window.__game.step(6));
    await page.screenshot({ path: `${OUT}/line-${i / ROW}.png`, clip: { x: 380, y: 150, width: 520, height: 260 } });
  }
  const url = await page.evaluate(async (who) => {
    const g = window.__game, MOODS = ["calm", "smile", "laugh", "wink", "shy", "fight", "shout", "hurt", "surprise", "sad"], c = document.createElement("canvas"), S = 144;
    c.width = S * MOODS.length; c.height = S * who.length;
    const x = c.getContext("2d");
    x.fillStyle = "#2c2a3c"; x.fillRect(0, 0, c.width, c.height);
    const w0 = g.world;
    w0.map.folk = who.map((w, k) => ({ who: w, x: 290 + k, z: 141, yaw: 0 }));
    w0.spawnFolk();
    for (const [j, w] of who.entries()) for (const [i, m] of MOODS.entries()) {
      let p = null;
      for (let k = 0; k < 40 && !(p = g.view.face([...w0.ents.values()].find((e) => e.who === w), m)); k++) await new Promise((r) => setTimeout(r, 50));
      if (p) x.drawImage(p, i * S, j * S);
    }
    return c.toDataURL();
  }, who);
  (await import("node:fs")).writeFileSync(`${OUT}/faces.png`, Buffer.from(url.split(",")[1], "base64"));
  console.log(who.join(" "));
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
