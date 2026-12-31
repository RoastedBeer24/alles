// 와이번 토르 황야의 사람들 (docs/act1/tor.md): 벼랑 끝의 볼라, 양치기 이소와 양들, 구덩이의 뭉, 서기 펠릭, 능선의 와이번.
//
// 볼라는 말수가 적다. 짧은 반말이고, 힘든 일을 아무 일 아닌 듯이 말한다. 미안하다는 말 대신 일을 한다.
// 이소는 느린 노인의 말("~구먼", "~지"). 양에게 하는 말과 사람에게 하는 말이 같다.
// 뭉은 저를 뭉이라고 부르고 셋까지 센다. 약속을 잊지 않는다. 펠릭은 겁이 나면 숫자를 말한다.

import { CALL } from "./mine-callers";
import { n, voice } from "./say";
import type { Effect, Opt, Scene } from "./types";
import { PART, partings } from "./wilds-pals";

const vo = voice("vola"), is = voice("iso"), mu = voice("mung"), fe = voice("felik");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), we = voice("westra"), re = voice("reshana");

/** 성의 무너진 벽을 알게 된다. */
export const WALL: Effect[] = [{ flag: "wall_way" }, { flag: "castle" }, { flag: "edran_ways" }, { flag: "bear_word" }, { xp: 75 }];

// ---- 볼라

/** 처음 만난 뒤에 묻는 것들. */
const ASK: Opt[] = [
  { text: "누구의 무덤이에요?", once: true, to: "graves" },
  { text: "성에서 무슨 일이 있었어요?", if: { flag: "vola_graves" }, once: true, to: "wall" },
  { text: "무리는 왜 떠났어요?", if: { flag: "vola_graves" }, once: true, to: "left" },
  { text: "그 일, 누가 물어 왔어요?", if: { flag: "vola_why", not: "vola_secret" }, check: { skill: "통찰", dc: 13, adv: { flag: "vola_help" }, ok: "secret", no: "shut", react: { callista: [["저 사람, 방금 도끼를 내려놨어. 말로는 안 할 사람이야.", "calm"], ["손이 도끼로 갔어. 오늘은 여기까지.", "blink"]], gureum: [["말씀하시지 않아도 됩니다. 이미 하셨습니다.", "sad"], ["기다리는 편이 빠르겠습니다.", "calm"]] } } },
  { text: "카르가가 무리를 이끌고 성으로 갔어요.", if: { flag: "orcs_march", not: "vola_march" }, to: "march" },
  { text: "이 무덤 밑에 왕이 있다던데요. 묻힌 왕이요.", if: { flag: "howe_truth", not: "vola_king" }, to: "king" },
];

