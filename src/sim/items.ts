// 장비와 전리품, 레벨. 화면과 무관한 숫자만 둔다 (docs/design.md 8장).

import { countOf, type Pantry, rollFood } from "./food";
import type { Dice } from "./rng";
import { type ClassId, CLASSES, SKILLS, type DmgType, type ShotLook, type SkillId } from "./classes";
import { type Abil, ABILS, type Abils, BACKS, DEFAULT_HERO, type Hero, modOf, SKILL_ABIL, type SkillName } from "./hero";
import { NO_PERKS, type Perks, perksOf, skillsOf } from "./growth";
import { isBeast, STAMINA, STATS, stepsOf } from "./rules";
import type { Kind } from "./types";

export type ItemId =
  | "longsword" | "scimitar" | "greatsword" | "greataxe" | "shortsword" | "rapier" | "mace" | "staff" | "fists" | "longbow" | "firewand" | "frostorb" | "pactrod"
  | "robe" | "leather" | "scale" | "chain" | "splint" | "fang" | "guardblade"
  | "warhammer" | "keenblade" | "fineneedle" | "yewbow" | "studded" | "halfplate" | "wardring" | "focusring" | "softboots" | "luckcoin" | "waveblade" | "starbow" | "starring";
export type SlotName = "weapon" | "armor" | "charm";
export type Gear = Record<SlotName, ItemId | null>;
/** 손에 쥐는 것의 모양. 모델의 뼈 이름과 같다. fist는 아무것도 쥐지 않는다. */
export type WeaponModel = "sword" | "axe" | "mace" | "staff" | "bow" | "wand" | "fist";

export interface Item {
  name: string;
  slot: SlotName;
  /** 한 줄 설명. 숫자는 화면이 알아서 붙인다. */
  note: string;
  weapon?: {
    dice: [number, number];
    reach: number;
    /** 휘두르는 빠르기. 1보다 크면 빠르다. */
    rate: number;
    /** 공격 한 번에 드는 스태미나에 곱한다. */
    tire: number;
    /** 손에 쥔 것의 크기 (너비, 길이). */
    look: [number, number];
    model: WeaponModel;
    /** 다루는 데 필요한 숙련. */
    skill: "simple" | "light" | "martial";
    /** 근력과 민첩 가운데 높은 쪽을 쓴다. */
    finesse?: boolean;
    /** 멀리 쏜다. bow는 민첩, focus는 주문 능력치를 쓴다. */
    shot?: { style: "bow" | "focus"; look: ShotLook; type: DmgType };
  };
  /** 갑옷: 방어도, 무게 (0 천, 1 가벼움, 2 중간, 3 무거움). 무거울수록 민첩이 덜 더해진다. */
  ac?: number;
  weight?: 0 | 1 | 2 | 3;
  /** 구르기에 드는 스태미나를 줄인다. */
  rollEase?: number;
  /** 잘 벼린 무기: 명중과 피해에 더한다. */
  plus?: number;
  /** 차고 있으면 더해지는 값. magic은 주문의 명중과 난이도, saves는 모든 내성. */
  boost?: Partial<Record<"ac" | "stealth" | "magic" | "saves", number>>;
}

