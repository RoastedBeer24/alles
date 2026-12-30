// 맵 데이터와 지형 질의. 길이 1은 D&D의 5피트이고 좌표는 x가 동쪽, z가 남쪽(화면 아래), y가 높이다.
// 지형은 칸이 아니라 연속인 높이로 나타낸다: 완만한 바탕 높이에, 곡선을 따라 솟는 절벽을 더한다.

import type { Npc } from "../story/types";
import type { ItemId } from "./items";
import { shapeTop, type Shape } from "./shape";
import { type Box, Field } from "./field";
import type { Kind } from "./types";

export const enum Ground {
  Grass = 0,
  Dirt = 1,
  Mud = 2,
  Rock = 3,
  Water = 4,
  /** 나무 밑의 어두운 풀. */
  Forest = 5,
}

/**
 * 암벽 하나. 곡선 f = 0 을 따라 땅이 한 단 돋아 있고(bench), 그 앞면이 rise만큼 벽으로 끊어져 있다 (f > 0 인 쪽이 높다).
 * 맵 전체의 높이는 바탕(base)이 정하고, 암벽은 그 비탈에 얹힌 둔덕일 뿐이다: 선에서 reach만큼 멀어지면 다시 바탕 높이로 돌아간다.
 * 벽의 양 끝에서는 rise가 0으로 줄어든다. 윗선은 그대로 두고 앞의 땅이 올라와 벽을 묻는 모양이라,
 * 끝에서는 풀 비탈을 걸어 단 위로 오른다.
 */
export interface Cliff {
  /** 암벽선까지의 거리. 높은 쪽이 양수. */
  f: Field;
  /** 선 위쪽 땅이 바탕보다 돋은 높이. */
  bench: Field;
  /** 벽의 높이 (bench 이하). 0 이하면 그 자리에는 벽이 없고 땅이 이어진다. */
  rise: Field;
  /** 돋은 땅이 바탕 높이로 되돌아가는 거리. */
  reach: number;
  /** 이 암벽이 땅을 바꾸는 범위. 이 밖에서는 없는 것으로 친다. 넓은 맵에서 먼 암벽을 재지 않으려고 둔다. */
  box: Box;
}

/** 암벽 c가 (x, z)의 땅에 닿는가. */
export const touches = (c: Cliff, x: number, z: number) => x > c.box.x0 && x < c.box.x1 && z > c.box.z0 && z < c.box.z1;

/** 부딪히는 물건: 모양과, 그것이 놓인 자리. 3D 모델도 같은 값으로 놓는다. */
export interface Place {
  x: number;
  z: number;
  /** 위에서 보아 시계 반대쪽으로 돌린 각 (라디안). */
  yaw: number;
  scale: number;
  /** 밑동의 높이. 없으면 그 자리의 땅에 놓인다. 다리처럼 물 위에 걸친 것만 적는다. */
  y?: number;
}
export interface Solid extends Place {
  shape: Shape;
}

export interface PropInst {
  kind: string;
  variant: number;
  x: number;
  z: number;
  flip?: boolean;
  /** 모델이 놓이는 자리. 납작한 그림은 (x, z)에 선다. */
  place?: Place;
  /** 없으면 지나갈 수 있다. */
  solid?: Solid;
  /** 밀고 들고 부술 수 있다. 시작한 뒤로는 things.ts가 맡는다. */
  loose?: boolean;
  /** 부서지거나 열리면 서는 깃발과, 열린 뒤의 모양 (things.ts). */
  flag?: string;
  ajar?: Shape;
  /** 사람이 여닫는 집의 문. */
  hinge?: true;
  /** 이 깃발이 서 있을 때만(if), 서 있지 않을 때만(not) 있다: 오르내리는 다리, 쏟아진 돌. works.ts가 맞춘다. */
  if?: string;
  not?: string;
}

export interface FxSpot {
  fx: string;
  x: number;
  z: number;
  /** 바닥에서 띄우는 높이. */
  lift?: number;
  /** 빛을 내는 정도. 0이면 조명을 달지 않는다. */
  glow?: number;
}

