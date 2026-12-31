// 시뮬레이션이 주고받는 데이터. 나중에 네트워크로 그대로 보낼 수 있게 평범한 객체만 쓴다.

import type { FoodId, Pantry } from "./food";
import type { Boon, PathId } from "./growth";
import type { BuffId, ClassId, DmgType, ShotLook, SkillId, ZoneLook } from "./classes";
import type { Suit } from "./guise";
import type { Hero } from "./hero";
import type { Gear, ItemId } from "./items";
import type { Good, ShopId } from "./trade";
import type { Order } from "./party";
import type { BookState } from "./tale";
import type { BondState } from "./bonds";
import type { Quality } from "./rules";
import type { SkillName } from "./hero";
import type { Mood, Npc } from "../story/types";

export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;

/** 아래(카메라 쪽), 위, 오른쪽, 왼쪽. */
export type Facing = 0 | 1 | 2 | 3;

/** 캐릭터의 종류. 능력치(rules.ts)와 모델이 이것을 따른다. */
export type Kind = "player" | "goblin" | "archer" | "wolf" | "boss" | "king" | "shaman" | "owlbear" | "skeleton" | "nothic" | "horse" | "ashen" | "blight" | "drake" | "stag" | "orc" | "hurler" | "chief" | "ogre" | "wyvern" | "rothe" | "sheep" | "delver" | "raider" | "rust";

/** 캐릭터마다 따로 갖는 상태. */
export type Mode = "adventure" | "combat";

/** 플레이어가 매 틱 보내는 조작. 점프와 구르기는 누르는 순간의 행동(Action)으로 따로 보낸다.
 *  mx, mz는 -1..1이고 z는 화면 아래쪽이 양수다. */
export interface InputCmd {
  mx: number;
  mz: number;
  run: boolean;
  /** 마우스가 가리키는 자리. */
  ax?: number;
  az?: number;
  /** 공격 단추를 누르고 있는가. */
  attack?: boolean;
}

