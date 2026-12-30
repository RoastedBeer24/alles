// 1막의 첫 장면, 트라이보어 길의 습격 현장 (docs/design.md 2, 3장).
//
// 같은 장면을 시험용 맵(ambush)과 첫 지역(wilds)이 함께 쓴다. 자리가 다른 말은 깃발 wilds로 가르고, 줄과 선택지는 뒤에 붙인다.

import { n, voice } from "./say";
import type { Opt, Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), g = voice("nib"), ro = voice("rowan");

/** 깨어남. */
export const wake: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("탄 나무 냄새. 입안에 흙이 씹힌다.", "blink"),
        n("네버윈터에서 판달린으로 가던 상단이었다. 마차 셋, 사람 열넷. 이제 길 위에는 부서진 마차 하나만 남았다.", "surprise"),
        n("당신은 대열의 맨 앞에 있었다. 풀숲에서 첫 화살이 날아왔고, 그다음은 기억나지 않는다.", "hurt", { role: ["guard"] }),
        n("당신은 앞길을 살피고 돌아오던 참이었다. 지도에 없는 샛길이었다. 새벽에 누군가 길을 바꿨다.", "fight", { role: ["scout"] }),
        n("당신은 가운데 마차의 짐을 맡았다. 채굴 장비라던 큰 상자가 이상하게 따뜻했던 게 떠오른다.", "fight", { role: ["porter"] }),
        n("당신은 장부를 맡았다. 채굴 장비라고 적힌 상자의 무게가 어제와 오늘이 달랐던 것이 떠오른다.", "fight", { role: ["clerk"] }),
        n("당신은 판달린까지 가는 자리를 샀을 뿐이다. 옆자리에 앉았던 사람은 이제 없다.", "sad", { role: ["passenger"] }),
        n("당신은 짐칸의 천 아래에 있었다. 아무도 당신을 세지 않았고, 그래서 아무도 당신을 찾지 않았다.", "fight", { role: ["stowaway"] }),
      ],
      opts: [
        { text: "귀를 기울인다.", to: "listen" },
        { text: "바닥의 자국을 살핀다.", check: { skill: "생존", dc: 11, ok: "tracks", no: "blur" } },
        { text: "일어선다.", to: "rise" },
      ],
    },
    listen: { lines: [n("마차 쪽에서 쇠가 바닥에 끌리는 소리. 누군가 살아 있다.", "surprise"), n("더 멀리, 남서쪽 숲가에서는 불 튀는 소리와 낄낄거리는 웃음소리가 들린다.", "fight", { not: "wilds" }), n("그 밖에는 아무 소리도 없다. 새도, 벌레도 울지 않는다. 숲이 숨을 참고 있다.", "fight", { flag: "wilds" })], to: "rise" },
    tracks: { lines: [n("작은 발자국이 수십 개다. 고블린이다. 그 사이에 사람의 장화 자국이 하나 섞여 있는데, 서두른 기색이 없다.", "surprise"), n("무거운 것을 끈 자국이 오솔길을 따라 북쪽 언덕으로 이어진다.", "fight", { not: "wilds" }), n("무거운 것을 끈 자국이 길을 벗어나 북쪽 숲으로 이어진다.", "fight", { flag: "wilds" })], do: [{ flag: "boots" }, { xp: 25 }], to: "rise" },
    blur: { lines: [n("발자국이 뒤엉켜 분간이 안 된다. 수가 많았다는 것만은 확실하다.")], to: "rise" },
    rise: { lines: [n("무릎에 힘을 준다. 아직 움직인다.", "fight")] },
  },
};

