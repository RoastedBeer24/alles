// 주인공을 만드는 규칙: 종족, 배경, 상단에서의 역할, 능력치, 외형 (docs/design.md 5장).
// 클래스는 classes.ts에 있다. 화면과 무관한 숫자와 글만 둔다.

import { firstLooks, type Looks } from "./appearance";
import type { ClassId } from "./classes";
import type { Grow } from "./growth";
import type { Dice } from "./rng";

export type Abil = "str" | "dex" | "con" | "int" | "wis" | "cha";
export const ABILS: Abil[] = ["str", "dex", "con", "int", "wis", "cha"];
export const ABIL_NAME: Record<Abil, string> = { str: "근력", dex: "민첩", con: "건강", int: "지능", wis: "지혜", cha: "매력" };
export const ABIL_NOTE: Record<Abil, string> = {
  str: "근접 무기, 밀기, 던지기", dex: "활과 가벼운 무기, 방어도, 우선권, 은신", con: "체력, 휴식의 회복, 집중 유지", int: "위저드의 주문", wis: "클레릭, 드루이드, 레인저의 주문과 지각", cha: "바드, 소서러, 워락, 팔라딘의 주문",
};
export type Abils = Record<Abil, number>;
export const modOf = (score: number): number => Math.floor((score - 10) / 2);

export type SkillName = "운동" | "곡예" | "은신" | "손재주" | "지각" | "생존" | "의학" | "조련" | "통찰" | "비전" | "역사" | "자연" | "종교" | "조사" | "설득" | "기만" | "위협" | "공연";
export const SKILL_ABIL: Record<SkillName, Abil> = {
  운동: "str", 곡예: "dex", 은신: "dex", 손재주: "dex", 비전: "int", 역사: "int", 자연: "int", 종교: "int", 조사: "int",
  지각: "wis", 생존: "wis", 의학: "wis", 조련: "wis", 통찰: "wis", 설득: "cha", 기만: "cha", 위협: "cha", 공연: "cha",
};
/** 지금 판정에 쓰이는 숙련. 앞의 셋은 싸움과 탐험에서, 나머지는 대화에서 쓴다. */
export const USED_SKILLS: SkillName[] = ["운동", "은신", "지각", "통찰", "의학", "설득", "기만", "위협", "손재주", "종교", "조련", "생존"];

