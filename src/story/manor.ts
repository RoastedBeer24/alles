// 트레센다 저택 지하의 사람들 (docs/act1/manor.md): 붉은 망토와 그 진짜 두목, 끌려온 광부, 상단의 말.
// 더 깊은 곳의 둘(세는 것, 탈리스)은 manor-deep.ts, 살피는 물건은 manor-things.ts에 있다.
//
// 헤스터는 모든 것을 재서 말한다. 사람도 재지만, 사람이라고 부르지는 않는다.
// 붉은 망토는 저마다 무서워하는 것이 다르다: 코린은 지루함, 베나는 아래층, 두냐는 셈이 안 맞는 품삯, 호지는 아무것도.

import type { RaceId } from "../sim/hero";
import { n, voice } from "./say";
import type { Effect, Opt, Scene } from "./types";

const he = voice("hester"), co = voice("corin"), be = voice("benna"), ul = voice("ulf"), du = voice("dunya"), os = voice("osk"), ho = voice("hodge"), li = voice("lisk"), jo = voice("jory"), pe = voice("petra"), ob = voice("obb");
const s = voice("surina"), v = voice("vistra"), a = voice("naivara"), k = voice("callista"), gu = voice("gureum"), r = voice("roywyn"), w = voice("westra");

/** 붉은 망토 둘이 짐을 싸서 떠난다. */
const pack = (...who: ("corin" | "benna" | "ulf" | "dunya" | "hodge" | "lisk")[]): Effect[] => who.flatMap((q) => [{ flag: `${q}_gone` }, { off: q }]);

// ---- 술 창고

export const corin: Scene = {
  start: [{ if: { flag: "cellar_ok" }, to: "ok" }, { if: { flag: "corin_met" }, to: "again" }, { if: { flag: "cloak_worn" }, to: "mate" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        co("어, 잠깐. 너 우리 아니지. 그치? 우리는 다 이런 얼굴이거든.", "surprise"),
        n("사내가 제 얼굴을 가리킨다. 며칠째 해를 못 본 얼굴이다."),
        be("코린. 물어보지 말고 막아.", "fight", { here: "benna" }),
        co("막기 전에 물어보는 거야. 심심하니까.", "smile", { here: "benna" }),
      ],
      do: [{ flag: "corin_met" }],
      to: "ask",
    },
    again: { lines: [co("아직 안 갔네? 나도 아직 안 막았고. 우리 둘 다 일 참 못한다.", "smile")], to: "ask" },
    mate: { lines: [n("보초는 망토만 보고 얼굴은 보지 않는다."), co("교대? 벌써? 아니, 싫다는 게 아니라. 어서 와. 저기 앉아. 아니다, 그냥 저기서 자.", "laugh")], do: [{ flag: "corin_met" }, { flag: "cellar_ok" }, { xp: 50 }], to: "ok" },
    ask: {
      lines: [co("그래서, 뭐야? 길 잃었어? 여기서 길을 잃으려면 꽤 애를 써야 하는데.")],
      opts: [
        { text: "위에서 보냈어요. 새로 온 사람이에요.", check: { skill: "기만", dc: 12, adv: { flag: "cloak_in" }, ok: "fooled", no: "caught", react: { callista: [["어깨 처진 게 딱 신입이네.", "smile"], ["신입이면 눈을 피했어야지, 자기.", "blink"]], cora: [["나보다 잘하는데? 기분 나빠.", "wink"], ["망토부터 구하자니까.", "sad"]] } } },
        { text: "여긴 술 창고인가요? 뭘 지키는 거예요?", once: true, to: "guard" },
        { text: "계단에서 세는 소리는 뭐예요?", once: true, to: "count" },
        { text: "품삯 장부의 마지막 장을 읽어 봤어요?", if: { flag: "payroll" }, to: "page" },
        { text: "마을의 붉은 망토는 다 떠났어요.", if: { flag: "town_free" }, to: "alone" },
        { text: "비켜요. (무기를 든다)", do: [{ turn: true }] },
        { text: "길을 잘못 들었네요. 돌아갈게요." },
      ],
    },
    fooled: { lines: [co("신입이래, 베나! 신입!", "laugh", { here: "benna" }), be("…신입이면 병부터 씻으라고 해.", "calm", { here: "benna" }), co("망토는 숙소에 걸려 있어. 동쪽 복도 끝, 벽난로 냄새 나는 방. 꼭 입고 다녀. 안 입으면 호지가 삽부터 쥐여 주거든.")], do: [{ flag: "cellar_ok" }, { flag: "cloak_hint" }, { xp: 75 }] },
    caught: { lines: [co("신입이라. 이름이 뭔데? 누가 뽑았는데? 저녁에 뭐 먹었는데?", "blink"), be("코린. 비켜서.", "fight", { here: "benna" })], do: [{ turn: true }] },
    guard: { lines: [co("술. 이백 병쯤. …어제까지는 그랬지.", "wink"), be("계단이다. 내려가는 놈 막으라는 게 아니라, 올라오는 걸 막으라는 거지.", "sad", { here: "benna" })], do: [{ flag: "manor_deep" }], to: "ask" },
    count: {
      lines: [
        n("둘이 서로를 본다. 처음으로 같은 표정이다."),
        co("그게 비밀을 하나 내놓으래. 하나 주면 지나가게 해 줘. 우리 중에 하나가 줬거든."),
        be("그 뒤로 그 녀석은 입을 안 열어. 뺏긴 게 아니라 들은 거야. 하나 주니까 하나를 돌려주더래.", "sad", { here: "benna" }),
      ],
      do: [{ flag: "counter_hint" }],
      to: "ask",
    },
    page: {
      lines: [
        n("외워 둔 문장을 들려준다. '남은 자들의 품삯은 치르지 않아도 됨. 받을 사람도 없을 것이므로.'"),
        co("…받을 사람도 없을 것이므로. 와. 사람이 그런 걸 글로 쓰네.", "sad"),
        be("셈이 안 맞는다고 했잖아. 석 달 전부터.", "sad", { here: "benna" }),
        co("했지. 내가 웃었고."),
      ],
      opts: [
        { text: "지금 나가요. 위층은 비어 있어요.", check: { skill: "설득", dc: 11, ok: "quit", no: "stay", react: { surina: [["살아서 나가는 사람이 둘 늘었습니다.", "smile"], ["시간이 더 필요한 모양입니다.", "calm"]], vistra: [["술은 두고 가. 아니, 한 병만 줘.", "wink"], ["겁이 나면 발이 안 떨어지지.", "sad"]] } } },
        { text: "두목이 누구예요?", to: "boss" },
      ],
    },
    boss: { lines: [co("이드리스 누님? 아니야. 누님은 위에서 웃고 다니는 사람이고, 진짜는 동쪽 끝 방에 있어. 자 들고 다니는 할머니."), co("한 번도 소리 지른 적이 없어. 그래서 무서워.", "sad")], do: [{ flag: "hester_hint" }], opts: [{ text: "그 사람도 당신들 품삯을 알아요. 나가요.", check: { skill: "설득", dc: 11, ok: "quit", no: "stay", react: { cora: [["돈 얘기는 늘 통해. 내가 뭐랬어.", "wink"], ["아직 월급에 미련이 있나 봐.", "blink"]], westra: [["물러날 때를 아는 병사다.", "calm"], ["술병부터 내려놓게 했어야 했지.", "blink"]] } } }, { text: "생각해 봐요.", to: "ask" }] },
    quit: { lines: [n("코린은 술병을 하나 집었다가, 내려놓는다. 그러고는 망토를 벗어 술통에 씌운다."), co("보초는 얘가 설 거야. 나보다 잘할걸.", "smile"), be("먼저 올라가. 내가 뒤를 보마.", "calm", { here: "benna" }), n("두 사람의 발소리가 계단을 오른다. 열셋을 셀 즈음 멀어진다.", { here: "benna" }), n("발소리 하나가 계단을 오른다. 열셋을 셀 즈음 멀어진다.", { none: "benna" })], do: [{ flag: "cellar_ok" }, { flag: "cellar_quit" }, ...pack("corin", "benna"), { xp: 150 }] },
    stay: { lines: [co("…생각 좀 해 볼게. 나 생각이 느려.", "blink"), co("못 본 걸로 할게. 너희도, 그 종이도.")], do: [{ flag: "cellar_ok" }, { xp: 50 }] },
    alone: { lines: [co("다? 이드리스 누님도?", "surprise"), be("그래서 어제부터 밥이 안 내려온 거군.", "fight", { here: "benna" }), co("그럼 우린 지금 누구한테 월급을 받는 거야?", "sad")], opts: [{ text: "아무도 안 줘요. 그러니까 가도 돼요.", check: { skill: "설득", dc: 10, ok: "quit", no: "stay", react: { vistra: [["퇴근! 축하해!", "laugh"], ["이걸 거절해? 공짜 퇴근인데?", "surprise"]], cora: [["밀린 돈은 떼였다고 쳐. 나도 그렇게 배웠어.", "wink"], ["저 표정은 아직 받을 돈을 세는 얼굴이야.", "blink"]] } } }, { text: "글쎄요.", to: "ask" }] },
    ok: {
      lines: [co("저쪽 계단으로 내려가면 납골당, 가운데로 내려가면 그거. 나는 여기 있을게. 영원히.", "wink")],
      opts: [
        { text: "품삯 장부의 마지막 장을 읽어 봤어요?", if: { flag: "payroll" }, to: "page" },
        { text: "계단에서 세는 소리는 뭐예요?", once: true, to: "count2" },
        { text: "두목은 어디 있어요?", once: true, to: "boss2" },
        { text: "잘 있어요." },
      ],
    },
    count2: { lines: [co("비밀 하나 주면 보내 줘. 근데 그게 하나를 돌려줘. 안 받는 게 나아. 진짜로.", "sad")], do: [{ flag: "counter_hint" }], to: "ok" },
    boss2: { lines: [co("동쪽 끝 방. 노크부터 해. 안 그러면 네 키부터 잴걸.")], do: [{ flag: "hester_hint" }], to: "ok" },
  },
};

