// 레벨이 오르며 자라는 것 (docs/design.md 5장): 클래스마다의 특성, 3레벨에 고르는 길(서브클래스), 네 레벨마다 고르는 단련(능력치나 재주).
// 특성은 숫자(Perks)로만 적는다. 그 숫자를 쓰는 곳은 items.ts(sheetOf), fight.ts, cast.ts다.

import { CLASSES, type ClassId, type DmgType, type SkillId, SKILLS } from "./classes";
import { ABILS, type Abil, type Hero, type SkillName } from "./hero";

/** 주인공과 동료가 닿을 수 있는 가장 높은 레벨. 막이나 지역마다의 상한은 없다. */
export const MAX_LEVEL = 12;
/** 이 레벨부터 길을 고른다. */
export const PATH_LEVEL = 3;
/** 능력치는 단련으로 여기까지 오른다. */
export const ABIL_MAX = 20;

/** 특성이 주는 숫자. 여러 특성의 값은 더해진다. 켜고 끄는 것은 0이 아니면 켜진 것이다. */
export interface Perks {
  // ---- 무기
  /** 무기의 명중과 피해. bow는 활의 명중. */
  hit: number;
  dmg: number;
  bow: number;
  /** 치명타가 나는 눈을 이만큼 넓힌다. critDice는 치명타에 더 굴리는 무기 주사위. */
  crit: number;
  critDice: number;
  /** 한 번 휘두르거나 쏠 때 잇달아 때리는 수 (추가 공격). */
  twin: number;
  /** 스치면 곧바로 한 번 더 때린다. */
  again: number;
  /** 무기에 실리는 것: 광휘 1d8, 독 1d6, 다친 적에게 1d8. */
  brand: number;
  venom: number;
  prey: number;
  /** 맨손의 주사위 면을 이만큼 키운다. */
  fists: number;
  /** 무거운 무기와 활의 피해. */
  great: number;
  sharp: number;
  /** 지팡이와 수정의 주사위 (캔트립). */
  cantrip: number;
  // ---- 암습
  /** 암습의 주사위 수. */
  sneak: number;
  /** 일행이 붙은 적, 저와 단둘이 맞선 적에게도 암습한다. */
  flank: number;
  duel: number;
  /** 아직 저를 치지 않은 적에게는 유리함을 받고, 방심한 적에게는 반드시 치명타다. */
  ambush: number;
  // ---- 버티기
  ac: number;
  /** 레벨마다 더 오르는 체력. */
  hp: number;
  saves: number;
  /** 곁의 일행까지 내성에 매력 보정을 더한다. */
  aura: number;
  /** 겁먹거나 멍해지지 않는다. bold는 분노하는 동안만. */
  calm: number;
  bold: number;
  /** 민첩 내성에 성공하면 다치지 않고, 지면 절반만 다친다. */
  evade: number;
  /** 물리 피해를 맞을 때마다 이만큼 덜 받는다. */
  tough: number;
  /** 받아치면 곧바로 되받아친다. */
  riposte: number;
  /** 맞으면 때린 상대도 다친다 (정신 1d8). */
  retaliate: number;
  /** 쓰러질 피해를 한 번 버틴다 (휴식마다). */
  last: number;
  /** 기름, 얼음, 덩굴에 발이 묶이지 않는다. */
  sure: number;
  // ---- 분노
  fury: number;
  rageDmg: number;
  rageAll: number;
  ragePace: number;
  /** 분노한 자신과 맞붙은 적을 일행이 유리하게 때린다. */
  wolves: number;
  // ---- 주문
  /** 주문의 명중과 난이도, 주문이 주는 피해. power면 주문 피해에 주문 보정을 더한다. */
  magic: number;
  spell: number;
  power: number;
  /** 제 주문의 폭발이 일행을 비켜 간다. */
  sculpt: number;
  /** 회복에 더하는 값. fullHeal이면 주사위의 가장 높은 눈으로 회복한다. */
  heal: number;
  fullHeal: number;
  /** 남을 고치면 저도 회복한다. */
  kindred: number;
  /** 슬롯을 쓸 때마다 보호막이 선다. wardMates면 곁의 일행도 절반을 받는다. */
  ward: number;
  wardMates: number;
  /** 적을 쓰러뜨리면 보호막을 얻는다. */
  reap: number;
  /** 치명타를 맞은 적이 겁먹는다. */
  dread: number;
  /** 둘레의 적이 2초마다 이만큼의 d6 독 피해를 받는다. */
  spores: number;
  /** 주문을 쓴 뒤의 첫 무기 공격이 유리함을 받는다. */
  battle: number;
  /** 고무를 받은 일행은 피해에도 1d6을 더한다. */
  anthem: number;
  /** 다시 쓰는 시간이 줄어든다 (0.2면 20%). */
  quick: number;
  focus: number;
  slots: number;
  ki: number;
  /** 짧은 휴식에 슬롯이 모두 돌아온다. */
  renew: number;
  /** 횟수를 세는 기술의 횟수. */
  uses: number;
  // ---- 몸놀림과 눈
  pace: number;
  /** 스태미나를 덜 쓴다 (0.1이면 10%). */
  ease: number;
  init: number;
  /** 근접에 맞은 적이 느려진다. */
  hinder: number;
  /** 연타가 밀치고 넘어뜨린다. */
  tumble: number;
  brawn: number;
  stealth: number;
  seek: number;
  /** 말로 하는 판정, 알아보는 판정, 모든 판정. */
  face: number;
  wit: number;
  jack: number;
  /** 숙련한 판정에서 10보다 낮은 눈은 10으로 친다. */
  reliable: number;
  /** 1이나 2가 나오면 한 번 다시 굴린다. */
  luck: number;
  // ---- 목록
  /** 절반만 받는 피해. */
  resist: DmgType[];
  /** 숙련이 두 배인 기술. */
  expert: SkillName[];
}
const NONE: Perks = {
  hit: 0, dmg: 0, bow: 0, crit: 0, critDice: 0, twin: 0, again: 0, brand: 0, venom: 0, prey: 0, fists: 0, great: 0, sharp: 0, cantrip: 0, sneak: 0, flank: 0, duel: 0, ambush: 0, ac: 0, hp: 0, saves: 0, aura: 0, calm: 0, bold: 0, evade: 0,
  tough: 0, riposte: 0, retaliate: 0, last: 0, sure: 0, fury: 0, rageDmg: 0, rageAll: 0, ragePace: 0, wolves: 0, magic: 0, spell: 0, power: 0, sculpt: 0, heal: 0, fullHeal: 0, kindred: 0, ward: 0, wardMates: 0, reap: 0, dread: 0, spores: 0,
  battle: 0, anthem: 0, quick: 0, focus: 0, slots: 0, ki: 0, renew: 0, uses: 0, pace: 0, ease: 0, init: 0, hinder: 0, tumble: 0, brawn: 0, stealth: 0, seek: 0, face: 0, wit: 0, jack: 0, reliable: 0, luck: 0, resist: [], expert: [],
};
export const NO_PERKS: Perks = NONE;

