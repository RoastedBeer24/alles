// 선더트리의 사람들 (docs/act1/forest.md): 재를 파는 품삯꾼 여섯, 마지막 하루를 되풀이하는 재가 된 사람들, 망루의 어린 녹룡.
//
// 재가 된 사람은 그날의 일에만 그날의 말로 답한다. 지금의 일을 물으면 듣지 못한다.
// 이르사스는 남의 목소리로 말하기를 좋아하고, 제 목소리로 말할 때는 어리다. 돈에는 관심이 없다.

import { CALL } from "./mine-callers";
import { n, voice } from "./say";
import type { Cond, Effect, Opt, Scene } from "./types";

const ir = voice("irsas"), dt = voice("doret"), hs = voice("hask"), wi = voice("willa"), ju = voice("juno"), to = voice("tolm"), rv = voice("reeve"), or = voice("orsa"), ma = voice("maud"), br = voice("brann");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), r = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana");

// ---- 재꾼

/** 재꾼들이 삽을 놓고 떠난다. */
const AWAY: Effect[] = [{ flag: "diggers_left" }];
const HOLDS: Cond = { flag: "ledger_have", not: "ledger_done" };

export const doret: Scene = {
  start: [{ if: { flag: "bell_tolled" }, to: "tolled" }, { if: { flag: "doret_mother", not: "doret_sat" }, to: "reunion" }, { if: { flag: "doret_mother" }, to: "stays" }, { if: { flag: "digger_in" }, to: "crew" }, { if: { flag: "doret_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        dt("거기 서. 유령이면 지나가고, 사람이면 말해."),
        n("코와 입을 천으로 가린 여자가 삽에 기대서 있다. 천 위로 보이는 눈가에 오래된 화상 자국이 있다."),
        dt("사람이네. 잘됐다. 삽질할 줄 알아? 하루 금화 하나, 저녁 포함."),
        k("후한 값이네. 후한 값에는 이유가 있지.", "calm", { with: "callista" }),
      ],
      do: [{ flag: "doret_met" }],
      to: "ask",
    },
    again: { lines: [dt("또 왔네. 삽은 저기 있어.")], to: "ask" },
    crew: { lines: [dt("왔어, 신참. 광장 쪽은 오늘 건드리지 마. 걷는 놈들이 많아.")], to: "ask" },
    ask: {
      lines: [dt("용건.")],
      opts: [
        { text: "일하고 싶어요.", if: { not: "digger_in" }, to: "hire" },
        { text: "뭘 찾고 있어요?", once: true, to: "seek" },
        { text: "누가 시킨 일이에요?", if: { flag: "digger_in" }, once: true, to: "boss" },
        { text: "누가 시킨 일이에요?", if: { not: "digger_in" }, once: true, check: { skill: "통찰", dc: 12, ok: "boss", no: "noboss", react: { callista: [["입은 거짓말해도 손은 못 하지. 저 손, 새 금화를 만졌어.", "smile"], ["얼굴을 가린 사람은 읽기 어렵네.", "blink"]] } } },
        { text: "이 마을을 잘 아네요. 지도도 안 보고.", if: { not: "doret_child" }, check: { skill: "통찰", dc: 13, adv: { flag: "maud_dori" }, ok: "child", no: "nochild", react: { surina: [["여기가 고향이십니까.", "sad"], ["그저 일을 잘하는 분일지도 모릅니다.", "calm"]] } } },
        { text: "빵집의 재가 된 사람이 '도리'를 찾던데요.", if: { flag: ["maud_dori", "doret_child"] }, to: "mother" },
        { text: "장부라면 여기 있어요. 값을 말해 봐요.", if: HOLDS, to: "sell" },
        { text: "종루의 재를 같이 파 줄 수 있어요?", if: { flag: "bell_word", not: "bell_clear" }, to: "nobell" },
        { text: "이만 여기서 떠나요. 재가 일어난 건 당신들 삽 때문이에요.", if: { flag: "ash_word" }, check: { skill: "위협", dc: 15, adv: { flag: "willa_out" }, ok: "scared", no: "laughs", react: { westra: [["물러날 때를 아는 것도 병법이다.", "calm"], ["흔들리지 않는군. 좋은 대장이다. 아깝게도.", "calm"]] } } },
        { text: "당신들을 여기 묻겠어.", do: [{ turn: true }] },
        { text: "가 볼게요." },
      ],
    },
    hire: { lines: [dt("좋아. 규칙 셋. 천으로 입 가려. 재가 걷는 걸 보면 비켜 줘. 새가 안 울면 지붕 밑으로 뛰어."), n("그녀가 새 천과 삽을 던져 준다. 천에서 사과 냄새가 난다."), dt("넷째. 산파네 집은 내가 들어가. 아무도 먼저 안 들어가.", "fight")], do: [{ flag: "digger_in" }, { flag: "gale_hint" }, { gold: 3 }, { xp: 50 }], to: "ask" },
    seek: { lines: [dt("책. 낡은 장부 하나. 금붙이는 나오는 대로 나눠 갖고, 책은 나한테 가져와."), dt("산파가 쓰던 거야. 자기가 받은 아이들을 적어 둔 거.")], do: [{ flag: "ledger_word" }], to: "ask" },
    boss: { lines: [dt("몰라. 진짜야. 젊은 남자가 왔어. 웃으면서, 사과를 깎으면서. 껍질을 한 번도 안 끊더라."), dt("선금이 전부 새 돈이야. 긁힌 자국 하나 없어. 그런 돈은 캐묻는 순간 끊겨."), c("또 그 사람이야? 그 사람은 사과값만으로 망하겠다.", "blink", { with: "cora" })], do: [{ flag: "town_coin" }, { flag: "peel_seen" }, { flag: "ledger_word" }, { flag: "noble_book" }, { xp: 50 }], to: "ask" },
    noboss: { lines: [dt("돈 주는 사람. 더 알면 덜 받아.")], to: "ask" },
    nochild: { lines: [dt("파다 보면 알게 돼. 집은 다 비슷하게 생겼으니까."), n("대답이 조금 빠르다.")], to: "ask" },
    child: {
      lines: [
        n("그녀는 한참 동안 삽날의 재를 턴다."),
        dt("다섯 살이었어. 우물 속에 있었고. 누가 두레박에 넣어서 내렸대. 누가 그랬는지는 기억 안 나."),
        dt("그 산파 책에 내 이름도 있을 거야. 누구 딸이었는지. 그거 하나 보고 넘길 거야.", "sad"),
      ],
      do: [{ flag: "doret_child" }, { flag: "ledger_word" }, { xp: 75 }],
      to: "ask",
    },
    mother: {
      lines: [
        n("삽이 쓰러진다. 그녀는 줍지 않는다."),
        dt("…그 이름, 아무한테도 말한 적 없는데.", "surprise"),
        n("그녀는 입을 가린 천을 벗고, 사람들에게 삽을 놓으라고 손짓한다."),
        dt("밥 먹으러 간다고 해 줘. 늦었다고. …아니야. 내가 말할게.", "sad"),
        n("그녀는 빵집 쪽으로 걷는다. 뛰지 않으려고 애쓰는 걸음이다."),
      ],
      do: [{ flag: "doret_mother" }, { flag: "bell_word" }, { xp: 200 }, { walk: [104.4, 75.4] }],
    },
    reunion: {
      lines: [
        n("재가 된 여자가 도레트에게 빈손을 내밀고 있다. 작은 빵 하나를 쥔 모양의 손이다. 도레트는 그것을 두 손으로 받는다."),
        dt("식겠다. …식겠네, 엄마.", "sad"),
        v("…나 안 울어. 재가 들어갔어. 진짜야.", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "doret_sat" }],
      to: "stays",
    },
    stays: {
      lines: [dt("애들은 보냈어. 돈도 돌려줄 거고. 난 여기 있을 거야. 하루가 끝날 때까지.", "sad", { flag: "diggers_left" }), dt("일은 끝났어. 누가 뭐래도, 우리 마을은 내가 안 파.", { not: "diggers_left" })],
      opts: [
        { text: "종을 울리면 끝나요. 종루의 재를 파야 해요.", if: { not: ["bell_clear", "ash_loosed"] }, to: "dig" },
        { text: "종은 준비됐어요. 작별 인사를 해 둬요.", if: { flag: "bell_clear" }, to: "ready" },
        { text: "이 마을을 숲이 덮을 거예요. 나가 있어요.", if: { flag: "root_plan" }, to: "leave" },
        { text: "장부예요. 당신 이름도 있어요.", if: HOLDS, to: "page" },
        { text: "곁에 있어 줘요." },
      ],
    },
    dig: { lines: [dt("파는 거라면 우리가 제일 잘하지.", "smile"), n("여섯이 종루에 매달린다. 이번에는 아무도 품삯을 묻지 않는다. 해가 한 뼘 기울 무렵, 재 속에서 청동의 어깨가 드러난다."), dt("다 팠어. 이제 가라고 할게. 울리는 건… 네가 해 줘. 나는 엄마 옆에 있을 거니까.", "sad")], do: [{ flag: "bell_clear" }, ...AWAY, { xp: 100 }] },
    ready: { lines: [dt("했어. 다섯 살 때 못 한 거까지.", "smile"), dt("울려. 나는 준비됐어.")] },
    leave: { lines: [n("그녀는 빵집을 돌아보고, 오래 고개를 끄덕인다."), dt("나무 밑이면, 그늘은 있겠네."), dt("데리고 나갈게. 아무도 안 남게.")], do: [...AWAY, { leave: true }] },
    page: { lines: [n("그녀의 손가락이 줄을 따라 내려가다 멈춘다. '모드의 딸. 도레트. 크게 울었음.'"), dt("크게 울었대.", "laugh"), n("그녀는 그 줄만 오래 읽고, 책을 덮어 돌려준다. 다른 장은 보지 않는다.")], do: [{ flag: "doret_page" }, { xp: 75 }], to: "stays" },
    sell: {
      lines: [n("가린 천 위로 눈이 커진다."), dt("그걸 네가 왜… 아니. 됐어. 금화 백이십. 그 사람이 준 선금 전부야.")],
      opts: [
        { text: "넘긴다.", to: "sold" },
        { text: "읽고 나서 누구한테 가는지 알고 넘기는 거예요?", if: { flag: "doret_child" }, to: "peek" },
        { text: "안 팔아요.", to: "ask" },
      ],
    },
    peek: { lines: [dt("…왕의 아이. 그래, 들었어. 문 하나 열겠다고 아이를 찾는 거라며."), n("그녀는 돈주머니를 도로 묶는다."), dt("내 줄만 보여 줘. 나머지는 못 본 걸로 할게. 못 찾았다고 하지, 뭐. 재 속에 뭐가 남겠어.")], do: [{ flag: "doret_page" }, { xp: 100 }, ...AWAY], to: "peeked" },
    peeked: { lines: [n("그녀는 '도레트. 크게 울었음.'이라는 줄을 손끝으로 짚고 웃는다. 그날 저녁, 천막이 걷힌다.")], do: [{ leave: true }] },
    sold: { lines: [n("그녀는 책을 천으로 세 번 싼다. 한 장만이라도 펴 보고 싶은 얼굴이지만, 끝내 펴지 않는다."), dt("끝났다! 짐 싸!", "shout"), ro("…저기 내가 있었을지도 모르는데.", "sad", { with: "rowan" })], do: [{ flag: "ledger_sold" }, { flag: "ledger_done" }, { gold: 120 }, { xp: 50 }, ...AWAY, { leave: true }] },
    nobell: { lines: [dt("종? 종은 녹이면 값이 나가지. 울려서 뭐 하게."), n("그녀는 종루 쪽을 보지 않는다. 일부러 보지 않는 것 같다.")], to: "ask" },
    scared: { lines: [n("뒤에서 삽 소리가 멎는다. 다들 듣고 있었다."), dt("…알아. 첫날 밤부터 알았어."), dt("짐 싸. 돈은 내가 어떻게든 할게."), n("천막은 놀랄 만큼 빨리 걷힌다. 다들 진작부터 그러고 싶었던 모양이다.")], do: [{ xp: 150 }, ...AWAY, { leave: true }] },
    laughs: { lines: [dt("여기 여섯이서 한 달을 잤어. 밤마다 천막 밖으로 재가 걸어 다니는데."), dt("그런 데서 자는 사람을 뭘로 겁줘?", "smile")], to: "ask" },
    tolled: {
      lines: [
        n("도레트는 빵집 앞 계단에 앉아 있다. 옆자리에는 새로 난 풀 한 줌이 앉은 사람 모양으로 자랐다."),
        dt("종이 울리니까 손을 내리더라. 빵을 내려놓고, 앞치마를 벗어서 접고. 그리고 앉았어. 피곤했나 봐."),
        dt("여기 살 거야. 화덕이 아직 멀쩡해. 불만 때면 돼.", "smile"),
        gu("빵 냄새가 나는 마을은 금방 마을이 됩니다.", "smile", { with: "gureum" }),
      ],
      do: [{ food: 2, what: "bread" }],
    },
  },
};

