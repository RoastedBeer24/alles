// 파도 메아리 동굴에서 살피는 물건 (docs/act1/mine.md): 갈림목의 손잡이, 납이 든 함, 거울, 봉인의 문, 죽은 이들의 종, 못 무더기, 물레방아, 별 조각.
// 굴려야만 열리는 것은 없다. 판정에 져도 돌아가거나 값을 치르는 길이 하나씩 남는다.

import { n, voice } from "./say";
import type { Scene } from "./types";

const b = voice("brina");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana"), vo = voice("vola");

const points = (title: string, flag: string, off: string, on: string): Scene => ({
  title,
  start: [{ if: { flag }, to: "on" }, { to: "off" }],
  beats: {
    off: { lines: [n(`기름이 아직 묻어 있는 손잡이다. 지금 레일은 ${off} 이어져 있다.`)], opts: [{ text: `손잡이를 당겨 ${on} 잇는다.`, do: [{ flag }], to: "clack" }, { text: "그대로 둔다." }] },
    on: { lines: [n(`지금 레일은 ${on} 이어져 있다.`)], opts: [{ text: `손잡이를 밀어 ${off} 잇는다.`, do: [{ clear: flag }], to: "clack" }, { text: "그대로 둔다." }] },
    clack: { lines: [n("철컥. 레일이 옆으로 한 뼘 물러난다. 그 소리가 굴을 따라 멀리까지 갔다가, 조금 늦게 돌아온다.")] },
  },
});
export const campswitch = points("야영지의 갈림목", "sw_camp", "동쪽 갱도로", "서쪽 갱도로");
export const forkswitch = points("서쪽의 갈림목", "sw_fork", "북쪽 마법사들의 방으로", "메아리 홀로");

/** 귀족의 짐마차에 실린 함: 용병들의 나머지 반. */
export const noblewagon: Scene = {
  title: "짐마차의 함",
  start: [{ if: { flag: "pay_lead" }, to: "seen" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("짐마차에 쇠테를 두른 함이 실려 있다. 자물쇠에 붉은 봉랍이 찍혀 있고, 옆면에 '열둘 · 나머지 반'이라고 적혀 있다."), s("골짜기에서 본 함과 같은 목수의 솜씨입니다.", "calm", { with: "surina", flag: "lead_seen" })],
      opts: [
        { text: "요리사의 열쇠로 연다.", if: { flag: "dill_key" }, to: "inside" },
        { text: "파도가 울릴 때를 기다려 경첩을 내리친다.", to: "wave" },
        { text: "자물쇠를 딴다.", check: { skill: "손재주", dc: 15, ok: "inside", no: "stuck", react: { cora: [["또 싸구려 경첩. 이 집 부자는 배우질 않네.", "smile"], ["…봉랍이 구멍을 막았어. 치사해.", "blink"]] } } },
        { text: "그냥 둔다." },
      ],
    },
    stuck: { lines: [n("봉랍이 열쇠 구멍 안까지 흘러 굳었다. 부수면 되겠지만, 여기서는 시끄러운 게 문제다. 다만 이 동굴에는 때마다 그보다 더 시끄러운 소리가 온다.")], to: "open" },
    wave: { lines: [n("물이 못으로 빠져나가고, 횃불이 눕는다. 하나. 둘. 울림에 맞춰 내리친다."), n("불가의 용병 하나가 고개를 들었다가, 파도 쪽을 보고 도로 숙인다.", { not: "mercs_gone" })], to: "inside" },
    inside: { lines: [n("새 금화가 한 겹. 그 밑은 납이다. 금칠조차 가장자리는 빼먹었다."), n("뚜껑 안쪽에 같은 글씨가 있다. '무게는 묻지 말 것.'"), v("이 사람들 불쌍해. 나쁜 사람들인데 불쌍해. 그게 제일 싫어.", "sad", { with: "vistra" })], do: [{ flag: "pay_lead" }, { flag: "mercs_doubt" }, { flag: "lead_known" }, { xp: 200 }], to: "seen" },
    seen: { lines: [n("납덩이가 줄을 맞춰 누워 있다. 한 줄에 열둘씩.")], opts: [{ text: "위에 깔린 금화를 챙긴다.", if: { not: "pay_gold" }, do: [{ gold: 60 }, { flag: "pay_gold" }] }, { text: "덮어 둔다." }] },
  },
};