/** 어느 레벨에 저절로 얻는 것 하나. */
export interface Gain {
  name: string;
  note: string;
  learn?: SkillId;
  perk?: Partial<Perks>;
}
type Steps = Record<number, Gain[]>;
const learn = (id: SkillId): Gain => ({ name: SKILLS[id].name, note: SKILLS[id].note, learn: id });
const has = (name: string, note: string, perk: Partial<Perks>): Gain => ({ name, note, perk });
const TWIN = has("추가 공격", "휘두를 때마다 한 번 더 때린다", { twin: 1 });
const BRIGHTER = (n: string) => has("더 밝은 캔트립", `${n}의 피해 주사위가 하나 는다`, { cantrip: 1 });

/** 클래스마다 레벨이 오르며 얻는 것. 길과 단련은 여기에 적지 않는다. */
export const GAINS: Record<ClassId, Steps> = {
  fighter: {
    2: [learn("surge")], 5: [TWIN], 9: [has("불굴", "모든 내성 +2. 쓰러질 피해를 휴식마다 한 번 버틴다", { saves: 2, last: 1 })],
    11: [has("추가 공격 (둘)", "휘두를 때마다 두 번 더 때린다", { twin: 1 })],
  },
  barbarian: {
    2: [has("위험 감지", "민첩 내성에 유리함", {})], 5: [TWIN, has("빠른 걸음", "걸음이 10% 빨라진다", { pace: 0.1 })],
    7: [has("야성의 본능", "우선권 +5, 지각 +2", { init: 5, seek: 2 })], 9: [has("잔혹한 치명타", "치명타에 무기 주사위를 하나 더 굴리고, 분노의 피해가 +1", { critDice: 1, rageDmg: 1 })],
    11: [has("끈질긴 분노", "쓰러질 피해를 휴식마다 한 번 버틴다", { last: 1 })],
  },
  rogue: {
    2: [learn("smoke")], 3: [has("깊어지는 암습", "두 레벨마다 암습의 주사위가 하나 는다", {})], 5: [has("틈 읽기", "일행이 붙은 적에게도 암습한다", { flank: 1 })],
    6: [has("전문가", "은신, 손재주, 지각의 숙련이 두 배가 된다", { expert: ["은신", "손재주", "지각"] })], 7: [has("회피", "폭발을 피하면 다치지 않고, 맞아도 절반이다", { evade: 1 })],
    11: [has("확실한 재주", "숙련한 판정에서 10보다 낮은 눈은 10으로 친다", { reliable: 1 })],
  },
  ranger: {
    2: [has("활쏘기", "활의 명중 +2", { bow: 2 })], 5: [has("추가 공격", "쏠 때마다 화살 하나를 더 건다", { twin: 1 })], 6: [has("숲의 발", "걸음이 10% 빨라지고, 덩굴과 얼음에 발이 묶이지 않는다", { pace: 0.1, sure: 1 })],
    9: [learn("volley")], 10: [has("자연의 위장", "은신 +4", { stealth: 4 })],
  },
  paladin: {
    2: [has("방어 전투법", "방어도 +1", { ac: 1 })], 5: [TWIN], 6: [has("수호의 오라", "자신과 곁의 일행이 내성에 매력 보정을 더한다", { aura: 1 })],
    9: [learn("crusade")], 10: [has("용기의 오라", "겁먹거나 멍해지지 않는다", { calm: 1 })], 11: [has("향상된 강타", "무기에 언제나 광휘 피해 1d8이 붙는다", { brand: 1 })],
  },
  cleric: {
    2: [learn("turn")], 3: [learn("spiritweapon")], 5: [learn("guardians")], 7: [learn("massheal")], 8: [has("신성한 일격", "무기에 광휘 피해 1d8이 붙는다", { brand: 1 })], 9: [learn("flamestrike")], 11: [learn("greatheal")],
  },
  druid: {
    3: [learn("moonbeam")], 5: [learn("calllightning")], 7: [learn("icestorm")], 8: [has("자연의 일격", "무기에 독 피해 1d6이 붙는다", { venom: 1 })], 9: [learn("swarm")], 11: [learn("sunbeam")],
  },
  bard: {
    2: [has("만물박사", "익히지 않은 판정에 +1", { jack: 1 })], 3: [learn("shatter")], 5: [learn("pattern"), has("샘솟는 영감", "횟수를 세는 기술을 한 번씩 더 쓴다", { uses: 1 })], 7: [learn("massheal")], 9: [has("달변", "말로 하는 판정 +2", { face: 2 })], 11: [learn("dirge")],
  },
  monk: {
    2: [learn("wind"), has("빠른 걸음", "걸음이 15% 빨라진다", { pace: 0.15 })], 5: [learn("stunning"), has("추가 공격", "휘두를 때마다 한 번 더 때린다", { twin: 1 })], 7: [has("회피와 고요", "폭발을 흘려보내고, 겁먹거나 멍해지지 않는다", { evade: 1, calm: 1 })],
    8: [has("단련된 주먹", "맨손의 주사위가 커진다", { fists: 2 })], 9: [has("물 위의 걸음", "걸음이 10% 더 빨라진다", { pace: 0.1 })], 10: [has("맑은 몸", "독을 절반만 받고, 모든 내성 +1", { resist: ["독"], saves: 1 })],
  },
  wizard: {
    2: [has("비전 회복", "짧은 휴식에 주문 슬롯이 모두 돌아온다", { renew: 1 })], 3: [learn("misty")], 5: [learn("fireball"), BRIGHTER("지팡이")], 7: [learn("icestorm")], 9: [learn("coldcone")], 11: [learn("disintegrate"), BRIGHTER("지팡이")],
  },
  sorcerer: {
    2: [has("마법의 샘", "주문 슬롯 +1", { slots: 1 })], 3: [has("가속된 주문", "기술을 다시 쓰기까지의 시간이 30% 줄어든다", { quick: 0.3 })], 5: [learn("lightning"), BRIGHTER("수정")], 7: [learn("firewall")], 9: [learn("coldcone")], 11: [learn("chain"), BRIGHTER("수정")],
  },
  warlock: {
    2: [has("고통의 방출", "섬뜩한 방출의 피해에 매력 보정을 더한다", {})], 5: [learn("hunger"), has("두 줄기 방출", "방출이 한 줄기 더 나간다", { twin: 1 })], 7: [learn("blight")], 9: [learn("shackle")],
    11: [learn("deathcircle"), has("세 줄기 방출", "방출이 한 줄기 더 나간다", { twin: 1 })],
  },
};

