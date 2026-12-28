// 고블린 우두머리. 졸개보다 머리 하나 크고(30픽셀쯤) 떡 벌어진 어깨에 주워 모은 쇠 갑옷을 걸쳤다.
// 뿔 달린 투구와 붉은 망토가 멀리서도 눈에 띄게 한다.

import { baseMoves } from "./strides";
import { fightMoves, merged } from "./moves";
import type { BoneDef, BoxDef, ModelDef, RGBA, Texel } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mul = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 91.7 + b * 247.3 + c * 53.1) * 43758.5453;
  return s - Math.floor(s);
};
const facing = (t: Texel) => (t.ny > 0.5 ? 1.08 : t.ny < -0.5 ? 0.66 : t.nz > 0 ? 0.88 : t.nz < 0 ? 1 : 0.92);
const C = {
  skin: hex("#c0812f"), skinLight: hex("#dc9f45"), skinDark: hex("#83521f"), ear: hex("#a8503a"), eye: hex("#ff5a2e"), pupil: hex("#2a0e0c"), mouth: hex("#3a1612"), tooth: hex("#f0e6c2"), scar: hex("#e8b48a"),
  iron: hex("#7d7f8c"), ironLight: hex("#aeb1bd"), ironDark: hex("#4b4c59"), rust: hex("#8e5838"), gold: hex("#d8a640"),
  cape: hex("#8c2226"), capeLight: hex("#b43630"), capeDark: hex("#58151c"), leather: hex("#5a3722"), leatherLight: hex("#7e5134"), horn: hex("#ddd0ac"), hornDark: hex("#8f7f60"),
};
const HIP = 9, N = 18;
const skin = (t: Texel): RGBA => mul(hash(Math.floor(t.x + t.nx), Math.floor(t.y), Math.floor(t.z + t.nz)) > 0.9 ? C.skinDark : t.ny > 0 ? C.skinLight : C.skin, facing(t));
const head = (t: Texel): RGBA => {
  const x = Math.abs(t.x), y = t.y - N;
  if (t.nz < 0) {
    if (y > 4 && y < 6 && x > 1.5 && x < 4.6) return x < 2.6 && y < 5 ? C.pupil : C.eye;
    // 왼쪽 눈을 지나는 흉터
    if (t.x < -3 && t.x > -4 && y > 1.5 && y < 7.5) return C.scar;
    if (y > 0.6 && y < 2.2 && x < 4) return Math.floor(t.x + 20) % 3 ? C.mouth : C.tooth;
  }
  return skin(t);
};
const ear = (t: Texel): RGBA => (t.nz < 0 && t.fy > 0.25 && t.fy < 0.75 ? C.ear : skin(t));
/** 이어 붙인 쇠판: 모서리는 밝고 이음매는 짙다. 군데군데 녹슬었다. */
const plate = (t: Texel): RGBA => {
  const n = hash(Math.floor(t.x + t.nx), Math.floor(t.y), Math.floor(t.z + t.nz));
  return mul(n > 0.9 ? C.rust : t.ny > 0 ? C.ironLight : t.ny === 0 && (t.y < t.box.from[1] + 1 || Math.floor(t.y - t.box.from[1]) % 4 === 3) ? C.ironDark : C.iron, facing(t));
};
const chest = (t: Texel): RGBA => (t.nz < 0 && Math.abs(t.x) < 1.5 && t.y > N - 6 && t.y < N - 3 ? C.gold : plate(t));
const belt = (t: Texel): RGBA => (t.nz < 0 && Math.abs(t.x) < 1.5 ? C.gold : mul(C.leather, facing(t)));
const cape = (t: Texel): RGBA => mul(t.ny > 0.5 ? C.capeLight : t.y < t.box.from[1] + 1 + Math.floor(hash(Math.floor(t.x), 3) * 2) ? C.capeDark : hash(Math.floor(t.x), 1) > 0.65 ? C.capeDark : C.cape, facing(t));
const arm = (t: Texel): RGBA => (t.y < HIP + 3.5 && t.y > HIP ? plate(t) : skin(t));
const leg = (t: Texel): RGBA => (t.y < 4 ? mul(t.y > 3 ? C.leatherLight : C.leather, facing(t)) : skin(t));
const horn = (t: Texel): RGBA => mul(Math.floor(t.y) % 3 === 0 ? C.hornDark : C.horn, facing(t));
const steel = (t: Texel): RGBA => (hash(Math.floor(t.z), Math.floor(t.y), 2) > 0.86 ? C.rust : t.fy < 0.34 ? hex("#e4e4e0") : mul(C.ironLight, t.ny > 0 ? 1 : 0.9));

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  { name: "tumble", parent: "root", pivot: [0, 12, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, N, 0] },
  { name: "armR", parent: "body", pivot: [6.4, N - 1.5, 0] },
  { name: "armL", parent: "body", pivot: [-6.4, N - 1.5, 0] },
  { name: "legR", parent: "tumble", pivot: [2.4, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-2.4, HIP, 0] },
  { name: "blade", parent: "armR", pivot: [6.4, HIP - 0.3, 0] },
];
const pair = (name: string, bone: string, from: [number, number, number], to: [number, number, number], paint: BoxDef["paint"], o: Partial<BoxDef> = {}): BoxDef[] =>
  [1, -1].map((s) => ({ ...o, name: `${name}_${s > 0 ? "r" : "l"}`, bone: bone === "head" || bone === "body" ? bone : bone + (s > 0 ? "R" : "L"), from: [s > 0 ? from[0] : -to[0], from[1], from[2]], to: [s > 0 ? to[0] : -from[0], to[1], to[2]], ...(o.rot ? { rot: [o.rot[0], o.rot[1] * s, o.rot[2] * s] as [number, number, number], pivot: [o.pivot![0] * s, o.pivot![1], o.pivot![2]] as [number, number, number] } : {}), paint }));

