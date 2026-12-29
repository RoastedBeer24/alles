// 세계 지도의 그림: 양피지에 잉크로 그리고, 가 본 땅에만 물감을 들인다. 아는 것이 늘면 통째로 다시 그린다 (수십 밀리초).

import { at, noise2 } from "pixelfx";
import { PARCH, REGIONS, ROADS, type Region } from "../maps/realm";
import { dither } from "./atlas";
import { C } from "./palette";
import { makePix, type Pix } from "./pix";

const cl = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
const hash = (a: number, b: number) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
type RGB = [number, number, number];
const rgb = (c: number): RGB => [c & 255, (c >>> 8) & 255, (c >>> 16) & 255];
const mix = (a: RGB, b: RGB, k: number): RGB => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
const PAPER: RGB[] = [[158, 129, 90], [184, 155, 110], [193, 165, 119], [201, 174, 128]], INKED: RGB = [58, 38, 30], FAINT: RGB = [120, 90, 62];
const LAND: Record<string, number[]> = { wilds: C.grass, lair: C.moss, phandalin: C.grass, manor: C.dirt, forest: C.leaf, castle: C.moss, tor: C.straw, mine: C.rock };

/** 부드러운 선: 점을 지나는 곡선을 잘게 나눈다. */
export function bend(p: [number, number][], n = 16): [number, number][] {
  return p.flatMap((b, i): [number, number][] => {
    if (i === p.length - 1) return [b];
    const a = p[Math.max(0, i - 1)], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    const q = (m: 0 | 1, t: number) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3);
    return Array.from({ length: n }, (_, k) => [q(0, k / n), q(1, k / n)]);
  });
}

