// 첫 지역의 길에서 만나는 이들: 초소의 그릭, 덫에 걸린 늑대, 방앗간 식구, 여관, 젠타림 검문, 파수탑의 용병 (docs/act1/first-region.md).

import { n, voice } from "./say";
import type { Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan");
const gr = voice("grik"), t = voice("tomben"), e = voice("eilda"), d = voice("doran"), b = voice("brum"), f = voice("fibs"), r = voice("rask"), se = voice("sela"), go = voice("gort"), dr = voice("dorrin"), m = voice("morgan"), pi = voice("pike"), w = voice("wren");

// ---- 고블린 초소

export const grik: Scene = {
  start: [{ if: { flag: "pact_post" }, to: "paid" }, { if: { flag: "grik_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("목책 문 앞에 고블린 하나가 까치발로 버티고 서 있다. 목에는 상단의 저울추를 훈장처럼 걸었다."),
        gr("멈춰라! 여기 크래그모 길이다! 걸으면 길세 낸다! 서 있어도 낸다!", "shout"),
        gr("반짝이는 거 열 닢. 사람은 열 닢, 드워프는 다섯 닢. 드워프는 반만 하다.", "smile"),
        v("야! 내가 왜 반이야!", "shout", { with: "vistra" }),
      ],
      do: [{ flag: "grik_met" }],
      to: "ask",
    },
    again: { lines: [gr("또 왔다! 길세 올랐다! …안 올랐다. 그냥 해 봤다.", "wink")], to: "ask" },
    paid: { lines: [gr("낸 놈이다! 지나가라! 불은 만지지 마라, 고기도 만지지 마라, 망루는 쳐다도 보지 마라!", "smile")] },
    ask: {
      lines: [n("목책 안쪽에서 활시위 고르는 소리가 난다. 하나가 아니다.")],
      opts: [
        { text: "금화 열 닢을 건넨다.", if: { gold: 10 }, do: [{ gold: -10 }, { flag: "pact_post" }], to: "toll" },
        { text: "'이빨은 하나, 배는 여럿.'", if: { flag: "post_word" }, do: [{ flag: "pact_post" }], to: "word" },
        { text: "고기를 꺼내 흔든다.", if: { meat: 2 }, do: [{ meat: -2 }, { flag: "pact_post" }], to: "meat" },
        { text: "네 대장이 불러서 가는 길이다. 늦으면 네 탓이라고 할 거야.", check: { skill: "기만", dc: 13, ok: "boss", no: "doubt", react: { cora: [["방금 거 나 외울래.", "surprise"], ["너무 길었어. 거짓말은 짧아야지.", "blink"]], surina: [["…통했군요.", "surprise"], ["뒤로 두 걸음. 천천히.", "fight"]], callista: [["대사 전달이 좋았어.", "smile"], ["관객이 까다롭네.", "blink"]], naivara: [["믿었군.", "surprise"], ["망루의 활이 이쪽을 본다.", "calm"]] } } },
        { text: "길세는 내가 받겠다. 비켜.", check: { skill: "위협", dc: 14, adv: { flag: "beat_cart" }, ok: "cower", no: "shout", react: { surina: [["간결하고 좋았습니다.", "smile"], ["전투 준비!", "shout"]], vistra: [["우와, 나도 비킬 뻔했어.", "surprise"], ["좋아, 판돈이 올랐네!", "fight"]], naivara: [["겁을 먹었다. 냄새로 안다.", "calm"], ["망루부터 맡겠다.", "fight"]] } } },
        { text: "기습한다. (무기를 든다)", do: [{ turn: true }] },
        { text: "물러난다." },
      ],
    },
    toll: { lines: [n("고블린은 금화를 하나씩 깨물어 본다. 열 번 다."), gr("진짜다! 지나가라! 뒤에 누구 더 있나? 걔도 데려와라!", "laugh")] },
    word: { lines: [gr("…누가 말해 줬나. 그거 그릭이 지었다. 그릭이!", "surprise"), n("그가 저울추를 만지작거리며 문을 가리킨다."), gr("지나가라. 암호 내일 바꾼다. 내일 이빨 둘로 한다.")], do: [{ xp: 50 }] },
    meat: { lines: [n("목책 안에서 코 킁킁거리는 소리가 여럿 난다. 그릭은 고기를 받자마자 옷 속에 숨긴다."), gr("이건 길세 아니다. 이건… 그릭 거다. 지나가라. 빨리. 쟤들 오기 전에.", "shy")] },
    boss: { lines: [gr("대장이? …그릭 탓?", "surprise"), n("고블린이 제 발에 걸려 넘어졌다가 벌떡 일어나 문 쪽을 가리킨다."), gr("그릭이 바로 비켰다고 말해라! 꼭!", "shout")], do: [{ flag: "pact_post" }, { xp: 75 }] },
    doubt: { lines: [gr("대장 이름 뭐냐.", "blink"), n("침묵이 한 박자 길었다."), gr("모른다! 모른다! 길세 열 닢, 거짓말 값 열 닢!", "shout")], to: "twice" },
    twice: {
      lines: [n("값이 두 배가 되었다. 망루의 활이 당신 쪽으로 돌아간다.")],
      opts: [
        { text: "금화 스무 닢을 건넨다.", if: { gold: 20 }, do: [{ gold: -20 }, { flag: "pact_post" }], to: "toll" },
        { text: "기습한다. (무기를 든다)", do: [{ turn: true }] },
        { text: "물러난다." },
      ],
    },
    cower: { lines: [n("고블린의 눈이 당신의 무기에서 얼굴로, 다시 무기로 오간다."), gr("…길세, 오늘은 쉰다. 그릭 배 아프다. 아무도 못 봤다.", "sad"), n("목에 걸었던 저울추와 주머니 하나가 당신 발치에 놓인다.")], do: [{ flag: "pact_post" }, { gold: 12 }, { xp: 75 }] },
    shout: { lines: [gr("으아아! 얘가 그릭 겁준다! 쏴라! 쏴라!", "shout")], do: [{ turn: true }] },
  },
};

// ---- 늑대 골

export const greyjaw: Scene = {
  title: "덫에 걸린 늑대",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("커다란 회색 늑대다. 턱의 털이 희게 셌다. 앞발에 쇠덫이 물려 있고, 둘레의 흙은 밤새 긁혀 뒤집혔다."),
        n("무리의 다른 늑대들은 다가오지 않는다. 그렇다고 눈을 떼는 놈도 하나 없다."),
        a("크래그모의 덫이다. 이 골짜기는 저들의 땅이었다.", "sad", { with: "naivara" }),
      ],
      to: "ask",
    },
    ask: {
      lines: [n("낮은 울림이 땅으로 전해진다. 으르렁거림이 아니라, 아픈 숨이다.")],
      opts: [
        { text: "'회색턱.' 통나무에 적혀 있던 이름을 부른다.", if: { flag: "greyjaw_name" }, to: "named" },
        { text: "몸을 낮추고 손등을 내민다.", check: { skill: "조련", dc: 13, adv: { with: "naivara" }, ok: "calm", no: "snap", react: { naivara: [["…잘했다.", "smile"], ["눈을 보지 마라. 도전으로 안다.", "calm"]], vistra: [["엄마야. 됐다. 됐어.", "surprise"], ["손! 손 빼!", "shout"]], surina: [["군마보다 얌전하군요.", "smile"], ["물러서십시오!", "shout"]] } } },
        { text: "덫을 힘으로 벌린다.", check: { skill: "운동", dc: 13, adv: { with: "surina" }, ok: "force", no: "slip", react: { surina: [["제가 이쪽을 잡았습니다. 지금!", "fight"], ["다시 물리기 전에 손을 빼십시오.", "hurt"]], vistra: [["힘 좋다!", "laugh"], ["아야야, 보기만 해도 아파.", "hurt"]], cora: [["나였으면 용수철을 눌렀는데. 뭐, 됐네.", "blink"], ["용수철! 옆에 용수철!", "shout"]] } } },
        { text: "덫의 용수철을 찾아 누른다.", check: { skill: "손재주", dc: 12, adv: { with: "cora" }, ok: "force", no: "slip", react: { cora: [["내가 말한 거기! 딸깍!", "laugh"], ["반대쪽이야, 반대쪽!", "surprise"]], naivara: [["빠르군.", "surprise"], ["쇠 냄새가 짙어졌다. 피다.", "sad"]] } } },
        { text: "고기로 달래며 덫을 푼다.", if: { meat: 1 }, do: [{ meat: -1 }], to: "force" },
        { text: "숨통을 끊는다. (무기를 든다)", do: [{ turn: true }] },
        { text: "조용히 물러난다." },
      ],
    },
    named: { lines: [n("귀가 먼저 돌아온다. 으르렁거림이 끊긴다. 한 달 동안 누군가 불러 주었고, 그 뒤로는 아무도 부르지 않던 이름이다."), n("늑대는 덫이 물린 발을 당신 쪽으로 민다. 전에도 이렇게 해 본 적이 있다는 듯이.")], do: [{ xp: 50 }], to: "force" },
    calm: { lines: [n("뜨거운 콧김이 손등에 닿는다. 한 번, 두 번. 그러고는 늑대가 고개를 돌려 덫을 핥는다. 허락이다.")], to: "force" },
    snap: { lines: [n("이빨이 손끝에서 딱 소리를 내며 부딪친다. 늑대가 덫을 끌며 물러난다. 다시 하려면 다른 방법을 써야겠다.")], to: "ask" },
    slip: { lines: [n("쇠가 손에서 미끄러져 도로 물린다. 늑대가 짧게 운다. 언덕 위의 늑대들이 일제히 일어섰다가, 천천히 앉는다.")], to: "ask" },
    force: {
      lines: [n("쇠가 벌어진다. 늑대는 바로 달아나지 않는다. 피 묻은 앞발을 땅에 디뎌 보고, 다시 디뎌 본다.")],
      do: [{ xp: 75 }, { flag: "wolf_friend" }],
      opts: [
        { text: "덫을 들어 냄새를 맡게 한다. 그리고 초소 쪽을 가리킨다.", if: { not: "beat_post" }, to: "hunt" },
        { text: "가. 이제 네 골짜기야.", to: "free" },
        { text: "덫에 걸려 있던 가죽 끈을 챙긴다. 오래된 송곳니가 꿰여 있다.", to: "fang" },
      ],
    },
    hunt: { lines: [n("늑대의 코가 쇠에 오래 머문다. 고블린의 손이 닿았던 자리다."), n("고개를 젖혀 한 번 길게 운다. 골짜기 곳곳에서 대답이 온다. 회색 등들이 북동쪽으로 흘러간다."), n("잠시 뒤 숲 너머에서 비명과 호각 소리가 들리고, 그친다.")], do: [{ flag: "wolves_sent" }, { rout: "post", n: 4 }, { flag: "greyjaw_free" }, { xp: 50 }, { leave: true }] },
    free: { lines: [n("늑대는 당신을 지나쳐 절뚝이며 언덕을 오른다. 꼭대기에서 한 번 돌아본다. 기억하는 얼굴이다.")], do: [{ flag: "greyjaw_free" }, { leave: true }] },
    fang: { lines: [n("늑대는 당신의 손을 가만히 지켜보다가, 끈에 코를 한 번 대고는 언덕을 오른다. 가져가도 좋다는 뜻일 것이다.")], do: [{ item: "fang" }, { flag: "greyjaw_free" }, { leave: true }] },
  },
};

