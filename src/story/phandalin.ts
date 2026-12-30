// 판달린의 사람들 (docs/act1/phandalin.md). 물건과 살필 자리는 phandalin-things.ts, 동료 후보는 phandalin-pals.ts에 있다.
// 누구부터 만나든, 누가 먼저 죽든 이어져야 한다. 성으로 가는 길은 여러 사람이 저마다 알고 있다.
//
// 마을의 깃발
//   bell_hint   광장의 종이 사람을 부른다는 것을 안다        <이름>_ally  종이 울리면 나온다
//   town_coin   패거리의 돈이 고블린의 돈과 같다             payroll      패거리의 품삯 장부를 읽었다
//   cloak_in    한패가 되었다                                 town_free    붉은 망토가 마을을 떠났다

import { CALL } from "./mine-callers";
import { n, voice } from "./say";
import type { Cond, Opt, Scene } from "./types";

const hi = voice("hilde"), ba = voice("barsen"), da = voice("dagna"), ha = voice("harlan"), ce = voice("cedric"), ye = voice("yeva"), mi = voice("mirna"), be = voice("bekk"), ed = voice("edran"), ml = voice("mila"), gr = voice("grun"), as = voice("asha"), na = voice("nan");
const id = voice("idris"), to = voice("torv"), ni = voice("nils"), po = voice("pol"), ge = voice("gemma"), od = voice("oda"), st = voice("sten"), ri = voice("rik");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), we = voice("westra");

/** 성의 이름만 듣고 자리는 모른다. */
const SEEK: Cond = { flag: "castle_name", not: "castle" };
/** 성의 자리를 안다. 어디서 알았든 지도에 적힌다. */
const FOUND = [{ flag: "castle" }, { xp: 75 }];
const call = (who: string, to = "bell", need?: string): Opt => ({ text: "종이 울리면, 나와 주시겠어요?", if: { flag: need ? ["bell_hint", need] : "bell_hint", not: ["town_free", `${who}_ally`, "cloak_in"] }, to });

// ---- 들머리

export const pol: Scene = {
  start: [{ if: { flag: "toll_paid" }, to: "pass" }, { if: { flag: "cloak_in" }, to: "friend" }, { if: { flag: "toll_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        po("자, 자, 거기 서시고. 판달린에 잘 오셨습니다. 보호비 다섯 닢."),
        n("붉은 망토는 새것인데 장화는 헌것이다. 외운 말을 늘어놓으면서도, 눈은 자꾸 옆의 동료를 살핀다."),
        ge("다섯. 일행 전부 합쳐서. 우린 양심적이야.", "smile"),
      ],
      do: [{ flag: "toll_met" }],
      to: "ask",
    },
    again: { lines: [po("생각해 보셨어요? 다섯 닢."), ge("어제까진 넷이었어. 내일은 여섯이고.", "wink")], to: "ask" },
    ask: {
      lines: [po("안 내면 못 지나가고, 내면 지나가요. 쉽죠?")],
      opts: [
        { text: "다섯 닢, 여기요.", if: { gold: 5 }, do: [{ gold: -5 }, { flag: "toll_paid" }], to: "paid" },
        { text: "무엇으로부터 보호해 주는데요?", check: { skill: "설득", dc: 12, ok: "puzzled", no: "rehearsed", react: { cora: [["봐, 자기도 몰라. 저 표정 알아.", "laugh"], ["저 대답은 연습했네.", "blink"]], callista: [["대본에 없는 질문이었나 봐.", "smile"], ["저 대목은 외워 뒀구나.", "blink"]] } } },
        { text: "두목이 부른 사람한테도 받나?", check: { skill: "기만", dc: 13, adv: { flag: "noble_hint" }, ok: "called", no: "doubt", react: { callista: [["턱은 조금 더 들어도 됐어. 그래도 훌륭해.", "wink"], ["'부른 사람'이 너무 빨리 나왔어.", "sad"]], surina: [["…저는 아무 말도 안 했습니다.", "blink"], ["정면으로 가시지요.", "calm"]] } } },
        { text: "비켜. 오늘은 아무한테도 안 받는 날이다.", check: { skill: "위협", dc: 13, ok: "scared", no: "doubt", react: { westra: [["현명하군.", "calm"], ["소리는 배에서 내는 거다.", "blink"]], vistra: [["우리도 양심적이야. 한 번만 말했잖아.", "wink"], ["에이, 안 먹히네.", "blink"]] } } },
        { text: "무기를 든다.", do: [{ turn: true }] },
        { text: "생각 좀 해 볼게요." },
        { text: "나는 낸 걸로 해 줘. 한솥밥끼리.", tag: "붉은 망토", if: { guise: "cloak" }, once: true, to: "mate", up: true },
        { text: "창을 그렇게 쥐면 첫 번에 빠져요. 엄지를 이쪽으로.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "spear", up: true },
        { text: "(창대를 두 손으로 잡고 천천히 휜다)", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "bent", up: true },
      ],
    },
    paid: {
      lines: [
        n("폴이 동전을 상자에 떨어뜨린다. 상자 안의 돈은 하나같이 새 금화다. 모서리가 아직 날카로운 것이, 네버윈터에서 갓 찍어 낸 돈이다."),
        s("…고블린들이 가지고 있던 것과 같은 돈입니다.", "surprise", { with: "surina", flag: "hired_blades" }),
        po("영수증은 없어요. 얼굴 외워 둘게요."),
      ],
      do: [{ flag: "town_coin" }],
    },
    puzzled: { lines: [po("그건… 도적들로부터요."), n("당신은 말없이 그의 붉은 망토를 본다. 젬마도 그의 망토를 본다. 마지막으로 폴이 자기 망토를 본다."), ge("그냥 보내. 우리 둘 다 창피해지기 전에.", "laugh")], do: [{ flag: "toll_paid" }, { xp: 50 }] },
    rehearsed: { lines: [po("늑대, 고블린, 화재, 그리고 불운이요."), ge("불운이 제일 비싸.", "wink")], to: "ask" },
    called: { lines: [n("두 사람이 서로를 본다."), po("이드리스 누님이요? 미리 말씀을 하시지! 선술집은 개울 건너 동쪽이요."), ge("난 못 들었는데. …뭐, 누님이 우리한테 다 말하진 않지.", "blink")], do: [{ flag: "toll_paid" }, { flag: "idris_name" }, { xp: 50 }] },
    scared: { lines: [n("폴이 창을 고쳐 쥔다. 그러더니 창 대신 상자를 끌어안는다. 창보다 상자가 더 소중한 모양이다."), po("비, 비번이라고 할게요. 오늘 우리 비번이었던 거예요.", "surprise")], do: [{ flag: "toll_paid" }, { xp: 50 }] },
    doubt: { lines: [ge("하. 아니지.", "blink"), po("다섯 닢이요. 이제 둘 다 짜증 났으니까 진짜로요.", "fight")], to: "ask" },
    pass: { lines: [po("아, 내신 분. 지나가세요. 안에서 또 걷으면 저한테 냈다고 하세요. …안 통할 거예요.")] },
    friend: { lines: [po("어, 한솥밥! 상자 좀 봐 줄래요? 뒷간만 다녀올게요.", "smile")] },
    mate: { lines: [po("어? 어어. 새로 왔어요? 망토가 저보다 잘 어울리시네."), ge("우리한테까지 받으면 그게 더 이상하지. 지나가.", "blink", { here: "gemma" })], do: [{ flag: "toll_paid" }, { xp: 50 }] },
    spear: { lines: [po("이, 이렇게요?"), ge("가르쳐 주지 마. 저러다 진짜 쓰려고 들어.", "sad", { here: "gemma" }), po("…그냥 지나가세요. 수업료로 칠게요.", "shy")], do: [{ flag: "toll_paid" }, { xp: 50 }] },
    bent: { lines: [n("창대가 활처럼 휜다. 부러지지는 않는다. 그 편이 더 무섭다."), po("그, 그거 제 거 아닌데요. 지금부터는요.", "surprise"), ge("도로 펴 놓고 가. 반납해야 돼.", "blink", { here: "gemma" })], do: [{ flag: "toll_paid" }, { xp: 50 }] },
  },
};

export const gemma: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [ge("돈은 폴한테. 불만은 나한테. 나는 안 들어.", "blink")],
      opts: [
        { text: "망토가 새것이네요.", once: true, to: "cloak" },
        { text: "이 일은 언제부터 했어요?", once: true, to: "since" },
        { text: "수고해요." },
        { text: "누님이 입조심하래.", tag: "붉은 망토", if: { guise: "cloak" }, once: true, to: "hush", up: true },
      ],
    },
    cloak: { lines: [ge("첫 달 품삯 대신 받은 거야. 두 번째 달은 금화였고. 돈이 갑자기 좋아졌어. 달포 전부터."), n("달포. 상단이 끊긴 것도 달포 전이다.")], do: [{ flag: "town_coin" }], to: "open" },
    since: { lines: [ge("방직공이었어. 상단이 안 오니까 실이 안 와. 실이 안 오니까 망토를 두르지. 이거 짠 사람 솜씨 별로야.", "sad")], to: "open" },
    hush: { lines: [ge("누님이? 고작 그 말 하려고 사람을 보내? …저택 얘기구나.", "blink"), ge("알았어. 지하실 얘기 안 해. 장부 얘기도 안 하고. 봐, 벌써 안 하고 있잖아.", "smile")], do: [{ flag: "manor_deep" }, { flag: "payroll_hint" }, { xp: 40 }], to: "open" },
  },
};

// ---- 광장