export const benna: Scene = {
  start: [{ if: { flag: "cellar_ok" }, to: "ok" }, { to: "open" }],
  beats: {
    open: { lines: [be("내려가지 마라. 올라오지도 말고. 그냥, 오지 마.", "fight")], opts: [{ text: "아래에 뭐가 있는데요?", to: "below" }, { text: "비켜요. (무기를 든다)", do: [{ turn: true }] }, { text: "알겠어요." }] },
    below: { lines: [be("세는 것. 그 밑엔 파는 놈들. 그 밑에 있는 건… 우리 할머니라면 알아보셨겠지."), v("드워프 돌이구나. 그치? 너도 손바닥 대 봤지?", "calm", { with: "vistra" }), be("…대 봤다. 돌이 대답을 하더라. 그 뒤로는 안 내려가.", "sad", { with: "vistra" })], do: [{ flag: "counter_hint" }] },
    ok: { lines: [be("계단 머리에 둔 술통 조심해라. 건드리면 납골당까지 굴러간다."), be("나라면 언제 굴릴지 골라 두겠지만.", "wink")], do: [{ flag: "barrel_hint" }] },
  },
};

// ---- 숙소

const TOLD: Opt = { text: "품삯 장부의 마지막 장을 외워 들려준다.", if: { flag: "payroll" }, to: "page" };
export const dunya: Scene = {
  start: [{ if: { flag: "bunks_ok" }, to: "ok" }, { if: { flag: "dunya_met" }, to: "again" }, { if: { flag: "cloak_worn" }, to: "mate" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("모닥불 가에서 활시위에 밀랍을 먹이던 여자가 고개를 든다. 손은 멈추지 않는다."), du("울프. 우리가 문을 잠갔던가?", "blink"), ul("문이 없는데.", "calm", { here: "ulf" }), du("그러게 달자고 했잖아.", "fight")], do: [{ flag: "dunya_met" }], to: "ask" },
    again: { lines: [du("아직 활은 안 들었어. 고마워하면서 말해.")], to: "ask" },
    mate: { lines: [du("새 얼굴이네. 망토는 헌것이고.", "blink"), n("여자가 망토의 꿰맨 자리를 본다. 제 손으로 꿰맨 자리다."), du("…됐어. 이 밑에서 남의 이름까지 외울 여유는 없으니까. 불 쬐고 가.")], do: [{ flag: "dunya_met" }, { flag: "bunks_ok" }, { xp: 50 }], to: "ok" },
    ask: {
      lines: [du("셋 셀게. 셋이면 화살이야. 하나.")],
      opts: [
        TOLD,
        { text: "이번 달 품삯은 받았어요?", if: { not: "payroll" }, check: { skill: "통찰", dc: 12, ok: "late", no: "two", react: { callista: [["방금 눈이 왼쪽으로 갔어. 못 받았네.", "wink"], ["얼굴에 줄 하나 안 흐트러지네. 장부 같아.", "blink"]], surina: [["셈이 맞지 않는 모양입니다.", "calm"], ["표정을 읽기 어려운 분입니다.", "calm"]] } } },
        { text: "호지가 사람을 더 달래요. 데리러 왔어요.", check: { skill: "기만", dc: 13, adv: { flag: "cloak_in" }, ok: "sent", no: "two", react: { callista: [["이름 하나로 문 하나를 여네.", "smile"], ["둘까지 셌어. 서둘러.", "blink"]] } } },
        { text: "무기를 든다.", do: [{ turn: true }] },
        { text: "나갈게요. 천천히." },
      ],
    },
    two: { lines: [du("둘.", "fight"), ul("두냐는 정말로 셋까지만 세.", "sad", { here: "ulf" })], opts: [TOLD, { text: "무기를 든다.", do: [{ turn: true }] }, { text: "뒷걸음으로 나간다." }] },
    late: { lines: [n("시위를 문지르던 손가락이 멎는다."), du("…반만 나왔어. 나머지는 일 끝나면 준대. 그런 소리 하는 물주는 둘 중 하나야. 돈이 없거나, 줄 생각이 없거나.", "sad"), ul("난 돈이 없는 쪽이면 좋겠는데.", "calm", { here: "ulf" }), du("주는 금화마다 새건데, 돈이 없겠어?")], do: [{ flag: "payroll_hint" }, { flag: "bunks_ok" }, { xp: 50 }], to: "ok" },
    sent: { lines: [ul("또? 어제도 둘 데려갔잖아.", "sad", { here: "ulf" }), du("교대까지 한 시간 남았다고 전해. 그리고 삽질은 계약에 없다고도.", "fight")], do: [{ flag: "bunks_ok" }, { xp: 75 }] },
    page: {
      lines: [
        du("'일이 끝나면 남은 자들의 품삯은'… 다시 말해 봐. 천천히."),
        n("처음부터 다시 들려준다. 모닥불 위의 냄비가 끓어 넘치는데 아무도 손대지 않는다."),
        ul("우리 얘기네.", "sad", { here: "ulf" }),
        du("응. 우리 얘기야."),
      ],
      opts: [
        { text: "지금 떠나면 아무도 안 막아요.", check: { skill: "설득", dc: 11, ok: "quit", no: "proof", react: { gureum: [["물이 스스로 길을 찾았습니다.", "calm"], ["조급해하지 마시지요.", "blink"]], surina: [["좋은 병사는 언제 돌아설지 압니다.", "smile"], ["아직 저울질하는 중입니다.", "calm"]] } } },
        { text: "그 사람을 치는 걸 도와줘요.", check: { skill: "설득", dc: 14, ok: "side", no: "proof", react: { naivara: [["마음은 벌써 정해져 있었다.", "calm"], ["아직 잃을 것이 있는 얼굴이다.", "calm"]], westra: [["좋은 판단이다. 늦었지만.", "calm"], ["증거를 달라는 건 겁이 나서가 아니지.", "calm"]] } } },
        { text: "알려만 주는 거예요.", to: "proof" },
      ],
    },
    proof: { lines: [du("종이야 아무나 쓰지. 근데 거짓말을 할 거였으면 좀 더 그럴듯한 걸 골랐겠지."), du("우린 불이나 쬐고 있을게. 너희가 지나가는 건 못 본 거고.")], do: [{ flag: "bunks_ok" }, { xp: 75 }] },
    side: { lines: [du("아니. 싸움은 안 해. 싸움값은 안 받았으니까."), du("대신 이건 알려 줄게. 할머니 방에 개브라는 덩치가 있어. 말이 없는데, 귀도 한쪽만 들려. 왼쪽으로 돌아가.", "wink"), ul("두냐는 좋은 사람이야.", "smile", { here: "ulf" }), n("두냐는 그 말을 남기고 짐을 멘다. 냄비도 불도 그대로 두고, 발소리만 계단 위로 멀어진다.")], do: [{ flag: "gav_ear" }, { flag: "bunks_ok" }, ...pack("dunya", "ulf"), { xp: 150 }] },
    quit: { lines: [n("두냐가 일어나 시위를 푼다. 불은 끄지 않는다."), du("울프. 신발."), ul("신고 있어.", "calm", { here: "ulf" }), du("그럼 가자."), n("두냐가 문간에서 한 번 돌아본다."), du("그 할머니한테 전해 줘. 품삯은 반만 받았으니, 입도 반만 다물겠다고.", "smile")], do: [{ flag: "bunks_ok" }, ...pack("dunya", "ulf"), { xp: 150 }] },
    ok: { lines: [du("동쪽은 할머니 방, 남쪽은 물 있는 방. 여기서 우리 건 저 불 하나뿐이야.")], opts: [TOLD, { text: "두목은 어떤 사람이에요?", once: true, to: "boss" }, { text: "쉬어요." }] },
    boss: { lines: [du("사람 키를 재. 팔 길이도. 처음 온 날 내 활 길이를 묻더니 천장이 낮다더라. 걱정해서 한 말이 아니야. 계산이었지.", "blink")], do: [{ flag: "hester_hint" }], to: "ok" },
  },
};
export const ulf: Scene = {
  start: [{ if: { flag: "bunks_ok" }, to: "ok" }, { to: "open" }],
  beats: {
    open: { lines: [ul("나한테 묻지 말고 두냐한테 물어. 나는 자는 중이야."), n("눈을 뜬 채로 하는 말이다.")] },
    ok: { lines: [ul("밑에서 파는 사람들, 천막촌 사람들이야. 하나는 다리를 다쳤고."), ul("빵을 몰래 갖다줬는데, 안 먹더라. 내가 준 거라서.", "sad")], do: [{ flag: "miners_hint" }] },
  },
};

