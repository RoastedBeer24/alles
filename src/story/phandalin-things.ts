// 판달린에서 살피는 물건들 (docs/act1/phandalin.md). 사람들의 말은 phandalin.ts에 있다.

import { n, voice } from "./say";
import type { Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), k = voice("callista"), ro = voice("rowan"), rw = voice("roywyn"), we = voice("westra"), be = voice("bekk"), mi = voice("mirna");

/** 광장의 종. 울리면 마음을 얻은 사람이 나오고, 붉은 망토도 나온다. */
export const bell: Scene = {
  title: "광장의 종",
  start: [{ if: { flag: "town_free" }, to: "free" }, { if: { flag: "bell_rung" }, to: "rung" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("종은 오래됐는데 줄은 새것이다. 그 줄을 손이 닿지 않는 높이까지 감아올려 매듭으로 묶어 두었다."),
        n("종의 배에 글씨가 새겨져 있다. '들으면 나올 것.' 그 아래에 이름이 아흔 개쯤 있다."),
      ],
      do: [{ flag: "bell_hint" }],
      to: "ask",
    },
    ask: {
      lines: [
        n("지금 이 종을 치면 누가 나올까. 약속한 사람은 아직 아무도 없다.", { not: ["dagna_ally", "barsen_ally", "yeva_ally", "edran_ally", "grun_ally", "asha_ally", "westra_ally"] }),
        n("대장간의 망치 소리가 이따금 멎는다. 이쪽에 귀를 기울이는 듯하다.", { flag: "dagna_ally" }),
        n("잡화점 문 위에 걸려 있던 석궁이 보이지 않는다.", { flag: "barsen_ally" }),
        n("성소의 뻑뻑한 문이 반쯤 열려 있다. 누가 일부러 열어 둔 것이다.", { flag: "yeva_ally" }),
        n("과수원 쪽에서 사과 상자를 옮기는 소리가 난다.", { flag: "edran_ally" }),
        n("천막촌의 모닥불 가에 곡괭이가 가지런히 놓여 있다.", { flag: "grun_ally" }),
        n("어느 지붕 위에서 활시위 튕기는 소리가 한 번 난다.", { flag: "asha_ally" }),
        n("묘지의 기사는 검을 닦고 있을 것이다. 늘 그러듯이.", { flag: "westra_ally" }),
      ],
      opts: [
        { text: "매듭을 풀고, 종을 친다.", to: "ring" },
        { text: "아직은 아니다." },
      ],
    },
    ring: {
      lines: [
        n("첫 번째 소리는 작다. 종이 제 목소리를 잊은 것 같다."),
        n("두 번째 소리에 새들이 날아오른다. 세 번째 소리는 언덕 위의 저택까지 닿는다."),
        n("창문이 하나 열린다. 그리고 선술집의 문도."),
        v("여신님, 이건 큰 판이에요!", "fight", { with: "vistra" }),
        s("전열을 갖추십시오. 옵니다!", "shout", { with: "surina" }),
      ],
      do: [{ flag: "bell_rung" }, { flag: "bell_hint" }, { clear: "cloak_in" }, { xp: 50 }],
    },
    rung: { lines: [n("종은 아직 떨고 있다. 손을 대면 안다.")] },
    free: { lines: [n("종 줄이 길게 내려와 있다. 아이도 닿을 높이다. 매듭은 없다."), n("종의 배에 새긴 이름들 밑에, 못으로 긁어 쓴 새 이름이 몇 있다. 당신의 것도 있다. 철자가 틀렸다.")], do: [{ flag: "bell_name" }] },
  },
};

/** 공고판. */
export const notice: Scene = {
  title: "공고판",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("못 자국이 종이보다 많다. 붉은 망토의 공고가 다른 공고들을 절반쯤 덮고 있다."), n("붉은 망토의 공고 위에 누군가 붙여 놓았다. '사과 팝니다. 소문은 덤.'", { flag: "town_free" })],
      opts: [
        { text: "붉은 망토의 공고를 읽는다.", once: true, to: "red" },
        { text: "덮인 공고를 들춰 본다.", once: true, to: "under" },
        { text: "맨 아래의 작은 쪽지를 읽는다.", once: true, to: "small" },
        { text: "물러선다." },
      ],
    },
    red: { lines: [n("'보호비는 매주. 무기 매매 금지. 해 진 뒤 종 금지. 광산 길 출입 금지. 질문 금지.' 마지막 줄은 나중에 덧붙인 것이다.")], do: [{ flag: "mine_watch" }, { flag: "bell_hint" }], to: "open" },
    under: { lines: [n("'와이번 토르의 오크를 쫓아낼 사람 구함. 금화 백 닢.' 이장의 서명이 있다. 날짜는 석 달 전. 그 밑에 다른 글씨. '백 닢은 이제 없음.'")], do: [{ flag: "tor_notice" }], to: "open" },
    small: { lines: [n("아이의 글씨다. '고양이를 찾습니다. 이름은 야옹이. 진짜 고양이임.' '진짜'에 밑줄이 셋 있다.")], do: [{ xp: 10 }], to: "open" },
  },
};

