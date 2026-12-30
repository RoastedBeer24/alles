// 트레센다 저택 지하에서 살피는 물건들과, 그리로 드나드는 길목 (docs/act1/manor.md).

import { n, voice } from "./say";
import type { Effect, Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), r = voice("roywyn"), w = voice("westra"), t = voice("tallis"), he = voice("hester"), ob = voice("obb");

/** 감방의 문. */
const cell = (title: string, flag: string, look: string, open: string): Scene => ({
  title,
  start: [{ if: { not: flag }, to: "open" }],
  beats: {
    open: {
      lines: [n(look)],
      opts: [
        { text: "열쇠로 연다.", if: { flag: "manor_key" }, do: [{ flag }], to: "done" },
        { text: "자물쇠를 딴다.", check: { skill: "손재주", dc: 13, adv: { flag: "lock_hint" }, ok: "done", no: "stuck", react: { cora: [["왼쪽으로 도는 놈이었네. 촌스럽게.", "smile"], ["내가 할까? 내가 할게. 아, 내가 했어야 했는데.", "blink"]] } } },
        { text: "경첩을 뜯는다.", check: { skill: "운동", dc: 14, adv: { with: "surina" }, ok: "done", no: "stuck", react: { surina: [["열렸습니다. 문이었던 것은 옆에 두십시오.", "smile"], ["소리가 큽니다.", "calm"]], vistra: [["어깨 쓰는 법을 아네!", "laugh"], ["네 어깨에서 난 소리지, 그거?", "sad"]] } } },
        { text: "다시 올게요." },
      ],
    },
    stuck: { lines: [n("쇠가 긁히는 소리가 계단까지 올라갔다가 내려온다. 같은 방법으로는 안 되겠다. 부수는 거야 언제든 할 수 있다.")] },
    done: { lines: [n(open)], do: [{ flag }, { xp: 50 }] },
  },
} as Scene);
export const celljory = cell("서쪽 감방", "cell_hurt", "술병을 재워 두던 칸에 창살을 박았다. 짚 위에 젊은이 하나가 다리를 뻗고 누워, 천장의 물방울에 이름을 붙이고 있다.", "문이 열린다. 젊은이는 나오지 못하고, 대신 손을 흔든다.");
export const cellpetra = cell("동쪽 감방", "cell_east", "여자 하나가 창살 바로 앞에 서 있다. 한숨도 못 잔 눈이다. 자물쇠를 외울 만큼 오래 들여다본 눈이기도 하다.", "여자는 문이 다 열리기 전에 옆으로 빠져나온다. 다시 닫힐지 모른다는 듯이.");

