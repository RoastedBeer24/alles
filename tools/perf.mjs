// 한 자리에서 삼각형을 몇 개나 그리는지, 한 틱의 계산에 얼마나 드는지 잰다. 빠르게 고친 뒤 그림이 그대로인지도 견준다.
//   npm run perf -- 고치기전 tor:60,140 wilds:247,206     재고, 화면을 records/perf/고치기전/*.png로 남긴다
//   npm run perf -- 고친뒤 tor:60,140 wilds:247,206 --as 고치기전     앞의 그림과 화소마다 견준다
// 그래픽카드가 없는 곳에서는 그리는 시간이 뜻이 없어서, 계산만 잰다. 이미 빌드된 dist를 쓴다.

import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const args = process.argv.slice(2), k = args.indexOf("--as"), like = k < 0 ? null : args.splice(k, 2)[1], [tag = "지금", ...spots] = args;
const PORT = Number(process.env.PORT ?? 4188), OUT = `records/perf/${tag}`;
mkdirSync(OUT, { recursive: true });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 60; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => setTimeout(r, 150));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on("pageerror", (e) => console.log("  오류:", e.message));
  await page.goto(`http://localhost:${PORT}/?shot`);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(async () => { const g = window.__game; await g.ready; g.play(); g.peace(); g.step(2); });
  for (const s of spots.length ? spots : ["tor:60,140", "tor:270,46", "forest:60,120", "wilds:50,129", "wilds:247,206", "phandalin:60,60", "castle:57,98", "mine:60,60"]) {
    const [id, at] = s.split(":"), [x, z] = at.split(",").map(Number), file = `${id}-${at}.png`, old = like && `records/perf/${like}/${file}`;
    const r = await page.evaluate(async ([id, x, z, old]) => {
      const g = window.__game, cv = document.querySelector("canvas");
      if (g.map.id !== id) g.go(id, x, z); else g.teleport(x, z);
      g.peace();
      for (const t of g.map.tells ?? []) g.world.party.done.add(`~${t.id}/me`);
      g.step(40);
      await g.whole();
      const st = g.step(3), out = { calls: st.calls, tri: st.triangles };
      // 장소 이름과 가림막은 캔버스 위에 있으므로, 캔버스만 떠야 늘 같은 그림이 나온다
      g.view.draw();
      out.png = cv.toDataURL("image/png");
      if (old) {
        const read = async (src) => { const im = new Image(); im.src = src; await im.decode(); const c = new OffscreenCanvas(im.width, im.height).getContext("2d"); c.drawImage(im, 0, 0); return c.getImageData(0, 0, im.width, im.height).data; };
        const a = await read(out.png), b = await read(old);
        out.off = a.length === b.length ? 0 : -1;
        for (let i = 0; i < a.length && out.off >= 0; i += 4) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) out.off++;
      }
      // 그리기를 뺀 계산만
      const v = g.view, draw = v.draw;
      v.draw = () => {};
      g.step(60);
      const t = [];
      for (let i = 0; i < 400; i++) { const a = performance.now(); g.step(1); t.push(performance.now() - a); }
      v.draw = draw;
      t.sort((a, b) => a - b);
      return { ...out, avg: t.reduce((a, b) => a + b) / t.length, slow: t[Math.floor(t.length * 0.99)] };
    }, [id, x, z, old && existsSync(old) ? `data:image/png;base64,${readFileSync(old).toString("base64")}` : null]);
    writeFileSync(`${OUT}/${file}`, Buffer.from(r.png.split(",")[1], "base64"));
    console.log(`${s}  그리기 ${r.calls}회, 삼각형 ${r.tri}, 한 틱 ${r.avg.toFixed(2)}ms (느린 때 ${r.slow.toFixed(1)}ms)${r.off === undefined ? "" : r.off ? `, 다른 화소 ${r.off}` : ", 그림이 같다"}`);
  }
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
