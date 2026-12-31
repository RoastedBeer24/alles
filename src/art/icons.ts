// 가방과 알림에 쓰는 16x16 픽셀 아이콘. 글자 하나가 픽셀 하나다.

const INK: Record<string, string> = {
  k: "#1a1220", s: "#aeb9c4", S: "#eef4f6", d: "#6c7686", g: "#d8a640", G: "#ffe08a", b: "#6e4426", B: "#9d6a3e", r: "#a03a2c", R: "#d85a48", w: "#efe6c4", n: "#96593a", p: "#e0503c", P: "#ff9a7c", c: "#cfe6f4",
};
const ART = {
  longsword: ["..............kk", ".............kSk", "............kSsk", "...........kSsk.", "..........kSsk..", ".........kSsk...", "........kSsk....", ".......kSsk.....", "..kk..kSsk......", "..kgkkSsk.......", "...kgksk........", "...kbgk.........", "..kbBkgk........", ".kbBk.kgk.......", "kgBk...kk.......", "kkk............."],
  // 장검과 같은 꼴에 날만 푸르다
  guardblade: ["..............kk", ".............kSk", "............kSck", "...........kSck.", "..........kSck..", ".........kSck...", "........kSck....", ".......kSck.....", "..kk..kSck......", "..kgkkSck.......", "...kgkck........", "...kbgk.........", "..kbBkgk........", ".kbBk.kgk.......", "kgBk...kk.......", "kkk............."],
  scimitar: ["................", ".........kkkkk..", ".......kkSSSSsk.", "......kSSssssnk.", ".....kSssskkkk..", "....kSssnk......", "....kSssk.......", "...kSsnk........", "...kSssk........", "...kSsk.........", "..kksskk........", "..kbbbbk........", "...kBbk.........", "...kBbk.........", "...kbbk.........", "....kk.........."],
  greatsword: ["...........kkkk.", "..........kSSssk", ".........kSSsssk", "........kSSssndk", ".......kSSsssdk.", "......kSSsssdk..", ".....kSSssndk...", "....kSSsssdk....", ".kk.kSsssdk.....", ".kgkkSssdk......", "..kggksdk.......", "...kggkk........", "..kbBkgk........", ".kbBk.kgk.......", "kgBk...kk.......", "kkk............."],
  chain: ["...kkk....kkk...", "..kssdkkkkssdk..", ".ksSsdsdsdsSsdk.", "ksdsdsdsdsdsdsdk", "kdsdkdsdsdskdsdk", "ksdk.ksdsdk.ksdk", ".kk..kdsdsk..kk.", ".....ksdsdk.....", ".....kdsdsk.....", ".....ksdsdk.....", ".....kbbgbk.....", ".....kdsdsk.....", "....kdsdsdsk....", "....ksdsdsdk....", "....kdkdskdk....", ".....k.kk.k....."],
  splint: ["...kkk....kkk...", "..kSSskkkkSSsk..", ".kSssdSSSSdSssk.", ".kssdkssssdkssdk", ".kddkkddddk.kddk", "..kk.kSSSSk..kk.", ".....kssnsk.....", ".....kddddk.....", ".....kSSSSk.....", ".....kssssk.....", ".....kbggbk.....", "....kSSkSSSk....", "....kssksnsk....", "....kddkdddk....", "....kssksssk....", ".....kk.kkk....."],
  fang: ["....kkkkkkkk....", "...kbkkkkkkbk...", "..kbk......kbk..", "..kbk......kbk..", "..kbk......kbk..", "...kbk....kbk...", "...kbkk..kkbk...", "....kbgkkgbk....", ".....kgGGgk.....", "....kkkggkkk....", "....kwwkkwwk....", "....kSwkkSwk....", "....kSwkkSwk....", ".....kwkkwk.....", ".....kSk.kk.....", "......k........."],
  potion: ["................", "......kkkk......", "......kBbk......", "......kkkk......", "......kcck......", "......kcck......", ".....kkcckk.....", "....kccccSck....", "...kcppppPSck...", "...kpppppPPpk...", "..kppppppppPpk..", "..kppppppppppk..", "..krpppppppprk..", "...krpppppprk...", "....krrrrrrk....", ".....kkkkkk....."],
  gold: ["................", "................", ".......kkkk.....", "......kGGGgk....", ".....kGgkkGgk...", ".....kGgkkGgk...", "......kGGggk....", "..kkkkkkkkkk....", ".kGGGgkkGGGgk...", "kGgkkGgkGkkGgk..", "kGgkkGgkGkkGgk..", ".kGGggkkGGggkkk.", "..kkkkk.kkkkkGgk", ".......kGGGggggk", "........kkkkkkk.", "................"],
} as const;