/** 문 뒤에 숨긴 거울과 불기름. */
export const ritemirror: Scene = {
  title: "거울 뒤쪽",
  start: [{ if: { flag: "mirror_broken" }, to: "broken" }, { if: { flag: "rite_trick" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("검은 천을 들추자 사람 키만 한 거울 두 장이 나온다. 하나는 문 쪽으로, 하나는 증인석 쪽으로 기울어 있다. 그 앞에는 불기름 단지가 있고, 단지에서 끈이 하나 나와 있다."),
        n("끈을 당기면 단지가 터지고, 빛이 거울을 돌아 문이 열린 것처럼 보일 것이다. 문은 조금도 움직이지 않은 채로."),
        k("무대 장치네. 잘 만들었어. 화가 날 만큼.", "calm", { with: "callista" }), rw("각도가 맞아! 누가 계산했지? 나 이 사람이랑 얘기하고 싶— 아니, 안 싶어. 나쁜 데 쓴 거잖아.", "sad", { with: "roywyn" }),
      ],
      do: [{ flag: "rite_trick" }, { xp: 150 }], to: "ask",
    },
    again: { lines: [n("거울 속에 거울이 있고, 그 속에 당신이 있다. 작고, 여럿이다.")], to: "ask" },
    ask: {
      lines: [n("의식은 이 두 장에 걸려 있다.", { not: "rite_over" }), n("쓸 일이 끝난 거울이다.", { flag: "rite_over" })],
      opts: [
        { text: "파도가 울릴 때 거울에 금을 낸다.", if: { not: "rite_over" }, to: "crack" },
        { text: "거울을 아주 조금 돌려 놓는다. 천장 쪽으로.", if: { not: "rite_over" }, to: "tilt" },
        { text: "천을 도로 덮는다." },
      ],
    },
    crack: { lines: [n("하나. 둘. 울림이 지나는 동안 금은 소리 없이 자란다. 천을 덮어 두면 막이 오를 때까지 아무도 모를 것이다.")], do: [{ flag: "mirror_broken" }, { xp: 100 }] },
    tilt: { lines: [n("손가락 한 마디만큼만 돌린다. 그날 사람들이 보게 될 것은 열리는 문이 아니라 종유석일 것이다."), c("금 안 가게 한 거야? 다시 팔 수 있게? …좋은데.", "smile", { with: "cora" })], do: [{ flag: "mirror_broken" }, { xp: 100 }] },
    broken: { lines: [n("천 밑의 거울은 얌전하다. 저 혼자 비밀을 하나 갖고 있다.")] },
  },
};

