// 트레일러의 장면들. 쓰는 법은 clips.js와 같다. map: [맵, x, z]에 세우고 시작한다. flags: 이야기의 표시.
//   node tools/teaser/film.mjs dawn --draft --clips trailer.js
(() => {
  const looks = (o = {}) => ({ skin: 0, hair: "long", bangs: "swept", hairColor: 0, tips: -1, eyes: "round", eyeColor: 5, eyeOther: -1, brow: "thin", mark: "none", beard: "none", charm: "none", horn: "swept", hornColor: 0, scale: 0, height: 2, build: "even", main: -1, accent: -1, ...o });
  const abil = { str: 18, dex: 18, con: 16, int: 18, wis: 18, cha: 18 };
  const hero = (race, cls, sex, l) => ({ name: "여행자", race, cls, sex, abil, looks: looks(l) });
  const WIZ = hero("elf", "wizard", "f", { bangs: "parted", hairColor: 8, tips: 10, eyes: "sharp", eyeColor: 6 });
  const RANGER = hero("halfelf", "ranger", "f", { hair: "braid", hairColor: 3, eyeColor: 3 });
  const MONK = hero("human", "monk", "f", { hair: "bun", hairColor: 2, eyeColor: 1, bangs: "even" });
  const BARB = hero("halforc", "barbarian", "f", { hair: "mane", hairColor: 5, eyes: "keen", eyeColor: 2, brow: "thick", build: "strong", mark: "paint" });
  const PRIEST = hero("dwarf", "cleric", "m", { hair: "mane", hairColor: 5, beard: "braided", eyes: "keen", eyeColor: 1, brow: "thick", build: "strong" });
  const DRUID = hero("halfelf", "druid", "f", { hair: "tail", bangs: "parted", hairColor: 4, eyeColor: 3 });
  const ROGUE = hero("drow", "rogue", "m", { hair: "tail", bangs: "swept", hairColor: 8, eyes: "sharp", eyeColor: 9 });

  const BARD = hero("halfelf", "bard", "f", { hair: "long", bangs: "swept", hairColor: 4, eyes: "round", eyeColor: 3, charm: "flower" });

  const cam = (x, y, z, dist, pitch = 0.5, yaw = 0) => ({ x, y, z, dist, pitch, yaw });
  const still = (t, R) => R.press({});
  const line = (k) => k;
  const face = (e, x, z) => Math.atan2(e.x - x, e.z - z);
  /** 풍경만 훑는다. a와 b의 y는 땅에서의 높이다. */
  const scape = (map, x, z, a, b, dur, more = {}) => ({ dur, ui: "bare", map: [map, x, z], warm: 30, pad: 0.6, wide: 0.12, play: still, cam: (t, R) => { const y = (R.ground ??= R.g.floor(a[0], a[2])); return R.glide(cam(a[0], y + a[1], ...a.slice(2)), cam(b[0], y + b[1], ...b.slice(2)), t, dur, line); }, ...more });
  /** 두 사람 사이를 부드럽게 따라가는 카메라. */
  const duel = (o) => (t, R) => { const m = R.me(), b = R.boss ?? m, k = o.k ?? 0.5, tx = m.x + (b.x - m.x) * k, tz = m.z + (b.z - m.z) * k, ty = R.g.floor(tx, tz), f = (R.soft ??= { x: tx, y: ty, z: tz }); (f.x += (tx - f.x) * 0.06), (f.z += (tz - f.z) * 0.06), (f.y += (ty - f.y) * 0.06); const w = Math.min(1, t / o.dur); return cam(f.x, f.y + (o.y ?? 1.1), f.z, R.lerp(o.dist, o.to ?? o.dist, w), R.lerp(o.pitch, o.pitchTo ?? o.pitch, w), R.lerp(o.yaw ?? 0, o.yawTo ?? o.yaw ?? 0, w)); };
  const wait = (R, n) => { for (const e of R.foes()) e.mind.delay = n; };
  /** 큰 싸움: 상대 하나와 졸개들, 곁에 선 동료들. */
  const war = (o) => ({ ui: "marks", level: 8, warm: 26, pad: 1.6,
    setup: (R) => {
      const [, x, z] = o.map; R.empty();
      for (const [w, dx, dz] of o.pals ?? []) R.call(w, x + dx, z + dz, 0, true);
      R.g.teleport(x, z);
      for (const [w, dx, dz] of o.pals ?? []) { const e = R.who(w); Object.assign(e, { x: x + dx, z: z + dz, y: R.g.floor(x + dx, z + dz) }); R.sturdy(e); }
      R.sturdy();
      const list = R.cast(o.foes.map(([k, dx, dz, hp]) => [k, x + dx, z + dz, hp]));
      R.boss = list[0]; if (o.big) R.boss.maxHp = R.boss.hp = o.big;
      R.aim = { x: x + o.foes[0][1], z: z + o.foes[0][2] };
      if (o.hold) R.engage(), wait(R, o.hold);
      o.after?.(R, list);
    },
    warmup: (R) => R.press({ ax: R.aim.x, az: R.aim.z }),
    play: (t, R) => { if (!o.hold) R.once("go", true, () => R.engage()); (o.play ?? ((t, R) => { R.fight({ at: R.boss?.hp > 0 ? R.boss : undefined }); R.once("p" + Math.floor(t), R.danger(5), () => R.g.act("parry")); }))(t, R); },
    ...o });

  /** 동료 한 사람의 얼굴. 제 고장에서, 바람 부는 쪽을 보고 선다. */
  const portrait = (who, map, x, z, mood, o = {}) => ({ dur: 1.25, ui: "bare", map: [map, x + 7, z + 5], warm: 40, pad: 0.5, wide: 0.1, flags: o.flags,
    setup: (R) => { R.empty(); const e = R.call(who, x, z, Math.PI + (o.turn ?? 0.2)); R.star = e; e.home = null; R.root = { x, z }; },
    warmup: (R) => still(0, R), play: (t, R) => { still(t, R); R.g.view.speaking = { id: R.star.id, mood }; },
    cam: (t, R) => { const e = R.star, h = (o.h ?? 1.5) * 0.57; return R.glide(cam(e.x - 0.42, e.y + h, e.z, o.dist ?? 3.1, 0.06, 0.34), cam(e.x - 0.36, e.y + h, e.z, (o.dist ?? 3.1) - 0.3, 0.05, 0.1), t, 1.25, line); } });

  window.CLIPS = {
    // ---- 고요한 길
    dawn: scape("wilds", 118, 128, [121, 1, 124, 17, 0.3, -0.5], [126, 1.5, 118, 24, 0.34, -0.15], 5),
    // ---- 여섯 고장
    town: scape("phandalin", 86, 89, [84, 1.5, 84, 21, 0.4, 0.4], [84, 1.5, 81, 17, 0.36, 0.05], 2.5),
    forest: scape("forest", 84, 61, [82, 1.5, 58, 21, 0.32, -0.4], [82, 1.5, 55, 17, 0.36, 0], 2.5),
    tor: scape("tor", 178, 140, [178, 2, 138, 26, 0.26, 0.5], [172, 2, 134, 21, 0.3, 0.1], 2.5),
    castle: scape("castle", 59, 98, [59, 2, 88, 21, 0.32, 0.45], [59, 3, 84, 18, 0.34, 0.1], 2.5),
    manor: scape("manor", 63, 68, [63, 1.3, 66, 12, 0.24, 0.3], [63, 1.3, 65.6, 8.5, 0.22, 0], 2.5),
    mine: scape("mine", 90, 50, [90, 2, 42, 18, 0.34, 0.45], [90, 2, 38, 13, 0.28, 0], 2.5),
    star: scape("mine", 14.6, 27, [13.4, 1.5, 24, 12, 0.36, 0.4], [13.4, 1.5, 23, 8, 0.3, 0], 2.5),
    fall: scape("lair", 58, 55, [57, 2.2, 53, 13, 0.32, -0.35], [57, 2.2, 51.5, 10, 0.28, 0], 2.5),
    // ---- 곁에 설 사람들
    surina: portrait("surina", "wilds", 88, 166, "calm", { h: 1.75 }),
    vistra: portrait("vistra", "wilds", 52, 176, "laugh", { h: 1.25 }),
    cora: portrait("cora", "wilds", 118, 128, "wink", { h: 1.15 }),
    naivara: portrait("naivara", "wilds", 50, 131, "calm", { h: 1.65 }),
    callista: portrait("callista", "phandalin", 86, 78, "smile", { h: 1.6 }),
    roywyn: portrait("roywyn", "phandalin", 143, 82, "smile", { h: 0.95 }),
    westra: portrait("westra", "phandalin", 137, 48, "fight", { h: 1.65 }),
    tallis: portrait("tallis", "manor", 63, 69.5, "calm", { h: 1.65 }),
    rowan: portrait("rowan", "castle", 60, 78, "calm", { h: 1.55 }),
    gureum: portrait("gureum", "castle", 57, 96, "calm", { h: 1.55 }),
    reshana: portrait("reshana", "forest", 122, 103, "smile", { h: 1.6 }),
    vola: portrait("vola", "tor", 178, 140, "fight", { h: 1.8 }),
    // ---- 큰 싸움
    yard: war({ map: ["castle", 57.5, 77], dur: 2.5, foes: [["goblin", 2.4, -0.4, 12], ["goblin", 2.6, 0.9, 12], ["archer", 5, -0.6], ["goblin", -2.6, -0.6, 12]], play: (t, R) => { R.fight(); R.once("cleave", t > 0.9, () => R.g.act({ kind: "skill", n: 0 })); }, cam: duel({ dist: 8.6, to: 7.2, pitch: 0.36, dur: 2.5, yaw: 0.25, yawTo: -0.05, k: 0.3 }) }),
    fireball: war({ map: ["castle", 58, 78], dur: 2.5, hero: WIZ, hold: 90, foes: [["goblin", 6.6, -2, 9], ["goblin", 7.4, -1.1, 9], ["archer", 7.8, -2.6, 7], ["goblin", 6, -3, 9]], play: (t, R) => { R.press({ ax: R.aim.x + 0.5, az: R.aim.z }); R.once("fb", t > 0.1, () => R.use("fireball", R.aim)); }, speed: (t) => (t > 1.05 && t < 1.9 ? 0.5 : 1), cam: (t, R) => { const m = R.me(); return R.glide(cam(m.x + 1.6, m.y + 1, m.z - 0.6, 7, 0.24, -0.3), cam(m.x + 5.6, m.y + 1, m.z - 1.6, 9.5, 0.32, 0), t, 1.1); } }),
    king: war({ map: ["castle", 86.6, 66.8], dur: 5, big: 200, pals: [["westra", -1.2, -1.4], ["gureum", -0.8, 1.2]], foes: [["king", 2.8, -0.2, 200], ["goblin", 3.4, 1.4, 12], ["goblin", 3.2, -1.9, 12]], cam: duel({ dist: 7.8, to: 6.2, pitch: 0.34, dur: 5, yaw: 0.1, yawTo: -0.15 }) }),
    bear: war({ map: ["castle", 58, 78], dur: 2.5, hero: BARB, big: 200, foes: [["owlbear", 2.2, -0.3, 200]], cam: duel({ dist: 7, to: 5.8, pitch: 0.24, dur: 2.5, yaw: -0.35, yawTo: 0 }) }),
    orcs: war({ map: ["tor", 152, 93], dur: 2.5, hero: BARB, big: 160, pals: [["vola", -1.2, 0.9]], foes: [["chief", 2.8, -0.6, 160], ["orc", 3.2, 1, 24], ["orc", 1.6, -2.4, 24]], play: (t, R) => { R.once("rage", true, () => R.g.act({ kind: "bonus" })); if (t > 0.35) R.fight({ at: R.boss }); }, cam: duel({ dist: 8, to: 6.6, pitch: 0.26, dur: 2.5, yaw: 0.35, yawTo: 0.05 }) }),
    ogre: war({ map: ["tor", 176, 138], dur: 2.5, hero: MONK, big: 160, foes: [["ogre", 2.4, -0.4, 160]], play: (t, R) => { R.once("fl", t > 0.2, () => R.g.act({ kind: "bonus" })); if (t > 0.9) R.fight({ at: R.boss }); R.once("p", R.danger(5), () => R.g.act("parry")); }, cam: duel({ dist: 6.6, to: 5.6, pitch: 0.16, dur: 2.5, yaw: 0.3, yawTo: -0.1, y: 1.3 }) }),
    drake: war({ map: ["forest", 85.6, 66], dur: 3.75, big: 260, pals: [["reshana", -1.6, 1], ["naivara", -2.4, -0.8]], foes: [["drake", 4, -1.4, 260]], cam: duel({ dist: 9, to: 7.2, pitch: 0.22, dur: 3.75, yaw: 0.4, yawTo: -0.05, y: 1.3 }) }),
    wyvern: war({ map: ["tor", 178, 140], dur: 3.75, big: 260, hero: RANGER, pals: [["vola", 1.4, 0.8]], foes: [["wyvern", 4.4, -1.2, 260]], play: (t, R) => R.press({ ax: R.boss.x, az: R.boss.z, attack: true }), cam: duel({ dist: 9.4, to: 7.6, pitch: 0.2, dur: 3.75, yaw: -0.4, yawTo: 0.05, y: 1.4 }) }),
    dead: war({ map: ["mine", 90, 52], dur: 2.5, hero: PRIEST, level: 9, hold: 60, foes: [["delver", 3, -0.4, 18], ["raider", 3.6, 0.8, 18], ["skeleton", 2.6, -1.8, 14], ["raider", 4.4, -1, 18]], play: (t, R) => { R.press({ ax: R.aim.x + 0.4, az: R.aim.z }); R.once("fs", t > 0.05, () => R.use("flamestrike", R.aim)); }, speed: (t) => (t > 1 && t < 1.8 ? 0.55 : 1), cam: (t, R) => { const m = R.me(); return R.glide(cam(m.x + 1.6, m.y + 1.2, m.z - 0.2, 8.6, 0.3, 0.35), cam(m.x + 2.6, m.y + 1.2, m.z - 0.2, 7.4, 0.24, 0), t, 2.5, line); } }),
    final: war({ map: ["castle", 87.4, 67], dur: 5, ui: "bare", hold: 200, foes: [["king", 1.6, 0, 200]],
      after: (R) => { R.pin = [["westra", -1.7, -1.3], ["gureum", -2.2, 0.5]].map(([w, dx, dz]) => { const e = R.call(w, 87.4 + dx, 67 + dz, -Math.PI / 2); return { e, x: e.x, z: e.z }; }); },
      play: (t, R) => { const b = R.boss, up = R.foes().includes(b); if (t < 0.5 || !up) R.press({ ax: b.x, az: b.z }); else (b.hp = 1), R.fight({ at: b }); if (!up && R.end === undefined) R.end = t; },
      speed: (t, R) => (R.end !== undefined && t < R.end + 2.6 ? 0.2 : 1),
      cam: (t, R) => { const y = (R.ground ??= R.me().y); return R.glide(cam(88, y + 0.95, 67, 6.4, 0.12, 0.3), cam(88.5, y + 0.85, 67, 4.8, 0.1, -0.05), t, 5, line); } }),
    // ---- 길 위
    walk: { dur: 5, ui: "bare", map: ["wilds", 74, 168.4], warm: 70, sweep: true, pad: 1, wide: 0.12,
      setup: (R) => { R.empty(); const m = R.me(); m.yaw = -Math.PI / 2; [["surina", -1.2, -0.9], ["vistra", -1.3, 0.8], ["cora", -2.3, 0]].forEach(([w, dx, dz]) => R.call(w, m.x + dx, m.z + dz, -Math.PI / 2, true)); },
      clears: (R) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((w) => { const m = R.me(); return cam(m.x + 2 + w * 11, m.y + 1, m.z, R.lerp(6.4, 10.5, w), 0.2, R.lerp(0.75, 0.35, w)); }),
      warmup: (R) => R.press({ mx: 0.62, mz: 0.02 }), play: (t, R) => R.press({ mx: 0.62, mz: 0.02 }),
      cam: (t, R) => { const m = R.me(), f = (R.soft ??= { x: m.x, z: m.z, y: m.y }); f.x += (m.x - f.x) * 0.08; f.z += (m.z - f.z) * 0.08; const w = Math.min(1, t / 5); return cam(f.x - 0.5, f.y + 1, f.z, R.lerp(6.4, 10.5, w), R.lerp(0.13, 0.26, w), R.lerp(0.75, 0.35, w)); } },
    // ---- 말과 주사위
    talk: { dur: 3.75, ui: "play", hero: BARD, level: 5, talks: true, map: ["castle", 82.6, 66], flags: ["pact_crown", "pact_yard"], warm: 45,
      setup: (R) => { R.g.world.fight.clearFoes(); const u = R.who("urg"); R.g.teleport(u.x - 1.4, u.z + 0.9); for (const [w, d] of [["callista", 0.9], ["surina", 1.8]]) R.call(w, u.x - 2.2, u.z + d, 0, true); R.g.tick(); R.g.act("interact"); R.g.tick(); },
      play: (t, R) => { R.once("a", true, () => { for (let i = 0; i < 2; i++) R.g.act({ kind: "say", n: -1 }), R.g.tick(); }); },
      cam: (t, R) => { const u = R.who("urg"); return R.glide(cam(u.x - 0.6, u.y + 0.2, u.z + 0.3, 7.6, 0.3, 0.25), cam(u.x - 0.6, u.y + 0.2, u.z + 0.3, 6.6, 0.26, 0.05), t, 3.75, line); } },
    dice: { dur: 3.75, ui: "play", hero: BARD, level: 5, talks: true, map: ["castle", 82.6, 66], flags: ["pact_crown", "pact_yard", "urg_met"], warm: 60,
      setup: (R) => { R.g.world.fight.clearFoes(); const u = R.who("urg"); R.g.teleport(u.x - 1.4, u.z + 0.9); for (const [w, d] of [["callista", 0.9], ["surina", 1.8]]) R.call(w, u.x - 2.2, u.z + d, 0, true); R.g.tick(); R.g.act("interact"); R.g.tick(); },
      warmup: (R) => { R.g.talk.next(); R.g.world.fight.d20 = () => 17; }, play: (t, R) => { R.once("roll", t > 0.4, () => R.answer("바르게 놓였습니다")); R.once("on", t > 2.9, () => R.g.talk.next()); },
      cam: (t, R) => { const u = R.who("urg"); return R.glide(cam(u.x - 0.6, u.y + 0.2, u.z + 0.3, 6.4, 0.26, -0.15), cam(u.x - 0.6, u.y + 0.2, u.z + 0.3, 5.6, 0.24, 0), t, 3.75, line); } },
    // ---- 지나가는 여러 방법
    sneak: { dur: 2.5, ui: "bare", hero: ROGUE, map: ["phandalin", 40.4, 114.6], flags: ["dark"], warm: 50, pad: 0.7, wide: 0.14,
      setup: (R) => { const p = R.call("pol", 36.4, 114.2, Math.PI / 2); R.mark = p; for (const w of ["gemma"]) R.call(w, 35.8, 116.2, Math.PI / 2); },
      warmup: (R) => { R.once("s", true, () => R.g.act({ kind: "sneak" })); R.press({ mx: -0.01, mz: 0 }); }, play: (t, R) => R.press({ mx: -0.9, mz: 0 }),
      cam: (t, R) => { const y = (R.ground ??= R.me().y); return R.glide(cam(39.4, y + 0.8, 114.4, 6.2, 0.18, 0.75), cam(38.2, y + 0.8, 114.4, 5.2, 0.16, 0.85), t, 2.5, line); } },
    steal: { dur: 2.5, ui: "bare", hero: ROGUE, map: ["phandalin", 38, 115.4], flags: ["dark"], warm: 40, pad: 0.7, wide: 0.14,
      setup: (R) => { const p = R.call("pol", 36.6, 114.6, Math.PI / 2); R.mark = p; R.g.teleport(37.7, 114.6); R.g.act({ kind: "sneak" }); const f = R.g.world.fight; R.d20 = f.d20; f.d20 = () => 20; },
      warmup: (R) => R.press({ ax: 36.6, az: 114.6 }), play: (t, R) => { R.press({ ax: R.mark.x, az: R.mark.z, mx: t < 0.35 ? -0.4 : t > 1.5 ? 0.8 : 0 }); R.once("p", t > 0.4, () => R.g.act({ kind: "pocket" })); },
      cam: (t, R) => { const y = R.g.floor(37, 114.6); return R.glide(cam(37.1, y + 0.75, 114.6, 4.6, 0.16, 0.3), cam(37.2, y + 0.75, 114.6, 3.9, 0.14, 0.05), t, 2.5, line); } },
    push: { dur: 2.5, ui: "bare", hero: BARB, level: 5, map: ["tor", 88.6, 70], warm: 26, pad: 1.2, wide: 0.14,
      setup: (R) => { R.empty(); [R.boss] = R.cast([["orc", 89.8, 70, 30]]); R.engage(); wait(R, 200); const f = R.g.world.fight; f.d20 = () => 20; }, warmup: (R) => R.press({ ax: 90, az: 70 }),
      play: (t, R) => { R.press({ ax: R.boss.x, az: R.boss.z, mx: t < 0.25 ? 0.3 : 0 }); R.once("v", t > 0.35, () => R.g.act({ kind: "shove" })); }, speed: (t) => (t > 0.65 && t < 1.7 ? 0.45 : 1),
      cam: (t, R) => { const y = (R.ground ??= R.me().y); return R.glide(cam(89.6, y + 0.7, 70, 6.6, 0.2, 0.35), cam(91.4, y - 0.9, 70, 8.6, 0.26, 0.1), t, 1.8); } },
    toss: { dur: 2.5, ui: "bare", hero: BARB, level: 5, map: ["castle", 57, 78], warm: 26,
      setup: (R) => { R.empty(); R.g.teleport(57, 78); const [a] = R.cast([["goblin", 57.7, 78.2, 7], ["goblin", 61.4, 77.9, 7], ["archer", 62, 78.7, 7], ["goblin", 61.8, 77, 7]]); R.engage(); wait(R, 200); a.stunned = true; a.hp = 1; }, warmup: (R) => R.press({ ax: 57.7, az: 78.2 }),
      play: (t, R) => { if (t < 0.35) R.press({ ax: 57.7, az: 78.2 }), R.once("grab", t > 0.05, () => R.g.act("grab")); else R.press({ ax: 61.6, az: 78, attack: t > 0.85 && t < 1 }); },
      cam: (t, R) => { const y = (R.ground ??= R.me().y); return R.glide(cam(57.5, y + 1, 78.1, 5.8, 0.2, 0.2), cam(60.4, y + 0.9, 78.1, 7.6, 0.28, 0), Math.max(0, t - 0.8), 0.9); } },
    spare: { dur: 2.5, ui: "bare", map: ["castle", 57, 78], warm: 26,
      setup: (R) => { R.empty(); R.g.teleport(57, 78); [R.boss] = R.cast([["goblin", 58.1, 78.1, 3]]); R.engage(); wait(R, 200); }, warmup: (R) => R.press({ ax: 58.1, az: 78.1 }),
      play: (t, R) => { R.press({ ax: 58.1, az: 78.1 }); R.once("y", t > 0.3, () => R.g.world.mercy.yield(R.boss)); },
      cam: (t, R) => { const y = (R.ground ??= R.me().y); return R.glide(cam(57.6, y + 0.8, 78, 5.2, 0.16, 0.35), cam(57.7, y + 0.7, 78, 4.2, 0.12, 0.1), t, 2.5, line); } },
    // ---- 모닥불
    title: { dur: 10, ui: "bare", map: ["camp", 22.4, 22.9], warm: 60, pad: 1, wide: 0.12,
      setup: (R) => { R.empty(); const f = R.g.map.camp.fire, m = R.me(); R.g.teleport(f.x + 0.4, f.z + 2.1); m.yaw = 0; [["surina", -1.4, -1.9], ["vistra", 1.5, -1.5], ["callista", -2.7, 0.4], ["cora", 1.9, 1], ["reshana", -2.6, -1.1], ["gureum", 2.7, -0.4]].forEach(([w, dx, dz]) => { const x = f.x + dx, z = f.z + dz; R.call(w, x, z, Math.atan2(x - f.x, z - f.z)); }); }, warmup: (R) => still(0, R), play: still,
      cam: (t, R) => { const f = R.g.map.camp.fire, y = R.g.floor(f.x, f.z); return R.glide(cam(f.x, y + 0.9, f.z, 6.5, 0.2, 0.3), cam(f.x, y + 2.4, f.z - 0.6, 12.5, 0.26, 0), t, 10, line); } },
    storm: war({ map: ["tor", 178, 140], dur: 2.5, hero: DRUID, hold: 90, foes: [["orc", 5, -1, 20], ["orc", 5.8, 0.4, 20], ["hurler", 6.6, -1.4, 14]], play: (t, R) => { R.press({ ax: R.aim.x + 0.6, az: R.aim.z }); R.once("cl", t > 0.05, () => R.use("calllightning", R.aim)); R.once("is", t > 1.2, () => R.use("icestorm", R.aim)); }, cam: (t, R) => { const m = R.me(); return R.glide(cam(m.x + 2, m.y + 1, m.z - 0.3, 8, 0.24, -0.35), cam(m.x + 4, m.y + 1, m.z - 0.4, 9, 0.28, 0), t, 2.5, line); } }),
  };
})();