/** 한 번 일어나는 행동. */
export type Action = { kind: "cast"; fx: string; x: number; z: number } | { kind: "jump" } | { kind: "roll" }
  /** 무기를 뽑거나 넣는다. */
  | { kind: "draw" }
  | { kind: "potion" }
  /** 행동 연쇄 (2레벨부터). */
  | { kind: "surge" }
  /** 가까운 시신을 뒤진다. 모험 상태에서만 된다. */
  | { kind: "loot" }
  /** 숨거나 일어선다. 싸우는 중에는 안 된다. */
  | { kind: "sneak" }
  /** 받아치기: 바로 다음 순간 들어오는 공격을 막아 낸다. */
  | { kind: "parry" }
  /** 짧은 휴식을 시작한다. 움직이면 그만둔다. */
  | { kind: "rest" }
  /** 야영지로 떠난다. 야영지에서는 왔던 자리로 돌아간다. */
  | { kind: "camp" }
  /** 지도에서 고른 곳으로 지나온 길을 따라간다. 맵의 자리는 id, 이웃한 지역은 "@지역" (trail.ts). */
  | { kind: "trek"; to: string }
  /** 저녁상: 한 가지를 n개 올리거나, 알아서 채우거나, 비운다. */
  | { kind: "meal"; food: FoodId; n: number }
  | { kind: "table"; auto: boolean }
  /** 상을 덜 차렸어도 잠자리에 든다. */
  | { kind: "lie" }
  /** 야영지에서 자지 않고 밤길에 나선다. */
  | { kind: "night" }
  /** 곁의 것과 어울린다: 들고 있으면 내려놓고, 뒤질 것이 있으면 뒤지고, 통이나 상자가 있으면 든다. */
  | { kind: "interact" }
  /** 가리킨 쪽의 상대나 물건을 민다. */
  | { kind: "shove" }
  /** 통이나 상자를 든다. */
  | { kind: "grab" }
  /** 돌멩이를 주워 든다. 이미 들고 있으면 버린다. */
  | { kind: "pebble" }
  /** 잠긴 것을 힘으로 부순다, 주머니를 턴다. */
  | { kind: "pry" }
  | { kind: "pocket" }
  /** 살려 두기를 켜고 끈다. 싸우다 무기를 내리고 말을 건다. */
  | { kind: "mercy" }
  /** 저항하지 못하는 적의 숨을 끊는다. */
  | { kind: "finish" }
  | { kind: "parley" }
  /** 남의 옷을 걸치거나(suit) 벗는다(null). who는 옷을 갈아입을 사람. */
  | { kind: "guise"; suit: Suit | null; who?: number }
  /** 싸움 밖의 재주. */
  | { kind: "knack" }
  /** 던지려고 물약이나 손에 든 무기를 꺼낸다. 이미 들고 있으면 넣는다. */
  | { kind: "vial" }
  | { kind: "hurl" }
  /** 가리킨 자리로 뛴다. */
  | { kind: "leap" }
  /** 화염병을 꺼내 든다. 이미 들고 있으면 넣는다. */
  | { kind: "flask" }
  /** 기술 칸 (0부터)과 보조 기술. */
  | { kind: "skill"; n: number }
  | { kind: "bonus" }
  /** 가방에 든 장비로 바꾼다. 모험 상태에서만 된다. */
  /** who는 갈아입을 동료의 id. 없으면 자신이다. */
  | { kind: "equip"; item: ItemId; who?: number }
  /** 성장에서 고른 길과 단련 전부. who는 동료의 id. */
  | { kind: "grow"; path: PathId | null; boons: Boon[]; who?: number }
  /** 대화: n이 음수면 다음으로, 아니면 그 번호를 고른다. */
  /** 가게에서 하나를 사거나, 가방의 장비를 판다. */
  | { kind: "buy"; shop: ShopId; item: Good }
  | { kind: "sell"; shop: ShopId; item: ItemId }
  /** at은 무엇을 보고 한 대답인가 (TalkState.at). 그사이 이야기가 나아갔으면 버린다. */
  | { kind: "say"; n: number; at?: string }
  | { kind: "leave" }
  /** 새 이야기의 첫 장면을 연다. */
  | { kind: "wake" }
  /** 동료에게 내리는 지시. focus는 가리킨 적을 노린다. */
  | { kind: "command"; order: Order }
  | { kind: "thrift"; on: boolean }
  /** 아군 오폭을 켜고 끈다. */
  | { kind: "friendly"; on: boolean }
  /** 로맨스의 밤 장면을 넘긴다. */
  | { kind: "tame"; on: boolean }
  /** 조종하는 캐릭터를 동료 to로 바꾼다. 없으면 다음 사람. */
  | { kind: "control"; to?: number; back?: boolean }
  /** 습격 현장을 처음으로 되돌린다. 싸우는 중에는 쓰러졌을 때만 된다. */
  | { kind: "reset" };

