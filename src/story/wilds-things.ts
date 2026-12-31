// 첫 지역에서 F로 살피면 장면이 열리는 것들: 수문, 상자, 무덤, 선돌 (docs/act1/first-region.md). 뒤집힌 배는 코라와 함께 wilds-pals.ts에 있다.

import { n, voice } from "./say";
import type { Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan");

/** 수문의 바퀴. 열면 호수가 얕아진 맵(low)으로 옮겨 간다. */
export const sluice: Scene = {
  title: "낡은 수문",
  start: [{ if: { flag: "sluice_open" }, to: "done" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("사람 키만 한 쇠바퀴가 강의 목을 막은 문을 물고 있다. 녹이 나무껍질처럼 일어났다."),
        n("문 너머는 물소리로 가득하고, 이쪽은 고요하다. 호수 하나가 이 바퀴에 매달려 있다."),
        n("하류에서 물레방아 도는 소리가 희미하게 들린다. 이 문을 열면 저 소리가 멎을 것이다.", { flag: "tomben_met" }),
        a("열면 북쪽 물가의 굴이 드러난다. 대신 방앗간이 멈춘다.", { with: "naivara" }),
      ],
      opts: [
        { text: "온 힘으로 바퀴를 돌린다.", check: { skill: "운동", dc: 13, adv: { with: "surina" }, ok: "turned", no: "broken", react: { surina: [["하나, 둘. 지금입니다!", "fight"], ["손을 놓으십시오! 바퀴가 돕니다!", "shout"]], vistra: [["돈다, 돈다!", "laugh"], ["으악, 저거 부러진 거지?", "surprise"]], naivara: [["물이 길을 찾는다.", "calm"], ["…돌이킬 수 없게 됐군.", "blink"]] } } },
        { text: "톱니의 걸쇠를 찾는다.", check: { skill: "조사", dc: 12, adv: { with: "cora" }, ok: "turned", no: "broken", react: { cora: [["그 핀! 그거 뽑아!", "laugh"], ["앗. 그 핀 말고.", "surprise"]], callista: [["딸깍. 마음에 드는 음이야.", "smile"], ["불협화음이네.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    turned: { lines: [n("바퀴가 비명을 지르며 반 뼘을 돈다. 그다음부터는 물이 돌린다."), n("문이 들리고, 갇혀 있던 물이 짐승처럼 하류로 뛰쳐나간다. 호수가 숨을 내쉰다.")], do: [{ flag: "sluice_open" }, { xp: 75 }] },
    broken: { lines: [n("바퀴살 하나가 부러져 나간다. 그 순간 녹에서 풀려난 톱니가 제멋대로 돌기 시작한다."), n("문은 열렸다. 다시는 닫을 수 없게.")], do: [{ flag: "sluice_open" }, { flag: "sluice_broken" }, { xp: 25 }] },
    done: { lines: [n("물이 낮게 흐른다. 호수가 있던 자리에 진흙과 돌길이 드러났다.")] },
  },
};

/** 끌려간 마차의 큰 상자. */
export const coffer: Scene = {
  title: "채굴 장비 상자",
  start: [{ if: { flag: "saw_coffer" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("'채굴 장비'라고 먹으로 적은 큰 상자다. 뚜껑은 도끼로 뜯겼고, 속은 비었다."), n("바닥에 담요가 깔려 있다. 채굴 장비에는 담요가 필요 없다."), n("당신이 이틀 동안 등을 대고 잤던 상자다. 따뜻했던 자리에 손을 대 본다. 이제는 차갑다.", { role: ["porter"] }), ro("…이거야? 밖에서 보니까 되게 작네.", "sad", { with: "rowan" })],
      opts: [
        { text: "안쪽 벽을 손끝으로 더듬는다.", to: "nails" },
        { text: "담요를 들춰 본다.", to: "blanket" },
      ],
    },
    nails: {
      lines: [
        n("손끝에 홈이 걸린다. 손톱으로 그은 얕고 가지런한 금이다. 다섯 개씩 묶어서, 모두 열하나."),
        n("날짜다. 여기 있던 사람은 날을 세고 있었다."),
        s("…그렇습니다. 사람이었습니다. 말씀드렸어야 했습니다.", "sad", { with: "surina", not: "surina_told" }),
        s("…열하나. 떠나기 전 창고에서부터, 제가 물을 넣어 드린 날수와 같습니다.", "sad", { with: "surina", flag: "surina_told" }),
        ro("열두 번째 거는 다른 벽에 그었어. 이어서 셌으니까 괜찮아.", "calm", { with: "rowan" }),
        c("거기 작은 구멍 있지. 그리로 얘기했어. 밤이라고 말해 줬고.", "sad", { with: "cora" }),
      ],
      do: [{ flag: "saw_coffer" }, { flag: "saw_tally" }, { flag: "surina_truth" }, { xp: 50 }],
      opts: [{ text: "담요도 들춰 본다.", if: { not: "saw_stitch" }, to: "blanket" }, { text: "상자에서 물러난다." }],
    },
    blanket: { lines: [n("담요 밑에 빵 껍질이 가지런히 모여 있다. 나중에 먹으려고 남겨 둔 것이다."), n("담요 귀퉁이에는 푸른 실로 수놓은 글자가 하나 있다. 'ㄹ'로 시작하는 이름인데, 나머지는 뜯겨 나갔다.")], do: [{ flag: "saw_coffer" }, { flag: "surina_truth" }, { flag: "saw_stitch" }, { xp: 50 }], opts: [{ text: "안쪽 벽도 손끝으로 더듬는다.", if: { not: "saw_tally" }, to: "nails" }, { text: "상자에서 물러난다." }] },
    again: { lines: [n("상자는 비어 있다. 마차를 끌고 온 자국은 여기서 멎고, 사람 하나를 둘러멘 깊은 발자국이 북쪽으로 이어진다.")] },
  },
};

/** 속삭이는 선돌. */
export const stones: Scene = {
  title: "속삭이는 선돌",
  start: [{ if: { flag: "tomb_word" }, to: "heard" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("일곱 개의 돌이 둥글게 서 있다. 하나는 누웠다. 바람이 없는데도 돌 사이에서 낮은 소리가 난다."), n("귀가 아니라 이로 들리는 소리다.")],
      opts: [
        { text: "이건 소리가 아니라 말이다. 아주 느리게 하는 말.", tag: "비전", if: { cls: ["wizard", "sorcerer", "warlock", "druid", "bard"] }, to: "words" },
        { text: "돌에 이마를 대고 귀를 기울인다.", check: { skill: "비전", dc: 13, adv: { flag: "isle_hint" }, ok: "words", no: "hum", react: { callista: [["받아 적었어. 조옮김이 필요하겠지만.", "calm"], ["박자가 우리 것보다 백 배는 느려.", "blink"]], vistra: [["나 소름 돋았어. 좋은 쪽인지 나쁜 쪽인지는 모르겠고.", "surprise"], ["배고픈 소리 같은데?", "blink"]], naivara: [["우리 할머니도 이 소리를 들었다고 했다.", "calm"], ["돌은 서두르지 않는다.", "calm"]] } } },
        { text: "새겨진 무늬를 읽는다.", check: { skill: "역사", dc: 13, ok: "words", no: "hum", react: { surina: [["군가의 후렴 같군요.", "surprise"], ["저도 모르겠습니다.", "blink"]], cora: [["그거 돈 되는 말이야?", "blink"], ["비싼 낙서네.", "smile"]] } } },
        { text: "물러난다." },
      ],
    },
    words: { lines: [n("소리가 풀린다. 한 음절이 숨 한 번만큼 길다."), n("'왕이 돌아오실 때까지, 서 있으라.'"), n("누군가에게 내린 명령이다. 오래전에 끝났어야 했다.")], do: [{ flag: "tomb_word" }, { xp: 50 }] },
    hum: { lines: [n("소리는 소리로 남는다. 다만 돌이 모두 한쪽을 보고 있다는 것은 알겠다. 호수의 섬이다.")], do: [{ flag: "isle_hint" }] },
    heard: { lines: [n("돌들은 같은 말을 되풀이한다. '왕이 돌아오실 때까지, 서 있으라.'")] },
  },
};

/** 섬의 옛 무덤. 근위병의 넋이 아직 서 있다. */
export const tomb: Scene = {
  title: "근위병의 무덤",
  start: [{ if: { flag: "tomb_done" }, to: "done" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("이끼 낀 돌문에 네버윈터의 옛 왕가 문장이 새겨져 있다. 그 아래 글이 있다."),
        n("'왕가의 피에만 열리리라.'"),
        n("문 옆의 그늘이 사람 모양을 하고 있다. 투구를 쓴 사람이다. 물방울이 그 몸을 그대로 지나 떨어진다."),
      ],
      opts: [
        { text: "'왕이 돌아오실 때까지, 서 있으라.'", if: { flag: "tomb_word" }, to: "relief" },
        { text: "누구를 기다려요?", to: "who" },
        { text: "어깨로 문을 민다.", check: { skill: "운동", dc: 15, ok: "force", no: "stuck", react: { surina: [["죽은 자의 초소입니다. 기분이 좋지는 않군요.", "sad"], ["물러나라는 뜻 같습니다.", "calm"]], vistra: [["미안해요, 미안해요, 금방 나갈게요!", "surprise"], ["안 열리는 데는 이유가 있을걸.", "blink"]], cora: [["열렸다… 근데 왜 하나도 안 신나지?", "blink"], ["경첩이 없어. 저건 문이 아니라 벽이야.", "surprise"]] } } },
        { text: "예를 갖추고 물러난다." },
      ],
    },
    who: {
      lines: [
        n("투구가 당신 쪽으로 돈다. 얼굴이 있어야 할 자리에 물빛이 어른거린다."),
        n("'교대를.' 그것이 말한다. '교대가 오지 않는다. 왕께서 오시면 끝난다고 하셨다.'"),
        n("'얼마 전, 물 건너로 그 피가 지나갔다. 나는 부르지 못했다. 울고 계셨다.'"),
        n("투구가 천천히 로완에게로 돈다. 물 떨어지는 소리가 멎는다.", { with: "rowan" }),
        ro("…나 그때 안 울었어. 노래한 거야.", "blink", { with: "rowan" }),
        k("…진짜였어? 아니, 저 유령이 그렇게 믿는 거지. 그건 달라.", "surprise", { with: "callista" }),
      ],
      do: [{ flag: "tomb_blood" }, { flag: "surina_truth" }, { xp: 50 }],
      opts: [
        { text: "'왕이 돌아오실 때까지, 서 있으라.' 그 명령은 끝났어요.", if: { flag: "tomb_word" }, to: "relief" },
        { text: "로완을 돌아본다. '당신이 말해 볼래요?'", if: { with: "rowan" }, to: "heir" },
        { text: "교대하러 왔어요. 이제 쉬어요.", check: { skill: "설득", dc: 14, ok: "relief", no: "proof", react: { surina: [["…근무를 마칩니다. 수고하셨습니다.", "sad"], ["저 사람은 속일 수 없습니다. 같은 일을 해 봐서 압니다.", "sad"]], vistra: [["잘 자요. 이번엔 푹.", "sad"], ["아직 못 믿겠나 봐.", "sad"]], naivara: [["물소리가 달라졌다.", "calm"], ["너무 오래 서 있었다. 말로는 앉지 못한다.", "sad"]] } } },
        { text: "말없이 물러난다." },
      ],
    },
    proof: { lines: [n("'말을 대라.' 그것이 말한다. '교대의 말을.'"), n("당신은 그 말을 모른다. 속삭이는 선돌이라면 알지도 모른다.")], do: [{ flag: "isle_hint" }] },
    heir: {
      lines: [
        ro("나는 왕 아니야. 맞는지 아닌지도 몰라."),
        n("'…목소리가 같다.' 그것이 말한다."),
        ro("그래? 그 사람도 겁이 많았나 보다.", "smile"),
        ro("있잖아, 아무도 안 온 건 네 탓이 아니야. 오래 셌지? 이제 안 세도 돼.", "sad"),
      ],
      to: "relief",
    },
    relief: {
      lines: [
        n("그늘이 천천히 창을 내린다. 이백 년 만에 처음으로 무릎을 굽힌다."),
        n("'근무를… 마친다.'"),
        n("물이 그냥 물이 되어 떨어진다. 돌문이 안쪽에서 열린다. 관 위에는 녹슬지 않은 검 한 자루와, 급료로 모아 둔 금화가 놓여 있다."),
        s("편히 쉬십시오.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "tomb_done" }, { flag: "tomb_rest" }, { item: "guardblade" }, { gold: 20 }, { xp: 150 }],
    },
    force: { lines: [n("돌이 갈리는 소리가 난다. 그늘은 막지 않는다. 당신이 들어갔다 나오는 것을 끝까지 지켜볼 뿐이다."), n("관 위의 검을 집어 드는 순간 등 뒤에서 목소리가 난다. '적어 두겠다. 이름을 말하라.'"), n("당신은 대답하지 않는다. 그래도 무언가를 적는 소리가 들린다.")], do: [{ flag: "tomb_done" }, { flag: "tomb_robbed" }, { item: "guardblade" }, { gold: 20 }, { xp: 50 }] },
    stuck: { lines: [n("문은 꿈쩍도 하지 않는다. 그늘이 고개를 젓는다. 여러 번 본 광경이라는 듯이.")] },
    done: { lines: [n("투구 쓴 그늘은 없다. 물 떨어지는 소리만 난다.", { flag: "tomb_rest" }), n("그늘은 아직 서 있다. 이제는 문이 아니라 당신을 보고 있다.", { flag: "tomb_robbed" })] },
  },
};

/** 사당의 헌금 접시. */
export const offering: Scene = {
  title: "티모라의 헌금 접시",
  start: [{ if: { flag: "stole_offering" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("여신상의 손바닥에 접시가 놓여 있다. 은화와 구리 동전, 말린 꽃, 누군가의 젖니 하나."), n("여신은 웃고 있다. 조각가의 솜씨인지, 정말로 재미있는 일이 있는지 모르겠다.")],
      opts: [
        { text: "금화 한 닢을 올린다.", if: { gold: 1 }, once: true, do: [{ gold: -1 }, { xp: 25 }, { flag: "vistra_faith" }, { flag: "offering" }], to: "give" },
        { text: "접시를 비운다.", check: { skill: "손재주", dc: 12, ok: "steal", no: "clatter", react: { vistra: [["…나 봤어. 여신님도 보셨고.", "sad"], ["앗, 놀랐잖아! 뭐 떨어뜨렸어?", "surprise"]], cora: [["신전 털이는 나도 안 하는데. 잘하네.", "blink"], ["은접시는 원래 미끄러워.", "wink"]], surina: [["돌려놓으십시오.", "fight"], ["…못 본 것으로 하지 않겠습니다.", "fight"]] } } },
        { text: "고개를 숙이고 물러난다." },
      ],
    },
    give: { lines: [n("동전이 접시에 닿는 소리가 유난히 맑다. 기분 탓이겠지만, 어깨가 조금 가볍다.")] },
    steal: { lines: [n("동전이 소리 없이 주머니로 미끄러진다. 젖니만은 두었다. 양심 때문이라기보다는 그냥, 왠지.")], do: [{ flag: "stole_offering" }, { gold: 9 }] },
    clatter: { lines: [n("접시가 기울며 동전이 돌바닥에 쏟아진다. 온 물가에 소리가 울린다. 하나하나 주워 도로 담는다. 여신은 여전히 웃고 있다.")] },
    empty: { lines: [n("빈 접시. 여신은 아직 웃고 있다. 아까와 같은 웃음인지는 자신이 없다.")] },
  },
};

/** 검문소의 장부. */
export const ledger: Scene = {
  title: "검은 장부",
  start: [{ if: { flag: "saw_ledger" }, to: "again" }, { if: { flag: "rask_dead" }, to: "read" }, { if: { flag: "sela_away" }, to: "read" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("탁자 위에 검은 가죽 장부가 펼쳐져 있다. 보초의 눈이 당신의 손을 따라다닌다.")],
      opts: [
        { text: "지나가는 척하며 한 장을 넘긴다.", check: { skill: "손재주", dc: 14, adv: { with: "cora" }, ok: "read", no: "slap", react: { cora: [["팔꿈치로 가려, 그렇지.", "smile"], ["손목! 손목을 썼어야지!", "blink"]], callista: [["내가 기침하는 동안 다 읽었어?", "wink"], ["기침 타이밍이 늦었네. 미안.", "blink"]] } } },
        { text: "거꾸로 놓인 글씨를 눈으로만 읽는다.", check: { skill: "조사", dc: 14, ok: "read", no: "slap", react: { surina: [["보고서를 그렇게 읽는 장교가 있었습니다.", "blink"], ["너무 오래 보셨습니다.", "calm"]], vistra: [["글씨를 거꾸로도 읽어? 나 바로도 겨우 읽는데.", "surprise"], ["눈 사시 되겠다.", "blink"]] } } },
        { text: "손대지 않는다." },
      ],
    },
    read: {
      lines: [
        n("반듯한 글씨다. '짐 한 점. 크래그모 굴에서 하룻밤. 이튿날 밤 성으로.'"),
        n("'의뢰인의 새 금화 삼백. 네버윈터 조폐, 이달 것. 의뢰인의 이름은 적지 않는다.'"),
        n("그 아래에 한 줄이 더 있다. '하플링 C. 빚 200. 상자를 보았다면 산 채로.'"),
        n("성이라면 이 근방에 하나뿐이다. 버려진 크래그모 성이다. 여기서는 멀다."),
      ],
      do: [{ flag: "saw_ledger" }, { flag: "moved_on" }, { flag: "hired_blades" }, { flag: "castle_name" }, { xp: 75 }],
    },
    slap: { lines: [n("장부가 탁 소리를 내며 덮인다. 보초의 손이다. '구경은 끝났어.'")] },
    again: { lines: [n("같은 쪽이 펼쳐져 있다. '이튿날 밤 성으로.'")] },
  },
};

/** 까마귀 둥지. */
export const nest: Scene = {
  title: "까마귀 둥지",
  start: [{ if: { flag: "nest_done" }, to: "empty" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("높은 가지 위 둥지에서 무언가 반짝인다. 까마귀 한 마리가 당신을 내려다보며 고개를 갸웃한다.")],
      opts: [
        { text: "나무를 탄다.", check: { skill: "곡예", dc: 12, ok: "got", no: "fell", react: { cora: [["나보다 빨리 올라가네. 질투 나.", "surprise"], ["푹신한 데로 떨어졌네. 다행.", "blink"]], naivara: [["가지를 읽었군.", "smile"], ["죽은 가지였다.", "blink"]] } } },
        { text: "돌을 던져 둥지를 기울인다.", check: { skill: "운동", dc: 13, ok: "got", no: "crow", react: { vistra: [["명중! 까마귀한테는 미안!", "laugh"], ["까마귀가 비웃었어. 진짜로.", "surprise"]], surina: [["팔이 좋으시군요.", "smile"], ["바람을 보셨어야 했습니다.", "blink"]] } } },
        { text: "먹을 것 한 입과 바꾸자고 한다.", if: { food: 1 }, do: [{ food: -1 }], to: "trade" },
        { text: "까마귀의 것이다. 내버려 둔다." },
      ],
    },
    got: { lines: [n("단추 셋, 유리 조각, 금화 몇 닢, 그리고 붉은 밀랍 한 덩이가 나온다. 반지로 찍은 문양이 절반쯤 남아 있다.")], do: [{ flag: "nest_done" }, { flag: "noble_hint" }, { gold: 7 }, { xp: 25 }] },
    fell: { lines: [n("가지가 부러진다. 하늘과 땅이 한 번 자리를 바꾸고, 까마귀가 웃는 소리를 낸다.")] },
    crow: { lines: [n("돌은 멀리 날아간다. 까마귀가 날아가 그 돌을 물고 돌아온다. 마음에 든 모양이다.")] },
    trade: { lines: [n("까마귀는 먹이를 물고 한참 생각하더니, 둥지에서 붉은 것을 물어다 당신 앞에 떨어뜨린다. 봉랍 조각이다."), n("공정한 거래였다.")], do: [{ flag: "nest_done" }, { flag: "noble_hint" }, { xp: 50 }] },
    empty: { lines: [n("까마귀가 둥지에서 당신을 본다. 이제 아는 사이라는 얼굴이다.")] },
  },
};

/** 가라앉은 나룻배. */
export const sunk: Scene = {
  title: "가라앉은 나룻배",
  start: [{ if: { flag: "sunk_done" }, to: "empty" }, { if: { flag: "sluice_open" }, to: "dry" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("물밑에 나룻배가 누워 있다. 뱃바닥에 작은 궤짝이 쇠사슬로 묶여 있는데, 물살에 흔들려 보였다 말았다 한다.")],
      opts: [
        { text: "숨을 참고 들어가 사슬을 푼다.", check: { skill: "운동", dc: 13, ok: "haul", no: "cold", react: { surina: [["다음에는 밧줄부터 매십시오.", "blink"], ["손을 잡으십시오!", "shout"]], vistra: [["살아 나왔다! 물고기는 없어?", "laugh"], ["입술이 파래! 이리 와, 이리 와!", "surprise"]], naivara: [["수달 같았다.", "smile"], ["북쪽 물은 여름에도 겨울이다.", "calm"]] } } },
        { text: "내버려 둔다." },
      ],
    },
    dry: { lines: [n("물이 빠진 자리에 나룻배가 진흙을 베고 누워 있다. 궤짝의 사슬은 손으로도 끊어진다.")], to: "haul" },
    haul: { lines: [n("궤짝에는 물에 불은 짐표와 유리병, 금화가 들어 있다. 병은 마개가 단단해 아직 맑다."), n("짐표의 마지막 줄. '수도원 앞. 아이 하나. 값은 선불.' 이십 년 전 날짜다.")], do: [{ flag: "sunk_done" }, { flag: "abbey_tag" }, { potion: 1 }, { gold: 14 }, { xp: 50 }] },
    cold: { lines: [n("차가움이 주먹처럼 가슴을 친다. 손가락이 사슬에 닿았다가 미끄러진다. 결국 빈손으로 떠오른다.")] },
    empty: { lines: [n("빈 궤짝. 배는 이제 정말로 아무것도 나르지 않는다.")] },
  },
};

/** 파수탑 절벽 끝의 그루터기. 밧줄을 매면 아래 숲과 이어진다. */
export const stake: Scene = {
  title: "절벽 끝의 그루터기",
  start: [{ if: { flag: "rope_down" }, to: "tied" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("절벽 끝에 굵은 그루터기가 남아 있다. 밧줄에 쓸린 자국이 겹겹이다. 옛 파수병들이 오르내리던 자리다. 아래로 숲의 우듬지가 보인다.")],
      opts: [
        { text: "밧줄을 매어 내린다.", if: { flag: "rope" }, to: "tie" },
        { text: "여기 맬 밧줄이 있어야겠다." },
      ],
    },
    tie: { lines: [n("밧줄이 풀리며 떨어진다. 한참 뒤에 끝이 땅에 닿는 느낌이 손으로 전해진다."), n("이제 절벽 위와 아래를 오갈 수 있다.")], do: [{ flag: "rope_down" }, { xp: 25 }] },
    tied: { lines: [n("매듭은 단단하다.")] },
  },
};


/** 벼락 맞은 나무의 숯 자국. 드루이드와 레인저는 보자마자 읽는다 (tells.ts의 highmark). */
export const barkmark: Scene = {
  title: "나무껍질의 숯 자국",
  start: [{ if: { flag: "high_way" }, to: "known" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("벼락 맞은 나무의 껍질에 숯으로 찍은 작은 발자국들이 있다. 여우, 토끼, 사슴. 크기가 모두 같다. 짐승이 남긴 게 아니라 사람이 그렸다."), n("발자국들은 북서쪽 깊은 숲에서 와서, 여기서 방향을 바꾼다.", { not: "warden_hollow" }), a("읽을 줄 아는 사람에게는 길이다. 읽어 줄까, 직접 해 보겠나?", { with: "naivara" }, "smile")],
      opts: [
        { text: "발자국의 방향을 읽어 본다.", check: { skill: "생존", dc: 12, adv: { with: "naivara" }, ok: "read", no: "lost", react: { naivara: [["제법이다. 여우가 웃겠다.", "smile"], ["그건 토끼의 엉덩이다.", "calm"]] } } },
        { text: "나이바라에게 읽어 달라고 한다.", if: { with: "naivara" }, to: "read" },
        { text: "그림이 가리키는 데를 하나씩 가 본다. 오래 걸릴 것이다.", to: "roam" },
        { text: "나중에 다시 본다." },
      ],
    },
    read: { lines: [n("발자국 하나만 발톱이 길다. 그것을 따라 고개를 들면, 덤불이 꼭 한 사람만큼 벌어진 데가 있다."), n("북동쪽으로 난 짐승길이다. 다친 것들을 나르던 길이고, 네버윈터 숲까지 이어진다.")], do: [{ flag: "high_way" }, { xp: 50 }] },
    lost: { lines: [n("발자국은 제자리를 맴돈다. 아니면 당신이 맴돈다.")], to: "open" },
    roam: { lines: [n("여우를 따라가면 바위가, 토끼를 따라가면 가시덤불이 나온다. 사슴을 따라간 네 번째에, 바닥이 다져진 좁은 길을 밟는다."), n("북동쪽으로 난 짐승길이다. 온몸이 긁혔지만, 이제 이 길을 안다. 네버윈터 숲까지 이어진다.")], do: [{ flag: "high_way" }, { wear: 0.2 }, { xp: 25 }] },
    known: { lines: [n("발톱이 긴 발자국이 북동쪽을 가리킨다."), n("그 밑의 작은 발자국 몇은 다른 데서 왔다. 늑대 골 너머, 북서쪽 깊은 숲이다.", { not: "warden_hollow" })] },
  },
};

/** 습격자들이 상단의 뒤를 막으려고 넘긴 나무들. */
export const westroad: Scene = {
  title: "길에 쓰러진 나무",
  start: [{ if: { flag: "felled_seen" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("나무가 길에 쓰러져 있다. 하나 너머에 또 하나, 그 너머에 또 하나. 보이는 것만 스무 그루다. 바람이 이렇게 가지런히 넘어뜨리지는 않는다."),
        n("상단이 지나간 뒤에 찍어 넘겼다. 앞은 화살로 막고, 뒤로는 돌아가지 못하게."),
        n("그날 대열 뒤에서 도끼 소리가 났다. 당신은 나무꾼이 일찍도 일어났다고 생각했다.", { role: ["guard", "porter"] }),
        s("퇴로부터 끊었습니다. 병법을 아는 자의 솜씨입니다.", { with: "surina" }, "fight"),
      ],
      do: [{ flag: "felled_seen" }],
      to: "ask",
    },
    again: { lines: [n("쓰러진 나무들은 그대로다. 마차가 다시 지나려면 스무 사람이 사흘은 톱질을 해야 한다.")], to: "ask" },
    ask: {
      lines: [n("이 길을 되짚어가면 네버윈터까지 나흘이다. 빼앗긴 짐은 반대쪽으로 끌려갔다.")],
      opts: [
        { text: "도끼 자국을 살핀다.", check: { skill: "조사", dc: 12, ok: "axe", no: "chips", react: { surina: [["고블린의 도끼가 아닙니다.", "calm"], ["톱밥이 눈에 들어갔습니까?", "blink"]] } } },
        { text: "넘어가서 서쪽을 바라본다.", once: true, to: "over" },
        { text: "돌아선다." },
      ],
    },
    axe: { lines: [n("자국이 깊고 고르다. 키가 큰 사람들이, 좋은 도끼로, 서두르지 않고 찍었다. 고블린은 손을 뻗어도 이 높이에 닿지 않는다."), n("고블린이 오기 전에 누군가 이 길을 재고 갔다. 돈을 주고 습격을 시킨 사람이 있다는 뜻이다.")], do: [{ flag: "felled_hint" }, { xp: 50 }], to: "ask" },
    chips: { lines: [n("나무 부스러기가 많다. 나무를 찍었다는 것은 알겠다.")], to: "ask" },
    over: { lines: [n("세 그루를 넘고 네 그루째에 올라선다. 그 너머에도 나무다. 끝에서는 상단이 지나온 다리가 물에 반쯤 잠겨 있다."), n("돌아가는 길은 없다. 있어도, 오늘은 그쪽이 아니다.")], to: "ask" },
  },
};

/** 북서쪽 깊은 숲의 옛 쉼터. 레샤나가 다친 짐승을 돌보던 자리다. 회색턱의 이름과 짐승길이 여기서도 나온다. */
export const hollowlist: Scene = {
  title: "통나무에 적힌 목록",
  start: [{ if: { flag: "warden_hollow" }, to: "ask" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("누운 통나무의 껍질을 벗겨 내고, 그 자리에 숯으로 줄을 적었다. 비를 맞은 줄은 다시 덧썼다."),
        n("'여우, 앞발. 사흘.' '올빼미, 날개. 열하루.' '멧돼지, 화남. 하루.'"),
        n("줄마다 끝에 작은 발자국이 찍혀 있다. 나갈 때 찍은 것이다. 발자국이 없는 줄은 둘이고, 돌무지의 돌도 둘이다."),
        a("숲지기의 약속이다. 데려가고, 고치고, 놓아주고. 이름은 짓지 않는다. 떠날 것이니까.", "calm", { with: "naivara" }),
        c("이름을 안 지으면 뭐라고 불러? '야, 화남'?", "blink", { with: "cora" }),
      ],
      do: [{ flag: "warden_hollow" }, { xp: 50 }], to: "ask",
    },
    ask: {
      lines: [n("마지막 줄만 글씨가 다르다. 같은 손인데, 한참 망설이고 쓴 글씨다.")],
      opts: [
        { text: "마지막 줄을 읽는다.", once: true, to: "last" },
        { text: "발자국들이 어디로 나갔는지 본다.", if: { not: "high_way" }, to: "way" },
        { text: "천막 안을 들여다본다.", if: { not: "hollow_kit" }, to: "kit" },
        { text: "그대로 두고 나온다." },
      ],
    },
    last: {
      lines: [
        n("'늑대, 뒷다리. 한 달. 이름 짓지 않음.' 그 밑에, 더 작게. '회색턱.'"),
        n("남쪽 골짜기의 덫에 걸려 있던 그 늑대다. 희게 센 턱이 기억난다.", { flag: "wolf_friend" }),
        n("덫에 물려 있던 그 늑대다. 두 번째에는 아무도 오지 않았다.", { flag: "greyjaw_dead", not: "wolf_friend" }),
        n("사람 손을 아는 늑대라는 뜻이다. 손등을 내밀면, 물기 전에 한 번은 생각할 것이다.", { not: ["wolf_friend", "greyjaw_dead", "greyjaw_free"] }),
      ],
      do: [{ flag: "greyjaw_name" }, { xp: 25 }], to: "ask",
    },
    way: { lines: [n("발자국은 모두 남쪽 비탈을 돌아, 벼락 맞은 나무 밑으로 모인다. 거기서 북동쪽으로 좁은 길이 하나 난다."), n("다친 것들이 업혀서 온 길이고, 나아서 걸어간 길이다. 네버윈터 숲까지 이어진다.")], do: [{ flag: "high_way" }, { xp: 50 }], to: "ask" },
    kit: { lines: [n("마른 이끼, 뼈바늘, 작게 접은 천. 유리병 하나에는 붉은 것이 아직 반쯤 남아 있다."), n("병에 매단 나뭇조각에 숯으로 적혀 있다. '다친 것은 무엇이든.' 사람은 안 된다는 말은 없다.")], do: [{ flag: "hollow_kit" }, { potion: 1 }], to: "ask" },
  },
};
