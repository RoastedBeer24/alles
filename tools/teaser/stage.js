// 티저를 찍을 때 게임 페이지 안에서 도는 것: 시간, 카메라, 소리 받아 적기. 장면은 clips.js에 있다.
// 이 환경은 느리게 그리므로 실제 시간으로 녹화할 수 없다. 게임의 시간을 한 프레임씩만 흘리고 그때마다 찍는다.
(() => {
  const g = window.__game, view = g.view, timers = [], base = performance.now();
  const R = (window.R = { g, t: 0, clock: 0, frames: 0, sfx: [], cam: null, clip: null, done: new Set() });

  // 게임 안의 시계를 모두 프레임에 맞춘다
  performance.now = () => base + R.clock * 1000;
  const later = window.setTimeout.bind(window);
  R.nap = (ms) => new Promise((r) => later(r, ms));
  window.setTimeout = (fn, ms = 0) => (timers.push({ at: R.clock + ms / 1000, fn }), timers.length);
  const steps = new WeakMap();
  const animate = (dt) => {
    for (const a of document.getAnimations()) {
      if (a.playState !== "paused") a.pause();
      const t = (steps.get(a) ?? 0) + dt * 1000, end = Number(a.effect.getComputedTiming().endTime);
      steps.set(a, t);
      if (t >= end) a.finish();
      else a.currentTime = t;
    }
  };

  // 소리는 내지 않고 언제 무엇이 났는지만 적는다. 나중에 mix.js가 같은 소리를 다시 만든다
  let gain = 1, pan = 0;
  const node = (set) => ({ gain: { set value(v) { gain = v; } }, pan: { set value(v) { pan = v; } }, connect: (n) => n, disconnect() {} });
  g.sound.synth = { ctx: { state: "running", createGain: node, createStereoPanner: node, resume: async () => {} }, out: node(), syllable() {}, play(name, to) { R.sfx.push({ name, t: R.t, gain: to ? gain : 1, pan: to ? pan : 0 }); } };

  // 카메라: 바라보는 곳(x, y, z), 거리, 내려다보는 각도, 옆으로 돈 각도
  const orig = view.update.bind(view), draw = view.draw.bind(view);
  view.update = (dt, alpha, id) => {
    const c = R.cam;
    if (c) view.target.set(c.x, c.y, c.z);
    orig(dt, alpha, id);
    if (!c) return;
    const cam = view.camera, shake = c.shake ?? 1, pitch = c.pitch ?? 0.6, yaw = c.yaw ?? 0;
    view.target.set(c.x, c.y, c.z);
    cam.position.set(c.x + Math.sin(yaw) * Math.cos(pitch) * c.dist, c.y + Math.sin(pitch) * c.dist, c.z + Math.cos(yaw) * Math.cos(pitch) * c.dist);
    cam.lookAt(view.target);
    cam.position.x += (view.kick.x + Math.sin(view.time * 91) * view.jolt) * shake;
    cam.position.y += Math.sin(view.time * 113) * view.jolt * shake;
    cam.position.z += view.kick.y * shake;
    cam.updateMatrixWorld();
    view.focus = c.focus ?? c.dist;
  };

  const style = document.createElement("style");
  style.textContent = `
    .bare #hud, .bare #marks { display: none !important; }
    .marks #hud, .marks .folk, .marks .rank, .marks .sign, .marks .num-pop small, .marks .read-tag, .marks .spoil, .marks .hint-tag, .marks .bark { display: none !important; }
    .stats, .help, #hud > .title { display: none !important; }
    .cinetitle .title-screen > * { display: none !important; }
    .play .talk .leave { visibility: hidden; }`;
  document.head.append(style);

  const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => ((k = Math.max(0, Math.min(1, k))), k * k * (3 - 2 * k));
  Object.assign(R, {
    lerp, ease,
    /** 두 카메라 사이를 dur초에 걸쳐 옮긴다. */
    glide: (a, b, t, dur, how = ease) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k] ?? a[k], how(t / dur))])),
    ents: () => [...g.world.ents.values()],
    me: () => R.ents().find((e) => e.kind === "player" && !e.npc && !e.bot),
    who: (w) => R.ents().find((e) => e.who === w),
    foes: () => { const m = R.me(); return R.ents().filter((e) => e.mind && !e.npc && e.hp > 0).sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z)); },
    gap: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    /** 길가의 기름통. */
    oil: () => [...g.world.things.all.values()].filter((o) => o.kind === "oil").sort((a, b) => Math.abs(a.x - 22.9) + Math.abs(a.z - 25) - Math.abs(b.x - 22.9) - Math.abs(b.z - 25))[0],
    /** 한 번만 한다. */
    once: (key, when, fn) => { if (when && !R.done.has(key)) (R.done.add(key), fn()); },
    press: (cmd) => g.input({ mx: 0, mz: 0, run: false, attack: false, ...cmd }),
    /** 적을 원하는 만큼만 남기고 자리를 정한다: [종류, x, z, 체력]. */
    cast: (list) => {
      g.world.fight.clearFoes();
      const m = R.me(), f = g.world.fight, group = f.newGroup();
      R.group = group;
      return list.map(([kind, x, z, hp]) => { const e = g.world.addFoe(kind, x, z, Math.atan2(x - m.x, z - m.z)); f.arm(e, group); if (hp) e.hp = hp; return e; });
    },
    /** 배운 기술을 이름으로 쓴다. at을 보고 쓴다. */
    use: (id, at) => { const m = R.me(); if (at) R.press({ ax: at.x, az: at.z }); m.slots = m.sheet.slots; m.ready = {}; const n = m.sheet.skills.indexOf(id); if (n < 0) throw new Error(`${id}: ${m.sheet.skills}`); g.act({ kind: "skill", n }); },
    /** 말 거는 사람과 야생의 적을 모두 치운다. */
    empty: () => { g.world.fight.clearFoes(); g.world.clearFolk(); g.world.fight.newGroup(); for (const t of g.map.tells ?? []) g.world.party.done.add(`~${t.id}/me`); },
    /** 다치지 않게 하고 힘을 채운다. */
    sturdy: (...list) => { for (const e of list.length ? list : [R.me()]) (e.maxHp = Math.max(e.maxHp, 400)), (e.hp = e.maxHp); },
    /** 인물을 불러 세운다. mate면 일행에 넣는다. */
    call: (who, x, z, yaw = 0, mate = false) => { const e = R.who(who) ?? g.world.raise(who, { x, z, yaw }); if (mate) g.world.talks.join(R.me(), e); Object.assign(e, { x, z, yaw, y: g.world.floor(x, z), resting: 0 }); if (e.heed) e.heed.yaw = yaw; return e; },
    join: (...list) => { for (const w of list) g.world.talks.join(R.me(), R.who(w)); },
    /** 다가가 싸우는 기본 조작. 상대가 휘두르기 직전이면 받아친다. */
    fight: (o = {}) => {
      const m = R.me(), t = o.at ?? R.foes()[0], reach = o.reach ?? 1.15;
      if (!t) return R.press({});
      const d = R.gap(t, m) || 1;
      R.press({ mx: d > reach ? (t.x - m.x) / d : 0, mz: d > reach ? (t.z - m.z) / d : 0, run: d > 2, attack: o.attack !== false && d < reach + 0.35, ax: t.x, az: t.z });
    },
    /** 놓아 둔 적과 바로 싸움에 든다. */
    engage: () => g.world.fight.engage(R.group, R.me(), false),
    /** 곧 때릴 적. lead틱 안에 맞는다. */
    danger: (lead = 6) => { const m = R.me(); return R.foes().find((e) => { const b = e.swing && g.STATS[e.kind].blows[e.swing.n]; return b && R.gap(e, m) < 3 && b.hit - e.swing.t > 0 && b.hit - e.swing.t <= lead; }); },
    /** 카메라와 사람 사이를 가리는 나무를 치운다. */
    clear: (c, pad = 1.4, wide = 0.42) => {
      const cx = c.x + Math.sin(c.yaw ?? 0) * Math.cos(c.pitch) * c.dist, cz = c.z + Math.cos(c.yaw ?? 0) * Math.cos(c.pitch) * c.dist, l = Math.hypot(c.x - cx, c.z - cz), ux = (c.x - cx) / l, uz = (c.z - cz) / l;
      view.scene.traverse((o) => {
        if (!o.isInstancedMesh) return;
        o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
        const b = o.geometry.boundingBox;
        if (b.max.y - b.min.y < 1.5) return;
        for (let i = 0, a = o.instanceMatrix.array; i < o.count; i++) {
          const x = a[i * 16 + 12] - cx, z = a[i * 16 + 14] - cz, along = x * ux + z * uz, side = Math.abs(x * uz - z * ux);
          if (along > -2.5 && along < l + 0.6 && side < pad + Math.max(0, along) * wide) (a[i * 16 + 13] = -200), (o.instanceMatrix.needsUpdate = true);
        }
      });
    },
    /** 대화를 넘기다가 이 글이 든 선택지를 고른다. */
    answer: (text) => { for (let i = 0; i < 40; i++) { const t = view.actors.get(R.me().id)?.curr.talk, n = t ? t.opts.findIndex((o) => o.text.includes(text)) : -1; if (n >= 0) return g.act({ kind: "say", n }), g.tick(), true; g.act({ kind: "say", n: -1 }); g.tick(); } return false; },
    say: () => view.actors.get(R.me().id)?.curr.talk,
    begin: async (name) => {
      const c = (R.clip = window.CLIPS[name]);
      document.body.className = c.ui ?? "bare";
      g.set({ post: c.post ?? true, scale: 1 });
      g.settings.opt.shake = 0.7;
      g.play(c.hero ?? {});
      g.act("leave");
      g.tick();
      for (const f of c.flags ?? []) g.world.party.flags.add(f);
      if (c.map) g.go(...c.map), g.step(2), await g.whole();
      if (c.level) g.world.fight.gain(R.me(), [0, 0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000][c.level], true);
      await c.setup?.(R);
      if (c.cam) for (const t of [0, c.dur / 3, (c.dur * 2) / 3, c.dur]) R.clear(c.cam(t, R), c.pad, c.wide);
      for (const q of c.clears?.(R) ?? []) R.clear(q, c.pad, c.wide);
      delete R.soft;
      // 사람과 소품의 모델은 나중에 읽힌다. 다 읽힐 때까지 진짜 시간을 기다린다
      if (c.map) for (let i = 0; i < 3; i++) g.step(2), await R.nap(700), await g.whole();
      for (let i = 0; i < (c.warm ?? 20); i++) (R.clock += 1 / 30), c.warmup?.(R), g.tick();
      if (!c.talks) g.act("leave"), g.tick();
      R.t = R.clock = 0;
      R.sfx.length = 0;
      return c.dur;
    },
    frame: (dt, paint = true) => {
      const c = R.clip, k = typeof c.speed === "function" ? c.speed(R.t, R) : (c.speed ?? 1);
      c.play?.(R.t, R);
      if (c.cam) R.cam = c.cam(R.t, R);
      // 걸어가며 찍는 장면은 땅의 조각이 새로 붙으므로 지나는 동안에도 가리는 나무를 치운다
      if (c.sweep && R.frames++ % 6 === 0) R.clear(R.cam, c.pad, c.wide);
      view.draw = paint ? draw : () => {};
      g.step(1, dt * k);
      R.t += dt;
      R.clock += dt * k;
      for (const q of timers.splice(0)) q.at <= R.clock ? q.fn() : timers.push(q);
      animate(dt * k);
      return R.t < c.dur;
    },
  });
})();