export interface EntityState {
  id: number;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  facing: Facing;
  /** 몸이 보는 각도. 앞은 (-sin, -cos)이다. */
  yaw: number;
  /** 초당 이동한 칸 수. 0이면 서 있다. */
  speed: number;
  mode: Mode;
  /** 지금 하고 있는 동작. jump는 발이 땅에서 떨어져 있는 동안(뛰었든 떨어지든)이다. */
  act: "none" | "jump" | "roll" | "attack" | "hurt" | "down" | "prone" | "parry" | "rest" | "sleep" | "kneel" | "cast" | "shove" | "throw" | "aid" | "work" | "soar" | "climb";
  /** 동작의 진행 0..1. jump는 오르는 중 0, 내려오는 중 1. */
  actT: number;
  /** 몇 번째 연속 공격인가. */
  blow: number;
  /** 구르는 동안 공격을 피하는 순간. */
  safe: boolean;
  /** 물건 위에 올라서 있을 때, 그 물건의 그림보다 앞에 그려지려면 카메라 쪽으로 당겨야 하는 거리. */
  front: number;
  hp: number;
  maxHp: number;
  /** 타격의 충격으로 잠깐 굳어 있다. 때린 쪽과 맞은 쪽이 함께 멈춘다. */
  still: boolean;
  /** 적: 낌새를 챈 정도 (0..1). 1이면 들켰다. */
  wary: number;
  /** 적: 이 적이 보이는 플레이어들의 id. 여기 없는 플레이어의 화면에는 그리지 않는다. */
  seenBy: number[];
  /** 적: 기습당하거나 머뭇거리느라 움직이지 못한다. */
  stunned: boolean;
  /** 스태미나 (0..100). winded면 바닥나서 숨을 고르는 중이다. */
  stamina: number;
  winded: boolean;
  /** 다시 쓸 수 있을 때까지 남은 시간 (초). */
  rollWait: number;
  bonusWait: number;
  potions: number;
  xp: number;
  level: number;
  gold: number;
  /** 플레이어만 갖는다. */
  gear: Gear | null;
  bag: ItemId[];
  /** 행동 연쇄가 이어지는 남은 시간 (초)과, 이번 전투에서 아직 쓸 수 있는가. */
  surge: number;
  surgeReady: boolean;
  /** 몸을 낮추고 숨어 다닌다. */
  sneak: boolean;
  /** 근접 공격으로 죽이지 않고 때려눕힌다 (일행만). */
  soft: boolean;
  /** 걸친 남의 옷. */
  guise: Suit | null;
  /** 싸움 밖의 재주를 다시 쓸 수 있을 때까지 남은 시간 (초, 일행만). */
  knack: number;
  /** 죽지 않은 적의 처지: 기절, 무릎 꿇음, 묶임. */
  lot: "" | "out" | "yield" | "tied";
  /** 어두운 데에 있다 (일행만). */
  dim: boolean;
  /** 반응을 다시 쓸 수 있을 때까지 남은 시간 (초). */
  reactWait: number;
  /** 짧은 휴식의 진행 (0이면 쉬지 않는다)과 남은 횟수. */
  resting: number;
  rests: number;
  /** 적: 숨은 플레이어를 살필 때 보는 거리에 곱하는 값. */
  sightK: number;
  /** 적: 뛰어올라 내려찍으려는 자리. */
  aim: { x: number; z: number } | null;
  /** 적: 호령을 듣고 서두르는 중이다. */
  rush: boolean;
  /** 쓰러진 적: 뒤질 것이 남아 있다. */
  loot: boolean;
  /** 쓰러진 뒤의 죽음 내성: [성공, 실패]. 실패 셋이면 죽는다. */
  saves: [number, number];
  /** 다음 죽음 내성까지 남은 시간 (초). */
  saveWait: number;
  /** 플레이어: 만든 캐릭터. */
  hero: Hero | null;
  /** 쓰고 있는 기술과 그것을 겨눈 자리. */
  art: SkillId | null;
  /** 머리 위로 들고 있는 것. */
  hold: ThingKind | null;
  /** 지금 든 것을 던질 수 있는 거리. */
  toss: number;
  /** 누군가의 머리 위에 들려 있거나 던져져 날아가는 중이다. */
  lifted: boolean;
  /** 등장인물이면 누구인가. npc면 아직 일행이 아니고, bot이면 스스로 움직이는 동료다. */
  who: Npc | null;
  npc: boolean;
  bot: boolean;
  /** 우리와 싸우는 쪽이다. 인물도 돌아서면 여기에 든다. */
  foe: boolean;
  /** 스스로 무기를 뽑아 들었다. 이때 공격하면 아무에게나 닿는다. */
  bare: boolean;
  /** 조종하는 캐릭터: 상호작용 키가 지금 하는 일. */
  near: Prompt | null;
  talk: TalkState | null;
  buffs: { id: BuffId; left: number }[];
  /** 주문 슬롯과 기: [남은 것, 모두]. */
  slots: [number, number];
  ki: [number, number];
  /** 기술마다 [다시 쓸 때까지의 초, 남은 횟수 (-1이면 세지 않는다)]. 마지막이 보조 기술이다. */
  arts: { id: SkillId; wait: number; left: number }[];
  flasks: number;
  food: Pantry;
}