export const hask: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [hs("말 걸지 마. 숫자 까먹어."), n("그는 재 더미를 삽으로 정확히 같은 크기로 떠서 정확히 같은 자리에 붓는다.")],
      opts: [
        { text: "저 사람들, 어떻게 막아요?", once: true, to: "water" },
        { text: "삽질이 예술이네요.", once: true, to: "art" },
        { text: "계속해요." },
        { text: "삽이 들어갈 때마다 숨을 뱉네요. 누구한테 배웠어요?", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "spade", up: true },
      ],
    },
    water: { lines: [hs("재는 젖으면 굳는다. 지난주에 하나가 물통에 부딪혔다. 물을 뒤집어쓰더니 그대로 섰다. 석상처럼."), hs("윌라는 울었다. 나는 물통을 문 앞에 하나씩 놨다. 자기 전에.")], do: [{ flag: "water_hint" }, { xp: 25 }], to: "open" },
    art: { lines: [hs("아버지가 무덤을 팠다. 네모가 반듯해야 편히 잔다고 했다."), hs("여긴 다 비뚤다. 그래서 못 자는 거다.", "sad")], to: "open" },
    spade: { lines: [hs("안 배웠다. 그래야 허리가 안 나간다."), n("삽이 두 번 더 오간다."), hs("…너도 뭘 오래 한 사람이구나.", "blink")], do: [{ xp: 40 }], to: "open" },
  },
};

