// 등장인물. 이름은 모두 가칭이다 (docs/design.md 4장).

import { firstLooks, type Looks } from "../sim/appearance";
import type { Boon, PathId } from "../sim/growth";
import type { ClassId } from "../sim/classes";
import type { Abils, Garb, Hero, RaceId } from "../sim/hero";
import type { Npc, Pal } from "./types";

export interface Person {
  name: string;
  /** 이름 아래에 적는 한 줄. */
  title: string;
  /** 사람 몸을 한 인물의 능력. 고블린은 비워 둔다. */
  hero: Hero | null;
  /** 사람 몸이 아니면 무엇인가. 적지 않으면 고블린이다. */
  kind?: "wolf" | "boss" | "king" | "shaman" | "nothic" | "horse" | "ashen" | "drake" | "stag" | "chief" | "ogre" | "wyvern" | "sheep";
  /** 같은 편이 당하면 함께 나선다. */
  side?: string;
  /** 같은 종류보다 튼튼하면 그 체력. */
  hp?: number;
  /** 이 이름의 적 무리와 한패다. 어느 쪽이 싸우든 함께 나선다. */
  band?: string;
  /** 덫이나 사슬에 묶여 밀거나 들 수 없다. */
  stuck?: true;
  /** 동료 후보가 레벨이 오르며 고르는 길과 단련의 차례 (growth.ts). */
  grow?: { path: PathId; boons?: Boon[] };
  /** 칼을 뽑아 들 사람인가. 아니면 싸움을 보고 달아난다. */
  brave: boolean;
  /** 돌아설 때, 편을 들 때, 달아날 때 외치는 말. */
  cries?: Partial<Record<"turn" | "join" | "flee", string[]>>;
}
const abil = (str: number, dex: number, con: number, int: number, wis: number, cha: number): Abils => ({ str, dex, con, int, wis, cha });
/** 맵에 사는 사람. 차림은 클래스가 아니라 garb를 따른다. 싸움을 모르는 사람은 맨손(몽크)이다. */
const local = (name: string, race: RaceId, sex: "f" | "m", cls: ClassId, garb: Garb, looks: Partial<Looks>, a = abil(11, 10, 11, 10, 11, 10)): Hero =>
  ({ name, race, cls, sex, back: "folk", role: "guard", abil: a, looks: { ...firstLooks(race, sex), ...looks }, garb });

