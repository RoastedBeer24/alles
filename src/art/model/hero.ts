// 주인공: 블록형 3D 모델. 3등신쯤이고 키는 33픽셀(게임의 한 칸 남짓)이다.
// 생김새는 여기서 고치고 `npm run model -- hero`로 다시 뽑는다. Blockbench에서 hero.bbmodel을 열어 손볼 수도 있다.
// 모델은 -Z를 본다. 모델의 오른쪽은 +X이므로, 앞에서 보면 화면 왼쪽이 모델의 오른쪽이다.

import { fightMoves, heroMoves } from "./moves";
import type { AnimDef, BoneDef, BoxDef, Key, ModelDef, RGBA, Texel } from "./types";

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mul = (c: RGBA, k: number): RGBA => [c[0] * k, c[1] * k, c[2] * k, c[3]];
/** 자리마다 정해지는 0..1의 값. 천의 결처럼 고르지 않은 얼룩에 쓴다. */
const hash = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};

/** 갈아 칠할 수 있는 색은 알파에 표시를 남긴다 (251 살, 252 머리카락, 253 윗옷, 254 목도리). 눈에는 보이지 않는 차이다. */
const tag = (s: string, a: number): RGBA => [hex(s)[0], hex(s)[1], hex(s)[2], a];
/** 색의 바탕. 살, 머리카락, 윗옷, 목도리의 색은 게임에서 고른 외형에 맞춰 갈아 칠한다 (src/render/looks.ts). */
export const C = {
  skin: tag("#f2c9a4", 251), skinShade: tag("#d99f7c", 251), blush: tag("#ee9f8c", 251), mouth: tag("#c27d68", 251),
  eye: hex("#241816"), eyeLight: hex("#ffffff"),
  hair: tag("#7a4a2c", 252), hairLight: tag("#9c6436", 252), hairDark: tag("#4f2d1c", 252),
  tunic: tag("#3d6f92", 253), tunicLight: tag("#5b90b0", 253), tunicDark: tag("#2a4f6c", 253), trim: hex("#d9c58c"),
  shirt: hex("#e8dcc0"),
  leather: hex("#6a4427"), leatherLight: hex("#8c5f37"), leatherDark: hex("#45290f"), gold: hex("#e0b84c"),
  pants: hex("#6f6052"), pantsDark: hex("#4e4239"),
  boot: hex("#4a3020"), bootLight: hex("#6e4a2e"), sole: hex("#231710"),
  horn: hex("#cdbb9a"), hornDark: hex("#7e6c54"), steel: hex("#b9c4d0"), steelDark: hex("#76828f"), fur: hex("#a99a84"), furDark: hex("#75685a"),
  wood: hex("#7d5a38"), woodLight: hex("#a87f52"), crystal: hex("#a8e4ff"),
  scarf: tag("#bb3f2e", 254), scarfLight: tag("#dc5e42", 254), scarfDark: tag("#872a20", 254), scarfStripe: hex("#edd9a8"),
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
  // 고른 외형과 장비에 따라 켜고 끄는 마디 (src/render/looks.ts)
  ...["hair_base", "hair_short", "hair_bob", "hair_long", "hair_tail", "hair_bun", "hair_crop", "lashes", "ears", "horns", "tusks", "beard", "snout", "hat"].map((name): BoneDef => ({ name, parent: "head", pivot: [0, NECK, 0] })),
  ...["robe", "skirt", "hood", "fur", "plate", "quiver", "back_axe", "back_staff", "back_bow", "sheath"].map((name): BoneDef => ({ name, parent: "body", pivot: [0, HIP, 0] })),
  { name: "impTail", parent: "body", pivot: [0, HIP + 1, 2.8] },
  { name: "drakeTail", parent: "body", pivot: [0, HIP + 1, 2.8] },
  { name: "plateR", parent: "armR", pivot: [5.75, NECK - 1, 0] },
  { name: "plateL", parent: "armL", pivot: [-5.75, NECK - 1, 0] },
  ...["axe", "mace", "staff", "wand"].map((name): BoneDef => ({ name, parent: "armR", pivot: [5.75, HIP + 0.8, 0] })),
  { name: "bow", parent: "armL", pivot: [-5.75, HIP + 0.8, 0] },
  { name: "legR", parent: "tumble", pivot: [2, HIP, 0] },
  { name: "legL", parent: "tumble", pivot: [-2, HIP, 0] },
];