/** 들어갈 수 있는 집: 바깥벽까지의 네모. 안에 있는 사람의 화면에서는 지붕이 걷힌다. */
export interface House { name: string; /** 밤이면 불을 끄고 자는 집. */ dim?: boolean; x0: number; z0: number; x1: number; z1: number; /** 이 집 살림의 주인과, 따로 임자가 있는 자리. */ own?: Npc; part?: { x: number; z: number; r: number; own: Npc }[] }
/** (x, z)가 몇 번째 집 안인가. 밖이면 -1. */
export const houseAt = (m: GameMap, x: number, z: number): number => m.houses?.findIndex((h) => x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) ?? -1;

/** 밤에 이 사람이 있는 자리. 자리를 적지 않으면 낮의 자리 그대로다. */
export interface NightSpot {
  x?: number;
  z?: number;
  yaw?: number;
  /** 침대나 바닥에 눕거나, 앉아 졸거나, 깨어 있다. */
  how: "bed" | "floor" | "chair" | "up";
  if?: string | string[];
  not?: string | string[];
  /** 깨어 오가는 자리들: x, z, 거기서 머무는 틱. from은 처음 가는 자리의 번호다. */
  path?: [number, number, number][];
  from?: number;
  /** 걸음을 맞추는 짝. */
  mate?: Npc;
}

/** 깐 바닥: 널, 낡은 붉은 융단을 깐 돌, 무늬 타일, 판석. */
export interface Floor { x0: number; z0: number; x1: number; z1: number; floor: "wood" | "red" | "tile" | "stone"; round?: boolean;
  /** 깨져 나간 정도 (0..1). */
  worn?: number;
  /** 사람이 사는 집의 바닥이라 깨진 데가 없다. */
  neat?: boolean }

/** 다른 맵으로 나가는 자리. */
export interface Gate {
  x: number;
  z: number;
  /** 이 안에 들어서면 나갈 수 있다. */
  r: number;
  /** 걸어서 나서는 쪽. 이쪽으로 걸어 문턱을 넘으면 저절로 나선다 (src/sim/sill.ts). 없으면 구덩이나 구멍이라 한가운데로 들어서야 한다. */
  dir?: [number, number];
  /** 눈앞에 문이 있는 것이 아니라 먼 길을 골라 떠나는 자리. 걸어 들어가지 않고 상호작용 키로 고른다. */
  ask?: true;
  /** 가는 맵의 id와, 거기서 서는 자리와 보는 각도. */
  to: string;
  at: { x: number; z: number; yaw: number };
  /** 이 깃발이 서야 보인다. not이 서면 보이지 않는다. */
  if?: string;
  not?: string;
  /** 닫혀 있을 때에도 그리로 가는 길목으로 친다 (임무의 표시). */
  way?: true;
  /** 화면에 띄우는 말. "…로 떠나기" 꼴로 쓴다. */
  label: string;
  /** 있던 자리 그대로 옮긴다: 같은 땅이 바뀐 맵으로 갈 때. label은 어두워질 때의 글이 된다. */
  stay?: boolean;
  /** 같은 맵 안에서 제 손발로 지나는 길: 밧줄과 사다리, 바위턱, 기어드는 틈, 높은 창. 싸우는 중에도 한 사람씩 쓴다 (src/sim/climb.ts). */
  climb?: "rope" | "rock" | "crawl" | "window";
}

/** 지도에 적히는 곳. id는 임무(src/story/quests.ts)가 가리키는 이름이다. */
export interface Spot {
  id: string;
  name: string;
  x: number;
  z: number;
  icon: SpotIcon;
}
export type SpotIcon = "house" | "tent" | "cave" | "grave" | "shrine" | "stone" | "tower" | "water" | "wreck" | "fight" | "den" | "sign" | "wheel" | "cell" | "gold";