/** 산속의 진짜 문. */
export const sealfront: Scene = {
  title: "봉인의 문",
  start: [{ if: { flag: "seal_open" }, to: "opened" }, { if: { flag: "seal_shut" }, to: "shut" }, { if: { flag: "seal_seen" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("사람 키의 두 배. 이음매가 없다. 망치와 물결 무늬가 끝없이 되풀이되고, 한가운데에 손바닥 자국이 하나 있다. 크지도 작지도 않다. 누구의 손이든 맞을 것 같다."),
        n("저택 밑의 문과 같은 손이 만들었다. 저쪽은 연습이었고, 이쪽이 진짜다.", { flag: "door_seen" }),
        n("돌에 새긴 글이 있다. '왕의 피가 아니면 열리지 않으리.' 글씨가 무늬보다 새것이다. 나중에 누군가 덧새긴 것이다."),
        w("…이 문 앞에 서려고 서른 해를 걸었다.", "sad", { with: "westra" }),
      ],
      do: [{ flag: "seal_seen" }, { flag: "mine_door" }, { xp: 150 }], to: "ask",
    },
    again: { lines: [n("문은 기다리는 일을 잘한다.")], to: "ask" },
    ask: {
      lines: [n("귀를 대면, 저쪽에서도 누군가 귀를 대고 있는 것 같다.", { not: ["brina_out", "brina_dead"] }), n("귀를 대면 조용하다.", { flag: "brina_dead" }), n("등 뒤에서 사과 깎는 소리가 멎었다. 말리지는 않는다.", { here: "emil", not: ["rite_over"] })],
      opts: [
        { text: "손을 댄다.", once: true, to: "hand" },
        { text: "손을 대고, 왜 왔는지를 말한다.", if: { flag: "door_why" }, to: "why" },
        { text: "로완을 본다.", if: { with: "rowan" }, to: "rowan" },
        { text: "광부의 박자로 두드린다. 셋, 하나, 셋.", if: { flag: "knock_known", not: "brina_dead" }, to: "knock" },
        { text: "귀에 익은 박자로 두드린다.", tag: "드워프", if: { race: ["dwarf"], not: ["knock_known", "brina_dead"] }, to: "knock" },
        { text: "비스트라에게 두드려 보라고 한다.", if: { with: "vistra", not: ["knock_known", "brina_dead"] }, to: "vistra" },
        { text: "탈리스에게 문 너머를 봐 달라고 한다.", if: { with: "tallis", not: "tallis_seal" }, to: "tallis" },
        { text: "물러선다." },
      ],
    },
    hand: {
      lines: [
        n("저택 밑의 문보다 따뜻하다. 무엇인가 당신을 읽는다. 이번에는 책장을 넘기는 소리가 끝까지 간다.", { flag: "door_seen" }),
        n("돌인데 따뜻하다. 무엇인가 당신을 읽는다. 책장을 넘기는 듯한 소리가 손바닥 밑에서 끝까지 간다.", { not: "door_seen" }),
        n("그리고 기다린다. 무언가 말하기를 기다리는 침묵이다. 묻는 쪽이 문인지 당신인지 헷갈린다."),
      ],
      do: [{ flag: "door_why" }, { xp: 75 }], to: "ask",
    },
    why: {
      lines: [n("돌이 듣고 있다. 거짓말은 해도 될 것이다. 다만 문은 이백 년 동안 거짓말을 아주 많이 들었다.")],
      opts: [
        { text: "보러 왔다. 이것 때문에 다친 사람들이 있어서, 무엇인지는 알아야겠다.", to: "yes" },
        { text: "끝내러 왔다. 누가 이걸로 왕을 만들고 있다.", to: "yes" },
        { text: "안에 있는 사람을 데리러 왔다.", if: { flag: "brina_known" }, to: "yes" },
        { text: "힘이 필요해서 왔다.", to: "power" },
        { text: "모르겠다. 길을 따라오다 보니 여기였다.", to: "yes" },
        { text: "말하지 않는다.", to: "ask" },
      ],
    },
    power: { lines: [n("긴 침묵. 문은 열리지 않는다. 그런데 손바닥 밑이 아주 조금, 웃는 것처럼 떨린다."), n("'솔직하긴 하군.' 그런 뜻 같다. 그래도 안 된다는 뜻 같기도 하다.")], to: "why" },
    yes: { lines: [n("무늬를 따라 빛이 돈다. 물결이 한 바퀴, 망치가 한 번."), n("소리도 없이, 문이 비켜선다.")], do: [{ flag: "seal_open" }, { xp: 500 }], to: "after" },
    knock: { lines: [n("셋. 하나. 셋. '나 여기 있다.'"), n("아무 소리도 없다. 그러다 돌 저편에서, 아주 급하게, 무언가 넘어지는 소리가 난다."), n("하나. 셋. 하나."), n("빗장이 풀리는 소리는 이백 년 묵은 소리치고는 부드럽다. 누가 매일 기름을 쳤던 것처럼.")], do: [{ flag: "seal_open" }, { flag: "brina_known" }, { flag: "seal_knock" }, { xp: 500 }], to: "after" },
    vistra: { lines: [v("나? 나 광부 아닌데. 할아버지가 광부였는데. 밥 먹을 때 식탁 두드리는 버릇이 있었는데. 셋, 하나, 셋.", "blink"), n("말하는 동안 손은 이미 두드리고 있다."), v("…어.", "surprise")], do: [{ flag: "knock_known" }], to: "knock" },
    tallis: { lines: [t("그분이 저를 보낸 까닭이 이 너머에 있어요. 보고 오라고요. 그것만 하면 된다고."), n("탈리스가 눈가리개를 올리고 돌을 본다. 돌 너머를 본다."), t("푸른 게 있어요. 숨을 쉬어요. 그리고… 사람이 있어요. 작은 사람. 의자에 앉아서 이쪽을 보고 있어요.", "surprise"), t("손을 흔들어요.", "blink")], do: [{ flag: "tallis_seal" }, { flag: "brina_known" }, { flag: "door_why" }, { xp: 150 }], to: "ask" },
    rowan: {
      lines: [
        n("로완이 문을 보고, 이쪽을 보고, 다시 문을 본다."),
        ro("약속했잖아. 내가 가자고 하면 가는 거라고. …지금은 아직 '가자' 아니야. 생각 중이야.", "calm", { flag: "rowan_door_vow" }),
        ro("또 손 대 보라고 하려고 그러지. 다들 그 얼굴이야. 너도 지금 그 얼굴이야.", "sad", { not: "rowan_door_vow" }),
        gu("대지 않아도 됩니다. 문은 문이고, 로완은 로완입니다.", "calm", { with: "gureum" }),
      ],
      opts: [
        { text: "네가 정해. 어느 쪽이든 나는 옆에 있어.", to: "choose" },
        { text: "안 대도 돼. 다른 길로 들어가자.", to: "refuse" },
        { text: "대 봐. 다들 그걸 알고 싶어 해.", to: "pushed" },
      ],
    },
    pushed: { lines: [ro("응. 다들.", "sad"), n("로완이 손을 주머니에 넣는다. 그 속에서 주먹을 쥐는 것이 보인다."), ro("나는 안 궁금해. 그러니까 싫어.", "fight")], do: [{ flag: "rowan_pushed" }, { flag: "rowan_sore" }], to: "ask" },
    refuse: { lines: [ro("…진짜?", "surprise"), n("로완이 문을 등지고 선다. 처음으로."), ro("그럼 창문으로 들어가자. 나 창문 좋아해. 창문은 아무것도 안 물어봐.", "laugh")], do: [{ flag: "rowan_refused" }, { flag: "rowan_trust" }, { xp: 200 }], to: "ask" },
    choose: {
      lines: [
        ro("그 말이 제일 무서운 거 알아? 정하라는 거.", "sad"), n("로완이 소매를 걷는다. 팔꿈치까지. 불을 다루는 사람의 버릇이다."),
        ro("가자.", "calm"),
        n("손이 닿는다. 빛이 돈다. 물결이 한 바퀴, 망치가 한 번. 온 산이 숨을 들이쉬고, 이번에는, 내쉰다."),
        w("…폐하, 라고 부르지 않겠다. 부르지 말라는 얼굴이다.", "calm", { with: "westra" }),
        rw("피? 마법? 마음? 문의 기분? 가설이 넷인데 넷 다 맞아! 이런 게 어딨어!", "laugh", { with: "roywyn" }),
        ro("왜 열렸는지는 몰라. 근데 연 건 나야.", "smile"),
      ],
      do: [{ flag: "seal_open" }, { flag: "rowan_door" }, { flag: "rowan_trust" }, { xp: 700 }], to: "after",
    },
    after: { lines: [n("문 안쪽에서 푸른빛이 새어 나온다. 숨을 쉬듯 밝아졌다가, 어두워진다."), b("들어올 거면 들어와. 불 식는다.", "calm", { here: "brina" })] },
    opened: { lines: [n("문은 열려 있다. 열린 문은 그냥 문이다.")] },
    shut: { lines: [n("문은 다시 닫혔다. 이번에 닫은 사람은 당신이다."), n("귀를 대면 저쪽에서 누군가 콧노래를 부른다. 셋, 하나, 셋의 박자다.", { not: ["brina_out", "brina_dead"] })] },
  },
};

