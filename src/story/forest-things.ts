// 네버윈터 숲에서 살피는 물건들 (docs/act1/forest.md): 마지막 종, 산파의 함, 움막의 물길 그림, 막힌 샘, 망루의 밑돌과 목소리 단지, 덩굴문.

import { n, voice } from "./say";
import type { Effect, Line, Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), r = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana");

const CLEAR: Effect[] = [{ flag: "bell_clear" }, { xp: 100 }];
export const lastbell: Scene = {
  title: "마지막 종",
  start: [{ if: { flag: "bell_tolled" }, to: "rung" }, { if: { flag: "bell_clear" }, to: "ready" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("종루는 허리까지 재에 잠겼고, 종은 목까지 찼다. 밧줄은 위로 뻗어 있다. 누군가 당기던 모양 그대로 굳은 손자국이 재에 남아 있다."),
        n("누군가 당기기는 했다. 늦었을 뿐이다.", { flag: "bell_word" }),
      ],
      do: [{ flag: "bell_seen" }],
      opts: [
        { text: "맨손으로, 삽으로, 파낸다.", check: { skill: "운동", dc: 14, adv: { flag: "digger_in" }, ok: "dug", no: "slide", react: { surina: [["다 됐습니다. 손은 나중에 씻겠습니다.", "smile"], ["한 번 더 하겠습니다. 저는 괜찮습니다.", "hurt"]], roywyn: [["밑에서부터. 그래, 그렇게.", "smile"], ["위에서 파면 위가 내려오지. 당연하잖아.", "blink"]] } } },
        { text: "종 만든 이가 뚫어 둔 구멍을 찾는다.", check: { skill: "조사", dc: 14, adv: { flag: "bell_hint" }, ok: "hole", no: "nohole", react: { roywyn: [["북쪽 밑돌! 우리 집안 솜씨네. 아니, 이웃 집안.", "laugh"], ["드워프는 늘 하나 남겨 두는데. 어디다 남겼을까.", "blink"]], cora: [["숨겨 둔 구멍 찾는 데는 돈을 받아야 돼.", "wink"], ["먼지밖에 없어. 아주 비싼 먼지.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    slide: { lines: [n("한 삽을 퍼내면 두 삽이 흘러내린다. 재가 이 자리를 지키고 싶어 하는 것 같다. 다른 방법이나, 다른 손이 필요하다.")] },
    nohole: { lines: [n("밑돌을 하나하나 두드려 보지만, 재 속에서는 모두 같은 소리가 난다. 드워프의 일은 드워프에게 묻는 편이 빠르겠다.")] },
    dug: { lines: [n("얼마나 팠을까. 삽 끝에서 둔한 소리가 아니라 맑은 소리가 난다. 아주 작게. 광장을 걷던 이들이 일제히 멈췄다가, 다시 걷는다.")], do: CLEAR, to: "ready" },
    hole: { lines: [n("북쪽 밑돌 하나가 다른 돌보다 차다. 밀자 안으로 쑥 들어간다. 재가 한숨처럼 쏟아져 나오고, 종이 제 무게로 천천히 내려앉는다."), n("광장을 걷던 이들이 일제히 멈췄다가, 다시 걷는다.")], do: CLEAR, to: "ready" },
    ready: {
      lines: [n("청동 종이 드러나 있다. 밧줄을 당기면 울린다. 저녁을 알리는 종이다."), n("광장에서는 아직 장이 서 있다. 아무도 하늘을 보지 않는다. 일부러 외면하는 듯하다."), re("…준비되면. 나는 여기 있어.", "calm", { with: "reshana" })],
      opts: [
        { text: "밧줄을 당긴다.", if: { flag: ["bell_word"] }, to: "sure" },
        { text: "밧줄을 당긴다.", if: { not: "bell_word" }, to: "ring" },
        { text: "아직이다." },
      ],
    },
    sure: {
      lines: [n("울리면 하루가 끝난다. 저 사람들에게 무언가를 묻는 것도 끝이다."), n("산파에게 물을 것이 아직 남아 있다.", { not: "ledger_where" })],
      opts: [{ text: "울린다.", to: "ring" }, { text: "조금만 더 있다가." }],
    },
    ring: {
      lines: [
        n("당신은 당긴다."),
        n("첫 소리는 재에 먹힌다. 두 번째 소리는 광장에 닿는다. 세 번째 소리에 모두가 고개를 든다."),
        n("장사꾼이 좌판을 덮는다. 빵집의 여자가 앞치마를 벗어 접는다. 산파가 가방을 내려놓고 문지방에 앉는다. 긴 하루였다는 듯이, 다들 어깨를 두드린다."),
        n("그리고 앉은 자리에서, 하나씩, 흙이 된다. 무너지는 게 아니라 잠드는 것이다."),
        n("재 위로 풀이 돋는다. 스무 해 동안 기다린 풀이다."),
        s("…저녁이 되었습니다.", "sad", { with: "surina" }), v("다들, 잘 자.", "sad", { with: "vistra" }), w("근무 끝이다.", "calm", { with: "westra" }), gu("평안히 가십시오.", "calm", { with: "gureum" }), t("저 소리, 별까지 갔을 거예요.", "smile", { with: "tallis" }),
      ],
      do: [{ flag: "bell_tolled" }, { flag: "diggers_left" }, { xp: 300 }],
    },
    rung: { lines: [n("종은 바람이 불 때마다 아주 낮게 운다. 이제는 아무도 기다리지 않는 소리다. 듣기 좋다.")] },
  },
};

// ---- 산파의 장부

const PAGES: Line[] = [
  n("받은 아이의 이름과 날짜, 어미의 이름, 그리고 한마디씩. '크게 울었음.' '발가락이 여섯. 말하지 않기로 함.' '모드의 딸. 도레트. 크게 울었음.'"),
  n("마지막 장. 하룻밤에 아이 둘. 하나에는 '곧 숨이 멎음'이라고, 다른 하나에는 '새벽에 수도원으로 보냄'이라고 적혀 있다."),
  n("한쪽에는 왕관이 작게 그려져 있다. 어느 쪽인지는 알 수 없다. 물이 번져 두 줄이 하나로 엉겼다. 물이 아니라 눈물이었는지도 모른다."),
];
export const midwifebox: Scene = {
  title: "침대 밑의 함",
  start: [{ if: { flag: "ledger_have", not: "ledger_done" }, to: "again" }, { if: { not: ["ledger_have", "ledger_done"] }, to: "open" }],
  beats: {
    open: {
      lines: [n("재가 문지방을 넘어 방 안까지 쌓였다. 침대는 정갈하고, 그 밑에 납작한 함이 있다. 재 위에 손자국 하나 없다."), n("도레트보다 당신이 먼저 왔다.", { flag: "doret_met" })],
      opts: [
        { text: "노파의 말대로 침대 다리를 돌려 함을 꺼낸다.", if: { flag: "ledger_where" }, to: "take" },
        { text: "함을 끌어낸다.", if: { not: "ledger_where" }, check: { skill: "조사", dc: 13, ok: "take", no: "stuck", react: { cora: [["침대 다리가 열쇠였어! 이 할머니, 우리 쪽 사람이네.", "laugh"], ["당기지 마. 돌려. 뭔가를 돌려야 돼.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    stuck: { lines: [n("함은 바닥에 붙은 것처럼 꿈쩍도 하지 않는다. 여는 법을 아는 사람은 하나뿐일 것이다. 지금도 저 밖을 걷고 있다.")] },
    take: { lines: [n("딸깍. 함이 미끄러져 나온다. 안에는 기름종이로 싼 장부와, 배냇저고리 하나."), ...PAGES, k("이런 걸 찾는 사람은 대답이 필요한 게 아니야. 종이가 필요한 거지.", "calm", { with: "callista" })], do: [{ flag: "ledger_have" }, { flag: "ledger_word" }, { flag: "noble_book" }, { xp: 125 }], to: "choose" },
    again: { lines: [n("빈 함이다. 장부는 당신이 가지고 있다. 마지막 장은 여전히 번져 있다.")], to: "choose" },
    choose: {
      lines: [n("장부를 어떻게 할까. 이걸 탐내는 사람은 여럿이다.")],
      opts: [
        { text: "로완에게 건넨다.", if: { with: "rowan" }, to: "rowan" },
        { text: "태운다.", to: "burn" },
        { text: "지니고 간다." },
      ],
    },
    rowan: {
      lines: [
        n("로완은 선 채로 마지막 장을 읽는다. 끝까지 읽고, 처음부터 다시 읽는다."),
        ro("둘이었네. 하나는 죽었고.", "sad"),
        ro("내가 산 쪽인 건 확실하네. 왕인지는 몰라도. …그거면 되지 않아?", "smile"),
        n("그녀는 배냇저고리를 접어 품에 넣는다. 장부는 제 등불에 가져다 댄다. 불은 그녀의 손끝에서 난 것 같기도 하다."),
        ro("이 애 이름은 내가 외울게. 아무도 못 쓰게."),
      ],
      do: [{ flag: "ledger_rowan" }, { flag: "ledger_done" }, { flag: "rowan_blood" }, { xp: 150 }],
    },
    burn: { lines: [n("종이는 금방 탄다. 이름들이 하나씩 밝아졌다가 사라진다. 재 위에 재가 내린다."), n("이제 이 물음에 답할 수 있는 것은 아무것도 없다. 누군가는 몹시 화를 낼 것이다."), a("잘했다. 어떤 발자국은 지우는 게 낫다.", "calm", { with: "naivara" })], do: [{ flag: "ledger_burnt" }, { flag: "ledger_done" }, { xp: 100 }] },
  },
};

// ---- 숲의 물건

export const burrowmap: Scene = {
  title: "벽에 그린 물길",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("움막의 흙벽에 숯으로 물줄기를 그렸다. 개울 하나하나, 샘 하나하나. 손가락으로 따라가면 물소리가 날 것 같다."),
        n("줄기 하나만 여러 번 덧그어 까맣다. 이 숲에서 나가 남쪽으로 간다. 끝에는 작은 집들이 그려져 있다. 판달린이다."),
        n("집들 옆에 글자가 있다. 썼다가 지우고, 또 썼다가 지웠다. '미안.'"),
      ],
      do: [{ flag: "plan_seen" }],
      opts: [
        { text: "재가 물을 따라간다면, 이건 무엇을 하려는 그림일까?", if: { not: "plan_known" }, check: { skill: "자연", dc: 12, adv: { cls: ["druid", "ranger"] }, ok: "know", no: "dont", react: { naivara: [["둑 셋을 옮기면 사흘이다. …누가 이걸 매일 셈하고 있었다.", "sad"], ["물길을 읽는 데는 시간이 든다.", "calm"]], vistra: [["그림 잘 그린다! …어, 이거 우리 마을이야?", "surprise"], ["그냥 예쁜 그림 같은데.", "blink"]] } } },
        { text: "손대지 않고 물러선다." },
      ],
    },
    know: { lines: [n("둑의 자리가 셋 표시되어 있다. 그 셋을 옮기면 이 숲의 물이 모두 판달린 쪽으로 간다. 물이 가면 재도 간다."), n("그림의 숯은 오래된 것과 새것이 겹쳐 있다. 매일 밤 새로 그리기만 하고 한 번도 실행하지 않은 사람의 그림이다.")], do: [{ flag: "plan_known" }, { xp: 75 }] },
    dont: { lines: [n("물줄기와 집과, 지운 '미안'. 그 셋이 무엇을 뜻하는지는 그린 사람에게 물어야겠다.")] },
  },
};

export const cairn: Scene = {
  title: "막힌 샘",
  start: [{ if: { flag: "vale_washed" }, to: "after" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("골짜기의 샘을 돌무더기가 막고 있다. 재꾼들이 갱목을 내리느라 쌓은 돌이다. 돌 틈에서 물이 가늘게 운다."), n("아래쪽의 덤불들은 재를 마시고 뒤틀렸다. 물이 흐르면 씻길 것이다.")],
      opts: [
        { text: "돌을 하나씩 들어낸다.", check: { skill: "운동", dc: 13, adv: { with: "surina" }, ok: "flow", no: "slip", react: { surina: [["물이 찹니다. 좋은 물입니다.", "smile"], ["발밑을 조심하십시오.", "surprise"]], tallis: [["물이 노래해요. 오래 참았나 봐요.", "smile"], ["아, 발가락. 괜찮아요?", "surprise"]] } } },
        { text: "쐐기가 되는 돌을 찾는다.", check: { skill: "자연", dc: 12, ok: "flow", no: "slip", react: { roywyn: [["그거야. 그 못생긴 놈. 늘 못생긴 놈이 받치고 있지.", "laugh"], ["아니, 그 옆에. 아니, 그 옆에 옆에.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    slip: { lines: [n("돌 하나가 미끄러져 발등을 스친다. 샘은 여전히 가늘게 운다. 조금 비웃는 것 같기도 하다.")] },
    flow: { lines: [n("쿵, 하고 한 번. 그러고는 물이 달린다. 잿빛 골짜기 바닥을 맑은 줄 하나가 가르며 내려간다."), n("웅크리고 있던 덤불들이 물에 닿자 부르르 떤다. 하나씩, 천천히, 그냥 덤불이 된다.")], do: [{ flag: "vale_washed" }, { flag: "reshana_trust" }, { gone: "vale" }, { xp: 150 }] },
    after: { lines: [n("샘은 맑고 차다. 돌 틈에 벌써 작은 싹이 하나 나 있다.")] },
  },
};

export const vinegate: Scene = {
  title: "덩굴이 엉킨 문",
  start: [{ if: { not: "warden_way" }, to: "open" }],
  beats: {
    open: {
      lines: [n("덩굴이 길을 막고 있다. 아무렇게나 엉킨 것 같지만, 매듭이 모두 한 방향이다. 손으로 엮은 것이다.")],
      opts: [
        { text: "매듭을 따라가며 푼다.", check: { skill: "생존", dc: 15, adv: { cls: ["druid", "ranger"] }, ok: "opened", no: "tight", react: { naivara: [["숲지기의 매듭이다. 살아 있는 채로 묶는다.", "smile"], ["힘으로는 안 된다. 덩굴은 고집이 세다.", "calm"]] } } },
        { text: "칼로 끊으며 길을 낸다. 가시가 만만치 않다.", to: "hack" },
        { text: "불을 붙인다.", if: { cls: ["wizard", "sorcerer", "warlock"] }, to: "scorch" },
        { text: "다른 길을 찾는다." },
      ],
    },
    hack: { lines: [n("덩굴은 끊어질 때마다 휘둘러 온다. 백 번쯤 베자 팔이 온통 피투성이다. 백 번쯤 더 벤다."), n("동쪽으로 난 오솔길이 드러난다. 바람에서 돌과 물의 냄새가 난다. 성 쪽이다."), n("등 뒤에서 잘린 매듭들이 천천히 시든다. 누군가 여러 해를 들여 엮은 것이었다.")], do: [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { flag: "vines_cut" }, { wear: 0.35 }, { xp: 50 }] },
    scorch: { lines: [n("산 덩굴은 잘 타지 않는다. 잘 타지 않는 만큼 오래 비명을 지른다. 나무가 비명을 지를 리 없는데도."), n("검은 줄기 사이로 동쪽 오솔길이 드러난다. 돌과 물의 냄새. 성 쪽이다.")], do: [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { flag: "vines_cut" }, { xp: 50 }] },
    tight: { lines: [n("풀수록 조인다. 덩굴이 당신을 가늠하고, 아직은 아니라고 정한 것 같다. 이 길을 아는 사람에게 물어야겠다.")] },
    opened: { lines: [n("마지막 매듭이 풀리자 덩굴이 스스로 양옆으로 물러난다. 그 너머로 동쪽으로 난 오솔길이 있다. 발자국은 짐승의 것과, 맨발의 것뿐이다."), n("바람에서 돌과 물의 냄새가 난다. 성 쪽이다.")], do: [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { xp: 100 }] },
  },
};

// ---- 망루

export const spireroot: Scene = {
  title: "금이 간 밑돌",
  start: [{ if: { not: "tower_down" }, to: "open" }],
  beats: {
    open: {
      lines: [n("망루의 남쪽 밑돌 둘이 갈라졌다. 탑 전체가 아주 조금 기울어 있고, 돌 틈마다 재가 가득 찼다."), n("습관으로 서 있다더니, 정말이다.", { flag: "tower_hint" }), n("탑의 그늘에서 용이 하품을 한다. 소리는 어린 여자의 것이다.", { here: "irsas" })],
      opts: [
        { text: "밑돌을 빼낸다.", check: { skill: "운동", dc: 15, adv: { flag: "tower_hint" }, ok: "down", no: "holds", react: { roywyn: [["무너진다! 뛰어! 내가 아니라 네가 뛰라고!", "shout"], ["거기 말고 옆에 거. 내가 짚어 줄까?", "blink"]], surina: [["물러나십시오!", "shout"], ["제가 같이 밀겠습니다.", "fight"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    holds: { lines: [n("돌이 손가락 한 마디쯤 움직인다. 탑이 끙 하고 앓는다. 머리 위에서 재가 한 줄기 흘러내린다. 아직은 버틴다.")] },
    down: { lines: [n("돌이 빠진다. 탑은 잠시 그대로 서 있다. 무슨 일이 일어났는지 모르는 듯이."), n("그러고는 안다."), n("스무 해 치의 재가 폭포처럼 용의 등 위로 쏟아진다.", { here: "irsas" })], do: [{ flag: "tower_down" }, { flag: "irsas_ashed" }, { xp: 75 }, { rouse: "drake" }] },
  },
};

const FREED: Effect[] = [{ flag: "voices_free" }, { xp: 100 }];
export const voicejars: Scene = {
  title: "목소리를 담은 단지",
  start: [{ if: { not: "voices_free" }, to: "open" }],
  beats: {
    open: {
      lines: [n("단지와 조개껍데기와 병. 귀를 대면 저마다 다른 사람이 말한다. '금방 올게.' '아빠, 이거 봐.' '…열둘. 하나가 모자라.' '실례합니다.'"), n("그 가운데 하나는 당신의 목소리다.", { flag: "irsas_pact" })],
      opts: [
        { text: "마개를 모두 열어 준다.", if: { none: "irsas" }, to: "free" },
        { text: "용이 보지 않는 사이에 마개를 연다.", if: { here: "irsas" }, check: { skill: "손재주", dc: 15, ok: "free", no: "caught", react: { cora: [["들었어? 못 들었지? 그게 내 말이야.", "wink"], ["아. 저쪽이 귀가 더 밝네.", "surprise"]] } } },
        { text: "바닥에 깔린 반짝이는 것을 뒤진다.", if: { none: "irsas", not: "irsas_hoard" }, to: "loot" },
        { text: "도로 내려놓는다." },
      ],
    },
    free: { lines: [n("마개가 하나씩 열린다. 목소리들이 한꺼번에 쏟아져 나와, 잠깐 동안 탑 둘레가 장날처럼 시끄럽다. 그러고는 조용해진다."), n("먼 데서 누군가 제 이름을 듣고 돌아보았을지도 모른다."), c("야, 방금 우리 엄마 목소리 있었던 것 같은데. …아니겠지.", "sad", { with: "cora" })], do: FREED },
    caught: { lines: [n("'내려놔.' 등 뒤에서 말하는 것은 당신의 목소리다."), n("용의 숨이 뒷목에 닿는다. 당신은 아주 천천히 내려놓는다. 용이 이번 한 번은 봐주는 모양이다.")] },
    loot: { lines: [n("용은 금에 관심이 없었지만, 금을 가진 사람들은 여기서 목소리를 두고 갔다. 급히 떠난 이들의 물건이 재 속에 묻혀 있다.")], do: [{ flag: "irsas_hoard" }, { gold: 90 }, { potion: 1 }, { item: "focusring" }] },
  },
};
