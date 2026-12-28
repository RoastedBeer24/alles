// 주인공: 블록형 3D 모델. 3등신쯤이고 키는 33픽셀(게임의 한 칸 남짓)이다.
// 생김새는 여기서 고치고 `npm run model -- hero`로 다시 뽑는다. Blockbench에서 hero.bbmodel을 열어 손볼 수도 있다.
// 모델은 -Z를 본다. 모델의 오른쪽은 +X이므로, 앞에서 보면 화면 왼쪽이 모델의 오른쪽이다.

import { fightMoves } from "./moves";
import type { AnimDef, BoneDef, BoxDef, Key, ModelDef, RGBA, Texel } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mul = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];
/** 자리마다 정해지는 0..1의 값. 천의 결처럼 고르지 않은 얼룩에 쓴다. */
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

const C = {
  skin: hex("#f2c9a4"), skinShade: hex("#d99f7c"), blush: hex("#ee9f8c"), mouth: hex("#c27d68"),
  eye: hex("#241816"), eyeLight: hex("#ffffff"),
  hair: hex("#7a4a2c"), hairLight: hex("#9c6436"), hairDark: hex("#4f2d1c"),
  tunic: hex("#3d6f92"), tunicLight: hex("#5b90b0"), tunicDark: hex("#2a4f6c"), trim: hex("#d9c58c"),
  shirt: hex("#e8dcc0"),
  leather: hex("#6a4427"), leatherLight: hex("#8c5f37"), leatherDark: hex("#45290f"), gold: hex("#e0b84c"),
  pants: hex("#6f6052"), pantsDark: hex("#4e4239"),
  boot: hex("#4a3020"), bootLight: hex("#6e4a2e"), sole: hex("#231710"),
  scarf: hex("#bb3f2e"), scarfLight: hex("#dc5e42"), scarfDark: hex("#872a20"), scarfStripe: hex("#edd9a8"),
};

/** 면의 방향에 따른 밝기. 게임의 조명이 따로 있으므로 조금만 건다. */
const facing = (t: Texel) => (t.ny > 0 ? 1.06 : t.ny < 0 ? 0.68 : t.nz > 0 ? 0.88 : t.nz < 0 ? 1 : 0.93);
/** 옆면과 앞뒷면에서 블록의 맨 윗줄과 맨 아랫줄인가. */
const rows = (t: Texel) => {
  const h = t.box.to[1] - t.box.from[1];
  return { top: t.ny === 0 && t.y > t.box.to[1] - 1, bottom: t.ny === 0 && t.y < t.box.from[1] + 1 && h > 2 };
};
/** 세 단계 색(밝음, 바탕, 어두움)으로 칠한다: 윗줄은 밝게, 아랫줄은 어둡게, 천에는 옅은 얼룩. */
function cloth(t: Texel, base: RGBA, light: RGBA, dark: RGBA, grain = 0.05): RGBA {
  const r = rows(t), c = r.top ? light : r.bottom ? dark : base;
  return mul(c, facing(t) * (1 - grain + 2 * grain * hash(Math.floor(t.x) + t.nx, Math.floor(t.y), Math.floor(t.z) + t.nz)));
}

// 몸의 마디 높이. 블록과 색칠이 모두 이 값을 기준으로 한다.
const HIP = 11, NECK = 21;

const head = (t: Texel): RGBA => {
  const x = t.x, y = t.y - NECK;
  if (t.nz < 0) {
    // 얼굴. 눈은 가로 2, 세로 3이고 위쪽 한 점이 빛난다.
    for (const [lo, hi, glint] of [[1, 3, 2.5], [-3, -1, -1.5]]) {
      if (x > lo && x < hi && y > 2 && y < 5) return y > 4 && Math.abs(x - glint) < 0.5 ? C.eyeLight : C.eye;
    }
    if (Math.abs(x) < 1 && y > 1 && y < 2) return C.mouth;
    if (Math.abs(Math.abs(x) - 3.5) < 0.5 && y > 1 && y < 2) return C.blush;
    // 앞머리가 드리운 그늘
    if (y > 6) return C.skinShade;
    return C.skin;
  }
  if (t.ny < 0) return C.skinShade;
  if (t.ny > 0 || t.nz > 0) return C.hair;
  // 옆얼굴: 귀 자리만 조금 어둡다
  return mul(Math.abs(t.z) < 1 && y > 2 && y < 5 ? C.skinShade : C.skin, 0.95);
};