export type PathId =
  | "champion" | "battlemaster" | "berserker" | "totem" | "assassin" | "swashbuckler" | "hunter" | "gloom" | "devotion" | "vengeance" | "life" | "war" | "land" | "spores"
  | "lore" | "valor" | "openhand" | "shadow" | "evoker" | "abjurer" | "dragon" | "wild" | "fiend" | "oldone";
export interface Path {
  cls: ClassId;
  name: string;
  note: string;
  gains: Steps;
}
export const PATHS: Record<PathId, Path> = {
  champion: {
    cls: "fighter", name: "챔피언", note: "군더더기 없이 강해진다. 칼이 더 자주 깊이 들어간다.",
    gains: { 3: [has("향상된 치명타", "19가 나와도 치명타다", { crit: 1 })], 7: [has("비범한 체력", "밀기와 운동 +2, 스태미나를 20% 덜 쓴다", { brawn: 2, ease: 0.2 })], 10: [has("우월한 치명타", "18이 나와도 치명타다", { crit: 1 })] },
  },
  battlemaster: {
    cls: "fighter", name: "배틀 마스터", note: "싸움을 읽는다. 넘어뜨리고, 되받아치고, 일행을 부린다.",
    gains: { 3: [learn("legsweep"), has("되받아치기", "받아치기에 성공하면 곧바로 되받아친다", { riposte: 1 })], 7: [learn("rally")], 10: [has("원숙한 기량", "횟수를 세는 기술을 한 번씩 더 쓴다", { uses: 1 })] },
  },
  berserker: {
    cls: "barbarian", name: "광전사의 길", note: "분노에 몸을 맡긴다. 빠르고, 멈추지 않는다.",
    gains: { 3: [has("광란", "분노하는 동안 공격이 20% 빨라진다", { fury: 0.2 })], 6: [has("분별없는 분노", "분노하는 동안 겁먹거나 멍해지지 않는다", { bold: 1 })], 10: [learn("menace")] },
  },
  totem: {
    cls: "barbarian", name: "토템 전사의 길", note: "곰과 늑대와 독수리가 곁에 선다. 일행의 방패가 된다.",
    gains: { 3: [has("곰의 정기", "분노하는 동안 정신 피해가 아닌 모든 피해를 절반만 받는다", { rageAll: 1 })], 6: [has("늑대의 정기", "분노한 자신과 맞붙은 적을 일행이 유리하게 때린다", { wolves: 1 })], 10: [has("독수리의 정기", "분노하는 동안 걸음이 25% 빨라진다", { ragePace: 0.25 })] },
  },
  assassin: {
    cls: "rogue", name: "암살자", note: "싸움은 시작하기 전에 끝낸다.",
    gains: { 3: [has("급습", "아직 싸울 태세가 아닌 적에게는 유리함을 받고, 방심한 적은 반드시 치명타로 찌른다", { ambush: 1, stealth: 1 })], 9: [has("독 바른 날", "무기에 독 피해 1d6이 붙는다", { venom: 1 })] },
  },
  swashbuckler: {
    cls: "rogue", name: "결투가", note: "숨지 않는다. 마주 서서 웃으며 찌른다.",
    gains: { 3: [has("화려한 발놀림", "단둘이 맞선 적에게도 암습한다. 우선권 +3", { duel: 1, init: 3 })], 9: [has("한 수 위", "방어도 +1. 받아치기에 성공하면 곧바로 되받아친다", { ac: 1, riposte: 1 })] },
  },
  hunter: {
    cls: "ranger", name: "사냥꾼", note: "상처 입은 사냥감을 놓치지 않는다.",
    gains: { 3: [has("거상 사냥", "이미 다친 적에게 1d8을 더 준다", { prey: 1 })], 7: [has("사냥꾼의 방비", "방어도 +1, 모든 내성 +1", { ac: 1, saves: 1 })], 11: [has("세 갈래 화살", "쏠 때마다 화살 하나를 더 건다", { twin: 1 })] },
  },
  gloom: {
    cls: "ranger", name: "어스름 추적자", note: "어둠이 먼저 알아보는 사람. 첫 화살이 싸움을 정한다.",
    gains: { 3: [has("매복자의 첫 화살", "아직 싸울 태세가 아닌 적에게는 유리함을 받는다. 은신 +2, 우선권 +3", { ambush: 1, stealth: 2, init: 3 })], 7: [has("강철 정신", "겁먹거나 멍해지지 않는다", { calm: 1 })], 11: [has("추적자의 연사", "스치면 곧바로 한 번 더 쏜다", { again: 1 })] },
  },
  devotion: {
    cls: "paladin", name: "헌신의 맹세", note: "약속을 지키는 기사. 빛이 칼과 일행을 감싼다.",
    gains: { 3: [learn("sacredweapon")], 7: [has("헌신의 빛", "방어도 +1. 회복이 3만큼 커진다", { ac: 1, heal: 3 })] },
  },
  vengeance: {
    cls: "paladin", name: "복수의 맹세", note: "죄지은 자를 끝까지 쫓는다.",
    gains: { 3: [learn("vow")], 7: [has("가차없는 추격", "걸음이 10% 빨라지고, 근접에 맞은 적이 느려진다", { pace: 0.1, hinder: 1 })] },
  },
  life: {
    cls: "cleric", name: "생명 권역", note: "살리는 일에 신의 힘을 쏟는다.",
    gains: { 3: [has("생명의 사도", "회복이 4만큼 커진다", { heal: 4 })], 6: [has("축복받은 치유자", "남을 치유하면 자신도 조금 회복한다", { kindred: 1 })], 10: [has("지고의 치유", "회복 주사위가 언제나 가장 높은 눈이 된다", { fullHeal: 1 })] },
  },
  war: {
    cls: "cleric", name: "전쟁 권역", note: "신의 이름으로 앞장선다.",
    gains: { 3: [has("전쟁 사제", "무기의 명중 +1, 피해 +2, 방어도 +1", { hit: 1, dmg: 2, ac: 1 })], 6: [has("전쟁신의 일격", "휘두를 때마다 한 번 더 때린다", { twin: 1 })], 10: [has("전투의 화신", "물리 피해를 맞을 때마다 3 덜 받는다", { tough: 3 })] },
  },
  land: {
    cls: "druid", name: "땅의 회합", note: "땅에서 힘을 길어 올린다. 주문이 마르지 않는다.",
    gains: { 3: [has("자연의 회복", "짧은 휴식에 주문 슬롯이 모두 돌아온다", { renew: 1 })], 6: [has("땅의 걸음", "덩굴과 얼음에 발이 묶이지 않고, 주문 슬롯 +1", { sure: 1, slots: 1 })], 10: [has("자연의 가호", "독을 절반만 받고, 모든 내성 +1", { resist: ["독"], saves: 1 })] },
  },
  spores: {
    cls: "druid", name: "포자의 회합", note: "썩는 것에서 자라는 것을 본다. 곁에 있는 적부터 시든다.",
    gains: { 3: [has("포자의 고리", "주위의 적이 2초마다 1d6 독 피해를 받는다", { spores: 1 })], 6: [has("곰팡이의 몸", "체력이 레벨마다 1씩 더 오르고, 독을 절반만 받는다", { hp: 1, resist: ["독"] })], 10: [has("퍼지는 포자", "포자의 고리가 2d6이 된다", { spores: 1 })] },
  },
  lore: {
    cls: "bard", name: "전승 학회", note: "모르는 이야기가 없다. 남의 마법도 이야기로 배운다.",
    gains: { 3: [has("박식", "말로 하는 판정과 알아보는 판정 +2", { face: 2, wit: 2 })], 6: [{ ...learn("fireball"), name: "마법의 비밀: 화염구" }], 10: [has("절묘한 말솜씨", "주문의 명중과 난이도 +1", { magic: 1 })] },
  },
  valor: {
    cls: "bard", name: "용맹 학회", note: "영웅담을 부르는 대신 그 안에 들어간다.",
    gains: { 3: [has("전투의 노래", "고무를 받은 일행은 피해에도 1d6을 더한다. 방어도 +1", { anthem: 1, ac: 1 })], 6: [TWIN], 10: [has("전투 마법", "주문을 쓴 뒤의 첫 무기 공격이 유리함을 받는다", { battle: 1 })] },
  },
  openhand: {
    cls: "monk", name: "열린 손의 길", note: "맨손이 곧 가르침이다. 밀치고, 넘어뜨리고, 고친다.",
    gains: { 3: [has("열린 손의 기술", "연타의 마지막이 밀치고 넘어뜨린다", { tumble: 1 })], 6: [learn("wholeness")], 11: [learn("palm")] },
  },
  shadow: {
    cls: "monk", name: "그림자의 길", note: "소리 없는 발과 보이지 않는 주먹.",
    gains: { 3: [learn("shadowstep"), has("그림자의 옷", "은신 +2", { stealth: 2 })], 6: [has("빈틈의 주먹", "유리할 때 2d6을 더 준다", { sneak: 2 })], 11: [has("그림자의 망토", "방어도 +1. 유리할 때의 피해가 1d6 는다", { ac: 1, sneak: 1 })] },
  },
  evoker: {
    cls: "wizard", name: "방출학파", note: "불과 얼음을 마음대로 빚는다. 일행은 비켜서.",
    gains: { 3: [has("주문 조형", "자신의 폭발이 일행을 비켜 간다", { sculpt: 1 })], 6: [has("강력한 캔트립", "지팡이의 피해 +3", { dmg: 3 })], 10: [has("강화된 방출", "주문 피해에 지능 보정을 더한다", { power: 1 })] },
  },
  abjurer: {
    cls: "wizard", name: "방호학파", note: "먼저 막고 나서 생각한다.",
    gains: { 3: [has("비전 보호막", "주문 슬롯을 쓸 때마다 보호막이 선다", { ward: 1 })], 6: [has("나누는 보호막", "곁의 일행도 보호막의 절반을 받는다", { wardMates: 1 })], 10: [has("주문 저항", "모든 내성 +2", { saves: 2 })] },
  },
  dragon: {
    cls: "sorcerer", name: "용의 혈통", note: "살갗 밑에 비늘이 있다.",
    gains: { 3: [has("용의 비늘", "방어도 +2, 체력이 레벨마다 1씩 더 오른다", { ac: 2, hp: 1 })], 6: [has("원소 친화", "주문 피해에 매력 보정을 더한다", { power: 1 })], 10: [has("용의 위용", "불과 냉기를 절반만 받는다. 겁먹거나 멍해지지 않는다", { resist: ["불", "냉기"], calm: 1 })] },
  },
  wild: {
    cls: "sorcerer", name: "야생 마법", note: "무엇이 터질지는 자신도 모른다. 그래서 강하다.",
    gains: { 3: [learn("tides")], 6: [has("휘어진 운", "1이나 2가 나오면 한 번 다시 굴린다", { luck: 1 })], 10: [has("길들인 혼돈", "주문의 명중과 난이도 +1, 주문 슬롯 +2", { magic: 1, slots: 2 })] },
  },
  fiend: {
    cls: "warlock", name: "마족과의 계약", note: "쓰러진 것에서 힘을 받는다.",
    gains: { 3: [has("어둠의 축복", "적을 쓰러뜨리면 보호막을 얻는다", { reap: 1 })], 6: [has("어둠의 운", "모든 내성 +1. 1이나 2가 나오면 한 번 다시 굴린다", { saves: 1, luck: 1 })], 10: [has("마족의 거죽", "불을 절반만 받고, 물리 피해를 맞을 때마다 2 덜 받는다", { resist: ["불"], tough: 2 })] },
  },
  oldone: {
    cls: "warlock", name: "위대한 옛것과의 계약", note: "대답이 돌아오지 않아야 할 곳에서 대답이 온다.",
    gains: { 3: [has("깨어난 정신", "치명타를 맞은 적이 겁에 질린다. 알아보는 판정 +2", { dread: 1, wit: 2 })], 6: [has("어긋나는 칼끝", "방어도 +1", { ac: 1 })], 10: [has("생각의 방패", "정신 피해를 절반만 받고, 때린 상대에게 1d8을 되돌린다", { resist: ["정신"], retaliate: 1 })] },
  },
};
export const pathsOf = (c: ClassId): PathId[] => (Object.keys(PATHS) as PathId[]).filter((k) => PATHS[k].cls === c);

