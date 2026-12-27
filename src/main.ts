import { NATURE } from "./render/nature-models";
import { heroReady } from "./render/hero-model";
import { createAmbushSite } from "./maps/ambush-site";
import { HostSession } from "./net/session";
import { GameView } from "./render/game-view";
import { DT, type InputCmd } from "./sim/types";
import { Hud } from "./ui/hud";
import { Keys } from "./ui/input";
import { SLOTS } from "./ui/spells";

function start(): void {
  const canvas = document.getElementById("view") as HTMLCanvasElement;
  const map = createAmbushSite();
  const session = new HostSession(map);
  const view = new GameView(canvas, map);
  const hud = new Hud(document.getElementById("hud")!, map.name);
  const keys = new Keys();
  let slot = 0;
  /** 시험 도구가 키보드 대신 넣는 조작. */
  let forced: InputCmd | null = null;

  session.onSnapshot = (s) => view.pushSnapshot(s);
  session.advance(DT);

  const select = (i: number) => {
    slot = i;
    hud.select(i);
  };
  hud.onSelect = select;
  // 자연물의 2D와 3D를 견주어 보는 순서: 모두 3D → 바위만 → 바위와 덤불 → 활엽수만 2D → 모두 2D
  const NATURE_STEPS = [NATURE, ["rock"], ["rock", "bush"], ["rock", "bush", "pine"], []];
  let natureStep = 0;
  const SCALES = [0.5, 0.67, 0.75, 1];
  keys.onPress = (code) => {
    if (code.startsWith("Digit")) {
      const i = Number(code.slice(5)) - 1;
      if (i >= 0 && i < SLOTS.length) select(i);
    } else if (code === "Space") session.sendAction({ kind: "jump" });
    else if (code === "KeyP") view.postOn = !view.postOn;
    else if (code === "KeyN") natureStep = (natureStep + 1) % NATURE_STEPS.length, (view.nature3d = NATURE_STEPS[natureStep]);
    else if (code === "KeyC") view.showSolids = !view.showSolids;
    else if (code === "BracketLeft" || code === "BracketRight") {
      const i = SCALES.indexOf(view.scale) + (code === "BracketLeft" ? -1 : 1);
      view.scale = SCALES[Math.max(0, Math.min(SCALES.length - 1, i))];
      view.resize();
    }
  };
  keys.onTapRun = () => session.sendAction({ kind: "roll" });
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    const p = view.pick(e.clientX, e.clientY);
    if (p) session.sendAction({ kind: "cast", fx: SLOTS[slot].fx, x: p.x, z: p.z });
  });
  window.addEventListener("resize", () => view.resize());

  const frame = (dt: number) => {
    session.sendInput(forced ?? keys.cmd());
    session.advance(dt);
    view.update(dt, session.alpha, session.playerId);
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
      input(cmd: InputCmd | null) {
        forced = cmd;
      },
      teleport(x: number, z: number) {
        session.world.teleport(session.playerId, x, z);
      },
      cast(fx: string, x: number, z: number) {
        session.sendAction({ kind: "cast", fx, x, z });
      },
      act(kind: "jump" | "roll") {
        session.sendAction({ kind });
      },
      set(o: { post?: boolean; scale?: number; solids?: boolean; nature?: string[] }) {
        if (o.nature) view.nature3d = o.nature;
        if (o.post !== undefined) view.postOn = o.post;
        if (o.solids !== undefined) view.showSolids = o.solids;
        if (o.scale !== undefined) {
          view.scale = o.scale;
          view.resize();
        }
      },
      /** 3D 모델을 다 읽으면 끝나는 약속. 찍기 전에 기다린다. */
      ready: Promise.all([heroReady(), view.propModels.ready, view.nature.ready]),
      select,
      map,
      view,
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
