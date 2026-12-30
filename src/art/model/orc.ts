// 와이번 토르의 오크들. 잿빛 도는 녹색 살갗에 아래로 솟은 엄니, 떡 벌어진 어깨, 기운 가죽과 뼈로 엮은 차림.
// orc: 두 손 도끼, orc-vet: 쇠 어깨판과 투구, hurler: 창 묶음을 진 창잡이, chief: 대장 카르가 (붉은 외눈 문양, 털가죽 망토, 두 날 도끼).
// 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { cloth, flesh, flex, grow, hash, hex, horn, leather, on, pick, R, ramp, sculpt, setDensity, silk, steel, type Paint, visage } from "./kit";
import { fightMoves, kneel, merged, type Pose, poses } from "./moves";
import { baseMoves } from "./strides";
import { scowls } from "./scowl";
import type { AnimDef, BoneDef, ModelDef, V3 } from "./types";

const HIP = 12.6, N = 22.4, X = 6.6, G = HIP - 0.4;
const C = {
  skin: ramp("#232e2a", "#3c4e3c", "#5c7450", "#829a68", "#acc08a", "#d2deb0"), dark: ramp("#1e2428", "#343e40", "#505e58", "#728274", "#9aa892", "#c4ccb4"),
  hair: ramp("#0e0c14", "#1c1822", "#30283a", "#4a4054", "#6e6478"), iron: ramp("#1c1e2a", "#343846", "#565c6e", "#848c9c", "#b8c0ca", "#eef2f4"),
  bone: ramp("#6a5a50", "#a08c74", "#d2c09c", "#f0e4c4", "#fffaea"), hide: ramp("#2a1a1c", "#4a3028", "#704a34", "#966a46", "#bc905e", "#dcb884"),
  fur: ramp("#1c1618", "#342826", "#544034", "#7a604a", "#a48664", "#ccb088"), red: ramp("#3c0c20", "#6c1626", "#a42630", "#d24a3c", "#f68a5c"), straw: ramp("#4a3420", "#7a5a30", "#ac8644", "#d6b266", "#f2da94"),
};
type Kind = "orc" | "orc-vet" | "hurler" | "chief";
function make(name: Kind): ModelDef {
  const S = sculpt(), { boxes, add, pair, bar, bars } = S, chief = name === "chief", vet = name === "orc-vet", thrower = name === "hurler";
  const SK = thrower ? C.dark : C.skin, skin = flesh(SK), iron = (o: { trim?: number; lift?: number; rivet?: boolean } = {}) => steel({ ramp: C.iron, ...o });
  const fur = (lift = 0): Paint => (t) => {
    const p = on(t), s = Math.floor((Math.abs(t.nx) > 0.5 ? t.z : t.x) * 3 + 90), g = hash(Math.floor(s / 2), Math.floor(t.y * 0.9 + (s % 2) * 0.5), t.nx * 3 + t.nz), tooth = Math.abs((s % 4) - 2) * 0.35;
    return pick(C.fur, 0.46 + lift + 0.16 * t.ny + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5) - (p.low < tooth ? 0.24 : 0)) + (g > 0.82 ? 0.15 : g < 0.14 ? -0.14 : 0));
  };
  /** 기운 가죽: 굵은 실로 감친 자국이 있다. */
  const hide = (lift = 0): Paint => (t) => {
    const p = on(t), seam = Math.abs(p.u - p.w * 0.36) < 0.2;
    return seam && Math.floor(p.v * 1.6) % 2 === 0 ? C.bone[2] : pick(C.hide, 0.44 + lift + 0.15 * t.ny + (seam ? -0.24 : 0) + (p.n === 1 ? 0 : 0.14 * (p.v / p.h - 0.5) - (p.low < 0.36 ? 0.2 : 0)) + (hash(Math.floor(p.u), Math.floor(p.v * 0.8), 5) > 0.8 ? 0.1 : 0));
  };
  // ---- 얼굴: 낮은 이마, 짙은 눈썹뼈, 위로 솟은 엄니
  const ink = { K: hex("#0e1012"), O: hex("#a8501c"), Y: hex("#f0a83a"), y: hex("#ffe08a"), P: hex("#1a0a08"), W: hex("#fff8dc"), m: hex("#1c1418"), L: SK[1], d: SK[1], r: C.red[3], q: C.red[2], s: SK[4] };
  const EYE = ["KKK..........", "KKKKKK.......", ".KKKKKKKKK...", "..KOOYKKKKKK.", "..KOYYWPPYKKK", "..KKYYPPPYYK.", "....KKKyyKK..", "......ddd...."];
  const MOUTH = ["mm..................mm", ".mmmmmmmmmmmmmmmmmmmm.", "..LLL..........LLL....", "......dddddddd........"];
  const SCAR = ["s..", "s..", ".s.", ".s.", ".s.", "..s", "..s", "..s", "..s", "..s"];
  // 대장의 이마와 왼눈을 덮은 붉은 외눈
  const PAINT = ["......rrrrrrr......", "...rrrr.....rrrr...", ".rrr....qqq....rrr.", "rr.....qqqqq.....rr", ".rrr....qqq....rrr.", "...rrrr.....rrrr...", "......rrrrrrr......"];
  const at = boxes.length, face = visage(5, N + 9, skin(), ink, [...(chief ? [[PAINT, 10, 2] as [string[], number, number]] : []), [EYE, 5, 12], [EYE, 22, 12, true], [MOUTH, 9, 26], ...(thrower ? [] : [[SCAR, vet ? 29 : 8, 13] as [string[], number, number]])]);
  for (const [w, lo, hi, back] of [[5, 2.2, 9, 4.2], [5.2, 0.8, 2.2, 3.6], [4.4, -0.2, 0.8, 2.8]]) add("head", [-w, N + lo, -4.4], [w, N + hi, back], face);
  setDensity(boxes, at, 4);
  const moods = scowls(boxes, boxes.slice(at), [0, N, 0], { half: 5, top: N + 9, skin: skin(), ink: { ...ink, t: C.bone[3], v: C.red[0] }, eyes: [[EYE, 5, 12], [EYE, 22, 12, true]], open: "OYyWP", mouth: [MOUTH, 9, 26], maw: ["v", "t"] });
  pair("head", [0.6, N + 6, -5.1], [5, N + 7, -4.3], skin(0.06), [0, 0, 9]);
  add("head", [-1.3, N + 3.3, -5.4], [1.3, N + 5.2, -4.3], (t) => (t.nz < -0.5 && Math.abs(Math.abs(t.x) - 0.7) < 0.34 && on(t).v < 0.9 ? SK[0] : skin(0.04)(t)));
  // 엄니: 아랫입술 밖으로 솟는다
  pair("head", [2.4, N + 1.4, -5.1], [3.4, N + 3.4, -4.2], (t) => pick(C.bone, 0.55 + 0.4 * t.fy), [0, 0, -7]);
  if (chief) pair("head", [2.55, N + 3.2, -5], [3.2, N + 4.5, -4.35], () => C.bone[4], [0, 0, -7]);
  bars("head", [4.8, N + 4.6, -0.3], [7.4, N + 5.8, 0.9], 0.9, 2.4, skin(-0.04)); bars("head", [7, N + 5.6, 0.7], [8.8, N + 6.8, 1.7], 0.6, 1.2, skin(0.05));
  if (name !== "orc") bar("head", [7.4, N + 4.8, 0.8], [7.4, N + 3.4, 0.8], 0.8, 0.8, (t) => pick(chief ? R.gold : C.bone, 0.7 + 0.2 * t.ny));
  // ---- 머리: 뒤로 묶은 검은 머리, 창잡이는 두건, 노련한 오크는 투구
  const mane: Paint = (t) => pick(C.hair, 0.42 + 0.18 * t.ny + (Math.floor((t.x + t.z) * 3) % 3 === 0 ? 0.16 : 0));
  if (vet) {
    add("head", [-5.5, N + 7.2, -4.9], [5.5, N + 10, 4.8], iron({ trim: 0.5, rivet: true })); add("head", [-4.4, N + 10, -3.8], [4.4, N + 11.3, 3.8], iron({ lift: 0.06 }));
    add("head", [-0.8, N + 5.4, -5.5], [0.8, N + 10.6, -4.8], iron({ lift: 0.1 })); pair("head", [4.6, N + 2.4, -1.4], [5.7, N + 7.4, 3.6], iron({ trim: 0.45 }));
    bars("head", [5, N + 9, 0], [8, N + 10.8, -0.6], 2, 2, horn(0.2, 0.5)); bars("head", [7.8, N + 10.6, -0.5], [8.8, N + 13.4, -1.6], 1.3, 1.3, horn(0.5, 0.9));
  } else if (thrower) {
    const hood = cloth({ ramp: C.straw, torn: true, fold: 0.12 });
    add("head", [-5.5, N + 7.8, -4.8], [5.5, N + 10.2, 4.7], hood); add("head", [-4.2, N + 10.2, -3.6], [4.2, N + 11.2, 4], hood); pair("head", [4.7, N + 2, -2.6], [5.7, N + 8, 4.6], hood); add("head", [-5.4, N + 0.6, 3.8], [5.4, N + 8.4, 5.2], hood);
    for (const [x, a] of [[-3, 12], [-1, 3], [1, -5], [3, -14]] as const) add("head", [x - 0.4, N + 9.6, -5.2], [x + 0.4, N + 12.4, -4.5], (t) => pick(C.bone, 0.5 + 0.5 * t.fy), [0, 0, a], [x, N + 9.6, -4.8]);
  } else {
    add("head", [-5.2, N + 8.4, -3.8], [5.2, N + 10.2, 4.5], mane); add("head", [-3.8, N + 10, -3], [3.8, N + 11.2, 4], mane); add("head", [-5, N + 1.2, 3.4], [5, N + 9, 5], mane); pair("head", [4.6, N + 6.2, -2.2], [5.4, N + 9.4, 4.2], mane);
    bar("head", [0, N + 10, 3], [0, N + 12.6, 6], 3, 3, mane); add("head", [-1.9, N + 10.2, 3.6], [1.9, N + 11.6, 5.4], leather({ lift: 0.1 }), [40, 0, 0]);
    for (const [x, l] of [[-1.8, 5], [0, 7.4], [1.8, 5.6]] as const) add("cape", [x - 0.95, N + 11 - l, 5.8], [x + 0.95, N + 12.8, 7.4], mane, [-8, 0, x * 2], [0, N + 12, 6.4]);
    if (chief) for (const s of [-1, 1]) add("cape", [s * 1.7 - 0.7, N + 4.6, 5.6], [s * 1.7 + 0.7, N + 6, 7.7], (t) => pick(R.gold, 0.6 + 0.3 * t.ny), [-8, 0, s * 3], [0, N + 12, 6.4]);
  }
  add("body", [-2.6, N - 2, -2.2], [2.6, N + 0.8, 2.4], skin(-0.14));
  // ---- 몸통: 벌거벗은 가슴 위로 엇갈린 끈, 또는 가죽 조끼
  add("body", [-4.4, HIP - 0.2, -2.8], [4.4, HIP + 5, 3], skin(-0.03)); add("body", [-5.8, HIP + 4.2, -3.4], [5.8, N - 0.6, 3.6], skin());
  if (!thrower) pair("body", [0.3, N - 5.6, -3.9], [5, N - 1.6, -3.2], skin(0.05));
  for (const y of [0.8, 2.6]) pair("body", [0.3, HIP + y, -3.1], [2.6, HIP + y + 1.5, -2.6], skin(0.05));
  if (thrower || vet) add("body", [-6, HIP + 3.4, -4], [6, N - 0.9, 4], hide(vet ? -0.06 : 0.04)), pair("body", [3, N - 1.6, -3.8], [5.6, N + 0.2, 3.8], hide(0.06));
  if (vet) for (let i = 0; i < 3; i++) add("body", [-5.2 + i * 0.2, HIP + 4 + i * 1.8, -4.5], [5.2 - i * 0.2, HIP + 5.4 + i * 1.8, -3.9], iron({ trim: 0.35, lift: -0.06 + i * 0.05 }));
  bar("body", [-5.6, N - 1.4, -4], [4.4, HIP + 2, -3.6], 1.5, 0.5, leather({ stitch: true, lift: 0.06 })); bar("body", [-5.6, N - 1.4, 4], [4.4, HIP + 2, 3.6], 1.5, 0.5, leather({ lift: 0 }));
  // 목걸이: 이빨을 꿴 끈
  for (const [x, y, l] of [[-3.2, -1.6, 1.5], [-1.7, -2.4, 2], [0, -2.8, 2.6], [1.7, -2.4, 2], [3.2, -1.6, 1.5]] as const) add("body", [x - 0.42, N + y - l, -4.5], [x + 0.42, N + y, -3.9], (t) => (t.fy > 0.8 ? C.hide[1] : pick(C.bone, 0.9 - 0.4 * t.fy)));
  // ---- 허리와 아랫자락
  add("body", [-5, HIP - 0.8, -3.6], [5, HIP + 1.4, 3.6], leather({ stitch: true, lift: 0.06 })); add("body", [-1.7, HIP - 1.1, -4.2], [1.7, HIP + 1.7, -3.4], chief ? (t) => pick(R.gold, 0.6 + 0.2 * t.ny) : (t) => { const p = on(t); return t.nz < -0.5 && p.v > 1.2 && p.v < 2 && Math.abs(p.u - 1.7) > 0.4 && Math.abs(p.u - 1.7) < 1.1 ? C.hair[0] : pick(C.bone, 0.7 + 0.15 * t.ny); });
  add("body", [-2, HIP - 6.8, -3.8], [2, HIP, -3.1], chief ? silk(C.red, { fold: 0.14, trim: 0.6 }) : hide(0.08), [-5, 0, 0], [0, HIP, -3.4]); add("body", [-2.4, HIP - 6.2, 2.9], [2.4, HIP, 3.5], hide(-0.05), [6, 0, 0], [0, HIP, 3.2]);
  for (const [z, l] of [[-2, 4.4], [0.2, 5.2], [2.3, 4.2]] as const) pair("body", [4.3, HIP - l, z - 1.1], [5.1, HIP + 0.2, z + 1.1], fur(z > 2 ? -0.06 : 0.02), [0, 0, 11], [4.6, HIP, 0]);
  add("body", [-4.2, HIP - 2.4, -3], [4.2, HIP, 3], () => C.hair[0]);
  // ---- 팔: 굵은 팔에 감은 끈. 오른 어깨에만 갑옷
  pair("armR", [4.8, HIP + 4.4, -2], [8.6, N - 0.6, 2], skin(0.02)); pair("armR", [4.6, N - 4, -2.4], [9, N - 0.4, 2.4], skin(0.06));
  pair("foreR", [5, HIP + 0.4, -1.8], [8.3, HIP + 5.2, 1.8], skin()); pair("foreR", [4.8, HIP + 1.4, -2.1], [8.5, HIP + 4.2, 2.1], vet || chief ? iron({ trim: 0.45, rivet: true }) : (t) => (Math.floor(t.y * 1.5) % 2 ? C.hide[3] : C.hide[1]));
  pair("foreR", [5, HIP - 1.6, -1.5], [8.1, HIP + 0.8, 1.5], skin(-0.04)); for (const z of [-1.05, 0, 1.05]) pair("foreR", [6.9, HIP - 2.4, z - 0.42], [7.9, HIP - 1.2, z + 0.42], (t) => (t.fy < 0.3 ? C.hair[1] : skin()(t)));
  if (vet || chief) {
    add("armR", [4.4, N - 3.4, -2.9], [9.8, N - 0.2, 2.9], iron({ trim: 0.5, rivet: true }), [0, 0, -10]); add("armR", [4.6, N - 0.6, -2.4], [9, N + 1.1, 2.4], iron({ lift: 0.08 }), [0, 0, -10]);
    for (const z of [-1.4, 1.4]) bar("armR", [7.4, N + 0.6, z], [8.6, N + 3.6, z * 1.3], 1, 1, horn(0.35, 0.95));
  } else if (!thrower) {
    // 짐승의 턱뼈를 어깨에 얹었다
    add("armR", [4.6, N - 1.4, -2.8], [9.4, N + 0.6, 2.8], (t) => pick(C.bone, 0.56 + 0.2 * t.ny), [0, 0, -9]); for (const z of [-2.2, -0.7, 0.8, 2.3]) add("armR", [8.8, N - 2.8, z - 0.4], [9.6, N - 0.6, z + 0.4], (t) => pick(C.bone, 1 - 0.5 * t.fy), [0, 0, -9]);
  }
  add("armL", [-9.1, HIP + 6, -2.3], [-4.7, HIP + 7, 2.3], () => C.red[2]);
  // ---- 다리
  pair("legR", [0.5, HIP - 6.2, -2.3], [4.5, HIP, 2.5], hide(-0.12)); pair("shinR", [0.8, 1.6, -1.9], [4.2, HIP - 5.4, 2.1], vet || chief ? iron({ trim: 0.45, lift: -0.04 }) : fur(0.04));
  for (const y of [3, 5]) pair("shinR", [0.6, y, -2.1], [4.4, y + 0.7, 2.3], () => C.hide[3]); pair("shinR", [0.5, 0, -3.8], [4.5, 2, 2.3], leather({ stitch: true, lift: -0.02 })); if (vet || chief) pair("shinR", [0.8, HIP - 6.6, -2.7], [4, HIP - 4.4, -1.6], iron({ lift: 0.1 }));
  // ---- 등: 털가죽 망토 (대장), 창 묶음 (창잡이)
  if (chief) {
    add("body", [-7, N - 2, -3.6], [7, N + 0.7, 5.4], fur(0.08)); pair("body", [5, N - 3.4, -4.2], [8, N - 0.8, 4.6], fur(0.02));
    add("mantleA", [-6.6, HIP, 4.8], [6.6, N, 5.7], fur(-0.04), [-6, 0, 0], [0, N, 5]); for (const [x, low] of [[-6.8, -7], [-4.1, -8.4], [-1.4, -7.6], [1.3, -8.8], [4, -7.2]] as const) add("mantleB", [x, HIP + low, 4.8], [x + 2.75, HIP + 0.4, 5.6], fur(-0.08), [-6, 0, 0], [0, N, 5]);
    // 어깨에 얹은 늑대 머리
    add("body", [-8.4, N - 1, -5.4], [-4.6, N + 2.2, -1], fur(0.14)); add("body", [-7.6, N - 0.8, -7.8], [-5.4, N + 0.8, -5], fur(0.04)); for (const x of [-7.9, -5.6]) add("body", [x, N + 2, -2.8], [x + 0.9, N + 3.8, -1.6], fur(0.1));
    for (const x of [-7.6, -6]) add("body", [x, N + 0.8, -5.7], [x + 0.6, N + 1.4, -5.3], () => R.gold[4]);
  }
  if (thrower) {
    add("body", [-3.4, HIP + 3, 4], [3.4, HIP + 9, 7], leather({ stitch: true, lift: 0 }), [0, 0, 24]);
    for (const [x, z, l] of [[-1.6, 5, 15], [0.4, 6, 17], [1.8, 4.9, 14]] as const) { bar("body", [x + 5, HIP - 3, z], [x - 4.6, HIP + 5 + l, z], 0.75, 0.75, leather({ lift: 0.12 })); bar("body", [x - 4.5, HIP + 4.8 + l, z], [x - 6.1, HIP + 8.6 + l, z], 1.6, 0.7, iron({ lift: 0.1 })); }
  }
  // ---- 무기: 손에서 앞으로(-Z) 뻗는다
  const grip = leather({ lift: 0.1 });
  if (thrower) {
    bar("blade", [X, G, 9], [X, G, -15], 0.95, 0.95, grip); add("blade", [X - 0.4, G - 1.1, -19], [X + 0.4, G + 1.1, -14.6], iron({ lift: 0.12 })); add("blade", [X - 0.3, G - 0.6, -21], [X + 0.3, G + 0.6, -19], iron({ lift: 0.24 })); add("blade", [X - 0.8, G - 0.8, -14.8], [X + 0.8, G + 0.8, -13.2], () => C.red[2]);
  } else {
    bar("blade", [X, G, 6], [X, G, -17.6], 1.3, 1.3, grip); for (const z of [5, -2.6, -9]) add("blade", [X - 0.95, G - 0.95, z - 0.4], [X + 0.95, G + 0.95, z + 0.5], iron());
    const edge: Paint = (t) => pick(C.iron, Math.abs(t.y - G) > 5.4 ? 0.95 : hash(Math.floor(t.z * 1.4), Math.floor(t.y * 1.4), 3) > 0.84 ? 0.35 : 0.52 + 0.1 * t.ny);
    const wing = (s: number) => { for (const [y0, y1, z0, z1] of [[0.6, 3.4, -16.4, -12], [3.2, 5.6, -17.6, -11], [5.4, 7, -18.6, -10]]) add("blade", [X - 0.45, Math.min(G + s * y0, G + s * y1), z0], [X + 0.45, Math.max(G + s * y0, G + s * y1), z1], edge); };
    wing(-1); if (chief) wing(1); else add("blade", [X - 0.5, G + 0.6, -15.4], [X + 0.5, G + 3.6, -13], horn(0.3, 0.9));
    add("blade", [X - 1, G - 1.2, -16.6], [X + 1, G + 1.2, -11.8], iron({ rivet: true })); if (chief) for (const x of [-0.9, 0.9]) add("blade", [X + x - 0.3, G - 4.4, -11.6], [X + x + 0.3, G - 0.6, -11], () => C.red[3]);
  }
  const bones: BoneDef[] = [
    { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 0] }, { name: "body", parent: "tumble", pivot: [0, HIP, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
    { name: "armR", parent: "body", pivot: [X, N - 1.6, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 1.6, 0] }, { name: "foreR", parent: "armR", pivot: [X, HIP + 5, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, HIP + 5, 0.2] },
    { name: "legR", parent: "tumble", pivot: [2.5, HIP, 0] }, { name: "legL", parent: "tumble", pivot: [-2.5, HIP, 0] }, { name: "shinR", parent: "legR", pivot: [2.5, HIP - 5.8, 0] }, { name: "shinL", parent: "legL", pivot: [-2.5, HIP - 5.8, 0] },
    { name: "blade", parent: "foreR", pivot: [X, G, 0] }, ...(vet || thrower ? [] : [{ name: "cape", parent: "head", pivot: [0, N + 12, 6.2] as V3 }]), ...(chief ? [{ name: "mantleA", parent: "body", pivot: [0, N, 5] as V3 }, { name: "mantleB", parent: "mantleA", pivot: [0, HIP + 0.2, 6] as V3 }] : []), ...moods,
  ];
  const moves = merged(baseMoves, [...fightMoves({ weapon: "cleaver", by: chief ? "chief" : "orc", lie: 11.4 }), kneel(6.2)]);
  return grow({ name, bones, boxes, anims: (thrower ? merged(moves.filter((a) => a.name !== "attack3" && a.name !== "attack4"), hurls()) : moves).map(flex(bones)), density: 3 }, chief ? 1.14 : vet ? 1.05 : 1);
}
/** 창을 어깨 뒤로 당겼다가 던지는 동작과, 발로 걷어차고 물러나는 동작. */
function hurls(): AnimDef[] {
  const [a, b] = STATS.hurler.blows, L = a.len / TICK_HZ, H = a.hit / TICK_HZ, M = b.len / TICK_HZ, K = b.hit / TICK_HZ;
  const rest: Pose[1] = { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] };
  return [
    poses("attack1", L, "hold", [
      [0, rest], [H * 0.5, { armR: [150, -40, 20], blade: [-140, 0, 0], armL: [82, 14, 0], body: [10, -34, 0], head: [-4, 30, 0], legR: [-26, 0, 0], legL: [26, 0, 0] }], [H * 0.86, { armR: [158, -52, 24], blade: [-148, 0, 0], armL: [90, 18, 0], body: [16, -42, 0], head: [-8, 38, 0], legR: [-32, 0, 0], legL: [30, 0, 0] }],
      [H, { armR: [92, 10, 0], blade: [-80, 0, 0], armL: [10, 0, -30], body: [-18, 22, 0], head: [10, -18, 0], legR: [28, 0, 0], legL: [-26, 0, 0] }], [H + 0.12, { armR: [54, 34, 0], blade: [-60, 0, 0], armL: [-24, 0, -34], body: [-26, 32, 0], head: [14, -26, 0], legR: [30, 0, 0], legL: [-28, 0, 0] }], [L, rest],
    ]),
    poses("attack2", M, "hold", [
      [0, rest], [K * 0.7, { armR: [20, 0, 40], blade: [10, 0, 0], armL: [30, 0, -40], body: [14, 0, 0], head: [-6, 0, 0], legR: [74, 0, 0], shinR: [-84, 0, 0], legL: [-6, 0, 0] }], [K, { armR: [-10, 0, 54], blade: [10, 0, 0], armL: [-6, 0, -54], body: [22, 0, 0], head: [-12, 0, 0], legR: [96, 0, 0], shinR: [-6, 0, 0], legL: [-14, 0, 0] }],
      [K + 0.12, { armR: [0, 0, 44], blade: [10, 0, 0], armL: [4, 0, -44], body: [12, 0, 0], head: [-6, 0, 0], legR: [70, 0, 0], shinR: [-20, 0, 0], legL: [-8, 0, 0] }], [M, { ...rest, shinR: [0, 0, 0] }],
    ]),
  ];
}
export const orcs: ModelDef[] = [make("orc"), make("orc-vet"), make("hurler"), make("chief")];