// ---- 측량사의 방

const TALL: RaceId[] = ["human", "elf", "drow", "halfelf", "halforc", "dragonborn", "tiefling"];
const GIVEN: Effect[] = [{ flag: "hester_ring" }, { flag: "apple_word" }, { flag: "noble_hint" }];
export const hester: Scene = {
  start: [{ if: { flag: "hester_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("책상에 산처럼 쌓인 도면 너머에서 안경 하나가 올라온다. 자를 든 손이 허공에서 이쪽의 키를 잰다."),
        he("석 자하고 반. 문을 지나는 데는 지장이 없겠네요. 앉으세요. 의자 말고, 저 상자에.", { race: ["halfling", "gnome"] }), he("넉 자하고 반. 문을 지나는 데는 지장이 없겠네요. 앉으세요. 의자 말고, 저 상자에.", { race: ["dwarf"] }), he("다섯 자하고 반. 문을 지나는 데는 지장이 없겠네요. 앉으세요. 의자 말고, 저 상자에.", { race: TALL }),
        he("노크를 하지 않는 손님은 둘 중 하나죠. 급하거나, 초대받지 않았거나."),
        n("벽에 기댄 하프오크가 이쪽을 본다. 말은 없다. 입을 다무는 것까지가 일인 모양이다.", { here: "gav" }),
      ],
      do: [{ flag: "hester_met" }],
      to: "ask",
    },
    again: { lines: [he("다시 왔네요. 이번에는 노크를 했다고 쳐 드리죠.")], to: "ask" },
    ask: {
      lines: [he("용건은 짧게. 저는 지금 이백 년치 일이 밀려 있거든요.")],
      opts: [
        { text: "당신이 붉은 망토의 진짜 두목이군요.", once: true, to: "boss" },
        { text: "이 밑에서 뭘 파내고 있는 거예요?", once: true, to: "door" },
        { text: "사과 껍질이 아직 촉촉하네요. 누가 다녀갔죠?", if: { flag: "peel_seen" }, once: true, to: "apple" },
        { text: "품삯 장부의 마지막 장에, 당신도 들어 있어요.", if: { flag: "payroll" }, check: { skill: "설득", dc: 14, adv: { flag: "hester_doubt" }, ok: "turned", no: "cold", react: { callista: [["마지막 줄을 읽어 준 거야. 다른 사람 목소리로.", "sad"], ["숫자로 말해 봐. 저분은 그 말만 들려.", "blink"]], roywyn: [["계산이 맞으면 인정하는 사람이구나. 그건 좋아.", "calm"], ["변수 하나를 빼먹었어. 자기 자신을.", "sad"]], rowan: [["…당신도 짐이었네.", "sad"], ["들을 생각이 없는 거야.", "fight"]] } } },
        { text: "비밀을 하나 알아요. 남은 자들 가운데 당신도 있다는 거예요.", if: { flag: "hester_doomed", not: "payroll" }, check: { skill: "설득", dc: 15, adv: { flag: "hester_doubt" }, ok: "turned", no: "cold", react: { callista: [["…자를 내려놓았어. 저 사람이.", "surprise"], ["흔들렸는데, 손은 안 흔들렸어.", "blink"]], roywyn: [["숫자로 사는 사람한테는 빠진 숫자가 제일 무섭지.", "sad"], ["근거를 대라는 얼굴이야. 나도 자주 저래.", "blink"]] } } },
        { text: "로이윈의 도면이 있어요. 당신 것과 맞춰 보죠.", if: { with: "roywyn", not: "hester_ok" }, to: "roywyn" },
        { text: "끌려온 사람들을 놓아줘요.", if: { not: "hester_freed" }, to: "miners" },
        { text: "반지를 내놔요. (무기를 든다)", do: [{ turn: true }] },
        { text: "방해했네요." },
      ],
    },
    boss: { lines: [he("두목이라. 저는 측량사예요. 망토들은 삽 대신 빌린 일손이고, 이드리스라는 분은 그 삽의 손잡이고요."), he("마을을 조용히 시키는 값이 땅을 시끄럽게 파는 값보다 싸거든요. 셈은 맞아요.", "smile"), w("백성을 숫자로 세는 자의 말투군. 전에도 들어 본 적이 있지.", "fight", { with: "westra" })], do: [{ flag: "hester_boss" }, { xp: 50 }], to: "ask" },
    door: {
      lines: [
        he("문이에요. 높이는 사람 키의 한 배 반, 드워프 솜씨고요. 이백 년 동안 아무도 열지 않았고, 저도 아직 못 열었죠."),
        n("목소리가 처음으로 빨라진다."),
        he("하지만 그건 본이에요. 같은 솜씨로 만든 진짜 문이 어딘가에 있고, 크기는 정확히 일곱 배죠. 본을 읽으면 진짜도 읽을 수 있어요. 여는 법까지요."),
        r("일곱 배! 그래서 울림이 일곱 번이었구나! …아, 미안. 적이지, 우리.", "surprise", { with: "roywyn" }),
        he("피로 여는 문이라고들 하더군요. 저는 믿지 않아요. 문은 치수로 여는 거예요."),
      ],
      do: [{ flag: "door_model" }, { flag: "mine_door" }, { xp: 75 }],
      to: "ask",
    },
    apple: {
      lines: [
        n("헤스터가 소리 나지 않게 자를 책상에 내려놓는다."),
        he("어제였어요. 말에서 안 내리시는 분이 어제는 내리셨죠. 저기 앉아서 사과를 깎으셨고."),
        he("도면을 보시더니 '수고했다'고 하셨어요. 삼 년 만에 처음으로.", "blink"),
        n("말을 마치고는 멈칫한다. 방금 자기가 한 말을 그제야 들은 듯이."),
      ],
      do: [{ flag: "hester_doubt" }, { flag: "apple_man" }, { flag: "apple_here" }, { xp: 50 }],
      to: "ask",
    },
    cold: { lines: [he("저는 망토가 아니에요. 품삯이 아니라 연구비를 받죠. 다른 항목이에요."), n("그러면서도 장부의 그 문장을 도면 귀퉁이에 옮겨 적는다. 옮겨 적고, 자를 대 본다.", { flag: "payroll" }), n("그러면서도 방금 들은 말을 도면 귀퉁이에 적는다. 적고, 자를 대 본다.", { not: "payroll" })], do: [{ flag: "hester_doubt" }], to: "ask" },
    turned: {
      lines: [
        n("헤스터는 오래 말이 없다. 종이에 숫자를 몇 개 적고, 더하고, 지운다."),
        he("'치를 사람도, 받을 사람도 없을 것이므로.' …치를 사람. 품삯을 치르는 건 저였어요. 그러니 이 문장에서 저는 두 번째가 아니라 첫 번째네요.", { flag: "payroll" }), he("남은 자들이라. …저는 남기는 쪽인 줄 알았어요. 세는 쪽이 아니라 세어지는 쪽이었네요.", { not: "payroll" }),
        he("삼 년 동안 모든 것을 쟀는데, 제가 선 자리는 안 쟀군요.", "sad"),
        n("헤스터가 손가락에서 반지를 뺀다. 붉은 돌이 박힌, 봉랍을 찍는 반지다. 자국이 남은 자리를 한 번 문지른다."),
        he("성의 고블린에게 보이면 문을 열어 줄 거예요. 말할 필요도 없어요. 그분 이름은 저도 몰라요. 이름이 필요 없는 분이라는 것만 알죠."),
        he("개브, 짐을 싸요. 도면은 두고. …아니, 한 장만.", "calm", { here: "gav" }),
        n("개브가 처음으로 입을 연다. '예, 선생님.' 목소리가 뜻밖에 곱다.", { here: "gav" }),
      ],
      do: [...GIVEN, { flag: "hester_turned" }, { xp: 300 }],
    },
    roywyn: {
      lines: [
        n("로이윈이 도면통의 마개를 이로 뽑는다. 도면 두 장이 책상 위에 겹쳐진다. 여섯 군데가 맞고, 한 군데가 어긋난다."),
        he("…여기. 이 곡선은 어떻게 구했죠?", "surprise"),
        r("두드려서! 너는?", "laugh"),
        he("쟀죠. 삼 년 동안."),
        r("난 삼 분 걸렸어. 근데 네가 맞아. 내 건 여기가 틀렸거든. 이상하다, 왜 틀렸지? 아! 돌이 젖어서!", "smile"),
        n("잠깐 동안 두 사람은 방에 다른 사람이 있다는 걸 잊는다."),
        he("…문을 직접 보고 오세요. 아랫사람들한테 당신들을 막지 말라고 일러 두죠. 대신 본 걸 저한테도 들려줘요."),
      ],
      do: [{ flag: "hester_ok" }, { flag: "manor_pass" }, { flag: "door_model" }, { flag: "mine_door" }, { xp: 150 }],
      to: "ask",
    },
    miners: {
      lines: [he("끌려왔다는 표현은 정확하지 않아요. 고용했죠. 계약서가 없을 뿐.")],
      opts: [
        { text: "버팀목이 두 개뿐이던데요. 그게 부러지면 도면도 묻혀요.", if: { flag: "sag_hint" }, check: { skill: "위협", dc: 12, ok: "freed", no: "no", react: { cora: [["제일 비싼 걸 짚었네.", "wink"], ["이 할머니, 눈도 안 깜빡여.", "blink"]] } } },
        { text: "다친 사람은 땅을 못 파요. 셈이 안 맞잖아요.", check: { skill: "설득", dc: 14, ok: "freed", no: "no", react: { vistra: [["그래! 숫자로 말하니까 듣네!", "surprise"], ["숫자가 아니라 사람이라고, 이 양반아.", "fight"]] } } },
        { text: "…다른 이야기를 하죠.", to: "ask" },
      ],
    },
    freed: { lines: [n("헤스터가 자를 놓고, 서랍에서 열쇠를 꺼내 책상 끝으로 민다."), he("효율이 떨어진 건 사실이에요. 데려가세요. 호지한테는 제가 허락했다고 하세요.")], do: [{ flag: "hester_freed" }, { flag: "manor_key" }, { xp: 125 }], to: "ask" },
    no: { lines: [he("그건 제 계산에 이미 들어 있어요.")], to: "ask" },
  },
};
export const gav: Scene = {
  start: [{ to: "open" }],
  beats: { open: { lines: [n("하프오크가 이쪽을 본다. 칼자루에 얹은 엄지로 천천히 자루를 두드린다. 하나, 둘, 하나, 둘."), n("왼쪽에서 말을 걸면 돌아보지 않는다. 그쪽 귀가 먹은 모양이다.", { flag: "gav_ear" })] } },
};