export type FeatId = "tough" | "alert" | "mobile" | "sentinel" | "great" | "sharp" | "defend" | "caster" | "adept" | "lucky" | "healer" | "brawler" | "silver" | "keen" | "steady" | "skulker" | "savage";
export interface Feat {
  name: string;
  note: string;
  perk: Partial<Perks>;
  /** 이 사람에게 쓸모가 있는가. */
  fits?: (h: Hero) => boolean;
}
const spells = (h: Hero) => !!CLASSES[h.cls].cast, wand = (h: Hero) => CLASSES[h.cls].cast === CLASSES[h.cls].main && h.cls !== "druid";
export const FEATS: Record<FeatId, Feat> = {
  tough: { name: "강인함", note: "체력이 레벨마다 2씩 더 오른다", perk: { hp: 2 } },
  alert: { name: "경계심", note: "우선권 +5, 지각 +2", perk: { init: 5, seek: 2 } },
  mobile: { name: "날랜 발", note: "걸음이 10% 빨라지고, 스태미나를 10% 덜 쓴다", perk: { pace: 0.1, ease: 0.1 } },
  sentinel: { name: "파수꾼", note: "근접에 맞은 적이 1.5초 동안 느려진다", perk: { hinder: 1 }, fits: (h) => !wand(h) },
  great: { name: "큰 무기의 달인", note: "주사위가 10면 이상인 근접 무기의 피해 +3", perk: { great: 3 }, fits: (h) => CLASSES[h.cls].weapons === "martial" },
  sharp: { name: "명사수", note: "활의 피해 +3", perk: { sharp: 3 }, fits: (h) => CLASSES[h.cls].weapons === "martial" },
  defend: { name: "방어적 결투", note: "방어도 +1. 받아치기에 성공하면 곧바로 되받아친다", perk: { ac: 1, riposte: 1 }, fits: (h) => !wand(h) },
  caster: { name: "전투 시전자", note: "집중을 지키는 판정에 유리함, 주문 난이도 +1", perk: { focus: 1, magic: 1 }, fits: spells },
  adept: { name: "원소 숙련", note: "주문이 주는 피해 +3", perk: { spell: 3 }, fits: spells },
  lucky: { name: "행운아", note: "1이나 2가 나오면 한 번 다시 굴린다", perk: { luck: 1 } },
  healer: { name: "치유사", note: "제가 하는 회복이 모두 4만큼 커진다. 물약도 마찬가지다", perk: { heal: 4 } },
  brawler: { name: "선술집 싸움꾼", note: "밀기와 운동 +3, 맨손의 피해 +1", perk: { brawn: 3, fists: 2 } },
  silver: { name: "은빛 혀", note: "말로 하는 판정 +3", perk: { face: 3 } },
  keen: { name: "예리한 정신", note: "통찰, 조사, 지각처럼 알아보는 판정 +3", perk: { wit: 3 } },
  steady: { name: "굳건함", note: "모든 내성 +1, 물리 피해를 맞을 때마다 1 덜 받는다", perk: { saves: 1, tough: 1 } },
  skulker: { name: "은둔자", note: "은신 +3", perk: { stealth: 3 } },
  savage: { name: "야만적인 일격", note: "치명타에 무기 주사위를 하나 더 굴린다", perk: { critDice: 1 }, fits: (h) => !wand(h) },
};

