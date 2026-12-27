// 주인공: 2등신 도트 캐릭터. 정면 한 방향만 그린다 (사용자가 고른 화풍).
// 머리는 한 장을 찍어 두고, 몸은 동작마다 팔다리를 옮겨 놓는다. 글자 하나가 픽셀 하나, 글자마다 색이 정해져 있다.
// 마지막에 실루엣 바깥으로 1픽셀 검은 외곽선을 두른다. 확인: `npm run art -- hero`

import { hex } from "pixelfx";
import { INK, makePix, outline, type Pix } from "./pix";

export const HERO = {
  /** 한 칸의 크기와 발밑 기준점. */
  w: 24,
  h: 34,
  ax: 12,
  ay: 31,
  /** 열: 서기 2, 걷기 4, 뛰어오름, 내려옴, 구르기 4. */
  cols: 12,
  rows: 1,
  idle: 0,
  idleFrames: 2,
  walk: 2,
  walkFrames: 4,
  jump: 6,
  fall: 7,
  roll: 8,
  rollFrames: 4,
};

const COLORS: Record<string, number> = Object.fromEntries(
  Object.entries({
    // 머리카락: 그늘, 기본, 윤기
    h: "#3b2118", H: "#6e4028", i: "#a06c40",
    // 살갗: 그늘, 기본, 볼, 입
    s: "#c4855e", S: "#ecb88e", b: "#e59078", m: "#9c5444",
    // 눈과 눈빛
    E: "#1b1524", w: "#ffffff",
    // 겉옷: 그늘, 기본, 밝은 모서리
    t: "#1c3a54", T: "#2f6688", u: "#62a6ba",
    // 목도리: 그늘, 기본, 밝은 곳
    r: "#7c2a24", R: "#bd4a30", a: "#e27a44",
    // 허리띠와 쇠
    d: "#2a1810", B: "#4e3420", G: "#e0b050",
    // 바지
    p: "#3c2b25", P: "#644a38",
    // 장화: 그늘, 기본, 코
    o: "#1d1519", O: "#382722", q: "#564030",
  }).map(([k, v]) => [k, hex(v)]),
);

// 머리 (16 x 14). 앞머리가 이마를 덮고, 눈은 2 x 3에 눈빛 한 점.
const HEAD = [
  "....hHHHHHHh....",
  "..hHHiiHHHHHHh..",
  ".hHiiiHHHHHHHHh.",
  ".HHiHHHHHHHHHHh.",
  "hHHHHHHHHHHHHHHh",
  "hHHHhHHHHhHHHHHh",
  "hHHhSHHhSShSHHhh",
  "hHhSSShSSSSSShHh",
  "hHSwESSSSSSwESHh",
  "hhSEESSSSSSEESHh",
  ".hSEESSSSSSEEsh.",
  ".sbbSSSmmSSSbbs.",
  "..sSSSSSSSSSSs..",
  "...ssssssssss...",
];
// 몸통 (10 x 6): 목도리, 어깨, 겉옷, 허리띠
const TORSO = [
  ".rRRaRRRr.",
  "uTrRRRRrTt",
  "uTTTrRTTTt",
  "uTTTTrTTTt",
  "TTTTTTTTtt",
  "dBBBGGBBBd",
];
const HIPS = "PPPPppPPPp";

class Canvas {
  px: string[][];
  constructor(readonly w: number, readonly h: number) {
    this.px = Array.from({ length: h }, () => Array<string>(w).fill("."));
  }
  set(x: number, y: number, ch: string): void {
    if (ch !== "." && x >= 1 && y >= 1 && x < this.w - 1 && y < this.h - 1) this.px[y][x] = ch;
  }
  /** 글자 그림을 왼쪽 위 (x, y)에 찍는다. */
  stamp(rows: string[], x: number, y: number): void {
    rows.forEach((row, j) => [...row].forEach((ch, i) => this.set(x + i, y + j, ch)));
  }
  pix(): Pix {
    const out = makePix(this.w, this.h);
    for (let y = 0; y < this.h; y++)
      for (let x = 0; x < this.w; x++) {
        const c = COLORS[this.px[y][x]];
        if (c === undefined) continue;
        const k = (y * this.w + x) * 4;
        out.data[k] = c & 255;
        out.data[k + 1] = (c >>> 8) & 255;
        out.data[k + 2] = (c >>> 16) & 255;
        out.data[k + 3] = 255;
      }
    return outline(out, INK);
  }
}

interface Stance {
  /** 머리가 내려앉는 픽셀 (숨쉬기). */
  nod?: number;
  /** 몸이 솟는 픽셀 (걸음 사이, 뛰기). */
  up?: number;
  /** 다리마다: 발을 든 픽셀과, 앞으로(화면 아래로) 내민 픽셀. [왼쪽, 오른쪽] */
  lift?: [number, number];
  reach?: [number, number];
  /** 팔마다: 길이를 늘이는 픽셀(앞으로 나온 팔은 길어 보인다). 음수면 뒤로 간 팔. [왼쪽, 오른쪽] */
  arm?: [number, number];
  /** 팔을 든다 (뛰기). 1이면 옆으로 벌리고, 2면 머리 옆까지 올린다. */
  raise?: number;
  /** 다리를 벌린다 (떨어질 때). */
  spread?: number;
}