// ---- 물방앗간

export const tomben: Scene = {
  start: [{ if: { flag: ["sluice_open", "beat_raid"] }, to: "saved" }, { if: { flag: "sluice_open", not: "mill_ally" }, to: "ruin" }, { if: { flag: "sluice_open" }, to: "still" }, { if: { flag: "tomben_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("밀가루를 뒤집어쓴 남자가 당신을 보자마자 헛간 문 앞을 가로막고 선다. 자기가 가로막고 선 줄도 모르는 얼굴이다."),
        t("바, 밀가루는 없소! 다 냈소! 이번 주 몫은 진작… 아. 고블린이 아니군.", "surprise"),
        t("톰벤이오. 방앗간을 하오. 손님이면 우물물은 공짜고, 빵은… 빵도 뭐, 하나쯤은."),
      ],
      do: [{ flag: "tomben_met" }],
      to: "ask",
    },
    again: { lines: [t("아직 계셨소? 아니, 가라는 말은 아니고.", "shy", { not: "mill_robbed" }), t("…더 드릴 돈은 없소.", "sad", { flag: "mill_robbed" })], to: "ask" },
    ask: {
      lines: [n("물레방아가 쿵, 쿵, 돈다. 그는 그 소리가 끊길까 봐 자꾸 뒤를 돌아본다.")],
      opts: [
        { text: "고블린에게 뭘 바치고 있는 거죠?", once: true, to: "tax" },
        { text: "헛간에 뭐가 있어요?", check: { skill: "통찰", dc: 11, ok: "hide", no: "cows", react: { vistra: [["다친 사람이지? 얼른 보여 줘. 나 사제야.", "sad"], ["소 소리는 안 나는데…", "blink"]], surina: [["붕대 냄새가 납니다.", "surprise"], ["억지로 열 일은 아닙니다.", "calm"]], cora: [["저 아저씨, 카드는 절대 치지 마.", "blink"], ["소 한 마리 값은 하는 거짓말이네.", "smile"]] } } },
        { text: "밭의 허수아비가 상단 호위병의 외투를 입고 있던데요.", if: { flag: "saw_coat" }, once: true, to: "hide" },
        { text: "고블린 초소는 제가 치웠어요.", if: { flag: "beat_post" }, once: true, to: "thanks" },
        { text: "상류의 수문을 열어도 될까요?", if: { not: "sluice_open" }, once: true, to: "sluice" },
        { text: "가 볼게요.", to: "bye" },
      ],
    },
    tax: { lines: [t("일주일에 여섯 자루. 여섯 자루를 내면 불은 안 지르오.", "sad"), t("영주님 세금보다는 싸오. …그게 우스워서 처음엔 좀 웃었소.", "sad")], to: "ask" },
    cows: { lines: [t("소요. 소. 두 마리. 세 마리든가.", "surprise"), n("헛간에서는 소 냄새가 나지 않는다.")], to: "ask" },
    hide: {
      lines: [n("그의 어깨가 푹 꺼진다. 거짓말을 내려놓고 나니 얼굴이 오히려 편해 보인다."), t("…길가에 쓰러져 있었소. 숨은 붙어 있고. 아내가 끌고 가자 했소. 나는 무섭다고 했고, 아내는 무거우니까 다리를 들라고 했소."), t("검은 옷 입은 놈들이 살아남은 사람을 찾는다더이다. 제발, 못 본 걸로 해 주시오.", "sad")],
      do: [{ flag: "doran_out" }, { xp: 50 }],
      opts: [
        { text: "그 사람도 저도 같은 상단이었어요. 해치지 않아요.", to: "meetDoran" },
        { text: "약과 먹을 것을 조금 두고 갈게요.", if: { food: 2 }, do: [{ food: -2 }, { flag: "mill_kind" }], to: "meetDoran" },
        { text: "입을 다무는 값은 얼마죠?", to: "extort" },
      ],
    },
    meetDoran: { lines: [t("…도란! 나와도 되네. 자네 쪽 사람이야.", "smile"), n("헛간 문이 안에서 열린다.")] },
    extort: { lines: [n("그는 한참 동안 당신을 본다. 화내지도 않는다. 이미 여러 번 겪은 일이라는 얼굴이다."), t("…여기 있소. 겨울 날 돈이오.", "sad"), s("부끄러운 줄 아십시오.", "fight", { with: "surina" }), v("그 돈, 무거울 거야. 나중에.", "sad", { with: "vistra" })], do: [{ gold: 15 }, { flag: "mill_robbed" }] },
    thanks: { lines: [t("…정말이오? 전부?", "surprise"), n("그는 헛간 벽에 기대더니 그대로 미끄러져 앉는다. 웃는지 우는지, 밀가루 때문에 알 수가 없다."), t("받으시오. 이제 여섯 자루씩 안 내도 되니까. 빵이라도 들고 가시오.", "laugh")], do: [{ food: 4 }, { flag: "mill_ally" }, { xp: 50 }], to: "ask" },
    sluice: {
      lines: [
        t("수문을? 안 되오! 그건 안 되오!", "shout"),
        t("거길 열면 호수가 빠지고, 물레방아가 서오. 물레방아가 서면 곡식을 못 빻고, 그럼 그놈들이 직접 받으러 오겠지. 여기로.", "sad"),
      ],
      opts: [
        { text: "고블린이 오면 제가 막을게요. 약속해요.", check: { skill: "설득", dc: 12, adv: { flag: "mill_kind" }, ok: "promise", no: "fear", react: { surina: [["그 약속, 저도 보증합니다.", "fight"], ["말로 될 일이 아닙니다. 보여 주면 됩니다.", "calm"]], vistra: [["여신님도 들으셨어. 이제 못 물러.", "smile"], ["무서운 걸 어떡해.", "sad"]], naivara: [["초소가 사라지면 받으러 올 자도 없다.", "calm"], ["저 사람 말이 맞다. 그들은 온다.", "calm"]] } } },
        { text: "곡식값을 미리 치를게요. 금화 열다섯 닢.", if: { gold: 15 }, do: [{ gold: -15 }, { flag: "mill_ally" }, { flag: "mill_paid" }], to: "paid" },
        { text: "알겠어요. 안 열게요.", to: "ask" },
      ],
    },
    promise: { lines: [n("그는 밀가루 묻은 손을 내밀다가, 바지에 닦고 다시 내민다."), t("…좋소. 아내한테는 내가 말하리다. 에일다가 창고에 쇠뇌를 두 개 숨겨 뒀소. 우리도 가만히 있지는 않겠소.", "fight")], do: [{ flag: "mill_ally" }, { xp: 50 }], to: "ask" },
    fear: { lines: [t("약속은 지난번 보안관도 했소. 무덤이 저기 언덕에 있지.", "sad")], to: "ask" },
    paid: { lines: [t("이, 이 돈이면 판달린에서 밀을 사다 바칠 수도 있겠소. …열어 보시오. 할 수 있다면. 바퀴가 다 녹슬었을 테지만.", "surprise")], to: "ask" },
    still: { lines: [n("물레방아가 멎은 마당은 이상할 만큼 조용하다."), t("고블린들이 오기는 왔소. 돈을 보여 주니 셈을 못 해서 그냥 갔소. 하하. 하.", "laugh", { flag: "mill_paid" }), t("고블린들이 오기는 왔소. 에일다가 창문으로 쇠뇌를 내미니 그냥 갔소. 하하. 하.", "laugh", { not: "mill_paid" }), t("당신이 뭘 찾든, 꼭 찾으시오.", "smile")], opts: [{ text: "밭의 허수아비가 상단 호위병의 외투를 입고 있던데요.", if: { flag: "saw_coat", not: "doran_out" }, to: "hide" }, { text: "몸조심하세요." }] },
    ruin: { lines: [n("물레방아가 멎었다. 톰벤은 멎은 바퀴를 올려다보고 있다."), t("당신이 열었소?", "sad"), t("…그놈들이 왔소. 밭 저쪽에 있소. 곡식이 없다니까 집을 달라더이다. 도와주시오. 부탁이오.", "hurt")], opts: [{ text: "밭의 허수아비가 상단 호위병의 외투를 입고 있던데요.", if: { flag: "saw_coat", not: "doran_out" }, to: "hide" }, { text: "몸조심하세요." }] },
    saved: { lines: [t("다 갔소? 정말로 다?", "surprise"), t("물레방아야 고치면 되오. 사람은… 사람은 못 고치지. 고맙소.", "smile"), n("에일다가 창문에서 빵을 던진다. 당신에게 주는 것인지, 톰벤을 맞히려던 것인지는 모르겠다.", { not: ["eilda_gone", "eilda_dead"] })], opts: [{ text: "밭의 허수아비가 상단 호위병의 외투를 입고 있던데요.", if: { flag: "saw_coat", not: "doran_out" }, to: "hide" }, { text: "몸조심하세요." }] },
    bye: { lines: [t("길 조심하시오. 특히 북쪽은.")] },
  },
};

