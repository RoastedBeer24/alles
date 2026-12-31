// 소품이 놓이는 자리와 부딪히는 모양.
// 3D 모델인 소품은 모델의 블록(src/art/model/)을 그대로 부딪히는 모양으로 쓴다. 모델을 고치면 충돌도 따라 바뀐다.
// 그림과 충돌이 같은 각도와 크기를 쓰도록, 돌리고 키우는 값도 여기서 한 번만 정한다.
// 고치면 `npm run shot -- solid`로 겹쳐 그려서 확인한다.

import { ash } from "../art/model/ash";
import { castle } from "../art/model/castle";
import { cellar } from "../art/model/cellar";
import { heath } from "../art/model/heath";
import { forge } from "../art/model/forge";
import { nature } from "../art/model/nature";
import { places } from "../art/model/places";
import { props } from "../art/model/props";
import { HOMES, town } from "../art/model/town";
import type { ModelDef, V3 } from "../art/model/types";
import type { Place, Solid } from "../sim/map";
import { makeShape, uprightBox, type Box, type Shape } from "../sim/shape";

/** 모델의 1단위 = 1/32칸. */
const PX = 1 / 32;

/** 밀고 들고 부술 수 있는 것. */
export const LOOSE = ["crate", "barrel", "barrelDown", "oil", "water", "drum", "dam", "cell", "door", "shoring", "minecart"];

interface Kind {
  /** 변형마다의 모델. */
  models: string[];
  /** 돌려 놓는 각 (라디안)과, 놓일 때마다 조금씩 다르게 돌리는 폭. */
  yaw?: number;
  turn?: number;
  /** 놓일 때마다 달라지는 크기의 폭. */
  grow?: number;
  /** 맵에 적는 자리는 밑동의 맨 앞(카메라 쪽)이다. 모델의 가운데는 그보다 이만큼 뒤(북쪽)에 있다. 변형마다 다르면 여럿. */
  back?: number | number[];
  dx?: number;
  /** 옆으로 눕힌다: [축에서 바닥까지의 높이, 눕힌 뒤 가운데로 되돌리는 거리] (칸). */
  lie?: [number, number];
  tall?: boolean;
  give?: number;
  soft?: boolean;
  /** 머리 위에만 있어 부딪히지 않는다. */
  air?: boolean;
}

