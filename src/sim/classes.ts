// 클래스 열둘과 기술 (docs/design.md 5, 8장). 숫자는 D&D 5판을 따르되, 실시간에 맞게 시전과 다시 쓰기의 시간을 붙였다.
// 기술은 데이터로만 적는다. 실제로 벌어지는 일은 cast.ts가 form을 보고 정한다.

import type { Abil, Abils } from "./hero";
import type { ItemId } from "./items";

export type ClassId = "fighter" | "barbarian" | "rogue" | "ranger" | "paladin" | "cleric" | "druid" | "bard" | "monk" | "wizard" | "sorcerer" | "warlock";
/** 피해의 종류. 화면의 색과, 바닥 효과의 반응이 이것을 따른다. */
export type DmgType = "물리" | "불" | "냉기" | "번개" | "천둥" | "독" | "산성" | "광휘" | "사령" | "역장" | "정신";
/** 몸에 걸리는 효과. */
export type BuffId = "rage" | "reckless" | "bless" | "inspire" | "shield" | "faith" | "smite" | "sneak" | "mark" | "held" | "guided" | "slow" | "daze" | "taunt"
  | "haste" | "fear" | "ward" | "weapon" | "vow" | "crusade" | "starlit" | "rust" | "stride" | "might";
export const BUFFS: Record<BuffId, { name: string; note: string; good: boolean }> = {
  rage: { name: "분노", note: "근접 피해 +2, 물리 피해를 절반만 받는다", good: true },
  reckless: { name: "무모한 공격", note: "공격 굴림에 유리함. 대신 적도 유리함을 받는다", good: true },
  bless: { name: "축복", note: "공격과 내성 굴림에 +1d4", good: true },
  inspire: { name: "고무", note: "공격과 내성 굴림에 +1d6", good: true },
  shield: { name: "방패 주문", note: "방어도 +5", good: true },
  faith: { name: "신앙의 방패", note: "방어도 +2", good: true },
  smite: { name: "신성한 강타", note: "다음 근접 공격에 광휘 피해 2d8", good: true },
  sneak: { name: "빈틈 포착", note: "다음 공격은 유리함을 받는다", good: true },
  mark: { name: "표식", note: "표식을 새긴 사람에게 맞을 때마다 1d6을 더 받는다", good: false },
  held: { name: "묶임", note: "움직이지 못한다", good: false },
  guided: { name: "빛의 자국", note: "다음 공격이 유리함을 받는다", good: false },
  slow: { name: "느려짐", note: "걸음이 절반이 된다", good: false },
  daze: { name: "멍해짐", note: "공격하지 못한다", good: false },
  taunt: { name: "조롱당함", note: "공격 굴림에 불리함", good: false },
  haste: { name: "가속", note: "걸음과 공격이 빨라지고 방어도 +2", good: true },
  fear: { name: "공포", note: "달아나거나, 공격 굴림에 불리함", good: false },
  ward: { name: "보호막", note: "피해를 대신 받는다", good: true },
  weapon: { name: "신성한 무기", note: "명중에 매력 보정을 더하고, 물리 피해가 광휘가 된다", good: true },
  vow: { name: "적대의 맹세", note: "맹세한 사람의 공격은 언제나 유리함을 받는다", good: false },
  crusade: { name: "십자군의 망토", note: "무기에 광휘 피해 1d4가 붙는다", good: true },
  starlit: { name: "별의 불", note: "무기에 피해 1d6이 더 붙는다", good: true },
  stride: { name: "고른 숨", note: "달려도 소리가 나지 않고, 떨어져도 다치지 않는다", good: true },
  might: { name: "괴력", note: "무거운 것을 번쩍 든다", good: true },
  rust: { name: "녹슮", note: "쇠붙이가 삭았다. 방어도 -2, 무기 피해 -2", good: false },
};

/** 날아가는 것의 생김새. */
export type ShotLook = "arrow" | "knife" | "fire" | "frost" | "force" | "holy" | "dart" | "chaos" | "thorn";

/** 바닥에 드리운 주문의 자리. 화면의 색이 이것을 따른다. */
export type ZoneLook = "spirit" | "moon" | "swarm" | "hunger" | "guardian";

export type Form =
  /** 날아가 맞는다. sure면 굴리지 않고 맞으며 상대를 따라간다. burst는 맞은 자리 둘레에도 퍼지는 것. */
  | { kind: "bolt"; n: number; dice: [number, number]; plus?: "mod" | number; type: DmgType; look: ShotLook; speed?: number; sure?: boolean; buff?: [BuffId, number]; burst?: { r: number; dice: [number, number]; type: DmgType; save: Abil } }
  /** 가리킨 자리에서 터진다. */
  | { kind: "burst"; range: number; r: number; dice: [number, number] | null; type: DmgType; save: Abil; push?: number; pull?: number; trip?: boolean; buff?: [BuffId, number]; patch?: { kind: "oil" | "fire" | "ice" | "poison"; left: number }; fx: string; one?: boolean; none?: boolean }
  /** 앞으로 부채꼴. arc는 절반의 각도. */
  | { kind: "cone"; r: number; arc: number; dice: [number, number]; type: DmgType; save: Abil; push?: number; fx: string }
  /** 앞으로 곧게. w는 절반의 너비. */
  | { kind: "line"; r: number; w: number; dice: [number, number]; type: DmgType; save: Abil; push?: number; buff?: [BuffId, number]; fx: string }
  /** 한동안 남아 있는 자리. range가 없으면 시전자를 따라다닌다. every틱마다 적만 다치고, 내성에 성공하면 절반이다. */
  | { kind: "zone"; range?: number; r: number; dice: [number, number]; type: DmgType; save: Abil; ticks: number; every: number; buff?: [BuffId, number]; look: ZoneLook }
  /** 몸 둘레. */
  | { kind: "ring"; r: number; dice: [number, number] | null; type: DmgType; save: Abil; push?: number; buff?: [BuffId, number]; fx: string }
  | { kind: "heal"; range: number; dice: [number, number]; plus: "mod" | "level" | "level3"; pool?: boolean; /** 둘레의 일행 모두. */ party?: boolean }
  /** 자신이나 가리킨 아군에게. foe면 적에게 건다. */
  | { kind: "buff"; buff: BuffId; ticks: number; range?: number; foe?: boolean; party?: boolean }
  /** 휙 옮겨 간다. blink면 사이의 것을 지나친다. */
  | { kind: "dash"; dist: number; buff?: [BuffId, number]; blink?: boolean }
  /** 무기로 한 번. wide면 앞의 적을 모두 맞힌다. n은 잇달아 때리는 횟수. */
  | { kind: "strike"; n: number; extra?: [number, number]; wide?: number; push?: number; trip?: boolean; buff?: [BuffId, number] }
  | { kind: "surge" };

