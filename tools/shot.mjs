// 게임을 빌드해 장면을 records/shots/*.png로 찍는다. 그림이나 렌더러를 고치면 이걸 돌려 눈으로 확인한다.
//   npm run shot                 전부
//   npm run shot -- wagon        이름에 wagon이 들어간 장면만
//   SHOT_SKIP_BUILD=1 npm run shot   이미 빌드된 dist를 그대로 쓴다
// 이 환경의 브라우저는 그래픽 카드 없이 소프트웨어로 그리므로 속도는 재지 않는다. 생김새만 확인한다.

import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

// playwright는 프로젝트 밖(전역)에 깔려 있을 수 있어서 require로 찾는다
const { chromium } = createRequire(import.meta.url)("playwright");

const PORT = 4173, OUT = "records/shots";
const only = process.argv[2];

/** 장면: 어디에 서서, 무엇을 하고, 몇 프레임 뒤에 찍을지. */
const SHOTS = [
  { name: "wagon", frames: 40 },
  { name: "wagon-nopost", frames: 40, set: { post: false } },
  { name: "cast-pillar", frames: 34, cast: ["fire/flame-pillar", 24.5, 26.2] },
  { name: "cast-lightning", frames: 36, cast: ["lightning/lightning-strike", 20.5, 25.6] },
  { name: "cast-frost", frames: 30, cast: ["ice/frost-nova", 24, 26] },
  { name: "cast-smite", frames: 26, cast: ["holy/smite", 24, 26] },
  { name: "cast-bloom", frames: 50, cast: ["nature/healing-bloom", 21.5, 25.5] },
  { name: "cast-explosion", frames: 16, cast: ["explosions/small-explosion", 24.5, 26.5] },
  { name: "hill", at: [25, 15.2], frames: 30 },
  { name: "tip", at: [18.6, 18.4], frames: 30, set: { post: false } },
  { name: "trail", at: [21.2, 19.6], frames: 30, input: { mx: 0.1, mz: -1, run: false }, walk: 26 },
  { name: "stream", at: [45.5, 27.4], frames: 30 },
  { name: "wade", at: [44.9, 30.6], frames: 6, input: { mx: -0.6, mz: 0.6, run: false }, walk: 14 },
  { name: "camp", at: [18.3, 30.3], frames: 30 },
  { name: "knoll", at: [34.2, 28.75], frames: 30 },
  { name: "jump", frames: 5, act: "jump", input: { mx: 1, mz: 0, run: false }, walk: 4 },
  { name: "roll", frames: 5, act: "roll", input: { mx: 1, mz: 0, run: true }, walk: 4 },
  { name: "on-crate", on: "crate", frames: 20 },
  { name: "solids", frames: 20, set: { post: false, solids: true } },
  { name: "solids-camp", at: [18.3, 30.3], frames: 20, set: { post: false, solids: true } },
  { name: "solids-hill", at: [25, 15.2], frames: 20, set: { post: false, solids: true } },
  { name: "behind-tree", behind: "broadleaf|autumn", frames: 30 },
  { name: "behind-pine", behind: "pine", frames: 30 },
  { name: "wide-720", frames: 30, viewport: [1280, 720] },
];

if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build", { stdio: "inherit" });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const stop = () => server.kill();
process.on("exit", stop);

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
try {
  for (const s of SHOTS) {
    if (only && !s.name.includes(only)) continue;
    const [w, h] = s.viewport ?? [1920, 1080];
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    for (let i = 0; ; i++) {
      try {
        await page.goto(`http://localhost:${PORT}/?shot`);
        break;
      } catch (e) {
        if (i > 40) throw e;
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    await page.waitForFunction(() => window.__game, null, { timeout: 120000 });
    const result = await page.evaluate((s) => {
      const g = window.__game;
      if (s.set) g.set(s.set);
      if (s.at) g.teleport(s.at[0], s.at[1]);
      if (s.behind) {
        // 시작 지점에서 가장 가까운 그 종류의 나무 바로 뒤(북쪽)에 선다
        const re = new RegExp(s.behind), sp = g.map.spawn;
        const t = g.map.props.filter((p) => re.test(p.kind) && p.solid).sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z))[0];
        g.teleport(t.x + 0.15, t.z - 0.75);
      }
      if (s.on) {
        // 시작 지점에서 가장 가까운 그 종류의 소품 위에 올라선다
        const sp = g.map.spawn, t = g.map.props.filter((p) => p.kind === s.on && p.solid).sort((a, b) => Math.hypot(a.x - sp.x, a.z - sp.z) - Math.hypot(b.x - sp.x, b.z - sp.z))[0];
        g.teleport(t.solid.x, t.solid.z);
      }
      g.step(2);
      if (s.input) {
        g.input(s.input);
        g.step(s.walk ?? 10);
        g.input(null);
      }
      if (s.cast) g.cast(...s.cast);
      if (s.act) {
        g.input(s.input);
        g.act(s.act);
      }
      return g.step(s.frames);
    }, s);
    await page.screenshot({ path: `${OUT}/${s.name}.png` });
    console.log(`${OUT}/${s.name}.png  그리기 ${result.calls}회, 삼각형 ${result.triangles}, 이펙트 ${result.fx}개`);
    for (const e of errors) console.log("  오류:", e);
    await page.close();
  }
} finally {
  await browser.close();
  stop();
}