export const PEOPLE: Record<Npc, Person> = {
  surina: {
    name: "수리나", title: "상단의 호위대장", side: "caravan", grow: { path: "battlemaster", boons: ["str+str", "sentinel", "str+con"] }, brave: true,
    cries: { turn: ["…그쪽이었습니까.", "검을 뽑은 건 그쪽입니다. 물러서지 않겠습니다."], join: ["거기서 멈추십시오!", "이 사람에게서 떨어지십시오!"] },
    hero: { name: "수리나", race: "dragonborn", cls: "fighter", sex: "f", back: "soldier", role: "guard", abil: { str: 17, dex: 12, con: 15, int: 10, wis: 12, cha: 10 }, looks: firstLooks("dragonborn", "f") },
  },
  vistra: {
    name: "비스트라", title: "티모라의 사제", side: "temple", grow: { path: "life", boons: ["wis+wis", "healer", "caster"] }, brave: true,
    cries: { turn: ["진심이야? …좋아. 판을 깬 건 너야.", "여신님, 이번엔 제가 던질게요!"], join: ["야! 그만두지 못해!", "다친 사람한테 무슨 짓이야!"] },
    hero: { name: "비스트라", race: "dwarf", cls: "cleric", sex: "f", back: "acolyte", role: "passenger", abil: { str: 14, dex: 10, con: 15, int: 8, wis: 16, cha: 13 }, looks: firstLooks("dwarf", "f") },
  },
  cora: {
    name: "코라", title: "짐칸의 밀항자", grow: { path: "assassin", boons: ["dex+dex", "skulker", "lucky", "mobile"] }, brave: false,
    cries: { turn: ["잠깐, 잠깐! 말로 하자니까!"], flee: ["난 못 봤어! 아무것도 못 봤다고!"] },
    hero: { name: "코라", race: "halfling", cls: "rogue", sex: "f", back: "criminal", role: "passenger", abil: abil(8, 17, 13, 13, 11, 15), looks: firstLooks("halfling", "f") },
  },
  naivara: {
    name: "나이바라", title: "숲길잡이", grow: { path: "hunter", boons: ["dex+dex", "sharp", "dex+wis"] }, brave: true,
    cries: { turn: ["…그 화살은 되돌려 주지."], join: ["거기까지다. 활을 겨누고 있다."] },
    hero: { name: "나이바라", race: "elf", cls: "ranger", sex: "f", back: "outlander", role: "guard", abil: abil(12, 17, 13, 11, 15, 8), looks: firstLooks("elf", "f") },
  },
  callista: {
    name: "칼리스타", title: "떠돌이 악사", side: "inn", grow: { path: "lore", boons: ["cha+cha", "silver", "caster"] }, brave: true,
    cries: { turn: ["어머. 이 곡은 끝이 나쁜데."], join: ["손님, 연주 중에는 앉아 계셔야죠."] },
    hero: { name: "칼리스타", race: "tiefling", cls: "bard", sex: "f", back: "entertainer", role: "passenger", abil: abil(9, 15, 12, 13, 10, 17), looks: firstLooks("tiefling", "f") },
  },
  rowan: {
    name: "로완", title: "상단이 나르던 사람", side: "abbey", grow: { path: "wild", boons: ["cha+cha", "adept", "caster"] }, brave: true,
    cries: { turn: ["…결국 너도 나를 묶으러 온 거네.", "가까이 오지 마. 나도 어떻게 될지 몰라!"], join: ["구름한테서 떨어져!", "그만해! 다들 그만하라고!"] },
    hero: { name: "로완", race: "human", cls: "sorcerer", sex: "f", back: "acolyte", role: "passenger", abil: abil(9, 14, 14, 13, 11, 17), looks: firstLooks("human", "f") },
  },
  gureum: {
    name: "구름", title: "연이도에서 온 수도승", side: "abbey", grow: { path: "openhand", boons: ["dex+dex", "wis+wis", "steady"] }, brave: true,
    cries: { turn: ["…알겠습니다. 비키지 않겠습니다."], join: ["그 손을 놓으시지요.", "여기까지입니다."] },
    hero: { name: "구름", race: "human", cls: "monk", sex: "f", back: "hermit", role: "guard", abil: abil(13, 17, 14, 11, 16, 8), looks: firstLooks("human", "f") },
  },
  tomben: { name: "톰벤", title: "방앗간 주인", side: "mill", brave: false, cries: { flee: ["여보, 뛰어! 뛰라고!"] }, hero: local("톰벤", "human", "m", "monk", "farmer", { hair: "crop", hairColor: 1, beard: "full", eyes: "droop", build: "heavy", main: 14, accent: 4 }) },
  eilda: { name: "에일다", title: "방앗간 안주인", side: "mill", brave: false, cries: { flee: ["사람 살려! 톰벤!"] }, hero: local("에일다", "human", "f", "monk", "wife", { hair: "bob", hairColor: 3, eyes: "keen", eyeColor: 0, mark: "freckles", main: 5, accent: 7 }) },
  doran: { name: "도란", title: "상단의 호위병", side: "caravan", brave: false, cries: { flee: ["또… 또냐…!"] }, hero: local("도란", "human", "m", "fighter", "wounded", { hair: "short", hairColor: 2, eyes: "droop", eyeColor: 3, main: 0, accent: 7 }, abil(15, 12, 14, 9, 11, 10)) },
  brum: { name: "브룸", title: "세 갈래 여관의 주인", side: "inn", brave: true, cries: { turn: ["내 집에서 칼을 뽑아?"], join: ["누가 내 손님한테 손을 대!"] }, hero: local("브룸", "halforc", "m", "monk", "keeper", { hair: "bald", beard: "braided", eyes: "sleepy", build: "heavy", height: 3, main: 13, accent: 8 }, abil(17, 14, 16, 10, 14, 11)) },
  fibs: { name: "핍스", title: "보따리장수", side: "inn", brave: false, cries: { flee: ["짐은 두고 갈게! 아니, 안 두고 가!"] }, hero: local("핍스", "gnome", "f", "monk", "peddler", { hair: "twin", hairColor: 14, tips: 6, eyes: "round", eyeColor: 1, charm: "glasses", main: 9, accent: 6 }) },
  rask: { name: "라스크", title: "젠타림의 검문대장", side: "zhent", brave: true, cries: { turn: ["검은 뱀의 이름으로, 베어라."], join: ["젠타림을 건드렸군."] }, hero: local("라스크", "human", "m", "fighter", "captain", { hair: "short", bangs: "back", hairColor: 7, eyes: "keen", eyeColor: 10, brow: "thick", mark: "slash", beard: "goatee", build: "strong", height: 3, main: 13, accent: 10 }, abil(16, 13, 15, 13, 12, 14)) },
  sela: { name: "세라", title: "검문소의 보초", side: "zhent", brave: true, hero: local("세라", "human", "f", "rogue", "zhent", { hair: "tail", bangs: "veil", hairColor: 2, eyes: "sharp", eyeColor: 9, main: 13, accent: 13 }, abil(12, 15, 12, 10, 10, 10)) },
  gort: { name: "고르트", title: "검문소의 보초", side: "zhent", brave: true, hero: local("고르트", "halforc", "m", "fighter", "zhent", { hair: "mane", hairColor: 2, build: "heavy", main: 13, accent: 13 }, abil(16, 11, 14, 8, 10, 9)) },
  dorrin: { name: "더린", title: "취한 손님", side: "zhent", brave: true, hero: local("더린", "dwarf", "m", "fighter", "zhent", { hair: "short", hairColor: 5, beard: "full", eyes: "sleepy", main: 13, accent: 13 }, abil(15, 10, 15, 9, 10, 9)) },
  morgan: { name: "모르간", title: "산적이 된 용병", side: "bandit", brave: true, cries: { turn: ["그럼 하던 대로 하지."], join: ["야, 다들 일어나!"] }, hero: local("모르간", "halfelf", "f", "fighter", "chief", { hair: "mane", bangs: "swept", hairColor: 5, eyes: "keen", eyeColor: 3, charm: "patch", build: "strong", main: 14, accent: 8 }, abil(16, 13, 14, 10, 11, 13)) },
  pike: { name: "파이크", title: "모르간의 부하", side: "bandit", brave: true, hero: local("파이크", "human", "m", "rogue", "bandit", { hair: "short", hairColor: 1, main: 14, accent: 7 }, abil(12, 14, 12, 8, 10, 8)) },
  wren: { name: "렌", title: "모르간의 부하", side: "bandit", brave: true, hero: local("렌", "halfling", "m", "ranger", "bandit", { hair: "short", hairColor: 3, main: 5, accent: 13 }, abil(10, 15, 12, 9, 12, 8)) },
  grik: { name: "그릭", title: "길세를 걷는 고블린", hero: null, side: "goblin", brave: true, cries: { turn: ["길세 없다! 그럼 피로 낸다!"] } },
  greyjaw: { name: "회색턱", title: "덫에 걸린 우두머리 늑대", hero: null, kind: "wolf", side: "wolf", stuck: true, brave: true },
  nib: { name: "니브", title: "다친 고블린", hero: null, side: "cragmaw", brave: false, cries: { turn: ["산 놈이다! 산 놈이 니브 죽인다!"], flee: ["니브 못 봤다! 니브 아무것도 못 봤다!"] } },
  // ---- 크래그모 소굴
  skab: { name: "스캅", title: "정문의 초병", hero: null, band: "guard", brave: true, cries: { turn: ["북! 북! 북 쳐라!"] } },
  mok: { name: "모크", title: "셈이 밝은 부두목", hero: null, hp: 14, band: "abacus", brave: true, cries: { turn: ["셈이 끝났다. 너희가 빠진다."] } },
  gurz: { name: "구르즈", title: "크래그모의 우두머리", hero: null, kind: "boss", hp: 46, band: "throne", brave: true, cries: { turn: ["구르즈가 간다! 전부 비켜라!"] } },
  maren: { name: "마렌", title: "상단의 마부", side: "caravan", brave: false, cries: { flee: ["탐! 뛰어!"] }, hero: local("마렌", "human", "f", "monk", "wounded", { hair: "tail", hairColor: 8, eyes: "keen", eyeColor: 2, main: 7, accent: 1 }, abil(12, 13, 13, 11, 14, 10)) },
  tam: { name: "탐", title: "상단의 짐꾼", side: "caravan", brave: false, cries: { flee: ["아줌마아!"] }, hero: local("탐", "halfling", "m", "monk", "wounded", { hair: "crop", hairColor: 3, eyes: "round", eyeColor: 1, mark: "freckles", main: 4, accent: 8 }, abil(11, 14, 12, 10, 11, 12)) },
  // ---- 크래그모 성
  urg: { name: "우르그", title: "크래그모 성의 왕", hero: null, kind: "king", side: "king", band: "crown", brave: true, cries: { turn: ["왕 앞에서 칼을 뽑아? 머리부터 내놔라!"] } },
  valen: { name: "발렌", title: "네버윈터에서 온 심부름꾼", side: "envoy", band: "envoy", brave: true, cries: { turn: ["하넬! 돈값을 하시오!"], join: ["증인은 필요 없소. 모두 치우시오."] }, hero: local("발렌", "human", "m", "wizard", "envoy", { hair: "short", bangs: "back", hairColor: 0, eyes: "keen", eyeColor: 9, beard: "goatee", charm: "glasses", main: 10, accent: 6 }, abil(9, 14, 12, 16, 12, 14)) },
  hanel: { name: "하넬", title: "용병대의 대장", side: "envoy", band: "envoy", brave: true, cries: { turn: ["좋아, 몸 좀 풀까."], join: ["일이다! 받은 만큼만 해!"] }, hero: local("하넬", "halfelf", "f", "fighter", "sellsword", { hair: "short", bangs: "swept", hairColor: 6, eyes: "keen", eyeColor: 8, mark: "slash", build: "strong", height: 3, main: 0, accent: 10 }, abil(16, 13, 14, 11, 12, 12)) },
  kol: { name: "콜", title: "하넬의 용병", side: "envoy", band: "envoy", brave: true, hero: local("콜", "dwarf", "m", "fighter", "sellsword", { hair: "bald", hairColor: 5, beard: "braided", main: 0, accent: 10 }, abil(15, 10, 15, 9, 11, 9)) },
  isra: { name: "이즈라", title: "하넬의 용병", side: "envoy", band: "envoy", brave: true, hero: local("이즈라", "human", "f", "ranger", "sellsword", { hair: "tail", hairColor: 2, eyes: "sharp", eyeColor: 1, main: 0, accent: 10 }, abil(11, 16, 12, 10, 13, 10)) },
  den: { name: "덴", title: "하넬의 용병", side: "envoy", band: "envoy", brave: true, hero: local("덴", "human", "m", "fighter", "sellsword", { hair: "crop", hairColor: 3, eyes: "round", main: 0, accent: 10 }, abil(14, 13, 13, 9, 10, 11)) },
  zra: { name: "즈라", title: "불을 무서워하는 주술사", hero: null, kind: "shaman", side: "chapel", band: "chapel", brave: true, cries: { turn: ["불이 온다! 즈라가 부르는 불이다!"] } },
  vog: { name: "보그", title: "성문의 초병", hero: null, side: "king", band: "gate", brave: true, cries: { turn: ["침입자! 돌 떨어뜨려라!"] } },
  tik: { name: "틱", title: "내기에 진 고블린", hero: null, side: "king", band: "yard", brave: false, cries: { flee: ["틱 판돈 두고 간다! 안 건드렸다!"] } },
  pella: { name: "펠라", title: "잡혀 온 요리사", side: "kitchen", brave: false, cries: { flee: ["국자 내려놔! 뛰어, 오토!"] }, hero: local("펠라", "human", "f", "monk", "wife", { hair: "bun", hairColor: 5, eyes: "droop", eyeColor: 2, build: "heavy", main: 7, accent: 5 }, abil(12, 10, 13, 11, 15, 12)) },
  otto: { name: "오토", title: "잡혀 온 땜장이", side: "kitchen", brave: false, cries: { flee: ["나는 여기 없었어요!"] }, hero: local("오토", "gnome", "m", "monk", "farmer", { hair: "crop", hairColor: 8, beard: "full", eyes: "round", eyeColor: 3, charm: "glasses", main: 4, accent: 8 }, abil(8, 13, 11, 15, 11, 10)) },
  adan: { name: "아단", title: "갇힌 용병", side: "adan", brave: true, cries: { turn: ["하, 또 속았군."] }, hero: local("아단", "human", "m", "fighter", "wounded", { hair: "tail", hairColor: 1, eyes: "droop", eyeColor: 5, beard: "goatee", main: 0, accent: 10 }, abil(15, 13, 14, 10, 12, 12)) },
  // ---- 판달린
  roywyn: {
    name: "로이윈", title: "방값이 밀린 마법사", side: "town", grow: { path: "evoker", boons: ["int+int", "adept", "caster"] }, brave: true,
    cries: { turn: ["잠깐, 계산이 틀렸는데? …아, 너희가 틀린 거구나."], join: ["그 사람은 안 돼! 아직 물어볼 게 남았단 말이야!"] },
    hero: { name: "로이윈", race: "gnome", cls: "wizard", sex: "f", back: "sage", role: "passenger", abil: abil(8, 14, 13, 17, 12, 11), looks: firstLooks("gnome", "f") },
  },
  westra: {
    name: "웨스트라", title: "묘지를 지키는 기사", side: "grave", grow: { path: "vengeance", boons: ["str+str", "cha+cha", "steady"] }, brave: true,
    cries: { turn: ["무덤 앞이다. 짧게 끝내지."], join: ["검을 거둬라. 두 번 말하지 않는다."] },
    hero: { name: "웨스트라", race: "halfelf", cls: "paladin", sex: "f", back: "soldier", role: "guard", abil: abil(17, 10, 14, 9, 12, 15), looks: firstLooks("halfelf", "f") },
  },
  hilde: { name: "힐데", title: "돌언덕 여관의 주인", side: "town", brave: false, cries: { flee: ["부엌으로! 다들 부엌으로!"] }, hero: local("힐데", "human", "f", "monk", "keeper", { hair: "bun", hairColor: 7, eyes: "keen", eyeColor: 0, build: "heavy", main: 8, accent: 11 }, abil(13, 10, 13, 12, 15, 13)) },
  barsen: { name: "바르센", title: "잡화점 주인", side: "town", hp: 22, brave: true, cries: { turn: ["외상은 줘도 이건 못 참아!"], join: ["내 손님이야! 손 떼!"] }, hero: local("바르센", "human", "m", "ranger", "keeper", { hair: "bald", hairColor: 1, beard: "full", eyes: "droop", eyeColor: 0, build: "heavy", main: 4, accent: 6 }, abil(13, 13, 13, 12, 13, 12)) },
  dagna: { name: "다그나", title: "대장장이", side: "town", hp: 26, brave: true, cries: { turn: ["망치질할 게 하나 늘었네."], join: ["비켜! 쇠는 내가 두드려!"] }, hero: local("다그나", "dwarf", "f", "fighter", "farmer", { hair: "braid", hairColor: 5, eyes: "keen", eyeColor: 1, brow: "thick", mark: "scar", build: "strong", main: 14, accent: 7 }, abil(17, 10, 16, 11, 12, 10)) },
  harlan: { name: "할란", title: "판달린의 이장", side: "town", brave: false, cries: { flee: ["나는 서명만 했소! 서명만!"] }, hero: local("할란", "human", "m", "monk", "envoy", { hair: "crop", hairColor: 7, eyes: "droop", eyeColor: 5, beard: "goatee", build: "heavy", main: 3, accent: 6 }, abil(10, 9, 11, 12, 10, 13)) },
  cedric: { name: "세드릭", title: "네버윈터의 조사관", side: "envoy", band: "inspector", brave: true, cries: { turn: ["유감입니다. 보고서에는 '저항함'이라고 적지요."] }, hero: local("세드릭", "human", "m", "wizard", "envoy", { hair: "short", bangs: "back", hairColor: 2, eyes: "sleepy", eyeColor: 10, charm: "glasses", mark: "mole", main: 12, accent: 8 }, abil(9, 14, 13, 17, 13, 14)) },
  yeva: { name: "예바", title: "행운의 성소의 사제", side: "town", hp: 22, brave: true, cries: { turn: ["티모라께서 오늘은 제 편이시면 좋겠네요."], join: ["성소 앞에서는 안 됩니다!"] }, hero: local("예바", "halfelf", "f", "cleric", "wife", { hair: "long", bangs: "parted", hairColor: 3, eyes: "droop", eyeColor: 4, charm: "earring", main: 0, accent: 11 }, abil(12, 11, 13, 12, 16, 14)) },
  mirna: { name: "미르나", title: "광산 거래소의 지배인", side: "zhent", band: "exchange", brave: true, cries: { turn: ["장부에 붉은 줄을 긋죠."], join: ["젠타림의 문턱 안이에요."] }, hero: local("미르나", "human", "f", "rogue", "captain", { hair: "bob", bangs: "even", hairColor: 2, eyes: "sleepy", eyeColor: 9, mark: "mole", charm: "earring", main: 13, accent: 6 }, abil(10, 16, 12, 15, 13, 15)) },
  bekk: { name: "베크", title: "거래소의 경비", side: "zhent", band: "exchange", brave: true, hero: local("베크", "halforc", "m", "fighter", "zhent", { hair: "mane", hairColor: 2, eyes: "sleepy", build: "heavy", main: 13, accent: 13 }, abil(16, 11, 15, 8, 11, 9)) },
  edran: { name: "에드란", title: "과수원의 은퇴한 모험가", side: "town", hp: 30, brave: true, cries: { turn: ["허리가 아픈 날만 골라서 오는군."], join: ["늙었다고 안 보이는 줄 아나!"] }, hero: local("에드란", "human", "m", "fighter", "farmer", { hair: "tail", hairColor: 8, eyes: "keen", eyeColor: 5, beard: "full", mark: "slash", main: 5, accent: 14 }, abil(15, 12, 13, 12, 15, 12)) },
  mila: { name: "밀라", title: "하플링 농장의 안주인", side: "farm", brave: false, cries: { flee: ["건초 속으로! 숨소리도 내지 마!"] }, hero: local("밀라", "halfling", "f", "monk", "wife", { hair: "braid", hairColor: 0, eyes: "round", eyeColor: 0, main: 6, accent: 4 }, abil(9, 13, 12, 11, 14, 13)) },
  grun: { name: "그룬", title: "발이 묶인 광부", side: "camp", hp: 26, brave: true, cries: { turn: ["곡괭이는 바위에만 쓰는 게 아냐!"], join: ["어이! 천막촌 사람 건드리지 마!"] }, hero: local("그룬", "dwarf", "m", "fighter", "farmer", { hair: "short", hairColor: 2, beard: "braided", eyes: "droop", eyeColor: 1, mark: "scar", build: "heavy", main: 14, accent: 12 }, abil(16, 9, 15, 10, 12, 9)) },
  asha: { name: "아샤", title: "숲에서 온 피난민", side: "camp", hp: 22, brave: true, cries: { join: ["그만! 여기까지 와서 또 이러기야?"] }, hero: local("아샤", "halfelf", "f", "ranger", "farmer", { hair: "tail", bangs: "wild", hairColor: 1, eyes: "sharp", eyeColor: 3, mark: "freckles", main: 4, accent: 14 }, abil(11, 15, 12, 10, 14, 10)) },
  nan: { name: "난 할멈", title: "우물가의 노점상", side: "town", brave: false, cries: { flee: ["사과는 두고 가! 아니, 내가 간다!"] }, hero: local("난", "human", "f", "monk", "peddler", { hair: "bun", hairColor: 8, eyes: "sleepy", eyeColor: 10, height: 0, main: 9, accent: 6 }, abil(7, 9, 10, 13, 16, 14)) },
  // 붉은 망토. 자리마다 다른 무리다: 하나가 싸운다고 모두 몰려오지는 않는다
  idris: { name: "이드리스", title: "붉은 망토의 두목 대리", side: "cloak", band: "tavern", hp: 34, brave: true, cries: { turn: ["말로 끝내 주려고 했는데. 토르브!"], join: ["누가 내 술집에서 칼을 뽑아?"] }, hero: local("이드리스", "tiefling", "f", "rogue", "chief", { hair: "long", bangs: "veil", hairColor: 14, eyes: "sharp", eyeColor: 2, horn: "spire", hornColor: 2, main: 7, accent: 13 }, abil(12, 17, 14, 13, 13, 16)) },
  torv: { name: "토르브", title: "이드리스의 주먹", side: "cloak", band: "tavern", hp: 24, brave: true, hero: local("토르브", "human", "m", "fighter", "bandit", { hair: "bald", hairColor: 1, beard: "full", eyes: "sleepy", mark: "scar", build: "heavy", height: 4, main: 7, accent: 13 }, abil(17, 9, 15, 8, 10, 9)) },
  nils: { name: "닐스", title: "주사위를 굴리는 노름꾼", side: "cloak", band: "tavern", brave: false, cries: { flee: ["판돈은 두고 간다! 다음 판에!"] }, hero: local("닐스", "halfling", "m", "rogue", "bandit", { hair: "short", bangs: "swept", hairColor: 4, eyes: "sleepy", eyeColor: 2, charm: "earring", main: 7, accent: 6 }, abil(8, 17, 11, 12, 12, 15)) },
  pol: { name: "폴", title: "통행세를 걷는 붉은 망토", side: "cloak", band: "tollgate", brave: true, cries: { turn: ["아, 진짜 귀찮게!"] }, hero: local("폴", "human", "m", "fighter", "bandit", { hair: "short", hairColor: 0, eyes: "round", eyeColor: 0, main: 7, accent: 14 }, abil(14, 12, 13, 9, 10, 11)) },
  gemma: { name: "젬마", title: "통행세를 적는 붉은 망토", side: "cloak", band: "tollgate", brave: true, hero: local("젬마", "human", "f", "ranger", "bandit", { hair: "tail", hairColor: 5, eyes: "keen", eyeColor: 3, charm: "band", main: 7, accent: 13 }, abil(10, 15, 12, 12, 13, 11)) },
  oda: { name: "오다", title: "저택의 문지기", side: "cloak", band: "manor", brave: true, cries: { turn: ["저택은 닫혔어. 너희도 닫아 줄게."] }, hero: local("오다", "halforc", "f", "fighter", "bandit", { hair: "mane", hairColor: 2, eyes: "keen", eyeColor: 2, build: "strong", main: 7, accent: 13 }, abil(16, 12, 15, 10, 12, 10)) },
  sten: { name: "스텐", title: "저택의 활잡이", side: "cloak", band: "manor", brave: true, hero: local("스텐", "human", "m", "ranger", "bandit", { hair: "crop", hairColor: 3, eyes: "droop", eyeColor: 5, beard: "goatee", main: 7, accent: 5 }, abil(11, 16, 12, 10, 14, 8)) },
  rik: { name: "릭", title: "수금하러 다니는 붉은 망토", side: "cloak", band: "square", brave: true, cries: { turn: ["나, 나 혼자 아니거든?"] }, hero: local("릭", "human", "m", "rogue", "bandit", { hair: "mane", bangs: "wild", hairColor: 6, eyes: "round", eyeColor: 0, mark: "freckles", main: 7, accent: 7 }, abil(11, 15, 12, 9, 9, 12)) },
  // ---- 트레센다 저택 지하
  tallis: {
    name: "탈리스", title: "틈에 사는 드로우", grow: { path: "oldone", boons: ["cha+cha", "skulker", "caster"] }, brave: true,
    cries: { turn: ["…등불을 끄지 않는 사람이었네요.", "그분이 보고 계세요. 미안해요."], join: ["그만하세요. 소리가 너무 밝아요."] },
    hero: { name: "탈리스", race: "drow", cls: "warlock", sex: "f", back: "hermit", role: "passenger", abil: abil(8, 14, 14, 12, 12, 17), looks: firstLooks("drow", "f") },
  },
  hester: { name: "헤스터", title: "네버윈터의 측량사", side: "cloak", band: "study", hp: 40, brave: true, cries: { turn: ["오차는 지워야 해요. 유감이지만, 당신들은 오차예요."], join: ["누가 일정을 어지럽히죠?"] }, hero: local("헤스터", "human", "f", "wizard", "envoy", { hair: "bun", bangs: "parted", hairColor: 8, eyes: "keen", eyeColor: 5, charm: "glasses", mark: "mole", main: 12, accent: 6 }, abil(9, 13, 14, 17, 13, 11)) },
  gav: { name: "개브", title: "측량사의 말 없는 호위", side: "cloak", band: "study", hp: 32, brave: true, hero: local("개브", "halforc", "m", "fighter", "bandit", { hair: "bald", beard: "goatee", eyes: "keen", mark: "slash", build: "heavy", height: 4, main: 7, accent: 13 }, abil(17, 10, 16, 9, 12, 8)) },
  counter: { name: "세는 것", title: "계단 밑의 외눈", hero: null, kind: "nothic", side: "count", band: "count", brave: true, cries: { turn: ["셈을 흐트러뜨리는 아이는, 나쁜 아이다."] } },
  corin: { name: "코린", title: "술 창고의 붉은 망토", side: "cloak", band: "cellar", hp: 26, brave: true, cries: { turn: ["어차피 여기서 늙어 죽느니!"] }, hero: local("코린", "human", "m", "rogue", "bandit", { hair: "mane", bangs: "swept", hairColor: 3, eyes: "sleepy", eyeColor: 3, mark: "freckles", main: 7, accent: 5 }, abil(10, 15, 12, 11, 9, 14)) },
  benna: { name: "베나", title: "술 창고의 붉은 망토", side: "cloak", band: "cellar", hp: 32, brave: true, hero: local("베나", "dwarf", "f", "fighter", "bandit", { hair: "braid", hairColor: 2, eyes: "keen", eyeColor: 1, build: "strong", main: 7, accent: 13 }, abil(15, 10, 15, 10, 13, 9)) },
  ulf: { name: "울프", title: "교대를 기다리는 붉은 망토", side: "cloak", band: "bunks", hp: 36, brave: true, hero: local("울프", "human", "m", "fighter", "bandit", { hair: "short", hairColor: 0, beard: "full", eyes: "droop", build: "heavy", height: 4, main: 7, accent: 14 }, abil(16, 9, 15, 9, 11, 10)) },
  dunya: { name: "두냐", title: "교대를 기다리는 붉은 망토", side: "cloak", band: "bunks", hp: 26, brave: true, cries: { turn: ["그럴 줄 알았지. 울프, 일어나!"] }, hero: local("두냐", "tiefling", "f", "ranger", "bandit", { hair: "tail", hairColor: 13, eyes: "sharp", eyeColor: 9, main: 7, accent: 6 }, abil(10, 16, 12, 12, 14, 12)) },
  osk: { name: "오스크", title: "지하 마구간의 말지기", side: "cloak", brave: false, cries: { flee: ["말은 잘못 없어요! 나도요!"] }, hero: local("오스크", "gnome", "m", "monk", "bandit", { hair: "crop", hairColor: 5, eyes: "round", eyeColor: 0, mark: "freckles", main: 7, accent: 12 }, abil(8, 13, 11, 11, 15, 12)) },
  hodge: { name: "호지", title: "굴 파는 곳의 감독", side: "cloak", band: "dig", hp: 44, brave: true, cries: { turn: ["일손이 늘었군. 산 채로 잡아!"] }, hero: local("호지", "human", "m", "fighter", "bandit", { hair: "bald", hairColor: 1, beard: "goatee", eyes: "keen", mark: "scar", build: "strong", main: 7, accent: 13 }, abil(16, 11, 15, 9, 10, 12)) },
  lisk: { name: "리스크", title: "굴 파는 곳의 감독", side: "cloak", band: "dig", hp: 26, brave: true, hero: local("리스크", "halfling", "f", "rogue", "bandit", { hair: "bob", hairColor: 6, eyes: "sharp", eyeColor: 2, main: 7, accent: 7 }, abil(9, 17, 12, 11, 11, 12)) },
  jory: { name: "조리", title: "다리를 다친 광부", side: "miner", brave: false, cries: { flee: ["잠깐, 나 못 뛴다고…!"] }, hero: local("조리", "human", "m", "monk", "wounded", { hair: "short", bangs: "wild", hairColor: 3, eyes: "round", eyeColor: 0, main: 14, accent: 5 }, abil(13, 11, 12, 10, 11, 13)) },
  petra: { name: "페트라", title: "끌려온 광부", side: "miner", brave: true, cries: { join: ["조리한테서 떨어져!"] }, hero: local("페트라", "human", "f", "fighter", "farmer", { hair: "tail", hairColor: 2, eyes: "keen", eyeColor: 3, mark: "scar", build: "strong", main: 14, accent: 7 }, abil(15, 11, 14, 11, 12, 11)) },
  obb: { name: "오브", title: "끌려온 늙은 광부", side: "miner", brave: false, cries: { flee: ["무릎아, 오늘만 참아라!"] }, hero: local("오브", "dwarf", "m", "monk", "farmer", { hair: "short", hairColor: 8, beard: "braided", eyes: "droop", eyeColor: 1, build: "heavy", main: 14, accent: 12 }, abil(14, 9, 15, 12, 15, 10)) },
  pepper: { name: "후추", title: "상단의 말", hero: null, kind: "horse", side: "horse", brave: false, cries: {} },
  bramble: { name: "가시", title: "상단의 말", hero: null, kind: "horse", side: "horse", brave: false, cries: {} },
  honey: { name: "꿀", title: "상단의 말", hero: null, kind: "horse", side: "horse", brave: false, cries: {} },
  // ---- 네버윈터 숲과 선더트리
  reshana: {
    name: "레샤나", title: "숲지기", side: "warden", grow: { path: "land", boons: ["wis+wis", "caster", "tough"] }, brave: true,
    cries: { turn: ["이끼. 물러서지 마.", "숲은 두 번 묻지 않아."], join: ["그 손, 거기서 멈춰.", "내 숲에서 피를 내지 마."] },
    hero: { name: "레샤나", race: "halfelf", cls: "druid", sex: "f", back: "hermit", role: "guard", abil: abil(10, 14, 14, 11, 17, 9), looks: firstLooks("halfelf", "f") },
  },
  mossy: { name: "이끼", title: "뿔이 부러진 사슴", hero: null, kind: "stag", side: "warden", brave: true, cries: {} },
  limp: { name: "절름이", title: "덫에 다친 늑대", hero: null, kind: "wolf", side: "warden", brave: true, stuck: true, cries: {} },
  irsas: { name: "이르사스", title: "망루의 어린 녹룡", hero: null, kind: "drake", side: "drake", band: "drake", brave: true, cries: { turn: ["지루해졌어. 너희 비명은 어떤 소리일까?", "좋아. 마지막 목소리는 공짜로 받을게."] } },
  doret: { name: "도레트", title: "재꾼들의 우두머리", side: "digger", band: "diggers", hp: 28, brave: true, cries: { turn: ["삽 놓고 칼 들어! 구덩이는 이미 파 놨다!"], join: ["우리 애들한테서 떨어져!"] }, hero: local("도레트", "human", "f", "ranger", "digger", { hair: "short", bangs: "swept", hairColor: 8, eyes: "keen", eyeColor: 5, mark: "scar", main: 13, accent: 5 }, abil(13, 16, 14, 12, 14, 13)) },
  hask: { name: "하스크", title: "삽을 멘 재꾼", side: "digger", band: "diggers", hp: 18, brave: true, cries: { turn: ["묻을 게 늘었군."] }, hero: local("하스크", "halforc", "m", "fighter", "digger", { hair: "bald", hairColor: 1, eyes: "sleepy", build: "heavy", height: 4, main: 13, accent: 8 }, abil(14, 10, 12, 8, 11, 9)) },
  willa: { name: "윌라", title: "기침하는 재꾼", side: "digger", band: "diggers", brave: false, cries: { flee: ["콜록, 나, 난 품삯만 받으러…!"] }, hero: local("윌라", "human", "f", "monk", "digger", { hair: "braid", hairColor: 3, eyes: "round", eyeColor: 3, mark: "freckles", main: 13, accent: 14 }, abil(10, 12, 9, 11, 13, 12)) },
  juno: { name: "주노", title: "재꾼들의 감정사", side: "digger", band: "diggers", brave: false, cries: { flee: ["유물은 놓고 가요! 아니, 하나만!"] }, hero: local("주노", "gnome", "m", "wizard", "digger", { hair: "crop", hairColor: 5, beard: "goatee", eyes: "round", eyeColor: 8, charm: "glasses", main: 3, accent: 6 }, abil(8, 13, 12, 16, 12, 10)) },
  tolm: { name: "톨름", title: "갱을 받치던 재꾼", side: "digger", band: "diggers", hp: 18, brave: true, cries: { turn: ["곡괭이 자루가 근질근질했지."] }, hero: local("톨름", "dwarf", "m", "fighter", "digger", { hair: "short", hairColor: 5, beard: "braided", eyes: "droop", eyeColor: 1, build: "strong", main: 13, accent: 4 }, abil(13, 10, 13, 10, 12, 9)) },
  reeve: { name: "리브", title: "망을 보는 재꾼", side: "digger", band: "diggers", hp: 14, brave: true, cries: { turn: ["그럴 줄 알았어! 시위는 벌써 걸어 놨지!"] }, hero: local("리브", "halfling", "f", "ranger", "digger", { hair: "bob", hairColor: 6, eyes: "sharp", eyeColor: 4, main: 13, accent: 12 }, abil(9, 16, 12, 11, 15, 11)) },
  orsa: { name: "오르사", title: "재가 된 산파", hero: null, kind: "ashen", side: "orsa", brave: false, cries: {} },
  maud: { name: "모드", title: "재가 된 빵집 안주인", hero: null, kind: "ashen", side: "maud", brave: false, cries: {} },
  brann: { name: "브란", title: "재가 된 여관 주인", hero: null, kind: "ashen", side: "brann", brave: false, cries: {} },
  pirn: { name: "피른", title: "돌아가지 못한 사냥꾼", side: "warden", hp: 28, brave: true, cries: { turn: ["아샤한테는… 말하지 마."], join: ["이봐! 그만둬!"] }, hero: local("피른", "human", "m", "ranger", "wounded", { hair: "tail", bangs: "wild", hairColor: 3, eyes: "droop", eyeColor: 4, beard: "goatee", mark: "scar", main: 4, accent: 14 }, abil(13, 16, 13, 10, 14, 11)) },
  // ---- 와이번 토르 황야
  vola: {
    name: "볼라", title: "돌아선 오크", side: "vola", grow: { path: "berserker", boons: ["str+str", "tough", "str+con"] }, brave: true,
    cries: { turn: ["…그래. 열둘째 자리도 파 둘 걸 그랬다.", "밧줄 놔. 손이 비어야 싸우지."], join: ["거기까지. 다음은 내 도끼랑 얘기해."] },
    hero: { name: "볼라", race: "halforc", cls: "barbarian", sex: "f", back: "outlander", role: "guard", abil: abil(17, 13, 16, 9, 12, 10), looks: firstLooks("halforc", "f") },
  },
  karga: { name: "카르가", title: "부러진 어금니의 대장", hero: null, kind: "chief", side: "orc", band: "karga", brave: true, cries: { turn: ["좋다! 말이 길어서 지겹던 참이다!"], join: ["내 불가에서 피를 내? 둘러싸라!"] } },
  mung: { name: "뭉", title: "구덩이에 묶인 오거", hero: null, kind: "ogre", side: "mung", stuck: true, brave: true, cries: { turn: ["뭉 셋까지 센다. 셋."] } },
  nuga: { name: "누가", title: "이야기를 외우는 할멈", side: "orc", brave: false, cries: { flee: ["보! 이리 와! 돌아보지 말고!"] }, hero: local("누가", "halforc", "f", "monk", "hide", { hair: "braid", hairColor: 8, eyes: "sleepy", eyeColor: 1, mark: "slash", height: 1, main: 14, accent: 7 }, abil(11, 9, 13, 12, 16, 13)) },
  tarsh: { name: "타르쉬", title: "떠나고 싶은 늙은 도끼", side: "orc", hp: 40, brave: true, cries: { join: ["늙은이도 도끼는 든다!"] }, hero: local("타르쉬", "halforc", "m", "fighter", "hide", { hair: "bald", hairColor: 8, beard: "braided", eyes: "droop", eyeColor: 2, mark: "scar", build: "heavy", height: 4, main: 14, accent: 5 }, abil(15, 9, 14, 11, 14, 11)) },
  bo: { name: "보", title: "양을 갖고 싶은 아이", side: "orc", brave: false, cries: { flee: ["할머니!"] }, hero: { ...local("보", "halforc", "f", "monk", "hide", { build: "slim",  hair: "bun", bangs: "wild", hairColor: 2, eyes: "round", eyeColor: 3, height: 0, main: 5, accent: 7 }, abil(8, 13, 10, 11, 12, 13)), kid: true } },
  iso: { name: "이소", title: "떠나지 않은 양치기", side: "fold", brave: false, cries: { flee: ["양들은 두고 못 가… 아니, 간다!"] }, hero: local("이소", "human", "m", "monk", "farmer", { hair: "mane", hairColor: 8, beard: "full", eyes: "droop", eyeColor: 0, main: 12, accent: 5 }, abil(10, 10, 12, 11, 16, 11)) },
  clover: { name: "토끼풀", title: "이소의 양", hero: null, kind: "sheep", side: "flock", brave: false, cries: {} },
  cotton: { name: "목화", title: "이소의 양", hero: null, kind: "sheep", side: "flock", brave: false, cries: {} },
  pebble: { name: "조약돌", title: "이소의 양", hero: null, kind: "sheep", side: "flock", brave: false, cries: {} },
  button: { name: "단추", title: "이소의 양", hero: null, kind: "sheep", side: "flock", brave: false, cries: {} },
  heda: { name: "헤다", title: "현상금 사냥패의 대장", side: "hunter", band: "hunters", hp: 48, brave: true, cries: { turn: ["귀는 많을수록 좋지. 너희 것도 두 개씩이네."], join: ["손님이 오셨다! 시위 걸어!"] }, hero: local("헤다", "human", "f", "ranger", "bandit", { hair: "tail", bangs: "swept", hairColor: 5, eyes: "keen", eyeColor: 5, mark: "slash", main: 14, accent: 2 }, abil(13, 17, 13, 12, 14, 12)) },
  rolf: { name: "롤프", title: "덫을 놓는 사냥꾼", side: "hunter", band: "hunters", hp: 44, brave: true, hero: local("롤프", "dwarf", "m", "fighter", "bandit", { hair: "short", hairColor: 5, beard: "full", eyes: "sleepy", eyeColor: 1, build: "heavy", main: 5, accent: 14 }, abil(16, 10, 15, 11, 12, 8)) },
  minka: { name: "민카", title: "귀를 세는 사냥꾼", side: "hunter", band: "hunters", hp: 34, brave: true, hero: local("민카", "gnome", "f", "rogue", "bandit", { hair: "twin", hairColor: 13, eyes: "round", eyeColor: 8, main: 9, accent: 14 }, abil(9, 17, 12, 13, 11, 11)) },
  jaro: { name: "야로", title: "빚이 있는 사냥꾼", side: "hunter", band: "hunters", hp: 38, brave: true, hero: local("야로", "human", "m", "fighter", "bandit", { hair: "crop", hairColor: 3, eyes: "droop", eyeColor: 4, beard: "goatee", main: 0, accent: 14 }, abil(14, 13, 13, 9, 10, 10)) },
  ilse: { name: "일제", title: "말수 적은 활잡이", side: "hunter", band: "hunters", hp: 34, brave: true, hero: local("일제", "halfelf", "f", "ranger", "bandit", { hair: "bob", bangs: "veil", hairColor: 7, eyes: "sharp", eyeColor: 9, main: 13, accent: 2 }, abil(10, 17, 12, 11, 14, 9)) },
  felik: { name: "펠릭", title: "돈을 나르던 서기", side: "clerk", brave: false, cries: { flee: ["나는 숫자만 적었어요! 숫자만!"] }, hero: local("펠릭", "human", "m", "monk", "envoy", { hair: "short", bangs: "wild", hairColor: 1, eyes: "round", eyeColor: 5, charm: "glasses", main: 13, accent: 7 }, abil(8, 11, 10, 15, 12, 11)) },
  talon: { name: "와이번", title: "능선의 주인", hero: null, kind: "wyvern", side: "wyvern", band: "wyvern", brave: true, cries: {} },
  // ---- 파도 메아리 동굴
  emil: { name: "에밀", title: "사과를 깎는 젊은 남자", side: "rite", band: "rite", brave: true, cries: { turn: ["그렇군요. 사과는 다음에 깎지요."], join: ["렌카. 증인들은 다치게 하지 마세요."] }, hero: local("에밀", "human", "m", "rogue", "envoy", { hair: "bob", bangs: "veil", hairColor: 4, eyes: "sleepy", eyeColor: 7, brow: "thin", mark: "mole", build: "slim", height: 3, main: 1, accent: 6 }, abil(10, 18, 14, 14, 13, 16)) },
  brina: { name: "브리나", title: "문을 닫은 막내 제자", side: "forge", hp: 70, brave: true, cries: { turn: ["이백 년을 기다린 손님이 이 모양이라니!"], join: ["내 화로 앞에서 쇠를 뽑아?"] }, hero: local("브리나", "dwarf", "f", "cleric", "smith", { hair: "braid", bangs: "parted", hairColor: 8, eyes: "droop", eyeColor: 1, brow: "thick", mark: "tears", charm: "band", build: "strong", main: 14, accent: 9 }, abil(15, 9, 17, 14, 17, 12)) },
  ella: { name: "엘라", title: "왕관을 연습하는 배우", side: "stage", brave: false, cries: { flee: ["대본에 이런 건 없었어요!"] }, hero: local("엘라", "human", "f", "bard", "royal", { hair: "long", bangs: "parted", hairColor: 5, eyes: "round", eyeColor: 3, mark: "freckles", charm: "band", main: 8, accent: 6 }, abil(8, 13, 11, 12, 11, 17)) },
  adela: { name: "아델라", title: "네버윈터의 공증인", side: "witness", brave: false, cries: { flee: ["이건 계약에 없어요! 계약에 없다고요!"] }, hero: local("아델라", "gnome", "f", "monk", "scribe", { hair: "bun", bangs: "parted", hairColor: 7, eyes: "keen", eyeColor: 10, charm: "glasses", main: 13, accent: 11 }, abil(7, 10, 10, 17, 14, 12)) },
  ino: { name: "이노", title: "늙은 사제", side: "witness", brave: false, cries: { flee: ["아, 아침의 주님…!"] }, hero: local("이노", "human", "m", "monk", "scribe", { hair: "bald", hairColor: 8, eyes: "droop", eyeColor: 5, beard: "full", height: 1, main: 11, accent: 6 }, abil(8, 9, 10, 13, 17, 13)) },
  perr: { name: "페르", title: "연대기를 쓰는 사람", side: "witness", brave: false, cries: { flee: ["적을 거야! 살아서 다 적을 거야!"] }, hero: local("페르", "halfling", "f", "monk", "scribe", { hair: "twin", bangs: "wild", hairColor: 1, eyes: "round", eyeColor: 8, mark: "freckles", main: 9, accent: 4 }, abil(8, 14, 11, 16, 12, 14)) },
  // 새 금화의 용병 열둘. 야영지, 증인의 천막, 단상, 물레방아로 나뉘어 있다
  gaspa: { name: "가스파", title: "용병대의 대장", side: "hired", band: "campguard", brave: true, cries: { turn: ["좋다. 이건 품삯에 없던 일이군."], join: ["일어나! 밥값 할 시간이다!"] }, hero: local("가스파", "human", "m", "fighter", "sellsword", { hair: "crop", bangs: "back", hairColor: 7, eyes: "keen", eyeColor: 10, beard: "full", mark: "slash", build: "heavy", height: 3, main: 0, accent: 10 }, abil(17, 12, 16, 12, 13, 13)) },
  dill: { name: "딜", title: "용병대의 요리사", side: "hired", brave: false, cries: { flee: ["국자는 무기가 아니라고 했잖아!"] }, hero: local("딜", "halfling", "m", "monk", "sellsword", { hair: "short", bangs: "wild", hairColor: 3, eyes: "round", build: "heavy", charm: "band", main: 0, accent: 10 }, abil(11, 12, 14, 10, 15, 13)) },
  odil: { name: "오딜", title: "야영지의 용병", side: "hired", band: "campguard", brave: true, hero: local("오딜", "human", "f", "ranger", "sellsword", { hair: "short", bangs: "swept", hairColor: 2, eyes: "sharp", eyeColor: 9, main: 0, accent: 10 }, abil(12, 17, 13, 10, 14, 9)) },
  marcel: { name: "마르셀", title: "야영지의 용병", side: "hired", band: "campguard", brave: true, hero: local("마르셀", "halforc", "m", "fighter", "sellsword", { hair: "bald", eyes: "sleepy", build: "heavy", mark: "scar", height: 4, main: 0, accent: 10 }, abil(17, 10, 16, 8, 10, 9)) },
  finch: { name: "핀치", title: "빚이 있는 용병", side: "hired", band: "campguard", brave: true, cries: { turn: ["아, 정말. 오늘은 안 되는데!"] }, hero: local("핀치", "halfling", "m", "rogue", "sellsword", { hair: "mane", bangs: "swept", hairColor: 0, eyes: "sleepy", eyeColor: 1, charm: "earring", main: 0, accent: 10 }, abil(9, 17, 12, 12, 11, 13)) },
  bruno: { name: "브루노", title: "증인들을 지키는 용병", side: "hired", band: "eyes", brave: true, cries: { turn: ["증인들 뒤로는 못 간다."] }, hero: local("브루노", "dwarf", "m", "fighter", "sellsword", { hair: "short", hairColor: 2, beard: "braided", eyes: "droop", eyeColor: 1, build: "heavy", main: 0, accent: 10 }, abil(16, 10, 16, 9, 13, 10)) },
  renka: { name: "렌카", title: "용병대의 부관", side: "hired", band: "rite", brave: true, cries: { turn: ["대장한테 알려! 단상이 뚫렸다!"], join: ["젊은 나리 뒤로 붙어!"] }, hero: local("렌카", "halfelf", "f", "paladin", "sellsword", { hair: "tail", bangs: "swept", hairColor: 15, eyes: "keen", eyeColor: 6, mark: "scar", build: "strong", height: 3, main: 0, accent: 10 }, abil(16, 11, 14, 11, 12, 15)) },
  ross: { name: "로스", title: "단상의 용병", side: "hired", band: "rite", brave: true, hero: local("로스", "human", "m", "fighter", "sellsword", { hair: "short", bangs: "back", hairColor: 0, eyes: "keen", eyeColor: 0, beard: "goatee", main: 0, accent: 10 }, abil(16, 12, 14, 9, 11, 10)) },
  yuta: { name: "유타", title: "단상의 용병", side: "hired", band: "rite", brave: true, hero: local("유타", "tiefling", "f", "warlock", "sellsword", { hair: "braid", hairColor: 14, eyes: "sharp", eyeColor: 2, main: 0, accent: 10 }, abil(9, 14, 14, 12, 11, 16)) },
  kamil: { name: "카밀", title: "단상의 용병", side: "hired", band: "rite", brave: true, hero: local("카밀", "human", "m", "ranger", "sellsword", { hair: "tail", bangs: "wild", hairColor: 1, eyes: "round", eyeColor: 4, main: 0, accent: 10 }, abil(11, 17, 13, 10, 14, 10)) },
  bella: { name: "벨라", title: "다른 길을 찾는 용병", side: "hired", band: "wheel", brave: true, cries: { turn: ["귀 막아. 싸우자는 뜻이야!"] }, hero: local("벨라", "dwarf", "f", "barbarian", "sellsword", { hair: "mane", hairColor: 6, eyes: "keen", eyeColor: 4, mark: "freckles", main: 0, accent: 10 }, abil(17, 12, 16, 10, 11, 9)) },
  tod: { name: "토드", title: "다른 길을 찾는 용병", side: "hired", band: "wheel", brave: true, hero: local("토드", "gnome", "m", "wizard", "sellsword", { hair: "crop", hairColor: 11, eyes: "round", eyeColor: 7, charm: "glasses", main: 0, accent: 10 }, abil(8, 14, 13, 17, 12, 10)) },
};