const boxes: BoxDef[] = [
  { name: "torso", bone: "body", from: [-4.8, HIP, -3], to: [4.8, N, 3], paint: skin },
  { name: "chest", bone: "body", from: [-5.2, HIP + 2.4, -3.5], to: [5.2, N + 0.4, 3.4], paint: chest },
  { name: "belt", bone: "body", from: [-5, HIP - 0.4, -3.3], to: [5, HIP + 2, 3.3], paint: belt },
  { name: "skirt", bone: "body", from: [-4.9, HIP - 3, -3.2], to: [4.9, HIP, 3.2], paint: cape },
  { name: "cape", bone: "body", from: [-5.4, 3.4, 3.4], to: [5.4, N, 4.8], rot: [-7, 0, 0], pivot: [0, N, 4], paint: cape },
  { name: "head", bone: "head", from: [-5.4, N, -4.6], to: [5.4, N + 8.4, 4.6], paint: head },
  { name: "nose", bone: "head", from: [-1.2, N + 2, -7.2], to: [1.2, N + 4.6, -4.6], paint: (t) => (t.ny < 0 || t.nz < 0 ? C.skinDark : C.skinLight) },
  { name: "helm", bone: "head", from: [-5.9, N + 6.4, -5.1], to: [5.9, N + 10, 5.1], paint: plate },
  { name: "helm_top", bone: "head", from: [-4, N + 10, -3.4], to: [4, N + 11.4, 3.4], paint: plate },
  { name: "noseguard", bone: "head", from: [-0.7, N + 4.6, -5.4], to: [0.7, N + 7, -4.4], paint: plate },
  ...pair("horn", "head", [5.2, N + 7.4, -1.4], [8.4, N + 9.8, 1.2], horn),
  ...pair("horn_tip", "head", [7.2, N + 8.8, -1.1], [9.2, N + 14, 0.9], horn, { rot: [0, 0, 12], pivot: [8, N + 9, 0] }),
  ...pair("ear", "head", [5, N + 3, -1], [11.6, N + 6.2, 0.6], ear, { rot: [0, 0, 6], pivot: [5, N + 4.6, 0] }),
  ...pair("arm", "arm", [4.8, HIP - 1, -1.8], [8.2, N, 1.8], arm),
  ...pair("pauldron", "arm", [4.2, N - 3, -2.7], [9.4, N + 1.4, 2.7], plate),
  ...pair("spike", "arm", [6.2, N + 1.2, -0.9], [8, N + 4.4, 0.9], horn),
  ...pair("leg", "leg", [0.4, 0, -2], [4.4, HIP, 2], leg),
  ...pair("foot", "leg", [0.3, 0, -3.8], [4.5, 2, 2], leg, { inflate: 0.15 }),
  // 넓적한 대도
  { name: "blade_steel", bone: "blade", from: [5.8, HIP - 1.8, -15], to: [7, HIP + 1.4, -2], paint: steel },
  { name: "blade_tip", bone: "blade", from: [5.8, HIP - 1.2, -20], to: [7, HIP + 3, -14], paint: steel },
  { name: "blade_guard", bone: "blade", from: [5.2, HIP - 2, -2.4], to: [7.6, HIP + 1.4, -1.2], paint: () => C.gold },
  { name: "blade_grip", bone: "blade", from: [5.6, HIP - 1.1, -1.4], to: [7.2, HIP + 0.5, 3], paint: (t) => mul(C.leather, facing(t)) },
];
const names = new Set(bones.map((b) => b.name));
export const boss: ModelDef = {
  name: "boss", bones, boxes,
  anims: merged(baseMoves, fightMoves({ weapon: "cleaver", lie: 8.8 })).map((a) => ({ ...a, tracks: Object.fromEntries(Object.entries(a.tracks).filter(([b]) => names.has(b))) })),
};