/** 머리카락: 가르마에서 빗어 내린 가닥의 결. 가닥마다 밝기가 다르고, 정수리 앞쪽에 윤기가 어긋나게 걸리며, 끝은 어둡다. */
const hair = (t: Texel): RGBA => {
  let c = C.hair;
  if (t.ny > 0) {
    // 위에서 보이는 면: 앞뒤로 흐르는 가닥이 드문드문 밝고, 앞쪽에 윤기가 끊어진 띠로 걸린다. 가르마는 살짝 한쪽으로 치우친다.
    const strand = Math.floor(t.x + 6);
    if (hash(strand, 7) > 0.8) c = C.hairLight;
    if (t.z > -2 && t.z < -1 && hash(strand, 3) > 0.4) c = C.hairLight;
    if (Math.abs(t.x - 1) < 0.5 && t.z < 0.5) c = C.hairDark;
    if (t.z > 3.8) c = C.hairDark;
  } else if (t.ny === 0) {
    // 옆과 앞뒤: 세로로 내려오는 가닥
    const along = Math.floor(t.nx !== 0 ? t.z : t.x), s = hash(along, t.nx * 3 + t.nz * 5, 11);
    c = s > 0.84 ? C.hairLight : s < 0.12 ? C.hairDark : C.hair;
    if (t.y < t.box.from[1] + 1 && t.box.to[1] - t.box.from[1] >= 2) c = C.hairDark;
  } else c = C.hairDark;
  return mul(c, facing(t));
};

const torso = (t: Texel): RGBA => {
  const x = t.x, y = t.y - HIP;
  // 허리띠
  if (t.ny === 0 && y > 1 && y < 3) {
    if (t.nz < 0 && Math.abs(x) < 1) return C.gold;
    return mul(y > 2 ? C.leatherLight : C.leather, facing(t));
  }
  if (t.nz < 0) {
    // 목 아래로 파인 깃과 속옷
    if (y > 8 && Math.abs(x) < 1) return C.shirt;
    if (y > 7 && y < 8 && Math.abs(x) < 1) return C.trim;
    if (y > 8 && Math.abs(x) < 2) return C.trim;
  }
  // 겨드랑이 쪽은 그늘진다
  if (t.nx === 0 && t.ny === 0 && Math.abs(x) > 3) return mul(C.tunicDark, facing(t));
  if (t.ny > 0) return mul(C.tunicLight, 1.02);
  return cloth(t, C.tunic, C.tunic, C.tunicDark);
};
/** 윗옷 자락: 맨 아랫줄에 밝은 단을 두른다. */
const hem = (t: Texel): RGBA => (t.ny === 0 && t.y < t.box.from[1] + 1 ? mul(C.trim, facing(t)) : cloth(t, C.tunic, C.tunic, C.tunic));

const arm = (t: Texel): RGBA => {
  const y = t.y - HIP;
  if (t.ny < 0 || y < 2) return mul(t.ny < 0 || y < 1 ? C.skinShade : C.skin, t.ny < 0 ? 1 : facing(t));
  if (y < 4) return mul(y < 3 ? C.leather : C.leatherLight, facing(t));
  if (t.ny > 0) return mul(C.tunicLight, 1.04);
  return cloth(t, C.tunic, C.tunicLight, C.tunic);
};
const leg = (t: Texel): RGBA => {
  // 무릎에 덧댄 천
  if (t.nz < 0 && t.y > 7 && t.y < 9 && t.fx > 0.25 && t.fx < 0.75) return mul(C.pantsDark, 1.1);
  return cloth(t, C.pants, C.pants, C.pantsDark, 0.04);
};
const boot = (t: Texel): RGBA => {
  if (t.ny < 0 || (t.ny === 0 && t.y < 1)) return C.sole;
  if (t.ny === 0 && t.y > 2) return mul(C.bootLight, facing(t));
  if (t.ny > 0) return mul(C.bootLight, 0.95);
  return mul(C.boot, facing(t));
};
const scarf = (t: Texel): RGBA => {
  // 주름: 군데군데 어두운 세로줄
  if (t.ny === 0 && hash(Math.floor(t.x) + t.nx * 9, Math.floor(t.z) + t.nz * 9, 3) > 0.74) return mul(C.scarfDark, facing(t));
  return cloth(t, C.scarf, C.scarfLight, C.scarfDark, 0.03);
};
const scarfTail = (t: Texel): RGBA => {
  const y = t.y - t.box.from[1];
  if (y < 1) return mul(Math.floor(t.x + 8) % 2 === 0 ? C.scarfStripe : C.scarfDark, facing(t));
  if (y > 2 && y < 3) return mul(C.scarfStripe, facing(t));
  return mul(y < 2 ? C.scarfDark : C.scarf, facing(t));
};
const pouch = (t: Texel): RGBA => {
  if (t.nz > 0 && t.fx > 0.34 && t.fx < 0.67 && t.fy > 0.34 && t.fy < 0.67) return C.gold;
  if (t.ny > 0 || (t.ny === 0 && t.fy > 0.67)) return mul(C.leatherDark, t.ny > 0 ? 1.25 : facing(t));
  return mul(C.leather, facing(t));
};