/** 막사의 교대표와 종. 이름을 부르고 종을 치면 이백 년 전의 교대가 끝난다. */
export const deadroster: Scene = {
  title: "마지막 교대표",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("돌판에 이름이 두 줄로 새겨져 있다. 왼쪽 줄에는 모두 빗금이 있고, 오른쪽 줄에는 하나도 없다. 오른쪽이 밤 교대다."), n("맨 밑에 분필로 적혀 있다. '교대는 언제 와?' 글씨가 날마다 조금씩 다르게, 여러 번 덧쓰였다.")],
      opts: [{ text: "오른쪽 줄의 이름을 외운다.", if: { not: "dead_names" }, to: "learn" }, { text: "묵묵히 읽는다." }],
    },
    learn: { lines: [n("토림. 그레타. 던. 오스크. 획이 떨어져 읽을 수 없는 이름도 하나. 그 자리도 외워 둔다."), gu("이름을 부르는 일은 향을 피우는 일과 같습니다.", "sad", { with: "gureum" })], do: [{ flag: "dead_names" }, { xp: 75 }] },
  },
};
export const deadbell: Scene = {
  title: "교대의 종",
  start: [{ if: { not: "dead_rest" }, to: "open" }],
  beats: {
    open: {
      lines: [n("손바닥만 한 청동 종이다. 끈은 삭았지만 추는 성하다. 종 밑에 새겨져 있다. '이름을 부르고, 치고, 쉰다.'"), n("귀에 물소리와 함께 말소리가 섞인다. '교대는?'", { flag: "dead_word" })],
      opts: [
        { text: "그냥 친다.", if: { not: "bell_rang" }, to: "plain" },
        { text: "밤 교대의 이름을 부르고, 친다.", if: { flag: "dead_names" }, to: "rest" },
        { text: "건드리지 않는다." },
      ],
    },
    plain: { lines: [n("맑은 소리가 굴을 돈다. 침상의 뼈들이 고개를 든다. 무언가를 기다리는 것처럼. 그리고 기다리던 것이 오지 않자, 도로 눕는다."), n("종만으로는 모자란 모양이다. 무엇을 빠뜨렸는지는 옆의 돌판에 적혀 있을 것 같다.")], do: [{ flag: "bell_rang" }] },
    rest: {
      lines: [
        n("이름을 하나씩 부른다. 부를 때마다 어둠 속에서 뼈 하나가 자세를 바로 한다. 획이 떨어진 자리에서도 잠깐 숨을 쉰다."),
        n("종을 친다."), n("'…수고.' 누가 말했는지는 모른다. 여럿이었다. 투구를 벗는 소리가 하나둘 나고, 그다음은 조용하다."),
        n("홀 건너편에서 도끼가 떨어지는 소리가 난다. 싸울 상대가 돌아가 버린 것이다. 이백 년 만에."),
        vo("끝났대. 형제들, 끝났대. 집에 가.", "sad", { with: "vola" }), a("흙은 이런 것을 오래 기억한다. 오늘 것도 기억할 것이다.", "calm", { with: "naivara" }),
      ],
      do: [{ flag: "dead_rest" }, { flag: "bell_rang" }, { xp: 700 }],
    },
  },
};
/** 광부의 투구. */
export const deadhelms: Scene = {
  title: "광부의 투구",
  start: [{ if: { not: ["pact_delvers", "dead_rest"] }, to: "open" }],
  beats: {
    open: {
      lines: [n("선반에 투구가 다섯. 이마마다 작은 등이 달렸다. 기름은 말랐는데, 손을 대면 하나씩 희미하게 켜진다."), n("이것을 쓰면 광부들은 고개를 끄덕일 것이다. 오크들은 그러지 않을 것이다.", { flag: "helm_word" })],
      opts: [{ text: "일행 수만큼 쓴다.", to: "wear" }, { text: "그대로 둔다." }],
    },
    wear: { lines: [n("차갑고, 조금 크고, 이상하게 든든하다. 등불이 켜진 채 꺼지지 않는다."), v("나 할아버지 같다. 할아버지다. 영차.", "laugh", { with: "vistra" }), n("침상의 뼈 하나가 당신을 보고, 고개를 끄덕이고, 옆으로 조금 비켜 눕는다. 자리를 내주는 모양이다.")], do: [{ flag: "pact_delvers" }, { xp: 100 }] },
  },
};

