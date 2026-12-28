// 티저의 음악과 소리. 브라우저의 빈 페이지에서 돌며, 소리는 모두 여기서 합성한다.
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

    const bar = (n) => n * BAR;
    // 도입 (0~5마디): 바람과 모닥불, 드문 종소리와 낮은 현
    { const [g, e] = env(air, 0, [[2, 0.09], [11, 0.07], [3, 0.0001]]); const bp = filt(g, "bandpass", 420, 0.8); for (let t = 0; t < 15; t += 1.7) bp.frequency.linearRampToValueAtTime(300 + rnd() * 420, t + 1.7); noise(bp, 0, e); }
    const crackle = (from, to, v) => { for (let t = from; t < to; t += 0.03 + rnd() * 0.19) { const a = v * (0.3 + rnd()), [h, e] = env(air, t, [[0.001, a], [0.012 + rnd() * 0.02, 0.0001, 1]]); noise(filt(h, "bandpass", 1400 + rnd() * 3200, 1.5), t, e); } };
    crackle(0, 5, 0.5), crackle(57.5, total - 1, 0.34);
    pad(0.2, 5, ["D2", "A2"], 0.05, 420, 2.2), pad(bar(1), 5, ["D3", "F3", "A3"], 0.03, 1000, 1.6), pad(bar(2), 5, ["Bb1", "F2", "D3", "F3"], 0.035, 900, 0.9), pad(bar(4), 2.5, ["G2", "D3", "Bb3"], 0.04, 1000, 0.6), pad(bar(5), 2.4, ["A2", "E3", "A3", "C#4"], 0.045, 1200, 0.6);
    for (const [t, n, v] of [[1, "D5", 0.2], [3, "A5", 0.13], [4.5, "F5", 0.13], [8, "D5", 0.2], [9.5, "Bb4", 0.14], [12, "F5", 0.17], [13, "E5", 0.13], [14, "D5", 0.15], [16, "G5", 0.17], [17.5, "F5", 0.12], [18, "D5", 0.14], [20, "E5", 0.18], [22, "C#5", 0.14]]) chime(t * B, n, v);
    for (const t of [8, 12, 16, 18, 20, 21, 22, 23]) drum(t * B, t < 16 ? 0.35 : 0.5, 70, 0.9);
    // 만남 (6~10마디): 하프와 따뜻한 현, 주사위가 구를 때는 숨을 죽인다
    const arp = (n, notes, v = 0.2) => notes.forEach((k, i) => pluck(bar(n) + (i * B) / 2, k, v * (i % 4 ? 0.75 : 1)));
    arp(6, ["F3", "C4", "F4", "A4", "C5", "A4", "F4", "C4"]), arp(7, ["C3", "G3", "C4", "E4"]);
    pad(bar(6), 2.5, ["F2", "C3", "A3", "C4"], 0.07, 1300, 0.3), pad(bar(7), 1.25, ["C3", "G3", "E4"], 0.07, 1300, 0.2), chime(bar(6), "A5", 0.12);
    { const a = marks.dice, z = marks.land; const [g, e] = env(strings, bar(7.5), [[z - bar(7.5), 0.12], [0.05, 0.0001]]), lp = filt(g, "lowpass", 1700); for (const n of ["A3", "Bb3", "E4"]) for (const c of [-8, 8]) { const o = osc(lp, "sawtooth", hz(n), bar(7.5), e, c), t = ctx.createOscillator(); t.type = "triangle", (t.frequency.value = 13), t.connect(gain(28, o.detune)), t.start(bar(7.5)), t.stop(e); } for (let t = a; t < z - 0.05; t += B / 2) drum(t, 0.35, 64, 0.3); boom(z, 0.45), pad(z, 1.7, ["D3", "A3", "D4", "F#4"], 0.08, 1700, 0.05), [["D4", 0], ["F#4", 0.09], ["A4", 0.18], ["D5", 0.27], ["F#5", 0.36]].forEach(([n, d]) => pluck(z + d, n, 0.24)); }
    // 여덟 얼굴 (9~10마디): 얼굴이 바뀔 때마다 한 번씩, 점점 차오른다
    pad(bar(9), 2.5, ["Bb2", "F3", "D4"], 0.09, 1500, 0.1), pad(bar(10), 2.45, ["A2", "E3", "C#4", "G4"], 0.1, 2200, 0.1);
    for (let i = 0; i < 8; i++) { const t = bar(9) + i * B; drum(t, 0.55 + i * 0.05, 84, 0.45), pluck(t, ["D4", "F4", "Bb4", "D5", "E4", "G4", "C#5", "E5"][i], 0.26), anvil(t, 0.05 + i * 0.006); if (i > 3) rim(t + B / 2, 0.2), drum(t + B / 2, 0.4, 100, 0.25); if (i > 5) for (const k of [0.25, 0.75]) rim(t + B * k, 0.24); }
    rise(bar(9.5), BAR * 1.5, 0.3);

    // 싸움 (11~18마디)
    const riff = (n, root, v = 0.3, len = 16) => { const [a, b, c] = root; for (let i = 0; i < len; i++) bow(bar(n) + (i * B) / 4, [a, a, a, b, a, a, c, a, a, a, b, a, c, a, b, a][i], i % 4 ? v * 0.62 : v); };
    const beat = (n, v = 1, len = 4) => { for (const [t, k, f] of [[0, 1, 74], [0.75, 0.5, 96], [1.5, 0.8, 84], [2, 0.9, 74], [2.75, 0.45, 110], [3, 0.65, 96], [3.5, 0.75, 84]]) if (t < len) drum(bar(n) + t * B, k * v, f, 0.42); for (const t of [1, 3]) if (t < len) rim(bar(n) + t * B, 0.5 * v), anvil(bar(n) + t * B, 0.09 * v); for (let i = 0; i < len * 4; i++) if (i % 2) rim(bar(n) + (i * B) / 4, 0.11 * v); };
    const D = ["D2", "F2", "E2"], F = ["F2", "A2", "G2"], Bf = ["Bb1", "D2", "C2"], C = ["C2", "E2", "D2"], G = ["G1", "Bb1", "A1"], A = ["A1", "C#2", "Bb1"], E = ["Eb2", "G2", "F2"];
    [D, D, Bf, C, D, F, G, A].forEach((r, i) => { riff(11 + i, r), beat(11 + i, i ? 0.85 : 1); });
    [[["D3", "A3", "D4", "F4"], 2], [["Bb2", "F3", "D4", "F4"], 1], [["C3", "G3", "C4", "E4"], 1], [["D3", "A3", "F4", "A4"], 1], [["F3", "C4", "F4", "A4"], 1], [["G2", "D3", "Bb3", "G4"], 1], [["A2", "E3", "C#4", "A4"], 1]].reduce((n, [c, k]) => (pad(bar(n), BAR * k - 0.1, c, 0.075, 2000, 0.08), sing(bar(n), BAR * k - 0.2, c.slice(-2), n > 14 ? 0.2 : 0.12), n + k), 11);
    const tune = (n, notes) => notes.reduce((t, [k, len]) => (k && horn(t, len * B, k), t + len * B), bar(n));
    tune(11, [["D4", 1.5], ["F4", 0.5], ["E4", 1], ["D4", 1], ["A3", 2], ["C4", 1], ["D4", 1], ["Bb3", 1.5], ["D4", 0.5], ["F4", 1], ["E4", 1], ["E4", 2], ["C4", 1], ["E4", 1]]);
    tune(15, [["D4", 1.5], ["F4", 0.5], ["A4", 2], ["G4", 1], ["F4", 1], ["C4", 2], ["D4", 1.5], ["Bb3", 0.5], ["G4", 2], ["A4", 2], ["C#4", 1], ["E4", 1]]);
    boom(bar(11)), boom(bar(15), 0.7), rise(bar(17), BAR * 2, 0.34);
    // 우두머리 (19~20마디)와 마지막 한 칼 (21마디)
    boom(bar(19)), riff(19, D, 0.36), riff(20, E, 0.36), beat(19, 1.1), beat(20, 1.1), boom(bar(20), 0.8);
    pad(bar(19), 2.4, ["D3", "A3", "D4", "A4"], 0.09, 2400, 0.05), pad(bar(20), 2.4, ["Eb3", "Bb3", "Eb4", "G4"], 0.09, 2600, 0.05), sing(bar(19), 2.3, ["D4", "A4", "D5"], 0.26), sing(bar(20), 2.3, ["Eb4", "Bb4", "Eb5"], 0.28);
    tune(19, [["D4", 0.75], ["D4", 0.25], ["F4", 1], ["A4", 2], ["Bb4", 1.5], ["G4", 0.5], ["Eb4", 2]]);
    for (let i = 0; i < 8; i++) drum(bar(20.5) + (i * B) / 4, 0.4 + i * 0.07, 96, 0.22);
    rise(bar(20), BAR, 0.3);
    { const k = marks.kill; for (let t = bar(21); t < k - 0.05; t += B / 4) bow(t, "D2", 0.3); boom(bar(21), 0.8), boom(k, 1.25), sing(k, 2.4, ["D4", "A4", "D5"], 0.16), pad(k, 2.6, ["D2", "D5"], 0.07, 1500, 0.4); }
    // 이름 (23마디~): 장작 옆의 조용한 끝맺음
    const T = 57.5;
    boom(T, 1.1), pad(T, 3.6, ["D2", "A2", "D3", "F3", "A3"], 0.1, 1300, 0.05), sing(T, 3.4, ["D4", "A4"], 0.15), chime(T, "D5", 0.32), chime(T, "A5", 0.16);
    [["A4", 1], ["D5", 2], ["F5", 3], ["E5", 4], ["D5", 5.5], ["A4", 7]].forEach(([n, t]) => (pluck(T + t * B, n, 0.26), chime(T + t * B, n, 0.09)));
    pad(T + 2.5, 2.4, ["Bb2", "F3", "D4"], 0.05, 1100, 0.8);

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
