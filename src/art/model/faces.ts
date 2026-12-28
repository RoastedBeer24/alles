// 표정: 얼굴 앞에 붙는 얇은 판을 표정마다 한 벌씩 만들어 두고, 게임이 그때그때 하나만 켠다 (src/render/hero-model.ts).
// 얼굴은 1단위에 4픽셀, 가로 40칸 세로 39칸이다. 눈, 입, 볼을 따로 그려 겹치므로 표정을 더하려면 MOODS에 한 줄만 적으면 된다.

import { hex, type Paint } from "./kit";
import type { RGBA, V3 } from "./types";

/** 눈꺼풀이 내려온 정도(바깥, 안쪽)나 정해 둔 모양. */
type Eye = [number, number] | "smile" | "blink" | "squeeze" | "wide";
export interface Mood {
  /** 화면 왼쪽 눈과 오른쪽 눈. 하나만 적으면 둘 다. */
  eyes: Eye | { left: Eye; right: Eye };
  /** 눈썹: 높이와, 안쪽이 내려온 각도(도). */
  brow: [number, number];
  mouth: keyof typeof MOUTHS;
  blush?: boolean;
  tear?: boolean;
  sweat?: boolean;
}
export const MOODS = {
  calm: { eyes: [0, 0], brow: [0, -4], mouth: "soft" },
  blink: { eyes: "blink", brow: [-0.1, -4], mouth: "soft" },
  smile: { eyes: "smile", brow: [0.3, -8], mouth: "smile", blush: true },
  laugh: { eyes: "smile", brow: [0.5, -10], mouth: "laugh", blush: true },
  wink: { eyes: { left: [0, 0], right: "smile" }, brow: [0.3, -6], mouth: "cat", blush: true },
  shy: { eyes: [2, 2], brow: [0, -14], mouth: "shy", blush: true },
  fight: { eyes: [0, 3], brow: [-0.5, 16], mouth: "firm" },
  shout: { eyes: [0, 3], brow: [-0.4, 20], mouth: "shout" },
  hurt: { eyes: { left: [3, 4], right: "squeeze" }, brow: [-0.3, -12], mouth: "hurt", sweat: true },
  surprise: { eyes: "wide", brow: [0.8, -6], mouth: "oh" },
  sad: { eyes: [3, 0], brow: [0, -20], mouth: "frown", tear: true },
} satisfies Record<string, Mood>;
export type MoodName = keyof typeof MOODS;

// 화면 왼쪽 눈. 왼쪽이 눈꼬리다. 오른쪽 눈은 뒤집어 쓰고, 빛은 둘 다 같은 쪽에 찍는다
const EYE = [
  "....KKKKKK..",
  "..KKKKKKKKK.",
  "KKKKDDDDDDKK",
  ".KKDDDDDDDDK",
  "..WDDDDDDDDW",
  "..WDDDPPDDDW",
  "..WDDPPPPDDW",
  "..WGGPPPPGGW",
  "..WGGGPPGGGW",
  "...GGGGGGGG.",
  "...gghhhhgg.",
  "....eeeeee..",
];
// 날카로운 눈: 눈꼬리가 치켜 올라가고 동공이 세로로 가늘다
const SHARP = [
  "KK..........",
  ".KKKKKKKKK..",
  "..KKKKKKKKKK",
  "..KKDDDDDDDK",
  "..WDDDPPDDDW",
  "..WDDDPPDDDW",
  "..WGGGPPGGGW",
  "..WGGGPPGGGW",
  "...gggPPggg.",
  "....ghhhhg..",
  "....eeeeee..",
  "............",
];
const WIDE = [
  "....KKKKKK..",
  "..KKWWWWWKK.",
  "KKKWWWWWWWWK",
  "..KWWDDDDWWK",
  "..WWDDDDDDWW",
  "..WWDDPPDDWW",
  "..WWGGPPGGWW",
  "..WWGGGGGGWW",
  "..WWWggggWWW",
  "...WWWWWWWW.",
  "....eeeeee..",
  "............",
];
const SHUT = {
  smile: ["............", "............", "............", "............", "...KKKKKK...", ".KKKKKKKKKK.", "KKK......KKK", "KK........KK"],
  blink: ["............", "............", "............", "............", "............", "............", "KK........KK", "KKKK....KKKK", "..KKKKKKKK..", "....kkkk...."],
  // 질끈 감은 눈: 눈꼬리 쪽이 내려간 굵은 선과 그 위의 주름
  squeeze: ["............", "............", "............", "............", ".......kkk..", "....KKKKKKKK", "..KKKKKKKK..", "KKKKK.......", "KK..k.......", "...k........"],
};
// 입: m은 입술 선, n은 살빛에 가까운 옅은 선(끝을 부드럽게 푼다), L은 입 안, l은 혀, t는 이, f는 송곳니 자리
const MOUTHS = {
  soft: ["n......n", ".mmmmmm."],
  smile: ["n........n", ".mm....mm.", "...mmmm..."],
  cat: ["n..mm..n", ".mm..mm."],
  shy: ["n....n", ".mmmm."],
  firm: [".mmmmmm.", "n......n"],
  laugh: ["n..........n", ".mmmmmmmmmm.", ".mfttttttfm.", "..mLLLLLLm..", "..mLllllLm..", "...mmmmmm..."],
  shout: ["..mmmmmm..", ".mttttttm.", ".mfLLLLfm.", ".mLLLLLLm.", "..mllllm..", "...mmmm..."],
  hurt: ["..mmmm..", ".mttttm.", "mLLLLLLm", ".mmmmmm."],
  oh: [".mm.", "mLLm", "mLLm", "mLLm", ".mm."],
  frown: ["..mmmm..", "nm....mn"],
};