export const ITEMS: Record<ItemId, Item> = {
  longsword: { name: "장검", slot: "weapon", note: "손에 익은 무기. 치우침이 없다.", weapon: { dice: [1, 8], reach: 1.4, rate: 1, tire: 1, look: [1, 1], model: "sword", skill: "martial" } },
  scimitar: { name: "고블린 곡도", slot: "weapon", note: "가볍고 빠르다. 대신 짧다.", weapon: { dice: [1, 6], reach: 1.25, rate: 1.3, tire: 0.75, look: [0.9, 0.78], model: "sword", skill: "light", finesse: true } },
  greatsword: { name: "크래그모 대도", slot: "weapon", note: "우두머리의 칼. 느리지만 한 방이 무겁고 멀리 닿는다.", weapon: { dice: [2, 6], reach: 1.6, rate: 0.78, tire: 1.5, look: [1.5, 1.3], model: "sword", skill: "martial" } },
  guardblade: { name: "근위병의 검", slot: "weapon", note: "이백 년을 서 있던 사람의 칼. 녹 하나 없다.", weapon: { dice: [1, 10], reach: 1.45, rate: 1, tire: 0.9, look: [1, 1.1], model: "sword", skill: "martial" } },
  greataxe: { name: "큰도끼", slot: "weapon", note: "들쭉날쭉하지만 제대로 맞으면 뼈째 갈린다.", weapon: { dice: [1, 12], reach: 1.5, rate: 0.85, tire: 1.3, look: [1, 1], model: "axe", skill: "martial" } },
  shortsword: { name: "소검", slot: "weapon", note: "짧고 재빠르다. 품에 숨기기 좋다.", weapon: { dice: [1, 6], reach: 1.2, rate: 1.3, tire: 0.75, look: [0.7, 0.68], model: "sword", skill: "light", finesse: true } },
  rapier: { name: "레이피어", slot: "weapon", note: "가늘고 곧다. 결투장의 무기.", weapon: { dice: [1, 8], reach: 1.45, rate: 1.1, tire: 0.9, look: [0.45, 1], model: "sword", skill: "light", finesse: true } },
  mace: { name: "철퇴", slot: "weapon", note: "신전에서 축성받은 쇳덩이.", weapon: { dice: [1, 6], reach: 1.3, rate: 1.05, tire: 0.9, look: [1, 1], model: "mace", skill: "simple" } },
  staff: { name: "육척봉", slot: "weapon", note: "옹이 진 참나무 지팡이. 길고 고르다.", weapon: { dice: [1, 8], reach: 1.5, rate: 1, tire: 0.9, look: [1, 1], model: "staff", skill: "simple" } },
  fists: { name: "맨손", slot: "weapon", note: "수도원에서 십 년을 단련한 손.", weapon: { dice: [1, 6], reach: 1.15, rate: 1.45, tire: 0.6, look: [1, 1], model: "fist", skill: "simple", finesse: true } },
  longbow: { name: "장궁", slot: "weapon", note: "시위를 당기면 숲이 조용해진다.", weapon: { dice: [1, 8], reach: 9, rate: 1, tire: 1, look: [1, 1], model: "bow", skill: "martial", shot: { style: "bow", look: "arrow", type: "물리" } } },
  firewand: { name: "그을린 지팡이", slot: "weapon", note: "화염 화살을 쏜다. 기름에 불을 붙인다.", weapon: { dice: [1, 10], reach: 9, rate: 1, tire: 1, look: [1, 1], model: "wand", skill: "simple", shot: { style: "focus", look: "fire", type: "불" } } },
  frostorb: { name: "서리 수정", slot: "weapon", note: "서리 광선을 쏜다. 맞은 적은 느려지고, 물이 언다.", weapon: { dice: [1, 8], reach: 9, rate: 1, tire: 1, look: [1, 1], model: "wand", skill: "simple", shot: { style: "focus", look: "frost", type: "냉기" } } },
  pactrod: { name: "계약의 막대", slot: "weapon", note: "섬뜩한 방출을 쏜다. 맞은 적을 밀친다.", weapon: { dice: [1, 10], reach: 9, rate: 0.95, tire: 1, look: [1, 1], model: "wand", skill: "simple", shot: { style: "focus", look: "force", type: "역장" } } },
  robe: { name: "여행자의 로브", slot: "armor", note: "주머니가 많고, 화살은 막지 못한다.", ac: 11, weight: 0 },
  leather: { name: "가죽 갑옷", slot: "armor", note: "무두질이 잘된 가죽. 소리가 나지 않는다.", ac: 12, weight: 1 },
  scale: { name: "비늘 갑옷", slot: "armor", note: "쇠 비늘을 가죽에 겹쳐 꿰맸다.", ac: 14, weight: 2 },
  chain: { name: "사슬 갑옷", slot: "armor", note: "상단에서 받은 갑옷.", ac: 16, weight: 3 },
  splint: { name: "미늘판 갑옷", slot: "armor", note: "우두머리가 걸치고 있던 쇠 갑옷. 상단의 짐이었던 듯하다.", ac: 17, weight: 3 },
  warhammer: { name: "전쟁망치", slot: "weapon", note: "드워프의 물건이다. 갑옷 위로도 말이 통한다.", weapon: { dice: [1, 10], reach: 1.35, rate: 0.95, tire: 1.1, look: [1.15, 1.1], model: "mace", skill: "martial" } },
  keenblade: { name: "숨겨 벼린 장검", slot: "weapon", note: "팔지 말라는 말을 들은 뒤에 더 정성껏 벼렸다.", plus: 1, weapon: { dice: [1, 8], reach: 1.4, rate: 1.05, tire: 0.95, look: [1, 1.04], model: "sword", skill: "martial" } },
  fineneedle: { name: "다그나의 바늘", slot: "weapon", note: "바늘이라고 부르지만 사람 키의 절반이다. 가볍다.", plus: 1, weapon: { dice: [1, 8], reach: 1.45, rate: 1.15, tire: 0.85, look: [0.45, 1], model: "sword", skill: "light", finesse: true } },
  yewbow: { name: "주목 장궁", slot: "weapon", note: "시위 소리가 낮다. 두 번째 화살까지는 아무도 모른다.", plus: 1, weapon: { dice: [1, 8], reach: 9.5, rate: 1, tire: 1, look: [1, 1.05], model: "bow", skill: "martial", shot: { style: "bow", look: "arrow", type: "물리" } } },
  studded: { name: "징 박은 가죽", slot: "armor", note: "징마다 망치 자국이 다르다. 손으로 박은 것이다.", ac: 13, weight: 1 },
  halfplate: { name: "반판금 갑옷", slot: "armor", note: "중요한 곳만 덮는다. 어디가 중요한지는 대장장이가 정했다.", ac: 15, weight: 2 },
  wardring: { name: "보호의 반지", slot: "charm", note: "칼끝이 조금 빗나간다. 늘 그런 것은 아니다.", boost: { ac: 1 } },
  focusring: { name: "집중의 반지", slot: "charm", note: "주문의 끝음절이 또렷해진다.", boost: { magic: 1 } },
  softboots: { name: "고양이 발 신", slot: "charm", note: "밑창이 두 겹이고, 그 사이는 비밀이다.", boost: { stealth: 3 } },
  waveblade: { name: "파도에 벼린 검", slot: "weapon", note: "휘두르면 소리가 두 번 난다. 두 번째는 산이 내는 소리다.", plus: 2, weapon: { dice: [1, 8], reach: 1.45, rate: 1.1, tire: 0.85, look: [1, 1.06], model: "sword", skill: "light", finesse: true } },
  starbow: { name: "별촉 장궁", slot: "weapon", note: "쏜 자리에 푸른 줄이 잠깐 남는다.", plus: 2, weapon: { dice: [1, 8], reach: 9.5, rate: 1.05, tire: 1, look: [1, 1.05], model: "bow", skill: "martial", shot: { style: "bow", look: "arrow", type: "물리" } } },
  starring: { name: "별을 문 반지", slot: "charm", note: "작은 별이 손가락 위에서 숨을 쉰다.", boost: { magic: 2 } },
  luckcoin: { name: "앞면뿐인 동전", slot: "charm", note: "뒤집어도 티모라가 웃고 있다.", boost: { saves: 1 } },
  fang: { name: "늑대 송곳니 목걸이", slot: "charm", note: "몸놀림이 가벼워진다.", rollEase: 8 },
};
export const START_GEAR: Gear = { weapon: "longsword", armor: "chain", charm: null };
export const gearFor = (h: Hero): Gear => ({ ...CLASSES[h.cls].gear, charm: null });
/** 쇠를 걸치거나 쥐었는가. 천과 가죽, 나무와 맨손은 녹슬지 않는다. */
export function wearsIron(g: Gear): boolean {
  const w = g.weapon ? ITEMS[g.weapon].weapon : undefined;
  return (g.armor ? (ITEMS[g.armor].weight ?? 0) >= 2 : false) || (!!w && !w.shot && g.weapon !== "staff" && g.weapon !== "fists");
}
/** 이 클래스가 다룰 수 있는가. 다룰 수 없는 것은 차지 못한다. */
export function canUse(h: Hero, id: ItemId): boolean {
  const it = ITEMS[id], c = CLASSES[h.cls];
  if (it.weight !== undefined) return it.weight <= c.armor;
  const w = it.weapon;
  if (!w) return true;
  if (w.shot?.style === "focus") return !!c.cast && c.main === c.cast;
  return w.skill === "simple" || c.weapons === "martial" || c.weapons === w.skill;
}