/** 칼날: 등은 어둡고 날은 밝다. */
const steel = (t: Texel): RGBA => mul(t.z < t.box.from[2] + 1 ? C.eyeLight : t.fy < 0.5 ? hex("#e6edf2") : hex("#9fb0be"), t.ny > 0 ? 1 : 0.94);

const bones: BoneDef[] = [
  { name: "root", pivot: [0, 0, 0] },
  // 구를 때 몸 한가운데를 축으로 돈다
  { name: "tumble", parent: "root", pivot: [0, 15, 0] },
  { name: "body", parent: "tumble", pivot: [0, HIP, 0] },
  { name: "head", parent: "body", pivot: [0, NECK, 0] },
  { name: "armR", parent: "body", pivot: [5.75, NECK - 1, 0] },
  { name: "armL", parent: "body", pivot: [-5.75, NECK - 1, 0] },
  { name: "scarfTail", parent: "body", pivot: [-2.5, NECK - 1, 3.1] },
  // 칼: 손에 쥔 것(blade)과 등에 멘 것(hilt)은 상태에 따라 하나만 보인다 (hero-model.ts)
  { name: "blade", parent: "armR", pivot: [5.75, HIP + 0.8, 0] },
  { name: "hilt", parent: "body", pivot: [3, NECK, 5] },
  { name: "legR", parent: "tumble", pivot: [2, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-2, HIP, 0] },
];

