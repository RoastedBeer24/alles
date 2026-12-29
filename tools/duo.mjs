// 창 두 개로 2인 플레이를 처음부터 끝까지 해 본다: 방 열기, 없는 방, 들어가기, 함께 싸우기, 쓰러지기, 호스트가 나가기.
//   npx vite build && node tools/duo.mjs          같은 브라우저의 두 창
//   npx vite build && node tools/duo.mjs --room   아티팩트의 room을 흉내 낸 통로 (4KB, 초당 40번, 3% 유실)
// 그림은 records/duo/에 남는다.
import { spawn } from "node:child_process";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";

const { chromium } = createRequire(import.meta.url)("playwright");
const ROOM = process.argv.includes("--room"), PORT = ROOM ? 4191 : 4190, U = `http://localhost:${PORT}/?shot`, S = "records/duo/", WAIT = ROOM ? 33 : 4;
mkdirSync(S, { recursive: true });
const srv=spawn(process.execPath,["node_modules/vite/bin/vite.js","preview","--port",String(PORT),"--strictPort"],{stdio:"ignore"}); process.on("exit",()=>srv.kill());
for(let i=0;i<100;i++){ if(await fetch(U).then(r=>r.ok,()=>false)) break; await new Promise(r=>setTimeout(r,100)); }
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; worker-src 'self' blob:";
const br=await chromium.launch({args:["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]});
const heroes=[{name:"아렌",race:"human",cls:"fighter",sex:"m",back:"soldier",role:"guard",abil:{str:16,dex:14,con:15,int:10,wis:12,cha:8},id:"aaaa1"},{name:"미라",race:"elf",cls:"wizard",sex:"f",back:"folk",role:"guard",abil:{str:8,dex:14,con:14,int:17,wis:12,cha:10},id:"bbbb2"}];
const c=await br.newContext({viewport:{width:1100,height:680}}); const errs=[];
await c.addInitScript(l=>{ if(!localStorage.getItem("alles.heroes.1")) localStorage.setItem("alles.heroes.1",JSON.stringify(l)); },heroes);
await c.route("**/*",async r=>{ const res=await r.fetch(); await r.fulfill({response:res,headers:{...res.headers(),"content-security-policy":CSP}}); });
if(ROOM) await c.addInitScript(()=>{ window.BroadcastChannel=class extends BroadcastChannel{ constructor(n){ if(n.startsWith("alles.room.")) throw new Error("막음"); super(n);} };
 const S=window.__stat={emit:0,drop:0,big:0,bytes:0,pres:0,presMax:0}; window.claude={use:async n=>{ if(n!=="room") return null; await new Promise(r=>setTimeout(r,120)); return {join:async name=>{ const me=Math.random().toString(36).slice(2), ch=new BroadcastChannel("mock."+name), on=[], pf=[], peers=new Map(); let mine={}, tok=80, at=performance.now();
  const lat=()=>new Promise(r=>setTimeout(r,20+Math.random()*40)); const fire=()=>pf.forEach(f=>f({peers:[{peer:me,sameTab:true,presence:mine},...peers].map(p=>Array.isArray(p)?{peer:p[0],sameTab:false,presence:p[1]}:p)}));
  ch.onmessage=e=>{ const m=e.data; if(m.p){ peers.set(m.from,m.p); fire(); } else if(m.t) on.filter(o=>o[0]===m.t).forEach(o=>o[1]({peer:m.from,sameTab:false,data:m.d})); else if(m.bye){ peers.delete(m.from); fire(); } };
  return { on:(t,f)=>(on.push([t,f]),()=>{}), onPeers:f=>(pf.push(f),fire(),()=>{}), leave:async()=>{ ch.postMessage({from:me,bye:1}); ch.close(); },
   presence:async p=>{ const j=JSON.stringify({...mine,...p}).length; S.pres++; S.presMax=Math.max(S.presMax,j); if(j>4096) throw new Error("big"); mine={...mine,...p}; await lat(); try{ch.postMessage({from:me,p:mine})}catch{} },
   emit:async(t,d)=>{ const n=performance.now(); tok=Math.min(80,tok+(n-at)/1000*40); at=n; const j=JSON.stringify(d).length; S.bytes+=j; if(j>4096){S.big++; throw new Error("big");} if(tok<1){S.drop++; throw new Error("rate");} tok--; S.emit++; await lat(); if(Math.random()<0.03) return; try{ch.postMessage({from:me,t,d})}catch{} } }; }}; }}; });
const open=async n=>{ const p=await c.newPage(); p.on("pageerror",e=>errs.push(n+": "+e)); p.on("console",m=>m.type()==="error"&&errs.push(n+": "+m.text())); await p.goto(U); await p.waitForFunction(()=>window.__game,null,{timeout:60000}); await p.evaluate(()=>window.__game.ready); return p; };
const [a,b]=await Promise.all([open("호스트"),open("손님")]);
const run=(n,...ps)=>Promise.all((ps.length?ps:[a,b]).map(p=>p.evaluate(async([n,WAIT])=>{ for(let i=0;i<n;i++){ window.__game.tick(); await new Promise(r=>setTimeout(r,WAIT)); } },[n,WAIT])));
const shot=async(p,f)=>{ await p.evaluate(()=>window.__game.step(1)); await p.screenshot({path:S+f}); };
const tap=(p,t)=>p.getByText(t,{exact:true}).first().click({timeout:8000});
const info=p=>p.evaluate(()=>{ const g=window.__game,s=g.session; return {id:s.playerId, names:[...g.view.shown()].filter(q=>q.e.kind==="player"&&!q.e.npc).map(q=>`${q.e.hero.name}#${q.e.id}(${q.x.toFixed(1)},${q.z.toFixed(1)}) ${q.e.hp}/${q.e.maxHp} ${q.e.mode}`)}; });
await a.evaluate(()=>window.__game.front()); await b.evaluate(()=>window.__game.front()); await run(3);
await a.locator("button.main").click(); await run(5,a); await a.keyboard.press("Escape"); await run(5,a);
for(let i=0;i<4;i++){ await a.keyboard.press("Escape"); await run(4,a); if(await a.evaluate(()=>!document.body.classList.contains("talking"))) break; }
await a.evaluate(()=>window.__game.menu.open||window.__game.menu.toggle(true)); await tap(a,"함께"); await shot(a,"1-solo.png"); await tap(a,"방 열기"); await a.waitForTimeout(ROOM?1700:150); await shot(a,"2-open.png");
const code=await a.evaluate(()=>window.__game.host.code); console.log("방",code,"멈춤",await a.evaluate(()=>window.__game.session.paused));
await tap(b,"친구의 판에 들어가기"); await run(2,b); await b.locator(".door input").fill("999999"); await tap(b,"들어가기"); await run(480,b); await shot(b,"3-none.png"); console.log("없는 방:",await b.locator(".news").innerText());
await b.locator(".door input").fill(code.slice(0,3)+" "+code.slice(3)); await b.locator(".bring button",{hasText:"미라"}).click(); await shot(b,"4-pick.png"); await tap(b,"들어가기");
await run(40); console.log("이어짐",await info(a),await info(b),"멈춤",await a.evaluate(()=>window.__game.session.paused)); await shot(a,"5-host-menu.png"); await a.evaluate(()=>window.__game.menu.toggle(false)); await run(20);
await Promise.all([shot(a,"6-a.png"),shot(b,"6-b.png")]);
// 다른 맵으로 떠났다가 돌아온다. 손님도 따라 옮겨야 한다
for(const to of ["ambush","wilds","ambush"]){
  await a.evaluate(to=>{ const g=window.__game,w=g.world,me=w.ents.get(g.session.playerId),at=to==="wilds"?{x:52,z:176.5,yaw:0}:{x:20,z:23.5,yaw:0}; w.map.gates=[{x:me.x,z:me.z,r:2,to,at,label:"떠나기"}]; w.act(me.id,{kind:"interact"}); },to);
  for(let i=0;i<60;i++){ await run(10); if((await Promise.all([a,b].map(p=>p.evaluate(to=>window.__game.map.id===to&&!document.getElementById("veil").className,to)))).every(Boolean)) break; }
  await run(20); console.log("옮김",to,await info(a),await info(b)); await shot(a,`6-${to}-a.png`); await shot(b,`6-${to}-b.png`);
}
// 임무 기록과 지도는 손님에게도 같은 것이 보인다
await a.evaluate(()=>window.__game.world.party.flags.add("tomben_met")); await run(30);
const book=p=>p.evaluate(()=>{ const g=window.__game; g.book.toggle("임무",true); g.step(2); const t=[...document.querySelectorAll(".quests .names button")].map(e=>e.firstChild.textContent).join(); g.book.toggle("지도",true); g.step(2); const m=g.book.sheet.text; g.book.close(); return [t,m]; });
{ const [p,q]=await Promise.all([book(a),book(b)]); console.log("임무와 지도",q[0]===p[0]&&q[0].includes("일주일에")&&q[1]===p[1]?"같다":"다르다: "+p[0]+" / "+q[0],await b.locator(".cards").innerText()); if(q[0]!==p[0]||!q[1]||q[1]!==p[1]) errs.push("임무나 지도가 다르다"); }
await b.evaluate(()=>window.__game.menu.toggle(true)); await tap(b,"함께"); await shot(b,"7-guest-menu.png"); await b.evaluate(()=>window.__game.menu.toggle(false));
// 함께 싸우기
await a.evaluate(()=>{const g=window.__game,w=g.world,me=w.ents.get(g.session.playerId),o=w.party.all().find(e=>e.seat); const f=[...w.ents.values()].filter(e=>e.mind).sort((p,q)=>Math.hypot(p.x-20,p.z-26)-Math.hypot(q.x-20,q.z-26))[0]; w.teleport(me.id,f.x-2,f.z+1.5); w.teleport(o.id,f.x+1.8,f.z+2); w.fight.engage(f.mind.group,me,false); g.foe=f.id;});
const aim=p=>p.evaluate(()=>{const g=window.__game,l=[...g.view.shown()],me=l.find(q=>q.e.id===g.session.playerId); const f=l.filter(q=>q.e.kind!=="player"&&!q.e.npc&&q.e.hp>0).sort((x,y)=>Math.hypot(x.x-me.x,x.z-me.z)-Math.hypot(y.x-me.x,y.z-me.z))[0]; if(!f) return g.input(null); const dx=f.x-me.x,dz=f.z-me.z,d=Math.hypot(dx,dz); g.input({mx:d>1.1?dx/d:0,mz:d>1.1?dz/d:0,run:false,attack:true,ax:f.x,az:f.z}); });
await run(14); await b.evaluate(()=>window.__game.act({kind:"skill",n:1}));
for(let i=0;i<14;i++){ await Promise.all([aim(a),aim(b)]); await run(10); if(i===2) await Promise.all([shot(a,"8-a.png"),shot(b,"8-b.png")]); }
if(ROOM) console.log("보낸 양",await a.evaluate(()=>window.__stat),await b.evaluate(()=>window.__stat));
console.log("싸움",await info(a),await info(b));
// 손님이 쓰러짐
await a.evaluate(()=>{const w=window.__game.world,o=w.party.all().find(e=>e.seat); o.hp=0; w.fight.fell(o);}); await a.evaluate(()=>window.__game.input({mx:0,mz:0,run:false})); await b.evaluate(()=>window.__game.input(null)); await run(12); await b.keyboard.press("r"); await run(2); await Promise.all([shot(a,"9-a.png"),shot(b,"9-b.png")]);
await a.close({runBeforeUnload:false}); await run(30,b); console.log("호스트가 닫힌 뒤:",await b.evaluate(()=>[document.body.className,document.querySelector(".news")?.textContent])); await shot(b,"10-b.png");
console.log("오류",errs); await br.close(); process.exit(0);