/** 한자리에 켜져 있는 불빛. y는 바닥에서 띄운 높이, r은 닿는 거리. still이면 흔들리지 않는다. */
export interface Lamp {
  x: number;
  z: number;
  y: number;
  color: string;
  power: number;
  r: number;
  still?: boolean;
  /** 이 깃발이 서면 꺼진다. */
  not?: string;
}
/** 장치의 자리와 이름. */
export interface MapWorks {
  /** 경보의 북: 치는 무리, 울리면 서는 깃발, 달려오는 무리와 거쳐 오는 길. */
  drum?: { band: string; flag: string; calls: Record<string, [number, number][]> };
  /** 초병: 허락 없이 z보다 안쪽으로 들어서면 무리가 덤빈다. */
  post?: { band: string; z: number };
  /** 둑이 터지면 물살이 흐르는 길(끝에서 떨어진다)과, 휩쓸리는 물가. */
  flood?: { line: [number, number][]; pool: { x: number; z: number; rx: number; rz: number };
    /** 둑이 아니라 이 깃발로 터진다 (수문). */
    flag?: string;
    /** 물가에 서 있으면 말 상대라도 함께 쓸려 가는 무리. 나머지 말 상대는 다치기만 하고, 그때 wet이 선다. */
    band?: string; wet?: string };
  /** 버팀목이 모두 부러지면(need) 조금 뒤에 천장이 내려앉고 flag가 선다. at은 돌이 떨어지는 자리들. */
  sag?: { need: string[]; flag: string; at: [number, number][]; r: number };
  /** 풀려난 말: 깃발이 서면 길을 따라 내달리고, 앞을 막은 사람을 밟고 지나간다. 길 끝에서 사라진다. */
  stampede?: { flag: string; path: [number, number][]; side: string };
  /** 술에 취해 잠드는 무리: 이만큼 가까이서 ticks틱이 지나면 깃발이 서고 잠든다. */
  nap?: { band: string; flag: string; near: number; ticks: number };
  /** 경보가 울리면 사나워지는 묶인 짐승의 무리. */
  kennel?: string;
  /** 가둬 둔 짐승의 무리. `<이름>_out` 깃발이 서면 풀려나 아무에게나 덤빈다. */
  wild?: string;
  /** 깃발이 서 있는 동안 먼저 덤비지 않는 무리. wild로 풀려나면 소용없다. */
  hush?: { band: string; flag: string };
  /** 서로 손님으로 대하기로 한 무리들. 하나를 치면 모두와의 약속이 깨진다. */
  guests?: string[];
  /** 사이가 틀어지면(flag) 서로 싸우는 두 패. calls는 싸우러 나서는 길, over는 끝났을 때 서는 깃발(앞의 패가 이겼는지, 뒤의 패가 이겼는지). */
  feud?: { flag: string; teams: [string[], string[]]; calls: Record<string, [number, number][]>; over: [string, string];
    /** 앞의 패가 일행도 노린다. 뒤의 패에는 아무도 없어도 일행이 있으므로, 앞의 패가 쓰러져야 끝난다. */
    foe?: true;
    /** 뒤의 패에 나서는 사람: [서 있어야 하는 깃발, 드는 무리]. */
    rally?: Partial<Record<Npc, [flag: string, band: string]>>;
    /** 싸움이 나면 안으로 피하는 사람과 그 자리. */
    hide?: Partial<Record<Npc, [number, number]>> };
  /** 지키는 자리: 이 네모 안에서 band의 눈에 띄면 say로 한 번 부르고, 듣지 않으면 덤빈다. met이 있으면 그 깃발이 선 뒤부터 지키고, paid 가운데 하나라도 서면 보내 준다. */
  toll?: { band: string; box: { x0: number; z0: number; x1: number; z1: number }; met?: string; paid: string[]; say: string }[];
  /** 이 편이 물러난다: beat 가운데 하나라도 서면 flag가 서고, flag가 서면 side의 사람은 모두 떠난다. */
  rout?: { flag: string; beat: string[]; side: string;
    /** 함께 서는 깃발: 다른 맵의 제 편도 물러난다. */
    also?: string[];
    /** 이 깃발이 서 있으면 남는 사람. */
    spare?: Partial<Record<Npc, string>> };
  /** 매단 돌무더기: 깃발이 서면 떨어진다. band의 무리는 싸울 때 밑에 온 일행에게 떨어뜨린다. */
  rocks?: { flag: string; band: string; x: number; z: number; r: number };
  /** 투석기에서 날아간 돌이 떨어지는 자리. */
  shots?: { flag: string; x: number; z: number; r: number }[];
  /** 재바람이 부는 잿빛 땅 (ashes.ts): 바람을 피하는 자리, 무리마다 하루에 도는 자리들, 말 상대인데도 걸어 다니는 사람의 자리들. */
  /** 마른 황야 (heath.ts): 오크의 진과 떠나는 길, 도전하는 돌 자리, 와이번과 둥지, 털소가 도는 풀밭, 봉화마다 무리가 달려가는 길. */
  moor?: { camp: { x: number; z: number; r: number; bands: string[]; leave: [number, number][] }; ring: { x: number; z: number; r: number }; wyvern: Npc; nest: [number, number];
    graze: [number, number][]; beacon: Record<string, Record<string, [number, number][]>> };
  /** 파도가 드나드는 폐광 (mine.ts): 물이 차오르는 못, 광차의 길과 갈림목(깃발이 서면 on으로 이어진다), 가스가 고인 자리, 풀무의 바퀴, 별의 불. */
  mine?: { pool: { x: number; z: number; rx: number; rz: number }; rails: Record<string, [number, number][]>; joints: { from: string; flag: string; off: string; on: string }[];
    gas: [x: number, z: number, r: number][]; fan: { x: number; z: number; flag: string }; star: { x: number; z: number } };
  ash?: { lee: { x: number; z: number; r: number }[]; walks: Record<string, [number, number][]>; pace?: Partial<Record<Npc, [number, number][]>> };
}
export interface Cave {
  /** 바위 속으로 들어간 거리. 방과 굴 안은 음수. */
  rock: Field;
  lamps: Lamp[];
  /** 수면과 따로 흐르는 냇물. 끝에서 턱 아래로 떨어진다. */
  stream?: { line: [number, number][]; w: number; fall: { x: number; z: number };
    /** 떨어진 뒤 흐르는 거리. 없으면 수면에 닿을 때까지 흐른다. */
    run?: number;
    /** 수문이 있는 물길. 이 깃발이 서기 전에는 새는 물만 가늘게 흐른다. */
    flag?: string };
  /** 쌓아 지은 벽과 바닥: 0 그대로의 바위, 1 벽돌, 2 판석, 3 드워프의 돌. 사이 값이 없으므로 가까운 격자의 값을 읽는다. */
  built?: Field;
  /** 남쪽으로 내려가는 돌계단의 자리. 비탈에 단을 그린다. */
  steps?: { x0: number; z0: number; x1: number; z1: number }[];
}

