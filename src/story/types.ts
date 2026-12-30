// 대본의 형식. 대사와 선택지, 판정과 결과만 적는다. 진행은 src/sim/talk.ts가 맡는다.

import type { MapId } from "../maps";
import type { FoodId } from "../sim/food";
import type { Suit } from "../sim/guise";
import type { ShopId } from "../sim/trade";
import type { ClassId } from "../sim/classes";
import type { ItemId } from "../sim/items";
import type { BackId, RaceId, RoleId, SkillName } from "../sim/hero";

/** 말을 걸 수 있는 인물. */
export type Npc = Pal | "nib" | "grik" | "greyjaw" | "tomben" | "eilda" | "doran" | "brum" | "fibs" | "rask" | "sela" | "gort" | "dorrin" | "morgan" | "pike" | "wren" | "skab" | "mok" | "gurz" | "maren" | "tam"
  | "urg" | "valen" | "hanel" | "kol" | "isra" | "den" | "zra" | "vog" | "tik" | "pella" | "otto" | "adan"
  | "hilde" | "barsen" | "dagna" | "harlan" | "cedric" | "yeva" | "mirna" | "bekk" | "edran" | "mila" | "grun" | "asha" | "nan" | "idris" | "torv" | "nils" | "pol" | "gemma" | "oda" | "sten" | "rik"
  | "hester" | "gav" | "counter" | "corin" | "benna" | "ulf" | "dunya" | "osk" | "hodge" | "lisk" | "jory" | "petra" | "obb" | "pepper" | "bramble" | "honey"
  | "irsas" | "mossy" | "limp" | "doret" | "hask" | "willa" | "juno" | "tolm" | "reeve" | "orsa" | "maud" | "brann" | "pirn"
  | "karga" | "mung" | "nuga" | "tarsh" | "bo" | "iso" | "clover" | "cotton" | "pebble" | "button" | "heda" | "rolf" | "minka" | "jaro" | "ilse" | "felik" | "talon"
  | "emil" | "brina" | "ella" | "adela" | "ino" | "perr" | "gaspa" | "renka" | "bruno" | "dill" | "odil" | "marcel" | "finch" | "ross" | "yuta" | "kamil" | "bella" | "tod";
/** 일행이 될 수 있는 사람. */
export type Pal = "surina" | "vistra" | "cora" | "naivara" | "callista" | "rowan" | "gureum" | "roywyn" | "westra" | "tallis" | "reshana" | "vola";