/** 이 경험치에 닿으면 레벨이 오른다 (5판의 표). 막이나 지역마다의 상한은 없고, 가장 높은 레벨이 12다. */
export const LEVEL_XP = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000];
/** 숙련 보너스. 네 레벨마다 하나씩 오른다. */
export const profOf = (level: number): number => 2 + Math.floor((level - 1) / 4);
export const levelFor = (xp: number): number => LEVEL_XP.filter((n) => xp >= n).length;
/** 레벨이 오를 때 느는 체력: 히트 다이스의 고정값에 건강 보정. 강인함 같은 특성은 따로 더한다. */
export const levelHp = (h: Hero): number => Math.max(1, CLASSES[h.cls].die / 2 + 1 + modOf(h.abil.con)) + (h.race === "dwarf" ? 1 : 0);
export const LEVEL_HP = levelHp(DEFAULT_HERO);
/** 1레벨에는 히트 다이스가 작은 클래스도 이만큼은 받는다. 처음에 혼자 싸워야 하기 때문이다. */
const FIRST_HP = 10;
export const maxHpOf = (h: Hero, level: number): number => Math.max(FIRST_HP, CLASSES[h.cls].die) + modOf(h.abil.con) + (h.race === "dwarf" ? 1 : 0) + perksOf(h, level).hp * level + (level - 1) * levelHp(h);
/** 행동 연쇄: 이어지는 시간(틱)과 빠르기. */
export const SURGE = { ticks: 150, rate: 1.35 };