/** 상호작용 키로 할 수 있는 일과 그 자리. */
export interface Prompt {
  does: "talk" | "aid" | "loot" | "pick" | "grab" | "hoist" | "gate" | "bed" | "look" | "meal" | "ride" | "fire" | "search" | "door" | "bind";
  /** 상대의 id. 물건이면 물건의 id. */
  to: number;
  x: number;
  y: number;
  z: number;
  /** 너무 무거우면 필요한 근력. */
  need?: number;
  /** 남의 것이다. 2면 보는 눈이 있다. */
  own?: 1 | 2;
  /** 나가는 곳이면 어디로 가는가. */
  label?: string;
  /** 제 손발로 오르내리는 길이다. */
  climb?: true;
  /** 키를 누르지 않고 걸어 들어가는 곳이다. */
  walk?: true;
}
/** 화면에 보내는 대화. */
export interface TalkState {
  /** 말하는 상대. 없으면 혼자만의 장면이다. */
  who: Npc | null;
  to: number;
  beat: string;
  /** 지금 보이는 자리의 이름표. 대답에 붙여 보낸다. */
  at: string;
  line: { by: Npc | "n"; name: string; text: string; mood: Mood } | null;
  /** 이 마디의 마지막 줄이다. */
  last: boolean;
  opts: TalkOpt[];
  /** 굴린 판정. since는 굴린 틱, dc가 0이면 난이도를 모른다. luck이면 한 번 더 굴릴 수 있다. react는 지켜본 동료의 반응. */
  roll: { skill: SkillName; dice: number[]; die: number; bonus: number; dc: number; ok: boolean; since: number; luck: boolean; react: { by: Npc; text: string; mood: Mood } | null } | null;
}
export interface TalkOpt {
  text: string;
  tag: string;
  skill: SkillName | null;
  /** 0이면 말하는 사람이 난이도를 가늠하지 못한다. */
  dc: number;
  /** 상대와의 사이가 난이도에 보탠 만큼 (dc에 이미 들어 있다). 가늠하지 못하면 0. */
  sway: number;
  bonus: number;
  adv: boolean;
  /** 이미 물어본 것. */
  old: boolean;
  /** 고르면 대화가 끝난다. */
  ends: boolean;
  /** 고르면 싸움이 난다 (fail이면 판정에 실패했을 때). 말하는 사람이 눈치챌 때만 적힌다. */
  fight: "" | "sure" | "fail";
}
/** 지난 대화의 한 줄. 글은 담지 않고 대본의 자리만 적는다 (src/sim/log.ts). */
export interface LogRow {
  id: number;
  say: string;
  /** 이야기한 사람의 이름. */
  by: string;
  /** 이야기한 사람의 자리 (판을 연 사람은 빈 글). 혼자만 겪은 장면을 가르는 데 쓴다. 옛 저장에는 없다. */
  seat?: string;
}
export interface PartyState {
  order: Order;
  mark: number;
  thrift: boolean;
  /** 야영지에 있으면 그 밤의 모습. */
  night: NightState | null;
  /** 이 맵의 소품을 바꾸어 놓은 깃발들 (PropInst의 if와 not). */
  set: string[];
  /** 꺼 놓은 불의 번호 (traces.ts). */
  out: number[];
  /** 붙잡은 적에게 들어 지도에 적어 둔 자리 (mercy.ts): [x×10, z×10, 0 적 | 1 숨긴 것]. */
  told: number[][];
  /** 챙겨 둔 남의 옷 (guise.ts): [무엇, 피가 묻었는가, 걸친 사람의 id]. */
  rack: number[][];
  /** 재바람의 세기 (0..1). 스물로 나눈 단계로 보낸다. */
  gale: number;
  /** 파도가 치는 곳에서 지금의 수면이 평소보다 높은 만큼. */
  tide: number;
  /** 지금 이 땅이 밤이다 (src/sim/night.ts). */
  dark: boolean;
}
/** 야영지의 하늘과 잠자리. */
export interface NightState {
  /** 날이 밝았다. */
  dawn: boolean;
  /** 화면을 어둡게 덮고 text를 보인다. */
  dark: boolean;
  text: string;
  /** [누운 사람, 누워야 할 사람]. */
  abed: [number, number];
  /** 저녁상에 올린 것. */
  table: Pantry;
  /** 아직 저녁이라 상을 차릴 수 있다. */
  eve: boolean;
  /** 자지 않고 밤길에 나설 수 있다. */
  out: boolean;
}