export type RaceId = "human" | "elf" | "drow" | "halfelf" | "dwarf" | "halfling" | "gnome" | "halforc" | "tiefling" | "dragonborn";
export interface Race {
  name: string;
  note: string;
  trait: string;
  traitNote: string;
  /** 키 (사람을 1로 본 크기). */
  size: number;
  /** 고를 수 있는 피부색 (외형 목록의 색 번호가 아니라 색 그대로). */
  skins: string[];
}
const FLESH = ["#fbdccb", "#fdeae0", "#f6cba8", "#e8b088", "#cf8f64", "#a96c48", "#7e4c34", "#5a3628"];
export const RACES: Record<RaceId, Race> = {
  human: { name: "인간", note: "소드 코스트 어디에나 있다. 짧은 삶만큼 서두르고, 무엇이든 해낸다.", trait: "끈기", traitNote: "짧은 휴식을 한 번 더 할 수 있다", size: 1, skins: FLESH },
  elf: { name: "엘프", note: "숲과 별빛 아래에서 수백 년을 산다. 눈과 귀가 밝다.", trait: "예민한 감각", traitNote: "숨은 적을 찾는 판정에 +2", size: 1.05, skins: ["#fbe2d2", "#fdf0e8", "#f0cba6", "#d8a478", "#b8805a", "#8a5c44", "#d2dcb8", "#c4d0e4"] },
  drow: { name: "드로우", note: "지하 세계 언더다크에서 올라온 엘프. 어둠이 편하고 햇빛 아래의 눈초리는 불편하다.", trait: "어둠의 핏줄", traitNote: "은신 판정에 +2", size: 1, skins: ["#8c86b0", "#a49ec4", "#6e6a94", "#54507a", "#7a7890", "#5e6c8c", "#9a7ca4", "#c0bcd8"] },
  halfelf: { name: "하프엘프", note: "두 세계에 걸쳐 있고 어느 쪽에도 온전히 들지 않는다.", trait: "두 핏줄", traitNote: "은신과 숨은 적 찾기 판정에 +1", size: 1, skins: FLESH },
  dwarf: { name: "드워프", note: "산과 화로의 백성. 고집과 우정이 모두 돌처럼 단단하다.", trait: "드워프의 강인함", traitNote: "레벨마다 최대 체력 +1, 독 피해 절반", size: 0.86, skins: FLESH },
  halfling: { name: "하플링", note: "작고 느긋하고 이상하리만치 운이 좋다.", trait: "행운", traitNote: "d20에서 1이 나오면 한 번 다시 굴린다", size: 0.8, skins: FLESH },
  gnome: { name: "노움", note: "호기심이 두려움보다 크다. 손은 늘 무언가를 만지작거린다.", trait: "작은 체구", traitNote: "은신 판정에 +1", size: 0.8, skins: FLESH },
  halforc: { name: "하프오크", note: "거친 피와 거친 소문을 함께 짊어지고 산다.", trait: "불굴", traitNote: "쓰러질 피해를 받아도 체력 1로 버틴다. 휴식마다 한 번", size: 1.1, skins: ["#a8c088", "#c2cc9c", "#86a46e", "#6c8a5c", "#b4b088", "#8ca8a0", "#d8c4a4", "#587050"] },
  tiefling: { name: "티플링", note: "먼 조상이 지옥과 맺은 계약이 뿔과 꼬리로 남았다.", trait: "지옥의 저항", traitNote: "불 피해를 절반만 받는다", size: 1.03, skins: ["#d8645c", "#b84450", "#f0a090", "#9c5490", "#7c68b8", "#5c78b4", "#f4d0c0", "#6a4458"] },
  dragonborn: { name: "드래곤본", note: "용의 피를 이은 자긍심 높은 전사들. 사람의 얼굴에 뿔과 비늘, 꼬리가 났다.", trait: "브레스", traitNote: "휴식마다 한 번, 앞으로 불을 뿜는 기술을 쓴다", size: 1.1, skins: FLESH },
};

export type BackId = "soldier" | "criminal" | "acolyte" | "sage" | "noble" | "urchin" | "entertainer" | "artisan" | "hermit" | "folk" | "sailor" | "outlander";
export const BACKS: Record<BackId, { name: string; note: string; skills: [SkillName, SkillName] }> = {
  soldier: { name: "군인", note: "대열에서 버티는 법과, 대열이 무너졌을 때 달아나는 법을 배웠다.", skills: ["운동", "위협"] },
  criminal: { name: "범죄자", note: "문은 잠겨 있을 때 더 흥미롭다.", skills: ["기만", "은신"] },
  acolyte: { name: "사제 수련생", note: "신전에서 자랐다. 기도문은 아직도 잠꼬대로 나온다.", skills: ["통찰", "종교"] },
  sage: { name: "학자", note: "도서관의 먼지 냄새가 고향 냄새다.", skills: ["비전", "역사"] },
  noble: { name: "귀족", note: "이름에는 무게가 있고, 때로는 빚도 있다.", skills: ["역사", "설득"] },
  urchin: { name: "거리의 아이", note: "골목의 지름길과 빵집이 문 닫는 시각을 안다.", skills: ["손재주", "은신"] },
  entertainer: { name: "유랑 예인", note: "박수와 야유를 모두 삼키며 살았다.", skills: ["곡예", "공연"] },
  artisan: { name: "길드 장인", note: "손으로 만든 것의 값을 정확히 매긴다.", skills: ["통찰", "설득"] },
  hermit: { name: "은둔자", note: "오래 혼자였다. 그동안 무언가를 깨달았다.", skills: ["의학", "종교"] },
  folk: { name: "민중 영웅", note: "고향에서는 아직도 그날 일을 노래로 부른다.", skills: ["조련", "생존"] },
  sailor: { name: "뱃사람", note: "흔들리지 않는 땅이 오히려 어색하다.", skills: ["운동", "지각"] },
  outlander: { name: "이방인", note: "도시의 성벽 밖, 지도가 끝나는 곳에서 왔다.", skills: ["운동", "생존"] },
};