// ---- 선과 점으로 그리는 아이콘. 다 그린 뒤에 검은 테두리를 두른다.

class Pen {
  readonly px: (string | null)[] = Array(256).fill(null);
  dot(x: number, y: number, c: string): this {
    x = Math.round(x);
    y = Math.round(y);
    if (x >= 0 && y >= 0 && x < 16 && y < 16) this.px[y * 16 + x] = INK[c] ?? c;
    return this;
  }
  line(x0: number, y0: number, x1: number, y1: number, c: string, w = 1): this {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
    for (let i = 0; i <= n; i++) for (let k = 0; k < w; k++) this.dot(x0 + ((x1 - x0) * i) / n + k, y0 + ((y1 - y0) * i) / n, c);
    return this;
  }
  box(x: number, y: number, w: number, h: number, c: string): this {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, c);
    return this;
  }
  disc(x: number, y: number, r: number, c: string): this {
    for (let j = 0; j < 16; j++) for (let i = 0; i < 16; i++) if (Math.hypot(i - x, j - y) <= r) this.dot(i, j, c);
    return this;
  }
  /** 활처럼 휜 선. a, b는 라디안, 시계 방향. */
  arc(x: number, y: number, r: number, a: number, b: number, c: string): this {
    for (let i = 0; i <= 40; i++) this.dot(x + Math.cos(a + ((b - a) * i) / 40) * r, y + Math.sin(a + ((b - a) * i) / 40) * r, c);
    return this;
  }
  /** 가운데 세로줄을 축으로 좌우가 같은 그림: 줄마다 [시작 높이, 왼쪽 끝] */
  rows(list: [number, number][], c: string): this {
    for (const [y, x] of list) this.box(x, y, 16 - 2 * x, 1, c);
    return this;
  }
  outline(): this {
    const old = [...this.px];
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        if (!old[y * 16 + x] && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < 16 && y + b >= 0 && y + b < 16 && old[(y + b) * 16 + x + a])) this.dot(x, y, "k");
    return this;
  }
}
/** 보석이 박힌 반지. */
const ring = (p: Pen, gem: string, shine: string) => p.arc(8, 10, 4, 0, Math.PI * 2, "g").arc(8, 10, 3.2, 0, Math.PI * 2, "g").arc(8, 10, 4, 2.6, 4.2, "G").box(6, 2, 4, 4, gem).box(7, 1, 2, 6, gem).dot(6, 3, shine).dot(7, 2, shine);
const vest = (p: Pen, a: string, b: string, c: string) => p.box(3, 3, 10, 4, a).box(4, 7, 8, 7, a).box(6, 2, 4, 2, "k").box(3, 6, 10, 1, b).box(4, 10, 8, 1, c).box(4, 13, 8, 1, b).box(2, 3, 2, 3, b).box(12, 3, 2, 3, b);
const rod = (p: Pen, a: string, b: string) => p.line(2, 13, 9, 6, "b", 2).line(3, 12, 8, 7, "B").disc(11, 4.5, 3, a).disc(11, 4.5, 1.4, b).dot(10, 3, "S");
const DRAWN = {
  greataxe: (p: Pen) => p.line(3, 14, 11, 3, "b", 2).line(3, 13, 10, 4, "B").disc(7, 4, 3.6, "s").disc(13, 7, 2.6, "s").line(4, 2, 4, 6, "S").line(3, 4, 5, 7, "S").line(8, 7, 11, 3, "b", 2),
  shortsword: (p: Pen) => p.line(6, 9, 12, 3, "s", 2).line(6, 8, 12, 2, "S").line(3, 8, 7, 12, "g").line(2, 13, 4, 11, "B", 2),
  rapier: (p: Pen) => p.line(5, 10, 14, 1, "S").disc(4.5, 10.5, 2.2, "g").dot(4, 10, "G").line(1, 14, 3, 12, "b"),
  mace: (p: Pen) => p.line(2, 13, 8, 7, "b", 2).disc(11, 4.5, 3, "s").dot(10, 3, "S").dot(11, 0.6, "s").dot(15, 4, "s").dot(11, 8.6, "d").dot(7, 4, "s").dot(12, 5, "d"),
  staff: (p: Pen) => p.line(2, 14, 11, 3, "b", 2).line(3, 13, 11, 3, "B").disc(12, 2.6, 1.8, "B").dot(12, 2, "w"),
  fists: (p: Pen) => p.box(4, 4, 8, 7, "#e8b48c").line(4, 4, 11, 4, "#f6d2b0").line(6, 5, 6, 7, "#b87c58").line(8, 5, 8, 7, "#b87c58").line(10, 5, 10, 7, "#b87c58").box(3, 7, 4, 3, "#f0c49c").box(5, 11, 6, 3, "w").line(5, 12, 10, 12, "#b8a888"),
  longbow: (p: Pen) => p.arc(3, 13, 11, -Math.PI / 2 + 0.1, -0.1, "B").arc(3, 13, 10, -Math.PI / 2 + 0.1, -0.1, "b").line(4, 2, 14, 12, "w").line(3, 13, 11, 5, "s").box(10, 4, 2, 2, "S"),
  firewand: (p: Pen) => rod(p, "p", "G"),
  frostorb: (p: Pen) => p.disc(8, 7, 5, "#6cb8e8").disc(7, 6, 3, "c").dot(6, 4, "S").dot(5, 5, "S").line(5, 9, 10, 4, "S").box(5, 12, 6, 2, "g").box(4, 14, 8, 1, "G"),
  pactrod: (p: Pen) => rod(p, "#7a3ab0", "#e8a0ff"),
  robe: (p: Pen) => p.line(3, 4, 1, 10, "#39477f", 2).line(11, 4, 13, 10, "#39477f", 2).box(1, 10, 2, 1, "g").box(13, 10, 2, 1, "g").rows([[2, 6], [3, 4], [4, 4], [5, 5], [6, 5], [7, 5], [8, 5], [9, 5], [10, 4], [11, 4], [12, 4], [13, 3]], "#5468b4").box(7, 3, 2, 4, "#8c9cdc").box(5, 7, 6, 1, "g").box(3, 13, 10, 1, "g").box(7, 9, 1, 4, "#39477f"),
  leather: (p: Pen) => vest(p, "B", "b", "g"),
  scale: (p: Pen) => {
    vest(p, "s", "d", "g");
    for (let y = 4; y < 13; y += 2) for (let x = 4 + ((y / 2) % 2); x < 12; x += 2) p.dot(x, y, "S");
    return p;
  },
  flask: (p: Pen) => p.disc(7.5, 10, 4, "#7a9a7a").disc(7.5, 11, 3.2, "p").box(5, 11, 6, 1, "#ffb060").box(6, 4, 3, 3, "#a8c0a8").box(6, 2, 3, 2, "w").dot(9, 1, "G").dot(10, 0.6, "p"),
  // 던져서 깨뜨리는 물약과 던지는 칼: 날아가는 자국이 있다
  vial: (p: Pen) => p.disc(10, 9, 3.6, "p").disc(10, 9.6, 2.4, "P").line(11, 5, 13, 2, "#c8d4d8", 2).dot(14, 1, "b").dot(9, 8, "S").line(1, 8, 4, 8, "w").line(0, 11, 4, 11, "w").line(2, 14, 6, 13, "w"),
  hurl: (p: Pen) => p.line(8, 8, 13, 3, "s", 2).line(8, 7, 14, 1, "S").line(6, 7, 9, 10, "g").line(5, 11, 6, 10, "B", 2).line(0, 9, 3, 6, "w").line(1, 14, 3, 12, "w").line(5, 15, 8, 13, "w"),
  moon: (p: Pen) => p.disc(8, 8, 6, "#e8dca0").disc(11, 6.4, 5, null as never).dot(13, 4, "S").dot(14, 10, "S").dot(11, 2, "S"),
  crate: (p: Pen) => p.box(2, 3, 12, 11, "B").box(2, 3, 12, 2, "#c79a62").box(2, 12, 12, 2, "b").box(2, 3, 2, 11, "#b58450").box(12, 3, 2, 11, "#b58450").line(4, 11, 11, 5, "#d8ae78", 1),
  pebble: (p: Pen) => p.disc(7, 10, 4, "#6e7480").disc(6.4, 9.4, 3, "#9aa2ae").box(5, 7, 2, 1, "#c8ced6").disc(12, 5.4, 1.6, "#8a92a0").dot(11.6, 4.8, "#c8ced6"),
  leap: (p: Pen) => p.arc(8, 12, 6, Math.PI, Math.PI * 2, "c").line(13, 12, 11, 9, "c").line(14, 12, 15, 9, "c").box(1, 13, 5, 2, "b").box(11, 13, 4, 2, "b").disc(6, 4, 1.8, "#e8b48c").line(6, 6, 9, 8, "#5468b4", 2),
  knack: (p: Pen) => p.line(8, 1, 8, 14, "G").line(2, 8, 14, 8, "G").line(4, 4, 12, 12, "g").line(12, 4, 4, 12, "g").disc(8, 8, 2.4, "w").dot(8, 8, "c"),
  cloak: (p: Pen) => p.rows([[2, 6], [3, 5], [4, 4], [5, 4], [6, 3], [7, 3], [8, 3], [9, 2], [10, 2], [11, 2], [12, 1], [13, 1]], "r").line(8, 6, 8, 13, "#7a1e20").line(5, 7, 3, 13, "#7a1e20").line(11, 7, 13, 13, "#7a1e20").disc(8, 4.5, 1.6, "#3a1a1e").box(7, 6, 2, 1, "G"),
  zhent: (p: Pen) => p.rows([[2, 6], [3, 5], [4, 4], [5, 4], [6, 3], [7, 3], [8, 3], [9, 2], [10, 2], [11, 2], [12, 1], [13, 1]], "#2c2a38").disc(8, 4.5, 1.6, "#14121c").line(5, 8, 8, 11, "G").line(11, 8, 8, 11, "G").dot(8, 9, "G").dot(8, 12, "g"),
  sellsword: (p: Pen) => vest(p, "#8a7a5a", "#5c4e38", "#b8a47a").line(4, 3, 11, 4, "#4c7a5a", 2).line(10, 5, 11, 9, "#4c7a5a", 2),
  hand: (p: Pen) => p.box(5, 6, 7, 7, "#e8b48c").box(5, 2, 1, 5, "#f6d2b0").box(7, 1, 1, 6, "#f6d2b0").box(9, 2, 1, 5, "#f6d2b0").box(11, 3, 1, 5, "#f6d2b0").line(2, 7, 5, 10, "#f0c49c", 2),
  shove: (p: Pen) => p.box(1, 5, 5, 6, "#e8b48c").box(5, 4, 1, 8, "#f6d2b0").line(8, 8, 14, 8, "G", 1).line(11, 5, 14, 8, "G").line(11, 11, 14, 8, "G").line(8, 7, 13, 7, "g"),
  sneak: (p: Pen) => p.disc(8, 8, 6, "#4a5a48").rows([[6, 4], [7, 2], [8, 2], [9, 4]], "w").disc(8, 7.6, 1.8, "#3a5a2c").line(3, 13, 13, 3, "#b9d8a0"),
  rest: (p: Pen) => p.line(3, 14, 12, 11, "b", 2).line(3, 11, 12, 14, "B", 2).disc(8, 8.5, 3, "p").disc(8, 9, 1.8, "#ff9a4a").box(7, 3, 2, 4, "p").dot(8, 9, "G").dot(8, 10, "G"),
  food: (p: Pen) => p.disc(8, 10, 5, "B").rows([[5, 5], [4, 7]], "b").box(5, 1, 6, 3, "#b58450").box(5, 4, 6, 1, "r").disc(6.4, 9, 2, "#c79a62").line(4, 14, 12, 14, "b"),
  apple: (p: Pen) => p.disc(6, 9.5, 4.2, "#c0342c").disc(10, 9.5, 4.2, "#a82a28").disc(5, 8, 1.6, "#e8685a").line(8, 6, 9, 2, "b").line(9, 4, 12, 3, "#5a8a3a", 2).box(6, 13, 4, 1, "#7a1e20"),
  mushroom: (p: Pen) => p.rows([[2, 6], [3, 4], [4, 3], [5, 2], [6, 2], [7, 2], [8, 3]], "#b0603a").box(4, 3, 5, 2, "#d08a58").dot(5, 6, "w").dot(9, 4, "w").dot(11, 7, "w").box(6, 9, 4, 5, "#e8dcc0").box(9, 9, 1, 5, "#b8a888"),
  ale: (p: Pen) => p.box(5, 6, 6, 9, "#6b4424").box(6, 3, 4, 3, "#7a5230").box(6, 1, 4, 2, "#c79a62").box(5, 8, 6, 4, "#e0cfa0").box(6, 9, 4, 1, "#a87a3a").box(6, 6, 1, 2, "#a8744a").box(10, 6, 1, 9, "#4a2c18"),
  bread: (p: Pen) => p.rows([[5, 4], [6, 2], [7, 1], [8, 1], [9, 1], [10, 1], [11, 2], [12, 3]], "#c08a48").rows([[5, 5], [6, 3]], "#e0b878").line(5, 6, 4, 9, "#8a5a2a").line(8, 6, 7, 9, "#8a5a2a").line(11, 6, 10, 9, "#8a5a2a").box(3, 12, 10, 1, "#8a5a2a"),
  cheese: (p: Pen) => p.rows([[4, 9], [5, 7], [6, 5], [7, 3]], "#f0d070").box(1, 8, 14, 5, "#e0b040").box(1, 8, 14, 1, "#f8e8a0").disc(5, 10.5, 1.4, "#b88428").disc(10, 11, 1, "#b88428").dot(12, 9, "#b88428").box(1, 13, 14, 1, "#b88428"),
  fish: (p: Pen) => p.disc(7, 8, 3.6, "#8a9aa0").disc(10, 8, 2.8, "#8a9aa0").disc(5, 8, 2.6, "#a8b8bc").line(12, 8, 15, 4, "#6a7a84", 2).line(12, 8, 15, 12, "#6a7a84", 2).dot(4, 7, "k").line(7, 6, 7, 10, "#6a7a84").line(10, 6, 10, 10, "#6a7a84").line(4, 5, 9, 5, "#c8d4d4"),
  jerky: (p: Pen) => p.line(3, 3, 6, 13, "#7a3428", 3).line(8, 2, 9, 12, "#8e4030", 3).line(13, 3, 12, 13, "#7a3428", 3).line(3, 4, 5, 11, "#b0604a").line(8, 3, 9, 10, "#c0705a").line(2, 7, 14, 7, "w"),
  meat: (p: Pen) => p.disc(7, 9, 5.2, "#b83a3a").disc(9, 7, 4.2, "#c84a44").disc(6.5, 9.5, 3, "#d86a5c").arc(7, 9, 5.2, 1, 3.4, "#f0d8c8").disc(8, 8, 1.4, "#f0e4d0").line(4, 8, 6, 6, "#f0b0a0"),
  stew: (p: Pen) => p.box(3, 7, 10, 6, "#7a5a44").box(4, 13, 8, 1, "#4e3828").box(2, 6, 12, 2, "#96705a").rows([[2, 6], [3, 4], [4, 3], [5, 3]], "#d8c8a0").line(3, 5, 12, 5, "#b04038").box(4, 9, 2, 3, "#a88068").box(12, 8, 1, 5, "#553c2c"),
  ham: (p: Pen) => p.disc(6.5, 9, 5, "#a84c34").disc(6, 8, 3.4, "#c86a48").disc(5, 7, 1.4, "#e8a078").line(10, 5, 13, 2, "#f0e4d0", 2).disc(13.5, 2, 1.2, "w").arc(6.5, 9, 5, 0.6, 2.4, "#6e2c20"),
  camp: (p: Pen) => p.rows([[2, 7], [3, 7], [4, 6], [5, 6], [6, 5], [7, 5], [8, 4], [9, 4], [10, 3], [11, 3], [12, 2], [13, 2]], "w").rows([[7, 7], [8, 7], [9, 6], [10, 6], [11, 6], [12, 5], [13, 5]], "#3a2c3e").line(8, 0, 8, 2, "b").line(7, 2, 2, 13, "S"),
  // ---- 판달린의 가게에서 파는 것
  warhammer: (p: Pen) => p.line(2, 14, 9, 7, "b", 2).line(3, 13, 9, 7, "B").line(8, 3, 12, 7, "s", 5).line(8, 1, 14, 7, "S").line(6, 4, 11, 9, "d").dot(2, 14, "g").dot(3, 14, "g"),
  // 날에 물결 하나가 새겨져 있다
  keenblade: (p: Pen) => p.line(6, 9, 13, 2, "s", 2).line(6, 8, 13, 1, "S").dot(9, 6, "#5aa0c8").dot(10, 6, "#5aa0c8").dot(11, 4, "#5aa0c8").line(3, 8, 7, 12, "d").line(2, 14, 4, 11, "r", 2),
  fineneedle: (p: Pen) => p.line(5, 10, 14, 1, "S").line(6, 10, 13, 3, "c").disc(4.5, 10.5, 1.8, "r").dot(4, 10, "R").line(1, 14, 3, 12, "b"),
  yewbow: (p: Pen) => p.arc(3, 13, 11, -Math.PI / 2 + 0.1, -0.1, "r").arc(3, 13, 10, -Math.PI / 2 + 0.1, -0.1, "n").line(4, 2, 14, 12, "w").disc(10.4, 5.4, 1.2, "g"),
  // 날을 따라 별의 불이 흐른다
  waveblade: (p: Pen) => p.line(6, 9, 13, 2, "#4f86c8", 2).line(6, 8, 13, 1, "#d8f0ff").dot(8, 7, "#58d8f0").dot(10, 5, "#58d8f0").dot(12, 3, "#58d8f0").line(3, 8, 7, 12, "g").line(2, 14, 4, 11, "d", 2),
  starbow: (p: Pen) => p.arc(3, 13, 11, -Math.PI / 2 + 0.1, -0.1, "#3e4a78").arc(3, 13, 10, -Math.PI / 2 + 0.1, -0.1, "#6c86c8").line(4, 2, 14, 12, "#a8e8ff").disc(10.4, 5.4, 1.4, "#58d8f0").dot(10, 5, "w"),
  starring: (p: Pen) => ring(p, "#58d8f0", "w"),
  studded: (p: Pen) => {
    vest(p, "#7a5634", "#4e3420", "d");
    for (let y = 4; y < 13; y += 3) for (let x = 5 + (y % 2); x < 12; x += 3) p.dot(x, y, "S");
    return p;
  },
  halfplate: (p: Pen) => vest(p, "B", "b", "g").box(4, 3, 8, 5, "s").box(5, 3, 3, 2, "S").line(8, 3, 8, 7, "d").box(1, 3, 3, 3, "s").box(12, 3, 3, 3, "s").dot(2, 3, "S").dot(13, 3, "S"),
  wardring: (p: Pen) => ring(p, "#6cb8e8", "S"),
  focusring: (p: Pen) => ring(p, "#b46ae0", "#f0c8ff"),
  softboots: (p: Pen) => p.box(4, 2, 5, 8, "#4a4256").box(4, 2, 5, 2, "#7a6e8a").box(4, 10, 9, 3, "#4a4256").box(10, 9, 2, 1, "#5e546c").box(4, 13, 9, 1, "#e8a0a8").line(5, 5, 5, 9, "#6a5e7a"),
  luckcoin: (p: Pen) => p.disc(8, 8, 6, "g").disc(8, 8, 4.8, "G").arc(8, 8, 4, 0.5, 2.6, "#a8701e").dot(6, 6, "#a8701e").dot(10, 6, "#a8701e").dot(6, 7, "#a8701e").dot(10, 7, "#a8701e").dot(5, 4, "S").dot(6, 3, "S"),
} satisfies Record<string, (p: Pen) => Pen>;