// 위에서 내려다보는 화면이라 머리가 크면 몸이 가려지고, 윗면이 평평하면 상자처럼 보인다.
// 그래서 어깨가 머리보다 넓고, 머리카락은 모서리를 깎은 세 층으로 쌓아 둥글린다.
const N = NECK;
const boxes: BoxDef[] = [
  { name: "torso", bone: "body", from: [-4, HIP, -2.5], to: [4, N, 2.5], paint: torso },
  { name: "hem", bone: "body", from: [-4.3, HIP - 1.5, -2.8], to: [4.3, HIP + 1, 2.8], paint: hem },
  { name: "scarf", bone: "body", from: [-4.6, N - 2, -3.1], to: [4.6, N + 0.4, 3.1], paint: scarf },
  { name: "pouch", bone: "body", from: [1.5, HIP - 0.5, 2.8], to: [4.5, HIP + 2.5, 4.8], paint: pouch },
  { name: "scarf_tail", bone: "scarfTail", from: [-4, N - 8.5, 3.1], to: [-1, N - 1, 4.1], paint: scarfTail },

  { name: "head", bone: "head", from: [-5, N, -4.5], to: [5, N + 10, 4.5], paint: head },
  // 아래층: 머리를 두르는 덩어리. 네 귀를 한 칸씩 깎는다 (가운데 덩어리 + 양옆 조각).
  { name: "hair_band", bone: "head", from: [-4.5, N + 7, -5], to: [4.5, N + 10, 5.5], paint: hair },
  { name: "hair_band_r", bone: "head", from: [4.5, N + 7, -4], to: [5.5, N + 10, 4.5], paint: hair },
  { name: "hair_band_l", bone: "head", from: [-5.5, N + 7, -4], to: [-4.5, N + 10, 4.5], paint: hair },
  // 정수리: 뒤로 갈수록 높아지는 세 층. 가운데를 벗어나게 쌓아 모자처럼 반듯해 보이지 않게 한다.
  { name: "hair_top", bone: "head", from: [-4.5, N + 10, -4], to: [4.5, N + 11.2, 4.8], paint: hair },
  { name: "hair_crown", bone: "head", from: [-3.5, N + 11.2, -2.2], to: [3.8, N + 12.2, 4], paint: hair },
  { name: "hair_tip", bone: "head", from: [-2, N + 12.2, 0], to: [3, N + 13, 3.2], paint: hair },
  // 삐친 머리 한 가닥
  { name: "hair_tuft", bone: "head", from: [0.4, N + 12.6, 0.6], to: [1.6, N + 15, 1.8], rot: [-22, 0, -14], pivot: [1, N + 12.6, 1.2], paint: hair },
  // 뒷머리와 목덜미, 귀를 덮는 옆머리
  { name: "hair_back", bone: "head", from: [-4.5, N + 2, 4.5], to: [4.5, N + 7, 5.5], paint: hair },
  { name: "hair_nape", bone: "head", from: [-3.5, N + 0.5, 4.5], to: [3.5, N + 2, 5.3], paint: hair },
  { name: "hair_side_r", bone: "head", from: [4.5, N + 3, -1.5], to: [5.5, N + 7, 5], paint: hair },
  { name: "hair_side_l", bone: "head", from: [-5.5, N + 3, -1.5], to: [-4.5, N + 7, 5], paint: hair },
  // 얼굴 옆으로 내려온 머리채: 귀 앞에서 뺨까지
  { name: "lock_r", bone: "head", from: [4.5, N + 2.2, -4.6], to: [5.6, N + 7, -2.6], paint: hair },
  { name: "lock_l", bone: "head", from: [-5.6, N + 3, -4.6], to: [-4.5, N + 7, -2.6], paint: hair },
  // 앞머리: 가르마에서 양쪽으로 갈라지고, 가닥마다 길이가 달라 이마에 들쭉날쭉한 선이 생긴다
  { name: "bang_r2", bone: "head", from: [3, N + 5.4, -5.2], to: [4.5, N + 7, -4.2], paint: hair },
  { name: "bang_r1", bone: "head", from: [1.5, N + 6.1, -5.2], to: [3, N + 7, -4.2], paint: hair },
  { name: "bang_l1", bone: "head", from: [-1.5, N + 6.2, -5.2], to: [0.5, N + 7, -4.2], paint: hair },
  { name: "bang_l2", bone: "head", from: [-3.2, N + 5.5, -5.2], to: [-1.5, N + 7, -4.2], paint: hair },
  { name: "bang_l3", bone: "head", from: [-4.5, N + 5, -5.2], to: [-3.2, N + 7, -4.2], paint: hair },

  { name: "arm_r", bone: "armR", from: [4.25, HIP, -1.5], to: [7.25, N, 1.5], paint: arm },
  { name: "arm_l", bone: "armL", from: [-7.25, HIP, -1.5], to: [-4.25, N, 1.5], paint: arm },
  { name: "blade_steel", bone: "blade", from: [5.25, HIP - 0.2, -18], to: [6.25, HIP + 1.8, -2.5], paint: steel },
  { name: "blade_guard", bone: "blade", from: [4.9, HIP - 1.6, -2.7], to: [6.6, HIP + 3.2, -1.7], paint: () => C.gold },
  { name: "blade_grip", bone: "blade", from: [5.2, HIP + 0.1, -1.8], to: [6.3, HIP + 1.5, 3], paint: (t) => mul(t.z > 2 ? C.gold : C.leatherDark, facing(t)) },
  { name: "sheath", bone: "body", from: [-1.1, NECK - 14, 4.9], to: [1.1, NECK + 0.5, 6.1], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: (t) => mul(t.y < NECK - 13 || t.y > NECK - 0.6 ? C.gold : C.leather, facing(t)) },
  { name: "hilt_guard", bone: "hilt", from: [-2.2, NECK + 0.5, 4.9], to: [2.2, NECK + 1.5, 6.1], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: () => C.gold },
  { name: "hilt_grip", bone: "hilt", from: [-0.6, NECK + 1.5, 5], to: [0.6, NECK + 5, 6], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: (t) => mul(t.y > NECK + 4 ? C.gold : C.leatherDark, facing(t)) },
  { name: "leg_r", bone: "legR", from: [0.1, 0, -2], to: [3.9, HIP, 2], paint: leg },
  { name: "leg_l", bone: "legL", from: [-3.9, 0, -2], to: [-0.1, HIP, 2], paint: leg },
  { name: "boot_r", bone: "legR", from: [0, 0, -3], to: [4, 3, 2], inflate: 0.35, paint: boot },
  { name: "boot_l", bone: "legL", from: [-4, 0, -3], to: [0, 3, 2], inflate: 0.35, paint: boot },
];