export const nan: Scene = {
  start: [{ if: { flag: "dark", not: "nan_grave" }, to: "grave" }, { if: { flag: "town_free" }, to: "free" }, { if: { flag: "nan_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [na("사과 사. 하나에 한 닢. 소문은 덤이야. 요즘은 소문이 더 많이 나가.", "wink"), n("노파의 좌판에는 사과가 네 알뿐이다. 대신 그 자리에 앉으면 광장의 문이 전부 보인다.")], do: [{ flag: "nan_met" }], to: "ask" },
    again: { lines: [na("또 왔네. 이 빠진 늙은이가 뭐가 재밌다고.", "smile")], to: "ask" },
    free: { lines: [na("오늘은 사과가 서른 알이야! 내일은 배도 온대!", "laugh")], do: [], opts: [{ text: "좀 볼게요.", do: [{ shop: "nan" }] }, { text: "소문은 이제 안 팔아요?", to: "ask" }, { text: "물길에서 이런 걸 주웠어요. (신발을 놓는다)", if: { flag: "shoe_found", not: ["nan_shoe", "shoes_paired"] }, to: "shoe" }, { text: "니아라는 아이의 신발을 유모에게 돌려줬어요.", if: { flag: "shoes_paired", not: "nan_shoe" }, to: "paired" }, { text: "잘 파세요." }] },
    ask: {
      lines: [na("그래, 사과야, 소문이야?")],
      opts: [
        { text: "사과요. (물건을 본다)", do: [{ shop: "nan" }] },
        { text: "붉은 망토들은 뭐 하는 사람들이에요?", if: { not: "town_free" }, once: true, to: "cloaks" },
        { text: "저 종은 뭐예요?", if: { not: "town_free" }, once: true, to: "bell" },
        { text: "요즘 마을에 낯선 사람이 있나요?", once: true, to: "strangers" },
        { text: "크래그모 성이 어디 있는지 아세요?", if: SEEK, to: "castle" },
        { text: "황야 쪽 소문은 없어요?", if: { flag: "tor_in" }, once: true, to: "moor" },
        { text: "북쪽 숲 소문은요?", if: { flag: "forest_in" }, once: true, to: "wood" },
        { text: "크래그모 성 쪽은 요즘 어떻대요?", if: { flag: "castle_in" }, once: true, to: "keep2" },
        { text: "산에서 이상한 소리가 난다면서요.", if: { flag: "mine_in" }, once: true, to: "hill" },
        { text: "물길에서 이런 걸 주웠어요. (신발을 놓는다)", if: { flag: "shoe_found", not: ["nan_shoe", "shoes_paired"] }, to: "shoe" }, { text: "니아라는 아이의 신발을 유모에게 돌려줬어요.", if: { flag: "shoes_paired", not: "nan_shoe" }, to: "paired" },
        { text: "다음에 살게요." },
        { text: "우리 얘기는 뭐라고들 해요?", if: { buzz: "any" }, to: "ofus" },
        { text: "그 얘기, 좀 순하게 돌려 줄 수 있어요? (금화 15닢)", if: { buzz: "bad", gold: 15, not: "nan_spun" }, to: "spin" },
      ],
    },
    ofus: { lines: [na("자네들? 앉아 봐. 하나씩 해 줄게."), n("노파는 사과를 닦으며 이 사람 저 사람의 목소리를 흉내 낸다. 반은 맞고, 반은 부풀린 이야기다."), na("소문은 말이야, 발이 달려서 하룻밤에 고개 하나를 넘어. 넘을 때마다 살이 찌고.", "wink")], do: [{ rumor: "listen" }], to: "ask" },
    spin: { lines: [n("노파가 동전을 앞치마에 넣고, 사과 하나를 깎기 시작한다."), na("없던 일로는 못 해. 있던 일을 우습게는 할 수 있지. 우스운 사람은 무섭지가 않거든.", "smile")], do: [{ gold: -15 }, { rumor: "hush" }, { flag: "nan_spun" }], to: "ask" },
    cloaks: { lines: [na("작년엔 술값 떼먹던 놈들. 올해는 술집 주인. 언덕 위 저택에도 몇이 있는데, 거긴 뭘 지키는지 저희도 모르는 눈치야."), na("돈은 많은데 돈 쓸 줄은 몰라. 남이 준 돈이란 소리지.", "blink")], do: [{ flag: "idris_hint" }], to: "ask" },
    moor: {
      lines: [
        na("오크가 길을 지킨대! 양파 셋을 받고, 거스름돈을 못 내줘서 당근을 하나 돌려줬다나.", "laugh", { flag: "horde_guard" }),
        na("오크들이 천막을 걷었대. 산 너머로. 누가 가랬는지 몰라도, 가란다고 가는 걸 보면 임자를 만난 게지.", "smile", { flag: "horde_gone" }),
        na("불이 났다며. 사흘 밤을 하늘이 벌겋더라. 풀이야 또 나지. 또 나는 데 오래 걸려서 그렇지.", "sad", { flag: "heath_burnt" }),
        na("북소리가 성 쪽으로 가더라. 오크가 오크답게 구는 건 하나도 안 무서운데, 줄을 맞춰 가니까 무섭데.", "calm", { flag: "orcs_march" }),
        na("지붕 위로 그림자가 지나간 게 달포 전이야. 매라고들 하던데, 매가 소를 물어 가나."),
      ],
      to: "ask",
    },
    wood: {
      lines: [
        na("사흘 전인가, 종소리가 났어. 여기 종 말고, 북쪽에서. 거기 종은 삼십 년 전에 묻혔거든. 그 마을 사람 셋이 우리 광장에 서서 다 들었어. 모자 벗고.", "sad", { flag: "bell_tolled" }),
        na("숲이 자랐대. 하룻밤 새에. 나무꾼이 도끼를 메고 갔다가 도로 메고 왔어. 어디서부터 베야 할지 모르겠더라고.", "surprise", { flag: "village_rooted" }),
        na("재가 내렸어. 사과에도, 빨래에도. 털면 되는데… 천막촌은 못 털겠더라고. 다들 떠났어.", "sad", { flag: "ash_chosen", not: "bell_tolled" }),
        na("탑에 초록 새가 산다는데, 새가 황소만 하대. 그건 새가 아니지.", "blink", { not: ["irsas_dead", "irsas_gone"] }),
        na("거기 사람들은 죽어서도 저녁을 차린다잖아. 난 그거 하나도 안 무서워. 밥때를 아는 거지.", "calm", { not: ["bell_tolled", "village_rooted", "ash_chosen"] }),
      ],
      to: "ask",
    },
    keep2: {
      lines: [
        na("탑에 갇혀 있던 처자가 걸어서 나왔다던데. 업혀서가 아니고, 걸어서. 난 그 대목이 제일 좋아.", "smile", { flag: "rowan_saved", not: "rowan_given" }),
        n("노파가 로완을 보고 한쪽 눈을 찡긋한다. 로완이 두 눈을 다 찡긋해서 갚는다.", { with: "rowan" }),
        na("탑에 있던 처자는 결국 마차에 실려 갔다며. …사과 사. 오늘은 할 얘기가 그것밖에 없네.", "sad", { flag: "rowan_given" }),
        na("고블린 왕이 죽었대. 왕이 있는 줄도 몰랐는데 없어졌다니 좀 섭섭하데.", "blink", { flag: "urg_dead" }),
        na("고블린 왕은 아직 왕이래. 통행세로 돌멩이를 받는다던가, 준다던가.", "laugh", { not: ["urg_dead", "urg_gone"] }),
        na("거기야 원래 바람 소리밖에 더 있나. 에드란이 그 얘기만 하면 말이 길어져.", { not: ["rowan_saved", "rowan_given"], flag: "urg_gone" }),
        na("오크가 성벽 위에 앉아서 해 지는 걸 봤대. 부수러 간 게 아니라 앉아 보러 간 거였나 봐.", "calm", { flag: "siege_helped" }),
      ],
      to: "ask",
    },
    hill: {
      lines: [
        na("이제 안 나. 뚝 그쳤어. 나고 자라 처음으로 조용한 밤이었다니까. 잠이 안 와서 혼났네.", "smile", { flag: "star_slept", not: "star_given" }),
        na("아직 나. 근데 요즘은 사이사이에 다른 소리가 섞여. 똑, 똑똑똑, 똑. 누가 잘 있다고 하는 소리 같아.", "calm", { flag: "star_kept", not: ["star_alone", "star_locked"] }),
        na("그룬네 사람들이 산에서 파란 불을 켰대. 괭이가 무를 썰듯이 돌을 썬다나. 천막이 셋이나 집이 됐어. 너무 빨라서 겁이 나.", "surprise", { flag: "star_town" }),
        na("검은 옷 입은 양반들이 산으로 수레를 스무 대 올렸어. 내려온 건 두 대고. 포장이 파랗게 빛나더라.", "fight", { flag: "star_black" }),
        na("네버윈터 깃발이 산에 걸렸어. 새 금화가 또 돌고. 저번 새 금화가 돌 때는 상단이 하나 없어졌지.", "sad", { flag: "star_noble" }),
        na("그 바닥 두드리던 노움이 산 하나를 통째로 빌렸다며. 방값도 밀리던 애가.", "laugh", { flag: "star_scholar" }),
        na("소리가 작아졌어. 문 닫고 하는 부부 싸움처럼.", "smile", { flag: "star_locked" }),
        na("아직 나는데, 이젠 대답하는 소리가 없어. 전에는 주고받는 것 같았거든.", "sad", { flag: "star_alone" }),
        na("강아지들이 산 쪽을 보고 안 짖어. 짖을 게 없어서가 아니라, 짖으면 안 되는 걸 아는 것 같아.", "fight", { flag: "star_voice" }),
        na("산이 하루 두 번 한숨을 쉬어. 우리 할머니는 저 안에 바다가 갇혀 있다고 하셨지.", { not: "star_done" }),
        na("네버윈터에 왕이 돌아왔대! 방이 붙었어. …근데 방 붙인 사람 표정이, 왕이 돌아온 사람 표정이 아니더라고.", "blink", { flag: "crowned" }),
        na("귀한 옷 입은 셋이 산에서 내려와서 사과를 샀어. 뭘 봤냐니까, 본 대로 적었대. 뭘 적었냐니까, 봤다고 적었대.", "laugh", { flag: "rite_over", not: "crowned" }),
      ],
      to: "ask",
    },
    bell: { lines: [na("불이 나면 치고, 오크가 오면 치고, 애가 없어지면 치지. 치면 다 나왔어. 삽 들고, 국자 들고."), n("노파는 종 줄을 본다. 줄에 매듭이 지어져 닿지 않게 묶여 있다."), na("지금 치면? 글쎄. 마음 먹은 사람만 나오겠지. 마음은 누가 먹여 줘야 먹는 거고.", "sad")], do: [{ flag: "bell_hint" }], to: "ask" },
    strangers: { lines: [na("많지. 여관엔 방바닥을 두드리는 노움. 회관엔 웃는데 눈은 안 웃는 나리. 무덤엔 갑옷 입은 처자. 거래소엔 검은 옷들."), na("그리고 너희.", "wink")], do: [{ flag: "strangers" }], to: "ask" },
    castle: { lines: [na("성? 그런 델 왜 가. 과수원 에드란한테 물어. 젊어서 안 가 본 데가 없대. 절반은 뻥이고."), na("절반은 진짜라는 소리야.", "wink")], do: [{ flag: "edran_hint" }], to: "ask" },
    // 저택의 열셋째 아이. 신발은 저수조의 물길에서 나온다 (manor-things.ts)
    shoe: {
      lines: [
        n("당신은 뜨개 신발을 꺼내 좌판의 사과 옆에 놓고, 물길에서 주웠다고 말한다."),
        n("노파의 손이 사과를 떨어뜨린다."),
        na("…물이 차가웠어.", "surprise"),
        n("한참 동안 광장의 소리만 들린다."),
        na("유모가 물길에는 가지 말라고 했는데. 신발을 벗으라고 한 것도 유모였거든. 소리 나면 들키니까. 한 짝은 벗었고, 한 짝은 못 벗었지."),
        na("할머니가 이름을 물었는데, 이가 부딪혀서 제대로 말을 못 했어. '니아'라고 했는데, '난'이라고 들으신 거야.", "smile"),
        n("유모는 아직 세고 있다고, 당신은 말할 수도 있다.", { flag: "counter_met", not: ["counter_rest", "counter_dead"] }),
        na("찾으러 나온 거야? 나를? …그 바보 같은 사람이.", "sad", { flag: "counter_rest" }),
      ],
      do: [{ flag: "nan_shoe" }, { flag: "child_name" }, { xp: 150 }],
      opts: [
        { text: "유모가 아직 당신을 세고 있어요.", if: { flag: "counter_met", not: ["counter_rest", "counter_dead"] }, to: "still" },
        { text: "유모는 이제 쉬어요. 열셋까지 세고 갔어요.", if: { flag: "counter_rest" }, to: "gone" },
        { text: "신발은 두고 갈게요.", to: "keep" },
      ],
    },
    paired: {
      lines: [
        n("노파의 손이 사과를 떨어뜨린다."),
        na("…그 이름을 어디서 들었어.", "surprise"),
        n("당신은 계단 밑에서 본 것을 말한다. 목에 걸고 있던 한 짝과, 물길에서 나온 한 짝을. 한참 동안 광장의 소리만 들린다."),
        na("한 짝은 벗었고, 한 짝은 못 벗었지. 소리 나면 들키니까. 그걸 여태 걸고 있었다고? 그 바보 같은 사람이.", "sad"),
        na("할머니가 이름을 물었는데, 이가 부딪혀서 제대로 말을 못 했어. '니아'라고 했는데, '난'이라고 들으신 거야.", "smile"),
        n("그날 노파는 사과를 팔지 않고 나눠 준다."),
      ],
      do: [{ flag: "nan_shoe" }, { flag: "child_name" }, { food: 3, what: "apple" }, { xp: 150 }],
    },
    still: { lines: [n("노파는 저택이 있는 언덕을 올려다본다. 오래, 눈도 깜빡이지 않고."), na("그럼 가서 말해 줘. 니아는 다 컸다고. 이도 다 빠졌다고. 사과도 판다고.", "sad"), na("…내 무릎으로는 그 계단을 못 내려가. 열세 칸이거든.", "smile")], do: [{ flag: "nan_word" }] },
    gone: { lines: [na("열셋까지."), n("그녀는 앞치마로 신발의 흙을 닦고, 품에 넣는다. 그날 노파는 사과를 팔지 않고 나눠 준다.")], do: [{ food: 3, what: "apple" }] },
    keep: { lines: [n("노파는 고개만 끄덕인다. 신발은 사과보다 작다.")] },
    // 밤마다 무덤가에 온다
    grave: {
      lines: [
        n("노파가 비석도 없는 흙더미 앞에 쪼그려 앉아, 앞치마에서 사과를 꺼내 하나씩 놓는다. 줄이 아주 반듯하다."),
        na("발소리 죽이지 마. 늙은이가 놀라면 자네가 업고 내려가야 돼."),
        we("밤마다 온다네. 나는 묻지 않았고.", "calm", { here: "westra" }),
      ],
      do: [{ flag: "nan_grave" }, { xp: 50 }],
      opts: [
        { text: "누구 무덤이에요?", once: true, to: "whose" },
        { text: "사과가 전부 몇 개예요?", if: { flag: "nan_shoe" }, once: true, to: "twelve" },
        { text: "밤에 뭐 보신 거 없어요?", if: { not: ["town_free", "logs_open"] }, once: true, to: "carry" },
        { text: "저도 하나 놓아도 될까요?", if: { food: 1 }, once: true, do: [{ food: -1 }], to: "lay" },
        { text: "먼저 내려갈게요." },
      ],
    },
    whose: { lines: [na("빈 무덤이야. 묻을 게 없었거든. 이름도 못 새겼고."), na("그래도 사과 놓을 자리는 있어야 되잖아. 광장에 놓으면 팔아야 돼.", "smile")], to: "grave2" },
    twelve: { lines: [n("열둘. 노파의 손가락이 끝까지 갔다가, 한 번 더 간다. 열셋째는 줄에서 조금 떨어뜨려 놓는다."), na("이건 유모 거. 유모는 애들이랑 같이 안 먹었어. 부스러기 흘린다고.", "sad")], do: [{ xp: 50 }], to: "grave2" },
    carry: { lines: [na("봤지. 붉은 망토 둘이 짐을 지고 저 아랫길로 가. 갈 때는 무겁고, 올 때는 가볍고. 등불도 안 켜."), na("동쪽 통나무 있는 데야. 거기서 사라지는 건 아니고, 두고 오는 거야. 누가 먹는지는 나도 몰라.", "blink")], do: [{ flag: "mine_watch" }], to: "grave2" },
    lay: { lines: [n("당신이 사과를 내려놓자, 노파가 손가락으로 톡 밀어 줄을 맞춘다."), na("삐뚤면 싸워. 애들이란 게 그래.", "smile")], do: [{ xp: 25 }], to: "grave2" },
    grave2: {
      lines: [n("바람이 비석 사이를 지나간다. 사과는 굴러가지 않는다.")],
      opts: [
        { text: "누구 무덤이에요?", once: true, to: "whose" },
        { text: "사과가 전부 몇 개예요?", if: { flag: "nan_shoe" }, once: true, to: "twelve" },
        { text: "밤에 뭐 보신 거 없어요?", if: { not: ["town_free", "logs_open"] }, once: true, to: "carry" },
        { text: "저도 하나 놓아도 될까요?", if: { food: 1 }, once: true, do: [{ food: -1 }], to: "lay" },
        { text: "먼저 내려갈게요." },
      ],
    },
  },
};

export const rik: Scene = {
  start: [{ if: { flag: "cloak_in" }, to: "friend" }, { if: { flag: "rik_off" }, to: "off" }, { if: { none: "dagna" }, to: "alone" }, { if: { flag: "rik_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ri("이번 달 것도 안 냈지, 다그나? 무기는 우리한테만 판다. 우리한텐 외상으로 판다. 어려운 거 아니잖아?", "fight"),
        da("외상은 이름을 적어야 해 주지. 넌 네 이름은 쓸 줄 아냐?", { here: "dagna" }),
        n("붉은 망토의 청년이 귀까지 붉어진다. 그러다 당신을 발견하고, 화풀이할 상대가 생겼다는 얼굴을 한다."),
        ri("뭘 봐?"),
      ],
      do: [{ flag: "rik_met" }],
      to: "ask",
    },
    alone: { lines: [n("청년은 식은 화로 앞에 서 있다. 칼집에 손을 얹었다가, 뗀다."), ri("…외상 달아 줄 사람이 없네. 볼일 없으면 가.", "sad")] },
    again: { lines: [ri("또 너희야? 구경났어?", "fight")], to: "ask" },
    ask: {
      lines: [ri("볼일 없으면 가던 길 가.")],
      opts: [
        { text: "얼마면 이달은 조용히 넘어가요? 열 닢?", if: { gold: 10 }, do: [{ gold: -10 }, { flag: "rik_off" }], to: "bought" },
        { text: "대장장이를 화나게 하면 누가 손해일까요. 칼은 누가 고쳐 주죠?", check: { skill: "설득", dc: 12, ok: "think", no: "mad", react: { vistra: [["맞아, 드워프는 셈도 원한도 정확하거든.", "wink"], ["쟤 지금 생각이라는 걸 하려다 말았어.", "blink"]] } } },
        { text: "지금 혼자지? 우리는 아니고.", check: { skill: "위협", dc: 11, ok: "run", no: "mad", react: { surina: [["셈이 빠른 청년입니다.", "calm"], ["오기가 났군요. 가장 나쁜 종류입니다.", "fight"]], gureum: [["비켜 주셔서 감사합니다.", "smile"], ["젊은 분입니다. 다치지 않게 하지요.", "calm"]] } } },
        { text: "무기를 든다.", do: [{ turn: true }] },
        { text: "지나가던 길이에요." },
        { text: "칼집에서 손 떼. 그 끈으로는 뽑는 데 한나절이야.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "strap", up: true },
      ],
    },
    bought: { lines: [ri("뭐… 그럼 받은 걸로 하지. 다그나, 이분들한테 고마워해!"), da("돈을 버렸구먼.", "blink", { here: "dagna" })] },
    think: { lines: [n("청년의 입이 열렸다가 닫힌다. 그의 허리춤에서 이 빠진 칼이 덜걱거린다."), ri("…다음 주에 다시 온다. 그, 그리고 칼 가는 건 얼마냐?", "shy"), da("너한텐 두 배.", "smile", { here: "dagna" })], do: [{ flag: "rik_off" }, { xp: 50 }] },
    run: { lines: [ri("나, 난 원래 가려던 참이었어. 진짜야. 이드리스 누님한테 다 말할 거야!", "surprise"), n("걸어가려고 애쓰지만 결국 뛴다.")], do: [{ flag: "rik_off" }, { flag: "idris_name" }, { xp: 50 }] },
    mad: { lines: [ri("지금 나 무시한 거지? 무시했지? 다들 나만 보면!", "shout")], do: [{ turn: true }] },
    off: { lines: [ri("뭐. 나 지금 쉬는 중이거든.", "sad")] },
    friend: { lines: [ri("너희도 우리 편이야? 그럼 내가 선배네. 선배라고 불러.", "smile")] },
    strap: { lines: [n("청년이 제 칼집을 내려다본다. 끈이 엉뚱한 고리에 걸려 있다."), ri("…알고 있었어. 지금 고치려던 참이야.", "shy"), ri("고치러 갈 거야. 네가 말해서 가는 거 아니야!", "fight")], do: [{ flag: "rik_off" }, { xp: 50 }] },
  },
};

export const dagna: Scene = {
  start: [{ if: { flag: "dark", not: ["dagna_night", "dagna_blades", "dagna_trust", "cloak_in", "town_free"] }, to: "night" }, { if: { flag: "cloak_in", not: ["dagna_trust", "town_free"] }, to: "cold" }, { if: { flag: "dagna_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("화로 앞의 드워프는 당신을 보지 않는다. 당신의 무기를 본다. 날, 자루, 이가 나간 자리의 순서로."),
        da("아껴 쓰는 사람이거나, 갈 줄 모르는 사람이거나. 뭐야?"),
        v("와, 화로다. 진짜 화로다. 나 여기서 자도 돼?", "laugh", { with: "vistra" }),
      ],
      do: [{ flag: "dagna_met" }],
      to: "ask",
    },
    again: { lines: [da("쇠가 식어. 짧게."), da("이제 좀 두드릴 맛이 나는군. 뭐 필요해?", "smile", { flag: "town_free" })], to: "ask" },
    ask: {
      lines: [da("사려면 진열대, 떠들려면 나가서.")],
      opts: [
        { text: "물건을 볼게요.", do: [{ shop: "dagna" }] },
        { text: "릭이라는 녀석은 당분간 안 올 거예요.", if: { flag: "rik_off", not: "dagna_trust" }, to: "thanks" },
        { text: "릭은 이제 안 와요. 영영.", if: { flag: "rik_dead", not: "dagna_trust" }, to: "thanks" },
        { text: "석탄 밑에 있는 칼 말인데요. 아무한테도 말 안 할게요.", if: { flag: "dagna_blades", not: ["dagna_trust", "dagna_sold"] }, to: "stash" },
        { text: "왜 무기를 못 팔게 하는 거예요?", if: { not: "town_free" }, once: true, to: "why" },
        call("dagna", "bell", "dagna_trust"),
        { text: "옛 대장간 이야기를 들은 적 있어요?", if: { with: "roywyn" }, once: true, to: "forge" },
        { text: "수고하세요." },
        { text: "이 칼, 무게가 손잡이 쪽에 있네요. 일부러 그랬죠?", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "weigh", up: true },
        { text: "제일 무거운 망치, 한번 들어 봐도 돼요?", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "heft", up: true },
      ],
    },
    why: { lines: [da("무기 있는 마을은 고개를 들거든."), da("근데 웃긴 게, 저놈들은 무기를 뺏어 가지도 않아. 그냥 조용하기만 하래. 누가 시킨 일이면 저렇게 되지. 까닭은 모르고 말만 외워.", "blink")], do: [{ flag: "idris_hint" }], to: "ask" },
    thanks: {
      lines: [
        n("망치가 멎는다. 화로 소리만 남는다."),
        da("부탁한 적 없어."),
        da("…뒤쪽 진열대 봐도 돼. 앞쪽 건 눈속임이야.", "smile"),
      ],
      do: [{ flag: "dagna_trust" }, { xp: 75 }],
      to: "ask",
    },
    stash: {
      lines: [
        n("그녀의 손이 망치 자루로 간다. 당신이 두 손을 펴 보일 때까지 거기 머문다."),
        da("서른두 자루야. 밤에만 두드렸어. 낮에는 말편자 만드는 소리랑 섞고."),
        da("쓸 사람이 나타나면 주려고. 아직 아무도 안 나타났지만.", "sad"),
      ],
      do: [{ flag: "dagna_trust" }, { flag: "bell_hint" }, { xp: 100 }],
      to: "ask",
    },
    bell: { lines: [da("종이 울리면? 화로는 끄고 나가야지. 불나면 안 되니까."), n("그녀는 벽에서 전쟁망치를 내려 무게를 가늠해 본다. 한두 번 해 본 손놀림이 아니다.")], do: [{ flag: "dagna_ally" }], to: "ask" },
    forge: { lines: [rw("쇠에 주문을 두드려 넣는 화로! 여기 드워프들이면 뭔가 전해 들은 거 있지? 있지?", "laugh"), da("할머니가 그랬지. 산이 숨을 쉬던 때가 있었다고. 한 번 두드리면 파도 소리가 났다고."), rw("파도 소리…! 그거 주기 재 본 사람 있어?", "surprise"), da("쟤 좀 데리고 나가.", "blink")], do: [{ flag: "forge_song" }, { xp: 50 }], to: "ask" },
    // 밤에만 다른 소리가 난다
    night: {
      lines: [n("낮에 듣던 망치 소리가 아니다. 더 길고, 더 고르다. 당신이 들어서자 그녀가 모루 위의 것을 앞치마로 덮는다."), da("문 닫았어.")],
      do: [{ flag: "dagna_night" }],
      opts: [
        { text: "말편자 소리치고는 길던데요.", check: { skill: "통찰", dc: 12, adv: { race: ["dwarf"] }, ok: "ring", no: "hoof", react: { vistra: [["우리 고향에서 자장가로 듣던 소리야. 저건 칼이야.", "smile"], ["나도 그냥 큰 편자인 줄 알았는데?", "blink"]] } } },
        { text: "늦게까지 고생이네요. 갈게요.", to: "leave" },
      ],
    },
    ring: { lines: [n("앞치마 밑으로 삐져나온 것은 편자가 아니다. 끝이 뾰족하고, 아직 붉다."), da("…귀가 좋은 놈은 명이 짧아. 아니면 길거나.")], do: [{ flag: "dagna_blades" }], to: "stash" },
    hoof: { lines: [da("말이 커. 됐지?", "blink"), n("더 물으면 큰 말이 두 마리가 될 것 같다.")], to: "ask" },
    leave: { lines: [da("그래. 문 닫고 가. 불빛 새니까.")] },
    cold: { lines: [da("붉은 망토한테는 할 말도, 팔 것도 없어. 나가.", "fight")] },
    weigh: { lines: [n("망치가 허공에서 한 박자 쉰다."), da("오늘 칼을 본 놈은 네가 처음이군. 다들 값만 보던데."), da("팔 힘 없는 애들도 휘두르라고 그랬다. 이 마을에 남은 게 그런 애들뿐이라.", "sad")], do: [{ xp: 40 }], to: "ask" },
    heft: { lines: [da("들겠다면 안 말려. 떨어뜨리면 사."), n("모루 옆의 큰 망치가 한 손에 올라온다. 드워프의 눈썹도 따라 올라간다."), da("…풀무질할 놈이 하나 필요한데. 밥은 줘.", "wink")], do: [{ xp: 40 }], to: "ask" },
  },
};

export const barsen: Scene = {
  start: [{ if: { flag: "barsen_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ba("어서 와요! 혹시, 혹시 상단에서 오셨어요?"),
        n("선반의 절반이 비어 있다. 빈자리마다 먼지 하나 없다. 날마다 닦으며 기다린 모양이다."),
        s("…예. 상단에서 왔습니다.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "barsen_met" }],
      to: "ask",
    },
    again: { lines: [ba("아, 또 오셨네. 천천히 봐요. 볼 게 얼마 없어서 천천히 봐야 해요."), ba("물건 들어왔어요! 선반이 모자라! 이런 걱정 얼마 만인지!", "laugh", { flag: "town_free" })], to: "ask" },
    ask: {
      lines: [ba("뭘 드릴까요?")],
      opts: [
        { text: "물건을 볼게요.", do: [{ shop: "barsen" }] },
        { text: "상단은 오지 않아요. 습격당했어요.", if: { not: "barsen_told" }, to: "truth" },
        { text: "'채굴 장비'를 받기로 한 사람이 누구죠?", if: { flag: "barsen_told", not: "barsen_receipt" }, to: "receipt" },
        call("barsen", "bell", "barsen_told"),
        { text: "크래그모 성이 어디 있는지 아세요?", if: SEEK, once: true, to: "castle" },
        { text: "또 올게요." },
      ],
    },
    truth: {
      lines: [
        n("바르센은 계산대에 손을 짚는다. 한참 뒤에야 입을 연다."),
        ba("그 요리사, 소금 한 줌도 아끼던 사람인데. 외상값이 석 달 치예요. …안 받을래요. 안 받을 테니까 와서 또 떼먹으라고 해요.", "sad"),
        s("이름을 적어 두겠습니다. 제가 외우는 것과 맞춰 보지요.", "sad", { with: "surina" }),
        ba("숨기지 않고 말해 줘서 고마워요. 다들 '곧 오겠지'만 했거든요."),
      ],
      do: [{ flag: "barsen_told" }, { xp: 50 }],
      to: "ask",
    },
    receipt: {
      lines: [
        n("그가 계산대 밑에서 장부를 꺼낸다. 끼워 둔 인수증 한 장이 떨어진다."),
        ba("'도착하면 여관의 노움 학자에게 보일 것. 값은 모두 치렀음.' 이상하죠? 학자는 그런 거 시킨 적이 없대요."),
        n("서명 자리에는 이름 대신 붉은 봉랍이 있다. 반지를 눌러 찍은 자국이다."),
      ],
      do: [{ flag: "barsen_receipt" }, { flag: "noble_hint" }, { xp: 75 }],
      to: "ask",
    },
    bell: { lines: [ba("나요? 난 저울이나 드는 사람인데."), n("그는 문 위에 걸린 석궁을 올려다본다. 거미줄이 쳐져 있다. 의자를 끌어다 놓고, 올라가서, 거미줄을 걷는다."), ba("…내 선반이잖아요. 내 거라고. 치면 나갈게요.", "fight")], do: [{ flag: "barsen_ally" }], to: "ask" },
    castle: { lines: [ba("거기로 물건을 보낸 적은 없는데. 아, 에드란! 과수원 에드란이 젊을 때 배낭을 사 가면서 그 이름을 댔어요. 아버지 장부에 적혀 있어요.")], do: [{ flag: "edran_hint" }], to: "ask" },
  },
};

export const harlan: Scene = {
  start: [{ if: { flag: "town_free" }, to: "free" }, { if: { flag: "harlan_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ha("어, 어서 오시오. 판달린은 평화로운 마을이오. 아주 평화롭소. 아무 일도 없소."),
        n("묻지도 않은 말에 세 번이나 대답한다. 책상 위의 서류에는 빠짐없이 서명이 되어 있지만, 읽은 흔적은 하나도 없다."),
      ],
      do: [{ flag: "harlan_met" }],
      to: "ask",
    },
    again: { lines: [ha("아, 또… 평화로운 하루요.", "sad")], to: "ask" },
    ask: {
      lines: [ha("그, 짧게 부탁하오. 손님이 옆방에 계셔서.", { here: "cedric" }), ha("그, 짧게 부탁하오.", { none: "cedric" })],
      opts: [
        { text: "옆방의 손님이 누구예요?", if: { here: "cedric" }, once: true, to: "guest" },
        { text: "감옥이 비었네요. 붉은 망토로 가득할 줄 알았는데.", if: { not: "harlan_ok" }, check: { skill: "위협", dc: 12, ok: "shame", no: "sweat", react: { westra: [["빈 감옥은 거짓말을 못 하지.", "calm"], ["저 사람은 이미 겁을 다 썼다.", "sad"]] } } },
        { text: "혼자 감당하지 않아도 돼요. 무슨 일이 있었어요?", if: { not: "harlan_ok" }, check: { skill: "설득", dc: 12, adv: { flag: "barsen_told" }, ok: "shame", no: "sweat", react: { vistra: [["잘했어. 저 아저씨 어깨 내려간 거 봐.", "smile"], ["아직은 옆방이 더 무서운가 봐.", "sad"]] } } },
        { text: "크래그모 성이 어디 있는지 아세요?", if: { flag: ["castle_name", "harlan_ok"], not: "castle" }, to: "castle" },
        { text: "크래그모 성이 어디 있는지 아세요?", if: { flag: "castle_name", not: ["castle", "harlan_ok"] }, once: true, to: "noidea" },
        { text: "종이 울리면 어떻게 할 거예요?", if: { flag: ["bell_hint", "harlan_ok"], not: "town_free" }, once: true, to: "bell" },
        { text: "평화롭게 계세요." },
      ],
    },
    guest: { lines: [ha("세드릭 나리라고, 네버윈터의 조사관이시오. 습격을 조사하러… 이상하지 않소? 습격 소식이 이 마을에 닿기 전날 오셨단 말이오.", "blink"), n("그는 자기가 무슨 말을 했는지 깨닫고 얼굴이 하얘진다."), ha("날짜를 잘못 세었겠지! 내가!", "surprise")], do: [{ flag: "cedric_early" }, { xp: 50 }], to: "ask" },
    sweat: { lines: [ha("평화롭다니까! 제발, 목소리를 낮추시오.", "sad")], to: "ask" },
    shame: {
      lines: [
        n("이장의 손에서 깃펜이 떨어진다."),
        ha("처음엔 야경대를 맡긴다고 했소. 그다음엔 선술집을, 그다음엔 저택을. 나는 서명만 했소. 서명만…", "sad"),
        ha("셋째 장부터는 읽지 않았소. 읽으면 못 할 것 같아서."),
        ha("광산 쪽 길에 아무도 못 가게 하라는 것도 있었소. 왜인지는 안 적혀 있었고, 나는 묻지 않았지."),
      ],
      do: [{ flag: "harlan_ok" }, { flag: "mine_watch" }, { xp: 75 }],
      to: "ask",
    },
    castle: { lines: [n("그가 책장 맨 위에서 두루마리를 꺼낸다. 먼지가 눈처럼 떨어진다."), ha("옛 측량 지도요. 여기, 북동쪽. 사흘 길. 우리 할아버지 때는 거기서 세금을 걷으러 왔소."), ha("가져가시오. 이건 누가 서명하라고 내민 게 아니니, 온전히 내가 주는 것이오.", "smile")], do: FOUND, to: "ask" },
    noidea: { lines: [n("그의 눈이 책장 맨 위로 갔다가 황급히 돌아온다."), ha("모르오. 그런 건 지도에도 없소.", "blink")], to: "ask" },
    bell: { lines: [ha("나는 못 싸우오. 검은 드는 법도 모르고."), n("그는 한참 만에 덧붙인다."), ha("…하지만 문은 열어 두겠소. 회관 문이라도. 아이들이 들어올 수 있게.", "calm")], do: [{ flag: "harlan_door" }], to: "ask" },
    free: { lines: [ha("어서 오시오. 판달린은… 시끄러운 마을이오.", "smile"), n("책상 위의 서류가 모두 펼쳐져 있다. 여백마다 글씨가 빽빽하다. 처음부터 다시 읽는 중이다."), ha("성을 찾는다고 했소? 북동쪽으로 사흘. 이 지도를 가져가시오.", "calm", SEEK), ha("북동쪽으로 사흘, 크래그모 성에서 고블린들이 내려온다오. 이 지도를 가져가시오.", "calm", { not: ["castle_name", "castle"] })], do: [{ flag: "castle" }] },
  },
};

export const cedric: Scene = {
  start: [{ if: { flag: "rowan_sold_town" }, to: "done" }, { if: { flag: "cedric_bared" }, to: "bared" }, { if: { flag: "cedric_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ce("상단의 생존자시군요. 앉으시죠. 차는 식었지만 의자는 따뜻합니다."),
        n("안경 너머의 눈이 웃는다. 입보다 반 박자 늦게. 책상에는 백지 한 장과 깎아 둔 깃펜 셋이 있다."),
        ce("세드릭입니다. 네버윈터에서 습격을 조사하러 왔습니다. 여러 분이 돌아가셨다지요. 심심한 위로를 드립니다. 그런데 짐은 어떻게 되었습니까?"),
        s("…사람 수는 묻지 않으시는군요.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "cedric_met" }],
      to: "ask",
    },
    again: {
      lines: [
        ce("다시 오셨군요. 기억이 돌아오셨습니까?", "smile", { not: ["crowned", "rite_over"] }),
        ce("네버윈터에 왕이 돌아오셨답니다. 축하할 일이지요. 제가 짐을 못 찾았는데도 말입니다.", "blink", { flag: "crowned" }),
        ce("산에서 오기로 한 전갈이 오지 않았습니다. 이런 일을 오래 하면, 오지 않은 전갈이 제일 긴 편지더군요.", "sad", { flag: "rite_over", not: "crowned" }),
      ],
      to: "ask",
    },
    ask: {
      lines: [ce("짐에 대해 아시는 것을 말씀해 주십시오. 사례는 넉넉히 하겠습니다.")],
      opts: [
        { text: "열네 명이에요. 이름도 다 있어요. 왜 짐만 묻죠?", once: true, to: "names" },
        { text: "짐은 고블린이 가져갔어요. 그게 다예요.", if: { not: "cedric_told" }, check: { skill: "기만", dc: 14, ok: "fooled", no: "caught", react: { callista: [["사실만으로 거짓말하기. 상급 기술이야.", "wink"], ["마지막 '다예요'가 문제였어.", "sad"]], cora: [["속았네. 저 안경 장식이다.", "wink"], ["저 아저씨, 듣는 척만 하고 보고 있었어.", "blink"]] } } },
        { text: "짐은 사람이었어요. 크래그모 성으로 끌려갔고요.", if: { flag: ["surina_truth", "castle_name"], not: ["cedric_told", "rowan_met"] }, to: "told" },
        { text: "습격 소식보다 하루 먼저 오셨다면서요.", if: { flag: "cedric_early" }, to: "early" },
        { text: "당신 가방의 편지를 읽었어요.", if: { flag: "cedric_letter" }, to: "expose" },
        { text: "로완은 우리와 있어요. 얼마를 주실 건가요?", if: { with: "rowan" }, to: "offer" },
        { text: "할 말이 없어요." },
        { text: "지도를 못 구하면 강에서 찾게 된다면서요.", if: { flag: "deal_heard", not: "cedric_bared" }, to: "river", up: true },
      ],
    },
    names: { lines: [ce("아. 물론 적어야지요."), n("깃펜이 움직인다. 당신이 이름을 하나씩 부르는 동안, 그가 종이에 적은 것은 짧은 줄 열네 개뿐이다. 이름은 하나도 없다.")], do: [{ flag: "cedric_blank" }], to: "ask" },
    fooled: { lines: [ce("고블린이라. 유감이군요. 그럼 저는 고블린을 찾아야겠고요."), n("그가 처음으로 종이에 글자를 적는다. 거꾸로 보아도 읽힌다. '모름. 정말로.'")], do: [{ xp: 50 }], to: "ask" },
    caught: { lines: [ce("다, 라고 하시는 분은 대개 하나를 더 아십니다.", "smile")], to: "ask" },
    told: {
      lines: [
        n("깃펜이 멎는다. 그는 놀란 표정을 짓는다. 아주 그럴듯하게. 다만 그가 놀라는 대목은 '사람'이 아니라 '크래그모 성'이다."),
        ce("…성이라. 거기까지 갔군요. 솔직하게 말씀해 주셔서 감사합니다. 오십 닢입니다. 그분을 찾거든 제게 먼저 데려오십시오. 그때는 백오십입니다."),
        ce("성은 북동쪽으로 사흘입니다. 묻지 않으셔도 아시는 줄 알았는데요.", "blink", SEEK),
      ],
      do: [{ flag: "cedric_told" }, { gold: 50 }, { flag: "castle" }],
      to: "ask",
    },
    early: {
      lines: [
        n("찻잔이 받침에 닿는 소리가 유난히 크다."),
        ce("이장님이 날짜 이야기를 하셨군요. 성실한 분입니다. 셈이 좀 느리시고요."),
        ce("소문은 말보다 빠릅니다. 네버윈터에서는 더 그렇지요."),
        k("소문은 빠르지. 근데 아직 안 일어난 일의 소문은 보통 '계획'이라고 불러.", "calm", { with: "callista" }),
      ],
      do: [{ flag: "cedric_shaken" }],
      to: "ask",
    },
    expose: {
      lines: [
        n("그가 안경을 벗어 천천히 닦는다. 안경 없는 눈은 웃고 있지 않다."),
        ce("남의 가방을 여는 것은 네버윈터에서도 범죄입니다만. …좋습니다. 연극은 저도 피곤하던 참이라."),
        ce("저를 보내신 분은 인내심이 없고, 저는 고용된 사람입니다. 물건은 놓쳤고, 심부름꾼 하나는 성에서 소식이 끊겼고. 제가 여기 앉아 버티는 건, 다음에 소식이 끊길 사람이 제가 되지 않으려는 것뿐입니다."),
      ],
      do: [{ flag: "cedric_bared" }, { xp: 100 }],
      to: "choice",
    },
    river: {
      lines: [
        n("깃펜 끝에서 잉크가 한 방울 떨어진다. 그는 닦지 않는다."),
        ce("…거래소 뒤편이었지요. 바람이 이쪽으로 분다고 생각했는데."),
        ce("사백 닢입니다. 제게는 이제 백 닢도 없고요. 보내신 분께 돈을 더 달라고 하면, 돈 대신 사람이 옵니다."),
      ],
      do: [{ flag: "cedric_bared" }, { xp: 100 }],
      to: "choice",
    },
    choice: {
      lines: [ce("그래서, 저를 어쩌실 겁니까?")],
      opts: [
        { text: "떠나요. 그 사람에게는 아무것도 못 찾았다고 하고.", check: { skill: "설득", dc: 13, adv: { flag: "valen_walk" }, ok: "go", no: "stall", react: { surina: [["보내 주시는 겁니까. …알겠습니다.", "sad"], ["떠날 사람의 눈이 아닙니다.", "fight"]] } } },
        { text: "그 사람의 이름을 대요.", once: true, to: "name" },
        { text: "여기서 끝냅시다. (무기를 든다)", do: [{ turn: true }] },
        { text: "좀 더 생각해 볼게요." },
      ],
    },
    bared: { lines: [ce("아직 여기 있습니다. 짐은 쌌지만요.", "blink")], to: "choice" },
    name: { lines: [n("그가 웃는다. 이번에는 진짜다. 겁먹은 사람의 웃음이다."), ce("이름을 알면 제가 여기까지 걸어왔겠습니까? 말에서 내리지 않는 젊은 분이 사과를 깎으면서 말을 전합니다. 저는 껍질이 다 이어져 있던 것만 기억합니다.", "sad")], do: [{ flag: "apple_man" }, { xp: 50 }], to: "choice" },
    go: { lines: [ce("…'아무것도 못 찾음'이라. 제 경력에서 가장 정직한 보고서가 되겠군요."), n("그는 깃펜 셋을 모두 두고 나간다. 책상에는 짧은 줄 열네 개가 남았다. 그중 하나에 뒤늦게 이름이 적혀 있다.")], do: [{ flag: "cedric_quit" }, { leave: true }, { xp: 150 }] },
    stall: { lines: [ce("그런 보고서를 낸 사람이 하나 있었습니다. 강에서 찾았지요."), ce("하루만 더 고민하게 해 주십시오.", "sad")], to: "choice" },
    offer: {
      lines: [
        n("그의 눈이 로완에게 간다. 처음으로 눈이 입보다 먼저 웃는다."),
        ce("백오십 닢. 네버윈터의 보호. 그리고 앞으로 아무도 여러분을 쫓지 않는다는 약속입니다."),
        ro("약속은 누가 하는 건데? 그 사람 이름으로 말해 봐.", "fight"),
        ce("…그분은 이름을 쓰지 않으십니다."),
      ],
      opts: [
        { text: "농담이었어요. 로완은 아무 데도 안 가요.", to: "joke" },
        { text: "백오십 닢, 받죠. …미안해요, 로완.", to: "sold" },
      ],
    },
    joke: { lines: [n("로완이 숨을 내쉰다. 탁자의 초 셋이 한꺼번에 켜졌다가 꺼진다."), ro("다음엔 그런 농담 하기 전에 나한테 먼저 말해 줘.", "sad"), ce("현명한 선택인지는… 두고 보면 알겠지요.", "calm")], do: [{ flag: "cedric_refused" }], to: "ask" },
    sold: {
      lines: [
        n("로완이 당신을 오래 바라본다. 얼굴을 외워 두려는 듯이."),
        ro("오늘이 며칠인지 알아? 나는 알아. 적어 둘 거야.", "sad"),
        s("…저는 이런 일을 두 번 겪었습니다. 두 번째는 당신이 하신 일입니다.", "fight", { with: "surina" }),
        gu("탓하지 않겠습니다. 탓하는 동안 멀어지니까요.", "calm", { with: "gureum" }),
        n("구름은 이미 신발 끈을 묶고 있다. 로완이 간 쪽을 보면서.", { with: "gureum" }),
        we("맹세를 마저 지키러 가겠다. 자네와는 여기까지다.", "fight", { with: "westra" }),
        n("웨스트라는 돌아보지 않는다. 망토의 해진 끝이 언덕을 넘어간다.", { with: "westra" }),
        n("마차 소리는 들리지 않는다. 저녁이 오기 전에 두 사람은 마을을 떠나고 없다. 손에 남은 금화는 모두 새것이다."),
      ],
      opts: [{ text: "…갑시다.", do: [{ flag: "rowan_given" }, { flag: "rowan_sold_town" }, { gold: 150 }, { flag: "gureum_chase" }, { lose: "rowan" }, { lose: "gureum" }, { lose: "westra" }], to: "after" }],
    },
    after: { lines: [n("탁자 위에는 식은 차와 꺼진 초 셋이 남았다. 깃펜은 셋 다 제자리에 있고, 의자는 아직 따뜻하다.")], opts: [{ text: "(자리를 뜬다)", do: [{ leave: true }] }] },
    done: { lines: [ce("거래는 끝났습니다.")] },
  },
};

// ---- 여관

export const hilde: Scene = {
  start: [{ if: { flag: "hilde_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        hi("신발 털고 들어와. 옳지. 밥, 방, 아니면 둘 다?"),
        n("화덕의 온기와 양파 볶는 냄새. 문턱을 넘고 나서야, 당신은 며칠째 어깨에 잔뜩 힘이 들어가 있었다는 것을 깨닫는다."),
      ],
      do: [{ flag: "hilde_met" }],
      to: "ask",
    },
    again: { lines: [hi("신발. …옳지."), hi("펠라가 온 뒤로 손님이 접시를 핥고 가. 설거지가 줄었어.", "smile", { here: "pella" })], to: "ask" },
    ask: {
      lines: [hi("뭐 줄까?")],
      opts: [
        { text: "방 하나 주세요. (열 닢. 내일 아침까지 쉰다)", if: { gold: 10, not: "town_free" }, do: [{ lodge: 10 }] },
        { text: "방 하나 주세요. (내일 아침까지 쉰다)", if: { flag: "town_free" }, to: "free" },
        { text: "먹을 걸 좀 사고 싶어요.", do: [{ shop: "hilde" }] },
        { text: "바닥을 두드리는 손님이 있다던데요.", if: { not: ["roywyn_in", "roywyn_camp", "roywyn_left", "roywyn_paid", "roywyn_gone", "roywyn_dead"] }, once: true, to: "gnome" },
        { text: "로이윈의 방값, 조금만 봐주세요.", if: { flag: "roywyn_rent", not: ["roywyn_paid", "roywyn_gone", "roywyn_dead"] }, check: { skill: "설득", dc: 13, ok: "waive", no: "firm", react: { roywyn: [["방금 뭐 한 거야? 말로 돈을 없앴어!", "surprise"], ["난 저 표정 알아. 찻잔 표정이야.", "sad"]] } } },
        { text: "요즘 마을은 어때요?", if: { not: "town_free" }, once: true, to: "town" },
        { text: "요즘 마을은 어때요?", if: { flag: "town_free" }, once: true, to: "loud" },
        { text: "다음에 올게요." },
        { text: "해가 지면 깨워 주세요. (두 닢)", if: { gold: 2, not: ["dark", "town_free"] }, do: [{ dusk: 2 }], up: true },
        { text: "해가 지면 깨워 주세요.", if: { flag: "town_free", not: "dark" }, do: [{ dusk: 0 }], up: true },
      ],
    },
    free: { lines: [hi("돈 넣어 둬. 이 집에서 너희 돈은 이제 안 통해.", "smile")], opts: [{ text: "고마워요. (쉰다)", do: [{ lodge: 0 }] }, { text: "마음만 받을게요. 조금 있다가요." }] },
    gnome: { lines: [hi("동쪽 끝 방. 스물넉 닢 밀렸어. 찻잔 둘하고."), hi("나쁜 애는 아냐. 지붕 새는 데를 말도 안 했는데 고쳐 놨더라. 그러느라 천장에 구멍을 하나 더 냈지만.", "blink")], do: [{ flag: "roywyn_rent" }], to: "ask" },
    waive: { lines: [n("힐데는 국자를 든 채 천장을 본다. 고친 자리와, 새로 난 구멍을."), hi("…지붕값으로 치지 뭐. 찻잔은 못 봐줘.", "smile")], do: [{ flag: "roywyn_paid" }, { xp: 50 }], to: "ask" },
    firm: { lines: [hi("나도 밀가루를 외상으로 받는 중이야. 미안하지만 셈은 셈이지.", "sad")], to: "ask" },
    loud: { lines: [hi("시끄러워. 저녁마다 식탁을 밖으로 내놓으래. 밀가루가 모자라.", "smile"), n("그녀는 투덜거리면서 창문을 하나 더 연다.")], to: "ask" },
    town: { lines: [hi("사람들이 창문을 닫고 저녁을 먹어. 그게 다야. 그게 얼마나 나쁜 건지 알겠어?", "sad"), hi("전엔 여름이면 이 앞길에 식탁이 스무 개쯤 나와 있었어. 종 치면 다 나와서 앉는 거야. 불난 줄 알고 온 사람도 앉히고.", "smile")], do: [{ flag: "bell_hint" }], to: "ask" },
  },
};

// ---- 성소

export const yeva: Scene = {
  start: [{ if: { flag: "yeva_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("지붕의 구멍으로 빛이 한 줄 들어온다. 그 밑에 양동이가 놓여 있다. 비가 오는 날에는 저 물로 바닥을 닦는다고 한다."),
        ye("행운이 함께하기를. 문이 뻑뻑하죠? 티모라께서는 두 번 미는 사람을 좋아하세요.", "smile"),
        v("예바 맞지? 편지 쓴 사람! 나 비스트라야! 늦었어, 미안, 길에서 좀 죽을 뻔했거든!", "laugh", { with: "vistra" }),
        ye("…살아 있었군요. 매일 동전을 던졌어요. 오늘은 앞면이었고요.", "sad", { with: "vistra" }),
        ye("칼리스타. 이번엔 앞문으로 오셨네요.", "blink", { with: "callista" }),
        k("뒷문이 뻑뻑해서.", "wink", { with: "callista" }),
      ],
      do: [{ flag: "yeva_met" }],
      to: "ask",
    },
    again: { lines: [ye("또 두 번 미셨네요.", "smile")], to: "ask" },
    ask: {
      lines: [ye("무엇을 도와드릴까요?")],
      opts: [
        { text: "다친 데를 봐 주세요.", do: [{ heal: true }], to: "heal" },
        { text: "지붕 고치는 데 보태세요. (스무 닢)", if: { gold: 20, not: "yeva_roof" }, do: [{ gold: -20 }, { flag: "yeva_roof" }, { xp: 50 }], to: "roof" },
        { text: "칼리스타와는 어떻게 아는 사이예요?", if: { with: "callista", not: "yeva_harp" }, to: "harp" },
        { text: "작은 하프 모양의 핀이군요.", if: { flag: "yeva_roof", not: "yeva_harp" }, to: "harp" },
        { text: "크래그모 성이 어디 있는지 아세요?", if: { flag: ["castle_name", "yeva_harp"], not: "castle" }, to: "castle" },
        call("yeva"),
        { text: "묘지의 기사는 누구예요?", if: { not: ["westra_met", "westra_gone", "westra_dead"] }, once: true, to: "knight" },
        { text: "행운을 빌어 주세요.", once: true, to: "luck" },
        { text: "가 볼게요." },
        { text: "양동이 앞에 잠깐 같이 앉아 있어도 될까요?", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "drip", up: true },
      ],
    },
    heal: { lines: [n("그녀의 손이 닿은 자리가 볕에 넌 이불처럼 따뜻해진다."), ye("다치지 않는 게 제일 좋은데, 그 말을 하면 다들 웃더라고요.")], to: "ask" },
    roof: { lines: [n("그녀는 금화를 세지 않고 양동이에 넣는다. 맑은 소리가 난다."), ye("이 양동이가 물 말고 다른 걸 담아 보네요.", "laugh")], to: "ask" },
    harp: { lines: [ye("…들켰네요. 하퍼즈예요. 엿듣고, 적고, 숨겨 주는 사람들이죠.", "blink"), ye("회관의 조사관을 조심하세요. 그 사람 종이에는 아무것도 적혀 있지 않아요. 제가 봤거든요. 청소하는 척 들어가서요.")], do: [{ flag: "yeva_harp" }, { flag: "cedric_hint" }, { xp: 50 }], to: "ask" },
    castle: { lines: [ye("성물 상자 밑에 지도가 있어요. 하퍼즈의 것이니, 외우고 돌려주세요."), n("북동쪽으로 사흘. 절벽 위에 그려진 성은 가운데가 갈라져 있다.")], do: FOUND, to: "ask" },
    bell: { lines: [ye("종 줄의 매듭은 제가 묶었어요. 붉은 망토가 시켜서."), ye("그래서 어떻게 푸는지도 알아요. 치세요. 저는 붕대를 들고 나갈게요. 철퇴도요.", "smile")], do: [{ flag: "yeva_ally" }], to: "ask" },
    knight: { lines: [ye("웨스트라요. 봄에 와서 이끼를 털기 시작했어요. 아무도 안 돌보던 비석인데, 누구 것인지 다 알더라고요."), ye("밥은 꼭 문밖에서 먹어요. 근무 중이라면서요.", "smile")], to: "ask" },
    luck: { lines: [n("그녀가 동전을 튕긴다. 동전은 지붕 구멍으로 들어온 빛을 지나 손등에 떨어진다."), ye("앞면이에요."), n("그녀는 반대쪽 면을 보여 주지 않는다.")], do: [{ flag: "yeva_luck" }, { xp: 25 }], to: "ask" },
    drip: { lines: [n("두 사람은 양동이 앞에 나란히 앉는다. 한참 만에 물방울 하나가 떨어진다."), ye("저는 이 소리가 늘 잔소리 같았어요. 지붕 고치라는.", "blink"), ye("오늘은 그냥 물소리네요.", "smile")], do: [{ heal: true }, { xp: 40 }], to: "ask" },
  },
};

// ---- 광산 거래소

export const mirna: Scene = {
  start: [{ if: { flag: "mirna_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        mi("어서 오세요. 판달린 광산 거래소입니다. 광산은 없어요. 거래소만 있죠."),
        n("벽에는 채굴권 증서가 빽빽하다. 서명은 모두 다르고, 모서리에 찍힌 검은 뱀은 모두 같다."),
        c("…나 문밖에 있을게.", "surprise", { with: "cora", not: ["cora_paper"] }),
        mi("하플링 C. 반가워요. 빚은 자라는 게 일이라서, 그동안 심심하진 않았을 거예요.", "smile", { with: "cora", not: ["cora_paper", "cora_sold"] }),
      ],
      do: [{ flag: "mirna_met" }],
      to: "ask",
    },
    again: { lines: [mi("장부를 펴 둘까요?", "smile")], to: "ask" },
    ask: {
      lines: [mi("사실 건가요, 파실 건가요, 아니면 빌리실 건가요? 마지막 걸 제일 좋아해요.")],
      opts: [
        { text: "뒷장부의 물건을 볼게요.", do: [{ shop: "mirna" }] },
        { text: "코라의 빚, 이백 닢. 여기서 끝내죠.", if: { gold: 200, flag: "cora_debt", not: ["cora_paper", "cora_sold", "cora_dead"] }, do: [{ gold: -200 }, { flag: "cora_paper" }, { flag: "paper_burnt" }, { xp: 200 }], to: "settle" },
        { text: "처음 빚은 서른이었어요. 고친 자국을 봤고요.", if: { flag: "saw_debt", not: ["cora_paper", "cora_sold", "cora_dead"] }, check: { skill: "설득", dc: 14, adv: { with: "cora" }, ok: "thirty", no: "ink", react: { cora: [["서른! 거봐, 서른이라니까!", "laugh"], ["괜찮아. 나 원래 뛰는 데는 자신 있어.", "sad"]] } } },
        { text: "광산 거래소라면 옛 광산의 지도도 있겠네요.", once: true, to: "mine" },
        { text: "크래그모 성이 어디 있죠?", if: SEEK, to: "castle" },
        { text: "붉은 망토와는 무슨 사이예요?", if: { not: "town_free" }, once: true, to: "cloaks" },
        { text: "라스크는 이제 검문소에 없어요.", if: { flag: "rask_dead" }, once: true, to: "rask" },
        { text: "둘러보기만 할게요." },
        { text: "그 사본, 저도 살 수 있을까요?", if: { flag: "deal_heard", not: ["mine_map", "vault_open"] }, to: "copy", up: true },
      ],
    },
    copy: {
      lines: [mi("어머. 귀가 밝으시네요. 밤공기가 말을 잘 나르나 봐요.", "surprise"), mi("넷째 손님께는 백오십 닢에 드릴게요. 엿들은 분을 화나게 하면 소문이 되니까, 그만큼 깎아 드리는 거예요.")],
      opts: [
        { text: "백오십 닢, 여기요.", if: { gold: 150 }, do: [{ gold: -150 }, { flag: "mine_map" }, { xp: 100 }], to: "copied" },
        { text: "생각해 볼게요.", to: "ask" },
      ],
    },
    copied: { lines: [n("그녀는 장부 사이에서 접힌 종이를 꺼낸다. 이미 한 장 베껴 둔 것이 있었다. 팔릴 줄 알고 있었던 것이다."), mi("입구 자리는 원본도 그슬려 있어요. 그건 값에서 뺐고요.", "smile")], to: "ask" },
    settle: { lines: [n("미르나가 장부의 한 줄에 자를 대고 선을 긋는다. 아주 반듯하다."), c("…진짜? 진짜로 끝이야? 그럼 나 이제 뭐부터 도망쳐?", "sad", { with: "cora" }), mi("완납이에요. 드문 말이라 발음이 어색하네요.", "blink")], to: "ask" },
    thirty: { lines: [n("그녀는 놀라지 않는다. 다만 잉크병의 뚜껑을 닫는다."), mi("라스크가 글씨를 못 써요. 저는 틀린 장부를 싫어하고요. 서른으로 하죠."), mi("그 서른은 습격 때 잃은 물건값으로 갚은 셈 치고요. 됐나요? 저도 가끔은 잘 자고 싶거든요.", "smile")], do: [{ flag: "cora_paper" }, { flag: "paper_burnt" }, { xp: 200 }], to: "ask" },
    ink: { lines: [mi("잉크가 번진 거예요. 이백에서 서른으로 번질 수도 있었는데, 운이 없었네요.", "smile")], to: "ask" },
    mine: { lines: [mi("있죠. 안쪽 금고에. 파도 메아리 동굴. 이백 년 전에 닫혔고, 입구는 아무도 몰라요. 우리도요."), mi("그런데 최근 들어 그 지도를 사겠다는 분이 셋이나 오셨어요. 모두 네버윈터의 새 금화로요.", "blink")], do: [{ flag: "mine_map_hint" }, { xp: 50 }], to: "ask" },
    castle: { lines: [mi("소식에는 값이 있어요. 스무 닢.")], opts: [{ text: "스무 닢, 여기요.", if: { gold: 20 }, do: [{ gold: -20 }], to: "sold" }, { text: "다른 데서 알아볼게요.", to: "ask" }] },
    sold: { lines: [mi("북동쪽으로 사흘. 절벽 위. 고블린 왕에게 못을 팔아 봤는데 값을 돌로 치르더군요. 별로 권하진 않아요.")], do: FOUND, to: "ask" },
    cloaks: { lines: [mi("이웃이죠. 우리는 돈을 받고 장사를 하고, 저쪽은 돈을 받고 장사를 막고."), mi("저 사람들 품삯이 어디서 오는지 우리도 알아보는 중이에요. 젠타림이 아니라는 게 제일 거슬려요.", "calm")], do: [{ flag: "town_coin" }, { flag: "idris_hint" }], to: "ask" },
    rask: { lines: [n("그녀는 장부를 몇 장 넘겨 한 줄을 찾는다."), mi("그럼 길목이 비었네요. 후임을 보내야겠어요. 글씨를 쓸 줄 아는 사람으로."), be("좋은 사람이었는데.", "sad", { here: "bekk" }), mi("아니었어요, 베크.", "calm", { here: "bekk" })], to: "ask" },
  },
};

export const bekk: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [be("안쪽 금고엔 들어가지 마. 들어가면 내가 일을 해야 돼."), n("그는 정말로 일하기 싫다는 얼굴이다.")],
      opts: [
        { text: "금고에 뭐가 있는데요?", once: true, to: "vault" },
        { text: "하루 종일 서 있기 힘들겠어요.", once: true, to: "legs" },
        { text: "안 들어갈게요." },
        { text: "금고 점검입니다. 금방 끝나요.", tag: "젠타림 겉옷", if: { guise: "zhent" }, once: true, to: "audit", up: true },
      ],
    },
    vault: { lines: [be("종이. 그리고 종이를 지키려고 산 자물쇠. 자물쇠가 제일 비싸.", "blink")], to: "open" },
    legs: { lines: [be("…그런 거 물어본 사람 처음이야.", "surprise"), be("왼쪽 무릎이 안 좋아. 비 오는 날은 더. 그래서 비 오는 날은 의자에 앉아서, 문을 안 보고 벽을 봐.", "shy")], do: [{ flag: "bekk_knee" }], to: "open" },
    audit: { lines: [be("점검? 그건 어제도 했는데."), n("그가 당신의 겉옷을 보고, 제 무릎을 보고, 의자를 본다. 의자가 이긴다."), be("…난 앉아서 벽 보고 있을게. 끝나면 말해.")], do: [{ flag: "bekk_knee" }, { xp: 50 }], to: "open" },
  },
};

// ---- 마을 바깥

export const edran: Scene = {
  start: [{ if: { flag: "edran_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("사다리 위의 노인이 가위를 멈춘다. 눈가의 흉터는 가지에 긁힌 것이 아니다."),
        ed("그쪽 나무 밑으로 걷지 마. 벌집이 있어. 셋째 나무 밑은 괜찮고, 넷째는 내 아내야."),
        n("넷째 나무 밑에는 작은 돌이 하나 놓여 있다."),
      ],
      do: [{ flag: "edran_met" }],
      to: "ask",
    },
    again: { lines: [ed("왔냐. 떨어진 건 주워 먹어도 돼. 달린 건 안 되고.")], to: "ask" },
    ask: {
      lines: [ed("늙은이한테 물을 게 있어서 왔지? 다들 그래.")],
      opts: [
        { text: "크래그모 성에 가 본 적이 있다면서요.", if: SEEK, to: "why" },
        { text: "성에서 돌아왔어요. 가운데가 갈라졌더군요.", if: { flag: "castle_found" }, once: true, to: "back" },
        { text: "성에 갇혀 있던 사람, 데리고 나왔어요.", if: { flag: ["rowan_saved", "edran_ways"], not: ["rowan_given", "rowan_dead"] }, once: true, to: "brought" },
        { text: "언덕 위의 저택은 어떤 곳이에요?", once: true, to: "manor" },
        { text: "모험은 왜 그만뒀어요?", once: true, to: "quit" },
        call("edran"),
        { text: "사과 하나 얻어 갈게요.", if: { not: "edran_apple" }, do: [{ food: 2, what: "apple" }, { flag: "edran_apple" }], to: "apple" },
        { text: "쉬세요." },
        { text: "가위가 한 번도 망설이지 않네요.", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "shears", up: true },
      ],
    },
    why: {
      lines: [ed("그런 델 왜 가려고? 보물은 없어. 내가 다 뒤졌어. 숟가락 하나 나오더라.")],
      opts: [
        { text: "거기에 사람이 갇혀 있어요.", to: "map" },
        { text: "보물은 필요 없어요. 길만 알면 돼요.", check: { skill: "설득", dc: 11, ok: "map", no: "stubborn", react: { naivara: [["나무를 아는 사람은 거짓말을 싫어한다. 잘했다.", "calm"], ["까닭을 말해라. 나무를 아는 사람이다.", "calm"]] } } },
        { text: "아무것도 아니에요.", to: "ask" },
      ],
    },
    stubborn: { lines: [ed("길만 알려 달라는 놈들은 대개 길에서 죽더라. 까닭을 말해. 까닭이 있는 놈은 조금 더 오래 살아.", "calm")], to: "why" },
    map: {
      lines: [
        n("노인이 사다리에서 내려온다. 가위를 접고, 흙바닥에 막대기로 선을 긋는다."),
        ed("북쪽 숲길로 나가서 동쪽으로 사흘. 절벽이 보이면 다 온 거야. 정문은 돌이 떨어지니까 고개를 들고 걸어."),
        ed("서쪽 성벽은 옛날에 무너졌고, 동쪽 물가로 내려가면 물길이 틈으로 들어가. 나는 셋 다 써 봤어. 셋 다 젖었지.", "smile"),
        ed("…사람이면, 데리고 나와. 우리는 하나 두고 나왔어.", "sad"),
      ],
      do: [...FOUND, { flag: "edran_ways" }],
      to: "ask",
    },
    back: { lines: [ed("갈라졌어? 허. 내가 갔을 땐 금만 가 있었는데."), ed("거기 북쪽 탑에 내가 이름을 새겨 놨거든. '에드란 다녀감. 다시는 안 옴.' 봤어?"), ed("못 봤으면 됐고. 다시 갈 일 없게.", "smile")], do: [{ xp: 25 }], to: "ask" },
    brought: {
      lines: [
        n("가위 소리가 멎는다. 한참 만에 가지 하나가 떨어진다. 자르려던 가지는 아니다."),
        ed("…들어간 수보다 나온 수가 많아? 그런 셈은 처음 들어 본다.", "surprise"),
        ro("안녕하세요. 탑에 할아버지 이름 있었어요. '다시는 안 옴.' 나도 그 옆에 적었어요. '나도.'", "laugh", { with: "rowan" }),
        n("노인은 넷째 나무 밑의 작은 돌 앞에 가서 쪼그려 앉는다. 뭐라고 말하는지는 들리지 않는다."),
        ed("저 나무 거 하나 따 가. 달린 거로.", "smile"),
      ],
      do: [{ food: 2, what: "apple" }, { flag: "edran_glad" }, { xp: 100 }], to: "ask",
    },
    manor: { lines: [ed("트레센다 저택. 이 마을을 세운 집안이지. 오크가 와서 끝났고. 지하가 넓어. 술을 좋아했거든."), ed("옛날 하수구가 개울로 이어져. 언덕 동쪽 바위 밑에. 난 그리로 들어갔다가 사흘 동안 냄새가 안 빠졌어.", "blink")], do: [{ flag: "culvert" }], to: "ask" },
    quit: { lines: [ed("넷이서 다녔는데, 셋이 되고, 둘이 됐어."), n("그는 넷째 나무를 본다."), ed("둘이서 사과를 키우기로 했지. 그건 삼십 년 했어. 제일 긴 모험이었다.", "smile")], to: "ask" },
    bell: { lines: [ed("칼은 저 광에 있어. 사과 상자 받침으로 쓰고 있어서 그렇지."), ed("상자를 어디다 옮기나… 귀찮게 됐네.", "smile")], do: [{ flag: "edran_ally" }], to: "ask" },
    apple: { lines: [ed("제일 못생긴 거로 가져가. 그게 제일 달아.", "smile")], to: "ask" },
    shears: { lines: [ed("망설이면 나무가 먼저 알아."), ed("칼 들고 살 때는 늘 반 박자 늦었지. 가위를 들고서야 박자가 맞더군. 우습지 않냐.", "sad")], do: [{ xp: 40 }], to: "ask" },
  },
};

export const mila: Scene = {
  start: [{ if: { flag: "town_free" }, to: "free" }, { if: { flag: "mila_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        ml("세금은 냈어요! 어제도 냈고 그저께도… 아. 망토가 없네요."),
        n("그녀의 손에는 쇠스랑이 있고, 등 뒤의 건초 더미에서는 누군가 재채기를 참고 있다."),
        ml("고양이예요.", "blink"),
        n("건초 더미가 작게 \"야옹\" 한다."),
      ],
      do: [{ flag: "mila_met" }],
      to: "ask",
    },
    again: { lines: [ml("고양이는 잘 있어요.", "smile")], to: "ask" },
    ask: {
      lines: [ml("그래서, 무슨 일로…?")],
      opts: [
        { text: "고양이가 요즘 어디서 노나요? 걱정돼서요.", check: { skill: "설득", dc: 11, adv: { with: "cora" }, ok: "cat", no: "wary", react: { cora: [["엄마들은 아는 척해 주면 돼. 잘했어.", "wink"], ["내가 말할걸. 같은 하플링끼리는 되는데.", "blink"]] } } },
        { text: "붉은 망토가 무엇을 가져가요?", once: true, to: "taken" },
        { text: "먹을 걸 나눠 드릴게요. (셋)", if: { food: 3, not: "mila_fed" }, do: [{ food: -3 }, { flag: "mila_fed" }, { xp: 50 }], to: "fed" },
        { text: "쇠스랑은 내려놔도 돼요." },
      ],
    },
    cat: { lines: [ml("그게… 언덕 밑 개울가요. 바위 밑에 물 나오는 굴이 있대요. 들어가면 저택 뒷마당이 나온다고, 우리 고, 고양이가 그러더라고요."), n("건초 더미가 억울하다는 듯이 부스럭거린다."), ml("다신 안 간댔어요. 그치?", "fight"), n("\"…야옹.\"")], do: [{ flag: "culvert" }, { xp: 50 }], to: "ask" },
    wary: { lines: [ml("고양이는 집에만 있어요. 아주 집에만요.", "blink")], to: "ask" },
    taken: { lines: [ml("처음엔 달걀, 그다음엔 닭. 요즘은 셈을 하러 와요. 식구가 몇이냐고.", "sad"), ml("셋이라고 했어요. 넷인데.")], to: "ask" },
    fed: { lines: [n("밀라는 받아 든 것을 앞치마에 싸고, 다시 풀어서 넷으로 나눈다. 가장 큰 몫이 건초 더미 쪽으로 간다."), ml("굴 말이에요, 개울 위쪽 바위 밑이에요. 저택 뒤로 나온대요. 고양이한테 들었어요.", "smile")], do: [{ flag: "culvert" }], to: "ask" },
    free: { lines: [n("마당에서 아이 하나가 닭을 쫓고 있다. 당신을 보고 멈춰 서더니, 아주 진지하게 말한다. \"야옹.\""), ml("얘가 진짜!", "laugh")] },
  },
};

export const grun: Scene = {
  start: [{ if: { at: "mine" }, to: "mine" }, { if: { flag: "grun_met" }, to: "again" }, { to: "meet" }],
  beats: {
    ...CALL.grun,
    meet: {
      lines: [
        gr("광산 보고 왔다가 묶였다. 길은 막혔고, 돈은 떨어졌고, 곡괭이는 멀쩡하다. 물어볼 거 다 대답했지?"),
        n("천막 일곱에 모닥불 하나. 솥은 비었고, 다들 솥을 보고 있다."),
      ],
      do: [{ flag: "grun_met" }],
      to: "ask",
    },
    again: { lines: [gr("아직 여기다. 보다시피.")], to: "ask" },
    ask: {
      lines: [gr("뭐.")],
      opts: [
        { text: "같이 드세요. (먹을 것 넷)", if: { food: 4, not: "grun_fed" }, do: [{ food: -4 }, { flag: "grun_fed" }, { xp: 75 }], to: "fed" },
        { text: "길은 누가 막았는데요?", if: { not: ["town_free", "logs_open"] }, once: true, to: "road" },
        { text: "황야의 이소라는 양치기가, 돌아오래요. 풀은 지키고 있었대요.", if: { flag: "iso_word" }, once: true, to: "moor" },
        { text: "크래그모 성 이야기를 들은 적 있어요?", if: SEEK, to: "castle" },
        call("grun", "bell", "grun_fed"),
        call("grun", "hungry"),
        { text: "몸조심해요." },
      ].filter((o, i) => i !== 5 || (o.if = { flag: "bell_hint", not: ["town_free", "grun_ally", "grun_fed", "cloak_in"] })),
    },
    fed: { lines: [n("아무도 말하지 않는다. 한동안 숟가락 소리만 난다."), gr("…소금이 들어갔네.", "sad"), gr("빚졌다. 드워프는 밥값을 떼먹지 않아.", "smile"), v("맞아, 다른 건 떼먹어도.", "laugh", { with: "vistra" })], to: "ask" },
    moor: {
      lines: [
        n("솥 둘레에 앉은 몇 사람의 등이 한꺼번에 굳는다. 황야에서 내려온 천막 두 집 사람들이다."),
        gr("…저 집 꼬마가 걔네야. 밤마다 휘파람을 불어. 양도 없는데."),
        n("휘파람 소리가 들린다. 서툴지만, 끊기지는 않는다."),
        gr("전해 줬으니 됐다. 가고 말고는 저희 발이 정하겠지.", "smile"),
      ],
      do: [{ flag: "iso_told" }, { xp: 75 }],
      to: "ask",
    },
    road: { lines: [gr("붉은 망토. 광산 쪽 길목에 통나무를 쌓아 놨어. 값을 준대도 안 비켜. 이상하잖아? 돈 받는 놈들이 돈을 마다해.")], do: [{ flag: "mine_watch" }, { flag: "town_coin" }], to: "ask" },
    castle: { lines: [gr("황야에서 만난 오크가 그러더라. 거길 쳤다가 졌다고. 성벽은 서쪽이 무너져 있었는데, 개 대신 부리 달린 곰이 있더래."), gr("북동쪽으로 사흘. 오크 걸음으로. 드워프 걸음으론 닷새.", "blink")], do: [...FOUND, { flag: "edran_ways" }], to: "ask" },
    bell: { lines: [gr("종? 그거 치면 나오라고? 우린 이 마을 사람도 아닌데."), n("그가 뒤를 돌아본다. 솥을 씻던 사람들이 손을 멈추고 이쪽을 보고 있다."), gr("…근데 밥은 이 마을에서 먹었지. 나간다.", "smile")], do: [{ flag: "grun_ally" }], to: "ask" },
    hungry: { lines: [gr("빈속으로 남의 싸움을 하라고? 곡괭이도 못 들어, 지금은.", "sad")], to: "ask" },
  },
};

export const asha: Scene = {
  start: [{ if: { flag: ["asha_met", "pirn_home"], not: "asha_joy" }, to: "joy" }, { if: { flag: ["asha_met", "pirn_dead"], not: "asha_told" }, to: "loss" }, { if: { flag: ["asha_met", "reshana_met"], not: ["asha_news", "reshana_dead"] }, to: "news" }, { if: { flag: "asha_met" }, to: "again" }, { to: "meet" }],
  beats: {
    joy: { lines: [as("때렸어. 두 대.", "fight"), n("그녀의 눈이 부어 있다. 웃고 있어서 더 부어 보인다."), as("그러고 나서 안았고. 네가 보낸 거라며. …숲에서 뭘 주워 오는 사람은 많은데, 사람을 주워 온 건 네가 처음이야.", "laugh"), as("이거 받아. 활은 하나면 돼. 이제 둘이서 하나만 쓰거든. 저쪽 손이 나을 때까지.", "smile")], do: [{ flag: "asha_joy" }, { item: "yewbow" }, { xp: 100 }], to: "ask" },
    loss: { lines: [n("그녀는 당신의 얼굴을 보고, 묻지 않는다. 대신 활시위를 푼다."), as("재 냄새가 나.", "sad"), as("말 안 해도 돼. 창가 자리를 하나만 달라고 할게. 이제.", "sad")], do: [{ flag: "asha_told" }], to: "ask" },
    news: { lines: [as("숲에 다녀왔구나. 신발에 묻었어.", "surprise"), as("레샤나는? 살아 있어?")], opts: [{ text: "살아 있어요. '잘 있다'고는 하지 말래요.", if: { flag: "asha_word" }, to: "newsgood" }, { text: "살아 있어요.", to: "newsgood" }] },
    newsgood: { lines: [n("그녀가 소리 내어 웃는다. 천막촌의 몇 사람이 돌아본다."), as("다행이다. 진짜로. 거기 하나 더 있을지도 몰라. 피른이라고. 떠났다고들 하는데, 그 바보가 그럴 리가 없어.", "sad", ), as("보면… 저녁 먹으러 오라고 해.", "shy")], do: [{ flag: "asha_news" }, { flag: "pirn_track" }, { xp: 75 }], to: "ask" },
    meet: {
      lines: [
        as("숲에서 왔어. 네버윈터 숲. 이제 숲이라고 불러도 되는지는 모르겠지만."),
        n("그녀의 외투 단에 재가 묻어 있다. 턴다고 떨어지는 재가 아니다."),
        a("…동쪽 자락인가. 새가 울지 않는다고 들었다.", "sad", { with: "naivara" }),
        as("울어. 근데 새가 우는 게 아니야.", "sad", { with: "naivara" }),
      ],
      do: [{ flag: "asha_met" }],
      to: "ask",
    },
    again: { lines: [as("밤새 별일 없었어? 난 아직 창문 있는 데서 못 자겠어.")], to: "ask" },
    ask: {
      lines: [as("듣고 싶은 게 있으면 물어봐. 말하면 좀 낫더라.")],
      opts: [
        { text: "숲에서 무슨 일이 있었어요?", once: true, to: "forest" },
        { text: "크래그모 성은 어느 쪽이에요?", if: SEEK, to: "castle" },
        call("asha", "bell"),
        { text: "여기는 안전할 거예요.", once: true, to: "safe" },
        { text: "쉬어요." },
      ],
    },
    forest: { lines: [as("선더트리라고, 화산재에 묻힌 마을이 있어. 거기 재가 요새 일어나서 걸어. 사람 모양으로."), as("숲지기 한 분이 막고 있어. 레샤나라고. 우리를 내보내고 혼자 남았어. 북쪽 숲길로 하루면 닿아. 거기 갈 일 있으면… 살아 있는지만 봐 줘.", "sad")], do: [{ flag: "forest_word" }, { xp: 50 }], to: "ask" },
    castle: { lines: [as("우린 그 밑으로 지나왔어. 숲지기 길이야. 물가를 따라가면 성벽 밑으로 물이 들어가는 데가 있어."), as("북쪽 숲길로 나가서 동쪽으로 사흘. 밤에는 불 켜지 마. 탑에서 누가 켜거든. 안 보고 싶을 거야.")], do: [...FOUND, { flag: "edran_ways" }], to: "ask" },
    bell: { lines: [as("또 싸움이구나. …이번엔 도망칠 데도 없네."), n("그녀는 활시위를 튕겨 본다. 소리가 맑다. 숲을 떠나는 내내 손질한 활이다."), as("알았어. 지붕 위는 내가 맡을게.", "fight")], do: [{ flag: "asha_ally" }], to: "ask" },
    safe: { lines: [as("거기서도 그랬어."), n("그녀는 곧 고개를 젓는다."), as("미안. 고맙다고 하려던 거야.", "shy")], to: "ask" },
  },
};

// ---- 선술집

export const idris: Scene = {
  start: [{ if: { at: "mine" }, to: "mine" }, { if: { flag: "cloak_in" }, to: "friend" }, { if: { flag: "idris_met" }, to: "again" }, { to: "meet" }],
  beats: {
    ...CALL.idris,
    meet: {
      lines: [
        n("뒷방의 티플링은 장화를 탁자에 올리고 손톱을 다듬는 중이다. 붉은 머리가 망토보다 붉다."),
        id("이틀 전에 왔으면 돈을 받고 내쫓았을 테고, 이틀 뒤에 왔으면 그냥 내쫓았을 거야. 오늘은 심심하니까 앉아.", "smile"),
        id("이드리스. 여기 두목은 아니고, 두목 자리에 앉아 있는 사람이지."),
        k("동향 사람을 이런 데서 보네.", "blink", { with: "callista" }),
        id("지옥 말이야, 네버윈터 말이야?", "laugh", { with: "callista" }),
      ],
      do: [{ flag: "idris_met" }],
      to: "ask",
    },
    again: { lines: [id("또 왔네. 술은 알아서 따라. 주인이 달아나서.", "smile")], to: "ask" },
    ask: {
      lines: [id("그래서? 부탁, 협박, 아니면 취직?")],
      opts: [
        { text: "이 돈은 누가 주는 거예요?", if: { flag: "town_coin" }, once: true, to: "money" },
        { text: "당신들의 품삯 장부를 읽었어요. 마지막 장까지요.", if: { flag: "payroll" }, check: { skill: "설득", dc: 12, adv: { flag: "saw_orders" }, ok: "leave", no: "think", react: { callista: [["무대에서 내려올 때를 아는 배우네.", "smile"], ["아직 박수를 기다리나 봐.", "blink"]], surina: [["칼을 뽑지 않고 끝났습니다. …좋은 일입니다.", "calm"], ["시간을 끌고 있습니다.", "fight"]] } } },
        { text: "백 닢. 받고 마을을 떠나요.", if: { gold: 100 }, to: "buy" },
        { text: "일자리가 있나요?", to: "job" },
        { text: "크래그모 성이 어디 있는지 알아요?", if: SEEK, to: "castle" },
        { text: "이 마을에서 나가. 지금. (무기를 든다)", do: [{ turn: true }] },
        { text: "한잔하러 왔어요." },
        { text: "저택에서 왔는데요, 누님.", tag: "붉은 망토", if: { guise: "cloak" }, once: true, to: "borrowed", up: true },
      ],
    },
    money: { lines: [n("손톱을 다듬던 손이 아주 잠깐 멈춘다."), id("말에서 안 내리는 애가 매달 주고 가. 마을은 조용히, 광산 길은 비우고, 노움 하나는 건드리지 말 것. 이유? 이유를 물으면 품삯이 줄어."), id("나도 바보는 아냐. 이런 일은 끝나면 증인부터 치우지. 그래서 요새 잠을 좀 설쳐.", "sad")], do: [{ flag: "idris_fear" }, { flag: "apple_man" }, { xp: 75 }], to: "ask" },
    think: { lines: [n("그녀는 당신을 오래 본다."), id("…종이는 누구나 쓰지. 하루만 생각해 볼게. 그 하루 동안은 서로 칼 뽑지 말자고.", "blink")], to: "ask" },
    leave: {
      lines: [
        n("당신은 마지막 장을 외워서 들려준다. '일이 끝나면 남은 자들의 품삯은 치르지 않아도 됨.'"),
        id("…'치르지 않아도 됨'. 예쁘게도 썼네."),
        n("그녀가 탁자에서 장화를 내린다. 그러고는 망토를 벗어, 아무도 앉지 않는 두목 자리의 의자에 건다."),
        id("토르브, 애들 불러. 저녁은 다른 데서 먹는다. 아주 먼 데서.", "calm"),
        id("성을 찾는다며? 북동쪽으로 사흘. 이건 덤이야.", "smile", SEEK), id("덤 하나. 고블린한테 돈 보내던 데 있지? 크래그모 성. 북동쪽으로 사흘이야.", "smile", { not: ["castle_name", "castle"] }),
      ],
      do: [{ flag: "cloaks_bought" }, { flag: "castle" }, { xp: 300 }],
    },
    buy: { lines: [id("백 닢? 하나, 둘… 아홉이니까 한 사람에 열한 닢이네. 목숨값으론 싸고, 여비로는 넉넉하고."), id("진심이야? 그 돈이면 저 언덕 집을 살 텐데.", "surprise")], opts: [{ text: "진심이에요. 여기요.", if: { gold: 100 }, do: [{ gold: -100 }], to: "bought" }, { text: "다시 생각해 볼게요.", to: "ask" }] },
    bought: { lines: [n("그녀는 금화 하나를 들어 불빛에 비춰 본다. 모서리가 닳은 헌 돈이다. 여러 사람의 주머니를 거쳐 온 돈이다."), id("이런 돈은 오랜만이네. …그래. 우린 여기 없었던 거야.", "smile"), id("성 찾는다는 소문 들었어. 북동쪽으로 사흘.", "calm", SEEK), id("덤 하나. 북동쪽으로 사흘 가면 크래그모 성이야. 우리한테 오던 새 돈이 거기로도 갔어.", "calm", { not: ["castle_name", "castle"] })], do: [{ flag: "cloaks_bought" }, { flag: "castle" }, { xp: 200 }] },
    job: {
      lines: [id("있지. 대장장이가 밤에도 망치질을 해. 말편자를 밤에 만드는 사람은 없거든. 뭘 만드는지, 어디에 두는지 알아 와."), id("그럼 한솥밥이야. 통행세도 없고, 저택 문도 열어 주고.", "wink")],
      opts: [
        { text: "석탄 밑이에요. 서른두 자루.", if: { flag: "dagna_blades", not: "dagna_dead" }, to: "sell" },
        { text: "알아봤는데, 진짜로 말편자던데요.", if: { flag: "dagna_met", not: "dagna_dead" }, check: { skill: "기만", dc: 13, ok: "horseshoe", no: "smirk", react: { cora: [["말편자! 나도 믿을 뻔했네.", "wink"], ["숫자를 하나 넣어야 믿는다니까.", "blink"]] } } },
        { text: "찾아보죠.", to: "ask" },
        { text: "안 할래요.", to: "ask" },
      ],
    },
    sell: {
      lines: [
        n("그녀는 고개를 끄덕인다. 기뻐하는 얼굴은 아니다."),
        id("토르브. 조용히 다녀와."),
        n("그날부터 대장간에서는 망치 소리가 나지 않는다. 화로만 이틀쯤 더 온기를 품고 있다."),
        v("…나 방금 네 얼굴을 다시 봤어. 다른 사람인 줄 알고.", "sad", { with: "vistra" }),
        s("그 사람은, 이 마을에서 고개를 든 유일한 사람이었습니다.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "dagna_sold" }, { flag: "dagna_gone" }, { off: "dagna" }, { flag: "cloak_in" }, { gold: 40 }],
      to: "friend",
    },
    horseshoe: { lines: [id("말편자. 밤마다."), n("당신은 아주 태연하게, 드워프들은 밤에 두드린 쇠가 말발굽에 더 잘 붙는다고 믿는다고 설명한다."), id("…드워프답네. 좋아, 넌 거짓말을 할 때 눈을 안 깜빡이는 게 마음에 들어. 써먹을 데가 있겠어.", "laugh")], do: [{ flag: "cloak_in" }, { xp: 100 }], to: "friend" },
    smirk: { lines: [id("눈 깜빡였어. 두 번.", "smile")], to: "ask" },
    castle: {
      lines: [id("알지. 돈 주는 애가 거기로 짐을 하나 보냈거든. 값은, 음. 네가 뭘 아는지 하나 말해 줘. 난 이 일의 뒤가 궁금해.")],
      opts: [
        { text: "짐은 사람이에요. 왕의 피라고들 해요.", if: { flag: "surina_truth" }, to: "trade" },
        { text: "고블린을 산 돈과 당신들이 받는 돈이 같아요.", if: { flag: "hired_blades" }, to: "trade" },
        { text: "한솥밥끼리 값을 받아요?", if: { flag: "cloak_in" }, to: "trade" },
        { text: "말할 게 없어요.", to: "ask" },
      ],
    },
    trade: { lines: [n("그녀가 낮게 휘파람을 분다."), id("…그럼 우리는 뚜껑이었네. 냄비가 끓을 때까지 눌러 두는."), id("북동쪽, 사흘. 정문의 고블린한테는 '사과 깎는 분이 보냈다'고 해. 그 말이면 통해.", "calm")], do: [...FOUND, { flag: "idris_fear" }, { flag: "apple_word" }], to: "ask" },
    friend: {
      lines: [id("어서 와, 한솥밥. 저택 애들한테도 말해 뒀어.", "smile")],
      opts: [
        { text: "크래그모 성이 어디 있는지 알아요?", if: SEEK, to: "trade2" },
        { text: "당신들의 품삯 장부를 읽었어요. 마지막 장까지요.", if: { flag: "payroll" }, to: "leave" },
        { text: "역시 이건 아니에요. 여기서 끝내죠. (무기를 든다)", do: [{ clear: "cloak_in" }, { turn: true }] },
        { text: "나중에 봐요." },
      ],
    },
    trade2: { lines: [id("북동쪽, 사흘. 정문의 고블린한테는 '사과 깎는 분이 보냈다'고 해. 그 말이면 통해.")], do: [...FOUND, { flag: "apple_word" }], to: "friend" },
    borrowed: {
      lines: [id("그래? 내가 저택에 보낸 애들 얼굴은 다 아는데, 네 얼굴은 처음 봐.", "smile"), n("그녀는 화를 내는 대신 의자 하나를 발로 밀어 준다."), id("망토는 잘 어울려. 벗지 마. 대신 하나만 물을게. 그거 주인, 살아 있어?")],
      opts: [
        { text: "살아 있어요. 좀 추울 거예요.", to: "borrowed2" },
        { text: "아니요.", to: "borrowed3" },
      ],
    },
    borrowed2: { lines: [id("그럼 됐어. 바람 좀 쐬면 정신이 들겠지.", "laugh"), id("저택에 갈 거면 말은 줄여. 거기 애들은 말 많은 놈부터 의심해. 내가 그렇게 가르쳤거든.", "wink")], do: [{ xp: 60 }], to: "ask" },
    borrowed3: { lines: [n("손톱을 다듬던 줄이 탁자에 놓인다. 소리는 나지 않는다."), id("…솔직해서 좋네. 기분은 안 좋고."), id("이름은 안 물을게. 물으면 내가 뭘 해야 되잖아.", "sad")], do: [{ xp: 30 }], to: "ask" },
  },
};

export const torv: Scene = {
  start: [{ if: { flag: "torv_beer" }, to: "pal" }, { to: "open" }],
  beats: {
    open: {
      lines: [to("뒷방은 누님 자리. 앞방은 내 자리. 네 자리는 밖."), n("그의 앞에는 빈 잔이 여섯 개, 줄을 맞추어 엎어져 있다.")],
      opts: [
        { text: "일곱 번째 잔은 내가 사지. 마시기로 겨뤄 볼래요?", check: { skill: "운동", dc: 13, adv: { with: "vistra" }, ok: "win", no: "lose", react: { vistra: [["그럼! 드워프랑 다닌 보람이 있네!", "laugh"], ["으이구. 다음 잔은 내가 했어야 했는데.", "blink"]], gureum: [["…물은 여기 있습니다.", "calm"], ["등을 두드려 드리겠습니다.", "sad"]] } } },
        { text: "실례했어요." },
        { text: "(엎어진 잔을 하나씩 포개 올린다)", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "stack", up: true },
        { text: "팔씨름 한 판. 지는 쪽이 술값.", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "wrist", up: true },
      ],
    },
    win: { lines: [n("열한 잔째에 토르브의 이마가 탁자에 닿는다. 잔은 끝까지 놓지 않는다."), to("…누님은, 도망칠 짐을 싸 놨어. 저택에 장부가 있는데, 그거 보고 나서부터야…", "sad")], do: [{ flag: "torv_beer" }, { flag: "payroll_hint" }, { xp: 75 }] },
    lose: { lines: [n("천장이 돈다. 누군가 등을 두드려 준다. 놀랍게도 토르브다."), to("괜찮아. 처음엔 다 그래.", "smile")], do: [{ flag: "torv_beer" }] },
    pal: { lines: [to("어, 술친구. 살살 말해. 머리가 두 개인 것 같아.", "sad")] },
    stack: { lines: [n("다섯 개까지는 술꾼도 한다. 여섯 번째 잔은 모서리로 선다. 앞방이 조용해진다."), to("…내가 취해서 저렇게 보이는 거지?", "surprise"), to("건드리지 마. 아무도. 내일 누님 보여 줄 거야.")], do: [{ xp: 40 }], to: "open" },
    wrist: { lines: [n("탁자 다리가 먼저 운다. 그다음에 토르브가 운다. 조금."), to("누, 눈에 뭐가 들어갔어.", "hurt"), to("…누님한테는 비겼다고 해 줘.", "sad")], do: [{ gold: 6 }, { xp: 40 }], to: "open" },
  },
};

export const nils: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [ni("한 판에 다섯 닢. 주사위 둘, 합이 크면 이겨. 간단하지? 간단한 게 제일 비싸.", "wink")],
      opts: [
        { text: "좋아요. 첫 판.", if: { gold: 5 }, check: { skill: "통찰", dc: 11, ok: "win1", no: "lose", react: { cora: [["셋째 손가락 봤지? 봤지?", "wink"], ["쟤 주사위 무거운 거야. 나도 그 집에서 샀어.", "blink"]] } } },
        { text: "한 판 더. 이번엔 제 주사위로요.", if: { flag: "nils_1", gold: 5, not: "nils_2" }, check: { skill: "손재주", dc: 13, ok: "win2", no: "lose", react: { vistra: [["여신님은 못 보신 걸로 할게.", "wink"], ["정직하게 했으면 이겼을 텐데.", "blink"]], callista: [["소매가 참 우아하네.", "smile"], ["관객이 다 봤어, 방금.", "sad"]] } } },
        { text: "마지막 판. 그 동전을 걸어요.", if: { flag: "nils_2", gold: 5, not: "nils_3" }, check: { skill: "기만", dc: 14, adv: { with: "vistra" }, ok: "win3", no: "lose", react: { vistra: [["앞면뿐인 동전이라니! 여신님의 농담이야!", "laugh"], ["괜찮아, 져도 재밌었잖아.", "smile"]] } } },
        { text: "구경만 할게요." },
      ],
    },
    lose: { lines: [n("주사위가 구른다. 당신의 것은 셋에서 멈추고, 그의 것은 멈추고 싶은 데서 멈춘다."), ni("아이고, 아까워라. 정말로 아까운 표정이지, 이거?", "smile")], do: [{ gold: -5 }] },
    win1: { lines: [n("당신은 주사위가 아니라 손가락을 본다. 셋째 손가락. 그가 던지기 직전에 당신이 헛기침을 한다."), ni("…눈이 좋네. 열 닢.", "blink")], do: [{ gold: 10 }, { flag: "nils_1" }], to: "open" },
    win2: { lines: [ni("이 집에서 속임수는 나만 쓰는 건데!", "surprise"), ni("좋아, 좋아. 열다섯. 대신 비밀 하나 줄게. 저택 뒤에 물 나오는 굴이 있어. 술 훔치러 갈 때 쓰는 길이지.", "wink")], do: [{ gold: 15 }, { flag: "nils_2" }, { flag: "culvert" }], to: "open" },
    win3: { lines: [n("그가 목걸이에 꿰어 둔 동전을 풀어 탁자에 놓는다. 앞면이다. 뒤집는다. 역시 앞면이다."), ni("할머니 거야. 이걸로는 한 번도 안 속였어. 진짜야.", "sad"), ni("가져가. 너한텐 정직하게 진 거니까.", "smile")], do: [{ item: "luckcoin" }, { flag: "nils_3" }, { xp: 100 }] },
  },
};

// ---- 저택

export const oda: Scene = {
  start: [{ if: { flag: "cloak_in" }, to: "friend" }, { if: { flag: "oda_ok" }, to: "ok" }, { to: "open" }],
  beats: {
    open: {
      lines: [od("저택은 닫혔어."), n("무너진 벽 틈은 세 사람이 나란히 걸어 들어가도 될 만큼 넓다. 그런데도 그녀는 진지하다.")],
      opts: [
        { text: "이드리스가 보냈어. 장부를 가져오래.", if: { flag: "payroll_hint" }, check: { skill: "기만", dc: 12, ok: "sent", no: "no", react: { callista: [["장부라는 말이 열쇠였네.", "wink"], ["누님 이름을 너무 친하게 불렀어.", "sad"]] } } },
        { text: "안에 뭐가 있는데요?", once: true, to: "what" },
        { text: "무기를 든다.", do: [{ turn: true }] },
        { text: "돌아갈게요." },
        { text: "교대하러 왔어. 안에서 눈 좀 붙일게.", tag: "붉은 망토", if: { guise: "cloak" }, once: true, to: "shift", up: true },
      ],
    },
    sent: { lines: [od("장부? 저 천막 옆 궤짝. 글씨가 많아서 우린 안 봐."), st("난 읽었는데.", "blink"), od("그래서 네가 요새 잠을 못 자지.", "smile")], do: [{ flag: "oda_ok" }, { xp: 50 }] },
    no: { lines: [od("누님은 심부름을 토르브한테만 시켜. 꺼져.", "fight")], to: "open" },
    what: { lines: [od("지하. 내려가지 말래서 안 내려가 봤어."), st("내려간 놈이 둘 있었지. 하나는 안 올라왔고, 하나는 올라와서 말을 안 해.", "sad")], do: [{ flag: "manor_deep" }], to: "open" },
    ok: { lines: [od("장부 챙겨서 가. 불 옆에 오래 서 있지 말고.")] },
    friend: { lines: [od("한솥밥이면 들어가도 돼. 지하만 빼고."), st("지하만 빼고.", "calm")] },
    shift: { lines: [od("교대? 듣던 중 반가운 소리네. …얼굴은 모르겠는데, 하품하는 걸 보니 우리 식구 맞아."), st("지하만 빼고.", "calm", { here: "sten" })], do: [{ flag: "oda_ok" }, { xp: 50 }] },
  },
};

export const sten: Scene = {
  start: [{ to: "open" }],
  beats: { open: { lines: [st("난 글을 읽을 줄 알거든. 여기선 그게 별로 도움이 안 돼.", "sad"), n("그의 눈이 천막 옆의 궤짝으로 간다. 그러고는 다른 데를 보는 척한다.")], do: [{ flag: "payroll_hint" }] } },
};