/** 모두 맞아야 한다. 목록은 그 가운데 하나면 된다 (깃발의 목록은 모두 있어야 한다). */
export interface Cond {
  flag?: string | string[];
  /** 하나라도 있으면 안 된다. */
  not?: string | string[];
  cls?: ClassId[];
  race?: RaceId[];
  back?: BackId[];
  role?: RoleId[];
  /** 이 동료가 곁에 서 있다. */
  with?: Npc;
  potion?: boolean;
  /** 금화나 먹을 것이 이만큼은 있다. meat은 고기만 센다. */
  gold?: number;
  food?: number;
  meat?: number;
  /** 이 인물이 같은 맵에 있다 (일행이 아니어도). */
  here?: Npc;
  /** 이 인물이 같은 맵에 없다 (쓰러졌거나 떠났다). */
  none?: Npc;
  /** 이 옷을 걸쳤고, 상대가 아직 속고 있다. */
  guise?: Suit;
  /** 상대가 홀려 있다. */
  charmed?: true;
  /** 일행에 자리가 남아 있다. */
  room?: boolean;
  /** 지금 있는 맵. */
  at?: MapId;
  /** 이 사람이 나를 어떻게 여기는가: 단계가 lo 이상 hi 이하 (0 등 돌림 ~ 4 각별). */
  bond?: [who: Npc, lo: number, hi?: number];
  /** 이 동료와 나의 마음이 lo 이상 hi 이하 (0 없음, 1 눈치챔, 2 마음을 말함, 3 함께, -1 거절). */
  love?: [who: Pal, lo: number, hi?: number];
  /** 이 동료에게 다른 사람이 없다. */
  single?: Pal;
  /** 이 동료 말고도 마음을 나누는 사람이 있다. */
  torn?: Pal;
  /** 이 동료 말고는 마음을 나누는 사람이 없다. */
  free?: Pal;
  /** 이 동료에게 뉘우칠 일이 남아 있다. */
  owes?: Pal;
  /** 밤 장면을 넘기기로 했는가. */
  tame?: boolean;
  /** 우리에 관한 말이 도는가, 나쁜 말이 도는가. */
  buzz?: "any" | "bad";
  /** 지금 이야기하는 소문을 직접 본 동료가 곁에 있다. */
  seen?: true;
  /** 지금 이야기하는 소문은 누구 짓인지 아직 모른다. */
  veiled?: true;
  /** 들킨 자리에서: 따지는 사람이 주인이다. 값을 치를 만한 금화가 있다. */
  theirs?: true;
  /** 마주 선 사람이 우리를 호감 넘게 여긴다, 오늘 밤 이미 깨워 보았다, 남의 집에서 이미 한 번 마주쳤다 (src/sim/night.ts). */
  dear?: true;
  cross?: true;
  faced?: true;
  fee?: true;
  /** 붙잡은 적: 묶여 있는가, 고블린이나 오크인가, 이미 물어보았는가, 무엇을 아는가 (src/sim/mercy.ts). */
  bound?: boolean;
  brute?: boolean;
  quizzed?: boolean;
  news?: "foe" | "stash" | "none" | "some";
  /** 싸우다 말고: 저쪽이 절반도 남지 않았는가, 값을 치를 금화가 있는가. */
  losing?: boolean;
  toll?: true;
  /** 이 레벨에 아직 못 미친다. 앞이 버겁다는 것을 미리 알릴 때 쓴다. */
  under?: number;
}
/** 소문을 꺼낸 사람에게 한 대답의 결과: 풀림, 바로잡힘, 겁먹고 다묾, 대들음, 거짓말이 들킴, 털어놓음, 말실수. */
export type Answer = "sorry" | "clear" | "hushed" | "defied" | "caught" | "confess" | "slip";
/** 훔치다 들킨 자리의 결말: 돌려놓음, 값을 치름, 없던 일이 됨, 을러서 가져감, 고함, 달아남, 싸움. */
export type Caught = "back" | "pay" | "clean" | "cow" | "row" | "run" | "fight";
/** 붙잡은 적의 뒷일과, 싸우다 말고 한 이야기의 결말: 비켜 주기, 값을 받고 비켜 주기, 물러나기, 항복한 척, 도로 싸움. */
/** 밤의 결말. 문 앞: 두드림, 빗장을 땀, 따다 소리를 냄, 부숨, 못 부숨. 깨운 사람: 일어남, 도로 잠. 집 안: 있어도 됨, 나감, 넘어감, 을러 놓음, 고함, 달아남, 싸움. */
export type Night = "knock" | "slip" | "click" | "bash" | "thud" | "up" | "bed" | "stay" | "out" | "clean" | "cow" | "row" | "run" | "fight";
export type Captive = "free" | "tie" | "slay" | "tell" | "lie";
export type Parley = "pass" | "pay" | "rout" | "feign" | "fight";
/** 말할 때의 표정. 얼굴 그림(src/art/model/faces.ts)의 이름과 같다. */
export type Mood = "calm" | "blink" | "smile" | "laugh" | "wink" | "shy" | "fight" | "shout" | "hurt" | "surprise" | "sad";
export interface Line {
  /** 말하는 사람. n은 지문이다. */
  by: Npc | "n";
  text: string;
  /** 적지 않으면 평온한 얼굴이다. */
  mood?: Mood;
  if?: Cond;
}
export type Effect =
  | { flag: string }
  /** 있었던 일을 지운다. */
  | { clear: string }
  /** 말하던 상대가 일행이 된다. */
  | { join: true }
  | { heal: true }
  /** 일행 모두의 무기에 별의 불이 깃들고, 녹이 벗겨진다. */
  | { starlit: true }
  /** 몸을 써서 해낸다: 일행 저마다 최대 체력의 이만큼이 깎인다. 쓰러지지는 않는다. */
  | { wear: number }
  /** 옷 한 벌을 챙겨 그 자리에서 걸친다. */
  | { garb: Suit }
  | { xp: number }
  | { potion: number }
  | { gold: number }
  /** what이 없으면 되는대로 고른다. */
  | { food: number; what?: FoodId }
  /** 고기를 건넨다 (음수). */
  | { meat: number }
  | { item: ItemId }
  /** 이름 붙은 무리에서 n만큼이 쓰러진다. 싸움이 다른 곳에서 벌어졌다. */
  | { rout: string; n: number }
  /** 이름 붙은 무리가 자리를 떠난다. */
  | { gone: string }
  /** 말하던 상대가 아닌 동료가 야영지로 떠난다. */
  | { send: Npc }
  /** 말하던 상대가 소리를 질러 가까운 무리와 함께 덤빈다. */
  | { turn: true }
  /** 말하던 상대와 도전의 돌 안에서 단둘이 겨룬다. 둘 다 돌 안에 있어야 한다. */
  | { duel: true }
  /** 이 이름의 사람들이 칼을 뽑는다. 말하던 상대가 물건일 때 쓴다. */
  | { rouse: string }
  /** 이 인물이 곧바로 자리에서 사라진다. 떠나는 모습은 지문이 말한다. */
  | { off: Npc }
  /** 가게를 연다. */
  | { shop: ShopId }
  /** 이만큼을 내고 여관방에서 하룻밤을 보낸다. 일행이 다 모여 있어야 한다. */
  | { lodge: number }
  /** 일행이거나 야영지에 있던 이 사람이 아주 떠난다. */
  | { lose: Npc }
  /** 말하던 상대가 이 맵의 다른 자리로 걸어가 거기 머문다. */
  | { walk: [x: number, z: number] }
  /** 말하던 상대가 자리를 떠난다. */
  | { leave: true }
  /** 말하던 동료가 일행에서 빠져 야영지에 머문다. */
  | { part: true }
  /** 이 사람이 사과를 받아들인다. */
  | { atone: Npc }
  /** 이 동료와의 마음이 여기까지 왔다 (-1이면 접었다). */
  | { love: Pal; step: number; /** 다른 사람과의 마음은 접는다. */ only?: true }
  /** 소문을 다룬다: 무엇이 도는지 듣거나, 나쁜 말을 눅이거나, 노래로 부른다. */
  | { rumor: "listen" | "hush" | "sing" }
  /** 소문을 꺼낸 상대에게 한 대답의 결과. */
  | { word: Answer }
  /** 훔치다 들킨 자리를 맺는다 (src/sim/theft.ts). */
  | { theft: Caught }
  /** 밤의 문 앞과 남의 집에서 한 일을 맺는다 (src/sim/night.ts). */
  | { night: Night }
  /** 값을 치르고 해가 질 때까지 눈을 붙인다. */
  | { dusk: number }
  /** 붙잡은 적의 뒷일을 정하거나, 멈춰 둔 싸움을 맺는다 (src/sim/mercy.ts). */
  | { mercy: Captive }
  | { parley: Parley }
  /** 말하던 동료가 일행을 아주 떠나 제 갈 곳에 머문다. */
  | { quit: true }
  /** 숨어 있는 적의 자리를 알게 된다. */
  | { unveil: true };
