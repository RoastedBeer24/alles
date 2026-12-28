// 걸어 다닐 때의 내레이션 (원칙은 docs/design.md 6장 "내레이션"). 자리는 맵에 적고(GameMap.tells), 글은 여기에 적는다.
//
// "당신"에게 말하는 해설자, 현재형, 한 줄은 짧게. 다음에 일어날 일이나 놓친 것은 말하지 않는다.
// 이름과 줄의 순서는 지난 대화와 저장에 적히므로, 줄을 더할 때는 뒤에 붙인다.

import type { SkillName } from "../sim/hero";
import type { Cond, Effect } from "./types";

/** 한 줄. if가 종족, 클래스, 배경, 역할이면 나만의 앎이 되어 그 이름이 앞에 붙는다. */
export interface TellLine {
  text: string;
  if?: Cond;
}
export interface Tell {
  /** 적혀 있으면 F로 살핀다. 없으면 들어서기만 해도 나온다. */
  look?: string;
  if?: Cond;
  /** 그 자리에 있는 모두가 듣는 말. */
  lines?: TellLine[];
  /** 저절로 굴리는 판정. 성공했을 때만 그 사람에게 found를 말한다. 실패는 알리지 않는다. */
  check?: { skill: SkillName; dc: number };
  found?: TellLine[];
  /** lines가 나올 때, 그리고 판정에 성공했을 때 한 번씩. */
  do?: Effect[];
  win?: Effect[];
}

export const TELLS: Record<string, Tell> = {
  // ---- 습격 현장 (시험용 맵)
  wreck: {
    lines: [
      { text: "포장이 탄 자리마다 재가 눈처럼 쌓였다. 말은 없다. 고삐는 풀린 것이 아니라 잘렸다." },
      { text: "당신이 싣고 내리던 마차다. 매듭 하나는 아직 당신이 묶은 그대로다.", if: { role: ["porter"] } },
      { text: "당신이 숨어 있던 천이 저기 걸려 있다. 절반만 남았다.", if: { role: ["stowaway"] } },
    ],
    check: { skill: "지각", dc: 13 },
    found: [{ text: "짐칸의 못이 안에서 바깥으로 휘었다. 무언가를 꺼내려고 부순 것이 아니라, 무언가가 나오려고 했다." }],
    win: [{ flag: "saw_nails" }, { xp: 25 }],
  },
  arrows: {
    look: "화살 살피기",
    lines: [{ text: "깃이 짧고 촉이 녹슨 화살. 고블린의 것이다. 하나만 다르다. 곧고, 비싸고, 깃이 검다." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "검은 깃의 화살은 마차가 아니라 고블린이 떨어진 자리에 박혀 있다. 누군가 뒤에서 그들을 재촉했다." }],
    do: [{ flag: "saw_fletch" }],
    win: [{ xp: 25 }],
  },
  sign: {
    look: "이정표 읽기",
    lines: [
      { text: "동쪽 판달린, 이틀. 서쪽 네버윈터, 나흘. 누군가 그 아래에 칼로 새겼다. '밤에는 걷지 마라.'" },
      { text: "말뚝이 반 뼘쯤 돌아가 있다. 어제까지 이 이정표는 다른 길을 가리켰다.", if: { role: ["scout"] } },
    ],
  },
  smoke: {
    lines: [{ text: "고기 타는 냄새. 웃음소리는 셋, 아니면 넷. 상단의 노래를 가사도 모르고 흥얼거린다." }],
    check: { skill: "생존", dc: 12 },
    found: [{ text: "바람은 불에서 당신 쪽으로 분다. 저쪽에서는 당신의 냄새를 맡지 못한다." }],
  },
  creek: {
    lines: [
      { text: "물이 얕고 맑다. 바닥에 동전 몇 닢이 빛난다. 서둘러 건넌 사람들의 것이다." },
      { text: "물살을 거슬러 간 발자국이 있다. 쫓기는 사람은 그렇게 걷는다고, 숲이 가르쳐 주었다.", if: { cls: ["ranger", "druid"] } },
    ],
    check: { skill: "지각", dc: 14 },
    found: [{ text: "건너편 덤불의 새들이 울지 않는다. 거기 누군가 있다." }],
    win: [{ unveil: true }],
  },
  hill: {
    lines: [{ text: "오르막에 끌린 자국이 깊다. 무거운 것이 이리로 올라갔고, 내려온 자국은 없다." }],
    check: { skill: "역사", dc: 12 },
    found: [{ text: "바위에 새긴 이빨 표식. 크래그모 부족이다. 이 무리는 제 땅에서 하루 거리나 나와 있다." }],
  },
  // ---- 야영지
  camp: {
    lines: [
      { text: "바위 턱이 바람을 막고, 못이 달을 받는다. 누가 먼저 쓰던 자리인지 돌이 둥글게 놓여 있다." },
      { text: "불의 연기가 턱을 타고 흩어진다. 자리를 고른 사람은 싸움을 아는 사람이다.", if: { back: ["soldier", "outlander"] } },
    ],
  },
  pond: {
    look: "못 들여다보기",
    lines: [{ text: "검은 물 위에 달이 하나, 그 옆에 당신의 얼굴이 하나. 둘 다 조금 떨린다." }],
    check: { skill: "종교", dc: 12 },
    found: [{ text: "바닥에 은화가 가지런히 놓여 있다. 달의 여신 셀루네에게 길을 묻던 사람들의 것이다. 하나도 줄지 않았다." }],
    win: [{ xp: 25 }],
  },
};
