import { PEOPLE } from "./story/cast";
import { heroReady } from "./render/hero-model";
import { onPackTrouble } from "./render/pack";
import { FIRST, type MapId, mapName, mapOf } from "./maps";
import { GuestSession } from "./net/guest";
import { Host } from "./net/host";
import { pulse } from "./net/pulse";
import { HostSession, type Session } from "./net/session";
import { newCode, OPENERS } from "./net/wire";
import { type Cloud, CLOUDY, startCloud } from "./cloud/cloud";
import { GameView } from "./render/game-view";
import { DEFAULT_HERO, type Hero } from "./sim/hero";
import { camped, moved, type Save, turnTo } from "./sim/save";
import { gearFor, ITEMS } from "./sim/items";
import { STATS, THROW } from "./sim/rules";
import { wildNear } from "./sim/boulders";
import { type Action, DT, type EntityState, type InputCmd, type Snapshot } from "./sim/types";
import { Aim } from "./ui/aim";
import { Away } from "./ui/away";
import { Bag } from "./ui/bag";
import { Shop } from "./ui/shop";
import { Supper } from "./ui/supper";
import { Book } from "./ui/book";
import { Hud } from "./ui/hud";
import { Keys } from "./ui/input";
import { Menu } from "./ui/menu";
import { Minimap } from "./ui/minimap";
import { Overlay } from "./ui/overlay";
import { PartyPanel } from "./ui/party";
import { LogPanel } from "./ui/log";
import { Keeper } from "./ui/saves";
import { settings, TOUCH, VIEW } from "./ui/settings";
import { Sound } from "./ui/sound";
import { TalkBox } from "./ui/talk";
import { Title } from "./ui/title";
import { fullscreen, guard } from "./ui/shield";
import { Touch } from "./ui/touch";
import { Guide } from "./ui/guide";
import { Muse } from "./ui/muse";
import { TellBox } from "./ui/tell";
import { startScale, ui } from "./ui/scale";
import { Veil } from "./ui/veil";
import { orders, pies, Wheel } from "./ui/wheel";

/** 메인 화면에서 캐릭터가 서 있는 자리: 야영지(maps/camp.ts)의 모닥불 곁. */
const STAGE = { map: "camp", x: 22.5, z: 20.9 } as const;