/** 비석과 기도서: 둘을 맞춰 보아야 빈 이름을 안다. */
const FOUND: Effect[] = [{ flag: "child_name" }, { xp: 100 }];
export const famplaque: Scene = {
  title: "열두 이름의 비석",
  start: [{ if: { flag: "name_carved" }, to: "done" }, { if: { flag: ["plaque_read", "child_name"] }, to: "known" }, { if: { flag: "plaque_read", not: "book_read" }, to: "again" }, { if: { flag: "plaque_read" }, to: "match" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("벽에 끼운 판에 이름이 새겨져 있다. 어른의 글씨로, 아이들의 이름을."),
        n("에드. 마라. 쌍둥이 콜과 콜린. 베스. 작은 톰. 큰 톰. 이스벨. 안나. 핀. 로리. 오웬. 열둘. 모두 같은 날짜다."),
        n("그 아래에 한 칸이 비어 있다. 틀은 팠는데 이름은 새기지 않았다."),
        v("…같은 날이야. 다 같은 날.", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "plaque_read" }, { flag: "thirteenth" }, { xp: 50 }],
      opts: [
        { text: "고개를 숙이고 예를 갖춘다.", to: "bow" },
        { text: "기도서의 이름들과 맞춰 본다.", if: { flag: "book_read", not: "child_name" }, to: "match" },
        { text: "지나간다." },
      ],
    },
    bow: { lines: [n("당신은 이름을 하나씩 소리 내어 읽는다. 읽을 때마다 관 속에서 무엇인가 돌아눕는 소리가 난다. 화난 소리가 아니다. 이불을 고쳐 덮는 소리다."), n("마지막 칸 앞에서 당신은 잠시 멈춘다. 관 옆에 기대어 있던 뼈들도 함께 멈춘 것 같다.", { not: "beat_crypt" }), n("마지막 칸 앞에서 당신은 잠시 멈춘다.", { flag: "beat_crypt" }), w("예를 아는군.", "calm", { with: "westra" })], do: [{ flag: "crypt_rest" }, { xp: 100 }] },
    match: { lines: [n("기도서의 뒷장에 적혀 있던 생일은 열셋이었다. 하나씩 지워 나간다. 에드, 마라, 콜, 콜린…"), n("하나가 남는다. 막내. 네 살. '니아.'")], do: FOUND },
    again: { lines: [n("열두 이름과 빈칸 하나. 집안의 아이들을 적어 둔 다른 기록이 있다면 맞춰 볼 수 있겠다.")], opts: [{ text: "고개를 숙이고 예를 갖춘다.", if: { not: ["crypt_rest", "crypt_out"] }, to: "bow" }, { text: "지나간다." }] },
    known: { lines: [n("열두 이름과 빈칸 하나. 이제 당신은 빈칸을 읽을 수 있다.")], opts: [{ text: "빈칸에 이름을 새긴다. '니아'.", if: { not: "name_carved" }, to: "carve" }, { text: "비워 둔다." }] },
    done: { lines: [n("열두 이름과, 비뚤게 새긴 이름 하나. 이제 빈칸은 없다.")] },
    carve: { lines: [n("칼끝으로 짧은 이름을 새긴다. 글씨는 비뚤지만 읽을 수 있다. 날짜는 비워 둔다. 아는 사람이 없다.")], do: [{ flag: "name_carved" }, { flag: "crypt_rest" }, { xp: 50 }] },
  },
};
export const fambook: Scene = {
  title: "집안의 기도서",
  start: [{ if: { flag: "book_read" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("제단의 촛농 밑에 작은 기도서가 있다. 습기에 부푼 책장이 저절로 뒷장을 편다. 집안의 생일을 적는 자리다."),
        n("해마다 다른 잉크로, 같은 손이 적었다. 에드, 마라, 콜과 콜린… 마지막 줄은 글씨가 유난히 작고 둥글다. '니아. 드디어 막내. 유모가 울었음.'"),
      ],
      do: [{ flag: "book_read" }],
      opts: [
        { text: "비석의 이름들과 맞춰 본다.", if: { flag: "plaque_read" }, to: "match" },
        { text: "몇 명인지 세어 본다.", to: "count" },
        { text: "책을 덮는다." },
      ],
    },
    match: { lines: [n("비석에는 열둘, 책에는 열셋. 비석에 없는 이름은 하나다."), n("니아.")], do: FOUND },
    count: { lines: [n("열셋이다. 누군가는 열둘에서 멈추고 마는 셈이, 여기서는 끝까지 간다.")], do: [{ flag: "thirteenth" }] },
    again: { lines: [n("'니아. 드디어 막내. 유모가 울었음.' 몇 번을 읽어도 같은 줄이다.")], opts: [{ text: "비석의 이름들과 맞춰 본다.", if: { flag: "plaque_read", not: "child_name" }, to: "match" }, { text: "책을 덮는다." }] },
  },
};
export const tombrob: Scene = {
  title: "트레센다의 관",
  start: [{ if: { not: "tomb_open" }, to: "open" }],
  beats: {
    open: {
      lines: [n("뚜껑이 한 뼘쯤 밀려 있는 관이다. 틈으로 금붙이가 희미하게 빛난다."), n("관 옆에 기대앉은 뼈는 칼자루에 손을 얹고 있다.", { not: "beat_crypt" })],
      opts: [
        { text: "뚜껑을 밀고 꺼낸다.", if: { flag: "beat_crypt", not: "crypt_rest" }, to: "take" },
        { text: "뚜껑을 밀고 꺼낸다.", if: { not: ["crypt_rest", "beat_crypt"] }, do: [{ flag: "crypt_out" }], to: "take" },
        { text: "뚜껑을 밀고 꺼낸다.", if: { flag: "crypt_rest" }, to: "take" },
        { text: "뚜껑을 바로 닫아 준다.", to: "shut" },
        { text: "그냥 둔다." },
      ],
    },
    take: { lines: [n("금반지, 은잔, 색 바랜 리본."), n("당신의 손이 관에서 나오는 순간, 기대앉은 뼈가 고개를 든다.", { not: "beat_crypt" }), n("뼈는 급하지 않다. 오랜만에 할 일이 생긴 사람처럼 천천히 일어선다.", { flag: "crypt_out" }), n("뼈는 당신을 보고, 다시 고개를 숙인다. 이미 예를 받은 뒤다. 그래도 당신은 뒷목이 서늘하다.", { not: ["crypt_out", "beat_crypt"] }), s("…되돌려 놓으실 생각은 없으십니까.", "sad", { with: "surina" }), c("리본은 두고 와. 리본은 아니야.", "sad", { with: "cora" })], do: [{ flag: "tomb_open" }, { flag: "tomb_took" }, { gold: 45 }, { item: "wardring" }] },
    shut: { lines: [n("돌이 제자리를 찾는 묵직한 소리."), n("관 옆의 뼈가 칼자루에서 손을 내린다. 처음부터 그랬는지도 모른다.", { not: "beat_crypt" })], do: [{ flag: "tomb_open" }, { flag: "crypt_rest" }, { xp: 75 }] },
  },
};