export interface FaceColors {
  skin: RGBA; shade: RGBA; lash: RGBA; brow: RGBA;
  /** 볼의 주근깨나 비늘처럼 살갗에 찍힌 점. */
  marks?: (number | RGBA)[][];
  /** 날카로운 눈매와 세로 동공. */
  sharp?: boolean;
  /** 웃거나 외칠 때 보이는 송곳니. */
  fang?: boolean;
  /** 눈동자: 위(짙음), 가운데, 아래(밝음), 맨 아래의 빛. */
  iris: [RGBA, RGBA, RGBA, RGBA];
}
const W = 40, H = 40;

/** 표정 하나를 칸마다의 색으로 그린다. */
function draw(m: Mood, c: FaceColors): RGBA[] {
  const px: RGBA[] = Array.from({ length: W * H }, (_, i) => (i < W * 12 ? c.shade : c.skin));
  const set = (x: number, y: number, q: RGBA) => void (x >= 0 && x < W && y >= 0 && y < H && (px[y * W + x] = q));
  const glint = (x: number, y: number, q: RGBA) => px[y * W + x] !== c.lash && set(x, y, q);
  const INK: Record<string, RGBA> = {
    K: c.lash, k: c.shade, D: c.iris[0], G: c.iris[1], g: c.iris[2], h: c.iris[3], P: hex("#0b1f2a"), W: hex("#f4f5ff"), e: hex("#eba893"),
    m: hex("#a8505a"), n: hex("#dc9488"), f: c.fang ? hex("#fffaf6") : hex("#93354a"), l: hex("#ee8580"), t: hex("#fff4ee"), L: hex("#93354a"),
  };
  const stamp = (art: string[], x: number, y: number, flip = false) =>
    art.forEach((row, j) => [...row].forEach((ch, i) => ch !== "." && set(x + (flip ? row.length - 1 - i : i), y + j, INK[ch])));
  // 볼: 옅은 홍조. 부끄럽거나 웃으면 짙어진다
  const pink = m.blush ? hex("#ffa292") : hex("#ffc4b0");
  for (const x of [4, 29]) for (let i = 0; i < 7; i++) for (let j = 0; j < 3; j++) if (!((i === 0 || i === 6) && j !== 1)) set(x + i, 26 + j, pink);
  if (m.blush) for (const x of [6, 8, 31, 33]) set(x, 27, hex("#f07c78")), set(x + 1, 26, hex("#f07c78"));
  for (const [x, y, q] of c.marks ?? []) set(x as number, y as number, q as RGBA);
  set(19, 28, c.shade);
  set(20, 28, c.shade);
  const pair = typeof m.eyes === "object" && !Array.isArray(m.eyes) ? m.eyes : { left: m.eyes as Eye, right: m.eyes as Eye };
  for (const [eye, x, flip] of [[pair.left, 4, false], [pair.right, 24, true]] as const) {
    const y = 14;
    if (typeof eye === "string" && eye !== "wide") {
      stamp(SHUT[eye], x, y + 1, flip);
      continue;
    }
    const art = (eye === "wide" ? WIDE : c.sharp ? SHARP : EYE).map((r) => [...r]);
    if (Array.isArray(eye))
      // 눈꺼풀: 칸마다 내려온 만큼 위를 지우고 그 자리에 속눈썹을 다시 긋는다
      for (let i = 0; i < 12; i++) {
        const drop = Math.round(eye[0] + ((eye[1] - eye[0]) * i) / 11), top = art.findIndex((r) => r[i] !== "."), thick = (c.sharp ? SHARP : EYE).filter((r) => r[i] === "K").length;
        if (!drop || top < 0) continue;
        for (let j = 0; j < 12; j++) if (j < top + drop) art[j][i] = ".";
        for (let j = 0; j < thick; j++) if (top + drop + j < 11) art[top + drop + j][i] = "K";
      }
    stamp(art.map((r) => r.join("")), x, y, flip);
    // 빛: 왼쪽 위에 크게, 오른쪽 아래에 작게
    const ix = flip ? x + 1 : x + 3, white = hex("#ffffff"), low = Array.isArray(eye) ? Math.round((eye[0] + eye[1]) / 2) : 0;
    for (const [i, j] of eye === "wide" ? [[2, 4], [3, 4], [2, 5]] : c.sharp ? [[1, 4], [2, 4], [1, 5], [2, 5], [1, 6]] : [[1, 4], [2, 4], [3, 4], [1, 5], [2, 5], [3, 5], [1, 6], [2, 6]]) glint(ix + i, y + j + Math.min(2, low), white);
    if (eye !== "wide") glint(ix + 6, y + 8, white), glint(ix + 5, y + 9, c.iris[3]);
  }
  const mouth = MOUTHS[m.mouth];
  stamp(mouth, 20 - mouth[0].length / 2, 31);
  if (m.tear) for (const [x, y, q] of [[7, 26, "#bfe8ff"], [7, 27, "#8fd0ff"], [7, 28, "#8fd0ff"], [8, 28, "#ffffff"], [7, 29, "#6ab4f0"], [32, 26, "#bfe8ff"], [32, 27, "#8fd0ff"]] as const) set(x, y, hex(q));
  if (m.sweat) for (const [x, y, q] of [[35, 13, "#bfe8ff"], [35, 14, "#8fd0ff"], [34, 15, "#8fd0ff"], [35, 15, "#ffffff"], [36, 15, "#6ab4f0"], [35, 16, "#6ab4f0"]] as const) set(x, y, hex(q));
  return px;
}