/** 녹벌레 굴의 못 무더기. */
export const rustscrap: Scene = {
  title: "먹다 만 쇠붙이",
  start: [{ if: { flag: "rust_lured" }, to: "led" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("반쯤 먹힌 레일, 빵처럼 부스러지는 투구. 그 사이에 못이 한 통 남아 있다. 아껴 두는 모양이다."), n("더듬이 넷이 허리춤을 향한다. 무기가 있는 쪽이다."), re("배고픈 거야. 나쁜 게 아니라. 천천히 움직여.", "calm", { with: "reshana" })],
      opts: [
        { text: "못을 한 줌 쥐고 흘리며 걷는다.", to: "lure" },
        { text: "손바닥에 못을 올려 내민다.", check: { skill: "조련", dc: 13, adv: { with: "reshana" }, ok: "tame", no: "bite", react: { reshana: [["봐. 인사한 거야.", "smile"], ["손 말고 못만 먹으라고 했는데.", "blink"]], vola: [["귀엽네. 하나 데려가.", "laugh"], ["성질은 염소네.", "smile"]] } } },
        { text: "물러난다." },
      ],
    },
    lure: { lines: [n("딸각. 못 하나. 바스락. 더듬이가 따라온다. 딸각. 이제 쇠붙이가 있는 데로 데려가기만 하면 된다. 문이든, 창살이든, 갑옷이든.")], do: [{ flag: "rust_lured" }, { flag: "pact_rust" }, { xp: 100 }] },
    tame: { lines: [n("혀가 손바닥을 훑는다. 못만 없어지고 손은 남았다. 커다란 머리가 무릎에 툭 닿는다."), n("이제 어디든 따라올 모양이다. 다만 쇠붙이가 보이면 당신을 잊을 것이다.")], do: [{ flag: "rust_lured" }, { flag: "pact_rust" }, { flag: "rust_friend" }, { xp: 200 }] },
    bite: { lines: [n("혀가 못과 함께 소매의 단추를 가져간다. 놀라 물러서자 벌레도 놀라 물러선다. 싸우자는 것은 아닌 듯하다. 못은 아직 통에 많다.")], do: [{ wear: 0.05 }], to: "open" },
    led: { lines: [n("통이 비었다. 바닥에 작은 이빨 자국이 있다.")], opts: [{ text: "흘리던 못을 모두 쏟아 놓고 간다.", do: [{ clear: "rust_lured" }], to: "left" }, { text: "계속 데리고 다닌다." }] },
    left: { lines: [n("벌레들이 못 위에 엎드린다. 배가 부른 짐승의 소리를 낸다. 한동안은 여기 있을 것이다.")] },
  },
};