// ---- 측량사의 책상

export const draftdesk: Scene = {
  title: "측량사의 책상",
  start: [{ if: { flag: "desk_read", here: "hester" }, to: "watched" }, { if: { flag: "desk_read", not: "desk_took" }, to: "again" }, { if: { not: "desk_read" }, to: "open" }],
  beats: {
    open: {
      lines: [
        n("문의 도면이다. 정면, 옆면, 자른 면. 숫자가 개미처럼 기어다닌다. 귀퉁이마다 '일곱 배'라고 적혀 있다."),
        n("도면 위에 사과 껍질이 한 줄로 길게 놓여 있다. 한 번도 끊기지 않았고, 아직 마르지 않았다."),
        k("같은 솜씨야. 끊지 않고 깎는 사람.", "blink", { with: "callista" }),
        he("눈으로만 보세요.", "calm", { here: "hester" }),
      ],
      do: [{ flag: "desk_read" }, { flag: "peel_seen" }, { flag: "door_model" }, { flag: "mine_door" }, { xp: 50 }],
      opts: [
        { text: "서랍을 슬쩍 연다.", if: { here: "hester" }, check: { skill: "손재주", dc: 15, ok: "palm", no: "caught", react: { cora: [["못 봤어. 나도 못 봤어. 진짜 잘했어.", "surprise"], ["소매가 너무 넓었어!", "shout"]] } } },
        { text: "서랍을 연다.", if: { none: "hester" }, to: "free" },
        { text: "그대로 둔다." },
      ],
    },
    watched: { lines: [he("그 도면은 아까도 거기 있었고, 지금도 거기 있죠.", "blink")] },
    again: { lines: [n("도면과 사과 껍질. 서랍은 닫혀 있다.")], opts: [{ text: "서랍을 연다.", to: "free" }, { text: "그대로 둔다." }] },
    palm: { lines: [n("그녀가 자의 눈금을 읽는 동안, 당신의 손이 서랍에 들어갔다 나온다. 반지 하나와 접힌 쪽지 하나.")], do: [{ flag: "desk_took" }], to: "note" },
    free: { lines: [n("서랍에는 자가 크기대로 놓여 있고, 맨 안쪽에 반지와 접힌 쪽지가 있다.")], do: [{ flag: "desk_took" }], to: "note" },
    note: { lines: [n("쪽지는 짧다. '성의 정문에서는 이것을 보이거나, 내 이름 대신 사과를 대시오.' 붉은 봉랍에 반지 자국이 찍혀 있다."), n("반지의 붉은 돌은 손때가 묻지 않았다. 빌려준 것이지, 준 것이 아니다.", { not: "hester_turned" })], do: [{ flag: "hester_ring" }, { flag: "apple_word" }, { flag: "noble_hint" }, { xp: 100 }] },
    caught: { lines: [n("자가 당신의 손등을 짚는다. 아프지 않게, 정확하게."), he("손가락 다섯. 하나도 빼지 않고 돌아가실 기회였는데요.", "sad")], do: [{ rouse: "study" }] },
  },
};
export const cloakpeg: Scene = {
  title: "망토 걸이",
  start: [{ if: { not: ["cloak_worn", "manor_free"] }, to: "open" }],
  beats: {
    open: { lines: [n("붉은 망토가 여섯 벌 걸려 있다. 못은 아홉 개다. 망토마다 안쪽에 이름이 적혀 있는데, 둘은 줄을 그어 지웠다.")], opts: [{ text: "지워진 이름의 망토를 걸친다.", to: "wear" }, { text: "건드리지 않는다." }] },
    wear: { lines: [n("남의 냄새가 난다. 연기와 술, 그리고 약간의 겁. 이 밑에서는 얼굴보다 망토를 먼저 본다. 뛰거나 무기를 들지만 않으면 될 것이다."), c("빨간색 안 어울린다, 너. 나는 어울리고.", "wink", { with: "cora" }), v("나는 반만 가려지는데. 아래쪽 반.", "laugh", { with: "vistra" })], do: [{ garb: "cloak" }, { flag: "cloak_worn" }, { xp: 50 }] },
  },
};