export const MODELS: Record<string, Kind> = {
  crate: { models: ["crate", "crate-wide"], turn: 0.2, back: 0.16 },
  barrel: { models: ["barrel"], turn: Math.PI, back: 0.17 },
  barrelDown: { models: ["barrel"], yaw: -0.55, turn: 0.15, back: 0.15, lie: [6.3 * PX, 8.5 * PX] },
  oil: { models: ["barrel-oil"], turn: 0.3, back: 0.17 },
  water: { models: ["barrel-water"], turn: 0.3, back: 0.17 },
  log: { models: ["log"], turn: 0.1, back: 0.13 },
  stump: { models: ["stump"], turn: Math.PI, back: 0.17 },
  signpost: { models: ["signpost"], back: 0.05, tall: true },
  wagon: { models: ["wagon"], back: 0.64, dx: 0.4, tall: true },
  tent: { models: ["tent", "tent-red"], tall: true },
  bedroll: { models: ["bedroll", "bedroll-red"] },
  cookpot: { models: ["cookpot"], tall: true },
  // 울타리는 가슴 아래라 뛰어넘는다
  fence: { models: ["fence"] },
  // 건물과 장소의 소품 (src/art/model/places.ts)
  ...Object.fromEntries(["inn", "mill", "millwheel", "cabin", "barn", "palisade", "watchtower", "totem", "cage", "barrier", "shrine", "tomb", "ruin", "cave", "cave-low", "lamp", "scarecrow", "deadtree", "well", "drum", "dam", "throne", "bridgepost", "casks", "dwarfwall", "torch"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["pier", "boat", "boat-over", "grave", "cairn", "rubble", "table", "hay", "trap", "coffer", "vent", "hangbridge", "rope", "bones"].map((n) => [n, { models: [n] }])),
  bridge: { models: ["bridge", "bridge-high"] },
  // 크래그모 성 (src/art/model/castle.ts)
  ...Object.fromEntries(["turret", "gatearch", "rocknet", "winch", "ironbars", "catapult", "altar", "banner", "brazier", "oven", "bridge-down", "bridge-up"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["deck", "ladder", "bed"].map((n) => [n, { models: [n] }])),
  // 판달린의 집과 살림 (src/art/model/town.ts). 변형은 HOMES의 순서다
  shell: { models: HOMES.map((h) => `shell-${h.name}`), tall: true },
  lid: { models: HOMES.map((h) => `lid-${h.name}`), air: true },
  counter: { models: ["counter-0", "counter-1"] },
  shelf: { models: ["shelf-0", "shelf-1", "shelf-2"], tall: true },
  flag: { models: ["flag-0", "flag-1"], tall: true },
  stall: { models: ["stall-0", "stall-1"], tall: true },
  ...Object.fromEntries(["rack", "forge", "fortune", "notice", "bell", "culvert"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["desk", "stool", "anvil", "pew", "dice", "stilt", "hatch", "chest"].map((n) => [n, { models: [n] }])),
  // 트레센다 저택 지하 (src/art/model/cellar.ts)
  ...Object.fromEntries(["winerack", "coffin", "weir", "balustrade", "column", "olddoor", "spoil"].map((n) => [n, { models: [`${n}-0`, `${n}-1`], tall: !["coffin", "balustrade", "spoil"].includes(n) }])),
  ...Object.fromEntries(["bottles", "ossuary", "plaque", "valve", "shoring", "cavein", "logjam", "picks", "transit", "chartboard", "cloakrack"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["barrow", "drafting", "stallrail", "manger"].map((n) => [n, { models: [n] }])),
  cwall: { models: [0, 1, 2, 3, 4, 5].map((k) => `cwall-${k}`), tall: true },
  rwall: { models: [0, 1, 2, 3].map((k) => `rwall-${k}`), tall: true },
  toppled: { models: ["toppled-0", "toppled-1"] },
  heap: { models: ["heap-0", "heap-1"] },
  pillar: { models: ["pillar-0", "pillar-1", "pillar-2"], tall: true },
  // 닫힌 것과 열린 것이 짝을 이룬다: 널문, 감방의 쇠창살문
  door: { models: ["door-shut", "door-open", "grille-shut", "grille-open", "drain-0", "drain-1", "crackwall-0", "crackwall-1", "fan-0", "fan-1", "housedoor-shut", "housedoor-open", "widedoor-shut", "widedoor-open"], tall: true },
  // 파도 메아리 동굴 (src/art/model/forge.ts)
  minecart: { models: ["minecart-0", "minecart-1"] },
  rail: { models: ["rail-0", "rail-1"] },
  ...Object.fromEntries(["lever", "sealdoor", "starshard", "waterwheel"].map((n) => [n, { models: [`${n}-0`, `${n}-1`], tall: true }])),
  starforge: { models: ["starforge-0", "starforge-1", "starforge-2"], tall: true },
  ...Object.fromEntries(["starlamp", "gearing", "roster", "shiftbell", "helmrack", "birdcage", "mirror", "mockthrone", "lectern"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["buffer", "scrap", "witnessbench"].map((n) => [n, { models: [n] }])),
  // 잠긴 우리. 열리면 둘째 모습이 된다
  cell: { models: ["cage-shut", "cage"], tall: true },
  stalagmite: { models: ["stalagmite-0", "stalagmite-1", "stalagmite-2"], turn: 1.5, tall: true },
  glowcap: { models: ["glowcap-0", "glowcap-1"], turn: 1.5 },
  sluice: { models: ["sluice", "sluice-open"] },
  menhir: { models: ["menhir-0", "menhir-1", "menhir-2"], tall: true },
  wheat: { models: ["wheat-0", "wheat-1"], soft: true, turn: 0.4 },
  tallgrass: { models: ["tallgrass-0", "tallgrass-1"], soft: true, turn: 0.6, grow: 0.3 },
  rock: { models: ["rock-0", "rock-1", "rock-2", "rock-3", "rock-4"], turn: 0.3, back: [0.25, 0.31, 0.22, 0.15, 0] },
  bush: { models: ["bush-0", "bush-1", "bush-2", "bush-3", "bush-4"], turn: 0.5, soft: true },
  pine: { models: ["pine-0", "pine-1"], turn: Math.PI, grow: 0.2, back: 0.12, tall: true, give: 0.2 },
  broadleaf: { models: ["leaf-0", "leaf-1"], turn: Math.PI, grow: 0.2, back: 0.14, tall: true },
  autumn: { models: ["autumn-0", "autumn-1"], turn: Math.PI, grow: 0.2, back: 0.14, tall: true },
  // 네버윈터 숲과 선더트리
  thunder: { models: ["thunder-0", "thunder-1", "thunder-2"], tall: true },
  buried: { models: ["buried-0", "buried-1"], tall: true },
  dune: { models: ["dune-0", "dune-1", "dune-2"], soft: true, turn: 0.6 },
  toll: { models: ["toll-0", "toll-1"], tall: true },
  spire: { models: ["spire-0", "spire-1"], tall: true },
  voices: { models: ["voices"], tall: true },
  bramble: { models: ["bramble-0", "bramble-1"], tall: true },
  stillfolk: { models: ["stillfolk-0", "stillfolk-1", "stillfolk-2"], turn: 0.3, tall: true },
  // 와이번 토르 황야 (src/art/model/heath.ts)
  tor: { models: ["tor-0", "tor-1", "tor-2"], tall: true },
  ...Object.fromEntries(["hidetent", "chainpost", "beacon"].map((n) => [n, { models: [`${n}-0`, `${n}-1`], tall: true }])),
  ...Object.fromEntries(["bonesign", "warstone", "warbanner", "wagonover", "earline", "hideframe", "meatrack"].map((n) => [n, { models: [n], tall: true }])),
  ...Object.fromEntries(["nest", "eggs", "sunken", "ledge", "longrope"].map((n) => [n, { models: [n] }])),
  howl: { models: ["howl-0", "howl-1", "howl-2"] },
  kingbox: { models: ["kingbox-0", "kingbox-1"] },
  relief: { models: ["relief-0", "relief-1", "relief-2"], tall: true },
  // 맵의 가장자리를 두르는 것 (hem.ts)
  thicket: { models: ["thicket-0", "thicket-1", "thicket-2"], tall: true },
  windfall: { models: ["windfall-0", "windfall-1"], tall: true },
  ashbank: { models: ["ashbank-0", "ashbank-1"], tall: true },
  crag: { models: ["crag-0", "crag-1"], tall: true },
  // 재를 맞은 숲: 타고 남은 나무와, 시드는 나무
  snag: { models: ["snag-0", "snag-1"], turn: Math.PI, grow: 0.3, back: 0.14, tall: true },
  fade: { models: ["fade-0", "fade-1"], turn: Math.PI, grow: 0.2, back: 0.14, tall: true },
};

// ---- 모델의 블록 → 부딪히는 상자

type M3 = number[];
const mul = (a: M3, b: M3): M3 => [0, 1, 2].flatMap((i) => [0, 1, 2].map((j) => a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]));
const app = (a: M3, v: number[]) => [0, 1, 2].map((i) => a[i * 3] * v[0] + a[i * 3 + 1] * v[1] + a[i * 3 + 2] * v[2]);
/** 회전 행렬 (도). x, y, z 차례로 돌린다. */
function rotation(r: V3 = [0, 0, 0]): M3 {
  const [x, y, z] = r.map((d) => (d * Math.PI) / 180), c = Math.cos, s = Math.sin;
  return mul([c(z), -s(z), 0, s(z), c(z), 0, 0, 0, 1], mul([c(y), 0, s(y), 0, 1, 0, -s(y), 0, c(y)], [1, 0, 0, 0, c(x), -s(x), 0, s(x), c(x)]));
}
/** 점 p를 축 q를 중심으로 돌린다. */
const about = (R: M3, p: number[], q: number[]) => app(R, p.map((v, i) => v - q[i])).map((v, i) => v + q[i]);

function shapeOf(def: ModelDef, k: Kind): Shape {
  const boxes = def.boxes.map((b): Box => {
    const mid = b.from.map((v, i) => (v + b.to[i]) / 2);
    let R = rotation(b.rot), c = b.pivot ? about(R, mid, b.pivot) : mid;
    for (let bone = def.bones.find((q) => q.name === b.bone); bone; bone = def.bones.find((q) => q.name === bone!.parent)) {
      const B = rotation(bone.rot);
      c = about(B, c, bone.pivot);
      R = mul(B, R);
    }
    c = c.map((v) => v * PX);
    if (k.lie) {
      const L = rotation([0, 0, 90]);
      c = app(L, c);
      c = [c[0] + k.lie[1], c[1] + k.lie[0], c[2]];
      R = mul(L, R);
    }
    // 모양에서 상자로 옮기는 행렬은 회전을 뒤집은 것이다
    return { m: [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]], c, h: b.from.map((v, i) => ((b.to[i] - v) / 2 + (b.inflate ?? 0)) * PX) };
  });
  return makeShape(boxes, { tall: k.tall, give: k.give, soft: k.soft });
}

const DEFS = new Map([...props, ...ash, ...places, ...castle, ...cellar, ...town, ...heath, ...forge, ...nature].map((d) => [d.name, d]));
const SHAPES: Record<string, Shape[]> = Object.fromEntries(Object.entries(MODELS).map(([kind, k]) => [kind, k.air ? [] : k.models.map((n) => shapeOf(DEFS.get(n)!, k))]));
/** 자루는 납작한 그림이라 모델이 없다. */
const SACK = makeShape([uprightBox(0.2, 0.26, 0.15), uprightBox(0.12, 0.36, 0.1)], { flat: true });

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export function placeFor(kind: string, variant: number, x: number, z: number, flip: boolean): Place | undefined {
  const k = MODELS[kind];
  if (!k) return undefined;
  const back = Array.isArray(k.back) ? k.back[variant % k.back.length] : (k.back ?? 0);
  return {
    x: x + (flip ? -1 : 1) * (k.dx ?? 0),
    z: z - back,
    yaw: (k.yaw ?? 0) + (flip ? Math.PI : 0) + (hash(x, z) - 0.5) * 2 * (k.turn ?? 0),
    scale: k.grow ? 1 + (hash(z, x) - 0.4) * k.grow : 1,
  };
}

export function solidFor(kind: string, variant: number, x: number, z: number, place?: Place): Solid | undefined {
  if (kind === "sack") return { x, z: z - 0.15, yaw: 0, scale: 1, shape: SACK };
  const list = SHAPES[kind];
  return list?.length && place ? { ...place, shape: list[variant % list.length] } : undefined;
}