export const vola: Scene = {
  start: [
    { if: { flag: "vola_in" }, to: "camp" }, { if: { flag: "vola_camp" }, to: "waits" },
    { if: { flag: "vola_leads", not: "vola_led" }, to: "led" }, { if: { flag: "vola_leads" }, to: "chief" },
    { if: { flag: ["elders_dead"], not: "vola_wrath" }, to: "wrath" },
    { if: { flag: "camp_burnt", not: "vola_burnt" }, to: "burnt" },
    { if: { flag: "vola_met" }, to: "again" }, { to: "meet" },
  ],
  beats: {
    meet: {
      lines: [
        n("벼랑 끝에 덩치 큰 여자가 서 있다. 어깨에 밧줄을 걸고, 아래에서 무언가를 끌어 올리고 있다. 밧줄이 한 뼘 올라오고, 멈추고, 다시 한 뼘 올라온다."),
        n("여자가 이쪽을 본다. 보고도 말이 없다. 두 손이 다 밧줄에 붙들려 있다."),
        n("발뒤꿈치가 풀을 파며 조금씩 앞으로 밀린다."),
      ],
      do: [{ flag: "vola_met" }],
      opts: [
        { text: "말없이 밧줄의 끝을 잡는다.", to: "pull" },
        { text: "밑에 뭐가 있어요?", to: "talkfirst" },
        { text: "팔짱을 끼고 지켜본다.", to: "watch" },
        { text: "밧줄에 묶인 사람만큼 쉬운 상대는 없다. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
    pull: {
      lines: [
        n("밧줄은 생각보다 뜨겁다. 여자가 숨을 들이쉬면 당기고, 내쉬면 버틴다. 말로 맞춘 것도 아닌데 세 번 만에 호흡이 맞는다."),
        n("벼랑 위로 넓적한 돌 하나가 올라온다. 사람 등판만 하고, 한쪽이 곱게 갈려 있다."),
        vo("…손 좋네."),
        n("그게 인사인 모양이다. 여자는 돌을 안아 빈 구덩이 머리맡에 세운다."),
        s("돌 하나에 이만큼 공을 들이는 군대를 본 적이 없습니다.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "vola_help" }, { flag: "vola_trust" }, { xp: 75 }],
      to: "ask",
    },
    talkfirst: { lines: [vo("돌."), n("한 뼘. 또 한 뼘."), vo("궁금한 건 다 올리고 물어."), n("돌이 다 올라올 때까지 여자는 정말로 한마디도 하지 않는다. 사람 등판만 한 돌이다. 그것을 안아 빈 구덩이 머리맡에 세운다."), vo("이제 물어.")], to: "ask" },
    watch: { lines: [n("여자는 끝까지 혼자 올린다. 마지막 한 뼘에서 무릎이 꺾였다가 펴진다."), vo("재밌었어?"), n("비꼬는 말투가 아니다. 정말 궁금한 얼굴이다.")], to: "ask" },
    again: { lines: [vo("또 왔네. 오늘은 돌 없어.", "calm", { not: "orcs_march" }), vo("…북소리 들었어. 나도 귀 있어.", "sad", { flag: "orcs_march" })], to: "ask" },
    ask: {
      lines: [vo("볼라. 여긴 내 자리고, 저 구덩이는 아직 임자가 안 왔어.", "calm", { not: "vola_graves" }), vo("물어. 짧게.", "calm", { flag: "vola_graves" })],
      opts: [
        ...ASK,
        { text: "성에 가요. 나머지도 데려와야죠.", if: { flag: ["vola_graves", "vola_trust"], room: true }, to: "join" },
        { text: "야영지로 와요. 갈 때 부를게요.", if: { flag: ["vola_graves", "vola_trust"] }, to: "tocamp" },
        { text: "우리와 같이 가요.", if: { flag: "vola_graves", not: "vola_trust" }, check: { skill: "설득", dc: 13, adv: { cls: ["barbarian", "fighter"] }, ok: "trust", no: "nope", react: { vistra: [["삽 하나 더 있어? 나도 팔게!", "smile"], ["안 돼? 왜 안 돼?", "sad"]], westra: [["전우를 두고 온 사람의 얼굴은 안다.", "sad"], ["재촉할 일이 아니다.", "calm"]] } } },
        { text: "가 볼게요." },
      ],
    },
    graves: {
      lines: [
        n("돌무덤이 열하나 있다. 셋은 흙이 덮였고, 여덟은 입을 벌린 채 비어 있다."),
        vo("우리 쪽. 성벽 밑에서 죽었어. 열하나."),
        vo("셋은 지고 왔고, 여덟은 아직 거기 누워 있어."),
        vo("한 번에 하나밖에 못 져. 사흘 걸려. 왕복."),
        rw("그러면 스무나흘이네. …계산해서 미안해.", "sad", { with: "roywyn" }),
        ro("날을 세는 사람이 여기도 있었네.", "sad", { with: "rowan" }),
      ],
      do: [{ flag: "vola_graves" }, { xp: 50 }],
      to: "ask",
    },
    wall: {
      lines: [
        vo("서쪽 벽이 무너져 있어. 카르가가 좋아했지. 문이 열려 있다고."),
        vo("안에 개 대신 부리 달린 곰이 있었어. 크고, 귀가 밝고, 처음 문 걸 안 놔."),
        vo("앞에 선 놈부터 물어. 그러니까 앞에 큰 놈이 서고, 나머지는 옆으로 돌아야 돼. 우리는 다 앞에 섰어.", "sad"),
        n("볼라가 동쪽 길을 턱으로 가리킨다. 길가의 풀이 아직도 군데군데 누워 있다."),
        vo("전쟁길. 버린 도끼 따라가면 돼. 벽까지 그대로 가."),
        re("그 곰, 배가 고팠을 거야. 묶어 두면 더 그래.", "sad", { with: "reshana" }),
      ],
      do: WALL,
      to: "ask",
    },
    left: {
      lines: [
        vo("북 치면서 돌아왔어. 열하나를 두고. 이긴 것처럼."),
        vo("카르가는 졌다는 말을 못 해. 그 말만 못 해. 다른 건 다 잘해."),
        vo("그래서 내가 했어. 졌다고. 모닥불 앞에서."),
        n("볼라가 손바닥의 물집을 무심히 뜯는다."),
        vo("조용하더라."),
      ],
      do: [{ flag: "vola_why" }, { flag: "karga_pride" }, { xp: 50 }],
      to: "ask",
    },
    secret: {
      lines: [
        n("볼라가 도끼를 땅에 내려놓는다. 천천히, 잘 보이게."),
        vo("나."),
        vo("판달린 쪽에서 온 젊은 놈이 있었어. 사과를 깎으면서 말하더라. 황야의 길만 비우면 된다고. 반은 지금, 반은 나중에."),
        vo("겨울이 길었고, 애가 셋 있었어. 내가 카르가한테 물어다 줬어. 하자고 했어.", "sad"),
        vo("무리는 몰라. 카르가도. 다들 카르가가 물어 온 줄 알아. 걔가 자기가 했다고 했거든."),
        c("사과 깎던 놈. 그놈이야. 그놈 사과가 여기까지 굴러왔네.", "fight", { with: "cora" }),
      ],
      do: [{ flag: "vola_secret" }, { flag: "horde_hired" }, { flag: "vola_trust" }, { xp: 100 }],
      opts: [
        { text: "겨울이었잖아요. 누구라도 물어 왔을 거예요.", to: "kind" },
        { text: "카르가한테는 말해야 해요.", to: "tell" },
        { text: "그래서 혼자 파고 있었군요.", to: "alone" },
      ],
    },
    kind: { lines: [vo("응. 근데 물어 온 건 나야."), n("위로를 밀어내는 말투는 아니다. 있었던 일을 제자리에 둘 뿐이다.")], to: "ask" },
    tell: { lines: [vo("알아."), vo("열하나 다 묻고 갈 거야. 빈손으로 가서 그 말을 할 순 없잖아."), vo("…네가 먼저 말하지는 마. 내 거야.", "fight")], do: [{ flag: "vola_asked" }], to: "ask" },
    alone: { lines: [n("볼라가 이쪽을 한참 본다."), vo("너, 귀찮은 사람이네.", "smile")], to: "ask" },
    shut: { lines: [vo("몰라."), n("거짓말이 서툴다. 자기도 아는지, 등을 돌려 삽을 든다.")], to: "ask" },
    march: {
      lines: [
        n("볼라가 삽을 놓친다. 삽자루가 돌에 부딪혀, 그 소리가 벼랑 아래까지 간다."),
        vo("구덩이가 모자라겠네.", "sad"),
        vo("말리러 갈 거야. 말로 안 되면 업고 올 거고. 살아 있는 놈이 더 가벼워."),
      ],
      do: [{ flag: "vola_march" }, { flag: "vola_trust" }],
      to: "ask",
    },
    king: {
      lines: [
        n("빈 관과 돌멩이 이야기를 들려준다. 싸움을 멈추려고 사람들이 없는 왕을 지어냈고, 그 뒤로 백 년 동안 조용했다고."),
        vo("…없는 놈을 묻었더니 산 놈들이 살았네."),
        n("볼라가 빈 구덩이 여덟을 하나씩 본다."),
        vo("할머니가 아는 얘기야. 끝까지는 안 해 주더라. 왜 안 해 줬는지 알겠네."),
        vo("카르가한테도 해 줘. 걔는 왕 얘기 좋아해.", "smile"),
      ],
      do: [{ flag: "vola_king" }, { flag: "vola_trust" }, { xp: 75 }],
      to: "ask",
    },
    trust: { lines: [n("볼라가 손부터 본다. 그다음은 신발. 얼굴은 맨 나중이다."), vo("삽질은 할 줄 알게 생겼네.")], do: [{ flag: "vola_trust" }], to: "ask" },
    nope: { lines: [vo("구덩이가 여덟 남았어. 넌 삽도 없고."), n("맞는 말이다. 구석에 돌이 몇 개 더 있다. 벼랑 밑에서 올려야 할 돌이다."), vo("진짜 할 말이 생기면 와.")], to: "ask" },
    join: {
      lines: [
        n("볼라가 빈 구덩이마다 작은 돌을 하나씩 놓는다. 자리를 맡아 두는 셈이다."),
        vo("여덟. 지고 올 수 있는 만큼 지고 오자. 그거면 돼."),
        vo("싸움은 내가 앞. 물은 많이 마셔. 코는 안 골아."),
        n("볼라가 일행이 되었다."),
        v("코 골 것 같은데.", "wink", { with: "vistra" }),
      ],
      do: [{ flag: "vola_in" }, { join: true }, { xp: 100 }],
    },
    tocamp: { lines: [vo("불 있어? 고기는?"), n("대답을 듣기도 전에 밧줄을 감기 시작한다."), vo("성에 갈 때 불러. 자고 있어도 깨워. 발로 차도 돼.")], do: [{ flag: "vola_camp" }, { leave: true }] },

    // ---- 황야에서 벌어진 일을 두고
    wrath: {
      lines: [
        n("볼라는 앉지도, 삽을 들지도 않는다. 도끼를 쥐고 서 있다."),
        vo("할머니랑 타르쉬 영감. 진에 있던 거 봤어."),
        vo("도끼 든 놈이 죽는 건 알겠어. 그 사람들은 이야기 외우고 양말 꿰매던 사람들이야."),
      ],
      do: [{ flag: "vola_wrath" }],
      opts: [
        { text: "일이 그렇게 되어 버렸어요. 변명은 안 할게요.", check: { skill: "설득", dc: 16, ok: "spare", no: "axe", react: { vistra: [["…고마워. 우리도 잊지 않을게.", "sad"], ["볼라, 미안해. 진짜로 미안해.", "sad"]], surina: [["무기를 내리겠습니다. 저쪽이 먼저 내렸으니까요.", "calm"], ["뒤로 물러서십시오. 저건 말로 멎지 않습니다.", "fight"]] } } },
        { text: "같이 묻게 해 줘요.", if: { flag: "vola_help" }, to: "spare" },
        { text: "(무기를 든다)", do: [{ turn: true }] },
      ],
    },
    axe: { lines: [vo("응. 나도 안 할게.", "fight")], do: [{ turn: true }] },
    spare: { lines: [n("도끼날이 땅에 닿는다. 놓은 것은 아니다."), vo("구덩이 둘 더 파. 네가. 다 파면 가.", "sad"), n("해가 한 뼘 움직일 동안 아무도 말하지 않는다. 다 판 뒤에, 볼라가 물주머니를 던져 준다.")], do: [{ clear: "vola_trust" }, { wear: 0.15 }] },
    burnt: {
      lines: [
        n("바람에 재가 섞여 온다. 볼라는 연기가 나던 쪽을 보고 있다."),
        vo("진까지 갔더라, 불이. 마른 풀은 그래."),
        vo("할머니가 애를 업고 뛰는 거 봤어. 다 나왔어. 세어 봤어.", "calm", { not: "elders_dead" }),
        vo("네가 놨어?"),
      ],
      do: [{ flag: "vola_burnt" }],
      opts: [
        { text: "네. 내가 놨어요.", to: "owned" },
        { text: "모르겠어요. 바람이 그런 거겠죠.", check: { skill: "기만", dc: 15, ok: "wind", no: "liar", react: { cora: [["…방금 너 좀 무서웠어.", "blink"], ["들켰네. 옷에서 탄내 나잖아.", "hurt"]] } } },
      ],
    },
    owned: { lines: [vo("그래."), n("한참 뒤에야 덧붙인다."), vo("다음엔 바람 보고 해. 애가 있으면 하지 말고.")], to: "ask" },
    wind: { lines: [vo("바람."), n("볼라는 그 말을 믿기로 한 것 같다. 믿는 것과 믿기로 하는 것은 다르다.")], to: "ask" },
    liar: { lines: [vo("소매에 그을음 묻었어.")], do: [{ clear: "vola_trust" }], to: "ask" },

    // ---- 무리를 맡은 뒤
    led: {
      lines: [
        n("볼라가 모닥불 앞에 서 있다. 다들 앉기를 기다리는데도 앉지 않는다."),
        vo("말했어. 일 물어 온 거 나라고. 졌다는 말 다음으로 하기 싫은 말이었는데.", "sad", { flag: "vola_secret" }),
        vo("할머니가 그러더라. 알고 있었다고.", "surprise", { flag: "vola_secret" }),
        vo("길은 지킬게. 뺏는 거 말고 지키는 거. 여덟은 돌아가면서 지고 올 거고. 이제 사흘에 넷이야."),
        vo("같이는 못 가. 앉을 사람이 없어지니까."),
      ],
      do: [{ flag: "vola_led" }, { flag: "pact_patrol" }, { flag: "pact_beacon" }, { xp: 150 }],
      to: "chief",
    },
    chief: {
      lines: [vo("왜. 불가에 자리 있어.")],
      opts: [
        { text: "타르쉬에게 맡기고 같이 가요.", if: { here: "tarsh", room: true }, check: { skill: "설득", dc: 14, adv: { flag: "vola_help" }, ok: "deputy", no: "stayput", react: { vistra: [["야호! 삽 챙겨!", "laugh"], ["괜찮아. 놀러 오면 되지.", "smile"]] } } },
        { text: "잘 지내는 것 같네요.", to: "fine" },
        { text: "또 올게요." },
      ],
    },
    fine: { lines: [vo("어제 셋이 싸웠어. 양말 때문에."), vo("좋더라. 양말 때문에 싸우는 거.", "smile")], to: "chief" },
    stayput: { lines: [vo("아직 안 돼. 사흘 만에 내빼면 그게 카르가지.")], to: "chief" },
    deputy: { lines: [n("타르쉬가 못 이기는 척 불가에 앉는다. 앉자마자 무릎에서 소리가 난다."), vo("영감 무릎이 버티는 동안만이야."), vo("가자. 여덟 데리러.")], do: [{ flag: "vola_in" }, { flag: "vola_deputy" }, { join: true }, { xp: 100 }] },

    // ---- 일행이 된 뒤
    camp: {
      lines: [vo("어. 왜.")],
      opts: [
        { text: "손은 괜찮아요?", once: true, to: "hands" },
        { text: "성벽 밑에 거의 다 왔어요.", if: { at: "castle" }, once: true, to: "atwall" },
        { text: "돌아가면 카르가한테 뭐라고 할 거예요?", if: { flag: "vola_secret", not: ["karga_dead", "vola_leads"] }, once: true, to: "words" },
        { text: "카르가 일은…", if: { flag: "karga_dead" }, once: true, to: "mourn" },
        { text: "수리나랑은 잘 지내요?", if: { with: "surina" }, once: true, to: "ofSurina" },
        { text: "로완을 왜 자꾸 봐요?", if: { with: "rowan" }, once: true, to: "ofRowan" },
        ...ASK.slice(1, 4),
        ...PART,
      ],
    },
    hands: { lines: [n("고약 냄새가 먼저 온다. 비스트라가 아침마다 떡이 되도록 발라 준 것이다.", { with: "vistra" }), n("볼라가 손을 편다. 물집 위에 물집이 있다. 밧줄의 결이 그대로 찍혔다."), vo("도끼는 쥐어져. 숟가락은 가끔 놓쳐.")], to: "camp" },
    atwall: {
      lines: [
        n("볼라가 걸음을 멈춘다. 무너진 벽 밑, 풀이 유난히 키가 큰 데가 여덟 군데 있다."),
        vo("저기 우그. 저기 자카, 걔 동생. 발 이쪽으로 하고 있는 게 다르크."),
        n("하나씩 망토를 덮고 돌을 놓는다. 무릎을 여덟 번 꿇고, 여덟 번 일어난다."),
        vo("데리러 왔어. 일 끝나고 갈 때. 조금만 더 누워 있어.", "sad"),
        gu("…저도 외우겠습니다. 이름을 한 번만 더 불러 주십시오.", "sad", { with: "gureum" }),
        s("열하나입니다. 저도, 열하나였습니다.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "vola_eight" }, { xp: 150 }],
      to: "camp",
    },
    words: { lines: [vo("'나야.'"), vo("그거면 되지. 길게 말하면 걔 울어.", "smile")], to: "camp" },
    mourn: { lines: [n("볼라는 대답 대신 풀줄기 하나를 뽑아 매듭을 짓는다. 열두 번째 매듭이다."), vo("시끄러운 놈이었어. 조용하니까 이상해.", "sad")], to: "camp" },
    ofSurina: { lines: [vo("밤에 둘 다 안 자. 누가 먼저 자나 보는 거야."), s("지난밤은 제가 이겼습니다.", "blink"), vo("눈 뜨고 잔 거야. 봤어.", "smile")], do: [{ xp: 25 }], to: "camp" },
    ofRowan: { lines: [vo("불 옆에 물통 놓고 자더라. 자기 때문에 놓는 거지."), ro("…다 들려.", "shy"), vo("들으라고. 물통 무거우면 말해. 내가 떠 올게.")], do: [{ flag: "rowan_trust" }, { xp: 25 }], to: "camp" },
    ...partings("vola", "볼라가", {
      ask: [vo("그래. 장작 팰 거 있지? 남겨 둬.")],
      stay: [vo("응. 어차피 일어나던 중이었어.")],
      waits: [vo("장작 다 팼어. 한 달 치. …두 달 치인가.")],
      back: [vo("가자. 앉아 있으면 생각나서 싫어.")],
    }),
  },
};

// ---- 이소와 양

/** 와이번의 일이 매듭지어졌다. */
const CLEAR_SKY = ["talon_calm", "talon_gone", "talon_dead"];
export const iso: Scene = {
  start: [
    { if: { flag: "talon_calm", not: "iso_thanks" }, to: "calmed" }, { if: { flag: "talon_gone", not: "iso_thanks" }, to: "gone" }, { if: { flag: "talon_dead", not: "iso_thanks" }, to: "gone" },
    { if: { flag: "iso_met" }, to: "again" }, { to: "meet" },
  ],
  beats: {
    meet: {
      lines: [
        n("노인이 돌담에 기대어 하늘을 본다. 날씨를 보는 눈이 아니다. 누군가를 기다리는 눈이다."),
        is("앉으려거든 처마 밑에 앉으시게. 거기 서 있으면 양인 줄 알아."),
        is("이소라고 하네. 저기 넷은 토끼풀, 목화, 조약돌, 단추고.", "calm", { not: "lamb_1" }),
        is("이소라고 하네. 저기 남은 녀석은 단추고. 다른 애들 이름은… 다음에 말함세.", "sad", { flag: "lamb_1" }),
      ],
      do: [{ flag: "iso_met" }, { flag: "talon_word" }],
      to: "ask",
    },
    again: { lines: [is("왔구먼. 처마 밑으로 들어오시게.")], to: "ask" },
    ask: {
      lines: [is("물어보게. 해가 질 때까지는 할 일도 없는 늙은이야.")],
      opts: [
        { text: "해가 지면 무슨 일이 있는데요?", if: { not: CLEAR_SKY }, once: true, to: "night" },
        { text: "다들 판달린으로 내려갔어요. 왜 남았어요?", once: true, to: "stay" },
        { text: "천막촌 사람들이 돌아오고 싶어 해요.", if: { flag: "town_free" }, once: true, to: "town" },
        { text: "와이번이 왜 여기까지 내려오는지 알아요?", if: { flag: "iso_night", not: CLEAR_SKY }, to: "why" },
        { text: "오늘 밤은 우리가 양을 지킬게요.", if: { flag: "iso_night", not: [...CLEAR_SKY, "iso_watch", "lamb_3"] }, to: "watch" },
        { text: "고기를 걸어 두면 양은 안 물어 갈지도 몰라요.", if: { flag: "iso_night", not: [...CLEAR_SKY, "iso_bait"], meat: 2 }, do: [{ meat: -2 }], to: "bait" },
        { text: "늪을 건너는 길이 있어요?", if: { not: "bog_way" }, to: "bog" },
        { text: "오크들과는 어떻게 지내요?", once: true, to: "orcs" },
        { text: "쉬세요." },
        { text: "잠깐 옆에 앉아 있을게요. 말은 안 해도 돼요.", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "sit", up: true },
        { text: "우리 고향에서도 겨울마다 늑대한테 양을 내줬어요.", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "tribute", up: true },
      ],
    },
    night: {
      lines: [
        is("하나를 내놓지. 저기 돌 위에. 그래야 나머지가 편히 자."),
        n("이소가 손가락으로 돌담을 두드린다. 하나, 둘, 셋. 세다가 만다."),
        is("일흔둘이 있었지. 이름을 다 지어 줬어. 그게 잘못이었구먼.", "sad"),
        v("이름은 지어 줘야지. 그래야 부르지.", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "iso_night" }, { xp: 25 }],
      to: "ask",
    },
    stay: { lines: [is("내려가면 뭐가 되겠나. 천막에 앉은 늙은이지."), is("여기 있으면 양치기고. 양이 하나라도 있으면 양치기야.")], to: "ask" },
    town: { lines: [n("노인의 눈이 담 너머의 빈집 터들을 훑는다. 굴뚝만 남은 것이 셋이다."), is("그 집 아이는 휘파람을 못 불었는데. 이제는 불겠지."), is("돌아오라고 하시게. 풀은 내가 지키고 있었다고.", "smile")], do: [{ flag: "iso_word" }, { xp: 50 }], to: "ask" },
    why: {
      lines: [
        is("예전에는 안 그랬네. 산 너머에서 사슴을 잡았지. 점잖은 짐승이었어."),
        is("석 달 전에 오크들이 창을 던졌네. 하나가 날개에 박혔고. 그 뒤로는 멀리 못 가."),
        is("아프면 가까운 데서 먹는 거지. 늙은이도 그래."),
        a("날개뼈 사이라면 제 입으로는 못 뽑는다. 누가 뽑아 줘야 한다.", "calm", { with: "naivara" }),
        re("아픈 애였구나. …나쁜 애가 아니라.", "sad", { with: "reshana" }),
      ],
      do: [{ flag: "spear_word" }, { xp: 50 }],
      to: "ask",
    },
    watch: {
      lines: [
        is("…밤을 샌다고? 양 때문에?", "surprise"),
        n("양들을 집 안으로 들인다. 단추가 화로 옆자리를 차지한다. 문을 닫자 집이 숨소리로 꽉 찬다."),
        n("한밤중에 지붕이 한 번 삐걱거린다. 무거운 것이 내려앉아 한참 기다리다가 떠나는 소리다. 아무도 숨을 쉬지 않는다."),
        is("오늘은 아무도 안 보냈구먼."),
        n("그 말을 하자마자 곯아떨어진다. 석 달 만에 자는 잠이다."),
      ],
      do: [{ flag: "iso_watch" }, { flag: "iso_trust" }, { flag: "bog_way" }, { food: 2, what: "cheese" }, { xp: 125 }],
      to: "ask",
    },
    bait: { lines: [n("돌 위에 고기를 올려 둔다. 피 냄새가 바람을 타고 능선 쪽으로 간다."), is("단추야, 오늘은 네 차례가 아니란다."), is("고맙네. 이 생각을 왜 못 했을꼬. 양치기 집엔 고기가 없으니 그랬나 보구먼.", "smile")], do: [{ flag: "iso_bait" }, { flag: "iso_trust" }, { xp: 75 }], to: "ask" },
    bog: {
      lines: [
        is("부들을 보시게. 부들이 서 있으면 뭍이야. 꽃 핀 데는 예쁘지만 바닥이 없고."),
        is("짐은 벗어서 끌게. 쇠를 입고 들어간 사람은 다 거기 있어."),
        is("불빛이 보이거든 보지 마시고. 그건 사람 불이 아니라네."),
      ],
      do: [{ flag: "bog_way" }, { xp: 25 }],
      to: "ask",
    },
    orcs: { lines: [is("처음 온 날 여자 오크 하나가 문을 두드리더구먼. 덩치가 저 문만 해."), is("'사흘 안에 비워. 나흘째에는 다른 놈이 와.' 그러고는 우물 뚜껑을 고쳐 주고 갔네."), is("나흘째에는 아무도 안 왔어. 그 뒤로도. 누가 말을 해 준 게지.", "smile"), vo("…뚜껑이 삐걱거려서.", "shy", { with: "vola" })], do: [{ flag: "iso_vola" }, { xp: 25 }], to: "ask" },
    calmed: {
      lines: [
        is("어젯밤에 말일세. 돌 위에 단추를 올려놨는데."),
        is("그게 왔어. 앉아서 단추를 보더구먼. 단추도 그걸 보고. 그러고는 산을 넘어갔네. 산을!", "surprise"),
        n("노인이 웃다가 소매로 얼굴을 훔친다. 단추가 그 바지를 씹고 있다."),
        is("자, 이거. 집사람 거였네. 남는 사람 말고 떠나는 사람이 신는 거라더군."),
      ],
      do: [{ flag: "iso_thanks" }, { flag: "bog_way" }, { item: "softboots" }, { xp: 200 }],
      to: "ask",
    },
    gone: {
      lines: [
        is("하늘이 비었구먼."),
        n("이소는 기뻐하지도, 슬퍼하지도 않는다. 오래 싸운 이웃이 이사 간 날의 얼굴이다."),
        is("고맙네. 진심일세. 다만 오늘 밤은 잠이 안 올 것 같구먼. 기다리던 소리가 안 나서."),
      ],
      do: [{ flag: "iso_thanks" }, { flag: "bog_way" }, { food: 3, what: "cheese" }, { gold: 15 }, { xp: 125 }],
      to: "ask",
    },
    sit: { lines: [n("구름 하나가 산등성이를 다 넘어갈 때까지 아무도 말하지 않는다. 양 한 마리가 신발에 턱을 괸다."), is("…요새 젊은이 중에도 이런 사람이 있구먼.", "smile")], do: [{ xp: 40 }], to: "ask" },
    tribute: { lines: [is("그래서, 어떻게 됐나?"), n("늑대가 어떻게 됐는지 말해 준다. 긴 이야기는 아니다."), is("…그 동네엔 젊은 사람이 많았구먼.", "sad")], do: [{ xp: 40 }], to: "ask" },
  },
};

const flock = (lines: string[], more: string): Scene => ({
  start: [{ to: "open" }],
  beats: {
    open: { lines: lines.map((t) => n(t)), opts: [{ text: "머리를 쓰다듬는다.", to: "pet" }, { text: "가던 길을 간다." }] },
    pet: { lines: [n(more)] },
  },
});
export const clover = flock(["토끼풀은 이름대로 토끼풀을 먹고 있다. 다른 풀은 밟고 지나간다."], "귀가 따뜻하다. 토끼풀은 씹는 것을 멈추지 않는다.");
export const cotton = flock(["목화는 넷 가운데 가장 희고, 가장 더러운 웅덩이 옆에 서 있다."], "손이 손목까지 털 속으로 사라진다. 꺼내기가 조금 아깝다.");
export const pebble = flock(["조약돌이 신발을 들이받는다. 아프지는 않다. 인사에 가깝다."], "조약돌이 한 번 더 들이받는다. 이번에는 확실히 인사다.");
export const button = flock(["단추는 당신의 옷에 달린 단추를 보고 있다. 이름의 까닭을 알 것 같다."], "단추 하나가 사라졌다. 단추는 시치미를 떼고 먼 산을 본다.");

// ---- 구덩이의 뭉

export const mung: Scene = {
  start: [{ if: { flag: "mung_shepherd" }, to: "friend" }, { if: { flag: "mung_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("구덩이 한가운데에 오거가 앉아 있다. 발목의 쇠사슬이 말뚝까지 이어져 있고, 말뚝 둘레의 땅은 반질반질하게 닳았다. 사슬이 닿는 데까지만."),
        mu("하나."),
        n("커다란 손가락이 당신을 가리킨다."),
        mu("둘. 셋. …셋.", "blink", { room: false }),
        mu("많다. 싸우러 온 건 하나씩 온다. 너희 뭐냐.", undefined, { room: false }),
        mu("싸우러 온 건 소리부터 지른다. 너는 안 지른다. 뭐냐.", undefined, { room: true }),
      ],
      do: [{ flag: "mung_met" }],
      to: "ask",
    },
    again: { lines: [mu("또 왔다. 뭉 기억한다.")], to: "ask" },
    ask: {
      lines: [mu("뭉 배고프다. 먼저 말해 둔다.")],
      opts: [
        { text: "먹을 것을 던져 준다.", if: { not: "mung_fed", food: 3 }, do: [{ food: -3 }], to: "fed" },
        { text: "왜 묶여 있어요?", once: true, to: "why" },
        { text: "바라는 게 뭐예요?", if: { flag: "mung_fed" }, once: true, to: "want" },
        { text: "사슬을 풀어 줄게요. 아무도 때리지 않는다고 약속하면.", if: { flag: "mung_fed" }, to: "promise" },
        { text: "사슬을 풀어 줄게요. 아무도 때리지 않는다고 약속하면.", if: { not: "mung_fed" }, check: { skill: "설득", dc: 15, ok: "promise", no: "hungry", react: { vistra: [["새끼손가락 걸어! 아, 너무 크다.", "laugh"], ["배고픈 사람이랑은 얘기가 안 되지.", "calm"]] } } },
        { text: "저기 불가에서 고기 굽는 냄새가 나는데요. 다 당신 거예요.", if: { here: "karga", not: ["duel_won", "vola_leads"] }, to: "loose" },
        { text: "하나씩 온다면서요. 내가 그 하나예요. (무기를 든다)", do: [{ turn: true }] },
        { text: "나중에 봐요." },
      ],
    },
    hungry: { lines: [mu("약속은 배부를 때 하는 거다. 배고픈 약속은 배고픔이 먹는다."), n("오거에게 배울 줄은 몰랐던 말이다.")], to: "ask" },
    fed: { lines: [n("빵이 공중에서 사라진다. 씹는 소리도 없었다. 두 번째부터는 씹는다. 세 번째는 아껴 먹는다."), mu("셋. 너 셋 줬다."), n("오거가 손가락 셋을 접어 주먹을 쥔다. 넣어 두는 모양이다."), mu("뭉은 셋까지 안다. 셋보다 많이 준 사람은 아직 없다.")], do: [{ flag: "mung_fed" }, { xp: 50 }], to: "ask" },
    why: { lines: [mu("뭉이 졌다. 양 먹다가 잡혔다. 양 맛있었다."), mu("이제 심심하면 오크 하나 온다. 뭉이 때린다. 다들 웃는다. 뭉은 안 웃긴다.", "sad"), we("사슬에 묶어 놓고 싸움을 붙이는 건 군율이 아니다. 놀이도 못 되지.", "fight", { with: "westra" })], to: "ask" },
    want: { lines: [n("오거가 처음으로 목소리를 낮춘다. 낮춰도 구덩이가 울린다."), mu("양. 하나. 먹는 거 말고."), mu("뭉 거. 이름 붙이고. 따라다니는 거."), n("몹시 부끄러운 모양이다. 귀 끝까지 빨갛다."), re("…안 먹을 자신 있어?", "blink", { with: "reshana" }), mu("뭉 약속은 안 먹는다.", "calm", { with: "reshana" })], do: [{ flag: "mung_want" }, { xp: 25 }], to: "ask" },
    promise: {
      lines: [n("사슬의 고리는 사람 팔뚝만 하다. 자물쇠는 싸구려다. 풀어 줄 사람이 있으리라고는 아무도 생각하지 않은 모양이다."), mu("약속. 안 때린다. 먼저 때리면 때린다. 그건 다른 거다."), mu("그리고 뭉은 너한테 빚이 생겼다. 하나.")],
      opts: [
        { text: "사슬을 푼다.", to: "free" },
        { text: "남쪽 돌집에 양치기가 있어요. 양을 지킬 손이 모자라대요.", if: { flag: ["mung_want", "iso_met"] }, to: "lamb" },
        { text: "역시 그만두자.", to: "ask" },
      ],
    },
    lamb: { lines: [mu("양치기. 양 있는 사람."), n("오거는 그 낱말을 양손으로 받쳐 든 것처럼 말한다."), mu("뭉이 지킨다. 양이랑 양치기랑. 날개 달린 거 오면, 하나, 둘, 셋, 때린다.", "smile"), n("사슬이 떨어지는 소리가 고원에 길게 울린다. 뭉은 남쪽으로 걸어간다. 발소리가 조심스럽다. 풀을 밟지 않으려는 것 같다.")], do: [{ flag: "ogre_free" }, { flag: "mung_shepherd" }, { flag: "iso_bait" }, { leave: true }, { xp: 200 }] },
    free: { lines: [n("자물쇠가 떨어진다. 오거는 발목을 문지르고, 사슬이 닿던 자리 바깥으로 한 발을 내딛는다. 멈춘다. 한 발을 더 내딛는다."), mu("넓다.", "surprise"), mu("뭉 약속 기억한다. 하나 있다. 필요하면 크게 불러라. 셋 셀 때까지 온다.")], do: [{ flag: "ogre_free" }, { flag: "mung_owes" }, { leave: true }, { xp: 150 }] },
    loose: {
      lines: [n("오거의 콧구멍이 벌어진다. 바람은 진 쪽에서 불어온다."), mu("다 뭉 거?")],
      opts: [
        { text: "다요. (사슬을 푼다)", to: "raid" },
        { text: "…아니에요. 농담이에요.", to: "joke" },
      ],
    },
    joke: { lines: [mu("뭉은 농담 싫다. 농담은 배 안 부르다.")], to: "ask" },
    raid: {
      lines: [n("사슬이 땅에 떨어지기도 전에 오거는 달리고 있다. 구덩이의 흙벽이 무너지고, 능선 너머에서 솥이 엎어지는 소리가 난다. 그다음은 비명이다."), n("한참 뒤, 무언가 커다란 것이 솥을 통째로 안고 남쪽으로 멀어진다."), s("저 안에는 싸우지 않는 사람도 있습니다.", "sad", { with: "surina" })],
      do: [{ flag: "ogre_free" }, { flag: "mung_raid" }, { flag: "karga_sore" }, { rout: "camp", n: 3 }, { rout: "guards", n: 1 }, { leave: true }, { xp: 150 }],
    },
    friend: { lines: [mu("하나, 둘, 셋. 양 하나, 양치기 하나, 뭉 하나. 셋이다. 딱 맞는다.", "smile")] },
  },
};

// ---- 골짜기의 서기

export const felik: Scene = {
  start: [{ if: { at: "mine" }, to: "mine" }, { if: { at: "phandalin", flag: "felik_desk" }, to: "desk" }, { if: { at: "phandalin" }, to: "inn" }, { if: { flag: "felik_met" }, to: "again" }, { to: "meet" }],
  beats: {
    ...CALL.felik,
    inn: {
      lines: [
        n("여관의 숙박부 앞에 낯익은 안경이 앉아 있다. 금이 간 알은 그대로다."),
        fe("걸음 수로 삼만 천사백이었어요. 하늘은 이백 번쯤 봤고요. 그림자는 영이었어요.", "smile"),
        fe("힐데 씨가 숙박부를 맡겼어요. 이름을 적어요. 온 사람, 간 사람, 다시 온 사람. 칸이 안 비어요."),
        n("펠릭이 펜을 들고 이쪽을 본다. 숙박부의 새 줄에 당신의 이름을 적는다. 반듯한 글씨다."),
      ],
      do: [{ flag: "felik_desk" }, { xp: 75 }],
    },
    desk: { lines: [fe("다시 온 사람. 하나 더.", "smile"), n("펠릭이 당신의 이름 옆에 작은 점을 찍는다. 점이 늘 때마다 안경을 고쳐 쓴다.")] },
    meet: {
      lines: [
        n("덤불 속에 남자가 웅크리고 있다. 안경알 하나에 금이 갔다. 장부를 가슴에 안고, 입술이 쉬지 않고 움직인다."),
        fe("사백열둘, 사백열셋… 사람이다. 사람이네. 사람이면 좋겠다. 어느 쪽 사람이세요?", "surprise"),
        k("우리는 지나가는 쪽 사람. 그런 쪽도 있어, 자기.", "smile", { with: "callista" }),
      ],
      do: [{ flag: "felik_met" }],
      to: "ask",
    },
    again: { lines: [fe("아직 살아 있어요. 여드레하고 반나절째예요.")], to: "ask" },
    ask: {
      lines: [fe("펠릭이에요. 서기예요. 숫자만 적었어요. 정말로 숫자만요.")],
      opts: [
        { text: "마차에는 무엇이 실려 있었어요?", once: true, to: "cargo" },
        { text: "왜 판달린으로 가지 않았어요?", if: { flag: "felik_cargo", not: "lead_known" }, check: { skill: "통찰", dc: 11, ok: "lead", no: "scared", react: { cora: [["안경 닦네. 거짓말하는 사람은 뭘 닦더라.", "wink"], ["무서워서 그래. 나도 배 밑에서 저랬어.", "sad"]] } } },
        { text: "함을 열어 봤어요. 밑은 전부 납이더군요.", if: { flag: "lead_seen", not: "lead_known" }, to: "lead" },
        { text: "그 장부, 좀 봐도 될까요?", if: { flag: "lead_known", not: "convoy_known" }, to: "book" },
        { text: "길을 알려 줄게요. 해가 있을 때 판달린으로 가요.", if: { flag: "lead_known", not: "felik_sent" }, to: "town" },
        { text: "카르가한테 같이 가서 말해요. 납 이야기를.", if: { flag: "lead_known", here: "karga" }, check: { skill: "설득", dc: 13, adv: { flag: "convoy_known" }, ok: "witness", no: "nowit", react: { surina: [["제가 곁에 서겠습니다. 증인에게는 호위가 붙습니다.", "calm"], ["억지로 세운 증인은 넘어집니다.", "calm"]] } } },
        { text: "숨어 있어요." },
      ],
    },
    cargo: { lines: [fe("금화요. 오크들한테 줄 나머지 반이요. 새 금화 이천 닢. 장부에는요."), fe("그림자가 지나갔어요. 구름인 줄 알았는데. 다시 보니까 마차를 끌던 말이 없었어요. 하늘로요.", "hurt"), n("손가락이 저절로 장부의 모서리를 접었다 편다.")], do: [{ flag: "felik_cargo" }, { flag: "horde_hired" }, { xp: 25 }], to: "ask" },
    scared: { lines: [fe("다, 다리가 아파서요."), n("다리는 멀쩡해 보인다. 두 다리가 다 떨리는 것만 빼면.")], to: "ask" },
    lead: {
      lines: [
        fe("…무게가 안 맞았어요.", "sad"),
        fe("금 이천 닢이면 바퀴 자국이 더 깊어야 해요. 그래서 밤에 열어 봤어요. 윗줄만 금화예요. 백 닢. 밑은 납이에요."),
        fe("처음부터 줄 생각이 없었던 거예요. 그걸 아는 서기가 돌아가면 살 가망이 얼마겠어요? 숫자로 말씀드리면, 영이에요."),
        rw("납 밀도가 금의 육 할이 안 되지. 바퀴 자국으로 알아챘다고? 너 똑똑하다!", "smile", { with: "roywyn" }),
      ],
      do: [{ flag: "lead_known" }, { flag: "horde_hired" }, { xp: 100 }],
      to: "ask",
    },
    book: {
      lines: [
        n("장부의 마지막 쪽이다. 글씨는 반듯하고, 칸은 자로 그었다. 이름이 있어야 할 자리는 모두 비어 있다."),
        n("'오크들이 비운 길로 화물을 내려보낼 것. 성에서 황야로, 황야에서 큰길로. 창문을 막은 마차 한 대.'"),
        fe("날짜는 안 정해졌었어요. '성의 일이 늦어지면'이라고만요. 늦어지고 있죠? 그럼 곧이에요. 하루나 이틀."),
        ro("화물.", "sad", { with: "rowan" }),
        s("사람입니다. 그 칸에 적힌 것은 사람입니다.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "convoy_known" }, { flag: "noble_hint" }, { xp: 100 }],
      to: "ask",
    },
    town: { lines: [fe("해가 있을 때. 서쪽 길로. 하늘을 보면서. 네."), n("펠릭이 장부를 내민다. 손을 놓기까지 시간이 걸린다."), fe("이제 제 숫자가 아니에요. …사람 이름을 적는 일을 하고 싶어요. 여관 숙박부 같은 거요.", "smile")], do: [{ flag: "felik_sent" }, { flag: "ledger_felik" }, { flag: "convoy_known" }, { gold: 20 }, { leave: true }, { xp: 125 }] },
    nowit: { lines: [fe("오크한테요? 돈이 없다고요? 제 입으로요? 아뇨. 영이에요. 그것도 영이에요.", "hurt")], to: "ask" },
    witness: { lines: [n("펠릭은 안경을 벗어 닦고, 다시 쓰고, 금이 간 쪽 눈을 감는다."), fe("걸음 수로 사백이십쯤이죠. 진까지. 세면서 가면 돼요. 세면서 가면…"), n("그러고는 앞장서 가서 카르가의 불가 앞에 선다. 무릎은 떨리는데, 목소리는 장부를 읽을 때 그대로다.")], do: [{ flag: "felik_witness" }, { flag: "lead_shown" }, { walk: [156.4, 80.6] }, { xp: 125 }] },
  },
};

// ---- 능선의 와이번

export const talon: Scene = {
  title: "능선의 주인",
  start: [{ if: { flag: "eggs_gone" }, to: "rage" }, { if: { flag: "talon_calm" }, to: "calm" }, { to: "open" }],
  beats: {
    rage: { lines: [n("노란 눈이 배낭을 본다. 그다음 빈 둥지를 본다.")], do: [{ turn: true }] },
    calm: { lines: [n("와이번이 한쪽 눈을 뜬다. 당신을 알아본다. 날개를 조금 들어 상처가 있던 자리를 보여 주고, 도로 접는다."), n("눈이 감긴다. 가도 좋다는 뜻이다. 있어도 좋다는 뜻일지도 모른다.")] },
    open: {
      lines: [
        n("커다란 것이 둥지를 감고 엎드려 있다. 숨을 쉴 때마다 마른 가지들이 함께 오르내린다. 독침이 달린 꼬리 끝만 깨어 있다."),
        n("왼쪽 날개의 관절에 부러진 창끝이 박혀 있다. 살이 부어 쇠를 반쯤 삼켰다."),
        n("노란 눈 하나가 당신을 보고 있다. 처음부터 보고 있었다."),
      ],
      opts: [
        { text: "무기를 내려놓고 천천히 다가간다.", check: { skill: "조련", dc: 15, adv: { cls: ["druid", "ranger"] }, ok: "near", no: "hiss", react: { reshana: [["잘했어. 이제 숨. 숨만 쉬어.", "calm"], ["뒤로. 뛰지 말고. 뒤로.", "surprise"]], naivara: [["바람을 등지지 않은 게 옳았다.", "calm"], ["눈을 피해라. 지금.", "fight"]] } } },
        { text: "고기를 앞에 던져 준다.", if: { meat: 2 }, do: [{ meat: -2 }], to: "meat" },
        { text: "움직이지 않고, 온 길로 물러난다.", to: "back" },
        { text: "자고 있을 때가 기회다. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
    back: { lines: [n("한 걸음. 또 한 걸음. 눈은 끝까지 따라오지만, 몸은 일어나지 않는다. 배가 부른 날이었던 모양이다.")] },
    meat: { lines: [n("혀가 고기를 감아 간다. 뼈째로 부서지는 소리가 난다. 다 먹고 나서도 눈은 이쪽을 보고 있지만, 꼬리 끝은 땅에 닿았다.")], to: "near" },
    hiss: { lines: [n("목 밑에서 낮은 소리가 끓는다. 돌을 가는 소리 같다. 한 걸음만 더 가면 무슨 일이 생길지 두 쪽 모두 안다.")], opts: [{ text: "물러난다.", to: "back" }, { text: "고기를 앞에 던져 준다.", if: { meat: 2 }, do: [{ meat: -2 }], to: "meat" }, { text: "그래도 창끝에 손을 뻗는다.", to: "grab" }] },
    grab: { lines: [n("날개가 후려친다.")], do: [{ turn: true }] },
    near: {
      lines: [n("손을 뻗으면 닿는 자리다. 비늘에서 열이 올라온다. 창끝에는 오크의 매듭이 감겨 있다.")],
      opts: [
        { text: "상처를 벌려 창끝의 미늘부터 푼다.", check: { skill: "의학", dc: 13, adv: { with: "vistra" }, ok: "drawn", no: "tear", react: { vistra: [["됐어! 됐어, 다 됐어. 착하지, 착하지.", "smile"], ["아파, 아파! 미안, 미안!", "hurt"]] } } },
        { text: "한 번에 힘껏 뽑는다.", check: { skill: "운동", dc: 14, adv: { with: "vola" }, ok: "drawn", no: "tear", react: { vola: [["잘 뽑네. 밧줄보다 쉽지.", "calm"], ["비틀었어야지.", "blink"]] } } },
        { text: "그만둔다. 물러난다.", to: "back" },
      ],
    },
    tear: {
      lines: [n("쇠가 반쯤 나오다 걸린다. 와이번이 비명을 지른다. 이빨이 당신 어깨 바로 옆에서 딱 멎는다. 참아 준 것이다."), n("꼬리의 독침이 바위를 친다. 돌가루가 튄다. 다음에는 참지 못할 것이다.")],
      do: [{ wear: 0.2 }],
      opts: [{ text: "이를 악물고 마저 뽑는다.", to: "drawn" }, { text: "손을 떼고 물러난다.", to: "back" }],
    },
    drawn: {
      lines: [
        n("창끝이 빠진다. 고름과 피가 쏟아지고, 와이번은 길게, 아주 길게 숨을 내쉰다. 석 달 동안 참고 있던 숨이다."),
        n("와이번이 날개를 끝까지 편다. 둥지가 통째로 그늘에 든다. 그리고 산 너머를 본다. 오랫동안 가지 못했던 쪽이다."),
        n("주둥이가 둥지 가장자리에서 무언가를 밀어 당신 앞에 떨어뜨린다. 부러진 손가락뼈에 끼워진 반지다."),
        k("…선물이래. 거절하면 실례야.", "surprise", { with: "callista" }),
      ],
      do: [{ flag: "talon_calm" }, { flag: "spear_out" }, { item: "wardring" }, { xp: 300 }],
    },
  },
};
