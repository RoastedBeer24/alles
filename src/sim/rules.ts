// 전투의 숫자. D&D 5판의 값을 그대로 쓴다 (docs/design.md 8장).

import type { DmgType, ShotLook } from "./classes";
import type { Abils } from "./hero";
import type { Kind, ThingKind } from "./types";

/** 공격 한 번의 흐름. 단위는 틱. */
export interface Blow {
  len: number;
  /** 닿는 순간. */
  hit: number;
  /** 다음 공격으로 이어 갈 수 있는 때. */
  chain: number;
  /** 맞은 쪽이 밀려나는 거리(칸)쯤. */
  push: number;
  // ---- 아래는 적의 기술에만 쓴다. 없으면 STATS의 값을 따른다.
  /** 이 기술을 시작하는 상대와의 거리. 없으면 이어지는 공격으로만 나온다. */
  use?: [number, number];
  /** 다시 쓸 수 있을 때까지의 틱. */
  cool?: number;
  /** 이어지는 공격과 그 확률. */
  then?: [number, number];
  dice?: [number, number];
  mod?: number;
  reach?: number;
  arc?: number;
  /** 화살을 쏜다. */
  shot?: boolean;
  /** 뛰어든다: 가장 먼 거리(칸), 떠 있는 틱, 상대와 띄우는 거리. */
  leap?: { dist: number; air: number; keep: number };
  /** 내려선 자리 둘레를 모두 맞히는 반지름. */
  ring?: number;
  /** 제대로 맞으면 넘어뜨린다. */
  trip?: boolean;
  /** 제대로 맞으면 독이 오른다: 건강 내성에 지면 주사위만큼 더 다친다. */
  venom?: { dice: [number, number]; dc: number };
  /** 때린 뒤 뒤로 물러난다. */
  away?: boolean;
  /** 앞을 부채꼴로 휩쓴다: 그 안의 상대를 모두 맞히고, 독이면 구름이 남는다. */
  spray?: DmgType;
  /** 때리지 않는다. 울부짖거나 졸개를 부린다. */
  cry?: "howl" | "order";
  /** 베인 자국의 모양. */
  trail?: "chop" | "left" | "right" | "thrust" | "bite" | "claw" | "slam";
}
/** 적의 겨냥이 굳는 때. 이 뒤로는 방향을 바꾸지 못하므로 비키면 빗나간다. */
export const lockOf = (b: Blow): number => (b.leap ? b.hit - b.leap.air - 2 : b.hit - (b.shot ? 7 : 8));
/** 눈. 거리(칸), 앞을 기준으로 좌우로 보이는 각도의 절반(라디안), 방향과 상관없이 알아채는 거리. 땅과 물건은 시야를 가린다. */
export interface Sight {
  range: number;
  half: number;
  near: number;
  /** 귀의 밝기. 소리가 들리는 거리에 곱한다. */
  ears?: number;
}
const deg = (d: number) => (d * Math.PI) / 180;

export interface Stat {
  name: string;
  foe: boolean;
  hp: number;
  ac: number;
  dex: number;
  /** 명중 보정. */
  hit: number;
  dice: [number, number];
  mod: number;
  reach: number;
  /** 휘두르는 폭의 절반 (라디안). */
  arc: number;
  ranged: boolean;
  /** 사람의 걸음을 1로 본 빠르기. */
  pace: number;
  xp: number;
  /** 내성과 밀기에 쓰는 능력치 보정. 적지 않은 것은 0이다. */
  mods?: Partial<Abils>;
  sight: Sight;
  /** 한 공격을 마치고 쉬는 틱: 적어도 이만큼, 거기에 이만큼까지 더. */
  rest?: [number, number];
  /** 쏘는 것의 모양과 종류. 적지 않으면 화살이다. */
  bolt?: { look: ShotLook; type: DmgType };
  /** 치명타가 아니면 맞아도 하던 공격을 멈추지 않는다. 용은 치명타에도 멈추지 않는다. */
  steady?: boolean;
  blows: Blow[];
}

/** 말을 못 하는 것들: 고함을 질러 부르거나 겁에 질려 외치지 않는다. */
export const isMute = (k: Kind) => isBeast(k) || k === "skeleton" || isRisen(k) || k === "nothic" || k === "ashen" || k === "blight" || k === "drake" || k === "wyvern";
/** 파도 메아리 동굴에서 이백 년째 싸우는 이들. 물이 빠지면 눕고, 다음 파도에 다시 일어난다 (mine.ts). */
export const isRisen = (k: Kind): boolean => k === "delver" || k === "raider";
/** 말도 못 하고 겁도 셈도 없는 짐승. */
export const isBeast = (k: Kind): boolean => k === "rust" || k === "wolf" || k === "owlbear" || k === "horse" || k === "stag" || k === "rothe" || k === "sheep";
/** 하늘을 나는 것들. 말 없이 떠나고, 떠오르면 닿지 않는다. */
export const isWinged = (k: Kind): boolean => k === "drake" || k === "wyvern";
/** 이름을 걸고 버티는 큰 적: 밀거나 묶기 어렵고, 졸개가 그 앞에서는 달아나지 못한다. */
export const isBig = (k: Kind): boolean => k === "boss" || k === "king" || k === "owlbear" || k === "nothic" || k === "drake" || k === "chief" || k === "ogre" || k === "wyvern";