export interface GameMap {
  /** 저장과 통신에서 맵을 알아보는 이름 (src/maps/index.ts). */
  id: string;
  name: string;
  /** 저장에서의 자리. 같은 땅의 다른 모습이면 본래 맵의 id다. */
  site?: string;
  /** 적과 사람의 배치를 크게 고치면 올린다. 옛 저장에 남은 적은 버리고 새로 세운다. */
  rev?: number;
  /** 이 맵에 들어서면 남는 깃발. */
  mark?: string;
  /** flag가 서면 gates의 그 번호로 저절로 옮긴다. 여럿이면 먼저 적은 것이 앞선다. */
  shift?: { flag: string; gate: number }[];
  /** 물이 빠져 물레방아가 멎었다. */
  dry?: boolean;
  w: number;
  h: number;
  /** 절벽을 뺀 바탕 높이: 언덕의 굴곡과 물길의 패인 자리. */
  base: Field;
  cliffs: Cliff[];
  /** 걸어 다닐 수 있는 범위. 양수인 곳만 들어갈 수 있다. */
  bounds: Field;
  /** 수면의 높이. 바닥이 이보다 낮은 곳에 물이 찬다. 물이 없는 맵은 null. */
  waterLevel: number | null;
  /** 파도가 치는 맵에서 수면이 가장 높이 오르는 만큼. 수면의 메시와 깊이를 여기까지 넉넉히 만들어 둔다. */
  surge?: number;
  props: PropInst[];
  houses?: House[];
  spawn: { x: number; z: number };
  /** 적이 서 있는 자리. 같은 group끼리 한꺼번에 싸움에 뛰어든다. yaw는 보는 각도. */
  foes?: { kind: Kind; x: number; z: number; yaw: number; group: number;
    /** 레벨. 지역마다 정해져 있다 (rules.ts의 BASE_LEVEL보다 높으면 그만큼 세다). */
    lv?: number;
    /** 쓰러뜨리면 나오는 장비. */
    carry?: ItemId[];
    /** 숨어서 기다린다. 찾아내거나 덤벼들 때까지 보이지 않는다. */
    hide?: boolean;
    /** 무리의 이름. 깃발 `pact_이름`이 서 있으면 먼저 덤비지 않는다. */
    band?: string;
    /** 건드리기 전에는 덤비지 않는 무리. */
    tame?: boolean;
    /** 이야기가 여기에 이르면 나타나는 무리. band가 있어야 하고, 한 번만 온다. */
    when?: { flag: string; not?: string } }[];
  /** 말을 걸 수 있는 인물. sits면 앉아 있고, hurt면 다쳐 있다. */
  folk?: { who: Npc; x: number; z: number; yaw: number; sits?: boolean; hurt?: boolean;
    /** 이 깃발이 서야 나타난다. not이 서 있으면 나타나지 않는다. */
    if?: string;
    not?: string;
    /** 다른 곳에서 풀려나 돌아온 사람이다. 떠났다는 깃발은 `<이름>_away`로 따로 센다. */
    back?: true }[];
  gates?: Gate[];
  /** 내레이션이 나오는 자리. 글은 src/story/tells.ts에 id로 적는다. */
  tells?: { id: string; x: number; z: number; r: number }[];
  /** 지도에 이름이 적히는 곳. 가 본 뒤에 보인다. 임무의 표시도 이 자리를 가리킨다. */
  places?: Spot[];
  /** 야영지면 불과, 동료들이 앉는 자리, 잠자리. yaw는 누웠을 때 머리가 향하는 쪽. */
  camp?: { fire: { x: number; z: number }; seats: { x: number; z: number }[]; beds: { x: number; z: number; yaw: number }[] };
  /** 하늘. 없으면 해 질 녘이다. */
  sky?: "night" | "cave" | "eve" | "late" | "wood" | "moor";
  /** 밤의 모습: 사람마다의 자리(맞는 첫 번째를 쓴다), 빗장을 지르는 집의 번호, 밤에도 깨어 있는 무리. */
  night?: { folk: Partial<Record<Npc, NightSpot[]>>; shut: number[]; wake?: string[] };
  /** 밖에 켜 둔 불빛. 굴속이면 cave.lamps에 적는다. */
  lamps?: Lamp[];
  /** 굴속이다. 하늘이 없고, 바위(rock이 양수인 곳)는 천장까지 막혀 있다. */
  cave?: Cave;
  /** 맵에 딸린 장치 (works.ts). */
  works?: MapWorks;
  /** 떠나는 인물이 향하는 곳. */
  exit?: { x: number; z: number };
  /** 항상 켜져 있는 이펙트. */
  ambient: FxSpot[];
  /** 흐르는 물: 들어오는 곳과 나가는 곳, 목에서 1초에 가는 칸. 어디로 어떻게 흐르는지는 flow.ts가 푼다. */
  currents?: { from: [number, number]; to: [number, number]; pace: number }[];
  /** 바닥 그림을 정하는 값들. */
  paint: {
    /** 길과 다져진 땅: 양수면 흙, 0 근처가 가장자리. */
    path: Field;
    /** 큰길 중심선까지의 거리. 바퀴 자국을 그릴 때 쓴다. */
    road: Field;
    /** 숲의 짙기 (0..1). */
    forest: Field;
    /** 바위가 드러난 정도 (0..1). */
    rock: Field;
    /** 재가 덮은 정도 (0..1). */
    ash?: Field;
    /** 암벽에 늘어진 풀도 재를 뒤집어썼다. */
    dusty?: boolean | "straw";
    /** 황야의 바닥 (0..1): 마른 풀, 히스, 발이 빠지는 늪, 타 버린 땅. 풀불은 dry를 태우고, 늪은 mire에서 몸을 삼킨다 (moor.ts). */
    moor?: { dry: Field; heath: Field; mire: Field; char?: Field };
    /** 그을린 자리. */
    scorch: { x: number; z: number; r: number }[];
    /** 바닥을 깐 방. round면 네모에 꼭 드는 원이다. */
    floors?: Floor[];
  };
  /** 카메라가 따라갈 수 있는 범위. */
  view: { x0: number; x1: number; z0: number; z1: number };
}

