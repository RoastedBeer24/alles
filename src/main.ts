import { heroReady } from "./render/hero-model";
import { createAmbushSite } from "./maps/ambush-site";
import { HostSession } from "./net/session";
import { GameView } from "./render/game-view";
import { DEFAULT_HERO, type Hero } from "./sim/hero";
import type { Save } from "./sim/save";
import { gearFor } from "./sim/items";
import { STATS } from "./sim/rules";
import { type Action, DT, type EntityState, type InputCmd, type Snapshot } from "./sim/types";
import { Aim } from "./ui/aim";
import { Bag } from "./ui/bag";
import { Hud } from "./ui/hud";
import { Keys } from "./ui/input";
import { Menu } from "./ui/menu";
import { Overlay } from "./ui/overlay";
import { PartyPanel } from "./ui/party";
import { Keeper } from "./ui/saves";
import { settings, TOUCH } from "./ui/settings";
import { Sound } from "./ui/sound";
import { TalkBox } from "./ui/talk";
import { Title } from "./ui/title";
import { fullscreen, Touch } from "./ui/touch";
import { orders, pies, Wheel } from "./ui/wheel";

/** 메인 화면에서 캐릭터가 서 있는 자리: 야영지의 모닥불 곁. */
const STAGE = { x: 18.3, z: 30.9 };

