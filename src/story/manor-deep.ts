// 트레센다 저택 지하의 깊은 곳에 있는 둘 (docs/act1/manor.md): 계단 밑의 세는 것과, 틈에 숨어 사는 탈리스.
//
// 세는 것은 옛날의 유모다. 모두를 아가라고 부르고, 꾸짖을 때도 나직하다. 열둘 다음을 말하지 못한다.
// 탈리스는 조용한 해요체로 말하고, 땅 위의 말을 글자 그대로 알아듣는다. 빛을 무서워하면서 별 이야기만 한다.

import { n, voice } from "./say";
import type { Effect, Opt, Scene } from "./types";
import { PART, partings } from "./wilds-pals";

const u = voice("counter"), t = voice("tallis");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), r = voice("roywyn"), w = voice("westra");

/** 비밀 하나를 값으로 냈다. 하나를 물을 수 있고, 지나가도 된다. */
const SOLD: Effect[] = [{ flag: "counter_paid" }, { flag: "counter_owes" }];
const BUY: Opt[] = [
  { text: "동쪽 방의 측량사 이야기요.", if: { not: ["hester_doomed", "hester_dead", "hester_turned"] }, to: "tellHester" },
  { text: "맨 아래의 문 이야기요.", if: { not: "door_secret" }, to: "tellDoor" },
  { text: "이 밑에 숨어 있는 사람 이야기요.", if: { not: ["tallis_hint", "tallis_met"] }, to: "tellTallis" },
  { text: "우리를 이리로 오게 한 사람 이야기요.", if: { not: "noble_secret" }, to: "tellNoble" },
  { text: "당신 이야기요.", if: { not: "nurse_known" }, to: "tellSelf" },
  { text: "아무것도 듣지 않을래요.", to: "wise" },
];