export type RoleId = "guard" | "scout" | "porter" | "clerk" | "passenger" | "stowaway";
/** 상단에서 맡았던 일. 처음 지닌 것이 달라지고, 나중에 첫 장면과 생존자들의 태도가 달라진다. */
export const ROLES: Record<RoleId, { name: string; note: string; kit: string; potions: number; flasks: number; gold: number }> = {
  guard: { name: "호위병", note: "삯을 받고 짐마차 곁을 걸었다. 지키지 못했다.", kit: "회복 물약 하나 더", potions: 1, flasks: 0, gold: 0 },
  scout: { name: "길잡이", note: "앞서가며 길을 살폈다. 그런데 이번 길은 누군가 바꾸었다.", kit: "화염병 하나 더", potions: 0, flasks: 1, gold: 0 },
  porter: { name: "짐꾼", note: "상자를 싣고 내렸다. 하나는 이상하게 따뜻했다.", kit: "화염병과 금화 5닢", potions: 0, flasks: 1, gold: 5 },
  clerk: { name: "상인의 조수", note: "장부를 적었다. 맞지 않는 줄이 하나 있었다.", kit: "금화 20닢", potions: 0, flasks: 0, gold: 20 },
  passenger: { name: "승객", note: "판달린까지 가는 자리를 샀을 뿐이다.", kit: "금화 12닢", potions: 0, flasks: 0, gold: 12 },
  stowaway: { name: "밀항자", note: "짐칸의 천 아래에 숨어 있었다. 그래서 살았다.", kit: "회복 물약 하나 더", potions: 1, flasks: 0, gold: 0 },
};

export interface Hero {
  name: string;
  race: RaceId;
  cls: ClassId;
  sex: "f" | "m";
  back: BackId;
  role: RoleId;
  /** 종족 보너스까지 더한 능력치. */
  abil: Abils;
  /** 레벨이 오르며 고른 길과 단련 (growth.ts). abil에는 이미 더해져 있다. 게임 안에서만 붙고, 만든 캐릭터의 목록에는 없다. */
  grow?: Grow;
  /** 외형 (appearance.ts). 화면에만 쓰인다. */
  looks: Looks;
  /** 클래스의 차림 대신 입는 옷 (맵에 사는 사람들만). 화면에만 쓰인다. */
  garb?: Garb;
  /** 아직 다 자라지 않은 아이. */
  kid?: true;
}
/** 농부, 방앗간 안주인, 여관 주인, 보따리장수, 젠타림 대원과 대장, 산적과 두목, 다친 호위병, 귀족의 심부름꾼, 돈 받고 싸우는 용병, 재꾼, 가죽을 두른 황야의 오크, 대장간의 앞치마, 무대에 올릴 왕의 옷, 바깥일을 모르는 이들의 긴 옷. */
export type Garb = "farmer" | "wife" | "keeper" | "peddler" | "zhent" | "captain" | "bandit" | "chief" | "wounded" | "envoy" | "sellsword" | "digger" | "hide" | "smith" | "royal" | "scribe";

// ---- 점수 배분: 5판의 27점

export const BUDGET = 27;
const COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
export const MIN_SCORE = 8, MAX_SCORE = 15;
export const spent = (a: Abils): number => ABILS.reduce((n, k) => n + (COST[a[k]] ?? 99), 0);
/** 능력치 여섯을 굴린다: 4d6에서 가장 낮은 눈을 뺀다. 큰 것부터 늘어놓는다. */
export function rollScores(dice: Dice): number[] {
  return ABILS.map(() => {
    const d = [1, 2, 3, 4].map(() => dice.d(6)).sort((a, b) => a - b);
    return d[1] + d[2] + d[3];
  }).sort((a, b) => b - a);
}

/** 클래스를 고르기 전의 주인공과 같은 값이다. 시험과 장면 찍기가 이 값을 쓴다. */
export const DEFAULT_HERO: Hero = {
  name: "여행자", race: "halfelf", cls: "fighter", sex: "m", back: "folk", role: "passenger",
  abil: { str: 16, dex: 12, con: 14, int: 8, wis: 12, cha: 10 }, looks: firstLooks("halfelf", "m"),
};
