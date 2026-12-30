// 효과음. 소리 파일 없이 잡음과 파형을 섞어 그 자리에서 만든다.
// 브라우저는 누르기 전에는 소리를 막으므로, 첫 입력에서 켠다.

import { SKILLS } from "../sim/classes";
import type { Kind, SimEvent } from "../sim/types";
import type { Mood, Npc } from "../story/types";

const VOLUME = 1.25;

/** 기술의 그림마다 어울리는 소리. */
const VOICE: Record<string, string> = { sweep: "heavy", heart: "", rage: "surge", knife: "swing", smoke: "dodge", dash: "roll", fist: "swing", arrows: "loose", vine: "leaf", eye: "dark", sun: "holy", shield: "holy", star: "holy", note: "song", drop: "splash", snow: "ice", flame: "fire", claw: "dark", wave: "thunder", bolt: "zap" };

/** 인물의 목소리: 높이(Hz), 파형, 울림의 높이, 한 음절의 길이. */
const THROAT: Record<Npc, { pitch: number; wave: OscillatorType; size: number; len: number }> = {
  emil: { pitch: 196, wave: "sine", size: 0.91, len: 0.08 }, brina: { pitch: 170, wave: "sawtooth", size: 0.81, len: 0.106 }, ella: { pitch: 300, wave: "triangle", size: 1.22, len: 0.074 }, adela: { pitch: 330, wave: "square", size: 1.33, len: 0.064 }, ino: { pitch: 120, wave: "triangle", size: 0.74, len: 0.115 }, perr: { pitch: 345, wave: "triangle", size: 1.33, len: 0.061 }, gaspa: { pitch: 98, wave: "sawtooth", size: 0.67, len: 0.099 }, dill: { pitch: 180, wave: "triangle", size: 1.0, len: 0.077 }, odil: { pitch: 225, wave: "sine", size: 1.05, len: 0.088 }, marcel: { pitch: 82, wave: "sawtooth", size: 0.62, len: 0.112 }, finch: { pitch: 205, wave: "triangle", size: 1.12, len: 0.07 }, bruno: { pitch: 105, wave: "square", size: 0.69, len: 0.102 }, renka: { pitch: 215, wave: "sawtooth", size: 1.02, len: 0.083 }, ross: { pitch: 125, wave: "square", size: 0.76, len: 0.088 }, yuta: { pitch: 240, wave: "sawtooth", size: 1.1, len: 0.083 }, kamil: { pitch: 155, wave: "triangle", size: 0.86, len: 0.08 }, bella: { pitch: 210, wave: "square", size: 0.95, len: 0.08 }, tod: { pitch: 260, wave: "square", size: 1.24, len: 0.067 },
  vola: { pitch: 158, wave: "sawtooth", size: 0.9, len: 0.094 },
  karga: { pitch: 58, wave: "sawtooth", size: 0.56, len: 0.108 },
  mung: { pitch: 46, wave: "sawtooth", size: 0.48, len: 0.16 },
  nuga: { pitch: 148, wave: "sawtooth", size: 0.94, len: 0.11 },
  tarsh: { pitch: 72, wave: "sawtooth", size: 0.66, len: 0.11 },
  bo: { pitch: 330, wave: "square", size: 1.34, len: 0.06 },
  iso: { pitch: 118, wave: "triangle", size: 0.88, len: 0.11 },
  clover: { pitch: 280, wave: "sawtooth", size: 0.9, len: 0.14 },
  cotton: { pitch: 250, wave: "sawtooth", size: 0.9, len: 0.15 },
  pebble: { pitch: 310, wave: "sawtooth", size: 0.96, len: 0.12 },
  button: { pitch: 296, wave: "sawtooth", size: 0.94, len: 0.13 },
  heda: { pitch: 192, wave: "sawtooth", size: 0.98, len: 0.074 },
  rolf: { pitch: 82, wave: "sawtooth", size: 0.74, len: 0.092 },
  minka: { pitch: 292, wave: "square", size: 1.28, len: 0.05 },
  jaro: { pitch: 116, wave: "triangle", size: 0.88, len: 0.084 },
  ilse: { pitch: 204, wave: "triangle", size: 1.04, len: 0.09 },
  felik: { pitch: 164, wave: "square", size: 1.02, len: 0.056 },
  talon: { pitch: 52, wave: "sawtooth", size: 0.5, len: 0.2 },
  reshana: { pitch: 218, wave: "triangle", size: 1.04, len: 0.088 },
  irsas: { pitch: 262, wave: "sawtooth", size: 0.7, len: 0.082 },
  mossy: { pitch: 92, wave: "sawtooth", size: 0.6, len: 0.13 },
  limp: { pitch: 74, wave: "sawtooth", size: 0.56, len: 0.14 },
  doret: { pitch: 186, wave: "sawtooth", size: 0.92, len: 0.078 },
  hask: { pitch: 78, wave: "sawtooth", size: 0.7, len: 0.1 },
  willa: { pitch: 250, wave: "sawtooth", size: 1.1, len: 0.066 },
  juno: { pitch: 236, wave: "square", size: 1.3, len: 0.052 },
  tolm: { pitch: 90, wave: "sawtooth", size: 0.8, len: 0.09 },
  reeve: { pitch: 288, wave: "square", size: 1.24, len: 0.056 },
  orsa: { pitch: 150, wave: "triangle", size: 0.8, len: 0.15 },
  maud: { pitch: 164, wave: "triangle", size: 0.84, len: 0.14 },
  brann: { pitch: 88, wave: "triangle", size: 0.72, len: 0.15 },
  pirn: { pitch: 122, wave: "triangle", size: 0.9, len: 0.086 },
  surina: { pitch: 196, wave: "sawtooth", size: 0.95, len: 0.085 },
  vistra: { pitch: 300, wave: "sawtooth", size: 1.18, len: 0.07 },
  cora: { pitch: 342, wave: "square", size: 1.3, len: 0.056 },
  naivara: { pitch: 222, wave: "triangle", size: 1.02, len: 0.092 },
  callista: { pitch: 244, wave: "sawtooth", size: 1.08, len: 0.08 },
  tomben: { pitch: 118, wave: "sawtooth", size: 0.86, len: 0.08 },
  eilda: { pitch: 226, wave: "sawtooth", size: 1.02, len: 0.066 },
  doran: { pitch: 132, wave: "triangle", size: 0.9, len: 0.09 },
  brum: { pitch: 86, wave: "sawtooth", size: 0.74, len: 0.1 },
  fibs: { pitch: 318, wave: "square", size: 1.36, len: 0.05 },
  rask: { pitch: 108, wave: "sawtooth", size: 0.84, len: 0.086 },
  sela: { pitch: 214, wave: "sawtooth", size: 1, len: 0.072 },
  gort: { pitch: 96, wave: "sawtooth", size: 0.78, len: 0.08 },
  dorrin: { pitch: 124, wave: "square", size: 0.9, len: 0.074 },
  morgan: { pitch: 188, wave: "sawtooth", size: 0.96, len: 0.082 },
  pike: { pitch: 128, wave: "square", size: 0.92, len: 0.068 },
  wren: { pitch: 206, wave: "square", size: 1.24, len: 0.058 },
  grik: { pitch: 262, wave: "square", size: 1.4, len: 0.06 },
  greyjaw: { pitch: 70, wave: "sawtooth", size: 0.7, len: 0.12 },
  nib: { pitch: 236, wave: "square", size: 1.42, len: 0.055 },
  skab: { pitch: 206, wave: "square", size: 1.3, len: 0.072 },
  mok: { pitch: 178, wave: "triangle", size: 1.22, len: 0.064 },
  gurz: { pitch: 68, wave: "sawtooth", size: 0.66, len: 0.11 },
  maren: { pitch: 176, wave: "sawtooth", size: 0.96, len: 0.08 },
  rowan: { pitch: 272, wave: "triangle", size: 1.14, len: 0.072 },
  gureum: { pitch: 206, wave: "triangle", size: 1, len: 0.094 },
  urg: { pitch: 58, wave: "sawtooth", size: 0.6, len: 0.12 },
  valen: { pitch: 138, wave: "triangle", size: 0.92, len: 0.076 },
  hanel: { pitch: 182, wave: "sawtooth", size: 0.94, len: 0.074 },
  kol: { pitch: 104, wave: "square", size: 0.84, len: 0.084 },
  isra: { pitch: 218, wave: "sawtooth", size: 1.02, len: 0.07 },
  den: { pitch: 134, wave: "sawtooth", size: 0.94, len: 0.066 },
  zra: { pitch: 224, wave: "square", size: 1.26, len: 0.08 },
  vog: { pitch: 190, wave: "square", size: 1.24, len: 0.07 },
  tik: { pitch: 270, wave: "square", size: 1.44, len: 0.052 },
  pella: { pitch: 194, wave: "sawtooth", size: 0.98, len: 0.076 },
  otto: { pitch: 236, wave: "square", size: 1.28, len: 0.06 },
  adan: { pitch: 122, wave: "triangle", size: 0.88, len: 0.082 },
  roywyn: { pitch: 322, wave: "triangle", size: 1.36, len: 0.05 },
  tallis: { pitch: 232, wave: "triangle", size: 1.06, len: 0.092 },
  hester: { pitch: 158, wave: "triangle", size: 1, len: 0.078 },
  gav: { pitch: 86, wave: "sawtooth", size: 0.76, len: 0.096 },
  counter: { pitch: 128, wave: "sawtooth", size: 1.3, len: 0.11 },
  corin: { pitch: 146, wave: "square", size: 1.02, len: 0.06 },
  benna: { pitch: 162, wave: "sawtooth", size: 0.88, len: 0.08 },
  ulf: { pitch: 80, wave: "triangle", size: 0.74, len: 0.096 },
  dunya: { pitch: 206, wave: "triangle", size: 1, len: 0.07 },
  osk: { pitch: 262, wave: "square", size: 1.34, len: 0.058 },
  hodge: { pitch: 96, wave: "square", size: 0.82, len: 0.076 },
  lisk: { pitch: 252, wave: "sawtooth", size: 1.24, len: 0.056 },
  jory: { pitch: 148, wave: "triangle", size: 1.04, len: 0.07 },
  petra: { pitch: 190, wave: "sawtooth", size: 0.96, len: 0.074 },
  obb: { pitch: 94, wave: "triangle", size: 0.8, len: 0.1 },
  pepper: { pitch: 60, wave: "sawtooth", size: 0.5, len: 0.12 },
  bramble: { pitch: 66, wave: "sawtooth", size: 0.54, len: 0.12 },
  honey: { pitch: 72, wave: "sawtooth", size: 0.58, len: 0.11 },
  westra: { pitch: 164, wave: "triangle", size: 0.92, len: 0.092 },
  hilde: { pitch: 172, wave: "sawtooth", size: 0.94, len: 0.076 },
  barsen: { pitch: 112, wave: "triangle", size: 0.84, len: 0.08 },
  dagna: { pitch: 168, wave: "square", size: 0.9, len: 0.074 },
  harlan: { pitch: 142, wave: "triangle", size: 0.94, len: 0.068 },
  cedric: { pitch: 130, wave: "triangle", size: 0.94, len: 0.082 },
  yeva: { pitch: 214, wave: "triangle", size: 1.02, len: 0.084 },
  mirna: { pitch: 186, wave: "triangle", size: 0.98, len: 0.086 },
  bekk: { pitch: 78, wave: "sawtooth", size: 0.7, len: 0.1 },
  edran: { pitch: 104, wave: "sawtooth", size: 0.82, len: 0.09 },
  mila: { pitch: 268, wave: "sawtooth", size: 1.22, len: 0.062 },
  grun: { pitch: 92, wave: "sawtooth", size: 0.8, len: 0.088 },
  asha: { pitch: 208, wave: "sawtooth", size: 1.02, len: 0.07 },
  nan: { pitch: 226, wave: "square", size: 1.12, len: 0.09 },
  idris: { pitch: 176, wave: "triangle", size: 0.96, len: 0.08 },
  torv: { pitch: 72, wave: "sawtooth", size: 0.68, len: 0.104 },
  nils: { pitch: 238, wave: "triangle", size: 1.26, len: 0.056 },
  pol: { pitch: 132, wave: "sawtooth", size: 0.94, len: 0.07 },
  gemma: { pitch: 200, wave: "sawtooth", size: 1, len: 0.068 },
  oda: { pitch: 144, wave: "square", size: 0.82, len: 0.09 },
  sten: { pitch: 118, wave: "triangle", size: 0.9, len: 0.086 },
  rik: { pitch: 150, wave: "sawtooth", size: 1, len: 0.056 },
  tam: { pitch: 316, wave: "square", size: 1.32, len: 0.054 },
};
/** 표정에 따라 달라지는 [높이, 크기]. */
const TEMPER: Partial<Record<Mood, [number, number]>> = { laugh: [1.14, 1.1], smile: [1.05, 1], surprise: [1.2, 1.1], shout: [1.16, 1.4], fight: [0.95, 1.15], sad: [0.88, 0.75], shy: [1.04, 0.7], hurt: [1.08, 0.8] };
/** 한글 가운뎃소리 스물하나의 입 모양: 첫째와 둘째 울림의 높이. */
const VOWELS: [number, number][] = [
  [800, 1300], [580, 1850], [800, 1500], [580, 1950], [560, 1000], [500, 1900], [560, 1200], [480, 2050], [430, 800], [700, 1200], [560, 1700],
  [470, 1700], [430, 1000], [330, 850], [500, 950], [480, 1650], [330, 1900], [330, 1100], [360, 1400], [330, 1900], [300, 2250],
];