/** 단련 하나: 능력치 둘에 +1씩 ("str+dex", 하나에 몰면 "str+str"), 또는 재주. */
export type Boon = `${Abil}+${Abil}` | FeatId;
/** 캐릭터가 고른 것. 레벨에 견주어 모자라면 아직 고를 것이 남아 있는 것이다. */
export interface Grow {
  path: PathId | null;
  boons: Boon[];
}

/** 단련을 고르는 레벨. */
export const boonLevels = (c: ClassId): number[] => (c === "fighter" ? [4, 6, 8, 12] : c === "rogue" ? [4, 8, 10, 12] : [4, 8, 12]);
export const boonsAt = (c: ClassId, level: number): number => boonLevels(c).filter((l) => l <= level).length;
/** 아직 고르지 않은 것. */
export const due = (h: Hero, level: number): { path: boolean; boons: number } => ({ path: level >= PATH_LEVEL && !h.grow?.path, boons: Math.max(0, boonsAt(h.cls, level) - (h.grow?.boons.length ?? 0)) });

const isFeat = (b: string): b is FeatId => Object.hasOwn(FEATS, b);
const split = (b: string): [Abil, Abil] | null => {
  const [p, q, more] = b.split("+") as [Abil, Abil, string?];
  return !more && ABILS.includes(p) && ABILS.includes(q) ? [p, q] : null;
};
/** 지금 이 단련을 할 수 있는가. 능력치는 20을 넘지 못하고, 같은 재주는 한 번뿐이다. */
export function canTake(h: Hero, b: string): b is Boon {
  if (isFeat(b)) return !h.grow?.boons.includes(b) && (FEATS[b].fits?.(h) ?? true);
  const two = split(b);
  return !!two && (two[0] === two[1] ? h.abil[two[0]] + 2 <= ABIL_MAX : two.every((a) => h.abil[a] < ABIL_MAX));
}
const shift = (h: Hero, boons: readonly Boon[], by: 1 | -1): Hero["abil"] => {
  const abil = { ...h.abil };
  for (const b of boons) for (const a of isFeat(b) ? [] : split(b)!) abil[a] += by;
  return abil;
};
/** 고르기 전의, 처음 만든 모습. */
export function rawOf(h: Hero): Hero {
  if (!h.grow) return h;
  const { grow, ...rest } = h;
  return { ...rest, abil: shift(h, grow.boons, -1) };
}
/** raw에 고른 것을 입힌다. 할 수 없는 단련은 거른다. */
export function growInto(raw: Hero, grow: Grow, level: number): Hero {
  let h: Hero = { ...raw, grow: { path: grow.path && level >= PATH_LEVEL && PATHS[grow.path]?.cls === raw.cls ? grow.path : null, boons: [] } };
  for (const b of grow.boons.slice(0, boonsAt(raw.cls, level))) if (canTake(h, b)) h = { ...h, abil: shift(h, [b], 1), grow: { path: h.grow!.path, boons: [...h.grow!.boons, b] } };
  return h;
}