/** 인물마다의 레벨. 지역처럼 정해져 있어서, 일행이 자라도 따라 오르지 않는다. 적지 않은 사람은 1이다. 일행이 되면 그때부터는 일행과 함께 자란다. */
export const GRADE: Partial<Record<Npc, number>> = {
  surina: 2, vistra: 2, cora: 2, naivara: 3, callista: 3, westra: 5, roywyn: 4, tallis: 5, reshana: 6, rowan: 5, gureum: 6,
  brum: 3, rask: 4, sela: 2, gort: 3, dorrin: 2, morgan: 3, pike: 2, wren: 2, grik: 2, greyjaw: 3, skab: 2, mok: 3, gurz: 4,
  barsen: 2, dagna: 3, yeva: 4, edran: 5, grun: 2, asha: 2, cedric: 5, mirna: 4, bekk: 3, idris: 4, torv: 3, nils: 2, pol: 2, gemma: 2, rik: 3, oda: 3, sten: 3,
  hester: 5, gav: 5, corin: 3, benna: 3, ulf: 4, dunya: 4, hodge: 5, lisk: 4, petra: 2, counter: 5,
  doret: 4, hask: 3, tolm: 3, reeve: 3, pirn: 5, mossy: 5, limp: 3, orsa: 4, maud: 4, brann: 4,
  valen: 6, hanel: 7, kol: 5, isra: 5, den: 5, adan: 5, vog: 5, tik: 4, zra: 6, urg: 7,
  vola: 6, karga: 6, mung: 5, tarsh: 5, heda: 6, rolf: 5, minka: 5, jaro: 5, ilse: 5, talon: 6,
  emil: 8, brina: 8, gaspa: 8, renka: 7, bruno: 7, odil: 7, marcel: 7, finch: 7, ross: 7, yuta: 7, kamil: 7, bella: 7, tod: 7,
};