export const willa: Scene = {
  start: [{ if: { flag: "willa_out" }, to: "thanks" }, { to: "open" }],
  beats: {
    open: {
      lines: [wi("콜록. 가까이 오지 마세요. 옮는 건 아닌데, 콜록, 튀어요."), n("그녀가 손수건을 접는다. 손수건에 묻은 것은 피가 아니라 재다.")],
      opts: [
        { text: "치유 물약을 건넨다.", if: { potion: true }, do: [{ potion: -1 }], to: "cure" },
        { text: "숨을 이렇게 쉬어 봐요. 길게, 코로만.", check: { skill: "의학", dc: 13, ok: "cure", no: "worse", react: { vistra: [["와, 나도 그거 써먹을래.", "surprise"], ["등! 등을 두드려 줘!", "shout"]], gureum: [["좋은 호흡입니다.", "smile"], ["숨이 엇갈렸습니다.", "calm"]] } } },
        { text: "밤에 무슨 소리 못 들었어요?", once: true, to: "voice" },
        { text: "몸조심해요." },
      ],
    },
    voice: { lines: [wi("언니요. 언니가 저쪽 탑에서 불러요. '윌라, 나 여기 있어' 하고."), wi("언니는 네버윈터에 있거든요. 콜록. 근데 목소리가 정말 똑같아요.", "sad"), a("흉내다. 숲의 어떤 새도 이름은 부르지 않는다.", "calm", { with: "naivara" })], do: [{ flag: "irsas_word" }], to: "open" },
    worse: { lines: [n("기침이 더 길어진다. 그녀가 손을 저어 괜찮다고 한다. 괜찮아 보이지 않는다.")], to: "open" },
    cure: { lines: [n("숨이 뚫리는 소리가 들린다. 그녀는 가만히 앉아서, 한참 동안 숨만 쉰다."), wi("…조용하네요. 제 가슴이요.", "surprise"), wi("저 그만둘래요. 도레트 언니한테 말해 주세요. 아니, 제가 말할게요. 품삯은 안 받아도 돼요."), wi("이거 가지세요. 판 데서 나온 거예요. 저는 무서워서 못 끼겠더라고요.", "smile")], do: [{ flag: "willa_out" }, { item: "wardring" }, { xp: 75 }] },
    thanks: { lines: [wi("오늘 아침엔 한 번밖에 안 했어요. 기침이요. 세고 있거든요.", "smile")] },
  },
};

