// 티저와 트레일러가 함께 쓰는 악기와 섞기. 브라우저의 빈 페이지에서 돌며, 소리는 모두 여기서 합성한다.
// 분당 96박: 한 박 0.625초, 한 마디 2.5초. 편집의 길이도 이 박에 맞춘다 (edit.mjs).
(() => {
  const B = 0.625, BAR = B * 4, RATE = 48000;
  const NOTE = { C: 0, "C#": 1, D: 2, Eb: 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, Bb: 10, B: 11 };
  const hz = (n) => { const m = /^([A-G][b#]?)(\d)$/.exec(n); return 440 * 2 ** ((NOTE[m[1]] + 12 * (Number(m[2]) + 1) - 69) / 12); };
  // 늘 같은 소리가 나오도록 난수도 고정한다
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  window.MIX = async (total, sfx, marks) => {
    const ctx = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
    const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; g.connect(to); return g; };
    const limit = ctx.createDynamicsCompressor();
    Object.assign(limit.threshold, { value: -10 }), (limit.ratio.value = 5), (limit.attack.value = 0.004), (limit.release.value = 0.18);
    limit.connect(ctx.destination);
    // 느린 장면에서는 음악이 물속처럼 멀어진다
    const veil = ctx.createBiquadFilter();
    veil.type = "lowpass", (veil.frequency.value = 18000);
    const shelf = ctx.createBiquadFilter();
    shelf.type = "highshelf", (shelf.frequency.value = 1800), (shelf.gain.value = 5), veil.connect(shelf).connect(limit);
    const band = gain(0.62, veil);
    for (const [a, b] of marks.slow) {
      veil.frequency.setValueAtTime(18000, a);
      veil.frequency.exponentialRampToValueAtTime(420, a + 0.05);
      veil.frequency.setValueAtTime(420, Math.max(a + 0.06, b - 0.18));
      veil.frequency.exponentialRampToValueAtTime(18000, b);
    }
    const wet = ctx.createConvolver(), ir = ctx.createBuffer(2, RATE * 3.6, RATE);
    for (const c of [0, 1]) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < d.length; i++) (low += ((rnd() * 2 - 1) - low) * (0.75 - 0.6 * (i / d.length))), (d[i] = low * Math.exp((-4.6 * i) / d.length) * Math.min(1, i / 500)); }
    wet.buffer = ir, wet.connect(gain(0.75, band));
    const bus = (v, send, pan = 0) => { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = v, (p.pan.value = pan), g.connect(p), p.connect(band), p.connect(gain(send, wet)); return g; };
    const hissBuf = ctx.createBuffer(1, RATE * 2, RATE), hd = hissBuf.getChannelData(0);
    for (let i = 0; i < hd.length; i++) hd[i] = rnd() * 2 - 1;

    const env = (to, at, pts) => { const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, at); let t = at; for (const [dt, v, exp] of pts) (t += dt), exp ? g.gain.exponentialRampToValueAtTime(Math.max(0.0001, v), t) : g.gain.linearRampToValueAtTime(v, t); g.connect(to); return [g, t]; };
    const osc = (to, type, f, at, end, cents = 0) => { const o = ctx.createOscillator(); o.type = type, (o.frequency.value = f), (o.detune.value = cents), o.connect(to), o.start(at), o.stop(end + 0.05); return o; };
    const filt = (to, type, f, q = 0.7) => { const n = ctx.createBiquadFilter(); n.type = type, (n.frequency.value = f), (n.Q.value = q), n.connect(to); return n; };
    const noise = (to, at, end) => { const s = ctx.createBufferSource(); s.buffer = hissBuf, (s.loop = true), s.connect(to), s.start(at, rnd()), s.stop(end); };

    const strings = bus(0.5, 0.55), lowS = bus(0.55, 0.22), brass = bus(0.5, 0.4, 0.12), choir = bus(0.55, 0.9), drums = bus(1, 0.35), harp = bus(0.5, 0.7, -0.2), bell = bus(0.4, 1), air = bus(0.5, 0.3);

    /** 길게 깔리는 현. */
    const pad = (at, len, notes, v = 0.1, bright = 1100, rise = 0.6) => { for (const n of notes) { const f = hz(n), lp = filt(env(strings, at, [[rise, v], [Math.max(0.05, len - rise), v * 0.85], [0.7, 0.0001]])[0], "lowpass", bright); for (const c of [-9, 0, 8]) { const o = osc(lp, "sawtooth", f, at, at + len + 0.7, c); const l = ctx.createOscillator(); l.frequency.value = 4.6 + rnd(), l.connect(gain(5, o.detune)), l.start(at), l.stop(at + len + 0.75); } } };
    /** 짧게 끊어 켜는 낮은 현. */
    const bow = (at, n, v = 0.3, len = 0.13) => { const f = hz(n), [g, e] = env(lowS, at, [[0.008, v], [len, v * 0.35, 1], [0.07, 0.0001, 1]]), lp = filt(g, "lowpass", 900 + v * 2600, 1.1); for (const c of [-7, 6]) osc(lp, "sawtooth", f, at, e, c); osc(lp, "square", f / 2, at, e); };
    /** 금관: 밝기가 소리의 크기를 따라 열린다. */
    const horn = (at, len, n, v = 0.17) => { const f = hz(n), [g, e] = env(brass, at, [[0.07, v], [Math.max(0.05, len - 0.12), v * 0.75], [0.16, 0.0001]]), lp = filt(g, "lowpass", 400, 1); lp.frequency.setValueAtTime(380, at), lp.frequency.linearRampToValueAtTime(2300, at + 0.13), lp.frequency.linearRampToValueAtTime(1300, at + len); for (const c of [-8, 0, 7]) osc(lp, "sawtooth", f, at, e, c); osc(lp, "sawtooth", f / 2, at, e, 3); };
    /** 합창: 톱니파를 "아"의 울림으로 거른다. */
    const sing = (at, len, notes, v = 0.2) => { for (const n of notes) { const f = hz(n), [g, e] = env(choir, at, [[0.35, v], [Math.max(0.05, len - 0.35), v * 0.9], [0.8, 0.0001]]); for (const [ff, a] of [[730, 1], [1090, 0.55], [2440, 0.16]]) { const bp = filt(gain(a, g), "bandpass", ff, 6); for (const c of [-13, 2, 12]) { const o = osc(bp, "sawtooth", f, at, e, c), l = ctx.createOscillator(); l.frequency.value = 5 + rnd(), l.connect(gain(11, o.detune)), l.start(at), l.stop(e); } } } };
    const pluck = (at, n, v = 0.3) => { const f = hz(n), [g, e] = env(harp, at, [[0.004, v], [1.5, 0.0001, 1]]); osc(g, "triangle", f, at, e); osc(gain(0.3, g), "sine", f * 2, at, e), osc(gain(0.12, g), "sine", f * 3.01, at, e); };
    const chime = (at, n, v = 0.25) => { const f = hz(n); [[1, 1, 3.4], [2.01, 0.5, 2.2], [2.76, 0.34, 1.6], [5.4, 0.16, 0.7]].forEach(([k, a, d]) => { const [g, e] = env(bell, at, [[0.003, v * a], [d, 0.0001, 1]]); osc(g, "sine", f * k, at, e); }); };
    const drum = (at, v = 1, f = 92, len = 0.5) => { const [g, e] = env(drums, at, [[0.002, v], [len, 0.0001, 1]]), o = osc(g, "sine", f, at, e); o.frequency.setValueAtTime(f * 1.7, at), o.frequency.exponentialRampToValueAtTime(f * 0.5, at + len * 0.8); const [h, t] = env(drums, at, [[0.001, v * 0.5], [0.07, 0.0001, 1]]); noise(filt(h, "lowpass", 1500), at, t); };
    const rim = (at, v = 0.3) => { const [h, t] = env(drums, at, [[0.001, v], [0.05, 0.0001, 1]]); noise(filt(h, "bandpass", 2600, 1.4), at, t); };
    const anvil = (at, v = 0.12) => [1, 1.47, 2.09, 2.9].forEach((k, i) => { const [g, e] = env(drums, at, [[0.001, v / (i + 1)], [0.5 / (1 + i * 0.4), 0.0001, 1]]); osc(g, "triangle", 880 * k, at, e); });
    /** 한 덩이로 때리는 순간. */
    const boom = (at, v = 1) => { drum(at, 1.25 * v, 60, 1.6), drum(at, 0.8 * v, 100, 0.7); const [h, t] = env(drums, at, [[0.003, 0.5 * v], [1.9, 0.0001, 1]]), lp = filt(h, "lowpass", 5200); lp.frequency.setValueAtTime(5200, at), lp.frequency.exponentialRampToValueAtTime(200, at + 1.6), noise(lp, at, t); };
    const rise = (at, len, v = 0.3) => { const [g, e] = env(air, at, [[len, v], [0.03, 0.0001]]), bp = filt(g, "bandpass", 300, 1.1); bp.frequency.setValueAtTime(260, at), bp.frequency.exponentialRampToValueAtTime(5200, at + len), noise(bp, at, e); const [h, f] = env(air, at, [[len, v * 0.35], [0.03, 0.0001]]), o = osc(filt(h, "lowpass", 1600), "sawtooth", 73, at, f); o.frequency.exponentialRampToValueAtTime(294, at + len); };

    /** 장작 타는 소리. */
    const crackle = (from, to, v) => { for (let t = from; t < to; t += 0.03 + rnd() * 0.19) { const a = v * (0.3 + rnd()), [h, e] = env(air, t, [[0.001, a], [0.012 + rnd() * 0.02, 0.0001, 1]]); noise(filt(h, "bandpass", 1400 + rnd() * 3200, 1.5), t, e); } };
    /** 바람. */
    const wind = (at, len, v = 0.08) => { const [g, e] = env(air, at, [[2, v], [len - 4, v * 0.8], [2, 0.0001]]), bp = filt(g, "bandpass", 420, 0.8); for (let t = at; t < e; t += 1.7) bp.frequency.linearRampToValueAtTime(300 + rnd() * 420, t + 1.7); noise(bp, at, e); };
    const bar = (n) => n * BAR;
    /** 싸움의 바탕: 끊어 켜는 낮은 현 한 마디와 북 한 마디. */
    const riff = (n, root, v = 0.3, len = 16) => { const [a, b, c] = root; for (let i = 0; i < len; i++) bow(bar(n) + (i * B) / 4, [a, a, a, b, a, a, c, a, a, a, b, a, c, a, b, a][i], i % 4 ? v * 0.62 : v); };
    const beat = (n, v = 1, len = 4) => { for (const [t, k, f] of [[0, 1, 74], [0.75, 0.5, 96], [1.5, 0.8, 84], [2, 0.9, 74], [2.75, 0.45, 110], [3, 0.65, 96], [3.5, 0.75, 84]]) if (t < len) drum(bar(n) + t * B, k * v, f, 0.42); for (const t of [1, 3]) if (t < len) rim(bar(n) + t * B, 0.5 * v), anvil(bar(n) + t * B, 0.09 * v); for (let i = 0; i < len * 4; i++) if (i % 2) rim(bar(n) + (i * B) / 4, 0.11 * v); };

    // 곡은 편마다 따로 있다 (music.js, trailer-music.js)
    window.SCORE({ ctx, total, sfx, marks, B, BAR, rnd, hz, env, osc, filt, noise, gain, air, drums, strings, pad, bow, horn, sing, pluck, chime, drum, rim, anvil, boom, rise, bar, crackle, wind, riff, beat });

    // 게임에서 난 소리를 제때 다시 낸다
    const synth = new window.Synth(ctx), old = Math.random;
    Math.random = rnd;
    for (const n of [synth.out]) n.gain.value *= 0.95;
    for (const s of sfx) { const g = ctx.createGain(), p = ctx.createStereoPanner(); g.gain.value = s.gain, (p.pan.value = s.pan), g.connect(p).connect(synth.out), p.connect(gain(0.12, wet)), synth.play(s.name, g, s.t); }
    Math.random = old;
    const buf = await ctx.startRendering(), n = buf.length, pcm = new Int16Array(n * 2), [l, r] = [buf.getChannelData(0), buf.getChannelData(1)];
    let peak = 0;
    for (let i = 0; i < n; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i]));
    const k = 0.9 / peak;
    for (let i = 0; i < n; i++) (pcm[i * 2] = l[i] * k * 32767), (pcm[i * 2 + 1] = r[i] * k * 32767);
    let s = "";
    const bytes = new Uint8Array(pcm.buffer);
    for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
    return btoa(s);
  };
})();