export const counter: Scene = {
  start: [{ if: { flag: "counter_owes" }, to: "owe" }, { if: { flag: "counter_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("하나. 둘. 셋."),
        n("계단 끝 어둠 속에 무언가가 등을 구부리고 앉아 있다. 길고 마른 팔로 무릎을 안고, 손톱으로 제 팔에 금을 긋는다. 다섯 번째마다 가로로 하나씩."),
        n("넷. 다섯. …열하나. 열둘."),
        n("그것이 고개를 든다. 얼굴에는 눈이 하나뿐이고, 그 눈이 얼굴의 전부다."),
        u("열둘. 하나가 모자라. 너는 아니지. 너는 너무 커.", "sad"),
        v("…앞치마를 입었어. 저기, 봐. 앞치마야.", "sad", { with: "vistra" }),
        ro("저거, 아이 신발이야. 목에 건 거. 한 짝.", "sad", { with: "rowan" }),
      ],
      do: [{ flag: "counter_met" }],
      to: "ask",
    },
    again: { lines: [u("하나, 둘. …아. 아까 그 큰 아이들이구나.")], to: "ask" },
    ask: {
      lines: [
        u("지나가려면 비밀을 하나 다오. 아이들은 자기 전에 비밀을 하나씩 말한단다. 그러면 하나를 돌려주지. 공평하게.", "calm", { not: "counter_paid" }),
        u("더 줄 비밀이 있니? 하나에 하나. 공평하게.", "calm", { flag: "counter_paid" }),
      ],
      opts: [
        { text: "니아. 열셋째 아이의 이름은 니아예요.", if: { flag: "child_name" }, to: "name" },
        { text: "내 비밀을 하나 말한다.", if: { not: "sold_self" }, to: "self" },
        { text: "다른 사람의 비밀을 판다.", to: "others" },
        { text: "누구를 세고 있어요?", once: true, to: "who" },
        { text: "위에 있는 붉은 망토들은 비밀이 아주 많아요.", if: { not: ["cellar_quit", "counter_fed", "corin_gone", "corin_dead"] }, check: { skill: "기만", dc: 14, ok: "lure", no: "nolure", react: { cora: [["와. 방금 저걸 위층으로 보낸 거야?", "surprise"], ["안 속네. 눈이 저렇게 크니까.", "sad"]], callista: [["관객을 바꿔 줬구나. 잔인하고, 훌륭해.", "blink"], ["유모한테는 거짓말이 안 통하는 법이야.", "calm"]] } } },
        { text: "비켜요. (무기를 든다)", do: [{ turn: true }] },
        { text: "다시 올라갈게요." },
      ],
    },
    who: {
      lines: [
        u("아이들. 이 집의 아이들. 위에서 문이 부서지는 소리가 나서, 다 데리고 내려왔지. 손을 꼭 잡고, 한 줄로."),
        u("여기 앉히고 세었단다. 열둘이었어. 하나가 모자랐지. 그래서 찾으러 나갔는데…", "sad"),
        n("손톱이 멈춘다."),
        u("찾는 동안 이름을 잊었어. 이름을 부르면 나올 텐데. 이름을 모르니 못 부르고, 못 부르니 못 찾고.", "sad"),
        gu("이 계단은 열셋입니다. 내려오며 셌습니다.", "sad", { with: "gureum" }),
      ],
      do: [{ flag: "nurse_known" }, { flag: "thirteenth" }, { xp: 75 }],
      to: "ask",
    },
    // ---- 이름
    name: {
      lines: [
        n("그것이 움직이지 않는다. 숨도 쉬지 않는다. 물방울이 한 번 떨어지고, 또 한 번 떨어진다."),
        u("…니아.", "surprise"),
        n("그것이 이름을 입안에서 굴린다. 처음 단것을 맛본 아이처럼."),
        u("니아. 숨바꼭질을 잘했지. 제일 작은데 제일 오래 숨었어. 신발을 벗고 숨었거든. 소리가 안 나게.", "smile"),
      ],
      opts: [
        { text: "살아서 나갔어요. 물길로. 신발 한 짝이 거기 있었어요.", if: { flag: "shoe_found", not: "nan_shoe" }, to: "alive" },
        { text: "마을에서 사과를 팔아요. 이도 다 빠졌대요.", if: { flag: "nan_shoe" }, to: "grown" },
        { text: "이제 세지 않아도 돼요.", to: "rest" },
        { text: "비석에는 이름이 비어 있었어요. 묻지 못한 거예요.", if: { flag: "plaque_read", not: "name_carved" }, to: "blank" },
      ],
    },
    grown: { lines: [n("눈이 천천히 깜빡인다. 한 번. 두 번."), u("이가 빠질 만큼 살았어? 사과를 팔 만큼?", "surprise"), u("그럼 늦은 게 아니구나. 내가 못 찾은 게 아니라, 그 애가 이긴 거구나. 숨바꼭질을.", "smile"), v("…나 안 울어. 이건 습기야.", "sad", { with: "vistra" })], do: [{ flag: "shoes_paired" }, { xp: 150 }], to: "leave" },
    alive: { lines: [n("물길에서 주운 뜨개 신발을 내민다. 그것이 목에 건 한 짝을 나란히 대 본다. 두 짝은 크기가 같다."), u("…물길로. 그래. 그 애는 거기를 좋아했어. 내가 가지 말라고 했지. 천 번은 말했어.", "sad"), u("말을 안 들었구나. 착하기도 하지.", "smile")], do: [{ flag: "shoes_paired" }, { xp: 100 }], to: "leave" },
    blank: { lines: [u("비어 있어? 그럼, 안 죽었구나. 그 집 어른들은 죽은 아이 이름만 적었어.", "surprise")], to: "rest" },
    rest: { lines: [u("그렇구나. 다 찾았으면, 세지 않아도 되지."), n("그것이 자기 팔을 내려다본다. 빼곡한 금들 위를 손바닥으로 한 번 쓴다. 칠판을 지우듯이.")], to: "leave" },
    leave: {
      lines: [
        u("하나, 둘, 셋, 넷, 다섯, 여섯, 일곱, 여덟, 아홉, 열, 열하나, 열둘."),
        u("열셋."),
        n("그것이 일어선다. 일어서니 생각보다 크고, 생각보다 가볍다. 앞치마의 끈을 풀어 반듯하게 접고, 계단 맨 아래에 놓는다."),
        u("불 끄고 자거라, 아가들.", "smile"),
        n("어둠 속으로 몇 걸음. 그다음에는 발소리가 없다. 접힌 앞치마 위에 열쇠 꾸러미가 놓여 있다."),
        k("…이 노래는, 짓지 않을래. 그냥 기억할래.", "sad", { with: "callista" }),
        w("근무 교대다. 수고했다.", "sad", { with: "westra" }),
      ],
      do: [{ flag: "counter_rest" }, { flag: "counter_paid" }, { flag: "counter_gone" }, { off: "counter" }, { flag: "manor_key" }, { flag: "crypt_rest" }, { clear: "counter_owes" }, { xp: 300 }],
    },
    // ---- 비밀을 판다
    self: {
      lines: [
        n("아무에게도 한 적 없는 말을 고른다. 입 밖에 내고 보니, 생각보다 짧다."),
        n("고향에서 도망치던 밤, 당신은 뒤를 돌아보지 않았다. 부르는 소리를 들었는데도.", { back: ["criminal", "outlander", "sailor", "urchin"] }),
        n("늘 외우는 기도문 가운데 하나는, 당신이 지어낸 것이다. 아무도 눈치채지 못했다.", { back: ["acolyte", "hermit", "sage"] }),
        n("명령이 아니었다. 그날 그 문을 닫은 것은 당신의 생각이었다.", { back: ["soldier", "noble"] }),
        n("그 노래도, 그 물건도, 그 솜씨도 당신 것이 아니었다. 먼저 간 사람의 것이었다.", { back: ["entertainer", "artisan", "folk"] }),
        n("눈이 천천히 깜빡인다. 삼키는 소리가 난다."),
        u("맛있구나. 오래 묵은 거네."),
        n("이상하게도, 말하고 나니 그것이 무엇이었는지 잠깐 떠오르지 않는다."),
      ],
      do: [...SOLD, { flag: "sold_self" }, { xp: 50 }],
      to: "owe",
    },
    others: {
      lines: [u("다른 아이의 비밀? 그것도 받지. 값은 같아. 다만 그 아이가 듣고 있으면, 그건 네가 알아서 하렴.", "blink")],
      opts: [
        { text: "수리나가 받은 명령. 짐이 사람인 줄 알고도 날랐다는 것.", if: { flag: "surina_told", not: "sold_surina" }, do: [{ flag: "sold_surina" }], to: "soldSurina" },
        { text: "나이바라가 삯을 받고 길을 바꾼 것.", if: { flag: "naivara_truth", not: "sold_naivara" }, do: [{ flag: "sold_naivara" }], to: "soldNaivara" },
        { text: "코라가 젠타림에게 진 빚.", if: { flag: "cora_zhent", not: "sold_cora" }, do: [{ flag: "sold_cora" }], to: "soldCora" },
        { text: "칼리스타의 옷깃 안에 있는 은빛 하프.", if: { flag: "callista_harper", not: "sold_callista" }, do: [{ flag: "sold_callista" }], to: "soldCallista" },
        { text: "로완의 피를 두고 도는 이야기.", if: { flag: "rowan_met", not: "sold_rowan" }, do: [{ flag: "sold_rowan" }], to: "soldRowan" },
        { text: "로이윈이 두 달 전 편지에 쓴 가설.", if: { flag: "roywyn_truth", not: "sold_roywyn" }, do: [{ flag: "sold_roywyn" }], to: "soldRoywyn" },
        { text: "아니에요. 그만두죠.", to: "ask" },
      ],
    },
    soldSurina: { lines: [u("쇠를 입은 아이구나. 무거운 걸 들고 있었네.", "calm"), s("…그건 제 입으로 말씀드릴 일이었습니다.", "sad", { with: "surina" })], opts: [{ text: "미안해요. 먼저 물었어야 했어요.", if: { with: "surina" }, check: { skill: "설득", dc: 12, ok: "amends", no: "hurtSurina", react: { vistra: [["…쟤가 고개 끄덕이면 진짜 끄덕인 거야.", "blink"], ["나라도 화났을 거야.", "sad"]], callista: [["사과는 짧을수록 좋아. 잘했어.", "calm"], ["박자가 한 박 늦었네.", "sad"]] } } }, { text: "지나가야 했어요.", if: { with: "surina" }, to: "hurtSurina" }, { text: "(아무 말도 하지 않는다)", to: "quiet" }] },
    hurtSurina: { lines: [s("지휘관이 부하를 값으로 치를 때도 있습니다. 압니다.", "calm"), s("하지만 저는 부하가 되기로 한 적은 없습니다. 야영지에 있겠습니다.", "sad"), n("수리나는 돌아서서 계단을 올라간다. 발소리가 규칙적이다. 화가 났다는 뜻이다.")], do: [...SOLD, { flag: "surina_sore" }, { send: "surina" }], to: "owe" },
    soldNaivara: { lines: [u("돌아가지 않은 아이. 후회는 짜지."), a("…", "sad", { with: "naivara" })], opts: [{ text: "당신을 판 게 아니에요. 그날의 일을 내려놓은 거예요.", if: { with: "naivara" }, check: { skill: "설득", dc: 12, ok: "amends", no: "hurtNaivara", react: { callista: [["저 침묵은 괜찮은 침묵이야.", "calm"], ["저건 안 괜찮은 침묵이고.", "sad"]], surina: [["들어 주셔서 다행입니다.", "calm"], ["시간을 드리지요.", "sad"]] } } }, { text: "값이 필요했어요.", if: { with: "naivara" }, to: "hurtNaivara" }, { text: "(아무 말도 하지 않는다)", to: "quiet" }] },
    hurtNaivara: { lines: [a("값이라. 나도 그날 그렇게 말했다."), n("나이바라는 활을 어깨에 걸고 어둠 속으로 물러난다. 가는 소리를 들은 사람은 없다. 야영지의 모닥불 가에 화살 하나가 먼저 꽂혀 있을 것이다.")], do: [...SOLD, { flag: "naivara_sore" }, { send: "naivara" }], to: "owe" },
    soldCora: { lines: [u("빚이 있는 아이. 숫자가 달구나.", "smile"), c("야! 그걸 왜 네가 팔아! 팔 거면 내가 팔지!", "fight", { with: "cora" }), c("…반은 내 거야. 뭘 물어볼지는 나도 껴.", "blink", { with: "cora" })], do: SOLD, to: "owe" },
    soldCallista: { lines: [u("줄이 끊어지지 않는 하프. 예쁜 비밀이야."), k("와. 남의 무대 소품을 객석에 던졌네.", "calm", { with: "callista" })], opts: [{ text: "다음부터는 먼저 물어볼게요.", if: { with: "callista" }, check: { skill: "설득", dc: 13, ok: "amends", no: "hurtCallista", react: { cora: [["한 번은 봐주는 얼굴이다, 저거.", "blink"], ["쟤 웃는데 화난 거야. 조심해.", "blink"]], naivara: [["받아들였다.", "calm"], ["웃고 있지만 멀다.", "calm"]] } } }, { text: "당신이라면 이해할 줄 알았어요.", if: { with: "callista" }, to: "hurtCallista" }, { text: "(아무 말도 하지 않는다)", to: "quiet" }] },
    hurtCallista: { lines: [k("이해하지. 그래서 화내는 거야.", "smile"), k("이름이 새면 죽는 사람이 있어, 자기. 나 말고. 야영지에서 줄이나 갈고 있을게.", "sad")], do: [...SOLD, { flag: "callista_sore" }, { send: "callista" }], to: "owe" },
    soldRowan: { lines: [u("왕의 피? 그런 말을 듣는 아이. 정말인지는 그 아이도 모르는구나."), ro("…괜찮아. 다들 한 번씩은 그걸로 뭘 샀으니까.", "calm", { with: "rowan" }), n("로완은 정말로 괜찮은 얼굴을 하고 있다. 그래서 더 아프다.", { with: "rowan" })], opts: [{ text: "안 괜찮아요. 내가 잘못했어요.", if: { with: "rowan" }, check: { skill: "설득", dc: 11, ok: "amends", no: "hurtRowan", react: { gureum: [["…감사합니다. 저 대신 말씀해 주셔서.", "calm"], ["괜찮다는 말에 익숙한 분입니다.", "sad"]], vistra: [["응. 이제 진짜 괜찮은 얼굴이다.", "smile"], ["아직 가짜로 괜찮은 얼굴이야.", "sad"]] } } }, { text: "고마워요.", if: { with: "rowan" }, to: "hurtRowan" }, { text: "(아무 말도 하지 않는다)", to: "quiet" }] },
    hurtRowan: { lines: [ro("응. 나 좀 올라가 있을게. 상자 안에서도 이렇게 어둡지는 않았거든."), gu("…나도 같이 갈게.", "sad", { with: "gureum" }), ro("구름은 있어. 저 사람들 발밑 좀 봐 줘. 나처럼 헛디디지 않게.", "smile", { with: "gureum" })], do: [...SOLD, { flag: "rowan_sore" }, { send: "rowan" }], to: "owe" },
    soldRoywyn: { lines: [u("궁금한 아이. 궁금해서 문을 열었구나."), r("맞아. 정확한 요약이네.", "sad", { with: "roywyn" }), r("근데 나한테 물어봤으면 더 비싼 걸 줬을 텐데. 나 비밀 많아. 정리가 안 돼서 그렇지.", "blink", { with: "roywyn" })], do: SOLD, to: "owe" },
    amends: { lines: [n("긴 침묵 끝에 작은 끄덕임이 돌아온다. 다 풀린 건 아니다. 그래도 같이 내려가기로 한다."), u("화해하는 아이들은 예쁘지. 이 비밀은 반값만 받으마. 아니, 그런 건 없지. 하나에 하나야.", "smile")], do: [...SOLD, { xp: 50 }], to: "owe" },
    quiet: { lines: [n("눈이 깜빡인다. 삼키는 소리가 난다. 한동안 아무도 말하지 않는다. 방금 한 말이 귀에 가장 크게 남는다.")], do: SOLD, to: "owe" },
    // ---- 하나를 돌려받는다
    owe: { lines: [u("자, 그럼 하나 돌려주마. 무엇이 듣고 싶니?")], opts: BUY },
    tellHester: { lines: [u("자를 든 아이. 삼 년 동안 숫자를 먹고 살았지. 얼마 전 사과를 깎던 아이가 그 애 얼굴을 보면서 생각했단다. '이 사람도 남은 자들에 든다'고."), u("그 애는 몰라. 아무도 말해 주지 않았거든.", "sad")], do: [{ flag: "hester_doomed" }, { flag: "hester_hint" }, { flag: "apple_man" }, { flag: "apple_here" }, { clear: "counter_owes" }, { xp: 75 }], to: "after" },
    tellDoor: { lines: [u("그 문은 여는 문이 아니야. 연습하는 문이지. 드워프 아이들이 여기서 손을 대는 법을 배웠어."), u("진짜 문은 산속에 있고, 그 문은 손이 아니라 마음을 만져 본단다. 피가 아니라. 피라고 적은 건, 읽은 아이가 틀린 거야.", "blink"), r("틀렸다고? 내가? 와. 와! 잠깐, 어디가 틀렸는데?", "surprise", { with: "roywyn" })], do: [{ flag: "door_secret" }, { flag: "door_hint" }, { flag: "mine_door" }, { clear: "counter_owes" }, { xp: 100 }], to: "after" },
    tellTallis: { lines: [u("서쪽 벽의 틈에 까만 아이가 하나 있어. 별을 세지. 본 적도 없으면서. 나하고 좀 닮았어."), u("불을 들고 가지 마라. 그 애는 불을 무서워해.", "sad")], do: [{ flag: "tallis_hint" }, { clear: "counter_owes" }, { xp: 50 }], to: "after" },
    tellNoble: { lines: [n("눈이 처음으로 다른 데를 본다."), u("그 아이의 비밀은 비싸. 하나로는 이만큼밖에 못 줘."), u("그 사람은 잃어버린 왕을 찾는 게 아니란다. 왕이 필요한 거지. 둘은 달라. 필요한 사람은, 찾지 못하면 만들어.", "sad"), ro("…만들어?", "surprise", { with: "rowan" })], do: [{ flag: "noble_secret" }, { flag: "noble_hint" }, { clear: "counter_owes" }, { xp: 100 }], to: "after" },
    tellSelf: { lines: [u("나? 나는 이 집의 유모였어. 아이들이 열셋. 오크가 온 날 열둘을 여기 숨겼지."), u("하나를 찾으러 나갔다가, 너무 오래 찾았어. 찾는 동안 눈이 하나로 모였단다. 더 잘 보려고."), u("그 아이의 이름을 알면 부를 텐데.", "sad")], do: [{ flag: "nurse_known" }, { flag: "thirteenth" }, { clear: "counter_owes" }, { xp: 75 }], to: "after" },
    wise: { lines: [n("눈이 가늘어진다. 웃는 것인지도 모른다."), u("안 듣겠다고? 똑똑한 아이네. 지난번 아이는 자기가 언제 죽는지를 물었어.", "smile")], do: [{ clear: "counter_owes" }, { flag: "counter_wise" }, { xp: 100 }], to: "after" },
    after: { lines: [u("이제 지나가렴. 뛰지 말고. 계단에서는 뛰는 거 아니야.")] },
    lure: {
      lines: [
        u("많아? 위에?", "surprise"),
        n("그것이 천천히 일어나 계단을 오른다. 네 발로. 열둘까지 세는 소리가 위쪽 어둠 속으로 멀어진다."),
        n("잠시 뒤 위층에서 술병 깨지는 소리와, 두 사람이 동시에 지르는 비명과, 두 사람이 동시에 달리는 소리가 난다.", { here: "benna" }),
        n("그것이 다시 내려와 앉는다. 만족스러운 얼굴이다. 얼굴이라고 할 만한 것이 있다면.", { here: "benna" }),
        u("하나는 술에 물을 탔고, 하나는 고향에 편지를 안 썼대. 네 몫도 치러 주마. 지나가렴.", "smile", { here: "benna" }),
        n("잠시 뒤 위층에서 술병 깨지는 소리가 나고, 비명이 나고, 달리는 소리가 멀어진다. 그것이 다시 내려와 앉는다.", { none: "benna" }),
        u("술에 물을 탔대. 친구한테는 끝까지 말을 못 했고. 네 몫도 치러 주마. 지나가렴.", "smile", { none: "benna" }),
      ],
      do: [{ flag: "counter_paid" }, { flag: "counter_fed" }, { flag: "corin_gone" }, { flag: "benna_gone" }, { off: "corin" }, { off: "benna" }, { xp: 150 }],
    },
    nolure: { lines: [u("나는 눈이 커, 아가. 거짓말하는 아이의 귀가 빨개지는 것도 다 보여.", "blink")], to: "ask" },
  },
};