export const juno: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [ju("밟지 마요! 거기, 접시! 아니, 접시였던 거!"), n("노움이 붓으로 재를 턴다. 상자마다 이름표가 붙어 있다. '숟가락(슬픔)', '숟가락(평범)'.")],
      opts: [
        { text: "망루에 대해 아는 게 있어요?", if: { not: ["tower_down", "tower_hint"] }, to: "tower" },
        { text: "값나가는 건 없어요?", once: true, to: "worth" },
        { text: "이름표가 특이하네요.", once: true, to: "labels" },
        { text: "계속 털어요." },
      ],
    },
    tower: { lines: [ju("구조 말이죠? 끔찍하죠! 남쪽 밑돌 둘이 갈라져서, 지금 저걸 세우고 있는 건 습관이에요."), ju("용이 앉을 때마다 조마조마해요. 누가 그 밑돌을 하나만 빼면, 음, 저는 안 볼래요. 아뇨, 볼래요.", "surprise"), r("습관으로 서 있는 탑이라. 우리 쪽에선 그걸 '내일 무너질 탑'이라고 해.", "smile", { with: "roywyn" })], do: [{ flag: "tower_hint" }, { flag: "irsas_word" }, { xp: 25 }], to: "open" },
    worth: { lines: [ju("다 값나가죠. 돈으로는 아니고요."), ju("돈으로 칠 거면 산파네 장부가 제일 비싸고, 그다음이 종이에요. 드워프가 만든 청동이라 재 속에서도 안 썩었거든요.")], do: [{ flag: "ledger_word" }], to: "open" },
    labels: { lines: [ju("이 숟가락은 아이 거예요. 이빨 자국이 있어요. 그래서 슬픔이요."), ju("저건 그냥 숟가락이고요. 숟가락도 사정이 다 달라요.", "sad")], to: "open" },
  },
};

export const tolm: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [to("재는 돌보다 고약해. 돌은 무너지기 전에 소리라도 내지.")],
      opts: [
        { text: "종루를 파내려면 어떻게 해야 해요?", if: { flag: "bell_word", not: "bell_clear" }, to: "bell" },
        { text: "종루의 재를 파 줘요. 술은 살게요.", if: { flag: "tolm_bell", gold: 15, not: "bell_clear" }, do: [{ gold: -15 }], to: "dig" },
        { text: "드워프가 이런 일을 해요?", once: true, to: "why" },
        { text: "수고해요." },
      ],
    },
    bell: { lines: [to("위에서 파면 평생 파지. 북쪽 밑에 재 빼는 구멍이 있어. 종 만드는 드워프는 꼭 하나 뚫어 놔. 새집 치우라고."), to("거길 트면 제 무게로 쏟아져. 손재주 있는 놈이면 혼자도 해. 아니면 내가 하고. 맨정신으론 말고.", "smile")], do: [{ flag: "tolm_bell" }, { flag: "bell_hint" }, { xp: 25 }], to: "open" },
    dig: { lines: [n("그는 돈을 세고, 장갑에 침을 뱉고, 종루의 북쪽 밑돌을 곡괭이로 한 번 친다. 딱 한 번."), n("재가 한숨처럼 쏟아져 나온다. 그 위로 청동 종이, 스무 해 만에 제 무게로 흔들린다. 울리지는 않는다. 아직은."), to("도레트한텐 새집 치웠다고 해.", "wink")], do: [{ flag: "bell_clear" }, { xp: 75 }] },
    why: { lines: [to("갱이 닫혔어. 그다음 갱도 닫혔고. 받칠 게 없으면 받치던 놈은 뭘 하나."), to("재라도 받쳐야지.", "sad")], to: "open" },
  },
};