/** 물레방아의 톱니. */
export const wheelgear: Scene = {
  title: "풀무의 톱니",
  start: [{ if: { flag: "fan_stopped" }, to: "still" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("물이 바퀴를 돌리고, 바퀴가 톱니를 돌리고, 톱니가 서쪽 굴의 날개를 돌린다. 대장간에 바람을 넣는 장치다. 이백 년 동안 멈추라고 한 사람이 없었다."), n("왼쪽 톱니의 멈춤쇠. 토드가 말한 것이다.", { flag: "gear_known" })],
      opts: [
        { text: "톱니 사이에 쇠막대를 물린다.", check: { skill: "손재주", dc: 13, adv: { flag: "gear_known" }, ok: "stop", no: "slip", react: { roywyn: [["톱니비! 톱니비를 먼저 세야지! 어, 됐네.", "laugh"], ["손가락 있어? 열 개? 그럼 성공이야.", "blink"]], surina: [["멈췄습니다.", "calm"], ["다시 하겠습니다. 제가 잡겠습니다.", "fight"]] } } },
        { text: "통나무를 끌어와 바퀴째 막는다. 손이 까질 것이다.", to: "log" },
        { text: "멈춤쇠를 뽑아 바람을 남쪽 갱으로 돌린다.", if: { flag: "gear_known", not: ["gas_clear", "gas_burnt"] }, to: "south" },
        { text: "물길을 활짝 연다. 불이 커질 것이다.", if: { not: ["star_fed", "star_done"] }, to: "feed" },
        { text: "손대지 않는다." },
      ],
    },
    slip: { lines: [n("쇠막대가 튕겨 나와 벽에 박힌다. 손가락 세 개만큼 옆이었다."), n("더 크고 무거운 것으로 막는 편이 낫겠다. 방 한쪽에 통나무가 있다.")], do: [{ wear: 0.08 }], to: "open" },
    stop: { lines: [n("이가 갈리는 소리, 긴 한숨. 바퀴가 선다. 서쪽 굴의 날개도 한 바퀴를 더 돌고, 선다. 바람길이 비었다.")], do: [{ flag: "fan_stopped" }, { xp: 150 }] },
    log: { lines: [n("통나무가 물살에 세 번 밀려나고, 네 번째에 걸린다. 손바닥이 쓰리다. 바퀴가 부르르 떨다가 선다.")], do: [{ flag: "fan_stopped" }, { wear: 0.15 }, { xp: 75 }] },
    south: { lines: [n("멈춤쇠가 빠지자 톱니가 제 옆의 톱니를 문다. 바람이 방향을 바꾼다. 멀리 남쪽에서 굴이 휘파람을 분다."), n("한참 뒤, 바람에서 나던 썩은 달걀 냄새가 옅어진다.")], do: [{ flag: "gas_clear" }, { xp: 200 }], to: "open" },
    feed: { lines: [n("바퀴가 빨라진다. 멀리서 푸른빛이 부풀고, 산이 숨을 크게 들이쉰다. 못의 물이 여느 때보다 멀리 물러난다."), re("하지 마. 지금 그거 하지 마.", "fight", { with: "reshana" })], do: [{ flag: "star_fed" }, { flag: "star_turned" }, { xp: 50 }], to: "open" },
    still: { lines: [n("물이 멈춘 바퀴 위로 넘쳐흐른다.")], opts: [{ text: "막은 것을 빼 다시 돌린다.", if: { not: "star_done" }, do: [{ clear: "fan_stopped" }], to: "turning" }, { text: "그대로 둔다." }] },
    turning: { lines: [n("바퀴가 투덜거리며 다시 돈다. 서쪽 굴에서 바람이 휘파람을 분다.")] },
  },
};

