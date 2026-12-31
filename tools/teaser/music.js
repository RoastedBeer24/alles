// 티저의 곡. 악기는 band.js에 있다. 분당 96박: 한 박 0.625초, 한 마디 2.5초. 편집의 길이도 이 박에 맞춘다 (cut.mjs).
window.SCORE = ({ ctx, total, marks, B, BAR, rnd, hz, env, osc, filt, noise, gain, air, strings, pad, bow, horn, sing, pluck, chime, drum, rim, anvil, boom, rise, bar, crackle, riff, beat }) => {
  // 도입 (0~5마디): 바람과 모닥불, 드문 종소리와 낮은 현
  { const [g, e] = env(air, 0, [[2, 0.09], [11, 0.07], [3, 0.0001]]); const bp = filt(g, "bandpass", 420, 0.8); for (let t = 0; t < 15; t += 1.7) bp.frequency.linearRampToValueAtTime(300 + rnd() * 420, t + 1.7); noise(bp, 0, e); }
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
};