/** 이름 없는 고블린들이 싸움터에서 지르는 소리. */
export const SHOUTS = {
  pry: ["누구냐?", "킁. 뭔가 있다.", "소리 났다. 보고 온다."],
  call: ["이쪽이다! 이쪽!", "산 놈들이다! 다 나와!", "나와라! 싸움이다!"],
  flee: ["싫다! 죽기 싫다!", "나 간다! 너희끼리 해라!", "아프다! 아프다!"],
  help: ["저기다! 저놈들이 쫓아온다!", "도와라! 빨리!"],
  // 우리의 소문을 들은 무리
  know: ["저놈들이다! 다 죽이고 다닌다는 놈들!", "어, 어, 나 저 얼굴 안다! 도망칠 거다, 나는!", "두목이 말한 놈들이다! 진짜로 왔다!"],
  wary: ["저것들이 그것들이다! 다 불러!", "얕보지 마라. 소문 들었지.", "이름값 하는지 보자. 혼자 덤비지는 마라!"],
};

/** 소리와 흔적 앞에서 하는 말. brute는 고블린과 오크, folk는 사람. */
export const LURES: Record<"lure" | "dim" | "wise" | "corpse" | "fire" | "arson", { brute: string[]; folk: string[] }> = {
  lure: { brute: ["뭐 떨어졌다. 보고 온다.", "저쪽에서 소리 났다. 너 아니지?", "쥐냐? 쥐면 내 거다."], folk: ["…무슨 소리지?", "거기 누구 있어요?", "방금 뭐가 떨어졌나."] },
  fire: { brute: ["불이다! 뜨겁다!", "탄다! 저거 탄다!"], folk: ["불이야! 물 가져와요, 물!", "어어, 탄다, 저거 타잖아!", "뒤로 물러나요! 불 옮겨붙어요!"] },
  arson: { brute: ["너! 네가 불 놨다!", "불장난하는 놈, 다음엔 네가 탄다!"], folk: ["지금 여기다 불을 놓은 거예요?", "제정신이야? 다 태워 먹을 셈이야?", "당신이 그랬지. 내가 다 봤어."] },
  dim: { brute: ["어, 불 꺼졌다. 네가 껐냐?", "깜깜하다. 불 다시 붙인다.", "바람도 없는데 왜 꺼지냐."], folk: ["불이 왜 나갔지.", "어두워졌네. 기름이 다 됐나.", "가만있어 봐, 불부터 켜고."] },
  wise: { brute: ["또 소리다. 안 속는다. 눈 떠라.", "누가 장난친다. 이제 안 간다."], folk: ["세 번이면 쥐가 아니야. 정신 차려.", "누가 돌을 던지고 있어. 자리 지켜."] },
  corpse: { brute: ["야, 이거 봐라! 죽었다! 누가 죽였다!", "피다! 아직 따뜻하다! 찾아라!", "일어나라. 어? 안 일어난다. 죽은 거다!"], folk: ["사람이 쓰러졌다! 이쪽이다!", "죽었어. 아직 식지도 않았어. 흩어져서 찾아!"] },
};