const ASK_SURINA: Opt[] = [
  { text: "우릴 습격한 게 뭐였죠?", once: true, to: "who" },
  { text: "짐은 어디로 갔습니까?", if: { not: "rowan_met" }, once: true, to: "cargo" },
  { text: "장화 자국을 봤어요. 사람이 섞여 있었어요.", if: { flag: "boots" }, once: true, to: "boots" },
  { text: "숨기는 게 있군요.", if: { not: "surina_told" }, check: { skill: "통찰", dc: 12, ok: "crack", no: "wall", react: { vistra: [["오, 방금 눈동자 흔들렸다. 나도 봤어.", "surprise"], ["음… 저 얼굴이랑은 카드 치면 안 되겠다.", "blink"]] } } },
  { text: "마차에 실려 있던 상자가 따뜻했어요. 채굴 장비가 따뜻할 리 없죠.", tag: "짐꾼", if: { role: ["porter"], not: "surina_told" }, once: true, to: "truth" },
  { text: "상자 속에 있던 사람을 찾았어요. 살아 있어요.", if: { flag: "rowan_met", not: ["rowan_dead", "surina_found"] }, to: "found" },
  { text: "장부에 적힌 무게가 날마다 달랐어요. 살아 있는 것의 무게였죠.", tag: "상인의 조수", if: { role: ["clerk"], not: "surina_told" }, once: true, to: "truth" },
];
/** 수리나: 마차에 기대어 앉은 호위대장. */
export const surina: Scene = {
  start: [{ if: { flag: "surina_in" }, to: "camp" }, { if: { flag: "surina_camp" }, to: "waits" }, { if: { flag: "surina_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("푸른 머리의 드래곤본이 마차 바퀴에 기대어 있다. 뿔 하나에는 마른 흙이 묻었고, 뺨의 비늘은 식은땀에 젖었다. 갑옷 옆구리가 찢겼고, 칼은 아직 손에서 놓지 않았다."),
        s("거기 서십시오. 이름과 맡은 일을 대십시오.", "fight"),
        s("…제 대열에 있던 얼굴이군요. 살아 계셨습니까.", "surprise", { role: ["guard", "scout"] }),
        s("명단에 있던 얼굴입니다. 용케 살아남았군요.", { role: ["porter", "clerk", "passenger"] }),
        s("명단에 없는 얼굴입니다. 짐칸이겠지요. 지금은 따지지 않겠습니다.", { role: ["stowaway"] }),
      ],
      do: [{ flag: "surina_met" }],
      opts: [
        { text: "상처부터 봅시다.", check: { skill: "의학", dc: 10, ok: "tended", no: "clumsy", react: { vistra: [["손끝이 야무지네! 우리 성소에 와서 일할래?", "laugh"], ["괜찮아, 괜찮아. 붕대도 처음엔 다 낯을 가려.", "wink"]] } } },
        { text: "이걸 마셔요. (회복 물약을 건넨다)", if: { potion: true }, do: [{ potion: -1 }, { flag: "surina_kind" }], to: "potion" },
        { text: "여기서 무슨 일이 있었던 거죠?", to: "who" },
        { text: "호위대장이 살아 있는데 상단은 없군요.", to: "blame" },
      ],
    },
    tended: { lines: [n("부러진 화살촉을 빼내고 천을 단단히 감는다. 그녀는 한 번도 소리를 내지 않는다."), s("솜씨가 좋군요. 기억해 두겠습니다.", "smile")], do: [{ heal: true }, { flag: "surina_kind" }, { xp: 25 }], to: "ask" },
    clumsy: { lines: [n("천이 자꾸 미끄러진다. 그녀가 당신의 손을 밀어내고 직접 매듭을 짓는다."), s("마음만 받겠습니다. 싸우는 데는 지장 없습니다.", "sad")], to: "ask" },
    potion: { lines: [s("…하나뿐일지도 모르는 것을.", "surprise"), n("그녀는 단숨에 비우고 병을 돌려준다. 옆구리에 번지던 피가 멎는다."), s("갚겠습니다.", "shy")], do: [{ heal: true }], to: "ask" },
    blame: { lines: [n("그녀의 턱이 굳는다."), s("맞는 말입니다. 그래서 아직 여기 있는 겁니다.", "fight")], to: "ask" },
    who: { lines: [s("크래그모 부족입니다. 이 길에서 드물지 않은 놈들이지요.", "fight"), s("다만 고블린은 매복을 이렇게 하지 않습니다. 맨 앞과 맨 뒤 마차를 먼저 막았고, 말은 건드리지 않았습니다. 배운 자가 짠 그림입니다.")], to: "ask" },
    cargo: { lines: [s("가운데 마차의 큰 상자 하나. 그것만 가져갔습니다. 은화 궤짝은 거들떠보지도 않더군요."), n("'그것'이라고 말하기 전에, 그녀가 아주 잠깐 말을 멈춘다."), s("남은 짐은 언덕 위로 끌고 갔습니다. 우두머리가 거기 있습니다.", { not: "wilds" }), s("마차째 북쪽 숲으로 끌고 갔습니다. 거기서부터는 크래그모의 땅입니다. 굴도 그쪽에 있을 겁니다.", { flag: "wilds" })], to: "ask" },
    boots: { lines: [s("…보셨군요.", "surprise"), s("한 사람이 있었습니다. 말에서 내리지도 않고 턱짓만 했습니다. 고블린들은 그자의 눈치를 봤고요."), s("누구였는지는 모릅니다. 알게 되면 그때 말씀드리지요.")], do: [{ flag: "surina_rider" }], to: "ask" },
    crack: { lines: [n("그녀는 상자 이야기가 나올 때마다 칼자루를 고쳐 쥔다. 잃어버린 물건을 말하는 사람의 손이 아니다."), s("눈이 밝군요. 피곤한 일입니다.", "blink")], do: [{ xp: 25 }], to: "truth" },
    wall: { lines: [n("그녀의 얼굴에는 아무것도 떠오르지 않는다. 꼬리 끝만 한 번 바닥을 친다."), s("숨길 것이 있었다면 진작 이 자리를 떴을 겁니다.", "fight")], to: "ask" },
    truth: {
      lines: [
        s("좋습니다. 어차피 혼자서는 못 합니다.", "blink"),
        s("상자에는 사람이 있었습니다. 살아 있는 사람이요. 공기구멍을 뚫고, 하루 두 번 물을 넣어 주었습니다.", "sad"),
        s("누구인지는 듣지 못했습니다. 물으면 안 되는 일이라는 것만 들었습니다."),
      ],
      do: [{ flag: "surina_truth" }, { flag: "surina_told" }],
      opts: [
        { text: "그걸 알고도 맡았어요?", to: "shame" },
        { text: "빼앗기면 어떻게 하라던가요?", check: { skill: "통찰", dc: 14, adv: { flag: "surina_kind" }, ok: "order", no: "hush", react: { vistra: [["…말하게 둬. 오래 들고 있던 말이야.", "sad"], ["그만하자. 저건 아파서 다문 입이야.", "sad"]] } } },
        { text: "살아 있다면 찾으면 됩니다.", to: "ask" },
      ],
    },
    shame: { lines: [s("알고 맡았습니다. 값이 좋았고, 더 묻지 않았습니다. 변명은 하지 않겠습니다.", "sad")], to: "ask" },
    order: { lines: [n("그녀는 오래 대답하지 않는다."), s("…빼앗길 것 같으면 죽이라고 했습니다.", "sad"), s("화살이 날아올 때 저는 상자 옆에 있었습니다. 시간이 있었습니다. 하지 않았습니다.", "sad"), s("그러니 찾아야 합니다. 그 사람이 살아 있는 건 제가 명령을 어겼기 때문이니까.", "fight")], do: [{ flag: "surina_order" }, { xp: 50 }], to: "ask" },
    hush: { lines: [s("지키라고 했습니다. 못 지켰고요. 그게 전부입니다.", "fight"), n("전부는 아닌 것 같다. 하지만 더는 말할 얼굴이 아니다.")], to: "ask" },
    ask: {
      lines: [s("더 물으실 것이 있습니까? 해가 지기 전에 움직여야 합니다.")],
      opts: [
        ...ASK_SURINA,
        { text: "함께 갑시다.", to: "join" },
        { text: "아직은 혼자가 편합니다.", to: "later" },
      ],
    },
    join: {
      lines: [
        s("좋습니다. 앞은 제가 맡지요.", "smile"),
        s("제 비밀을 아는 사람이 등 뒤에 있으니, 도망칠 생각은 접겠습니다.", { flag: "surina_told" }),
        s("하나만 약속하십시오. 상자를 찾으면, 여는 것은 제 앞에서 합니다.", { not: ["surina_told", "surina_found", "rowan_met"] }),
        n("수리나가 일행이 되었다."),
      ],
      do: [{ flag: "surina_in" }, { join: true }],
    },
    found: {
      lines: [
        n("그녀의 칼끝이 처음으로 땅에 닿는다."),
        s("…살아 있습니까.", "surprise"),
        ro("하루 두 번 물 넣어 준 사람이구나. 발소리 알아.", "calm", { with: "rowan" }),
        s("이름을 여쭈어도 되겠습니까. 호송장에는 '채굴 장비'라고만 적혀 있었습니다.", "sad"),
        ro("로완이야. 성은 없고. …그 얘기는 나중에 하자. 오래 걸릴 것 같으니까.", "calm", { with: "rowan" }),
        n("당신이 대신 이름을 알려 준다. 로완. 그녀가 소리 없이 입 모양으로 따라 한다.", { none: "rowan" }),
        s("셈에서 하나를 지울 수 있겠군요. 오늘은 그걸로 됐습니다.", "smile"),
      ],
      do: [{ flag: "surina_found" }, { flag: "surina_truth" }, { flag: "surina_told" }, { xp: 75 }],
      to: "ask",
    },
    later: { lines: [s("그러시지요. 저는 숨을 좀 고르겠습니다. 마음이 바뀌면 여기 있습니다.")] },
    again: {
      lines: [s("돌아오셨군요. 생각은 바뀌셨습니까?")],
      opts: [{ text: "함께 갑시다.", to: "join" }, { text: "물어볼 것이 있어요.", to: "ask" }, { text: "아직입니다.", to: "later" }],
    },
    // ---- 일행이 된 뒤
    camp: {
      lines: [s("말씀하십시오. 듣고 있습니다."), s("언덕의 우두머리를 쓰러뜨렸으니, 이제 놈들이 어디로 갔는지만 알면 됩니다.", { flag: "won_boss" })],
      opts: [
        { text: "왜 용병이 되었죠?", once: true, to: "past" },
        { text: "불을 뿜을 때 어떤 느낌이에요?", once: true, to: "fire" },
        { text: "비스트라를 어떻게 생각해요?", if: { with: "vistra" }, once: true, to: "ofVistra" },
        { text: "니브라는 고블린이 '반지 낀 손'을 봤다고 했어요.", if: { flag: "nib_ring" }, once: true, to: "ring" },
        { text: "그 상자에 대해 아직 말하지 않은 게 있죠.", if: { not: "surina_told" }, check: { skill: "설득", dc: 13, adv: { flag: "surina_kind" }, ok: "campTruth", no: "campWall", react: { vistra: [["봐, 물어보면 대답하는 사람이라니까.", "smile"], ["천천히 해. 문은 두드리는 거지 부수는 게 아니잖아.", "wink"]] } } },
        { text: "우두머리는 쓰러졌어요. 이제 어쩌죠?", if: { flag: "won_boss" }, once: true, to: "next" },
        { text: "야영지에서 기다려 줘요.", if: { not: "camp" }, to: "dismiss" },
        { text: "당분간 여기 남아 줘요.", if: { flag: "camp" }, to: "dismiss" },
        { text: "아무것도 아니에요. 갑시다." },
        { text: "길을 바꾼 건 나이바라였어요.", if: { flag: "naivara_truth", not: ["naivara_clash", "naivara_gone", "naivara_dead", "naivara_in", "naivara_camp"] }, once: true, to: "ofGuide" },
        { text: "코라를 어떻게 생각해요?", if: { with: "cora" }, once: true, to: "ofCora" },
        { text: "방앗간에 도란이 살아 있어요.", if: { flag: "doran_met" }, once: true, to: "ofDoran" },
        { text: "짐은 벌써 굴을 떠났대요.", if: { flag: "moved_on" }, once: true, to: "ofCastle" },
      ],
    },
    ofGuide: { lines: [n("그녀의 걸음이 멎는다. 한참 만에 다시 떨어진다."), s("새벽에 길을 바꾸자던 목소리가 평소보다 낮았습니다. 저는 들었고, 묻지 않았습니다.", "sad"), s("만나게 되면 칼은 제가 먼저 뽑을 겁니다. 말리실 생각이면 그때 말리십시오.", "fight")], to: "camp" },
    ofCora: { lines: [s("손이 빠르고, 말은 더 빠릅니다. 제 대열이었다면 첫날 내렸을 겁니다.", "blink"), voice("cora")("첫날 안 들켰거든?", "wink"), s("…그 점은 제 불찰입니다.")], to: "camp" },
    ofDoran: { lines: [s("도란이요?", "surprise"), n("그녀가 장갑을 벗고 손등으로 눈가를 꾹 누른다. 땀을 닦는 척이다."), s("셋째 마차 왼쪽을 맡았습니다. 늘 졸았지요. …그날은 안 졸았던 모양입니다.", "smile")], do: [{ xp: 25 }], to: "camp" },
    ofCastle: { lines: [s("그렇다면 굴은 끝이 아니라 길목입니다."), s("그래도 들러야 합니다. 어느 길로 갔는지는 보낸 놈들이 압니다.", "fight")], to: "camp" },
    dismiss: {
      lines: [s("제가 짐이 됩니까.", "blink"), n("그녀는 대답을 기다리지 않고 칼집의 끈을 고쳐 맨다."), s("…알겠습니다. 불은 꺼뜨리지 않고 있겠습니다. 필요하면 부르십시오.")],
      opts: [{ text: "그럼 부탁해요.", do: [{ part: true }] }, { text: "아니, 역시 같이 갑시다.", to: "stay" }],
    },
    stay: { lines: [s("그럴 줄 알았습니다.", "smile")] },
    waits: {
      lines: [s("저를 값으로 쓰신 일은 기억하고 있습니다. 다음에는 먼저 말씀해 주십시오. 그거면 됩니다.", "calm", { flag: "surina_sore" }), s("불은 살아 있습니다. 나설 때가 되었습니까?")],
      opts: [
        { text: "다시 함께 갑시다.", if: { room: true }, to: "back" },
        { text: "일행이 꽉 찼어요. 자리가 나면 부를게요.", if: { room: false } },
        { text: "조금만 더 있어 줘요." },
      ],
    },
    back: { lines: [s("칼은 갈아 두었습니다. 가시지요.", "smile"), n("수리나가 다시 일행이 되었다.")], do: [{ flag: "surina_in" }, { join: true }] },
    past: { lines: [s("고향에서는 군기를 들었습니다. 깃발이 먼저고 사람은 나중이라고 배웠지요.", "blink"), s("어느 날 깃발은 돌아왔는데 사람은 돌아오지 않았습니다. 그날부터는 깃발 없는 일만 합니다.", "sad")], to: "camp" },
    fire: { lines: [s("재채기를 참다가 놓치는 것과 비슷합니다.", "wink"), n("그녀의 표정은 농담인지 아닌지 알려 주지 않는다.")], to: "camp" },
    ofVistra: { lines: [s("동전에 목숨을 맡기는 사람과 한 대열에 서 본 적은 없습니다."), v("맡기는 게 아니라 물어보는 거야!", "shy"), s("…그래도 등 뒤에 있으면 든든하더군요.", "smile")], to: "camp" },
    ring: { lines: [s("붉은 돌이 박힌 반지. 네버윈터의 귀족들이 봉인에 쓰는 것과 같은 모양입니다."), s("의뢰서에도 그런 봉인이 찍혀 있었습니다. 저를 고용한 쪽과 상자를 빼앗은 쪽이, 같은 도시에서 왔다는 뜻입니다.")], do: [{ flag: "noble_hint" }, { xp: 25 }], to: "camp" },
    campTruth: { lines: [n("걷던 그녀가 멈춰 선다."), s("함께 피를 흘렸으니 말씀드리지요. 상자에는 사람이 있었습니다.")], do: [{ flag: "surina_truth" }, { flag: "surina_told" }, { xp: 25 }], to: "truth" },
    campWall: { lines: [s("제 일입니다. 때가 되면 말하겠습니다.")], to: "camp" },
    next: { lines: [s("놈들의 굴이 북쪽에 있을 겁니다. 크래그모라면 그 근처를 떠나지 않습니다."), s("부상자 하나 없이 여기까지 온 것만으로도, 오늘은 충분합니다. 숨을 고르시지요.", "smile")], to: "camp" },
  },
};

