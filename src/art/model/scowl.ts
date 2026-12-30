// 적과 짐승의 표정. 얼굴을 새로 그리지 않고, 그려 둔 눈과 입에서 눈꺼풀과 벌린 입을 끌어내 얇은 판으로 덧댄다.
// 뼈의 이름은 face_표정이고 평소에는 꺼져 있다. 언제 켜는지는 src/render/hero-model.ts의 emote가 정한다.
//   shut 눈을 감는다 (깜박임, 잠, 쓰러짐)   weak 눈이 반쯤 감긴다 (크게 다쳤다)   hurt 한쪽 눈을 질끈 감고 이를 악문다   roar 입을 크게 벌린다 (공격)

import type { Paint } from "./kit";
import type { BoneDef, BoxDef, RGBA, V3 } from "./types";

export const SCOWLS = ["shut", "weak", "hurt", "roar"] as const;
type Stamp = [art: string[], x: number, y: number, flip?: boolean];
interface Look {
  /** 얼굴의 반폭과 윗변. visage에 준 값과 같다 (1단위 4픽셀). */
  half: number;
  top: number;
  skin: Paint;
  ink: Record<string, RGBA>;
  eyes: Stamp[];
  /** 눈을 감으면 살갗이 되는 글자 (눈동자와 흰자). */
  open: string;
  /** 감은 눈의 선. */
  lid?: string;
  /** 눈썹이 따로 있으면 감을 때 눈매의 윗선까지 지우고 아래의 선만 남긴다. */
  bare?: boolean;
  /** 입. 없으면 눈만 움직인다 (천으로 가린 궁수, 턱이 따로 움직이는 짐승). */
  mouth?: Stamp;
  /** 벌린 입의 속과 이. */
  maw?: [inside: string, tooth: string];
}

const rows = (s: Stamp): string[] => (s[3] ? s[0].map((r) => [...r].reverse().join("")) : s[0]);

/** 눈꺼풀을 k만큼 (0..1) 내린다. 1이면 감는다. */
function lidded(art: string[], open: string, lid: string, k: number, bare = false): string[] {
  const g = art.map((r) => [...r]), last = Math.max(...art.map((r, y) => ([...r].some((c) => open.includes(c)) ? y : -1)));
  for (let x = 0; x < g[0].length; x++) {
    const ys = g.map((r, y) => (open.includes(r[x]) ? y : -1)).filter((y) => y >= 0);
    // 눈매의 윗선을 지운다. 감은 선에 이어지는 끝만 남긴다
    if (bare && k === 1) for (let y = 0; y < (ys.length ? ys[ys.length - 1] : last - 1); y++) if (g[y][x] === lid) g[y][x] = "_";
    if (!ys.length) continue;
    const top = ys[0], low = ys[ys.length - 1], to = Math.min(low, Math.round(top + (low - top) * k));
    for (let y = top; y < to; y++) if (open.includes(g[y][x])) g[y][x] = "_";
    g[to][x] = lid;
  }
  return g.map((r) => r.join(""));
}
/** 크게 벌린 입: 위아래에 이가 섰다. */
function gape(w: number, h: number, rim: string, [inside, tooth]: [string, string]): string[] {
  return Array.from({ length: h }, (_, y) => {
    const cut = y === 0 ? 2 : y === h - 1 ? 4 : y >= h - 2 ? 2 : y === 1 ? 1 : 0;
    return Array.from({ length: w }, (_, x) => {
      const d = Math.min(x, w - 1 - x) - cut;
      if (d < 0) return "_";
      if (d === 0 || y === 0 || y === h - 1) return rim;
      if (y === 1) return x % 3 === 1 ? rim : tooth;
      if (y === 2) return x % 3 === 2 ? tooth : inside;
      return y === h - 2 && x % 4 !== 1 ? tooth : inside;
    }).join("");
  });
}
/** 악문 이. 입꼬리가 처진다. */
function clench(w: number, h: number, rim: string, tooth: string): string[] {
  return Array.from({ length: h }, (_, y) => Array.from({ length: w }, (_, x) => {
    const d = Math.min(x, w - 1 - x), s = y - (d < 2 ? 1 : 0);
    if (d < 1 && (y < 2 || y === h - 1)) return "_";
    if (s < 0 || s > 4) return "_";
    return s === 0 || s === 4 || d === 0 ? rim : s === 2 || x % 3 === 0 ? rim : tooth;
  }).join(""));
}

/** 표정의 판을 놓고 뼈를 돌려준다. head는 얼굴의 앞면을 이루는 블록들, pivot은 머리 뼈의 축이다. */
export function scowls(boxes: BoxDef[], head: BoxDef[], pivot: V3, o: Look): BoneDef[] {
  const lid = o.lid ?? "K", rim = "m", maw = o.maw ?? ["L", "t"], eye = (k: number) => o.eyes.map((s): Stamp => [lidded(rows(s), o.open, lid, k, o.bare), s[1], s[2]]);
  const mouth = (make: (w: number, h: number) => string[], tall: number): Stamp[] => {
    if (!o.mouth) return [];
    const [art, x, y] = o.mouth, w = art[0].length, h = art.length;
    return [[make(w, Math.max(h, tall)), x, y - Math.max(0, tall - h - 1)]];
  };
  const sets: Record<(typeof SCOWLS)[number], Stamp[]> = {
    shut: eye(1),
    weak: eye(0.5),
    hurt: [...eye(1).slice(0, 1), ...eye(0.45).slice(1), ...mouth((w, h) => clench(w, h, rim, maw[1]), 5)],
    roar: mouth((w, h) => gape(w, h, rim, maw), 8),
  };
  const front = Math.min(...head.map((b) => b.from[2])), out: BoneDef[] = [];
  for (const [name, stamps] of Object.entries(sets)) {
    if (!stamps.length) continue;
    out.push({ name: `face_${name}`, parent: "head", pivot });
    stamps.forEach(([art, x, y], n) => {
      const left = o.half - x / 4, right = left - art[0].length / 4, up = o.top - y / 4, low = up - art.length / 4;
      // 얼굴은 턱으로 갈수록 좁은 블록이 쌓여 있으므로, 블록마다 제 너비 안에서만 덧댄다
      for (const [i, b] of head.entries()) {
        const x0 = Math.max(b.from[0], right), x1 = Math.min(b.to[0], left), y0 = Math.max(b.from[1], low), y1 = Math.min(b.to[1], up);
        if (x1 - x0 < 0.2 || y1 - y0 < 0.2) continue;
        const paint: Paint = (t) => {
          const ch = art[Math.floor((o.top - t.y) * 4) - y]?.[Math.floor((o.half - t.x) * 4) - x] ?? "_";
          const at = (k: 0 | 1 | 2, v: number) => (v - b.from[k]) / (b.to[k] - b.from[k]);
          return ch !== "_" && ch !== "." ? o.ink[ch] : o.skin({ ...t, z: b.from[2], nx: 0, ny: 0, nz: -1, fx: at(0, t.x), fy: at(1, t.y), fz: 0, box: b });
        };
        boxes.push({ name: `face_${name}_${n}_${i}`, bone: `face_${name}`, from: [x0, y0, front - 0.12], to: [x1, y1, front + 0.02], density: 4, paint });
      }
    });
  }
  return out;
}