export type ThingKind = "crate" | "barrel" | "barrelDown" | "oil" | "water" | "flask" | "pebble" | "vial" | "arm" | "body" | "rock" | "log" | "drum" | "dam" | "cell" | "door" | "shoring" | "minecart";
/** 밀고 들고 던지고 부술 수 있는 물건. */
export interface ThingState {
  id: number;
  kind: ThingKind;
  variant: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** 날아가며 도는 각도. */
  spin: number;
  /** 들고 있는 사람의 id. 없으면 0. */
  by: number;
  /** 곧 터진다. */
  lit: boolean;
  /** 불에 탄 정도 (0..1). */
  char: number;
  /** 맵에 박혀 있던 것이면 몇 번째 소품이었나. 아니면 -1. */
  from: number;
}
export type PatchKind = "oil" | "fire" | "water" | "ice" | "shock" | "poison" | "ember" | ZoneLook;
/** 바닥에 깔린 것. */
export interface PatchState {
  id: number;
  kind: PatchKind;
  x: number;
  y: number;
  z: number;
  r: number;
  /** 남은 시간 (초). -1이면 저절로 사라지지 않는다. */
  left: number;
}
/** 부서진 물건이나 바닥에 남은 전리품. */
export interface DropState {
  id: number;
  x: number;
  y: number;
  z: number;
  /** 던져서 떨어진 무기의 모양 (ARMS의 차례 + 1). 주머니면 0. */
  arm: number;
}

/** 날아가거나 꽂혀 있는 화살. */
export interface ShotState {
  id: number;
  x: number;
  y: number;
  z: number;
  dx: number;
  dy: number;
  dz: number;
  stuck: boolean;
  look: ShotLook;
}

