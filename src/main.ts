import { heroReady } from "./render/hero-model";
import { createAmbushSite } from "./maps/ambush-site";
import { HostSession } from "./net/session";
import { GameView } from "./render/game-view";
import { DT, type EntityState, type InputCmd } from "./sim/types";
import { Bag } from "./ui/bag";
import { Hud } from "./ui/hud";
import { Keys } from "./ui/input";
import { Menu } from "./ui/menu";
import { Overlay } from "./ui/overlay";
import { settings } from "./ui/settings";
import { Sound } from "./ui/sound";
import { SLOTS } from "./ui/spells";

function start(): void {
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const map = createAmbushSite();
  const session = new HostSession(map);
  const view = new GameView(canvas, map);
  const hud = new Hud(document.getElementById("hud")!, map.name);
  const bag = new Bag((item) => session.sendAction({ kind: "equip", item }));
  document.getElementById("hud")!.append(bag.root);
  const keys = new Keys(canvas), menu = new Menu();
  document.getElementById("hud")!.append(menu.root);
  const sound = new Sound();
  const overlay = new Overlay(document.getElementById("marks")!, view);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  let ticks = 0;
  let me: EntityState | null = null, foes: EntityState[] = [];
  /** 시험 도구가 키보드 대신 넣는 조작. */
  let forced: InputCmd | null = null;

  session.onSnapshot = (s) => {
    ticks++;
    view.pushSnapshot(s);
    me = s.entities.find((e) => e.id === session.playerId) ?? null;
    foes = s.entities;
    const kinds = new Map(s.entities.map((e) => [e.id, e.kind]));
    for (const ev of s.events) {
      hud.event(ev, session.playerId);
      overlay.event(ev, session.playerId);
      if (me) sound.event(ev, session.playerId, me, (id) => kinds.get(id));
    }
  };
  session.advance(DT);

  menu.onToggle = (open) => {
    keys.enabled = !open;
    keys.clear();
    session.paused = open;
    if (open) bag.toggle(false);
  };
  menu.solids = { get: () => view.showSolids, set: (on) => (view.showSolids = on) };
  hud.onMenu = () => menu.toggle();
  settings.watch(() => {
    const o = settings.opt;
    sound.level = o.muted ? 0 : o.volume;
    view.postOn = o.post;
    view.shake = o.shake;
    view.dangerPower = o.danger;
    overlay.dice = o.dice;
    if (view.scale !== o.scale) (view.scale = o.scale), view.resize();
    hud.sync();
    bag.sync();
  });

  keys.onAct = (act) => {
    sound.wake();
    if (act === "bag") bag.toggle();
    else if (act === "restart") session.sendAction({ kind: "reset" });
    else if (act === "interact") session.sendAction({ kind: "loot" });
    else if (act === "roll" || act === "jump" || act === "sneak" || act === "parry" || act === "surge" || act === "potion" || act === "draw" || act === "rest") session.sendAction({ kind: act });
  };
  keys.onOther = (code) => {
    sound.wake();
    if (code === "Escape") bag.open ? bag.toggle(false) : menu.toggle(true);
    else if (code.startsWith("Digit")) {
      // 이펙트 시험: 가리키는 자리에 바로 터뜨린다
      const i = Number(code.slice(5)) - 1, p = SLOTS[i] && view.pick(mouse.x, mouse.y);
      if (p) session.sendAction({ kind: "cast", fx: SLOTS[i].fx, x: p.x, z: p.z });
    }
  };
  for (const kind of ["pointermove", "pointerdown"] as const) window.addEventListener(kind, (e) => ((mouse.x = e.clientX), (mouse.y = e.clientY)), true);
  window.addEventListener("resize", () => view.resize());

  const frame = (dt: number) => {
    // 겨눈 자리는 캐릭터의 몸통 높이에서 잰다. 그래야 커서로 적의 몸을 가리킨 대로 맞는다.
    const at = view.aim(mouse.x, mouse.y, (me?.y ?? 0) + 0.4);
    session.sendInput(forced ?? { ...keys.cmd(), ...(at ? { ax: at.x, az: at.z } : {}) });
    const before = ticks;
    session.advance(dt);
    // 짧게 눌렀다 뗀 클릭도 적어도 한 틱은 전한다
    if (ticks !== before) keys.clicked = false;
    if (session.paused) dt = 0;
    view.update(dt, session.alpha, session.playerId);
    overlay.update(dt, session.playerId);
    if (me) hud.update(dt, me, foes), bag.update(me);
  };

  // 속도 표시: 0.5초마다 평균을 낸다
  let frames = 0, busy = 0, since = performance.now();
  const report = (now: number) => {
    const span = now - since;
    if (span < 500) return;
    const s = view.stats(), size = view.size;
    hud.setStats({ fps: (frames * 1000) / span, ms: busy / Math.max(1, frames), w: size.w, h: size.h, zoom: view.zoom, scale: view.scale, post: view.postOn, calls: s.calls, fx: s.fx, props: s.props });
    frames = 0;
    busy = 0;
    since = now;
  };

  document.getElementById("loading")?.remove();

  if (new URLSearchParams(location.search).has("shot")) {
    // 스크린샷 도구용: 스스로 돌지 않고, 밖에서 시키는 만큼만 나아간다
    (window as unknown as { __game: unknown }).__game = {
      step(n: number, dt = DT) {
        for (let i = 0; i < n; i++) frame(dt);
        const t = performance.now();
        view.draw();
        view.renderer.getContext().finish();
        const ms = performance.now() - t, s = view.stats(), size = view.size;
        hud.setStats({ fps: 1000 / ms, ms, w: size.w, h: size.h, zoom: view.zoom, scale: view.scale, post: view.postOn, calls: s.calls, fx: s.fx, props: s.props });
        return { ms, ...s };
      },
      /** 그리지 않고 한 틱만 나아간다. */
      tick: () => frame(DT),
      input(cmd: InputCmd | null) {
        forced = cmd;
      },
      teleport(x: number, z: number) {
        session.world.teleport(session.playerId, x, z);
      },
      floor: (x: number, z: number) => session.world.floor(x, z),
      cast(fx: string, x: number, z: number) {
        session.sendAction({ kind: "cast", fx, x, z });
      },
      /** 적을 치운다 (전투와 상관없는 장면을 찍을 때). */
      peace: () => session.world.fight.clearFoes(),
      world: session.world,
      act(kind: "jump" | "roll" | "draw" | "potion" | "reset" | "surge" | "loot" | "sneak" | "parry" | "rest") {
        session.sendAction({ kind });
      },
      set(o: { post?: boolean; scale?: number; solids?: boolean }) {
        if (o.post !== undefined) view.postOn = o.post;
        if (o.solids !== undefined) view.showSolids = o.solids;
        if (o.scale !== undefined) {
          view.scale = o.scale;
          view.resize();
        }
      },
      /** 3D 모델을 다 읽으면 끝나는 약속. 찍기 전에 기다린다. */
      ready: Promise.all([heroReady(), view.propModels.ready, view.nature.ready]),
      map,
      view,
      menu,
      settings,
    };
    return;
  }

  let last = performance.now();
  const loop = (now: number) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t0 = performance.now();
    frame(dt);
    view.draw();
    busy += performance.now() - t0;
    frames++;
    report(now);
  };
  requestAnimationFrame(loop);
}

// 지형을 그리는 데 1~2초가 걸린다. 안내 글자가 먼저 보이도록 한 박자 쉬고 시작한다.
requestAnimationFrame(() => setTimeout(start, 0));