type Ear = { x: number; z: number };

/** 소리를 만드는 부분. 시험할 때는 OfflineAudioContext를 넣어 파형을 잰다. */
export class Synth {
  readonly out: GainNode;
  /** 말소리의 길. 효과음의 크기와 따로 움직인다. */
  readonly mouth: GainNode;
  private noise: AudioBuffer;

  constructor(readonly ctx: BaseAudioContext) {
    this.out = ctx.createGain();
    this.out.gain.value = VOLUME;
    // 여러 소리가 겹쳐도 찢어지지 않게 눌러 준다
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 6;
    comp.attack.value = 0.002;
    comp.release.value = 0.12;
    this.mouth = ctx.createGain();
    this.mouth.connect(comp);
    this.out.connect(comp).connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }

  /** 음량이 확 올랐다가 사그라드는 단. */
  private env(to: AudioNode, at: number, vol: number, rise: number, fall: number): GainNode {
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(vol, at + rise);
    g.gain.exponentialRampToValueAtTime(0.0001, at + rise + fall);
    g.connect(to);
    return g;
  }

  /** 걸러 낸 잡음: 바람 가르는 소리, 둔탁한 타격, 먼지. */
  hiss(to: AudioNode, at: number, type: BiquadFilterType, f0: number, f1: number, q: number, vol: number, rise: number, fall: number): void {
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter();
    s.buffer = this.noise;
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.exponentialRampToValueAtTime(f1, at + rise + fall);
    s.connect(f).connect(this.env(to, at, vol, rise, fall));
    s.start(at, Math.random() * 0.5);
    s.stop(at + rise + fall + 0.02);
  }

