// 자세를 한 장에 모아 찍는다: 가로로 사람, 세로로 자세. 발이 박히거나 몸이 벌어지는지 본다 (records/poses/*.png).
//   npm run poses                     동료 후보 모두
//   npm run poses -- surina goblin    적은 것만 (인물의 이름이나 적의 종류)
//   POSES=walk,run,sneak 을 앞에 적으면 그 자세만. SHOT_SKIP_BUILD=1 이면 이미 빌드된 dist를 쓴다
import { execSync, spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = Number(process.env.SHOT_PORT ?? 4186), OUT = "records/poses", want = process.argv.slice(2);
const POSES = {
  idle: {}, guard: { mode: "combat" }, walk: { speed: 2.4 }, run: { speed: 5.4 }, sneak: { sneak: true, speed: 1.6 }, crouch: { sneak: true }, stalk: { mode: "combat", speed: 2.4 },
  climb: { act: "climb", actT: 0.25 }, climb2: { act: "climb", actT: 0.75 },
  jump: { act: "jump", actT: 0.3 }, fall: { act: "jump", actT: 0.8 }, roll: { act: "roll", actT: 0.4 },
  a1: { act: "attack", blow: 0, actT: 0.45 }, a2: { act: "attack", blow: 1, actT: 0.45 }, a3: { act: "attack", blow: 2, actT: 0.45 }, a4: { act: "attack", blow: 3, actT: 0.45 }, a5: { act: "attack", blow: 4, actT: 0.45 },
  hurt: { act: "hurt", actT: 0.3 }, parry: { act: "parry", actT: 0.4 }, cast: { act: "cast", actT: 0.5 }, shove: { act: "shove", actT: 0.5 }, throw: { act: "throw", actT: 0.5 }, rest: { act: "rest", actT: 0.5 }, sleep: { act: "sleep" }, down: { act: "down", actT: 1 },
};
const rows = (process.env.POSES ?? "idle,guard,walk,run,sneak,crouch,a1,a2,a3,cast,rest,down").split(","), YAW = Number(process.env.YAW ?? 0.8);
mkdirSync(OUT, { recursive: true });
if (!process.env.SHOT_SKIP_BUILD) execSync("npx vite build", { stdio: "ignore" });
const server = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const browser = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 40; i++) if (await fetch(`http://localhost:${PORT}/`).then((r) => r.ok, () => false)) break; else await new Promise((r) => setTimeout(r, 150));
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 2 });
  page.on("pageerror", (e) => console.log("  오류:", e.message));
  await page.addInitScript(() => localStorage.setItem("alles.settings.1", JSON.stringify({ binds: {}, opt: { help: false, fps: false } })));
  await page.goto(`http://localhost:${PORT}/?shot`);
  await page.waitForFunction(() => window.__game);
  await page.evaluate(() => window.__game.ready);
  const who = want.length ? want : ["surina", "vistra", "cora", "naivara", "callista", "rowan", "gureum", "roywyn", "westra", "tallis", "reshana", "vola"], name = who.join("-").slice(0, 60);
  await page.evaluate(async (who) => {
    const g = window.__game, KINDS = ["goblin", "archer", "wolf", "boss", "king", "shaman", "owlbear", "skeleton", "nothic", "horse", "ashen", "blight", "drake", "stag", "orc", "hurler", "chief", "ogre", "wyvern", "rothe", "sheep", "delver", "raider", "rust"];
    g.play(); g.peace(); g.go("wilds", 303, 141); g.step(30); await g.whole(); g.set({ post: false });
    const w = g.world;
    const at = (k) => ({ x: 303 + (k - (who.length - 1) / 2) * (who.some((n) => ["wyvern", "ogre"].includes(n)) ? 2.6 : who.some((n) => ["owlbear", "horse", "king", "chief", "rothe"].includes(n)) ? 1.9 : 1.15), z: 138.4 });
    w.map.folk = who.flatMap((n, k) => (KINDS.includes(n) ? [] : [{ who: n, ...at(k), yaw: 0 }]));
    w.spawnFolk();
    w.map.foes = who.flatMap((n, k) => (KINDS.includes(n) ? [{ kind: n, ...at(k), yaw: 0, group: 90 + k }] : []));
    w.fight.spawnFoes();
    g.step(20);
    document.querySelectorAll("body > :not(canvas)").forEach((e) => (e.style.visibility = "hidden"));
  }, who);
  const url = await page.evaluate(async ([rows, POSES, YAW, n]) => {
    const g = window.__game, c = document.createElement("canvas"), src = g.view.renderer.domElement, W = src.width, H = src.height, w = Math.round(W * 0.3), k = 2, h = Math.round(H * 0.125), y0 = Math.round(H * 0.335);
    c.width = w * k; c.height = h * k * rows.length;
    const x = c.getContext("2d");
    x.imageSmoothingEnabled = false;
    for (const [i, r] of rows.entries()) {
      for (const [id, a] of g.view.actors) {
        const e = [...g.view.shown()].find((q) => q.e.id === id);
        if (!e || e.e.id === g.session.playerId) { if (a.sprite.mesh) a.sprite.mesh.visible = false; continue; }
        const pose = { ...e.e, act: "none", actT: 0, speed: 0, sneak: false, mode: "adventure", blow: 0, stunned: false, lifted: false, still: false, yaw: YAW, ...POSES[r] };
        for (let t = 0; t < 40; t++) a.sprite.update(0.0333, e.x, g.floor(e.x, e.z), e.z, pose, null, false, true);
      }
      g.view.draw();
      x.drawImage(src, (W - w) / 2, y0, w, h, 0, i * h * k, w * k, h * k);
      x.font = "22px sans-serif"; x.fillStyle = "#ff0"; x.fillText(r, 8, i * h * k + 26);
    }
    return c.toDataURL();
  }, [rows, POSES, YAW, who.length]);
  (await import("node:fs")).writeFileSync(`${OUT}/${name}.png`, Buffer.from(url.split(",")[1], "base64"));
  console.log(`${OUT}/${name}.png`);
} finally {
  await browser.close();
  try { process.kill(-server.pid); } catch { /* 이미 끝났다 */ }
}
