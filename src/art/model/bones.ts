// 납골당에서 일어서는 해골과, 저택 지하의 외눈 달린 것(노틱). 둘 다 사람의 뼈대를 쓰므로 걷기와 달리기는 주인공의 것을 함께 쓴다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import { flex, flesh, grow, hash, hex, leather, on, type Paint, pick, R, ramp, sculpt, setDensity, silk, steel, visage } from "./kit";
import { fightMoves, merged, type Pose, poses } from "./moves";
import { baseMoves } from "./strides";
import type { BoneDef, ModelDef } from "./types";

// ---------------------------------------------------------------- 해골: 삭은 사슬옷과 트레센다 집안의 헝겊을 걸쳤다
// 파도 메아리 동굴의 죽은 이들도 같은 뼈대다: 이백 년 전의 드워프 광부(delver)와 쳐들어온 오크(raider).
const BONE = ramp("#4a3e44", "#84756a", "#b8a88c", "#e0d2b0", "#f8f0d8"), RUST = ramp("#2a1c1e", "#4e3430", "#7a5040", "#a07458", "#c8a488");
function skeletal(who: "skeleton" | "delver" | "raider" = "skeleton"): ModelDef {
  const miner = who === "delver", orc = who === "raider";
  const H = 12.4, N = 23, X = 5, G = H + 0.4, { boxes, add, pair, bar, bars } = sculpt();
  const bone = (lift = 0): Paint => (t) => pick(BONE, 0.62 + lift + 0.18 * t.ny - 0.05 * t.nz + (hash(Math.floor(t.x * 2), Math.floor(t.y * 2), Math.floor(t.z * 2)) > 0.9 ? -0.16 : 0));
  const ink = { K: hex("#120c18"), G: hex(orc ? "#ff8a4c" : "#5ce0c8"), g: hex(orc ? "#ffe0b0" : "#d8fff4") };
  // 눈구멍 속에 푸른 불씨가 하나씩 남아 있다
  const EYE = [".KKKKKKK.", "KKKKKKKKK", "KKKGGGKKK", "KKGGggGKK", "KKGGggGKK", "KKKGGGKKK", ".KKKKKKK.", "..KKKKK.."], NOSE = ["..K..", ".KKK.", "KK.KK"], TEETH = ["K.K.K.K.K.K.K.K.K", "K.K.K.K.K.K.K.K.K", "KKKKKKKKKKKKKKKKK"];
  const at = boxes.length;
  add("head", [-4.6, N + 3.4, -4.2], [4.6, N + 11, 4.2], visage(4.6, N + 11, bone(), ink, [[EYE, 4, 11], [EYE, 24, 11, true], [NOSE, 16, 22]]));
  add("head", [-3.4, N + 1.6, -4], [3.4, N + 3.6, 1.4], visage(3.4, N + 3.6, bone(-0.04), ink, [[TEETH, 5, 2]]));
  setDensity(boxes, at, 4);
  add("head", [-3.8, N + 10.9, -3.2], [3.8, N + 11.8, 3.4], bone(0.06));
  add("head", [-2.8, N + 0.4, -3.8], [2.8, N + 1.5, 0.6], bone(-0.1));
  if (miner) {
    // 광부의 투구: 테가 넓고, 이마의 별빛 조각이 아직 켜져 있다. 뼈만 남았어도 수염은 땋은 그대로다
    const lamp: Paint = (t) => (t.nz < -0.5 ? hex(t.fx > 0.3 && t.fx < 0.7 && t.fy > 0.3 && t.fy < 0.7 ? "#ffffff" : "#9fe8f4") : hex("#4aa8c4"));
    add("head", [-5.2, N + 9, -4.8], [5.2, N + 11.6, 4.8], steel({ ramp: RUST, rivet: true })); add("head", [-3.9, N + 11.4, -3.6], [3.9, N + 13.4, 3.6], steel({ ramp: RUST, lift: 0.06 })); add("head", [-6, N + 8.2, -6], [6, N + 9.2, 5.6], steel({ ramp: RUST, lift: 0.12 }));
    add("head", [-1.5, N + 9.4, -6.2], [1.5, N + 12, -4.6], lamp);
    const beard: Paint = (t) => pick(ramp("#5a5460", "#8a848c", "#bab4b4", "#e2dcd2"), 0.6 - 0.3 * (1 - t.fy) + (Math.floor(t.x * 1.6 + t.y * 0.8 + 40) % 2 ? 0.12 : -0.08));
    for (const [x, l] of [[-2.4, 5], [0, 7.4], [2.4, 5]] as const) add("head", [x - 1.1, N + 1.8 - l, -4.7], [x + 1.1, N + 2.4, -3.7], beard), add("head", [x - 1.25, N + 1.2 - l * 0.6, -4.9], [x + 1.25, N + 2 - l * 0.6, -3.5], () => hex("#c08a34"));
  }
  if (orc) {
    // 오크의 엄니와 뿔 박은 쇠테
    pair("head", [1.7, N + 3, -5], [2.9, N + 7, -4], (t) => pick(BONE, 0.7 + 0.3 * t.fy)); pair("head", [1.9, N + 6.6, -4.9], [2.7, N + 8, -4.1], () => BONE[4]);
    add("head", [-4.4, N + 0.6, -4.8], [4.4, N + 2.8, 1], bone(-0.02));
    add("head", [-5, N + 8.6, -4.6], [5, N + 10.4, 4.6], steel({ ramp: RUST, rivet: true })); bars("head", [4.4, N + 9.6, 0], [8, N + 12.4, -1], 1.9, 1.9, (t) => pick(BONE, 0.3 + 0.5 * t.fx)); bars("head", [7.7, N + 12, -1], [8.6, N + 15, -1.6], 1.2, 1.2, bone(0.1));
  }
  // 삭은 투구: 한쪽이 떨어져 나갔다
  if (!miner && !orc) {
    add("head", [-5, N + 8.8, -4.6], [2.6, N + 12.2, 4.7], steel({ ramp: RUST, rivet: true }));
    add("head", [-5.4, N + 8.2, -5], [3, N + 9.2, 5], steel({ ramp: RUST, lift: 0.1 }));
    add("head", [-5.2, N + 3.6, -2], [-4.4, N + 8.6, 2.4], steel({ ramp: RUST, lift: -0.06 }));
  }
  // 등뼈와 갈비
  add("body", [-0.9, H, -0.6], [0.9, N + 1, 1], (t) => (on(t).v % 1.6 < 0.4 ? BONE[0] : bone()(t)));
  for (let i = 0; i < 4; i++) { const y = N - 2.4 - i * 1.8, w = 3.5 - i * 0.25; add("body", [-w, y, -2.2], [w, y + 0.9, -1.4], (t) => (Math.abs(t.x) < 0.5 ? BONE[3] : bone(0.04)(t))); pair("body", [w - 0.6, y + 0.1, -1.8], [w + 0.2, y + 1, 1.8], bone(-0.04)); add("body", [-w, y + 0.3, 1.2], [w, y + 1.2, 2], bone(-0.08)); }
  add("body", [-3, N - 9, -0.9], [3, N - 1.6, 1.1], () => BONE[0]);
  pair("body", [0.5, N - 1.2, -1.6], [5.2, N - 0.3, -0.6], bone(0.08));
  add("body", [-3, H - 0.6, -1.5], [3, H + 1.4, 1.6], bone(-0.02));
  // 남은 사슬옷과 푸른 헝겊
  add("body", [-3.8, N - 4.4, -2.6], [-0.4, N - 0.2, 2.6], (t) => ((Math.floor(on(t).u * 2) + Math.floor(on(t).v * 2)) & 1 ? pick(RUST, 0.6) : pick(RUST, 0.3)));
  add("body", [-3.4, H - 0.2, -2], [3.4, H + 0.9, 2.1], leather({ lift: -0.1 }));
  const rag = silk(orc ? ramp("#2a1210", "#4e2018", "#783224", "#a05038", "#c88460") : miner ? ramp("#2a2414", "#4e4220", "#7a6830", "#a89048", "#d4bc78") : ramp("#1c2638", "#2c3e58", "#44607e", "#6c8ca4", "#a4bcc4"), { fold: 0.16, lift: -0.08 });
  add("body", [-1.8, H - 5.4, -2.3], [1.2, H + 0.2, -1.8], rag);
  add("body", [-1.1, H - 6.6, -2.25], [0.2, H - 5.2, -1.85], rag);
  add("scarfTail", [-3, H - 5, 1.8], [2.4, H + 0.2, 2.3], rag, [8, 0, 0], [0, H, 2]);
  // 팔다리: 마디가 굵은 뼈
  const limb = (b: string, x: number, y0: number, y1: number, w: number) => { pair(b, [x - w, y0, -w], [x + w, y1, w], bone()); pair(b, [x - w - 0.45, y0 - 0.3, -w - 0.45], [x + w + 0.45, y0 + 0.9, w + 0.45], bone(0.08)); };
  limb("armR", X, N - 5.6, N - 0.6, 0.6); limb("foreR", X, H + 1.2, N - 5.4, 0.55);
  add("armR", [X - 1.7, N - 2.2, -1.9], [X + 1.7, N + 0.1, 1.9], steel({ ramp: RUST, trim: 0.4 }), [0, 0, -8]);
  pair("foreR", [X - 0.7, H - 0.6, -0.8], [X + 0.7, H + 1, 0.8], bone(0.04));
  for (const z of [-0.6, 0, 0.6]) pair("foreR", [X - 0.1, H - 1.7, z - 0.22], [X + 0.4, H - 0.5, z + 0.22], bone(0.1));
  limb("legR", 1.8, H - 6, H, 0.7); limb("shinR", 1.8, 1.4, H - 5.8, 0.62);
  pair("shinR", [0.7, 0, -3], [2.9, 1.2, 1.2], (t) => (t.nz < -0.5 && on(t).u % 0.8 < 0.2 ? BONE[0] : bone(0.04)(t)));
  // 녹슨 칼
  if (miner) {
    // 곡괭이: 자루 끝에 양쪽으로 휜 쇠
    add("blade", [X - 0.5, G - 0.5, -13], [X + 0.5, G + 0.5, 3], (t) => pick(ramp("#2e1c18", "#543424", "#7c5434", "#a47c4c"), 0.5 + 0.2 * t.ny + (Math.floor(t.z) % 5 ? 0 : -0.15)));
    add("blade", [X - 0.8, G - 2.2, -13.4], [X + 0.8, G + 2.2, -11.2], steel({ ramp: RUST, lift: 0.1 })); add("blade", [X - 0.6, G + 2, -13], [X + 0.6, G + 5.4, -11.4], steel({ ramp: RUST, lift: 0.16 }), [-14, 0, 0], [X, G + 2, -12.2]); add("blade", [X - 0.6, G - 5.4, -13], [X + 0.6, G - 2, -11.4], steel({ ramp: RUST, lift: 0.16 }), [14, 0, 0], [X, G - 2, -12.2]);
  }
  if (orc) {
    // 이 빠진 도끼
    add("blade", [X - 0.5, G - 0.5, -14], [X + 0.5, G + 0.5, 3.4], leather({ lift: -0.05 }));
    add("blade", [X - 0.55, G + 0.3, -13.6], [X + 0.55, G + 5, -8.6], (t) => (t.fy > 0.8 ? RUST[4] : pick(RUST, 0.42 + 0.3 * t.fy + (hash(Math.floor(t.z), Math.floor(t.y)) > 0.8 ? 0.2 : 0)))); add("blade", [X - 0.4, G + 4.8, -14.4], [X + 0.4, G + 6.2, -7.8], (t) => (Math.abs(t.fz - 0.4) < 0.08 ? RUST[1] : RUST[4])); add("blade", [X - 0.7, G - 2, -12.4], [X + 0.7, G + 0.4, -9.8], steel({ ramp: RUST }));
  }
  const edge: Paint = (t) => pick(RUST, t.fy < 0.2 || t.fy > 0.84 ? 0.95 : hash(Math.floor(t.z), Math.floor(t.y * 2)) > 0.6 ? 0.45 : 0.68);
  if (!miner && !orc) add("blade", [X - 0.3, G - 0.9, -13.4], [X + 0.3, G + 0.9, -2], edge), add("blade", [X - 0.25, G - 0.5, -15], [X + 0.25, G + 0.6, -13.2], edge);
  if (!miner && !orc) add("blade", [X - 0.6, G - 2, -2.2], [X + 0.6, G + 2, -1.3], steel({ ramp: RUST })), add("blade", [X - 0.42, G - 0.42, -1.4], [X + 0.42, G + 0.42, 2], leather({ lift: -0.1 }));
  bars("body", [2.4, N - 1.4, 1.4], [3.6, N - 5.6, 2.2], 1.2, 0.8, bone(-0.12));
  bar("body", [0, H + 1.2, 1.6], [0, H - 0.8, 2], 1.4, 1, bone(-0.1));
  const bones: BoneDef[] = [
    { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 14, 0] }, { name: "body", parent: "tumble", pivot: [0, H, 0] }, { name: "head", parent: "body", pivot: [0, N, 0] },
    { name: "armR", parent: "body", pivot: [X, N - 1, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 1, 0] }, { name: "foreR", parent: "armR", pivot: [X, N - 5.4, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, N - 5.4, 0.2] },
    { name: "legR", parent: "tumble", pivot: [1.8, H, 0] }, { name: "legL", parent: "tumble", pivot: [-1.8, H, 0] }, { name: "shinR", parent: "legR", pivot: [1.8, H - 5.8, 0] }, { name: "shinL", parent: "legL", pivot: [-1.8, H - 5.8, 0] },
    { name: "scarfTail", parent: "body", pivot: [0, H, 2] }, { name: "blade", parent: "foreR", pivot: [X, G, 0] },
  ];
  const def: ModelDef = { name: who, bones, boxes, anims: merged(baseMoves, fightMoves({ weapon: "scimitar", by: who, lie: 12 })).map(flex(bones)), density: 3 };
  return miner ? grow(def, 0.84) : orc ? grow(def, 1.14) : def;
}