export const STATS: Record<Kind, Stat> = {
  // 플레이어의 숫자는 클래스와 장비가 정한다 (items.ts의 sheetOf). 여기 값은 아무것도 고르지 않은 파이터의 것이다.
  player: {
    name: "주인공", foe: false, hp: 12, ac: 16, dex: 1, hit: 5, dice: [1, 8], mod: 3, reach: 1.4, arc: 1.15, ranged: false, pace: 1, xp: 0, sight: { range: 13, half: deg(80), near: 3 },
    blows: [{ len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 17, hit: 6, chain: 14, push: 0.35 }, { len: 24, hit: 10, chain: 21, push: 0.8 },
      // 활과 캔트립은 무기가 정한다 (3: 활, 4: 캔트립)
      { len: 28, hit: 16, chain: 26, push: 0.2, shot: true }, { len: 28, hit: 14, chain: 26, push: 0.3, shot: true }],
  },
  // 근접병은 가까운 데를 넓게, 궁수는 먼 데를 좁게 살핀다
  goblin: {
    name: "고블린", foe: true, mods: { str: -1, dex: 2, wis: -1, cha: -1 }, hp: 7, ac: 15, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.2, arc: 0.8, ranged: false, pace: 0.92, xp: 50, sight: { range: 6.5, half: deg(70), near: 0.8 }, rest: [8, 30],
    blows: [
      // 치켜들어 베고, 가끔 곧바로 되벤다
      { len: 30, hit: 16, chain: 21, push: 0.3, use: [0, 1.02], then: [1, 0.35], trail: "chop" },
      { len: 30, hit: 11, chain: 30, push: 0.3, dice: [1, 4], mod: 1, trail: "left" },
      // 몸을 던져 찌른다. 빗나가면 고꾸라져 한참 빈틈이 생긴다
      { len: 54, hit: 25, chain: 54, push: 0.45, use: [1.5, 2.6], cool: 170, leap: { dist: 1.9, air: 6, keep: 0.6 }, reach: 0.95, arc: 0.6, trail: "thrust" },
    ],
  },
  archer: {
    name: "고블린 궁수", foe: true, mods: { str: -1, dex: 2, wis: -1, cha: -1 }, hp: 7, ac: 13, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 9, arc: 0, ranged: true, pace: 0.88, xp: 50, sight: { range: 9.5, half: deg(42), near: 0.8 }, rest: [14, 30],
    blows: [
      { len: 36, hit: 26, chain: 36, push: 0.15, use: [0, 7.2], shot: true },
      // 붙으면 활대로 밀쳐 내고 물러난다
      { len: 26, hit: 13, chain: 26, push: 1, use: [0, 0.95], cool: 130, dice: [1, 4], mod: 0, reach: 1.1, arc: 0.9, away: true, trail: "right" },
      // 화살 셋을 잇달아 쏜다. 하나하나는 약하다
      { len: 30, hit: 22, chain: 23, push: 0.1, use: [3, 6.5], cool: 260, then: [3, 1], dice: [1, 4], mod: 0, shot: true },
      { len: 18, hit: 9, chain: 11, push: 0.1, then: [4, 1], dice: [1, 4], mod: 0, shot: true },
      { len: 30, hit: 9, chain: 30, push: 0.1, dice: [1, 4], mod: 0, shot: true },
    ],
  },
  // 늑대는 멀리 못 보는 대신 귀가 밝다. 빠르게 돌다가 뛰어들어 문다.
  wolf: {
    name: "늑대", foe: true, mods: { str: 1, dex: 2, con: 1, int: -4, wis: 1, cha: -2 }, hp: 11, ac: 13, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 0.85, arc: 1, ranged: false, pace: 1.3, xp: 50, sight: { range: 7, half: deg(65), near: 1.4, ears: 1.5 }, rest: [50, 60],
    blows: [
      // 웅크렸다가 뛰어들어 문다. 빗나가면 미끄러져 한참 돌아서지 못한다
      { len: 54, hit: 27, chain: 54, push: 0.3, use: [1.1, 2.5], cool: 130, leap: { dist: 1.9, air: 6, keep: 0.5 }, arc: 0.8, trip: true, trail: "bite" },
      // 붙은 상대를 앞발로 할퀸다
      { len: 30, hit: 14, chain: 30, push: 0.15, use: [0, 0.85], dice: [1, 4], mod: 1, trail: "claw" },
      // 고개를 들어 길게 운다. 싸움을 알리는 것뿐이고, 그동안은 빈틈이다
      { len: 48, hit: 14, chain: 48, push: 0, cry: "howl" },
    ],
  },
  boss: {
    name: "고블린 우두머리", foe: true, mods: { str: 1, dex: 2, wis: -1 }, hp: 21, ac: 17, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.35, arc: 0.85, ranged: false, pace: 0.9, xp: 200, sight: { range: 8, half: deg(75), near: 0.8 }, rest: [16, 28],
    blows: [
      // 휘두르고 이어서 내려찍는다. 둘째가 묵직하다
      { len: 30, hit: 18, chain: 24, push: 0.35, use: [0, 1.15], then: [1, 1], trail: "left" },
      { len: 40, hit: 16, chain: 40, push: 0.7, trail: "chop" },
      // 높이 뛰어올라 내려선 자리 둘레를 통째로 내려찍는다
      { len: 70, hit: 38, chain: 70, push: 1, use: [2, 4.6], cool: 240, leap: { dist: 4, air: 15, keep: 0.6 }, ring: 1.2, trail: "slam" },
      // 칼을 치켜들고 졸개들을 몰아붙인다. 그동안은 빈틈이다
      { len: 50, hit: 22, chain: 50, push: 0, use: [1.8, 9], cool: 420, cry: "order" },
    ],
  },
  // 버그베어 왕. 팔이 길어 멀리서부터 닿는다. 고블린보다 느리지만 한 방이 무겁다
  king: {
    name: "버그베어 왕", foe: true, mods: { str: 4, dex: 1, con: 2, wis: 1, cha: 1 }, hp: 88, ac: 16, dex: 1, hit: 5, dice: [1, 10], mod: 3, reach: 1.7, arc: 0.9, ranged: false, pace: 0.86, xp: 450, sight: { range: 8.5, half: deg(75), near: 0.8 }, rest: [20, 34],
    blows: [
      { len: 34, hit: 21, chain: 27, push: 0.6, use: [0, 1.45], then: [1, 0.8], trail: "left" },
      { len: 46, hit: 20, chain: 46, push: 1, dice: [2, 8], trip: true, trail: "chop" },
      { len: 78, hit: 42, chain: 78, push: 1.3, use: [2.4, 5], cool: 270, leap: { dist: 4.4, air: 15, keep: 0.7 }, ring: 1.5, trail: "slam" },
      { len: 54, hit: 24, chain: 54, push: 0, use: [2, 10], cool: 480, cry: "order" },
    ],
  },
  // 고블린 주술사. 불덩이를 던지고, 붙으면 지팡이로 밀쳐 낸다
  shaman: {
    name: "고블린 주술사", foe: true, mods: { str: -1, dex: 1, wis: 3, cha: 1 }, hp: 27, ac: 12, dex: 1, hit: 5, dice: [1, 10], mod: 1, reach: 8, arc: 0, ranged: true, pace: 0.86, xp: 200, sight: { range: 9, half: deg(60), near: 0.8 }, rest: [22, 34], bolt: { look: "fire", type: "불" },
    blows: [
      { len: 44, hit: 30, chain: 44, push: 0.3, use: [0, 7.2], shot: true },
      { len: 28, hit: 14, chain: 28, push: 1.3, use: [0, 1.05], cool: 110, dice: [1, 6], mod: 0, reach: 1.25, arc: 0.9, away: true, trail: "right" },
    ],
  },
  // 올빼미곰. 앞발로 잇달아 후려치고 부리로 쫀다. 누구의 편도 아니다
  owlbear: {
    name: "올빼미곰", foe: true, mods: { str: 5, dex: 1, con: 3, int: -4, wis: 1, cha: -2 }, hp: 150, ac: 14, dex: 1, hit: 6, dice: [1, 10], mod: 4, reach: 1.45, arc: 1, ranged: false, pace: 1.12, xp: 450, sight: { range: 9, half: deg(75), near: 1.6, ears: 1.3 }, rest: [12, 26],
    blows: [
      { len: 34, hit: 20, chain: 27, push: 0.7, use: [0, 1.3], then: [1, 0.85], trail: "claw" },
      { len: 34, hit: 13, chain: 34, push: 0.7, trail: "claw" },
      { len: 66, hit: 32, chain: 66, push: 0.9, use: [1.8, 4.2], cool: 220, leap: { dist: 3.6, air: 11, keep: 0.8 }, reach: 1.35, arc: 0.9, dice: [2, 6], trip: true, trail: "bite" },
      { len: 60, hit: 20, chain: 60, push: 0, cry: "howl" },
    ],
  },
  // 해골. 겁이 없고 느리다. 맞아도 물러서지 않고, 녹슨 칼을 크게 휘두른다
  skeleton: {
    name: "해골", foe: true, mods: { dex: 2, con: 2, int: -2, wis: -1, cha: -3 }, hp: 20, ac: 13, dex: 2, hit: 5, dice: [1, 6], mod: 3, reach: 1.3, arc: 0.8, ranged: false, pace: 0.8, xp: 50, sight: { range: 7, half: deg(80), near: 1.2 }, rest: [14, 34],
    blows: [
      { len: 34, hit: 19, chain: 24, push: 0.35, use: [0, 1.1], then: [1, 0.45], trail: "chop" },
      { len: 32, hit: 12, chain: 32, push: 0.35, trail: "left" },
      { len: 56, hit: 27, chain: 56, push: 0.5, use: [1.5, 2.6], cool: 200, leap: { dist: 1.8, air: 6, keep: 0.6 }, reach: 1, arc: 0.6, trail: "thrust" },
    ],
  },
  // 세는 것(노틱). 긴 팔로 잇달아 할퀴고, 하나뿐인 눈으로 노려보면 살이 썩는다
  nothic: {
    name: "외눈의 것", foe: true, mods: { str: 2, dex: 3, con: 3, int: 1, wis: 0, cha: -1 }, steady: true, hp: 96, ac: 15, dex: 3, hit: 6, dice: [1, 8], mod: 4, reach: 1.5, arc: 0.95, ranged: false, pace: 1.05, xp: 450, sight: { range: 11, half: deg(85), near: 2, ears: 1.2 }, rest: [16, 30], bolt: { look: "chaos", type: "사령" },
    blows: [
      { len: 32, hit: 17, chain: 23, push: 0.35, use: [0, 1.3], then: [1, 0.8], trail: "claw" },
      { len: 34, hit: 12, chain: 34, push: 0.5, trail: "claw" },
      // 눈을 부릅뜨고 노려본다. 겨누는 동안 눈이 빛나므로 비켜설 수 있다
      { len: 60, hit: 38, chain: 60, push: 0.2, use: [1.4, 7.5], cool: 130, dice: [4, 6], mod: 0, shot: true },
    ],
  },
  // 말. 싸우지 않는다. 겁을 먹으면 달아나고, 몰리면 뒷발로 찬다
  horse: {
    name: "말", foe: true, mods: { str: 4, dex: 0, con: 1, int: -4, wis: 1, cha: -2 }, hp: 19, ac: 10, dex: 0, hit: 5, dice: [2, 4], mod: 3, reach: 1.4, arc: 0.9, ranged: false, pace: 1.5, xp: 0, sight: { range: 10, half: deg(120), near: 1.6, ears: 1.4 }, rest: [40, 60],
    blows: [{ len: 40, hit: 20, chain: 40, push: 1.6, use: [0, 1.2], trip: true, trail: "slam" }],
  },
  // 재가 된 사람. 느리고, 맞아도 멈추지 않고 끌어안으려 든다. 물에 젖으면 굳는다 (works.ts의 재)
  ashen: {
    name: "재가 된 사람", foe: true, mods: { str: 1, dex: -2, con: 2, int: -3, wis: -1, cha: -3 }, steady: true, hp: 20, ac: 9, dex: -2, hit: 4, dice: [1, 8], mod: 2, reach: 1.15, arc: 0.9, ranged: false, pace: 0.56, xp: 50, sight: { range: 6, half: deg(75), near: 1.2 }, rest: [20, 40],
    blows: [
      { len: 48, hit: 28, chain: 48, push: 0.1, use: [0, 1], trail: "chop" },
      { len: 44, hit: 24, chain: 44, push: 0.5, use: [0.5, 1.25], cool: 150, dice: [1, 6], mod: 1, reach: 1.35, trail: "right" },
    ],
  },
  // 덤불 마물. 작고 잽싸다. 덤불인 척 숨어 있다가 튀어 오르고, 불에는 두 배로 다친다
  blight: {
    name: "덤불 마물", foe: true, mods: { str: -1, dex: 2, int: -3, wis: -1, cha: -4 }, hp: 18, ac: 13, dex: 2, hit: 4, dice: [1, 6], mod: 2, reach: 1.05, arc: 0.8, ranged: false, pace: 0.98, xp: 25, sight: { range: 6, half: deg(80), near: 1.4, ears: 1.2 }, rest: [12, 34],
    blows: [
      { len: 28, hit: 15, chain: 19, push: 0.15, use: [0, 0.95], then: [1, 0.5], trail: "claw" },
      { len: 26, hit: 9, chain: 26, push: 0.2, dice: [1, 4], mod: 0, trail: "claw" },
      { len: 52, hit: 26, chain: 52, push: 0.35, use: [1.4, 2.7], cool: 170, leap: { dist: 2, air: 8, keep: 0.5 }, reach: 0.95, arc: 0.6, trail: "thrust" },
    ],
  },
  // 어린 녹룡. 물고 할퀴고, 독을 뿜고, 날아올라 덮치고, 둘러싸이면 꼬리로 휩쓴다. 반쯤 다치면 날아가 버린다 (works.ts의 용)
  drake: {
    name: "어린 녹룡", foe: true, mods: { str: 4, dex: 1, con: 3, int: 3, wis: 1, cha: 2 }, steady: true, hp: 820, ac: 17, dex: 1, hit: 7, dice: [2, 8], mod: 4, reach: 1.9, arc: 0.7, ranged: false, pace: 1.1, xp: 900, sight: { range: 12, half: deg(80), near: 2.4, ears: 1.6 }, rest: [6, 14],
    blows: [
      { len: 40, hit: 23, chain: 31, push: 0.6, use: [0, 1.8], then: [1, 0.6], trail: "bite" },
      { len: 38, hit: 17, chain: 38, push: 0.9, dice: [1, 10], trail: "claw" },
      // 목을 젖히고 날개를 편 다음에야 뿜는다. 옆이나 뒤로 돌면 닿지 않는다
      { len: 76, hit: 44, chain: 76, push: 0.3, use: [1.2, 4.6], cool: 210, dice: [5, 6], mod: 0, reach: 5, arc: 0.5, spray: "독" },
      { len: 80, hit: 46, chain: 80, push: 1.4, use: [3, 6.5], cool: 200, leap: { dist: 6, air: 18, keep: 0.6 }, ring: 1.9, trip: true, trail: "slam" },
      { len: 50, hit: 26, chain: 50, push: 1.6, use: [0, 1.1], cool: 200, dice: [1, 8], ring: 2.1, trail: "slam" },
    ],
  },
  // 숲지기의 사슴. 겁이 많지만 레샤나의 앞은 막아선다. 뿔로 받고, 붙으면 앞발로 찍는다
  stag: {
    name: "사슴", foe: true, mods: { str: 3, dex: 1, con: 1, int: -3, wis: 2, cha: 0 }, hp: 30, ac: 12, dex: 1, hit: 5, dice: [1, 8], mod: 3, reach: 1.35, arc: 0.7, ranged: false, pace: 1.35, xp: 50, sight: { range: 11, half: deg(130), near: 1.8, ears: 1.6 }, rest: [30, 50],
    blows: [
      { len: 56, hit: 30, chain: 56, push: 1.4, use: [1.4, 3.6], cool: 130, leap: { dist: 2.8, air: 9, keep: 0.6 }, trip: true, trail: "slam" },
      { len: 40, hit: 20, chain: 40, push: 0.6, use: [0, 1.2], dice: [1, 6], trail: "slam" },
    ],
  },
  // 오크. 큰 도끼를 두 손으로 휘두른다. 멀리서도 몸을 던져 붙고, 물러설 줄 모른다
  orc: {
    name: "오크", foe: true, mods: { str: 3, dex: 1, con: 3, int: -2 }, hp: 34, ac: 13, dex: 1, hit: 5, dice: [1, 12], mod: 3, reach: 1.4, arc: 0.9, ranged: false, pace: 1, xp: 100, sight: { range: 8, half: deg(75), near: 1 }, rest: [16, 34],
    blows: [
      { len: 36, hit: 21, chain: 28, push: 0.6, use: [0, 1.2], then: [1, 0.55], trail: "left" },
      { len: 42, hit: 19, chain: 42, push: 0.9, trail: "chop" },
      { len: 66, hit: 34, chain: 66, push: 1, use: [2, 5], cool: 220, leap: { dist: 4.4, air: 12, keep: 0.7 }, ring: 1.05, trail: "slam" },
      { len: 44, hit: 18, chain: 44, push: 0, cry: "howl" },
    ],
  },
  // 창 던지는 오크. 등에 진 창을 던지고, 붙으면 걷어찬다
  hurler: {
    name: "오크 창잡이", foe: true, mods: { str: 3, dex: 1, con: 2, int: -2, wis: 1 }, hp: 30, ac: 12, dex: 1, hit: 5, dice: [1, 6], mod: 3, reach: 8, arc: 0, ranged: true, pace: 1, xp: 100, sight: { range: 10, half: deg(50), near: 1 }, rest: [26, 46],
    blows: [
      { len: 42, hit: 27, chain: 42, push: 0.4, use: [0, 7], shot: true },
      { len: 34, hit: 15, chain: 34, push: 1.5, use: [0, 0.95], cool: 90, reach: 1.1, arc: 0.9, dice: [1, 4], away: true, trail: "slam" },
    ],
  },
  // 카르가. 오크 열둘을 이끈다. 왕보다 빠르고, 부하 앞에서 등을 보이지 않는다
  chief: {
    name: "오크 대장", foe: true, mods: { str: 4, dex: 1, con: 4, wis: 1, cha: 2 }, hp: 190, ac: 16, dex: 1, hit: 6, dice: [1, 12], mod: 4, reach: 1.6, arc: 0.95, ranged: false, pace: 1.04, xp: 450, sight: { range: 9, half: deg(80), near: 1.2 }, rest: [12, 24],
    blows: [
      { len: 32, hit: 18, chain: 24, push: 0.6, use: [0, 1.4], then: [1, 1], trail: "left" },
      { len: 40, hit: 17, chain: 40, push: 1, trail: "chop" },
      { len: 70, hit: 36, chain: 70, push: 1.3, use: [2, 5], cool: 200, leap: { dist: 4.6, air: 13, keep: 0.6 }, ring: 1.3, trip: true, trail: "slam" },
      { len: 46, hit: 20, chain: 46, push: 0, use: [1.8, 9], cool: 460, cry: "order" },
    ],
  },
  // 뭉. 셋까지밖에 못 센다. 뽑은 나무를 휘두르고, 느리지만 닿으면 날아간다
  ogre: {
    name: "오거", foe: true, mods: { str: 5, dex: -1, con: 3, int: -3, wis: -2, cha: -2 }, hp: 190, ac: 11, dex: -1, hit: 6, dice: [2, 8], mod: 4, reach: 2, arc: 1.1, ranged: false, pace: 0.86, xp: 450, sight: { range: 7, half: deg(65), near: 1 }, rest: [22, 44],
    blows: [
      { len: 50, hit: 30, chain: 40, push: 2, use: [0, 1.9], then: [1, 0.5], trip: true, trail: "left" },
      { len: 56, hit: 27, chain: 56, push: 1.2, ring: 1.3, trail: "slam" },
      { len: 84, hit: 46, chain: 84, push: 1.6, use: [2.4, 5], cool: 260, leap: { dist: 4, air: 14, keep: 0.8 }, ring: 1.7, trip: true, trail: "slam" },
      { len: 50, hit: 20, chain: 50, push: 0, cry: "howl" },
    ],
  },
  // 와이번. 앞발 대신 날개로 걷는다. 물고 물러서는 척하다가 등 너머로 꼬리의 독침을 내리꽂는다
  wyvern: {
    name: "와이번", foe: true, mods: { str: 4, dex: 0, con: 3, int: -3, wis: 1, cha: -2 }, steady: true, hp: 540, ac: 14, dex: 0, hit: 7, dice: [2, 6], mod: 4, reach: 1.8, arc: 0.75, ranged: false, pace: 1.06, xp: 700, sight: { range: 14, half: deg(100), near: 2, ears: 1.2 }, rest: [10, 22],
    blows: [
      { len: 40, hit: 23, chain: 32, push: 0.7, use: [0, 1.8], then: [1, 0.45], trail: "bite" },
      // 꼬리가 머리 위로 넘어온다. 한참 뜸을 들이므로 옆으로 비킬 수 있다
      { len: 60, hit: 33, chain: 60, push: 0.4, use: [1.2, 2.9], cool: 170, dice: [2, 6], reach: 3, arc: 0.32, venom: { dice: [4, 6], dc: 14 }, trail: "thrust" },
      { len: 84, hit: 48, chain: 84, push: 1.6, use: [3, 7], cool: 210, leap: { dist: 6.4, air: 20, keep: 0.6 }, ring: 1.9, trip: true, trail: "slam" },
      { len: 52, hit: 27, chain: 52, push: 2, use: [0, 1.2], cool: 190, dice: [1, 8], ring: 2.2, trail: "slam" },
      { len: 60, hit: 22, chain: 60, push: 0, cry: "howl" },
    ],
  },
  // 털소. 오크가 기르는 북쪽의 소. 순하지만 떼로 놀라면 아무도 못 막는다
  rothe: {
    name: "털소", foe: true, mods: { str: 4, dex: -1, con: 2, int: -4, cha: -3 }, hp: 42, ac: 10, dex: -1, hit: 5, dice: [2, 6], mod: 4, reach: 1.4, arc: 0.7, ranged: false, pace: 1.1, xp: 50, sight: { range: 7, half: deg(125), near: 1.6, ears: 1.5 }, rest: [40, 70],
    blows: [
      { len: 40, hit: 21, chain: 40, push: 1.2, use: [0, 1.2], dice: [1, 8], trail: "slam" },
      { len: 60, hit: 32, chain: 60, push: 1.8, use: [1.6, 3.8], cool: 160, leap: { dist: 3, air: 10, keep: 0.7 }, trip: true, trail: "slam" },
    ],
  },
  sheep: {
    name: "양", foe: true, mods: { str: 0, dex: 1, int: -4, cha: -1 }, hp: 6, ac: 10, dex: 1, hit: 2, dice: [1, 4], mod: 0, reach: 0.9, arc: 0.7, ranged: false, pace: 1, xp: 0, sight: { range: 7, half: deg(130), near: 1.6, ears: 1.4 }, rest: [60, 90],
    blows: [{ len: 36, hit: 20, chain: 36, push: 0.8, use: [0, 0.8], trail: "slam" }],
  },
  // 옛 광부. 곡괭이를 크게 찍는다. 느리지만 갑옷을 뚫는다
  delver: {
    name: "옛 광부", foe: true, mods: { str: 2, dex: 0, con: 4, int: -1, wis: 1, cha: -2 }, hp: 74, ac: 15, dex: 0, hit: 8, dice: [2, 8], mod: 5, reach: 1.3, arc: 0.8, ranged: false, pace: 0.78, xp: 100, sight: { range: 8, half: deg(90), near: 1.6 }, rest: [14, 32],
    blows: [
      { len: 42, hit: 25, chain: 32, push: 0.5, use: [0, 1.15], then: [1, 0.5], trail: "chop" },
      { len: 34, hit: 14, chain: 34, push: 0.5, trail: "left" },
      { len: 66, hit: 36, chain: 66, push: 0.9, use: [0.6, 1.7], cool: 210, dice: [3, 8], reach: 1.4, arc: 0.55, trip: true, trail: "slam" },
    ],
  },
  // 옛 오크. 살아 있을 때보다 더 물러설 줄 모른다
  raider: {
    name: "옛 오크", foe: true, mods: { str: 4, dex: 1, con: 2, int: -2, wis: -1, cha: -2 }, hp: 80, ac: 14, dex: 1, hit: 8, dice: [2, 8], mod: 6, reach: 1.45, arc: 0.95, ranged: false, pace: 0.96, xp: 100, sight: { range: 8, half: deg(80), near: 1.4 }, rest: [12, 30],
    blows: [
      { len: 38, hit: 22, chain: 28, push: 0.7, use: [0, 1.25], then: [1, 0.5], trail: "chop" },
      { len: 36, hit: 15, chain: 36, push: 0.7, trail: "left" },
      { len: 62, hit: 32, chain: 62, push: 0.9, use: [1.8, 4], cool: 220, leap: { dist: 3.2, air: 10, keep: 0.7 }, reach: 1.2, arc: 0.7, trail: "thrust" },
    ],
  },
  // 녹벌레. 쇠만 먹는다. 사람은 쇠를 걸치고 있을 때만 문다 (mine.ts)
  rust: {
    name: "녹벌레", foe: true, mods: { str: 1, dex: 1, con: 3, int: -4, wis: 1, cha: -2 }, hp: 96, ac: 16, dex: 1, hit: 8, dice: [2, 6], mod: 4, reach: 1.45, arc: 0.7, ranged: false, pace: 1.12, xp: 200, sight: { range: 7, half: deg(120), near: 1.8, ears: 1.3 }, rest: [30, 55],
    blows: [
      { len: 40, hit: 22, chain: 40, push: 0.3, use: [0, 1.25], trail: "bite" },
      { len: 60, hit: 32, chain: 60, push: 1.2, use: [1.5, 3.4], cool: 180, leap: { dist: 2.6, air: 9, keep: 0.7 }, trip: true, trail: "slam" },
    ],
  },
};