export function paintRealm(known: string[]): Pix {
  const { w, h } = PARCH, pix = makePix(w, h), d = pix.data;
  const been = (r: Region) => known.includes(`${r.id}!`), heard = (r: Region) => known.includes(r.id);
  const put = (x: number, y: number, c: RGB, a = 1) => {
    (x = Math.round(x)), (y = Math.round(y));
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const i = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k] + (c[k] - d[i + k]) * a;
    d[i + 3] = 255;
  };
  /** 가장 가까운 아는 땅과, 그 안쪽인 정도 (1이 한가운데, 0이 가장자리). */
  const land = (x: number, y: number): { r: Region; k: number } | null => {
    let best: { r: Region; k: number } | null = null;
    const nx = (noise2(x / 15, y / 15, 5) - 0.5) * 11, ny = (noise2(x / 15, y / 15, 9) - 0.5) * 11;
    for (const r of REGIONS) {
      // 지하는 땅 위에 색을 들이지 않는다
      if ((!been(r) && !heard(r)) || r.id === "manor") continue;
      const k = 1 - Math.hypot((x + nx - r.at[0]) / r.wide[0], (y + ny - r.at[1]) / r.wide[1]);
      if (k > 0 && (!best || k > best.k)) best = { r, k };
    }
    return best;
  };

  // 양피지: 얼룩과 결, 접었던 자리, 닳은 가장자리
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const edge = Math.min(x, y, w - 1 - x, h - 1 - y), n = noise2(x / 38, y / 30, 1) * 0.5 + noise2(x / 7, y / 9, 2) * 0.3 + hash(x, y) * 0.16;
      let v = 0.35 + n * 0.75 - Math.max(0, 1 - edge / 16) * 0.55 + dither(x, y) * 0.18;
      for (const f of [w / 3, (w * 2) / 3]) if (Math.abs(x - f) < 1) v -= 0.2; else if (Math.abs(x - f - 1.5) < 1) v += 0.12;
      if (Math.abs(y - h / 2) < 1) v -= 0.2;
      let c = PAPER[Math.floor(cl(v, 0, 0.999) * 4)];
      const l = land(x, y);
      if (l) {
        if (been(l.r)) {
          let ramp = LAND[l.r.id], tone = (l.r.id === "tor" ? 0.74 : 0.66) + (noise2(x / 9, y / 8, 3) - 0.5) * 0.36;
          // 숲의 북쪽은 재에 묻혔고, 황야에는 히스가 핀다
          if (l.r.id === "forest" && y < l.r.at[1] - 4 + (noise2(x / 8, 1, 4) - 0.5) * 10) ramp = C.ash;
          if (l.r.id === "tor" && noise2(x / 15, y / 12, 8) > 0.62) ramp = C.heath;
          c = mix(c, rgb(at(ramp, cl(tone + dither(x, y) * 0.14, 0, 0.99))), cl(l.k * 3.4 + dither(x, y) * 0.9) * 0.6);
        } else c = mix(c, FAINT, cl(l.k * 3) * 0.12);
        // 들은 땅은 어림한 둘레만 긋는다
        if (l.k < 0.03 && !been(l.r) && (x + y) % 5 < 3) c = mix(c, INKED, 0.3);
      }
      put(x, y, c);
    }

  const line = (pts: [number, number][], c: RGB, dash: [number, number] | null, a = 1, fat = false) => {
    let run = 0, [px, py] = pts[0];
    for (const [x, y] of pts.slice(1)) {
      const len = Math.hypot(x - px, y - py), n = Math.ceil(len);
      for (let i = 0; i < n; i++) {
        const t = i / n, q = run + len * t;
        if (dash && q % (dash[0] + dash[1]) > dash[0]) continue;
        put(px + (x - px) * t, py + (y - py) * t, c, a);
        if (fat) put(px + (x - px) * t, py + (y - py) * t + 1, c, a);
      }
      run += len;
      (px = x), (py = y);
    }
  };
  /** 글자로 적은 작은 그림. 색을 모르는 곳(들은 곳)은 잉크로만 찍는다. */
  const stamp = (art: string[], x: number, y: number, ink: Record<string, RGB>, plain: boolean, k = 1) => {
    const H = art.length, W = Math.max(...art.map((r) => r.length));
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        const ch = art[j][i];
        if (!ch || ch === ".") continue;
        const X = Math.round(x - W / 2) + i, Y = Math.round(y - H) + j;
        if (plain) put(X, Y, ch === "o" ? INKED : PAPER[3], ch === "o" ? 0.6 * k : 0.75 * k);
        else put(X, Y, ch === "o" ? INKED : ink[ch], k);
      }
  };

  // 물: 외곽의 호수와 거기서 남쪽으로 흐르는 강, 황야의 개울
  const wilds = REGIONS[0], sea = (x: number, y: number) => Math.hypot((x - wilds.at[0] + 12) / 19, (y - wilds.at[1] + 17) / 9);
  if (been(wilds)) {
    for (let y = 138; y < 170; y++) for (let x = 60; x < 120; x++) { const r = sea(x, y); if (r < 1) put(x, y, r > 0.86 ? INKED : rgb(at(C.water, 0.7 + 0.2 * r + dither(x, y) * 0.1)), r > 0.86 ? 0.6 : 0.85); }
    for (const [ox, oy] of [[0, 0], [1, 0]]) line(bend([[98 + ox, 158 + oy], [114, 172], [120, 190], [126, 208]]), rgb(at(C.water, 0.72)), null, 0.9);
  }

  // 길: 아는 것만. 샛길은 점선이다
  ROADS.forEach((r, i) => {
    if (!known.includes(`${i}#`)) return;
    line(bend(r.line), INKED, r.shy || i === 2 || i === 5 || i === 7 ? [3, 3] : [6, 2], 0.85, true);
  });

  // 땅마다의 결: 나무, 산, 마른풀. 뒤에서부터 찍는다
  const near = (x: number, y: number) => REGIONS.some((r) => (been(r) || heard(r)) && Math.abs(x - r.at[0]) < 19 && y > r.at[1] - 17 && y < r.at[1] + 15);
  const paths = ROADS.flatMap((r, i) => (known.includes(`${i}#`) ? bend(r.line, 6) : []));
  for (let j = 0; j < h / 7; j++)
    for (let i = 0; i < w / 8; i++) {
      const x = i * 8 + hash(i, j) * 7 + (j % 2) * 4, y = j * 7 + hash(j, i) * 5, l = land(x, y);
      if (!l || l.k < 0.1 || near(x, y) || (been(wilds) && sea(x, y - 2) < 1.35) || paths.some((p) => Math.hypot(p[0] - x, (p[1] - y + 3) * 1.2) < 7)) continue;
      const p = hash(i + 31, j + 7), plain = !been(l.r), id = l.r.id, north = y < l.r.at[1];
      const pick: keyof typeof GROW | null =
        id === "wilds" ? (p < 0.4 ? "leaf" : p < 0.52 ? "gold" : null)
        : id === "lair" ? (p < 0.5 ? "hill" : p < 0.7 ? "pine" : null)
        : id === "phandalin" ? (north ? (p < 0.4 ? "hill" : p < 0.6 ? "pine" : null) : p < 0.25 ? "leaf" : null)
        : id === "forest" ? (north ? (p < 0.35 ? "snag" : null) : p < 0.62 ? "leaf" : p < 0.8 ? "gold" : "pine")
        : id === "castle" ? (p < 0.55 ? "peak" : p < 0.75 ? "pine" : null)
        : id === "tor" ? (p < 0.26 ? "straw" : p < 0.34 && north ? "hill" : null)
        : p < 0.5 ? "hill" : null;
      if (pick) stamp(GROW[pick], x, y, TINT[pick], plain, plain ? 0.7 : 1);
    }

  // 곳마다의 그림
  for (const r of REGIONS) if (been(r) || heard(r)) stamp(ICON[r.id], r.at[0], r.at[1] + ICON[r.id].length / 2, PEN, !been(r));

  // 테두리와 나침반
  for (const [m, a] of [[5, 0.75], [8, 0.4]] as const) for (let x = m; x < w - m; x++) for (const y of [m, h - 1 - m]) put(x, y, INKED, a);
  for (const [m, a] of [[5, 0.75], [8, 0.4]] as const) for (let y = m; y < h - m; y++) for (const x of [m, w - 1 - m]) put(x, y, INKED, a);
  const cx = 32, cy = h - 38;
  for (let y = -15; y <= 15; y++)
    for (let x = -15; x <= 15; x++) {
      const q = Math.abs(x), v = Math.abs(y), r = Math.hypot(x, y);
      if (q * 3.2 + v < 14.5 || v * 3.2 + q < 11) put(cx + x, cy + y, (x < 0) !== (y < 0) ? INKED : PAPER[3], 0.85);
      else if (Math.abs(r - 12.5) < 0.6) put(cx + x, cy + y, INKED, 0.6);
    }
  return pix;
}

