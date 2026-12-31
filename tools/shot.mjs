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

const PORT = Number(process.env.SHOT_PORT ?? 4173), OUT = "records/shots";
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
  { name: "on-rock", on: "rock", frames: 20, crop: [560, 400], set: { post: false, solids: true } },
  { name: "solids", frames: 20, set: { post: false, solids: true } },
  { name: "solids-camp", at: [18.3, 30.3], frames: 20, set: { post: false, solids: true } },
  { name: "solids-hill", at: [25, 15.2], frames: 20, set: { post: false, solids: true } },
  { name: "behind-tree", behind: "broadleaf|autumn", frames: 30 },
  { name: "behind-pine", behind: "pine", frames: 30 },
  { name: "wide-720", frames: 30, viewport: [1280, 720] },
  // 캐릭터를 가까이서: 서기, 걷기(네 방향), 달리기, 점프, 구르기, 물속, 나무 뒤
  { name: "hero-idle", frames: 30, crop: [420, 320], set: { post: false } },
  { name: "hero-walk-e", frames: 2, crop: [420, 320], set: { post: false }, input: { mx: 1, mz: 0, run: false }, walk: 17, keep: true },
  { name: "hero-walk-w", frames: 2, crop: [420, 320], set: { post: false }, input: { mx: -1, mz: 0, run: false }, walk: 23, keep: true },
  { name: "hero-walk-n", frames: 2, crop: [420, 320], set: { post: false }, input: { mx: 0.3, mz: -1, run: false }, walk: 20, keep: true },
  { name: "hero-walk-s", frames: 2, crop: [420, 320], set: { post: false }, input: { mx: -0.4, mz: 1, run: false }, walk: 14, keep: true },
  { name: "hero-run", frames: 2, crop: [420, 320], set: { post: false }, input: { mx: 1, mz: 0.3, run: true }, walk: 14, keep: true },
  { name: "hero-jump", frames: 6, crop: [420, 320], set: { post: false }, act: "jump", input: { mx: 1, mz: 0, run: false }, walk: 6 },
  { name: "hero-fall", frames: 13, crop: [420, 320], set: { post: false }, act: "jump", input: { mx: -1, mz: 0.5, run: false }, walk: 6 },
  { name: "hero-roll", frames: 5, crop: [420, 320], set: { post: false }, act: "roll", input: { mx: 1, mz: 0.2, run: true }, walk: 6 },
  { name: "hero-wade", at: [44.9, 30.6], frames: 2, crop: [420, 320, 270, 50], set: { post: false }, input: { mx: -0.6, mz: 0.6, run: false }, walk: 14, keep: true },
  { name: "hero-crate", on: "crate", frames: 20, crop: [420, 320], set: { post: false } },
  { name: "hero-behind", behind: "broadleaf|autumn", frames: 30, crop: [420, 320], set: { post: false } },
  // 전투. foes: 적을 치우지 않는다. fight: 무엇을 볼 때까지 싸울지 (tools/shot.mjs의 FIGHT)
  { name: "fight-calm", foes: true, at: [18.6, 25.4], frames: 2 },
  { name: "fight-start", foes: true, at: [17.4, 31.9], fight: "start", frames: 8 },
  { name: "fight-slash", foes: true, at: [17.4, 32.2], fight: "swing", frames: 3, crop: [900, 600] },
  { name: "fight-danger", foes: true, at: [17.4, 32.2], fight: "danger", frames: 1, crop: [900, 600] },
  { name: "fight-arrow", foes: true, at: [17.4, 32.2], fight: "arrow", frames: 1, crop: [900, 600] },
  { name: "fight-after", foes: true, at: [17.4, 32.2], fight: "won", frames: 20 },
  // 인물과 싸우기: 무기를 뽑아 든 때, 맞붙은 때, 쓰러뜨린 뒤
  { name: "rival-bare", foes: true, at: [15, 22.6], rival: "bare", frames: 4, crop: [900, 600] },
  { name: "rival-fight", foes: true, at: [15, 22.6], rival: "fight", frames: 1, crop: [900, 600] },
  { name: "rival-won", foes: true, at: [15, 22.6], rival: "won", frames: 30, crop: [900, 600] },
  { name: "fight-down", foes: true, at: [17.4, 32.2], fight: "down", frames: 40 },
  // 시험용 터치 조작 (src/ui/touch.ts). 폰을 가로로, 세로로 든 크기
  { name: "touch-wide", foes: true, at: [17.4, 31.9], fight: "start", frames: 8, viewport: [844, 390], touch: true },
  { name: "touch-tall", foes: true, at: [17.4, 31.9], fight: "start", frames: 8, viewport: [390, 780], touch: true },
  { name: "props-wagon", at: [27.2, 25.2], frames: 30, crop: [900, 520], set: { post: false } },
  { name: "props-camp", at: [18.3, 30.3], frames: 30, crop: [700, 480], set: { post: false } },
  { name: "props-sign", at: [18.4, 23.6], frames: 30, crop: [640, 420, -300, -80], set: { post: false } },
];

const CSP = "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:";

if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build", { stdio: "inherit" });
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore" });
const stop = () => server.kill();
process.on("exit", stop);
// 서버가 대답할 때까지 기다린다
for (let i = 0; i < 100; i++) {
  if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break;
  await new Promise((r) => setTimeout(r, 100));
}

