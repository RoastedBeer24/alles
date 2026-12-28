// 클래스 열둘과 기술 (docs/design.md 5, 8장). 숫자는 D&D 5판을 따르되, 실시간에 맞게 시전과 다시 쓰기의 시간을 붙였다.
// 기술은 데이터로만 적는다. 실제로 벌어지는 일은 cast.ts가 form을 보고 정한다.

import type { Abil, Abils } from "./hero";
import type { ItemId } from "./items";

export type ClassId = "fighter" | "barbarian" | "rogue" | "ranger" | "paladin" | "cleric" | "druid" | "bard" | "monk" | "wizard" | "sorcerer" | "warlock";
/** 피해의 종류. 화면의 색과, 바닥 효과의 반응이 이것을 따른다. */
export type DmgType = "물리" | "불" | "냉기" | "번개" | "천둥" | "독" | "산성" | "광휘" | "사령" | "역장" | "정신";
/** 몸에 걸리는 효과. */
export type BuffId = "rage" | "reckless" | "bless" | "inspire" | "shield" | "faith" | "smite" | "sneak" | "mark" | "held" | "guided" | "slow" | "daze" | "taunt";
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
};

/** 날아가는 것의 생김새. */
export type ShotLook = "arrow" | "knife" | "fire" | "frost" | "force" | "holy" | "dart" | "chaos" | "thorn";

export type Form =
  /** 날아가 맞는다. sure면 굴리지 않고 맞으며 상대를 따라간다. burst는 맞은 자리 둘레에도 퍼지는 것. */
  | { kind: "bolt"; n: number; dice: [number, number]; plus?: "mod" | number; type: DmgType; look: ShotLook; speed?: number; sure?: boolean; buff?: [BuffId, number]; burst?: { r: number; dice: [number, number]; type: DmgType; save: Abil } }
  /** 가리킨 자리에서 터진다. */
  | { kind: "burst"; range: number; r: number; dice: [number, number] | null; type: DmgType; save: Abil; push?: number; pull?: number; buff?: [BuffId, number]; patch?: { kind: "oil" | "fire" | "ice" | "poison"; left: number }; fx: string; one?: boolean; none?: boolean }
  /** 앞으로 부채꼴. arc는 절반의 각도. */
  | { kind: "cone"; r: number; arc: number; dice: [number, number]; type: DmgType; save: Abil; push?: number; fx: string }
  /** 몸 둘레. */
  | { kind: "ring"; r: number; dice: [number, number] | null; type: DmgType; save: Abil; push?: number; buff?: [BuffId, number]; fx: string }
  | { kind: "heal"; range: number; dice: [number, number]; plus: "mod" | "level"; pool?: boolean }
  /** 자신이나 가리킨 아군에게. foe면 적에게 건다. */
  | { kind: "buff"; buff: BuffId; ticks: number; range?: number; foe?: boolean; party?: boolean }
  /** 휙 옮겨 간다. blink면 사이의 것을 지나친다. */
  | { kind: "dash"; dist: number; buff?: [BuffId, number]; blink?: boolean }
  /** 무기로 한 번. wide면 앞의 적을 모두 맞힌다. n은 잇달아 때리는 횟수. */
  | { kind: "strike"; n: number; extra?: [number, number]; wide?: number; push?: number; trip?: boolean }
  | { kind: "surge" };

export type SkillId =
  | "cleave" | "secondwind" | "surge" | "reckless" | "rage" | "knife" | "smoke" | "cunning" | "hail" | "ensnare" | "mark"
  | "smite" | "faith" | "layhands" | "sacredflame" | "guiding" | "bless" | "healingword" | "whip" | "entangle" | "thunderwave"
  | "mockery" | "whispers" | "inspire" | "openhand" | "flurry" | "wind" | "missile" | "grease" | "iceknife" | "shield" | "misty"
  | "burning" | "chaosbolt" | "witchbolt" | "gust" | "hadar" | "rebuke" | "hex" | "breath";