/** 스침: 방어도를 못 넘은 공격. 닿기는 했으므로 절반이 들어간다. */
// ---- 적의 레벨. 지역마다 정해져 있고, 일행의 레벨을 따라 오르내리지 않는다

/** 종류마다 STATS에 적힌 숫자가 몇 레벨의 것인가. */
export const BASE_LEVEL: Record<Kind, number> = { player: 1, goblin: 1, archer: 1, wolf: 1, boss: 3, king: 5, shaman: 4, owlbear: 5, skeleton: 2, nothic: 4, horse: 2, ashen: 2, blight: 2, drake: 8, stag: 2, orc: 4, hurler: 4, chief: 6, ogre: 5, wyvern: 6, rothe: 3, sheep: 1, delver: 5, raider: 5, rust: 5 };
/** 바탕보다 몇 레벨 위인가. */
export const stepsOf = (kind: Kind, level: number): number => Math.max(0, level - BASE_LEVEL[kind]);
export const foeHp = (kind: Kind, level: number): number => Math.round(STATS[kind].hp * (1 + 0.6 * stepsOf(kind, level)));
export const foeXp = (kind: Kind, level: number): number => Math.round((STATS[kind].xp * (1 + 0.7 * stepsOf(kind, level))) / 10) * 10;
/** 한 번 휘청인 뒤 버티는 시간(틱). 큰 적은 오래, 노련한 적은 레벨만큼. 낮은 레벨의 적은 맞을 때마다 휘청인다. */
export const poiseOf = (kind: Kind, level: number): number => (isBig(kind) ? 90 : level >= 4 ? 12 + 6 * (level - 3) : 0);
/** 사람을 쓰러뜨렸을 때의 경험치 (1레벨부터). */
const HERO_XP = [50, 100, 200, 300, 450, 700, 900, 1100, 1300, 1500, 1800, 2100];
export const heroXp = (level: number): number => HERO_XP[Math.max(0, Math.min(HERO_XP.length, level) - 1)];
/** 레벨이 오르면 부르는 이름도 달라진다. */
const TITLES: Partial<Record<Kind, [number, string][]>> = {
  goblin: [[2, "크래그모 싸움꾼"], [4, "크래그모 칼잡이"], [5, "크래그모 근위"]], archer: [[2, "크래그모 활잡이"], [5, "크래그모 저격수"]], wolf: [[2, "굶주린 늑대"], [4, "전쟁 늑대"]],
  shaman: [[5, "크래그모 주술사"]], skeleton: [[4, "오래된 뼈"]], ashen: [[4, "굳은 재"]], orc: [[6, "오크 싸움꾼"]], blight: [[4, "가시 덤불 마물"]],
};
export const foeName = (kind: Kind, level: number): string => TITLES[kind]?.filter(([l]) => level >= l).at(-1)?.[1] ?? STATS[kind].name;
/** 나보다 얼마나 센가: 만만함, 맞설 만함, 위험, 매우 위험. */
export type Threat = "weak" | "even" | "hard" | "deadly";
export const threatOf = (foe: number, mine: number): Threat => (foe >= mine + 3 ? "deadly" : foe >= mine + 2 ? "hard" : foe <= mine - 3 ? "weak" : "even");

