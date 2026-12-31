// 찍어 둔 장면들을 잇고, 자막과 음악과 소리를 얹어 한 편으로 만든다. 장면의 순서와 자막은 cut.mjs에 있다.
//   node tools/teaser/edit.mjs [teaser|trailer] [--dir 폴더] [--to 파일] [--sound | --picture]
// --sound는 소리만, --picture는 만들어 둔 소리에 화면만 다시 만든다. 글꼴은 저장소에 두지 않고 .cache/font에 받아 쓴다 (docs/wiki/howto.md).
import { buildSync } from "esbuild";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { CUTS } from "./cut.mjs";

const { chromium } = createRequire(import.meta.url)("playwright");
const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const film = CUTS[process.argv[2]] ?? CUTS.teaser, { cut: CUT, total: TOTAL, text: TEXT, fade: FADE, bars: BARS, hold: [HELD, DARK] } = film;
const dir = arg("dir", film.dir), to = arg("to", film.to), FPS = 30;
const ff = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...a], { stdio: "inherit" });

const clip = Object.fromEntries(CUT.map(([n]) => [n, JSON.parse(readFileSync(`${dir}/${n}.json`, "utf8"))]));
const sfx = CUT.flatMap(([n, at]) => clip[n].sfx.filter((s) => s.t < clip[n].dur).map((s) => ({ ...s, t: at + s.t })));
const at = (n) => CUT.find((c) => c[0] === n)[1], when = (n, ...names) => at(n) + (clip[n].sfx.find((s) => names.includes(s.name))?.t ?? 0);
const marks = film.marks(when, at);
console.log(marks);