export type SkillId =
  | "cleave" | "secondwind" | "surge" | "reckless" | "rage" | "knife" | "smoke" | "cunning" | "hail" | "ensnare" | "mark"
  | "smite" | "faith" | "layhands" | "sacredflame" | "guiding" | "bless" | "healingword" | "whip" | "entangle" | "thunderwave"
  | "mockery" | "whispers" | "inspire" | "openhand" | "flurry" | "wind" | "missile" | "grease" | "iceknife" | "shield" | "misty"
  | "burning" | "chaosbolt" | "witchbolt" | "gust" | "hadar" | "rebuke" | "hex" | "breath"
  // 레벨이 오르며 배우는 것 (growth.ts)
  | "legsweep" | "rally" | "menace" | "volley" | "crusade" | "sacredweapon" | "vow" | "turn" | "spiritweapon" | "guardians" | "massheal" | "flamestrike" | "greatheal"
  | "moonbeam" | "calllightning" | "icestorm" | "swarm" | "sunbeam" | "shatter" | "pattern" | "dirge" | "stunning" | "wholeness" | "palm" | "shadowstep"
  | "fireball" | "coldcone" | "disintegrate" | "lightning" | "firewall" | "chain" | "tides" | "hunger" | "blight" | "shackle" | "deathcircle";