export type Quality = "graze" | "hit" | "crit";
export function qualityOf(die: number, bonus: number, ac: number, crit = 20): Quality {
  return die >= crit ? "crit" : die + bonus >= ac ? "hit" : "graze";
}

/** 닿는 순간 때린 쪽과 맞은 쪽이 함께 굳는 시간(틱). 묵직한 공격일수록 길다. */
export const stillOf = (q: Quality, heavy: boolean, kill: boolean): number => ({ graze: 1, hit: 3, crit: 5 })[q] + (heavy && q !== "graze" ? 1 : 0) + (kill ? 2 : 0);

/** D&D의 한 라운드. 보조 행동과 죽음 내성의 간격이다. */
export const ROUND_TICKS = 180;
/** 기습당한 쪽이 아무것도 못 하는 시간. */
export const SURPRISE_TICKS = 75;
/** 우선권에서 진 쪽이 머뭇거리는 시간. */
export const SLOW_START_TICKS = 32;
/** 고블린의 날쌘 탈출: 칼이 날아오면 뒤로 폴짝 물러난다. 한 라운드에 한 번, 이 확률로. */
export const HOP_CHANCE = 0.4;
/** 늑대의 무리 전술: 상대 곁에 다른 늑대가 이 안에 있으면 유리함을 받는다. */
export const PACK_RANGE = 2.7;
/** 늑대에게 제대로 물리면 근력 내성을 굴린다. 못 넘으면 넘어져 이만큼(틱) 일어나지 못한다. 구르면 일찍 일어난다. */
export const TRIP = { dc: 11, save: 5, ticks: 28, rollAfter: 6 };
/** 우두머리의 호령을 들은 졸개가 서두르는 시간(틱), 빨라지는 걸음, 들리는 거리. */
export const ORDER_RUSH = { ticks: 130, pace: 1.35, range: 10 };
/** 우두머리의 방패막이: 이 안에 고블린이 있으면 끌어다 대신 맞힌다. 한 라운드에 한 번. */
export const SHIELD_RANGE = 1.4;
/** 우두머리가 쓰러지면 남은 졸개들이 얼어붙는 시간. */
export const ROUT_TICKS = 60;
/** 죽음 내성 주사위가 구르다 멈추기까지. 결과는 멈춘 다음에 적용된다. */
export const SAVE_ROLL_TICKS = 40;
/** 적이 한 틱에 몸을 돌리는 각도 (라디안): 평소, 그리고 공격을 겨누는 동안의 근접병과 궁수. */
export const TURN = { free: 0.2, melee: 0.06, ranged: 0.035 };
/** 상대가 구르기 시작하면 이만큼(틱) 눈으로 따라가지 못한다. */
export const LOSE_TRACK_TICKS = 20;
/** 한 번 본 적은 시야에서 벗어나도 이만큼은 보인다. 고개를 돌릴 때마다 깜빡이지 않는다. */
export const REMEMBER_TICKS = 24;
/**
 * 스태미나. 플레이어가 전투 상태에서만 쓴다. 모험 상태에서는 닳지 않고 빠르게 찬다.
 * roll: 구르기 한 번. run, regen: 1초에. blows: 공격 셋. rest: 쓰고 나서 차오르기 시작할 때까지의 틱.
 * again: 바닥난 뒤 다시 달릴 수 있는 양. 모자란 채로 휘두르면 1.5배 느리다.
 */