/** 판정을 지켜본 동료의 한마디와 표정. */
export type Quip = [text: string, mood: Mood];
export interface Opt {
  text: string;
  /** 이 선택지가 나온 까닭: 클래스, 배경 따위. */
  tag?: string;
  if?: Cond;
  /** 한 번이면 되는 물음. 물어본 뒤에는 흐려진다. 판정이 있는 것은 한 번 굴리면 사라진다. */
  once?: boolean;
  /** 판정. adv의 조건이 맞으면 유리함을 받는다. react는 곁에서 지켜본 동료의 반응: [성공했을 때, 실패했을 때]. */
  check?: { skill: SkillName; dc: number; adv?: Cond; ok: string; no: string; react?: Partial<Record<Npc, [Quip, Quip]>> };
  do?: Effect[];
  /** 다음 마디. 없으면 대화가 끝난다. */
  to?: string;
  /** 적힌 차례와 달리, 헤어지고 나서는 선택지보다 앞에 보인다. 이미 저장된 번호를 바꾸지 않고 끼워 넣을 때 쓴다. */
  up?: true;
}
export interface Beat {
  lines: Line[];
  /** 이 마디에 들어설 때 일어나는 일. */
  do?: Effect[];
  opts?: Opt[];
  /** 고를 것 없이 이어지는 마디. */
  to?: string;
}
export interface Scene {
  /** 지난 대화에 적는 제목. 없으면 상대의 이름이다. */
  title?: string;
  /** 겪은 사람의 지난 대화에만 보인다. */
  own?: true;
  /** 위에서부터 조건이 맞는 첫 마디로 들어간다. */
  start: { if?: Cond; to: string }[];
  beats: Record<string, Beat>;
}
