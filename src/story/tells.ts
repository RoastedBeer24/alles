// 걸어 다닐 때의 내레이션 (원칙은 docs/design.md 6장 "내레이션"). 자리는 맵에 적고(GameMap.tells), 글은 여기에 적는다.
//
// "당신"에게 말하는 해설자, 현재형, 한 줄은 짧게. 다음에 일어날 일이나 놓친 것은 말하지 않는다.
// 이름과 줄의 순서는 지난 대화와 저장에 적히므로, 줄을 더할 때는 뒤에 붙인다.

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
  // ---- 첫 지역 (자리는 src/maps/wilds-folk.ts)
  convoy: {
    lines: [
      { text: "포장이 탄 자리마다 재가 눈처럼 쌓였다. 말은 없다. 고삐는 풀린 것이 아니라 잘렸다." },
      { text: "당신이 싣고 내리던 마차다. 매듭 하나는 아직 당신이 묶은 그대로다.", if: { role: ["porter"] } },
      { text: "당신이 숨어 있던 천이 저기 걸려 있다. 절반만 남았다.", if: { role: ["stowaway"] } },
    ],
    check: { skill: "지각", dc: 12 },
    found: [{ text: "바퀴 자국 하나가 유난히 깊다. 가운데 마차다. 그것만 길을 벗어나 북쪽 숲으로 끌려갔다." }],
    win: [{ xp: 25 }],
  },
  graves: {
    lines: [
      { text: "갓 덮은 무덤 다섯. 흙이 얕고, 돌로 눌러 두었다. 머리맡마다 동전이 하나씩 놓여 있다." },
      { text: "티모라의 장례다. 저승의 노름판에서 첫 판돈으로 쓰라고 놓아 주는 동전이다.", if: { cls: ["cleric", "paladin"] } },
    ],
    check: { skill: "조사", dc: 11 },
    found: [{ text: "삽 자국이 아니다. 둥글고 무거운 쇠로 땅을 두드려 팠다. 손잡이를 쥔 발자국은 작고 깊다." }],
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
      { text: "속이 빈 나무다. 안쪽에 약초 다발이 거꾸로 매달려 있고, 짐승들의 발자국 모양이 숯으로 그려져 있다." },
      { text: "숲지기의 표식이다. '다친 것은 무엇이든 가져가라'는 뜻이다.", if: { cls: ["druid", "ranger"] } },
      { text: "다발 하나에 작은 병이 묶여 있다. 마개에서 회복 물약 냄새가 난다." },
    ],
    do: [{ potion: 1 }],
  },
  cartear: {
    if: { not: "beat_cart" },
    lines: [
      { text: "나무 사이로 목소리가 들린다. '상자 비었다. 왜 또 뒤지나.' '대장이 단추 하나까지 다 태우라고 했다.'" },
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
      { text: "호수다. 넓고 잔잔하고, 가운데 섬 하나가 안개를 두르고 있다. 섬에 서 있는 것이 나무인지 돌인지 여기서는 모르겠다." },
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
      { text: "무리가 우두머리를 기다리고 있다. 건드리지 않으면 건드리지 않을 것이다.", if: { cls: ["druid", "ranger", "barbarian"] } },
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
      { text: "입구의 돌이 새로 깎여 있다. 오래된 굴이 아니라, 오래된 굴을 누가 최근에 넓힌 것이다.", if: { race: ["dwarf", "gnome"] } },
    ],
    check: { skill: "지각", dc: 13 },
    found: [{ text: "수레바퀴 자국이 들어갔다가 나왔다. 나온 자국이 더 얕지 않다. 실려 온 것이 그대로 실려 나갔다." }],
    win: [{ flag: "moved_on" }, { xp: 50 }],
  },
  lairlow: {
    lines: [
      { text: "절벽 밑동에 물이 고여 있다. 물 위로 굴의 천장이 한 뼘쯤 보인다. 찬 바람이 거기서 나온다. 안은 넓다는 뜻이다.", if: { not: "sluice_open" } },
      { text: "물이 빠진 자리에 낮은 굴이 드러났다. 이끼가 아직 젖어 있다. 안쪽에서 사람의 기침 소리가 들린 것 같다.", if: { flag: "sluice_open" } },
    ],
    check: { skill: "생존", dc: 12 },
    found: [{ text: "바위에 물 높이의 자국이 층층이 남아 있다. 상류의 수문이 닫힌 뒤로 이만큼 차오른 것이다." }],
  },
  lairvent: {
    lines: [{ text: "바위 틈에서 따뜻한 연기가 올라온다. 고기 기름 냄새. 아래에서 굵은 목소리가 무언가를 세고 있다. 여섯 다음이 아홉이다." }],
    check: { skill: "곡예", dc: 12 },
    found: [{ text: "틈은 사람 하나가 겨우 지날 만하다. 내려갈 수는 있다. 되돌아 올라올 손잡이는 없다." }],
    win: [{ xp: 25 }],
  },
  shrine: {
    lines: [
      { text: "호숫가의 작은 사당. 웃는 여신의 돌상은 비바람에 닳아 코가 없다. 그래도 웃고 있다는 것은 알겠다." },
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
      { text: "판자 틈으로 물밑의 돌길이 보인다. 섬까지 곧게 이어진다. 물이 이만큼만 낮아진다면.", if: { cls: ["rogue", "ranger", "wizard"], not: "sluice_open" } },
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
    found: [{ text: "헛간 앞의 짚에 붉은 것이 말라붙어 있다. 닭을 잡은 자국치고는 헛간 안쪽으로만 이어진다." }],
  },
  scarecrow: {
    look: "허수아비 살피기",
    lines: [
      { text: "허수아비가 좋은 외투를 입고 있다. 가슴에 상단의 표식, 옆구리에는 꿰맨 자국. 핏자국을 빨다가 만 모양이다." },
      { text: "대열에서 당신 옆을 걷던 사람의 외투다. 이름은 도란이라고 했다.", if: { role: ["guard", "scout"] } },
    ],
    do: [{ flag: "saw_coat" }],
  },
  cairn: {
    look: "돌무더기 길표 살피기",
    lines: [
      { text: "돌을 쌓아 만든 화살표가 북쪽을 가리킨다. 그런데 화살표가 놓인 자리의 이끼는 동쪽을 가리키고 있다." },
      { text: "며칠 전 당신이 앞서 지날 때, 이 길표는 틀림없이 동쪽을 가리켰다.", if: { role: ["scout"] } },
    ],
    check: { skill: "조사", dc: 12 },
    found: [{ text: "돌을 옮긴 손은 서두르지 않았다. 돌 하나하나를 본래대로 고이 쌓았다. 길표를 아끼는 사람의 솜씨다." }],
    do: [{ flag: "saw_cairn" }],
    win: [{ flag: "guide_hint" }, { xp: 25 }],
  },
  inn: { lines: [{ text: "세 길이 만나는 자리에 여관이 하나. 처마 밑에서 류트 소리가 난다. 이틀 만에 듣는, 무섭지 않은 소리다." }] },
  raskhail: { hail: "rask", if: { not: ["rask_met", "zhent_pass"] } },
  ledger: { look: "장부 훔쳐보기", scene: "ledger" },
  eastroad: {
    lines: [
      { text: "길 끝에 판달린의 지붕들이 보인다. 굴뚝마다 연기가 오른다. 따뜻한 저녁을 먹는 사람들의 마을이다." },
      { text: "그러나 당신이 찾는 자국은 저 마을로 가지 않았다. 등 뒤, 북쪽의 굴로 갔다." },
    ],
  },
  cabin: {
    lines: [{ text: "빈 오두막이다. 난로의 재는 사흘쯤 식었다. 문은 잠기지 않았고, 화살 깎은 부스러기가 문턱에 쌓여 있다." }],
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
    found: [{ text: "탁자 밑에 술 심부름 순번이 새겨져 있다. 다섯이 마시면 한 시간이면 모두 잠든다는 불평도 함께." }],
    win: [{ flag: "feast_hint" }, { xp: 25 }],
  },
  kennel: {
    if: { not: "wolves_loose" },
    lines: [{ text: "사슬 끄는 소리. 어둠 속에서 초록 눈 여섯이 켜진다. 짖지 않는다. 굶은 개는 짖고, 굶은 늑대는 기다린다." }],
  },
  wolfpen: { look: "늑대 살피기", scene: "wolfpen", if: { not: ["wolves_loose", "beat_kennel", "lair_alarm"] } },
  lairpond: {
    lines: [
      { text: "굴이 갑자기 하늘만큼 넓어진다. 검은 못이 있고, 못 위로 다리 하나가 흔들리고, 건너편 턱에서 물이 떨어진다." },
      { text: "숨을 곳이 없다. 턱 위에 활이 있다면, 다리를 건너는 사람은 처음부터 끝까지 보일 것이다.", if: { cls: ["ranger", "rogue", "fighter"] } },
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
  creekin: { lines: [{ text: "물 빠진 굴은 미끄럽다. 벽의 이끼가 당신 키보다 높은 데까지 젖어 있다. 어제까지 여기는 물고기의 길이었다." }] },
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
    if: { not: "feast_asleep" },
    lines: [{ text: "노래가 들린다. 가사는 하나뿐이고, 상단을 몇이나 죽였는지 세는 노래다. 절마다 숫자가 는다." }],
    check: { skill: "통찰", dc: 12 },
    found: [{ text: "혀가 이미 꼬였다. 가까이서 조용히 기다리기만 하면, 이 잔치는 스스로 끝난다." }],
    win: [{ flag: "feast_hint" }, { xp: 25 }],
  },
  feastnap: { if: { flag: "feast_asleep" }, lines: [{ text: "불은 타고 고블린은 잔다. 하나는 웃는 얼굴로, 하나는 남의 발을 베고. 잠든 얼굴은 누구나 조금 어려 보인다." }] },
  casks: { look: "술통 살피기", scene: "casks", if: { not: ["feast_asleep", "beat_feast", "lair_alarm", "casks_done"] } },
  westramp: { lines: [{ text: "비탈의 흙에 맨발 자국이 어지럽다. 오르는 자국은 깊고 내려오는 자국은 얕다. 위로 무엇을 많이 날랐다는 뜻이다." }] },
  ledge: { lines: [{ text: "턱 끝에 서면 못 전체가 손바닥처럼 보인다. 아래에서 올려다볼 때보다 훨씬 가깝다. 활잡이들이 이 자리를 좋아하는 까닭을 알겠다." }] },
  dam: { look: "둑 살피기", scene: "dam", if: { not: "dam_broken" } },
  mokhail: { hail: "mok" },
  abacus: { look: "셈판 살피기", scene: "abacus", if: { none: "mok" } },
  bosshall: {
    lines: [
      { text: "공기가 다르다. 고기 냄새, 쇠 냄새, 그리고 오래 이긴 자의 냄새. 천장의 틈으로 연기가 빠져나간다." },
      { text: "기둥이 셋, 모두 새것이다. 받치는 것이 없다. 위엄을 세우려고 세운 기둥이다.", if: { back: ["noble"] } },
    ],
  },
  gurzhail: { hail: "gurz" },
  chimney: { lines: [{ text: "재가 허리까지 쌓여 있다. 올려다보면 별만 한 하늘이 보인다. 다시 올라갈 수는 없다. 내려온 사람은 이 방의 문으로 나가야 한다." }] },
  letter: { look: "방석 밑 살피기", scene: "letter", if: { not: "saw_letter", none: "gurz" } },
  hoard: {
    lines: [
      { text: "당신이 아는 물건들이 모르는 모양으로 쌓여 있다. 짐칸에서는 가지런했다." },
      { text: "당신이 적은 꼬리표들이다. 물건은 줄었는데 글씨는 그대로다. 장부의 마지막 줄을 당신은 아직 비워 두었다.", if: { role: ["clerk"] } },
      { text: "저 매듭은 당신이 묶었다. 풀지 못해 자른 것이다. 조금 뿌듯하고, 많이 슬프다.", if: { role: ["porter"] } },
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
      { text: "굴이 돌벽에서 끊긴다. 자연의 것이 아니다. 종이 한 장 들어가지 않게 맞춘 돌에, 망치와 물결 무늬가 끝없이 되풀이된다." },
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
      { text: "마차 자국이 하나 앞서 갔다. 무거운 것을 싣고 가서, 싣고 돌아오지 않았다.", if: { role: ["scout"] } },
    ],
    do: [{ flag: "castle_found" }],
  },
  castleview: {
    lines: [
      { text: "성은 둘로 갈라져 있다. 언제인가 땅이 벌어지며 마당 한가운데를 삼켰고, 아무도 그것을 메우지 못했다. 양쪽에서 불빛이 따로 샌다." },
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
      { text: "이쪽은 조용하다. 불은 작고, 짐은 벌써 꾸려져 있다. 떠날 준비를 사흘 전에 마친 사람들의 야영이다." },
      { text: "바람에 향냄새가 섞인다. 구르즈가 말한 그 냄새다.", if: { flag: "gurz_met" } },
    ],
  },
  guestroom: { hail: "valen", if: { not: ["feud", "rowan_in"] } },
  envoychest: { look: "가죽 가방 살피기", scene: "envoychest" },
  chapel: { hail: "zra" },
  altar: { look: "제단 살피기", scene: "altar" },
  towerfoot: {
    if: { not: ["rowan_in", "rowan_camp", "rowan_given", "rowan_dead"] },
    lines: [
      { text: "탑의 돌에 손을 대 본다. 따뜻하다. 해는 진 지 오래다." },
      { text: "당신의 피가 아는 온기다. 저 안에 불이 있다. 켜진 불이 아니라, 켜지지 않으려고 애쓰는 불이.", if: { cls: ["sorcerer"] } },
    ],
    do: [{ flag: "warm_tower" }],
  },
  towerdoor: { look: "탑의 문 살피기", scene: "towerdoor", if: { not: ["rowan_in", "rowan_camp", "rowan_given"] } },
  towerwall: { look: "바깥벽 살피기", scene: "towerwall", if: { not: ["rowan_in", "rowan_camp", "rowan_given", "tower_rope"] } },
  tallies: {
    look: "벽의 금 살피기",
    lines: [
      { text: "벽에 줄이 그어져 있다. 다섯씩 묶었다. 상자에서 보낸 밤은 짧은 줄, 굴에서 보낸 밤은 굽은 줄, 여기의 밤은 곧은 줄이다." },
      { text: "줄 옆에 작은 글씨가 있다. '아직 나다.' 날마다 새로 썼다." },
    ],
    do: [{ flag: "saw_tallies" }, { xp: 25 }],
  },
  stopthem: { hail: "valen", if: { flag: "rowan_in" } },
};