export const reeve: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [rv("쉿. 새 울지? 그럼 아직 괜찮아."), n("작은 망꾼은 짐수레에 등을 대고 북쪽 하늘만 본다. 말하는 동안에도 고개를 돌리지 않는다.")],
      opts: [
        { text: "새가 안 울면요?", if: { not: "gale_hint" }, to: "gale" },
        { text: "용은 언제 날아요?", once: true, to: "dragon" },
        { text: "좋은 귀네요.", to: "ear" },
      ],
    },
    gale: { lines: [rv("뛰어야지. 재바람이 와. 숨 열 번 쉴 동안에 지붕 밑으로. 앞이 하나도 안 보이고, 걷는 놈들이 빨라져."), rv("근데 그때는 아무도 너를 못 봐. 나도 못 봐. 도둑질하기엔 최고지. 안 해 봤어. 두 번밖에.", "wink")], do: [{ flag: "gale_hint" }, { xp: 25 }], to: "open" },
    dragon: { lines: [rv("맑으면 날고, 재바람 불면 웅크려. 날개에 재 앉는 걸 엄청 싫어해."), rv("한번은 재를 뒤집어썼는데 반나절을 못 날더라. 고양이처럼 털기만 하고.", "laugh")], do: [{ flag: "gale_hint" }, { flag: "irsas_word" }], to: "open" },
    ear: { lines: [rv("귀가 좋은 게 아니라 겁이 많은 거야. 겁 많은 놈이 오래 망을 봐.", "smile")] },
  },
};

// ---- 재가 된 사람들

export const orsa: Scene = {
  start: [{ if: { with: "rowan", not: "orsa_rowan" }, to: "rowan" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("재로 된 노파가 멈춰 선다. 한 손은 있지도 않은 가방을 든 모양이고, 눈은 감겨 있다. 당신 쪽으로 귀를 기울이지만, 그 귀는 스무 해 전에 머물러 있다."), or("비켜 주게. 물 끓는 소리가 나는데 산파가 길에 서 있으면 쓰나.", { not: "orsa_met" })],
      do: [{ flag: "orsa_met" }],
      opts: [
        { text: "장부는 어디 있어요?", if: { not: "ledger_where" }, once: true, to: "deaf" },
        { text: "오르사! 아이가 나오려고 해요!", if: { not: "ledger_where" }, to: "birth" },
        { text: "올해 받은 아이들은 어때요?", if: { flag: "ledger_have", not: "ledger_both" }, to: "both" },
        { text: "가방을 대신 들어 줄게요.", if: { not: "orsa_kind" }, to: "bag" },
        { text: "길을 비켜 준다." },
      ],
    },
    deaf: { lines: [n("노파는 듣지 못한다. 고개를 갸웃하고, 당신이 있는 자리를 바람처럼 지나치려 한다."), n("지금의 일은 그 귀에 닿지 않는 모양이다. 그날의 일이라면 모를까.")], to: "open" },
    birth: {
      lines: [
        n("노파의 등이 펴진다. 감긴 눈꺼풀 밑에서 눈이 움직인다."),
        or("이런, 벌써! 물부터 끓이게. 깨끗한 천, 제일 깨끗한 걸로!", "surprise"),
        or("장부는 두고 왔어. 동쪽 방 침대 밑, 함 속에. 적는 건 나중이야. 우선 울려야지, 애를."),
        n("그녀는 당신이 왔던 쪽으로 서둘러 간다. 세 걸음 만에 다시 느려진다. 어디로 가던 길인지 잊어버린 듯하다."),
        s("…스무 해 동안, 한 번도 늦지 않으려고 하신 거군요.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "ledger_where" }, { flag: "ledger_word" }, { xp: 75 }],
    },
    both: {
      lines: [
        or("둘. 하룻밤에 둘을 받았지. 하나는 비단에, 하나는 무명에."),
        or("누가 누구냐고? 벗겨 놓으면 똑같아. 둘 다 빨갛고, 둘 다 울었네."),
        n("그녀가 웃는다. 입가에서 재가 떨어진다."),
        or("그거면 됐지. 울면 산 거야.", "smile"),
        w("왕의 산파가 그렇다면 그런 거지. 근위병이 더 물을 건 없다.", "calm", { with: "westra" }),
      ],
      do: [{ flag: "ledger_both" }, { flag: "ledger_word" }, { xp: 100 }],
    },
    bag: { lines: [n("당신은 없는 가방을 받아 든다. 노파의 어깨가 내려간다. 광장 끝까지 함께 걷는 동안, 그녀는 한 번도 비틀거리지 않는다."), or("착한 사람일세. 자네도 내가 받았나?", "smile")], do: [{ flag: "orsa_kind" }, { xp: 50 }] },
    rowan: {
      lines: [
        n("노파의 걸음이 뚝 멎는다. 처음으로, 감긴 눈이 정확히 한 사람을 향한다. 로완이다."),
        or("…컸구나."),
        ro("나? 나를 알아?", "surprise"),
        n("재로 된 손이 로완의 뺨 가까이 왔다가, 닿기 전에 멈춘다. 재가 묻을까 봐서다."),
        or("울음소리가 좋았지. 온 집이 다 깼어.", "smile"),
        ro("둘 중에 누구였어? 비단이야, 무명이야? 저기, 할머니!", "sad"),
        n("그녀는 벌써 걷고 있다. 물이 끓는 집을 향해."),
        ro("…괜찮아. 울음소리가 좋았대. 그건 내 거잖아.", "smile"),
      ],
      do: [{ flag: "orsa_rowan" }, { flag: "ledger_word" }, { xp: 100 }],
    },
  },
};

export const maud: Scene = {
  start: [{ if: { flag: "doret_mother" }, to: "with" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("빵집 앞에서 재로 된 여자가 반죽을 민다. 반죽은 없고 손만 움직인다. 그러다 고개를 들고 골목을 살핀다."), ma("도리야! 밥 먹어라! 얘가 또 우물가에 갔나.")],
      do: [{ flag: "maud_dori" }],
      opts: [
        { text: "도리는 금방 온대요.", to: "soon" },
        { text: "도리가 누구예요?", to: "who" },
        { text: "그냥 지나간다." },
      ],
    },
    soon: { lines: [ma("그래? 그럼 작은 걸로 하나 남겨 놔야지. 그 애는 가장자리만 먹어."), n("그녀는 보이지 않는 빵을 떼어 창턱에 올려놓는다. 창턱의 재에는 그 자리만 작고 동그랗게 비어 있다.")], do: [{ xp: 25 }] },
    who: { lines: [ma("우리 딸. 다섯 살. 크게 울고, 크게 웃고."), n("그녀가 목 언저리를 짚는다. 거기 걸려 있던 것을 만지는 버릇인 모양이다. 재 속에 이름을 새긴 작은 나무패가 박혀 있다. '도레트'라고 읽힌다.", { not: "doret_met" }), n("그녀의 목에 이름을 새긴 작은 나무패가 박혀 있다. '도레트.' 당신은 그 이름을 쓰는 사람을 안다.", { flag: "doret_met" })], do: [{ flag: "doret_child" }, { xp: 50 }] },
    with: { lines: [n("여자는 이제 골목을 살피지 않는다. 손을 내민 채 그대로 서 있다. 누가 잡아 주었던 손이다.")] },
  },
};

