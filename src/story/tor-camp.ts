// 와이번 토르 황야의 두 패 (docs/act1/tor.md): 오크의 진과 현상금 사냥패.
//
// 카르가는 크게 말하고 크게 웃는다. 졌다는 말만 못 한다. 누가할멈은 이야기를 외우듯 말하고, 타르쉬는 다 아는 것을 귀찮은 듯이 말한다. 보는 아이다.
// 헤다는 물건값을 흥정하듯 사람을 센다. 롤프는 덫 이야기만 한다. 민카는 센 것을 또 센다. 야로는 빚 때문에 왔고, 일제는 거의 말하지 않는다.

import { CALL } from "./mine-callers";
import { n, voice } from "./say";
import { WALL } from "./tor";
import type { Effect, Opt, Scene } from "./types";

const ka = voice("karga"), nu = voice("nuga"), ta = voice("tarsh"), bo_ = voice("bo"), he = voice("heda"), rl = voice("rolf"), mi = voice("minka"), ja = voice("jaro"), il = voice("ilse"), fe = voice("felik");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), we = voice("westra"), vo = voice("vola");

/** 불가의 손님이 되었다. 파수들도 먼저 덤비지 않는다. */
const GUEST: Effect[] = [{ flag: "tor_guest" }, { flag: "pact_patrol" }, { flag: "pact_beacon" }];
/** 무리가 황야를 떠난다. */
const LEAVE: Effect[] = [{ flag: "horde_gone" }, { flag: "tor_peace" }];
/** 무리가 성으로 간다. */
const MARCH: Effect[] = [{ flag: "karga_ally" }, { flag: "orcs_march" }, ...WALL, { leave: true }];
const VOLA_OK = { flag: "vola_met", not: ["vola_dead", "vola_gone", "vola_leads"] };

/** 무리를 어떻게 할지. 도전에서 이겼거나, 카르가가 마음을 돌렸을 때 고른다. */
const ORDER: Opt[] = [
  { text: "황야를 떠나라. 양치기들이 돌아오게.", to: "orderleave" },
  { text: "성으로 간다. 이번에는 우리와 함께.", to: "orderwar" },
  { text: "전쟁길을 지켜라. 지나가는 사람을 털지 말고 지켜.", to: "orderguard" },
  { text: "볼라에게 불가를 넘겨라.", if: VOLA_OK, to: "ordervola" },
];