const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
mkdirSync(OUT, { recursive: true });
try {
  const queue = SHOTS.filter((s) => !only || s.name.includes(only));
  const take = async (s) => {
    const [w, h] = s.viewport ?? [1920, 1080];
    const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: s.touch ? 2 : 1, isMobile: !!s.touch, hasTouch: !!s.touch });
    const errors = [];
    // 아티팩트 페이지와 같은 제한을 건다: 제 파일 말고는 fetch가 막히고(data:, blob: 포함) 그림만 data:와 blob:이 된다.
    // 이 제한에 걸리면 브라우저가 조용히 막으므로, 여기서 같은 조건으로 찍어야 놓치지 않는다.
    await page.route("**/*", async (r) => {
      const res = await r.fetch();
      await r.fulfill({ response: res, headers: { ...res.headers(), "content-security-policy": CSP } });
    });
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
    // 맵 이름이 뜨는 가림막은 찍지 않는다
    await page.addStyleTag({ content: "#veil { display: none !important }" });
    await page.evaluate(() => window.__game.ready);
    const result = await page.evaluate(async (s) => {
      const g = window.__game;
      // 장면의 자리는 모두 습격 현장(시험용 맵)의 것이다
      g.go("ambush", 24, 24);
      g.teleport(g.map.spawn.x, g.map.spawn.z);
      if (s.set) g.set(s.set);
      if (!s.foes) g.peace();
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
        // keep: 걷는 채로 찍는다
        if (!s.keep) g.input(null);
      }
      if (s.rival) {
        const w = g.world, all = () => [...w.ents.values()], me = all().find((e) => !e.npc && !e.mind), t = all().find((e) => e.who === "vistra");
        g.act("draw");
        g.step(6);
        if (s.rival !== "bare")
          for (let i = 0; i < 900 && !(i > 20 && t.mind && (s.rival === "won" ? t.hp <= 0 : t.swing?.t === 4)); i++) {
            me.hp = Math.max(me.hp, 8);
            if (s.rival === "fight") t.hp = Math.max(t.hp, 7);
            if (s.rival === "won" && i > 60) t.hp = Math.min(t.hp, 1);
            const d = Math.hypot(t.x - me.x, t.z - me.z);
            g.input({ mx: d > 1 ? (t.x - me.x) / d : 0, mz: d > 1 ? (t.z - me.z) / d : 0, run: false, attack: d < 1.4 && i < (s.rival === "won" ? 900 : 24), ax: t.x, az: t.z });
            g.tick();
          }
        g.input(null);
      }
      if (s.fight) {
        // 가장 가까운 적에게 달려들어 싸우다가, 보려는 순간에 멈춘다
        const w = g.world, me = [...w.ents.values()].find((e) => !e.mind && !e.npc && !e.bot), foes = () => [...w.ents.values()].filter((e) => e.mind && e.hp > 0 && e.mode === "combat");
        const near = (e) => Math.hypot(e.x - me.x, e.z - me.z);
        const seen = {
          start: () => me.mode === "combat",
          swing: () => me.swing && me.swing.t === 5 && foes().some((e) => near(e) < 1.3),
          danger: () => foes().filter((e) => e.swing && e.swing.t > 8 && e.swing.t < 14).length >= 2,
          arrow: () => w.fight.shotStates().some((q) => !q.stuck),
          won: () => foes().length === 0,
          down: () => me.hp <= 0,
        }[s.fight];
        for (let i = 0; i < 900 && !(i > 30 && seen()) && !(s.fight === "start" && seen()); i++) {
          const t = foes().sort((a, b) => near(a) - near(b))[0];
          if (s.fight !== "down" && me.hp < 4) me.hp = 8;
          const d = t ? near(t) : 1;
          g.input(t && s.fight !== "danger" && s.fight !== "down" ? { mx: d > 1 ? (t.x - me.x) / d : 0, mz: d > 1 ? (t.z - me.z) / d : 0, run: false, attack: d < 1.4, ax: t.x, az: t.z } : { mx: 0, mz: 0, run: false });
          g.tick();
        }
        g.input(null);
      }
      await g.whole();
      if (s.cast) g.cast(...s.cast);
      if (s.act) {
        g.input(s.input);
        g.act(s.act);
      }
      return g.step(s.frames);
    }, s);
    // 체력 막대와 전투 칸이 제자리로 미끄러져 들어올 때까지 기다린다
    if (s.foes) await page.waitForTimeout(700);
    // crop: 화면 한가운데(캐릭터 둘레)만 잘라 찍는다. [너비, 높이, 오른쪽으로, 아래로]
    const clip = s.crop ? { x: (w - s.crop[0]) / 2 + (s.crop[2] ?? 0), y: (h - s.crop[1]) / 2 + 20 + (s.crop[3] ?? 0), width: s.crop[0], height: s.crop[1] } : undefined;
    await page.screenshot({ path: `${OUT}/${s.name}.png`, clip });
    console.log(`${OUT}/${s.name}.png  그리기 ${result.calls}회, 삼각형 ${result.triangles}, 이펙트 ${result.fx}개`);
    for (const e of errors) console.log("  오류:", e);
    await page.close();
  };
  // 셋씩 함께 찍는다
  await Promise.all([0, 1, 2].map(async () => {
    for (let s; (s = queue.shift()); ) await take(s);
  }));
} finally {
  await browser.close();
  stop();
}