export const brann: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("여관 주인이 보이지 않는 잔을 닦는다."), br("어서 오게. 오늘은 방이 꽉 찼네. 하늘이 저 모양이라 다들 발이 묶였어.")],
      opts: [
        { text: "한 잔 줘요.", once: true, to: "drink" },
        { text: "하늘이 어떤데요?", once: true, to: "sky" },
        { text: "산파는 어디 갔어요?", if: { not: "ledger_where" }, once: true, to: "midwife" },
        { text: "앉았다 간다." },
        { text: "빈 잔이 좋네요. 그대로 주세요.", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "hollow", up: true },
      ],
    },
    drink: { lines: [n("그가 아무것도 없는 손을 당신 앞에 내려놓는다. 당신은 마시는 시늉을 한다."), br("맛이 어떤가?"), n("뭐라고 답해도 그는 흐뭇하게 고개를 끄덕일 것이다. 그날 누군가 맛있다고 했던 모양이다."), t("맛있었어요. 진짜로요.", "smile", { with: "tallis" })], do: [{ xp: 25 }], to: "open" },
    sky: { lines: [br("붉어. 산이 화로처럼 붉어. 그래도 저녁 종은 울릴 테고, 종이 울리면 다들 집에 가겠지."), n("그는 문밖을 본다. 스무 해째, 종소리를 기다리는 얼굴이다.")], do: [{ flag: "bell_word" }], to: "open" },
    midwife: { lines: [br("오르사? 오늘 밤에만 두 번째 불려 나갔지. 아이가 나온다고만 하면 자다가도 뛰어."), br("부를 거면 그렇게 부르게. 다른 말은 귀에 안 들어와.", "smile")], do: [{ xp: 25 }], to: "open" },
    hollow: { lines: [br("허허, 채워 달란 말을 그렇게 하는 손님은 처음이군.", "laugh"), n("그가 보이지 않는 병을 기울인다. 당신은 넘치기 전에 손을 든다. 그는 정확히 그때 멈춘다.")], do: [{ xp: 40 }], to: "open" },
  },
};

// ---- 용

/** 목소리를 하나 내준다. */
const GIVE: Opt[] = [
  { text: "이름을 준다. 당신의 이름을 부르는 소리.", do: [{ flag: "voice_name" }], to: "given" },
  { text: "노래를 준다. 어릴 때 들은 자장가.", do: [{ flag: "voice_song" }], to: "given" },
  { text: "잊지 못하는 한마디를 준다.", do: [{ flag: "voice_word" }], to: "given" },
  { text: "그만둔다.", to: "ask" },
];