// 위에서 내려다보는 화면이라 머리가 크면 몸이 가려지고, 윗면이 평평하면 상자처럼 보인다.
// 그래서 어깨가 머리보다 넓고, 머리카락은 모서리를 깎은 세 층으로 쌓아 둥글린다.
const N = NECK;
/** 이름을 적지 않아도 되는 블록 여럿. */
const part = (bone: string, paint: BoxDef["paint"], ...list: [BoxDef["from"], BoxDef["to"], BoxDef["rot"]?, BoxDef["pivot"]?][]): BoxDef[] =>
  list.map(([from, to, rot, pivot], i) => ({ name: `${bone}_p${i}`, bone, from, to, ...(rot ? { rot, pivot: pivot ?? (from.map((v, k) => (v + to[k]) / 2) as BoxDef["from"]) } : {}), paint }));
/** 오른쪽 것을 왼쪽에도. */
const both = (list: BoxDef[]): BoxDef[] =>
  list.flatMap((b) => [b, { ...b, name: `${b.name}_l`, from: [-b.to[0], b.from[1], b.from[2]] as BoxDef["from"], to: [-b.from[0], b.to[1], b.to[2]] as BoxDef["to"], ...(b.rot ? { rot: [b.rot[0], -b.rot[1], -b.rot[2]] as BoxDef["from"], pivot: [-b.pivot![0], b.pivot![1], b.pivot![2]] as BoxDef["from"] } : {}) }]);
