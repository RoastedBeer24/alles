// 봉인의 문 안쪽 (docs/act1/mine.md): 이백 년 동안 불을 지킨 브리나와, 1막의 마지막 갈림인 별의 불.
// 불을 어떻게 할지에는 정답이 없다. 고른 길은 모두 세상이 달라진 것으로 돌아온다 (src/story/tells.ts의 끝부분).

import { n, voice } from "./say";
import type { Effect, Scene } from "./types";

const b = voice("brina");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), w = voice("westra"), t = voice("tallis"), re = voice("reshana"), vo = voice("vola");

export const brina: Scene = {
  start: [{ if: { flag: "star_given" }, to: "after" }, { if: { flag: "star_slept" }, to: "slept" }, { if: { flag: "star_done" }, to: "after" }, { if: { flag: "brina_met" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("늙은 드워프가 모루에 기대어 졸고 있다. 땋은 머리가 하얗고, 끝은 불에 그을려 까맣다. 그림자가 닿자 눈을 뜬다."),
        b("…몇 년이지?", "blink"),
        b("아니, 됐다. 앉아. 먼저 앉아. 세상에. 신발에 흙이 묻었네. 바깥 흙이야.", "surprise"),
        n("노파는 이쪽의 신발을 한참 본다. 울 것 같은 얼굴로, 거기 묻은 흙을 본다."),
        v("할머니. 배고파요? 나 빵 있어요. 좀 눌렸는데.", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "brina_met" }, { xp: 300 }], to: "ask",
    },
    again: { lines: [b("왔냐. 갔다가 또 오는 거, 그거 좋은 버릇이다.", "smile")], to: "ask" },
    ask: {
      lines: [n("등 뒤에서 푸른 불이 숨을 쉰다. 들이쉴 때 어두워지고, 내쉴 때 밝아진다.")],
      opts: [
        { text: "여기서 이백 년을 혼자 있었어요?", once: true, to: "alone" },
        { text: "바깥이 어떤지 말해 준다.", once: true, to: "outside" },
        { text: "저 문은 누구에게 열리는 거예요?", once: true, to: "door" },
        { text: "저 불은 뭐예요?", once: true, to: "fire" },
        { text: "벽 너머로 두드린 게 당신이었어요?", if: { flag: "knock_known" }, once: true, to: "knock" },
        { text: "무기에 별의 불을 입혀 줄 수 있어요?", to: "dip" },
        { text: "별 조각을 내민다. 이걸로 무언가 벼려 주세요.", if: { flag: "shard_taken", not: ["shard_used", "shard_key"] }, to: "forge" },
        { text: "당신은 어떻게 하고 싶어요?", once: true, to: "want" },
        { text: "밖에 죽은 광부들이 아직 싸우고 있어요.", if: { not: "dead_rest" }, once: true, to: "crew" },
        { text: "불을 좀 더 보고 올게요." },
      ],
    },
    alone: { lines: [b("혼자는 아니었지. 불이 있었으니까. 대답은 안 해도 듣기는 잘 들어."), b("다섯이 남았어. 내가 막내였고. 문을 닫으면서 스승님이 그랬다. '누가 제대로 물어보면 열어 줘라.' 아무도 제대로 안 묻더라.", "sad"), b("불 곁에서는 늙는 게 느려. 상이 아니야. 벌도 아니고. 그냥 불이 그래.")], do: [{ xp: 50 }], to: "ask" },
    outside: {
      lines: [
        n("마을이 있다고 말해 준다. 비탈에 집들이 있고, 여관의 스튜는 늘 짜다고. 겨울에 눈이 오고, 아이들이 돌을 던지며 논다고."),
        b("돌을 던져? 어디다?", "surprise"), n("별것 아닌 데다 던진다고 하자, 브리나가 크게 웃는다. 이백 년 묵은 웃음이라 처음에는 기침 같다."),
        b("그럼 됐네. 우리가 문을 닫아서, 애들이 별것 아닌 데다 돌을 던지는 거네.", "laugh"),
      ],
      do: [{ flag: "brina_glad" }, { xp: 150 }], to: "ask",
    },
    door: {
      lines: [
        b("다들 그걸 묻더라. 왕의 피다, 마법이다, 마음을 읽는다, 말도 많고."), n("브리나가 문을 본다. 문 옆의 벽을 본다. 벽에는 사람 눈높이보다 조금 낮게 작은 구멍이 나 있다. 그 앞에 의자도 하나 있다."),
        b("난 몰라.", "smile"),
        rw("구멍! 의자! 잠깐, 그러면 이백 년 동안 마법 연구의 제일 큰 수수께끼가—", "surprise", { with: "roywyn" }), b("난 모른다니까.", "wink", { with: "roywyn" }),
        w("…왕의 피를 알아본 것이 아닐 수도 있다는 말이군.", "surprise", { with: "westra" }), b("얘. 문이 뭘 알아보면 어떻고, 못 알아보면 어때. 들어온 사람이 뭘 하느냐지.", "calm", { with: "westra" }),
      ],
      do: [{ flag: "door_wink" }, { xp: 150 }], to: "ask",
    },
    fire: {
      lines: [
        b("별이야. 떨어진 거. 산이 삼킨 걸 우리가 파냈지. 여기에 쇠를 담그면 쇠가 마법을 배워. 처음엔 다들 좋아했어."),
        b("그런데 얘가 크거든. 바람을 주면 커져. 커지면 산이 따라 숨을 쉬고. 그 숨이 저 파도야."),
        b("이백 년 전에 누가 욕심을 냈지. 한 번에 천 자루. 산이 재채기를 했어. 북쪽에 마을이 하나 있었는데."), re("선더트리.", "sad", { with: "reshana" }),
        b("…그게 이름이었구나. 우린 이름도 못 들었어. 재만 봤지.", "sad"),
      ],
      do: [{ flag: "star_known" }, { xp: 150 }], to: "ask",
    },
    knock: { lines: [b("들었냐! 난 또 쥐가 듣는 줄 알았지.", "laugh"), b("한 달에 한 번씩 두드렸어. '나 여기 있다.' 요새 벽 너머에 발소리가 나길래, 좀 자주."), b("하나, 셋, 하나. 그거 하나면 되는데. 다들 바쁜가 봐.", "sad")], do: [{ xp: 50 }], to: "ask" },
    dip: { lines: [b("담가. 빨리 넣고, 빨리 빼. 손잡이까지 넣으면 손도 배운다.", "calm"), n("무기를 하나씩 푸른 불에 담근다. 날을 따라 빛이 자란다. 녹이 있던 자리는 새것이 된다."), b("며칠은 갈 거야. 잠을 오래 자면 빠지고.")], do: [{ starlit: true }, { flag: "star_dipped" }], to: "ask" },
    forge: {
      lines: [n("브리나가 조각을 받아 귀에 댄다. 조각이 대답한 모양이다."), b("어린 별이네. 이건 하나만 돼. 하나만. 두 개로 나누면 둘 다 울어."), b("뭘로 할래. 이백 년 만의 일감이야. 까다롭게 굴어도 돼.", "smile")],
      opts: [
        { text: "검으로.", do: [{ item: "waveblade" }, { flag: "shard_used" }], to: "made" },
        { text: "활로.", do: [{ item: "starbow" }, { flag: "shard_used" }], to: "made" },
        { text: "반지로.", do: [{ item: "starring" }, { flag: "shard_used" }], to: "made" },
        { text: "문을 잠글 열쇠로.", if: { flag: "star_known", not: "star_done" }, do: [{ flag: "shard_key" }], to: "keyed" },
        { text: "아직 정하지 못했어요.", to: "ask" },
      ],
    },
    made: { lines: [n("망치가 올라갔다 내려온다. 두 번씩 울리던 산이 그때만은 망치에 박자를 맞춘다."), b("다 됐다. 아직 따뜻해. 이름은 네가 붙여. 난 이름을 못 지어. 불 이름도 그냥 '얘'야.", "smile")], do: [{ xp: 200 }], to: "ask" },
    keyed: { lines: [n("브리나의 손이 멎는다."), b("…열쇠라. 밖에서 잠그는 열쇠.", "surprise"), b("그 생각을 왜 못 했을까. 이백 년을 있었는데. 아무도 나한테 나가도 된다고 안 해서, 나가면서 잠글 생각을 못 했네.", "sad"), n("망치 소리는 짧다. 손바닥만 한 푸른 열쇠가 나온다. 망치와 물결 무늬가 새겨져 있다.")], do: [{ flag: "brina_free" }, { xp: 300 }], to: "ask" },
    want: { lines: [b("나?", "surprise"), n("아무도 물어본 적이 없는 모양이다. 대답이 없어서가 아니라, 너무 오래 묵은 대답이라 꺼내는 데 시간이 걸린다."), b("자고 싶어. 얘도 재우고, 나도 자고. 그 전에 하늘 한 번 보고."), b("그런데 얘를 재우면 여기서 만들던 건 다 끝이야. 그건 스승님들 거라, 내가 혼자 정하긴 좀 그렇고.", "sad"), t("하늘은, 저도 처음 봤을 때 넘어졌어요. 앉아서 보시는 게 좋아요.", "smile", { with: "tallis" })], do: [{ flag: "brina_want" }, { xp: 100 }], to: "ask" },
    crew: {
      lines: [b("…교대를 못 받아서 그래.", "sad"), b("우린 교대할 때 종을 쳐. 이름을 하나씩 부르고. 마지막 교대표를 못 읽었거든. 읽을 사람이 문 안쪽에 있어서."), b("막사에 종이 있어. 표도 그 옆에. 이름을 부르고 종을 쳐 줘. 내 대신.", "sad"), b("오크 쪽은… 걔들은 광부가 누우면 눕겠지. 싸울 상대가 없으면.")],
      do: [{ flag: "bell_word" }, { flag: "dead_names" }, { xp: 50 }], to: "ask",
    },
    after: {
      lines: [
        b("열쇠는 네가 가졌고, 나는 신발이 없네. 이백 년 전 신발은 삭았어.", "smile", { flag: "star_locked" }),
        b("문은 닫아 둘게. 가끔 두드려. 하나, 셋, 하나. 그거면 돼.", "calm", { flag: "star_kept", not: "star_locked" }),
        b("불을 쓰는 사람이 생겼으니, 옆에서 잔소리하는 사람도 있어야지. 내가 그거 잘해.", "calm", { flag: "star_used" }),
        b("…줘 버렸구나. 얘를.", "sad", { flag: "star_given" }),
      ],
      opts: [
        { text: "하늘 보러 가요.", if: { not: "star_noble" }, to: "sky" },
        { text: "무기에 별의 불을 입혀 줘요.", if: { not: ["star_given", "star_locked"] }, to: "dip2" },
        { text: "잘 있어요." },
      ],
    },
    dip2: { lines: [b("빨리 넣고, 빨리 빼."), n("날을 따라 푸른빛이 자란다.")], do: [{ starlit: true }], to: "after" },
    slept: { lines: [n("화로는 까맣다. 브리나가 식은 돌에 손을 얹고 있다. 아이 이마에 열이 있나 짚어 보는 손길이다."), b("얘가. 진짜로 자네.", "smile"), b("조용하다. 이렇게 조용한 거였나, 원래.", "sad")], opts: [{ text: "하늘 보러 가요.", to: "sky" }, { text: "조금 더 있으세요." }] },
    sky: {
      lines: [n("브리나가 문턱에서 멈춘다. 이백 년 전에 제 손으로 닫은 문턱이다. 당신이 먼저 넘고, 손을 내민다."), b("…손이 따뜻하네. 이거 하나는 불보다 낫다.", "shy"), n("어귀까지 가는 동안 열두 번 멈춘다. 굴의 무늬마다 새긴 사람의 이름을 불러 주느라고."), n("그리고 하늘이 나온다. 브리나는 아무 말도 하지 않는다. 오래, 아무 말도.")],
      do: [{ flag: "brina_sky" }, { flag: "brina_out" }, { off: "brina" }, { xp: 500 }],
    },
  },
};