export const irsas: Scene = {
  start: [{ if: { at: "mine" }, to: "mine" }, { if: { flag: "irsas_pact" }, to: "friend" }, { if: { flag: "irsas_met" }, to: "again" }, { to: "meet" }],
  beats: {
    ...CALL.irsas,
    meet: {
      lines: [
        ir("'피른, 저녁 먹어.'"),
        n("여자의 목소리다. 다정하고, 조금 지쳐 있다. 목소리가 나온 곳에는 여자가 없다. 이끼 빛 비늘과, 접은 날개와, 재미있어하는 눈이 있다."),
        ir("어? 피른이 아니네. 그럼 이건 어때. '콜록, 언니?'", "smile"),
        n("이번에는 어린 여자의 기침까지 똑같다."),
        ir("나는 이르사스. 이 숲은 내 거야. 인사는 무릎으로 해도 되고, 말로 해도 돼. 말이 더 좋아.", "smile"),
        a("녹룡이다. 어리다. …그래도 용이다.", "surprise", { with: "naivara" }),
      ],
      do: [{ flag: "irsas_met" }],
      opts: [
        { text: "위대한 이르사스, 숲의 주인을 뵙습니다.", check: { skill: "공연", dc: 12, adv: { back: ["entertainer", "noble"] }, ok: "flatter", no: "dull", react: { callista: [["숨 쉬는 자리가 좋았어. 관객이 용이라 아쉽네.", "smile"], ["자기, 박자가 반 박 늦었어.", "blink"]], cora: [["얼굴 하나 안 빨개지네. 존경해.", "surprise"], ["무릎은 왜 꿇다 말았어?", "blink"]] } } },
        { text: "그 목소리들은 어디서 났어요?", to: "voices" },
        { text: "숲은 레샤나의 것이라던데.", if: { flag: "reshana_met" }, to: "whose" },
        { text: "무기를 든다.", do: [{ turn: true }] },
      ],
    },
    again: { lines: [ir("'왼발이 조금 무거운 사람.' 네 발소리야. 벌써 외웠어.", "smile")], to: "ask" },
    friend: { lines: [ir("왔네! 내 목소리! 아니, 네 목소리. 이제 내 거지만.", "laugh")], to: "ask" },
    flatter: { lines: [n("목이 한 뼘쯤 길어진다. 꼬리 끝이 바닥을 톡톡 친다."), ir("한 번 더.", "smile"), n("당신은 한 번 더 한다."), ir("좋아. 너는 내 백성 해도 돼. 첫 번째야. 다른 사람들은 다 도망갔거든.", "shy")], do: [{ flag: "irsas_liked" }, { xp: 75 }], to: "ask" },
    dull: { lines: [ir("방금 하품 나왔어. 들었어? 이것도 따라 할 수 있어. '위대한 이르사스으으.'")], to: "ask" },
    voices: { lines: [n("탑의 틈마다 단지와 조개껍데기와 빈 병이 끼워져 있다. 바람이 불면 저마다 다른 사람의 말을 한다."), ir("주웠어. 받았어. 바꿨어. 금은 다 똑같은 소리가 나는데, 목소리는 하나도 안 똑같아."), ir("네 것도 하나 줘. 그럼 나도 하나 줄게. 물어보는 거 하나.")], do: [{ flag: "voice_trade" }], to: "ask" },
    whose: { lines: [n("눈이 가늘어진다."), ir("걔는 나무 하나밖에 못 지켜. 나는 여기서 저기까지 다 봐."), ir("…걔 목소리는 못 얻었어. 물어봤는데 '싫어' 한마디만 했어. 그 '싫어'는 갖고 있어. 들을래?", "sad"), re("'싫어.'", "calm", { with: "reshana" }), ir("…와. 진짜가 낫네.", "surprise", { with: "reshana" })], do: [{ flag: "voice_trade" }], to: "ask" },
    ask: {
      lines: [ir("뭐 할까? 말해 봐. 크게. 또박또박.")],
      opts: [
        { text: "목소리를 하나 줄게요.", if: { flag: "voice_trade", not: "irsas_pact" }, to: "trade" },
        { text: "그 목소리들은 어디서 났어요?", if: { not: "voice_trade" }, to: "voices" },
        { text: "성으로 가는 길을 열어 줘요.", if: { flag: "irsas_owes", not: "warden_way" }, to: "way" },
        { text: "사과를 깎는 젊은 남자가 왔었죠?", if: { flag: "irsas_owes", not: "irsas_told" }, to: "apple" },
        { text: "산파의 장부가 어디 있는지 알아요?", if: { flag: "irsas_owes", not: ["ledger_where", "ledger_have"] }, to: "book" },
        { text: "산파의 장부를 줄게요. 왕의 아이가 적힌 책이에요.", if: HOLDS, to: "ledger" },
        { text: "밤에 사람들을 부르는 건 그만둬요.", if: { flag: "irsas_word", not: "irsas_hush" }, check: { skill: "설득", dc: 14, adv: { flag: "irsas_liked" }, ok: "hush", no: "nohush", react: { vistra: [["거봐, 말하면 듣잖아! 착하네!", "laugh"], ["너무해. 다들 그 목소리를 그리워하는 건데.", "sad"]], tallis: [["외로우면 소리를 모으게 돼요. 저는 세었지만요.", "sad"], ["혼자 있는 별이네요, 저 용도.", "sad"]] } } },
        { text: "이 숲에서 나가요. 재바람이 불면 못 난다는 거 알아요.", if: { flag: "gale_hint" }, check: { skill: "위협", dc: 16, adv: { flag: "tower_hint" }, ok: "scare", no: "noscare", react: { surina: [["용을 물러나게 하셨습니다. 말로요.", "surprise"], ["제 뒤로 오십시오. 천천히.", "fight"]], westra: [["대담하군.", "smile"], ["한 걸음 물러서라. 지금.", "shout"]] } } },
        { text: "다시 올게요, 이르사스." },
        { text: "무기를 든다.", do: [{ turn: true }] },
      ],
    },
    trade: { lines: [ir("뭐 줄 거야? 좋은 걸로. 가짜는 소리가 납작해서 알아."), k("조심해, 자기. 한번 준 목소리는 남의 입에서 나와.", "calm", { with: "callista" })], opts: GIVE },
    given: {
      lines: [
        n("당신이 말하는 동안 용은 눈을 감고 있다. 다 듣고 나서, 조개껍데기 하나에 조심스럽게 숨을 불어 넣는다. 껍데기 속에서 당신이 말한다. 당신보다 조금 더 당신처럼."),
        ir("이거 좋다. 이거 진짜 좋아.", "shy"),
        ir("하나 물어봐. 약속은 지켜. 용은 셈을 하거든."),
      ],
      do: [{ flag: "irsas_pact" }, { flag: "irsas_owes" }, { xp: 75 }],
      to: "ask",
    },
    way: { lines: [ir("동쪽 덩굴? 내가 엮은 줄 알았어? 레샤나 거야. 근데 레샤나 '열려' 소리는 갖고 있어.", "wink"), n("용이 레샤나의 목소리로 두 음절을 속삭인다. 멀리 동쪽에서 무언가 우두둑 풀리는 소리가 난다."), ir("성에 가면 밤에 탑에서 우는 사람 목소리 좀 갖다줘. 여기까지 들리는데 끝이 안 들려.", "sad")], do: [{ flag: "warden_way" }, { flag: "castle" }, { flag: "edran_ways" }, { clear: "irsas_owes" }, { xp: 75 }], to: "ask" },
    apple: {
      lines: [
        ir("왔었어. 과일 냄새. '실례합니다. 여기 주인 되십니까?' 이거 걔 목소리야. 예의 발라. 재수 없어."),
        ir("재 파는 사람들을 그냥 두래. 그 대신 줄 게 있대. 뭘 줬는지 들려줄까?", "smile"),
        n("용이 입을 연다. 나이 든 남자의 목소리가 나온다. 단정하고, 피곤하고, 명령에 익숙한 목소리다."),
        ir("'문이 열리지 않아도 상관없다. 열릴 것이라고 모두가 믿으면 된다.'"),
        ir("누군지는 몰라. 걔가 주인 목소리를 훔쳐 온 거야. 그거 배신 아냐? 난 좋았지만."),
        ro("…모두가 믿으면 된다고. 그럼 나는 진짜가 아니어도 되는 거네.", "sad", { with: "rowan" }),
      ],
      do: [{ flag: "irsas_told" }, { flag: "noble_voice" }, { flag: "noble_hint" }, { flag: "mine_door" }, { clear: "irsas_owes" }, { xp: 125 }],
      to: "ask",
    },
    book: { lines: [ir("'장부는 두고 왔어. 동쪽 방 침대 밑, 함 속에.' 노파가 밤마다 하는 말이야. 나는 다 외워."), ir("왜 다들 책을 찾지? 책은 소리도 안 나는데.")], do: [{ flag: "ledger_where" }, { flag: "ledger_word" }, { clear: "irsas_owes" }, { xp: 50 }], to: "ask" },
    ledger: {
      lines: [ir("왕? 왕의 아이? 그럼 걔 울음소리도 적혀 있어?", "surprise"), n("용은 책을 거꾸로 들고 흔들어 본다. 아무 소리도 나지 않는다.")],
      opts: [
        { text: "읽어 줄게요. '둘 다 크게 울었음.'", to: "read" },
        { text: "역시 돌려줘요.", to: "ask" },
      ],
    },
    read: { lines: [ir("둘 다 크게 울었음.", "smile"), n("용은 그 줄을 세 번 따라 한다. 처음에는 당신의 목소리로, 다음에는 산파의 목소리로, 마지막에는 제 목소리로. 제 목소리가 제일 작다."), ir("책은 여기 둘게. 아무도 못 가져가. 용이 가진 건 용 거니까."), ir("너한테 하나 빚졌어. 큰 거.", "smile")], do: [{ flag: "ledger_irsas" }, { flag: "ledger_done" }, { flag: "irsas_pact" }, { flag: "irsas_owes" }, { flag: "irsas_liked" }, { xp: 100 }], to: "ask" },
    hush: { lines: [n("꼬리가 멎는다."), ir("…다들 오다가 말아. 가까이 와서 나를 보면 도망가.", "sad"), ir("목소리만 있으면 안 도망가는데."), n("용은 단지 하나를 발로 굴려 엎는다. '피른, 저녁 먹어.' 여자의 목소리가 한 번 울리고, 바람에 흩어진다."), ir("됐지? 하나 버렸어. 아까운 거였어.")], do: [{ flag: "irsas_hush" }, { flag: "irsas_liked" }, { xp: 100 }], to: "ask" },
    nohush: { lines: [ir("'그만둬요.' 응, 이것도 좋다. 화났는데 겁먹은 목소리. 고마워.", "smile")], to: "ask" },
    scare: { lines: [n("용이 하늘을 본다. 새들이 울고 있다. 아직은. 용도 그것을 센다."), ir("…여기 재 냄새 싫었어. 원래. 떠나려고 했어. 원래!", "fight"), ir("네가 쫓아낸 거 아니야. 내가 가는 거야. 그렇게 말하고 다녀. 네 목소리로."), n("날개가 펴진다. 목소리 단지들이 한꺼번에 덜그럭거린다.")], do: [{ flag: "irsas_scared" }, { xp: 200 }, { leave: true }] },
    noscare: { lines: [n("용이 웃는다. 이빨이 다 보인다. 어린 용의 이빨도 사람의 팔뚝만 하다."), ir("지금 바람 불어? 아니지?"), ir("한 번만 더 해 봐. 진짜 재밌을 거야.", "smile")], to: "ask" },
  },
};
