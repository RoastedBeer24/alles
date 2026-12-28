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
    wreck: [52, 176], graves: [24, 198], wagon: [77, 143], reeds: [116, 126], oak: [50, 129], lookout: [92, 80], shrine: [134, 183], camp: [122, 158], wolves: [33, 92], outpost: [140, 53], snares: [116, 38], ferry: [142, 82],
    mill: [262, 189], field: [247, 206], bridge: [266, 171], sluice: [228, 139], landing: [193, 148], isle: [183, 110], inn: [303, 138], gate: [334, 121], cabin: [322, 181], cairn: [268, 109], stones: [322, 62], tower: [314, 25],
    lair: [229, 52], creek: [200, 53], ford: [190, 63], chimney: [236, 22],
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
  await page.addInitScript(() => localStorage.setItem("alles.settings.1", JSON.stringify({ binds: {}, opt: { help: false, fps: false } })));
  await page.goto(`http://localhost:${PORT}/?shot`);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  // TOUR_LIVE=1 이면 사람과 적을 치우지 않는다. TOUR_FLAGS=a,b 는 이야기의 표시를 세운다
  await page.evaluate(([live, flags]) => { const g = window.__game; g.play(); if (!live) g.peace(); for (const f of flags) g.world.party.flags.add(f); g.world.arrive(); g.step(2); }, [!!process.env.TOUR_LIVE, (process.env.TOUR_FLAGS ?? "").split(",").filter(Boolean)]);
  // TOUR_SOLIDS=1 이면 막히는 선을 띄워 찍는다
  if (process.env.TOUR_SOLIDS) await page.evaluate(() => window.__game.set({ post: false, solids: true }));
  let first = true;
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
    await page.waitForTimeout(first ? 1600 : 350);
    first = false;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`${OUT}/${name}.png  그리기 ${r.calls}회, 삼각형 ${r.triangles}, 소품 ${r.props}, ${r.ms}ms`);
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