function start(): void {
  startScale(TOUCH, settings.opt.size);
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const shot = new URLSearchParams(location.search).has("shot");
  /** 이 브라우저가 돌리는 월드. 남의 판에 들어가 있는 동안에는 쉰다. */
  let home = new HostSession(mapOf(shot ? FIRST : STAGE.map));
  let session: Session = home;
  /** 열어 둔 방, 그리고 들어갈 방을 찾는 중인 세션. */
  let host: Host | null = null, knock: GuestSession | null = null;
  /** 로그인과 서버 저장. 주소로 여는 판에만 있다. */
  let cloud: Cloud | null = null;
  const ways = () => [...OPENERS, ...(cloud?.openers ?? [])];
  const view = new GameView(canvas, session.map), veil = new Veil(), tells = new TellBox(), guide = new Guide();
  const hud = new Hud(document.getElementById("hud")!);
  const bag = new Bag((a) => session.sendAction(a));
  const supper = new Supper((a) => session.sendAction(a)), shop = new Shop((a) => session.sendAction(a));
  const book = new Book((to) => (book.close(), session.sendAction({ kind: "trek", to }))), mini = new Minimap((tab, quest) => (bag.toggle(false), book.show(tab, quest)), () => sound.tap("notice"));
  mini.root.append(guide.root);
  document.getElementById("hud")!.append(mini.root, tells.root, bag.root, supper.root, shop.root, book.root);
  const keys = new Keys(canvas), muse = new Muse(), menu = new Menu(muse);
  const send = (a: Action) => {
    if (a.kind === "say") sound.tap("say");
    else if (a.kind === "command" || a.kind === "thrift") sound.tap("command");
    session.sendAction(a);
  };
  const wheel = new Wheel((a) => send(TOUCH && a.kind === "interact" && !me?.hold && (me?.near?.does === "grab" || me?.near?.does === "hoist") ? { kind: "grab" } : a), { kind: "interact" }, "행동"), command = new Wheel(send, { kind: "command", order: "focus" }, "지시"), title = new Title();
  const talk = new TalkBox(send, { log: () => past.toggle(), speak: (who, text, at, mood) => sound.speak(who, text, at, mood) }), past = new LogPanel(), party = new PartyPanel(send, (e) => view.face(e)), aim = new Aim(send);
  document.getElementById("hud")!.append(party.root, wheel.root, command.root, aim.root, talk.root, past.root, title.root, menu.root);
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
            const p = e.id !== session.playerId && seen && !e.lifted && (e.npc || e.foe) && (e.hp > 0 || e.loot) ? view.project(ex, ey + 0.5, z) : null, d = p ? Math.hypot(p.x - x, p.y - y) : 1e9;
            if (d < near) (near = d), (best = e);
          }
          return best;
        },
      }, () => bag.toggle(), () => menu.toggle(true), () => again())
    : null;
  // 폰은 손을 뗄 때에만 소리를 다시 켤 수 있다 (다른 앱에 다녀오면 멎는다)
  if (touch) (view.shadowSize = 1024), window.addEventListener("touchend", () => title.open || sound.wake());
  let ticks = 0, lying = 0;
  let history: Snapshot["log"] = [], tale: Snapshot["book"] = { tale: [], goals: [], realm: [], trek: [] }, chart = "", bonds: Snapshot["bonds"] = { seats: [], people: [], talk: [], ties: [] };
  /** 밤 장면을 넘길지는 새 판마다 다시 알린다. */
  let hushed: unknown[] = [];
  /** 손님으로 들어와 있을 때, 나 말고 함께하는 사람들의 이름. */
  let mates: string[] | null = null;
  let me: EntityState | null = null, foes: EntityState[] = [], squad: Snapshot["party"] = { order: "free", mark: 0, thrift: true, night: null, set: [], out: [], told: [], rack: [], gale: 0, tide: 0, dark: false };
  hud.nameOf = (id) => foes.find((e) => e.id === id)?.hero?.name ?? "";
  /** 시험 도구가 키보드 대신 넣는 조작. */
  let forced: InputCmd | null = null;

  const listen = (s: Snapshot) => {
    ticks++;
    // 창이 가려진 동안에는 이펙트와 소리를 쌓아 두지 않는다
    const events = document.hidden ? [] : s.events;
    view.pushSnapshot({ ...s, events });
    const spoke = !!me?.talk;
    me = s.entities.find((e) => e.id === session.playerId) ?? null;
    // 이야기가 시작되면 펼쳐 둔 창을 접는다. 그대로 두면 대화를 가린다
    if (me?.talk && !spoke) bag.toggle(false), book.close();
    foes = s.entities;
    squad = s.party;
    hud.waits = squad.order === "hold" && s.entities.some((e) => e.bot);
    history = s.log;
    tale = s.book;
    bonds = s.bonds;
    if (me && (hushed[0] !== session || hushed[1] !== session.map || hushed[2] !== settings.opt.tame)) (hushed = [session, session.map, settings.opt.tame]), session.sendAction({ kind: "tame", on: settings.opt.tame });
    // 셋 이상이 함께하면, 방을 연 사람이 아닌 이도 누가 들고 났는지 안다
    if (session === home) mates = null;
    else {
      const now = s.entities.filter((e) => !e.foe && !e.npc && !e.who && e.id !== session.playerId).map((e) => e.hero!.name), come = mates && now.find((n) => !mates!.includes(n)), gone = mates?.find((n) => !now.includes(n));
      if (come) hud.tell(`${come} 합류`, "함께하는 사람이 들어왔다");
      else if (gone) hud.tell(`${gone} 떠남`, "다시 들어오면 이어서 한다");
      mates = now;
    }
    chart = s.chart;
    view.sky = s.party.night?.dawn ? "dawn" : s.party.dark ? "night" : (session.map.sky ?? "dusk");
    veil.night(s.party.night);
    // 함께 온 사람이 모두 누워야 밤이 된다
    const [lain, need] = s.party.night?.abed ?? [0, 0];
    if (lain !== lying && lain > 0 && lain < need) hud.tell("잠자리에 들었다", `${need}명 가운데 ${lain}명이 누웠다 · 모두 누우면 밤이 된다`);
    lying = lain;
    const kinds = new Map(s.entities.map((e) => [e.id, e.kind]));
    for (const ev of s.events) keeper.event(ev);
    for (const ev of s.events) if (ev.kind === "travel") depart(ev.gate);
    for (const ev of events) {
      if (ev.kind === "trek") {
        // 걸어간 동안을 어둠으로 덮는다
        const s = session;
        veil.shut(ev.name || session.map.name);
        setTimeout(() => void view.whole().then(() => session === s && veil.lift()), 900);
        if (ev.cut) hud.tell("길목에서 멈췄다", "앞이 조용하지 않다");
      }
      if (ev.kind === "supper" && ev.by === session.playerId) bag.toggle(false), book.close(), supper.toggle(true);
      if (ev.kind === "shop" && ev.by === session.playerId) bag.toggle(false), book.close(), shop.show(ev.shop, ev.wares, ev.hot);
      if (ev.kind === "tell" && ev.by === session.playerId) tells.push(ev);
      mini.event(ev, session.playerId);
      hud.event(ev, session.playerId);
      overlay.event(ev, session.playerId);
      if (me) sound.event(ev, session.playerId, me, (id) => kinds.get(id));
    }
  };
  /** 판을 연다. save가 있으면 거기서 잇는다. own은 하는 사람의 캐릭터 id, at은 판을 열 맵. */
  const open = (hero: Hero | undefined, save: Save | null = null, own = "", at: MapId = save?.at ?? FIRST) => {
    const guests = host?.heroes();
    session = home = new HostSession(mapOf(at), hero, save, own);
    home.onSnapshot = (s) => (host?.push(s), listen(s), muse.watch(home.world.chat, scene));
    if (guests) host!.bind(home, guests);
    hud.guest = false;
    clean();
    session.sendAction({ kind: "friendly", on: settings.opt.friendly });
  };
  /** 손님이 받은 새 판의 수. */
  let fresh = 0;
  /** 문밖으로 나섰다. 화면을 어둡게 하고, 판을 연 쪽이 다음 맵에 새 판을 세운다. */
  let leaving: Session | null = null;
  const depart = (gate: number) => {
    const g = session.map.gates?.[gate], from = session;
    // 두 사람이 함께 누르거나 잇달아 눌렀다. 두 번 떠나면 왔던 자리로 되돌아온다
    if ((!g && gate >= 0) || leaving === from) return;
    leaving = from;
    if (!host?.guests.length) home.paused = session === home;
    void veil.drop(g ? (g.stay ? g.label : mapName(g.to)) : !session.map.camp ? mapName("camp") : session === home ? mapName(home.world.back?.at ?? FIRST) : "왔던 길로").then(() => {
      leaving = null;
      // 어두워지는 사이에 다른 판으로 바뀌었으면 떠날 까닭이 없다
      if (session !== from) return void view.whole().then(() => veil.lift());
      if (session !== home) {
        // 판을 연 쪽이 그사이에 길을 접었으면 새 판이 오지 않는다. 가린 채로 두지 않는다
        const s = session, was = fresh;
        return void setTimeout(() => session === s && fresh === was && veil.lift(), 2500);
      }
      // 뛰어오르거나 물건을 내려놓던 중이면 가라앉기를 기다린다
      home.paused = false;
      for (let i = 0; i < 60 && !home.world.party.all().some((e) => e.talk) && !home.save(); i++) home.advance(DT);
      const now = home.save(), next = now && (g ? moved(now, g) : camped(now));
      if (!next) return hold(), veil.lift();
      open(undefined, next, home.own);
      session.advance(DT);
      // 어두워지는 사이에 설정을 열었을 수 있다
      hold();
      keeper.flush(home);
    });
  };
  /** 동료의 한마디에 알려 줄 형편. 사람이 지은 이름은 넣지 않는다. */
  const scene = () => ({ place: session.map.name, hurt: home.world.party.all().filter((e) => e.hp < e.maxHp * 0.35).map((e) => (e.who ? PEOPLE[e.who].name : "주인공")) });
  const reveal = () => canvas.classList.remove("dim");
  /** 화면에 남은 것을 치운다. */
  const clean = () => {
    view.clear();
    // 다른 맵으로 옮겼으면 땅부터 새로 세우고, 다 갖춰질 때까지 가려 둔다
    if (view.map !== session.map) {
      const at = session instanceof HostSession ? session.world.ents.get(session.playerId) : undefined;
      reveal();
      veil.shut(mapName(session.map.id));
      view.load(session.map, at);
      hud.where = session.map.name;
    }
    // 기다리는 사이에 또 다른 맵으로 옮겼으면, 걷는 일은 뒤에 부른 쪽이 맡는다
    const map = view.map;
    if (veil.down) void view.whole().then(() => view.map === map && veil.lift());
    overlay.clear();
    tells.clear();
    wheel.close();
    command.close();
    aim.cancel();
    bag.toggle(false);
    supper.toggle(false);
    shop.close();
    book.close();
    mini.clear();
    past.toggle(false);
    keys.clear();
    touch?.clear();
  };
  /** 쓰러졌을 때: 마지막으로 저장된 때로 돌아간다. 저장된 것이 없으면 현장을 처음으로 되돌린다. */
  const again = () => {
    if (!me || me.hp > 0 || title.open) return;
    if (session !== home) return hud.tell("되돌릴 수 없다", "판을 연 사람이 정한다");
    if (host?.guests.some((g) => (home.world.ents.get(g.id)?.hp ?? 0) > 0)) return hud.tell("아직 싸우는 사람이 있다", "모두 쓰러졌을 때 되돌린다");
    const last = keeper.last(), own = home.own, hero = (title.roster.list.find((s) => s.id === own) ?? title.roster.list[0])?.hero, save = last && turnTo(last, own, own);
    if (!save || !hero) return session.sendAction({ kind: "reset" });
    open(hero, save, own);
    session.advance(DT);
    hud.tell("되돌아왔다", "싸우기 전으로");
  };
  const gate = () => (keys.enabled = !menu.open && !title.open);
  hud.where = session.map.name;
  open(DEFAULT_HERO, null, "", shot ? FIRST : STAGE.map);
  session.advance(DT);

  /** 설정을 여는 동안 멈춘다. 함께하는 사람이 있으면 멈추지 않는다. */
  const hold = () => {
    if (host?.guests.length) away.set(false);
    home.paused = (menu.open || away.on) && !title.open && !host?.guests.length;
  };
  /** 혼자 하다가 다른 창으로 나갔다. 이야기하는 동안에는 어차피 기다려 준다. */
  const away: Away = new Away(() => !shot && session === home && !title.open && !menu.open && !me?.talk && !host?.guests.length, () => hold());
  document.getElementById("hud")!.append(away.root);
  menu.onToggle = (open) => {
    gate();
    keys.clear();
    hold();
    if (open) bag.toggle(false), supper.toggle(false), shop.close(), book.close(), past.toggle(false), wheel.close(), command.close(), aim.cancel();
  };
  menu.solids = { get: () => view.showSolids, set: (on) => (view.showSolids = on) };
  hud.onMenu = () => menu.toggle();
  hud.onGrow = () => bag.grow(session.playerId);
  settings.watch(() => {
    const o = settings.opt;
    sound.level = o.muted ? 0 : o.volume;
    sound.voice = o.muted || !o.voiced ? 0 : o.voice;
    talk.sync();
    view.postOn = o.post;
    view.shake = o.shake;
    view.dangerPower = o.danger;
    overlay.dice = o.dice;
    view.range = Math.max(VIEW.near, Math.min(VIEW.far, o.view));
    ui.set(o.size);
    document.documentElement.style.setProperty("--w", String(o.words));
    view.uiScale = ui.k;
    if (view.scale !== o.scale) (view.scale = o.scale), view.resize();
    hud.sync();
    bag.sync();
    book.sync();
    party.sync();
    session.sendAction({ kind: "friendly", on: o.friendly });
  });

  // ---- 메인 화면
  const front = (news = "") => {
    if (session === home) keeper.flush(home);
    else (session as GuestSession).leave();
    shut();
    cloud?.wrote(true);
    cloud?.release();
    void cloud?.sync();
    keeper.follow(null);
    menu.playing = false;
    // 메인 화면의 장면: 적이 없는 야영지에 캐릭터만 서 있다
    open(title.roster.list[0]?.hero ?? DEFAULT_HERO, null, "", STAGE.map);
    home.world.fight.clearFoes();
    home.world.clearFolk();
    home.world.teleport(home.playerId, STAGE.x, STAGE.z);
    document.body.classList.add("titled");
    hud.hush(0);
    title.show(news);
    gate();
  };

  // ---- 함께하기
  const shut = () => (host?.close(), host && cloud?.opened(""), (host = null), hold());
  menu.room = {
    state: () => ({ role: session !== home ? "guest" : host ? "host" : "solo", code: host?.code ?? "", ways: host?.ways ?? [], names: session !== home ? foes.filter((e) => !e.foe && !e.npc && !e.who && e.id !== session.playerId).map((e) => e.hero!.name) : (host?.guests.map((g) => g.name) ?? []) }),
    open: () => {
      host = new Host(home, newCode(), ways());
      cloud?.opened(host.code);
      host.onGuest = (name, come, key, uid) => {
        if (come) cloud?.share(uid, key);
        hud.tell(come ? `${name} 합류` : `${name} 떠남`, come ? "함께하는 사람이 들어왔다" : "다시 들어오면 이어서 한다");
        hold();
        menu.refresh();
      };
      // 통로가 열리는 데 시간이 걸린다
      for (const ms of [50, 1500, 5000, 15000]) setTimeout(() => menu.refresh(), ms);
    },
    close: shut,
  };
  const WHY = { none: "그 번호의 방에서 대답이 없다. 번호를 확인하고, 방이 아직 열려 있는지 물어본다.", full: "방이 이미 찼다.", old: "서로 다른 판의 게임이다. 두 쪽 모두 페이지를 새로 고친다.", closed: "방이 닫혔다.", same: "그 캐릭터는 이미 이 판에 있다. 다른 캐릭터를 고른다.", lost: "연결이 끊겼다. 같은 캐릭터로 다시 들어가면 이어진다." };
  title.onJoin = (slot, code) => {
    knock?.leave();
    knock = null;
    if (!slot) return;
    const g = (knock = new GuestSession(session.map, slot.id, slot.hero, code, ways(), cloud?.uid));
    g.onSnapshot = listen;
    g.onFresh = () => {
      if (session !== g) {
        // 첫 장면이 왔다. 메인 화면을 걷고 들어간다
        knock = null;
        title.roster.use(slot);
        begin();
        session = g;
        hud.guest = true;
      } else if (view.map.id === session.map.id) hud.tell("되돌아왔다", "싸우기 전으로");
      fresh++;
      hushed = [];
      clean();
    };
    g.onState = (state, why) => {
      if (state === "on") return hud.tell("함께 떠난다", `${menu.room.state().names[0] ?? "친구"}의 판`);
      if (session === g) return front(WHY[why]);
      knock = null;
      title.failed(WHY[why]);
    };
  };
  pulse((dt) => {
    if (session === home && !host?.guests.length) return knock?.advance(dt);
    session.sendInput({ mx: 0, mz: 0, run: false });
    session.advance(dt);
  });

  /** 메인 화면을 걷고 놀기 시작한다. */
  const begin = () => {
    if (touch || settings.opt.full) fullscreen();
    title.hide();
    mini.forget();
    book.forget();
    bag.forget();
    document.body.classList.remove("titled");
    view.stage = null;
    menu.playing = true;
    gate();
    sound.wake();
    canvas.focus();
  };
  title.onStart = (slot, game, save) => {
    begin();
    open(slot.hero, save, slot.id);
    keeper.follow(game);
    session.advance(DT);
    if (save) hud.tell("이어서 떠난다", session.map.name);
    else session.sendAction({ kind: "wake" });
  };
  title.onShow = (hero, how) => {
    const e = home.world.ents.get(home.playerId);
    if (e) (e.hero = hero), (e.gear = how.gear ?? gearFor(hero));
    view.stage = how.making ? { yaw: view.stage?.yaw ?? Math.PI, ...how, zoom: how.near ? 0.15 : 0.32, shift: 0.045, lift: 0.5 } : { yaw: Math.PI + 0.45, armed: false, zoom: 0.45, shift: 0.15, lift: 0.75 };
  };
  title.onTurn = (by) => view.stage && (view.stage.yaw += by);
  title.onOptions = () => menu.toggle(true);
  menu.onHome = () => front();
  menu.onRestore = () => (me && me.hp > 0 && me.mode === "combat" ? hud.tell("지금은 되돌릴 수 없다", "싸움이 끝난 뒤에 한다") : session.sendAction({ kind: "reset" }));
  menu.saved = () => (session === home ? keeper.says() : "진행은 판을 연 사람에게 저장된다.");
  // 창을 닫거나 다른 앱으로 넘어가면 그 자리에서 적는다. 폰에서는 닫혔다고 알려 주지 않을 때가 많다
  const keep = () => session === home && (keeper.flush(home), cloud?.wrote(true));
  keeper.onWrote = () => cloud?.wrote();
  window.addEventListener("pagehide", () => (keep(), host?.close(), (host = null), session === home || (session as GuestSession).leave()));
  document.addEventListener("visibilitychange", () => document.hidden && keep());

  // 대화하는 동안에는 휠이나 숫자로 고르고, 상호작용이나 점프로 정하거나 넘긴다. 걷는 키는 눌린 채로 두어 대화가 끝나면 이어 걷는다.
  keys.grab = (code) => {
    if (title.open) return false;
    const b = settings.binds;
    if (past.open && (code === "Escape" || code === b.log)) return past.toggle(false), true;
    if (!me?.talk) return false;
    sound.wake();
    if ([b.up, b.down, b.left, b.right, b.run].includes(code) || code.startsWith("Arrow")) return false;
    if (code === b.log) past.toggle(true);
    else if (past.open) return true;
    else if (/^(Digit|Numpad)[1-9]$/.test(code)) talk.choose(Number(code.slice(-1)) - 1);
    else if (code === "Escape") send({ kind: "leave" });
    else if ([b.jump, b.interact, "Enter", "Space"].includes(code)) talk.decide();
    else if (code === b.attack) talk.next();
    return true;
  };
  guard(() => !title.open);
  keys.onLost = () => (aim.cancel(), wheel.close(), command.close());
  keys.onUp = (act) => {
    if (act === "interact") wheel.release();
    else if (act === "order") command.release();
    else if (act.startsWith("skill") || act === "bonus" || act === "shove" || act === "grab" || act === "leap") aim.release(act);
  };
  keys.onAct = (act) => {
    sound.wake();
    // 휠이 열린 채 공격 단추를 누르면 고른 것을 바로 한다
    for (const w of [wheel, command]) if (w.open && act === "attack") return (keys.clicked = false), w.release();
    if (aim.open && act === "attack") return (keys.clicked = false), aim.release();
    if (aim.open && act === "parry") return aim.cancel();
    for (const w of [wheel, command]) if (w.open && act === "parry") return w.close();
    hud.tried = act;
    if (me && !me.talk) hud.press(act, me);
    if (act === "bag") supper.toggle(false), shop.close(), book.close(), bag.toggle();
    else if (act === "map" || act === "quests") bag.toggle(false), supper.toggle(false), shop.close(), book.toggle(act === "map" ? "지도" : "임무");
    else if (act === "log") past.toggle();
    else if (act === "restart") again();
    else if (act === "interact") wheel.press(mouse.x, mouse.y);
    else if (act === "order") foes.some((e) => e.bot) && command.press(mouse.x, mouse.y);
    else if (act === "swap" || act === "swapBack") session.sendAction({ kind: "control", back: act === "swapBack" });
    else if (act.startsWith("skill") || act === "bonus" || act === "shove" || act === "grab" || act === "leap") aim.press(act);
    else if (act === "roll" || act === "jump" || act === "sneak" || act === "parry" || act === "flask" || act === "pebble" || act === "potion" || act === "draw" || act === "rest" || act === "camp" || act === "mercy" || act === "knack" || act === "vial" || act === "hurl") session.sendAction({ kind: act });
  };
  keys.onOther = (code) => {
    sound.wake();
    if (code === "Escape") wheel.from ? wheel.close() : command.from ? command.close() : aim.open ? aim.cancel() : supper.open ? supper.toggle(false) : shop.open ? shop.close() : bag.open ? bag.toggle(false) : book.open ? book.close() : menu.toggle(true);
  };
  /** 휠을 다 굴린 뒤에 한 번만 적는다. */
  let rolled = 0;
  window.addEventListener("wheel", (e) => {
    if (title.open || menu.open || past.open) return;
    if (me?.talk) return talk.spin(e);
    // 창 위에서 굴린 것은 그 창의 것이다
    if (e.target !== canvas || e.ctrlKey || !e.deltaY) return;
    view.range = settings.opt.view = Math.round(Math.max(VIEW.near, Math.min(VIEW.far, settings.opt.view + Math.sign(e.deltaY) * 0.05)) * 100) / 100;
    clearTimeout(rolled);
    rolled = window.setTimeout(() => settings.set("view", settings.opt.view), 500);
  }, { passive: true });
  window.addEventListener("keydown", (e) => e.code === "Escape" && !e.isComposing && title.open && !menu.open && title.back());
  for (const kind of ["pointermove", "pointerdown"] as const) window.addEventListener(kind, (e) => touch || ((mouse.x = e.clientX), (mouse.y = e.clientY)), true);
  window.addEventListener("resize", () => ((view.uiScale = ui.k), view.resize()));

  const frame = (dt: number) => {
    keys.calm = me?.mode !== "combat";
    // 겨눈 자리는 캐릭터의 몸통 높이에서 잰다. 그래야 커서로 적의 몸을 가리킨 대로 맞는다.
    const held = [wheel, command].find((w) => w.from && w.open), to = held?.from ?? mouse, cmd = touch && me ? touch.cmd(me, foes, keys.clicked, dt) : keys.cmd(), at = touch ? me && touch.point(me, foes, aim.skill) : view.aim(to.x, to.y, (me?.y ?? 0) + 0.4);
    if (held || aim.open) cmd.attack = false;
    if (forced) view.aimAt = forced.ax === undefined ? null : { x: forced.ax, z: forced.az! };
    else view.aimAt = me && !title.open ? (touch ? at : view.aim(to.x, to.y, me.y)) : null;
    session.sendInput(forced ?? { ...cmd, ...(at ? { ax: at.x, az: at.z } : {}) });
    touch?.flush(keys.clicked);
    const before = ticks;
    session.advance(dt);
    knock?.advance(dt);
    if (session instanceof GuestSession) hud.hush(session.quiet);
    // 짧게 눌렀다 뗀 클릭도 적어도 한 틱은 전한다
    if (ticks !== before) keys.clicked = false;
    if (session.paused) dt = 0;
    else if (session === home) keeper.update(dt, home);
    if (me && !title.open) {
      const spot = forced?.ax !== undefined ? { x: forced.ax, z: forced.az! } : at;
      aim.update(me, { all: foes, things: [...view.things, ...wildNear(session.map, view.things, me.x, me.z, THROW.reach + 0.1)], map: session.map, flags: view.flags }, spot, forced ?? cmd, mouse);
    }
    if (touch && me) touch.update(!title.open && !menu.open && !bag.open && !supper.open && !shop.open && !book.open && !me.talk, me, foes, aim.open);
    view.plan = title.open ? null : (aim.plan ?? (touch?.target && !me?.talk ? { shapes: [], on: [{ id: touch.target, friend: false, good: false }], lost: false, tint: "#ffe08a" } : null));
    view.talkTop = talk.top;
    view.talkTo = me?.talk && !title.open ? me.talk.to : null;
    const said = title.open || !me?.talk ? null : talk.saying, teller = said && foes.find((e) => e.who === said.by);
    view.speaking = said && teller ? { id: teller.id, mood: said.mood } : null;
    view.busts.left = title.open ? null : talk.cast.left;
    view.busts.right = title.open ? null : talk.cast.right;
    view.update(dt, session.alpha, session.playerId);
    if (title.open) return;
    overlay.update(dt, session.playerId);
    if (tells.update(dt, !!me?.talk || veil.down || !!squad.night?.dark, me?.mode === "combat")?.found) sound.tap("notice");
    if (me) mini.update(dt, session.map, chart, tale, me, view.shown(), squad.told, !!me.talk || veil.down || !!squad.night?.dark, veil.down), book.update(session.map, tale, bonds, me, view.shown(), squad.told);
    if (me) guide.update(dt, { me, all: foes, squad, trek: tale.trek.length, bag: bag.open, book: book.open, camp: !!session.map.camp }, !!me.talk || veil.down || !!squad.night?.dark || bag.open || book.open || supper.open || shop.open || menu.open);
    if (me) hud.hover(dt, mouse, me, wheel.open || command.open || aim.open || bag.open || book.open || shop.open || menu.open || !!me.talk);
    if (me) hud.update(dt, me, foes), bag.update(me, foes.filter((e) => !e.foe && !e.npc), !!session.map.camp, squad.rack), supper.update(me, squad.night), shop.update(me, foes), wheel.update(me, mouse, () => pies(me!, !!session.map.camp, !!squad.night?.out, foes.some((e) => e.lot && !e.lifted && Math.hypot(e.x - me!.x, e.z - me!.z) < 1.8))), command.update(me, mouse, () => orders(squad)), party.update(me, foes, squad, bonds), talk.update(dt, me, foes), past.update(history, me.talk ? me.talk.who : undefined, session instanceof GuestSession ? session.key : "", foes.flatMap((e) => (!e.foe && !e.npc && !e.bot && e.id !== me!.id && e.hero ? [e.hero.name] : [])));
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
  // 메인 화면의 야영지는 다 갖춰진 뒤에 밝아진다. 메뉴는 기다리지 않고 바로 쓸 수 있다
  if (!shot) canvas.classList.add("dim"), void view.whole().then(reveal);
  onPackTrouble(() => {
    reveal();
    if (title.open) title.warn("인물과 소품의 그림을 받지 못했다. 인터넷을 확인한다. 닿는 대로 이어서 받는다.");
    else hud.tell("그림을 받지 못했다", "인터넷을 확인한다. 닿는 대로 이어서 받는다");
  });
  title.gated = CLOUDY;
  if (CLOUDY)
    void startCloud(title.roster.home).then((c) => {
      if (!c) return;
      cloud = c;
      c.onChange = () => title.refresh();
      c.onTrouble = (text) => hud.tell("저장이 갈라졌다", text);
      title.link(c);
    }, () => title.unlinked("서버에 닿지 않는다. 인터넷을 확인하고 다시 해 본다."));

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
        home.world.teleport(home.playerId, x, z);
      },
      floor: (x: number, z: number) => home.world.floor(x, z),
      cast(fx: string, x: number, z: number) {
        session.sendAction({ kind: "cast", fx, x, z });
      },
      /** 적을 치운다 (전투와 상관없는 장면을 찍을 때). */
      peace: () => (home.world.fight.clearFoes(), home.world.clearFolk()),
      get world() {
        return home.world;
      },
      act(a: Action["kind"] | Action) {
        session.sendAction(typeof a === "string" ? ({ kind: a } as Action) : a);
      },
      /** 이 캐릭터로 새 판을 연다. */
      play: (h: Partial<Hero>) => (open({ ...DEFAULT_HERO, ...h }), session.advance(DT)),
      front: () => front(),
      get session() {
        return session;
      },
      get host() {
        return host;
      },
      keeper,
      title,
      wheel,
      command,
      aim,
      talk,
      past,
      bag,
      supper,
      shop,
      book,
      mini,
      items: Object.keys(ITEMS),
      set(o: { post?: boolean; scale?: number; solids?: boolean }) {
        if (o.post !== undefined) view.postOn = o.post;
        if (o.solids !== undefined) view.showSolids = o.solids;
        if (o.scale !== undefined) {
          view.scale = o.scale;
          view.resize();
        }
      },
      /** 3D 모델을 다 읽으면 끝나는 약속. 찍기 전에 기다린다. */
      ready: Promise.all([heroReady(), view.whole()]),
      /** 둘레의 땅이 다 갖춰지기를 기다린다. */
      whole: () => view.whole(),
      /** 다른 맵에서 새 판을 연다. */
      go: (id: string, x: number, z: number) => {
        const next = home.save();
        if (next) open(undefined, moved(next, { x, z, r: 1, to: id, at: { x, z, yaw: 0 }, label: "" }), home.own);
        session.advance(DT);
      },
      get map() {
        return session.map;
      },
      people: Object.keys(PEOPLE),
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
