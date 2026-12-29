// 1막의 세계 지도: 게임에 든 맵을 실제 값으로 그려 한 장에 놓고, 맵과 맵을 잇는 길을 긋는다.
//   npm run world   →  records/world.png
// 맵의 그림은 게임의 지도(src/art/atlas.ts)와 같다. 길은 맵의 gates와 맞는지 확인하고 그리므로,
// 새 길을 냈는데 여기 LINKS에 없으면 알려 준다. 아직 만들지 않은 곳은 배치도 시안(docs/act1)을 빌린다.

import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { Atlas } from "../src/art/atlas";
import { type MapId, mapOf } from "../src/maps/index";
import { writePNG } from "./png";

type Pt = [number, number];
type Kind = "open" | "find" | "plan" | "late";

/** 세계에 놓는 자리 (칸). 모두 같은 배율이라 크기를 그대로 견줄 수 있다. */
const PLACES: { id: string; at: Pt; size?: Pt; name: string; level: string; note: string; state: "made" | "plan" | "none"; under?: boolean }[] = [
  { id: "wilds", at: [30, 280], name: "트라이보어 길 외곽", level: "레벨 1~2", note: "시작하는 곳 · 동료 후보 다섯", state: "made" },
  { id: "lair", at: [110, 112], name: "크래그모 소굴", level: "레벨 2", note: "들어가는 길 셋", state: "made" },
  { id: "phandalin", at: [470, 312], name: "판달린", level: "거점", note: "로이윈, 웨스트라", state: "made" },
  { id: "manor", at: [500, 528], name: "저택 지하", level: "레벨 3~4", note: "탈리스", state: "made", under: true },
  { id: "forest", at: [330, 62], name: "네버윈터 숲", level: "레벨 3~4", note: "레샤나", state: "made" },
  { id: "castle", at: [866, 80], name: "크래그모 성", level: "레벨 3 안팎", note: "로완, 구름", state: "made" },
  { id: "tor", at: [744, 330], size: [300, 206], name: "와이번 토르 황야", level: "레벨 3~4", note: "볼라 · 다음에 만들 곳", state: "plan" },
  { id: "mine", at: [914, 604], size: [126, 84], name: "파도 메아리 동굴", level: "1막의 결말", note: "아직 없음", state: "none" },
];
/** 맵을 잇는 길. gate는 그 길을 이루는 문들 "맵>맵:조건" (가고 오는 문을 모두 적는다). */
const LINKS: { kind: Kind; line: Pt[]; text?: string; at?: Pt; gate?: string[] }[] = [
  { kind: "open", line: [[382, 401], [430, 432], [477, 428]], text: "바로", at: [430, 450], gate: ["wilds>phandalin:", "phandalin>wilds:"] },
  { kind: "open", line: [[259, 330], [230, 262], [186, 201]], text: "정문", at: [228, 246], gate: ["wilds>lair:", "lair>wilds:"] },
  { kind: "find", line: [[231, 330], [160, 256], [128, 201]], text: "물길 굴", at: [122, 232], gate: ["wilds>lair:sluice_open", "lair>wilds:sluice_open"] },
  { kind: "find", line: [[222, 176], [300, 254], [420, 262], [452, 330], [474, 418]], text: "이틀", at: [372, 262], gate: ["lair>phandalin:castle_name"] },
  { kind: "find", line: [[80, 404], [16, 300], [24, 120], [110, 40], [250, 60], [336, 163]], text: "짐승길", at: [26, 190], gate: ["wilds>forest:high_way", "forest>wilds:"] },
  { kind: "open", line: [[644, 356], [628, 290], [500, 268], [439, 222]], text: "하루", at: [560, 274], gate: ["phandalin>forest:", "forest>phandalin:"] },
  { kind: "find", line: [[644, 361], [720, 286], [790, 214], [876, 184]], text: "사흘 · 자리를 알아야", at: [728, 272], gate: ["phandalin>castle:castle", "castle>phandalin:phandalin_in"] },
  { kind: "open", line: [[566, 323], [556, 420], [562, 531]], text: "뚜껑문", at: [562, 474], gate: ["phandalin>manor:hatch_open", "manor>phandalin:hatch_open"] },
  { kind: "find", line: [[589, 351], [640, 460], [627, 575]], text: "개울 굴", at: [628, 474], gate: ["phandalin>manor:culvert", "manor>phandalin:"] },
  { kind: "find", line: [[642, 431], [686, 520], [627, 601]], text: "마차굴", at: [676, 556], gate: ["phandalin>manor:logs_open", "manor>phandalin:logs_open"] },
  { kind: "find", line: [[565, 150], [700, 92], [820, 88], [929, 121]], text: "숲지기의 길", at: [716, 92], gate: ["forest>castle:warden_way", "castle>forest:warden_way"] },
  { kind: "plan", line: [[645, 424], [700, 452], [744, 471]], text: "들머리", at: [706, 434] },
  { kind: "plan", line: [[330, 464], [390, 600], [520, 668], [740, 660], [840, 600], [866, 536]], text: "몰이꾼의 길", at: [420, 634] },
  { kind: "plan", line: [[1044, 433], [1064, 320], [980, 236], [890, 226], [886, 158]], text: "전쟁길", at: [1000, 252] },
  { kind: "late", line: [[563, 593], [640, 636], [760, 604], [914, 640]], text: "옛 문", at: [700, 622] },
  { kind: "late", line: [[569, 196], [672, 330], [712, 560], [914, 620]], text: "광산 옛길", at: [704, 500] },
];
/** 그림에서 뺀 길: 소굴과 성을 바로 잇는 옛길. */
const LEFT_OUT = ["lair>castle:castle", "castle>lair:"];

