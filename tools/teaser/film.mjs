// 티저의 장면 하나를 찍는다. 게임을 한 프레임씩 나아가게 하면서 화면을 받아 영상으로 묶는다.
//   node tools/teaser/film.mjs <장면> [--draft] [--port 4400] [--out 폴더]
// 게임은 늘 1/60초씩 나아가고, --fps 30이면 두 번에 한 번만 받는다. --draft는 작은 화면으로 초당 네 장만 찍어 한 장의 표로 만든다.
import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const names = process.argv[2].split(","), draft = process.argv.includes("--draft"), port = Number(arg("port", 4400)), out = arg("out", ".cache/teaser");
const FPS = 60, OUT = Number(arg("fps", 60)), [W, H] = draft ? [640, 360] : [1920, 1080], SKIP = draft ? 15 : FPS / OUT;
mkdirSync(out, { recursive: true });
const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--port", String(port), "--strictPort"], { stdio: "ignore" });
process.on("exit", () => server.kill());
for (let i = 0; i < 100 && !(await fetch(`http://localhost:${port}/`).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 100));
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
for (const name of names) {
  // 작은 화면으로 봐도 글자가 읽히게 화면 표시만 1.5배로 키운다
  const page = await browser.newPage(draft ? { viewport: { width: W, height: H } } : { viewport: { width: W / 1.5, height: H / 1.5 }, deviceScaleFactor: 1.5 }), t0 = Date.now();
  page.on("pageerror", (e) => console.log(name, "오류", String(e)));
  await page.goto(`http://localhost:${port}/?shot`);
  await page.waitForFunction(() => window.__game, null, { timeout: 60000 });
  await page.evaluate(() => window.__game.ready);
  await page.evaluate(read("stage.js"));
  await page.evaluate(read(arg("clips", "clips.js")));
  const dur = await page.evaluate((n) => window.R.begin(n), name), frames = Math.round(dur * FPS);
  const enc = draft
    ? ["-framerate", "4", "-f", "image2pipe", "-c:v", "mjpeg", "-i", "-", "-vf", `scale=480:-1,tile=5x${Math.ceil(frames / SKIP / 5)}`, "-frames:v", "1", `${out}/${name}.png`]
    : ["-framerate", String(OUT), "-f", "image2pipe", "-c:v", "mjpeg", "-i", "-", "-c:v", "libx264", "-preset", "fast", "-crf", "12", "-pix_fmt", "yuv420p", `${out}/${name}.mp4`];
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", ...enc], { stdio: ["pipe", "inherit", "inherit"] });
  for (let i = 0; i < frames; i++) {
    const paint = i % SKIP === 0;
    await page.evaluate(([dt, paint]) => void window.R.frame(dt, paint), [1 / FPS, paint]);
    if (paint && !ff.stdin.write(await page.screenshot({ type: "jpeg", quality: draft ? 80 : 95 }))) await new Promise((r) => ff.stdin.once("drain", r));
  }
  ff.stdin.end();
  await new Promise((r) => ff.on("close", r));
  writeFileSync(`${out}/${name}.json`, JSON.stringify({ dur, sfx: await page.evaluate(() => window.R.sfx) }));
  console.log(name, frames, "프레임", ((Date.now() - t0) / 1000).toFixed(0) + "초");
  await page.close();
}
await browser.close();
server.kill();
