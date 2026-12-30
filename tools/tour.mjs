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
  lair: { door: [76, 86], guard: [76, 78], pond: [52, 69], bridge: [66, 62], fall: [56, 51], wolves: [101, 73], feast: [106, 45], captives: [17, 64], ramp: [26, 48], ledge: [60, 41], deputy: [19, 29], boss: [80, 16], loot: [109, 20], dig: [43, 10], creek: [18, 82] },
  castle: { ramp: [57, 98], gate: [59, 86], yard: [60, 74], barracks: [39, 63], beast: [25, 74], wolves: [84, 83], hall: [87, 66], kitchen: [113, 71], bridge: [62, 51], rift: [70, 41], jail: [89, 42], ladder: [101, 42], fallen: [122, 56], north: [66, 33], guest: [84, 22], chapel: [49, 23], rowan: [110, 27], cloud: [142, 77], breach: [18, 52], catapult: [39, 80] },
  camp: { fire: [24, 21], beds: [19, 19], pond: [30, 25] },
  ambush: { wreck: [22.4, 24.6], stream: [45.5, 27.4] },
};
let spots = want.length ? want.map((s) => [s.replace(",", "-"), s.split(",").map(Number)]) : Object.entries(SPOTS[id] ?? {});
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
  // 자리를 정해 두지 않은 맵은 지도에 적힌 장소를 모두 돈다
  if (!spots.length) spots = await page.evaluate((id) => { const g = window.__game; if (g.map.id !== id) g.go(id, 20, 20); return (g.map.places ?? []).map((p) => [`${id}-${p.id}`, [p.x, p.z]]); }, id);
  for (const [name, [x, z]] of spots) {
    const r = await page.evaluate(async ([id, x, z, live]) => {
      const g = window.__game, t = performance.now();
      if (g.map.id !== id) g.go(id, x, z);
      else g.teleport(x, z);
      // 맵을 옮기면 적이 다시 서 있다. 풍경만 볼 때는 말도 걸지 않게 한다
      if (!live) { g.peace(); for (const t of g.map.tells ?? []) g.world.party.done.add(`~${t.id}/me`); }
      g.step(40);
      await g.whole();
      const s = g.step(3);
      return { ...s, ms: Math.round(performance.now() - t) };
    }, [id, x, z, !!process.env.TOUR_LIVE]);
    await page.waitForTimeout(first ? 1600 : 350);
    first = false;
    await page.screenshot({ path: `${OUT}/${name}.png` });
    console.log(`${OUT}/${name}.png  그리기 ${r.calls}회, 삼각형 ${r.triangles}, 소품 ${r.props}, ${r.ms}ms`);
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