const out = resolve("records");
mkdirSync(`${out}/world`, { recursive: true });

// 그린 길과 맵에 적힌 문을 맞춰 본다
const real = new Set<string>(), drawn = new Set([...LINKS.flatMap((l) => l.gate ?? []), ...LEFT_OUT]);
const made = PLACES.filter((p) => p.state === "made");
for (const p of made) {
  const map = mapOf(p.id as MapId);
  for (const g of map.gates ?? []) if (g.to !== p.id && made.some((q) => q.id === g.to)) real.add(`${p.id}>${g.to}:${g.if ?? ""}`);
  const atlas = new Atlas(map);
  while (!atlas.done) atlas.work(1e9, () => 0);
  writePNG(`${out}/world/${p.id}.png`, atlas.pix);
  p.size = [map.w, map.h];
}
for (const g of real) if (!drawn.has(g)) console.log(`지도에 없는 길: ${g}`);
for (const g of drawn) if (!real.has(g)) console.log(`맵에 없는 길: ${g}`);

const W = 1090, H = 716, K = 1.72;
const curve = (p: Pt[]) => p.flatMap((b, i): Pt[] => {
  if (i === p.length - 1) return [b];
  const a = p[Math.max(0, i - 1)], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
  return Array.from({ length: 14 }, (_, k): Pt => { const t = k / 14, q = (m: 0 | 1) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3); return [q(0), q(1)]; });
});
const STYLE: Record<Kind, [string, string, string]> = { open: ["#fff3cf", "", "처음부터 갈 수 있는 길"], find: ["#ffc04a", "16 11", "알아내거나 직접 열어야 하는 길"], plan: ["#7ce0d0", "3 13", "황야를 만들면 생길 길"], late: ["#a79db4", "9 10", "동굴을 만들 때 이을 길"] };
const road = (l: (typeof LINKS)[number]) => {
  const p = curve(l.line).map(([x, y]) => `${(x * K).toFixed(1)},${(y * K).toFixed(1)}`).join(" "), [c, dash] = STYLE[l.kind], end = [l.line[0], l.line[l.line.length - 1]];
  return `<polyline points="${p}" stroke="#0d0b12" stroke-width="12" opacity=".75"/><polyline points="${p}" stroke="${c}" stroke-width="${l.kind === "plan" ? 7 : l.kind === "late" ? 4 : 5.5}" stroke-dasharray="${dash}"/>` + end.map(([x, y]) => `<circle cx="${x * K}" cy="${y * K}" r="7" fill="${c}" stroke="#0d0b12" stroke-width="3"/>`).join("");
};
const box = PLACES.map((p) => {
  const [w, h] = p.size!, css = `left:${p.at[0] * K}px;top:${p.at[1] * K}px;width:${w * K}px;height:${h * K}px`;
  return `<div class="place ${p.state}" style="${css}">${p.state === "made" ? `<img src="world/${p.id}.png">` : p.id === "tor" ? `<img id="tor">` : `<b>?</b>`}</div>`;
}).join("");
const names = PLACES.map((p) => `<div class="name ${p.state}" style="left:${p.at[0] * K}px;top:${(p.at[1] + (p.under ? p.size![1] : 0)) * K + (p.under ? 74 : -8)}px"><h2>${p.name}</h2><p><i>${p.level}</i>${p.note}</p></div>`).join("");
const pills = LINKS.filter((l) => l.text).map((l) => `<div class="pill" style="left:${l.at![0] * K}px;top:${l.at![1] * K}px;color:${STYLE[l.kind][0]}">${l.text}</div>`).join("");