export interface SkillDef {
  name: string;
  note: string;
  /** 1레벨부터가 아니면 배우는 레벨. */
  level?: number;
  /** 무엇을 쓰는가: 주문 슬롯, 기, 휴식마다의 횟수. 없으면 무제한. */
  cost?: "slot" | "ki" | number;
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
  cleave: { name: "휩쓸기", note: "앞의 적을 모두 베어 밀어낸다", cool: 7 * S, len: 26, hit: 11, glyph: "sweep", tint: "#cfe6f4", form: { kind: "strike", n: 1, wide: 1.5, push: 0.9 } },
  secondwind: { name: "재기의 숨결", note: "숨을 고르며 1d10+레벨을 회복한다", cost: 1, cool: 0, len: 12, hit: 6, glyph: "heart", tint: "#e0705c", form: { kind: "heal", range: 0, dice: [1, 10], plus: "level" } },
  surge: { name: "행동 연쇄", note: "5초 동안 빠르게, 지치지 않고 몰아친다. 전투마다 한 번", level: 2, cool: 0, len: 1, hit: 1, glyph: "rage", tint: "#ffa040", form: { kind: "surge" } },
  rage: { name: "분노", note: "20초 동안 근접 피해 +2, 물리 피해 절반", cost: 2, cool: 0, len: 14, hit: 6, glyph: "rage", tint: "#e8503c", form: { kind: "buff", buff: "rage", ticks: 20 * S } },
  reckless: { name: "무모한 공격", note: "4초 동안 유리함으로 때리지만, 적도 유리함을 받는다", cool: 8 * S, len: 6, hit: 3, glyph: "sweep", tint: "#f0a050", form: { kind: "buff", buff: "reckless", ticks: 4 * S } },
  knife: { name: "단검 던지기", note: "단검을 던진다. 빈틈에는 암습 피해가 붙는다", cool: 4 * S, len: 16, hit: 7, glyph: "knife", tint: "#c8d0d8", form: { kind: "bolt", n: 1, dice: [1, 4], plus: "mod", type: "물리", look: "knife", speed: 14 } },
  smoke: { name: "연막", note: "둘레의 적이 멍해지고, 다음 공격이 유리함을 받는다", level: 2, cool: 14 * S, len: 14, hit: 6, glyph: "smoke", tint: "#a0a0b0", form: { kind: "ring", r: 2.6, dice: null, type: "물리", save: "con", buff: ["daze", 45], fx: "explosions/smoke-bomb" } },
  cunning: { name: "교활한 행동", note: "휙 빠져나가고, 다음 공격이 유리함을 받는다", cool: 0, len: 8, hit: 1, glyph: "dash", tint: "#9ad06a", form: { kind: "dash", dist: 3.2, buff: ["sneak", 90] } },
  openhand: { name: "밀쳐 차기", note: "걷어차서 멀리 밀어낸다", cool: 5 * S, len: 20, hit: 8, glyph: "fist", tint: "#f0c878", form: { kind: "strike", n: 1, extra: [1, 6], push: 2.4 } },
  flurry: { name: "연타", note: "눈 깜짝할 사이에 세 번 때린다", cost: "ki", cool: 0, len: 22, hit: 5, glyph: "fist", tint: "#ffe08a", form: { kind: "strike", n: 3 } },
  wind: { name: "바람 걸음", note: "바람처럼 멀리 미끄러져 간다", level: 2, cost: "ki", cool: 3 * S, len: 8, hit: 1, glyph: "dash", tint: "#a8e0d0", form: { kind: "dash", dist: 4.4 } },
  // ---- 자연과 사냥
  hail: { name: "가시 화살", note: "맞은 자리에서 가시가 사방으로 터진다", cost: "slot", cool: 3 * S, len: 26, hit: 15, glyph: "arrows", tint: "#a8c860", form: { kind: "bolt", n: 1, dice: [1, 8], plus: "mod", type: "물리", look: "thorn", burst: { r: 1.5, dice: [1, 10], type: "물리", save: "dex" } } },
  ensnare: { name: "휘감는 일격", note: "덩굴이 돋아 상대를 묶는다", cost: "slot", cool: 6 * S, len: 26, hit: 15, focus: true, glyph: "vine", tint: "#7ab04a", form: { kind: "bolt", n: 1, dice: [1, 8], plus: "mod", type: "물리", look: "thorn", buff: ["held", 4 * S] } },
  mark: { name: "사냥꾼의 표식", note: "표식을 새긴 적에게 1d6을 더 준다", cost: "slot", cool: 0, len: 8, hit: 4, focus: true, glyph: "eye", tint: "#d8c060", form: { kind: "buff", buff: "mark", ticks: 60 * S, range: 10, foe: true } },
  whip: { name: "가시 채찍", note: "덩굴로 후려쳐 끌어당긴다", cool: 3 * S, len: 22, hit: 10, glyph: "vine", tint: "#8cc050", form: { kind: "burst", range: 6, r: 0.8, dice: [1, 6], type: "물리", save: "str", pull: 2, one: true, fx: "nature/vine-whip" } },
  entangle: { name: "얽어매기", note: "풀과 덩굴이 자라나 범위 안의 적을 묶는다", cost: "slot", cool: 6 * S, len: 24, hit: 14, focus: true, glyph: "vine", tint: "#5c9a3c", form: { kind: "burst", range: 8, r: 2, dice: null, type: "물리", save: "str", buff: ["held", 5 * S], fx: "nature/root-snare" } },
  thunderwave: { name: "천둥파", note: "우레가 둘레를 밀쳐 낸다", cost: "slot", cool: 4 * S, len: 22, hit: 12, glyph: "wave", tint: "#9ab8f0", form: { kind: "ring", r: 2.4, dice: [2, 8], type: "천둥", save: "con", push: 2.2, fx: "lightning/thunderclap" } },
  // ---- 신성
  smite: { name: "신성한 강타", note: "다음 근접 공격에 광휘 피해 2d8을 싣는다", cost: "slot", cool: 1 * S, len: 8, hit: 4, glyph: "sun", tint: "#ffd25e", form: { kind: "buff", buff: "smite", ticks: 15 * S } },
  faith: { name: "신앙의 방패", note: "30초 동안 방어도 +2", cost: "slot", cool: 2 * S, len: 16, hit: 8, focus: true, glyph: "shield", tint: "#ffe8a0", form: { kind: "buff", buff: "faith", ticks: 30 * S, range: 6 } },
  layhands: { name: "치유의 손길", note: "모아 둔 힘으로 상처를 덮는다. 휴식마다 레벨의 다섯 배까지", cost: 1, cool: 0, len: 16, hit: 8, glyph: "heart", tint: "#ffe08a", form: { kind: "heal", range: 3, dice: [0, 1], plus: "level", pool: true } },
  sacredflame: { name: "신성한 불꽃", note: "하늘의 불이 적 하나에게 내린다. 엄폐가 소용없다", cool: 2 * S, len: 22, hit: 12, glyph: "sun", tint: "#fff0b0", form: { kind: "burst", range: 9, r: 0.8, dice: [1, 8], type: "광휘", save: "dex", one: true, none: true, fx: "holy/smite" } },
  guiding: { name: "인도하는 화살", note: "빛의 화살. 맞은 적은 다음 공격에 약해진다", cost: "slot", cool: 2 * S, len: 24, hit: 13, glyph: "arrows", tint: "#ffd25e", form: { kind: "bolt", n: 1, dice: [4, 6], type: "광휘", look: "holy", buff: ["guided", 6 * S] } },
  bless: { name: "축복", note: "일행의 공격과 내성에 1d4를 더한다", cost: "slot", cool: 2 * S, len: 20, hit: 10, focus: true, glyph: "star", tint: "#ffe8a0", form: { kind: "buff", buff: "bless", ticks: 40 * S, party: true } },
  healingword: { name: "치유의 단어", note: "말 한마디로 1d4+주문 능력치를 회복시킨다", cost: "slot", cool: 0, len: 10, hit: 5, glyph: "heart", tint: "#96e070", form: { kind: "heal", range: 9, dice: [1, 4], plus: "mod" } },
  // ---- 말과 노래
  mockery: { name: "신랄한 조롱", note: "정신을 할퀴고, 다음 공격을 서툴게 만든다", cool: 2 * S, len: 20, hit: 10, glyph: "note", tint: "#d890e0", form: { kind: "burst", range: 9, r: 0.8, dice: [1, 4], type: "정신", save: "wis", one: true, none: true, buff: ["taunt", 5 * S], fx: "impacts/hit-flash" } },
  whispers: { name: "불협화음의 속삭임", note: "머릿속에 끔찍한 선율이 울려 뒷걸음치게 한다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "note", tint: "#a868d0", form: { kind: "burst", range: 9, r: 0.8, dice: [3, 6], type: "정신", save: "wis", one: true, push: 2, fx: "shadow/hex-sigil" } },
  inspire: { name: "고무", note: "30초 동안 공격과 내성에 1d6을 더한다", cost: 3, cool: 0, len: 12, hit: 6, glyph: "star", tint: "#f0a0d0", form: { kind: "buff", buff: "inspire", ticks: 30 * S, range: 9 } },
  // ---- 비전
  missile: { name: "마법 화살", note: "빗나가지 않는 화살 셋", cost: "slot", cool: 2 * S, len: 22, hit: 12, glyph: "arrows", tint: "#b090ff", form: { kind: "bolt", n: 3, dice: [1, 4], plus: 1, type: "역장", look: "dart", speed: 9, sure: true } },
  grease: { name: "기름칠", note: "바닥에 기름이 번진다. 미끄럽고, 불이 붙는다", cost: "slot", cool: 5 * S, len: 22, hit: 12, glyph: "drop", tint: "#a08850", form: { kind: "burst", range: 8, r: 2, dice: null, type: "물리", save: "dex", patch: { kind: "oil", left: 40 * S }, fx: "alles/dust-big" } },
  iceknife: { name: "얼음 칼", note: "박힌 얼음이 터지며 둘레를 얼린다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "snow", tint: "#8cd4f8", form: { kind: "bolt", n: 1, dice: [1, 10], type: "물리", look: "frost", burst: { r: 1.6, dice: [2, 6], type: "냉기", save: "dex" } } },
  shield: { name: "방패 주문", note: "6초 동안 방어도 +5", cost: "slot", cool: 0, len: 6, hit: 1, glyph: "shield", tint: "#90b8ff", form: { kind: "buff", buff: "shield", ticks: 6 * S } },
  misty: { name: "안개 걸음", note: "은빛 안개로 흩어져 다른 자리에 나타난다", level: 3, cost: "slot", cool: 4 * S, len: 8, hit: 4, glyph: "dash", tint: "#c0d0f8", form: { kind: "dash", dist: 5.5, blink: true } },
  burning: { name: "불타는 손길", note: "부채꼴로 불길을 뿜는다. 기름에 옮겨붙는다", cost: "slot", cool: 3 * S, len: 24, hit: 12, glyph: "flame", tint: "#ff8a2a", form: { kind: "cone", r: 3, arc: 0.7, dice: [3, 6], type: "불", save: "dex", fx: "fire/fire-breath" } },
  chaosbolt: { name: "혼돈 화살", note: "무엇이 날아갈지는 쏘아 봐야 안다", cost: "slot", cool: 2 * S, len: 24, hit: 13, glyph: "star", tint: "#f070c0", form: { kind: "bolt", n: 1, dice: [3, 8], type: "역장", look: "chaos" } },
  witchbolt: { name: "마녀의 번개", note: "가리킨 적에게 번개가 꽂힌다. 물을 타고 흐른다", cost: "slot", cool: 3 * S, len: 24, hit: 13, glyph: "bolt", tint: "#9ed8ff", form: { kind: "burst", range: 9, r: 0.9, dice: [2, 12], type: "번개", save: "dex", one: true, fx: "lightning/lightning-strike" } },
  gust: { name: "폭풍의 발걸음", note: "돌풍을 타고 물러난다", cool: 0, len: 8, hit: 1, glyph: "dash", tint: "#a8c8f0", form: { kind: "dash", dist: 3 } },
  hadar: { name: "하다르의 팔", note: "검은 촉수가 둘레를 휘젓는다", cost: "slot", cool: 3 * S, len: 24, hit: 12, glyph: "claw", tint: "#8a60c0", form: { kind: "ring", r: 2.2, dice: [2, 6], type: "사령", save: "str", push: 0.6, fx: "shadow/shadow-tendrils" } },
  rebuke: { name: "지옥의 질책", note: "가리킨 적을 지옥불로 휘감는다", cost: "slot", cool: 3 * S, len: 20, hit: 10, glyph: "flame", tint: "#e84830", form: { kind: "burst", range: 9, r: 0.9, dice: [2, 10], type: "불", save: "dex", one: true, fx: "fire/flame-pillar" } },
  hex: { name: "주술", note: "저주한 적에게 1d6을 더 준다", cost: "slot", cool: 0, len: 8, hit: 4, focus: true, glyph: "eye", tint: "#a860d0", form: { kind: "buff", buff: "mark", ticks: 60 * S, range: 10, foe: true } },
  // ---- 종족
  breath: { name: "브레스", note: "앞으로 용의 불길을 뿜는다. 휴식마다 한 번", cost: 1, cool: 0, len: 26, hit: 12, glyph: "flame", tint: "#e0a040", form: { kind: "cone", r: 3, arc: 0.6, dice: [2, 6], type: "불", save: "dex", fx: "fire/fire-breath" } },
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
  /** 레벨 1, 2, 3에서의 주문 슬롯과 기. */
  slots?: [number, number, number];
  ki?: [number, number, number];
  skills: SkillId[];
  bonus: SkillId;
  /** 레벨이 올라 저절로 얻는 것. */
  gains: Record<number, { name: string; note: string }>;
  /** 옷의 색: [윗옷, 목도리]. */
  colors: [string, string];
}
const ab = (str: number, dex: number, con: number, int: number, wis: number, cha: number): Abils => ({ str, dex, con, int, wis, cha });
const MORE = { name: "주문 슬롯 +1", note: "휴식 사이에 주문을 한 번 더 쓴다" };
export const CLASSES: Record<ClassId, ClassDef> = {
  fighter: {
    name: "파이터", note: "모든 무기와 갑옷을 다룬다. 단단하고 치우침이 없어 처음 하기에 좋다.", die: 10, main: "str", saves: ["str", "con"], armor: 3, weapons: "martial",
    base: ab(15, 12, 14, 8, 13, 10), boost: ["str", "con"], gear: { weapon: "longsword", armor: "chain" }, skills: ["cleave", "surge"], bonus: "secondwind",
    gains: { 2: { name: "행동 연쇄", note: SKILLS.surge.note }, 3: { name: "향상된 치명타", note: "20면체에서 19가 나와도 치명타다" } }, colors: ["#3d6f92", "#bb3f2e"],
  },
  barbarian: {
    name: "바바리안", note: "분노로 싸운다. 갑옷 없이도 버티고, 한 방이 무겁다.", die: 12, main: "str", saves: ["str", "con"], armor: 2, weapons: "martial",
    base: ab(15, 13, 15, 8, 12, 8), boost: ["str", "con"], gear: { weapon: "greataxe", armor: null }, skills: ["reckless"], bonus: "rage",
    gains: { 2: { name: "위험 감지", note: "민첩 내성에 유리함" }, 3: { name: "광란", note: "분노하는 동안 공격이 빨라진다" } }, colors: ["#8a5a3a", "#6a4a34"],
  },
  rogue: {
    name: "로그", note: "빈틈을 노린다. 숨어들어 뒤에서 찌를 때 가장 무섭다.", die: 8, main: "dex", saves: ["dex", "int"], armor: 1, weapons: "light",
    base: ab(8, 15, 14, 12, 13, 10), boost: ["dex", "con"], gear: { weapon: "shortsword", armor: "leather" }, skills: ["knife", "smoke"], bonus: "cunning",
    gains: { 2: { name: "연막", note: SKILLS.smoke.note }, 3: { name: "깊은 암습", note: "암습 피해가 2d6이 된다" } }, colors: ["#3c4048", "#4a3a5c"],
  },
  ranger: {
    name: "레인저", note: "활로 멀리서 싸우고, 덩굴과 가시를 부린다.", die: 10, main: "dex", cast: "wis", saves: ["str", "dex"], armor: 2, weapons: "martial",
    base: ab(12, 15, 14, 8, 14, 8), boost: ["dex", "wis"], gear: { weapon: "longbow", armor: "leather" }, slots: [2, 2, 3], skills: ["hail", "ensnare"], bonus: "mark",
    gains: { 2: { name: "활쏘기", note: "활의 명중 +2" }, 3: MORE }, colors: ["#4c6a3c", "#7a6a3a"],
  },
  paladin: {
    name: "팔라딘", note: "맹세의 힘을 칼에 싣는다. 단단하고, 스스로 상처를 덮는다.", die: 10, main: "str", cast: "cha", saves: ["wis", "cha"], armor: 3, weapons: "martial",
    base: ab(15, 10, 14, 8, 10, 14), boost: ["str", "cha"], gear: { weapon: "longsword", armor: "chain" }, slots: [2, 2, 3], skills: ["smite", "faith"], bonus: "layhands",
    gains: { 2: { name: "방어 전투법", note: "방어도 +1" }, 3: MORE }, colors: ["#c8c0a8", "#c09030"],
  },
  cleric: {
    name: "클레릭", note: "신의 힘을 빌려 빛으로 태우고 상처를 고친다.", die: 8, main: "str", cast: "wis", saves: ["wis", "cha"], armor: 2, weapons: "simple",
    base: ab(13, 10, 14, 8, 15, 12), boost: ["wis", "con"], gear: { weapon: "mace", armor: "scale" }, slots: [2, 3, 4], skills: ["sacredflame", "guiding", "bless"], bonus: "healingword",
    gains: { 2: MORE, 3: MORE }, colors: ["#e0d8c4", "#d8a83c"],
  },
  druid: {
    name: "드루이드", note: "덩굴로 묶고 끌어당기며 싸움터를 주무른다.", die: 8, main: "wis", cast: "wis", saves: ["int", "wis"], armor: 1, weapons: "simple",
    base: ab(10, 14, 14, 10, 15, 8), boost: ["wis", "con"], gear: { weapon: "staff", armor: "leather" }, slots: [2, 3, 4], skills: ["whip", "entangle", "thunderwave"], bonus: "healingword",
    gains: { 2: MORE, 3: MORE }, colors: ["#6a7a48", "#8a5a30"],
  },
  bard: {
    name: "바드", note: "말과 노래로 적을 흔들고 일행을 북돋운다.", die: 8, main: "dex", cast: "cha", saves: ["dex", "cha"], armor: 1, weapons: "light",
    base: ab(8, 14, 14, 10, 10, 15), boost: ["cha", "dex"], gear: { weapon: "rapier", armor: "leather" }, slots: [2, 3, 4], skills: ["mockery", "whispers", "thunderwave"], bonus: "inspire",
    gains: { 2: MORE, 3: MORE }, colors: ["#8a3a62", "#d8a83c"],
  },
  monk: {
    name: "몽크", note: "맨손과 맨몸으로 싸운다. 빠르고, 쉴 새 없이 때린다.", die: 8, main: "dex", saves: ["str", "dex"], armor: 0, weapons: "simple",
    base: ab(12, 15, 13, 8, 15, 8), boost: ["dex", "wis"], gear: { weapon: "fists", armor: null }, ki: [2, 2, 3], skills: ["openhand", "wind"], bonus: "flurry",
    gains: { 2: { name: "빠른 걸음", note: "걸음이 1.15배 빨라진다" }, 3: { name: "기 +1", note: "휴식 사이에 기를 한 번 더 쓴다" } }, colors: ["#c88a3c", "#7a2c2c"],
  },
  wizard: {
    name: "위저드", note: "불을 쏘고 기름을 깔고 얼린다. 몸은 약하고 수는 많다.", die: 6, main: "int", cast: "int", saves: ["int", "wis"], armor: 0, weapons: "simple",
    base: ab(8, 14, 14, 15, 12, 8), boost: ["int", "con"], gear: { weapon: "firewand", armor: "robe" }, slots: [2, 3, 4], skills: ["missile", "grease", "iceknife", "misty"], bonus: "shield",
    gains: { 2: MORE, 3: { name: "안개 걸음", note: SKILLS.misty.note } }, colors: ["#3c4a8a", "#6c7cc0"],
  },
  sorcerer: {
    name: "소서러", note: "피에 흐르는 마법을 쏟아 낸다. 가까이에서 터뜨리고 바람을 타고 빠진다.", die: 6, main: "cha", cast: "cha", saves: ["con", "cha"], armor: 0, weapons: "simple",
    base: ab(8, 14, 15, 10, 10, 14), boost: ["cha", "con"], gear: { weapon: "frostorb", armor: "robe" }, slots: [2, 3, 4], skills: ["burning", "witchbolt", "chaosbolt"], bonus: "gust",
    gains: { 2: MORE, 3: MORE }, colors: ["#7a2c3c", "#d86a3c"],
  },
  warlock: {
    name: "워락", note: "계약으로 얻은 힘을 쏜다. 슬롯은 적지만 휴식마다 모두 돌아온다.", die: 8, main: "cha", cast: "cha", saves: ["wis", "cha"], armor: 1, weapons: "simple",
    base: ab(8, 14, 14, 10, 10, 15), boost: ["cha", "con"], gear: { weapon: "pactrod", armor: "leather" }, slots: [2, 2, 3], skills: ["hadar", "rebuke"], bonus: "hex",
    gains: { 2: { name: "고통의 방출", note: "섬뜩한 방출의 피해에 매력 보정을 더한다" }, 3: MORE }, colors: ["#46305c", "#8a4ac0"],
  },
};
