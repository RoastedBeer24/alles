// 크래그모 고블린: 근접병과 궁수. 키 24픽셀쯤으로 주인공의 어깨에 못 미친다. 큰 머리와 옆으로 뻗은 귀가 윤곽을 정한다.
// 뼈 이름은 주인공과 같아서 걷기, 달리기 같은 동작을 함께 쓴다.

import { baseMoves } from "./strides";
import { fightMoves, merged } from "./moves";
import type { AnimDef, BoneDef, BoxDef, ModelDef, RGBA, Texel } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mul = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 91.7 + b * 247.3 + c * 53.1) * 43758.5453;
  return s - Math.floor(s);
};
const facing = (t: Texel) => (t.ny > 0 ? 1.08 : t.ny < 0 ? 0.66 : t.nz > 0 ? 0.88 : t.nz < 0 ? 1 : 0.92);

const C = {
  skin: hex("#a3a83c"), skinLight: hex("#c4c455"), skinDark: hex("#6e7628"), ear: hex("#c27a4a"),
  eye: hex("#ffcf3a"), pupil: hex("#2a1210"), mouth: hex("#3a1c16"), tooth: hex("#efe6c4"),
  leather: hex("#7a4c2c"), leatherLight: hex("#9d6a3e"), leatherDark: hex("#4a2c1a"), stitch: hex("#c9a870"),
  rag: hex("#a03a2c"), ragDark: hex("#6e241e"), ragLight: hex("#c4553c"),
  hood: hex("#5c4668"), hoodLight: hex("#7c6188"), hoodDark: hex("#3d2d48"),
  iron: hex("#a9a294"), ironLight: hex("#dcd6c6"), rust: hex("#96593a"), wood: hex("#8a5a32"), woodLight: hex("#b27c48"), string: hex("#e8dfc4"), fletch: hex("#d8cdb0"),
};

const HIP = 7, N = 14;

const skin = (t: Texel): RGBA => mul(hash(Math.floor(t.x + t.nx), Math.floor(t.y), Math.floor(t.z + t.nz)) > 0.9 ? C.skinDark : t.ny > 0 ? C.skinLight : C.skin, facing(t));
const head = (t: Texel): RGBA => {
  const x = Math.abs(t.x), y = t.y - N;
  if (t.nz < 0) {
    // 찢어진 노란 눈과 이를 드러낸 입
    if (y > 4 && y < 6 && x > 1.5 && x < 4.5) return x < 2.5 && y < 5 ? C.pupil : C.eye;
    if (y > 6 && y < 7 && x > 1 && x < 4) return C.skinDark;
    if (y > 1 && y < 2 && x < 3.5) return Math.floor(t.x + 20) % 2 ? C.tooth : C.mouth;
  }
  return skin(t);
};
const ear = (t: Texel): RGBA => (t.nz < 0 && t.fy > 0.25 && t.fy < 0.75 ? C.ear : skin(t));
const vest = (t: Texel): RGBA => {
  const y = t.y - HIP;
  if (t.ny === 0 && y < 1.5) return mul(C.leatherDark, facing(t));
  if (t.nz < 0 && Math.abs(t.x) < 0.5) return y % 2 < 1 ? C.stitch : C.leatherDark;
  return mul(hash(Math.floor(t.x), Math.floor(t.y), t.nz * 3 + t.nx) > 0.72 ? C.leatherLight : C.leather, facing(t));
};
const cloth = (a: RGBA, light: RGBA, dark: RGBA) => (t: Texel): RGBA => mul(t.ny > 0 ? light : t.ny === 0 && t.y < t.box.from[1] + 1 ? dark : hash(Math.floor(t.x + t.nx), Math.floor(t.z + t.nz), 5) > 0.75 ? dark : a, facing(t));
const rag = cloth(C.rag, C.ragLight, C.ragDark), hood = cloth(C.hood, C.hoodLight, C.hoodDark);
const arm = (t: Texel): RGBA => (t.y > HIP - 0.5 + 1 && t.y < HIP + 3 ? mul(C.leatherLight, facing(t)) : skin(t));
const leg = (t: Texel): RGBA => (t.y < 2.5 ? mul(C.leatherDark, facing(t)) : skin(t));
const iron = (t: Texel): RGBA => (hash(Math.floor(t.z), Math.floor(t.y), 2) > 0.8 ? C.rust : mul(t.fy < 0.5 ? C.ironLight : C.iron, t.ny > 0 ? 1 : 0.94));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 10, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [4.7, N - 1, 0] },
  { name: "armL", parent: "body", pivot: [-4.7, N - 1, 0] },
  { name: "legR", parent: "tumble", pivot: [1.7, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-1.7, HIP, 0] },
  { name: "blade", parent: "armR", pivot: [4.7, HIP - 0.3, 0] },
  { name: "bow", parent: "armL", pivot: [-4.7, HIP - 0.3, 0] },
];