/** 암벽선에서 d만큼 떨어진 곳에 꺾임이 남아 있는 정도 (1 → 0). */
const fade = (d: number, reach: number) => {
  const t = d / reach;
  return t >= 1 ? 0 : 1 - t * t * (3 - 2 * t);
};

/**
 * 임의 지점의 땅 높이.
 * side를 주면 암벽마다 어느 쪽 땅으로 볼지 정한다 (1: 높은 쪽, -1: 낮은 쪽, 0: 그 자리의 실제 쪽).
 * 암벽선 바로 위에서 윗단과 아랫단의 높이를 따로 구할 때 쓴다.
 */
export function heightAt(m: GameMap, x: number, z: number, side?: ArrayLike<number>): number {
  let y = m.base.at(x, z);
  for (let k = 0; k < m.cliffs.length; k++) {
    const c = m.cliffs[k];
    if (!touches(c, x, z)) continue;
    const f = c.f.at(x, z), d = Math.abs(f);
    if (d >= c.reach) continue;
    const s = side ? side[k] : 0, up = s > 0 || (s === 0 && f > 0), rise = c.rise.at(x, z);
    y += fade(d, c.reach) * (c.bench.at(x, z) - (up || rise <= 0 ? 0 : rise));
  }
  return y;
}

/** 그 자리에서 암벽이 이루는 벽의 높이. */
export function wallHeight(c: Cliff, x: number, z: number): number {
  if (!touches(c, x, z)) return 0;
  const rise = c.rise.at(x, z);
  return rise > 0 ? rise : 0;
}

