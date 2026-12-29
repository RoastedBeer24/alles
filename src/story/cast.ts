// 등장인물. 이름은 모두 가칭이다 (docs/design.md 4장).

import { firstLooks, type Looks } from "../sim/appearance";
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
  kind?: "wolf" | "boss";
  /** 같은 편이 당하면 함께 나선다. */
  side?: string;
  /** 같은 종류보다 튼튼하면 그 체력. */
  hp?: number;
  /** 이 이름의 적 무리와 한패다. 어느 쪽이 싸우든 함께 나선다. */
  band?: string;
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
    name: "수리나", title: "상단의 호위대장", side: "caravan", brave: true,
    cries: { turn: ["…그쪽이었습니까.", "검을 뽑은 건 그쪽입니다. 물러서지 않겠습니다."], join: ["거기서 멈추십시오!", "이 사람에게서 떨어지십시오!"] },
    hero: { name: "수리나", race: "dragonborn", cls: "fighter", sex: "f", back: "soldier", role: "guard", abil: { str: 17, dex: 12, con: 15, int: 10, wis: 12, cha: 10 }, looks: firstLooks("dragonborn", "f") },
  },
  vistra: {
    name: "비스트라", title: "티모라의 사제", side: "temple", brave: true,
    cries: { turn: ["진심이야? …좋아. 판을 깬 건 너야.", "여신님, 이번엔 제가 던질게요!"], join: ["야! 그만두지 못해!", "다친 사람한테 무슨 짓이야!"] },
    hero: { name: "비스트라", race: "dwarf", cls: "cleric", sex: "f", back: "acolyte", role: "passenger", abil: { str: 14, dex: 10, con: 15, int: 8, wis: 16, cha: 13 }, looks: firstLooks("dwarf", "f") },
  },
  cora: {
    name: "코라", title: "짐칸의 밀항자", brave: false,
    cries: { turn: ["잠깐, 잠깐! 말로 하자니까!"], flee: ["난 못 봤어! 아무것도 못 봤다고!"] },
    hero: { name: "코라", race: "halfling", cls: "rogue", sex: "f", back: "criminal", role: "passenger", abil: abil(8, 17, 13, 13, 11, 15), looks: firstLooks("halfling", "f") },
  },
  naivara: {
    name: "나이바라", title: "숲길잡이", brave: true,
    cries: { turn: ["…그 화살은 되돌려 주지."], join: ["거기까지다. 활을 겨누고 있다."] },
    hero: { name: "나이바라", race: "elf", cls: "ranger", sex: "f", back: "outlander", role: "guard", abil: abil(12, 17, 13, 11, 15, 8), looks: firstLooks("elf", "f") },
  },
  callista: {
    name: "칼리스타", title: "떠돌이 악사", side: "inn", brave: true,
    cries: { turn: ["어머. 이 곡은 끝이 나쁜데."], join: ["손님, 연주 중에는 앉아 계셔야죠."] },
    hero: { name: "칼리스타", race: "tiefling", cls: "bard", sex: "f", back: "entertainer", role: "passenger", abil: abil(9, 15, 12, 13, 10, 17), looks: firstLooks("tiefling", "f") },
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
  greyjaw: { name: "회색턱", title: "덫에 걸린 우두머리 늑대", hero: null, kind: "wolf", side: "wolf", brave: true },
  nib: { name: "니브", title: "다친 고블린", hero: null, side: "cragmaw", brave: false, cries: { turn: ["산 놈이다! 산 놈이 니브 죽인다!"], flee: ["니브 못 봤다! 니브 아무것도 못 봤다!"] } },
  // ---- 크래그모 소굴
  skab: { name: "스캅", title: "정문의 초병", hero: null, band: "guard", brave: true, cries: { turn: ["북! 북! 북 쳐라!"] } },
  mok: { name: "모크", title: "셈이 밝은 부두목", hero: null, hp: 14, band: "abacus", brave: true, cries: { turn: ["셈이 끝났다. 너희가 빠진다."] } },
  gurz: { name: "구르즈", title: "크래그모의 우두머리", hero: null, kind: "boss", hp: 46, band: "throne", brave: true, cries: { turn: ["구르즈가 간다! 전부 비켜라!"] } },
  maren: { name: "마렌", title: "상단의 마부", side: "caravan", brave: false, cries: { flee: ["탐! 뛰어!"] }, hero: local("마렌", "human", "f", "monk", "wounded", { hair: "tail", hairColor: 8, eyes: "keen", eyeColor: 2, main: 7, accent: 1 }, abil(12, 13, 13, 11, 14, 10)) },
  tam: { name: "탐", title: "상단의 짐꾼", side: "caravan", brave: false, cries: { flee: ["아줌마아!"] }, hero: local("탐", "halfling", "m", "monk", "wounded", { hair: "crop", hairColor: 3, eyes: "round", eyeColor: 1, mark: "freckles", main: 4, accent: 8 }, abil(11, 14, 12, 10, 11, 12)) },
};

/** 이름 없는 고블린들이 싸움터에서 지르는 소리. */
export const SHOUTS = {
  pry: ["누구냐?", "킁. 뭔가 있다.", "소리 났다. 보고 온다."],
  call: ["이쪽이다! 이쪽!", "산 놈들이다! 다 나와!", "나와라! 싸움이다!"],
  flee: ["싫다! 죽기 싫다!", "나 간다! 너희끼리 해라!", "아프다! 아프다!"],
  help: ["저기다! 저놈들이 쫓아온다!", "도와라! 빨리!"],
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
    down: ["거기 누워 있을 곳이 아니다.", "버텨라. 길은 아직 이어진다."],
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
};