function start(): void {
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const map = createAmbushSite();
  const shot = new URLSearchParams(location.search).has("shot");
  let session = new HostSession(map);
  const view = new GameView(canvas, map);
  const hud = new Hud(document.getElementById("hud")!, map.name);
  const bag = new Bag((a) => session.sendAction(a));
  document.getElementById("hud")!.append(bag.root);
  const keys = new Keys(canvas), menu = new Menu();
  const send = (a: Action) => {
    if (a.kind === "say") sound.tap("say");
    else if (a.kind === "command" || a.kind === "thrift") sound.tap("command");
    session.sendAction(a);
  };
  const wheel = new Wheel(send, { kind: "interact" }, "행동"), command = new Wheel(send, { kind: "command", order: "focus" }, "지시"), title = new Title();
  const talk = new TalkBox(send, (e, mood) => view.face(e, mood)), party = new PartyPanel(send, (e) => view.face(e)), aim = new Aim(send);
  document.getElementById("hud")!.append(party.root, wheel.root, command.root, aim.root, talk.root, title.root, menu.root);
  const sound = new Sound(), keeper = new Keeper();
  const overlay = new Overlay(document.getElementById("marks")!, view);
  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  /** 시험용 터치 조작. PC에서는 없다. */
  const touch = TOUCH
    ? new Touch(document.getElementById("hud")!, {
        press: (act, x, y) => ((mouse.x = x), (mouse.y = y), keys.onAct(act)),
        release: (act) => keys.onUp(act),
        cancel: () => (aim.cancel(), wheel.close(), command.close()),
        click: () => (sound.wake(), (keys.clicked = true)),
        point: (x, y) => ((mouse.x = x), (mouse.y = y)),
        pick: (x, y) => {
          // 손가락은 굵으므로 화면에서 44픽셀 안의 가장 가까운 상대로 친다
          let best: EntityState | null = null, near = 44;
          for (const { e, x: ex, y: ey, z, seen } of view.shown()) {
            const p = e.id !== session.playerId && seen && !e.lifted && (e.npc || e.kind !== "player") && (e.hp > 0 || e.loot) ? view.project(ex, ey + 0.5, z) : null, d = p ? Math.hypot(p.x - x, p.y - y) : 1e9;
            if (d < near) (near = d), (best = e);
          }
          return best;
        },
      }, () => bag.toggle(), () => menu.toggle(true), () => again())
    : null;
  // 폰은 손을 뗄 때에만 소리를 다시 켤 수 있다 (다른 앱에 다녀오면 멎는다)
  if (touch) (view.shadowSize = 1024), window.addEventListener("touchend", () => title.open || sound.wake());
  let ticks = 0;
  let me: EntityState | null = null, foes: EntityState[] = [], squad: Snapshot["party"] = { order: "free", mark: 0, thrift: true };
  hud.nameOf = (id) => foes.find((e) => e.id === id)?.hero?.name ?? "";
  /** 시험 도구가 키보드 대신 넣는 조작. */
  let forced: InputCmd | null = null;

  const listen = (s: Snapshot) => {
    ticks++;
    view.pushSnapshot(s);
    me = s.entities.find((e) => e.id === session.playerId) ?? null;
    foes = s.entities;
    squad = s.party;
    const kinds = new Map(s.entities.map((e) => [e.id, e.kind]));
    for (const ev of s.events) {
      hud.event(ev, session.playerId);
      overlay.event(ev, session.playerId);
      keeper.event(ev);
      if (me) sound.event(ev, session.playerId, me, (id) => kinds.get(id));
    }
  };
  /** 판을 연다. save가 있으면 거기서 잇는다. */
  const open = (hero: Hero, save: Save | null = null) => {
    session = new HostSession(map, hero, save);
    session.onSnapshot = listen;
    view.clear();
    overlay.clear();
    wheel.close();
    command.close();
    aim.cancel();
    bag.toggle(false);
    keys.clear();
    touch?.clear();
    session.sendAction({ kind: "friendly", on: settings.opt.friendly });
  };
  /** 쓰러졌을 때: 마지막으로 저장된 때로 돌아간다. 저장된 것이 없으면 현장을 처음으로 되돌린다. */
  const again = () => {
    if (!me || me.hp > 0 || title.open) return;
    const save = keeper.last(), hero = title.roster.list[0]?.hero;
    if (!save || !hero) return session.sendAction({ kind: "reset" });
    open(hero, save);
    session.advance(DT);
    hud.tell("되돌아왔다", "싸우기 전으로");
  };
  const gate = () => (keys.enabled = !menu.open && !title.open);
  open(DEFAULT_HERO);
  session.advance(DT);

  menu.onToggle = (open) => {
    gate();
    keys.clear();
    session.paused = open && !title.open;
    if (open) bag.toggle(false), wheel.close(), command.close(), aim.cancel();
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
    party.sync();
    session.sendAction({ kind: "friendly", on: o.friendly });
  });

  // ---- 메인 화면
  const front = () => {
    keeper.flush(session);
    keeper.follow(null);
    menu.playing = false;
    // 메인 화면의 장면: 적이 없는 야영지에 캐릭터만 서 있다
    open(title.roster.list[0]?.hero ?? DEFAULT_HERO);
    session.world.fight.clearFoes();
    session.world.clearFolk();
    session.world.teleport(session.playerId, STAGE.x, STAGE.z);
    document.body.classList.add("titled");
    title.show();
    gate();
  };
  title.onStart = (slot, save) => {
    if (touch) fullscreen();
    title.hide();
    document.body.classList.remove("titled");
    view.stage = null;
    menu.playing = true;
    open(slot.hero, save);
    keeper.follow(slot.id);
    gate();
    session.advance(DT);
    if (save) hud.tell("이어서 떠난다", map.name);
    else session.sendAction({ kind: "wake" });
    sound.wake();
    canvas.focus();
  };
  title.onShow = (hero, how) => {
    const e = session.world.ents.get(session.playerId);
    if (e) (e.hero = hero), (e.gear = how.gear ?? gearFor(hero));
    view.stage = how.making ? { yaw: view.stage?.yaw ?? Math.PI, ...how, zoom: how.near ? 0.15 : 0.32, shift: 0.045, lift: 0.5 } : { yaw: Math.PI + 0.45, armed: false, zoom: 0.45, shift: 0.15, lift: 0.75 };
  };
  title.onTurn = (by) => view.stage && (view.stage.yaw += by);
  title.onOptions = () => menu.toggle(true);
  menu.onHome = front;
  menu.onRestore = () => (me && me.hp > 0 && me.mode === "combat" ? hud.tell("지금은 되돌릴 수 없다", "싸움이 끝난 뒤에 한다") : session.sendAction({ kind: "reset" }));
  menu.saved = () => keeper.says();
  // 창을 닫거나 다른 앱으로 넘어가면 그 자리에서 적는다. 폰에서는 닫혔다고 알려 주지 않을 때가 많다
  window.addEventListener("pagehide", () => keeper.flush(session));
  document.addEventListener("visibilitychange", () => document.hidden && keeper.flush(session));

  // 대화하는 동안에는 숫자로 고르고, 공격이나 점프로 넘긴다. 걷는 키는 눌린 채로 두어 대화가 끝나면 이어 걷는다.
  keys.grab = (code) => {
    if (!me?.talk || title.open) return false;
    sound.wake();
    const b = settings.binds;
    if ([b.up, b.down, b.left, b.right, b.run].includes(code) || code.startsWith("Arrow")) return false;
    if (/^(Digit|Numpad)[1-9]$/.test(code)) talk.choose(Number(code.slice(-1)) - 1);
    else if (code === "Escape") send({ kind: "leave" });
    else if ([b.attack, b.jump, b.interact, "Enter", "Space"].includes(code)) talk.next();
    return true;
  };
  keys.onUp = (act) => {
    if (act === "interact") wheel.release();
    else if (act === "order") command.release();
    else if (act.startsWith("skill") || act === "bonus") aim.release(act);
  };
  keys.onAct = (act) => {
    sound.wake();
    // 휠이 열린 채 공격 단추를 누르면 고른 것을 바로 한다
    for (const w of [wheel, command]) if (w.open && act === "attack") return (keys.clicked = false), w.release();
    if (aim.open && act === "attack") return (keys.clicked = false), aim.release();
    if (aim.open && act === "parry") return aim.cancel();
    hud.tried = act;
    if (act === "bag") bag.toggle();
    else if (act === "restart") again();
    else if (act === "interact") wheel.press(mouse.x, mouse.y);
    else if (act === "order") foes.some((e) => e.bot) && command.press(mouse.x, mouse.y);
    else if (act === "swap") session.sendAction({ kind: "control" });
    else if (act.startsWith("skill") || act === "bonus") aim.press(act);
    else if (act === "roll" || act === "jump" || act === "sneak" || act === "parry" || act === "shove" || act === "flask" || act === "potion" || act === "draw" || act === "rest") session.sendAction({ kind: act });
  };
  keys.onOther = (code) => {
    sound.wake();
    if (code === "Escape") wheel.from ? wheel.close() : command.from ? command.close() : aim.open ? aim.cancel() : bag.open ? bag.toggle(false) : menu.toggle(true);
  };
  window.addEventListener("keydown", (e) => e.code === "Escape" && title.open && !menu.open && title.back());
  for (const kind of ["pointermove", "pointerdown"] as const) window.addEventListener(kind, (e) => touch || ((mouse.x = e.clientX), (mouse.y = e.clientY)), true);
  window.addEventListener("resize", () => view.resize());

  const frame = (dt: number) => {
    // 겨눈 자리는 캐릭터의 몸통 높이에서 잰다. 그래야 커서로 적의 몸을 가리킨 대로 맞는다.
    const held = [wheel, command].find((w) => w.from && w.open), to = held?.from ?? mouse, cmd = touch && me ? touch.cmd(me, foes, keys.clicked, dt) : keys.cmd(), at = touch ? me && touch.point(me, foes, aim.skill) : view.aim(to.x, to.y, (me?.y ?? 0) + 0.4);
    if (held || aim.open) cmd.attack = false;
    if (forced) view.aimAt = forced.ax === undefined ? null : { x: forced.ax, z: forced.az! };
    else view.aimAt = me && !title.open ? (touch ? at : view.aim(to.x, to.y, me.y)) : null;
    session.sendInput(forced ?? { ...cmd, ...(at ? { ax: at.x, az: at.z } : {}) });
    touch?.flush(keys.clicked);
    const before = ticks;
    session.advance(dt);
    // 짧게 눌렀다 뗀 클릭도 적어도 한 틱은 전한다
    if (ticks !== before) keys.clicked = false;
    if (session.paused) dt = 0;
    else keeper.update(dt, session);
    if (me && !title.open) {
      const spot = forced?.ax !== undefined ? { x: forced.ax, z: forced.az! } : at;
      aim.update(me, foes, spot, forced ?? cmd, mouse);
    }
    if (touch && me) touch.update(!title.open && !menu.open && !bag.open && !me.talk, me, foes, aim.open);
    view.plan = title.open ? null : (aim.plan ?? (touch?.target && !me?.talk ? { shapes: [], on: [{ id: touch.target, friend: false, good: false }], lost: false, tint: "#ffe08a" } : null));
    view.talkTo = me?.talk && !title.open ? me.talk.to : null;
    const line = title.open ? null : me?.talk?.line, teller = line && line.by !== "n" ? [...session.world.ents.values()].find((e) => e.who === line.by) : null;
    view.speaking = line && teller ? { id: teller.id, mood: line.mood } : null;
    view.update(dt, session.alpha, session.playerId);
    if (title.open) return;
    overlay.update(dt, session.playerId);
    if (me) hud.update(dt, me, foes), bag.update(me, foes.filter((e) => e.kind === "player" && !e.npc)), wheel.update(me, mouse, () => pies(me!)), command.update(me, mouse, () => orders(squad)), party.update(me, foes, squad), talk.update(dt, me, foes);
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

  if (shot) {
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
      peace: () => (session.world.fight.clearFoes(), session.world.clearFolk()),
      get world() {
        return session.world;
      },
      act(a: Action["kind"] | Action) {
        session.sendAction(typeof a === "string" ? ({ kind: a } as Action) : a);
      },
      /** 이 캐릭터로 새 판을 연다. */
      play: (h: Partial<Hero>) => (open({ ...DEFAULT_HERO, ...h }), session.advance(DT)),
      front,
      keeper,
      title,
      wheel,
      command,
      aim,
      talk,
      bag,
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
      sound,
      STATS,
    };
    return;
  }

  front();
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