export const karga: Scene = {
  start: [
    { if: { at: "mine" }, to: "mine" },
    { if: { at: "castle", flag: "siege_helped" }, to: "wallwon" }, { if: { at: "castle", flag: "karga_wall" }, to: "wallagain" }, { if: { at: "castle" }, to: "wall" },
    { if: { flag: "duel_foul", not: "horde_word" }, to: "foul" }, { if: { flag: "duel_won", not: "horde_word" }, to: "won" }, { if: { flag: "duel_lost", not: "horde_word" }, to: "lost" },
    { if: { flag: "horde_word" }, to: "after" },
    { if: { flag: "duel_called" }, to: "ready" },
    { if: { flag: "felik_witness", not: "lead_told" }, to: "witness" },
    { if: { flag: "karga_sore", not: "karga_met" }, to: "sore" },
    { if: { flag: "karga_met" }, to: "again" }, { to: "meet" },
  ],
  beats: {
    ...CALL.karga,
    meet: {
      lines: [
        n("불가에서 가장 큰 오크가 고기를 뜯다 말고 당신을 본다. 왼쪽 어금니가 부러졌고, 부러진 자리에 금을 씌웠다. 아주 새 금이다."),
        ka("하! 걸어서 들어왔어! 봤나, 다들? 기지도, 숨지도 않고 걸어서!", "laugh"),
        ka("나는 카르가다. 여기는 내 불가고, 불가에 온 놈은 셋 중 하나지. 손님이거나, 도전이거나, 고기거나."),
        vo("…나는 그냥 지나가는 길.", "calm", { with: "vola" }),
        ka("볼라. …삽은 어디 두고 왔냐.", "surprise", { with: "vola" }),
      ],
      do: [{ flag: "karga_met" }],
      opts: [
        { text: "손님으로 왔소.", to: "guest" },
        { text: "도전하러 왔다.", to: "challenge" },
        { text: "고기는 그쪽이 될 텐데. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
    sore: { lines: [n("솥이 엎어져 있고, 땅에 핏자국이 있다. 카르가는 부러진 창을 지팡이 삼아 짚고 서 있다."), ka("뭉이 왔다 갔다. 누가 사슬을 풀었더군. 너냐?", "fight")], do: [{ flag: "karga_met" }], opts: [{ text: "그래, 내가 풀었다.", to: "challenge" }, { text: "사슬이 삭았던 모양이오.", check: { skill: "기만", dc: 14, ok: "guest", no: "smell", react: { cora: [["손에 녹 묻은 거, 닦았지? 응. 잘했어.", "wink"], ["녹. 손에 녹!", "surprise"]] } } }] },
    smell: { lines: [ka("손에서 녹 냄새가 나는데! 하! 거짓말도 도전으로 쳐 주지. 돌에서 보자.", "laugh")], to: "challenge" },
    guest: {
      lines: [
        n("뼈가 붙은 고기 한 덩이가 날아온다. 못 받으면 뭔가 끝장날 것 같은 기세다. 당신은 받아 낸다."),
        ka("좋아! 먹어라. 먹는 동안은 아무도 너를 안 죽인다. 우리 할머니의 할머니 때부터 그랬다."),
        c("먹는 동안만이래. 천천히 먹어. 아주 천천히.", "wink", { with: "cora" }),
      ],
      do: GUEST,
      to: "ask",
    },
    again: { lines: [ka("또 왔군! 고기는 아직 있다!", "smile", { flag: "tor_guest" }), ka("왔군. 손님이냐, 도전이냐.", "calm", { not: "tor_guest" })], to: "ask" },
    ask: {
      lines: [ka("말해라. 나는 귀가 크다!")],
      opts: [
        { text: "불가에 끼워 주시오. 손님으로.", if: { not: "tor_guest" }, to: "guest" },
        { text: "성에서 무슨 일이 있었소?", if: { not: "wall_way" }, check: { skill: "통찰", dc: 14, adv: { flag: "karga_pride" }, ok: "truth", no: "boast", react: { vistra: [["저 사람, 웃는데 하나도 안 웃겨.", "sad"], ["와, 이긴 얘기네! …이긴 거 맞지?", "blink"]], westra: [["지휘관의 거짓말은 대개 남은 이들을 위한 거지.", "calm"], ["승전보치고는 잔이 많이 비었군.", "calm"]] } } },
        { text: "누가 당신들에게 황야를 비우라고 했소?", once: true, to: "hired" },
        { text: "나머지 반이 어디 있는지 알고 있소.", if: { flag: "lead_known", not: "lead_told" }, to: "lead" },
        { text: "이 황야에 묻힌 왕 이야기를 아시오?", if: { flag: "howe_truth", not: "karga_king" }, to: "king" },
        { text: "볼라가 벼랑에서 구덩이를 파고 있소.", if: { flag: "vola_met", not: ["vola_dead", "vola_leads", "karga_vola"] }, to: "ofVola" },
        { text: "무리를 걸고 도전한다.", to: "challenge" },
        { text: "사냥패가 남쪽에 있소. 귀를 세고 다니던데.", if: { flag: "heda_met", not: ["hunters_gone", "hunters_told"] }, to: "hunters" },
        { text: "잘 먹었소." },
        { text: "크게 휘두르고 나면 왼쪽 어깨가 열리오.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "shoulder", up: true },
        { text: "(고기를 뼈째 씹는다)", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "marrow", up: true },
      ],
    },
    boast: { lines: [ka("하! 벽을 넘었지! 고블린들이 우리 북소리에 오줌을 쌌고! 털북숭이 왕은 침대 밑에 숨었다!", "laugh"), n("둘러앉은 오크들이 함께 웃는다. 한 박자 늦게. 불가에는 빈자리가 열하나 있고, 아무도 거기에 앉지 않는다.")], do: [{ flag: "karga_pride" }], to: "ask" },
    truth: {
      lines: [
        n("당신은 빈자리를 센다. 열하나다. 당신의 눈길을 따라가던 그가 웃음을 멈춘다."),
        ka("…목소리 낮춰라.", "sad"),
        ka("벽은 서쪽이 무너져 있다. 거기까지는 이긴 싸움이었지. 안에 곰이 있었다. 부리가 달린 놈. 앞에 선 놈부터 하나씩."),
        ka("내가 물러나라고 했어야 했다. 했어야 했는데, 그 말이 안 나왔다. 목에 걸려서. 볼라가 대신 소리쳤지.", "sad"),
        ka("하! 고기 더 먹을 놈!", "laugh"),
      ],
      do: [...WALL, { flag: "karga_truth" }],
      to: "ask",
    },
    hired: {
      lines: [
        ka("손이 깨끗한 젊은 놈이었다. 사과를 깎더군. 끊지도 않고 한 줄로! 껍질은 저기 있다. 재수가 좋을 것 같아서 걸어 놨지."),
        n("그의 자리 위에 말라비틀어진 사과 껍질이 한 줄로 걸려 있다."),
        ka("반은 받았고, 반은 성에 있다더군. 그 털북숭이 왕이 갖고 있다고. 그러니 내가 받으러 간 거다!"),
        k("그 왕은 돈 얘기를 들은 적이 없을걸. 둘 다 속인 거야, 자기.", "sad", { with: "callista" }),
        vo("…사과.", "sad", { with: "vola" }),
      ],
      do: [{ flag: "horde_hired" }, { flag: "apple_man" }, { xp: 50 }],
      to: "ask",
    },
    lead: {
      lines: [n("당신은 이야기한다. 와이번이 덮친 마차, 봉랍이 찍힌 함, 윗줄의 금화와 그 밑의 납.")],
      opts: [
        { text: "함에서 꺼낸 납덩이를 불가에 던진다.", if: { flag: "lead_held" }, to: "leadproof" },
        { text: "말로만 하는 게 아니오. 가서 보시오. 골짜기에 있소.", check: { skill: "설득", dc: 13, adv: { flag: "tor_guest" }, ok: "leadproof", no: "leadno", react: { surina: [["사실은 짧게 말할수록 무겁습니다.", "calm"], ["안 믿기는 게 아니라, 믿고 싶지 않은 겁니다.", "sad"]] } } },
        { text: "…아니오. 못 들은 걸로 하시오.", to: "ask" },
      ],
    },
    leadno: { lines: [ka("납이라고? 하! 네가 금화를 챙기고 납을 넣었겠지!", "shout"), n("그의 손이 어금니의 금을 만진다. 그 돈으로 씌운 금이다. 손톱으로 긁어 본다. 금이다. 그것만은 진짜다.")], to: "ask" },
    witness: { lines: [fe("저, 저는 펠릭이고요. 서기고요. 새 금화 이천 닢이라고 적었는데 백 닢이었어요. 나머지는 납이에요. 제가 적었어요. 제 글씨예요."), n("불가가 조용해진다. 장부가 손에서 손으로 넘어간다. 글을 읽는 오크는 할멈뿐이다. 할멈이 고개를 끄덕인다.")], to: "leadproof" },
    leadproof: {
      lines: [
        n("카르가는 오래 아무 말도 하지 않는다. 불꽃이 튀는 소리만 난다."),
        ka("열하나다."),
        ka("백 닢이면, 한 놈에 아홉 닢. 한 닢이 남는군.", "sad"),
        n("그가 일어선다. 벽에 걸린 사과 껍질을 떼어 불에 던진다. 탄내가 달다."),
        ka("너는 손님이 아니다. 손님은 고기를 먹고 가지. 너는 들고 왔다. 말해 봐라. 나는 이제 어디로 가야 하냐."),
      ],
      do: [{ flag: "lead_told" }, { flag: "lead_shown" }, ...GUEST, { xp: 200 }],
      opts: [...ORDER, { text: "그건 당신이 정할 일이오.", to: "own" }],
    },
    own: { lines: [ka("내가 정하면 또 성이다. 나는 그런 놈이야. 그걸 이제 알겠군.", "sad"), n("그는 도끼를 들었다 놓는다. 며칠 안에 북이 울릴 것이다. 누가 말리지 않으면.")], to: "ask" },
    king: {
      lines: [
        ka("알지! 부족을 하나로 묶은 왕! 우리 할머니가 자장가로 불렀다!", "laugh"),
        n("당신은 관을 열어 보았다고 말한다. 안에는 돌멩이뿐이었다고. 싸움을 멈추려고 없는 왕을 지어내 묻은 거라고."),
        ka("…없었다고."),
        ka("그럼 백 년 동안 다들 누구한테 진 거냐?", "surprise"),
        nu("아무한테도 안 졌지. 그래서 다들 살았단다.", "calm", { here: "nuga" }),
        n("그는 그 말을 고기보다 오래 씹는다."),
      ],
      do: [{ flag: "karga_king" }, { xp: 75 }],
      opts: [
        { text: "당신도 그럴 수 있소. 성에 진 게 아니라, 속은 거요.", check: { skill: "설득", dc: 14, adv: { flag: ["karga_truth"] }, ok: "turned", no: "stub", react: { gureum: [["놓아 주는 것도 이기는 일입니다.", "smile"], ["한 번 더 들으면 달라질 겁니다.", "calm"]], westra: [["물러나라는 명령은 누구나 가장 늦게 배우지.", "sad"], ["아직 듣고 있다. 내버려 두지.", "calm"]] } } },
        { text: "생각해 보시오.", to: "ask" },
      ],
    },
    stub: { lines: [ka("돌멩이한테 배우라고? 하! 나는 카르가다! 돌멩이는 도끼를 못 들지!", "laugh"), n("웃음 끝이 조금 갈라졌다.")], to: "ask" },
    turned: { lines: [ka("속은 거다."), ka("진 게 아니라. 속은 거. …그건, 말할 수 있겠군.", "smile"), n("그가 불가의 빈자리들을 본다. 처음으로 똑바로."), ka("좋다. 네 말을 듣지. 한 번.")], do: [...GUEST, { xp: 150 }], opts: ORDER },
    ofVola: { lines: [n("고기를 뜯던 손이 멈춘다."), ka("몇 개나 팠더냐."), ka("열하나. …셋을 채웠다고. 혼자서.", "sad"), ka("그 고집쟁이가 불가에서 나한테 졌다고 했다. 다들 듣는 데서. 내가 틀린 말 하는 놈은 때려도, 맞는 말 하는 놈은 못 때린다."), ka("이 말은 전하지 마라. 전하면 도전으로 치겠다.", "blink")], do: [{ flag: "karga_vola" }, { xp: 50 }], to: "ask" },
    hunters: { lines: [ka("귀를? 우리 귀를?", "shout"), ka("하! 드디어 재미있는 놈들이 왔군! 가자! 저녁 전에 끝낸다!", "laugh"), n("한나절 뒤, 남쪽에서 고함이 났다가 그친다. 오크 둘이 돌아오지 않았고, 사냥패는 아무도 돌아오지 않았다."), vo("귀 얘기 안 해도 갔을 거야. 심심했거든.", "sad", { with: "vola" })], do: [{ flag: "hunters_told" }, { flag: "hunters_gone" }, { rout: "guards", n: 2 }, { off: "heda" }, { off: "rolf" }, { off: "minka" }, { off: "jaro" }, { off: "ilse" }, ...GUEST, { xp: 100 }], to: "ask" },

    // ---- 도전
    challenge: {
      lines: [
        n("웃음소리가 멎는다. 그리고 두 배로 커진다. 누군가 북을 가져온다."),
        ka("하! 하! 들었지, 다들? 도전이다! 드디어 도전이야!", "laugh"),
        ka("하나 대 하나. 돌 밖으로 나가면 진다. 쓰러지면 진다. 네 친구가 손을 대면, 다 같이 죽는다. 아, 그건 진짜다."),
        ka("이기면 하루 동안 네가 이 불가의 주인이다. 무엇이든 하나를 시켜라. 지면, 내 이야기 속에서 너는 아주 멋지게 진 놈이 된다!"),
        vo("왼쪽 무릎. 비 오기 전에 아파해.", "calm", { with: "vola" }),
      ],
      do: [{ flag: "duel_called" }, { flag: "duel_rule" }, ...GUEST, { walk: [115.4, 119.6] }],
    },
    ready: {
      lines: [ka("돌은 서쪽 들판에 있다. 둥글게 선 돌들. 먼저 가 있으마!", "smile")],
      do: [{ walk: [115.4, 119.6] }],
      opts: [
        { text: "시작하자. (돌 안에서 단둘이 겨룬다)", do: [{ duel: true }] },
        { text: "준비하고 오겠다." },
        { text: "도전을 거둔다.", to: "calloff" },
      ],
    },
    calloff: { lines: [ka("뭐? 북까지 꺼냈는데?", "surprise"), n("그는 정말로 실망한 얼굴이다. 소풍날 비를 만난 아이 같다."), ka("됐다. 고기나 먹자. 마음 바뀌면 말해라. 나는 언제든 좋다!")], do: [{ clear: "duel_called" }, { walk: [158.8, 74.6] }] },
    foul: { lines: [ka("하나 대 하나라고 했다.", "sad"), n("그는 화를 내지 않는다. 그래서 더 무섭다."), ka("한 번은 귀가 어두워서 그랬다고 치지. 다음은 없다.")], do: [{ clear: "duel_foul" }, { clear: "duel_called" }, { clear: "duel_lost" }], to: "ask" },
    lost: { lines: [n("눈을 뜨니 하늘과, 하늘을 가린 커다란 얼굴이 있다."), ka("좋은 싸움이었다! 세 번째 것은 진짜 아팠어! 이야기할 때는 네 번째도 있었다고 해 주마!", "laugh"), n("누군가 물을 끼얹는다. 누군가 등을 두드린다. 졌는데, 아무도 당신을 비웃지 않는다."), v("다시 하지 마. 아니, 하려면 나 자고 있을 때 해.", "hurt", { with: "vistra" })], do: [{ clear: "duel_lost" }, { clear: "duel_ran" }, { clear: "duel_called" }, { heal: true }, { walk: [158.8, 74.6] }, { flag: "duel_fought" }, { xp: 50 }] },
    won: {
      lines: [
        n("카르가가 한쪽 무릎을 꿇고 있다. 둘러선 오크들의 북이 멎는다. 그가 피 섞인 침을 뱉고, 고개를 든다."),
        ka("…"),
        ka("졌다."),
        n("아주 작은 목소리인데, 모두가 들었다. 가장 놀란 얼굴은 카르가 자신이다."),
        ka("하. 하하! 졌다! 이거, 말하니까 별것 아니잖아! 졌다!", "laugh"),
        vo("거봐.", "smile", { with: "vola" }),
        ka("자, 주인. 하나다. 무엇이든 하나. 말해라."),
      ],
      do: [{ xp: 300 }],
      opts: ORDER,
    },
    orderleave: {
      lines: [ka("떠나라. 하!"), ka("동쪽 산 너머에 여름 풀밭이 있다. 할머니 이야기에는 늘 나왔지. 없으면 할머니 탓이다.", "smile"), n("천막이 하나씩 내려온다. 아이가 양 우는 소리를 흉내 내며 뛰어다닌다. 카르가는 마지막까지 불가에 서 있다가, 빈자리 열하나에 고기를 한 점씩 놓는다."), nu("돌아보지 말거라. 돌아보는 건 이야기가 할 일이야.", "calm", { here: "nuga" })],
      do: [{ flag: "horde_word" }, ...LEAVE, { leave: true }, { xp: 200 }],
    },
    orderwar: {
      lines: [ka("그 말을 기다렸다! 기다리면서, 안 나오기를 빌었고!", "laugh"), ka("서쪽 벽이다. 우리가 북을 치면 다 이쪽으로 온다. 네가 어디로 들어가든 그건 네 일이고. 곰은… 곰은 이번엔 옆으로 돌겠다."), n("오크들이 도끼를 든다. 빈자리를 보는 사람도 있고, 보지 않으려고 애쓰는 사람도 있다."), vo("구덩이 여덟이면 돼. 하나도 더 안 파.", "fight", { with: "vola" }), s("저들의 피로 사는 틈입니다. 낭비하지 맙시다.", "sad", { with: "surina" })],
      do: [{ flag: "horde_word" }, ...MARCH, { xp: 150 }],
    },
    orderguard: {
      lines: [ka("지키라고? 안 뺏고? 그럼 뭘 먹고 사나?"), n("당신은 통행세 이야기를 한다. 위험한 길을 함께 걸어 주고 받는 돈이다. 그는 손가락을 꼽아 셈을 한다. 세 번이나 다시 센다."), ka("때리지 않았는데 돈을 준다. …이상한 장사군. 해 보지!", "surprise"), ka("전쟁길 이름부터 바꿔야겠어. 뭐가 좋을까. 카르가 길!", "laugh")],
      do: [{ flag: "horde_word" }, { flag: "horde_guard" }, { flag: "tor_peace" }, ...GUEST, ...WALL, { xp: 200 }, { walk: [158.8, 74.6] }],
    },
    ordervola: {
      lines: [
        n("불가가 술렁인다. 카르가는 술렁이지 않는다. 그는 금을 씌운 어금니를 혀로 한 번 만진다."),
        ka("그 애가 앉겠다고 하면."),
        vo("…안 앉아.", "sad", { with: "vola" }),
        n("그녀가 빈자리들을 본다. 늙은이들을 본다. 아이를 본다.", { with: "vola" }),
        vo("서서 할 거야.", "calm", { with: "vola" }),
        ka("하! 그래! 나는 이제 뭘 하지? 아, 그래. 여덟을 데리러 가야지. 내가 두고 왔으니까.", "smile"),
      ],
      do: [{ flag: "horde_word" }, { lose: "vola" }, { off: "vola" }, { flag: "vola_leads" }, { flag: "tor_peace" }, ...GUEST, ...WALL, { leave: true }, { xp: 250 }],
    },
    after: { lines: [ka("통행세를 처음 받았다! 양파 세 개! 아무도 안 때렸는데!", "laugh", { flag: "horde_guard" }), ka("시킨 대로 하고 있다. 하루가 이렇게 긴 줄 몰랐군.", "calm", { not: "horde_guard" })] },

    // ---- 성벽 밑에서
    wall: {
      lines: [
        n("무너진 벽 밑에 오크들이 엎드려 있다. 화살이 가끔 돌을 때린다. 카르가의 어깨에 화살 하나가 꽂혀 있는데, 본인은 아직 모르는 것 같다."),
        ka("왔군! 우리 편이냐?", "laugh", { flag: "karga_ally" }),
        ka("누구냐! …누구든 상관없다. 위에 있는 놈들 편만 아니면!", "shout", { not: "karga_ally" }),
        ka("여섯 번 올라갔고 여섯 번 내려왔다. 일곱 번째는 내가 앞이다."),
        vo("앞에 서지 말라고 했잖아.", "fight", { with: "vola" }),
      ],
      do: [{ flag: "karga_wall" }, { flag: "karga_met" }],
      to: "wallask",
    },
    wallagain: { lines: [ka("아직이냐! 북 치는 놈 팔이 떨어지겠다!", "shout")], to: "wallask" },
    wallask: {
      lines: [n("북소리가 돌벽에 부딪혀 돌아온다. 위에서 고블린들이 뛰어다니는 소리가 난다.")],
      opts: [
        { text: "지금이다. 북을 더 크게 쳐라. 우리는 옆으로 들어간다.", to: "assault" },
        { text: "그만두시오. 살아 있는 사람을 데리고 돌아가시오.", check: { skill: "설득", dc: 15, adv: { with: "vola" }, ok: "retreat", no: "deaf", react: { vola: [["…고마워. 진짜로.", "sad"], ["귀만 크지, 안 들어.", "sad"]], gureum: [["북이 멎으니, 바람 소리가 들립니다.", "calm"], ["제 북소리가 너무 커서 아무것도 안 들리는 겁니다.", "sad"]] } } },
        { text: "잠시만 버티시오." },
      ],
    },
    deaf: { lines: [ka("돌아가? 빈손으로? 이번엔 못 해!", "fight"), n("화살이 하나 더 날아와 그의 투구를 스친다.")], to: "wallask" },
    assault: {
      lines: [ka("쳐라! 할머니도 들으시게 쳐라!", "shout"), n("북이 울린다. 땅이 울린다. 성안의 발소리가 모두 서쪽으로 몰린다. 뜰이 비고, 감시대가 비고, 문이 빈다."), n("도끼와 돌이 부딪히는 소리가 오래 이어진다. 이긴 소리인지 진 소리인지는, 그치기 전에는 모른다.")],
      do: [{ flag: "siege_helped" }, { rout: "yard", n: 3 }, { rout: "winch", n: 2 }, { rout: "barracks", n: 3 }, { xp: 200 }],
    },
    wallwon: { lines: [ka("벽 위에 앉아 봤다! 카르가가! 크래그모 성벽에!", "laugh"), n("그의 뒤에 오크들이 앉아 있다. 몇은 기대어 있고, 몇은 누워 있다. 누운 사람에게는 망토가 덮여 있다."), ka("셋이다. 이번엔 셋. …이번엔 내가 지고 갈 거다.", "sad")] },
    retreat: { lines: [n("그가 위를 보고, 뒤를 본다. 뒤에는 살아 있는 오크 일곱이 그를 보고 있다."), ka("…"), ka("물러나라.", "sad"), n("말이 나왔다. 북이 멎는다. 오크들이 하나씩 등을 돌린다. 한 사람도 달리지 않는다."), ka("나왔네. 그 말이. 석 달 늦게.", "smile")], do: [{ flag: "siege_off" }, { flag: "tor_peace" }, { gone: "siege" }, { leave: true }, { xp: 300 }] },
    shoulder: { lines: [ka("하! 타르쉬 영감하고 똑같은 소리를 하는군!", "laugh"), ka("그 어깨를 보고 들어온 놈이 여태 넷이다. 넷 다 누웠지. 다섯째는 되지 마라.", "wink")], do: [{ xp: 40 }], to: "ask" },
    marrow: { lines: [n("골수까지 빨아 먹은 뼈를 불에 던지자, 불가의 오크들이 무릎을 두드린다."), ka("봐라! 먹을 줄 아는 놈이 왔다! 저 뼈는 우리 막내도 못 깨는데!", "laugh")], do: [...GUEST, { xp: 40 }], to: "ask" },
  },
};

export const nuga: Scene = {
  start: [{ if: { flag: "horde_word" }, to: "after" }, { if: { flag: "orcs_march" }, to: "left" }, { if: { flag: "nuga_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("할멈이 불가에서 양말을 꿰매고 있다. 바늘이 뼈다. 옆에서 아이가 실을 감는다."), nu("앉거라. 서 있으면 이야기가 귀까지 못 올라간단다."), nu("나는 누가란다. 누가 왔나, 누가 갔나, 다 외우는 게 내 일이지. 이름이 그래서 누가냐고들 하는데, 거꾸로야.", "smile")], do: [{ flag: "nuga_met" }], to: "ask" },
    again: { lines: [nu("또 듣고 싶은 게냐. 이야기는 닳지 않으니 괜찮다.")], to: "ask" },
    ask: {
      lines: [nu("무얼 들려주랴.")],
      opts: [
        { text: "이 무리는 어디서 왔어요?", once: true, to: "from" },
        { text: "묻힌 왕 이야기를 해 주세요.", if: { not: "howe_truth" }, once: true, to: "king" },
        { text: "왕의 관을 열어 봤어요. 비어 있었어요.", if: { flag: "howe_truth", not: "nuga_king" }, to: "empty" },
        { text: "무리는 어떻게 해야 할까요?", once: true, to: "should" },
        { text: "볼라를 어떻게 생각하세요?", if: { flag: "vola_met" }, once: true, to: "ofVola" },
        { text: "이야기 잘 들었어요." },
      ],
    },
    from: { lines: [nu("북쪽에 풀밭이 있었지. 눈이 두 해를 안 녹았어. 소가 먼저 죽고, 그다음은 세지 않기로 했단다."), nu("그러니 누가 와서 '길만 비우면 겨울을 난다'고 하면, 다들 고개를 끄덕이는 게야. 나도 끄덕였고.", "sad")], do: [{ xp: 25 }], to: "ask" },
    king: { lines: [nu("옛날에 부족 아홉이 서로 귀를 잘랐단다. 그러다 한 왕이 나와 아홉을 하나로 묶었지. 왕이 죽자 다 함께 묻고, 싸움도 같이 묻었어."), nu("동쪽 전쟁길 너머에 무덤이 있다. 문은 무겁고, 안은…"), n("할멈이 바늘귀를 들여다본다."), nu("안은, 가 보면 알지. 나는 거기까지만 이야기하기로 되어 있단다.", "blink")], do: [{ flag: "howe_word" }, { xp: 25 }], to: "ask" },
    empty: {
      lines: [
        nu("쉿.", "blink"),
        n("할멈이 아이를 보낸다. 물을 떠 오라고. 물통은 가득 차 있다."),
        nu("내 할머니가 돌을 넣은 사람이란다. 아홉 부족에서 하나씩, 이야기 외우는 사람 아홉이 모여서."),
        nu("없는 왕한테 다 같이 진 셈 치자고. 그러면 아무도 옆 사람한테 진 게 아니게 되니까.", "smile"),
        nu("카르가한테 말해도 된다. 그 애가 들을 때가 됐어. 내가 하면 잔소리고, 네가 하면 소식이지."),
      ],
      do: [{ flag: "nuga_king" }, { flag: "karga_pride" }, { xp: 100 }],
      to: "ask",
    },
    should: { lines: [nu("가야지. 산 너머로."), nu("그런데 카르가가 졌다는 말을 못 하니, 아무도 간다는 말을 못 한단다. 졌으니까 가는 거거든."), nu("도전을 받으면 거절은 못 해. 우두머리는 그 돌에서만 바뀌지. 이건 이야기가 아니라 귀띔이고.", "wink")], do: [{ flag: "duel_rule" }, { flag: "karga_pride" }, { xp: 25 }], to: "ask" },
    ofVola: { lines: [nu("제 어미를 꼭 닮았지. 말은 안 하고 장작만 팬단다."), nu("그 애가 일을 물어 왔다는 것도 안다. 카르가가 제가 했다고 한 것도 알고. 둘 다 서로 모르게 하느라 애를 쓰더구나.", "sad"), nu("할멈이 할 일은 모르는 척이지.", "smile")], do: [{ flag: "nuga_knows" }, { xp: 50 }], to: "ask" },
    left: { lines: [nu("다들 갔다. 북을 치면서."), n("불가에는 할멈과 늙은 전사와 아이만 남았다. 솥은 너무 크고, 국은 너무 적다."), nu("이번에는 몇 자리를 비워 두어야 하나, 세고 있었단다.", "sad")], do: [{ flag: "march_word" }] },
    after: { lines: [nu("새 이야기를 외우는 중이란다. '바깥에서 온 사람이 불가에 앉아.' 거기서 늘 막히는구나. 네 이름을 무어라 할꼬.", "smile")] },
  },
};

export const tarsh: Scene = {
  start: [{ if: { flag: "tarsh_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("늙은 오크가 진의 가장자리에서 서쪽 들판의 둥근 돌들을 보고 있다. 도끼는 지팡이가 된 지 오래다."), ta("구경하러 왔으면 저기 앉게. 싸우러 왔으면 카르가는 저쪽이고."), ta("타르쉬일세. 예순넷이야. 우리 중에 예순넷은 나 하나고. 그게 무슨 뜻인지 생각해 보게.")], do: [{ flag: "tarsh_met" }], to: "ask" },
    again: { lines: [ta("아직 안 죽었나. 나도 그렇네.")], to: "ask" },
    ask: {
      lines: [ta("물어보게. 무릎이 아파서 도망도 못 가네.")],
      opts: [
        { text: "저 돌은 뭐예요?", once: true, to: "ring" },
        { text: "카르가는 어떻게 싸워요?", if: { flag: "duel_rule" }, once: true, to: "how" },
        { text: "봉화는 무슨 뜻으로 올려요?", once: true, to: "beacon" },
        { text: "떠나고 싶죠?", once: true, to: "go" },
        { text: "무릎 조심하세요." },
        { text: "무릎을 펼 때 숨을 뱉어 보세요. 천천히.", tag: "몽크", if: { cls: ["monk"] }, once: true, to: "knee", up: true },
      ],
    },
    ring: { lines: [ta("도전의 돌일세. 우두머리는 저 안에서만 바뀌지. 하나 대 하나. 나가면 지고, 쓰러지면 지고, 남이 끼어들면 그날은 모두가 무기를 드네."), ta("우리 핏줄이 아니어도 되네. 규칙을 만든 놈들이 그 생각은 못 했더군.", "smile")], do: [{ flag: "duel_rule" }, { xp: 25 }], to: "ask" },
    how: { lines: [ta("크게 휘두르고, 크게 빈다네. 휘두르고 나서 숨을 한 번 쉬어. 어릴 때부터 못 고쳤지."), ta("뒤로 물러나면 돌진하네. 옆으로 도는 놈을 제일 싫어하고."), ta("나는 아무 말도 안 했네.", "wink")], do: [{ flag: "karga_moves" }, { xp: 25 }], to: "ask" },
    beacon: { lines: [ta("북서쪽 언덕 말이지. 연기 하나면 '모여라'. 진이 통째로 비네. 둘이면 '성에서 온다'. 다들 동쪽으로 달려가지."), ta("젖은 풀을 얹어야 연기가 나네. 마른 장작만 때면 그냥 따뜻할 뿐이고."), ta("…그걸 왜 묻나?", "blink")], do: [{ flag: "beacon_word" }, { xp: 25 }], to: "ask" },
    go: { lines: [ta("떠나고 싶은 게 아니라, 앉고 싶은 걸세. 성벽을 안 보고 앉을 수 있는 데."), ta("내 아들이 열하나 가운데 있네. 볼라가 셋째로 지고 온 게 그 녀석이지. 고맙다는 말을 못 했어.", "sad")], do: [{ flag: "tarsh_son" }, { xp: 25 }], to: "ask" },
    knee: { lines: [n("늙은 오크가 못 미더운 얼굴로 따라 한다. 뚝, 소리가 나고, 그의 눈이 커진다."), ta("…서른 해 만에 조용하구먼. 자네, 여기 눌러앉을 생각은 없나?", "laugh")], do: [{ xp: 50 }], to: "ask" },
  },
};

export const bo: Scene = {
  start: [{ if: { flag: "bo_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: { lines: [n("아이가 막대기로 땅에 무언가를 그리고 있다. 동그라미에 다리가 넷이다."), bo_("이거 양이야. 본 적 있어? 진짜 양?"), bo_("나는 보! 양을 보고 싶어서 보는 아니고, 그냥 보야.", "laugh")], do: [{ flag: "bo_met" }], to: "ask" },
    again: { lines: [bo_("또 왔다! 양 봤어?", "laugh")], to: "ask" },
    ask: {
      lines: [n("아이의 그림에 양이 한 마리 늘었다. 이번 것은 뿔이 셋이다.")],
      opts: [
        { text: "남쪽 돌집에 단추라는 양이 있어.", if: { flag: "iso_met" }, once: true, to: "button" },
        { text: "사과 껍질은 왜 걸어 놨어?", once: true, to: "peel" },
        { text: "여기 사는 건 어때?", once: true, to: "live" },
        { text: "잘 그렸네." },
      ],
    },
    button: { lines: [bo_("단추!", "surprise"), bo_("이름이 있어? 양이? 그럼 못 먹잖아!", "surprise"), n("아이는 한참 생각한다. 아이의 세상이 조금 넓어지는 중이다."), bo_("…안 먹을래. 이름 있는 건 안 먹을래.", "calm")], do: [{ flag: "bo_button" }, { xp: 25 }], to: "ask" },
    peel: { lines: [bo_("깨끗한 아저씨가 깎아 놓고 갔어. 사과는 자기가 먹고."), bo_("나 달라고 했는데 '이건 네 게 아니란다' 그랬어. 웃으면서. 그 아저씨 웃을 때 눈은 안 웃어.", "sad")], do: [{ flag: "apple_man" }, { xp: 25 }], to: "ask" },
    live: { lines: [bo_("좋아! 할머니가 이야기 해 주고, 타르쉬 할아버지가 업어 줘. 삼촌은 안 돌아왔어."), bo_("다들 조용히 하는 놀이를 해. 내가 삼촌 얘기 하면.", "sad")], to: "ask" },
  },
};

// ---- 현상금 사냥패

const DEAL: Opt[] = [
  { text: "현상금은 이제 없어요. 판달린에서 봤어요. 백 닢은 도둑맞았대요.", if: { flag: "tor_notice", not: "hunters_know" }, to: "nomoney" },
  { text: "현상금은 없어졌어요. (지어낸다)", if: { not: ["tor_notice", "hunters_know"] }, check: { skill: "기만", dc: 13, ok: "nomoney", no: "noluck", react: { cora: [["지어낸 거야? 진짜 같았어. 나도 믿을 뻔.", "wink"], ["눈을 두 번 깜빡였어. 한 번이면 되는데.", "blink"]] } } },
  { text: "마차가 하나 엎어져 있어요. 골짜기에. 새 금화가 백 닢 있고요.", if: { flag: "lead_seen", not: "gold_taken" }, to: "wreckgold" },
];
export const heda: Scene = {
  start: [{ if: { flag: "hunters_know" }, to: "sour" }, { if: { flag: "heda_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("불가에 다섯 사람이 있다. 활이 셋, 도끼가 하나, 귀를 꿴 끈이 하나. 끈에는 귀가 여섯 달렸다. 뾰족하고 푸르스름한 것들이다."),
        he("어서 와, 어서 와. 손님은 귀한데 귀가 둘뿐이네.", "smile"),
        he("헤다야. 우리는 셈을 하러 왔어. 오크 귀 한 쌍에 몫 하나. 판달린에서 백 닢이래. 너희도 셈하러 왔어?"),
        vo("…", "fight", { with: "vola" }),
        n("헤다의 눈이 볼라의 귀에서 멈춘다. 세는 눈이다.", { with: "vola" }),
      ],
      do: [{ flag: "heda_met" }],
      opts: [
        { text: "그 여섯, 싸우다 벤 거예요?", to: "whose" },
        { text: "한패로 끼워 줘요. 진을 같이 치죠.", to: "raid" },
        ...DEAL,
        { text: "그 끈, 내려놔. (무기를 든다)", do: [{ turn: true }] },
        { text: "지나가는 길이에요." },
      ],
    },
    again: { lines: [he("셈이 바뀌었어? 우리 셈은 그대로야.")], to: "ask" },
    ask: { lines: [he("귀는 여섯. 아직 멀었지.")], opts: [{ text: "한패로 끼워 줘요. 진을 같이 치죠.", to: "raid" }, { text: "여기를 떠나요. 진에 오크가 스물이 넘어요.", check: { skill: "위협", dc: 15, ok: "scared", no: "noluck", react: { westra: [["물러날 줄 아는 것도 셈이다.", "calm"], ["저 여자는 겁이 없는 게 아니다. 셈이 틀린 거지.", "calm"]] } } }, ...DEAL, { text: "그 끈, 내려놔. (무기를 든다)", do: [{ turn: true }] }, { text: "그럼 이만." }] },
    whose: { lines: [he("하나는 봉화대에서 졸던 놈. 하나는 물 뜨러 온 놈. 하나는…", "calm"), mi("하나는 작았어요. 반값으로 쳐야 돼요. 세 쌍이 아니라 두 쌍 반…", { here: "minka" }), n("야로가 불에서 고개를 돌린다.", { here: "jaro" }), s("…작았다고 했습니까.", "fight", { with: "surina" })], do: [{ flag: "ears_seen" }], to: "ask" },
    noluck: { lines: [he("재밌다. 그런데 우리는 귀를 세지 말을 세지 않아.", "wink")], to: "ask" },
    raid: {
      lines: [he("좋지! 너희가 앞, 우리는 뒤에서 활. 귀는 반반.", "smile"), a("앞에 세우고 뒤에서 쏜다. 그 화살이 누구 등을 볼지 묻지 않겠다.", "calm", { with: "naivara" })],
      opts: [
        { text: "그러지. 파수부터 치자.", to: "raided" },
        { text: "생각해 볼게요.", to: "ask" },
      ],
    },
    raided: { lines: [n("해가 기울기 전에 일이 끝난다. 능선에서 넷, 진의 입구에서 둘. 사냥패는 뒤에서 활을 쏘았고, 귀는 앞에서 잘랐다."), n("진에서 북이 울린다. 이제 저쪽에서도 당신들을 안다."), he("열여덟. 아홉 쌍. 셈이 빠른 날이네.", "laugh"), ro("…나 저 끈 못 보겠어.", "sad", { with: "rowan" })], do: [{ flag: "hunters_side" }, { clear: "pact_patrol" }, { clear: "pact_beacon" }, { rout: "patrol", n: 3 }, { rout: "guards", n: 2 }, { gold: 25 }, { flag: "karga_sore" }, { xp: 100 }] },
    nomoney: {
      lines: [n("헤다의 웃음이 얼굴에 남아 있고, 눈만 먼저 식는다."), he("없다고."), mi("그, 그럼 화살값이랑 밥값이랑 빼면, 우리가 지금 열네 닢 빚진 거예요."), ja("집에 보낼 돈이…", "sad"), he("백 닢이 필요해. 어디서든.", "calm"), n("그녀의 눈이 당신의 지갑에서 멈춘다.")],
      do: [{ flag: "hunters_know" }, { xp: 75 }],
      opts: [
        { text: "골짜기에 엎어진 마차가 있어요. 새 금화 백 닢이 그대로 있고요.", if: { flag: "lead_seen", not: "gold_taken" }, to: "wreckgold" },
        { text: "스무 닢 줄게요. 집에 갈 노자로.", if: { gold: 20 }, do: [{ gold: -20 }], to: "paid" },
        { text: "여기서 찾을 생각은 마요. 우리는 귀도 안 팔고 돈도 안 줘요.", check: { skill: "위협", dc: 13, ok: "scared", no: "rob", react: { vola: [["귀 두 개 더 필요하면 와서 가져가.", "fight"], ["온다.", "fight"]] } } },
        { text: "먼저 친다. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
    wreckgold: { lines: [n("다섯 사람이 서로를 본다. 짐을 싸는 데는 열을 셀 만큼도 걸리지 않는다."), he("너희, 셈을 할 줄 아네.", "smile"), n("그들은 윗줄만 걷어 갈 것이다. 밑을 파 보기 전에 능선의 그림자가 돌아오지 않는다면.")], do: [{ flag: "hunters_gone" }, { flag: "gold_taken" }, { off: "rolf" }, { off: "minka" }, { off: "jaro" }, { off: "ilse" }, { leave: true }, { xp: 150 }] },
    paid: { lines: [he("…스무 닢이면 네 사람 노자네. 나는 걸어가지."), ja("고맙습니다. 저는, 저는 이 일 안 맞는 것 같았어요.", "sad"), n("떠나기 전에 일제가 끈을 풀어 귀 여섯을 하나씩 땅에 묻는다. 아무도 말리지 않는다.")], do: [{ flag: "hunters_gone" }, { off: "rolf" }, { off: "minka" }, { off: "jaro" }, { off: "ilse" }, { leave: true }, { xp: 150 }] },
    scared: { lines: [n("헤다가 당신의 어깨 너머를, 능선을, 하늘을 차례로 본다. 셈을 다시 하는 눈치다."), he("위험한 데 비해 남는 게 없네. 접자."), rl("덫은 걷고 가야 돼. 여우 다친다.", { here: "rolf" })], do: [{ flag: "hunters_gone" }, { off: "rolf" }, { off: "minka" }, { off: "jaro" }, { off: "ilse" }, { leave: true }, { xp: 125 }] },
    rob: { lines: [he("그럼 빌려 가지 뭐.", "smile")], do: [{ turn: true }] },
    sour: { lines: [he("백 닢. 어디서든.", "calm")], opts: [{ text: "골짜기에 엎어진 마차가 있어요. 새 금화 백 닢이 그대로 있고요.", if: { flag: "lead_seen", not: "gold_taken" }, to: "wreckgold" }, { text: "스무 닢 줄게요. 집에 갈 노자로.", if: { gold: 20 }, do: [{ gold: -20 }], to: "paid" }, { text: "(무기를 든다)", do: [{ turn: true }] }, { text: "물러난다." }] },
  },
};
const brief = (lines: Scene["beats"][string]["lines"], flag: string): Scene => ({ start: [{ to: "open" }], beats: { open: { lines, do: [{ flag }] } } });
export const rolf = brief([rl("발밑 봐. 북쪽 풀밭에 셋 놨어. 오크 발에 맞춘 거라 너희는 무릎까지 나가."), rl("여우 덫은 따로 놨어. 여우는 안 다치는 걸로.", "smile")], "rolf_word");
export const minka = brief([mi("귀가 여섯이면 세 쌍인데, 하나가 짝이 안 맞아요. 그러니까 넷이거나, 아니면 하나가 한쪽이 원래 없었거나…"), n("그녀는 끈을 처음부터 다시 센다. 스무 번째쯤인 것 같다."), mi("…틀리면 안 되잖아요. 돈인데.", "sad")], "minka_word");
export const jaro = brief([ja("저는 농부였어요. 밭을 빚으로 넘기기 전에는."), ja("오크는 괴물이라고 들었어요. 근데 물 뜨러 온 그 사람, 노래를 하고 있었어요. 자장가 같은 거.", "sad")], "jaro_word");
export const ilse = brief([n("그녀는 능선을 보고 있다. 당신을 보지 않고 손가락 하나를 든다. 조용히 하라는 뜻이다."), n("구름 그림자 하나가 다른 구름들과 반대로 움직인다."), il("오늘만 세 번째. …대장은 안 믿어.")], "talon_word");