// ---- 굴 파는 곳

export const hodge: Scene = {
  start: [{ if: { flag: "manor_pass" }, to: "ok" }, { if: { flag: "hester_freed" }, to: "order" }, { if: { flag: "hodge_met" }, to: "again" }, { if: { flag: "cloak_worn" }, to: "mate" }, { to: "meet" }],
  beats: {
    meet: { lines: [ho("어이. 거기. 손에 삽이 없네.", "blink"), li("망토도 없어.", "smile", { here: "lisk" }), ho("그럼 하나는 줘야지. 둘 중에 뭐가 맞을 거 같아?", "laugh")], do: [{ flag: "hodge_met" }], to: "ask" },
    again: { lines: [ho("아직 삽을 안 골랐나?")], to: "ask" },
    mate: { lines: [ho("늦었어. 넌 저쪽 흙부터."), n("감독은 얼굴도 안 보고 삽을 던진다. 이 밑에서는 누구도 남의 얼굴을 보지 않는다."), li("쟤 발이 깨끗한데.", "blink", { here: "lisk" }), ho("그러니까 늦었다는 거잖아.")], do: [{ flag: "hodge_met" }, { flag: "manor_pass" }, { xp: 75 }] },
    ask: {
      lines: [ho("일손이 모자라. 어제 하나가 다리를 부러뜨렸거든. 자기 다리를.")],
      opts: [
        { text: "품삯 장부의 마지막 장을 들려준다.", if: { flag: "payroll" }, to: "page" },
        { text: "할머니가 도면을 확인하래요.", check: { skill: "기만", dc: 14, adv: { flag: "hester_met" }, ok: "fooled", no: "caught", react: { callista: [["'할머니', 그 한마디가 입장권이었어.", "smile"], ["무대가 나빴어. 관객도.", "sad"]] } } },
        { text: "좋아요. 삽을 줘요.", to: "shovel" },
        { text: "그 사람들을 놓아줘요. (무기를 든다)", do: [{ turn: true }] },
        { text: "물러선다." },
      ],
    },
    page: { lines: [ho("알아.", "calm"), li("…알아?", "surprise", { here: "lisk" }), ho("이런 일이 원래 그래. 끝나기 전에 뜨면 돼. 난 끝나는 날을 알거든."), li("나한테는 말 안 했잖아.", "fight", { here: "lisk" }), n("리스크가 호지에게서 한 걸음 떨어진다. 한 걸음 더.")], opts: [{ text: "리스크. 지금이 그날이에요.", if: { here: "lisk" }, check: { skill: "설득", dc: 12, ok: "split", no: "caught", react: { cora: [["나라면 진작 갔어. 신발도 안 신고.", "blink"], ["아, 저 눈. 돈 떼일 눈이야.", "sad"]] } } }, { text: "당신은 못 보낼 것 같네요. (무기를 든다)", do: [{ turn: true }] }, { text: "물러선다." }] },
    split: { lines: [li("호지. 네 몫은 네가 파.", "fight"), n("리스크는 채찍을 구덩이에 던지고 걸어 나간다. 호지가 욕을 하며 뒤를 돌아본다. 등이 비었다.")], do: [{ flag: "lisk_split" }, ...pack("lisk"), { xp: 125 }], opts: [{ text: "그 틈에 덤빈다.", do: [{ turn: true }] }, { text: "당신도 가요. 혼자서는 아무도 못 지켜요.", check: { skill: "위협", dc: 12, ok: "gone", no: "caught", react: { surina: [["삽을 놓았습니다. 됐습니다.", "calm"], ["물러날 줄 모르는 자입니다. 준비하십시오.", "fight"]], westra: [["전열이 무너지면 장수도 걸어 나가는 법이지.", "calm"], ["목소리 큰 자가 제일 늦게 깨닫지.", "fight"]] } } }] },
    gone: { lines: [n("호지가 머릿수를 센다. 저쪽과 이쪽. 어려운 셈은 아니다."), ho("…삽은 두고 가지. 무거우니까.", "sad")], do: [{ flag: "dig_quit" }, { flag: "manor_pass" }, ...pack("hodge"), { xp: 125 }] },
    fooled: { lines: [ho("또? 아침에도 봤잖아. 하여간 늙은이가."), ho("보고 가. 문에 손대지 마. 지난번에 댄 놈은 사흘을 울었어. 왜 우냐니까 모르겠대.", "blink")], do: [{ flag: "manor_pass" }, { flag: "door_hint" }, { xp: 100 }] },
    caught: { lines: [ho("말이 많네. 말 많은 놈은 숨이 짧아서 못 파.", "fight")], do: [{ turn: true }] },
    shovel: { lines: [n("삽은 무겁고, 자루는 남의 땀에 반들반들하다. 흙을 퍼 나르자 감독들의 눈길이 금세 이쪽을 지나친다. 이 밑에서 삽을 든 사람은 그냥 삽이다."), gu("좋은 수행입니다.", "calm", { with: "gureum" }), k("손톱. 내 손톱.", "sad", { with: "callista" })], do: [{ flag: "manor_pass" }, { flag: "dug_in" }, { xp: 75 }] },
    order: { lines: [n("헤스터가 준 열쇠를 들어 보인다."), ho("…할머니가? 노망이 들었나.", "surprise"), ho("맘대로 해. 난 흙 나르는 값만 받았지, 따지는 값은 안 받았어.")], do: [{ flag: "manor_pass" }, { xp: 50 }] },
    ok: { lines: [ho("파.")] },
  },
};
export const lisk: Scene = {
  start: [{ if: { flag: "manor_pass" }, to: "ok" }, { to: "open" }],
  beats: {
    open: { lines: [li("호지한테 말해. 난 채찍 담당이야.", "smile")] },
    ok: { lines: [li("저 기름통? 바위가 안 깨지면 터뜨리려고. 불 들고 저 앞에서 춤추지 마.", "blink"), li("버팀목 옆에서도.")], do: [{ flag: "sag_hint" }] },
  },
};