export const STAMINA = { max: 100, roll: 30, run: 12, blows: [6, 6, 12, 8, 6], rest: 18, regen: 35, calm: 90, again: 20 };
export const POTIONS = 2;
/**
 * 은신. 적의 눈이 닿을 만한 데에 들면 무리마다 한 번 d20 + bonus를 굴려, 그 무리에서 가장 밝은 눈치(WITS)와 견준다.
 * 성공하면 적이 보는 거리와 알아채는 빠르기가 sight, gain만큼 줄고, 실패해도 조금은(fail) 준다. again틱이 지나면 다시 굴린다.
 */
export const SNEAK = { bonus: 1, pace: 0.55, sight: 0.45, gain: 0.45, fail: 0.8, again: 900 };
/** 수동 지각: 가만히 있어도 이만큼은 알아챈다. */
export const WITS: Record<Kind, number> = { player: 11, goblin: 9, archer: 9, wolf: 13, boss: 10, king: 13, shaman: 13, owlbear: 13, skeleton: 9, nothic: 12, horse: 11, ashen: 8, blight: 10, drake: 14, stag: 13, orc: 10, hurler: 11, chief: 13, ogre: 8, wyvern: 14, rothe: 10, sheep: 10, delver: 10, raider: 9, rust: 12 };
/** 사람(주민, 동료 후보, 적으로 돌아선 인물)의 눈과 귀. 조종하는 캐릭터의 넓은 시야는 화면을 보는 사람을 위한 것이다. */
const FOLK: Sight = { range: 9, half: deg(65), near: 0.8 };
export const eyeOf = (kind: Kind, folk: boolean): Sight => (folk && kind === "player" ? FOLK : STATS[kind].sight);
/** 걸을 때, 달릴 때, 싸울 때 소리가 들리는 거리. */
export const HEAR = { walk: 1.7, run: 4.5, fight: 6 };
/** 다툼 밖의 소리가 들리는 거리. 벽 너머에서는 TRACE.wall만큼만 들린다. */
export const NOISE: Partial<Record<string, number>> = { knock: 7, shatter: 11, explode: 20, smack: 6, land: 6, splash: 6, thunk: 4, burst: 10, shove: 0 };
/** 하늘과 굴의 밝기 (0..1). 적지 않은 하늘은 밝다. */
export const SKY: Partial<Record<string, number>> = { cave: 0.25, night: 0.35, eve: 0.8, late: 0.75 };
/**
 * 소리와 흔적(traces.ts). glow: 불빛이 밝히는 범위 (Lamp.r에 곱한다). dull, keen: 캄캄한 데에서 줄어드는 시야 (어둠에 익은 눈은 덜 준다).
 * far: 소리를 보러 자리를 비우는 가장 먼 거리, stroll은 주민의 것. ticks, stay: 다녀오는 데 쓰는 틱과 살펴보는 틱. hunt: 시신을 보고 둘레를 뒤지는 틱, cry: 그때 외치는 소리의 거리, edge: 곤두서 있는 틱.
 * fooled번 헛걸음하면 memory틱 동안은 더 속지 않는다. sunk: 이만큼 깊은 물은 몸을 감춘다.
 */