/** 대장간의 석탄 상자. */
export const coalbin: Scene = {
  title: "석탄 상자",
  start: [{ if: { flag: "dagna_blades" }, to: "known" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("석탄 상자다. 화로 하나에 쓰기에는 지나치게 크다.")],
      opts: [
        { text: "석탄을 걷어 본다.", check: { skill: "조사", dc: 11, ok: "found", no: "coal", react: { cora: [["나라도 거기 숨겼어.", "wink"], ["손만 버렸네. 근데 저 상자, 소리가 이상해.", "blink"]] } } },
        { text: "그냥 둔다." },
      ],
    },
    coal: { lines: [n("손이 까매졌다. 석탄 밑에는 석탄이 있다. 그 밑에도 석탄이 있을 것 같다.")] },
    found: { lines: [n("석탄은 한 뼘뿐이다. 그 밑에 기름천으로 싼 칼이 나란히 누워 있다. 서른두 자루. 칼날마다 이름 대신 작은 물결 무늬가 하나씩 새겨져 있다."), n("다그나가 이쪽을 보지 않는다. 너무 열심히 보지 않는다.", { here: "dagna" })], do: [{ flag: "dagna_blades" }, { xp: 50 }] },
    known: { lines: [n("석탄은 다시 가지런히 덮여 있다. 밑에 무엇이 있는지 이제는 안다.", { not: "dagna_sold" }), n("상자는 비었다. 석탄까지 가져갔다.", { flag: "dagna_sold" })] },
  },
};

/** 회관의 손님방: 조사관의 가방. */
export const cedricbox: Scene = {
  title: "조사관의 가방",
  start: [{ if: { flag: "cedric_letter" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("가죽 가방이다. 자물쇠는 비싸고, 놓인 각도는 정확하다. 누가 손을 대면 알 수 있게 놓은 것이다.")],
      opts: [
        { text: "자물쇠를 연다.", check: { skill: "손재주", dc: 13, adv: { with: "cora" }, ok: "letter", no: "stuck", react: { cora: [["비싼 자물쇠일수록 자존심으로 잠기거든.", "wink"], ["아, 손 떨었다. 숨 쉬고 다시.", "blink"]] } } },
        { text: "가방 바닥의 실밥을 살핀다.", check: { skill: "조사", dc: 13, ok: "letter", no: "stuck", react: { callista: [["바닥을 먼저 보다니. 배웠구나?", "smile"], ["좋은 가방이네. 짜증 나게.", "blink"]] } } },
        { text: "놓인 그대로 둔다." },
      ],
    },
    stuck: { lines: [n("열리지 않는다. 가방을 처음 놓인 각도로 되돌려 놓는 데 오히려 더 오래 걸린다.")] },
    letter: {
      lines: [
        n("편지 한 장. 이름은 없고, 붉은 봉랍에 반지 자국이 있다."),
        n("'성에서 소식이 끊기면 자네가 이어받게. 마을에서 기다렸다가, 살아 나온 자가 있거든 그것부터 받아 두게. 나머지는 붉은 망토가 치울 걸세.'"),
        n("뒷면에는 성으로 가는 길이 그려져 있다. 북동쪽, 사흘."),
        ro("…'그것부터'. 이번엔 상자 이름도 안 지어 줬네.", "sad", { with: "rowan" }),
      ],
      do: [{ flag: "cedric_letter" }, { flag: "noble_hint" }, { flag: "hired_blades" }, { flag: "castle" }, { xp: 100 }],
    },
    empty: { lines: [n("가방은 처음의 각도로 놓여 있다. 거의.")] },
  },
};