writeFileSync(`${out}/world.html`, `<!DOCTYPE html><html lang="ko"><meta charset="utf-8"><title>1막의 세계 지도</title><style>
*{box-sizing:border-box;margin:0}body{width:${Math.round(W * K)}px;background:#14121a;color:#efe8d8;font-family:"Noto Sans KR","Noto Sans CJK KR",sans-serif}
header{padding:34px 44px 22px}h1{font-size:44px;color:#ffd98a;letter-spacing:-.01em}header p{font-size:25px;margin-top:8px;color:#cfc6b4}
.world{position:relative;width:${W * K}px;height:${H * K}px;overflow:hidden}canvas{image-rendering:pixelated}.world>canvas,.world>svg{position:absolute;inset:0;width:100%;height:100%}svg{fill:none;stroke-linecap:round;stroke-linejoin:round}
.place{position:absolute;border:4px solid #0d0b12;outline:3px solid #c9b27c;overflow:hidden;background:#1c1a24}.place img{width:100%;height:100%;display:block;image-rendering:pixelated}.place.plan{outline:3px dashed #7ce0d0}.place.plan img{filter:saturate(.8) brightness(.78)}
.place.none{outline:3px dashed #8f8798;display:grid;place-items:center}.place.none b{font-size:76px;color:#6d6678}
.name{position:absolute;transform:translateY(-100%);white-space:nowrap;text-shadow:0 0 6px #0d0b12,0 0 6px #0d0b12,0 2px 3px #0d0b12}.name h2{font-size:29px;line-height:1.2;color:#fff}.name.plan h2{color:#9af0e2}.name.none h2{color:#b9b1c4}.name p{font-size:20px;color:#e6dcc6}.name i{font-style:normal;color:#ffd98a;margin-right:10px}
.pill{position:absolute;transform:translate(-50%,-50%);white-space:nowrap;font-size:19px;font-weight:700;padding:3px 11px 4px;border-radius:6px;background:#14121aee}
footer{display:flex;flex-wrap:wrap;gap:14px 40px;padding:26px 44px 32px;font-size:23px}footer span{display:flex;align-items:center;gap:14px}footer svg{position:static;width:70px;height:14px}
</style><header><h1>1막의 세계 지도 (지금까지)</h1><p>맵의 그림은 게임에 든 실제 지도이고, 모두 같은 배율이다. 황야만 고르신 배치도 시안이다.</p></header>
<div class="world"><canvas id="land"></canvas>${box}<svg viewBox="0 0 ${W * K} ${H * K}">${LINKS.map(road).join("")}</svg>${names}${pills}</div>
<footer>${Object.values(STYLE).map(([c, d, n]) => `<span><svg viewBox="0 0 70 14"><path d="M5 7h60" stroke="${c}" stroke-width="6" stroke-dasharray="${d}"/></svg>${n}</span>`).join("")}</footer>
<script>
const c=document.getElementById("land"),w=c.width=${Math.round(W * K / 3)},h=c.height=${Math.round(H * K / 3)},g=c.getContext("2d");
const hash=(x,y)=>{let k=Math.imul(x,374761393)+Math.imul(y,668265263);k=Math.imul(k^(k>>>13),1274126177);return((k^(k>>>16))>>>0)/4294967296};
const noise=(x,y)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,q=y-j,u=f*f*(3-2*f),v=q*q*(3-2*q),l=(a,b,t)=>a+(b-a)*t;return l(l(hash(i,j),hash(i+1,j),u),l(hash(i,j+1),hash(i+1,j+1),u),v)};
const low=["#26302a","#2b362d","#303c30","#364334"],dry=["#38362a","#3e3b2d","#454131","#4b4735"];
for(let y=0;y<h;y++)for(let x=0;x<w;x++){const n=noise(x/46,y/34)*.6+noise(x/12,y/12)*.3+hash(x,y)*.12,r=x/w*.7+y/h*.25+noise(x/70+9,y/60)*.5+(hash(y,x)-.5)*.08>.86?dry:low;g.fillStyle=r[Math.min(3,Math.floor(n*4))];g.fillRect(x,y,1,1)}
const tri=(x,y,s)=>{for(let j=0;j<s;j++){g.fillStyle="#17161c";g.fillRect(x-j-1,y-s+j,j*2+3,1);g.fillStyle=j<s*.3?"#a9a29a":"#6c6668";g.fillRect(x-j,y-s+j,j+1,1);g.fillStyle="#47434b";g.fillRect(x+1,y-s+j,j,1)}};
const tree=(x,y)=>{g.fillStyle="#141a16";g.fillRect(x-2,y-6,5,6);g.fillStyle="#3f5a3c";g.fillRect(x-1,y-5,3,4);g.fillStyle="#56764a";g.fillRect(x-1,y-5,2,2)};
for(let j=0;j<60;j++)for(let i=0;i<90;i++){const x=Math.round(i*7.2+hash(i,j)*6),y=Math.round(j*7.4+hash(j,i)*6),u=x/w,v=y/h,p=hash(i+40,j);if(v<.2+noise(i/5,3)*.1&&(u>.52||u<.3)||u>.78&&v<.36){if(p<.4)tri(x,y,6+Math.round(hash(i,j+9)*8))}else if(u<.62&&p<.3)tree(x,y)}
</script></html>`);

const { chromium } = createRequire(resolve("package.json"))("playwright");
const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width: Math.round(W * K), height: 1500 }, deviceScaleFactor: Number(process.env.DSF ?? 2) });
const draft = await browser.newPage({ viewport: { width: 1600, height: 1400 } });
await draft.goto(`file://${resolve("docs/act1/tor.html")}`);
const tor = await draft.evaluate(() => (document.querySelector("#c canvas") as HTMLCanvasElement).toDataURL());
await page.goto(`file://${out}/world.html`);
await page.evaluate((src: string) => { const i = document.getElementById("tor") as HTMLImageElement; i.src = src; return i.decode(); }, tor);
await page.screenshot({ path: `${out}/world.png`, fullPage: true });
await browser.close();
console.log("records/world.png");