  /** 높이가 미끄러지는 음. */
  tone(to: AudioNode, at: number, type: OscillatorType, f0: number, f1: number, vol: number, rise: number, fall: number): void {
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, at);
    o.frequency.exponentialRampToValueAtTime(f1, at + rise + fall);
    o.connect(this.env(to, at, vol, rise, fall));
    o.start(at);
    o.stop(at + rise + fall + 0.02);
  }

  /** 쇠가 부딪히는 소리: 서로 어긋난 높은 음 여럿. */
  clang(to: AudioNode, at: number, base: number, vol: number, fall: number): void {
    [1, 1.52, 2.17, 2.94, 3.71].forEach((k, i) => this.tone(to, at, "triangle", base * k, base * k * 0.985, vol / (i + 1.4), 0.002, fall / (1 + i * 0.35)));
  }

  /** 살을 파고드는 묵직한 타격. w는 무게 (0..1). */
  thud(to: AudioNode, at: number, w: number): void {
    this.tone(to, at, "sine", 170 - 40 * w, 42, 0.9 + 0.5 * w, 0.003, 0.13 + 0.12 * w);
    this.hiss(to, at, "lowpass", 2600, 260, 0.8, 0.8 + 0.3 * w, 0.001, 0.07 + 0.05 * w);
    this.hiss(to, at, "bandpass", 3400, 1500, 1.2, 0.35, 0.001, 0.045);
  }

  /** 말소리 한 토막: 목청의 떨림을 글자의 모음에 맞는 울림 둘로 거른다. rise는 말끝의 높낮이. */
  syllable(who: Npc, char: string, mood: Mood, vol: number, rise = 0, at = this.ctx.currentTime): void {
    const v = THROAT[who], n = char.charCodeAt(0) - 0xac00, [k, loud] = TEMPER[mood] ?? [1, 1];
    const [f1, f2] = VOWELS[n >= 0 && n < 11172 ? Math.floor(n / 28) % 21 : 18], f = v.pitch * k * (0.94 + ((char.charCodeAt(0) * 7) % 13) / 100), o = this.ctx.createOscillator(), end = at + v.len + 0.05;
    o.type = v.wave;
    o.frequency.setValueAtTime(f, at);
    o.frequency.linearRampToValueAtTime(f * (1 + rise), end);
    const g = this.env(this.mouth, at, vol * loud, 0.012, v.len + 0.03);
    for (const [hz, gain, q] of [[f1, 1, 5], [f2, 0.55, 8]]) {
      const b = this.ctx.createBiquadFilter(), a = this.ctx.createGain();
      b.type = "bandpass";
      b.frequency.value = hz * v.size;
      b.Q.value = q;
      a.gain.value = gain;
      o.connect(b).connect(a).connect(g);
    }
    o.start(at);
    o.stop(end);
  }

  play(name: string, to: AudioNode = this.out, at = this.ctx.currentTime): void {
    const r = 0.92 + Math.random() * 0.16;
    switch (name) {
      case "swing": return this.hiss(to, at, "bandpass", 700 * r, 2600 * r, 1.4, 0.5, 0.05, 0.1);
      case "heavy": return this.hiss(to, at, "bandpass", 380 * r, 1700 * r, 1.1, 0.75, 0.08, 0.15);
      case "foe-swing": return this.hiss(to, at, "bandpass", 520 * r, 1500 * r, 1.3, 0.4, 0.05, 0.1);
      case "graze": return this.clang(to, at, 940 * r, 0.5, 0.16), this.hiss(to, at, "highpass", 3000, 5200, 0.7, 0.2, 0.001, 0.05);
      case "hit": return this.thud(to, at, 0.35);
      case "hit-heavy": return this.thud(to, at, 0.8);
      case "crit": return this.thud(to, at, 1), this.clang(to, at, 620 * r, 0.3, 0.42), this.tone(to, at + 0.02, "sine", 70, 34, 0.45, 0.01, 0.38);
      case "hurt": return this.thud(to, at, 0.6), this.tone(to, at + 0.01, "square", 190 * r, 96, 0.12, 0.005, 0.14);
      case "yelp": return this.tone(to, at, "sawtooth", 620 * r, 210 * r, 0.36, 0.012, 0.2), this.tone(to, at, "square", 930 * r, 300 * r, 0.11, 0.012, 0.16);
      case "die": return this.tone(to, at, "sawtooth", 540 * r, 95 * r, 0.42, 0.015, 0.42), this.tone(to, at, "square", 805 * r, 140 * r, 0.13, 0.015, 0.36);
      case "snap": return this.tone(to, at, "sawtooth", 150 * r, 88, 0.3, 0.03, 0.16), this.hiss(to, at + 0.05, "highpass", 2600, 4200, 0.8, 0.5, 0.001, 0.035);
      case "wolf-yelp": return this.tone(to, at, "triangle", 760 * r, 1180 * r, 0.3, 0.02, 0.05), this.tone(to, at + 0.06, "triangle", 1150 * r, 480 * r, 0.42, 0.005, 0.16);
      case "wolf-die": return this.tone(to, at, "triangle", 1050 * r, 260 * r, 0.45, 0.02, 0.55), this.hiss(to, at + 0.1, "bandpass", 700, 300, 1.4, 0.2, 0.05, 0.4);
      case "boss-yelp": return this.tone(to, at, "sawtooth", 260 * r, 105 * r, 0.42, 0.015, 0.24), this.tone(to, at, "square", 131 * r, 70 * r, 0.16, 0.015, 0.22);
      case "boss-die": return this.tone(to, at, "sawtooth", 300 * r, 48, 0.5, 0.03, 0.9), this.tone(to, at, "square", 152 * r, 40, 0.18, 0.03, 0.8);
      case "claw": return this.hiss(to, at, "bandpass", 2600 * r, 900, 1.6, 0.5, 0.02, 0.07), this.hiss(to, at + 0.03, "bandpass", 3200 * r, 1100, 1.6, 0.35, 0.02, 0.07);
      case "slam": return this.tone(to, at, "sine", 110, 30, 1, 0.003, 0.42), this.hiss(to, at, "lowpass", 1500, 120, 0.7, 0.9, 0.002, 0.3), this.clang(to, at, 420 * r, 0.2, 0.3);
      case "order": return this.tone(to, at, "sawtooth", 170, 250, 0.34, 0.05, 0.22), this.tone(to, at + 0.26, "sawtooth", 260, 130, 0.42, 0.03, 0.45), this.tone(to, at + 0.26, "square", 131, 66, 0.14, 0.03, 0.4);
      case "howl": return this.tone(to, at, "triangle", 300, 610, 0.2, 0.25, 0.15), this.tone(to, at + 0.3, "triangle", 610, 420, 0.24, 0.12, 0.8);
      case "loot": return this.hiss(to, at, "lowpass", 1400, 500, 0.8, 0.35, 0.02, 0.12), [0.08, 0.13, 0.2].forEach((t, i) => this.clang(to, at + t, (2300 + i * 420) * r, 0.2, 0.14));
      case "equip": return this.clang(to, at, 760 * r, 0.32, 0.22), this.hiss(to, at, "bandpass", 1200, 2600, 1.2, 0.35, 0.05, 0.12);
      case "level": return [392, 523, 659, 784, 1047].forEach((f, i) => (this.tone(to, at + i * 0.09, "triangle", f, f, 0.24, 0.01, i === 4 ? 1.2 : 0.3), this.tone(to, at + i * 0.09, "sine", f / 2, f / 2, 0.16, 0.01, 0.4)));
      case "surge": return this.tone(to, at, "sawtooth", 90, 230, 0.26, 0.12, 0.3), this.hiss(to, at, "bandpass", 400, 2800, 0.9, 0.5, 0.16, 0.25);
      case "loose": return this.tone(to, at, "triangle", 330 * r, 120, 0.9, 0.002, 0.1), this.hiss(to, at, "bandpass", 2400, 4200, 1.5, 0.25, 0.01, 0.13);
      case "hinge": return this.tone(to, at, "sawtooth", 170 * r, 120, 0.16, 0.05, 0.22), this.tone(to, at + 0.24, "triangle", 150 * r, 80, 0.7, 0.001, 0.08), this.hiss(to, at + 0.24, "lowpass", 900, 300, 1, 0.3, 0.001, 0.06);
      case "key": return [0, 0.06].forEach((t, i) => this.tone(to, at + t, "triangle", (1500 + i * 500) * r, 1200, 0.35, 0.001, 0.05));
      case "thunk": return this.tone(to, at, "triangle", 240 * r, 110, 0.9, 0.001, 0.07), this.hiss(to, at, "lowpass", 1800, 500, 1, 0.35, 0.001, 0.04);
      case "dodge": return this.hiss(to, at, "bandpass", 1900, 600, 0.9, 0.35, 0.02, 0.14);
      case "roll": return this.hiss(to, at, "lowpass", 900, 320, 0.8, 0.7, 0.04, 0.22);
      case "brace": return this.hiss(to, at, "bandpass", 1600, 3400, 1.8, 0.3, 0.03, 0.06), this.clang(to, at, 1500 * r, 0.08, 0.08);
      case "parry": return this.clang(to, at, 1180 * r, 0.75, 0.5), this.clang(to, at + 0.012, 1730 * r, 0.4, 0.35), this.tone(to, at, "sine", 220, 80, 0.6, 0.002, 0.12);
      case "stealth": return this.hiss(to, at, "lowpass", 900, 260, 0.7, 0.35, 0.1, 0.3), this.tone(to, at + 0.05, "sine", 392, 330, 0.12, 0.05, 0.4);
      case "noticed": return this.tone(to, at, "triangle", 330, 466, 0.18, 0.01, 0.18), this.tone(to, at + 0.12, "triangle", 466, 440, 0.18, 0.01, 0.25);
      case "rested": return [294, 370, 440, 587].forEach((f, i) => this.tone(to, at + i * 0.16, "sine", f, f, 0.17, 0.04, 0.7));
      case "tired": return this.hiss(to, at, "bandpass", 900, 480, 1.6, 0.4, 0.07, 0.2);
      case "land": return this.tone(to, at, "sine", 95, 45, 0.45, 0.002, 0.09), this.hiss(to, at, "lowpass", 700, 250, 0.7, 0.3, 0.002, 0.08);
      case "drop": return this.tone(to, at, "sine", 85, 38, 0.8, 0.003, 0.16), this.hiss(to, at, "lowpass", 600, 180, 0.7, 0.5, 0.003, 0.16);
      case "notice": return [660, 990].forEach((f, i) => this.tone(to, at + i * 0.1, "sine", f, f, 0.13, 0.02, 0.5));
      case "heal": return [523, 659, 784, 1047].forEach((f, i) => this.tone(to, at + i * 0.06, "sine", f, f, 0.2, 0.01, 0.3));
      case "alarm": return this.tone(to, at, "sine", 82, 55, 0.3, 0.004, 0.45), this.tone(to, at + 0.16, "sine", 82, 50, 0.36, 0.004, 0.6), this.tone(to, at + 0.16, "sawtooth", 147, 145, 0.08, 0.05, 0.6);
      case "drum": return this.tone(to, at, "sine", 96, 44, 1.5, 0.003, 0.7), this.tone(to, at, "triangle", 150, 60, 0.6, 0.001, 0.2), this.hiss(to, at, "lowpass", 700, 120, 0.8, 0.5, 0.002, 0.16);
      case "flood": return this.hiss(to, at, "lowpass", 300, 1500, 0.6, 1.5, 0.5, 3.4), this.hiss(to, at + 0.3, "bandpass", 700, 300, 0.7, 0.9, 0.4, 3), this.tone(to, at, "sine", 60, 34, 1.1, 0.1, 2);
      case "hush": return this.tone(to, at, "sine", 1760, 1300, 0.1, 0.01, 0.12), this.tone(to, at + 0.16, "sine", 1500, 900, 0.07, 0.01, 0.1), this.hiss(to, at + 0.5, "lowpass", 180, 420, 0.7, 0.25, 0.9, 2.2);
      case "tide-draw": return this.hiss(to, at, "lowpass", 900, 180, 0.8, 0.7, 1.2, 3), this.tone(to, at, "sine", 62, 48, 0.4, 1, 3);
      case "tide-boom": return this.tone(to, at, "sine", 58, 26, 1.7, 0.01, 2.2), this.tone(to, at, "triangle", 87, 40, 0.6, 0.004, 0.9), this.hiss(to, at, "lowpass", 420, 90, 0.7, 1.3, 0.02, 1.8), this.hiss(to, at + 0.4, "lowpass", 300, 1200, 0.6, 0.7, 0.9, 2.6);
      case "tide-ebb": return this.hiss(to, at, "bandpass", 900, 300, 0.7, 0.6, 0.6, 3.6);
      case "trundle": return this.tone(to, at, "triangle", 92 * r, 70, 0.4, 0.004, 0.1), this.tone(to, at + 0.07, "square", 1100 * r, 900, 0.03, 0.001, 0.03), this.hiss(to, at, "bandpass", 340 * r, 260, 1.4, 0.35, 0.03, 0.2);
      case "gale": return this.hiss(to, at, "lowpass", 240, 900, 0.8, 0.9, 1.4, 5.5), this.hiss(to, at + 0.8, "bandpass", 420, 760, 2.4, 0.4, 1.2, 5), this.hiss(to, at + 2.4, "bandpass", 900, 500, 3, 0.2, 1, 4);
      case "breath": return this.hiss(to, at, "bandpass", 700 * r, 2400, 0.8, 1, 0.08, 0.7), this.hiss(to, at + 0.1, "highpass", 2600, 1400, 0.6, 0.4, 0.1, 0.7), this.tone(to, at, "sawtooth", 110, 52, 0.4, 0.05, 0.6);
      case "win": return [392, 494, 587, 784].forEach((f, i) => this.tone(to, at + i * 0.11, "triangle", f, f, 0.24, 0.01, i === 3 ? 0.9 : 0.28));
      case "shove": return this.hiss(to, at, "lowpass", 800, 260, 0.8, 0.7, 0.02, 0.12), this.tone(to, at + 0.02, "sine", 120, 50, 0.6, 0.003, 0.14);
      case "grab": return this.hiss(to, at, "bandpass", 700 * r, 400, 1.2, 0.4, 0.02, 0.1), this.tone(to, at + 0.05, "triangle", 170 * r, 130, 0.4, 0.004, 0.08);
      case "toss": return this.hiss(to, at, "bandpass", 420 * r, 1300, 1, 0.6, 0.07, 0.18);
      case "knock": return this.tone(to, at, "triangle", 160 * r, 80, 0.8, 0.001, 0.12), this.hiss(to, at, "lowpass", 900, 300, 1, 0.4, 0.002, 0.08);
      case "shatter": return [0, 0.03, 0.07, 0.12].forEach((t, i) => (this.tone(to, at + t, "triangle", (300 - i * 40) * r, 90, 0.6 - i * 0.1, 0.001, 0.08), this.hiss(to, at + t, "bandpass", (1500 + i * 500) * r, 600, 1.4, 0.5 - i * 0.08, 0.001, 0.07)));
      case "glass": return [2600, 3400, 4300, 5200].forEach((f, i) => this.tone(to, at + i * 0.018, "triangle", f * r, f * 0.9, 0.2, 0.001, 0.12)), this.hiss(to, at, "highpass", 4200, 6500, 0.8, 0.4, 0.001, 0.12);
      case "explode": return this.tone(to, at, "sine", 95, 26, 1.3, 0.004, 0.8), this.hiss(to, at, "lowpass", 2400, 90, 0.6, 1.3, 0.004, 0.75), this.hiss(to, at + 0.05, "bandpass", 500, 160, 0.8, 0.6, 0.05, 0.6);
      case "fire": return this.hiss(to, at, "bandpass", 420 * r, 1500, 0.7, 0.75, 0.06, 0.4), this.tone(to, at, "sawtooth", 95, 60, 0.18, 0.05, 0.3);
      case "ice": return [1900, 2500, 3300].forEach((f, i) => this.tone(to, at + i * 0.03, "sine", f * r, f * 1.05, 0.16, 0.003, 0.24)), this.hiss(to, at, "highpass", 3800, 6000, 0.9, 0.35, 0.01, 0.2);
      case "zap": return this.tone(to, at, "sawtooth", 1700 * r, 90, 0.4, 0.001, 0.12), this.hiss(to, at, "highpass", 2200, 900, 0.9, 0.7, 0.001, 0.14), this.tone(to, at + 0.08, "sawtooth", 1200 * r, 120, 0.25, 0.001, 0.1);
      case "thunder": return this.tone(to, at, "sine", 120, 32, 1.1, 0.004, 0.6), this.hiss(to, at, "lowpass", 1300, 80, 0.6, 1.1, 0.004, 0.7);
      case "holy": return [659, 880, 1319].forEach((f, i) => this.tone(to, at + i * 0.04, "sine", f, f, 0.2, 0.01, 0.6)), this.hiss(to, at, "highpass", 5000, 7000, 0.8, 0.12, 0.05, 0.4);
      case "dark": return this.tone(to, at, "sawtooth", 140 * r, 62, 0.26, 0.04, 0.4), this.tone(to, at, "sine", 233, 110, 0.3, 0.03, 0.5), this.hiss(to, at, "bandpass", 300, 900, 2, 0.3, 0.1, 0.3);
      case "arcane": return this.tone(to, at, "triangle", 440 * r, 1175, 0.22, 0.02, 0.18), this.tone(to, at + 0.05, "sine", 880, 1760, 0.16, 0.02, 0.24);
      case "leaf": return this.hiss(to, at, "bandpass", 1500 * r, 3000, 0.9, 0.5, 0.05, 0.2), this.hiss(to, at + 0.1, "bandpass", 1100, 2300, 0.9, 0.4, 0.04, 0.2);
      case "song": return [587, 740, 880].forEach((f, i) => this.tone(to, at + i * 0.07, "triangle", f, f, 0.22, 0.008, 0.28));
      case "splash": return this.hiss(to, at, "bandpass", 1300, 500, 0.8, 0.6, 0.01, 0.25), this.hiss(to, at + 0.06, "highpass", 2600, 1400, 0.8, 0.2, 0.02, 0.2);
      case "refuse": return this.tone(to, at, "triangle", 196, 185, 0.22, 0.004, 0.09);
      case "die-roll": {
        // 주사위: 튀는 간격이 점점 벌어진다
        for (let i = 0, t = 0; t < 1.25; i++, t += 0.05 + i * 0.013) this.tone(to, at + t, "triangle", 1500 * (0.85 + Math.random() * 0.3), 700, 0.24 * (1 - t * 0.5), 0.001, 0.035);
        return;
      }
      case "say": return this.tone(to, at, "triangle", 520 * r, 470 * r, 0.07, 0.002, 0.05);
      case "talk": return this.hiss(to, at, "lowpass", 700, 300, 0.7, 0.25, 0.06, 0.2), this.tone(to, at + 0.03, "sine", 294, 294, 0.12, 0.05, 0.4), this.tone(to, at + 0.12, "sine", 440, 440, 0.1, 0.05, 0.5);
      case "join": return [294, 440, 554, 740].forEach((f, i) => (this.tone(to, at + i * 0.13, "triangle", f, f, 0.2, 0.02, i === 3 ? 1.1 : 0.35), this.tone(to, at + i * 0.13, "sine", f / 2, f / 2, 0.13, 0.02, 0.5)));
      case "swap": return this.hiss(to, at, "bandpass", 700, 2200, 1.1, 0.3, 0.04, 0.1), this.tone(to, at + 0.04, "triangle", 392, 587, 0.14, 0.01, 0.12);
      case "command": return this.tone(to, at, "triangle", 440, 440, 0.16, 0.005, 0.08), this.tone(to, at + 0.09, "triangle", 587, 587, 0.16, 0.005, 0.14);
      case "save-ok": return this.tone(to, at, "triangle", 587, 587, 0.25, 0.005, 0.2), this.tone(to, at + 0.09, "triangle", 880, 880, 0.25, 0.005, 0.4);
      case "save-bad": return this.tone(to, at, "triangle", 220, 208, 0.2, 0.005, 0.25), this.tone(to, at + 0.11, "triangle", 156, 147, 0.24, 0.005, 0.5);
    }
  }
}