/** 거래소의 안쪽 금고. */
export const vault: Scene = {
  title: "거래소의 금고",
  start: [{ if: { flag: "vault_open" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("쇠를 두른 궤짝이다. 뚜껑에 새긴 검은 뱀이 제 꼬리를 물고 있다."),
        be("…나 지금 벽 보고 있다. 벽은 재미없어. 오래는 못 봐.", "blink", { flag: "bekk_knee", here: "bekk" }),
      ],
      opts: [
        { text: "자물쇠를 연다.", check: { skill: "손재주", dc: 14, adv: { flag: "bekk_knee" }, ok: "map", no: "caught", react: { cora: [["이 뱀, 전부터 한번 이기고 싶었어.", "laugh"], ["어어, 뛰어, 뛰어!", "surprise"]] } } },
        { text: "그만둔다." },
        { text: "미르나에게서 빼낸 열쇠를 꽂는다.", if: { flag: "key_mirna" }, to: "map", up: true },
      ],
    },
    map: {
      lines: [
        n("증서 더미 사이에서 낡은 가죽 지도 한 장이 나온다. 산의 뱃속을 그린 그림이다. 갱도와 물길, 그리고 한가운데의 화로."),
        n("입구 자리는 불에 그슬려 읽을 수 없다. 그 옆에 옛 글씨가 남아 있다. '파도가 두 번 울리면 문 앞이다.'"),
        rw("이거! 이거야! 이거 진짜야! 나 이거 때문에 삼 년을… 잠깐, 앉아야겠다.", "surprise", { with: "roywyn" }),
        n("지도 밑에는 다른 종이도 있다. 크래그모 성에 못을 팔러 갔던 길이 그려져 있다. 북동쪽, 사흘."),
      ],
      do: [{ flag: "vault_open" }, { flag: "mine_map" }, { flag: "castle" }, { gold: 30 }, { xp: 150 }],
    },
    caught: { lines: [n("자물쇠 안에서 무언가 딱 부러진다. 뱀의 눈이 붉어진다."), be("아… 일해야 되잖아.", "sad", { here: "bekk" }), n("아무도 달려오지 않는다. 뱀은 혼자 화를 내다가 식는다.", { none: "mirna" }), mi("장부에 새 손님을 적어야겠네요. 이번 한 번은 수리비로 끝낼게요. 서른 닢.", "calm", { here: "mirna" })], opts: [{ text: "서른 닢을 낸다.", if: { gold: 30, here: "mirna" }, do: [{ gold: -30 }], to: "fine" }, { text: "못 내겠는데요. (무기를 든다)", do: [{ rouse: "exchange" }] }, { text: "손을 뗀다.", if: { none: "mirna" } }] },
    fine: { lines: [mi("깨끗한 거래 감사합니다. 다음엔 창구로 오세요.", "smile")] },
    empty: { lines: [n("궤짝은 비었다. 뱀은 여전히 제 꼬리를 물고 있다.")] },
  },
};

/** 저택 폐허의 천막 옆 궤짝: 품삯 장부. */
export const payroll: Scene = {
  title: "품삯 장부",
  start: [{ if: { flag: "payroll" }, to: "empty" }, { to: "open" }],
  beats: {
    open: { lines: [n("천막 옆의 궤짝. 붉은 망토 몇 벌과 장부 한 권이 들어 있다. 장부의 앞쪽은 손때가 묻었고, 뒤쪽은 새것이다. 마지막 장만 여러 번 펴 본 자국이 있다.")], opts: [{ text: "처음부터 읽는다.", to: "read" }, { text: "덮어 둔다." }] },
    read: {
      lines: [
        n("이름과 품삯. 아홉 사람, 매달 금화. 비고란에는 같은 문장이 되풀이된다. '마을은 조용할 것. 광산 길은 비울 것.'"),
        n("마지막 장은 다른 사람의 글씨다. 붉은 봉랍이 떨어진 자리가 있다."),
        n("'물건이 문 앞에 서는 날로 일은 끝난다. 일이 끝나면 남은 자들의 품삯은 치르지 않아도 됨. 치를 사람도, 받을 사람도 없을 것이므로.'"),
        k("…이 사람들, 자기 유서를 매달 받아 쓰고 있었네.", "sad", { with: "callista" }),
      ],
      do: [{ flag: "payroll" }, { flag: "noble_hint" }, { flag: "town_coin" }, { flag: "mine_watch" }, { gold: 25 }, { xp: 100 }],
    },
    empty: { lines: [n("장부는 처음 자리에 놓여 있다. 마지막 장이 바람에 저 혼자 펴진다.")] },
  },
};