/** 비스트라: 이정표 곁에서 동전을 던지는 사제. */
export const vistra: Scene = {
  start: [{ if: { flag: "vistra_in" }, to: "camp" }, { if: { flag: "vistra_camp" }, to: "waits" }, { if: { flag: "vistra_no", not: "won" }, to: "wait" }, { if: { flag: "vistra_no" }, to: "again" }, { if: { flag: "vistra_met" }, to: "back" }, { if: { flag: "wilds" }, to: "shrine" }, { to: "meet" }],
  beats: {
    // 첫 지역에서는 물가의 사당에서 만난다
    shrine: {
      lines: [
        n("물가의 작은 사당 앞에 붉은 머리의 드워프가 무릎을 꿇고 있다. 손톱 밑에 흙이 까맣다. 삽 대신 철퇴로 판 흙이다."),
        v("…마부 형제, 요리사 할아버지, 그리고 이름 모르는 두 사람. 다섯이에요. 저승길 노름판에서는 좋은 패만 들게 해 주세요.", "sad"),
        n("그녀가 돌아본다. 울던 얼굴이 순식간에 환해진다."),
        v("아, 살아 있는 사람이다! 다행이야. 셋째 마차에 탔던 비스트라야. 티모라를 모셔. 행운의 여신 말이야.", "laugh"),
      ],
      do: [{ flag: "vistra_met" }],
      opts: [
        { text: "길가의 무덤 다섯, 당신이 묻었군요.", if: { flag: "saw_graves" }, once: true, to: "graves" },
        { text: "저도 한마디 해도 될까요? (곁에 무릎을 꿇는다)", to: "pray" },
        { text: "여신께서 오늘은 바쁘셨던 모양이군요.", to: "luck" },
        { text: "다친 데는 없어요?", to: "care" },
        { text: "티모라께서 미소 지으시기를.", tag: "신앙", if: { cls: ["cleric", "paladin"] }, once: true, to: "faith" },
      ],
    },
    graves: { lines: [v("봤어? …얕지. 땅이 돌투성이라서.", "sad"), v("다 묻어 주고 싶었는데 다섯까지 하니까 팔이 안 올라가더라. 나머지는 못 찾았어. 못 찾은 건 살아 있는 걸로 치기로 했어.", "smile")], do: [{ xp: 25 }, { flag: "vistra_faith" }], to: "ask" },
    pray: { lines: [n("당신은 이름을 아는 만큼 부른다. 모르는 이름 앞에서는 그녀가 대신 '그리고'라고 말해 준다."), v("고마워. 혼자 하면 자꾸 내기처럼 돼 버려서.", "shy")], do: [{ xp: 25 }, { flag: "vistra_faith" }], to: "ask" },
    meet: {
      lines: [
        n("이정표 아래에 붉은 머리의 드워프가 쪼그려 앉아 동전을 튕기고 있다. 철퇴에는 마른 피가 묻어 있다."),
        v("앞면이면 북쪽, 뒷면이면 그냥 집에 가기. …어, 옆으로 섰네. 이건 뭐라고 읽어야 하지?", "surprise"),
        v("아, 살아 있는 사람이다! 다행이야. 셋째 마차에 탔던 비스트라야. 티모라를 모셔. 행운의 여신 말이야.", "laugh"),
      ],
      do: [{ flag: "vistra_met" }],
      opts: [
        { text: "여신께서 오늘은 바쁘셨던 모양이군요.", to: "luck" },
        { text: "다친 데는 없어요?", to: "care" },
        { text: "티모라께서 미소 지으시기를.", tag: "신앙", if: { cls: ["cleric", "paladin"] }, once: true, to: "faith" },
        { text: "동전으로 갈 길을 정해요?", to: "coin" },
      ],
    },
    luck: { lines: [v("열네 명 중에 너랑 내가 서 있잖아. 바쁘셨던 것치고는 꽤 챙겨 주신 거지.", "smile"), v("나머지 몫은… 내가 기도할게. 이름을 다 외워 뒀거든.", "sad")], to: "ask" },
    care: { lines: [v("나? 멀쩡해. 고블린 하나가 내 발에 걸려 넘어졌고, 마침 내 철퇴가 거기 있었어. 운이 좋았지. 걔 말고 내가.", "smile")], to: "ask" },
    faith: { lines: [v("어머, 인사를 아는 사람이네!", "laugh"), n("그녀가 동전을 이마에 댔다가 당신의 이마에도 톡 댄다. 이상하게 어깨가 가벼워진다.")], do: [{ flag: "vistra_faith" }], to: "ask" },
    coin: { lines: [v("정하는 건 나고, 동전은 물어보는 거야. 던지는 동안 내가 어느 쪽을 바라는지 알게 되거든.", "smile"), v("물론 여신께서 분명히 말씀하실 때는 따르지. 분명하지 않을 때는 세 번 던져.")], to: "ask" },
    ask: {
      lines: [v("나는 판달린의 성소로 가던 길이야. 지붕이 샌다길래. 근데 이 꼴을 보고 그냥 가도 되나 싶어서 말이야.")],
      opts: [
        { text: "습격에 대해 본 게 있어요?", once: true, to: "saw" },
        { text: "네버윈터에서는 왜 떠났어요?", once: true, to: "past" },
        { text: "끌려간 사람이 있어요. 같이 찾죠.", if: { flag: "surina_truth", not: "rowan_met" }, to: "called" },
        { text: "같이 갑시다. 둘이면 운도 두 배죠.", to: "toss" },
        { text: "길 조심하세요.", to: "bye" },
      ],
    },
    saw: { lines: [v("고블린들이 야영지에 불을 피웠어. 기름통 바로 옆에. 여신께서 웃으실 만한 자리지.", { not: "wilds" }), v("개울 쪽에는 늑대가 있어. 그리고… 그쪽 풀숲은 너무 조용하더라. 새가 하나도 안 울어.", { not: "wilds" }),
      v("셋째 마차가 뒤집힐 때 굴러 나와서 덤불에 처박혔어. 거기서 다 봤지. 놈들은 우리를 죽이러 온 게 아니야. 우리는 그냥… 상자 앞에 있었던 거야.", "sad", { flag: "wilds" }), v("북쪽 숲길에 놈들 초소가 있어. 돈을 내면 지나가게 해 준대. 고블린이 길세라니, 세상 참.", { flag: "wilds" })], do: [{ flag: "creek_hint" }], to: "ask" },
    past: { lines: [v("성전의 헌금함으로 내기를 했거든.", "wink"), v("이겼어! 지붕을 새로 올렸지. 근데 이긴 게 더 문제였나 봐.", "laugh")], to: "ask" },
    called: { lines: [v("사람을 상자에 넣어서 끌고 갔다고?", "surprise"), n("그녀의 손에서 동전이 멈춘다. 처음으로 웃음기가 가신다."), v("그건 동전에 물어볼 일이 아니네. 가자.")], do: [{ xp: 25 }], to: "join" },
    toss: {
      lines: [v("좋은 제안이야. 하지만 큰일은 여쭤봐야지. 앞면이면 같이 가고, 뒷면이면… 뒷면이면 뭐, 슬프겠지?", "smile"), n("동전이 빙글빙글 솟구친다. 기운 햇빛에 동전 속 여신의 얼굴이 반짝인다.")],
      opts: [
        { text: "그냥 지켜본다.", check: { skill: "종교", dc: 11, adv: { flag: "vistra_faith" }, ok: "heads", no: "tails", react: { surina: [["…동전이 옳을 때도 있군요.", "smile"], ["동전 하나에 사람을 세워 두는 겁니까.", "blink"]] } } },
        { text: "떨어지기 직전에 소매로 바람을 일으킨다.", check: { skill: "손재주", dc: 13, ok: "sleight", no: "caught", react: { surina: [["못 본 것으로 하겠습니다.", "blink"], ["소매가 너무 컸습니다.", "blink"]] } } },
        { text: "'세 번 중에 두 번이죠?'", check: { skill: "기만", dc: 12, ok: "bestof", no: "tails", react: { surina: [["그런 셈법은 처음 듣습니다.", "surprise"], ["세 번이면 충분히 조르셨습니다.", "blink"]] } } },
        { text: "동전을 허공에서 낚아챈다. '당신은 어느 쪽을 바랐어요?'", check: { skill: "설득", dc: 13, ok: "want", no: "tails", react: { surina: [["…좋은 물음이었습니다.", "smile"], ["대답하기 어려운 것을 물으셨군요.", "sad"]] } } },
      ],
    },
    heads: { lines: [n("앞면. 여신이 웃고 있다."), v("봐, 분명하시다니까!", "laugh")], do: [{ xp: 25 }], to: "join" },
    sleight: { lines: [n("동전이 흔들리더니 앞면으로 눕는다."), v("앞면! …근데 방금 바람이 불었나?", "surprise"), v("뭐, 바람도 여신께서 보내시는 거지.", "smile")], do: [{ flag: "vistra_trick" }, { xp: 25 }], to: "join" },
    bestof: { lines: [n("두 번째도 뒷면. 당신은 태연하게 '다섯 번 중에 세 번'이라고 말한다. 그녀가 배를 잡고 웃는다."), v("좋아, 좋아! 이렇게까지 조르는데 여신께서 져 주시겠지.", "laugh")], do: [{ xp: 25 }], to: "join" },
    want: { lines: [n("그녀는 빈 허공을 보다가, 당신의 주먹을 본다."), v("…앞면. 앞면이었으면 했어.", "shy"), n("당신도, 그녀도 손을 펴 보지 않는다.")], do: [{ flag: "vistra_want" }, { xp: 50 }], to: "join" },
    caught: { lines: [n("그녀의 눈이 동전이 아니라 당신의 소매를 보고 있다."), v("하하! 나 성전 헌금함으로 내기한 사람이야. 그런 건 다 해 봤지.", "laugh"), v("화난 거 아냐. 근데 이번 판은 무효. 조금 있다가 다시 물어볼래.")], do: [{ flag: "vistra_no" }, { clear: "won" }] },
    tails: { lines: [n("뒷면."), v("음. 아직은 아니라시네.", "sad"), v("여신께서는 용감한 쪽을 좋아하셔. 저 고블린들한테 한 방 먹이고 와. 그럼 대답이 달라질지도 몰라.")], do: [{ flag: "vistra_no" }, { clear: "won" }] },
    wait: { lines: [v("여신께서는 겁 없는 쪽을 좋아하신다니까? 한판 이기고 오면 다시 던져 줄게.", "smile")] },
    again: { lines: [n("그녀가 당신의 옷에 묻은 흙과 피를 훑어본다."), v("와, 진짜로 이기고 왔네! 동전은 됐어. 이런 건 물어볼 것도 없지.", "surprise")], to: "join" },
    back: { lines: [v("또 왔네! 나도 아직 여기야. 동전이 자꾸 옆으로 서서.", "laugh")], to: "ask" },
    bye: { lines: [v("너도. 넘어지면 앞으로 넘어져. 그래야 주울 거라도 있지.", "smile")] },
    join: { lines: [v("좋았어! 성소 지붕은 조금 더 새라지 뭐.", "laugh"), v("참, 하나 말해 둘게. 네가 정말 안 풀릴 때는 내가 여신께 한 번 여쭤볼 수 있어. 자주는 말고.", "smile"), n("비스트라가 일행이 되었다. 대화에서 판정에 실패하면, 휴식마다 한 번 다시 굴릴 수 있다.")], do: [{ flag: "vistra_in" }, { join: true }] },
    // ---- 일행이 된 뒤
    camp: {
      lines: [v("응? 내기할까?", "wink"), v("언덕의 그 큰 놈을 이겼어! 이건 노래로 만들어야 돼.", "laugh", { flag: "won_boss" })],
      opts: [
        { text: "티모라를 어쩌다 모시게 됐어요?", once: true, to: "timora" },
        { text: "정말로 중요한 일도 동전으로 정해요?", once: true, to: "real" },
        { text: "수리나를 어떻게 생각해요?", if: { with: "surina" }, once: true, to: "ofSurina" },
        { text: "고백할 게 있어요. 그때 그 동전, 제가 바람을 일으켰어요.", if: { flag: "vistra_trick" }, once: true, to: "confess" },
        { text: "니브를 살려 보내서 다행이에요.", if: { flag: "nib_free" }, once: true, to: "ofNib" },
        { text: "야영지에서 기다려 줘요.", if: { not: "camp" }, to: "dismiss" },
        { text: "당분간 여기 남아 줘요.", if: { flag: "camp" }, to: "dismiss" },
        { text: "아무것도 아니에요. 갑시다." },
        { text: "코라를 어떻게 생각해요?", if: { with: "cora" }, once: true, to: "ofCora" },
        { text: "사당의 헌금, 제가 가져갔어요.", if: { flag: "stole_offering" }, once: true, to: "theft" },
        { text: "길을 바꾼 사람을 용서할 수 있어요?", if: { flag: "naivara_truth" }, once: true, to: "ofGuide" },
      ],
    },
    ofCora: { lines: [v("나 걔랑 카드 쳤는데 세 판을 내리 졌어. 근데 있지, 내 카드도 걔 소매에서 나왔어.", "laugh"), voice("cora")("그건 네가 떨어뜨린 거고.", "blink"), v("봐, 정직하잖아!", "wink")], to: "camp" },
    theft: { lines: [v("알아. 접시가 가벼워졌더라.", "blink"), v("여신께서는 도둑도 봐주셔. 단, 그 돈으로 뭘 했는지는 물어보신대. …뭐 했어?"), n("당신이 대답을 고르는 동안, 그녀는 재촉하지 않는다.")], to: "camp" },
    ofGuide: { lines: [v("내가 용서할 일이 아니야. 난 살았잖아.", "sad"), v("무덤 다섯을 파면서 생각했어. 이 사람들한테 물어볼 수 있으면 좋겠다고. 근데 대답은 산 사람이 해야 하더라.")], to: "camp" },
    dismiss: {
      lines: [v("어? 나 잘렸어?", "surprise"), v("농담이야. 솥 지키는 사람도 있어야지. 근데 내 몫은 남겨 놔야 한다?", "smile")],
      opts: [{ text: "그럼 부탁해요.", do: [{ part: true }] }, { text: "아니, 역시 같이 가요.", to: "stay" }],
    },
    stay: { lines: [v("그치? 나 없으면 심심하다니까!", "laugh")] },
    waits: {
      lines: [v("왔다! 심심해서 동전이랑 얘기하고 있었어. 걔가 자꾸 이겨.", "laugh")],
      opts: [
        { text: "다시 같이 가요.", if: { room: true }, to: "rejoin" },
        { text: "일행이 꽉 찼어요. 자리가 나면 부를게요.", if: { room: false } },
        { text: "조금만 더 있어 줘요." },
      ],
    },
    rejoin: { lines: [v("좋았어! 엉덩이가 쑤시던 참이야.", "laugh"), n("비스트라가 다시 일행이 되었다.")], do: [{ flag: "vistra_in" }, { join: true }] },
    timora: { lines: [v("어릴 때 광산이 무너졌어. 갱도가 둘이었는데, 아버지는 왼쪽이라 했고 나는 동전을 던졌지.", "sad"), v("오른쪽이 나왔어. 그래서 아버지를 끌고 오른쪽으로 갔고.", "smile"), v("그 뒤로 아버지는 도박을 말리지 않으셔.", "wink")], to: "camp" },
    real: { lines: [v("중요할수록 더 그래. 사람은 중요한 일일수록 자기한테 거짓말을 하거든."), v("동전은 거짓말을 못 해. 가끔 옆으로 설 뿐이지.", "smile")], to: "camp" },
    ofSurina: { lines: [v("멋있잖아! 근데 혼자 다 지려고 해. 짐꾼도 아니면서.", "laugh"), s("다 들립니다.", "shy"), v("들으라고 한 거야.", "smile")], to: "camp" },
    confess: { lines: [v("알아.", "blink"), v("알고도 앞면이라고 한 거야. 그게 내 대답이었던 거지.", "wink")], do: [{ xp: 25 }], to: "camp" },
    ofNib: { lines: [v("그치? 살려 준 운은 돌아와. 이자가 붙어서.", "smile")], to: "camp" },
  },
};