// ---- 끌려온 사람들

export const jory: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { not: "cell_hurt" }, to: "caged" }, { if: { flag: "jory_fit" }, to: "ready" }, { if: { flag: "jory_met" }, to: "again" }, { to: "meet" }],
  beats: {
    caged: { lines: [jo("어, 망토가 아니네. 망토 아니죠? 맞다고 해 줘요. 아니, 아니라고."), n("문에는 자물쇠가 걸려 있다. 다리에는 부러진 삽자루가 부목으로 묶여 있다.")] },
    meet: {
      lines: [
        jo("조리예요. 광부고요. 아니, 광부가 되려던 사람이요. 첫 광산이 여기였어요.", "smile"),
        jo("흙수레가 넘어왔어요. 다리는, 음, 원래 이쪽으로 안 꺾이죠?", "hurt"),
        jo("페트라 누나랑 오브 할아범이 아직 안에 있어요.", "sad", { not: ["petra_free", "petra_dead", "obb_free", "obb_dead"] }), jo("셋이 왔으니까 셋이 가야 돼요. 그룬 아저씨가 셋을 셀 거거든요.", "sad"),
      ],
      do: [{ flag: "jory_met" }, { flag: "miners_hint" }],
      to: "ask",
    },
    again: { lines: [jo("아직 여기예요. 농담이에요. 어디 갈 수가 있어야죠.", "smile")], to: "ask" },
    ask: {
      lines: [n("다리는 부었고, 묶은 천은 이틀쯤 됐다. 걸으려면 손을 봐야 한다.")],
      opts: [
        { text: "회복 물약을 준다.", if: { potion: true }, do: [{ potion: -1 }], to: "fit" },
        { text: "비스트라, 부탁해요.", if: { with: "vistra" }, to: "prayer" },
        { text: "다리를 다시 맞춘다.", check: { skill: "의학", dc: 12, ok: "set", no: "ouch", react: { vistra: [["손 좋네! 성소에 취직할래?", "smile"], ["비켜, 비켜. 뼈 우는 소리 났어.", "surprise"]], gureum: [["뼈는 제자리를 기억합니다.", "calm"], ["숨을 먼저 고르게 하시지요.", "blink"]] } } },
        { text: "조금만 참아요. 길을 먼저 틀게요." },
      ],
    },
    prayer: { lines: [v("여신님, 이 친구 다리요. 왼쪽 말고, 아니, 그쪽에서 보면 오른쪽."), n("뼈 붙는 소리는 언제 들어도 듣기 좋은 소리가 아니다. 그래도 조리는 웃는다."), v("거봐. 헷갈리게 말해도 알아들으신다니까.", "wink")], to: "fit" },
    set: { lines: [n("'하나' 하고 센다. 그리고 둘을 세기 전에 당긴다."), jo("둘은요! 둘은!", "shout"), jo("…어. 덜 아파요.", "surprise")], to: "fit" },
    ouch: { lines: [jo("거기 아닌데! 거기 아닌데요!", "hurt"), n("하마터면 더 나빠질 뻔했다. 다른 방법을 찾아야겠다.")], to: "ask" },
    fit: { lines: [n("조리가 벽을 짚고 일어선다. 서 있는 게 신기한지 제 발을 내려다본다."), jo("걸을 수 있어요. 뛰지는 말라고 하세요. 다른 사람들한테도요. 저만 안 뛰면 창피하니까.", "smile")], do: [{ flag: "jory_fit" }, { xp: 75 }], to: "ready" },
    ready: {
      lines: [jo("위로 가는 길, 이제 괜찮아요?")],
      opts: [
        { text: "괜찮아요. 계단으로 올라가서 천막촌으로 가요.", to: "go" },
        { text: "아직이에요. 여기 있어요." },
      ],
    },
    go: { lines: [jo("고마워요. 이름을 못 들었네. 아니, 말하지 마세요. 살아서 만나면 그때 물어볼게요.", "smile"), n("조리는 한 손으로 벽을 짚고, 한 칸씩 올라간다. 세는 소리가 난다. 이번에는 사람의 목소리다.")], do: [{ flag: "jory_free" }, { leave: true }, { xp: 100 }] },
    home: { lines: [jo("이름이요! 이제 물어봐도 되죠?", "laugh"), n("이름을 알려 주자 조리가 지팡이에 새긴다. 철자가 틀렸다."), jo("셋이 다 왔으면 좋았을 텐데.", "sad", { flag: "obb_dead" }), jo("페트라 누나 몫의 국은, 그룬 아저씨가 아직 떠 놔요.", "sad", { flag: "petra_dead" })] },
  },
};
export const petra: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { not: "cell_east" }, to: "caged" }, { to: "open" }],
  beats: {
    caged: { lines: [pe("자물쇠는 왼쪽으로 돌려야 열려. 사흘 동안 그것만 봤어."), pe("소리 나면 호지가 와. 그놈 발소리는 무거워. 리스크는 소리가 안 나고.", "fight")], do: [{ flag: "lock_hint" }] },
    open: {
      lines: [
        pe("페트라. 고맙다는 말은 위에 가서 할게. 여기서 하면 부정 타."),
        pe("조리는? 서쪽 칸에 있어. 다리가 나가서.", "sad", { not: ["jory_free", "jory_dead"] }),
        pe("오브 영감은 아직 아래에서 파고 있어. 그 영감이 버팀목 자리를 다 정했으니까 못 죽일 거야. 다 팔 때까지는.", "fight", { not: ["obb_free", "obb_dead"] }),
      ],
      opts: [
        { text: "먼저 올라가요. 나머지는 우리가 데려갈게요.", to: "go" },
        { text: "조리는 벌써 올라갔어요.", if: { flag: "jory_free" }, to: "go2" },
        { text: "여기서 기다려요. 금방 올게요." },
      ],
    },
    go: { lines: [pe("셋이 왔어."), n("페트라는 그 말만 하고 한참 계단을 본다. 그러다 떨어진 곡괭이 자루를 하나 집는다."), pe("입구에 서 있을게. 늦으면 다시 내려온다.", "fight")], do: [{ flag: "petra_free" }, { leave: true }, { xp: 75 }] },
    go2: { lines: [pe("걸어서? 자기 발로?", "surprise"), pe("…그 녀석, 생색내겠네.", "smile")], do: [{ flag: "petra_free" }, { leave: true }, { xp: 100 }] },
    home: { lines: [pe("위에 왔으니까 말할게. 고마워."), n("연습이라도 한 듯 빠르게 말하고는, 다시 솥을 젓는다.")] },
  },
};
export const obb: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { flag: "obb_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ob("쉿. 삽질하는 척해. 나도 사흘째 척하는 중이다.", "blink"),
        n("늙은 드워프의 삽에는 흙이 반만 담겨 있다. 그나마도 도로 구덩이에 붓는다."),
        ob("오브다. 저 문을 파내면 안 된다. 우리 증조할아버지가 닫은 문이야. 닫을 때 이유가 있으셨겠지.", "sad"),
        v("증조할아버지가? 그럼 영감님, 망치 문장이 어느 쪽이야?", "surprise", { with: "vistra" }),
        ob("물결 위에 망치 하나. …네 할머니도 그쪽이냐?", "surprise", { with: "vistra" }),
      ],
      do: [{ flag: "obb_met" }, { flag: "miners_hint" }],
      to: "ask",
    },
    again: { lines: [ob("삽은 들고 있냐? 좋아.")], to: "ask" },
    ask: {
      lines: [ob("짧게 해라. 저놈들이 본다.", "blink", { here: "hodge" }), ob("저놈들이 없으니 허리를 펴고 말해도 되겠군.", "smile", { none: "hodge" })],
      opts: [
        { text: "버팀목은 튼튼해요?", once: true, to: "props" },
        { text: "저 문은 뭐예요?", once: true, to: "door" },
        { text: "이제 가도 돼요. 감독은 없어요.", if: { none: "hodge" }, to: "go" },
        { text: "호지에게 말해 뒀어요. 올라가요.", if: { flag: "hester_freed", here: "hodge" }, to: "go" },
        { text: "눈을 돌려 줄게요. 그 틈에 계단으로 가요.", if: { here: "hodge", not: "hester_freed" }, check: { skill: "기만", dc: 13, adv: { flag: "dug_in" }, ok: "slip", no: "seen", react: { cora: [["나한테 배웠네. 언제 배웠지?", "wink"], ["돌멩이를 반대쪽에 던졌어야지!", "shout"]] } } },
        { text: "조금만 더 척해요." },
      ],
    },
    props: { lines: [ob("문 앞에 둘. 내가 세웠다. 일부러 둘만 세웠지. 둘 다 빼면 천장이 통째로 내려앉는다. 도끼질 몇 번이면 돼."), ob("혹시 묻어야 할 날이 올까 봐. 드워프는 문을 만들 때 묻을 방법도 같이 만든다.", "calm"), r("그거 진짜 멋진 생각이다. 적어도 돼?", "smile", { with: "roywyn" })], do: [{ flag: "sag_hint" }, { xp: 50 }], to: "ask" },
    door: { lines: [ob("손바닥 자국이 있을 거다. 대 봐도 된다. 안 문다. 다만 뭐라고 대답할지는 나도 모른다. 사람마다 다르다더라."), ob("나? 난 안 대 봤다. 증조할아버지가 뭐라고 하실지 무서워서.", "sad")], do: [{ flag: "door_hint" }], to: "ask" },
    slip: { lines: [n("발을 헛디딘 척 흙더미를 무너뜨린다. 욕설이 그쪽으로 몰려간다. 삽 하나가 조용히 벽에 기대 서 있고, 늙은 드워프의 등은 벌써 계단 위에 있다.")], do: [{ flag: "obb_free" }, { leave: true }, { xp: 125 }] },
    seen: { lines: [n("삽이 돌에 부딪힌다. 맑고 큰 소리다."), ob("…내 무릎이 그랬다. 미안하다.", "sad")], do: [{ rouse: "dig" }] },
    go: { lines: [ob("그럼 이 삽은 여기 두고 가마. 내 것이 아니니까."), n("오브는 문 쪽을 한 번 돌아본다. 고개를 숙이는 것 같기도 하고, 허리를 두드리는 것 같기도 하다.")], do: [{ flag: "obb_free" }, { leave: true }, { xp: 100 }] },
    home: { lines: [ob("왔냐. 앉아라. 솥에 뭐가 있다. 뭔지는 묻지 말고.", "smile"), ob("문은 묻었다며. 잘했다. 증조할아버지도 그러셨을 거다.", "calm", { flag: "door_buried" }), ob("문은 두고 왔다며. 그래, 묻는 건 언제든 할 수 있지. 여는 건 한 번이고.", "calm", { flag: "door_left" })] },
  },
};

