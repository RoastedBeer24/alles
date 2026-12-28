// 넓은 맵을 돌아다니며 여러 자리를 한 번에 찍는다. 창 하나로 도니 자리마다 새로 여는 것보다 훨씬 빠르다.
//   npm run tour -- wilds                      정해 둔 자리 모두
//   npm run tour -- wilds 52,176 120,150       적은 자리만
//   SHOT_SKIP_BUILD=1 을 붙이면 이미 빌드된 dist를 쓴다. 그림은 records/tour/*.png

import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = Number(process.env.SHOT_PORT ?? 4183), OUT = "records/tour", [id = "wilds", ...want] = process.argv.slice(2);
const SPOTS = {
  wilds: {
    wreck: [52, 176], wagon: [77, 142], reeds: [108, 127], lookout: [92, 86], shrine: [134, 183], camp: [122, 158], wolves: [33, 92], outpost: [140, 50], mill: [261, 189], sluice: [226, 141],
    isle: [183, 107], inn: [307, 138], gate: [336, 121], stones: [322, 61], tower: [314, 26], lair: [229, 52], creek: [200, 52], chimney: [236, 24], field: [258, 206], shore: [150, 120],
  },
  camp: { fire: [24, 21], beds: [19, 19], pond: [30, 25] },
  ambush: { wreck: [22.4, 24.6], stream: [45.5, 27.4] },
};
const spots = want.length ? want.map((s) => [s.replace(",", "-"), s.split(",").map(Number)]) : Object.entries(SPOTS[id]);
mkdirSync(OUT, { recursive: true });
if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build", { stdio: "ignore" });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 40; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => setTimeout(r, 150));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.log("  오류:", e.message));
  await page.goto(`http://localhost:${PORT}/?shot`);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  await page.evaluate(() => { const g = window.__game; g.play(); g.peace?.(); g.step(2); });
  for (const [name, [x, z]] of spots) {
    const r = await page.evaluate(async ([id, x, z]) => {
      const g = window.__game, t = performance.now();
      if (g.map.id !== id) g.go(id, x, z);
      else g.teleport(x, z);
      g.step(40);
      await g.whole();
      const s = g.step(3);
      return { ...s, ms: Math.round(performance.now() - t) };
    }, [id, x, z]);
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`${OUT}/${name}.png  그리기 ${r.calls}회, 삼각형 ${r.triangles}, 소품 ${r.props}, ${r.ms}ms`);
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