// 게임의 효과음 합성기(src/ui/sound.ts)만 떼어 빈 페이지에서 돌린다
const synth = buildSync({ entryPoints: ["src/ui/sound.ts"], bundle: true, write: false, format: "iife", globalName: "SOUND" }).outputFiles[0].text;
const browser = await chromium.launch();
const page = await browser.newPage();
page.on("pageerror", (e) => console.log("오류", String(e)));
await page.evaluate(`${synth}; window.Synth = SOUND.Synth;`);
if (!process.argv.includes("--picture")) {
for (const f of ["band.js", film.score]) await page.evaluate(readFileSync(new URL(f, import.meta.url), "utf8"));
const pcm = Buffer.from(await page.evaluate(([t, s, m]) => window.MIX(t, s, m), [TOTAL, sfx, marks]), "base64");
writeFileSync(`${dir}/mix.pcm`, pcm);
// 작은 데와 큰 데의 차이는 그대로 두고, 전체의 크기만 -13 LUFS에 맞춘다
const raw = ["-f", "s16le", "-ar", "48000", "-ac", "2", "-i", `${dir}/mix.pcm`];
const loud = Number(/I:\s+(-?[\d.]+) LUFS\s+Threshold/.exec(spawnSync("ffmpeg", ["-hide_banner", ...raw, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr.split("Summary")[1])[1]);
ff(...raw, "-af", `volume=${(-13 - loud).toFixed(2)}dB,alimiter=limit=0.84:attack=3:release=80:level=false,afade=t=out:st=${TOTAL - 1.6}:d=1.6`, "-ar", "48000", `${dir}/mix.wav`);
}
if (process.argv.includes("--sound")) { await browser.close(); process.exit(0); }

const font = (n, w) => `data:font/woff2;base64,${readFileSync(`.cache/font/fontsource-nanum-myeongjo-6.0.0/package/files/nanum-myeongjo-${n}-${w}-normal.woff2`).toString("base64")}`;
const card = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
for (const [name, , , text, look] of TEXT) {
  await card.setContent(`<style>@font-face{font-family:M;src:url(${font("korean", 700)});unicode-range:U+20,U+AC00-D7A3}@font-face{font-family:M;src:url(${font("latin", 700)});unicode-range:U+21-7E}
    body{margin:0;height:1080px;position:relative;font-family:M;color:#f3e7cf;text-align:center}
    .line{position:absolute;left:0;right:0;bottom:158px;font-size:50px;letter-spacing:.05em;text-shadow:0 0 6px #000,0 2px 14px #000,0 0 40px #000c}
    .big{left:1240px;bottom:210px;font-size:64px;line-height:1.5;text-align:left}
    .land{left:150px;right:auto;bottom:170px;font-size:46px;text-align:left;padding-left:26px;border-left:4px solid #d9a85c}
    .way{bottom:26px;font-size:54px;line-height:64px;letter-spacing:.12em}
    .shade{position:absolute;left:0;bottom:0;width:1300px;height:640px;background:radial-gradient(ellipse at 12% 78%,#000b,#0007 38%,#0000 70%)}
    .mid{bottom:500px;font-size:62px;letter-spacing:.08em}
    .pal{left:150px;right:auto;bottom:190px;text-align:left;letter-spacing:.04em} .pal b{display:block;font-size:84px;line-height:1.2} .pal i{display:block;font-style:normal;font-size:36px;color:#e2c893;letter-spacing:.1em;margin-top:6px}
    .logo{position:absolute;left:0;right:0;top:170px}
    h1{margin:0;font:700 210px/1 "Liberation Serif",Georgia,serif;letter-spacing:.03em;color:#f4e6c0;text-shadow:0 7px 0 #6a3a1c,0 0 80px #ffa03c80,0 0 50px #000a}
    p{margin:34px 0 0;font-size:40px;letter-spacing:.14em;color:#e4d3a6;text-shadow:0 0 6px #000,0 2px 14px #000}
    small{position:absolute;left:0;right:0;top:836px;font-size:30px;letter-spacing:.4em;color:#cbbb95;text-shadow:0 0 6px #000,0 2px 14px #000}</style>
    ${look === "pal" || look === "land" ? `<div class="shade"></div>` : ""}<div class="${look === "logo" ? "" : "line "}${look}">${text}</div>`);
  await card.evaluate(() => document.fonts.ready);
  await card.screenshot({ path: `${dir}/${name}.png`, omitBackground: true });
}
await browser.close();

// 도입은 장면마다 어두워졌다 밝아지고, 싸움은 박자에 맞춰 바로 자른다
const inputs = [], graph = [];
CUT.forEach(([n, t], i) => {
  inputs.push("-i", `${dir}/${n}.mp4`);
  const d = clip[n].dur, f = [];
  const [a, b] = FADE[n] ?? [0, 0];
  if (a) f.push(`fade=t=in:st=0:d=${a}`);
  if (b) f.push(`fade=t=out:st=${d - b}:d=${b}`);
  if (n === HELD) f.push(`tpad=stop_mode=clone:stop_duration=${DARK}`);
  graph.push(`[${i}:v]${["setpts=PTS-STARTPTS", `fps=${FPS}`, ...f, "setsar=1", "format=yuv420p"].join(",")}[v${i}]`);
});
graph.push(`${CUT.map((_, i) => `[v${i}]`).join("")}concat=n=${CUT.length}:v=1:a=0[cut]`);
// 위아래의 검은 띠는 이야기를 여닫는 데에만 있고, 조작이 시작되면 열린다
graph.push(`color=black:s=1920x116:r=${FPS}:d=${TOTAL},split[ba][bb]`);
const gone = `(${BARS.map(([a, b]) => `min(clip((t-${a})/0.6,0,1),1-clip((t-${b})/0.5,0,1))`).join("+")})`;
graph.push(`[cut][ba]overlay=x=0:y='-116*${gone}':eval=frame[p0]`, `[p0][bb]overlay=x=0:y='964+116*${gone}':eval=frame[t0]`);
TEXT.forEach(([n, s, d, , , a, b], i) => {
  inputs.push("-loop", "1", "-framerate", String(FPS), "-t", String(d), "-i", `${dir}/${n}.png`);
  graph.push(`[${CUT.length + i}:v]format=rgba,fade=t=in:st=0:d=${a}:alpha=1,fade=t=out:st=${d - b}:d=${b}:alpha=1,setpts=PTS+${s}/TB[c${i}]`, `[t${i}][c${i}]overlay=eof_action=pass:format=auto[t${i + 1}]`);
});
inputs.push("-i", `${dir}/mix.wav`);
mkdirSync("records", { recursive: true });
ff(...inputs, "-filter_complex", graph.join(";"), "-map", `[t${TEXT.length}]`, "-map", `${CUT.length + TEXT.length}:a`, "-t", String(TOTAL), "-c:v", "libx264", "-preset", "medium", "-crf", arg("crf", "21"), "-maxrate", "6M", "-bufsize", "12M", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "224k", "-movflags", "+faststart", to);
console.log(to);