/** 클래스가 처음부터 익힌 기술. */
export const CLASS_SKILLS: Record<ClassId, SkillName[]> = {
  fighter: ["위협"], barbarian: ["운동", "위협"], rogue: ["은신", "지각", "손재주", "기만"], ranger: ["은신", "지각", "생존", "조련"], paladin: ["운동", "설득"], cleric: ["통찰", "의학", "종교"],
  druid: ["지각", "조련", "자연"], bard: ["설득", "기만", "공연"], monk: ["운동", "통찰"], wizard: ["비전", "조사", "역사"], sorcerer: ["설득", "위협"], warlock: ["기만", "위협"],
};
const TALKY: SkillName[] = ["설득", "기만", "위협", "공연"], WITTY: SkillName[] = ["통찰", "조사", "지각", "비전", "역사", "자연", "종교"];
/** 숙련으로 더하는 값: 익혔으면 숙련 보너스, 전문가면 그 두 배. */
const trained = (h: Hero, n: SkillName, level: number, k: Perks): number => (knows(h, n) ? profOf(level) * (k.expert.includes(n) ? 2 : 1) : k.jack) + (TALKY.includes(n) ? k.face : WITTY.includes(n) ? k.wit : 0);
export const knows = (h: Hero, n: SkillName): boolean => BACKS[h.back].skills.includes(n) || CLASS_SKILLS[h.cls].includes(n);
/** 확실한 재주: 숙련한 판정에서 10보다 낮은 눈은 10으로 친다. */
export const floorOf = (e: { hero: Hero | null; level: number }, n: SkillName, die: number): number => (e.hero && perksOf(e.hero, e.level).reliable && knows(e.hero, n) ? Math.max(10, die) : die);
/** 판정에 더하는 값: 능력치 보정에 숙련과 특성. */
export const skillBonus = (h: Hero, n: SkillName, level = 1): number => modOf(h.abil[SKILL_ABIL[n]]) + trained(h, n, level, perksOf(h, level)) + (n === "운동" ? perksOf(h, level).brawn : n === "은신" ? perksOf(h, level).stealth : n === "지각" ? perksOf(h, level).seek : 0);
/** 한 번 구르는 데 드는 스태미나. */
export const rollCost = (s: Pick<Sheet, "rollEase" | "ease">): number => Math.round((STAMINA.roll - s.rollEase) * s.ease);
/** 레벨과 장비를 모두 셈한 싸움의 숫자. */
export interface Sheet {
  ac: number;
  hit: number;
  dice: [number, number];
  mod: number;
  reach: number;
  rate: number;
  tire: number;
  /** 구르기와 달리기에 드는 스태미나의 배율. */
  ease: number;
  /** 이 눈부터 치명타다. */
  crit: number;
  rollEase: number;
  /** 무기의 피해 종류와, 멀리 쏘는 무기면 그 모양. */
  type: DmgType;
  shot: { style: "bow" | "focus"; look: ShotLook } | null;
  mods: Abils;
  saves: Abils;
  /** 주문의 명중, 난이도, 더해지는 능력치 보정. */
  magic: { hit: number; dc: number; mod: number };
  /** 판정에 더하는 값: 밀기, 은신, 찾아보기. */
  brawn: number;
  stealth: number;
  seek: number;
  pace: number;
  /** 히트 다이스. */
  die: number;
  slots: number;
  ki: number;
  sneakDice: number;
  skills: SkillId[];
  bonus: SkillId | null;
  /** 특성의 숫자 (growth.ts). */
  perks: Perks;
}
/** 던질 수 있는 무기의 꼴. 이 차례가 모델의 변형이다. */
export const ARMS = ["sword", "axe", "mace", "staff", "bow", "wand"];
const zero = (): Abils => Object.fromEntries(ABILS.map((a) => [a, 0])) as Abils;
export function sheetOf(kind: Kind, level: number, gear: Gear | null, h: Hero | null = kind === "player" ? DEFAULT_HERO : null): Sheet {
  const s = STATS[kind], w = gear?.weapon ? ITEMS[gear.weapon].weapon! : null, armor = gear?.armor ? ITEMS[gear.armor] : null;
  if (!h) {
    const mods = { ...zero(), ...s.mods }, up = stepsOf(kind, level);
    return { ac: s.ac + Math.floor(up / 3), hit: s.hit + Math.ceil(up / 2), mod: s.mod + Math.round(up * 0.75), dice: s.dice, reach: s.reach, rate: 1, tire: 1, ease: 1, crit: 20, rollEase: 0, type: s.bolt?.type ?? "물리", shot: s.bolt ? { style: "focus", look: s.bolt.look } : null, mods, saves: up ? (Object.fromEntries(ABILS.map((a) => [a, mods[a] + Math.floor(up / 2)])) as Abils) : mods, magic: { hit: 0, dc: 10, mod: 0 }, brawn: Math.max(mods.str, mods.dex), stealth: mods.dex, seek: 0, pace: 1, die: 8, slots: 0, ki: 0, sneakDice: 0, skills: [], bonus: null, perks: NO_PERKS };
  }
  const c = CLASSES[h.cls], prof = profOf(level), k = perksOf(h, level), mods = Object.fromEntries(ABILS.map((a) => [a, modOf(h.abil[a])])) as Abils, dex = mods.dex;
  const know = (n: SkillName) => trained(h, n, level, k);
  const spell = c.cast ? mods[c.cast] : 0;
  // 무기에 쓰는 능력치. 드루이드는 지팡이에 지혜를 싣는다 (떡갈나무 몽둥이).
  const by: Abil = w?.shot?.style === "bow" ? "dex" : w?.shot ? c.cast! : w?.model === "staff" && h.cls === "druid" ? "wis" : w?.finesse && dex > mods.str ? "dex" : "str";
  const focus = w?.shot?.style === "focus";
  const bare = 10 + dex + (h.cls === "barbarian" ? mods.con : h.cls === "monk" ? mods.wis : 0);
  const worn = armor ? armor.ac! + [dex, dex, Math.min(2, dex), 0][armor.weight!] : bare;
  // 장신구가 보태는 것과 잘 벼린 날
  const boost = (gear?.charm && ITEMS[gear.charm].boost) || {}, plus = (gear?.weapon && ITEMS[gear.weapon].plus) || 0;
  // 무기의 주사위: 캔트립은 레벨을 따라 늘고, 맨손은 단련을 따라 커진다. 10면 이상은 큰 무기다
  const own = w?.dice ?? s.dice, dice: [number, number] = focus ? [own[0] + k.cantrip, own[1]] : w?.model === "fist" ? [own[0], own[1] + k.fists] : own;
  const more = k.dmg + (w?.shot?.style === "bow" ? k.sharp : !w?.shot && own[1] >= 10 ? k.great : 0), magic = (boost.magic ?? 0) + k.magic;
  return {
    ac: worn + k.ac + (boost.ac ?? 0),
    hit: prof + mods[by] + k.hit + (w?.shot?.style === "bow" ? k.bow : 0) + plus + (focus ? magic : 0),
    // 캔트립에는 보정이 붙지 않는다. 워락은 2레벨부터 붙는다.
    mod: (focus ? (h.cls === "warlock" && level >= 2 ? spell : 0) : mods[by]) + plus + more,
    dice, reach: w?.reach ?? s.reach, rate: w?.rate ?? 1, tire: (w?.tire ?? 1) * Math.max(0.5, 1 - k.ease), ease: Math.max(0.5, 1 - k.ease),
    crit: 20 - k.crit,
    rollEase: (gear?.charm && ITEMS[gear.charm].rollEase) || 0,
    type: w?.shot?.type ?? "물리", shot: w?.shot ? { style: w.shot.style, look: w.shot.look } : null,
    mods, saves: Object.fromEntries(ABILS.map((a) => [a, mods[a] + (c.saves.includes(a) ? prof : 0) + (boost.saves ?? 0) + k.saves])) as Abils,
    magic: { hit: prof + spell + magic, dc: 8 + prof + spell + magic, mod: spell },
    brawn: mods.str + know("운동") + k.brawn,
    stealth: dex + know("은신") + k.stealth + (h.race === "drow" ? 2 : h.race === "gnome" || h.race === "halfelf" ? 1 : 0) + (boost.stealth ?? 0),
    seek: mods.wis + know("지각") + k.seek + (h.race === "elf" ? 2 : h.race === "halfelf" ? 1 : 0),
    pace: 1 + k.pace,
    die: c.die, slots: c.slots ? c.slots[level - 1] + k.slots : 0, ki: c.ki ? c.ki[level - 1] + k.ki : 0,
    sneakDice: k.sneak,
    skills: skillsOf(h, level), bonus: c.bonus, perks: k,
  };
}