// ---- 저수조

export const spillway: Scene = {
  title: "녹슨 수문",
  start: [{ if: { not: "spill_open" }, to: "open" }],
  beats: {
    open: {
      lines: [
        n("사람 키만 한 물레바퀴가 벽에 달려 있다. 사슬은 물속으로 들어가 남쪽 벽의 수문까지 이어진다. 수문 너머는 턱이고, 턱 아래에서 삽질 소리가 올라온다."),
        n("아래에는 끌려온 사람이 아직 있다. 물은 사람을 가리지 않는다.", { not: ["obb_free", "obb_dead"], flag: "miners_hint" }),
      ],
      opts: [
        { text: "바퀴를 돌려 수문을 연다.", check: { skill: "운동", dc: 11, ok: "turn", no: "rust", react: { surina: [["전원, 난간에서 물러서십시오!", "shout"], ["둘이서 하면 됩니다. 신호를 주십시오.", "calm"]], vistra: [["간다아!", "laugh"], ["이백 년 된 녹이야. 나보다 고집 세네.", "blink"]] } } },
        { text: "사슬의 못을 뽑는다.", check: { skill: "손재주", dc: 13, ok: "turn", no: "rust", react: { cora: [["손목 쓰는 거 봐. 누구한테 배웠어?", "wink"], ["녹은 못 이겨. 녹은 진짜 못 이겨.", "blink"]], roywyn: [["지렛점을 정확히 골랐어!", "smile"], ["이론상으로는 빠졌어. 이론상으로는.", "blink"]] } } },
        { text: "두고 간다." },
      ],
    },
    turn: { lines: [n("녹이 비명을 지르고, 사슬이 한 칸씩 올라온다. 물이 처음에는 망설인다. 그러다 길을 기억해 낸다."), n("발밑의 돌이 떤다.")], do: [{ flag: "spill_open" }, { xp: 100 }] },
    rust: { lines: [n("바퀴가 반 뼘 움직이고 멈춘다. 손바닥에 붉은 녹이 남는다. 다른 방법이 있을지도 모른다.")] },
  },
};
export const littleshoe: Scene = {
  title: "물길의 신발",
  start: [{ if: { not: "shoe_found" }, to: "open" }],
  beats: {
    open: {
      lines: [
        n("물길의 쇠살 사이에 작은 것이 걸려 있다. 뜨개 신발 한 짝. 어른의 손가락 세 개가 들어갈 만한 크기다."),
        n("쇠살은 안쪽에서 바깥쪽으로 휘어 있다. 아주 작은 누군가가, 아주 오래전에, 이리로 빠져나갔다."),
        ro("나갔네. …나갔어.", "smile", { with: "rowan" }),
        a("작은 발이 먼저, 그다음이 머리. 무서웠을 텐데 뒤로 가지 않았다.", "calm", { with: "naivara" }),
      ],
      do: [{ flag: "shoe_found" }, { xp: 75 }],
    },
  },
};