/** 이 레벨까지 얻은 것을 차례로. */
export function* gainsOf(h: Hero, level: number): Generator<{ at: number; gain: Gain; path: boolean }> {
  const path = h.grow?.path ? PATHS[h.grow.path].gains : {};
  for (let l = 2; l <= level; l++) {
    for (const gain of GAINS[h.cls][l] ?? []) yield { at: l, gain, path: false };
    for (const gain of path[l] ?? []) yield { at: l, gain, path: true };
  }
}
const known = new WeakMap<Hero, { cls: ClassId; grow: Grow | undefined; level: number; perks: Perks }>();
export function perksOf(h: Hero, level: number): Perks {
  const old = known.get(h);
  if (old && old.cls === h.cls && old.grow === h.grow && old.level === level) return old.perks;
  const p: Perks = { ...NONE, resist: [], expert: [] }, sum = p as unknown as Record<string, number>;
  const add = (q: Partial<Perks>) => {
    for (const [k, v] of Object.entries(q)) Array.isArray(v) ? ((p as unknown as Record<string, unknown[]>)[k].push(...v)) : (sum[k] += v as number);
  };
  for (const { gain } of gainsOf(h, level)) if (gain.perk) add(gain.perk);
  for (const b of h.grow?.boons ?? []) if (isFeat(b)) add(FEATS[b].perk);
  if (h.cls === "rogue") p.sneak += Math.ceil(level / 2);
  known.set(h, { cls: h.cls, grow: h.grow, level, perks: p });
  return p;
}
/** 숫자 키의 기술. 배운 차례대로 선다. 드래곤본의 브레스는 처음부터 있다. */
export function skillsOf(h: Hero, level: number): SkillId[] {
  const out: SkillId[] = [...CLASSES[h.cls].skills, ...(h.race === "dragonborn" ? (["breath"] as const) : [])];
  for (const { gain } of gainsOf(h, level)) if (gain.learn && !out.includes(gain.learn)) out.push(gain.learn);
  return out;
}