// ---------------------------------------------------------------- 세는 것: 굽은 등, 바닥에 닿는 팔, 얼굴을 다 차지한 눈 하나
function watcher(): ModelDef {
  const H = 9.6, N = 17.6, X = 6, { boxes, add, pair, bar, bars } = sculpt();
  const HIDE = ramp("#1e1a30", "#3a3450", "#5c5472", "#847c96", "#b2abbc", "#dcd6de"), PALE = ramp("#5a4a5c", "#8a7684", "#b8a4a8", "#dccac6", "#f6eae2"), CLOTH = ramp("#3a3648", "#686074", "#968c98", "#c0b6b6", "#e6dcd2");
  /** 살갗: 등은 짙고 배는 창백하다. 주름이 가로로 잡힌다. */
  const hide = (lift = 0): Paint => (t) => { const p = on(t); return pick(HIDE, 0.46 + lift + 0.16 * t.ny - 0.04 * t.nz + (p.n === 1 ? 0 : 0.12 * (p.v / p.h - 0.5) - (Math.floor(p.v * 1.4 + Math.sin(p.u * 1.2) * 0.6) % 4 === 0 ? 0.12 : 0))); };
  const pale = flesh(PALE), apron = silk(CLOTH, { fold: 0.12, lift: -0.06 });
  // 얼굴: 눈 하나. 눈꺼풀이 무겁고, 동공은 세로로 길다
  const ink = { K: hex("#160e1c"), L: HIDE[1], l: HIDE[3], W: hex("#f4ecd4"), w: hex("#d8c8a4"), O: hex("#7a9a2c"), Y: hex("#c4d848"), y: hex("#f0ffa0"), P: hex("#0c0810"), H: hex("#ffffff"), r: hex("#c07a6a") };
  const EYE = [
    ".......LLLLLLLLLLLL.......", "....LLLLLLLLLLLLLLLLLL....", "..LLLLlllllllllllllLLLLL..", ".LLKKKKKKKKKKKKKKKKKKKKLL.", ".KKKWWWOOOOOOOOOOOOWWWKKK.", "KKwWWWOOYYYYPPPYYYYOOWWWwK", "KrwWWOOYYYHHPPPYYYYYOOWWwK", "KwWWWOYYYYHHPPPPYYYYYOWWWK",
    "KwWWWOYYYYPPPPPPYYYYYOWWrK", "KrwWWOYYyyPPPPPPyyYYYOWWwK", "KKwWWOOYyyyPPPPyyyYYOOWwKK", ".KKwWWOOyyyyPPyyyyyOOWWKK.", "..KKwWWOOOyyyyyyOOOWWwKK..", "...KKKwwWWOOOOOOWWwwKKK...", ".....KKKKKwwwwwwKKKKK.....", ".......LLLKKKKKKLLL.......",
  ];
  const MOUTH = ["..K.............K..", "...KKKKKKKKKKKKK...", ".....K..K..K..K...."];
  const at = boxes.length;
  add("head", [-5, N - 1.4, -7.4], [5, N + 7.4, 1.6], visage(5, N + 7.4, hide(0.06), ink, [[EYE, 7, 6], [MOUTH, 10, 27]]));
  setDensity(boxes, at, 4);
  add("head", [-4.2, N + 7.2, -6.4], [4.2, N + 8.6, 1], hide());
  add("head", [-3.6, N - 2.6, -6.4], [3.6, N - 1.2, -0.6], pale(-0.1));
  bars("head", [4.6, N + 3, -3.6], [8.4, N + 5.4, -0.8], 1, 2.6, hide(0.04));
  bars("head", [8, N + 5.2, -1], [10.2, N + 7, 1.2], 0.7, 1.4, hide(0.1));
  // 유모의 머릿수건: 낡았지만 끈은 아직 반듯하다
  add("head", [-4.7, N + 6.8, -7.8], [4.7, N + 9, -3], apron); add("head", [-4.9, N + 6.2, -3.4], [4.9, N + 9.2, 1.8], apron); add("head", [-1.4, N + 1.6, 1.4], [1.4, N + 7, 2.2], apron);
  // 몸: 앞으로 굽은 등에 돌기가 줄지어 있다
  add("body", [-4.6, H + 2.6, -4.6], [4.6, N + 1.2, 4.2], hide()); add("body", [-3.8, H - 0.6, -2.4], [3.8, H + 4, 3.2], hide(-0.04)); add("body", [-3.4, H + 0.4, -5], [3.4, N - 1.4, -4], pale());
  for (let i = 0; i < 5; i++) bar("body", [0, N + 1.4 - i * 2, 3 + (i > 1 ? 0.8 : i * 0.6)], [0, N + 3.6 - i * 2.4, 5.6 + (i > 1 ? 0.6 : 0)], 1.4 - i * 0.12, 1.6, (t) => pick(PALE, 0.3 + 0.6 * t.fz));
  // 앞치마와, 목에 건 뜨개 신발 한 짝. 짝이 없다
  add("body", [-3, H - 4.4, -4.5], [3, H + 3.4, -4], (t) => (t.y < H - 3 && Math.floor(t.x * 2) % 5 === 0 ? CLOTH[1] : apron(t)), [-4, 0, 0], [0, H + 3, -4.2]);
  add("body", [-4.9, H + 2, -4.9], [4.9, H + 3, 4.5], apron); bars("body", [1, H + 2.4, 4.6], [3, H - 1, 5.2], 1.4, 0.4, apron);
  bars("body", [0.4, N - 4, -5.6], [3.4, N + 0.6, -4.8], 0.35, 0.35, leather({ lift: 0.1 }));
  const wool: Paint = (t) => (Math.floor(on(t).v * 2.4) % 2 ? hex("#c8604c") : hex("#e48a6a"));
  add("body", [-0.9, N - 6, -7], [0.9, N - 4.8, -5], wool); add("body", [-0.9, N - 5, -5.9], [0.9, N - 3.6, -5], wool);
  // 열쇠 꾸러미
  for (const [x, a] of [[3, 12], [3.7, 0], [4.4, -14]] as const) add("body", [x - 0.25, H - 1.2, -5.2], [x + 0.25, H + 1.8, -4.8], steel({ ramp: R.steel, lift: -0.05 }), [0, 0, a], [3.7, H + 2, -5]);
  // 팔: 길고 가늘다. 아래팔에 다섯 줄씩 그은 금이 빼곡하다
  const tally: Paint = (t) => { const p = on(t), u = p.v % 3.4; return p.n !== 1 && u < 2.4 && (p.v * 2) % 1 < 0.42 && p.side > 0.3 ? HIDE[0] : hide(0.06)(t); };
  pair("armR", [X - 1.3, N - 6.6, -1.6], [X + 1.5, N + 0.6, 1.7], hide(0.03));
  pair("foreR", [X - 1.1, 3.4, -1.4], [X + 1.4, N - 6, 1.6], tally);
  pair("foreR", [X - 1.3, 1.6, -1.8], [X + 1.7, 4, 1.8], hide(0.08));
  for (const z of [-1.4, -0.1, 1.2]) pair("foreR", [X + 0.2, -0.4, z - 0.4], [X + 1.1, 2, z + 0.5], (t) => (t.fy < 0.62 ? pick(PALE, 0.9 - t.fy * 0.5) : HIDE[2]));
  pair("legR", [0.8, H - 4.8, -2], [4.2, H + 0.4, 2.2], hide(-0.05)); pair("shinR", [1.2, 1.4, -1.4], [3.8, H - 4.2, 1.6], hide()); pair("shinR", [0.9, 0, -3.8], [4.1, 1.6, 1.8], hide(0.04));
  for (const x of [1.5, 2.5, 3.5]) pair("shinR", [x - 0.35, 0, -4.8], [x + 0.35, 0.9, -3.6], (t) => pick(PALE, 0.4 + 0.5 * (1 - t.fz)));
  const bones: BoneDef[] = [
    { name: "root", pivot: [0, 0, 0] }, { name: "tumble", parent: "root", pivot: [0, 11, 0] }, { name: "body", parent: "tumble", pivot: [0, H, 0] }, { name: "head", parent: "body", pivot: [0, N, -1.6] },
    { name: "armR", parent: "body", pivot: [X, N - 0.4, 0] }, { name: "armL", parent: "body", pivot: [-X, N - 0.4, 0] }, { name: "foreR", parent: "armR", pivot: [X, N - 6.2, 0.2] }, { name: "foreL", parent: "armL", pivot: [-X, N - 6.2, 0.2] },
    { name: "legR", parent: "tumble", pivot: [2.4, H, 0] }, { name: "legL", parent: "tumble", pivot: [-2.4, H, 0] }, { name: "shinR", parent: "legR", pivot: [2.4, H - 4.4, 0] }, { name: "shinL", parent: "legL", pivot: [-2.4, H - 4.4, 0] },
  ];
  const [b1, b2, b3] = STATS.nothic.blows, T = (b: { len: number; hit: number }): [number, number] => [b.len / TICK_HZ, b.hit / TICK_HZ];
  const READY: Pose[1] = { armR: [44, 0, 14], armL: [44, 0, -14], body: [-10, 0, 0], head: [10, 0, 0], legR: [-14, 0, 0], legL: [16, 0, 0] };
  // 손가락을 꼽으며 고개를 갸웃한다
  const idle = poses("idle", 3.2, "loop", [[0, { armR: [30, 0, 4], armL: [4, 0, -6], body: [0, 0, 0], head: [0, 0, 0] }], [0.8, { armR: [36, 0, 4], armL: [6, 0, -6], body: [-2, 0, 0], head: [-6, 0, 12] }], [1.6, { armR: [30, 0, 4], armL: [4, 0, -6], body: [0, 0, 0], head: [-4, 0, 12] }], [2.4, { armR: [36, 0, 4], armL: [6, 0, -6], body: [-2, 0, 0], head: [-6, 0, -10] }], [3.2, { armR: [30, 0, 4], armL: [4, 0, -6], body: [0, 0, 0], head: [0, 0, 0] }]]);
  const guard = poses("guard", 1, "loop", [0, 0.5, 1].map((t, i) => [t, { ...READY, armR: [44 + (i % 2) * 10, 0, 14], armL: [54 - (i % 2) * 10, 0, -14], head: [10, (i % 2) * 6 - 3, 0] }]));
  const rake = (name: string, b: { len: number; hit: number }, s: 1 | -1) => {
    const [L, K] = T(b), arm = (a: number, y: number, o: number): Pose[1] => ({ [s > 0 ? "armR" : "armL"]: [a, y * s, 0], [s > 0 ? "armL" : "armR"]: [o, 0, -18 * s] });
    return poses(name, L, "hold", [
      [0, READY], [K * 0.6, { ...arm(150, 40, 20), body: [10, 26 * s, 0], head: [-4, -20 * s, 0], legR: [-16, 0, 0], legL: [18, 0, 0] }], [K * 0.85, { ...arm(164, 46, 16), body: [12, 30 * s, 0], head: [-6, -24 * s, 0], legR: [-16, 0, 0], legL: [18, 0, 0] }],
      [K, { ...arm(70, -10, 30), body: [-20, -14 * s, 0], head: [16, 10 * s, 0], legR: [24, 0, 0], legL: [-22, 0, 0] }], [K + 0.12, { ...arm(34, -44, 30), body: [-24, -30 * s, 0], head: [18, 22 * s, 0], legR: [26, 0, 0], legL: [-24, 0, 0] }], [L, READY],
    ]);
  };
  const [L3, K3] = T(b3);
  // 몸을 웅크려 눈을 감았다가, 두 팔을 벌리고 부릅뜬다
  const gaze = poses("attack3", L3, "hold", [
    [0, READY], [K3 * 0.5, { armR: [120, -30, 0], armL: [120, 30, 0], body: [-26, 0, 0], head: [-16, 0, 0], legR: [-10, 0, 0], legL: [12, 0, 0] }], [K3 * 0.9, { armR: [112, -26, 0], armL: [112, 26, 0], body: [-30, 0, 0], head: [-20, 0, 0], legR: [-10, 0, 0], legL: [12, 0, 0] }],
    [K3, { armR: [30, 0, 76], armL: [30, 0, -76], body: [14, 0, 0], head: [10, 0, 0], legR: [16, 0, 0], legL: [-14, 0, 0] }], [K3 + 0.36, { armR: [26, 0, 70], armL: [26, 0, -70], body: [12, 0, 0], head: [8, 0, 0], legR: [14, 0, 0], legL: [-12, 0, 0] }], [L3, READY],
  ]);
  const stalk = poses("stalk", 0.8, "loop", [0, 0.2, 0.4, 0.6, 0.8].map((t, i) => { const s = [1, 0, -1, 0, 1][i]; return [t, { legR: [s * 24, 0, 0], legL: [-s * 24, 0, 0], armR: [14 - s * 26, 0, 6], armL: [14 + s * 26, 0, -6], body: [-16, s * 6, 0], head: [14, -s * 6, 0] }] as Pose; }));
  const rest = fightMoves({ weapon: "scimitar", lie: 9 }).filter((a) => a.name === "hurt" || a.name === "down");
  return grow({ name: "nothic", bones, boxes, anims: merged(baseMoves, [idle, guard, rake("attack1", b1, 1), rake("attack2", b2, -1), gaze, stalk, ...rest]).map(flex(bones)), density: 3 }, 1.22);
}
export const undead: ModelDef[] = [skeletal(), skeletal("delver"), skeletal("raider"), watcher()];