export class Sound {
  private synth: Synth | null = null;
  private power = 1;
  /** 소리의 크기 (0..1). */
  set level(v: number) {
    this.power = v;
    if (this.synth) this.synth.out.gain.value = VOLUME * v;
  }

  /** 첫 입력에서 부른다. */
  wake(): void {
    if (!this.synth && typeof AudioContext !== "undefined") (this.synth = new Synth(new AudioContext())), (this.level = this.power);
    const c = this.synth?.ctx as AudioContext | undefined;
    if (c?.state === "suspended") void c.resume();
  }

  /** 말소리의 크기 (0이면 내지 않는다). 효과음의 크기와는 따로다. */
  voice = 0;
  private spoke = 0;
  /** 글자가 나타날 때마다 부른다. 잇달아 불러도 음절은 겹치지 않을 만큼만 낸다. */
  speak(who: Npc, text: string, at: number, mood: Mood): void {
    const s = this.synth, c = text[at];
    if (!s || !this.voice || s.ctx.state !== "running" || !/[가-힣]/.test(c)) return;
    const now = s.ctx.currentTime;
    if (now - this.spoke < 0.082) return;
    this.spoke = now;
    // 말끝: 물음은 올라가고 마침은 내려간다
    const tail = /^.{0,2}([.!?…])/.exec(text.slice(at + 1))?.[1];
    s.syllable(who, c, mood, 0.6 * this.voice, tail === "?" ? 0.28 : tail ? -0.14 : 0);
  }