/** 싸움터와 길에서 불쑥 하는 말. */
export const BARKS: Record<Pal, Record<"fight" | "hurt" | "down" | "win" | "rise" | "focus" | "boss", string[]>> = {
  surina: {
    fight: ["대열을 맞추십시오!", "제 뒤로 물러서지 마십시오.", "이번에는 지킵니다."],
    hurt: ["아직 서 있습니다.", "이 정도로는 안 쓰러집니다."],
    down: ["버티십시오! 지금 갑니다!", "또 잃을 수는 없습니다."],
    win: ["정리됐습니다. 다친 곳부터 보십시오.", "칼을 닦아 두십시오. 아직 길이 남았습니다."],
    rise: ["빚을 졌습니다.", "다시 설 수 있습니다."],
    focus: ["저놈부터 잡습니다.", "알겠습니다."],
    boss: ["저 쇠 갑옷… 우리 마차에 실려 있던 겁니다."],
  },
  vistra: {
    fight: ["티모라시여, 이번 판도 부탁드립니다!", "좋아, 판돈을 올려 보자고!", "주사위는 던져졌어!"],
    hurt: ["아야. 이건 외상으로 달아 둘게.", "나 드워프야. 이 정도는 간지러워."],
    down: ["누워 있지 마! 아직 네 차례야!", "여신님, 잠깐만 눈감아 주세요!"],
    win: ["봤지? 여신께서는 겁 없는 쪽을 좋아하셔.", "오늘은 운이 좋네. 내일 몫까지 쓴 건 아니겠지."],
    rise: ["휴, 여신님 얼굴을 볼 뻔했네.", "고마워. 동전 하나 빚졌어."],
    focus: ["저 녀석 말이지? 좋아!", "거기에 걸게!"],
    boss: ["큰 놈이다. 큰 판이고."],
  },
  cora: {
    fight: ["나 이런 거 진짜 싫어하거든?", "뒤는 내가 볼게. 정말로 뒤만.", "셋 세면 뛰는 거다? 하나, 둘, 셋!"],
    hurt: ["아얏! 이 외투 비싼 거라고!", "피다. 내 피잖아!"],
    down: ["야, 장난치지 마! 일어나!", "안 돼, 안 돼. 나 혼자 두지 마."],
    win: ["끝났어? 주머니부터 보자.", "살았다! 아, 손 떨리는 것 좀 봐."],
    rise: ["죽는 줄 알았네. 고마워.", "빚은 갚을게. 진짜로, 이번엔."],
    focus: ["저 녀석? 뒤로 돌아갈게.", "주머니 두둑한 놈으로 골랐네."],
    boss: ["저 덩치 허리춤에 열쇠 보여? 난 보여."],
  },
  naivara: {
    fight: ["바람이 좋다.", "숨을 고르고, 하나씩.", "발소리로 이미 세어 두었다."],
    hurt: ["…얕다.", "나무도 도끼 한 번에는 안 쓰러진다."],
    down: ["거긴 누울 자리가 아니다.", "버텨라. 길은 아직 이어진다."],
    win: ["조용해졌군. 새들이 돌아온다.", "화살을 거두겠다."],
    rise: ["…신세를 졌다.", "아직 갈 길이 있었군."],
    focus: ["보인다.", "겨누었다."],
    boss: ["우두머리다. 무리는 머리를 잃으면 흩어진다."],
  },
  callista: {
    fight: ["자, 첫 소절이야.", "이 대목은 빠르게 연주할게.", "관객이 거칠수록 좋은 노래가 나오지."],
    hurt: ["아, 레이스에 피가…", "박자를 놓쳤네."],
    down: ["아직 네 노래를 다 못 들었어!", "막이 내리기엔 일러. 일어나."],
    win: ["박수는 나중에 받을게.", "이건 노래로 만들어야겠어. 조금 부풀려서."],
    rise: ["재등장이야. 극적이지?", "고마워. 한 절은 네 몫으로 써 줄게."],
    focus: ["저 손님부터 모실까.", "좋은 선택이야."],
    boss: ["주연 배우가 나왔네."],
  },
  rowan: {
    fight: ["뜨거워. 뜨거워지고 있어. 물러서!", "이번엔 내가 겨눌 거야. 네가 아니라.", "세고, 숨 쉬고, 놓는다."],
    hurt: ["수도원 훈련보다는 덜 아파!", "괜찮아, 내 피야. 내 거니까 됐어."],
    down: ["눈 떠! 세고 있을게. 하나, 둘…", "안 돼. 나 때문에 또 누가 눕는 건 싫어."],
    win: ["…다 껐지? 불씨 남은 거 없지?", "봤어? 원하는 데에만 맞았어."],
    rise: ["몇까지 셌어? 나는 열둘까지 들었어.", "고마워. 진짜로."],
    focus: ["응, 저쪽. 똑바로 볼게.", "겨눌 데를 정해 주니까 낫네."],
    boss: ["큰 거네. 큰 건 잘 맞아."],
  },
  gureum: {
    fight: ["숨이 먼저, 주먹은 나중입니다.", "비키시면 다치지 않습니다.", "물처럼."],
    hurt: ["…발이 얕았습니다.", "괜찮습니다. 스승님은 더 아프게 때리셨습니다."],
    down: ["숨을 놓지 마십시오.", "제 목소리를 따라오십시오. 여기입니다."],
    win: ["더 다친 분은 없습니까.", "멈췄습니다. 이제 손을 펴도 됩니다."],
    rise: ["…면목 없습니다.", "하늘이 보이기에, 잠깐 쉬었습니다."],
    focus: ["알겠습니다.", "그쪽으로 흐르지요."],
    boss: ["큰 나무는 뿌리부터 봅니다."],
  },
  roywyn: {
    fight: ["거리, 바람, 습도… 됐어, 그냥 쏜다!", "이건 실험이야. 도망치지 마!", "실험 노트 마흔두 번째 장!"],
    hurt: ["안경! 내 안경! …아, 이마에 있네.", "아야. 이건 기록에 안 남길래."],
    down: ["숨 쉬어! 들이쉬고, 내쉬고, 그게 다야!", "잠깐만, 이런 건 책에서 봤어!"],
    win: ["결과가 가설이랑 맞는 날이 다 있네.", "잔해 주울 시간 좀 줘. 조금만!"],
    rise: ["방금 엄청난 생각이 났는데… 잊어버렸어.", "고마워. 천장이 참 자세하더라."],
    focus: ["저거? 저거부터 분해하자.", "표적 확인. 변수 하나!"],
    boss: ["크다! 커! 표면적이 넓다는 뜻이야!"],
  },
  westra: {
    fight: ["내 뒤로.", "근위대, 앞으로. …한 명이지만.", "맹세는 아직 유효하다."],
    hurt: ["흉갑은 이러라고 입는 거다.", "그 정도로는 근무가 끝나지 않는다."],
    down: ["일어나라. 교대는 아직이다.", "내가 선다. 자네 자리까지."],
    win: ["이름을 아는 자가 있으면 적어 두겠다.", "끝났다. 검부터 닦아라."],
    rise: ["…빚은 적어 두었다.", "아직 설 수 있군. 다행이다."],
    focus: ["저자인가. 알겠다.", "받들지."],
    boss: ["앞은 내가 막는다. 옆을 쳐라."],
  },
  tallis: {
    fight: ["소리로 알 수 있어요. 저기요.", "보고 계세요. 늘 보고 계세요.", "가까이 오지 마세요. 빛이 나요."],
    hurt: ["…이런 색이구나.", "괜찮아요. 어두운 건 익숙해요."],
    down: ["일어나요. 아직 별이 안 떴어요.", "숨소리가 작아요. 누가 좀!"],
    win: ["조용해졌어요. 좋은 쪽으로요.", "그분이 실망하셨어요. 조금 기뻐요."],
    rise: ["…아직 여기네요. 다행이에요.", "별인 줄 알았는데, 당신 눈이었어요."],
    focus: ["네. 저 사람이죠.", "겨눴어요."],
    boss: ["발소리가 커요. 아주 커요."],
  },
  reshana: {
    fight: ["발밑을 봐. 뿌리가 내 편이야.", "숲이 화났어. 나도 조금.", "물러서. 지금은 부탁이야."],
    hurt: ["…팔은 괜찮아. 원래 이래.", "피 냄새를 맡으면 짐승들이 와. 빨리 끝내자."],
    down: ["눈 감지 마. 숨 쉬어, 천천히.", "누가 쓰러졌어! 덮어 줄게, 버텨!"],
    win: ["묻어 주자. 까마귀 말고 우리가.", "끝났어. 새들이 다시 울잖아."],
    rise: ["…흙냄새. 아직 위쪽이네.", "고마워. 내 상처는 내가 볼게."],
    focus: ["저거지. 묶어 둘게.", "응. 뿌리가 먼저 갈 거야."],
    boss: ["큰 짐승은 옆구리가 약해. 돌아가."],
  },
  vola: {
    fight: ["내가 앞. 질문은 나중에.", "숨 들이쉬고. 도끼.", "소리 지를 거다. 놀라지 마."],
    hurt: ["따뜻하네.", "그거 다시 해 봐."],
    down: ["안 돼. 더는 안 묻어.", "일어나. 나 무덤 파는 데 질렸어."],
    win: ["…몇 명이야. 우리 쪽은. 다 있어?", "끝. 물 좀."],
    rise: ["돌이 아니라 손이네. 다행이다.", "하늘 봤다. 별로더라."],
    focus: ["저거. 알았어.", "밀어붙인다."],
    boss: ["큰 놈은 넘어지는 소리도 크지."],
  },
};