/** 기술의 그림. t는 바탕색, l은 밝은 색, d는 어두운 색. */
const star = (p: Pen, x: number, y: number, r: number, c: string) => p.line(x - r, y, x + r, y, c).line(x, y - r, x, y + r, c).disc(x, y, r * 0.42, c);
const GLYPHS: Record<string, (p: Pen, t: string, l: string, d: string) => Pen> = {
  sweep: (p, t, l, d) => p.arc(6, 11, 9, -1.9, 0.3, l).arc(6, 11, 8, -1.8, 0.2, t).arc(6, 11, 7, -1.6, 0, t).arc(6, 11, 6, -1.3, -0.3, d),
  heart: (p, t, l, d) => p.disc(5.2, 6, 3, t).disc(10.8, 6, 3, t).rows([[7, 2], [8, 3], [9, 4], [10, 5], [11, 6], [12, 7]], t).dot(4, 5, l).dot(5, 4, l).dot(4, 4, l).line(8, 12, 12, 8, d),
  rage: (p, t, l, d) => p.disc(8, 8, 4.5, t).line(8, 1, 8, 4, l).line(2, 3, 5, 5, l).line(14, 3, 11, 5, l).line(1, 9, 4, 9, t).line(15, 9, 12, 9, t).box(5, 7, 2, 1, d).box(9, 7, 2, 1, d).box(6, 10, 4, 1, d),
  knife: (p, t, l) => p.line(6, 9, 13, 2, t, 2).line(7, 7, 13, 1, l).line(4, 8, 7, 11, "g").line(2, 13, 4, 11, "b", 2),
  smoke: (p, t, l, d) => p.disc(5, 9.5, 3, d).disc(10.5, 9, 3.6, t).disc(7.5, 6, 3, t).disc(6.6, 5.2, 1.4, l).disc(11, 7.6, 1.3, l),
  dash: (p, t, l, d) => p.line(1, 5, 7, 5, d).line(1, 8, 8, 8, t).line(1, 11, 7, 11, d).line(8, 3, 13, 8, l, 2).line(8, 13, 13, 8, t, 2),
  fist: (p, t, l, d) => p.box(4, 5, 8, 7, t).line(4, 5, 11, 5, l).line(6, 6, 6, 8, d).line(8, 6, 8, 8, d).line(10, 6, 10, 8, d).box(3, 8, 4, 3, l).line(1, 2, 3, 4, l).line(8, 1, 8, 3, l).line(14, 2, 12, 4, l),
  arrows: (p, t, l, d) => p.line(2, 11, 10, 3, t).line(5, 14, 13, 6, t).line(7, 3, 11, 2, l).line(11, 2, 11, 6, l).line(10, 6, 14, 5, l).line(14, 5, 14, 9, l).line(1, 9, 3, 12, d).line(4, 12, 7, 15, d),
  vine: (p, t, l, d) => p.arc(5, 5, 4, 0, 3, t).arc(10, 11, 4, 3.3, 6.8, t).line(9, 5, 6, 11, t, 2).disc(12, 4, 1.8, l).disc(3, 12, 1.8, l).dot(12, 4, d).dot(3, 12, d),
  eye: (p, t, l, d) => p.rows([[5, 5], [6, 3], [7, 1], [8, 1], [9, 3], [10, 5]], l).disc(8, 7.5, 2.4, t).disc(8, 7.5, 1, d).line(8, 1, 8, 3, t).line(8, 12, 8, 14, t),
  sun: (p, t, l) => p.line(8, 0.6, 8, 15, t).line(1, 8, 15, 8, t).line(3, 3, 13, 13, t).line(13, 3, 3, 13, t).disc(8, 8, 3.6, t).disc(8, 8, 2.2, l),
  shield: (p, t, l, d) => p.rows([[2, 3], [3, 3], [4, 3], [5, 3], [6, 3], [7, 3], [8, 3], [9, 4], [10, 4], [11, 5], [12, 6], [13, 7]], t).box(3, 2, 5, 7, l).box(8, 3, 1, 9, d).box(4, 6, 8, 1, d),
  star: (p, t, l) => star(star(star(p, 7, 8, 6, t), 12, 3, 2, l), 7, 8, 2.4, l),
  note: (p, t, l, d) => p.line(6, 3, 6, 11, t).line(12, 2, 12, 10, t).line(6, 3, 12, 2, l, 1).line(6, 4, 12, 3, l).disc(4.6, 11.6, 1.9, t).disc(10.6, 10.6, 1.9, t).dot(4, 11, d),
  drop: (p, t, l, d) => p.rows([[2, 7], [3, 7], [4, 6], [5, 6], [6, 5]], t).disc(7.5, 9.5, 4, t).dot(6, 8, l).dot(5, 9, l).dot(5, 10, l).line(9, 12, 11, 10, d),
  snow: (p, t, l) => p.line(8, 1, 8, 14, l).line(2, 4, 14, 11, t).line(14, 4, 2, 11, t).line(6, 2, 8, 4, t).line(10, 2, 8, 4, t).line(6, 13, 8, 11, t).line(10, 13, 8, 11, t).disc(8, 7.6, 1.4, l),
  flame: (p, t, l, d) => p.disc(8, 10, 4, d).rows([[3, 7], [4, 7], [5, 6], [6, 6], [7, 5]], d).disc(8, 10.6, 3, t).box(7, 6, 2, 3, t).disc(8, 11.6, 1.6, l).line(4, 5, 4, 7, d).line(12, 6, 12, 8, d),
  claw: (p, t, l, d) => p.arc(1, 14, 12, -1.4, -0.4, t).arc(4, 15, 10, -1.5, -0.4, l).arc(7, 16, 8, -1.6, -0.5, t).arc(0, 14, 9, -1.3, -0.3, d),
  wave: (p, t, l, d) => p.disc(3, 8, 1.6, l).arc(3, 8, 5, -0.9, 0.9, l).arc(3, 8, 8, -0.8, 0.8, t).arc(3, 8, 9, -0.75, 0.75, t).arc(3, 8, 11.6, -0.65, 0.65, d),
  bolt: (p, t, l) => p.line(10, 1, 5, 7, t, 2).line(5, 8, 11, 8, l).line(10, 8, 4, 14, t, 2).line(9, 1, 5, 6, l),
};
export type IconName = keyof typeof ART | keyof typeof DRAWN;