// ---- 옛 문

/** 버팀목 둘이 함께 넘어간다. 무너지는 것은 works.ts의 sag가 맡는다. */
const BURY: Effect[] = [{ clear: "door_left" }, { flag: "shore_w" }, { flag: "shore_e" }, { xp: 200 }];

export const olddoor: Scene = {
  title: "옛 광산길의 문",
  start: [{ if: { flag: "door_buried" }, to: "buried" }, { if: { flag: "olddoor_open" }, to: "ajar" }, { if: { flag: "door_seen" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("문의 높이는 사람 키의 한 배 반. 이음매가 없다. 돌을 깎았다기보다 돌의 생각을 깎아 낸 것 같다. 망치와 물결 무늬가 테두리를 돌고, 한가운데에 손바닥 자국이 하나 있다."),
        n("고블린의 굴 끝에서 본 벽과 같은 무늬다. 같은 손이다.", { flag: "saw_dwarfwall" }),
        n("자국은 드워프의 것보다 크고, 사람의 것보다 넓다. 그런데 손을 가까이 가져가면 꼭 맞을 것 같다. 누구의 손이든.", { not: "saw_dwarfwall" }),
        ob("저거다. 난 등 돌리고 있으마.", "sad", { here: "obb" }),
      ],
      do: [{ flag: "door_seen" }, { flag: "mine_door" }, { xp: 100 }],
      to: "ask",
    },
    again: { lines: [n("문은 여전히 닫혀 있다. 닫혀 있는 것이 이 문의 일이고, 이백 년 동안 한 번도 게으름을 피우지 않았다.")], to: "ask" },
    ask: {
      lines: [n("귀를 대면 멀리서 파도 소리가 난다. 여기서 바다까지는 나흘 길이다.")],
      opts: [
        { text: "손바닥 자국에 손을 댄다.", once: true, to: "mine" },
        { text: "로완에게 손을 대 보라고 한다.", if: { with: "rowan", not: "door_rowan" }, to: "rowan" },
        { text: "탈리스에게 손을 대 보라고 한다.", if: { with: "tallis", not: "door_tallis" }, to: "tallis" },
        { text: "로이윈의 도면과 맞춰 본다.", if: { with: "roywyn", not: "door_roywyn" }, to: "roywyn" },
        { text: "이 문을 어떻게 할지 정한다.", if: { not: "door_left" }, to: "decide" },
        { text: "역시 묻는 게 낫겠다.", if: { flag: "door_left" }, to: "bury" },
        { text: "물러선다." },
        { text: "손을 대고, 무엇 때문에 왔는지를 말한다.", if: { flag: "door_secret" }, to: "why" },
        { text: "마법사들의 책에서 읽은 대로, 까닭을 말한다.", if: { flag: "door_text", not: "door_secret" }, to: "why" },
      ],
    },
    why: {
      lines: [
        n("당신은 손을 대고 말한다. 멋진 말은 아니다. 여기까지 왜 왔는지, 무엇을 보고 싶은지. 그대로."),
        n("책장을 넘기던 것이 멈춘다. 읽던 자리를 찾은 듯이."),
        n("이음매가 없던 돌에 이음매가 생긴다. 빛이 한 바퀴 돌고, 문은 소리 없이 한 뼘 물러난다. 파도 소리가 밀려든다."),
        t("…저는 밤마다 '열려라'라고만 했어요. 왜 왔는지는, 한 번도.", "sad", { with: "tallis" }),
        r("기록! 기록해야 돼! '피 아님. 이유임.' 밑줄 두 개!", "laugh", { with: "roywyn" }),
        ob("난 안 봤다. 난 아무것도 못 봤어. …열렸냐?", "surprise", { here: "obb" }),
      ],
      do: [{ flag: "olddoor_open" }, { flag: "door_lit" }, { flag: "door_why" }, { flag: "mine_word" }, { xp: 400 }],
    },
    ajar: {
      lines: [n("문은 한 뼘 열린 채다. 틈으로 젖은 바람이 드나든다. 버팀목 둘이 그 앞의 천장을 받치고 있다.")],
      opts: [{ text: "그래도 이 길은 묻는 게 낫겠다.", to: "bury" }, { text: "그대로 둔다." }],
    },
    mine: {
      lines: [
        n("돌은 차갑지 않다. 손바닥이 닿은 자리에서 무엇인가 당신을 읽는다. 책장을 넘기듯, 급하지 않게."),
        n("망치 소리가 들린다. 당신의 조상 가운데 누군가가, 이 소리를 들으며 잠든 적이 있다.", { race: ["dwarf"] }),
        n("오래된 노래의 첫 음이 들린다. 다음 음은 오지 않는다. 당신이 부를 차례인 것 같다.", { cls: ["bard"] }),
        n("피가 잠깐 뜨거워진다. 문이 알아본 것은 당신이 아니라, 당신 안에서 타는 것이다.", { cls: ["sorcerer", "warlock"] }),
        n("그러고는 책을 덮는다. 문은 열리지 않는다. 거절도 아니다. '아직'에 가깝다."),
      ],
      do: [{ flag: "door_touched" }, { xp: 75 }],
      to: "ask",
    },
    rowan: {
      lines: [
        ro("…나 이런 거 싫어. 손 대면 다들 내 얼굴을 보잖아.", "sad"),
        n("그래도 그녀는 소매를 걷는다. 손이 닿는다."),
        n("무늬를 따라 빛이 돈다. 물결이 한 바퀴, 망치가 한 번. 온 굴이 숨을 들이쉬고, 멈춘다. 그리고 문은 열리지 않는다."),
        r("빛났어! 근데 안 열렸어! 왜지? 반만 맞은 건가? 아니면 맞는데 싫은 건가?", "surprise", { with: "roywyn" }),
        w("…왕의 피라면 열렸겠지. 아니라면 빛나지도 않았을 테고.", "sad", { with: "westra" }),
        gu("이 사람은 촛불도 저렇게 켭니다. 문이 본 것이 피인지 불인지는 저도 모르겠습니다.", "calm", { with: "gureum" }),
        ro("봐. 또 '모르겠다'야. 난 평생 이 대답만 들어.", "smile"),
      ],
      do: [{ flag: "door_rowan" }, { flag: "door_lit" }, { xp: 150 }],
      to: "ask",
    },
    tallis: {
      lines: [
        t("밤마다 했던 거예요. 하지만 누가 옆에 있는 건 처음이네요."),
        n("손이 닿자 그녀의 숨이 하얗게 언다. 왼쪽 눈이, 그녀의 것이 아닌 방향을 본다."),
        n("'늦었다.' 누구의 입도 움직이지 않았다. '문 너머에 이미 누가 있다.'"),
        t("…처음 듣는 말이에요. 뒤의 거요.", "surprise"),
        s("이백 년 동안 닫힌 문 너머에, 누가 말입니까.", "fight", { with: "surina" }),
        t("그분이 무서워하시는 것 같아요. 그런 게 있을 줄은 몰랐어요.", "sad"),
      ],
      do: [{ flag: "door_tallis" }, { flag: "door_voice" }, { flag: "tallis_trust" }, { xp: 150 }],
      to: "ask",
    },
    roywyn: { lines: [r("잠깐, 잠깐, 잠깐. 손 말고 자. 자 줘. 아니, 끈!", "laugh"), n("그녀는 문의 높이와 자국의 너비를 끈으로 재고, 이로 매듭을 짓고, 곱하고, 웃는다."), r("이건 연습용이야! 대장장이가 제자한테 시키는 거. '작게 먼저 만들어 봐.' 그러니까 진짜 문도 여는 법이 같다는 뜻이고, 그 '여는 법'은… 열쇠 구멍이 아니라 손바닥이고…", "surprise"), r("손바닥을 '읽는' 거야. 뭘 읽는지는 몰라. 피라고 썼는데, 음, 그건 취소할래.", "calm")], do: [{ flag: "door_roywyn" }, { flag: "door_model" }, { flag: "door_secret" }, { xp: 125 }], to: "ask" },
    decide: {
      lines: [
        n("이 문은 산속의 진짜 문으로 가는 길이고, 진짜 문을 여는 연습장이다. 귀족은 이것을 찾느라 마을 하나를 눌러 두었다."),
        n("문 앞의 천장은 버팀목 둘이 받치고 있다. 둘 다 부러지면 길은 다시 묻힌다. 저택의 한쪽도 함께 내려앉을 것이다."),
      ],
      opts: [
        { text: "묻는다. 버팀목을 쓰러뜨린다.", to: "bury" },
        { text: "남겨 둔다. 언젠가 이 길이 필요할 것이다.", to: "leave" },
        { text: "아직 정하지 않는다.", to: "ask" },
      ],
    },
    bury: {
      lines: [
        n("당신은 첫 번째 버팀목에 밧줄을 건다."),
        n("삽을 든 늙은 드워프가 아직 여기 있다.", { here: "obb" }),
        ob("잠깐! 난 아직 이쪽이다! …됐다, 뛰마. 뛰는 거 오랜만이군.", "surprise", { here: "obb" }),
        t("그분이 화내실 거예요. …괜찮아요. 해 주세요.", "sad", { with: "tallis" }),
        r("도면은 있어. 도면은 있으니까. 괜찮아. 안 괜찮아. 해.", "sad", { with: "roywyn" }),
      ],
      do: [{ flag: "door_choice" }],
      opts: [{ text: "당긴다. 그리고 뛴다.", if: { none: "obb" }, to: "pull" }, { text: "늙은 드워프를 붙잡고, 당기고, 뛴다.", if: { here: "obb" }, to: "drag" }, { text: "밧줄을 푼다.", to: "untie" }],
    },
    pull: { lines: [n("나무가 우는 소리. 돌이 따라 우는 소리.")], do: BURY },
    untie: { lines: [n("밧줄을 푼다. 버팀목이 한숨을 쉬는 것 같다. 나무도 한숨을 쉴 수 있다면.")] },
    drag: { lines: [n("당신은 한 손으로 밧줄을, 한 손으로 늙은 드워프의 허리띠를 잡는다. 나무가 우는 소리. 돌이 따라 우는 소리. 그는 뛰면서 줄곧 증조할아버지께 뭐라고 중얼거린다.")], do: [{ flag: "obb_free" }, { off: "obb" }, ...BURY] },
    leave: { lines: [n("당신은 문을 그대로 둔다. 길이 하나 남는다. 이 길을 아는 사람이 당신만은 아니다."), n("돌아서는 등 뒤에서 파도 소리가 조금 커진 것 같다.")], do: [{ flag: "door_left" }, { flag: "door_choice" }, { xp: 150 }] },
    buried: { lines: [n("흙과 돌이 문을 다시 덮었다. 손을 대면 희미하게 따뜻하다. 파도 소리는 이제 들리지 않는다.")] },
  },
};