export interface SkillDef {
  name: string;
  note: string;
  /** 무엇을 쓰는가: 주문 슬롯, 기, 휴식마다의 횟수. 없으면 무제한. */
  cost?: "slot" | "ki" | number;
  /** 한 번에 쓰는 슬롯이나 기의 수. 높은 주문일수록 많이 든다. */
  uses?: number;
  /** 이 레벨에 닿을 때마다 주사위가 하나 는다 (formOf). */
  grow?: number[];
  /** 다시 쓰기까지의 틱. 보조 행동은 언제나 한 라운드다. */
  cool: number;
  /** 시전에 드는 틱과 효과가 나는 때. */
  len: number;
  hit: number;
  /** 집중 주문: 하나만 유지하고, 맞으면 유지 판정을 한다. */
  focus?: boolean;
  /** 화면의 그림과 색. */
  glyph: string;
  tint: string;
  form: Form;
}
const S = 30;
export const SKILLS: Record<SkillId, SkillDef> = {
  // ---- 무기의 기술
  cleave: { name: "휩쓸기", note: "앞의 적을 모두 베어 밀어낸다", cool: 7 * S, len: 26, hit: 11, glyph: "sweep", tint: "#cfe6f4", grow: [5, 9, 12], form: { kind: "strike", n: 1, extra: [0, 8], wide: 1.5, push: 0.9 } },
  secondwind: { name: "재기의 숨결", note: "숨을 고르며 1d10+레벨을 회복한다", cost: 1, cool: 0, len: 12, hit: 6, glyph: "heart", tint: "#e0705c", grow: [5, 9], form: { kind: "heal", range: 0, dice: [1, 10], plus: "level" } },
  surge: { name: "행동 연쇄", note: "5초 동안 빠르게, 지치지 않고 몰아친다. 전투마다 한 번", cool: 0, len: 1, hit: 1, glyph: "rage", tint: "#ffa040", form: { kind: "surge" } },
  rage: { name: "분노", note: "20초 동안 근접 피해 +2, 물리 피해 절반", cost: 2, cool: 0, len: 14, hit: 6, glyph: "rage", tint: "#e8503c", form: { kind: "buff", buff: "rage", ticks: 20 * S } },
  reckless: { name: "무모한 공격", note: "4초 동안 유리함으로 때리지만, 적도 유리함을 받는다", cool: 8 * S, len: 6, hit: 3, glyph: "sweep", tint: "#f0a050", form: { kind: "buff", buff: "reckless", ticks: 4 * S } },
  knife: { name: "단검 던지기", note: "단검을 던진다. 빈틈에는 암습 피해가 붙는다", cool: 4 * S, len: 16, hit: 7, glyph: "knife", tint: "#c8d0d8", grow: [5, 11], form: { kind: "bolt", n: 1, dice: [1, 4], plus: "mod", type: "물리", look: "knife", speed: 14 } },
  smoke: { name: "연막", note: "둘레의 적이 멍해지고, 다음 공격이 유리함을 받는다", cool: 14 * S, len: 14, hit: 6, glyph: "smoke", tint: "#a0a0b0", form: { kind: "ring", r: 2.6, dice: null, type: "물리", save: "con", buff: ["daze", 45], fx: "explosions/smoke-bomb" } },
  cunning: { name: "교활한 행동", note: "휙 빠져나가고, 다음 공격이 유리함을 받는다", cool: 0, len: 8, hit: 1, glyph: "dash", tint: "#9ad06a", form: { kind: "dash", dist: 3.2, buff: ["sneak", 90] } },
  openhand: { name: "밀쳐 차기", note: "걷어차서 멀리 밀어낸다", cool: 5 * S, len: 20, hit: 8, glyph: "fist", tint: "#f0c878", grow: [5, 11], form: { kind: "strike", n: 1, extra: [1, 6], push: 2.4 } },
  flurry: { name: "연타", note: "눈 깜짝할 사이에 세 번 때린다", cost: "ki", cool: 0, len: 22, hit: 5, glyph: "fist", tint: "#ffe08a", form: { kind: "strike", n: 3 } },
  wind: { name: "바람 걸음", note: "바람처럼 멀리 미끄러져 간다", cost: "ki", cool: 3 * S, len: 8, hit: 1, glyph: "dash", tint: "#a8e0d0", form: { kind: "dash", dist: 4.4 } },
  // ---- 자연과 사냥
  hail: { name: "가시 화살", note: "맞은 자리에서 가시가 사방으로 터진다", cost: "slot", cool: 3 * S, len: 26, hit: 15, glyph: "arrows", tint: "#a8c860", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 1, dice: [1, 8], plus: "mod", type: "물리", look: "thorn", burst: { r: 1.5, dice: [1, 10], type: "물리", save: "dex" } } },
  ensnare: { name: "휘감는 일격", note: "덩굴이 돋아 상대를 묶는다", cost: "slot", cool: 6 * S, len: 26, hit: 15, focus: true, glyph: "vine", tint: "#7ab04a", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 1, dice: [1, 8], plus: "mod", type: "물리", look: "thorn", buff: ["held", 4 * S] } },
  mark: { name: "사냥꾼의 표식", note: "표식을 새긴 적에게 1d6을 더 준다", cost: "slot", cool: 0, len: 8, hit: 4, focus: true, glyph: "eye", tint: "#d8c060", form: { kind: "buff", buff: "mark", ticks: 60 * S, range: 10, foe: true } },
  whip: { name: "가시 채찍", note: "덩굴로 후려쳐 끌어당긴다", cool: 3 * S, len: 22, hit: 10, glyph: "vine", tint: "#8cc050", grow: [5, 11], form: { kind: "burst", range: 6, r: 0.8, dice: [1, 6], type: "물리", save: "str", pull: 2, one: true, fx: "nature/vine-whip" } },
  entangle: { name: "얽어매기", note: "풀과 덩굴이 자라나 범위 안의 적을 묶는다", cost: "slot", cool: 6 * S, len: 24, hit: 14, focus: true, glyph: "vine", tint: "#5c9a3c", form: { kind: "burst", range: 8, r: 2, dice: null, type: "물리", save: "str", buff: ["held", 5 * S], fx: "nature/root-snare" } },
  thunderwave: { name: "천둥파", note: "우레가 둘레를 밀쳐 낸다", cost: "slot", cool: 4 * S, len: 22, hit: 12, glyph: "wave", tint: "#9ab8f0", grow: [5, 7, 9, 11], form: { kind: "ring", r: 2.4, dice: [2, 8], type: "천둥", save: "con", push: 2.2, fx: "lightning/thunderclap" } },
  // ---- 신성
  smite: { name: "신성한 강타", note: "다음 근접 공격에 광휘 피해 2d8을 싣는다", cost: "slot", cool: 1 * S, len: 8, hit: 4, glyph: "sun", tint: "#ffd25e", form: { kind: "buff", buff: "smite", ticks: 15 * S } },
  faith: { name: "신앙의 방패", note: "30초 동안 방어도 +2", cost: "slot", cool: 2 * S, len: 16, hit: 8, focus: true, glyph: "shield", tint: "#ffe8a0", form: { kind: "buff", buff: "faith", ticks: 30 * S, range: 6 } },
  layhands: { name: "치유의 손길", note: "모아 둔 힘으로 상처를 덮는다. 휴식마다 레벨의 다섯 배까지", cost: 1, cool: 0, len: 16, hit: 8, glyph: "heart", tint: "#ffe08a", form: { kind: "heal", range: 3, dice: [0, 1], plus: "level", pool: true } },
  sacredflame: { name: "신성한 불꽃", note: "하늘의 불이 적 하나에게 내린다. 엄폐가 소용없다", cool: 2 * S, len: 22, hit: 12, glyph: "sun", tint: "#fff0b0", grow: [5, 11], form: { kind: "burst", range: 9, r: 0.8, dice: [1, 8], type: "광휘", save: "dex", one: true, none: true, fx: "holy/smite" } },
  guiding: { name: "인도하는 화살", note: "빛의 화살. 맞은 적은 다음 공격에 약해진다", cost: "slot", cool: 2 * S, len: 24, hit: 13, glyph: "arrows", tint: "#ffd25e", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 1, dice: [4, 6], type: "광휘", look: "holy", buff: ["guided", 6 * S] } },
  bless: { name: "축복", note: "일행의 공격과 내성에 1d4를 더한다", cost: "slot", cool: 2 * S, len: 20, hit: 10, focus: true, glyph: "star", tint: "#ffe8a0", form: { kind: "buff", buff: "bless", ticks: 40 * S, party: true } },
  healingword: { name: "치유의 단어", note: "말 한마디로 1d4+주문 능력치를 회복시킨다", cost: "slot", cool: 0, len: 10, hit: 5, glyph: "heart", tint: "#96e070", grow: [3, 5, 7, 9, 11], form: { kind: "heal", range: 9, dice: [1, 4], plus: "mod" } },
  // ---- 말과 노래
  mockery: { name: "신랄한 조롱", note: "정신을 할퀴고, 다음 공격을 서툴게 만든다", cool: 2 * S, len: 20, hit: 10, glyph: "note", tint: "#d890e0", grow: [5, 11], form: { kind: "burst", range: 9, r: 0.8, dice: [1, 4], type: "정신", save: "wis", one: true, none: true, buff: ["taunt", 5 * S], fx: "impacts/hit-flash" } },
  whispers: { name: "불협화음의 속삭임", note: "머릿속에 끔찍한 선율이 울려 뒷걸음치게 한다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "note", tint: "#a868d0", grow: [5, 7, 9, 11], form: { kind: "burst", range: 9, r: 0.8, dice: [3, 6], type: "정신", save: "wis", one: true, push: 2, fx: "shadow/hex-sigil" } },
  inspire: { name: "고무", note: "30초 동안 공격과 내성에 1d6을 더한다", cost: 3, cool: 0, len: 12, hit: 6, glyph: "star", tint: "#f0a0d0", form: { kind: "buff", buff: "inspire", ticks: 30 * S, range: 9 } },
  // ---- 비전
  missile: { name: "마법 화살", note: "빗나가지 않는 화살 셋", cost: "slot", cool: 2 * S, len: 22, hit: 12, glyph: "arrows", tint: "#b090ff", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 3, dice: [1, 4], plus: 1, type: "역장", look: "dart", speed: 9, sure: true } },
  grease: { name: "기름칠", note: "바닥에 기름이 번진다. 미끄럽고, 불이 붙는다", cost: "slot", cool: 5 * S, len: 22, hit: 12, glyph: "drop", tint: "#a08850", form: { kind: "burst", range: 8, r: 2, dice: null, type: "물리", save: "dex", patch: { kind: "oil", left: 40 * S }, fx: "alles/dust-big" } },
  iceknife: { name: "얼음 칼", note: "박힌 얼음이 터지며 둘레를 얼린다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "snow", tint: "#8cd4f8", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 1, dice: [1, 10], type: "물리", look: "frost", burst: { r: 1.6, dice: [2, 6], type: "냉기", save: "dex" } } },
  shield: { name: "방패 주문", note: "6초 동안 방어도 +5", cost: "slot", cool: 0, len: 6, hit: 1, glyph: "shield", tint: "#90b8ff", form: { kind: "buff", buff: "shield", ticks: 6 * S } },
  misty: { name: "안개 걸음", note: "은빛 안개로 흩어져 다른 자리에 나타난다", cost: "slot", cool: 4 * S, len: 8, hit: 4, glyph: "dash", tint: "#c0d0f8", form: { kind: "dash", dist: 5.5, blink: true } },
  burning: { name: "불타는 손길", note: "부채꼴로 불길을 뿜는다. 기름에 옮겨붙는다", cost: "slot", cool: 3 * S, len: 24, hit: 12, glyph: "flame", tint: "#ff8a2a", grow: [5, 7, 9, 11], form: { kind: "cone", r: 3, arc: 0.7, dice: [3, 6], type: "불", save: "dex", fx: "fire/fire-breath" } },
  chaosbolt: { name: "혼돈 화살", note: "무엇이 날아갈지는 쏘아 봐야 안다", cost: "slot", cool: 2 * S, len: 24, hit: 13, glyph: "star", tint: "#f070c0", grow: [5, 7, 9, 11], form: { kind: "bolt", n: 1, dice: [3, 8], type: "역장", look: "chaos" } },
  witchbolt: { name: "마녀의 번개", note: "가리킨 적에게 번개가 꽂힌다. 물을 타고 흐른다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "bolt", tint: "#9ed8ff", grow: [5, 9], form: { kind: "burst", range: 9, r: 0.9, dice: [2, 12], type: "번개", save: "dex", one: true, fx: "lightning/lightning-strike" } },
  gust: { name: "폭풍의 발걸음", note: "돌풍을 타고 물러난다", cool: 0, len: 8, hit: 1, glyph: "dash", tint: "#a8c8f0", form: { kind: "dash", dist: 3 } },
  hadar: { name: "하다르의 팔", note: "검은 촉수가 둘레를 휘젓는다", cost: "slot", cool: 3 * S, len: 24, hit: 12, glyph: "claw", tint: "#8a60c0", grow: [5, 7, 9, 11], form: { kind: "ring", r: 2.2, dice: [2, 6], type: "사령", save: "str", push: 0.6, fx: "shadow/shadow-tendrils" } },
  rebuke: { name: "지옥의 질책", note: "가리킨 적을 지옥불로 휘감는다", cost: "slot", cool: 3 * S, len: 20, hit: 10, glyph: "flame", tint: "#e84830", grow: [5, 9], form: { kind: "burst", range: 9, r: 0.9, dice: [2, 10], type: "불", save: "dex", one: true, fx: "fire/flame-pillar" } },
  hex: { name: "주술", note: "저주한 적에게 1d6을 더 준다", cost: "slot", cool: 0, len: 8, hit: 4, focus: true, glyph: "eye", tint: "#a860d0", form: { kind: "buff", buff: "mark", ticks: 60 * S, range: 10, foe: true } },
  // ---- 레벨이 오르며 배우는 것: 무기
  legsweep: { name: "다리 걸기", note: "발목을 후려 넘어뜨린다. 1d8을 더 준다", cost: 4, cool: 2 * S, len: 22, hit: 9, grow: [10], glyph: "sweep", tint: "#e0b070", form: { kind: "strike", n: 1, extra: [1, 8], trip: true } },
  rally: { name: "지휘관의 함성", note: "일행 모두가 6초 동안 빨라진다", cost: 1, cool: 0, len: 18, hit: 9, glyph: "star", tint: "#ffb060", form: { kind: "buff", buff: "haste", ticks: 6 * S, party: true } },
  menace: { name: "위협적인 포효", note: "둘레의 적이 겁에 질린다", cost: 2, cool: 0, len: 20, hit: 10, glyph: "wave", tint: "#e06040", form: { kind: "ring", r: 3.4, dice: null, type: "정신", save: "wis", buff: ["fear", 6 * S], fx: "impacts/ground-slam" } },
  volley: { name: "화살비", note: "가리킨 자리에 화살이 쏟아진다", cost: "slot", uses: 3, cool: 4 * S, len: 30, hit: 17, glyph: "arrows", tint: "#c8d890", form: { kind: "burst", range: 9, r: 2.4, dice: [6, 8], type: "물리", save: "dex", fx: "alles/dust-big" } },
  stunning: { name: "기절 타격", note: "급소를 쳐서 멍하게 만든다", cost: "ki", cool: 3 * S, len: 20, hit: 8, glyph: "fist", tint: "#ffd060", form: { kind: "strike", n: 1, extra: [1, 6], buff: ["daze", 3 * S] } },
  wholeness: { name: "온몸의 조화", note: "숨을 골라 레벨의 세 배를 회복한다", cost: 1, cool: 0, len: 20, hit: 10, glyph: "heart", tint: "#a0e0b0", form: { kind: "heal", range: 0, dice: [0, 1], plus: "level3" } },
  palm: { name: "떨리는 손바닥", note: "몸속에 떨림을 심어 터뜨린다", cost: "ki", uses: 4, cool: 6 * S, len: 26, hit: 13, glyph: "fist", tint: "#f0e0a0", form: { kind: "burst", range: 1.9, r: 0.8, dice: [10, 10], type: "사령", save: "con", one: true, fx: "impacts/crit-hit" } },
  shadowstep: { name: "그림자 걸음", note: "그림자에서 그림자로 건너가고, 다음 공격이 유리함을 받는다", cost: "ki", cool: 2 * S, len: 8, hit: 3, glyph: "dash", tint: "#8078b0", form: { kind: "dash", dist: 6, blink: true, buff: ["sneak", 90] } },
  // ---- 레벨이 오르며 배우는 것: 신성과 자연
  crusade: { name: "십자군의 망토", note: "일행의 무기에 광휘 피해 1d4가 붙는다", cost: "slot", uses: 3, cool: 2 * S, len: 20, hit: 10, focus: true, glyph: "sun", tint: "#ffe090", form: { kind: "buff", buff: "crusade", ticks: 40 * S, party: true } },
  sacredweapon: { name: "신성한 무기", note: "30초 동안 명중에 매력 보정을 더한다", cost: 1, cool: 0, len: 12, hit: 6, glyph: "sun", tint: "#fff0b0", form: { kind: "buff", buff: "weapon", ticks: 30 * S } },
  vow: { name: "적대의 맹세", note: "맹세한 적에게는 언제나 유리함으로 때린다", cost: 1, cool: 0, len: 10, hit: 5, glyph: "eye", tint: "#ff9060", form: { kind: "buff", buff: "vow", ticks: 30 * S, range: 9, foe: true } },
  turn: { name: "신성한 광휘", note: "성표에서 빛이 터진다. 태우고, 겁먹게 한다", cost: 1, cool: 0, len: 24, hit: 12, grow: [5, 7, 9, 11], glyph: "sun", tint: "#fff4c0", form: { kind: "ring", r: 3.2, dice: [2, 6], type: "광휘", save: "wis", buff: ["fear", 4 * S], fx: "holy/sunburst" } },
  spiritweapon: { name: "영적 무기", note: "빛나는 무기가 가리킨 자리를 지키며 10초 동안 내리친다", cost: "slot", uses: 2, cool: 4 * S, len: 18, hit: 9, grow: [7, 11], glyph: "sun", tint: "#c0d8ff", form: { kind: "zone", range: 8, r: 1.5, dice: [2, 8], type: "역장", save: "dex", ticks: 10 * S, every: 45, look: "spirit" } },
  guardians: { name: "영혼의 수호자", note: "수호령이 몸을 돌며 다가오는 적을 태우고 늦춘다", cost: "slot", uses: 3, cool: 4 * S, len: 24, hit: 12, focus: true, grow: [9, 11], glyph: "star", tint: "#ffe8a0", form: { kind: "zone", r: 2.6, dice: [3, 8], type: "광휘", save: "wis", ticks: 20 * S, every: 60, buff: ["slow", 60], look: "guardian" } },
  massheal: { name: "모두의 치유", note: "말 한마디로 둘레의 일행을 모두 회복시킨다", cost: "slot", uses: 2, cool: 3 * S, len: 16, hit: 8, grow: [9, 11], glyph: "heart", tint: "#b0f090", form: { kind: "heal", range: 9, dice: [2, 4], plus: "mod", party: true } },
  flamestrike: { name: "화염 강타", note: "하늘에서 신성한 불기둥이 내리꽂힌다", cost: "slot", uses: 4, cool: 5 * S, len: 30, hit: 17, grow: [11], glyph: "flame", tint: "#ffc060", form: { kind: "burst", range: 9, r: 2.2, dice: [8, 6], type: "광휘", save: "dex", fx: "holy/holy-pillar" } },
  greatheal: { name: "치유", note: "깊은 상처까지 아물게 한다", cost: "slot", uses: 4, cool: 4 * S, len: 24, hit: 12, glyph: "heart", tint: "#ffffff", form: { kind: "heal", range: 9, dice: [10, 8], plus: "mod" } },
  moonbeam: { name: "달빛", note: "차가운 달빛 기둥이 10초 동안 머무른다", cost: "slot", uses: 2, cool: 4 * S, len: 24, hit: 12, focus: true, grow: [5, 7, 9], glyph: "snow", tint: "#c8d8ff", form: { kind: "zone", range: 9, r: 1.6, dice: [2, 10], type: "광휘", save: "con", ticks: 10 * S, every: 60, look: "moon" } },
  calllightning: { name: "번개 부르기", note: "구름에서 벼락을 끌어내린다. 물을 타고 흐른다", cost: "slot", uses: 3, cool: 4 * S, len: 28, hit: 16, grow: [7, 9, 11], glyph: "bolt", tint: "#b0e0ff", form: { kind: "burst", range: 9, r: 1.9, dice: [5, 10], type: "번개", save: "dex", fx: "lightning/lightning-strike" } },
  icestorm: { name: "얼음 폭풍", note: "우박이 쏟아지고 바닥이 언다", cost: "slot", uses: 3, cool: 5 * S, len: 30, hit: 17, grow: [9, 11], glyph: "snow", tint: "#a0dcf8", form: { kind: "burst", range: 9, r: 2.8, dice: [6, 8], type: "냉기", save: "dex", buff: ["slow", 4 * S], patch: { kind: "ice", left: 0 }, fx: "ice/icicle-fall" } },
  swarm: { name: "벌레 떼", note: "살을 파먹는 벌레가 8초 동안 들끓는다", cost: "slot", uses: 4, cool: 5 * S, len: 26, hit: 14, focus: true, grow: [11], glyph: "claw", tint: "#a0a050", form: { kind: "zone", range: 9, r: 2.6, dice: [4, 10], type: "물리", save: "con", ticks: 8 * S, every: 60, buff: ["slow", 60], look: "swarm" } },
  sunbeam: { name: "태양 광선", note: "한 줄기 햇빛이 앞의 모두를 꿰뚫는다", cost: "slot", uses: 4, cool: 4 * S, len: 28, hit: 15, glyph: "sun", tint: "#fff0a0", form: { kind: "line", r: 9, w: 0.7, dice: [9, 8], type: "광휘", save: "con", buff: ["taunt", 5 * S], fx: "alles/beam" } },
  // ---- 레벨이 오르며 배우는 것: 노래와 비전
  shatter: { name: "파쇄음", note: "귀를 찢는 소리가 터져 물건까지 부순다", cost: "slot", uses: 2, cool: 3 * S, len: 24, hit: 13, grow: [5, 7, 9, 11], glyph: "wave", tint: "#c0b0f0", form: { kind: "burst", range: 9, r: 1.9, dice: [3, 8], type: "천둥", save: "con", push: 1, fx: "lightning/thunderclap" } },
  pattern: { name: "최면의 무늬", note: "일렁이는 빛에 넋을 빼앗긴다", cost: "slot", uses: 3, cool: 6 * S, len: 26, hit: 14, focus: true, glyph: "star", tint: "#f0a0ff", form: { kind: "burst", range: 9, r: 2.4, dice: null, type: "정신", save: "wis", buff: ["daze", 5 * S], fx: "arcane/magic-circle-cast" } },
  dirge: { name: "파멸의 선율", note: "듣는 이의 정신이 갈라진다", cost: "slot", uses: 4, cool: 6 * S, len: 30, hit: 17, grow: [11], glyph: "note", tint: "#b060d0", form: { kind: "burst", range: 9, r: 2.8, dice: [8, 6], type: "정신", save: "int", buff: ["taunt", 6 * S], fx: "arcane/mana-burst" } },
  fireball: { name: "화염구", note: "불덩이가 크게 터진다. 일행도 태운다", cost: "slot", uses: 3, cool: 4 * S, len: 28, hit: 15, grow: [7, 9, 11], glyph: "flame", tint: "#ff7a20", form: { kind: "burst", range: 10, r: 2.7, dice: [8, 6], type: "불", save: "dex", fx: "explosions/big-explosion" } },
  coldcone: { name: "냉기의 원뿔", note: "얼어붙는 바람을 넓게 뿜는다", cost: "slot", uses: 4, cool: 5 * S, len: 28, hit: 15, grow: [11], glyph: "snow", tint: "#90e0ff", form: { kind: "cone", r: 5, arc: 0.6, dice: [8, 8], type: "냉기", save: "con", push: 0.6, fx: "ice/frost-breath" } },
  disintegrate: { name: "분해", note: "가느다란 초록 빛이 적 하나를 먼지로 만든다", cost: "slot", uses: 5, cool: 6 * S, len: 30, hit: 17, glyph: "arrows", tint: "#80f090", form: { kind: "burst", range: 10, r: 0.8, dice: [16, 6], type: "역장", save: "dex", one: true, fx: "arcane/mana-burst" } },
  lightning: { name: "번개 화살", note: "곧게 뻗은 번개가 줄지어 선 적을 꿰뚫는다", cost: "slot", uses: 3, cool: 4 * S, len: 26, hit: 14, grow: [7, 9, 11], glyph: "bolt", tint: "#a0e0ff", form: { kind: "line", r: 9, w: 0.6, dice: [8, 6], type: "번개", save: "dex", fx: "alles/beam" } },
  firewall: { name: "화염의 벽", note: "불길이 치솟아 한동안 땅을 태운다", cost: "slot", uses: 3, cool: 6 * S, len: 28, hit: 15, grow: [9, 11], glyph: "flame", tint: "#ff9040", form: { kind: "burst", range: 9, r: 2.2, dice: [5, 8], type: "불", save: "dex", patch: { kind: "fire", left: 12 * S }, fx: "fire/fire-ring" } },
  chain: { name: "연쇄 번개", note: "번개 네 줄기가 저마다 적을 찾아간다", cost: "slot", uses: 5, cool: 6 * S, len: 28, hit: 15, glyph: "bolt", tint: "#d0f0ff", form: { kind: "bolt", n: 4, dice: [6, 8], type: "번개", look: "dart", speed: 14, sure: true } },
  tides: { name: "혼돈의 물결", note: "운을 끌어당긴다. 다음 공격이 유리함을 받는다", cost: 3, cool: 2 * S, len: 6, hit: 3, glyph: "star", tint: "#ff90d0", form: { kind: "buff", buff: "sneak", ticks: 8 * S } },
  // ---- 레벨이 오르며 배우는 것: 계약
  hunger: { name: "하다르의 굶주림", note: "별 없는 어둠이 8초 동안 땅을 삼킨다", cost: "slot", uses: 2, cool: 5 * S, len: 26, hit: 14, focus: true, grow: [7, 9, 11], glyph: "claw", tint: "#6050a0", form: { kind: "zone", range: 9, r: 2.5, dice: [2, 8], type: "냉기", save: "dex", ticks: 8 * S, every: 45, buff: ["slow", 45], look: "hunger" } },
  blight: { name: "말라붙음", note: "적 하나의 물기를 앗아 간다", cost: "slot", uses: 2, cool: 4 * S, len: 26, hit: 14, grow: [9, 11], glyph: "claw", tint: "#a07860", form: { kind: "burst", range: 9, r: 0.8, dice: [8, 8], type: "사령", save: "con", one: true, fx: "shadow/shadow-tendrils" } },
  shackle: { name: "정신의 족쇄", note: "적 하나를 그 자리에 붙박는다", cost: "slot", uses: 2, cool: 6 * S, len: 22, hit: 12, focus: true, glyph: "eye", tint: "#c080ff", form: { kind: "burst", range: 9, r: 0.8, dice: [3, 8], type: "정신", save: "wis", one: true, buff: ["held", 8 * S], fx: "shadow/hex-sigil" } },
  deathcircle: { name: "죽음의 원", note: "검은 파문이 넓게 번진다. 휴식마다 한 번", cost: 1, cool: 0, len: 32, hit: 18, glyph: "claw", tint: "#705090", form: { kind: "burst", range: 10, r: 3.6, dice: [10, 6], type: "사령", save: "con", fx: "shadow/dark-explosion" } },
  // ---- 종족
  breath: { name: "브레스", note: "앞으로 용의 불길을 뿜는다. 휴식마다 한 번", cost: 1, cool: 0, len: 26, hit: 12, glyph: "flame", tint: "#e0a040", grow: [3, 5, 7, 9, 11], form: { kind: "cone", r: 3, arc: 0.6, dice: [2, 6], type: "불", save: "dex", fx: "fire/fire-breath" } },
};

export interface ClassDef {
  name: string;
  note: string;
  /** 히트 다이스. */
  die: number;
  /** 무기와 주문에 쓰는 능력치. */
  main: Abil;
  cast?: Abil;
  saves: [Abil, Abil];
  /** 다룰 수 있는 갑옷의 무게 (0 천, 1 가벼움, 2 중간, 3 무거움)와 무기. */
  armor: number;
  weapons: "martial" | "simple" | "light";
  /** 고른 것이 없을 때의 능력치 (점수 배분 27점)와 +2, +1을 줄 곳. */
  base: Abils;
  boost: [Abil, Abil];
  gear: { weapon: ItemId; armor: ItemId | null };
  /** 레벨마다의 주문 슬롯과 기 (1레벨부터 차례로). */
  slots?: number[];
  ki?: number[];
  /** 1레벨부터 아는 기술. 나중에 배우는 것은 growth.ts에 있다. */
  skills: SkillId[];
  bonus: SkillId;
  /** 옷의 색: [윗옷, 목도리]. */
  colors: [string, string];
}
const ab = (str: number, dex: number, con: number, int: number, wis: number, cha: number): Abils => ({ str, dex, con, int, wis, cha });
const FULL = [2, 3, 4, 5, 7, 8, 9, 10, 11, 12, 13, 14], HALF = [2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7], PACT = [2, 2, 3, 3, 4, 4, 5, 5, 5, 5, 6, 6], KI = [2, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const CLASSES: Record<ClassId, ClassDef> = {
  fighter: {
    name: "파이터", note: "모든 무기와 갑옷을 다룬다. 단단하고 치우침이 없어 처음 하기에 좋다.", die: 10, main: "str", saves: ["str", "con"], armor: 3, weapons: "martial",
    base: ab(15, 12, 14, 8, 13, 10), boost: ["str", "con"], gear: { weapon: "longsword", armor: "chain" }, skills: ["cleave"], bonus: "secondwind",
    colors: ["#3d6f92", "#bb3f2e"],
  },
  barbarian: {
    name: "바바리안", note: "분노로 싸운다. 갑옷 없이도 버티고, 한 방이 무겁다.", die: 12, main: "str", saves: ["str", "con"], armor: 2, weapons: "martial",
    base: ab(15, 13, 15, 8, 12, 8), boost: ["str", "con"], gear: { weapon: "greataxe", armor: null }, skills: ["reckless"], bonus: "rage",
    colors: ["#8a5a3a", "#6a4a34"],
  },
  rogue: {
    name: "로그", note: "빈틈을 노린다. 숨어들어 뒤에서 찌를 때 가장 무섭다.", die: 8, main: "dex", saves: ["dex", "int"], armor: 1, weapons: "light",
    base: ab(8, 15, 14, 12, 13, 10), boost: ["dex", "con"], gear: { weapon: "shortsword", armor: "leather" }, skills: ["knife"], bonus: "cunning",
    colors: ["#3c4048", "#4a3a5c"],
  },
  ranger: {
    name: "레인저", note: "활로 멀리서 싸우고, 덩굴과 가시를 부린다.", die: 10, main: "dex", cast: "wis", saves: ["str", "dex"], armor: 2, weapons: "martial",
    base: ab(12, 15, 14, 8, 14, 8), boost: ["dex", "wis"], gear: { weapon: "longbow", armor: "leather" }, slots: HALF, skills: ["hail", "ensnare"], bonus: "mark",
    colors: ["#4c6a3c", "#7a6a3a"],
  },
  paladin: {
    name: "팔라딘", note: "맹세의 힘을 칼에 싣는다. 단단하고, 스스로 상처를 덮는다.", die: 10, main: "str", cast: "cha", saves: ["wis", "cha"], armor: 3, weapons: "martial",
    base: ab(15, 10, 14, 8, 10, 14), boost: ["str", "cha"], gear: { weapon: "longsword", armor: "chain" }, slots: HALF, skills: ["smite", "faith"], bonus: "layhands",
    colors: ["#c8c0a8", "#c09030"],
  },
  cleric: {
    name: "클레릭", note: "신의 힘을 빌려 빛으로 태우고 상처를 고친다.", die: 8, main: "str", cast: "wis", saves: ["wis", "cha"], armor: 2, weapons: "simple",
    base: ab(13, 10, 14, 8, 15, 12), boost: ["wis", "con"], gear: { weapon: "mace", armor: "scale" }, slots: FULL, skills: ["sacredflame", "guiding", "bless"], bonus: "healingword",
    colors: ["#e0d8c4", "#d8a83c"],
  },
  druid: {
    name: "드루이드", note: "덩굴로 묶고 끌어당기며 싸움터를 주무른다.", die: 8, main: "wis", cast: "wis", saves: ["int", "wis"], armor: 1, weapons: "simple",
    base: ab(10, 14, 14, 10, 15, 8), boost: ["wis", "con"], gear: { weapon: "staff", armor: "leather" }, slots: FULL, skills: ["whip", "entangle", "thunderwave"], bonus: "healingword",
    colors: ["#6a7a48", "#8a5a30"],
  },
  bard: {
    name: "바드", note: "말과 노래로 적을 흔들고 일행을 북돋운다.", die: 8, main: "dex", cast: "cha", saves: ["dex", "cha"], armor: 1, weapons: "light",
    base: ab(8, 14, 14, 10, 10, 15), boost: ["cha", "dex"], gear: { weapon: "rapier", armor: "leather" }, slots: FULL, skills: ["mockery", "whispers", "thunderwave"], bonus: "inspire",
    colors: ["#8a3a62", "#d8a83c"],
  },
  monk: {
    name: "몽크", note: "맨손과 맨몸으로 싸운다. 빠르고, 쉴 새 없이 때린다.", die: 8, main: "dex", saves: ["str", "dex"], armor: 0, weapons: "simple",
    base: ab(12, 15, 13, 8, 15, 8), boost: ["dex", "wis"], gear: { weapon: "fists", armor: null }, ki: KI, skills: ["openhand"], bonus: "flurry",
    colors: ["#c88a3c", "#7a2c2c"],
  },
  wizard: {
    name: "위저드", note: "불을 쏘고 기름을 깔고 얼린다. 몸은 약하고 수는 많다.", die: 6, main: "int", cast: "int", saves: ["int", "wis"], armor: 0, weapons: "simple",
    base: ab(8, 14, 14, 15, 12, 8), boost: ["int", "con"], gear: { weapon: "firewand", armor: "robe" }, slots: FULL, skills: ["missile", "grease", "iceknife"], bonus: "shield",
    colors: ["#3c4a8a", "#6c7cc0"],
  },
  sorcerer: {
    name: "소서러", note: "피에 흐르는 마법을 쏟아 낸다. 가까이에서 터뜨리고 바람을 타고 빠진다.", die: 6, main: "cha", cast: "cha", saves: ["con", "cha"], armor: 0, weapons: "simple",
    base: ab(8, 14, 15, 10, 10, 14), boost: ["cha", "con"], gear: { weapon: "frostorb", armor: "robe" }, slots: FULL, skills: ["burning", "witchbolt", "chaosbolt"], bonus: "gust",
    colors: ["#7a2c3c", "#d86a3c"],
  },
  warlock: {
    name: "워락", note: "계약으로 얻은 힘을 쏜다. 슬롯은 적지만 휴식마다 모두 돌아온다.", die: 8, main: "cha", cast: "cha", saves: ["wis", "cha"], armor: 1, weapons: "simple",
    base: ab(8, 14, 14, 10, 10, 15), boost: ["cha", "con"], gear: { weapon: "pactrod", armor: "leather" }, slots: PACT, skills: ["hadar", "rebuke"], bonus: "hex",
    colors: ["#46305c", "#8a4ac0"],
  },
};

/** 레벨에 맞춰 주사위가 자란 form. 시전, 조준 표시, 동료의 셈, 설명이 모두 이것을 읽는다. */
const grown = new Map<string, Form>();
export function formOf(id: SkillId, level: number): Form {
  const d = SKILLS[id], n = d.grow?.filter((l) => level >= l).length ?? 0;
  if (!n) return d.form;
  const key = `${id}${n}`, old = grown.get(key);
  if (old) return old;
  const f = { ...d.form } as Form, more = (q: [number, number]): [number, number] => [q[0] + n, q[1]];
  if (f.kind === "strike") f.extra = more(f.extra ?? [0, 6]);
  // 빗나가지 않는 화살은 주사위 대신 수가 는다
  else if (f.kind === "bolt" && f.sure) f.n += Math.ceil(n / 2);
  else if (f.kind === "bolt" && f.burst) f.burst = { ...f.burst, dice: more(f.burst.dice) };
  else if ("dice" in f && f.dice) f.dice = more(f.dice);
  grown.set(key, f);
  return f;
}
/** 한 번 쓰는 데 드는 슬롯이나 기. */
export const costOf = (id: SkillId): number => SKILLS[id].uses ?? 1;