/** 서 있는 자세를 기준으로 팔다리를 옮겨 한 칸을 그린다. */
function figure(st: Stance): Pix {
  const c = new Canvas(HERO.w, HERO.h), up = st.up ?? 0;
  const ground = HERO.ay - 1; // 발바닥이 놓이는 줄
  const tx = HERO.ax - 5, ty = ground - 9 - up; // 몸통의 왼쪽 위
  const lift = st.lift ?? [0, 0], reach = st.reach ?? [0, 0], arm = st.arm ?? [0, 0], spread = st.spread ?? 0;

  // 다리: 바지 아래 장화 두 줄. 솟은 만큼 바지가 길어진다.
  for (const k of [0, 1]) {
    const x = tx + (k ? 6 + spread : -spread), top = ty + 7, bottom = ground - lift[k] + reach[k];
    for (let y = top; y <= bottom; y++) {
      const boot = y > bottom - 2, last = y === bottom;
      c.stamp([boot ? (last && !k ? "qOOo" : "OOOo") : k ? "pPPp" : "PPPp"], x, y);
    }
  }
  c.stamp([HIPS], tx, ty + 6);
  c.stamp(TORSO, tx, ty);

  // 팔: 어깨에서 내려온다. 손은 살색 한 줄.
  for (const k of [0, 1]) {
    const x = k ? tx + 10 : tx - 2, out = k ? 1 : -1, sleeve = k ? "Tt" : "uT", hand = k ? "Ss" : "SS";
    if (st.raise === 1) {
      // 옆으로 벌린 팔: 바깥으로 한 칸씩 나가며 조금 올라간다
      c.stamp([sleeve], x, ty + 1);
      c.stamp([sleeve], x + out, ty + 1);
      c.stamp([sleeve], x + out * 2, ty);
      c.stamp([hand], x + out * 3, ty - 1);
    } else if (st.raise === 2) {
      // 머리 옆으로 치켜든 팔
      for (let j = 0; j < 3; j++) c.stamp([sleeve], x + out, ty + 1 - j);
      c.stamp([sleeve], x, ty + 1);
      c.stamp([hand], x + out, ty - 2);
    } else {
      const len = 3 + Math.max(-1, arm[k]);
      for (let j = 0; j < len; j++) c.stamp([sleeve], x, ty + 1 + j);
      c.stamp([hand], x, ty + 1 + len);
    }
  }

  c.stamp(HEAD, HERO.ax - 8, ty - 14 + (st.nod ?? 0));
  return c.pix();
}

/** 구르기: 몸을 둥글게 말았다. 머리와 발이 공 둘레를 돈다. */
function ball(k: number): Pix {
  const c = new Canvas(HERO.w, HERO.h), R = 6.6, cx = HERO.ax - 0.5, cy = HERO.ay - 1 - R, a = (k / HERO.rollFrames) * Math.PI * 2 - 0.9;
  const disc = (ox: number, oy: number, r: number, paint: (lx: number, ly: number) => string) => {
    for (let y = Math.floor(oy - r); y <= Math.ceil(oy + r); y++)
      for (let x = Math.floor(ox - r); x <= Math.ceil(ox + r); x++) {
        const lx = (x - ox) / r, ly = (y - oy) / r;
        if (lx * lx + ly * ly <= 1) c.set(x, y, paint(lx, ly));
      }
  };
  // 겉옷으로 싸인 등: 왼쪽 위가 밝고 오른쪽 아래가 어둡다
  disc(cx, cy, R, (lx, ly) => (lx + ly > 0.75 ? "t" : lx + ly < -0.85 ? "u" : "T"));
  // 다리와 장화
  disc(cx + Math.cos(a + 2.5) * 3.6, cy + Math.sin(a + 2.5) * 3.6, 2.6, (lx, ly) => (lx + ly > 0.5 ? "p" : "P"));
  disc(cx + Math.cos(a + 3.2) * 4.9, cy + Math.sin(a + 3.2) * 4.9, 1.9, (lx, ly) => (lx + ly > 0.4 ? "o" : "O"));
  // 목도리가 머리 뒤로 날린다
  for (let j = 0; j < 4; j++) c.set(Math.round(cx + Math.cos(a - 0.5 - j * 0.22) * (R - 1.2 + j * 0.5)), Math.round(cy + Math.sin(a - 0.5 - j * 0.22) * (R - 1.2 + j * 0.5)), j < 2 ? "R" : "r");
  // 머리: 머리카락 덩어리에 얼굴이 조금 보인다
  const hx = cx + Math.cos(a) * 3.4, hy = cy + Math.sin(a) * 3.4;
  disc(hx, hy, 3.9, (lx, ly) => (lx + ly > 0.7 ? "h" : lx + ly < -0.9 ? "i" : "H"));
  disc(hx + Math.cos(a + 1.1) * 1.9, hy + Math.sin(a + 1.1) * 1.9, 1.7, (lx, ly) => (lx + ly > 0.5 ? "s" : "S"));
  return c.pix();
}

/** 모든 동작을 열 순서대로. */
export function heroFrames(): Pix[] {
  return [
    figure({}),
    figure({ nod: 1 }),
    // 걷기: 왼발 내딛기, 지나치기, 오른발 내딛기, 지나치기. 팔은 발과 반대로 흔든다.
    figure({ reach: [1, 0], lift: [0, 1], arm: [-1, 1] }),
    figure({ up: 1, lift: [0, 2] }),
    figure({ reach: [0, 1], lift: [1, 0], arm: [1, -1] }),
    figure({ up: 1, lift: [2, 0] }),
    figure({ up: 1, lift: [2, 2], raise: 1 }),
    figure({ up: 1, raise: 2, spread: 1 }),
    ...Array.from({ length: HERO.rollFrames }, (_, k) => ball(k)),
  ];
}

export function heroSheet(): Pix {
  const sheet = makePix(HERO.w * HERO.cols, HERO.h * HERO.rows);
  heroFrames().forEach((cell, c) => {
    for (let y = 0; y < HERO.h; y++) sheet.data.set(cell.data.subarray(y * HERO.w * 4, (y + 1) * HERO.w * 4), (y * sheet.w + c * HERO.w) * 4);
  });
  return sheet;
}