/** 표정마다 판 한 벌을 놓는다. N은 목의 높이, z는 얼굴 앞면의 자리. 뼈의 이름은 face_표정이다. */
export function placeFaces(add: (bone: string, from: V3, to: V3, paint: Paint, rot?: V3) => void, N: number, z: number, c: FaceColors): string[] {
  return Object.entries(MOODS).map(([name, m]) => {
    const px = draw(m, c), bone = `face_${name}`;
    const paint: Paint = (t) => (t.nz > -0.5 ? c.skin : px[Math.floor((N + 10 - t.y) * 4) * W + Math.floor((5 - t.x) * 4)] ?? c.skin);
    // 턱으로 갈수록 좁아지는 네 단
    for (const [w, lo, hi] of [[5, 3, 10], [4.75, 2, 3], [4, 1, 2], [2.75, 0.25, 1]]) add(bone, [-w, N + lo, z - 0.12], [w, N + hi, z + 0.02], paint);
    // 눈썹은 앞머리 위로 비쳐 보이게 따로 띄운다
    const [up, tilt] = (m as Mood).brow;
    for (const s of [1, -1]) add(bone, [s * 2.55 - 1.15, N + 6.95 + up, z - 1.02], [s * 2.55 + 1.15, N + 7.28 + up, z - 0.92], () => c.brow, [0, 0, s * tilt]);
    return bone;
  });
}