function canvas(scale: number, paint: (put: (x: number, y: number, c: string) => void) => void): HTMLCanvasElement {
  const c = document.createElement("canvas"), g = c.getContext("2d")!;
  c.width = c.height = 16 * scale;
  c.className = "icon";
  paint((x, y, color) => ((g.fillStyle = color), g.fillRect(x * scale, y * scale, scale, scale)));
  return c;
}
const stamp = (p: Pen, scale: number) => canvas(scale, (put) => p.outline().px.forEach((c, i) => c && put(i % 16, Math.floor(i / 16), c)));

/** 아이콘 하나를 새 캔버스에 그린다. scale은 픽셀 하나의 크기. */
export function icon(name: IconName, scale = 3): HTMLCanvasElement {
  if (name in DRAWN) return stamp(DRAWN[name as keyof typeof DRAWN](new Pen()), scale);
  return canvas(scale, (put) => ART[name as keyof typeof ART].forEach((row, y) => [...row].forEach((k, x) => k !== "." && put(x, y, INK[k]))));
}
const shade = (hex: string, k: number) => "#" + [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)).toString(16).padStart(2, "0"); }).join("");
export function glyph(name: string, tint: string, scale = 2): HTMLCanvasElement {
  return stamp((GLYPHS[name] ?? GLYPHS.star)(new Pen(), tint, shade(tint, 0.6), shade(tint, -0.45)), scale);
}