export const TRACE = { every: 10, reach: 1.5, glow: 0.72, dull: 0.6, keen: 0.28, wall: 0.55, far: 13, stroll: 10, ticks: 480, stay: 110, hunt: 30 * 16, cry: 10, edge: 30 * 60, wits: 2, fooled: 3, memory: 30 * 120, sunk: 0.3 };
/** 어둠에 익은 눈인가. */
export const KEEN_EYES = (kind: Kind, race?: string): boolean => (kind === "player" ? !["human", "halfling", "dragonborn"].includes(race ?? "human") : !["raider", "horse", "rothe", "sheep"].includes(kind));
/** 보거나 들은 뒤 이만큼까지는 상대의 움직임을 놓치지 않는다 (틱). 그 뒤로는 마지막으로 본 자리만 안다. */
export const KEEN = 24;
/** 인물이 다가온 사람을 돌아보는 거리와, 눈에서 놓친 뒤 제 볼일로 돌아가는 틱. */
export const HEED = { range: 4.2, ticks: 75 };
/** 겁: 체력이 이보다 적으면 d20을 굴려 dc 이하면 ticks 동안 달아난다. help 안에 다른 무리가 있으면 그리로 간다. 우리의 이름 하나를 들을 때마다 name만큼 더 겁먹는다. */
export const FEAR = { hp: 0.4, dc: 8, name: 2, ticks: 90, help: 15 };
/** 고함: 싸움이 시작되고 이만큼 지나면 고블린이 이 거리 안의 다른 무리를 부른다. */
export const CALL = { after: 80, range: 14, look: 420 };
/** 숨어 있는 적을 찾는다. 이 거리 안을 보고 있으면 한 라운드에 한 번 d20 + bonus를 굴리고, close 안이면 굴리지 않아도 보인다. */
export const SEARCH = { range: 9, bonus: 1, close: 2.6 };
/**
 * 받아치기 (반응). 누른 뒤 window틱 안에 맞으면 막아 내고, 때린 적은 daze틱 동안 빈틈을 보인다.
 * 막아 내면 한 라운드를 기다려야 하고, 헛치면 miss틱만 기다린다.
 */