// ---- 마구간

export const osk: Scene = {
  start: [{ if: { flag: "horses_home" }, to: "bye" }, { if: { flag: "osk_ok" }, to: "ok" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        os("때리지 마세요! 아니면 저만 때리세요! 말은 안 돼요!", "surprise"),
        n("노움은 솔을 방패처럼 들고 있다. 이 밑에서 깨끗한 것은 그 뒤에 선 말 세 마리뿐이다."),
      ],
      opts: [
        { text: "말을 데리러 왔어요. 상단의 말이죠?", to: "whose" },
        { text: "지나가는 길이에요. 말이 예쁘네요.", check: { skill: "조련", dc: 10, ok: "friend", no: "shy", react: { naivara: [["말이 먼저 고개를 숙였다.", "smile"], ["뒤에서 다가가지 마라.", "calm"]] } } },
        { text: "소리 내면 때려요.", check: { skill: "위협", dc: 8, ok: "quiet", no: "shy", react: { vistra: [["…지금 좀 무서웠어. 나도.", "surprise"], ["너는 무서운 얼굴이 진짜 안 돼. 연습하자.", "laugh"]], callista: [["살살 해, 자기. 저 애 손 떨려.", "sad"], ["관객이 안 속았네. 잘됐지 뭐.", "smile"]] } } },
        { text: "못 본 걸로 해요." },
      ],
    },
    whose: { lines: [os("…맞아요. 안장에 이름이 있었어요. 후추, 가시, 꿀. 뗄 수가 없어서 제가 숨겨 놨어요.", "sad"), os("낮에는 흙을 나르고, 밤에는 울어요. 저도요."), os("데려가 주실 거예요?", "surprise")], opts: [{ text: "네. 마렌이 기다려요.", if: { flag: "maren_free" }, to: "maren" }, { text: "네. 위로 데려갈게요.", to: "friend" }] },
    maren: { lines: [os("마렌? 안장 안쪽에 적힌 이름이에요! '꿀은 왼쪽 귀 뒤.' 정말이에요. 거기 긁어 주면 자요!", "laugh")], to: "friend" },
    friend: { lines: [os("고삐는 매듭이 아니라 고리예요. 위로 당기면 셋이 한꺼번에 풀려요. 그러면 뛰쳐나가요. 아주, 아주 크게요."), os("조용히 데려가려면 마차굴이 비어 있어야 하고요. 통나무 치우는 건 바깥에서도 돼요.")], do: [{ flag: "osk_ok" }, { flag: "horse_hint" }, { xp: 75 }] },
    quiet: { lines: [n("오스크는 두 손으로 입을 막고, 고개를 끄덕이고, 눈으로 말들에게 사과한다.")], do: [{ flag: "osk_ok" }, { flag: "horse_hint" }] },
    shy: { lines: [os("그, 그럼 저는 솔질을 할게요. 아무것도 안 들려요. 원래 안 들려요.")] },
    bye: { lines: [os("다 나갔네요. 후추도, 가시도, 꿀도.", "smile"), os("…그럼 저도요. 약속했으니까.", "shy"), n("오스크는 솔을 벽에 걸려다가, 품에 넣고 간다.")], do: [{ leave: true }] },
    ok: { lines: [os("후추는 큰 소리를 싫어하고, 가시는 후추를 따라가고, 꿀은 꿀이에요.", "smile")], opts: [{ text: "당신도 나가요. 이제 지킬 사람이 없어요.", to: "leave" }, { text: "고마워요." }] },
    leave: { lines: [os("말들보다 먼저요? 그건 안 돼요."), os("…말들이 나가면, 그다음에 나갈게요. 약속해요.", "smile")] },
  },
};

