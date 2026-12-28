// 주인공의 외형: 고를 수 있는 것과 그 이름, 종족마다의 첫 모습 (docs/design.md 5장).
// 화면과 무관한 목록과 값만 둔다. 그리는 일은 src/render/looks.ts와 src/art/model/hero.ts가 한다.

import type { RaceId } from "./hero";

/** 뒷머리. 모델의 부품 이름 `hair_*`와 같다. */
export const HAIRS = [["short", "짧은 머리"], ["bob", "단발"], ["long", "긴 머리"], ["tail", "높이 묶음"], ["twin", "양 갈래"], ["braid", "땋은 머리"], ["bun", "올림머리"], ["mane", "갈기머리"], ["crop", "바짝 깎음"], ["bald", "민머리"]] as const;
export type HairId = (typeof HAIRS)[number][0];
/** 앞머리. 부품 이름 `bang_*`와 같다. */
export const BANGS = [["swept", "옆으로 넘김"], ["even", "가지런히"], ["parted", "가운데 가르마"], ["veil", "한쪽 눈 가림"], ["wild", "삐죽삐죽"], ["back", "이마 드러냄"]] as const;
export type BangId = (typeof BANGS)[number][0];
export const EYES = [["round", "크고 둥근"], ["sharp", "치켜 올라간"], ["droop", "순하게 처진"], ["sleepy", "나른한"], ["keen", "또렷하고 가는"]] as const;
export type EyeId = (typeof EYES)[number][0];
export const BROWS = [["thin", "가는 눈썹"], ["thick", "짙은 눈썹"], ["short", "짧은 눈썹"]] as const;
export type BrowId = (typeof BROWS)[number][0];
export const MARKS = [["none", "없음"], ["freckles", "주근깨"], ["mole", "눈물점"], ["scar", "뺨의 흉터"], ["slash", "눈가의 흉터"], ["paint", "뺨의 문양"], ["tears", "눈 밑의 줄무늬"]] as const;
export type MarkId = (typeof MARKS)[number][0];
/** 수염. 부품 이름 `beard_*`와 같다. */
export const BEARDS = [["none", "없음"], ["goatee", "턱수염"], ["full", "덥수룩한 수염"], ["braided", "땋은 수염"]] as const;
export type BeardId = (typeof BEARDS)[number][0];
/** 장신구. 부품 이름 `charm_*`와 같다. */
export const CHARMS = [["none", "없음"], ["glasses", "안경"], ["patch", "안대"], ["earring", "귀걸이"], ["ribbon", "리본"], ["flower", "꽃"], ["band", "머리띠"]] as const;
export type CharmId = (typeof CHARMS)[number][0];
/** 뿔 (티플링과 드래곤본). 부품 이름 `horn_*`와 같다. */
export const HORNS = [["swept", "뒤로 뻗은 뿔"], ["curl", "말린 뿔"], ["spire", "솟은 뿔"], ["stub", "짧은 뿔"]] as const;
export type HornId = (typeof HORNS)[number][0];
export const BUILDS = [["slim", "호리호리"], ["even", "보통"], ["strong", "탄탄함"], ["heavy", "듬직함"]] as const;
export type BuildId = (typeof BUILDS)[number][0];
export const HEIGHTS = ["아주 작게", "작게", "보통", "크게", "아주 크게"] as const;

export const HAIR_COLORS = ["#8a5232", "#5a3626", "#2e2834", "#c98a44", "#f0ce7e", "#c94f34", "#e88a5a", "#a4a4b4", "#f2ece8", "#4a6cc0", "#5ab4d8", "#4ea67a", "#8a5ac0", "#e48ab0", "#c83a5e", "#3c4a5e"];
export const EYE_COLORS = ["#7a4a2a", "#c8842c", "#f0b838", "#4a9a4c", "#2fae98", "#3f8ce0", "#6cc8f0", "#7a62d8", "#c264c8", "#d8445a", "#8c94a8", "#e8e4f4"];
export const SCALE_COLORS = ["#4478c0", "#c04a3c", "#4e9a58", "#d0a040", "#b8763c", "#c8d4e4", "#eceef6", "#4a4660", "#8a58b4", "#48a8a8"];
export const HORN_COLORS = ["#c3ac88", "#ece4d4", "#4a4048", "#8a4a40", "#5a6a8c", "#d8a83c"];
/** 옷의 물감. */
export const DYES = ["#3d6f92", "#2a3a72", "#3c4a8a", "#2f7a78", "#4c7a44", "#7a8a4c", "#c88a3c", "#c04a34", "#8a2c40", "#a84a80", "#5c3c84", "#e6dfd0", "#8c90a0", "#3a3a48", "#7a5236"];