export const PARRY = { window: 9, daze: 42, miss: 45, pose: 12 };
/** 짧은 휴식: 앉아 있는 시간(틱), 횟수, 레벨마다 굴리는 히트 다이스와 건강 보정, 적이 이보다 가까우면 쉴 수 없다. */
export const REST = { ticks: 100, times: 2, die: 10, mod: 2, near: 6 };
/** 지도에 가 본 곳이 적히는 거리. far는 밖, dim은 굴속. cell과 fine은 그 격자의 크기, skin은 벽이 보이는 두께, every는 다시 보는 틱. */
export const CHART = { far: 19, dim: 10, cell: 4, fine: 2, skin: 1.6, every: 10 };
/** 지나온 길(trail.ts): 적는 간격(틱), 점 사이의 거리, 이만큼 가까우면 같은 점, 이보다 크게 옮겼으면 이어 걸은 것이 아니다, 되오를 수 없는 높이, 적이 이만큼 가까우면 그 앞에서 멈춘다. */
export const TRAIL = { every: 6, look: 45, gap: 5, join: 2.2, leap: 4, drop: 1.5, spot: 9, here: 10, foe: 13, most: 2400 };
/** 길에서의 말(chat.ts): 살피는 간격, 이 땅에 들어서서 첫말까지 걷는 틱, 잡담 사이에 걷는 틱, 한마디를 정하고 말하기까지, 주고받는 틈, 글자마다의 틱, 곁의 거리, 적이 이만큼 가까우면 입을 다문다, 한마디의 길이. */
export const CHAT = { every: 15, first: 30 * 9, pause: 30 * 80, wait: 120, gap: 48, letter: 2.7, near: 9, foe: 20, long: 70, stale: 30 * 150 };
/** 훔치기: 살림과 사람에게 손이 닿는 거리, 대본이 맡은 물건과의 거리, 걸리는 틱, 자물쇠가 뭉개지는 횟수, 헛돌린 소리와 부수는 소리가 닿는 거리, 가장 적은 값, 장물을 받는 값. */
export const THEFT = { reach: 1.05, arm: 1.35, script: 1.7, search: 34, pick: 54, pry: 30, pocket: 20, bent: 3, click: 4, crash: 12, fee: 4, fence: 0.6 };
/**
 * 죽이지 않고 이기기. out: 기절해 있는 틱 (거기에 more까지 더), wakes: 깨어났을 때의 체력. mates: 깨어나 찾아갈 제 편의 거리.
 * hurt: 이보다 다치면 항복을 생각한다. near: 우리가 이만큼 가까워야 항복한다. help: 이 안에 도울 무리가 있으면 버틴다.
 * goblin, folk, orc: 항복할 확률, name: 우리의 이름 하나마다 더해진다. wait: 묶지 않고 두면 달아나는 틱, gone: 놓아준 뒤 사라지는 틱.
 * call: 말이 닿는 거리, grace: 비켜 주기로 한 동안, feign: 항복한 척이 통하는 동안. under와 drown: 기절한 몸의 숨을 막는 물의 깊이와 걸리는 틱.
 */
export const MERCY = { out: 30 * 150, more: 30 * 60, wakes: 0.3, mates: 26, hurt: 0.3, near: 9, help: 13, goblin: 0.5, folk: 0.45, orc: 0.2, name: 0.08, wait: 30 * 40, gone: 30 * 14, call: 10, grace: 30 * 45, feign: 30 * 6, under: 0.24, drown: 30 * 12 };
/** 내레이션: 함께 듣는 거리와, 대신 알아채 주는 동료의 거리. */
export const TELL = { hear: 14, band: 8, hail: 12 };
/** 셋 이상이 저마다 조종하면 적이 더 버틴다. 둘을 넘는 한 사람마다 체력이 이만큼 는다. near 안에 있는 사람만 센다. */
export const HOST = { more: 0.25, near: 30 };
/** 야영지: 하룻밤을 푹 쉬려면 채워야 하는 배(food.ts의 fill), 적이 이만큼 가까우면 떠나지 못한다. 뒤는 밤이 지나가는 틱. */
export const CAMP = { need: 8, pot: 1.9, near: 14, crew: 4, fall: 45, quiet: 75, dawn: 60 };
/** 이만큼(10피트) 떨어질 때마다 1d6. */
export const FALL_UNIT = 2;
/**
 * 밀기: d20 + 근력(운동)을 10 + 상대의 근력과 민첩 가운데 높은 쪽과 견준다. 보조 행동이라 한 라운드에 한 번이다.
 * wide는 겨눈 쪽에서 벗어나도 되는 폭(코사인)이다. dist만큼 밀려나고, 못 이기면 fail만큼만 비틀거린다. 턱 너머로도 밀린다. 우두머리는 brace만큼 더 버틴다.
 */
export const SHOVE = { reach: 1.35, wide: 0.35, dist: 2.3, fail: 0.35, air: 8, len: 16, hit: 6, daze: 26, brace: 2, slide: 1.9, least: 0.3, limp: 0.6 };
/** 던지기: 드는 거리, 가장 먼 거리(근력 보정마다 plus칸 더), 빠르기(초당 칸), 둘레까지 맞는 반지름, 피해. */
export const THROW = { reach: 1.3, far: 5.5, plus: 0.5, speed: 8.5, splash: 1.1, dice: [2, 4] as [number, number], len: 14, hit: 6, slow: 0.7 };
/** 바닥 효과가 다시 작용하는 간격(틱)과 피해. */
export const SURFACE = { every: 30, fire: [1, 4] as [number, number], poison: [1, 4] as [number, number], shock: [1, 6] as [number, number], oilSlow: 0.6, iceSlow: 0.8, burn: 8 * 30, ice: 14 * 30, shocked: 4 * 30, slip: 11 };
export const FLASKS = 1;
/** 대화: 말을 걸 수 있는 거리, 곁의 일행이 끼어드는 거리, 주사위가 구르는 틱. */
/** 관계와 소문: 살피는 간격(틱), 곁에서 보는 거리(dim은 어두운 굴속), 적이 듣고 겁먹는 이름의 수, 단계의 문턱, 말이 돌기 시작할 때까지의 틱, 낡아서 더 전해지지 않는 날수, 단계마다의 물건값. */
export const BOND = { every: 10, sight: 13, dim: 6, dread: 3, hate: -4, cold: -2, warm: 3, dear: 7, first: 30 * 180, stale: 8, price: [1.2, 1.1, 1, 0.9, 0.9] };
export const TALK = { reach: 1.8, near: 9, roll: 42, sense: 2, log: 300 };
/** 동료 AI: 따라 서는 거리, 곁으로 순간이동할 만큼 뒤처진 거리, 뒤처졌을 때 서두르는 걸음, 곁을 지킬 때 쫓는 거리, 곁을 지키면서도 쏘는 적을 잡으러 가는 거리, 뒤로 도는 데 쓰는 틱, 일으키는 거리와 틱, 공격 사이의 틱, 받아칠 확률, 일으키러 갈 때 사이 한 단계와 넘어가는 숨이 앞당기는 거리. */
export const ALLY = { near: 1.6, lost: 14, haste: 1.18, guard: 5, shield: 10, loop: 40, aid: 1.3, aidTicks: 60, rest: 10, parry: 0.3, dear: 2, dying: 7 };
/**
 * 몸 들기. 무게는 파운드고, 근력으로 들 수 있는 무게는 근력 × 근력 × power다 (근력 8이면 57, 12면 129, 16이면 230).
 * 산 상대는 밀기와 같은 판정으로 붙잡고, 들린 채 every틱마다 버둥거려 빠져나오려 한다.
 */
