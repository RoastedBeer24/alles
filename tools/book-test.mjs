// 지도와 임무 기록을 실제로 열어 눌러 보고 끌어 보는 시험. 먼저 빌드한다.
//   npx vite build && node tools/book-test.mjs        (사진은 records/book)
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
const PORT = 4193, URL_ = `http://localhost:${PORT}/?shot`, bad = [];
const ok = (what, v) => (console.log(v ? "  ○" : "  ×", what), v || bad.push(what));
mkdirSync("records/book", { recursive: true });
const sv = spawn("npx", ["vite", "preview", "--port", String(PORT), "--strictPort"], { stdio: "ignore", detached: true });
const br = await chromium.launch({ args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
try {
  for (let i = 0; i < 40 && !(await fetch(URL_).then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 150));
  const p = await br.newPage({ viewport: { width: 1280, height: 720 } });
  p.on("pageerror", (e) => bad.push(`오류: ${e.message}`));
  await p.goto(URL_);
  await p.waitForFunction(() => window.__game);
  await p.evaluate(async () => {
    const g = window.__game;
    await g.ready;
    g.play();
    g.world.clearFolk();
    g.world.fight.clearFoes();
    for (const t of g.map.tells) g.world.party.done.add(`~${t.id}/me`);
    // 조금 돌아다닌 셈 친다
    for (const [x, z] of [[89, 166], [79, 146], [121, 160], [134, 187], [193, 147], [261, 194], [302, 147], [139, 60], [54, 178]]) g.world.chart.look(x, z);
    g.teleport(60, 176);
    g.step(30);
  });
  const step = (n = 3) => p.evaluate((k) => void window.__game.step(k), n), shot = (n) => p.screenshot({ path: `records/book/${n}.png` });
  const press = async (k) => (await p.keyboard.press(k), step());
  const on = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden"; }, sel);

  console.log("작은 지도와 알림");
  for (let i = 0; i < 40 && !(await p.evaluate(() => (window.__game.step(4), window.__game.book.sheet?.ready))); i++);
  ok("작은 지도가 보인다", await on(".mini"));
  ok("따라가는 임무가 적혀 있다", (await p.textContent(".todo")).includes("사라진 짐"));
  ok("새 임무를 알린다", (await p.textContent(".cards")).includes("새 임무"));
  ok("속도 표시와 겹치지 않는다", await p.evaluate(() => { const a = document.querySelector(".stats").getBoundingClientRect(), b = document.querySelector(".corner").getBoundingClientRect(); return a.right <= b.left || a.top >= b.bottom; }));
  await shot("mini");
  const inked = () => p.evaluate(() => { const c = document.querySelector(".mini canvas"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) n += d[i + 1] > 60; return n / (d.length / 4); });
  ok("가 본 땅이 그려져 있다", (await inked()) > 0.3);

  console.log("큰 지도");
  await press("KeyM");
  ok("M으로 열린다", await on(".book") && await on(".chart canvas"));
  await shot("map");
  const look = () => p.evaluate(() => ({ ...window.__game.book.look }));
  const a = await look(), box = await p.locator(".chart canvas").boundingBox(), cx = box.x + box.width / 2, cy = box.y + box.height / 2;
  await p.mouse.move(cx, cy);
  await p.mouse.wheel(0, -100);
  await step();
  const b = await look();
  ok("휠로 커진다", b.zoom > a.zoom);
  await p.mouse.move(cx, cy);
  await p.mouse.down();
  await p.mouse.move(cx - 160, cy - 60, { steps: 4 });
  await p.mouse.up();
  await step();
  const c = await look();
  ok("끌면 옮겨진다", c.x > b.x + 10);
  for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 100);
  await step();
  ok("온 지도보다 작아지지 않는다", await p.evaluate(() => { const q = window.__game.book, s = q.look.zoom, k = document.querySelector(".chart canvas"); return Math.abs(s * 720 - k.clientWidth) < 2 || Math.abs(s * 450 - k.clientHeight) < 2; }));
  await shot("map-all");
  const at = await p.evaluate(() => { const q = window.__game.book, m = q.marks[0], [x, y] = q.toView(m.x, m.z); return { x, y }; });
  await p.mouse.move(box.x + at.x, box.y + at.y);
  await step();
  ok("표시에 대면 할 일이 뜬다", (await p.textContent(".chart .tip")).includes("짐"));
  await shot("map-tip");
  await p.mouse.click(box.x + at.x, box.y + at.y);
  await step();
  // 장소와 겹친 표시면 어디로 갈지부터 묻고, 거기서 임무를 편다
  if (await on(".chart .tip.go")) await p.click(".chart .tip.go .errand"), await step();
  ok("표시를 누르면 임무가 펴진다", await on(".quests"));

  console.log("세계 지도");
  await press("KeyM");
  if (!(await on(".chart canvas"))) await press("KeyM");
  const parch = () => p.evaluate(() => { const q = window.__game.book, c = document.querySelector(".chart canvas").getBoundingClientRect(), f = q.fit(); return { x: c.x, y: c.y, k: f.k, fx: f.x, fy: f.y, wide: q.wide }; });
  const hover = async (x, y) => { const f = await parch(); await p.mouse.move(f.x + f.fx + x * f.k, f.y + f.fy + y * f.k); await step(); return p.textContent(".chart .tip"); };
  await p.mouse.move(cx, cy);
  for (let i = 0; i < 14; i++) await p.mouse.wheel(0, 100);
  await step();
  ok("한 번에 굴려서는 넘어가지 않는다", !(await parch()).wide);
  await p.waitForTimeout(400);
  await p.mouse.wheel(0, 100);
  await step();
  ok("다 줄인 뒤 또 굴리면 세계 지도가 펴진다", (await parch()).wide && (await p.textContent(".book .where")) === "세계 지도");
  await shot("realm-start");
  ok("가 본 곳을 알려 준다", (await hover(94, 172)).includes("상단이 여기서 끊겼다"));
  ok("들은 곳을 알려 준다", (await hover(216, 158)).includes("상단이 가려던 마을"));
  ok("모르는 곳은 비어 있다", !(await on(".chart .tip.on")) || !(await hover(358, 58)).includes("성"));
  ok("모르는 곳에는 안내가 없다", (await hover(358, 58), !(await on(".chart .tip.on"))));
  await p.locator(".chart .zoomer .over").click();
  await step();
  ok("단추로 지역 지도로 돌아온다", !(await parch()).wide);
  await press("KeyM");

  console.log("임무 기록");
  await p.evaluate(() => {
    const g = window.__game, f = g.world.party.flags;
    for (const n of ["boots", "saw_coffer", "tomben_met", "three_ways", "vistra_met", "surina_met", "saw_cairn", "isle_hint", "grik_met", "morgan_met"]) f.add(n);
    g.step(12);
    for (const n of ["beat_post", "hired_blades"]) f.add(n);
    g.step(12);
  });
  await press("KeyJ");
  const names = await p.locator(".quests .names button").allTextContents();
  ok("진행 중과 끝난 일이 나뉜다", (await p.locator(".quests .names h4").allTextContents()).join() === "진행 중,끝난 일");
  ok("큰 줄기가 맨 위에 있다", names[0].includes("사라진 짐"));
  ok("새 글이 적힌 임무에 표시가 있다", names.some((n) => n.includes("새 글")));
  await p.locator(".quests .names button", { hasText: "소굴로 들어가는 길" }).click();
  await step();
  ok("고르면 할 일이 보인다", (await p.locator(".quests .goals li").count()) >= 2);
  await shot("quests");
  await p.locator(".quests [data-f=track]").click();
  await step();
  ok("따라갈 임무를 바꾼다", (await p.textContent(".todo")).includes("소굴로 들어가는 길"));
  await p.locator(".quests .goals button").first().click();
  await step();
  ok("지도에서 보기를 누르면 그 자리로 간다", await p.evaluate(() => { const q = window.__game.book, m = q.marks.find((k) => k.key === q.focus); return q.tab === "지도" && !!m && Math.abs(q.look.x - m.x) < 60; }));
  await shot("goal");
  await press("KeyJ");
  ok("J로 임무 쪽으로 넘긴다", await on(".quests"));
  await press("KeyJ");
  ok("J를 다시 누르면 닫힌다", !(await on(".book")));
  await press("KeyM");
  await press("Escape");
  ok("Esc로 닫힌다", !(await on(".book")) && !(await p.evaluate(() => window.__game.menu.open)));
  await press("KeyM");
  await press("Tab");
  ok("가방을 열면 지도가 닫힌다", !(await on(".book")) && await on(".bag"));
  await press("Tab");
  const r0 = await p.evaluate(() => (window.__game.book.toggle("지도", true), window.__game.step(2), document.querySelector(".book").getBoundingClientRect().toJSON()));
  await p.mouse.move(r0.x + r0.width / 2, r0.y + 20);
  await p.mouse.down();
  await p.mouse.move(r0.x + r0.width / 2 + 50, r0.y + 45, { steps: 3 });
  await p.mouse.up();
  const r1 = await p.evaluate(() => document.querySelector(".book").getBoundingClientRect().toJSON());
  ok("머리를 끌면 창이 옮겨진다", Math.abs(r1.x - r0.x - 50) < 3);
  await p.evaluate(() => (window.__game.book.close(), window.__game.settings.set("minimap", false), window.__game.step(2)));
  ok("설정에서 작은 지도를 끈다", !(await on(".mini")));
  await p.evaluate(() => (window.__game.settings.set("minimap", true), window.__game.step(2)));

  console.log("소굴");
  await p.evaluate(async () => {
    const g = window.__game;
    g.go("lair", 76.4, 84);
    for (const t of g.map.tells) g.world.party.done.add(`~${t.id}/me`);
    g.world.clearFolk();
    g.world.fight.clearFoes();
    for (const [x, z] of [[84, 78], [66, 74], [100, 72], [62, 42]]) g.world.chart.look(x, z);
    await g.whole();
    g.step(20);
  });
  for (let i = 0; i < 30 && !(await p.textContent(".cards")).includes("마쳤다"); i++) await p.waitForTimeout(100), await step(6);
  ok("소굴에 들어서면 길 찾기 임무가 끝난다", (await p.textContent(".cards")).includes("임무를 마쳤다"));
  await press("KeyM");
  await shot("lair");
  ok("굴의 지도가 그려진다", await p.evaluate(() => window.__game.book.sheet.ready && window.__game.book.sheet.map.id === "lair"));
  await p.locator(".chart .zoomer .over").click();
  await p.evaluate(() => { const g = window.__game, f = g.world.party.flags; for (const n of ["phandalin_in", "castle_name", "lair", "tor_in", "forest_word", "mine_door"]) f.add(n); g.step(12); });
  ok("들르면 색이 든다", (await hover(340, 162)).includes("하늘에는 주인이"));
  ok("길에 대면 며칠 길인지 뜬다", (await hover(266, 168)).includes("하루 길"));
  await shot("realm");
} catch (e) {
  bad.push(String(e));
} finally {
  await br.close();
  try {
    process.kill(-sv.pid);
  } catch {
    // 이미 끝났다
  }
}
console.log(bad.length ? `실패 ${bad.length}: ${bad.join(" / ")}` : "모두 통과");
process.exit(bad.length ? 1 : 0);