/** 말들. 셋 가운데 누구에게 말을 걸어도 같은 고리를 본다. */
const horse = (look: string, ear: string): Scene => ({
  title: "상단의 말",
  start: [{ if: { at: "phandalin" }, to: "home" }, { to: "open" }],
  beats: {
    open: {
      lines: [n(look), a("발굽을 갈아 준 사람이 있다. 다행이다.", "calm", { with: "naivara" }), s("…세 번째 마차의 말입니다. 살아 있었군요.", "surprise", { with: "surina" })],
      opts: [
        { text: "귀 뒤를 긁어 준다.", once: true, to: "ear" },
        { text: "고리를 당겨 한꺼번에 풀어 준다. 앞은 비켜서자.", to: "loose" },
        { text: "고삐를 모아 쥐고 마차굴로 조용히 데려간다.", if: { flag: ["osk_ok", "logs_open"] }, to: "walk" },
        { text: "고삐를 모아 쥐고 데려간다. 이제 막을 사람이 없다.", if: { flag: "manor_free" }, to: "walk" },
        { text: "아직은 묶어 둔다." },
      ],
    },
    ear: { lines: [n(ear)], to: "open" },
    loose: { lines: [n("쇠고리가 튀어 오른다. 잠깐, 아무 일도 일어나지 않는다. 며칠을 묶여 있던 다리가 제 힘을 기억해 내는 데 걸리는 시간이다."), n("그러고는 땅이 울린다.")], do: [{ flag: "horses_out" }, { flag: "horses_home" }, { flag: "pepper_free" }, { flag: "bramble_free" }, { flag: "honey_free" }, { xp: 125 }] },
    walk: { lines: [n("말들은 서로의 꼬리 냄새를 맡으며 한 줄로 걷는다. 굴 끝의 빛이 가까워질수록 걸음이 빨라진다. 빛 속에 나서자, 셋은 멈춰 서서 오래 숨을 쉰다."), n("그러고는 누가 이끌지 않아도 마을 쪽으로 간다. 마구간 냄새를 기억하는 모양이다.")], do: [{ flag: "horses_home" }, { flag: "pepper_free" }, { flag: "bramble_free" }, { flag: "honey_free" }, { off: "pepper" }, { off: "bramble" }, { off: "honey" }, { xp: 150 }] },
    home: { lines: [n("말이 이쪽을 알아보고 콧김을 뿜는다. 갈기에 누군가 리본을 매어 놓았다."), n("마렌이 멀리서 외친다. '왼쪽 귀 뒤!'", { here: "maren" })] },
  },
});
export const pepper = horse("검은 갈기의 밤색 말이 내민 손의 냄새를 맡는다. 고삐는 벽의 쇠고리 하나에 묶여 있다. 셋 다 같은 고리다.", "후추는 가만히 서 있다. 싫지 않다는 뜻인지, 무서워서인지, 귀만 보아서는 알 수 없다.");
export const bramble = horse("이마의 흰 줄이 비뚤어진 말이다. 갈기에 늘 뭐가 붙어 있어서 이름이 가시인 듯하다. 고삐는 벽의 쇠고리에 묶여 있다.", "가시는 옆의 말을 먼저 본다. 저쪽이 괜찮다고 하면 자기도 괜찮은 모양이다.");
export const honey = horse("셋 가운데 가장 작은 말이 벌써 이쪽 주머니에 코를 넣고 있다. 고삐는 벽의 쇠고리에 묶여 있다.", "왼쪽 귀 뒤를 긁자 꿀은 그 자리에서 눈을 감는다. 서서, 조금 기울어진 채로.");