// ---- 동작. 회전의 부호: x가 양수면 매달린 팔다리가 앞으로 나가고, 몸통은 뒤로 젖혀진다.
//      z가 양수면 오른팔(+X)이 바깥으로 들린다.
const R = (...k: Key[]) => k;
/** 좌우가 엇갈리는 흔들기: 한 바퀴(len) 동안 +a → -a → +a. */
const swing = (len: number, a: number, x = 0): Key[] => [0, 0.25, 0.5, 0.75, 1].map((p, i) => [p * len, [a, 0, -a, 0, a][i] + x, 0, 0] as Key);

const idle: AnimDef = {
  name: "idle", length: 2.4, loop: "loop",
  tracks: {
    body: { pos: R([0, 0, 0, 0], [1.2, 0, -0.35, 0], [2.4, 0, 0, 0]) },
    head: { rot: R([0, 0, 0, 0], [1.2, 2, 0, 0], [2.4, 0, 0, 0]) },
    armR: { rot: R([0, 0, 0, 4], [1.2, 0, 0, 7], [2.4, 0, 0, 4]) },
    armL: { rot: R([0, 0, 0, -4], [1.2, 0, 0, -7], [2.4, 0, 0, -4]) },
    scarfTail: { rot: R([0, -3, 0, 0], [1.2, -7, 0, 0], [2.4, -3, 0, 0]) },
  },
};
const walk: AnimDef = {
  name: "walk", length: 0.8, loop: "loop",
  tracks: {
    // 다리를 벌린 순간에는 발이 뜨지 않게 몸을 그만큼 낮춘다
    tumble: { pos: R([0, 0, -1.1, 0], [0.2, 0, 0, 0], [0.4, 0, -1.1, 0], [0.6, 0, 0, 0], [0.8, 0, -1.1, 0]) },
    legR: { rot: swing(0.8, 26) },
    legL: { rot: swing(0.8, -26) },
    armR: { rot: swing(0.8, -22).map(([t, x]) => [t, x, 0, 4] as Key) },
    armL: { rot: swing(0.8, 22).map(([t, x]) => [t, x, 0, -4] as Key) },
    body: { rot: R([0, -3, 5, 0], [0.4, -3, -5, 0], [0.8, -3, 5, 0]) },
    head: { rot: R([0, 2, -4, 0], [0.4, 2, 4, 0], [0.8, 2, -4, 0]) },
    scarfTail: { rot: R([0, -14, 0, 0], [0.2, -8, 0, 0], [0.4, -14, 0, 0], [0.6, -8, 0, 0], [0.8, -14, 0, 0]) },
  },
};
const run: AnimDef = {
  name: "run", length: 0.5, loop: "loop",
  tracks: {
    tumble: { pos: R([0, 0, 1.1, 0], [0.125, 0, -0.8, 0], [0.25, 0, 1.1, 0], [0.375, 0, -0.8, 0], [0.5, 0, 1.1, 0]) },
    legR: { rot: swing(0.5, 44) },
    legL: { rot: swing(0.5, -44) },
    armR: { rot: swing(0.5, -52).map(([t, x]) => [t, x, 0, 9] as Key) },
    armL: { rot: swing(0.5, 52).map(([t, x]) => [t, x, 0, -9] as Key) },
    body: { rot: R([0, -13, 7, 0], [0.25, -13, -7, 0], [0.5, -13, 7, 0]) },
    head: { rot: R([0, 9, -6, 0], [0.25, 9, 6, 0], [0.5, 9, -6, 0]) },
    scarfTail: { rot: R([0, -50, 0, 0], [0.125, -38, 0, 0], [0.25, -50, 0, 0], [0.375, -38, 0, 0], [0.5, -50, 0, 0]) },
  },
};
/** 뛰어오름: 두 팔을 앞위로 치켜들고 한 다리를 당긴다. */
const jump: AnimDef = {
  name: "jump", length: 0.3, loop: "hold",
  tracks: {
    legR: { rot: R([0, 0, 0, 0], [0.12, 38, 0, 0], [0.3, 30, 0, 0]) },
    legL: { rot: R([0, 0, 0, 0], [0.12, -18, 0, 0], [0.3, -12, 0, 0]) },
    armR: { rot: R([0, 0, 0, 4], [0.12, 150, 0, 14], [0.3, 140, 0, 14]) },
    armL: { rot: R([0, 0, 0, -4], [0.12, 150, 0, -14], [0.3, 140, 0, -14]) },
    body: { rot: R([0, 0, 0, 0], [0.12, -7, 0, 0], [0.3, -5, 0, 0]) },
    head: { rot: R([0, 0, 0, 0], [0.12, 8, 0, 0], [0.3, 6, 0, 0]) },
    scarfTail: { rot: R([0, -5, 0, 0], [0.12, 10, 0, 0], [0.3, 4, 0, 0]) },
  },
};
/** 내려옴: 팔을 옆으로 벌려 균형을 잡고, 목도리가 위로 날린다. */
const fall: AnimDef = {
  name: "fall", length: 0.3, loop: "hold",
  tracks: {
    legR: { rot: R([0, 30, 0, 0], [0.3, 14, 0, 0]) },
    legL: { rot: R([0, -12, 0, 0], [0.3, -22, 0, 0]) },
    armR: { rot: R([0, 140, 0, 14], [0.2, 10, 0, 105], [0.3, 0, 0, 98]) },
    armL: { rot: R([0, 140, 0, -14], [0.2, 10, 0, -105], [0.3, 0, 0, -98]) },
    body: { rot: R([0, -5, 0, 0], [0.3, 5, 0, 0]) },
    head: { rot: R([0, 6, 0, 0], [0.3, -6, 0, 0]) },
    scarfTail: { rot: R([0, 4, 0, 0], [0.3, -125, 0, 0]) },
  },
};
/** 구르기: 몸을 말고 앞으로 한 바퀴 돈다. */
const roll: AnimDef = {
  name: "roll", length: 0.4, loop: "once",
  tracks: {
    tumble: { rot: R([0, 0, 0, 0], [0.4, -360, 0, 0]), pos: R([0, 0, 0, 0], [0.1, 0, -6, 0], [0.3, 0, -6, 0], [0.4, 0, 0, 0]) },
    legR: { rot: R([0, 0, 0, 0], [0.09, 105, 0, 0], [0.31, 105, 0, 0], [0.4, 0, 0, 0]) },
    legL: { rot: R([0, 0, 0, 0], [0.09, 92, 0, 0], [0.31, 92, 0, 0], [0.4, 0, 0, 0]) },
    armR: { rot: R([0, 0, 0, 4], [0.09, 70, 0, 10], [0.31, 70, 0, 10], [0.4, 0, 0, 4]) },
    armL: { rot: R([0, 0, 0, -4], [0.09, 70, 0, -10], [0.31, 70, 0, -10], [0.4, 0, 0, -4]) },
    body: { rot: R([0, 0, 0, 0], [0.09, -28, 0, 0], [0.31, -28, 0, 0], [0.4, 0, 0, 0]) },
    head: { rot: R([0, 0, 0, 0], [0.09, -22, 0, 0], [0.31, -22, 0, 0], [0.4, 0, 0, 0]) },
    scarfTail: { rot: R([0, -5, 0, 0], [0.09, -60, 0, 0], [0.31, -60, 0, 0], [0.4, -5, 0, 0]) },
  },
};

