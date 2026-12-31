// 판달린에서 만나는 동료 후보 둘. 여관에 방값이 밀린 로이윈과, 묘지를 지키는 웨스트라.
//
// 로이윈은 묻는 말로 대답하고, 셈과 치수를 섞는다. 겁이 없는 게 아니라 겁낼 차례를 잊는다.
// 웨스트라는 짧은 하게체로 말한다. "왕"이라는 말만은 꼭 한 박자 쉬고 한다.

import { n, voice } from "./say";
import type { Scene } from "./types";
import { PART, partings } from "./wilds-pals";

const r = voice("roywyn"), w = voice("westra"), h = voice("hilde");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum");

export const roywyn: Scene = {
  start: [{ if: { flag: "roywyn_in" }, to: "camp" }, { if: { flag: "roywyn_camp" }, to: "waits" }, { if: { flag: "roywyn_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("방바닥이 보이지 않는다. 도면과 식은 찻잔과 사과 심이 방을 나눠 차지했다. 그 한가운데에 분홍 머리의 노움이 바닥에 귀를 대고 엎드려 있다."),
        r("쉿. …셋, 넷, 다섯. 봐, 또 울려."),
        r("이 여관 밑의 돌은 두드리면 울어. 알았어? 산 쪽에서 이어진 광맥이야. 이백 년 전에 누가 여기까지 길을 냈다는 소리거든. 근데 넌 누구야? 의자는 저쪽. 아, 의자가 없지.", "surprise"),
      ],
      do: [{ flag: "roywyn_met" }],
      to: "ask",
    },
    again: { lines: [r("왔어? 거기 밟지 마. 거기도. 음, 그냥 서 있어.", "smile")], to: "ask" },
    ask: {
      lines: [r("그래서, 뭐가 궁금한데? 난 다 궁금한데.")],
      opts: [
        { text: "뭘 연구하는 거예요?", once: true, to: "forge" },
        { text: "방값이 밀렸다면서요.", if: { not: "roywyn_paid" }, once: true, to: "rent" },
        { text: "후원자가 누구예요?", if: { flag: "roywyn_forge" }, once: true, to: "patron" },
        { text: "그 봉랍, 전에 본 적이 있어요.", if: { flag: ["roywyn_seal", "noble_hint", "surina_truth"], not: "roywyn_truth" }, to: "seal" },
        { text: "잡화점에 온다던 '채굴 장비', 받을 사람이 '여관의 노움 학자'던데요.", if: { flag: ["barsen_receipt", "surina_truth"], not: "roywyn_truth" }, to: "seal" },
        { text: "같이 갈래요? 광산은 우리도 찾는 중이에요.", if: { flag: "roywyn_forge", room: true }, to: "join" },
        { text: "야영지에 와 있어요. 방값은 안 받아요.", if: { flag: "roywyn_forge" }, to: "tocamp" },
        { text: "다음에 올게요." },
      ],
    },
    forge: {
      lines: [
        n("노움이 벌떡 일어난다. 일어나도 키는 그리 달라지지 않는다."),
        r("마법 대장간! 파도 메아리 동굴! 드워프랑 노움이랑 사람 마법사가 같이 쓰던 화로가 산속 어딘가에 있어. 쇠에 주문을 '두드려' 넣었다고. 붓으로 쓰는 게 아니라!", "laugh"),
        r("그런데 오크가 쳐들어왔고, 문이 닫혔고, 문을 닫은 사람이 안 돌아왔어. 이백 년 동안. 문이 왜 안 열리는지 알아?"),
        r("몰라. 나도. 그래서 신나.", "wink"),
        v("드워프 솜씨로 만든 문이면 못 여는 게 정상이지. 우리 할머니도 자기 찬장을 못 열었어.", "smile", { with: "vistra" }),
        r("참, 피를 알아보는 문이라고 들어 봤어? …들어 본 얼굴이네! 그거 내 가설이야! 열쇠가 물건이 아니라 '사람'이라는 거!", "surprise", { flag: "mine_door" }),
      ],
      do: [{ flag: "roywyn_forge" }, { xp: 50 }],
      to: "ask",
    },
    rent: {
      lines: [
        r("스물네 닢. 정확히는 스물네 닢하고 찻잔 둘. 후원자가 돈을 보내 주기로 했는데 한 달째 안 와."),
        r("상단에 짐도 하나 부쳤다고 했거든. '채굴 장비'. 난 그런 거 시킨 적 없는데. 이상하지?", "blink"),
        s("…그 짐은, 저희가 나르고 있었습니다.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "roywyn_rent" }],
      opts: [
        { text: "스물네 닢, 제가 낼게요.", if: { gold: 24 }, do: [{ gold: -24 }, { flag: "roywyn_paid" }, { xp: 50 }], to: "paid" },
        { text: "힐데에게 말해 볼게요.", to: "ask" },
        { text: "그 후원자, 믿을 만해요?", to: "patron" },
      ],
    },
    paid: { lines: [r("어? 왜?", "surprise"), n("로이윈은 진심으로 까닭을 궁금해한다. 그러다 수첩을 꺼내 적는다. '이유 없이 돈을 냄. 재현 필요.'"), r("고마워. 빚 말고 투자로 적어 둘게. 나한테 걸면 남는 게 많거든.", "smile")], to: "ask" },
    patron: {
      lines: [
        r("몰라. 편지로만 봤어. 글씨가 예뻐. 종이는 비싸고, 문장은 짧고, 이름은 안 적어. 대신 이런 걸 찍더라."),
        n("편지 끝의 봉랍은 붉다. 도장이 아니라 반지를 눌러 찍은 자국이다."),
        k("그 붉은색, 네버윈터에서도 웬만한 집안은 못 써. 물감 값이 집세보다 비싸거든.", "blink", { with: "callista" }),
      ],
      do: [{ flag: "roywyn_seal" }],
      to: "ask",
    },
    seal: {
      lines: [
        n("아는 것을 모두 털어놓는다. 고블린을 산 금화와 봉랍을 찍은 반지, 그리고 상자 속에 든 것이 장비가 아니었다는 것까지."),
        n("로이윈은 처음으로 아무것도 묻지 않는다. 손가락만 혼자 셈을 한다."),
        r("…내가 문은 피로 여는 것 같다고 썼어. 두 달 전 편지에. 그냥 가설이었는데.", "sad"),
        r("그러니까 그 사람이 '피'를 구한 거네. 내 편지를 읽고. 사람을. 상자에 넣어서. 나한테.", "sad"),
        ro("응. 나야. 그 채굴 장비.", "calm", { with: "rowan" }),
        r("…미안해. 미안하다는 말이 이렇게 짧은 줄 몰랐어. 더 긴 말 없나?", "sad", { with: "rowan" }),
        ro("없어. 괜찮아, 짧은 게 좋아. 대신 그 문, 네가 끝까지 봐 줘. 나 혼자 서 있기 싫거든.", "smile", { with: "rowan" }),
      ],
      do: [{ flag: "roywyn_truth" }, { flag: "mine_door" }, { flag: "noble_hint" }, { xp: 150 }],
      opts: [
        { text: "당신 잘못이 아니에요. 편지를 쓴 거랑 사람을 잡아간 건 달라요.", to: "comfort" },
        { text: "그럼 같이 바로잡아요.", if: { room: true }, to: "join" },
        { text: "야영지로 와요. 여기 있으면 그 사람이 또 편지를 보낼 거예요.", to: "tocamp" },
        { text: "…다음부터는 누가 읽을지도 생각하고 써요.", to: "scold" },
      ],
    },
    comfort: { lines: [r("그 말은 틀렸어. 근데 친절하네.", "blink"), r("틀린데 친절한 말은 어떻게 분류하지? …따로 칸을 만들게.", "smile")], to: "ask" },
    scold: { lines: [n("로이윈은 고개를 끄덕이고, 그 말을 그대로 받아 적는다. 밑줄까지 긋는다."), r("응. 첫 장에 붙여 둘게.", "sad")], do: [{ flag: "roywyn_careful" }], to: "ask" },
    join: {
      lines: [
        r("갈래! 삼 분만! 아니 십 분! 이것만 싸고, 저것도 싸고…", "laugh"),
        h("방값은 문간에 두고 가라! 찻잔도!", "shout", { not: "roywyn_paid", here: "hilde" }),
        n("로이윈이 챙긴 것은 도면통 하나와 지팡이, 찻잔 둘. 찻잔 하나를 내려놓고, 잠시 망설이다가 나머지 하나도 내려놓는다."),
        c("하나는 챙겨도 됐는데. 아깝네.", "wink", { with: "cora" }),
        n("로이윈이 일행이 되었다."),
      ],
      do: [{ flag: "roywyn_in" }, { join: true }, { xp: 100 }],
    },
    tocamp: { lines: [r("땅에 바로 귀를 댈 수 있겠네? 마룻바닥은 잡음이 많았거든!", "laugh"), n("로이윈은 창문으로 나간다. 문 앞은 도면이 막고 있다.")], do: [{ flag: "roywyn_camp" }, { leave: true }] },
    // ---- 일행이 된 뒤
    camp: {
      lines: [r("응? 듣고 있어. 다른 거 하면서 듣는 거야.", "blink")],
      opts: [
        { text: "겁나지 않아요?", once: true, to: "fear" },
        { text: "안경은 왜 이마에만 쓰고 다녀요?", once: true, to: "goggles" },
        { text: "편지를 보낸 사람을 찾으면 어떻게 할 거예요?", if: { flag: "roywyn_truth" }, once: true, to: "answer" },
        { text: "로완의 불을 보면 어떤 생각이 들어요?", if: { with: "rowan" }, once: true, to: "ofRowan" },
        ...PART,
      ],
    },
    fear: { lines: [r("나지. 근데 보통 끝나고 나서 나. 순서를 자꾸 놓쳐."), r("지난번엔 거미굴에서 나온 지 이틀 뒤에 울었어. 빵 먹다가.", "smile")], to: "camp" },
    goggles: { lines: [n("로이윈이 이마를 더듬는다. 놋쇠 테가 손에 닿자 눈이 커진다."), r("여기 있었어? 어제부터 찾았는데!", "surprise")], to: "camp" },
    answer: { lines: [r("물어볼 거야. 왜 그랬냐고. 대답이 시시하면 화낼 거고."), r("…대답이 훌륭하면, 더 화낼 거야.", "fight")], do: [{ flag: "roywyn_vow" }], to: "camp" },
    ofRowan: { lines: [r("예뻐. 온도가 일정하지 않은데 색은 일정하거든. 말이 안 돼. 그래서 예뻐.", "smile"), ro("…그렇게 말하는 사람은 처음이야. 보통은 물통을 찾아.", "shy")], to: "camp" },
    ...partings("roywyn", "로이윈이", {
      ask: [r("여기서? 그럼 이 근처 돌 다 두드려 봐도 되지?", "blink")],
      stay: [r("휴. 이미 짐 풀 데가 없었어.", "smile")],
      waits: [r("이 바위 백 번 두드려 봤는데, 백 번 다 바위야. 의미 있는 결과지.", "smile")],
      back: [r("좋아, 가자! 신발… 신발 한 짝만 찾고!", "laugh")],
    }),
  },
};

export const westra: Scene = {
  start: [{ if: { flag: "westra_in" }, to: "camp" }, { if: { flag: "westra_camp" }, to: "waits" }, { if: { flag: "westra_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("묘지 안쪽의 비석들은 잡초 하나 없이 깨끗하다. 그 앞에 검은 갑옷의 기사가 한쪽 무릎을 꿇고 있다. 기도가 아니다. 솔로 이끼를 털고 있다."),
        w("발밑을 보게. 거기 열셋째가 누워 있다."),
        n("일어선 기사는 짐작보다 머리 하나가 더 크다. 가슴에 수놓인 왕관은 금실이 반쯤 풀렸다."),
        w("웨스트라. 네버윈터 근위대. …지금은 나 하나다."),
      ],
      do: [{ flag: "westra_met" }],
      to: "ask",
    },
    again: { lines: [w("왔나. 이끼는 다 털었다.")], to: "ask" },
    ask: {
      lines: [w("용건을 말하게. 죽은 자들은 급하지 않으니, 천천히 해도 된다.")],
      opts: [
        { text: "근위대는 백 년도 전에 사라지지 않았나요?", once: true, to: "guard" },
        { text: "호수 섬의 근위병이 근무를 마쳤어요. 이백 년 만에요.", if: { flag: "tomb_rest", not: "westra_trust" }, to: "name" },
        { text: "호수 섬에서 무덤을 하나 봤어요.", if: { flag: "tomb_robbed", not: "westra_trust" }, once: true, to: "robbed" },
        { text: "맹세를 지킨다면, 지킬 왕도 찾고 있나요?", if: { flag: "westra_guard" }, once: true, to: "heir" },
        { text: "로완을 소개할게요.", if: { with: "rowan", flag: "westra_heir", not: "westra_rowan" }, to: "rowan" },
        { text: "광장의 종이 울리면, 와 주겠어요?", if: { flag: "bell_hint", not: ["town_free", "westra_ally"] }, to: "bell" },
        { text: "같이 가요. 그 사람을 찾고 있어요, 우리도.", if: { flag: "westra_heir", not: "westra_rowan", room: true }, to: "join" },
        { text: "같이 가요. 로완 곁을 지켜 주세요.", if: { flag: ["westra_heir", "westra_rowan"], room: true }, to: "join" },
        { text: "야영지에서 기다려 줘요.", if: { flag: "westra_heir" }, to: "tocamp" },
        { text: "방해해서 미안해요." },
      ],
    },
    guard: {
      lines: [
        w("사라졌지. 왕관이 끊기던 날 다들 흩어졌다. 하지만 해산을 명할 사람이 없었으니, 따지고 보면 근위대는 해산된 적이 없다."),
        w("내 할머니의 할머니가 그 말을 붙들었지. 맹세는 사람이 아니라 이름에 붙는다면서. 그러니 나는 이 갑옷을 입고 태어난 셈이다."),
        s("…무슨 말인지 압니다. 저도 끝난 계약을 아직 지키는 중입니다.", "calm", { with: "surina" }),
        w("그럼 자네와는 술이 필요 없겠군.", "smile", { with: "surina" }),
      ],
      do: [{ flag: "westra_guard" }],
      to: "ask",
    },
    name: {
      lines: [
        n("솔이 멎는다."),
        w("…물 위의 초소. 이름은."),
        n("들은 이름을 그대로 전한다. 그 병사가 교대를 기다렸다는 것과, 근무를 마친다고 말하고 나서야 물이 되었다는 것도."),
        n("웨스트라는 이름 없는 비석 앞으로 가 단검을 꺼낸다. 돌에 한 줄을 새기는 데 오래 걸린다. 당신은 말없이 기다린다."),
        w("열아홉 가운데 열여덟을 찾았다. 하나가 모자라서, 이 무덤은 여태 비어 있었다.", "sad"),
        w("자네에게 빚을 졌군. 나는 갚는 법을 하나밖에 모른다.", "smile"),
      ],
      do: [{ flag: "westra_trust" }, { flag: "westra_guard" }, { xp: 200 }],
      to: "ask",
    },
    robbed: {
      lines: [
        n("말을 마치기도 전에 웨스트라의 눈이 짐 쪽으로 간다. 삐져나온 검 자루에. 녹 하나 슬지 않은 검이다."),
        w("…그가 보는 앞에서 가져왔군."),
        w("돌려놓으라고는 하지 않겠다. 물 위로 다시 갈 수 있는 길도 아니니. 다만 그 검을 뽑을 때마다 누구의 것이었는지 말하게. 소리 내어."),
      ],
      do: [{ flag: "westra_cold" }],
      to: "ask",
    },
    heir: {
      lines: [
        w("소문이 돌았다. …왕의 피가 살아 있다고. 열두 해마다 한 번씩 도는 소문이지. 지금까지 열한 번은 거짓이었고, 그때마다 뒤에는 돈 많은 자가 있었다."),
        n("웨스트라가 검 자루에 손을 얹는다. 잡지는 않는다."),
        w("진짜라면 무릎을 꿇는다. 가짜라면 벤다. 그것이 맹세의 앞뒤다."),
        k("본인이 모르는 가짜라면? 그것도 벨 거야?", "calm", { with: "callista" }),
        w("…그 대목은, 맹세에 없다.", "sad", { with: "callista" }),
      ],
      do: [{ flag: "westra_heir" }],
      opts: [
        { text: "그 사람은 누가 명령해도 왕이 될 마음이 없어요.", if: { flag: "rowan_met", not: "westra_swear" }, to: "unwilling" },
        { text: "진짜인지 가짜인지는 어떻게 아는데요?", to: "how" },
        { text: "베기 전에 한 번은 물어봐 주세요. 이름부터.", check: { skill: "설득", dc: 13, adv: { flag: "westra_trust" }, ok: "swear", no: "how", react: { rowan: [["…고마워. 내 이름은 로완이야. 물어보면 그렇게 대답할게.", "shy"], ["괜찮아. 그런 말 하는 얼굴은 많이 봤어.", "sad"]], surina: [["옳은 순서입니다.", "calm"], ["…제가 보고 있겠습니다.", "fight"]] } } },
      ],
    },
    unwilling: { lines: [n("긴 침묵. 까마귀 하나가 비석에서 비석으로 옮겨 앉는다."), w("왕이 되고 싶어 하지 않는 왕이라. …내가 읽은 책에서는, 그쪽이 좋은 왕이었다.", "smile")], do: [{ flag: "westra_swear" }, { xp: 50 }], to: "ask" },
    how: { lines: [w("옛 광산에 문이 하나 있다. 왕의 피에만 열린다고 한다. 거기 세우면 안다."), a("문이 사람을 고르게 두겠다는 건가.", "calm", { with: "naivara" }), w("문은 매수되지 않는다. 사람은 되지만.")], do: [{ flag: "mine_door" }], to: "ask" },
    swear: { lines: [w("이름부터, 라."), n("웨스트라가 검 자루에서 손을 뗀다. 이 사람에게 그게 얼마나 큰일인지는 보면 안다."), w("약속하지. 묻고, 듣고, 그다음에 정한다.")], do: [{ flag: "westra_swear" }, { xp: 75 }], to: "ask" },
    rowan: {
      lines: [
        n("로완이 앞으로 나선다. 두 사람 사이에는 비석 하나가 있다."),
        ro("로완이야. 성은 없어."),
        w("…이름부터 물으려 했는데.", "surprise", { flag: "westra_swear" }),
        n("웨스트라의 무릎이 반쯤 굽었다가 멈춘다. 몸이 먼저 기억한 것을 머리가 붙잡는다."),
        ro("그거 하지 마. 무릎. 다들 그거 하고 나서 나를 상자에 넣었어.", "sad"),
        n("기사는 천천히 몸을 편다. 그러고는 어색하게 손을 내민다. 정말로 처음 해 보는 몸짓이다."),
        w("웨스트라다. …악수는 처음 해 본다. 근무 중에는.", "shy"),
        gu("손에 힘을 조금 빼시지요. 뼈가 울립니다.", "smile", { with: "gureum" }),
      ],
      do: [{ flag: "westra_rowan" }, { flag: "westra_swear" }, { xp: 150 }],
      to: "ask",
    },
    bell: {
      lines: [
        w("종. 이 마을에 아직 종이 있었나."),
        w("근위대는 마을의 싸움에 끼지 않는다. 다만 종이 울리면 비번도 나온다. 그건 어느 부대나 같다.", "smile"),
      ],
      do: [{ flag: "westra_ally" }],
      to: "ask",
    },
    join: {
      lines: [
        w("열아홉이 모두 누웠다. 묘지기는 이제 없어도 된다.", "calm", { flag: "westra_trust" }),
        w("찾는 사람이 같다면, 길도 같겠지.", "calm", { not: ["westra_trust", "westra_rowan"] }), w("지킬 이름을 들었다. 그럼 자리도 정해진 셈이지.", "calm", { flag: "westra_rowan" }),
        n("기사는 솔을 비석 위에 가지런히 올려 둔다. 다음에 올 사람을 위해서다."),
        ro("…나를 벨 수도 있는 사람이랑 같이 걷는 거네. 상자보다는 낫다.", "blink", { with: "rowan" }),
        n("웨스트라가 일행이 되었다."),
      ],
      do: [{ flag: "westra_in" }, { join: true }, { xp: 100 }],
    },
    tocamp: { lines: [w("불침번이 필요하겠군. 알겠다.")], do: [{ flag: "westra_camp" }, { leave: true }] },
    // ---- 일행이 된 뒤
    camp: {
      lines: [w("듣고 있다.")],
      opts: [
        { text: "그 갑옷, 무겁지 않아요?", once: true, to: "armor" },
        { text: "맹세가 틀린 거라면요?", if: { flag: "westra_heir" }, once: true, to: "doubt" },
        { text: "로완을 어떻게 생각해요?", if: { flag: "westra_rowan" }, once: true, to: "ofRowan" },
        { text: "수리나와 새벽마다 뭘 하는 거예요?", if: { with: "surina" }, once: true, to: "ofSurina" },
        ...PART,
      ],
    },
    armor: { lines: [w("다섯 사람이 입던 것이다. 왼쪽 어깨는 두 번째 주인에게 맞추어져 있고, 허리는 네 번째에게 맞는다."), w("나에게 맞는 곳은 무릎뿐이다. 거기만 내가 찌그러뜨렸으니까.", "smile")], to: "camp" },
    doubt: { lines: [n("웨스트라는 한동안 말없이 걷는다. 대답을 잊었나 싶을 때쯤 입을 연다."), w("그럼 틀린 것을 다섯 대가 지킨 것이 된다. …그건 그것대로, 드문 일이겠지.", "sad")], do: [{ flag: "westra_doubt" }], to: "camp" },
    ofRowan: { lines: [w("걸음이 빠르다. 신발 끈을 자주 놓친다. 별을 보면 웃는다."), w("왕을 모시면 적으라고 배운 것은 하나도 적지 못했다. 그 사람 이야기는 석 장을 적었다.", "shy")], to: "camp" },
    ofSurina: { lines: [w("검을 닦는다."), s("검을 닦습니다.", "calm"), n("두 사람은 그것으로 설명이 끝났다고 생각하는 모양이다.")], to: "camp" },
    ...partings("westra", "웨스트라가", {
      ask: [w("초소를 맡으라는 말이군. 알겠다.")],
      stay: [w("그러지. 뒤는 비워 두지 않겠다.")],
      waits: [w("이상 없다. 다람쥐가 둘 다녀갔다. 하나는 수상했다.", "smile")],
      back: [w("교대인가. 가자.")],
    }),
  },
};
