// 걸어 다닐 때의 내레이션 (원칙은 docs/design.md 6장 "내레이션"). 자리는 맵에 적고(GameMap.tells), 글은 여기에 적는다.
//
// "당신"에게 말하는 해설자, 현재형, 한 줄은 짧게. 다음에 일어날 일이나 놓친 것은 말하지 않는다.
// 이름과 줄의 순서는 지난 대화와 저장에 적히므로, 줄을 더할 때는 뒤에 붙인다.

import { MINE_TELLS } from "./mine-tells";
import type { SkillName } from "../sim/hero";
import type { SceneId } from ".";
import type { Cond, Effect, Npc } from "./types";

/** 한 줄. if가 종족, 클래스, 배경, 역할이면 나만의 앎이 되어 그 이름이 앞에 붙는다. */
export interface TellLine {
  text: string;
  if?: Cond;
}
export interface Tell {
  /** 적혀 있으면 F로 살핀다. 없으면 들어서기만 해도 나온다. */
  look?: string;
  /** 살피면 이 장면이 열린다. 들어갈 마디가 있는 동안은 몇 번이고 살핀다. */
  scene?: SceneId;
  /** 들어서면 이 사람이 먼저 말을 건다. 한 번뿐이다. */
  hail?: Npc;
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
    found: [{ text: "짐칸의 못이 안에서 밖으로 휘어 있다. 누가 부수고 꺼낸 게 아니다. 안에 든 무언가가 나오려 했다." }],
    win: [{ flag: "saw_nails" }, { xp: 25 }],
  },
  arrows: {
    look: "화살 살피기",
    lines: [{ text: "깃이 짧고 촉이 녹슨 화살. 고블린의 것이다. 하나만 다르다. 곧고, 비싸고, 깃이 검다." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "검은 깃 화살은 마차가 아니라 고블린이 쓰러진 자리에 박혀 있다. 누군가 뒤에서 고블린들을 몰아세웠다." }],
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
    found: [{ text: "바람이 불 쪽에서 당신 쪽으로 분다. 저들은 당신 냄새를 맡지 못한다." }],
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
  // ---- 첫 지역 (자리는 src/maps/wilds-folk.ts)
  convoy: {
    lines: [
      { text: "포장이 탄 자리마다 재가 눈처럼 쌓였다. 말은 없다. 고삐는 풀린 것이 아니라 잘렸다." },
      { text: "당신이 싣고 내리던 마차다. 매듭 하나는 아직 당신이 묶은 그대로다.", if: { role: ["porter"] } },
      { text: "당신이 숨어 있던 천이 저기 걸려 있다. 절반만 남았다.", if: { role: ["stowaway"] } },
    ],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "바퀴 자국 하나가 유난히 깊다. 가운데 마차의 것이다. 그 마차만 길을 벗어나 북쪽 숲으로 끌려갔다." }],
    win: [{ xp: 25 }],
  },
  graves: {
    lines: [
      { text: "갓 덮은 무덤 다섯. 흙이 얕고, 돌로 눌러 두었다. 머리맡마다 동전이 하나씩 놓여 있다." },
      { text: "티모라의 장례다. 저승의 노름판에서 첫 판돈으로 쓰라고 놓아 주는 동전이다.", if: { cls: ["cleric", "paladin"] } },
    ],
    check: { skill: "조사", dc: 11 },
    found: [{ text: "삽 자국이 아니다. 둥글고 무거운 쇠로 땅을 두드려 팠다. 그걸 휘두른 이의 발자국은 작고 깊다." }],
    do: [{ flag: "saw_graves" }],
    win: [{ xp: 25 }],
  },
  fork: {
    look: "이정표 읽기",
    lines: [
      { text: "위쪽 화살표, '북쪽 숲길. 빠름.' 아래쪽 화살표, '남쪽 큰길. 여관 있음.' 누군가 위쪽에 이빨 자국을 새겨 놓았다." },
      { text: "끌린 바퀴 자국은 북쪽으로 간다. 사람의 발자국은 거의 다 남쪽으로 간다.", if: { cls: ["ranger", "druid", "rogue"] } },
    ],
  },
  deadtree: {
    look: "벼락 맞은 나무 살피기",
    lines: [
      { text: "속이 빈 나무다. 안쪽에 약초 다발이 거꾸로 매달려 있고, 짐승 발자국이 숯으로 그려져 있다." },
      { text: "숲지기의 표식이다. 다친 사람이면 누구든 가져가라는 뜻이다.", if: { cls: ["druid", "ranger"] } },
      { text: "다발 하나에 작은 병이 묶여 있다. 마개에서 회복 물약 냄새가 난다." },
    ],
    do: [{ potion: 1 }],
  },
  cartear: {
    if: { not: "beat_cart" },
    lines: [
      { text: "나무 사이로 목소리가 들린다. '상자 비었다. 왜 또 뒤져.' '대장이 단추 하나 안 남기고 다 태우랬다.'" },
      { text: "'빵 넣어 준 놈 누구냐.' '니브다.' '니브 멍청이.' 웃음소리. 셋이다." },
    ],
    check: { skill: "생존", dc: 11 },
    found: [{ text: "서쪽 덤불이 깊다. 허리를 숙이면 마차 뒤까지 갈 수 있다." }],
  },
  coffer: { look: "큰 상자 살피기", scene: "coffer" },
  boat: { look: "뒤집힌 배 살피기", scene: "boat", if: { not: "cora_out" } },
  corahail: { hail: "cora", if: { flag: "cora_out", not: "cora_met" } },
  lake: {
    lines: [
      { text: "호수다. 넓고 잔잔하고, 가운데 섬 하나가 안개를 두르고 있다. 섬 위에 선 것이 나무인지 돌인지 여기서는 알 수 없다." },
      { text: "갈대가 바람과 반대로 흔들린다. 두 군데서." , if: { flag: "wilds", not: "beat_reeds" } },
    ],
  },
  rockhail: { hail: "naivara", if: { not: "naivara_met" } },
  rockview: {
    lines: [{ text: "바위 위에서는 북쪽 숲길이 통째로 내려다보인다. 여기 앉아 있으면 습격도 처음부터 끝까지 보였을 것이다." }],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "바위에 금이 그어져 있다. 이틀 치의 낮과 밤. 그 옆에 숫자 하나. 0." }],
    win: [{ xp: 25 }],
  },
  wolfden: {
    lines: [
      { text: "뼈와 털이 흩어진 골짜기다. 회색 늑대들이 당신을 본다. 덤비지 않는다. 가운데서 쇠사슬 끌리는 소리가 난다." },
      { text: "무리가 우두머리를 기다리고 있다. 먼저 건드리지 않으면 저들도 건드리지 않는다.", if: { cls: ["druid", "ranger", "barbarian"] } },
    ],
  },
  grikhail: { hail: "grik", if: { not: "grik_met" } },
  coins: {
    look: "초소의 궤짝 뒤지기",
    lines: [{ text: "고블린의 궤짝이다. 뼈 주사위, 말린 쥐, 그리고 어울리지 않게 반듯한 금화 자루. 네버윈터의 새 금화다." }],
    check: { skill: "역사", dc: 11 },
    found: [{ text: "이달에 찍은 금화다. 조폐소에서 막 나온 돈을 자루째 쓸 수 있는 사람은 네버윈터에서도 몇 없다." }],
    do: [{ flag: "hired_blades" }, { gold: 12 }],
    win: [{ flag: "noble_hint" }, { xp: 25 }],
  },
  traps: {
    lines: [{ text: "낙엽이 여기만 유난히 고르게 깔려 있다. 새 발자국 하나 없이." }],
    check: { skill: "지각", dc: 11 },
    found: [{ text: "쇠덫이 다섯. 사람 다리만 한 이빨이 하늘을 보고 있다. 늑대를 잡으려는 물건이다." }],
    win: [{ flag: "wolf_hint" }, { xp: 25 }],
  },
  nest: { look: "둥지 올려다보기", scene: "nest" },
  sunk: { look: "가라앉은 배 살피기", scene: "sunk" },
  lairfront: {
    lines: [
      { text: "절벽이 입을 벌리고 있다. 크래그모의 굴이다. 안에서 불빛과 북소리, 그리고 여럿이 한꺼번에 떠드는 소리가 새어 나온다." },
      { text: "입구의 돌에 새 정 자국이 있다. 오래된 굴을 누군가 최근에 넓혔다.", if: { race: ["dwarf", "gnome"] } },
      { text: "목소리를 세다가 열둘에서 그만둔다. 지금의 당신이 정면으로 밀고 들어가 이길 수는 없다. 하지만 드나드는 구멍이 하나뿐인 굴은 드물다.", if: { under: 3, not: "gurz_dead" } },
    ],
    check: { skill: "지각", dc: 13 },
    found: [{ text: "수레바퀴 자국이 들어갔다가 나왔다. 나온 자국도 들어간 자국만큼 깊다. 싣고 온 것을 그대로 싣고 나갔다." }],
    win: [{ flag: "moved_on" }, { xp: 50 }],
  },
  lairlow: {
    lines: [
      { text: "절벽 밑동에 물이 고여 있다. 물 위로 굴의 천장이 한 뼘쯤 보인다. 찬 바람이 그 틈으로 새어 나온다. 안쪽이 넓다는 뜻이다.", if: { not: "sluice_open" } },
      { text: "물이 빠진 자리에 낮은 굴이 드러났다. 이끼가 아직 젖어 있다. 안쪽에서 사람의 기침 소리가 들린 것 같다.", if: { flag: "sluice_open" } },
    ],
    check: { skill: "생존", dc: 12 },
    found: [{ text: "바위에 물 높이의 자국이 층층이 남아 있다. 상류의 수문이 닫힌 뒤로 물이 이만큼 차올랐다." }],
  },
  lairvent: {
    lines: [{ text: "바위 틈에서 따뜻한 연기가 올라온다. 고기 기름 냄새." }, { text: "아래에서 굵은 목소리가 무언가를 세고 있다. 여섯 다음이 아홉이다.", if: { not: ["gurz_dead", "gurz_gone"] } }],
    check: { skill: "곡예", dc: 12 },
    found: [{ text: "틈은 사람 하나가 겨우 지날 만하다. 내려갈 수는 있다. 되돌아 올라올 손잡이는 없다." }],
    win: [{ xp: 25 }],
  },
  shrine: {
    lines: [
      { text: "호숫가의 작은 사당. 웃는 여신의 돌상은 비바람에 닳아 코가 없다. 그래도 웃고 있는 건 알아보겠다." },
      { text: "'용감한 자에게 미소를.' 티모라의 말이다. 누군가 그 밑에 '그리고 운 좋은 자에게도'라고 덧붙여 새겼다.", if: { cls: ["cleric", "paladin"] } },
    ],
  },
  offering: { look: "헌금 접시 살피기", scene: "offering" },
  clearing: {
    lines: [
      { text: "낮은 언덕이 바람과 눈길을 함께 막아 주는 빈터다. 누군가의 식은 불자리가 있다. 밤을 보내기에 나쁘지 않다." },
    ],
  },
  pier: {
    lines: [
      { text: "나루다. 배는 묶여 있지만 바닥이 새고, 사공은 오래전에 떠났다. 섬은 바로 저기인데, 물이 깊다.", if: { not: "sluice_open" } },
      { text: "판자 틈으로 물밑의 돌길이 보인다. 섬까지 곧게 이어진다. 물이 조금만 빠진다면.", if: { cls: ["rogue", "ranger", "wizard"], not: "sluice_open" } },
      { text: "나루가 진흙 위에 멋쩍게 서 있다. 물이 있던 자리에 돌길이 드러나, 섬까지 이어진다.", if: { flag: "sluice_open" } },
    ],
  },
  causeway: { lines: [{ text: "발밑의 돌은 네모반듯하다. 누군가 일부러 놓은 길이다. 그리고 누군가 일부러 물에 잠갔다." }] },
  isle: {
    lines: [{ text: "섬은 바깥보다 춥다. 선돌 셋이 문 하나를 지키듯 서 있고, 물 떨어지는 소리가 발소리처럼 고르다." }],
    check: { skill: "종교", dc: 12 },
    found: [{ text: "떠난 이를 묶어 두는 자리가 아니다. 떠나지 않겠다고 한 이의 자리다." }],
  },
  tomb: { look: "돌문 살피기", scene: "tomb" },
  sluice: { look: "수문의 바퀴 살피기", scene: "sluice", if: { not: "sluice_open" } },
  mill: {
    lines: [
      { text: "물레방아가 천천히 돈다. 빵 냄새가 나는데 웃음소리는 없다. 당신이 마당에 들어서자 창문 하나가 닫힌다.", if: { not: "sluice_open" } },
      { text: "물레방아가 멎었다. 물 없는 물길에 물고기 한 마리가 퍼덕인다.", if: { flag: "sluice_open" } },
    ],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "헛간 앞 짚더미에 붉은 것이 말라붙어 있다. 닭 잡은 자국이라기엔, 핏자국이 헛간 안쪽으로만 이어진다." }],
  },
  scarecrow: {
    look: "허수아비 살피기",
    lines: [
      { text: "허수아비가 제법 좋은 외투를 입고 있다. 가슴에는 상단의 표식, 옆구리에는 꿰맨 자국. 피를 빨아 내다 만 얼룩이 있다." },
      { text: "대열에서 당신 옆을 걷던 사람의 외투다. 이름은 도란이라고 했다.", if: { role: ["guard", "scout"] } },
    ],
    do: [{ flag: "saw_coat" }],
  },
  cairn: {
    look: "돌무더기 길표 살피기",
    lines: [
      { text: "돌을 쌓아 만든 화살표가 북쪽을 가리킨다. 그런데 돌 밑에 눌린 이끼 자국은 동쪽을 향해 있다." },
      { text: "며칠 전 당신이 앞서 지날 때, 이 길표는 틀림없이 동쪽을 가리켰다.", if: { role: ["scout"] } },
    ],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "돌을 옮긴 손은 서두르지 않았다. 돌 하나하나를 본래대로 고이 쌓았다. 길표를 아끼는 사람의 솜씨다." }],
    do: [{ flag: "saw_cairn" }],
    win: [{ flag: "guide_hint" }, { xp: 25 }],
  },
  inn: { lines: [{ text: "세 길이 만나는 자리에 여관이 하나. 처마 밑에서 류트 소리가 난다. 이틀 만에 듣는, 무섭지 않은 소리다.", if: { not: "late" } }, { text: "세 길이 만나는 자리에 여관이 하나. 처마 밑에는 오늘도 불이 켜져 있다. 멀리 다녀온 사람에게는 이런 불빛이 제일 고맙다.", if: { flag: "late" } }] },
  raskhail: { hail: "rask", if: { not: ["rask_met", "zhent_pass"] } },
  ledger: { look: "장부 훔쳐보기", scene: "ledger" },
  eastroad: {
    lines: [
      { text: "길 끝에 판달린의 지붕들이 보인다. 굴뚝마다 연기가 오른다. 저 지붕 밑에서는 다들 따뜻한 저녁을 먹고 있을 것이다." },
      { text: "하지만 당신이 쫓는 자국은 마을로 가지 않았다. 등 뒤, 북쪽의 굴로 이어졌다.", if: { not: ["castle_name", "castle"] } },
      { text: "크래그모 성. 사흘 거리. 저 지붕 밑의 누군가는 그 자리를 알고 있을 것이다.", if: { flag: "castle_name", not: "castle" } },
    ],
  },
  cabin: {
    lines: [{ text: "빈 오두막이다. 난로의 재는 식은 지 사흘쯤 됐다. 문은 잠기지 않았고, 화살 깎은 부스러기가 문턱에 쌓여 있다." }],
    check: { skill: "생존", dc: 11 },
    found: [{ text: "침상은 하나, 그릇은 둘. 그릇 하나는 오래 쓰지 않았는데도 먼지 없이 닦여 있다." }],
  },
  bunk: {
    look: "침상 밑 살피기",
    lines: [
      { text: "문가의 침상 밑에 접힌 쪽지가 끼워져 있다. '큰길의 다리가 무너졌다. 옛길로 돌릴 것. 이유는 묻지 말 것.'" },
      { text: "붉은 봉랍에는 반지로 찍은 문양. 뒷면에는 다른 글씨로 한 줄. '다리는 멀쩡했다.' 잉크가 번져 있다." },
    ],
    do: [{ flag: "saw_note" }, { flag: "guide_hint" }, { xp: 50 }],
  },
  stones: { look: "선돌 살피기", scene: "stones" },
  towerview: {
    lines: [
      { text: "절벽 위에서는 이 땅이 한눈에 들어온다. 호수와 섬, 숲길과 큰길, 그리고 서쪽 끝에 아직 가느다란 연기 한 줄. 당신의 마차다." },
    ],
  },
  stake: { look: "절벽 끝 살피기", scene: "stake", if: { not: "rope_down" } },
  // ---- 야영지
  camp: {
    lines: [
      { text: "바위 턱이 바람을 막고, 못이 달을 받는다. 누가 먼저 쓰던 자리인지 돌이 둥글게 놓여 있다." },
      { text: "연기가 바위 턱을 타고 흩어진다. 이 자리를 고른 사람은 싸울 줄 알았다.", if: { back: ["soldier", "outlander"] } },
    ],
  },
  pond: {
    look: "못 들여다보기",
    lines: [{ text: "검은 물 위에 달이 하나, 그 옆에 당신의 얼굴이 하나. 둘 다 조금 떨린다." }],
    check: { skill: "종교", dc: 12 },
    found: [{ text: "바닥에 은화가 가지런히 놓여 있다. 달의 여신 셀루네에게 길을 묻던 사람들의 것이다. 아무도 손대지 않았다." }],
    win: [{ xp: 25 }],
  },

  // ---- 크래그모 소굴
  lairin: {
    lines: [
      { text: "빛이 등 뒤에서 멀어진다. 굴은 숨을 쉰다. 들숨에는 연기 냄새가, 날숨에는 물 냄새가 난다." },
      { text: "벽의 정 자국이 두 가지다. 하나는 며칠, 하나는 몇백 년 되었다. 오래된 쪽이 훨씬 곧다.", if: { race: ["dwarf", "gnome"] } },
      { text: "당신은 어둠이 불편하지 않다. 어둠 쪽에서도 그럴지는 모르겠다.", if: { race: ["elf", "halfelf", "halforc", "tiefling"] } },
    ],
  },
  skabhail: { hail: "skab" },
  drum: { look: "북 살피기", scene: "drum", if: { not: "drum_out" } },
  guardtable: {
    look: "탁자 살피기",
    lines: [{ text: "손가락뼈로 하는 놀이판이다. 판돈은 단추와 이빨, 그리고 상단의 납봉인 하나. 단추를 건 쪽이 이기고 있었다." }],
    check: { skill: "조사", dc: 11 },
    found: [{ text: "탁자 밑에 술 심부름 순번이 새겨져 있다. 투덜거린 낙서도 있다. '다섯이 마시면 한 시간이면 다 곯아떨어짐.'" }],
    win: [{ flag: "feast_hint" }, { xp: 25 }],
  },
  kennel: {
    if: { not: "wolves_loose" },
    lines: [{ text: "사슬 끄는 소리. 어둠 속에서 초록 눈 여섯이 켜진다. 짖지 않는다. 굶은 개는 짖고, 굶은 늑대는 기다린다." }],
  },
  wolfpen: { look: "늑대 살피기", scene: "wolfpen", if: { not: ["wolves_loose", "beat_pen", "lair_alarm"] } },
  lairpond: {
    lines: [
      { text: "굴이 갑자기 탁 트인다. 검은 못 위로 다리 하나가 흔들리고, 건너편 바위 턱에서 물이 떨어진다." },
      { text: "숨을 곳이 없다. 턱 위에 활잡이가 있다면, 다리를 건너는 내내 과녁이 된다.", if: { cls: ["ranger", "rogue", "fighter"] } },
      { text: "물속의 푸른빛은 버섯이다. 먹으면 죽지는 않는다. 다만 하루쯤 죽고 싶어진다.", if: { cls: ["druid"] } },
    ],
    check: { skill: "지각", dc: 13 },
    found: [{ text: "턱 가운데에 밧줄이 하나 걸려 있다. 다리를 건너면 곧장 위로 오를 수 있다." }],
    win: [{ xp: 25 }],
  },
  bridge: { lines: [{ text: "널빤지가 발밑에서 저마다 다른 소리를 낸다. 물이 그 소리를 하나도 돌려주지 않는다." }] },
  fallfoot: {
    if: { not: "dam_broken" },
    lines: [{ text: "폭포치고는 물이 적다. 바위에 남은 물길은 이보다 다섯 배는 넓다. 위에서 무언가가 물을 붙들고 있다." }],
    do: [{ flag: "dam_hint" }],
  },
  creekin: { lines: [{ text: "물 빠진 굴은 미끄럽다. 벽의 이끼가 당신 키보다 높은 데까지 젖어 있다. 얼마 전까지 여기는 물고기의 길이었다." }] },
  cells: {
    lines: [
      { text: "우리가 셋 있다. 둘은 잠겨 있고, 셋째는 비었다. 잠긴 쪽에서 누군가 숨을 죽인다. 고블린은 숨을 죽이지 않는다." },
      { text: "당신은 저 우리의 크기를 안다. 안에서 몇 걸음인지도 안다.", if: { back: ["criminal"] } },
    ],
  },
  cellmaren: { look: "우리 살피기", scene: "cellmaren", if: { not: "maren_out" } },
  celltam: { look: "우리 살피기", scene: "celltam", if: { not: "tam_out" } },
  emptycage: { look: "빈 우리 살피기", scene: "emptycage" },
  feast: {
    if: { not: ["feast_asleep", "beat_feast"] },
    lines: [{ text: "노래가 들린다. 가사는 하나뿐이고, 상단을 몇이나 죽였는지 세는 노래다. 절마다 숫자가 는다." }],
    check: { skill: "통찰", dc: 12 },
    found: [{ text: "다들 혀가 꼬였다. 가까이 숨어서 조금만 기다리면, 이 잔치는 알아서 끝난다." }],
    win: [{ flag: "feast_hint" }, { xp: 25 }],
  },
  feastnap: { if: { flag: "feast_asleep" }, lines: [{ text: "불은 타고 고블린은 잔다. 하나는 웃는 얼굴로, 하나는 남의 발을 베고. 잠든 얼굴은 누구나 조금 어려 보인다." }] },
  casks: { look: "술통 살피기", scene: "casks", if: { not: ["feast_asleep", "beat_feast", "lair_alarm", "casks_done"] } },
  westramp: { lines: [{ text: "비탈의 흙에 맨발 자국이 어지럽다. 오르는 자국은 깊고 내려오는 자국은 얕다. 위로 무언가를 잔뜩 날랐다." }] },
  ledge: { lines: [{ text: "턱 끝에 서면 못 전체가 손바닥처럼 보인다. 아래에서 올려다볼 때보다 훨씬 가깝다. 활잡이들이 이 자리를 좋아하는 까닭을 알겠다." }] },
  dam: { look: "둑 살피기", scene: "dam", if: { not: "dam_broken" } },
  mokhail: { hail: "mok" },
  abacus: { look: "셈판 살피기", scene: "abacus", if: { not: "saw_count" } },
  bosshall: {
    lines: [
      { text: "공기가 다르다. 고기 냄새, 쇠 냄새, 그리고 오래 이긴 자의 냄새. 천장의 틈으로 연기가 빠져나간다." },
      { text: "기둥이 셋, 모두 새것이다. 아무것도 받치지 않는다. 위엄을 부리려고 세운 기둥이다.", if: { back: ["noble"] } },
      { text: "옥좌 곁의 자들은 아래층의 고블린들과 서 있는 품이 다르다. 투구를 썼고, 떠들지 않는다.", if: { under: 4, not: "beat_throne" } },
    ],
  },
  gurzhail: { hail: "gurz" },
  chimney: { lines: [{ text: "재가 허리까지 쌓여 있다. 올려다보면 하늘이 별만 하게 보인다. 다시 올라갈 길은 없다. 나가려면 이 방의 문을 지나야 한다." }] },
  letter: { look: "방석 밑 살피기", scene: "letter", if: { not: "saw_letter", none: "gurz" } },
  hoard: {
    lines: [
      { text: "당신이 아는 물건들이 모르는 모양으로 쌓여 있다. 짐칸에서는 가지런했다." },
      { text: "당신이 적은 꼬리표들이다. 물건은 줄었는데 글씨는 그대로다. 장부의 마지막 줄을 당신은 아직 비워 두었다.", if: { role: ["clerk"] } },
      { text: "저 매듭은 당신이 묶었다. 저들은 풀지 못해 잘라 냈다. 조금 뿌듯하고, 많이 슬프다.", if: { role: ["porter"] } },
    ],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "짚 속에 주머니 하나가 남아 있다. 부두목의 셈에서 빠진 것이 틀림없다." }],
    win: [{ gold: 22 }, { xp: 25 }],
  },
  coracrate: { look: "작은 상자 살피기", scene: "coracrate", if: { not: "saw_debt" } },
  doranchest: { look: "궤짝 살피기", scene: "doranchest" },
  digpath: { lines: [{ text: "여기부터는 새 굴이다. 흙이 아직 축축하고, 곡괭이 자루가 부러진 채 버려져 있다. 고블린은 까닭 없이 파지 않는다. 누가 시켰다." }] },
  dwarfwall: {
    lines: [
      { text: "굴이 돌벽에서 끊긴다. 저절로 생긴 벽이 아니다. 종이 한 장 들어갈 틈 없이 맞춘 돌에, 망치와 물결 무늬가 끝없이 되풀이된다." },
      { text: "당신의 할머니가 부르던 노래에 이 무늬가 나온다. 파도 메아리. 마법을 두드려 넣던 대장간. 그 노래의 끝은 늘 문을 닫는 소리였다.", if: { race: ["dwarf"] } },
      { text: "노움이 놓은 돌이 드워프의 돌 사이에 섞여 있다. 함께 짓고, 함께 닫았다. 다시 열 때 필요한 것은 열쇠가 아니라고 적혀 있다.", if: { race: ["gnome"] } },
    ],
    check: { skill: "역사", dc: 13 },
    found: [{ text: "무늬 사이에 왕관이 하나 새겨져 있다. 네버윈터의 옛 왕가의 것이다. 왕관 아래의 홈에는 오래전에 말라붙은 검은 얼룩이 있다. 누가 피를 부었다." }],
    do: [{ flag: "saw_dwarfwall" }, { xp: 50 }],
    win: [{ flag: "wall_blood" }, { xp: 50 }],
  },

  // ---- 크래그모 성
  castleroad: {
    lines: [
      { text: "사흘. 언덕이 낮아지고 숲이 마르고, 까마귀가 늘었다. 넷째 날 저녁, 나무들 위로 이가 빠진 성벽이 나타난다." },
      { text: "마차 자국이 하나 앞서 갔다. 갈 때는 무거웠고, 돌아올 때는 가벼웠다.", if: { role: ["scout"] } },
      { text: "성벽 위의 그림자들은 소굴의 고블린과 다르다. 투구를 쓰고, 줄을 맞춰 걷고, 떠들지 않는다. 정면으로 부딪치면 먼저 쓰러지는 쪽은 당신이다.", if: { under: 5 } },
    ],
    do: [{ flag: "castle_found" }],
  },
  castleview: {
    lines: [
      { text: "성은 둘로 갈라져 있다. 언젠가 땅이 벌어져 마당 한가운데를 삼켰고, 아무도 메우지 못했다. 양쪽에서 불빛이 따로 샌다." },
      { text: "문은 남쪽에 하나. 서쪽 성벽은 허물어졌고, 동쪽으로는 물소리가 난다." },
      { text: "성벽의 돌은 엘프가 고르고 사람이 쌓았다. 백 년을 버틸 솜씨다. 천 년은 아니었다.", if: { race: ["elf", "halfelf", "drow"] } },
      { text: "지키기 좋은 성이었다. 한쪽 편이 양쪽을 다 가졌을 때는.", if: { back: ["soldier"] } },
    ],
  },
  voghail: { hail: "vog" },
  rockrope: { look: "밧줄 살피기", scene: "rockrope", if: { not: ["rocks_fell", "rope_tied"] } },
  gureumhail: { hail: "gureum" },
  westfall: {
    lines: [{ text: "성벽이 안쪽으로 무너져 돌비탈이 되었다. 넘을 수 있다. 다만 여기의 돌들은 아직 다 굴러 내려온 것이 아니다." }],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "돌 사이로 틈의 바닥까지 늘어진 밧줄이 보인다. 누군가 여기로 오르내렸다. 한 번은 아니다." }],
    win: [{ flag: "rope_hint" }, { xp: 25 }],
  },
  castleyard: {
    lines: [
      { text: "모닥불, 천막, 빨랫줄에 널린 갑옷. 싸움을 기다리는 군대가 아니라 저녁을 기다리는 살림이다." },
      { text: "빨랫줄에 상단의 식탁보가 걸려 있다. 당신이 개어 넣은 것이다. 접힌 자국까지 그대로다.", if: { role: ["porter", "clerk"] } },
    ],
  },
  wager: { hail: "tik", if: { flag: "pact_yard" } },
  barrackbar: { look: "막사의 문 살피기", scene: "barrackbar" },
  winch: { look: "도르래 살피기", scene: "winch" },
  riftview: {
    lines: [
      { text: "땅이 여기서 끝난다. 틈의 바닥에서 물 흐르는 소리가 올라온다. 건너편의 불빛은 돌을 던지면 닿을 만큼 가깝고, 그래서 더 멀다." },
      { text: "갈라진 모서리가 녹아서 매끈하다. 지진이 아니다. 아주 오래전, 누군가의 주문이 빗나간 자리다.", if: { cls: ["wizard", "sorcerer", "warlock"] } },
    ],
    do: [{ flag: "saw_rift" }],
  },
  wolfyard: {
    if: { not: "beat_kennel" },
    lines: [{ text: "뼈다귀가 크기순으로 놓여 있다. 이 우리의 주인은 정리하는 버릇이 있다. 주인은 늑대 쪽이다." }],
    check: { skill: "조련", dc: 12 },
    found: [{ text: "사슬이 이미 끊겨 있다. 묶여 있는 척하고 있을 뿐이다. 눈을 마주치지 않고 돌아 나가면 따라오지 않을 것이다." }],
    win: [{ xp: 25 }],
  },
  beastden: { look: "탑의 문 살피기", scene: "beastden", if: { not: ["beast_out", "beat_beast"] } },
  catapult: { look: "투석기 살피기", scene: "catapult" },
  kinghall: {
    lines: [
      { text: "지붕 없는 홀. 별이 천장이고, 화톳불이 시종이다. 누군가 바닥을 쓸어 두었다. 가운데만." },
      { text: "의자가 놓인 방향, 깃발의 높이, 서 있어야 할 자리. 누군가 궁정을 말로만 전해 듣고 지었다. 크게 틀리지는 않았다.", if: { back: ["noble"] } },
    ],
  },
  kinghail: { hail: "urg", if: { flag: "pact_crown" } },
  kingcoffer: { look: "궤짝 살피기", scene: "kingcoffer" },
  kitchen: { lines: [{ text: "빵 굽는 냄새. 이 성에서 처음으로 맡는 사람의 냄새다. 안에서 누군가 고블린의 말로 욕을 하고, 사람의 말로 노래한다." }] },
  stewpot: { look: "솥 살피기", scene: "stewpot" },
  toppled: {
    lines: [
      { text: "동쪽 탑이 통째로 넘어져 틈 위에 걸쳐 있다. 둥근 벽이 길이 되었다. 한 사람씩이라면 건널 만하다." },
      { text: "건너편에서 보면 그저 무너진 돌 더미일 것이다. 저쪽 사람들이 사흘째 다리만 쳐다보는 까닭이다.", if: { cls: ["rogue", "ranger", "monk"] } },
    ],
    do: [{ flag: "saw_rift" }],
  },
  riftfloor: {
    lines: [
      { text: "틈의 바닥. 하늘이 좁은 띠가 되었다. 성이 갈라질 때 떨어진 것들이 아직 여기 있다. 촛대, 신발, 반쪽짜리 계단." },
      { text: "머리 위에서 두 무리의 발소리가 따로 들린다. 아래를 보는 발소리는 없다.", if: { cls: ["rogue", "monk", "ranger"] } },
    ],
    do: [{ flag: "saw_rift" }],
  },
  jail: { lines: [{ text: "감옥이 틈의 벽에 매달려 있다. 벽 한 면이 떨어져 나가, 갇힌 사람은 성에서 가장 좋은 경치를 본다. 휘파람 소리가 난다. 곡조는 유쾌하다." }] },
  ladder: { lines: [{ text: "쇠사다리가 북쪽 벽을 따라 오른다. 발판마다 국물 자국이 말라붙었다. 밥은 매일 이 길로 내려온다." }], do: [{ flag: "ladder_hint" }] },
  northcourt: {
    lines: [
      { text: "이쪽은 조용하다. 불은 작고, 짐은 벌써 꾸려져 있다. 언제든 떠날 수 있게 사흘 전에 짐을 다 싸 둔 야영이다." },
      { text: "바람에 향냄새가 섞인다. 구르즈의 편지에 배어 있던 그 냄새다.", if: { flag: "gurz_letter" } },
    ],
  },
  guestroom: { hail: "valen", if: { not: ["feud", "rowan_in", "rowan_moved"] } },
  envoychest: { look: "가죽 가방 살피기", scene: "envoychest" },
  chapel: { hail: "zra" },
  altar: { look: "제단 살피기", scene: "altar" },
  towerfoot: {
    if: { not: ["rowan_saved", "rowan_given", "rowan_dead", "rowan_moved"] },
    lines: [
      { text: "탑의 돌에 손을 대 본다. 따뜻하다. 해는 진 지 오래다." },
      { text: "당신의 피가 아는 온기다. 저 안에 불이 있다. 켜진 불이 아니라, 켜지지 않으려고 애쓰는 불이.", if: { cls: ["sorcerer"] } },
    ],
    do: [{ flag: "warm_tower" }],
  },
  towerdoor: { look: "탑의 문 살피기", scene: "towerdoor", if: { not: ["rowan_saved", "rowan_given", "rowan_dead", "rowan_moved"] } },
  towerwall: { look: "바깥벽 살피기", scene: "towerwall", if: { not: ["rowan_saved", "rowan_given", "rowan_dead", "tower_rope", "rowan_moved"] } },
  tallies: {
    look: "벽의 금 살피기",
    lines: [
      { text: "벽에 줄이 그어져 있다. 다섯씩 묶었다. 상자에서 보낸 밤은 짧은 줄, 굴에서 보낸 밤은 굽은 줄, 여기의 밤은 곧은 줄이다." },
      { text: "줄 옆에 작은 글씨가 있다. '아직 나다.' 날마다 새로 썼다." },
    ],
    do: [{ flag: "saw_tallies" }, { xp: 25 }],
  },
  stopthem: { hail: "valen", if: { flag: "rowan_in" } },
  // ---- 판달린
  phandalinview: {
    lines: [
      { text: "판달린이다. 밭 위에 광장, 광장 위에 윗마을, 그 위에 지붕 없는 저택. 마을 전체가 저택을 올려다보며 앉아 있다." },
      { text: "저녁 무렵인데 골목에 아이가 없다. 등불이 켜지는 족족 창이 하나씩 닫힌다." },
      { text: "빨랫줄에 널린 것이 전부 어두운 색이다. 붉은 옷은 아무도 입지 않는다.", if: { cls: ["rogue", "bard", "ranger"] } },
    ],
  },
  tollhail: { hail: "pol", if: { not: ["toll_paid", "toll_met", "cloak_in", "town_free"] } },
  townplaza: {
    if: { not: "town_free" },
    lines: [
      { text: "광장은 넓고, 넓은 만큼 비었다. 서른 명이 앉을 자리에 노파 하나와 사과 네 알이 있다." },
      { text: "종 하나가 광장 한가운데에 매달려 있다. 종 줄은 아무 손도 닿지 않는 높이에 묶여 있다." },
    ],
  },
  townfree: {
    if: { flag: "town_free" },
    lines: [
      { text: "창문이 하나 열린다. 그다음 창문도. 누군가 식탁을 문밖으로 끌어내는 소리가 난다." },
      { text: "종은 아직 떨고 있다. 이제 아무도 그 줄을 묶지 않는다.", if: { flag: "bell_rung" } },
      { text: "아무도 이긴 사람을 부르지 않는다. 다만 지나가는 사람마다 고개를 숙이는 대신, 든다." },
    ],
  },
  bell: { look: "종 살피기", scene: "bell" },
  notice: { look: "공고판 읽기", scene: "notice" },
  well: {
    look: "우물 들여다보기",
    lines: [{ text: "우물 바닥에 동전이 깔려 있다. 닳은 구리 동전 사이에 새 금화가 하나 있다. 누군가 버린 것이다. 빈 것이 아니라." }],
    check: { skill: "통찰", dc: 12 },
    found: [{ text: "받고 싶지 않은 돈이었을 것이다. 돌려줄 곳도 없는." }],
    win: [{ flag: "town_coin" }, { xp: 25 }],
  },
  innhall: {
    lines: [
      { text: "화덕에서 양파가 익는다. 탁자는 여섯 사람 몫인데 의자는 모두 벽을 보고 놓여 있다. 문을 등지고 앉으면 누가 들어오는지 보지 않아도 된다." },
      { text: "동쪽 벽 너머에서 무언가를 일정하게 두드리는 소리가 난다. 셋, 쉬고, 둘.", if: { not: ["roywyn_in", "roywyn_camp", "roywyn_gone", "roywyn_dead"] } },
    ],
  },
  gnomedesk: { look: "도면 살피기", scene: "gnomedesk" },
  shopin: { lines: [{ text: "선반의 절반은 비었고, 빈 자리마다 이름표가 그대로 붙어 있다. '못'. '등잔 기름'. '설탕 (곧 들어옴)'." }] },
  rikhail: { hail: "rik", if: { not: ["rik_met", "rik_off", "cloak_in", "town_free"] } },
  coalbin: { look: "석탄 상자 살피기", scene: "coalbin" },
  exchangein: {
    lines: [
      { text: "마을에서 가장 깨끗한 바닥이다. 의자는 편하다. 오래 앉아 있을수록 이쪽에 불리한 방이다." },
      { text: "벽의 증서를 이어 붙이면 지도 한 장이 된다. 누군가 산을 조각조각 사들였다.", if: { cls: ["wizard", "rogue", "bard"] } },
    ],
  },
  vault: { look: "궤짝 살피기", scene: "vault" },
  hallin: { lines: [{ text: "긴 탁자에 의자가 열둘. 마을의 일을 의논하던 자리다. 의자 열하나에 먼지가 앉았다." }] },
  emptyjail: {
    look: "감옥 살피기",
    lines: [{ text: "감옥은 비었고 문은 열려 있다. 벽에 누군가 못으로 적었다. '물 잘 나옴. 이불 얇음. 별 셋.'" }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "자물쇠가 새것이다. 달포 전에 갈았다. 가둘 사람이 있어서가 아니라, 열쇠를 가진 사람이 바뀌어서." }],
    win: [{ xp: 25 }],
  },
  cedricbox: { look: "가죽 가방 살피기", scene: "cedricbox", if: { not: "rowan_sold_town" } },
  shrinein: {
    lines: [
      { text: "지붕의 구멍으로 빛이 한 줄 내려와 양동이를 비춘다. 이 성소에서 가장 성스러워 보이는 것은 그 양동이다." },
      { text: "행운의 여신상은 웃고 있다. 이 빠진 자리를 누가 빵 반죽으로 메웠다.", if: { with: "vistra" } },
    ],
  },
  tavernin: {
    if: { not: "town_free" },
    lines: [
      { text: "'잠자는 거인'. 주인은 달아났고 술은 남았다. 잔을 씻는 사람은 없다. 깨끗한 잔이 바닥나면 다른 술집으로 옮길 모양이다." },
      { text: "탁자 위의 금화가 전부 새것이다. 노름판의 돈은 원래 그렇게 깨끗하지 않다.", if: { cls: ["rogue", "bard", "warlock"] } },
    ],
  },
  haystack: {
    look: "건초 더미 살피기",
    lines: [
      { text: "건초 더미가 재채기를 한다. 잠깐 침묵한다. 그러고는 몹시 서툴게 운다. \"야옹.\"" },
      { text: "\"아저씨들 아니지? …고양이는 원래 말 안 하는데, 하나만 말해 줄게. 언덕 밑 개울가에 물 나오는 굴 있어. 저택 뒤로 나와. 야옹.\"", if: { not: "town_free" } },
    ],
    do: [{ flag: "culvert" }, { xp: 25 }],
  },
  campfolk: {
    lines: [
      { text: "천막 일곱. 저마다 다른 곳에서 쫓겨 온 천이다. 광부의 자루, 숲지기의 외투, 황야의 가죽." },
      { text: "아무도 짐을 풀지 않았다. 여기가 끝이라고 믿는 사람은 없다." },
    ],
  },
  emptyhouse: {
    lines: [{ text: "빈집이다. 벽에 키를 잰 금이 아홉 줄. 맨 위의 금에서 멈춘 지 오래다." }],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "바닥에 새 발자국이 있다. 누군가 요즘도 밤마다 여기서 자고, 해 뜨기 전에 나간다." }],
    win: [{ xp: 25 }],
  },
  carterhome: { if: { not: "horses_home" }, lines: [{ text: "마부의 집이다. 벽에 마구가 일곱 벌 걸려 있는데, 말은 한 마리도 없다. 그래도 마구마다 기름칠이 되어 있다." }] },
  eastbend: { if: { not: "logs_open" }, lines: [{ text: "길은 동쪽으로 굽어 산으로 들어간다. 통나무가 길을 막고 있고, 막은 사람은 보이지 않는다. 광산으로 가던 길이다." }], do: [{ flag: "mine_watch" }] },
  orchardstone: {
    look: "작은 돌 살피기",
    lines: [{ text: "넷째 나무 밑의 돌에는 이름이 없다. 대신 사과 하나가 놓여 있다. 이 과수원에서 가장 잘생긴 사과다." }],
  },
  elderhome: { lines: [{ text: "모험가의 집치고는 깔끔하다. 벽난로 위에 숟가락 하나가 액자에 걸려 있다. 밑에 적기를, '크래그모 성, 보물 전부.'" }], do: [{ flag: "edran_hint" }] },
  minerhome: { lines: [{ text: "곡괭이가 문 옆에 기대어 있다. 자루에 새 손때가 없다. 식탁에는 네 사람 몫의 그릇이 엎어져 있다." }, { text: "문에 쪽지가 붙어 있다. '채굴권 팔러 거래소에 감. 금방 옴.' 종이는 누렇게 바랬다." }] },
  hunterhome: {
    lines: [{ text: "가죽을 널던 틀이 비었다. 사냥꾼은 북쪽 숲으로 갔다가 사흘 만에 돌아와, 활을 벽에 걸고 다시는 내리지 않았다." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "활 옆에 깃털이 하나 꽂혀 있다. 팔뚝만 한 올빼미 깃이다. 뿌리에 곰의 털이 엉겨 있다." }],
    win: [{ flag: "beast_hint" }, { xp: 25 }],
  },
  rangerhome: { lines: [{ text: "문 안쪽에 빗장이 넷. 셋은 새것이다. 창가에는 북동쪽 길이 가장 잘 보이는 의자가 하나 놓여 있다." }] },
  loom: {
    lines: [
      { text: "베틀이 멎어 있다. 실이 떨어진 지 오래다. 짜다 만 천은 푸른색이고, 의자에 걸린 자투리는 붉은색이다." },
      { text: "들머리에서 돈을 적던 사람의 손끝에도 이런 푸른 물이 들어 있었다.", if: { flag: "toll_met" } },
    ],
  },
  graveyard: {
    lines: [
      { text: "마을 무덤 뒤편에 결이 다른 비석들이 서 있다. 아무렇게나 선 게 아니라 줄을 맞췄다. 죽어서도 대열이다." },
      { text: "그 대열의 맨 끝에, 살아 있는 사람이 하나 서 있다.", if: { not: ["westra_in", "westra_camp", "westra_gone", "westra_dead"] } },
    ],
  },
  guardgrave: { look: "비석 살피기", scene: "guardgrave" },
  creekrope: { lines: [{ text: "골짜기 가장자리에 밧줄이 매여 있다. 매듭이 작고, 세 번이나 겹쳐 묶었다. 겁이 많고 꼼꼼한 아이의 솜씨다." }] },
  culvertmouth: {
    lines: [{ text: "개울은 바위 밑의 굴에서 나온다. 돌을 짜 맞춘 솜씨가 저택의 벽과 같다." }],
    check: { skill: "생존", dc: 11 },
    found: [{ text: "굴에서 나오는 물이 미지근하다. 안쪽 어딘가가 하늘로 트여 있다. 그리고 진흙에는 아이의 신발 자국이 있다." }],
    win: [{ flag: "culvert" }, { xp: 25 }],
  },
  manorview: {
    lines: [
      { text: "트레센다 저택. 이 마을을 세운 집안의 집이고, 그 집안이 끝난 집이다. 앞벽이 무너져, 방들이 무대처럼 마을을 내려다본다." },
      { text: "무대 위에 모닥불이 하나, 붉은 망토가 둘. 둘 다 안이 아니라 밖을 보고 있다. 안쪽은 쳐다보기도 싫다는 듯이.", if: { not: "town_free" } },
      { text: "안마당의 양쪽 끝이 내려앉았다. 땅이 집을 한 입 베어 문 것 같다. 그 밑에 무엇이 묻혔는지 아는 사람은 많지 않다.", if: { flag: "door_buried" } },
    ],
  },
  eastlogs: { look: "통나무 살피기", scene: "eastlogs", if: { not: "logs_open" } },
  horsesback: { if: { flag: "horses_home" }, lines: [{ text: "마부의 집 옆에 말 세 마리가 서 있다. 누군가 마구 세 벌을 벽에서 내려 기름을 새로 먹이고 있다. 네 벌은 그대로 걸려 있다." }] },
  hatch: { look: "뚜껑문 살피기", scene: "hatch" },
  payroll: { look: "궤짝 살피기", scene: "payroll" },
  northroad: {
    lines: [
      { text: "길은 북쪽 숲으로 들어간다. 여기서부터는 바큇자국이 없다.", if: { not: "castle" } },
      { text: "북동쪽으로 사흘. 이제 그 끝에 무엇이 있는지 안다. 절벽 위의 폐허, 그리고 날짜를 세는 사람.", if: { flag: "castle", not: ["rowan_met"] } },
      { text: "이 길로 사흘을 걸어 돌아왔다. 숲은 당신을 기억하지 않는다. 당신은 기억한다.", if: { flag: "castle_found" } },
      { text: "길섶에 뼈가 흩어져 있고, 그 곁에 무덤이 둘 있다. 파다 만 자리가 하나 더 있다. 저 길로 나선 사람들이 모두 당신보다 약했던 것은 아닐 것이다.", if: { under: 4 } },
    ],
  },
  // ---- 트레센다 저택 지하
  manorfoot: {
    lines: [
      { text: "벽돌 계단이 끝나고 저택의 배 속이 시작된다. 위에서는 술 냄새가 났는데, 아래에서는 돌 냄새가 올라온다." },
      { text: "횃불은 새것인데 그을음은 석 달 치다. 꾸준히 드나드는 사람이 있다는 뜻이다.", if: { cls: ["rogue", "ranger"] } },
      { text: "벽돌이 끝나는 곳부터 돌의 결이 바뀐다. 집은 사람이 지었고, 집이 앉은 자리는 드워프가 지었다.", if: { race: ["dwarf"] } },
      { text: "벽의 칼자국이 깊고 깨끗하다. 여기서 칼을 쓴 사람은 급하지 않았다. 마을에서 통행세를 걷던 자들과는 손이 다르다. 칼을 섞기보다 말을 섞는 편이 오래 산다.", if: { under: 4, not: "manor_free" } },
    ],
    check: { skill: "지각", dc: 11 },
    found: [{ text: "세는 소리는 바로 앞의 계단 밑에서 난다. 여기 사람들은 그 계단에 등을 보이지 않으려 한다.", if: { not: ["counter_rest", "counter_dead", "counter_gone"] } }, { text: "서쪽에서는 술병이, 동쪽에서는 장작이 소리를 낸다." }],
    do: [{ flag: "manor_deep" }],
    win: [{ xp: 25 }],
  },
  underhatch: { look: "뚜껑문 밀어 올리기", if: { not: "hatch_open" }, lines: [{ text: "어깨로 밀자 위에서 돌이 구른다. 하나, 둘, 셋. 빛이 네모나게 떨어진다. 누군가 정성껏 막아 둔 것을, 안에서는 이렇게 쉽게 연다." }], do: [{ flag: "hatch_open" }] },
  corinhail: { hail: "corin", if: { not: ["corin_met", "manor_free"] } },
  winecellar: {
    lines: [{ text: "누운 술통이 벽을 이룬다. 백 년 묵은 술이 있었을 자리에, 어제 뚜껑을 딴 병이 줄을 섰다." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "계단 머리의 술통 하나는 옆으로 누웠고, 받침돌은 하나뿐이다. 발로 차면 납골당까지 굴러 내려갈 것이다." }],
    win: [{ flag: "barrel_hint" }, { xp: 25 }],
  },
  dunyahail: { hail: "dunya", if: { not: ["dunya_met", "manor_free"] } },
  cloakpeg: { look: "망토 걸이 살피기", scene: "cloakpeg" },
  hesterhail: { hail: "hester", if: { not: ["hester_met", "manor_free"] } },
  draftdesk: { look: "책상 살피기", scene: "draftdesk" },
  thirteensteps: {
    if: { not: ["counter_gone", "counter_dead"] },
    lines: [
      { text: "계단은 열세 칸이다. 아래에서 세는 소리는 열둘에서 멈춘다. 멈추고, 처음부터 다시." },
      { text: "소리는 화가 나 있지 않다. 잠든 아이를 깨우지 않으려는 목소리다." },
    ],
  },
  counterhail: { hail: "counter", if: { not: ["counter_met", "counter_gone"] } },
  cryptstep: {
    lines: [
      { text: "트레센다 집안의 납골당이다. 관은 여섯, 벽감의 뼈는 그보다 많다. 푸른 버섯이 촛불을 대신한다." },
      { text: "관 옆에 갑옷 입은 해골 다섯이 기대앉아 제단을 보고 있다. 발소리가 날 때마다 턱이 조금씩 이쪽으로 돈다.", if: { not: ["crypt_rest", "beat_crypt"] } },
      { text: "당신은 이런 이들을 안다. 지키라는 명은 받았고, 그만두라는 명은 끝내 받지 못한 이들이다.", if: { cls: ["cleric", "paladin"] } },
    ],
    check: { skill: "종교", dc: 11 },
    found: [{ text: "북서쪽 벽에 이름을 새긴 판이 있다. 죽은 이의 집에서는 이름부터 읽는 게 예의다. 조용히 다가가기만 한다면." }],
    win: [{ xp: 25 }],
  },
  famplaque: { look: "벽의 판 살피기", scene: "famplaque" },
  fambook: { look: "제단 살피기", scene: "fambook" },
  tombrob: { look: "밀린 뚜껑 살피기", scene: "tombrob" },
  celljory: { look: "감방 문 살피기", scene: "celljory" },
  cellpetra: { look: "감방 문 살피기", scene: "cellpetra" },
  guardbook: {
    look: "탁자 위의 장부 살피기",
    lines: [{ text: "간수의 장부다. '광부 셋. 하나는 다리 부러짐. 넷째는 도망침. 다섯째는 세는 것에게.' 다섯째 줄 뒤로는 글씨체가 바뀌었다." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "뒷장에 다른 글이 있다. '열쇠는 할머니 방에. 자물쇠는 왼쪽으로 돌림. 술 마시고 까먹지 말 것.'" }],
    do: [{ flag: "miners_hint" }],
    win: [{ flag: "lock_hint" }, { xp: 25 }],
  },
  railing: {
    lines: [
      { text: "난간 너머로 바닥이 꺼진다. 아래에는 집보다 오래된 홀이 있다. 기둥마다 망치와 물결." },
      { text: "푸른빛이 난간 바로 밑에서 새어 나와 천장에 물무늬를 그린다.", if: { not: "door_buried" } },
      { text: "빛이 있던 자리에는 돌 더미뿐이다. 천장의 물무늬도 사라졌다.", if: { flag: "door_buried" } },
      { text: "빛은 발밑에서 나온다. 난간이 선 바로 이 벽의 아래쪽 면에서.", if: { not: ["door_seen", "door_buried"] } },
    ],
    do: [{ flag: "door_glow" }],
  },
  cisternhall: {
    if: { not: "spill_open" },
    lines: [
      { text: "저수조다. 기둥 넷이 검은 물에 발을 담그고 서 있다. 물은 고요한데, 남쪽 벽의 쇠문 뒤에서만 가늘게 운다." },
      { text: "물이 저 문을 미는 힘은 황소 스무 마리쯤 된다. 그리고 문의 돌쩌귀는 바깥쪽에 있다.", if: { back: ["artisan", "sailor", "soldier"] } },
    ],
  },
  spillway: { look: "수문의 바퀴 살피기", scene: "spillway" },
  littleshoe: { look: "쇠살 살피기", scene: "littleshoe" },
  deephall: { lines: [{ text: "여기부터는 드워프의 돌이다. 이백 년 전에 누군가 산까지 가려고 이 길을 냈고, 다른 누군가가 닫았다. 지금은 세 번째 누군가가 삽으로 묻고 있다." }] },
  deephallwest: { lines: [{ text: "계단이 끝나고 홀이 열린다. 흙더미 사이로 삽 소리와, 삽 소리보다 큰 목소리가 들린다." , if: { not: ["manor_free", "hodge_gone", "hodge_dead"] } }, { text: "계단이 끝나고 홀이 열린다. 흙더미 사이에 버려진 삽들이 아직 서 있다.", if: { flag: "manor_free" } }] },
  hodgehail: { hail: "hodge", if: { not: ["hodge_met", "manor_free"] } },
  olddoor: { look: "문 살피기", scene: "olddoor", if: { not: "olddoor_open" } },
  digpit: {
    lines: [{ text: "파다 만 굴이다. 도면대로라면 문의 뒤로 돌아 들어갈 셈이었던 모양이다. 불기름 세 통이 바위 앞에 얌전히 앉아 있다. 불만 기다리면서." }],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "굴의 버팀목은 새 나무인데, 옛 문 앞의 둘만 솜씨가 다르다. 뽑으라고 세운 것이다." }],
    win: [{ flag: "sag_hint" }, { xp: 25 }],
  },
  stablesmell: {
    if: { not: "horses_home" },
    lines: [
      { text: "말 냄새가 난다. 땅속에서 맡으면 이상할 만큼 그리운 냄새다." },
      { text: "안장에 상단의 표가 찍혀 있다. 당신이 물을 길어 먹이던 말들이다. 저쪽도 당신을 알아본다.", if: { role: ["porter"] } },
    ],
  },
  underlogs: { look: "굴 어귀의 통나무 밀어내기", if: { not: "logs_open" }, lines: [{ text: "바깥에서는 산을 막은 것 같더니, 안에서는 쐐기 하나를 뽑으면 그만이다. 통나무가 도랑으로 쏟아지고 바깥 공기가 굴로 들어온다." }], do: [{ flag: "logs_open" }] },
  crevicepath: { lines: [{ text: "쌓은 벽이 끝나고 갈라진 바위가 이어진다. 누군가 이 길을 자주 오간다. 버섯이 한 줄로만 밟혔다. 불을 든 사람의 걸음은 아니다." }] },
  tallishail: { hail: "tallis", if: { not: "tallis_met" } },
  sunkdoor: { if: { flag: "door_buried" }, lines: [{ text: "먼지가 가라앉는다. 문이 있던 자리에는 돌뿐이다. 이백 년 전에 문을 닫은 사람이 보았다면 고개를 끄덕였을 것이다." }] },
  // ---- 네버윈터 숲
  forestview: {
    lines: [
      { text: "하루를 걸어 숲에 들었다. 빛이 줄기마다 비스듬히 걸리고, 새가 운다. 아직은 숲이다." },
      { text: "다만 바람이 북쪽에서 올 때마다 화덕 냄새가 난다. 오래전에 꺼진 화덕이다." },
      { text: "나무들이 모두 남쪽으로 조금씩 기울었다. 북쪽에 등을 돌린 듯이.", if: { cls: ["druid", "ranger"] } },
      { text: "손바닥에 땀이 밴다. 여기까지 오는 동안 늑대의 발자국을 하나도 보지 못했다. 늑대가 피하는 곳에 당신이 들어와 있다.", if: { under: 4 } },
    ],
  },
  forestsign: {
    look: "이정표 읽기",
    lines: [{ text: "'선더트리, 하루.' 누군가 그 밑에 재 묻은 손가락으로 덧붙였다. '가지 마시오.' 다른 손이 또 덧붙였다. '늦었음.'" }],
    check: { skill: "생존", dc: 12 },
    found: [{ text: "이정표 둘레의 발자국은 모두 숲을 나가는 것이다. 하나만 되돌아갔다. 활을 멘 사람의, 급한 걸음이다." }],
    do: [{ flag: "forest_sign" }],
    win: [{ flag: "pirn_track" }, { xp: 25 }],
  },
  leftcart: { lines: [{ text: "버리고 간 짐수레다. 이불과 솥과 아이의 목마. 가장 무거운 것부터 내려놓고, 마지막에 가장 아끼는 것을 내려놓았다." }] },
  calling: {
    if: { flag: "irsas_pact", not: ["irsas_gone", "irsas_hush"] },
    lines: [{ text: "뒤에서 누가 부른다. 돌아보면 아무도 없다. 다시 부른다. 당신의 목소리다. 당신보다 조금 더 다정하게 부른다." }],
  },
  highpath: {
    lines: [
      { text: "길은 서쪽 높은 데로 이어진다. 나무마다 허리 높이에 숯으로 작은 발자국이 그려져 있다. 짐승들도 읽는 이정표다." },
      { text: "발자국 하나는 말라 죽은 나무를 가리킨다. 속이 비고, 벼락을 맞은 나무. 본 적이 있다.", if: { flag: "wilds" } },
    ],
    do: [{ flag: "high_way" }],
  },
  burrowyard: {
    lines: [
      { text: "뿌리와 이끼로 엮은 움막이다. 문은 짐승의 키에 맞춰 낮다. 마당에는 다친 것들이 저마다 자리를 정해 누워 있다. 여우와 토끼가 등을 맞댔다." },
      { text: "뒤쪽 덤불에서 쇠 긁는 소리가 난다. 덫이다.", if: { not: "limp_free" } },
    ],
    do: [{ flag: "burrow_seen" }],
  },
  burrowmap: { look: "벽의 그림 살피기", scene: "burrowmap" },
  valeview: {
    if: { not: ["vale_washed", "beat_vale"] },
    lines: [
      { text: "골짜기로 내려가는 길이다. 덤불이 이쪽을 보고 있다. 덤불에 눈이 있어서가 아니라, 모두 이쪽으로 기울어서 그렇다." },
      { text: "마른 덤불이다. 재를 마시고 자랐다. 불에는 한순간도 못 버틸 것이다.", if: { cls: ["druid", "ranger", "wizard", "sorcerer"] } },
      { text: "덤불 아래 뼈가 희다. 사슴 하나, 말 하나, 그리고 갑옷을 입은 하나. 갑옷은 당신의 것보다 좋았다.", if: { under: 5 } },
    ],
    check: { skill: "지각", dc: 13 },
    found: [{ text: "바람이 없는데 덤불 셋이 움직였다. 하나는 숨을 쉬었다." }],
    win: [{ unveil: true }, { xp: 25 }],
  },
  valespring: { look: "돌무더기 살피기", scene: "cairn" },
  pirnrocks: {
    if: { not: ["pirn_home", "pirn_dead", "pirn_met"] },
    lines: [{ text: "바위 틈에 불을 피웠던 자리가 있다. 숲에 내린 재가 아니라, 장작이 타고 남은 진짜 숯이다. 누군가 여기서 여러 밤을 지냈고, 아직 있다." }, { text: "되돌아간 발자국이 여기서 끝난다.", if: { flag: "pirn_track" } }],
  },
  vinegate: { look: "덩굴 살피기", scene: "vinegate" },
  ashline: {
    lines: [
      { text: "여기서 숲이 바뀐다. 한 걸음은 풀이고, 다음 걸음은 재다. 누가 자로 그은 것 같다.", if: { not: ["bell_tolled", "village_rooted", "ash_loosed"] } },
      { text: "눈이 내린다. 혀끝에 닿은 것은 차갑지 않다.", if: { not: ["bell_tolled", "village_rooted", "ash_loosed"] } },
      { text: "금이 있던 자리다. 이제는 어디까지가 어디였는지 알아보기 어렵다.", if: { flag: "bell_tolled" } },
    ],
  },
  thunderhail: { hail: "reshana", if: { not: "reshana_met" } },
  thunderdead: {
    if: { flag: "reshana_dead", not: ["bell_tolled", "village_rooted", "ash_loosed"] },
    lines: [
      { text: "나무가 낮게 운다. 붙들고 있던 손이 없어졌다는 것을, 이제야 안 것 같다." },
      { text: "발밑의 금이 무너진다. 풀이 하얘진다. 당신을 지나, 남쪽으로." },
    ],
    do: [{ flag: "ash_loosed" }],
  },
  thunderleaf: {
    if: { flag: "bell_tolled" },
    lines: [{ text: "천둥나무의 죽은 쪽 가지에 새잎이 하나 났다. 벼락이 내린 뒤로 처음이라고, 나무가 자랑하는 것 같다." }],
  },
  // ---- 선더트리
  villageview: {
    if: { not: ["bell_tolled", "village_rooted"] },
    lines: [
      { text: "선더트리다. 지붕들이 재 위에 섬처럼 떠 있다. 그 사이로 사람들이 오간다. 장을 보고, 문을 두드리고, 손을 흔든다." },
      { text: "모두 잿빛이고, 모두 눈을 감고 있다." },
      { text: "하루에 끼어들지 않으면 해치지 않을 것이다. 산 사람도 대개 그렇다.", if: { cls: ["cleric", "paladin"] } },
    ],
    do: [{ flag: "ash_seen" }],
  },
  villagegreen: {
    if: { flag: "bell_tolled" },
    lines: [{ text: "광장에 풀이 자랐다. 앉은 사람 모양으로 자란 풀이 군데군데 있다. 밟지 않으려고 하면, 저절로 그날의 길을 따라 걷게 된다." }],
  },
  ashsquare: {
    if: { not: ["bell_tolled", "village_rooted"] },
    lines: [
      { text: "장이 서 있다. 좌판에는 아무것도 없고, 손님들은 값을 깎고, 장사꾼은 고개를 젓는다. 한 푼도 깎아 주지 않는 모양이다." },
      { text: "아무도 하늘을 보지 않는다. 북쪽을 등지고 선 사람들의 어깨가 조금씩 올라가 있다." },
    ],
    check: { skill: "통찰", dc: 12 },
    found: [{ text: "이들은 기다리고 있다. 해가 기울면 일제히 종루를 본다. 그리고 아무 소리도 나지 않으면, 처음부터 다시 한다." }],
    win: [{ flag: "bell_word" }, { xp: 50 }],
  },
  ashwell: {
    look: "우물 들여다보기",
    lines: [{ text: "물이 있다. 마을에서 재에 묻히지 않은 것은 이 우물뿐이다." }, { text: "안쪽 돌에 작은 손자국이 있다. 다섯 살쯤. 두레박에 탄 채로 벽을 짚은 높이다." }],
    check: { skill: "조사", dc: 11 },
    found: [{ text: "우물가의 재만 단단하게 굳어 있다. 물이 튄 자리다. 물에 젖으면 재는 돌이 된다." }],
    win: [{ flag: "water_hint" }, { xp: 25 }],
  },
  lastbell: { look: "종루 살피기", scene: "lastbell" },
  midwifein: {
    lines: [
      { text: "산파의 집이다. 솥은 화덕에 걸려 있고, 깨끗한 천이 접혀 있다. 가장 깨끗한 것이 맨 위다." },
      { text: "벽에 작은 발도장이 줄지어 있다. 백 개가 넘는다. 받은 아이마다 하나씩이다." },
    ],
  },
  midwifebox: { look: "침대 밑 살피기", scene: "midwifebox" },
  innsupper: {
    lines: [
      { text: "저녁상이 차려진 채다. 의자는 모두 상 쪽으로 당겨져 있다. 아무도 일어서지 못했다." },
      { text: "숙박부의 마지막 줄. '산이 시끄러움. 말들이 안 잠. 내일은 맑겠음.'" },
    ],
  },
  wheelin: { lines: [{ text: "수레 고치는 집이다. 바퀴살을 하나 남기고 다 끼운 바퀴가 벽에 걸려 있다. 하나만 끼우면 굴러갔을 것이다." }] },
  bakeryin: { lines: [{ text: "화덕의 재는 이 마을에서 유일하게 제자리에 있는 재다. 창턱에 동그란 자국이 하나 있다. 작은 빵만 한 크기다." }] },
  herbshelf: {
    look: "약초꾼의 선반 뒤지기",
    lines: [{ text: "마른 약초는 모두 재가 되었지만, 밀랍으로 봉한 병 둘은 멀쩡하다. 이름표의 글씨는 단정하다. '많이 아플 때.' '아주 많이 아플 때.'" }],
    do: [{ potion: 2 }],
  },
  shrinepews: { lines: [{ text: "사당지기의 집이다. 의자에 앉은 채 굳은 사람이 하나 있다. 이 사람은 걷지 않는다. 그날 할 일을 다 마쳤던 모양이다." }] },
  wardengraves: { lines: [{ text: "사당 뒤의 무덤들이다. 재가 내리기 전에 죽은 사람들이다. 이 마을에서 가장 편히 잔다." }] },
  roofonly: { if: { not: "bell_tolled" }, lines: [{ text: "용마루만 재 위로 나와 있다. 굴뚝에 귀를 대면 안에서 바람이 돈다. 누군가 콧노래를 부르는 소리와 구분되지 않는다." }] },
  // ---- 재꾼과 망루
  digcamp: {
    if: { not: ["diggers_left", "doret_mother"] },
    lines: [
      { text: "천막 셋에 모닥불 하나. 천으로 입을 가린 사람들이 재를 체로 친다. 한쪽에는 파낸 것들이 쌓여 있다. 숟가락, 촛대, 아이의 신발." },
      { text: "삽과 천막이 모두 새것이다. 파낸 것을 다 팔아도 이 값은 안 나온다. 돈을 대는 사람이 따로 있다.", if: { back: ["artisan", "criminal", "noble"] } },
    ],
    do: [{ flag: "digcamp_seen" }],
  },
  mimic: {
    if: { not: ["irsas_gone", "irsas_dead", "irsas_met", "irsas_hush"] },
    lines: [{ text: "언덕 위에서 누가 부른다. '피른, 저녁 먹어.' 다정한 목소리다. 새들도 그 말을 따라 한다. 아니다. 새가 아니다." }, { text: "아샤의 목소리다. 아샤는 판달린에 있다.", if: { flag: "asha_met" } }],
    do: [{ flag: "irsas_word" }],
  },
  irsashail: { hail: "irsas", if: { not: "irsas_met" } },
  spireroot: { look: "망루의 밑돌 살피기", scene: "spireroot" },
  voicejars: { look: "단지 살피기", scene: "voicejars" },
  // ---- 숲의 일이 바깥에 남긴 것
  highmark: {
    if: { cls: ["druid", "ranger"], not: "high_way" },
    lines: [{ text: "나무껍질의 숯 발자국 가운데 하나가 북동쪽을 가리킨다. 짐승길이다. 숲지기들은 이 길로 다친 것들을 날랐다. 네버윈터 숲까지." }],
    do: [{ flag: "high_way" }],
  },
  barkmark: { look: "나무껍질의 자국 살피기", scene: "barkmark", if: { not: "high_way" } },
  hollow: {
    lines: [
      { text: "나무들 사이에 자리가 하나 비어 있다. 천막은 사람이 눕기에는 낮고, 깔개는 사람이 눕기에는 작다. 바닥의 털은 세 가지 색이다." },
      { text: "약초 냄새가 난다. 오래됐지만 아직 난다. 여기서는 아무도 덫을 놓지 않은 모양이다.", if: { cls: ["druid", "ranger"] } },
    ],
  },
  hollowlist: { look: "통나무의 글씨 살피기", scene: "hollowlist" },
  westroad: { look: "쓰러진 나무 살피기", scene: "westroad" },
  // ---- 가장자리: 더 나아가지 못하는 까닭 (tell.ts의 brink가 부른다)
  rimheath: { lines: [{ text: "여기부터는 가시와 바위뿐이다. 가시는 갑옷의 이음새를 찾아 들어오고, 바위 사이는 발목이 들어가면 나오지 않는다. 양도 이쪽으로는 가지 않았다." }] },
  rimcinder: { lines: [{ text: "불도 여기는 넘지 못했다. 젖은 가시와 바위가 사람 키로 막고 서 있다. 불이 못 간 길을 당신이 갈 수는 없다." }] },
  rimwild: { lines: [{ text: "가시덤불이 사람 키로 엉켜 있다. 칼로 한나절을 베어도 열 걸음이다. 이 숲에서는 사람이 낸 길만이 길이다." }] },
  rimforest: { lines: [{ text: "덤불이 서로 깍지를 꼈다. 저절로 자란 것이 아니다. 숲지기들이 여러 대에 걸쳐 엮은 울타리다." }] },
  rimash: { lines: [{ text: "재가 언덕을 이루었다. 한 걸음에 무릎까지, 두 걸음에 허리까지 빠진다. 세 걸음째를 디딘 사람의 지팡이가 저기 꽂혀 있다." }] },
  rimtown: { lines: [{ text: "마을의 산울타리다. 늑대를 막으려고 가시나무를 촘촘히 심었다. 드나드는 데는 길뿐이다." }] },
  rimcastle: { lines: [{ text: "벼랑에서 굴러 내린 바위 사이를 가시나무가 메웠다. 크래그모의 고블린들도 이쪽으로는 다니지 않는다." }] },
  rimwater: { lines: [{ text: "한 걸음 앞에서 바닥이 사라진다. 물은 차고 빠르다. 갑옷을 입고 헤엄칠 물이 아니다." }] },
  ashtown: {
    if: { flag: "ash_loosed" },
    lines: [
      { text: "천막이 있던 자리에 재가 발목까지 쌓였다. 줄에 널린 빨래가 모두 같은 색이다. 솥은 엎어져 있다. 두 번째로 쫓겨난 사람들은 솥도 챙기지 않는다." },
      { text: "당신은 이 재가 어디서 왔는지 안다.", if: { flag: "reshana_met" } },
    ],
  },
  // ---- 와이번 토르 황야
  torgate: {
    lines: [
      { text: "고개를 넘자 나무가 끝난다. 마른 풀이 허리까지 오고, 바람이 그 위를 손바닥으로 쓸듯 지나간다." },
      { text: "말굽처럼 휜 능선이 앞을 막아선다. 그 안쪽에서 연기 한 줄기가 오른다. 북쪽 봉우리 둘레로는 까마귀가 돌지 않는다. 다른 것이 돌기 때문이다." },
      { text: "아직은 버거운 땅이다. 풀밭에 찍힌 발자국이 하나같이 당신 것보다 크다.", if: { under: 4 } },
    ],
  },
  torwest: {
    lines: [
      { text: "길은 풀밭으로 들어서며 흐려진다. 수레바퀴 자국은 모두 이쪽으로 나오는 것이다. 들어간 것은 하나도 없다." },
      { text: "북쪽 언덕 위에 돌로 쌓은 단이 서 있다. 남쪽 부들 너머로는 땅이 거울처럼 번들거린다." },
      { text: "바람에 실려 오는 냄새만 맡아도 안다. 지금의 당신에게는 벅찬 곳이다.", if: { under: 4 } },
    ],
  },
  toreast: { lines: [{ text: "성에서 내려온 길이다. 풀이 넓게 누웠고, 버린 도끼 한 자루가 이정표처럼 꽂혀 있다. 자루의 피는 오래전에 검게 말랐다." }], do: [{ flag: "warpath_seen" }] },
  bonesign: { look: "뼈로 만든 표식 살피기", scene: "bonesign" },
  campsight: {
    if: { not: ["camp_fled", "orcs_march"] },
    lines: [
      { text: "가죽 천막 다섯이 불을 둘러섰다. 도끼 가는 소리, 아이 웃음소리, 누군가 양말을 터는 소리." },
      { text: "불가에 스무 명은 앉을 자리가 있는데, 군데군데 비었다. 아무도 그 자리로 다리를 뻗지 않는다." },
      { text: "정면으로 붙기에는 수가 많다. 저들은 이 땅에서 겨울을 셋 났다.", if: { under: 6 } },
    ],
  },
  campedge: { if: { not: ["camp_fled", "orcs_march", "karga_met"] }, lines: [{ text: "보초가 당신을 보았다. 도끼에 손을 얹고, 뽑지는 않는다. 숨어 오지 않은 것이 마음에 든 모양이다." }] },
  emptycamp: {
    if: { flag: "camp_fled" },
    lines: [{ text: "천막이 있던 자리마다 풀이 둥글게 누렇다. 불은 꺼졌지만 재는 아직 따뜻하다. 빈자리 열하나에만 고기가 한 점씩 놓여 있다.", if: { not: "camp_burnt" } }, { text: "검은 말뚝들이 원을 그리고 서 있다. 타다 만 양말 한 짝이 바늘에 꿰인 채 떨어져 있다. 바늘은 뼈다.", if: { flag: "camp_burnt" } }],
  },
  warstone: {
    look: "선 돌 살피기",
    lines: [{ text: "사람 키의 돌에 금이 새겨져 있다. 이긴 싸움마다 하나씩. 마지막 금은 새것인데, 절반만 긋다 말았다." }, { text: "돌 밑에 사과 껍질이 한 줄로 떨어져 있다. 끊긴 데가 없다. 칼을 아주 잘 쓰는 사람의 솜씨다.", if: { flag: "apple_man" } }],
    do: [{ flag: "karga_pride" }, { xp: 25 }],
  },
  ringstones: { lines: [{ text: "둥글게 선 돌들 안쪽만 풀이 자라지 않는다. 밟혀서가 아니다. 넘어져서다. 여러 사람이, 여러 해 동안." }, { text: "돌마다 이름이 하나씩 있고, 그 밑에 다른 이름이 있다. 위의 것이 이긴 이름이다." }], do: [{ flag: "ring_seen" }] },
  pit: {
    if: { not: "ogre_free" },
    lines: [{ text: "구덩이에서 고기 썩는 냄새가 올라온다. 쇠사슬이 끌리는 소리. 그리고 낮고 굵은 목소리가 무언가를 센다." }, { text: "\"하나, 둘, 셋. 하나, 둘, 셋.\" 셋 다음은 없는 모양이다." }],
  },
  ridge: { lines: [{ text: "능선에 올라서자 바람이 귀를 막는다. 발밑의 분지에서는 오크들이 콩알만 하다. 이만큼 높으면 싸움도 콩알만 할 것이다." }] },
  ridgerope: { look: "바위에 감긴 밧줄 살피기", if: { not: "tor_rope" }, lines: [{ text: "파수가 오르내리던 밧줄이 바위에 감겨 있다. 매듭을 풀자 분지 쪽 벼랑으로 스르르 풀려 내려간다. 끝이 땅에 닿는 소리가 난다." }], do: [{ flag: "tor_rope" }] },
  ridgewest: { lines: [{ text: "바위에 거북 등처럼 금이 갔다. 금마다 작은 흰 꽃이 피었다. 아무도 보지 않는 높이에서." }] },
  beaconfire: { look: "봉화대 살피기", scene: "beaconfire" },
  beaconview: { if: { flag: "beacon_dead" }, lines: [{ text: "파수 둘이 화톳불 옆에 누워 있다. 화살은 등에 있다. 귀가 없다. 네 개 모두." }], do: [{ flag: "ears_seen" }] },
  beaconslab: {
    look: "평평한 돌 살피기",
    lines: [{ text: "파수가 심심했던 모양이다. 숯으로 그림을 그려 놓았다. 갈라진 성, 무너진 서쪽 벽, 그 안에 부리가 달린 곰." }, { text: "곰 앞에 작은 사람이 열하나 누워 있다. 한 명 한 명 얼굴이 다르다. 잘 그린 그림이다." }],
    do: [{ flag: "wall_way" }, { flag: "castle" }, { flag: "edran_ways" }, { flag: "bear_word" }, { xp: 50 }],
  },
  herdfield: {
    if: { not: "herd_hunted" },
    lines: [{ text: "털이 땅에 끌리는 소들이 풀을 뜯는다. 바람이 바뀔 때마다 모두 한꺼번에 고개를 든다." }, { text: "저 무게가 한 방향으로 달린다면, 천막 같은 것은 종이나 다름없을 것이다." }],
    check: { skill: "생존", dc: 12 },
    found: [{ text: "소들은 바람을 마주 보고 선다. 바람을 안고 다가가면 냄새를 들키지 않는다. 불이나 큰 소리에는 등을 돌리고 달린다." }],
    win: [{ flag: "herd_word" }, { xp: 25 }],
  },
  nestclimb: {
    if: { not: ["talon_dead", "talon_gone"] },
    lines: [{ text: "바위틈에 뼈가 끼어 있다. 양, 소, 그리고 안장. 안장은 아무도 버리지 않는다." }, { text: "위에서 숨소리가 들린다. 대장간의 풀무처럼 느리고 깊다." }, { text: "저것의 꼬리에 찔리면 당신은 버티지 못한다. 그 정도는 뼈를 보면 안다.", if: { under: 6 } }],
    do: [{ flag: "talon_word" }],
  },
  nestloot: {
    look: "물어 온 것들 살피기",
    lines: [{ text: "부러진 마차 바퀴, 말굽 넷, 말의 고삐, 양의 방울 예순여덟 개. 방울마다 이름이 새겨져 있다." }, { text: "토끼풀. 목화. 조약돌의 어미. 새긴 글씨가 모두 같은 손이다.", if: { flag: "iso_met" } }],
    do: [{ flag: "iso_bells" }, { gold: 18 }, { potion: 1 }, { xp: 50 }],
  },
  eggs: { look: "둥지의 알 살피기", scene: "eggs" },
  eggcamp: { look: "장작더미 뒤 살피기", scene: "eggcamp", if: { flag: "egg_held", not: ["camp_fled", "orcs_march"] } },
  egghunt: { look: "짐 더미 옆 살피기", scene: "egghunt", if: { flag: "egg_held", not: "hunters_gone" } },
  cairns: { lines: [{ text: "돌무덤이 열하나. 셋은 흙이 덮였고 여덟은 비어 있다. 빈 구덩이마다 크기가 다르다. 누구의 것인지 정해진 것이다." }] },
  wreckroad: { lines: [{ text: "마차 한 대가 모로 누워 있다. 길에서 미끄러진 것이 아니다. 바퀴 자국은 중간에서 끊기고, 마차는 스무 걸음 옆에 있다." }, { text: "말은 없다. 피도 땅에 거의 없다. 말은 땅에서 죽은 것이 아니다." }], check: { skill: "지각", dc: 12 }, found: [{ text: "서쪽 덤불에서 누군가 아주 작은 소리로 숫자를 세고 있다." }], win: [{ flag: "felik_hint" }, { xp: 25 }] },
  leadchest: { look: "쇠테 두른 함 살피기", scene: "leadchest" },
  foldyard: { if: { not: "heath_burnt" }, lines: [{ text: "돌담 안에 양의 물통이 일흔두 개 놓여 있다. 물이 찬 것은 몇 개뿐이다. 나머지도 모두 깨끗이 닦여 있다." }] },
  earline: {
    if: { not: "hunters_gone" },
    look: "나무에 건 끈 살피기",
    lines: [{ text: "가죽끈에 귀가 여섯 꿰여 있다. 뾰족하고, 소금에 절였다. 끝에는 매듭이 스무 개 더 있다. 자리를 미리 만들어 둔 것이다." }, { text: "하나는 작다." }],
    do: [{ flag: "ears_seen" }],
  },
  bogedge: { lines: [{ text: "땅이 한 걸음마다 숨을 쉰다. 꽃이 핀 데는 꺼지고, 부들이 선 데는 버틴다. 늪은 거짓말을 예쁘게 하는 편이다." }], check: { skill: "생존", dc: 12 }, found: [{ text: "부들은 뭍에만 뿌리를 내린다. 부들에서 부들로 건너면 된다. 짐이 무거운 사람은 그래도 발목까지 빠진다." }], win: [{ flag: "bog_way" }, { xp: 25 }] },
  bogfire: { lines: [{ text: "물 위에 푸른 불빛이 하나 떠 있다. 당신이 서면 서고, 걸으면 걷는다. 불빛은 늘 물이 깊은 쪽에 있다." }] },
  sunken: { look: "물 밑의 쇠붙이 살피기", scene: "sunken", if: { not: "sunken_out" } },
  howedoor: { lines: [{ text: "언덕이 아니라 무덤이다. 문설주에 손바닥이 아홉 개 찍혀 있다. 크기가 다르고, 높이가 같다. 나란히 서서 찍은 것이다." }] },
  howein: {
    lines: [{ text: "벽을 따라 이야기가 새겨져 있다. 아홉 부족이 싸운다. 한 왕이 나타난다. 왕의 얼굴 자리만 돌이 매끈하다. 새기다 만 것이 아니라, 새기지 않은 것이다." }, { text: "마지막 그림에서는 아홉 부족이 함께 관을 멘다. 관이 가벼워 보인다." }],
    do: [{ flag: "howe_word" }, { xp: 25 }],
  },
  coffin: { look: "돌관 살피기", scene: "coffin" },
  warpath: {
    lines: [{ text: "길가에 버린 것들이 이어진다. 방패 반쪽, 부러진 창, 한 짝뿐인 장화. 모두 동쪽에서 이쪽으로 오며 떨어뜨린 것이다." }, { text: "핏자국은 갈수록 진해진다. 거꾸로 따라가면, 시작된 곳이 나올 것이다." }],
    do: [{ flag: "wall_way" }, { flag: "castle" }, { flag: "edran_ways" }, { xp: 25 }],
  },
  heathwagon: {
    if: { flag: "rowan_moved", not: ["rowan_given", "rowan_saved", "rowan_dead"] },
    lines: [{ text: "길가에 마차 한 대가 기울어 서 있다. 창에 판자를 대고 못을 박았다. 굴대를 두드리는 망치 소리가 난다." }, { text: "오늘 밤 안에는 고치지 못할 것 같다. 내일 새벽이면 고칠 것이다." }],
    do: [{ flag: "convoy_seen" }],
  },
  convoyoff: { hail: "valen", if: { flag: ["rowan_moved", "rowan_in"], not: "valen_walk" } },
  ashland: {
    if: { flag: "heath_burnt" },
    lines: [{ text: "황야가 검다. 걸을 때마다 발밑에서 풀이었던 것이 부서진다. 바람은 여전히 부는데, 누울 것이 없다." }, { text: "멀리 돌집의 굴뚝이 보인다. 연기는 없다. 문이 열려 있고, 양은 없다." }],
  },
  heathfork: { lines: [{ text: "길이 여기서 둘로 갈린다. 왼쪽은 통나무가 막은 산길이고, 오른쪽은 풀이 자란 옛길이다. 옛길의 바퀴 자국은 모두 마을 쪽으로 들어왔다." }, { text: "천막촌의 황야 가죽이 지나온 길이다." }], do: [{ flag: "tor_word" }] },
  // ---- 성의 서쪽 벽
  warpathend: { lines: [{ text: "풀이 유난히 키 큰 자리가 여덟 군데 있다. 도끼가 옆에 놓여 있고, 까마귀도 이제는 오지 않는다. 데리러 올 사람을 기다리는 자리다." }] },
  siegefield: {
    if: { flag: "siege_done" },
    lines: [{ text: "북 하나가 찢어져 뒤집혀 있다. 오크도, 고블린도 누워 있다. 벽 위에는 아무도 없다. 이긴 쪽이 없는 싸움이었다." }, { text: "가장 앞에, 가장 큰 오크가 있다. 어깨에 화살이 일곱. 모두 앞에서 맞은 것이다." }],
    do: [{ rout: "yard", n: 2 }, { rout: "barracks", n: 2 }],
  },
  emptytower: {
    if: { flag: "rowan_moved", not: "rowan_in" },
    lines: [{ text: "탑의 문이 열려 있다. 안은 비었다. 벽에 그은 줄은 어제까지다. 계단에 새 바퀴 자국이 있다. 서쪽으로 난 자국이다." }],
    do: [{ flag: "convoy_word" }],
  },
  ...MINE_TELLS,
};