  /** 화면에서 누른 것의 소리. */
  tap(name: "say" | "command" | "notice"): void {
    this.at(name, null, { x: 0, z: 0 });
  }

  /** 듣는 사람에게서 멀수록 작게, 옆에서 나면 그쪽 귀로. */
  private at(name: string, ev: { x: number; z: number } | null, ear: Ear): void {
    const s = this.synth;
    if (!s || !name || !this.power || s.ctx.state !== "running") return;
    if (!ev) return s.play(name);
    const d = Math.hypot(ev.x - ear.x, ev.z - ear.z);
    if (d > 16) return;
    const g = s.ctx.createGain(), p = s.ctx.createStereoPanner();
    g.gain.value = 1 / (1 + (d / 5) ** 2);
    p.pan.value = Math.max(-0.7, Math.min(0.7, (ev.x - ear.x) / 9));
    g.connect(p).connect(s.out);
    s.play(name, g);
    setTimeout(() => p.disconnect(), 2500);
  }

  /** 상호작용과 기술의 소리. 맡은 것이면 true. */
  private craft(ev: SimEvent, me: number, ear: Ear): boolean {
    switch (ev.kind) {
      case "art": return this.at(VOICE[SKILLS[ev.id].glyph] ?? "arcane", ev, ear), true;
      case "harm": return ev.dmg > 0 && this.at(ev.to === me ? "hurt" : "hit", ev, ear), true;
      case "shove": case "grab": case "toss": case "knock": case "explode": return this.at(ev.kind, ev, ear), true;
      case "boulder": return this.at("slam", ev, ear), this.at("shatter", ev, ear), true;
      case "wrest": return this.at(ev.ok ? "grab" : "dodge", ev, ear), true;
      case "raised": return this.at("rested", ev, ear), true;
      case "join": return this.at("join", null, ear), true;
      case "talk": return ev.on && ev.by === me && this.at("talk", null, ear), true;
      case "control": return ev.to === me && this.at("swap", null, ear), true;
      case "check": {
        if (ev.by !== me) return true;
        this.at("die-roll", null, ear);
        setTimeout(() => this.at(ev.ok ? "save-ok" : "save-bad", null, ear), 1400);
        return true;
      }
      case "drum": case "flood": return this.at(ev.kind, ev, ear), true;
      case "tide": return ev.by === me && this.at(`tide-${ev.phase}` as const, null, ear), true;
      case "trundle": return this.at("trundle", ev, ear), true;
      case "gale": return ev.by === me && this.at(ev.on ? "gale" : "hush", null, ear), true;
      case "breath": return this.at("breath", ev, ear), true;
      case "splash": return this.at("splash", ev, ear), true;
      case "smack": return this.at("drop", ev, ear), true;
      case "putDown": return this.at("land", ev, ear), true;
      case "shatter": return this.at(ev.what === "flask" || ev.what === "vial" ? "glass" : ev.what === "pebble" ? "knock" : "shatter", ev, ear), true;
      case "burst": return this.at(ev.look === "frost" ? "ice" : "thunk", ev, ear), true;
      case "react": return this.at({ ignite: "fire", douse: "dodge", freeze: "ice", melt: "dodge", electrify: "zap", spill: "splash", blast: "" }[ev.what], ev, ear), true;
      case "hinge": return this.at("hinge", ev, ear), true;
      case "key": return ev.by === me && this.at("key", null, ear), true;
      case "filch": return ev.how === "caught" ? (this.at("refuse", ev, ear), true) : (this.at(ev.how === "pick" ? (ev.ok ? "key" : "knock") : ev.how === "pry" ? (ev.ok ? "shatter" : "thunk") : "putDown", ev, ear), true);
      case "yield": return this.at("drop", ev, ear), true;
      case "garb": return ev.by === me && this.at(ev.how === "pass" ? "save-ok" : ev.how === "fail" ? "save-bad" : ev.how === "mask" || ev.how === "fade" ? "holy" : "land", null, ear), true;
      case "knack": return this.at(!ev.ok ? "save-bad" : ["fighter", "rogue", "ranger", "monk"].includes(ev.what) ? "land" : ev.what === "barbarian" ? "surge" : "holy", ev, ear), true;
      case "read": return ev.by === me && this.at("save-ok", null, ear), true;
      case "slip": return this.at("drop", ev, ear), true;
      case "refuse": return ev.by === me && this.at("refuse", null, ear), true;
      case "broke": return ev.by === me && this.at("save-bad", null, ear), true;
      case "grown": return this.at("holy", null, ear), true;
      case "endure": return this.at("surge", ev, ear), true;
      case "tell": return true;
      case "slept": return this.at("win", null, ear), true;
      case "buff": return true;
    }
    return false;
  }