const c = (r: number[], v: number) => rgb(at(r, v));
const GROW = {
  leaf: [".ooo.", "oabbo", "oaabo", "ocaao", ".ooo.", "..o.."],
  gold: [".ooo.", "oabbo", "oaabo", "ocaao", ".ooo.", "..o.."],
  pine: ["..o..", ".oao.", ".oao.", "oaaao", "ocaao", "ooooo", "..o.."],
  snag: ["o...o", ".o.o.", ".ooo.", "..o..", "..o.."],
  straw: ["o..o..", ".a.a.a", ".aoaa.", "..ao.."],
  hill: ["...ooo....", "..obaao...", ".obbaacoo.", "obbaaaccao", "obaaaacccc"],
  peak: ["....o.....", "...oso....", "...osco...", "..ossaco..", "..obaaco..", ".obbaacco.", ".obaaacco.", "obbaaaccco"],
} as const satisfies Record<string, string[]>;
const TINT: Record<keyof typeof GROW, Record<string, RGB>> = {
  leaf: { a: c(C.leaf, 0.6), b: c(C.leaf, 0.86), c: c(C.leaf, 0.42) }, gold: { a: c(C.autumn, 0.66), b: c(C.autumn, 0.9), c: c(C.autumn, 0.48) }, pine: { a: c(C.pine, 0.7), c: c(C.pine, 0.5) },
  snag: {}, straw: { a: c(C.straw, 0.84) }, hill: { a: c(C.rock, 0.68), b: c(C.rock, 0.88), c: c(C.rock, 0.5) }, peak: { s: [236, 232, 224], a: c(C.rock, 0.66), b: c(C.rock, 0.86), c: c(C.rock, 0.46) },
};
const PEN: Record<string, RGB> = {
  s: c(C.rock, 0.86), S: c(C.rock, 0.99), d: c(C.rock, 0.5), k: [30, 22, 26], r: c(C.autumn, 0.72), R: c(C.autumn, 0.9), w: c(C.wood, 0.72), W: c(C.wood, 0.95), p: c(C.cloth, 0.95), g: c(C.leaf, 0.66), G: c(C.leaf, 0.9),
  y: [250, 214, 120], b: c(C.water, 0.8), t: c(C.straw, 0.86), T: c(C.straw, 0.98), m: c(C.rug, 0.76), a: c(C.ash, 0.9), u: c(C.wood, 0.5),
};
/** 곳마다의 그림. o는 잉크다. */
const ICON: Record<string, string[]> = {
  // 부서진 마차
  wilds: [
    "...........ooooo........", ".........oopppppoo......", "........opppoppppoo.....", ".......oppppoppppppo....", ".......oppo.ooppoppo....", ".......opo...oppoopo....", "......ooooooooooooooo...", "ooo...owWWwWWWwWWWwwo...", "..oooowwwwwwwwwwwwwo....",
    ".....ooooooooooooooo....", ".....owwo......owwwwo...", "....ow..wo....ow.oo.wo..", "....owoowo....ow.oo.wo..", ".....owwo......owwwwo...", "......oo........oooo....",
  ],
  // 물이 나오는 굴
  lair: [
    ".........oooo...........", "......ooosSSsoo.........", "....oosSSSsssssoo.......", "...osSSssssssssssoo.....", "..osSsssoooooosssddo....", ".osSssookkkkkkoosdddo...", ".osssokkkkkkkkkkosddo...", "osssokkkkkkkkkkkkosddo..", "ossdokkkkkkkkkkkkosdddo.", "osddokkkkkkkkkkkkosdddo.", "osddokkkbbbbkkkkkoddddo.",
    "ooooookbbbbbbkkkoooooooo", "......obbbbbo...........", ".......obbbbbo..........", ".........obbbbo.........",
  ],
  // 비탈의 마을
  phandalin: [
    ".............oo.........", "............orro........", "...........orRRro.......", "..........orRRRRro......", "....oo....oooooooo......", "...orro...oppkpppo......", "..orRRro..oppkpypo.oo...", ".orRRRRro.ooooooooorro..", ".oooooooo.......orRRro.", ".oppkppo..oooo.orRRRRro.", ".oppkpyo.orrrro.oooooooo", ".ooooooo.rRRRRro.oppkpo.", "........orRRRRRro.pykpo.",
    "........ooooooooo.ooooo.", "........oppkppypo.......", "........oppkppppo.......", "........ooooooooo.......",
  ],
  // 무너진 저택과 뚜껑문
  manor: [
    "...o...........o..", "..oso....oo...oso.", "..osoo.oosso.ossso", "..ossoossssooossso", "..ossssskksssskkso", "..osssssskkssskkso", "..ossssssssssssssd", "..oooooooooooooooo", "....okkkkkkkkko...", ".....osskkkkko....", "......osskkko.....", ".......osskko.....", "........oooo......",
  ],
  // 벼락 맞은 나무
  forest: [
    "......oooo....o....o....", "....oogGGgoo...o..o.....", "...ogGGgggggo...oao..o..", "..ogGggggggggo..oaoo....", "..oggggggggggoo.oao.....", ".oggGGgggggggo.oaao..o..", ".ogggggggoogo..oaaooo...", "..ooggooouuo..oaao......", "....ooo.ouwuooaao.......", ".........ouwuuao........", "..........owwuao........", "..........owwuo.........", "..........owwuo.........", ".........owwwuuo........", "........oooooooooo......",
  ],
  // 갈라진 성
  castle: [
    "....m...............m...", "....mm..............mm..", "....o...............o...", "o.ooo.o........o.o.ooo.o", "osossso........osososos.", "osssssso......osssssssso", ".osskso........osskksso.", ".ossssooo.oo.oooosssssdo", ".osssssso.ko.osssssssddo", ".ossssssokkoosssssssdddo", ".osssossokkkossssoossddo", ".ossokksokkossssokkosddo", ".ossokksokkossssokkosddo", ".oooooookkkkoooooooooooo", ".......okkko............", "........okko............",
  ],
  // 뿔처럼 솟은 바위와 그 위를 도는 것
  tor: [
    "....oo.........oo.......", "...osso...o...osso......", "..ossssooosooossssso....", "..os..osssssssso.osso...", ".oo....ossosso.....oo...", "........o.osso...oo.....", "...........oo...oTo.....", "...............oTTso....", "....oo........oTTssdo...", "...oTto.......oTsssdo...", "..oTTsdo.....oTTsssddo..", "..oTssdo..ooooTssssddo..", ".oTTssddooTTsoTsssdddo..", ".oTsssddoTTssdosssddddo.", "oTTsssdddoTsssdossdddddo", "oooooooooooooooooooooooo",
  ],
  // 피를 알아보는 문
  mine: [
    "......oooooo......", "....oosSSSssoo....", "...osSSssssssdo...", "..osSskkkkkksddo..", "..ossokkmmkkosdo..", ".osssokmkkmkosddo.", ".ossdokmkkmkosddo.", ".ossdokkmmkkosddo.", ".osddokkkkkkosddo.", ".oooooooooooooooo.",
  ],
};