// ---- 탈리스

export const tallis: Scene = {
  start: [{ if: { flag: "tallis_in" }, to: "camp" }, { if: { flag: "tallis_camp" }, to: "waits" }, { if: { flag: "tallis_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("어둠이 말을 건다. 한참 전부터 이쪽을 보고 있던 목소리다."),
        t("저기. 그 등불, 꺼 주실 수 있어요?"),
        t("해치지 않을게요. 해치려고 했으면 아까 저쪽 버섯을 밟으셨을 때 했을 거예요."),
        a("…언제부터 있었지. 나는 못 들었다.", "surprise", { with: "naivara" }),
      ],
      do: [{ flag: "tallis_met" }],
      opts: [
        { text: "불을 끈다.", to: "dark" },
        { text: "당신 눈에는 이 어둠이 보이겠죠. 나도 그래요. (불을 끈다)", tag: "드로우", if: { race: ["drow"] }, to: "kin" },
        { text: "왜요?", to: "why" },
        { text: "먼저 모습을 보여요.", to: "lit" },
        { text: "무기를 든다.", do: [{ turn: true }] },
      ],
    },
    why: { lines: [t("밝으면 아무것도 안 보이니까요. 다들 반대로 말하던데, 저는 그래요."), t("그리고 그분도 불빛을 따라 보시거든요. 제 눈으로.", "sad")], opts: [{ text: "불을 끈다.", to: "dark" }, { text: "불은 켜 둘게요.", to: "lit" }] },
    dark: {
      lines: [
        n("불을 덮는다. 어둠이 한꺼번에 밀려왔다가, 천천히 물러난다. 버섯의 푸른빛 속에 사람 하나가 서 있다."),
        n("흰 머리카락, 이마 위로 올려 둔 검은 눈가리개. 허리에는 꺼진 등불. 겉옷이 흔들릴 때마다 안감에 수놓은 별들이 보인다. 별은 모두 같은 간격으로 줄지어 있다."),
        t("고마워요. 부탁을 들어준 사람은 처음이에요. 보통은 불을 더 켜요."),
        t("탈리스예요.", "smile"),
      ],
      do: [{ flag: "tallis_dark" }, { flag: "tallis_trust" }, { xp: 50 }],
      to: "ask",
    },
    kin: { lines: [n("불이 꺼지자 틈의 모양이 잿빛으로 또렷해진다. 그 안에 선 드로우와 눈이 마주친다."), t("…아. 당신도 아래에서 왔군요.", "surprise"), t("위는 어때요? 정말로 천장이 없어요?")], do: [{ flag: "tallis_dark" }, { flag: "tallis_trust" }, { flag: "tallis_kin" }, { xp: 75 }], to: "ask" },
    lit: { lines: [n("불빛이 틈 안쪽을 훑는다. 흰 머리카락이 번쩍하고, 손이 얼른 검은 눈가리개를 끌어내린다."), t("네. 여기요. 탈리스예요. 이제 저는 당신이 안 보이지만요.", "sad"), n("탈리스는 목소리가 나는 쪽을 향해 정중하게 서 있다. 등불의 온기가 닿을 때마다 어깨가 움츠러든다.")], do: [{ flag: "tallis_lit" }], to: "ask" },
    again: { lines: [t("발소리 기억해요. 왼발이 조금 무거운 분.", "smile"), t("등불은… 아, 껐네요. 고마워요.", "smile", { flag: "tallis_lit", not: "tallis_dark" })], do: [{ flag: "tallis_dark" }], to: "ask" },
    ask: {
      lines: [t("물어보셔도 돼요. 저도 물어볼 거니까요.")],
      opts: [
        { text: "여기서 뭘 하고 있어요?", once: true, to: "pact" },
        { text: "옷 안쪽에 별이 있네요.", once: true, to: "stars" },
        { text: "유모가 당신이 자기와 닮았다고 하던데요.", if: { flag: "tallis_hint" }, once: true, to: "nurse" },
        { text: "저 문을 보고 왔어요.", if: { flag: "door_seen", not: "tallis_told" }, to: "told" },
        { text: "같이 가요. 하늘을 보여 줄게요.", if: { flag: ["tallis_pact", "tallis_stars"], room: true }, to: "join" },
        { text: "야영지로 와요. 지붕이 없는 곳이에요.", if: { flag: ["tallis_pact", "tallis_stars"] }, to: "tocamp" },
        { text: "다시 올게요." },
      ],
    },
    pact: {
      lines: [
        t("계약이 있어요. '문 너머를 보고 오라.' 그것만 하면 저를 놓아주신댔어요."),
        t("그분은 멀리 계세요. 아주 멀리. 별과 별 사이에요. 이름은 없고, 부르면 대답 대신 추워져요.", "sad"),
        n("탈리스의 숨이 하얗게 언다. 방은 춥지 않다."),
        t("석 달 동안 저 문 앞에 갔어요. 밤마다. 손도 대 봤어요. 그분은 뭔가 보신 것 같은데, 저한테는 말을 안 해 주세요. 제 눈인데."),
        w("주군을 고를 때는 얼굴을 보고 골라라.", "calm", { with: "westra" }),
        t("얼굴이 없으신데요.", "blink", { with: "westra" }),
      ],
      do: [{ flag: "tallis_pact" }, { flag: "door_hint" }, { xp: 50 }],
      to: "ask",
    },
    stars: {
      lines: [
        t("제가 놓았어요. 책에서 읽고요. '하늘에는 별이 가득하다'고 해서, 가득하게요.", "smile"),
        n("별은 바둑판의 눈처럼 고르게 놓여 있다. 어느 하나도 다른 별에 더 가깝지 않다."),
        k("…별은 이렇게 안 줄 서, 자기.", "sad", { with: "callista" }),
        t("그래요? 그럼 어떻게 서요?", "surprise"),
      ],
      opts: [
        { text: "제멋대로요. 어떤 건 몰려 있고, 어떤 건 혼자 있어요.", to: "real" },
        { text: "당신이 놓은 게 더 예뻐요.", to: "kind" },
        { text: "직접 보면 되죠.", to: "real" },
      ],
    },
    real: { lines: [t("혼자 있는 별도 있어요?", "surprise"), n("탈리스는 그 말을 오래 곱씹는다. 그러고는 안감의 별 하나를 손끝으로 짚는다. 실밥을 뜯으려는 것 같다가, 그만둔다."), t("…보고 싶네요. 보고 나서 고칠래요.", "shy")], do: [{ flag: "tallis_stars" }, { xp: 50 }], to: "ask" },
    kind: { lines: [t("거짓말이에요, 그거?", "blink"), t("거짓말이어도 좋네요. 처음 들어 보는 종류예요.", "shy")], do: [{ flag: "tallis_stars" }, { flag: "tallis_trust" }], to: "ask" },
    nurse: { lines: [t("아, 그분. 밤에 세시는 소리를 들으면서 자요. 열둘까지 들으면 잠이 와요."), t("한번은 저도 세셨어요. '너는 열셋이 아니구나' 하고. 미안하다고 했어요, 저한테. 이상하죠. 그런 말은 처음 들었는데.", "sad")], do: [{ flag: "tallis_trust" }, { flag: "thirteenth" }], to: "ask" },
    told: {
      lines: [
        t("보셨어요? 뭐라고 했어요? 문이요.", "surprise"),
        t("저한테는 늘 한마디예요. '늦었다.' 누구한테 하는 말인지 모르겠어요. 저인지, 그분인지."),
        t("닫히는 게 무서운 건지, 열리는 게 무서운 건지도요. 요즘은 둘 다예요.", "sad"),
      ],
      do: [{ flag: "tallis_told" }, { flag: "tallis_trust" }, { xp: 75 }],
      to: "ask",
    },
    join: {
      lines: [
        t("하늘을요. 지금요?", "surprise"),
        n("탈리스가 틈 안쪽을 돌아본다. 석 달을 산 곳이다. 챙길 것은 담요 한 장과, 꺼진 등불뿐이다."),
        t("약속 하나만요. 낮에는 이걸 쓸게요. 손을 잡아 주시면 돼요. 넘어지면, 웃으셔도 되고요.", "shy"),
        v("안 웃어. 나도 맨날 넘어져. 난 눈도 안 가렸는데.", "laugh", { with: "vistra" }),
        s("발밑은 제가 불러 드리겠습니다. '왼쪽에 돌' 하는 식으로.", "calm", { with: "surina" }),
        n("탈리스가 일행이 되었다."),
      ],
      do: [{ flag: "tallis_in" }, { join: true }, { xp: 100 }],
    },
    tocamp: { lines: [t("지붕이 없는데 거기서 자요? 다들?", "surprise"), n("탈리스는 눈가리개를 내려 쓰고, 벽을 짚으며 걷기 시작한다. 야영지로 가는 길은 묻지 않는다. 바람 냄새가 나는 쪽이라고 한다.")], do: [{ flag: "tallis_camp" }, { leave: true }] },
    // ---- 일행이 된 뒤
    camp: {
      lines: [t("네. 듣고 있어요. 늘 듣고 있어요.", "smile")],
      opts: [
        { text: "그분은 지금도 보고 있어요?", once: true, to: "watching" },
        { text: "등불은 왜 꺼진 채로 들고 다녀요?", once: true, to: "lantern" },
        { text: "땅 위는 어때요?", once: true, to: "above" },
        { text: "문을 묻었는데, 괜찮아요?", if: { flag: "door_buried" }, once: true, to: "buried" },
        ...PART,
      ],
    },
    watching: { lines: [n("탈리스가 한쪽 눈을 감아 본다. 그러고는 다른 쪽을 감아 본다."), t("왼쪽만요. 그래서 예쁜 건 오른쪽으로 봐요.", "wink")], do: [{ flag: "tallis_eye" }], to: "camp" },
    lantern: { lines: [t("언젠가 켜려고요. 제가 켜고 싶을 때."), t("남이 켜는 불은 무섭잖아요. 제가 켜면, 음, 덜 무서울 것 같아서요.", "shy"), gu("좋은 생각이십니다. 심지는 가끔 갈아 두시지요.", "smile", { with: "gureum" })], to: "camp" },
    above: { lines: [t("시끄러워요. 냄새도 많고요. 다들 '해가 뜬다'고 하던데, 누가 띄우는 건지는 아무도 모르더라고요.", "blink"), t("좋아요. 아주요.", "smile")], to: "camp" },
    buried: { lines: [t("그날 밤에 추웠어요. 아주 많이. 화가 나셨나 봐요."), t("근데 아침에 일어났더니 따뜻하더라고요. 담요를 누가 덮어 줬어요. 누구였어요?", "surprise")], to: "camp" },
    ...partings("tallis", "탈리스가", {
      ask: [t("여기요? 하늘이 잘 보이는 자리로 골라도 돼요?", "blink")],
      stay: [t("다행이에요. 발소리를 다 외웠거든요.", "smile")],
      waits: [t("어제는 별을 백까지 셌어요. 오늘은 다른 백 개예요.", "smile")],
      back: [t("네. 눈가리개 하고요. 손만 주세요.", "smile")],
    }),
  },
};