/** 니브: 다리에 화살을 맞고 버려진 고블린. */
export const nib: Scene = {
  start: [{ if: { flag: "nib_talks" }, to: "talk" }, { if: { flag: "nib_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("길가에 고블린 하나가 웅크리고 있다. 넓적다리에 상단의 화살이 박혔다. 동료들은 이 녀석을 두고 갔다."),
        g("오지 마! 물 거다! 니브 이빨 많다! …조금 남았다!"),
        s("살려 두면 동료를 부를 겁니다.", "fight", { with: "surina" }),
        v("다리가 저 꼴인데 부르긴 뭘 불러. 얘기나 들어 보자.", { with: "vistra" }),
      ],
      do: [{ flag: "nib_met" }],
      to: "ask",
    },
    again: { lines: [g("또 왔다! 니브 아무 데도 안 갔다! 못 간다!")], to: "ask" },
    ask: {
      lines: [n("고블린의 노란 눈이 당신의 손과 제 무리가 있는 쪽을 번갈아 본다. 소리를 지르면 거기까지 들릴 것이다.")],
      opts: [
        { text: "말하지 않으면 다른 쪽 다리도 같은 꼴이 될 거다.", check: { skill: "위협", dc: 11, adv: { with: "surina" }, ok: "scared", no: "scream", react: { surina: [["잘하셨습니다. 겁먹은 놈은 거짓말할 틈이 없습니다.", "fight"], ["입을 막으십시오! 어서!", "shout"]], vistra: [["무섭게도 말하네. 나까지 대답할 뻔했어.", "surprise"], ["아이고, 목청 좋은 것 봐!", "surprise"]] } } },
        { text: "화살을 뽑아 주지. 대신 이야기를 해.", check: { skill: "의학", dc: 11, adv: { with: "vistra" }, ok: "healed", no: "ouch", react: { vistra: [["그래, 아픈 데 편이 어디 있어.", "smile"], ["살살! 화살은 들어간 길로 나와야 해.", "hurt"]], surina: [["…적의 상처까지 보시는군요.", "surprise"], ["손을 물리기 전에 물러서십시오.", "fight"]] } } },
        { text: "네 대장이 널 버리라고 했다. 들었어.", check: { skill: "기만", dc: 12, ok: "bitter", no: "scream", react: { vistra: [["너 방금 그거, 진짜인 줄 알았잖아.", "wink"], ["안 속네. 대장 욕은 저희끼리만 하나 봐.", "surprise"]], surina: [["거짓말이 능숙하시군요. 기억해 두겠습니다.", "blink"], ["들켰습니다. 칼을 드십시오!", "shout"]] } } },
        { text: "숨을 낮추고, 다친 짐승을 대하듯 천천히 다가앉는다.", check: { skill: "조련", dc: 13, ok: "calm", no: "ouch", react: { vistra: [["와, 진짜로 얌전해졌어.", "surprise"], ["눈높이는 맞췄는데 말이야. 아깝다.", "sad"]], surina: [["군마를 달래는 솜씨입니다.", "smile"], ["짐승이라면 냄새부터 맡게 하셨어야지요.", "blink"]] } } },
        { text: "나도 버림받은 적이 있다. 어떤 기분인지 알아.", tag: "거리의 아이", if: { back: ["urchin", "outlander"] }, once: true, to: "calm" },
        { text: "여기서 끝내 주지. (무기를 든다)", do: [{ turn: true }] },
        { text: "내버려 둔다." },
      ],
    },
    scared: { lines: [g("말한다! 말한다! 니브 다리 하나만 있어도 된다! 아니, 둘 다 있어야 된다!")], do: [{ flag: "nib_talks" }, { xp: 25 }], to: "talk" },
    healed: { lines: [n("화살이 빠지자 고블린이 짧게 울고는, 놀란 얼굴로 제 다리를 들여다본다."), g("안 아프다. …왜?"), g("니브, 갚는다. 물어봐라.")], do: [{ flag: "nib_talks" }, { flag: "nib_healed" }, { xp: 25 }], to: "talk" },
    bitter: { lines: [g("대장이? 니브한테? 니브가 대장 밥도 데웠는데!"), g("좋다. 대장 비밀 다 말한다. 다!")], do: [{ flag: "nib_talks" }, { xp: 25 }], to: "talk" },
    calm: { lines: [n("한참 만에 고블린의 어깨가 내려앉는다."), g("…너, 안 때린다. 이상하다."), g("뭐 듣고 싶나.")], do: [{ flag: "nib_talks" }, { xp: 25 }], to: "talk" },
    ouch: { lines: [n("고블린이 몸을 홱 빼며 비명을 삼킨다. 저쪽의 웃음소리가 잠깐 끊겼다가 다시 이어진다."), g("손대지 마! 다음엔 진짜 소리친다!")], to: "ask" },
    scream: { lines: [g("대장! 대자앙! 산 놈이다! 산 놈이 여기 있다!"), n("멀리서 들리던 웃음소리가 뚝 그친다.")], do: [{ flag: "nib_dead" }, { turn: true }] },
    talk: {
      lines: [g("니브 아는 거 많다. 아무도 니브한테 안 물어봐서 그렇다.")],
      opts: [
        { text: "누가 시킨 일이지?", once: true, to: "hired" },
        { text: "상자는 어디로 갔나?", once: true, to: "box" },
        { text: "개울 쪽에 숨은 놈이 있나?", if: { not: "wilds" }, once: true, to: "creek" },
        { text: "대장은 어떻게 싸우지?", once: true, to: "boss" },
        { text: "가라. 다시는 이 길에 오지 마.", to: "free" },
        { text: "여기 얌전히 있어.", to: "stay" },
        { text: "북쪽 초소는 어떻게 지나가지?", if: { flag: "wilds" }, once: true, to: "post" },
      ],
    },
    post: { lines: [g("그릭이 지킨다. 그릭, 길세 받는다. 반짝이는 거 열 닢."), g("근데 암호 말하면 안 낸다. 암호 이거다. '이빨은 하나, 배는 여럿.' 니브가 지었다! 그릭이 지가 지었다고 한다.")], do: [{ flag: "post_word" }], to: "talk" },
    hired: { lines: [g("말 탄 사람. 얼굴 가렸다. 손에 반지, 빨간 돌. 금화 한 자루 줬다."), g("그 사람이 말했다. '상자만 멀쩡하면 된다. 나머지는 아무도 말하지 못하게 하라.'"), n("서툰 흉내인데도, 원래 말투가 얼마나 매끄러웠는지 묻어난다.")], do: [{ flag: "nib_ring" }], to: "talk" },
    box: { lines: [g("굴로 갔다. 크래그모 굴. 북쪽, 냇물 나오는 데. 상자가 울었다."), g("니브, 상자가 우는 거 처음 봤다. 그래서 구멍에 빵 넣어 줬다. 대장한테 혼났다."), s("…살아 있군요.", "surprise", { with: "surina" })], do: [{ flag: "cave" }, { flag: "surina_truth" }], to: "talk" },
    creek: { lines: [g("있다. 활 든 놈, 개울 건너 덤불. 걔 니브 돈 안 갚았다. 말해도 된다.")], do: [{ unveil: true }, { flag: "creek_known" }], to: "talk" },
    boss: { lines: [g("대장 크다. 뛰어서 내려찍는다. 그때 비켜라. 내려찍고 나면 숨찬다."), g("그리고 옆에 서지 마라. 대장, 칼 날아오면 옆에 있는 놈 잡아서 막는다. 니브 사촌, 그렇게 갔다.")], do: [{ flag: "boss_hint" }], to: "talk" },
    free: { lines: [n("고블린은 몇 걸음 절뚝이다 돌아본다."), g("니브, 이거 줬다고 말하지 마라."), n("그가 던진 주머니에는 물약 하나와 은화 몇 닢이 들어 있다. 당신네 상단의 것이다.")], do: [{ flag: "nib_free" }, { potion: 1 }, { gold: 8 }, { xp: 25 }, { leave: true }] },
    stay: { lines: [g("니브 얌전하다. 원래 얌전하다.")] },
  },
};