/** 마법사들의 방: 문에 새길 글의 초안. */
export const wizardlectern: Scene = {
  title: "초안",
  start: [{ if: { flag: "door_text" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("독서대에 양피지가 한 장 펴져 있다. 같은 문장을 여러 번 고쳐 쓴 것이다."),
        n("'이 문은 묻는다.' 줄을 긋고, '누구냐고'. 줄을 긋고, '왜 왔느냐고'. 맨 끝에 깨끗하게 옮겨 적었다."),
        n("'누구냐고 묻지 말고, 왜 왔느냐고 물을 것. 대답이 마음에 들면 막내가 열어 줄 것.'"),
        rw("막내?", "surprise", { with: "roywyn" }), rw("…막내가 '열어 줄 것'? 문이 여는 게 아니라?", "blink", { with: "roywyn" }),
        n("피라는 말은 한 줄도 없다. 왕이라는 말도 없다."),
      ],
      do: [{ flag: "door_text" }, { flag: "door_why" }, { flag: "brina_known" }, { xp: 250 }],
    },
    again: { lines: [n("'왜 왔느냐고 물을 것.' 잉크가 바랬지만 줄을 그은 자리는 아직 진하다.")] },
  },
};
/** 마법사들의 방과 대장간 사이의 금 간 벽. */
export const windwest: Scene = {
  title: "금이 간 벽",
  start: [{ if: { not: "crack_open" }, to: "open" }],
  beats: {
    open: {
      lines: [n("벽에 금이 갔다. 금 사이로 푸른빛과 더운 바람이 새어 나온다. 이쪽 돌은 얇다. 세게 치거나, 무거운 것으로 들이받거나, 무언가 터뜨리면 무너질 것이다."), n("레일이 벽 바로 앞에서 끝난다.")],
      opts: [
        { text: "귀를 댄다.", once: true, to: "listen" },
        { text: "박자를 돌려준다. 하나, 셋, 하나.", if: { flag: "knock_known", not: ["brina_dead", "brina_out"] }, to: "answer" },
        { text: "물러선다." },
      ],
    },
    listen: { lines: [n("톡톡톡. 톡. 톡톡톡. 쥐가 내는 소리라기에는 참을성이 있다. 한참 쉬었다가 다시. 셋, 하나, 셋.", { not: ["brina_dead", "brina_out"] }), n("바람 소리뿐이다.", { flag: "brina_dead" }), v("이거 우리 할아버지 박자야. '나 여기 있다'야. 답은 하나, 셋, 하나.", "surprise", { with: "vistra" }), n("사람이다. 저쪽에 사람이 있다.", { not: ["brina_dead", "brina_out"] })], do: [{ flag: "knock_known" }, { flag: "brina_known" }, { xp: 100 }], to: "open" },
    answer: { lines: [n("하나. 셋. 하나."), n("저쪽의 소리가 뚝 멎는다. 숨을 세 번 쉴 만큼."), n("'비켜서!' 돌 너머의 목소리다. 이백 년 만에 크게 낸 목소리라 갈라져 있다. '이쪽에서 칠 거야! 하나, 둘—'"), n("벽이 이쪽으로 무너진다. 먼지 속에 망치를 든 작은 사람이 서 있다.")], do: [{ flag: "crack_open" }, { flag: "brina_known" }, { xp: 400 }] },
  },
};
/** 대장간의 물이 빠지는 쇠창살. */
export const drainbars: Scene = {
  title: "물 빠지는 창살",
  start: [{ if: { not: "drain_open" }, to: "open" }],
  beats: {
    open: {
      lines: [n("대장간의 식힘물이 빠지던 도랑이다. 사람 하나가 기어들 만하고, 쇠창살이 막고 있다. 쇠는 두껍지만 아래쪽이 삭았다."), n("쇠를 먹는 것이 있다면 좋아할 창살이다.", { flag: "rust_lured" })],
      opts: [
        { text: "삭은 아래쪽을 젖힌다.", check: { skill: "운동", dc: 15, adv: { with: "surina" }, ok: "bend", no: "stuck", react: { surina: [["하나, 둘. …휘었습니다.", "calm"], ["손이 미끄럽습니다. 물 때문입니다.", "calm"]], vola: [["으랏차!", "shout"], ["이거 황소보다 세네.", "blink"]] } } },
        { text: "경첩의 못을 뽑는다.", check: { skill: "손재주", dc: 14, ok: "bend", no: "stuck", react: { cora: [["개구멍은 내 전문이지.", "wink"], ["못이 돌이랑 결혼했어.", "blink"]] } } },
        { text: "물이 빠질 때마다 조금씩 흔든다. 오래 걸리고, 젖을 것이다.", to: "slow" },
        { text: "그냥 둔다." },
      ],
    },
    stuck: { lines: [n("창살이 운다. 휘지는 않는다. 다만 흔들리기는 한다. 시간을 들이면 될 것도 같다.")], to: "open" },
    bend: { lines: [n("마지막 하나가 툭 부러진다. 도랑 안쪽에서 푸른빛이 물 위로 흔들린다.")], do: [{ flag: "drain_open" }, { xp: 150 }] },
    slow: { lines: [n("물이 빠지면 흔들고, 들어오면 매달린다. 네 번째 파도에 창살이 떨어져 나간다. 온몸이 떨린다.")], do: [{ flag: "drain_open" }, { wear: 0.25 }, { xp: 75 }] },
  },
};
/** 화로의 불을 떼어 낸 구덩이. */
export const starpit: Scene = {
  title: "별이 박힌 자리",
  start: [{ if: { flag: "shard_taken" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("유리처럼 녹은 구덩이 한가운데에 푸른 조각이 박혀 있다. 주먹만 하다. 벽의 눈금을 보니 이백 년 전에는 손톱만 했다."), t("아기예요. 아기 별이요. 책에서 본 적은 없는데, 그냥 알겠어요.", "surprise", { with: "tallis" }), re("자라게 두면 어떻게 되는지, 북쪽에 가면 볼 수 있어.", "sad", { with: "reshana" })],
      opts: [
        { text: "조각을 떼어 낸다.", to: "take" },
        { text: "그대로 둔다." },
      ],
    },
    take: { lines: [n("조각은 순순히 떨어진다. 손안에서 두 번 뛴다. 산의 파도와 같은 박자다."), n("벼릴 줄 아는 사람을 만난다면, 이것으로 무언가 하나를 만들 수 있을 것이다.")], do: [{ flag: "shard_taken" }, { xp: 150 }] },
    empty: { lines: [n("구덩이는 비었다. 유리 바닥에 얼굴이 푸르스름하게 비친다.")] },
  },
};