const skinny = (t: Texel): RGBA => (t.ny < 0 || (t.ny === 0 && t.y < t.box.from[1] + 1) ? C.skinShade : mul(C.skin, facing(t)));
const horny = (t: Texel): RGBA => mul(Math.floor(t.y + t.z) % 3 === 0 ? C.hornDark : C.horn, facing(t));
const plated = (t: Texel): RGBA => {
  const r = rows(t);
  if (r.bottom) return mul(C.gold, facing(t));
  return mul(r.top || t.ny > 0 ? hex("#dfe7ee") : hash(Math.floor(t.x), Math.floor(t.y), 5) > 0.86 ? C.steelDark : C.steel, facing(t));
};
const furry = (t: Texel): RGBA => mul(hash(Math.floor(t.x) + t.nx * 5, Math.floor(t.y), Math.floor(t.z) + t.nz * 5) > 0.55 ? C.fur : C.furDark, facing(t));
const woody = (t: Texel): RGBA => mul(hash(Math.floor(t.x), Math.floor(t.z / 2), Math.floor(t.y / 2)) > 0.7 ? C.woodLight : C.wood, facing(t));
const steely = (t: Texel): RGBA => mul(t.fy > 0.6 ? hex("#e6edf2") : C.steel, facing(t));
/** 긴 옷자락: 앞이 트이고 단을 둘렀다. */
const robed = (t: Texel): RGBA => {
  if (t.ny === 0 && t.y < t.box.from[1] + 1) return mul(C.trim, facing(t));
  if (t.nz < 0 && Math.abs(t.x) < 1) return mul(C.scarfDark, facing(t));
  return cloth(t, C.tunic, C.tunic, C.tunicDark);
};
const H = HIP + 0.8;
const EXTRA: BoxDef[] = [
  // ---- 머리 모양
  ...part("hair_bob", hair, [[-4.7, N + 0.2, 4.4], [4.7, N + 7, 5.7]], [[-2, N + 11.8, 0], [3, N + 12.7, 3.2]]),
  ...both(part("hair_bob", hair, [[4.5, N + 0.4, -3], [5.8, N + 7, 5.2]], [[4.4, N + 1.2, -4.8], [5.6, N + 7, -3]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("hair_long", hair, [[-4.7, N - 7, 4.6], [4.7, N + 7, 6]], [[-3.4, N - 9, 4.8], [3.4, N - 7, 5.8]], [[-2, N + 11.8, 0], [3, N + 12.7, 3.2]]),
  ...both(part("hair_long", hair, [[4.5, N - 1.6, -3], [5.8, N + 7, 5.2]], [[4.4, N - 0.6, -4.8], [5.6, N + 7, -3]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("hair_tail", hair, [[-4.5, N + 4, 4.5], [4.5, N + 7, 5.5]], [[-1.6, N + 7.5, 5.4], [1.6, N + 10.4, 8.4]], [[-1.3, N - 3, 6.8], [1.3, N + 8, 9], [-9, 0, 0], [0, N + 8, 7.8]], [[-2, N + 11.8, 0], [3, N + 12.7, 3.2]]),
  ...both(part("hair_tail", hair, [[4.5, N + 4.6, -1.5], [5.5, N + 7, 5]], [[4.5, N + 1.6, -4.7], [5.6, N + 7, -3.2]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("hair_bun", hair, [[-4.5, N + 4, 4.5], [4.5, N + 7, 5.5]], [[-2.4, N + 9.6, 3.6], [2.4, N + 14, 8]], [[-1.6, N + 14, 4.4], [1.6, N + 14.8, 7.2]]),
  ...both(part("hair_bun", hair, [[4.5, N + 4.6, -1.5], [5.5, N + 7, 5]], [[4.5, N + 2.4, -4.6], [5.4, N + 7, -3.4]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("hair_crop", hair, [[-5.3, N + 7.4, -4.8], [5.3, N + 10.6, 4.9]], [[-5.2, N + 3.4, 1], [5.2, N + 7.4, 4.9]]),
  // ---- 종족과 성별
  ...both(part("lashes", () => C.eye, [[2.6, N + 4.4, -4.9], [3.8, N + 5.4, -4.4]])),
  ...both(part("ears", skinny, [[4.6, N + 2.6, -0.8], [8.4, N + 4.8, 0.6], [0, -14, 22], [4.6, N + 3.6, 0]], [[7.6, N + 3.2, -0.5], [10.4, N + 4.5, 0.4], [0, -14, 30], [4.6, N + 3.6, 0]])),
  ...both(part("horns", horny, [[2.2, N + 9.4, -4.6], [4.4, N + 13, -2.4], [24, 0, -12]], [[2.9, N + 12.2, -3.4], [4.7, N + 15.6, -1.6], [52, 0, -12]])),
  ...both(part("tusks", () => C.horn, [[1.6, N + 0.6, -5.2], [2.6, N + 2.8, -4.4]])),
  ...part("beard", hair, [[-4.4, N - 2.6, -5.7], [4.4, N + 0.9, -4.3]], [[-3, N - 5, -5.5], [3, N - 2.6, -4.4]], [[-2.6, N + 1.6, -5.3], [2.6, N + 2.5, -4.4]]),
  ...both(part("beard", hair, [[3.4, N + 0.6, -5.2], [5.3, N + 5, -3]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("snout", skinny, [[-2.7, N + 0.6, -8], [2.7, N + 3.6, -4.4]], [[-2.2, N - 0.2, -7.4], [2.2, N + 0.6, -4.4]], [[-1, N + 9.6, -3.4], [1, N + 12.4, 3.6]]),
  ...both(part("snout", horny, [[2.6, N + 8.6, 2], [4.6, N + 10.6, 7.6], [-24, 14, 0]], [[4.4, N + 3, 1], [5.8, N + 5, 5.4], [0, 20, 0]])).map((b) => ({ ...b, name: `${b.name}s` })),
  ...part("impTail", skinny, [[-0.7, HIP - 4, 3], [0.7, HIP + 1.4, 4.4], [-28, 0, 0], [0, HIP + 1, 3]], [[-0.6, HIP - 5, 5], [0.6, HIP - 3.8, 10.4], [14, 0, 0], [0, HIP - 4.4, 5]], [[-1.6, HIP - 3.4, 10], [1.6, HIP - 2.4, 13], [14, 0, 0], [0, HIP - 3, 10]]),
  ...part("drakeTail", skinny, [[-1.8, HIP - 4.6, 2.6], [1.8, HIP + 1.6, 6], [-26, 0, 0], [0, HIP + 1, 3]], [[-1.3, HIP - 7.6, 5.4], [1.3, HIP - 5, 12]], [[-0.8, HIP - 7.4, 12], [0.8, HIP - 5.6, 16]]),
  // ---- 차림
  ...part("robe", robed, [[-4.7, 2.2, -3.3], [4.7, HIP + 1.2, 3.3]]),
  ...part("skirt", hem, [[-4.5, HIP - 4.4, -3], [4.5, HIP + 1, 3]]),
  ...part("hood", (t) => cloth(t, C.scarf, C.scarfLight, C.scarfDark, 0.03), [[-4.6, N - 2.4, 2.6], [4.6, N + 1.6, 6.2]], [[-3, N - 5, 3.2], [3, N - 2.4, 5.6]]),
  ...part("fur", furry, [[-6, N - 2.6, -3.9], [6, N + 0.7, 4.2]], [[-5, N - 5, 2.8], [5, N - 2.6, 4.6]]),
  ...part("plate", plated, [[-4.4, HIP + 3.4, -3.2], [4.4, N - 1.6, 3.2]]),
  ...part("plateR", plated, [[4, N - 3.4, -2.3], [8.2, N + 0.9, 2.3]]),
  ...part("plateL", plated, [[-8.2, N - 3.4, -2.3], [-4, N + 0.9, 2.3]]),
  ...part("hat", (t) => (t.ny === 0 && t.y < t.box.from[1] + 1 && t.box.to[1] - t.box.from[1] > 2.5 && t.y < N + 13 ? mul(C.trim, facing(t)) : cloth(t, C.tunic, C.tunicLight, C.tunicDark)),
    [[-7.4, N + 9.2, -7], [7.4, N + 10.4, 7.6]], [[-5, N + 10.4, -4.6], [5, N + 13.6, 5]], [[-3.6, N + 13.4, -2.8], [3.6, N + 16.8, 4], [-8, 0, 4]], [[-2, N + 16, 0], [2.2, N + 19.8, 4], [-24, 0, 8]], [[-0.9, N + 18.4, 3], [1.3, N + 21, 5.4], [-50, 0, 8]]),
  // ---- 무기. 손에서 앞(-Z)으로 뻗는다
  ...part("axe", woody, [[5.2, H - 0.6, -17], [6.4, H + 0.6, 5]]),
  ...part("axe", steely, [[5.1, H - 5.4, -17.4], [6.5, H + 1.8, -11.8]], [[5.3, H - 6.6, -18.4], [6.3, H - 5.2, -10.8]], [[5.3, H + 1.6, -15.8], [6.3, H + 3.6, -13.4]]).map((b) => ({ ...b, name: `${b.name}h` })),
  ...part("mace", woody, [[5.2, H - 0.6, -10], [6.4, H + 0.6, 3]]),
  ...part("mace", steely, [[4.2, H - 1.7, -14.4], [7.4, H + 1.7, -9.6]], [[3.6, H - 0.7, -13.2], [8, H + 0.7, -10.8]], [[5.1, H - 2.4, -13.2], [6.5, H + 2.4, -10.8]]).map((b) => ({ ...b, name: `${b.name}h` })),
  ...part("staff", woody, [[5.1, H - 0.7, -17], [6.5, H + 0.7, 13]], [[4.6, H - 1.3, -19.4], [7, H + 1.3, -16.6]]),
  ...part("wand", woody, [[5.2, H - 0.6, -10], [6.4, H + 0.6, 3]], [[4.7, H - 1.1, -11], [6.9, H + 1.1, -9.6]]),
  ...part("wand", (t) => (t.fx + t.fy > 1.1 ? C.eyeLight : C.crystal), [[4.7, H - 1.1, -14], [6.9, H + 1.1, -11], [0, 0, 45]]).map((b) => ({ ...b, name: `${b.name}h` })),
  ...part("bow", (t) => mul(Math.abs(t.z) < 1.6 ? C.leatherDark : C.wood, facing(t)), [[-6.4, H - 1.3, -4], [-5.1, H - 0.1, 4]], [[-6.4, H - 1.2, -11], [-5.1, H - 0.1, -3.6], [-20, 0, 0], [-5.7, H - 0.7, -3.8]], [[-6.4, H - 1.2, 3.6], [-5.1, H - 0.1, 11], [20, 0, 0], [-5.7, H - 0.7, 3.8]]),
  ...part("quiver", (t) => (t.ny > 0 ? C.leatherDark : cloth(t, C.leather, C.leatherLight, C.leatherDark)), [[1, N - 9, 3.4], [4.4, N + 0.6, 6.4], [0, 0, -14]]),
  ...part("quiver", (t) => (t.y > N + 2.6 ? hex("#e8dcc0") : C.wood), [[2.8, N + 0.4, 4], [3.6, N + 4, 4.8]], [[4, N, 5], [4.8, N + 3.4, 5.8]]).map((b) => ({ ...b, name: `${b.name}a` })),
  ...part("back_axe", woody, [[-0.6, N - 15, 4.4], [0.6, N + 6, 5.6], [0, 0, -36], [0, N - 5, 5]]),
  ...part("back_axe", steely, [[-1, N + 1.4, 4.2], [5.4, N + 6.4, 5.8], [0, 0, -36], [0, N - 5, 5]]).map((b) => ({ ...b, name: `${b.name}h` })),
  ...part("back_staff", woody, [[-0.7, N - 18, 4.3], [0.7, N + 9, 5.7], [0, 0, -30], [0, N - 5, 5]]),
  ...part("back_bow", (t) => mul(Math.abs(t.y - (N - 5)) < 1.6 ? C.leatherDark : C.wood, facing(t)), [[-3.4, N - 9, 6.4], [-2.2, N - 1, 7.4]], [[-3.4, N - 1.4, 6.4], [-2.2, N + 5.6, 7.4], [0, 0, -22], [-2.8, N - 1.2, 7]], [[-3.4, N - 15.6, 6.4], [-2.2, N - 8.6, 7.4], [0, 0, 22], [-2.8, N - 8.8, 7]]),
];
const boxes: BoxDef[] = [
  { name: "torso", bone: "body", from: [-4, HIP, -2.5], to: [4, N, 2.5], paint: torso },
  { name: "hem", bone: "body", from: [-4.3, HIP - 1.5, -2.8], to: [4.3, HIP + 1, 2.8], paint: hem },
  { name: "scarf", bone: "body", from: [-4.6, N - 2, -3.1], to: [4.6, N + 0.4, 3.1], paint: scarf },
  { name: "pouch", bone: "body", from: [1.5, HIP - 0.5, 2.8], to: [4.5, HIP + 2.5, 4.8], paint: pouch },
  { name: "scarf_tail", bone: "scarfTail", from: [-4, N - 8.5, 3.1], to: [-1, N - 1, 4.1], paint: scarfTail },

  { name: "head", bone: "head", from: [-5, N, -4.5], to: [5, N + 10, 4.5], paint: head },
  // 아래층: 머리를 두르는 덩어리. 네 귀를 한 칸씩 깎는다 (가운데 덩어리 + 양옆 조각).
  { name: "hair_band", bone: "hair_base", from: [-4.5, N + 7, -5], to: [4.5, N + 10, 5.5], paint: hair },
  { name: "hair_band_r", bone: "hair_base", from: [4.5, N + 7, -4], to: [5.5, N + 10, 4.5], paint: hair },
  { name: "hair_band_l", bone: "hair_base", from: [-5.5, N + 7, -4], to: [-4.5, N + 10, 4.5], paint: hair },
  // 정수리: 뒤로 갈수록 높아지는 세 층. 가운데를 벗어나게 쌓아 모자처럼 반듯해 보이지 않게 한다.
  { name: "hair_top", bone: "hair_base", from: [-4.5, N + 10, -4], to: [4.5, N + 11.2, 4.8], paint: hair },
  { name: "hair_crown", bone: "hair_base", from: [-3.5, N + 11.2, -2.2], to: [3.8, N + 12.2, 4], paint: hair },
  { name: "hair_tip", bone: "hair_short", from: [-2, N + 12.2, 0], to: [3, N + 13, 3.2], paint: hair },
  // 삐친 머리 한 가닥
  { name: "hair_tuft", bone: "hair_short", from: [0.4, N + 12.6, 0.6], to: [1.6, N + 15, 1.8], rot: [-22, 0, -14], pivot: [1, N + 12.6, 1.2], paint: hair },
  // 뒷머리와 목덜미, 귀를 덮는 옆머리
  { name: "hair_back", bone: "hair_short", from: [-4.5, N + 2, 4.5], to: [4.5, N + 7, 5.5], paint: hair },
  { name: "hair_nape", bone: "hair_short", from: [-3.5, N + 0.5, 4.5], to: [3.5, N + 2, 5.3], paint: hair },
  { name: "hair_side_r", bone: "hair_short", from: [4.5, N + 3, -1.5], to: [5.5, N + 7, 5], paint: hair },
  { name: "hair_side_l", bone: "hair_short", from: [-5.5, N + 3, -1.5], to: [-4.5, N + 7, 5], paint: hair },
  // 얼굴 옆으로 내려온 머리채: 귀 앞에서 뺨까지
  { name: "lock_r", bone: "hair_short", from: [4.5, N + 2.2, -4.6], to: [5.6, N + 7, -2.6], paint: hair },
  { name: "lock_l", bone: "hair_short", from: [-5.6, N + 3, -4.6], to: [-4.5, N + 7, -2.6], paint: hair },
  // 앞머리: 가르마에서 양쪽으로 갈라지고, 가닥마다 길이가 달라 이마에 들쭉날쭉한 선이 생긴다
  { name: "bang_r2", bone: "hair_base", from: [3, N + 5.4, -5.2], to: [4.5, N + 7, -4.2], paint: hair },
  { name: "bang_r1", bone: "hair_base", from: [1.5, N + 6.1, -5.2], to: [3, N + 7, -4.2], paint: hair },
  { name: "bang_l1", bone: "hair_base", from: [-1.5, N + 6.2, -5.2], to: [0.5, N + 7, -4.2], paint: hair },
  { name: "bang_l2", bone: "hair_base", from: [-3.2, N + 5.5, -5.2], to: [-1.5, N + 7, -4.2], paint: hair },
  { name: "bang_l3", bone: "hair_base", from: [-4.5, N + 5, -5.2], to: [-3.2, N + 7, -4.2], paint: hair },

  { name: "arm_r", bone: "armR", from: [4.25, HIP, -1.5], to: [7.25, N, 1.5], paint: arm },
  { name: "arm_l", bone: "armL", from: [-7.25, HIP, -1.5], to: [-4.25, N, 1.5], paint: arm },
  { name: "blade_steel", bone: "blade", from: [5.25, HIP - 0.2, -18], to: [6.25, HIP + 1.8, -2.5], paint: steel },
  { name: "blade_guard", bone: "blade", from: [4.9, HIP - 1.6, -2.7], to: [6.6, HIP + 3.2, -1.7], paint: () => C.gold },
  { name: "blade_grip", bone: "blade", from: [5.2, HIP + 0.1, -1.8], to: [6.3, HIP + 1.5, 3], paint: (t) => mul(t.z > 2 ? C.gold : C.leatherDark, facing(t)) },
  { name: "sheath", bone: "sheath", from: [-1.1, NECK - 14, 4.9], to: [1.1, NECK + 0.5, 6.1], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: (t) => mul(t.y < NECK - 13 || t.y > NECK - 0.6 ? C.gold : C.leather, facing(t)) },
  { name: "hilt_guard", bone: "hilt", from: [-2.2, NECK + 0.5, 4.9], to: [2.2, NECK + 1.5, 6.1], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: () => C.gold },
  { name: "hilt_grip", bone: "hilt", from: [-0.6, NECK + 1.5, 5], to: [0.6, NECK + 5, 6], rot: [0, 0, -38], pivot: [0, NECK - 6, 5.5], paint: (t) => mul(t.y > NECK + 4 ? C.gold : C.leatherDark, facing(t)) },
  ...EXTRA,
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

export const hero: ModelDef = { name: "hero", bones, boxes, anims: [...baseMoves, roll, sneak, crouch, rest, ...heroMoves(), ...fightMoves({ weapon: "sword", lie: 12.5 })] };