const body = (archer: boolean): BoxDef[] => [
  { name: "torso", bone: "body", from: [-3.5, HIP, -2.3], to: [3.5, N, 2.3], paint: vest },
  { name: "skirt", bone: "body", from: [-3.8, HIP - 2.5, -2.6], to: [3.8, HIP + 1, 2.6], paint: archer ? hood : rag },
  { name: "head", bone: "head", from: [-5, N, -4.2], to: [5, N + 8, 4.2], paint: head },
  { name: "nose", bone: "head", from: [-1, N + 2, -6.6], to: [1, N + 4.4, -4.2], paint: (t) => mul(t.ny < 0 || t.nz < 0 ? C.skinDark : C.skinLight, 1) },
  { name: "ear_r", bone: "head", from: [4.6, N + 3.2, -1], to: [11, N + 6.6, 0.6], rot: [0, 0, 16], pivot: [5, N + 5, 0], paint: ear },
  { name: "ear_l", bone: "head", from: [-11, N + 3.2, -1], to: [-4.6, N + 6.6, 0.6], rot: [0, 0, -16], pivot: [-5, N + 5, 0], paint: ear },
  { name: "ear_tip_r", bone: "head", from: [10, N + 4.2, -0.8], to: [13.4, N + 6, 0.4], rot: [0, 0, 24], pivot: [5, N + 5, 0], paint: ear },
  { name: "ear_tip_l", bone: "head", from: [-13.4, N + 4.2, -0.8], to: [-10, N + 6, 0.4], rot: [0, 0, -24], pivot: [-5, N + 5, 0], paint: ear },
  { name: "arm_r", bone: "armR", from: [3.4, HIP - 1, -1.3], to: [6, N, 1.3], paint: arm },
  { name: "arm_l", bone: "armL", from: [-6, HIP - 1, -1.3], to: [-3.4, N, 1.3], paint: arm },
  { name: "leg_r", bone: "legR", from: [0.2, 0, -1.6], to: [3.2, HIP, 1.6], paint: leg },
  { name: "leg_l", bone: "legL", from: [-3.2, 0, -1.6], to: [-0.2, HIP, 1.6], paint: leg },
  { name: "foot_r", bone: "legR", from: [0.1, 0, -3.2], to: [3.3, 1.6, 1.6], inflate: 0.15, paint: leg },
  { name: "foot_l", bone: "legL", from: [-3.3, 0, -3.2], to: [-0.1, 1.6, 1.6], inflate: 0.15, paint: leg },
];

const melee: BoxDef[] = [
  ...body(false),
  // 머리띠와 한쪽 어깨에 얹은 가죽 조각
  { name: "band", bone: "head", from: [-5.2, N + 6.4, -4.5], to: [5.2, N + 8.4, 4.5], paint: rag },
  { name: "shoulder", bone: "armR", from: [3, N - 2, -2], to: [6.8, N + 1, 2], paint: vest },
  { name: "blade_steel", bone: "blade", from: [4.2, HIP - 1.3, -12], to: [5.2, HIP + 0.9, -1.6], paint: iron },
  // 끝으로 갈수록 넓어지며 위로 휜 날
  { name: "blade_tip", bone: "blade", from: [4.2, HIP - 0.6, -16], to: [5.2, HIP + 2.4, -11], paint: iron },
  { name: "blade_grip", bone: "blade", from: [4, HIP - 1, -1.8], to: [5.4, HIP + 0.4, 2.2], paint: (t) => mul(C.leatherDark, facing(t)) },
];

const archer: BoxDef[] = [
  ...body(true),
  { name: "hood", bone: "head", from: [-5.5, N + 5.8, -3.6], to: [5.5, N + 9, 5], paint: hood },
  { name: "hood_top", bone: "head", from: [-3.6, N + 9, -2], to: [3.6, N + 10.4, 4.6], paint: hood },
  { name: "hood_back", bone: "head", from: [-4.6, N - 0.5, 4], to: [4.6, N + 6, 5.2], paint: hood },
  { name: "cape", bone: "body", from: [-4.4, N - 3, -2.8], to: [4.4, N + 0.3, 2.9], paint: hood },
  { name: "quiver", bone: "body", from: [-1.4, HIP - 0.5, 2.8], to: [1.6, N - 0.5, 5.2], rot: [0, 0, 24], pivot: [0, 10, 4], paint: vest },
  { name: "fletch", bone: "body", from: [-0.9, N - 0.5, 3.2], to: [1.1, N + 2.2, 4.8], rot: [0, 0, 24], pivot: [0, 10, 4], paint: (t) => (Math.floor(t.x + 20) % 2 ? C.fletch : C.ragLight) },
  // 활: 쉴 때는 앞뒤로 누워 있고, 팔을 앞으로 들면 곧추선다
  { name: "bow_mid", bone: "bow", from: [-5.3, HIP - 1.4, -3.5], to: [-4.1, HIP - 0.2, 3.5], paint: (t) => mul(Math.abs(t.z) < 1.5 ? C.leatherDark : C.wood, facing(t)) },
  { name: "bow_top", bone: "bow", from: [-5.3, HIP - 1.2, -9.5], to: [-4.1, HIP - 0.1, -3], rot: [-20, 0, 0], pivot: [-4.7, HIP - 0.7, -3.2], paint: (t) => mul(t.z < -8.5 ? C.woodLight : C.wood, facing(t)) },
  { name: "bow_low", bone: "bow", from: [-5.3, HIP - 1.2, 3], to: [-4.1, HIP - 0.1, 9.5], rot: [20, 0, 0], pivot: [-4.7, HIP - 0.7, 3.2], paint: (t) => mul(t.z > 8.5 ? C.woodLight : C.wood, facing(t)) },
];

/** 고블린에게 없는 뼈(목도리)의 움직임을 뺀다. */
const only = (list: AnimDef[], names: Set<string>): AnimDef[] => list.map((a) => ({ ...a, tracks: Object.fromEntries(Object.entries(a.tracks).filter(([b]) => names.has(b))) }));

function make(name: string, boxes: BoxDef[], weapon: "scimitar" | "bow"): ModelDef {
  const used = bones.filter((b) => (b.name !== "blade" && b.name !== "bow") || boxes.some((x) => x.bone === b.name));
  return { name, bones: used, boxes, anims: only(merged(baseMoves, fightMoves({ weapon, lie: 7.6 })), new Set(used.map((b) => b.name))) };
}

export const goblins: ModelDef[] = [make("goblin", melee, "scimitar"), make("archer", archer, "bow")];