// ---- 추천

/** 클래스마다의 추천: 길과, 단련의 차례. 능력치가 다 차면 다음 것으로 넘어간다. */
const ADVICE: Record<ClassId, { path: PathId; boons: Boon[] }> = {
  fighter: { path: "champion", boons: ["str+str", "tough", "str+con", "sentinel", "con+con", "savage"] },
  barbarian: { path: "berserker", boons: ["str+str", "great", "con+con", "tough"] },
  rogue: { path: "assassin", boons: ["dex+dex", "alert", "mobile", "dex+con", "tough"] },
  ranger: { path: "hunter", boons: ["dex+dex", "sharp", "dex+wis", "tough"] },
  paladin: { path: "devotion", boons: ["str+str", "cha+cha", "tough", "steady"] },
  cleric: { path: "life", boons: ["wis+wis", "caster", "tough", "con+con"] },
  druid: { path: "land", boons: ["wis+wis", "caster", "tough", "con+con"] },
  bard: { path: "lore", boons: ["cha+cha", "caster", "silver", "tough"] },
  monk: { path: "openhand", boons: ["dex+dex", "wis+wis", "mobile", "tough"] },
  wizard: { path: "evoker", boons: ["int+int", "adept", "caster", "tough"] },
  sorcerer: { path: "dragon", boons: ["cha+cha", "adept", "caster", "tough"] },
  warlock: { path: "fiend", boons: ["cha+cha", "caster", "tough", "con+con"] },
};
export const advised = (c: ClassId): PathId => ADVICE[c].path;
/** 다음 단련으로 추천하는 것. own은 인물마다 정해 둔 차례. */
export function nextBoon(h: Hero, own: readonly Boon[] = []): Boon {
  const main = CLASSES[h.cls].main, more = ABILS.flatMap((a) => [`${main}+${a}`, `con+${a}`] as Boon[]);
  return [...own, ...ADVICE[h.cls].boons, ...more, ...(Object.keys(FEATS) as FeatId[])].find((b) => canTake(h, b)) ?? "lucky";
}
/** 고르지 않은 것을 추천대로 채운다. */
export function advise(h: Hero, level: number, own?: { path: PathId; boons?: Boon[] }): Hero {
  const d = due(h, level);
  if (!d.path && !d.boons) return h;
  const raw = rawOf(h), path = h.grow?.path ?? own?.path ?? advised(h.cls);
  let out = growInto(raw, { path, boons: h.grow?.boons ?? [] }, level);
  for (let i = 0; i < d.boons; i++) out = growInto(raw, { path, boons: [...out.grow!.boons, nextBoon(out, own?.boons)] }, level);
  return out;
}
/** 저장된 글에서 고른 것을 읽는다. 나머지 다듬기는 growInto가 한다. */
export function readGrow(v: unknown): Grow | null {
  if (!v || typeof v !== "object") return null;
  const o = v as { path?: unknown; boons?: unknown };
  const path = typeof o.path === "string" && Object.hasOwn(PATHS, o.path) ? (o.path as PathId) : null;
  return { path, boons: Array.isArray(o.boons) ? o.boons.slice(0, 8).filter((b): b is Boon => typeof b === "string" && (isFeat(b) || !!split(b))) : [] };
}
/** 단련의 이름과 설명. */
export function boonText(b: Boon, names: Record<Abil, string>): { name: string; note: string } {
  if (isFeat(b)) return FEATS[b];
  const [p, q] = split(b)!;
  return p === q ? { name: `${names[p]} +2`, note: "능력치 하나를 집중해 단련한다" } : { name: `${names[p]} +1, ${names[q]} +1`, note: "능력치 둘을 고르게 단련한다" };
}