/** 물건의 바닥에서 잰, (x, z)에서의 윗면 높이. 물건이 없는 자리면 아주 낮다. */
export function solidTop(s: Solid, x: number, z: number): number {
  const dx = (x - s.x) / s.scale, dz = (z - s.z) / s.scale, c = Math.cos(s.yaw), n = Math.sin(s.yaw);
  return shapeTop(s.shape, dx * c - dz * n, dx * n + dz * c) * s.scale;
}

/** 물의 깊이. 물 밖이면 음수. */
export function waterDepth(m: GameMap, x: number, z: number, swell = 0): number {
  return m.waterLevel === null ? -1 : m.waterLevel + swell - m.base.at(x, z);
}

export const inBounds = (m: GameMap, x: number, z: number) => x >= 0 && z >= 0 && x <= m.w && z <= m.h && m.bounds.at(x, z) > 0;

/** 굴의 바위 속인가. 천장까지 막혀 있어 눈길도 화살도 지나지 못한다. */
export const inRock = (m: GameMap, x: number, z: number) => !!m.cave && m.cave.rock.at(x, z) > 0.15;

/** 그 자리의 바닥 종류. */
export function groundAt(m: GameMap, x: number, z: number): Ground {
  const d = waterDepth(m, x, z);
  if (d > 0.03) return Ground.Water;
  if (d > -0.1) return Ground.Mud;
  if (m.paint.path.at(x, z) > 0.1) return Ground.Dirt;
  if (m.paint.rock.at(x, z) > 0.6) return Ground.Rock;
  return m.paint.forest.at(x, z) > 0.4 ? Ground.Forest : Ground.Grass;
}