  event(ev: SimEvent, me: number, ear: Ear, kindOf: (id: number) => Kind | undefined): void {
    const foe = (id: number) => kindOf(id) !== "player";
    if (this.craft(ev, me, ear)) return;
    if (ev.kind === "swing") {
      const k = kindOf(ev.by);
      this.at(k === "wolf" || k === "rust" ? (ev.blow === 1 ? "claw" : "snap") : k === "owlbear" ? (ev.blow === 2 ? "slam" : "claw") : k === "nothic" ? (ev.blow === 2 ? "" : "claw") : k === "drake" ? (ev.blow === 2 ? "" : ev.blow > 2 ? "slam" : "claw") : k === "wyvern" ? (ev.blow === 0 ? "snap" : ev.blow === 1 ? "foe-swing" : ev.blow === 4 ? "" : "slam") : k === "ogre" || k === "rothe" ? "slam" : k === "sheep" ? "" : k === "chief" ? (ev.blow === 1 ? "slam" : "heavy") : k === "orc" ? "heavy" : k === "hurler" ? "" : k === "blight" ? "claw" : k === "horse" || k === "stag" ? "slam" : (k === "boss" || k === "king") && ev.blow === 2 ? "slam" : (k === "archer" && ev.blow !== 1) || (k === "shaman" && ev.blow === 0) ? "" : k === "boss" || k === "king" ? "heavy" : k !== "player" ? "foe-swing" : ev.blow === 2 ? "heavy" : "swing", ev, ear);
    }
    else if (ev.kind === "hit") {
      this.at(ev.to === me && ev.quality !== "graze" ? "hurt" : ev.quality === "hit" ? (ev.blow === 2 ? "hit-heavy" : "hit") : ev.quality, ev, ear);
      const k = kindOf(ev.to);
      if (foe(ev.to) && (ev.kill || ev.quality !== "graze")) this.at((k === "wolf" ? "wolf-" : k === "boss" || k === "king" || k === "owlbear" || k === "nothic" || k === "horse" || k === "drake" || k === "stag" || k === "chief" || k === "ogre" || k === "wyvern" || k === "rothe" || k === "rust" ? "boss-" : "") + (ev.kill ? "die" : "yelp"), ev, ear);
    } else if (ev.kind === "loose" || ev.kind === "thunk" || ev.kind === "dodge" || ev.kind === "roll" || ev.kind === "heal") this.at(ev.kind, ev, ear);
    else if (ev.kind === "trip") this.at("drop", ev, ear);
    else if (ev.kind === "shield") this.at("graze", ev, ear);
    else if (ev.kind === "howl" || ev.kind === "order") this.at(ev.kind, ev, ear);
    else if (ev.kind === "fallDamage") this.at("hurt", ev, ear);
    else if (ev.kind === "land") this.at(ev.hard ? "drop" : "land", ev, ear);
    else if (!("by" in ev) || ev.by !== me) return;
    else if (ev.kind === "tired" || ev.kind === "rested") this.at(ev.kind, null, ear);
    else if (ev.kind === "brace" || ev.kind === "parry") this.at(ev.kind, ev, ear);
    else if (ev.kind === "stealth") this.at(ev.ok ? "stealth" : "noticed", null, ear);
    else if (ev.kind === "spot") this.at("noticed", ev, ear);
    else if (ev.kind === "rest" && ev.why !== "start") this.at("tired", null, ear);
    else if (ev.kind === "initiative") this.at("alarm", null, ear);
    else if (ev.kind === "loot" || ev.kind === "equip" || ev.kind === "surge") this.at(ev.kind, null, ear);
    else if (ev.kind === "trade") this.at("loot", null, ear);
    else if (ev.kind === "level") setTimeout(() => this.at("level", null, ear), 1100);
    else if (ev.kind === "end" && ev.won) this.at("win", null, ear);
    else if (ev.kind === "save") {
      this.at("die-roll", null, ear);
      setTimeout(() => this.at(ev.ok ? "save-ok" : "save-bad", null, ear), 1333);
    }
  }
}