/** 쓰러진 적이 지닌 것. */
export interface Loot {
  gold: number;
  potions: number;
  flasks: number;
  /** 먹을 것. 긴 휴식에 쓴다. */
  food?: Pantry;
  items: ItemId[];
}
/** 무기 한 자루만 떨어져 있으면 그 모양 (ARMS의 차례 + 1). 아니면 0. */
export function lone(l: Loot): number {
  const w = l.items.length === 1 && !l.gold && !l.potions && !l.flasks && !l.food ? ITEMS[l.items[0]].weapon : undefined;
  return w ? ARMS.indexOf(w.model) + 1 : 0;
}
/** 금화는 주사위로, 물약은 확률로 정한다. 장비는 맵에서 누가 지니는지 정해 둔다. */
const PURSE: Record<Kind, { gold: [number, number] | null; potion: number; food: number }> = {
  player: { gold: null, potion: 0, food: 0 },
  goblin: { gold: [1, 6], potion: 0.15, food: 0.35 },
  archer: { gold: [1, 6], potion: 0.25, food: 0.35 },
  wolf: { gold: null, potion: 0, food: 1 },
  boss: { gold: [4, 6], potion: 1, food: 1 },
  king: { gold: [8, 6], potion: 1, food: 1 },
  shaman: { gold: [2, 6], potion: 1, food: 0.5 },
  owlbear: { gold: null, potion: 0, food: 1 },
  skeleton: { gold: null, potion: 0, food: 0 },
  nothic: { gold: null, potion: 1, food: 0 },
  horse: { gold: null, potion: 0, food: 1 },
  ashen: { gold: null, potion: 0, food: 0 },
  blight: { gold: null, potion: 0, food: 0 },
  drake: { gold: [6, 6], potion: 1, food: 0 },
  stag: { gold: null, potion: 0, food: 1 },
  orc: { gold: [2, 6], potion: 0.2, food: 0.6 },
  hurler: { gold: [2, 6], potion: 0.2, food: 0.6 },
  chief: { gold: [6, 6], potion: 1, food: 1 },
  ogre: { gold: [3, 6], potion: 0, food: 1 },
  wyvern: { gold: null, potion: 1, food: 1 },
  rothe: { gold: null, potion: 0, food: 1 },
  sheep: { gold: null, potion: 0, food: 1 },
  delver: { gold: null, potion: 0, food: 0 },
  raider: { gold: null, potion: 0, food: 0 },
  rust: { gold: null, potion: 0, food: 0 },
};
export function rollLoot(kind: Kind, carry: ItemId[], dice: Dice): Loot | null {
  const p = PURSE[kind], loot = { gold: p.gold ? dice.roll(...p.gold) : 0, potions: p.potion && dice.next() < p.potion ? 1 : 0, flasks: 0, food: p.food && dice.next() < p.food ? rollFood(isBeast(kind) ? "beast" : kind === "boss" || kind === "king" ? "chief" : "goblin", 1, dice) : {}, items: [...carry] };
  return loot.gold || loot.potions || loot.flasks || countOf(loot.food) || loot.items.length ? loot : null;
}
/** 이미 가진 장비를 또 주우면 금화로 친다. */
export const SPARE_GOLD = 10;
/** 시신을 뒤질 수 있는 거리. */
export const LOOT_REACH = 1.5;

/** 부서진 통과 상자에서 나온 것. 대개는 비어 있다. */
export function rollCrate(dice: Dice): Loot | null {
  const n = dice.d(20);
  if (n >= 19) return { gold: 0, potions: 1, flasks: 0, items: [] };
  if (n >= 17) return { gold: 0, potions: 0, flasks: 1, items: [] };
  if (n >= 9) return { gold: 0, potions: 0, flasks: 0, food: rollFood("crate", n >= 14 ? 2 : 1, dice), items: [] };
  return n >= 6 ? { gold: dice.d(6), potions: 0, flasks: 0, items: [] } : null;
}
