// 대본의 형식. 대사와 선택지, 판정과 결과만 적는다. 진행은 src/sim/talk.ts가 맡는다.

import type { MapId } from "../maps";
import type { FoodId } from "../sim/food";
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
  /** 일행에 자리가 남아 있다. */
  room?: boolean;
  /** 지금 있는 맵. */
  at?: MapId;
  /** 이 레벨에 아직 못 미친다. 앞이 버겁다는 것을 미리 알릴 때 쓴다. */
  under?: number;
}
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
  /** 위에서부터 조건이 맞는 첫 마디로 들어간다. */
  start: { if?: Cond; to: string }[];
  beats: Record<string, Beat>;
}