export type SimEvent =
  | { kind: "cast"; tick: number; by: number; fx: string; x: number; y: number; z: number }
  | { kind: "jump" | "roll"; tick: number; by: number; x: number; y: number; z: number }
  /** drop은 떨어진 높이. hard면 다칠 만큼 높았다. wet이면 물에 떨어졌다. */
  | { kind: "land"; tick: number; by: number; x: number; y: number; z: number; drop: number; hard: boolean; wet: boolean }
  /** 휘두르거나 겨누기 시작했다. */
  | { kind: "windup"; tick: number; by: number; blow: number }
  /** 무기가 지나가는 순간. */
  | { kind: "swing"; tick: number; by: number; blow: number; x: number; y: number; z: number; yaw: number }
  /** die는 d20의 눈. x, y, z는 맞은 자리, dx, dz는 맞은 방향. adv면 두 번 굴려 높은 눈을 썼다. */
  | { kind: "hit"; tick: number; by: number; to: number; blow: number; arrow: boolean; adv: boolean; dx: number; dz: number; die: number; bonus: number; ac: number; quality: Quality; dmg: number; type: DmgType; kill: boolean; /** 죽이지 않고 때려눕혔다. */ soft?: true; x: number; y: number; z: number }
  | { kind: "dodge" | "fallDamage" | "heal"; tick: number; by: number; dmg: number; x: number; y: number; z: number }
  /** 전투가 시작됐다. surprise면 이쪽이 먼저 덮쳤다. */
  | { kind: "initiative"; tick: number; by: number; you: number; foe: number; surprise: boolean; first: boolean; ambush: boolean }
  | { kind: "end"; tick: number; by: number; won: boolean; xp: number }
  /** 죽음 내성을 굴리기 시작했다. 눈은 정해졌지만 결과는 SAVE_ROLL_TICKS 뒤에 적용된다. */
  | { kind: "save"; tick: number; by: number; die: number; ok: boolean; result: "" | "up" | "dead" }
  /** 화살을 놓았다. 화살이 땅이나 물건에 꽂혔다. */
  | { kind: "loose" | "thunk"; tick: number; by: number; x: number; y: number; z: number }
  /** 스태미나가 모자라 구르지 못했거나, 바닥났다. */
  | { kind: "tired"; tick: number; by: number }
  /** 물려서 넘어졌다. die는 근력 내성의 눈. */
  | { kind: "trip"; tick: number; by: number; die: number; bonus: number; dc: number; x: number; y: number; z: number }
  /** 늑대가 울부짖으며 싸움을 건다. */
  | { kind: "howl"; tick: number; by: number; x: number; y: number; z: number }
  /** 우두머리가 호령해 졸개들이 달려든다. */
  | { kind: "order"; tick: number; by: number; x: number; y: number; z: number }
  /** 우두머리가 졸개를 끌어다 방패로 썼다. */
  | { kind: "shield"; tick: number; by: number; to: number; x: number; y: number; z: number }
  /** 우두머리가 쓰러져 졸개들이 얼어붙었다. by는 싸우던 플레이어. */
  | { kind: "rout"; tick: number; by: number }
  /** 은신 판정. dc는 그 무리에서 가장 밝은 눈치. */
  /** 손재주와 힘으로 하는 짓의 굴림. caught는 들켰다는 알림이다. */
  | { kind: "filch"; tick: number; by: number; how: "pick" | "pry" | "pocket" | "caught"; die: number; bonus: number; dc: number; ok: boolean; x: number; y: number; z: number }
  /** 남의 옷에 관한 일. pass와 fail은 얼굴을 들여다본 사람과의 굴림이다. */
  | { kind: "garb"; tick: number; by: number; how: "take" | "wear" | "off" | "wash" | "mask" | "fade" | "pass" | "fail"; suit: Suit; die: number; bonus: number; dc: number; x: number; y: number; z: number }
  /** 싸움 밖의 재주를 썼다. die가 0이면 굴리지 않았다. (x, z)는 미친 자리. */
  | { kind: "knack"; tick: number; by: number; what: ClassId; die: number; bonus: number; dc: number; ok: boolean; x: number; y: number; z: number }
  /** 재주로 알아낸 것: 자리마다 짧은 글. by에게만 보인다. */
  | { kind: "read"; tick: number; by: number; marks: { x: number; y: number; z: number; text: string; bad?: true }[] }
  | { kind: "hinge"; tick: number; by: number; open: boolean; x: number; y: number; z: number }
  | { kind: "key"; tick: number; by: number; who: Npc; x: number; y: number; z: number }
  | { kind: "stealth"; tick: number; by: number; die: number; bonus: number; dc: number; ok: boolean; x: number; y: number; z: number }
  /** 적이 쓰러진 제 편을 보았다. */
  | { kind: "found"; tick: number; by: number; live?: true; x: number; y: number; z: number }
  /** 적이 무기를 버리고 무릎을 꿇었다. */
  | { kind: "yield"; tick: number; by: number; x: number; y: number; z: number }
  /** 숨어 있던 적이 드러났다. die가 0이면 굴리지 않고 드러났다. */
  | { kind: "spot"; tick: number; by: number; die: number; bonus: number; dc: number; x: number; y: number; z: number }
  /** 받아쳤다. to는 때린 적. heavy면 다 막지 못하고 절반만 받았다. */
  | { kind: "parry"; tick: number; by: number; to: number; arrow: boolean; heavy: boolean; x: number; y: number; z: number }
  /** 받아치려고 무기를 세웠다. */
  | { kind: "brace"; tick: number; by: number; x: number; y: number; z: number }
  /** 다른 맵으로 떠난다. gate는 맵에 적힌 나가는 자리의 순서이고, 음수면 야영지로 가거나 야영지에서 돌아간다. 월드를 새로 세우는 일은 밖에서 한다. */
  | { kind: "travel"; tick: number; by: number; gate: number }
  /** 떠나려 했지만 일행이 모이지 않았거나 싸우는 중이다. */
  | { kind: "gather"; tick: number; by: number; why: "far" | "fight" | "down" | "near" | "talk" | "road" }
  /** 지도에서 고른 곳으로 옮겼다. cut이면 길목이 조용하지 않아 그 앞에서 멈췄다. */
  | { kind: "trek"; tick: number; by: number; name: string; cut: boolean }
  /** 해설자의 한 줄. by에게만 보인다. tag는 나만의 앎이나 판정의 이름이고, found면 조용한 판정에 성공한 것이다. */
  | { kind: "tell"; tick: number; by: number; text: string; tag: string; found: boolean }
  /** 동료가 by의 일을 어떻게 여기는가. stage가 0 이상이면 사이의 단계가 그리로 바뀌었다. */
  | { kind: "mind"; tick: number; by: number; who: Npc; good: boolean; stage: number }
  /** 임무 기록에 새 줄이 적혔다. 모두에게 알린다. */
  | { kind: "quest"; tick: number; quest: string; state: "new" | "add" | "done" | "fail" }
  /** 긴 휴식을 마쳤다. 보급품이 모자랐으면 full이 false다. */
  | { kind: "slept"; tick: number; full: boolean; /** 배를 채운 정도 (0..1). */ part: number; food: Pantry }
  /** 저녁상을 차릴 때가 되었다 (화면이 창을 연다). */
  | { kind: "supper"; tick: number; by: number }
  /** 가게가 열렸거나, 사고판 뒤에 남은 것이 바뀌었다. */
  | { kind: "shop"; tick: number; by: number; shop: ShopId; wares: [Good, number][]; /** 이 가게가 받지 않는 장물과, 받아 주는 장물의 값. */ hot?: [ItemId, number][] }
  /** 하나를 샀다(gold가 음수) 또는 팔았다. */
  | { kind: "trade"; tick: number; by: number; item: Good; gold: number }
  | { kind: "rested"; tick: number; by: number; dice: number[]; mod: number; dmg: number; x: number; y: number; z: number }
  /** 휴식을 시작했거나, 할 수 없거나, 그만두었다. */
  | { kind: "rest"; tick: number; by: number; why: "start" | "fight" | "full" | "none" | "near" | "stop" }
  | { kind: "level"; tick: number; by: number; level: number; x: number; y: number; z: number }
  | { kind: "surge"; tick: number; by: number; x: number; y: number; z: number }
  /** 시신을 뒤져 얻은 것. items는 새로 얻은 장비, spare는 이미 있어서 금화로 친 장비다. */
  | { kind: "loot"; tick: number; by: number; gold: number; potions: number; flasks: number; food?: Pantry; items: ItemId[]; spare: ItemId[]; x: number; y: number; z: number }
  | { kind: "equip"; tick: number; by: number; item: ItemId }
  /** 굴리지 않고 맞는 피해나 내성 굴림이 있는 피해. die가 0이면 굴리지 않았다. by가 0이면 임자가 없다. */
  | { kind: "harm"; tick: number; by: number; to: number; dmg: number; type: DmgType; die: number; bonus: number; dc: number; saved: boolean; kill: boolean; dx: number; dz: number; x: number; y: number; z: number }
  /** 기술의 효과가 나는 순간. (x, z)는 시전한 사람, (ax, az)는 겨눈 자리. */
  | { kind: "art"; tick: number; by: number; id: SkillId; x: number; y: number; z: number; ax: number; ay: number; az: number; yaw: number }
  /** 기술을 쓸 수 없다. */
  /** 주문이 맞은 자리에서 둘레로 터졌다. */
  | { kind: "burst"; tick: number; by: number; look: ShotLook; r: number; x: number; y: number; z: number }
  | { kind: "refuse"; tick: number; by: number; why: "slot" | "ki" | "uses" | "wait" | "target" | "flask" | "class" | "heavy" | "busy" | "gold" | "gone" | "apart" | "stuck" | "rope" | "jammed" | "eyes" | "empty" | "hot" | "deaf" | "soft" }
  /** 폐광의 파도: 물이 빠지고, 두 번 울리고, 쓸려 나간다. near면 못가에 있다. */
  | { kind: "tide"; tick: number; by: number; phase: "draw" | "boom" | "ebb"; near: boolean; x: number; y: number; z: number }
  /** 광차가 구른다. */
  | { kind: "trundle"; tick: number; by: number; x: number; y: number; z: number; v: number }
  | { kind: "buff"; tick: number; by: number; to: number; id: BuffId; x: number; y: number; z: number }
  /** 집중이 깨졌다. */
  | { kind: "broke"; tick: number; by: number; die: number; bonus: number }
  /** 밀기. to가 0이면 물건을 밀었거나 헛밀었다. */
  | { kind: "shove"; tick: number; by: number; to: number; die: number; bonus: number; dc: number; ok: boolean; x: number; y: number; z: number }
  | { kind: "grab" | "toss" | "putDown"; tick: number; by: number; what: ThingKind; x: number; y: number; z: number }
  | { kind: "knock"; tick: number; by: number; what: ThingKind; x: number; y: number; z: number; dx: number; dz: number }
  /** 북이 울린다. 둑이 터졌다. */
  /** 큰 돌이 떨어졌다. */
  | { kind: "boulder"; tick: number; by: number; x: number; y: number; z: number; r: number }
  | { kind: "drum" | "flood"; tick: number; by: number; x: number; y: number; z: number }
  /** 재바람: 새소리가 그쳤다(on이 false), 불어온다. */
  | { kind: "gale"; tick: number; by: number; on: boolean; x: number; y: number; z: number }
  /** 독의 숨결을 부채꼴로 뿜었다. */
  | { kind: "breath"; tick: number; by: number; x: number; y: number; z: number; yaw: number; r: number; arc: number }
  /** 물건이 물에 빠졌다. */
  | { kind: "splash"; tick: number; by: number; x: number; y: number; z: number }
  /** 밀려나던 몸이 무엇에 세게 부딪혔다. */
  | { kind: "smack"; tick: number; by: number; x: number; y: number; z: number }
  | { kind: "shatter"; tick: number; by: number; what: ThingKind; x: number; y: number; z: number }
  | { kind: "explode"; tick: number; by: number; x: number; y: number; z: number; r: number }
  /** 바닥 효과가 서로 반응했다. */
  | { kind: "react"; tick: number; by: number; what: "ignite" | "douse" | "freeze" | "melt" | "electrify" | "spill" | "blast"; x: number; y: number; z: number; r: number }
  | { kind: "slip"; tick: number; by: number; die: number; bonus: number; dc: number; x: number; y: number; z: number }
  /** 하프오크의 불굴. */
  | { kind: "puff"; tick: number; by: number; x: number; y: number; z: number }
  | { kind: "grown"; tick: number; by: number }
  | { kind: "endure"; tick: number; by: number; x: number; y: number; z: number }
  | { kind: "reset"; tick: number; by: number }
  /** 대화를 열거나 닫았다. cutoff는 싸움이 끼어들어 끊긴 것. */
  | { kind: "talk"; tick: number; by: number; on: boolean }
  | { kind: "cutoff"; tick: number; by: number }
  | { kind: "check"; tick: number; by: number; die: number; ok: boolean }
  /** 동료가 일행이 되었다. */
  | { kind: "join"; tick: number; by: number; to: number }
  /** 동료가 손님에게 자리를 내주고 야영지로 갔다. back이면 돌아왔다. */
  | { kind: "aside"; tick: number; by: number; who: Npc; back: boolean }
  /** 조종하는 캐릭터가 by에서 to로 바뀌었다. */
  | { kind: "control"; tick: number; by: number; to: number }
  | { kind: "bark"; tick: number; by: number; text: string }
  /** 쓰러진 일행이 일어났다. by가 0이면 싸움이 끝나 스스로 일어났다. */
  | { kind: "raised"; tick: number; by: number; to: number; x: number; y: number; z: number }
  /** 산 상대를 붙잡아 들려 했거나(grip), 들린 상대가 버둥거렸다. ok는 드는 쪽이 이겼는가. */
  | { kind: "wrest"; tick: number; by: number; to: number; grip: boolean; die: number; bonus: number; dc: number; ok: boolean; x: number; y: number; z: number };

export interface Snapshot {
  tick: number;
  entities: EntityState[];
  shots: ShotState[];
  things: ThingState[];
  patches: PatchState[];
  drops: DropState[];
  party: PartyState;
  /** 임무 기록. */
  book: BookState;
  /** 사람들과의 사이와 소문 (bonds.ts). */
  bonds: BondState;
  /** 이 맵에서 가 본 곳 (chart.ts). */
  chart: string;
  /** 풀이 타는 자리와 탄 자리 (heath.ts). 황야가 아니면 빈 글. */
  heath: string;
  /** 지난 대화. */
  log: LogRow[];
  /** 이 틱에 일어난 일. */
  events: SimEvent[];
}