export const HOIST = { reach: 1.25, point: 0.75, power: 0.9, rage: 1.4, every: 60, daze: 30, dice: [2, 4] as [number, number], heavy: [2, 6] as [number, number], huge: [3, 6] as [number, number] };
/** 사람에게 손대기: 몇 번째에 참지 못하는가, 잊는 데 걸리는 틱, 일행이 다시 투덜댈 때까지, 제자리로 돌아가기 전에 서 있는 틱과 걷는 데 쓰는 틱, 걸음. */
/** 숨결의 건강 내성과, 독구름이 머무는 틱. */
export const BREATH = { dc: 12, linger: 110 };
export const MANNERS = { last: 3, forget: 60 * 30, quiet: 90, wait: 75, walk: 30 * 30, pace: 0.7, /** 불에서 이만큼 물러서고, 이만큼마다 한 번 소리친다. */ heat: 1.3, cry: 300 };
export const WEIGHT: Record<Kind, number> = { player: 160, goblin: 50, archer: 45, wolf: 85, boss: 185, king: 330, shaman: 45, owlbear: 900, skeleton: 45, nothic: 170, horse: 1000, ashen: 40, blight: 25, drake: 1500, stag: 330, orc: 230, hurler: 210, chief: 300, ogre: 700, wyvern: 1400, rothe: 900, sheep: 90, delver: 40, raider: 70, rust: 260 };
export const liftOf = (str: number, raging = false): number => Math.floor(str * str * HOIST.power * (raging ? HOIST.rage : 1));

/** 적으로 돌아선 인물. 사람과 같은 숫자로 싸우되, 보고 피할 수 있게 휘두르기만 느리다. */
/**
 * 밤 (night.ts). mattress는 침대의 높이, ear와 wall은 자는 사람에게 닿는 소리의 비율(같은 집 안, 벽 너머), dc는 숨죽여 지나갈 때의 난이도.
 * settle은 깬 사람이 도로 눕기까지의 틱, reach는 그때 제자리에서 떨어져 있어도 되는 거리, call은 두드린 문까지 나오는 틱, hail은 문을 연 사람이 말을 거는 거리.
 * click, bash, thud는 빗장을 따다 난 소리, 부순 소리, 부딪힌 소리가 닿는 거리. grace는 나가겠다고 한 뒤의 말미다.
 */
export const NIGHT = {
  mattress: 0.53, ear: 0.7, wall: 0.45, near: 0.6, dc: 8, settle: 300, reach: 2.6, call: 600, hail: 4,
  click: 5, bash: 14, thud: 9, grace: 600, rise: 18, listen: 6.5, roam: 240, range: 7,
  /** 밤이면 교대로 자는 것들. 고블린과 늑대, 죽은 것은 자지 않는다. */
  sleeps: ["bandit", "captain", "chief", "sellsword", "zhent", "orc", "orc-spear", "orc-chief", "ogre"] as string[],
};
export const RIVAL = { rate: 0.6 };

/** 물건의 무게 (파운드). 몸의 무게는 WEIGHT다. */
export const MASS: Record<ThingKind, number> = { crate: 45, barrel: 55, barrelDown: 55, oil: 85, water: 100, flask: 2, pebble: 1, vial: 1, arm: 5, body: 0, rock: 200, log: 240, drum: 4000, dam: 4000, cell: 4000, door: 4000, shoring: 4000, minecart: 400 };
/** 맵에 놓인 돌과 통나무의 무게. 모델의 변형마다 다르다 (큰 바위 둘, 가운데 바위, 돌덩이, 돌). */
export const BULK: Record<string, number[]> = { rock: [290, 380, 200, 110, 40], log: [240] };
export const massOf = (t: { kind: ThingKind; variant: number }): number => BULK[t.kind]?.[t.variant % BULK[t.kind].length] ?? MASS[t.kind];
/** 때리거나 던져도 부서지지 않는다. */
export const tough = (kind: ThingKind): boolean => kind in BULK || kind === "minecart";
/** 땅에 박혀 있어 밀거나 들 수 없는 것. 부서지거나 열릴 뿐이다. */
export const fixed = (kind: ThingKind): boolean => kind === "drum" || kind === "dam" || kind === "cell" || kind === "door" || kind === "shoring";
/** 던져서 맞힌 피해. 돌은 무거울수록 아프다. */
/** 한 손에 쥐는 작은 것. */
export const small = (kind: ThingKind | null | undefined): boolean => kind === "flask" || kind === "pebble" || kind === "vial" || kind === "arm";
export const tossDice = (t: { kind: ThingKind; variant: number }): [number, number] => (t.kind === "pebble" ? [1, 1] : tough(t.kind) ? (massOf(t) < 90 ? [2, 4] : massOf(t) < 180 ? [2, 6] : massOf(t) < 270 ? [3, 6] : [4, 6]) : THROW.dice);
/**
 * 물건의 물리. grip은 바닥에 끌릴 때의 마찰, roll은 누운 통이 구를 때의 마찰, afloat는 물에 떠 있을 때의 저항.
 * brittle × (부딪힌 빠르기)²만큼 물건이 상한다. bounce는 바닥과 벽에서 되튀는 정도, sink는 떠 있을 때 물에 잠기는 깊이.
 */
export const PHYS = {
  gravity: 16, grip: 0.5, roll: 0.17, afloat: 0.16, bounce: 0.3, sink: 0.24, top: 9,
  brittle: { crate: 0.13, barrel: 0.11, barrelDown: 0.11, oil: 0.2, water: 0.2, flask: 99, pebble: 0, vial: 99, arm: 99, body: 0, rock: 0, log: 0, drum: 0.12, dam: 0.1, cell: 0.1, door: 0.1, shoring: 0.12, minecart: 0 } as Record<ThingKind, number>,
};
/** 터지거나 얻어맞아 밀려나는 거리에 곱하는 값. 가벼운 상대는 멀리, 무거운 상대는 조금 밀린다. */
export const heft = (pounds: number): number => Math.max(0.65, Math.min(1.35, Math.sqrt(120 / pounds))) * Math.min(1, 370 / pounds);

/** 온 힘을 실어 민 것이 밀려나는 정도 (SHOVE.dist와 SHOVE.slide에 곱한다). lift는 미는 사람이 드는 무게다. 제 힘보다 가벼우면 멀리, 두 배보다 무거우면 꿈틀거리기만 한다. */
export const shoveOf = (lift: number, pounds: number): number => Math.min(1.45, 0.85 * Math.sqrt(lift / pounds)) * Math.min(1, (2 * lift) / pounds);

/** 도약: 근력이 셀수록 멀리 뛴다. 전투에서는 보조 행동과 스태미나를 쓴다. steep은 뛰어오를 수 있는 높이. */
export const LEAP = { far: 2.3, plus: 0.32, stride: 1.1, might: 0.8, least: 0.8, steep: 0.95, cost: 22, bonus: 90, ticks: (far: number): number => Math.round(12 + far * 3.2) };
/** 물약을 던져 깨뜨린 자리에서 낫는 범위. */
export const SPLASH = 1.2;