/** 은신: 무릎을 굽히고 몸을 낮춘 채 발끝으로 걷는다. */
const LOW = -3.6;
const sneak: AnimDef = {
  name: "sneak", length: 1, loop: "loop",
  tracks: {
    tumble: { pos: R([0, 0, LOW, 0], [0.25, 0, LOW + 0.7, 0], [0.5, 0, LOW, 0], [0.75, 0, LOW + 0.7, 0], [1, 0, LOW, 0]) },
    legR: { rot: R([0, 62, 0, 5], [0.25, 40, 0, 5], [0.5, -8, 0, 5], [0.75, 34, 0, 5], [1, 62, 0, 5]) },
    legL: { rot: R([0, -8, 0, -5], [0.25, 34, 0, -5], [0.5, 62, 0, -5], [0.75, 40, 0, -5], [1, -8, 0, -5]) },
    body: { rot: R([0, -34, 5, 0], [0.5, -34, -5, 0], [1, -34, 5, 0]) },
    head: { rot: R([0, 28, -8, 0], [0.25, 28, 6, 0], [0.5, 28, 8, 0], [0.75, 28, -6, 0], [1, 28, -8, 0]) },
    armR: { rot: R([0, 40, 0, 22], [0.5, 66, 0, 16], [1, 40, 0, 22]) },
    armL: { rot: R([0, 66, 0, -16], [0.5, 40, 0, -22], [1, 66, 0, -16]) },
    scarfTail: { rot: R([0, 18, 0, 0], [0.5, 12, 0, 0], [1, 18, 0, 0]) },
  },
};
/** 은신한 채 멈춤: 쪼그려 앉아 좌우를 살핀다. */
const crouch: AnimDef = {
  name: "crouch", length: 2.6, loop: "loop",
  tracks: {
    tumble: { pos: R([0, 0, LOW - 0.8, 0], [1.3, 0, LOW - 1.1, 0], [2.6, 0, LOW - 0.8, 0]) },
    legR: { rot: R([0, 58, 0, 7], [2.6, 58, 0, 7]) },
    legL: { rot: R([0, 14, 0, -7], [2.6, 14, 0, -7]) },
    body: { rot: R([0, -30, 0, 0], [1.3, -32, 0, 0], [2.6, -30, 0, 0]) },
    head: { rot: R([0, 24, 0, 0], [0.5, 24, 24, 0], [1.1, 24, 22, 0], [1.6, 24, -24, 0], [2.2, 24, -22, 0], [2.6, 24, 0, 0]) },
    armR: { rot: R([0, 60, 0, 14], [1.3, 63, 0, 14], [2.6, 60, 0, 14]) },
    armL: { rot: R([0, 48, 0, -18], [1.3, 51, 0, -18], [2.6, 48, 0, -18]) },
    scarfTail: { rot: R([0, 16, 0, 0], [2.6, 16, 0, 0]) },
  },
};
/** 짧은 휴식: 다리를 뻗고 앉아 고개를 떨구고 숨을 고른다. */
const rest: AnimDef = {
  name: "rest", length: 2.4, loop: "loop",
  tracks: {
    tumble: { pos: R([0, 0, -8.6, 1], [2.4, 0, -8.6, 1]) },
    legR: { rot: R([0, 84, -14, 8], [2.4, 84, -14, 8]) },
    legL: { rot: R([0, 84, 14, -8], [2.4, 84, 14, -8]) },
    body: { rot: R([0, -10, 0, 0], [1.2, -15, 0, 0], [2.4, -10, 0, 0]) },
    head: { rot: R([0, -14, 0, 0], [1.2, -20, 0, 0], [2.4, -14, 0, 0]) },
    armR: { rot: R([0, 40, -12, 8], [1.2, 44, -12, 8], [2.4, 40, -12, 8]) },
    armL: { rot: R([0, 40, 12, -8], [1.2, 44, 12, -8], [2.4, 40, 12, -8]) },
    scarfTail: { rot: R([0, -6, 0, 0], [1.2, -10, 0, 0], [2.4, -6, 0, 0]) },
  },
};

/** 모든 두 발 캐릭터가 함께 쓰는 동작. */
export const baseMoves: AnimDef[] = [idle, walk, run, jump, fall];

export const hero: ModelDef = { name: "hero", bones, boxes, anims: [...baseMoves, roll, sneak, crouch, rest, ...fightMoves({ weapon: "sword", lie: 12.5 })] };