export interface Looks {
  /** 피부색은 종족의 목록에서 몇 번째인가. 다른 색 번호도 위 목록의 자리다. */
  skin: number;
  hair: HairId;
  bangs: BangId;
  hairColor: number;
  /** 머리카락 끝의 색. -1이면 머리색 그대로. */
  tips: number;
  eyes: EyeId;
  eyeColor: number;
  /** 왼눈의 색을 다르게. -1이면 두 눈이 같다. */
  eyeOther: number;
  brow: BrowId;
  mark: MarkId;
  beard: BeardId;
  charm: CharmId;
  horn: HornId;
  hornColor: number;
  scale: number;
  /** 종족의 키에서 얼마나 (0..4, 2가 보통). */
  height: number;
  build: BuildId;
  /** 옷의 바탕색과 강조색. -1이면 클래스의 색. */
  main: number;
  accent: number;
}

const FIRST: Record<RaceId, Partial<Looks>> = {
  human: {},
  elf: { hair: "long", bangs: "parted", hairColor: 4, eyes: "sharp", eyeColor: 3 },
  drow: { hairColor: 8, eyes: "sharp", eyeColor: 9, bangs: "veil" },
  halfelf: { hairColor: 0, eyeColor: 4 },
  dwarf: { hairColor: 5, eyeColor: 1, build: "strong" },
  halfling: { hairColor: 3, eyeColor: 0, mark: "freckles", bangs: "wild" },
  gnome: { hairColor: 13, eyeColor: 6, bangs: "wild" },
  halforc: { hairColor: 2, eyeColor: 2, eyes: "keen", brow: "thick", build: "strong" },
  tiefling: { hairColor: 12, eyeColor: 2, eyes: "sharp", hornColor: 2, horn: "curl" },
  dragonborn: { hairColor: 9, eyeColor: 1, eyes: "sharp", horn: "swept" },
};
/** 그 종족을 처음 골랐을 때의 모습. */
export function firstLooks(race: RaceId, sex: "f" | "m"): Looks {
  const f = sex === "f";
  const base: Looks = {
    skin: 0, hair: f ? "long" : "short", bangs: f ? "swept" : "wild", hairColor: 0, tips: -1, eyes: f ? "round" : "keen", eyeColor: 5, eyeOther: -1, brow: f ? "thin" : "thick",
    mark: "none", beard: race === "dwarf" && !f ? "braided" : "none", charm: "none", horn: "swept", hornColor: 0, scale: 0, height: 2, build: "even", main: -1, accent: -1,
  };
  const hers: Partial<Record<RaceId, HairId>> = { dragonborn: "tail", tiefling: "tail", gnome: "twin", halfling: "bob", dwarf: "braid", halforc: "mane" };
  return { ...base, ...FIRST[race], ...(f && hers[race] ? { hair: hers[race] } : {}) };
}

const has = (list: readonly (readonly [string, string])[], v: unknown): boolean => list.some(([id]) => id === v);
/** 저장된 외형에서 쓸 수 있는 값만 받아들이고, 모자라거나 틀린 것은 종족의 첫 모습으로 채운다. */
export function tidyLooks(raw: unknown, race: RaceId, sex: "f" | "m", skins: number): Looks {
  const base = firstLooks(race, sex), o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const at = (k: keyof Looks, n: number, lo = 0) => (Number.isInteger(o[k]) && (o[k] as number) >= lo && (o[k] as number) < n ? o[k] : base[k]) as number;
  const id = <T extends string>(k: keyof Looks, list: readonly (readonly [T, string])[]) => (has(list, o[k]) ? o[k] : base[k]) as T;
  return {
    skin: at("skin", skins), hair: id("hair", HAIRS), bangs: id("bangs", BANGS), hairColor: at("hairColor", HAIR_COLORS.length), tips: at("tips", HAIR_COLORS.length, -1),
    eyes: id("eyes", EYES), eyeColor: at("eyeColor", EYE_COLORS.length), eyeOther: at("eyeOther", EYE_COLORS.length, -1), brow: id("brow", BROWS), mark: id("mark", MARKS),
    beard: id("beard", BEARDS), charm: id("charm", CHARMS), horn: id("horn", HORNS), hornColor: at("hornColor", HORN_COLORS.length), scale: at("scale", SCALE_COLORS.length),
    height: at("height", HEIGHTS.length), build: id("build", BUILDS), main: at("main", DYES.length, -1), accent: at("accent", DYES.length, -1),
  };
}