export const eilda: Scene = {
  start: [{ if: { flag: "mill_robbed" }, to: "cold" }, { if: { flag: "eilda_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [e("무기는 우물가에 두고 들어와요. …안 두겠다면 적어도 빨랫줄은 건드리지 말고.", "blink"), n("그녀는 자루를 꿰매면서 당신의 발, 허리, 손을 차례로 본다. 바늘은 한 번도 멈추지 않는다.")], do: [{ flag: "eilda_met" }], to: "ask" },
    again: { lines: [e("또 왔네요. 배고파요?")], to: "ask" },
    cold: { lines: [e("남은 게 없어요. 당신이 더 잘 알잖아요.", "fight")] },
    ask: {
      lines: [e("용건이 있으면 말하고, 없으면 저 자루 좀 들어 줘요.")],
      opts: [
        { text: "자루를 들어 준다.", once: true, to: "carry" },
        { text: "빵을 살 수 있을까요? (금화 네 닢)", if: { gold: 4 }, do: [{ gold: -4 }, { food: 2, what: "bread" }], to: "bread" },
        { text: "이 근처에서 이상한 걸 본 적 있어요?", once: true, to: "odd" },
        { text: "가 볼게요.", to: "bye" },
      ],
    },
    carry: { lines: [n("자루는 보기보다 무겁다. 안에서 쇠 부딪히는 소리가 난다. 곡식은 그런 소리를 내지 않는다."), e("쇠뇌예요. 두 개. 남편한테는 말하지 마요. 그 사람은 겁이 많아서 용감해지거든요.", "wink")], do: [{ xp: 25 }], to: "ask" },
    bread: { lines: [e("어제 구운 거예요. 그래도 고블린이 만진 건 아니니까.", "smile")], to: "ask" },
    odd: { lines: [e("호수 가운데 섬이요. 비 오는 밤이면 거기서 투구 쓴 사람이 물가를 걸어요. 할머니 때부터 그랬대요."), e("나쁜 건 아니에요. 그냥 누굴 기다리는 거지. 북동쪽 선돌에 가면 뭘 기다리는지 들린다던데, 나는 듣고 싶지 않아서.", "sad")], do: [{ flag: "isle_hint" }], to: "ask" },
    bye: { lines: [e("저녁때 지나면 문 안 열어요. 누가 두드려도.")] },
  },
};

export const doran: Scene = {
  start: [{ if: { flag: "doran_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("헛간에서 젊은 남자가 벽을 짚고 나온다. 배에 감은 붕대가 누렇게 말랐다. 상단 호위병의 허리띠를 아직 매고 있다."),
        d("…진짜 우리 쪽 사람이네. 나 말고도 있었어. 있었어요.", "sad"),
        s("도란.", "surprise", { with: "surina" }),
        d("대장님? 대장님! 저, 저 안 잤어요. 그날은 진짜 안 잤어요.", "sad", { with: "surina" }),
        s("압니다. 앉으십시오. 명령입니다.", "smile", { with: "surina" }),
        n("수리나가 뒤돌아서서 갑옷 끈을 오래 고쳐 맨다.", { with: "surina" }),
      ],
      do: [{ flag: "doran_met" }, { xp: 25 }],
      to: "ask",
    },
    again: { lines: [d("아직 여기 있어요. 걷는 연습 중이에요. 헛간 끝에서 끝까지.", "smile")], to: "ask" },
    ask: {
      lines: [d("뭐든 물어보세요. 생각나는 건 다 말할게요.")],
      opts: [
        { text: "상처를 봐 줄게요.", if: { not: "doran_mended" }, check: { skill: "의학", dc: 11, ok: "mend", no: "sore", react: { vistra: [["깔끔하다! 이제 내가 기도만 얹을게.", "smile"], ["비켜 봐, 비켜 봐. 여신님 손이 필요해.", "blink"]], surina: [["고맙습니다. 제 사람입니다.", "smile"], ["괜찮습니다. 저 녀석은 엄살이 심합니다.", "blink"]] } } },
        { text: "회복 물약을 건넨다.", if: { potion: true, not: "doran_mended" }, do: [{ potion: -1 }], to: "mend" },
        { text: "습격한 자들에 대해 기억나는 게 있어요?", once: true, to: "raid" },
        { text: "그날 길을 바꾼 건 누구였죠?", once: true, to: "guide" },
        { text: "호루라기를 돌려준다. '졸지 말 것.'", if: { flag: "doran_whistle" }, once: true, to: "whistle" },
        { text: "쉬어요. 나중에 데리러 올게요.", to: "bye" },
      ],
    },
    mend: { lines: [d("와. 숨 쉬는 데 안 아파요. 이런 느낌이었구나, 숨이.", "smile")], do: [{ heal: true }, { flag: "doran_mended" }, { xp: 50 }], to: "ask" },
    sore: { lines: [d("아, 아, 아. 괜찮아요. 안 괜찮은데 괜찮아요.", "hurt")], to: "ask" },
    whistle: { lines: [n("그가 두 손으로 받아 든다. 새긴 글씨를 엄지로 한 번 쓸어 본다."), d("…이거 불면 다들 깨거든요. 한 번도 안 불어 봤어요. 그날도요.", "sad"), n("그가 입에 대고, 아주 작게 분다. 아무도 깨지 않는 소리다."), d("됐어요. 이제 됐어요.", "smile")], do: [{ xp: 75 }], to: "ask" },
    raid: { lines: [d("고블린들이 돈 얘기를 했어요. 네버윈터 새 금화라고. 아직 아무도 안 깨문 금화라고.", "calm"), d("그런 건 조폐소에서 나온 지 한 달도 안 된 거예요. 산적이 가질 돈이 아니에요. 누가 줬다는 거죠.")], do: [{ flag: "hired_blades" }, { xp: 25 }], to: "ask" },
    guide: { lines: [d("나이바라 씨요. 새벽에 다리가 무너졌다고, 옛길로 가자고 했어요."), d("근데 그날 휘파람을 안 불었어요. 매일 엉망으로 불었거든요. 이상하다고 생각했는데… 졸려서 말 안 했어요. 제 탓이에요.", "sad")], do: [{ flag: "guide_hint" }], to: "ask" },
    bye: { lines: [d("네. 저, 여기서 안 졸고 있을게요.", "smile")] },
  },
};

// ---- 세 갈래 여관

export const brum: Scene = {
  start: [{ if: { flag: "brum_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("하프오크가 처마 밑에서 잔을 닦고 있다. 잔이 그의 손 안에서 골무처럼 보인다."), b("브룸이다. 규칙은 하나. 싸울 거면 울타리 밖에서."), b("안에서 싸우면 내가 끼어든다. 그럼 짧게 끝나지.", "smile")], do: [{ flag: "brum_met" }], to: "ask" },
    again: { lines: [b("왔군. 앉든가, 서든가.")], to: "ask" },
    ask: {
      lines: [b("뭘 줄까.")],
      opts: [
        { text: "먹을 것 좀 싸 주세요. (금화 여덟 닢, 먹을 것 넷)", if: { gold: 8 }, do: [{ gold: -8 }, { food: 4 }], to: "pack" },
        { text: "요즘 소문은요?", once: true, to: "news" },
        { text: "검문소 사람들도 여기 오나요?", once: true, to: "snakes" },
        { text: "팔씨름 한 판 하죠.", check: { skill: "운동", dc: 16, ok: "win", no: "lose", react: { surina: [["…저도 다음에 한 판 청하겠습니다.", "surprise"], ["버틴 시간은 훌륭했습니다.", "smile"]], vistra: [["이겼다! 내가 너한테 걸었어!", "laugh"], ["나 네 몫까지 잃었어.", "sad"]], cora: [["방금 팔 부러지는 소리 아니었지?", "surprise"], ["구경값은 했다.", "wink"]], callista: [["이건 노래감이야.", "laugh"], ["장송곡으로 할까?", "wink"]] } } },
        { text: "잔이나 마저 닦으세요.", to: "bye" },
      ],
    },
    pack: { lines: [n("그는 말없이 빵과 치즈와 말린 고기를 싼다. 보자기 매듭이 놀랄 만큼 곱다.")], to: "ask" },
    news: { lines: [b("상단 하나가 통째로 사라졌다. 그건 네가 더 잘 알겠지."), b("그 다음 날 밤, 북쪽 절벽 밑으로 마차 하나가 지나갔다. 바퀴에 천을 감았더군. 천을 감아도 땅은 울린다. 나는 바닥에서 자거든."), b("북쪽에서 와서, 동쪽으로. 돌아오지는 않았다.")], do: [{ flag: "moved_on" }, { xp: 25 }], to: "ask" },
    snakes: { lines: [b("돈을 내면 손님이다. 검은 뱀이든 흰 토끼든.", "blink"), b("저기 취한 놈, 더린. 넷째 잔은 내가 외상으로 안 준다. 네가 산다면 모를까.", { here: "dorrin" })], do: [{ flag: "dorrin_hint" }], to: "ask" },
    win: { lines: [n("탁자가 삐걱거리고, 잔 두 개가 떨어지고, 마침내 그의 손등이 나무에 닿는다. 처마 밑이 조용해진다."), b("…열두 해 만이다.", "surprise"), n("그가 벽에 걸려 있던 주머니를 던져 준다. 열두 해 동안 쌓인 판돈이다.")], do: [{ gold: 25 }, { xp: 75 }], to: "ask" },
    lose: { lines: [n("시작했다고 생각했을 때는 이미 끝나 있다."), b("어깨로 하지 마라. 등으로 해.", "smile")], to: "ask" },
    bye: { lines: [n("그는 정말로 잔을 마저 닦는다.")] },
  },
};

export const fibs: Scene = {
  start: [{ if: { flag: "fibs_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("제 몸의 두 배는 되는 보따리를 멘 노움이 안경을 밀어 올린다."), f("핍스 잡화점에 잘 오셨어요! 가게는 여기, 제 등이에요. 이동식이죠. 임대료가 없어요!", "laugh"), f("없는 것 빼고 다 있고, 있는 것 중에 반은 용도를 몰라요. 그건 반값!", "wink")], do: [{ flag: "fibs_met" }], to: "ask" },
    again: { lines: [f("단골이시네! 두 번 오면 단골이에요.", "laugh")], to: "ask" },
    ask: {
      lines: [f("뭘 보여 드릴까요?", "smile")],
      opts: [
        { text: "회복 물약 하나. (금화 열다섯 닢)", if: { gold: 15 }, do: [{ gold: -15 }, { potion: 1 }], to: "sold" },
        { text: "먹을 것 둘. (금화 다섯 닢)", if: { gold: 5 }, do: [{ gold: -5 }, { food: 2 }], to: "sold" },
        { text: "튼튼한 밧줄 한 타래. (금화 여섯 닢)", if: { gold: 6, not: "rope" }, do: [{ gold: -6 }, { flag: "rope" }], to: "ropes" },
        { text: "젠타림 암호 같은 건 안 팔죠?", once: true, to: "word" },
        { text: "좀 깎아 줘요.", check: { skill: "설득", dc: 13, ok: "gift", no: "firm", react: { cora: [["나보다 낫다. 진심이야.", "surprise"], ["그럴 땐 그냥 돌아서는 척을 해야지.", "blink"]], vistra: [["운이 좋네! 네 운인지 내 운인지.", "smile"], ["동전으로 정하자고 해 봐.", "wink"]], callista: [["흥정에도 박자가 있지.", "smile"], ["너무 서둘렀어.", "blink"]] } } },
        { text: "다음에 올게요.", to: "bye" },
      ],
    },
    sold: { lines: [f("탁월한 선택! 환불은 안 돼요. 등이라서요.", "laugh")], to: "ask" },
    ropes: { lines: [f("절벽 하나는 거뜬해요. 두 개는 장담 못 하고요.", "wink"), n("밧줄을 얻었다. 높은 절벽 끝에 맬 데가 있다면 쓸 만하겠다.")], to: "ask" },
    word: { lines: [f("쉿! 그런 걸 여기서!", "surprise"), f("…안 팔아요. 저도 살아야죠. 근데 저 드워프 아저씨는 취하면 공짜로 부르던데요. 노래로.", "blink", { here: "dorrin" })], do: [{ flag: "dorrin_hint" }], to: "ask" },
    gift: { lines: [f("으으, 그 눈빛은 반칙인데. 알았어요, 이건 덤!", "shy"), n("화염병은 아니었다. 사탕도 아니었다. 회복 물약이다.")], do: [{ potion: 1 }, { xp: 25 }], to: "ask" },
    firm: { lines: [f("깎으면 저 저녁 굶어요. 그럼 가게가 가벼워지죠. 등이 심심해해요.", "sad")], to: "ask" },
    bye: { lines: [f("살아서 또 오세요! 죽은 손님은 외상을 안 갚더라고요.", "laugh")] },
  },
};

export const dorrin: Scene = {
  start: [{ if: { flag: "zhent_word" }, to: "asleep" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [n("검은 외투의 드워프가 빈 잔 셋을 앞에 두고 노래의 첫 소절만 되풀이하고 있다."), dr("검은 뱀은… 검은 뱀은… 다음이 뭐더라. 너 아냐?", "blink")],
      opts: [
        { text: "넷째 잔을 산다. (금화 두 닢)", if: { gold: 2 }, do: [{ gold: -2 }], to: "fourth" },
        { text: "노래를 이어 불러 준다.", check: { skill: "공연", dc: 11, adv: { with: "callista" }, ok: "fourth", no: "off", react: { callista: [["화음 넣어 줄 걸 그랬네.", "laugh"], ["내 귀가 아파.", "hurt"]], vistra: [["나도 불러도 돼?", "laugh"], ["방금 개 짖은 거 아니었지?", "surprise"]] } } },
        { text: "교대하러 온 신참인데, 암호를 잊었어요.", check: { skill: "기만", dc: 12, ok: "fourth", no: "off", react: { cora: [["와, 너 젠타림 해도 되겠다.", "wink"], ["취해도 그건 안 속네.", "blink"]], surina: [["…저는 못 들은 것으로 하겠습니다.", "blink"], ["목소리가 떨렸습니다.", "blink"]] } } },
        { text: "가만히 둔다." },
      ],
    },
    fourth: { lines: [dr("검은 뱀은 잠들지 않는다! 그거야! 잠들지 않는다아.", "laugh"), dr("라스크 대장이 그 말만 하면 길을 터 줘. 근데 나는 잠든다. 뱀 아니고 드워프라서.", "smile"), dr("대장은 상단 놈들을 찾아. 산 놈은 열 닢, 하플링은 마흔 닢. 장부에 다 적어 놨어. 짐이 어디로 갔는지도…", "blink"), n("이마가 탁자에 부딪친다. 코 고는 소리가 노래의 다음 소절을 이어받는다.")], do: [{ flag: "zhent_word" }, { flag: "ledger_hint" }, { xp: 50 }] },
    off: { lines: [dr("아니야. 그거 아니야. 저리 가. 노래 망쳤어.", "sad")] },
    asleep: { lines: [n("드워프는 잔을 끌어안고 자고 있다. 검은 뱀은 잠들지 않을지 몰라도, 이 드워프는 잘 잔다.")] },
  },
};

// ---- 젠타림 검문

export const rask: Scene = {
  start: [{ if: { flag: "rask_deal" }, to: "deal" }, { if: { flag: "zhent_pass" }, to: "pass" }, { if: { flag: "rask_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("검은 망토의 남자가 장부에서 눈을 떼지 않고 손만 든다. 양쪽의 보초가 창을 엇갈려 세운다."),
        r("이름. 어디서. 어디로. 짧게."),
        n("뺨의 칼자국이 말할 때마다 조금씩 움직인다. 그는 이미 당신 신발에 묻은 붉은 흙을 보았다."),
        c("(당신 등 뒤로 숨는다) 나 여기 없다. 없는 거야.", "surprise", { with: "cora" }),
      ],
      do: [{ flag: "rask_met" }],
      to: "ask",
    },
    again: { lines: [r("다시. 이름, 어디서, 어디로.")], to: "ask" },
    ask: {
      lines: [r("상단의 생존자를 찾고 있다. 다치게 할 생각은 없어. 물어볼 게 있을 뿐이다.")],
      opts: [
        { text: "'검은 뱀은 잠들지 않는다.'", if: { flag: "zhent_word" }, once: true, to: "word" },
        { text: "네버윈터에서 온 순례자예요. 상단은 본 적도 없어요.", check: { skill: "기만", dc: 14, ok: "through", no: "caught", react: { cora: [["…숨 쉬어도 돼?", "surprise"], ["망했다. 망했어.", "surprise"]], vistra: [["순례자 맞아! 나 봐, 사제잖아!", "laugh"], ["저 사람 신발만 보는데?", "blink"]], surina: [["능숙하시군요. 걱정될 만큼.", "blink"], ["흙이 말을 하고 있습니다.", "calm"]], callista: [["좋은 연기였어.", "smile"], ["의상이 안 맞았네. 신발 말이야.", "blink"]] } } },
        { text: "통행료라고 생각하고 받아 두시죠. (금화 서른 닢)", if: { gold: 30 }, do: [{ gold: -30 }, { flag: "zhent_pass" }], to: "bribe" },
        { text: "맞아요. 그 상단에 있었어요.", to: "truth" },
        { text: "당신들이 찾는 하플링이 여기 있어요.", if: { with: "cora" }, to: "sell" },
        { text: "비켜. 아니면 비키게 해 주지. (무기를 든다)", do: [{ turn: true }] },
        { text: "돌아가지요." },
        { text: "교대입니다. 길목은 조용합니까?", tag: "젠타림 겉옷", if: { guise: "zhent" }, once: true, to: "relief", up: true },
        { text: "창 둘이 어깨를 붙이고 섰군요. 저러면 한 사람 몫밖에 못 해요.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "spacing", up: true },
      ],
    },
    word: { lines: [n("펜이 멈춘다. 그가 처음으로 고개를 든다."), r("…더린이군. 또."), r("그 말을 아는 자는 통과시키는 게 규칙이다. 규칙은 규칙이지. 지나가라.")], do: [{ flag: "zhent_pass" }, { xp: 75 }] },
    through: { lines: [n("침묵이 길다. 장부에 무언가 적히고, 창이 벌어진다."), r("여신께 안부나 전해라. 지나가도 좋다.")], do: [{ flag: "zhent_pass" }, { xp: 75 }] },
    caught: { lines: [r("붉은 흙은 트라이보어 길에서만 묻는다."), r("거짓말은 한 번은 세지 않는다. 두 번째는 센다.", "fight")], to: "truth" },
    bribe: { lines: [n("동전 소리가 끝나기 전에 창이 벌어진다."), r("영수증은 없다.")] },
    truth: {
      lines: [
        r("드디어 말이 통하는군."),
        r("그 상자는 우리 것이 아니다. 하지만 값은 안다. 누가 가져갔는지, 살아 있는지, 그 두 가지를 알려 주면 이 길은 네 길이다."),
      ],
      opts: [
        { text: "크래그모의 굴로 갔어요. 살아 있고요.", if: { flag: ["cave", "surina_truth"], not: "rowan_met" }, to: "bargain" },
        { text: "그 사람은 이제 제 발로 걸어 다녀요. 팔 물건이 아니에요.", if: { with: "rowan" }, once: true, to: "walking" },
        { text: "상자를 왜 원하죠?", once: true, to: "why" },
        { text: "당신들에게 넘길 사람은 없어요.", to: "refuse" },
      ],
    },
    why: { lines: [r("왕관을 쓸지도 모르는 머리다. 네버윈터의 누군가는 그걸 씌우려 하고, 누군가는 베려 한다."), r("우리는 둘 다에게 판다. 비싸게 부르는 쪽에.", "smile")], do: [{ flag: "surina_truth" }, { flag: "rask_why" }], to: "truth" },
    bargain: { lines: [n("그는 받아 적는다. 글씨가 놀랄 만큼 반듯하다."), r("좋다. 거래는 거래지. 지나가도 좋고, 여비도 주마."), s("…무엇을 판 건지 알고 계십니까.", "sad", { with: "surina" }), k("나중에 후렴으로 돌아올 대목이네.", "sad", { with: "callista" })], do: [{ flag: "zhent_pass" }, { flag: "rask_deal" }, { gold: 20 }] },
    walking: {
      lines: [
        n("펜이 허공에서 멈춘다. 처음으로 그의 눈이 당신의 신발이 아니라 옆 사람의 얼굴로 올라간다."),
        ro("안녕. 나 얼마래?", "blink"),
        r("…삼백에서 시작한다.", "surprise"),
        n("그가 당신의 일행을 센다. 보초를 센다. 셈은 오래 걸리지 않는다."),
        r("다섯을 잃고 삼백을 버는 장사는 하지 않는다. 지나가라. 나는 오늘 아무도 못 봤다."),
        n("장부의 한 줄에 가로로 금이 그어진다. '상자. 값 없음.'"),
      ],
      do: [{ flag: "zhent_pass" }, { xp: 75 }],
    },
    refuse: { lines: [r("그럼 이 길에 네 이름은 없다. 돌아가라."), n("보초들이 창을 다시 엇갈린다. 덤비지는 않는다. 아직은.")] },
    sell: {
      lines: [n("등 뒤의 온기가 굳는다."), c("…농담이지? 야. 농담이라고 해.", "sad"), r("마흔 닢이다. 산 채로.", "smile")],
      opts: [
        { text: "농담이에요. 이 사람은 내 일행이에요.", to: "joke" },
        { text: "코라를 앞으로 민다.", to: "sold" },
      ],
    },
    joke: { lines: [r("재미없는 농담이군.", "blink"), c("진짜 재미없었어. 하나도.", "fight"), n("보초들의 눈이 이제 코라를 보고 있다.")], to: "ask" },
    sold: {
      lines: [
        n("그녀는 소리를 지르지 않는다. 묶이는 동안에도 당신만 보고 있다."),
        c("그 사람도 이랬겠다. 상자 속에서.", "sad"),
        v("너… 지금 무슨 짓을 한 거야.", "sad", { with: "vistra" }),
        s("이 일은 잊지 않겠습니다.", "fight", { with: "surina" }),
      ],
      do: [{ send: "cora" }, { clear: "cora_camp" }, { flag: "cora_gone" }, { flag: "cora_sold" }, { flag: "zhent_pass" }, { flag: "rask_deal" }, { gold: 40 }],
    },
    pass: { lines: [r("지나가라. 줄 서 있는 사람 많다."), n("뒤에는 아무도 없다.")] },
    deal: { lines: [r("새 소식이 있으면 가져와라. 값은 그때 정하지.")] },
    relief: { lines: [r("교대는 그믐이다. 사흘 이르군."), n("펜 끝이 당신의 옷깃에 수놓인 뱀을 한 번 짚고 내려간다."), r("…더린이 또 날짜를 틀렸겠지. 지나가라. 이름은 나중에 적겠다.")], do: [{ flag: "zhent_pass" }, { xp: 75 }] },
    spacing: { lines: [n("그가 처음으로 장부에서 눈을 떼고 제 부하들을 본다. 그러고는 손가락 하나를 까딱인다. 창 하나가 세 걸음 옆으로 간다."), r("조언은 통행료로 셈한다. 이번 한 번이다.")], do: [{ flag: "zhent_pass" }, { xp: 60 }] },
  },
};

export const sela: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [se("장부 근처에서 어슬렁거리지 마. 대장이 싫어해.", "blink")],
      opts: [
        { text: "하루 종일 서 있으면 지루하겠어요.", once: true, to: "bored" },
        { text: "저쪽 덤불에서 뭔가 움직였어요.", if: { flag: "ledger_hint" }, check: { skill: "기만", dc: 12, ok: "gone", no: "stare", react: { cora: [["고전이지. 고전은 통하니까 고전이야.", "wink"], ["다람쥐라고 했어야지.", "blink"]], naivara: [["…정말 움직인 줄 알았다.", "surprise"], ["나라도 안 속는다.", "blink"]] } } },
        { text: "알겠어요." },
      ],
    },
    bored: { lines: [se("지난주엔 거위를 세 마리 잡아 뒀어. 통행증이 없어서.", "smile"), se("농담이야. 두 마리였어.")], to: "open" },
    gone: { lines: [n("그녀가 창을 고쳐 잡고 덤불 쪽을 노려본다. 장부가 놓인 탁자에서 등을 돌린 채로.")], do: [{ flag: "sela_away" }, { xp: 25 }] },
    stare: { lines: [se("그래? 나는 너만 보이는데.", "blink")] },
  },
};
export const gort: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [go("…"), n("하프오크 보초는 당신보다 한 뼘 위의 허공을 보고 있다. 규정인 모양이다.")],
      opts: [
        { text: "우리에는 누가 있었어요?", once: true, to: "cage" },
        { text: "…", to: "dots" },
        { text: "수고해요." },
      ],
    },
    cage: { lines: [go("거위."), go("착했다.", "sad")], to: "open" },
    dots: { lines: [go("…"), n("무언가가 통했다. 무엇인지는 모르겠다.")] },
  },
};

// ---- 무너진 파수탑

export const morgan: Scene = {
  start: [{ if: { flag: "morgan_met", with: "rowan", here: "wren", not: "morgan_song" }, to: "song" }, { if: { flag: "morgan_friend" }, to: "friend" }, { if: { flag: "morgan_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("모닥불 앞의 하프엘프가 일어나지 않고 칼만 무릎에 올린다. 안대를 했고, 남은 한쪽 눈에는 별로 화가 없다."),
        m("여기까지 올라온 걸 보면 길을 잃은 건 아니고. 털러 왔으면 늦었어. 우리가 먼저 털려서 왔거든.", "smile"),
        pi("대장, 저 녀석 주머니 봐요.", { here: "pike" }),
        m("파이크, 앉아.", "blink"),
        m("모르간이다. 한 달 전까지는 용병이었고, 지금은… 그래, 산적이지. 아직 서툴러."),
      ],
      do: [{ flag: "morgan_met" }],
      to: "ask",
    },
    again: { lines: [m("또 왔네. 불은 공짜야. 고기는 아니고.")], to: "ask" },
    song: {
      lines: [
        n("렌이 고기를 뒤집다 말고 고개를 든다. 로완이 아까부터 콧노래를 부르고 있었다."),
        w("…대장. 저 목소리예요. 그날 밤 마차에서 나던 거.", "surprise"),
        ro("들렸어? 작게 불렀는데. 아무도 안 듣는 줄 알고 틀린 데도 그냥 넘어갔는데.", "shy"),
        m("이 녀석은 귀가 좋아. 나는 안 들렸다고 했고."),
        n("모르간이 안대를 고쳐 맨다. 고칠 데는 없었다."),
        m("다음에 또 그런 게 지나가면, 그때는 내려가 볼게. 약속은 아니고. …약속이라고 해 두지, 뭐.", "sad"),
      ],
      do: [{ flag: "morgan_song" }, { flag: "morgan_friend" }, { xp: 100 }],
    },
    friend: { lines: [m("친구 왔다. 파이크, 칼 치워. 렌, 너도.", "smile"), m("북쪽은 조용해. 굴뚝 바위에서 연기만 나고.")] },
    ask: {
      lines: [n("절벽 아래로 온 지역이 내려다보인다. 호수, 숲, 고블린들의 연기까지.")],
      opts: [
        { text: "여기서 북쪽 길이 보이겠네요. 습격이 있던 다음 날 밤에 본 게 있어요?", if: { not: "rowan_met" }, check: { skill: "설득", dc: 12, ok: "night", no: "price", react: { surina: [["같은 밥을 먹던 사람은 알아봅니다.", "smile"], ["용병에게는 삯을 먼저 말해야 합니다.", "blink"]], vistra: [["봐, 나쁜 사람 아니라니까.", "smile"], ["주머니를 보고 있네. 네 주머니.", "blink"]], cora: [["말 잘한다. 나 메모했어.", "wink"], ["공짜는 없대. 맞는 말이야.", "blink"]], callista: [["역시 직접 본 사람 얘기가 제일이지.", "calm"], ["앙코르엔 돈이 든대.", "blink"]] } } },
        { text: "금화 열 닢. 본 걸 다 말해 줘요.", if: { gold: 10, not: ["moved_on", "rowan_met"] }, do: [{ gold: -10 }], to: "night" },
        { text: "왜 용병을 그만뒀어요?", once: true, to: "past" },
        { text: "먹을 걸 나눠 줄게요.", if: { food: 3, not: "morgan_fed" }, do: [{ food: -3 }, { flag: "morgan_fed" }], to: "fed" },
        { text: "가진 걸 다 내놔. (무기를 든다)", do: [{ turn: true }] },
        { text: "불만 좀 쬐고 갈게요.", to: "bye" },
        { text: "망보는 자리가 틀렸어요. 밑에서 보면 연기가 먼저 보여요.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "lookout", up: true },
        { text: "고기가 공짜가 아니면, 뭘 잡아 오면 돼요?", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "hunt", up: true },
      ],
    },
    price: { lines: [m("봤지. 근데 본 값이 있어. 열 닢.", "wink")], to: "ask" },
    night: {
      lines: [
        m("횃불 없는 마차 하나. 고블린 여섯이 끌고, 말 탄 놈 하나가 앞에 섰어. 절벽 밑으로 해서 동쪽으로."),
        w("마차에서 누가 노래하고 있었어요. 아주 작게. 자장가 같은 거.", "sad", { not: "wren_gone" }),
        m("렌은 귀가 좋아. 나는 안 들렸고. …안 들렸다고 하고 싶더라.", "sad"),
      ],
      do: [{ flag: "moved_on" }, { flag: "surina_truth" }, { xp: 50 }],
      to: "ask",
    },
    past: { lines: [m("네버윈터에서 일을 받았어. 상단 하나를 '막아 달라'고. 삯이 너무 좋길래 물었지. 막는 거냐, 없애는 거냐."), m("대답을 안 하더라고. 그래서 안 한다고 했더니, 다음 날 우리 숙소에 불이 났어. 눈은 그때."), m("그 일은 결국 고블린들이 맡았나 봐. 걔들은 안 묻거든.", "sad")], do: [{ flag: "hired_blades" }, { flag: "noble_hint" }, { xp: 50 }], to: "ask" },
    fed: { lines: [n("렌이 먼저 받는다. 셋으로 나누더니, 제일 큰 것을 파이크에게 준다."), m("…젠장. 이러면 못 털잖아.", "shy"), m("탑 뒤에 밧줄이 있어. 우리가 올라올 때 쓴 거야. 절벽 끝 그루터기에 걸면 아래 숲까지 내려가. 너 써.")], do: [{ flag: "rope" }, { flag: "morgan_friend" }, { xp: 50 }], to: "ask" },
    bye: { lines: [m("쬐는 건 공짜라니까.", "smile")] },
    lookout: { lines: [m("렌, 들었냐. 내가 뭐랬어."), w("대장이 고른 자리잖아요.", "blink", { here: "wren" }), m("그러니까 내가 뭐랬냐고. 서툴다고 했지.", "laugh")], do: [{ xp: 40 }], to: "ask" },
    hunt: { lines: [m("…보통은 깎아 달라고 하는데.", "blink"), m("이 언덕에 남은 건 늑대하고 우리뿐이야. 둘 다 맛없어.", "laugh")], do: [{ xp: 40 }], to: "ask" },
  },
};
export const pike: Scene = {
  start: [{ if: { flag: "morgan_friend" }, to: "kind" }, { to: "open" }],
  beats: { open: { lines: [pi("뭘 봐. …아니, 진짜로 뭘 보는 거야. 내 얼굴에 뭐 묻었어?", "blink")] }, kind: { lines: [pi("고기 고마웠어. 난 원래 안 울어. 연기 때문이야.", "sad")] } },
};
export const wren: Scene = {
  start: [{ if: { flag: "morgan_friend" }, to: "kind" }, { to: "open" }],
  beats: { open: { lines: [w("절벽 끝에는 가지 마세요. 저번에 파이크 형이 모자를 잃어버렸어요.")] }, kind: { lines: [w("대장이 웃는 거 오랜만에 봤어요. 저 굴뚝 바위 쪽은 조심하세요. 밤에 말소리가 올라와요.", "smile")] } },
};