/** 저택 지하로 내려가는 뚜껑문. */
export const hatch: Scene = {
  title: "저택의 뚜껑문",
  start: [{ if: { not: "hatch_open" }, to: "open" }],
  beats: {
    open: {
      lines: [
        n("무너진 바닥 한가운데에 쇠를 댄 뚜껑문이 있다. 돌덩이 셋을 올려 두었다. 들어가지 말라고 올린 돌이 아니다. 무언가 나오지 말라고 올린 돌이다."),
        n("귀를 대면 물소리가 난다. 그 사이로, 무엇인가 계단을 세고 있다. 열둘까지 세고, 처음부터 다시.", { not: ["counter_rest", "counter_dead"] }), n("귀를 대면 물소리가 난다. 물소리뿐이다.", { flag: "counter_rest" }), n("귀를 대면 물소리가 난다. 물소리뿐이다.", { flag: "counter_dead" }),
        ro("…열둘 다음을 모르는 거야. 누가 안 가르쳐 준 거야.", "sad", { with: "rowan", not: ["counter_rest", "counter_dead"] }),
      ],
      do: [{ flag: "manor_deep" }],
      opts: [
        { text: "돌을 치워 본다.", to: "stones" },
        { text: "물러선다." },
      ],
    },
    stones: {
      lines: [n("첫 번째 돌을 밀자 안의 소리가 멎는다. 듣고 있다.", { not: ["counter_rest", "counter_dead"] }), n("첫 번째 돌이 바닥을 긁으며 밀려난다.", { flag: "counter_rest" }), n("첫 번째 돌이 바닥을 긁으며 밀려난다.", { flag: "counter_dead" })],
      opts: [
        { text: "두 번째, 세 번째 돌도 치운다.", to: "lift" },
        { text: "돌을 제자리로 돌려놓는다.", to: "back" },
      ],
    },
    lift: {
      lines: [
        n("뚜껑문은 생각보다 가볍게 열린다. 안에서 누가 같이 밀어 주기라도 한 듯이. 벽돌 계단이 어둠 속으로 내려가고, 찬 공기가 술 냄새와 흙냄새를 데리고 올라온다."),
        n("그러고는 다시, 아주 멀리서. 하나. 둘. 셋.", { not: ["counter_rest", "counter_dead"] }),
        ro("…마중 나온 건 아니겠지?", "blink", { with: "rowan", not: ["counter_rest", "counter_dead"] }),
      ],
      do: [{ flag: "hatch_open" }, { xp: 50 }],
    },
    back: { lines: [n("당신은 돌을 제자리로 돌려놓는다. 지금은 아니다. 이 아래로 내려가려면 단단히 채비부터 해야 한다.")] },
  },
};

/** 옛 근위병들의 비석. */
export const guardgrave: Scene = {
  title: "근위병의 비석",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("비석 열아홉이 줄을 맞추어 서 있다. 이름과 계급, 그리고 모두 같은 말. '왕이 돌아오실 때까지, 서 있으라.'"),
        n("하나에만 이름이 없다.", { not: "westra_trust" }),
        n("이름이 없던 비석에 새 글씨가 있다. 삐뚤지만 깊다. 이름 밑에는 다른 비석과 다른 말이 새겨져 있다. '근무를 마침.'", { flag: "westra_trust" }),
        we("오른쪽부터 읽어 주게. 그쪽이 먼저 왔다.", "calm", { here: "westra" }),
      ],
      do: [{ flag: "saw_nineteen" }, { flag: "tomb_word" }, { xp: 25 }],
    },
  },
};

/** 로이윈의 책상. */
export const gnomedesk: Scene = {
  title: "도면이 덮인 책상",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("도면 위에 도면, 그 위에 빵 부스러기. 맨 위의 종이에는 문 하나가 그려져 있다. 열쇠구멍이 있어야 할 자리에 손바닥이 그려져 있다."),
        n("여백의 글씨. '가설: 문은 물건이 아니라 사람을 안다. 후원자에게 보고할 것!' 느낌표가 셋이다."),
      ],
      do: [{ flag: "saw_doorplan" }, { xp: 25 }],
    },
  },
};