// ---- 위에서: 드나드는 길목과 돌아온 뒤

/** 동쪽 산길의 통나무. */
export const eastlogs: Scene = {
  title: "길을 막은 통나무",
  start: [{ if: { flag: "logs_open" }, to: "clear" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("통나무 열둘을 사슬로 엮어 길을 막았다. 그 뒤로 비탈에 굴이 하나 입을 벌리고 있다. 바큇자국은 굴로 들어갔다가 더 깊게 파여 나온다. 무언가 무거운 것을 실어 내는 중이다."), n("흙이다. 땅속에서 막 나온, 젖은 흙.")],
      do: [{ flag: "mine_watch" }, { flag: "cart_hint" }],
      opts: [
        { text: "통나무를 밀어 치운다.", check: { skill: "운동", dc: 13, adv: { with: "surina" }, ok: "push", no: "stuck", react: { surina: [["하나, 둘. …길이 열렸습니다.", "smile"], ["숨을 맞춥시다. 다시.", "calm"]], vistra: [["영차! 팔 두께는 내가 이겼다!", "laugh"], ["허리! 허리로 들어야지!", "shout"]] } } },
        { text: "사슬의 못을 뽑아 굴러가게 한다.", check: { skill: "손재주", dc: 12, ok: "push", no: "stuck", react: { cora: [["비켜, 비켜! 굴러간다!", "laugh"], ["못이 휘었네. 새로 박은 놈이 꼼꼼했어.", "blink"]], surina: [["길이 열렸습니다.", "calm"], ["다른 방법도 있을 것입니다.", "calm"]] } } },
        { text: "천막촌의 그룬에게 도움을 청한다.", if: { flag: "grun_fed", not: "grun_dead" }, to: "grun" },
        { text: "불을 놓는다.", if: { cls: ["wizard", "sorcerer", "warlock"] }, to: "burn" },
        { text: "하나씩 끌어낸다. 한나절은 걸릴 것이다.", to: "haul" },
        { text: "그냥 둔다." },
      ],
    },
    burn: { lines: [n("마른 껍질부터 붙는다. 불은 서두르지 않고 열둘을 차례로 먹는다. 사슬만 남아 재 위에 눕는다."), n("연기의 절반은 하늘로, 절반은 굴속으로 들어간다. 안쪽 어딘가에서 말이 한 번 운다.")], do: [{ flag: "logs_open" }, { xp: 50 }] },
    haul: { lines: [n("첫 통나무를 끌어내는 데 한참. 둘째는 더 오래. 여섯째부터는 세지 않는다."), n("해가 한 뼘 넘게 기울고서야 사람 하나 지나갈 틈이 난다. 손바닥은 다 벗겨졌다.")], do: [{ flag: "logs_open" }, { wear: 0.3 }, { xp: 50 }] },
    push: { lines: [n("맨 아래의 하나가 구르고, 나머지가 따라 구른다. 통나무들이 도랑으로 쏟아지며 천둥 같은 소리를 낸다. 산이 잠깐 이쪽을 본 것 같다.")], do: [{ flag: "logs_open" }, { xp: 75 }] },
    grun: { lines: [n("그룬은 묻지도 않고 곡괭이를 들고 온다. 뒤로 다섯이 따라온다. 통나무는 밥 한 끼 먹는 시간 만에 땔감이 된다."), n("'빚은 갚았다'고 그룬이 말한다. 그러고는 굴을 한참 들여다본다. '저기 우리 애들이 셋 들어갔다.'")], do: [{ flag: "logs_open" }, { flag: "miners_hint" }, { xp: 100 }] },
    stuck: { lines: [n("통나무는 꿈쩍도 하지 않는다. 막은 놈들이 일을 제대로 했다. 꼭 이런 일만 제대로 한다.")] },
    clear: { lines: [n("치운 통나무가 도랑에 쌓여 있다. 굴은 열려 있고, 안에서 말 냄새가 난다.")] },
  },
};