const end = (how: string, ...more: Effect[]): Effect[] => [{ flag: "star_done" }, { flag: how }, ...more, { xp: 2500 }];

/** 별의 불: 1막의 마지막 갈림. */
export const starfire: Scene = {
  title: "별의 불",
  start: [{ if: { not: "star_done" }, to: "open" }],
  beats: {
    open: {
      lines: [
        n("푸른 불이 화로 안에서 숨을 쉰다. 뜨겁지 않다. 가까이 갈수록 심장이 불의 숨에 박자를 맞춘다."),
        n("이것 때문에 상단이 길을 떠났고, 열넷이 습격을 당했고, 한 사람이 상자에 실렸다."),
        re("작네. 산을 터뜨린 게 이렇게 작았어.", "sad", { with: "reshana" }),
        gu("촛불을 끌 때, 저희는 불에게 먼저 고맙다고 합니다.", "calm", { with: "gureum" }),
        b("정하려고? 그래. 난 안 말려. 나도 구경 좀 하자.", "calm", { here: "brina" }),
      ],
      do: [{ flag: "star_seen" }], to: "ask",
    },
    ask: {
      lines: [n("한 번 정하면 되돌릴 수 없다. 불도 그것을 아는 것 같다.")],
      opts: [
        { text: "불을 재운다. (다시는 아무도 쓰지 못한다)", to: "sleep" },
        { text: "문을 다시 닫고 지킨다. (불은 살아 있고, 아무도 닿지 못한다)", to: "keep" },
        { text: "불을 쓴다. (사람들에게 대장간을 연다)", to: "use" },
        { text: "불을 넘긴다. (바라는 이에게 값을 받는다)", if: { flag: "noble_offer" }, to: "sell" },
        { text: "탈리스의 '그분'에게 불을 넘긴다. (탈리스를 놓아주는 값으로)", if: { with: "tallis", flag: "tallis_pact" }, to: "patron" },
        { text: "아직 정하지 않는다." },
      ],
    },
    // ---- 재운다
    sleep: {
      lines: [
        n("화로 밑에 재받이의 문이 있다. 그것을 닫고, 바람길을 막고, 기다리면 된다. 어려운 일이 아니다. 어려운 것은 되돌릴 수 없다는 쪽이다."),
        rw("…잠깐만. 한 번만 더 볼게. 평생 찾은 거라서.", "sad", { with: "roywyn" }), rw("봤어. 됐어. 이제 꺼도 돼. 그림은 여기 있어. 머리 안에.", "smile", { with: "roywyn" }),
        re("고마워. 이건 숲이 하는 말이야. 나는 원래 말이 짧고.", "sad", { with: "reshana" }),
        t("그분은 이걸 원하셨어요. 재우면, 제 계약은 '못 지켰음'이 돼요. …괜찮아요. 벌이 뭔지 저도 궁금했어요.", "calm", { with: "tallis" }),
        b("이불 덮어 주듯이 해. 확 끄면 놀란다.", "sad", { here: "brina" }),
      ],
      opts: [{ text: "재를 덮는다.", to: "slept" }, { text: "손을 뗀다.", to: "ask" }],
    },
    slept: {
      lines: [
        n("재를 한 삽씩 덮는다. 푸른빛이 남색이 되고, 남색이 검정이 된다. 마지막 숨은 길다."),
        n("파도 소리가 온다. 한 번. 두 번째는 오지 않는다. 모두가 두 번째를 기다리다가, 기다리고 있었다는 것을 깨닫는다."),
        n("산이 조용하다. 이백 년 만에, 그냥 산이다."),
        t("…추워지지 않네요. 그분이 안 계세요. 아니, 계신데, 멀어요. 아주 멀어요.", "surprise", { with: "tallis" }),
        v("동전 안 던졌다, 나. 이번엔 그냥 정했어.", "smile", { with: "vistra" }),
        b("잘 자라, 얘.", "sad", { here: "brina" }),
      ],
      do: end("star_slept", { flag: "star_turned" }, { clear: "star_fed" }, { flag: "fan_stopped" }, { flag: "dead_rest" }),
    },
    // ---- 지킨다
    keep: {
      lines: [
        n("불은 살려 두고, 문을 닫는다. 그러려면 누군가는 불을 돌봐야 한다. 혼자 두면 커지고, 커지면 산이 재채기를 한다."),
        s("지키는 일이라면 압니다. 지키는 사람에게도 교대가 필요하다는 것도 압니다.", "calm", { with: "surina" }),
        b("내가 있던 대로 있으면 돼. 이백 년 했는데, 더 못 할 건 없지.", "calm", { here: "brina", not: "shard_key" }),
        b("열쇠가 있으면 얘기가 다르지. 불을 작게 해 놓고, 밖에서 잠그고. 한 달에 한 번만 들르면 돼.", "smile", { here: "brina", flag: "shard_key" }),
        n("돌볼 사람은 이제 없다. 닫아 두는 동안 불이 얼마나 자랄지는 아무도 모른다.", { none: "brina" }),
      ],
      opts: [
        { text: "푸른 열쇠로 밖에서 잠근다. 브리나도 함께 나간다.", if: { flag: "shard_key", here: "brina" }, to: "locked" },
        { text: "브리나에게 맡기고 문을 닫는다.", if: { here: "brina" }, to: "stay" },
        { text: "바람길을 좁혀 놓고 문을 닫는다.", if: { none: "brina" }, to: "shut" },
        { text: "다시 생각한다.", to: "ask" },
      ],
    },
    locked: { lines: [n("불을 손바닥만 하게 줄인다. 열쇠가 문의 손바닥 자국 한가운데에 꼭 맞는다. 처음부터 거기가 열쇠 구멍이었던 것처럼."), b("문아. 수고했다. 나 좀 나갔다 올게.", "smile"), ro("와. 문한테 인사하는 사람 처음 봐. …나도 해야지. 안녕, 문.", "smile", { with: "rowan" })], do: end("star_kept", { flag: "star_locked" }, { xp: 300 }) },
    stay: { lines: [b("가. 배웅은 안 해. 문턱 넘으면 돌아오기 싫어질까 봐.", "smile"), n("두드리는 소리를 하나 정한다. 하나, 셋, 하나. 들어 줄 사람이 생겼다는 것만으로 브리나는 조금 젊어 보인다."), gu("다음에 올 때는 차를 가져오겠습니다. 다음이 있다는 것이 약속입니다.", "calm", { with: "gureum" })], do: end("star_kept") },
    shut: { lines: [n("바람길을 돌로 좁히고, 문을 닫는다. 무늬를 따라 빛이 한 바퀴 돌고, 꺼진다."), a("문을 닫는 것과 끝내는 것은 다르다. 자주 와서 봐야겠군.", "calm", { with: "naivara" })], do: end("star_kept", { flag: "star_alone" }) },
    // ---- 쓴다
    use: {
      lines: [
        n("이 불을 쓰는 사람은 부자가 될 것이다. 그리고 산은 다시 크게 숨을 쉴 것이다."),
        re("숲은 이제 겨우 풀이 났어. 겨우.", "fight", { with: "reshana" }),
        vo("나눠 쓰면 되잖아. 다 같이. 그럼 안 싸워.", "blink", { with: "vola" }), k("그 말을 처음 한 사람들이 저기 못가에 누워 있어, 자기.", "sad", { with: "callista" }),
      ],
      opts: [
        { text: "판달린의 광부들에게.", if: { flag: "phandalin_in" }, to: "town" },
        { text: "로이윈에게. 대신 작게 쓰겠다고 약속하게 한다.", if: { with: "roywyn" }, to: "scholar" },
        { text: "젠타림의 광산 거래소에. 길을 지킬 칼은 그쪽이 많다.", if: { flag: "mirna_met", not: ["mirna_dead", "mirna_gone"] }, to: "black" },
        { text: "다시 생각한다.", to: "ask" },
      ],
    },
    town: { lines: [n("화로의 바람길을 연다. 불이 기지개를 켠다. 산이 한 번, 낮게 운다."), n("소식은 당신보다 먼저 마을에 닿을 것이다. 곡괭이를 놓았던 사람들이 다시 곡괭이를 들 것이다."), s("지킬 사람을 세우십시오. 부탁드립니다. 금이 나는 곳에는 늘 저희 같은 사람이 먼저 죽습니다.", "sad", { with: "surina" })], do: end("star_used", { flag: "star_town" }, { flag: "star_fed" }, { flag: "star_turned" }) },
    scholar: { lines: [rw("나한테?", "surprise"), rw("…하루에 하나. 하나 만들면 불을 줄이고, 산이 조용한지 보고, 그다음에 또 하나. 천 자루 같은 건 안 만들어. 약속. 진짜 약속.", "fight"), b("나한테 먼저 보여 주고. 망치 쥐는 꼴을 보니 가르칠 게 많다.", "calm", { here: "brina" }), re("하루에 하나. 셀 거야. 매일.", "calm", { with: "reshana" })], do: end("star_used", { flag: "star_scholar" }) },
    black: { lines: [n("화로의 바람길을 연다. 검은 뱀은 약속을 잘 지킨다. 약속에 적힌 것만 지킨다."), c("…나 그 사람들한테 빚진 적 있어. 이자가 제일 무서웠어.", "sad", { with: "cora" }), n("선금이라며 받은 주머니가 묵직하다. 받아 적을 사람이 벌써 산길을 올라오고 있을 것이다.")], do: end("star_used", { flag: "star_black" }, { flag: "star_fed" }, { flag: "star_turned" }, { gold: 300 }) },
    // ---- 넘긴다
    sell: {
      lines: [
        n("오백 닢. 불은 그대로 두고, 바람길만 열어 두면 된다. 나머지는 그쪽 사람들이 와서 한다."),
        s("열하나가 죽었습니다. 그 값을 우리가 받겠다는 겁니까.", "sad", { with: "surina" }),
        ro("…나는 상자에 담아 보내더니, 이건 돈 받고 보내네.", "sad", { with: "rowan" }),
        w("자네가 이걸 하면 나는 여기서 갈라서겠다. 미리 말해 두지.", "fight", { with: "westra" }),
      ],
      opts: [{ text: "넘긴다.", to: "sold" }, { text: "그만둔다.", to: "ask" }],
    },
    sold: { lines: [n("바람길을 연다. 불이 화로 밖으로 혀를 내민다. 산이 운다. 두 번이 아니라 세 번."), w("잘 있게. 다음에 만날 때는 서로 칼을 뽑는 일이 없기를 바라지.", "sad", { with: "westra" }), n("이번 금화는 바닥까지 금이다. 그것이 조금 더 무섭다.")], do: end("star_given", { flag: "star_noble" }, { flag: "star_fed" }, { flag: "star_turned" }, { gold: 500 }, { lose: "westra" }) },
    patron: {
      lines: [
        t("…네?", "surprise"), t("아니에요. 저 하나 놓아주자고 그분께 이걸 드리면 안 돼요. 그분이 이걸로 뭘 하실지 저도 몰라요.", "sad"),
        n("그런데 탈리스의 손은 이미 불 쪽으로 가 있다. 제 뜻으로 움직이는 손 같지 않다. 숨이 하얗게 언다."),
      ],
      opts: [
        { text: "탈리스의 손을 잡고 불에 대고 말한다. 가져가라. 이 사람은 놓고.", to: "taken" },
        { text: "탈리스의 손을 잡고 불에서 떼어 놓는다.", to: "held" },
      ],
    },
    taken: {
      lines: [
        n("불이 위로 솟는다. 천장이 없는 것처럼. 푸른빛이 별 하나만큼 작아졌다가, 별 하나가 된다. 화로에는 불씨만 남는다."),
        n("탈리스의 겉옷에서 수놓은 별 하나가 툭 떨어진다. 추위가 물러간다."),
        t("…조용해요. 처음으로, 저 혼자예요.", "surprise"), t("혼자인 별도 있다고 하셨죠. 이런 기분이구나.", "sad"),
        n("산 위의 하늘에 못 보던 별이 하나 있을 것이다. 그 별은 이쪽을 본다."),
      ],
      do: end("star_given", { flag: "star_voice" }, { flag: "tallis_loose" }, { flag: "star_turned" }, { flag: "star_slept" }, { clear: "star_fed" }),
    },
    held: { lines: [n("손이 얼음 같다. 놓지 않는다. 한참 뒤에야 손이 다시 탈리스의 것이 된다."), t("…안 놓으셨네요. 저는 늘, 놓는 쪽만 봤어요.", "shy"), t("계약은 제가 끊을게요. 제 입으로요. 언젠가. 지금은 이걸로 됐어요.", "calm")], do: [{ flag: "tallis_held" }, { flag: "tallis_trust" }, { xp: 300 }], to: "ask" },
  },
};
