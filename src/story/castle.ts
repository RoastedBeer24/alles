// 크래그모 성의 사람과 물건 (docs/act1/castle.md). 왕과 심부름꾼은 갈라진 틈을 사이에 두고 흥정 중이고, 로완은 그 값이다.
// 누구부터 만나든, 누가 먼저 죽든 이어져야 한다. 말은 "무엇을 아는가"와 "누가 남아 있는가"로만 갈린다.
//
// 왕은 스스로를 "짐"이라 부른다. 상단의 짐, 짐짝 같은 짐과 자꾸 겹치는 것은 일부러다.

import { CALL } from "./mine-callers";
import { n, voice } from "./say";
import type { Effect, Scene } from "./types";
import { PART, partings } from "./wilds-pals";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista");
const ro = voice("rowan"), gu = voice("gureum"), ur = voice("urg"), va = voice("valen"), ha = voice("hanel"), ko = voice("kol"), is = voice("isra"), de = voice("den");
const zr = voice("zra"), vo = voice("vog"), ti = voice("tik"), pe = voice("pella"), ot = voice("otto"), ad = voice("adan");

/** 정문이 손님으로 들여보냈다: 왕의 고블린들이 모른 척한다. 맵의 works.guests와 같은 무리들이다. */
const GUEST: Effect[] = ["gate", "yard", "winch", "barracks", "kennel", "crown", "chapel"].map((b) => ({ flag: `pact_${b}` }));
/** 두 패가 붙었다. 왕이 다리를 내리게 한다. */
const FEUD: Effect[] = [{ flag: "feud" }, { flag: "bridge_down" }, { xp: 150 }];
/** 심부름꾼의 품에서 나오는 것. */
const ORDERS = [
  n("반지에는 봉랍과 같은 문양이 새겨져 있다. 편지는 짧고, 이번에도 이름이 없다."),
  n("'살아 있는 채로. 다치면 값을 깎는다. 진짜인지 아닌지는 파도 메아리의 문이 가려 줄 것이다.'"),
  n("'문이 열리면 왕이 생긴다. 열리지 않으면, 처음부터 아무도 없었던 것이다.'"),
];
const ORDERED: Effect[] = [{ flag: "noble_ring" }, { flag: "saw_orders" }, { flag: "mine_door" }, { flag: "noble_hint" }, { flag: "hired_blades" }];

// ---- 정문

export const vog: Scene = {
  start: [{ if: { flag: "pact_gate" }, to: "guest" }, { if: { flag: "vog_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("문루의 그늘에서 고블린 하나가 걸어 나온다. 투구가 너무 커서, 고개를 돌리면 투구는 반 박자 늦게 따라 돈다."),
        vo("서라. 크래그모 성이다. 왕의 성이다. 보그는 졸지 않았다.", "fight"),
        n("졸았느냐고 물은 사람은 없다. 고개를 들어 보니, 문 위의 그물에 돌무더기가 매달려 있다."),
      ],
      do: [{ flag: "vog_met" }],
      to: "ask",
    },
    again: { lines: [vo("또 왔다. 보그는 이번에도 졸지 않았다.", "blink")], to: "ask" },
    guest: { lines: [vo("들어가라. 다리는 왕의 것이다. 늑대도 왕의 것이다. 만지면 값을 낸다.")] },
    ask: {
      lines: [vo("용건을 말한다. 없으면 돌을 맞는다.")],
      opts: [
        { text: "네버윈터에서 왔다. 먼저 온 심부름꾼의 일행이다.", check: { skill: "기만", dc: 13, adv: { flag: "noble_hint" }, ok: "envoy", no: "count", react: { callista: [["턱을 드는 각도까지 완벽했어. 귀족은 문지기를 안 보거든.", "smile"], ["사투리가 샜어, 자기.", "blink"]], surina: [["…거짓말을 이렇게 바르게 서서 하실 줄은.", "surprise"], ["위를 조심하십시오. 돌입니다.", "fight"]], cora: [["통했다. 나 표정 관리 됐어?", "wink"], ["저 투구, 우리 말 다 안 들렸을 수도 있어.", "blink"]] } } },
        { text: "붉은 돌이 박힌 반지를 내밀어 보인다.", if: { flag: "hester_ring" }, to: "ring" },
        { text: "사과 깎는 분이 보냈다.", if: { flag: "apple_word" }, to: "apple" },
        { text: "소굴에서 왔다. 새 두목 모크가 셈을 보낸다.", if: { flag: "mok_paid", not: "mok_dead" }, to: "mok" },
        { text: "새 금화 열 닢. 우린 여기 온 적 없다.", if: { gold: 10 }, do: [{ gold: -10 }], to: "bribe" },
        { text: "구르즈가 어떻게 되었는지 듣고 싶나?", if: { flag: "gurz_dead" }, check: { skill: "위협", dc: 14, ok: "scared", no: "count", react: { surina: [["소식만으로 문을 여셨습니다.", "smile"], ["대열을 맞추십시오.", "fight"]], vistra: [["방금 침 삼키는 소리 들었어?", "laugh"], ["아, 저 투구 속은 텅 비었나 봐.", "shout"]] } } },
        { text: "무기를 든다.", do: [{ turn: true }] },
        { text: "길을 잘못 들었다." },
      ],
    },
    envoy: { lines: [vo("향냄새가 안 난다. …그래도 심부름꾼은 늘 늦게 하나씩 더 온다. 짜증 나는 얼굴로 온다. 그 얼굴이다.", "blink"), vo("들어가라. 왕이 먼저다. 다리 건너는 그다음이다.")], do: [...GUEST, { flag: "castle_guest" }, { xp: 75 }] },
    ring: { lines: [n("고블린은 반지보다 먼저, 반지를 든 손을 본다. 손가락이 다 있는지 세는 눈이다."), vo("그거다. 봉랍에 찍는 그거다.", "surprise"), vo("보그는 아무것도 안 물었다. 들어가라. 왕께는 보그가 잘 봤다고 말해라.", "sad")], do: [...GUEST, { flag: "castle_guest" }, { xp: 75 }] },
    apple: { lines: [n("투구가 똑바로 선다. 이번에는 머리와 동시에."), vo("사과. 사과 깎는 사람. 말에서 안 내리는 사람.", "surprise"), vo("보그는 아무것도 안 물었다. 들어가라. 빨리 들어가라.", "sad")], do: [...GUEST, { flag: "castle_guest" }, { xp: 50 }] },
    mok: { lines: [vo("모크가 두목? 셈하는 모크가?", "surprise"), n("보그가 손가락으로 무언가를 세어 보다가 그만둔다."), vo("그러면 이제 몫이 맞겠다. 들어가라. 왕께 말해라. 보그 몫도 모자랐다고 말해라.", "smile")], do: [...GUEST, { flag: "castle_guest" }, { flag: "mok_word" }, { xp: 75 }] },
    bribe: { lines: [n("보그가 금화를 깨물고, 횃불에 비춰 보고, 투구 속에 넣는다. 투구에서 짤랑 소리가 난다."), vo("보그는 졸았다. 아무도 못 봤다.", "wink")], do: [...GUEST, { flag: "castle_guest" }] },
    scared: { lines: [vo("죽었나. 구르즈가. 너희가?", "surprise"), n("투구가 이쪽의 수를 센다. 다시 센다."), vo("보그는… 뒷간에 가는 중이었다. 문은 원래 열려 있었다.", "sad")], do: [...GUEST, { flag: "castle_guest" }, { xp: 75 }] },
    count: { lines: [vo("거짓말이다! 보그는 거짓말을 안다. 매일 한다!", "shout")], do: [{ turn: true }] },
  },
};

/** 정문 위의 돌 그물에 묶인 밧줄. */
export const rockrope: Scene = {
  title: "돌 그물의 밧줄",
  start: [{ if: { flag: "rocks_fell" }, to: "cut" }, { if: { flag: "rope_tied" }, to: "tied2" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("문 위의 그물을 붙든 밧줄이다. 매듭 하나에 수레 한 대 치의 돌이 매달려 있다. 밧줄 옆에는 도끼가 친절하게 놓여 있다.")],
      opts: [
        { text: "밧줄을 끊는다.", to: "cut" },
        { text: "밧줄을 다시 묶어 둔다. 쉽게 풀리지 않게.", check: { skill: "손재주", dc: 12, ok: "tied", no: "slip", react: { cora: [["저 매듭은 나도 못 풀겠다. 칭찬이야.", "smile"], ["뛰어! 뛰어!", "shout"]], surina: [["나갈 때를 생각하셨군요. 옳습니다.", "calm"], ["물러서십시오!", "shout"]] } } },
        { text: "건드리지 않는다." },
      ],
    },
    cut: { lines: [n("도끼질 한 번. 밧줄이 뱀처럼 튀어 오른다.")], do: [{ flag: "rocks_fell" }] },
    slip: { lines: [n("매듭이 손안에서 미끄러진다. 위에서, 무언가가 한숨을 쉰다.")], do: [{ flag: "rocks_fell" }] },
    tied: { lines: [n("누가 급히 이 밧줄을 끊으려 들면, 도끼가 두 자루는 있어야 할 것이다.")], do: [{ flag: "rope_tied" }, { gone: "gate" }, { xp: 50 }], to: "tied2" },
    tied2: { lines: [n("문루의 고블린들이 서로 쳐다본다. 돌을 못 떨어뜨리니 문 지키는 재미도 없어진 모양이다. 하나씩 슬그머니 자리를 뜬다.")] },
  },
};

// ---- 바깥뜰

export const tik: Scene = {
  start: [{ if: { flag: "tik_won" }, to: "friend" }, { if: { not: "pact_yard" }, to: "alarm" }, { if: { flag: "tik_met" }, to: "again" }, { to: "meet" }],
  beats: {
    alarm: { lines: [ti("누, 누구냐! 틱은 판돈 다 잃었다! 가져갈 것 없다!", "surprise")], do: [{ turn: true }] },
    meet: {
      lines: [
        n("모닥불가에서 고블린 셋이 노름을 하고 있다. 가장 작은 하나는 신발이 없다. 방금까지는 있었던 듯하다."),
        ti("손님이다. 돈 있는 손님인가? 틱은 돈 있는 손님을 좋아한다.", "smile"),
        ti("내기는 이거다. 왕이 이기나, 냄새나는 심부름꾼이 이기나. 다들 왕에게 걸었다. 그래서 아무도 못 딴다.", "sad"),
      ],
      do: [{ flag: "tik_met" }],
      to: "ask",
    },
    again: { lines: [ti("왔다. 판은 아직 있다. 신발은 없다.", "blink")], to: "ask" },
    friend: { lines: [ti("틱의 행운이 왔다. 다리는 도르래 옆 손잡이다. 막사는 밖에서 걸린다. 틱은 아무 말도 안 했다.", "wink")] },
    ask: {
      lines: [ti("걸래?")],
      opts: [
        { text: "손가락뼈로 한 판. 다섯 닢.", if: { gold: 5, not: "tik_won" }, check: { skill: "손재주", dc: 12, adv: { with: "cora" }, ok: "win", no: "lose", react: { cora: [["손목이 예쁘게 꺾였어. 나한테 배웠지?", "wink"], ["아깝다. 소매에 하나 더 있었는데.", "blink"]], vistra: [["티모라시여, 고블린 노름판에도 오시는군요!", "laugh"], ["괜찮아, 행운은 도는 거야. 원래 그래.", "smile"]] } } },
        { text: "왕과 심부름꾼은 왜 싸우지?", once: true, to: "why" },
        { text: "성 안의 이야기를 들려줘.", if: { gold: 5 }, once: true, do: [{ gold: -5 }], to: "talk" },
        { text: "다음에." },
        { text: "뼈 말고 숨을 걸지. 누가 오래 참나.", tag: "몽크", if: { cls: ["monk"], not: "tik_won" }, once: true, to: "breath", up: true },
      ],
    },
    win: { lines: [n("뼈 셋이 나란히 선다. 고블린들이 숨을 들이쉰다."), ti("서, 섰다! 뼈가 섰다!", "surprise"), ti("손님은 운이 있다. 운 있는 놈한테는 붙는 거다. 틱 할머니가 그랬다. 할머니는 못 붙어서 죽었다.", "smile")], do: [{ gold: 12 }, { flag: "tik_won" }, { xp: 50 }], to: "friend" },
    lose: { lines: [ti("틱이 이겼다! 신발값이다!", "laugh")], do: [{ gold: -5 }], to: "ask" },
    why: { lines: [ti("삼백 닢이다. 절반은 받았다. 절반은 심부름꾼이 들고 왔다. 그런데 왕이 삼백을 더 달라고 했다."), ti("심부름꾼은 다리 건너에 있다. 여자도 다리 건너에 있다. 다리는 왕한테 있다. 그래서 다들 서 있다. 사흘째다.", "blink")], do: [{ flag: "castle_deadlock" }, { xp: 25 }], to: "ask" },
    talk: { lines: [ti("서쪽 둥근 탑에는 못 간다. 부엉이 머리 달린 곰이 있다. 왕이 키우려다 셋이 먹혔다."), ti("막사 놈들은 교대만 기다린다. 문은 밖에서 걸린다. 틱이 한번 걸었다가 맞았다."), ti("밤에 여자가 자면 촛불이 켜진다. 아무도 안 켰는데. 그래서 즈라는 안 잔다.", "surprise")], do: [{ flag: "yard_hint" }, { flag: "rowan_fire" }, { xp: 25 }], to: "ask" },
    breath: { lines: [ti("숨? 숨은 공짜다. 공짜를 걸면 틱은 손해가 없다!", "smile"), n("열을 세기 전에 고블린 셋의 얼굴이 차례로 부푼다. 당신은 백까지 세고 눈을 뜬다."), ti("손님은 물고기다! 할머니가 물고기한테는 붙으라고 했다!", "surprise")], do: [{ flag: "tik_won" }, { xp: 50 }], to: "friend" },
  },
};

export const barrackbar: Scene = {
  title: "막사의 빗장",
  start: [{ if: { flag: "barracks_shut" }, to: "shut" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("막사의 문은 밖으로 열리고, 걸쇠도 밖에 있다. 병사보다 죄수가 많던 시절에 단 문을 지금 주인이 그대로 쓴다."), n("안에서는 코 고는 소리와, 코 고는 소리를 탓하는 소리가 난다.", { not: "beat_barracks" })],
      opts: [{ text: "빗장을 건다.", to: "bar" }, { text: "내버려 둔다." }],
    },
    bar: { lines: [n("빗장이 제자리를 찾아 들어간다. 소리는 거의 나지 않았다. 안에서는 아무도 모른다. 아직은.")], do: [{ flag: "barracks_shut" }, { xp: 50 }] },
    shut: { lines: [n("빗장은 단단히 걸려 있다.")], opts: [{ text: "빗장을 푼다.", do: [{ clear: "barracks_shut" }] }, { text: "그대로 둔다." }] },
  },
};

export const winch: Scene = {
  title: "다리의 도르래",
  start: [{ if: { flag: "bridge_down" }, to: "down" }, { to: "up" }],
  beats: {
    up: {
      lines: [n("들어 올린 다리가 틈의 이쪽 끝에 서 있다. 사슬 두 줄이 도르래에 감겨 있고, 손잡이는 왕의 고블린들 손때로 반질반질하다."), va("이보시오! 거기 새로 온 분들! 그걸 내려 주면 사례하겠소!", { here: "valen", not: ["valen_met", "feud"] })],
      opts: [
        { text: "다리를 내린다.", to: "lower" },
        { text: "그대로 둔다." },
      ],
    },
    lower: { lines: [n("사슬이 풀린다. 다리가 천천히 눕는다. 삐걱거리는 소리가 틈의 바닥까지 내려갔다가 되돌아온다. 성 전체가 그 소리를 들었을 것이다.")], do: [{ flag: "bridge_down" }] },
    down: { lines: [n("다리는 내려가 있다. 북쪽과 남쪽이 사흘 만에 이어졌다.")], opts: [{ text: "다리를 올린다.", if: { not: "feud" }, do: [{ clear: "bridge_down" }] }, { text: "그대로 둔다." }] },
  },
};

export const beastden: Scene = {
  title: "짐승의 탑",
  start: [{ if: { flag: "beast_out" }, to: "bare" }, { if: { flag: "pact_beast" }, to: "calm2" }, { to: "open" }],
  beats: {
    bare: { lines: [n("문은 경첩째 떨어져 있다. 안에는 깃털과 뼈, 그리고 넓은 침묵.")] },
    calm2: { lines: [n("문 저쪽에서 무거운 숨소리가 이쪽의 숨에 맞춰 느려진다.")], opts: [{ text: "문을 연다. '가. 다 네 거야.'", to: "loose" }, { text: "아직은 두고 간다." }] },
    open: {
      lines: [n("쇠를 덧댄 문이다. 틈으로 손바닥만 한 깃털이 하나 날아 나온다. 이어서 숨소리가 들린다. 문 저편의 무언가는 벌써 이쪽을 알아챘다.")],
      opts: [
        { text: "고기를 틈으로 밀어 넣고 낮게 달랜다.", if: { meat: 1 }, do: [{ meat: -1 }], check: { skill: "조련", dc: 14, adv: { cls: ["ranger", "druid"] }, ok: "calm", no: "snap", react: { naivara: [["숨이 낮아졌다. 네 냄새를 외웠다.", "smile"], ["아직 우리를 먹이로 본다.", "calm"]], vistra: [["방금 저거 골골거렸어. 곰인데!", "surprise"], ["손가락 세어 봐. 다섯 개 맞지?", "surprise"]], gureum: [["짐승도 숨으로 말합니다.", "smile"], ["배고픔에는 경전이 듣지 않습니다.", "calm"]] } } },
        { text: "빗장을 뽑고, 비켜선다.", to: "loose" },
        { text: "문에서 물러난다." },
      ],
    },
    calm: {
      lines: [n("커다란 부리가 고기를 아주 조심스럽게 받아 간다. 잠시 뒤 문 저쪽에서 무거운 것이 기대앉는 소리가 난다. 문이 이쪽으로 조금 휜다."), n("이 짐승은 이제 당신을 물지 않을 것이다. 다른 사람들까지 봐줄지는 모를 일이다.")],
      do: [{ flag: "pact_beast" }, { xp: 75 }],
      opts: [{ text: "문을 연다. '가. 다 네 거야.'", to: "loose" }, { text: "아직은 두고 간다." }],
    },
    snap: { lines: [n("부리가 닫힌다. 고기와, 고기를 들었던 자리의 공기를 함께 문다. 손은 간발의 차이로 아직 붙어 있다.")] },
    loose: { lines: [n("빗장이 떨어진다. 한순간 아무 일도 없다. 그러고는 문이 경첩째 뜯겨 나간다.")], do: [{ flag: "beast_out" }, { xp: 50 }] },
  },
};

export const catapult: Scene = {
  title: "옛 투석기",
  start: [{ if: { flag: ["shot_hall", "shot_north", "shot_gate"] }, to: "empty" }, { to: "open" }],
  beats: {
    empty: { lines: [n("돌이 떨어졌다. 투석기는 할 일을 마친 늙은이처럼 앉아 있다.")] },
    open: {
      lines: [n("성을 지을 때부터 있던 투석기다. 팔은 멀쩡하고, 줄은 누군가 최근에 새로 감았다. 곁에 사람 머리통만 한 돌이 몇 개 쌓여 있다."), n("받침에 옛 주인이 새긴 눈금이 있다. 북쪽 안뜰, 큰 홀, 정문. 자기 성을 겨누는 눈금이다. 성이란 빼앗길 수도 있는 것이니까.")],
      opts: [
        { text: "북쪽 안뜰을 겨눈다.", if: { here: "valen", not: ["shot_north", "feud", "urg_dead"] }, to: "provoke" },
        { text: "북쪽 안뜰을 겨눈다.", if: { none: "valen", not: "shot_north" }, to: "north" },
        { text: "북쪽 안뜰을 겨눈다.", if: { here: "valen", flag: "feud", not: "shot_north" }, to: "north" },
        { text: "북쪽 안뜰을 겨눈다.", if: { here: "valen", flag: "urg_dead", not: ["shot_north", "feud"] }, to: "north" },
        { text: "왕의 홀을 겨눈다.", if: { not: "shot_hall" }, to: "hall" },
        { text: "정문을 겨눈다.", if: { not: "shot_gate" }, to: "gate" },
        { text: "그만둔다." },
      ],
    },
    gate: { lines: [n("팔이 허공을 때린다. 돌은 성벽 위를 넘어, 제 문을 지키던 자들의 머리 위로 돌아온다.")], do: [{ flag: "shot_gate" }, { xp: 25 }] },
    hall: { lines: [n("왕의 홀에는 지붕이 없다. 왕은 그것을 늘 아쉬워했다. 이제 더 아쉬워할 것이다.")], do: [{ flag: "shot_hall" }, { xp: 25 }] },
    north: { lines: [n("돌이 틈을 건넌다. 잠시 뒤, 북쪽 안뜰에서 비명과 욕설이 번갈아 들린다."), n("돌은 왕의 땅에서 날아왔다. 그쪽 사람들이 아는 건 그뿐이고, 그거면 충분하다.", { here: "valen", not: ["feud", "urg_dead"] })], do: [{ flag: "shot_north" }, { xp: 25 }] },
    provoke: { lines: [n("돌이 틈을 건넌다. 잠시 뒤, 북쪽 안뜰에서 비명과 욕설이 번갈아 들린다."), n("돌은 왕의 땅에서 날아왔다. 그쪽 사람들이 아는 건 그뿐이고, 그거면 충분하다.")], do: [{ flag: "shot_north" }, { xp: 25 }], to: "spark" },
    spark: { lines: [va("왕이라는 작자가 끝내! 하넬! 다리로 가시오!", "shout", { here: "valen", not: "feud" }), ur("짐이 안 쐈다! …짐이 안 쐈는데 화를 내? 그럼 쏜 걸로 하지!", "shout", { here: "urg", not: "feud" }), n("돌 하나가 사흘 치의 흥정을 끝냈다.", { here: "urg", not: "feud" })], do: FEUD },
  },
};

// ---- 왕

export const urg: Scene = {
  start: [
    { if: { at: "mine" }, to: "mine" },
    { if: { flag: "feud_king", not: "urg_end" }, to: "won" },
    { if: { flag: ["rowan_in", "urg_deal"] }, to: "leaving" },
    { if: { flag: "rowan_in", not: "urg_seen" }, to: "caught" },
    { if: { flag: "urg_end" }, to: "bye" },
    { if: { not: "pact_crown" }, to: "alarm" },
    { if: { flag: "urg_deal" }, to: "dealt" },
    { if: { flag: "urg_met" }, to: "again" },
    { to: "meet" },
  ],
  beats: {
    ...CALL.urg,
    alarm: { lines: [ur("부르지 않은 손님이군. 짐은 손님을 부른 적이 없다.", "fight")], do: [{ turn: true }] },
    meet: {
      lines: [
        n("지붕 없는 홀의 끝에 의자가 있고, 의자에 버그베어가 있다. 구르즈보다 머리 하나가 더 크다. 이마에 얹은 관은 통에서 뜯어낸 쇠테다. 비뚤지 않게 쓰는 데 꽤 공을 들였다."),
        ur("가까이. 짐은 멀리 있는 자와는 말하지 않는다."),
        ur("왕은 스스로를 '짐'이라고 한다더군. 상단 놈 하나가 알려 줬다. 좋은 말이다. 그러니 상단의 짐은 짐의 짐이고, 짐의 짐은 짐이 정한 값에 판다.", "smile"),
        n("호위 하나가 웃어야 하는지 망설인다.", { here: "urg" }),
        s("…저 말을 끝까지 듣는 것도 훈련이겠지요.", "blink", { with: "surina" }),
        k("세상에. 말장난하는 폭군이라니. 제일 위험한 부류야.", "surprise", { with: "callista" }),
      ],
      do: [{ flag: "urg_met" }, { flag: "castle_deadlock" }],
      to: "ask",
    },
    again: { lines: [ur("또 왔군. 짐은 바쁘지 않다. 바쁘지 않은 것이 왕이다.")], to: "ask" },
    ask: {
      lines: [ur("말해라. 값부터.")],
      opts: [
        { text: "로완을 사겠다. 백오십 닢.", if: { gold: 150, not: ["rowan_saved", "rowan_given", "rowan_dead"] }, do: [{ gold: -150 }], to: "sold" },
        { text: "값을 깎아 보자. 심부름꾼은 사흘째 한 닢도 더 내지 않았다.", if: { not: ["rowan_saved", "rowan_given", "rowan_dead"] }, check: { skill: "설득", dc: 13, adv: { flag: "urg_pleased" }, ok: "cheap", no: "insult", react: { cora: [["왕이랑 흥정해서 깎았어. 이건 어디 가서 말해도 안 믿을걸.", "laugh"], ["너무 깎았나 봐. 귀가 뒤로 갔어.", "surprise"]], callista: [["저 어깨 봐. 팔고 싶어서 안달이야.", "smile"], ["왕의 자존심은 정가야, 자기.", "blink"]] } } },
        { text: "전하의 관이 참으로 바르게 놓였습니다.", if: { not: "urg_pleased" }, check: { skill: "설득", dc: 11, adv: { back: ["noble"] }, ok: "pleased", no: "mock", react: { callista: [["대사 좋고, 허리 각도 좋고.", "smile"], ["비웃은 거 티 났어.", "blink"]], vistra: [["나 지금 진지한 얼굴이야? 진지한 얼굴 맞지?", "shy"], ["웃음이 나와 버렸어. 미안!", "surprise"]] } } },
        { text: "심부름꾼은 오늘 밤 로완을 데리고 뒤로 빠져나갈 셈입니다.", if: { here: "valen", not: "feud" }, check: { skill: "기만", dc: 14, adv: { flag: "saw_orders" }, ok: "feud", no: "doubt", react: { surina: [["서로 베게 두는 것도 전술입니다. 마음에 들지는 않습니다.", "calm"], ["들켰습니다. 물러설 곳부터 보십시오.", "fight"]], cora: [["방금 전쟁 하나 시작했지, 우리?", "surprise"], ["그 얼굴로는 물도 못 팔아.", "blink"]] } } },
        { text: "구르즈는 이제 두목이 아닙니다. 모크가 새 두목이고, 이제 셈이 맞습니다.", if: { flag: ["gurz_dead", "mok_paid"] }, once: true, to: "mok" },
        { text: "구르즈는 끝났다. 우리가 그랬다.", if: { flag: "gurz_dead", not: "mok_paid" }, once: true, check: { skill: "위협", dc: 15, ok: "weigh", no: "laugh", react: { surina: [["왕이 의자를 고쳐 앉았습니다. 통했습니다.", "calm"], ["저자는 겁먹지 않습니다.", "fight"]], naivara: [["땀 냄새가 바뀌었다.", "calm"], ["…맹수는 소문을 무서워하지 않는다.", "calm"]] } } },
        { text: "왕이라면 직접 겨뤄 보시지. 일대일로.", to: "duel" },
        { text: "물러가겠습니다." },
        { text: "우리 고향의 왕은 맨 앞에서 뛰었는데.", tag: "바바리안", if: { cls: ["barbarian"], not: "urg_pleased" }, once: true, to: "front", up: true },
      ],
    },
    pleased: { lines: [n("왕의 손이 저도 모르게 관으로 올라간다."), ur("…보이나. 매일 아침 물통에 비춰 보고 쓴다. 아무도 말해 주지 않았다.", "shy"), ur("너는 눈이 있다. 눈 있는 자에게는 값을 다르게 부른다.", "smile")], do: [{ flag: "urg_pleased" }, { xp: 50 }], to: "ask" },
    mock: { lines: [n("왕의 손이 관으로 올라갔다가, 당신의 입꼬리를 보고 멈춘다."), ur("짐은 웃음소리를 구별한다. 이번은 못 들은 것으로 한다.", "fight")], to: "ask" },
    cheap: { lines: [ur("…육십. 그리고 다리는 너희가 내려라. 짐의 병사는 심부름꾼의 석궁을 싫어한다."), ur("여자가 다리를 건너 이리로 오면, 나머지는 짐이 모르는 일이다.")], do: [{ flag: "urg_cheap" }], opts: [{ text: "육십 닢을 낸다.", if: { gold: 60 }, do: [{ gold: -60 }], to: "sold" }, { text: "생각해 보겠습니다." }] },
    insult: { lines: [ur("깎는다고? 짐은 왕이다. 순무가 아니다.", "fight")], to: "ask" },
    sold: {
      lines: [ur("팔렸다. 짐은 약속을 지킨다. 돈을 더 주는 자가 나타나지 않는 한.", "smile"), ur("다리를 건너라. 심부름꾼이 뭐라고 하거든 왕이 허락했다고 해라. 그자가 싫어할 것이다. 짐은 그게 좋다."), n("호위 하나가 도르래 쪽으로 소리를 지른다. 멀리서 사슬이 풀린다.")],
      do: [{ flag: "urg_deal" }, { flag: "bridge_down" }, { xp: 150 }],
    },
    dealt: { lines: [ur("다리는 내려가 있다. 짐은 기다리는 것을 싫어하지만, 잘한다.")] },
    mok: { lines: [ur("모크. 셈하는 그 녀석."), n("왕은 오래 생각한다. 손가락 네 개를 접었다가 하나를 도로 편다."), ur("구르즈가 보낸 몫에는 늘 이빨 자국이 있었다. 모크는 물지 않는다. 좋은 소식이다. 좋은 소식에는 값을 친다.", "smile")], do: [{ flag: "urg_pleased" }, { flag: "urg_cheap" }, { xp: 75 }], to: "cheap" },
    weigh: { lines: [n("왕이 처음으로 당신의 무기를 본다. 그다음 문을, 그다음 호위의 수를."), ur("구르즈는 멍청했지만 튼튼했다. …그 여자는 짐의 밥만 축낸다. 가져가라. 짐은 사흘째 지겨웠다."), ur("대신 이 성에서 있었던 일은, 왕이 너그러웠던 것으로 한다.", "fight")], do: [{ flag: "urg_deal" }, { flag: "bridge_down" }, { xp: 150 }] },
    laugh: { lines: [ur("구르즈를 눕혔다고? 짐도 두 번 눕힐 뻔했다. 자랑은 줄을 서서 해라.", "laugh")], to: "ask" },
    doubt: { lines: [ur("그자가? 신발에 진흙 묻는 것도 싫어하는 자가? 짐은 왕이지 바보가 아니다.", "blink")], to: "ask" },
    feud: { lines: [n("왕의 귀가 천천히 눕는다."), ur("뒤로. 짐의 성에서. 짐의 뒤로."), ur("다리를 내려라! 막사를 깨워라! 짐이 친히 건너가겠다!", "shout"), n("홀이 비는 데는 숨 몇 번이면 충분했다.")], do: FEUD },
    duel: {
      lines: [ur("일대일.", "surprise"), n("호위들이 서로를 본다. 왕이 아주 천천히 일어선다. 의자가 안도하는 소리를 낸다."), ur("이 관은 그렇게 얻었다. 모두 물러나라. 짐의 손님이다.", "smile")],
      opts: [{ text: "무기를 든다.", do: [{ flag: "urg_duel" }, { gone: "crown" }, { turn: true }] }, { text: "말이 그렇다는 겁니다.", to: "coward" }],
    },
    coward: { lines: [ur("짐은 앉았다 일어서는 것을 싫어한다. 두 번은 없다.", "fight")] },
    caught: {
      lines: [n("왕의 눈이 당신을 지나, 그 뒤의 로완에게 가서 멈춘다."), ur("짐의 짐이 걸어 다니는군.", "surprise"), ro("한 번만 더 짐이라고 해 봐.", "fight", { with: "rowan" })],
      do: [{ flag: "urg_seen" }],
      opts: [
        { text: "육십 닢을 놓는다. '이제 값은 치렀다.'", if: { gold: 60 }, do: [{ gold: -60 }], to: "paid" },
        { text: "비켜라. 이 사람 손끝을 잘 보고.", check: { skill: "위협", dc: 13, adv: { with: "rowan" }, ok: "flame", no: "alarm", react: { rowan: [["…안 켰어. 그냥 손만 들었어. 진짜야.", "shy"], ["물러서. 이번엔 진짜 뜨거워.", "fight"]], gureum: [["불은 켜지지 않은 채로도 일을 합니다.", "calm"], ["로완, 내 뒤로.", "fight"]] } } },
        { text: "무기를 든다.", do: [{ turn: true }] },
      ],
    },
    paid: { lines: [ur("…값을 치르고 데려가는 도둑은 처음이다. 마음에 든다. 가라.", "smile")], do: [{ flag: "urg_deal" }, { flag: "urg_end" }, { xp: 100 }] },
    flame: { lines: [n("홀의 화톳불이 한 뼘쯤 높아진다. 바람은 없었다."), ur("가라. 짐은 못 봤다. 왕은 볼 것을 고른다.", "sad")], do: [{ flag: "urg_deal" }, { flag: "urg_end" }, { xp: 125 }] },
    leaving: { lines: [ur("그 여자다. 걸어서 나가는군. 상자에 담겨 왔는데."), ro("다음엔 네가 담겨 봐. 두 밤이면 돼.", "fight", { with: "rowan" }), ur("하! 가라. 짐의 마음이 바뀌기 전에.", "laugh")], do: [{ flag: "urg_end" }] },
    won: {
      lines: [n("왕은 피를 흘리고 있다. 관은 비뚤어졌는데, 아무도 그걸 말해 주지 않는다."), ur("심부름꾼은 이제 심부름을 하지 않는다. 그자의 금화도 짐의 것이다. 나머지 절반이다. 셈이 맞는다."), ur("여자는… 사 갈 사람이 없어졌군. 가져가라. 왕은 남는 것을 나누어 준다.", "blink")],
      do: [{ flag: "urg_deal" }, { flag: "urg_end" }, { flag: "bridge_down" }, { xp: 100 }],
      opts: [{ text: "관이 비뚤어졌습니다.", to: "crown" }, { text: "지금이 가장 약할 때다. (무기를 든다)", do: [{ turn: true }] }, { text: "그럼 이만." }],
    },
    crown: { lines: [n("왕이 관을 고쳐 쓴다. 한참을 그러고 있다."), ur("…고맙다. 가라. 짐이 그런 말을 했다고는 하지 마라.", "shy")], do: [{ gold: 30 }] },
    bye: { lines: [ur("성은 짐의 것이다. 조용한 성이다. 마침내.")] },
    front: { lines: [n("호위들이 일제히 천장을 본다. 천장은 없다."), ur("…짐도 뛰었다. 젊을 때. 앞에서 뛰던 놈은 다 죽었고, 뒤에서 본 놈이 의자에 앉았다."), ur("마음에 안 드는 말이다. 하지만 짐에게 그런 말을 하는 놈도 오랜만이다.", "smile")], do: [{ flag: "urg_pleased" }, { xp: 50 }], to: "ask" },
  },
};

export const kingcoffer: Scene = {
  title: "왕의 궤짝",
  start: [{ if: { flag: "king_gold" }, to: "empty" }, { if: { here: "urg" }, to: "watched" }, { to: "open" }],
  beats: {
    watched: { lines: [n("왕의 궤짝이다. 왕이 보고 있다. 왕의 손은 의자 팔걸이에 있고, 도끼는 팔걸이에 기대어 있다.")] },
    open: {
      lines: [n("궤짝 안은 뜻밖에 가지런하다. 새 금화를 열 닢씩 천으로 묶었다. 묶음마다 이름이 있다. 막사 지붕, 겨울 밀, 북쪽 우물."), n("왕은 정말로 나라 살림을 해 보려던 모양이다.")],
      do: [{ flag: "king_gold" }],
      opts: [
        { text: "모두 챙긴다.", do: [{ gold: 70 }, { potion: 1 }, { xp: 25 }], to: "took" },
        { text: "절반만 챙긴다. 겨울은 누구에게나 온다.", do: [{ gold: 35 }, { potion: 1 }, { xp: 50 }], to: "half" },
      ],
    },
    took: { lines: [n("묶음을 풀자 이름들은 그냥 천 쪼가리가 된다.")] },
    half: { lines: [n("'겨울 밀'은 두고 간다. 누가 이 궤짝을 열든, 겨울은 한 번 덜 춥다."), v("너 지금 되게 마음에 들었어. 말해 두는 거야.", "smile", { with: "vistra" })] },
    empty: { lines: [n("비운 궤짝 바닥에 서툰 글씨가 있다. '왕국 살림.'")] },
  },
};

// ---- 부엌

export const pella: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { flag: "pella_met" }, to: "again" }, { to: "meet" }],
  beats: {
    // ---- 판달린의 여관에서
    home: {
      lines: [
        pe("왔네! 앉아, 앉아! 손은 씻었고? 국자는 그대로인데 솥이 바뀌었어. 이 솥은 물이 안 새.", "laugh"),
        pe("힐데가 그러더라. 품삯은 얼마나 받고 싶으냐고. 달포 만에 처음 듣는 말이라, 대답을 못 했지 뭐야.", "sad"),
      ],
      opts: [
        { text: "한 그릇 주세요.", if: { not: "pella_bowl" }, do: [{ flag: "pella_bowl" }, { heal: true }, { food: 2, what: "stew" }], to: "bowl" },
        { text: "잘 지내는 걸 보니 좋네요." },
      ],
    },
    bowl: { lines: [n("스튜는 뜨겁고, 짜고, 고기가 들어 있다. 두 단지는 싸 준다. 거절해 보았지만 국자가 이긴다."), pe("성에서 끓이던 것하고 똑같은 스튜야. 똑같은데, 이상하게 맛있네.", "smile")] },
    meet: {
      lines: [
        n("앞치마를 두른 여자가 국자를 칼처럼 겨누다가, 이쪽 얼굴을 보고 내린다."),
        pe("사람이네. 아이고, 사람이야. 오토, 사람이야!", "surprise"),
        pe("펠라야. 판달린 가는 길에 잡혔지. 달포는 됐나. 고블린은 요리사는 안 죽이더라고. 저희끼리는 물도 태우니까.", "smile"),
      ],
      do: [{ flag: "pella_met" }],
      to: "ask",
    },
    again: { lines: [pe("왔구먼. 거기 서 있지 말고 솥 뒤로 와. 문에서 안 보이게.")], to: "ask" },
    ask: {
      lines: [pe("얼른 말해. 저녁 나를 때가 다 됐어.")],
      opts: [
        { text: "탑에도 음식을 나르나요?", if: { not: "apron" }, to: "tray" },
        { text: "탑의 사람은 어떤가요?", once: true, to: "girl" },
        { text: "솥에 뭘 좀 넣어도 될까요?", if: { not: ["stew_done", "stew_ok"] }, to: "stew" },
        { text: "여기서 나가요. 정문은 이제 조용해요.", if: { flag: "beat_gate" }, to: "free" },
        { text: "여기서 나가요. 문지기들이 자리를 떴어요.", if: { flag: "rope_tied", not: ["beat_gate", "pact_gate"] }, to: "free" },
        { text: "여기서 나가요. 우리는 손님이에요. 짐꾼 둘쯤은 데리고 나갈 수 있어요.", if: { flag: "pact_gate", not: "beat_gate" }, check: { skill: "기만", dc: 12, ok: "free", no: "wait", react: { surina: [["둘을 가운데 세우겠습니다. 앞만 보고 걸으십시오.", "calm"], ["서두르면 둘 다 잃습니다.", "calm"]], vistra: [["아주머니, 짐꾼처럼 걸어요. 짐꾼처럼!", "wink"], ["괜찮아요, 꼭 다시 올게요.", "smile"]] } } },
        { text: "조금만 더 버텨 주세요.", to: "bye" },
      ],
    },
    tray: { lines: [pe("하루 두 번. 내가 못 갈 때는 오토가 가고. 그 애는 국그릇을 돌려줄 때 꼭 닦아서 줘."), n("펠라가 위아래로 훑어보더니, 못에 걸린 앞치마를 벗겨 던진다."), pe("문 앞 녀석은 앞치마만 보지 얼굴은 안 봐. 그릇 들고, 고개 숙이고, 투덜거리면 돼. 투덜거리는 게 중요해.", "wink")], do: [{ flag: "apron" }, { xp: 50 }], to: "ask" },
    girl: { lines: [pe("착한 애야. 근데 물어보는 게 이상해. 이름도 안 묻고, 구해 달라고도 안 해. 오늘이 며칠이냐고만 물어.", "sad"), pe("그 애가 자는 방은 겨울에도 안 추울 거야. 돌이 따뜻하거든. 벽이.", "blink")], do: [{ flag: "rowan_fire" }, { flag: "rowan_date" }], to: "ask" },
    stew: { lines: [pe("…뭘 넣든 내가 넣은 걸로는 하지 마. 나는 간만 봐.", "blink"), n("펠라가 솥에서 한 걸음 물러나 하염없이 천장을 본다.")], do: [{ flag: "stew_ok" }], to: "ask" },
    free: { lines: [n("펠라는 국자를 내려놓으려다 말고 허리춤에 꽂는다."), pe("이건 내 거야. 잡혀 올 때도 갖고 왔어.", "laugh"), pe("오토! 신발 신어!", "shout", { here: "otto" }), pe("찬장 맨 위 칸 거 가져가. 고블린 줄 거 아니고, 나 도망갈 때 먹으려고 모아 둔 거야. 이제 진짜 도망가니까.", "smile")], do: [{ flag: "pella_free" }, { flag: "otto_free" }, { off: "otto" }, { food: 4 }, { gold: 8 }, { xp: 150 }, { leave: true }] },
    wait: { lines: [pe("그 얼굴로는 문턱도 못 넘겠네. 손님 얼굴을 해야지, 손님 얼굴을.", "sad")], to: "ask" },
    bye: { lines: [pe("버티는 건 이력이 났어. 배나 곯지 말고 다녀.")], do: [{ food: 1 }] },
  },
};

export const otto: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { flag: "otto_met" }, to: "again" }, { to: "meet" }],
  beats: {
    // ---- 판달린의 여관에서
    home: { lines: [ot("저 여기 지붕 고쳐요! 노움이 고친 데를 고치는 중이에요. 같은 노움끼리 이런 말 하긴 뭣한데, 솜씨가… 창의적이에요.", "smile"), ot("아무도 고치라고 소리 안 질러요. 그냥 부탁해요. 그래서 다섯 군데 더 고쳤어요.", "shy")] },
    meet: {
      lines: [
        ot("쉿, 쉿쉿. 저는 아무것도 안 고쳤어요. 아니, 고쳤는데, 고치라고 해서 고쳤어요!", "surprise"),
        n("노움이다. 안경 한쪽에 금이 갔고, 주머니마다 나사가 들어 있다."),
        ot("투석기 줄이요. 도르래도요. 망가진 채로 두면 때리고, 고치면 또 다른 걸 가져와요. 그래서 조금씩만 고쳤어요."),
      ],
      do: [{ flag: "otto_met" }],
      to: "ask",
    },
    again: { lines: [ot("아직 살아 있어요. 저도, 그쪽도. 통계적으로 놀라운 일이에요.", "blink")], to: "ask" },
    ask: {
      lines: [ot("뭐가 궁금하세요? 빨리요, 빨리.")],
      opts: [
        { text: "투석기가 정말 움직여요?", once: true, to: "cat" },
        { text: "탑의 자물쇠는 어떤 거예요?", once: true, to: "lock" },
        { text: "틈 아래로 가는 길이 있어요?", once: true, to: "way" },
        { text: "여기서 나가요. 정문은 이제 조용해요.", if: { flag: "beat_gate", none: "pella" }, to: "free" },
        { text: "여기서 나가요. 문지기들이 자리를 떴어요.", if: { flag: "rope_tied", not: "beat_gate", none: "pella" }, to: "free" },
        { text: "여기서 나가요. 우리는 손님이에요. 고개만 숙이고 따라와요.", if: { flag: "pact_gate", not: ["beat_gate", "rope_tied"], none: "pella" }, to: "free" },
        { text: "나중에 봐요." },
      ],
    },
    free: { lines: [n("오토가 솥 쪽을 한 번 본다. 솥 앞에는 아무도 없다."), ot("…펠라 아주머니가요, 나갈 때는 신발부터 신으랬어요.", "sad"), n("신발을 신고, 끈을 묶고, 주머니의 나사를 하나하나 눌러 본다. 다 있다."), ot("지붕 있는 데로 갈래요. 고장 난 지붕이면 더 좋고요.", "smile")], do: [{ flag: "otto_free" }, { xp: 75 }, { leave: true }] },
    cat: { lines: [ot("세 방. 네 방째에는 팔이 부러져요. 계산했어요. 돌도 세 개만 남겼고요.", "smile"), ot("북쪽 안뜰에 떨어지면요? 그분들은 왕이 쏜 줄 알겠죠. 투석기가 왕의 뜰에 있으니까요. 저는 아무 말도 안 했어요.", "blink")], do: [{ flag: "cat_hint" }, { xp: 25 }], to: "ask" },
    lock: { lines: [ot("드워프식 이중 걸쇠요. 위를 먼저 누르고 아래를 돌려요. 다들 아래만 돌리다가 부러뜨리죠."), n("오토가 나사 하나를 구부려 손에 쥐여 준다.")], do: [{ flag: "lock_hint" }, { xp: 25 }], to: "ask" },
    way: { lines: [ot("동쪽 끝에 사다리가 있어요. 감옥에 밥 나르는 길이요. 올라가면 바로 탑 앞이에요. 왕은 그걸 몰라요. 밥을 안 날라 보셨으니까.", "wink")], do: [{ flag: "ladder_hint" }, { xp: 25 }], to: "ask" },
  },
};

export const stewpot: Scene = {
  title: "부엌의 큰 솥",
  start: [{ if: { flag: "stew_done" }, to: "done" }, { if: { here: "pella", not: "stew_ok" }, to: "watched" }, { to: "open" }],
  beats: {
    watched: { lines: [n("솥은 어른 둘이 들어가 앉을 만하다. 요리사가 당신의 손을 지켜보고 있다. 손보다는 국자를 아끼는 눈이다.")] },
    open: {
      lines: [n("오늘 저녁이 끓고 있다. 막사와 도르래의 초병들이 먼저 먹고, 그다음이 뜰이다.")],
      opts: [
        { text: "즈라가 준 잠풀을 넣는다.", if: { flag: "sleepweed" }, to: "sleep" },
        { text: "상한 고기와 비눗물을 넣는다.", check: { skill: "의학", dc: 12, ok: "sick", no: "smell", react: { vistra: [["치료하는 법을 알면 반대도 아는 거지. 티모라께는 비밀이야.", "wink"], ["우웩. 이건 아무도 안 먹어.", "hurt"]], cora: [["뒷간이 몇 개지? 모자랄 텐데.", "laugh"], ["네 요리 솜씨, 무기로 쓰려다 실패했어.", "blink"]] } } },
        { text: "한 그릇 떠먹는다.", to: "eat" },
        { text: "내버려 둔다." },
      ],
    },
    sleep: { lines: [n("풀은 녹으면서 아무 냄새도 남기지 않는다. 한 시간쯤 뒤, 막사와 도르래 곁의 코 고는 소리가 하나로 합쳐진다. 천둥이 쳐도 모를 것이다.")], do: [{ flag: "stew_done" }, { gone: "barracks" }, { gone: "winch" }, { xp: 125 }] },
    sick: { lines: [n("저녁 종이 울리고, 조금 뒤 다른 종류의 소란이 인다. 막사와 도르래의 초병들이 같은 방향으로, 같은 속도로 달려간다. 뒷간은 하나다.")], do: [{ flag: "stew_done" }, { gone: "barracks" }, { gone: "winch" }, { xp: 100 }] },
    smell: { lines: [n("고약한 냄새가 올라온다. 고블린 밥에서도 이런 냄새는 안 난다. 솥째 버려질 것이다.")], do: [{ flag: "stew_done" }] },
    eat: { lines: [n("뜻밖에 맛있다. 억지로 하는 일에도 솜씨는 나온다.")], do: [{ flag: "ate_stew" }] },
    done: { lines: [n("솥은 비었다. 할 일을 마쳤다.")] },
  },
};

// ---- 감옥

export const adan: Scene = {
  start: [{ if: { at: "phandalin", flag: "town_free" }, to: "paid" }, { if: { at: "phandalin" }, to: "home" }, { if: { flag: "adan_out" }, to: "out" }, { if: { flag: "adan_met" }, to: "again" }, { to: "meet" }],
  beats: {
    // ---- 판달린의 여관에서
    home: {
      lines: [ad("여, 정의로운 사람들. 거봐, 살아 있으니까 또 보잖아.", "smile"), ad("빚은 안 잊었어. 종이 울리면 나갈게. 상자 뚜껑 여는 것보단 쉽겠지."), n("그는 문이 보이고 벽을 등진 자리에 앉아 있다. 창살이 없는 창문 옆자리이기도 하다.")],
      do: [{ flag: "adan_ally" }, { flag: "bell_hint" }],
    },
    paid: { lines: [ad("이걸로 빚은 끝. …술은 내가 살게. 그건 빚이 아니라 그냥 사는 거야.", "laugh")] },
    meet: {
      lines: [
        n("틈이 벌어질 때 감옥의 한쪽 벽이 통째로 떨어져 나갔다. 창살은 남았다. 창살 안의 남자도 남았다."),
        ad("발소리가 고블린이 아니네. 용병도 아니고. 그럼 제일 나쁜 거네. 정의로운 사람들.", "smile"),
        ad("아단. 어제까지 하넬 밑에 있었지. 상자 뚜껑을 연 게 죄야. 숨 막힌다길래 열었어. 숨은 다들 쉬는 거잖아.", "blink"),
      ],
      do: [{ flag: "adan_met" }],
      to: "ask",
    },
    again: { lines: [ad("경치 좋지? 벽 없는 감옥은 드물어. 창살만 없으면 별장인데.", "wink")], to: "ask" },
    ask: {
      lines: [ad("열어 줄 거야, 물어볼 거야? 둘 다면 더 좋고.")],
      opts: [
        { text: "누가 시킨 일이지?", once: true, to: "who" },
        { text: "하넬은 왜 이런 일을 맡았지?", once: true, to: "hanel" },
        { text: "창살을 비틀어 뽑는다.", check: { skill: "운동", dc: 15, adv: { race: ["halforc", "dragonborn"] }, ok: "bent", no: "stuck", react: { surina: [["물러서 계십시오. 마저 뽑겠습니다.", "calm"], ["녹이 슬었어도 드워프 쇠입니다.", "calm"]], gureum: [["힘을 주는 때가 좋았습니다.", "smile"], ["쇠는 서두르는 손을 압니다.", "calm"]] } } },
        { text: "자물쇠를 딴다.", check: { skill: "손재주", dc: 13, adv: { with: "cora" }, ok: "picked", no: "stuck", react: { cora: [["찰칵. 세상에서 제일 예쁜 소리.", "smile"], ["나와 봐, 내가… 어, 이거 진짜 뻑뻑하네.", "blink"]], vistra: [["됐다! 나와요, 나와!", "laugh"], ["티모라가 딴 데 보셨나 봐.", "sad"]] } } },
        { text: "탑 열쇠는 벌써 구했어. 이 문에도 맞을까?", if: { flag: "tower_key" }, once: true, to: "key" },
        { text: "나중에 오지." },
      ],
    },
    who: { lines: [ad("발렌은 심부름꾼이야. 반지도 빌린 거고. 진짜 윗사람은 따로 있는데, 돈은 그 사람이 부리는 칼잡이가 치렀어."), ad("젊은 놈. 말에서 안 내려. 늘 사과를 깎아. 껍질이 안 끊어지게. 여기는 안 왔어. 이런 데는 안 온대, 신발 버린다고.", "sad"), c("…그놈이야. 언덕에 있던 놈.", "fight", { with: "cora", flag: "cora_face" }), n("아단도 이름은 모른다고 한다. 이름을 물었던 사람들이 어떻게 됐는지는 안다고 한다."), c("…나 그런 놈 봤어. 습격하던 날, 언덕 위에서. 사과를 깎고 있었어.", "fight", { with: "cora", not: "cora_face" })], do: [{ flag: "apple_man" }, { flag: "hired_blades" }, { xp: 50 }], to: "ask" },
    hanel: { lines: [ad("겨울을 넘기려고. 용병이 다 그렇지. 근데 삯이 절반도 안 나왔어. 발렌이 왕한테 줄 돈이라며 쥐고 안 내놔."), ad("우리 중 둘은 습격 때 다쳐서 버리고 왔고. 하넬은 말을 안 하는데, 밤마다 그 둘 몫을 따로 세어 놔. 그걸 찔러. 아플 거야.", "blink")], do: [{ flag: "hanel_hint" }, { xp: 25 }], to: "ask" },
    key: { lines: [n("열쇠는 자물쇠에 들어가지도 않는다."), ad("벌써 구했어? 솜씨 좋네. …안 맞지? 하, 그럴 줄 알았어.", "laugh")], to: "ask" },
    bent: { lines: [n("창살이 비명을 지르고, 남자가 휘파람을 분다."), ad("이제부터 문 열어 달라는 말은 골라서 해야겠네. 이렇게 열어 줄 줄은 몰랐지.", "surprise")], do: [{ flag: "adan_out" }, { xp: 75 }], to: "out" },
    picked: { lines: [n("걸쇠가 물러난다. 남자는 나오기 전에 창살을 한 번 쓰다듬는다."), ad("정들었는데.", "wink")], do: [{ flag: "adan_out" }, { xp: 75 }], to: "out" },
    stuck: { lines: [ad("괜찮아. 어차피 저녁 약속은 없어.", "smile")], to: "ask" },
    out: {
      lines: [ad("빚졌네. 난 빚지는 게 제일 싫은데."), ad("덴한테 아단이 보냈다고 해. 그 녀석, 나 갇힐 때 울었어. 문 열어 줄 거야.", "smile", { here: "den" })],
      do: [{ flag: "adan_word" }, { flag: "hanel_hint" }],
      opts: [
        { text: "물가로 나가면 길이 있다. 조심해서 가.", do: [{ flag: "adan_free" }, { leave: true }, { xp: 50 }] },
        { text: "아직 여기 있어. 위가 시끄러워질 거야." },
      ],
    },
  },
};

// ---- 북쪽: 심부름꾼과 용병들

export const valen: Scene = {
  start: [
    { if: { flag: "rowan_given" }, to: "gone" },
    { if: { at: "tor", flag: "hanel_quit" }, to: "alone" }, { if: { at: "tor", flag: "rowan_in" }, to: "roadthief" }, { if: { at: "tor", flag: "rowan_saved" }, to: "roadempty" }, { if: { at: "tor", flag: "valen_road" }, to: "roadagain" }, { if: { at: "tor" }, to: "road" },
    { if: { flag: "feud_envoy", not: "valen_after" }, to: "after" },
    { if: { flag: "hanel_quit" }, to: "alone" },
    { if: { flag: "rowan_in" }, to: "thief" },
    { if: { flag: ["valen_job", "bridge_down"], not: ["rowan_saved", "rowan_dead"] }, to: "bridge" },
    { if: { flag: "valen_met" }, to: "again" },
    { to: "meet" },
  ],
  beats: {
    // ---- 황야의 전쟁길: 굴대가 부러진 마차
    road: {
      lines: [
        n("창에 판자를 댄 마차가 기울어져 있다. 뒷바퀴의 굴대가 부러졌다. 그 옆에서, 먼지 하나 없는 남자가 접는 의자에 앉아 차를 마신다. 황야 한가운데에서."),
        va("지나가시오. 볼 것은 없소. 부러진 나무 막대 하나뿐이오."),
        va("발렌이라고 하오. 짐을 나르는 사람이지. 오크들이 길을 비워 준 덕에 여기까지는 순조로웠는데 말이오.", "smile"),
        n("마차 옆에 여자가 하나 서 있다. 손목이 묶인 채로 해를 올려다본다. 아주 오랜만에 보는 해라는 듯이."),
        c("저거야. 저 상자. 아니, 저 사람.", "surprise", { with: "cora" }),
        s("…창문을 막은 호송 마차입니다. 제가 지키던 것과 똑같습니다.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "valen_road" }, { flag: "valen_met" }],
      to: "roadask",
    },
    roadagain: { lines: [va("아직 계셨군. 굴대는 내일 새벽이면 고쳐질 거요.")], to: "roadask" },
    roadask: {
      lines: [va("내일 새벽에는 떠나오. 그때까지는 서로 못 본 것으로 합시다.")],
      opts: [
        { text: "저 사람을 풀어 주세요.", to: "roadno" },
        { text: "하나. 둘. 셋! 뭉!", if: { flag: "mung_owes" }, to: "roadmung" },
        { text: "오크들이 받은 돈은 납이었어요. 당신들 삯은 재 봤어요?", if: { flag: "lead_known", here: "hanel" }, to: "roadlead" },
        { text: "굴대 고치는 걸 도와줄게요. 값은 얼마예요?", to: "roadhelp" },
        { text: "비켜라. (무기를 든다)", do: [{ turn: true }] },
        { text: "못 본 걸로 하지." },
      ],
    },
    roadno: { lines: [va("그분은 '사람'이라고 쓰지 않으셨소. 그러니 풀어 줄 사람이 여기에는 없는 셈이지."), n("용병들의 손이 천천히 무기로 간다. 싸우고 싶은 눈치는 아니다. 그래도 준비는 한다."), v("있잖아! 저기 서 있잖아! 눈 뜨고 있잖아!", "shout", { with: "vistra" })], to: "roadask" },
    roadmung: {
      lines: [
        n("바람이 멎은 것 같다. 발렌이 찻잔을 든 채 고개를 갸웃한다."),
        n("땅이 한 번 울린다. 또 한 번. 능선 위로 커다란 머리가 떠오른다."),
        n("'셋!' 뭉이 외친다. 그러고는 셋까지 세느라 못 온 만큼을 한꺼번에 달려온다."),
        ha("난 이만큼은 못 받았어.", "surprise", { here: "hanel" }),
        va("잠깐. 잠깐, 기다리시오. 찻잔이…", "surprise"),
        n("마차가 옆으로 눕는다. 의자가 접힌다. 사람들은 저마다 다른 쪽으로 접힌다. 뭉은 당신을 보고 손가락 하나를 편다. 그리고 접는다. 다 갚았다는 뜻이다."),
      ],
      do: [{ clear: "mung_owes" }, { flag: "valen_walk" }, { flag: "hired_blades" }, { off: "hanel" }, { off: "kol" }, { leave: true }, { gold: 40 }, { xp: 250 }],
    },
    roadlead: {
      lines: [
        n("망치 소리가 멎는다. 하넬이 굴대에서 손을 떼고 천천히 일어선다."),
        ha("뭐라고 했어? 납?", "surprise"),
        va("터무니없는 소리요. 하넬, 일하시오."),
        ha("선금 주머니. 어제 받은 거. 콜, 이로 물어 봐."),
        ko("…무르네.", { here: "kol" }),
        n("한동안 아무도 말이 없다. 찻물 식는 소리라도 들릴 것 같다."),
        ha("이빨 자국 난 돈으로 사람을 나르고 있었네, 내가. 가자, 콜. 말은 우리가 가져간다. 삯이야.", "fight"),
      ],
      do: [{ flag: "hanel_quit" }, { flag: "hired_blades" }, { off: "kol" }, { off: "hanel" }, { xp: 250 }],
      to: "alone",
    },
    roadhelp: {
      lines: [va("서른 닢. 해가 지기 전에 끝나면 마흔.", "smile"), ro("…안녕. 오늘이 며칠인지만 알려 주고 가.", "sad", { here: "rowan" })],
      opts: [{ text: "마흔 닢을 받고 굴대를 고친다.", do: [{ gold: 40 }], to: "roadfixed" }, { text: "생각이 바뀌었어요.", to: "roadask" }],
    },
    roadfixed: { lines: [n("당신 솜씨가 좋아서, 굴대는 튼튼하게 고쳐진다. 여자가 마차에 오르고, 판자를 댄 문이 닫힌다."), n("바퀴 자국은 곧고 깊다. 납이 아니라 사람을 실은 깊이다."), s("…저 문이 닫히는 걸 보는 게, 저는 두 번째입니다.", "sad", { with: "surina" })], do: [{ flag: "rowan_given" }, { off: "rowan" }, { off: "hanel" }, { off: "kol" }, { leave: true }] },
    roadthief: { lines: [n("찻잔이 놓이는 소리가 난다. 발렌은 당신이 아니라 로완의 손목을 본다. 끈이 없다."), va("굴대가 부러졌을 때부터 오늘은 운이 없는 날이라고 생각했소."), ro("난 좋은 날인데.", "fight", { with: "rowan" })], to: "roadblock" },
    roadempty: { lines: [va("마차가 가벼워졌더군. 굴대는 고쳤는데, 실을 것이 없소.", "sad"), va("돌아가면 나도 없던 사람이 될 거요. 그러니 서로 솔직해집시다. 어디로 갔소?")], to: "roadblock" },
    roadblock: {
      lines: [ha("대장 노릇 싫다, 이럴 때.", "sad", { here: "hanel" })],
      opts: [
        { text: "몸만 떠나세요. 여기는 황야예요. 아무도 당신들을 찾지 않아요.", check: { skill: "설득", dc: 14, adv: { flag: "tor_peace" }, ok: "roadwalk", no: "roadfight", react: { callista: [["저 사람, 지금 돌아가서 할 변명을 고르고 있어.", "smile"], ["안 넘어왔어. 활 조심!", "shout"]], vola: [["가. 걸어서. 나 오늘 묻을 데 없어.", "calm"], ["말 길다.", "fight"]] } } },
        { text: "하나. 둘. 셋! 뭉!", if: { flag: "mung_owes" }, to: "roadmung" },
        { text: "덤벼라.", do: [{ turn: true }] },
      ],
    },
    roadfight: { lines: [va("황야라서 곤란한 건 그쪽도 마찬가지요. 하넬!", "fight")], do: [{ turn: true }] },
    roadwalk: { lines: [n("발렌은 접는 의자를 접는다. 접는 탁자를 접는다. 찻잔은 두고 간다."), va("하나만. 그 여자를 광산의 문에는 데려가지 마시오. 열려도 큰일이고, 안 열려도 큰일이니까.", "sad")], do: [{ flag: "valen_walk" }, { flag: "mine_door" }, { off: "hanel" }, { off: "kol" }, { leave: true }, { xp: 250 }] },
    gone: { lines: [va("거래는 끝났소. 서로 모르는 사이로 헤어집시다.")] },
    meet: {
      lines: [
        n("향냄새가 먼저 오고, 남자는 그다음에 보인다. 폐허 한가운데에서 손톱이 깨끗하다. 접는 의자에 앉아, 접는 탁자에 차를 놓고 마신다."),
        va("고블린이 아니군. 반갑소. 이곳에서 '반갑다'는 말의 값이 얼마나 올랐는지 모를 거요.", "smile"),
        va("발렌이라고 하오. 물건을 찾으러 왔는데, 주인장이 다리를 치워 버려서 말이오."),
        n("손가락에 반지를 꼈다. 봉랍에 찍힌 그 문양이다.", { flag: "noble_hint" }),
        a("그 반지로 내게 서른 닢을 보냈다. 이름 한 자 없이.", "sad", { with: "naivara", flag: "naivara_truth" }),
        c("저 사람 아니야. 사과 깎던 놈은 더 젊었어.", "blink", { flag: "cora_face", with: "cora" }),
      ],
      do: [{ flag: "valen_met" }, { flag: "castle_deadlock" }],
      to: "ask",
    },
    again: { lines: [va("다시 뵙는군. 차는 식었소. 상황도 그렇고.")], to: "ask" },
    ask: {
      lines: [va("용건을 들읍시다. 짧을수록 좋겠소.")],
      opts: [
        { text: "일을 찾고 있어요. 다리라면 우리가 내려 줄 수 있어요.", if: { not: ["valen_job", "bridge_down"] }, to: "job" },
        { text: "'물건'이라는 게 탑에 갇힌 사람 말이에요?", once: true, to: "person" },
        { text: "정말로 왕가의 핏줄이에요?", if: { flag: "valen_person" }, check: { skill: "통찰", dc: 12, adv: { with: "callista" }, ok: "unsure", no: "sure", react: { callista: [["'모른다'를 저렇게 비싸게 말하는 사람은 처음 봐.", "smile"], ["표정이 돈으로 산 표정이야. 안 읽혀.", "blink"]], surina: [["확신도 없이 열한 명을 죽였습니다.", "fight"], ["말을 아끼는군요.", "calm"]] } } },
        { text: "왕이 오늘 밤 당신들을 칠 거예요. 다리를 내리고.", if: { here: "urg", not: "feud" }, check: { skill: "기만", dc: 13, adv: { flag: "urg_met" }, ok: "feud", no: "calmly", react: { cora: [["저 사람 찻잔 떨리는 거 봤어?", "wink"], ["거짓말은 짧게. 오늘의 교훈.", "blink"]], surina: [["먼저 치겠다는군요. 예상대로입니다.", "calm"], ["속지 않았습니다. 눈이 식었습니다.", "calm"]] } } },
        { text: "로완은 우리가 데려간다. (무기를 든다)", do: [{ turn: true }] },
        { text: "차나 마저 드세요." },
      ],
    },
    job: { lines: [va("눈치가 빠르시군. 다리가 내려가면 팔십 닢. 새 금화로. 왕이 속을 끓이든 말든, 그건 내 알 바 아니오.", "smile"), va("그 뒤로 우리는 떠나고, 여러분은 아무것도 못 본 거요. 모두에게 좋은 거래지.")], do: [{ flag: "valen_job" }], to: "ask" },
    person: { lines: [va("사람이라."), n("발렌은 그 낱말을 찻잔 가장자리에 얹어 두고 잠시 바라본다."), va("그분은 그렇게 쓰지 않으셨소. '온전한 상태의 화물.' 나는 적힌 대로 읽을 뿐이오.", "calm"), v("와. 뺨 한 대만 치면 안 돼? 한 대만.", "fight", { with: "vistra" })], do: [{ flag: "valen_person" }, { flag: "surina_truth" }], to: "ask" },
    unsure: { lines: [n("찻잔이 멈춘다. 발렌은 거짓말을 하려다가, 벌써 들켰다는 것을 눈치챈다."), va("모르오. 그 여자도 모르고, 그분도 모르시오. 판달린 근처의 오래된 광산에 문이 하나 있소. 피를 알아보는 문이라더군."), va("열리면 진짜요. 안 열리면… 진짜였던 적이 없는 거지. 편리하지 않소?", "smile")], do: [{ flag: "mine_door" }, { xp: 75 }], to: "ask" },
    sure: { lines: [va("물론이오. 의심하는 자는 돈을 받지 못하오.", "smile")], to: "ask" },
    calmly: { lines: [va("그 털북숭이가? 관이 비뚤어질까 봐 뛰지도 못하는 자가 말이오?", "laugh")], to: "ask" },
    feud: { lines: [n("발렌이 찻잔을 내려놓는다. 처음으로 소리가 난다."), va("하넬. 짐을 싸시오. 아니, 칼을 뽑으시오. 기다리는 쪽이 지는 거요.", "fight"), ha("드디어. 앉아 있다가 뼈가 굳는 줄 알았네.", "smile", { here: "hanel" }), n("틈의 건너편에서도 누군가 이쪽을 보고 있었다. 사슬이 풀리는 소리가 난다.")], do: FEUD },
    bridge: {
      lines: [va("다리가 내려왔군. 훌륭하오. 팔십 닢, 세어 보시오."), va("우리는 물건을 챙겨 바로 떠나겠소. 날이 밝기 전에 큰길에 닿아야 해서.")],
      opts: [
        { text: "돈을 받고 돌아선다.", do: [{ gold: 80 }], to: "handed" },
        { text: "로완은 두고 가세요.", do: [{ clear: "valen_job" }], to: "block" },
      ],
    },
    handed: {
      lines: [
        n("탑의 문이 열리고, 닫힌다. 용병들 사이에 여자가 하나 서 있다. 손목이 묶인 채로 당신을 본다. 화내지 않는다. 날짜를 하나 더 센 사람의 얼굴이다."),
        n("행렬은 다리를 건너, 뜰을 지나, 문을 나간다. 향냄새는 그보다 조금 더 오래 남는다."),
        s("…저는 이 일을 보고서에 적겠습니다. 제 이름도 함께.", "sad", { with: "surina" }),
        v("돈 얼마 받았어? 아니야, 말하지 마.", "sad", { with: "vistra" }),
      ],
      do: [{ flag: "rowan_given" }, { off: "rowan" }, { off: "hanel" }, { off: "kol" }, { off: "isra" }, { off: "den" }, { off: "valen" }, { leave: true }],
    },
    block: {
      lines: [va("…아. 그런 분들이었군.", "sad"), n("차라도 나눠 마신 사이처럼, 진심으로 실망한 얼굴이다.")],
      opts: [
        { text: "덤벼라.", do: [{ turn: true }] },
        { text: "여기서 싸우면 왕이 웃을 거예요. 몸만 떠나세요.", check: { skill: "설득", dc: 16, adv: { flag: "saw_orders" }, ok: "walk", no: "fight", react: { callista: [["저 사람, 지금 돌아가서 할 변명을 고르고 있어.", "smile"], ["안 넘어왔어. 활 조심!", "shout"]], surina: [["보내 주는 겁니까. …알겠습니다.", "blink"], ["옵니다!", "shout"]] } } },
      ],
    },
    fight: { lines: [va("왕은 어차피 웃을 거요. 하넬!", "fight")], do: [{ turn: true }] },
    walk: { lines: [n("발렌은 접는 의자를 접는다. 탁자를 접는다. 찻잔을 천에 싼다."), va("그분께는 화물이 파손되었다고 하겠소. 나를 위해서요, 당신들이 아니라."), va("하나만. 그 여자를 광산의 문에는 데려가지 마시오. 열려도 큰일이고, 안 열려도 큰일이오.")], do: [{ flag: "mine_door" }, { flag: "valen_walk" }, { off: "hanel" }, { off: "kol" }, { off: "isra" }, { off: "den" }, { off: "valen" }, { leave: true }, { xp: 250 }] },
    thief: {
      lines: [n("향냄새가 길을 막는다. 발렌은 당신이 아니라 로완을 본다. 흠집을 찾는 눈이다."), va("수고를 덜어 주셨군. 계단이 가팔라서 걱정이었소."), ro("나는 화물이 아니야. 가격표 떼.", "fight", { with: "rowan" }), va("백 닢 드리겠소. 여러분이 여기까지 데려온 삯으로.", "smile")],
      opts: [
        { text: "거절한다.", to: "block" },
        { text: "백 닢을 받고 로완을 넘긴다.", if: { with: "rowan" }, to: "betray" },
      ],
    },
    betray: {
      lines: [n("한순간, 모두가 당신을 본다. 로완만 빼고. 로완은 바닥의 돌을 세고 있다."), ro("열일곱. …그래. 열일곱 번째 날이네.", "sad", { with: "rowan" }), gu("그 손 놓으십시오. 지금 당장.", "fight", { with: "gureum" }), n("용병들이 로완의 팔을 잡는다. 로완은 뿌리치지 않는다.")],
      do: [{ gold: 100 }, { send: "rowan" }, { clear: "rowan_camp" }, { flag: "rowan_given" }, { off: "rowan" }, { off: "hanel" }, { off: "kol" }, { off: "isra" }, { off: "den" }, { off: "valen" }, { leave: true }],
    },
    alone: {
      lines: [n("의자는 하나, 찻잔도 하나. 용병들의 짐이 있던 자리에는 눌린 풀만 남았다."), va("…돈으로 산 사람은 돈으로 떠나는군. 알고는 있었소.", "sad"), va("좋소. 무엇을 원하시오. 나는 칼을 못 쓰오.")],
      opts: [
        { text: "반지와 편지를 내놓고 떠나세요.", to: "surrender" },
        { text: "열한 명의 몫이다. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
    surrender: { lines: [n("반지가 잘 빠지지 않는다. 발렌이 비누를 찾는 동안 아무도 웃지 않는다."), ...ORDERS, va("그분은 실패한 사람을 다시 부르지 않으시오. 그러니 오늘부터는 누구를 뵙든 마지막일 거요.", "sad")], do: [...ORDERED, { flag: "valen_walk" }, { flag: "envoy_chest" }, { off: "valen" }, { leave: true }, { gold: 40 }, { xp: 200 }] },
    after: {
      lines: [n("발렌의 소매가 붉다. 안경 한쪽에 금이 갔다. 향냄새는 피 냄새를 이기지 못한다."), va("왕은 쓰러졌소. 이긴 쪽이 이렇게 볼품없을 줄은 몰랐군.", "hurt"), va("물건을 가지고 떠나겠소. 비켜 주겠소? 부탁이오. 오늘은 부탁까지 하는군.")],
      do: [{ flag: "valen_after" }],
      opts: [
        { text: "그냥 가세요. 빈손으로.", check: { skill: "위협", dc: 11, ok: "surrender", no: "block", react: { surina: [["세어 보니 저쪽이 더 다쳤습니다. 저쪽도 셌고요.", "calm"], ["끝까지 하겠다는군요.", "fight"]], cora: [["이긴 다음에 지다니. 운도 없지.", "smile"], ["아직 석궁 있어, 조심!", "shout"]] } } },
        { text: "비켜 준다.", if: { not: ["rowan_saved", "rowan_dead"] }, to: "handed" },
        { text: "로완은 이미 떠났어요. 반지와 편지나 두고 가세요.", if: { flag: "rowan_saved", not: "rowan_in" }, to: "surrender" },
        { text: "여기서 끝낸다. (무기를 든다)", do: [{ turn: true }] },
      ],
    },
  },
};

export const hanel: Scene = {
  start: [{ if: { at: "tor" }, to: "axle" }, { if: { flag: "feud_envoy" }, to: "tired" }, { if: { flag: "hanel_met" }, to: "again" }, { to: "meet" }],
  beats: {
    axle: {
      lines: [n("흉터 있는 여자가 부러진 굴대를 맞추고 있다. 칼잡이의 손이지 목수의 손은 아니다."), ha("성에서 사흘 앉아 있다가, 이제 길에서 하루 앉아 있네. 승진했어."), ha("저 여자? 말 걸지 마. 날짜를 물어. 대답하면 또 물어. 그러다 보면 사람 같아져서.", "sad")],
      do: [{ flag: "hanel_met" }],
      opts: [
        { text: "그 삯, 이로 물어 봤나? 오크들은 납을 받았어.", if: { flag: "lead_known" }, to: "axlelead" },
        { text: "새벽까지만 눈을 감아 주세요. 예순 닢.", if: { gold: 60 }, do: [{ gold: -60 }], to: "axlepaid" },
        { text: "계속하세요." },
      ],
    },
    axlelead: { lines: [n("하넬이 주머니에서 금화 하나를 꺼내 이로 문다. 한참을 물고 있다."), ha("…콜. 말 풀어.", "fight"), ko("진작 그러지.", { here: "kol" })], do: [{ flag: "hanel_quit" }, { flag: "hired_blades" }, { off: "kol" }, { leave: true }, { xp: 250 }] },
    axlepaid: { lines: [ha("나는 굴대만 볼 거야. 콜은 원래 하늘만 보고."), ha("끈은 나비매듭이야. 내가 묶었어. 왜 그렇게 묶었는지는 나도 몰라.", "sad")], do: [{ flag: "hanel_quit" }, { off: "kol" }, { leave: true }, { xp: 200 }] },
    meet: {
      lines: [
        n("흉터 있는 여자가 숫돌에 칼을 간다. 사흘 내내 같은 칼만 간 모양이다. 이제는 종이도 벨 만큼 날이 섰다."),
        ha("구경났어? 하넬이야. 저 양반 돈으로 밥 먹는 사람. 먹는 중은 아니고, 먹을 예정인 사람."),
      ],
      do: [{ flag: "hanel_met" }],
      to: "ask",
    },
    again: { lines: [ha("아직 안 갔네. 여기 재미있는 거 하나도 없는데.")], to: "ask" },
    tired: { lines: [ha("이겼어. 봤지? 이긴 게 이 꼴이야.", "hurt")], to: "ask" },
    ask: {
      lines: [ha("할 말 있으면 해. 숫돌은 귀가 없으니까.")],
      opts: [
        { text: "상단을 습격할 때도 거기 있었나?", once: true, to: "raid" },
        { text: "삯은 제대로 받았나?", check: { skill: "설득", dc: 14, adv: { flag: "hanel_hint" }, ok: "quit", no: "proud", react: { surina: [["지휘관끼리는 통하는 말이 있습니다.", "calm"], ["자존심을 건드렸습니다.", "blink"]], vistra: [["그 둘, 여관에서 치료받고 있으면 좋겠다. 진심이야.", "sad"], ["미안, 나쁜 뜻은 아니었을 거야!", "surprise"]], callista: [["정답은 늘 밀린 삯이지.", "wink"], ["너무 일찍 꺼냈어.", "blink"]] } } },
        { text: "육십 닢. 네 사람 몫이다. 오늘 떠나라.", if: { gold: 60 }, do: [{ gold: -60 }], to: "quit" },
        { text: "계속 가세요." },
        { text: "둘째 조다. 우리도 삯을 못 받았다.", tag: "용병의 겉옷", if: { guise: "sellsword" }, once: true, to: "second", up: true },
        { text: "칼은 첫날에 다 됐을 텐데.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "edge", up: true },
      ],
    },
    raid: { lines: [n("숫돌이 멈춘다."), ha("길만 막았어. 옆길을. 고블린이 그렇게까지 할 줄은…", "sad"), ha("아니, 알았지. 알았는데 물어보지 않았어. 그게 내 몫이야."), s("열하나입니다. 당신이 묻지 않은 수가.", "fight", { with: "surina" }), ha("…외워 둘게.", "sad", { with: "surina" })], do: [{ flag: "hanel_raid" }, { flag: "hired_blades" }], to: "ask" },
    proud: { lines: [ha("받을 거야. 그러니까 여기 앉아 있지. 내 부하들 앞에서 그 얘기 꺼내지 마.", "fight")], to: "ask" },
    quit: {
      lines: [
        n("하넬은 칼을 불빛에 비춰 보고, 천천히 칼집에 넣는다."),
        ha("두 사람을 길에 두고 왔어. 치료비는 삯에서 준다더라. 삯은 일이 끝나면 준다더라. 일은 다리가 내려와야 끝난다더라."),
        ha("콜! 이즈라! 덴! 짐 싸. 겨울은 다른 데서 난다.", "shout"),
        ko("진작 그러지.", { here: "kol" }),
        is("드디어 저 향냄새 안 맡아도 되네.", "smile", { here: "isra" }),
        ha("탑 열쇠야. 덴이 갖고 있던 거. 나는 못 본 거고, 너는 주운 거야.", "wink"),
      ],
      do: [{ flag: "hanel_quit" }, { flag: "tower_key" }, { off: "kol" }, { off: "isra" }, { off: "den" }, { off: "hanel" }, { leave: true }, { xp: 250 }],
    },
    second: { lines: [ha("둘째 조? 우린 조가 하나뿐인데."), n("숫돌 소리가 멎는다. 하넬이 당신의 꿰맨 겉옷을 위아래로 훑는다."), ha("…또 샀구나. 우리 줄 돈도 없다면서, 사람을 또 샀어.", "fight")], do: [{ flag: "hanel_hint" }, { xp: 60 }], to: "ask" },
    edge: { lines: [ha("…눈 좋네. 첫날 점심때 다 됐어."), ha("근데 손을 놀리고 있으면 애들이 와서 묻거든. 우리 언제 가냐고. 할 말이 없어서 칼을 갈아.", "sad")], do: [{ flag: "hanel_hint" }, { xp: 40 }], to: "ask" },
  },
};

export const kol: Scene = {
  start: [{ if: { at: "tor" }, to: "sky" }, { to: "open" }],
  beats: { sky: { lines: [n("드워프가 하늘을 보고 있다. 아까부터 같은 데만 본다."), ko("큰 게 돈다. 세 바퀴째다."), n("한참 뒤에 한마디가 더 온다."), ko("말이 불쌍하다.")], do: [{ flag: "talon_word" }] }, open: { lines: [n("드워프가 틈 너머의 다리를 보고 있다. 사흘째 보고 있는 모양이다."), ko("…저 도르래. 우리 쪽에 달았어야지."), n("그게 전부인 것 같다가, 한참 뒤에 한마디가 더 온다."), ko("탑은 덴이 지킨다. 착한 놈이다. 때리지 마라.")], do: [{ flag: "den_hint" }] } },
};
export const isra: Scene = {
  start: [{ to: "open" }],
  beats: { open: { lines: [is("거기 서 있으면 틈에 떨어져. 어제 고블린 하나가 그랬어. 소리가 꽤 길더라."), is("탑의 여자? 말 걸지 마. 난 안 걸어. 말 걸면 이름이 생기거든.", "sad"), is("…로완이래. 젠장.", "sad")], do: [{ flag: "isra_word" }] } },
};

/** 탑 앞을 지키는 젊은 용병. */
export const den: Scene = {
  start: [{ if: { flag: "den_ok" }, to: "ok" }, { if: { flag: "den_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("젊은 용병이 탑의 문 앞에 서 있다. 창을 두 손으로 쥐었다. 추워서가 아니라 달리 쥘 데가 없어서다."),
        de("아, 저, 여기는 못 들어가요. 대장이 그랬어요. 죄송합니다."),
        n("등 뒤의 문 안쪽에서 누군가 나직이 숫자를 세고 있다."),
      ],
      do: [{ flag: "den_met" }],
      to: "ask",
    },
    again: { lines: [de("아직도 못 들어가요. 저도 유감이에요.", "sad")], to: "ask" },
    ok: { lines: [de("문은 열려 있어요. 저는 저쪽을 보고 있을게요. 저쪽에 뭐가 있거든요. 구름이요.", "shy")] },
    ask: {
      lines: [de("…저기, 정말로 안 돼요.")],
      opts: [
        { text: "(앞치마를 고쳐 매고) 저녁이요. 식어도 난 몰라요.", if: { flag: "apron" }, to: "tray" },
        { text: "아단이 보냈다.", if: { flag: "adan_word" }, to: "adan" },
        { text: "하넬이 교대하라더군. 가서 국이나 먹어.", check: { skill: "기만", dc: 13, adv: { flag: "hanel_met" }, ok: "relief", no: "rule", react: { cora: [["뛰어가는 것 좀 봐. 배고팠구나.", "smile"], ["쟤, 규칙은 잘 외우네.", "blink"]], callista: [["국이라는 한마디가 결정적이었어.", "smile"], ["성실한 사람이 제일 속이기 어렵지.", "calm"]] } } },
        { text: "안에서 숫자 세는 소리, 매일 듣고 있지?", check: { skill: "설득", dc: 12, adv: { flag: "isra_word" }, ok: "heart", no: "rule", react: { vistra: [["착한 사람 맞네. 그럴 줄 알았어.", "smile"], ["울 것 같은 얼굴이잖아. 그만하자.", "sad"]], gureum: [["귀가 열린 분이군요.", "smile"], ["아직 때가 아닙니다.", "calm"]] } } },
        { text: "비켜. (무기를 든다)", do: [{ turn: true }] },
        { text: "수고해." },
      ],
    },
    tray: { lines: [de("아, 네, 죄송해요. 오늘은 다른 분이시네요."), n("투덜거리는 것이 중요하다고 했다. 그래서 투덜거린다. 덴이 허둥지둥 열쇠를 돌린다."), de("그릇만 놓고 바로 나오세요. 꼭이요. …천천히 나오셔도 돼요.", "shy")], do: [{ flag: "den_ok" }, { flag: "rowan_door" }, { xp: 125 }] },
    adan: { lines: [de("아단 형이요? 살아 있어요?", "surprise"), n("창끝이 내려간다. 덴은 소매로 얼굴을 훔치고, 아무 말 없이 열쇠를 돌린다."), de("저는 뒷간에 간 거예요. 원래 오래 걸려요.", "sad")], do: [{ flag: "den_ok" }, { flag: "rowan_door" }, { leave: true }, { off: "den" }, { xp: 125 }] },
    relief: { lines: [de("국이요? 진짜요? 뜨거운 거요?", "surprise"), n("덴은 세 걸음 가다 말고 돌아와서, 손에 열쇠를 쥐여 준다. 교대니까.")], do: [{ flag: "den_ok" }, { flag: "tower_key" }, { off: "den" }, { leave: true }, { xp: 100 }] },
    heart: { lines: [de("…밤에 더 잘 들려요."), de("어제는 저한테 물었어요. 오늘이 며칠이냐고. 저도 까먹어서, 하루 틀리게 말해 줬어요. 그게 계속 걸려요.", "sad"), n("덴이 열쇠를 돌리고, 문에서 비켜선다."), de("맞는 날짜로 말해 주세요. 스무이레예요.", "sad")], do: [{ flag: "den_ok" }, { flag: "rowan_door" }, { flag: "right_date" }, { xp: 150 }] },
    rule: { lines: [de("그러면 대장이 직접 오셨을 텐데요. …죄송해요. 규칙이라서.", "sad")], to: "ask" },
  },
};

export const envoychest: Scene = {
  title: "심부름꾼의 가죽 가방",
  start: [{ if: { flag: "envoy_chest" }, to: "empty" }, { if: { here: "valen", flag: "chest_caught" }, to: "locked" }, { to: "open" }],
  beats: {
    locked: { lines: [n("가방은 이제 발렌의 발치에 있다. 안 보는 척하면서 이쪽을 살핀다.")] },
    open: {
      lines: [n("부드러운 가죽 가방이다. 자물쇠에도 향냄새가 배었다."), n("주인은 몇 걸음 떨어져 차를 따르고 있다.", { here: "valen" })],
      opts: [
        { text: "소리 없이 연다.", if: { here: "valen" }, check: { skill: "손재주", dc: 14, adv: { with: "cora" }, ok: "take", no: "caught", react: { cora: [["숨도 안 쉬었지? 나도 안 쉬었어.", "wink"], ["튀… 튈 필요는 없나? 튈까?", "surprise"]], callista: [["내가 재채기를 해 준 걸 고맙게 여겨.", "wink"], ["어머, 가방을 헷갈렸네요. 하하.", "shy"]] } } },
        { text: "자물쇠를 뜯고 연다.", if: { none: "valen" }, to: "take" },
        { text: "손대지 않는다." },
      ],
    },
    take: {
      lines: [n("갈아 신을 양말, 향 한 갑, 그리고 여벌의 반지와 접은 편지."), ...ORDERS, k("이 문양, 알아. …알 것 같아. 확인하고 말해 줄게. 틀리면 사람이 죽는 이름이라서.", "calm", { with: "callista" }), ro("'처음부터 아무도 없었던 것이다.'", "sad", { with: "rowan" })],
      do: [...ORDERED, { flag: "envoy_chest" }, { gold: 25 }, { xp: 150 }],
    },
    caught: { lines: [va("그 안에는 양말뿐이오.", "smile"), n("발렌은 웃으면서 가방을 자기 발치로 옮긴다. 웃음은 거기까지다."), va("다음에는 웃지 않겠소.")], do: [{ flag: "chest_caught" }] },
    empty: { lines: [n("양말과 향만 남았다.")] },
  },
};

// ---- 예배당

export const zra: Scene = {
  start: [{ if: { flag: ["zra_deal", "rowan_saved"] }, to: "bye" }, { if: { flag: "zra_deal", not: ["rowan_given", "rowan_dead"] }, to: "wait" }, { if: { flag: "zra_deal" }, to: "cold" }, { if: { flag: "zra_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("예배당의 촛대는 모두 비어 있다. 초가 없는 게 아니다. 한쪽 구석의 물통 속에 모조리 잠겨 있다."),
        zr("불 들고 왔나. 불 있으면 밖에 두고 와.", "fight"),
        n("늙은 고블린이다. 눈 밑이 검다. 며칠은 자지 못한 얼굴이다."),
        zr("즈라는 불을 부르는 주술사다. 삼십 년 불렀다. 그런데 저 여자는 안 부른다. 안 부르는데 온다.", "sad"),
      ],
      do: [{ flag: "zra_met" }, { flag: "rowan_fire" }],
      to: "ask",
    },
    again: { lines: [zr("즈라는 안 잔다. 자면 불이 온다. 말해라, 말하면 덜 졸리다.", "blink")], to: "ask" },
    wait: { lines: [zr("아직 있다. 벽이 따뜻하다. 빨리 데려가라.", "sad")] },
    cold: { lines: [zr("벽이 식었다. 즈라는 잔다. 그 여자는… 즈라는 안 묻는다.", "sad")] },
    bye: { lines: [n("즈라는 물통에서 초 하나를 꺼내 물기를 닦는다."), zr("간다. 이제 간다. 즈라는 잔다. 사흘 잔다.", "smile"), ro("…미안. 나도 그러려던 건 아니었어.", "sad", { with: "rowan" }), zr("안다. 그래서 무섭다.", "calm", { with: "rowan" })] },
    ask: {
      lines: [zr("뭘 알고 싶나.")],
      opts: [
        { text: "그 불에 대해 말해 줘.", once: true, to: "fire" },
        { text: "우리가 로완을 데리고 나갈게.", if: { not: ["rowan_saved", "rowan_given", "rowan_dead"] }, check: { skill: "설득", dc: 11, adv: { flag: "zra_fire" }, ok: "deal", no: "afraid", react: { rowan: [["고블린이 나를 무서워해서 도와준다니. 기분이 이상해.", "blink"], ["그냥 나가면 안 될까.", "sad"]], vistra: [["할머니, 푹 주무세요. 우리가 데려갈게요.", "smile"], ["너무 무서워하시네. 손이라도 잡아 드릴까?", "sad"]], callista: [["두려움도 동맹이 될 수 있지.", "calm"], ["아직 우리를 더 무서워하네.", "blink"]] } } },
        { text: "왕에게 말해 보지 그랬어.", once: true, to: "king" },
        { text: "좀 자 두는 게 좋겠어." },
      ],
    },
    fire: { lines: [zr("첫날 밤, 여자가 잤다. 성의 초가 다 켜졌다. 안 켠 초도. 부러진 초도. 한꺼번에."), zr("즈라는 불한테 물었다. 누가 불렀나. 불이 대답했다. 아무도. 우리는 왕을 보러 왔다.", "surprise"), zr("왕은 우르그다. 그런데 불은 탑을 보고 있었다. 이 말은 우르그한테 안 했다. 즈라는 오래 살고 싶다.", "blink")], do: [{ flag: "zra_fire" }, { flag: "rowan_blood" }, { xp: 75 }], to: "ask" },
    king: { lines: [zr("우르그는 돈을 본다. 심부름꾼은 문서를 본다. 불을 보는 건 즈라뿐이다.", "sad")], to: "ask" },
    afraid: { lines: [zr("데리고 나가다 깨우면? 여기서 불이 오면? 안 된다. 생각한다. 즈라는 생각한다.", "sad")], to: "ask" },
    deal: {
      lines: [n("즈라가 당신의 손을 덥석 잡는다. 뜨거운지 보려는 것이다."), zr("가져가라. 탑 열쇠다. 향 피우러 갈 때 쓰던 것이다. 이제 안 간다."), zr("잠풀도 준다. 즈라는 무서워서 못 먹었다. 솥에 넣으면 여럿이 잔다.", "blink")],
      do: [{ flag: "zra_deal" }, { flag: "tower_key" }, { flag: "sleepweed" }, { flag: "pact_chapel" }, { xp: 125 }],
    },
  },
};

export const altar: Scene = {
  title: "예배당의 제단",
  start: [{ if: { flag: "altar_seen" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("고블린의 신을 새긴 천이 제단을 덮었다. 천 밑의 돌은 더 오래되었다."), n("들추면 다른 이름들이 있다. 새벽의 라센더, 지식의 오그마, 행운의 티모라. 끌로 긁어냈지만 다 긁어내지는 못했다."), v("여신님, 여기서도 쫓겨나셨네요. 괜찮아요, 행운은 밟혀도 행운이에요.", "smile", { with: "vistra" })],
      do: [{ flag: "altar_seen" }],
      opts: [
        { text: "천을 걷고 제단을 닦는다.", check: { skill: "종교", dc: 11, adv: { with: "vistra" }, ok: "clean", no: "dust", react: { vistra: [["거봐, 웃으셨어. 방금 봤지? 촛대가 반짝했어.", "smile"], ["모서리부터 닦는 거야. 내가 할게.", "wink"]], rowan: [["수도원에서도 내가 닦았어. 매일.", "smile"], ["순서가 있어. 다음에 알려 줄게.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    clean: { lines: [n("긁힌 이름들이 저녁 빛을 받는다. 제단 뒤의 돌 하나가 헐겁다. 안에는 작은 병 둘과, 누군가 급히 숨긴 은화 몇 닢이 있다."), n("오래전에 도망친 사제의 것이다. 돌아오지 못했다.")], do: [{ potion: 2 }, { gold: 8 }, { xp: 50 }] },
    dust: { lines: [n("먼지가 일고, 재채기가 난다. 신들은 말이 없다. 원래도 말이 많은 편은 아니었다.")] },
    again: { lines: [n("이름들은 아직 거기 있다.")] },
  },
};

// ---- 로완의 탑

export const towerdoor: Scene = {
  title: "탑의 문",
  start: [{ if: { flag: "rowan_door" }, to: "open2" }, { if: { here: "den", not: "den_ok" }, to: "guarded" }, { to: "open" }],
  beats: {
    open2: { lines: [n("문은 열려 있다. 안쪽 손잡이가 있던 자리에는 구멍뿐이다.")] },
    guarded: { lines: [de("저기, 그 문은 안 돼요. 저 여기 있어요. 보이시죠?", "surprise")] },
    open: {
      lines: [n("문은 두껍고 자물쇠는 드워프의 것이다. 안에서 숫자를 세던 소리가 멈춘다. 발소리를 들은 것이다."), ro("…저녁은 아까 먹었는데.", { here: "rowan" })],
      opts: [
        { text: "열쇠를 돌린다.", if: { flag: "tower_key" }, to: "key" },
        { text: "자물쇠를 딴다.", if: { not: "tower_key" }, check: { skill: "손재주", dc: 15, adv: { flag: "lock_hint" }, ok: "pick", no: "jam", react: { cora: [["위 누르고, 아래 돌리고. 드워프들은 참 성실해.", "smile"], ["거기 말고 위. 위!", "blink"]], gureum: [["조용한 손이십니다.", "smile"], ["서두르지 않으셔도 됩니다. 로완은 기다릴 줄 압니다.", "calm"]] } } },
        { text: "어깨로 부순다.", check: { skill: "운동", dc: 17, adv: { race: ["halforc", "dragonborn"] }, ok: "bash", no: "bruise", react: { surina: [["셋에 함께 밉니다. 하나, 둘.", "fight"], ["어깨를 다치면 칼을 못 듭니다.", "blink"]], vistra: [["문이 졌다! 문이 졌어!", "laugh"], ["아야. 내가 다 아프네. 이리 와 봐.", "hurt"]] } } },
        { text: "물러난다." },
      ],
    },
    key: { lines: [n("걸쇠 둘이 차례로 물러난다. 문이 열리면서 따뜻한 공기가 나온다. 저녁인데, 여름 돌담 같은 온기다.")], do: [{ flag: "rowan_door" }, { xp: 75 }] },
    pick: { lines: [n("위, 그다음 아래. 자물쇠가 한숨처럼 열린다.")], do: [{ flag: "rowan_door" }, { xp: 125 }] },
    jam: { lines: [n("꼬챙이가 부러진다. 안에서 목소리가 말한다."), ro("위를 먼저 눌러야 해. 나도 안쪽에서 석 달… 아니, 사흘 봤거든.", "blink", { here: "rowan" })], do: [{ flag: "lock_hint" }] },
    bash: { lines: [n("문이 안쪽으로 넘어진다. 먼지 속에서 누군가 정확히 두 걸음 비켜서 있다. 문이 넘어올 자리를 미리 재 둔 것처럼.")], do: [{ flag: "rowan_door" }, { xp: 125 }] },
    bruise: { lines: [n("문은 꿈쩍도 하지 않는다. 어깨는 꿈쩍했다.")] },
  },
};

export const towerwall: Scene = {
  title: "탑의 바깥벽",
  start: [{ if: { flag: "tower_rope" }, to: "done" }, { to: "open" }],
  beats: {
    done: { lines: [n("밧줄이 창까지 걸려 있다.")] },
    open: {
      lines: [n("탑의 뒤편은 반쯤 허물어졌다. 어긋난 돌 사이로 손 넣을 데가 있고, 두 길쯤 위에 창이 하나 있다. 창살은 없다. 뛰어내릴 수 없는 높이라고 여긴 모양이다.")],
      opts: [
        { text: "구름에게 부탁한다.", if: { with: "gureum" }, to: "cloud" },
        { text: "맨손으로 기어오른다.", check: { skill: "운동", dc: 14, adv: { cls: ["monk", "rogue"] }, ok: "up", no: "slip", react: { surina: [["밧줄을 고정하십시오. 받치고 있겠습니다.", "calm"], ["받았습니다. 무게는 문제가 아닙니다.", "calm"]], cora: [["나보다 빨리 올라갔어. 자존심 상해.", "blink"], ["떨어질 땐 고양이처럼! 고양이처럼!", "shout"]] } } },
        { text: "내려다보지 않고 물러난다." },
      ],
    },
    cloud: { lines: [gu("잠시만 기다려 주십시오."), n("구름은 신을 벗어 가지런히 놓고, 벽을 걷는다. 기어오르는 게 아니라 정말로 걷는다. 곧 밧줄이 내려온다."), gu("…수도원의 종탑이 더 높았습니다. 로완은 늘 제가 데리러 갔지요.", "smile")], do: [{ flag: "tower_rope" }, { xp: 100 }] },
    up: { lines: [n("손끝에 창턱이 닿는다. 밧줄을 묶어 내린다. 안쪽 어둠에서 누군가 말한다."), ro("거기 문 아닌데.", "surprise", { here: "rowan" })], do: [{ flag: "tower_rope" }, { xp: 125 }] },
    slip: { lines: [n("돌 하나가 빠지고, 당신도 같이 빠진다. 다행히 아직 두 길이 안 되는 높이였다.")] },
  },
};

export const rowan: Scene = {
  start: [{ if: { flag: "rowan_in" }, to: "camp" }, { if: { flag: "rowan_camp" }, to: "waits" }, { if: { at: "tor", not: "rowan_met" }, to: "road" }, { if: { flag: "rowan_met" }, to: "again" }, { to: "meet" }],
  beats: {
    road: {
      lines: [
        n("여자가 마차에 기대서 있다. 잿빛 머리가 끝으로 갈수록 불씨처럼 붉다. 손목은 묶였지만, 매듭이 이상하게 느슨하다."),
        ro("해 있는 데 서 있는 거, 오랜만이야. 저 사람들이 굴대 고치는 동안만이래."),
        ro("오늘이 며칠이야?"),
        n("인사보다 먼저 묻는다. 대답이 아주 중요하다는 듯이."),
      ],
      do: [{ flag: "rowan_met" }],
      opts: [
        { text: "밤이에요. 아직.", if: { with: "cora" }, to: "night" },
        { text: "모르겠어요. 저도 상자 같은 데서 며칠을 보내서.", to: "lost" },
        { text: "그건 나중에. 구하러 왔어요.", to: "who" },
      ],
    },
    meet: {
      lines: [
        n("창가에 여자가 서 있다. 잿빛 머리가 끝으로 갈수록 불씨처럼 붉고, 손끝에는 벽을 긁은 돌가루가 묻었다. 도망치기 좋은 자리도, 싸우기 좋은 자리도 아니다. 달이 보이는 자리다."),
        ro("오늘이 며칠이야?"),
        n("인사보다 먼저 묻는다. 대답이 아주 중요하다는 듯이."),
      ],
      do: [{ flag: "rowan_met" }],
      opts: [
        { text: "스무이레요. 하루 틀리게 말해 준 사람이 미안하대요.", if: { flag: "right_date" }, to: "date" },
        { text: "밤이에요. 아직.", if: { with: "cora" }, to: "night" },
        { text: "모르겠어요. 저도 상자 같은 데서 며칠을 보내서.", to: "lost" },
        { text: "그건 나중에. 구하러 왔어요.", to: "who" },
      ],
    },
    date: { lines: [n("여자는 벽으로 돌아서서, 마지막 줄 옆에 줄 하나를 더 긋는다."), ro("역시. 하나가 비었더라고. 달이 안 맞았어.", "smile"), ro("고마워. 이제 맞아. 이거 하나는 내가 갖고 있거든. 날짜는 아무도 못 가져가.")], do: [{ xp: 50 }, { flag: "rowan_trust" }], to: "who" },
    night: { lines: [n("로완의 눈이 커진다. 당신이 아니라, 당신 옆의 하플링을 보고."), ro("…그 목소리. 뚜껑 틈으로. 밤이라고 대답해 준 사람.", "surprise"), c("어. 응. 그때 그냥 닫아서 미안해. 못은 두 개 덜 박아 놨어.", "sad"), ro("알아. 그걸로 숨 쉬었어.", "smile")], do: [{ xp: 75 }, { flag: "rowan_trust" }], to: "who" },
    lost: { lines: [n("여자가 당신을 다시 본다. 이번에는 사람을 보는 눈이다."), ro("그럼 너도 짐이었구나."), n("잠시 뒤, 고개를 젓는다."), ro("아니다. 그 말 취소. 그 말은 아무한테도 안 쓰기로 했어.", "blink")], do: [{ flag: "rowan_trust" }], to: "who" },
    who: {
      lines: [
        ro("로완이야. 성은 없어. 있다는 사람들이 나를 여기 넣었고.", "calm"),
        s("…로완 님. 저는 그 상자를 지키던 호위대장입니다. 안에 사람이 있는 줄 알면서 맡았고, 지키지도 못했습니다.", "sad", { with: "surina" }),
        ro("하루 두 번 물 넣어 준 사람이구나. 발소리 알아. …그 얘기는 나중에 하자. 오래 걸릴 것 같으니까.", "sad", { with: "surina" }),
        s("하나만 지금 말씀드리겠습니다. 빼앗길 것 같으면 죽이라는 명령이 있었습니다. 어겼습니다.", "sad", { with: "surina", flag: "surina_order" }),
        ro("그럼 그날부터는 네가 준 날이네. 세어 둘게.", "calm", { with: "surina", flag: "surina_order" }),
      ],
      to: "ask",
    },
    again: { lines: [ro("다시 왔네. 다들 한 번 보고 안 오던데.", "smile")], to: "ask" },
    ask: {
      lines: [ro("구하러 온 거랑 가지러 온 거랑, 뭐가 달라? 진짜로 묻는 거야. 여기선 둘 다 문을 따고 들어오거든.", undefined, { not: "rowan_moved" }), ro("구하러 온 거랑 가지러 온 거랑, 뭐가 달라? 진짜로 묻는 거야. 둘 다 마차 문부터 열거든.", undefined, { flag: "rowan_moved" })],
      opts: [
        { text: "어디로 갈지 당신이 정해요. 그게 달라요.", to: "choose" },
        { text: "꿈에서 당신을 봤어요. 상자 안에 있는.", if: { flag: "dream_touch", not: "rowan_dream" }, to: "dreamt" },
        { text: "꿈에서 누가 바퀴 도는 수를 세고 있었어요.", if: { flag: "dream_count", not: "rowan_dream" }, to: "dreamt" },
        { text: "꿈에서 상자를 두드리는 소리를 들었어요. 두 번.", if: { flag: "dream_knock", not: "rowan_dream" }, to: "dreamt" },
        { text: "구름이 성 밑에서 기다려요. 며칠째.", if: { flag: "gureum_met", not: ["gureum_in", "gureum_camp", "gureum_left", "gureum_dead", "gureum_gone"] }, once: true, to: "cloud" },
        { text: "사람들은 왜 당신을 원하죠?", once: true, to: "blood" },
        { text: "자는 동안 불이 켜진다던데요.", if: { flag: "rowan_fire" }, once: true, to: "fire" },
        { text: "심부름꾼에게 데려가기로 했어요. 미안하지만.", if: { here: "valen", not: "rowan_moved" }, to: "sold" },
        { text: "잠시만 기다려요. 길을 열고 올게요." },
      ],
    },
    dreamt: {
      lines: [
        n("로완이 손을 들다 만다. 널빤지가 있어야 할 높이에서."),
        ro("…같은 자리에 손을 댄 사람이 있었어. 꿈인 줄 알았는데.", "surprise", { flag: "dream_touch" }),
        ro("삼천백여섯. 거기서 멈췄어. 네가 듣고 있는 것 같아서.", "surprise", { flag: "dream_count", not: "dream_touch" }),
        ro("'누구 있어요'라는 뜻이었어. 똑똑. 너는 뭐라고 했어?", "surprise", { flag: "dream_knock", not: ["dream_touch", "dream_count"] }),
        n("그게 꿈이었는지, 자는 동안 불이 켜지는 것과 같은 일이었는지는 둘 다 묻지 않는다."),
        ro("그럼 처음 보는 거 아니네, 우리.", "shy"),
      ],
      do: [{ flag: "rowan_dream" }, { flag: "rowan_trust" }, { xp: 75 }], to: "ask",
    },
    cloud: { lines: [n("로완이 손으로 입을 막는다. 웃는 건지 우는 건지 알 수 없다."), ro("그 바보. 헤엄도 못 치면서 물가에.", "laugh"), ro("…구름이 왔으면, 돌아갈 데가 아직 있는 거네.", "shy")], do: [{ flag: "rowan_trust" }, { xp: 50 }], to: "ask" },
    blood: {
      lines: [
        ro("내 피가 왕의 피래. 나는 수도원 문 앞에 있던 아기고. 싸고 있던 천에 푸른 실로 이름이 있었어. 그게 다야."),
        ro("뒤에 뭐가 더 수놓여 있었는데, 뜯은 자국이 있었어. 누가 뜯었는지는 원장님도 모른댔고.", "sad", { flag: "saw_name" }),
        ro("진짜면 왕이 되래. 가짜면 없던 사람이 되래. 이상하지. 어느 쪽에도 로완은 없어.", "blink"),
      ],
      do: [{ flag: "rowan_blood" }, { xp: 50 }],
      to: "ask",
    },
    fire: { lines: [n("로완이 두 손을 소매 속에 넣는다."), ro("꿈을 꾸면 그래. 어렸을 땐 촛불 하나였는데. 여기선 온 성이라더라."), ro("무서워하는 게 맞아. 나도 그러니까. 내 옆에서 자는 사람은 물통을 하나 두는 게 좋아.", "sad"), v("난 드워프야. 대장간 옆에서 컸어. 따뜻하면 잠만 잘 와.", "smile", { with: "vistra" })], do: [{ flag: "rowan_fire" }], to: "ask" },
    choose: {
      lines: [n("한동안 대답이 없다. 창밖에서 달이 돌 하나만큼 움직인다.", { not: "rowan_moved" }), n("한동안 대답이 없다. 풀밭 위로 구름 그림자가 하나 지나간다.", { flag: "rowan_moved" }), ro("…그런 말은 처음 듣는데, 어떻게 대답하는 건지 모르겠네.", "shy")],
      opts: [
        { text: "같이 가요.", if: { room: true }, to: "join" },
        { text: "야영지에서 만나요. 거기는 조용해요.", to: "tocamp" },
        { text: "구름과 함께 돌아가요. 여기 일은 우리가 맡을게요.", if: { flag: "gureum_met", not: ["gureum_in", "gureum_camp", "gureum_left", "gureum_dead", "gureum_gone"] }, to: "home" },
        { text: "조금만 더 이야기해요.", to: "ask" },
      ],
    },
    join: {
      lines: [
        ro("조건 있어. 날짜는 내가 셀 거야. 그리고 그 말, 짐이라는 말, 아무도 안 쓰기."),
        ro("대신 불은 내가 맡을게. 맡아 볼게.", "smile"),
        gu("…로완.", "sad", { with: "gureum" }),
        ro("늦었잖아.", "laugh", { with: "gureum" }),
        gu("면목 없어. 걸음이 늦었어.", "smile", { with: "gureum" }),
        n("로완이 일행이 되었다."),
      ],
      do: [{ flag: "rowan_in" }, { flag: "rowan_saved" }, { join: true }, { xp: 300 }],
    },
    tocamp: { lines: [ro("불 있는 데지? …내가 만든 거 말고, 그냥 불.", "smile"), n("로완은 벽의 줄을 손바닥으로 쓸고, 돌아보지 않고 나간다.", { not: "rowan_moved" }), n("로완은 손목의 끈을 풀어 마차 바퀴에 나비매듭으로 묶어 두고, 돌아보지 않고 걷는다.", { flag: "rowan_moved" })], do: [{ flag: "rowan_saved" }, { flag: "rowan_camp" }, { leave: true }, { xp: 300 }] },
    home: { lines: [ro("돌아간다."), n("로완은 그 말을 아껴 둔 사탕처럼 입안에서 굴려 본다."), ro("응. 돌아갈래. 거기 가서, 내가 누군지는 내가 정할게.", "smile"), ro("너희 이름 알려 줘. 날짜 옆에 적어 두게.", "shy")], do: [{ flag: "rowan_saved" }, { flag: "rowan_free" }, { flag: "gureum_free" }, { off: "gureum" }, { leave: true }, { xp: 400 }] },
    sold: {
      lines: [n("로완은 놀라지 않는다. 그래서 더 나쁘다."), ro("…고마워. 솔직하게 말해 준 건 네가 처음이야.", "sad"), n("방 안의 공기가 천천히 더워진다."), ro("그런데 이번에는 안 갈래.", "fight")],
      opts: [{ text: "그럼 억지로라도. (무기를 든다)", do: [{ turn: true }] }, { text: "…그래요. 가지 마요.", to: "relent" }],
    },
    relent: { lines: [n("더위가 가신다. 로완이 제 손끝을 오래 바라본다."), ro("방금 거, 참은 거야. 봤어? 내가 참았어.", "surprise")], do: [{ flag: "rowan_trust" }], to: "ask" },
    // ---- 일행이 된 뒤
    camp: {
      lines: [ro("왜? 오늘은 아무것도 안 태웠어.", "blink")],
      opts: [
        { text: "날짜는 왜 세는 거예요?", once: true, to: "count" },
        { text: "광산의 문 이야기를 들었어요.", if: { flag: "mine_door" }, once: true, to: "door" },
        { text: "탐이 돌려 달래요. 이 천, 당신 거라고.", if: { flag: "rowan_cloth", not: "rowan_named" }, once: true, to: "cloth" },
        { text: "구름은 어떤 사람이에요?", if: { flag: "gureum_met" }, once: true, to: "ofGureum" },
        { text: "처음 본 저를 왜 믿었어요?", if: { flag: "rowan_trust" }, once: true, to: "trust" },
        ...PART,
      ],
    },
    cloth: { lines: [n("로완이 천을 펴서 푸른 실을 손끝으로 따라간다. 뜯긴 자리에서 손가락이 멎는다."), ro("코 풀라고 줬는데. 안 풀었구나, 그 애.", "laugh"), ro("…이름이 돌아왔네. 고마워. 이건 내가 갖고 있을게.", "shy")], do: [{ flag: "rowan_trust" }, { flag: "rowan_named" }, { xp: 50 }], to: "camp" },
    count: { lines: [ro("상자 안에서는 할 게 그것밖에 없었어. 그런데 세다 보니까, 센 날은 내 날 같더라."), ro("안 센 날은 그냥 지나간 날이고.", "smile")], to: "camp" },
    door: { lines: [ro("피를 알아보는 문. 가면 알 수 있는 거지. 진짜인지 아닌지.", "sad"), ro("있잖아, 알고 싶어. 근데 알고 나면 문이 정한 게 되잖아. 내가 아니라."), ro("그러니까 가더라도, 내가 가자고 하면 가는 거야. 약속.", "calm")], do: [{ flag: "rowan_door_vow" }, { xp: 50 }], to: "camp" },
    ofGureum: { lines: [ro("같이 컸어. 내가 종탑에 올라가면 데리러 왔고, 내가 초를 태우면 자기가 태웠다고 했고."), ro("거짓말을 못해. 못하니까, 말을 안 해. 나한테 안 하는 말이 하나 있어. 알아. 기다리는 중이야.", "blink")], do: [{ flag: "gureum_hint" }], to: "camp" },
    trust: { lines: [ro("너는 문을 열고 나서 비켜섰어. 다들 문을 막고 서거든.", "smile", { not: "rowan_moved" }), ro("다들 어디로 데려갈지부터 말하는데, 너는 어디로 갈 거냐고 물었어.", "smile", { flag: "rowan_moved" })], to: "camp" },
    ...partings("rowan", "로완이", {
      ask: [ro("남으라고? …정한 거야, 부탁이야? 부탁이면 괜찮아.", "blink")],
      stay: [ro("응. 다시 말해 봐. '같이 가요.' 그 말 좋더라.", "smile")],
      waits: [ro("나 화 안 났어. 진짜로. …조금 났었어. 이제 됐어.", "shy", { flag: "rowan_sore" }), ro("사흘 기다렸어. 아니, 나흘. 줄 그어 놨어.", "smile")],
      back: [ro("좋아. 신발은 벌써 신었어.", "laugh")],
    }),
  },
};

// ---- 구름

export const gureum: Scene = {
  start: [
    { if: { flag: "gureum_in" }, to: "camp" },
    { if: { flag: "gureum_camp" }, to: "waits" },
    { if: { flag: "rowan_given" }, to: "given" },
    { if: { flag: "rowan_dead" }, to: "mourn" },
    { if: { flag: "rowan_in", with: "rowan" }, to: "reunion" },
    { if: { flag: "rowan_saved" }, to: "saved" },
    { if: { flag: "gureum_met" }, to: "again" },
    { to: "meet" },
  ],
  beats: {
    meet: {
      lines: [
        n("물가에 작은 불이 있다. 연기가 나지 않게 마른 가지만 골라 태운 불이다. 그 앞에 앉은 사람은 누가 오는 줄 진작 알면서도, 찻물이 끓을 때까지 돌아보지 않는다."),
        gu("앉으시지요. 물이 막 끓었습니다."),
        gu("구름이라고 합니다. 연이도에서 났고, 이 땅의 수도원에서 자랐습니다. 저 탑에 있는 사람을 데리러 왔습니다.", undefined, { not: "rowan_moved" }),
        n("구름이 성의 북동쪽 탑을 올려다본다. 여기서는 창 하나가 똑바로 보인다. 그래서 여기 앉은 것이다.", { not: "rowan_moved" }),
        gu("구름이라고 합니다. 연이도에서 났고, 이 땅의 수도원에서 자랐습니다. 저 탑에 있던 사람을 데리러 왔습니다.", undefined, { flag: "rowan_moved" }),
        gu("간밤에 창문을 막은 마차가 동쪽 황야로 나갔고, 그 뒤로 탑에 불이 켜지지 않습니다. 쫓을지 기다릴지, 차 한 잔만큼만 생각하던 참입니다.", "sad", { flag: "rowan_moved" }),
      ],
      do: [{ flag: "gureum_met" }],
      to: "ask",
    },
    again: { lines: [gu("탑의 창에 오늘도 불이 켜졌다 꺼졌습니다. 살아 있다는 뜻입니다.", undefined, { not: "rowan_moved" }), gu("탑의 창이 어둡습니다. 간밤에 동쪽 황야로 나간 마차에 로완이 탔을 겁니다.", "sad", { flag: "rowan_moved" })], to: "ask" },
    ask: {
      lines: [gu("무엇을 도와드리면 되겠습니까.")],
      opts: [
        { text: "여기서 며칠이나 지켜본 거예요?", once: true, to: "days" },
        { text: "들어가는 길을 알아요?", if: { not: "rowan_moved" }, once: true, to: "way" },
        { text: "로완은 어떤 사람이에요?", once: true, to: "rowan" },
        { text: "로완이 노려지는 까닭을 알고 있군요.", if: { flag: "rowan_blood" }, check: { skill: "통찰", dc: 14, ok: "secret", no: "silent", react: { callista: [["모르는 게 아니야. 말하지 않는 거야. 차이가 크지.", "calm"], ["저 침묵은 문이 아니라 벽이네.", "blink"]], surina: [["지키는 비밀이 있는 얼굴입니다. 압니다, 그 얼굴.", "calm"], ["캐물을 일이 아닌 듯합니다.", "calm"]] } } },
        { text: "같이 가요. 혼자보다는 여럿이 낫지요.", if: { room: true }, to: "join" },
        { text: "야영지에서 기다려 주시겠어요? 저희가 데려올게요.", to: "tocamp" },
        { text: "조금 더 지켜봐 주세요." },
      ],
    },
    days: { lines: [gu("사흘입니다. 정문의 교대는 하루 세 번, 졸음은 하루 다섯 번."), gu("혼자 들어가 데리고 나올 수는 있습니다. 다만 나오는 길에 몇이 다칩니다. 로완은 그걸 싫어합니다. 그래서 다른 길을 기다렸습니다.")], do: [{ flag: "gureum_days" }], to: "ask" },
    way: { lines: [gu("물길이 틈의 바닥으로 이어집니다. 쓰러진 탑 밑을 기어가면 감옥이 있고, 그 옆에 사다리가 있습니다. 오르면 탑의 앞마당입니다."), gu("늑대는 물 건너의 냄새를 못 맡습니다. 용병은 위만 봅니다.", "calm")], do: [{ flag: "ladder_hint" }, { flag: "water_way" }, { xp: 50 }], to: "ask" },
    rowan: { lines: [n("구름은 찻잔을 두 손으로 감싼다."), gu("여덟 살에 제 경전을 태웠습니다. 꿈을 꾸다가요. 열 살에는 그걸 처음부터 끝까지 외워서 다시 적어 주었습니다. 틀린 글자가 셋 있습니다. 저는 그 책으로 읽습니다.", "smile")], do: [{ flag: "gureum_book" }], to: "ask" },
    secret: { lines: [n("찻잔이 아주 잠깐 멈춘다. 물결은 멈추지 않았다."), gu("…로완이 맡겨지던 날, 저는 문을 연 아이였습니다. 본 것이 있습니다. 말하지 않기로 약속했습니다."), gu("약속한 상대는 돌아가셨습니다. 약속은 아직 살아 있습니다. 부디, 로완에게는.", "sad")], do: [{ flag: "gureum_secret" }, { xp: 100 }], to: "ask" },
    silent: { lines: [gu("차가 식습니다.", "calm"), n("거짓말은 하지 않았다. 대답도 하지 않았다.")], to: "ask" },
    join: { lines: [n("구름은 불을 끄고, 그 자리를 흙으로 덮고, 위에 돌 하나를 올려놓는다."), gu("발밑은 제가 보겠습니다. 앞을 보십시오."), n("구름이 일행이 되었다.")], do: [{ flag: "gureum_in" }, { join: true }] },
    tocamp: { lines: [gu("알겠습니다. 기다리는 일은 익숙합니다. 다만…"), gu("로완이 다치면, 제가 갑니다.", "calm")], do: [{ flag: "gureum_camp" }, { leave: true }] },
    reunion: {
      lines: [
        n("찻잔이 떨어진다. 구름은 줍지 않는다."),
        ro("구름.", "surprise", { with: "rowan" }),
        gu("…말랐네.", "sad"),
        ro("너는 더 탔고.", "laugh", { with: "rowan" }),
        n("두 사람은 안지 않는다. 이마를 맞댄다. 수도원의 아이들이 하는 인사인 모양이다. 물가의 불이 한 뼘쯤 높아졌다가 도로 낮아진다."),
        gu("은혜를 입었습니다. 갚는 법은 하나밖에 모릅니다. 함께 걷겠습니다.", "smile"),
      ],
      do: [{ flag: "gureum_met" }, { flag: "reunion" }, { xp: 150 }],
      opts: [
        { text: "같이 가요.", if: { room: true }, to: "join" },
        { text: "야영지에서 봐요.", to: "tocamp" },
        { text: "두 사람은 돌아가도 돼요. 정말로.", to: "homeward" },
      ],
    },
    homeward: { lines: [n("두 사람이 서로를 본다. 말은 하지 않는다. 오래 함께 산 사람들의 회의다."), ro("돌아가면 또 누가 상자를 들고 올 거야. 이번엔 수도원으로.", "sad", { with: "rowan" }), gu("그러니 끝을 보고 돌아가겠습니다. 저는 뒤에서 따르지요. 필요하면 부르십시오.", "calm")], do: [{ flag: "gureum_camp" }, { leave: true }] },
    saved: { lines: [n("구름은 이미 불을 끄고 있다. 탑의 창이 어두운 것을 보았을 텐데, 걱정하는 얼굴이 아니다."), gu("걸어서 나가는 것을 보았습니다. 제 발로. …그거면 됩니다.", "smile")], do: [{ flag: "gureum_met" }, { xp: 50 }], opts: [{ text: "같이 가요.", if: { room: true }, to: "join" }, { text: "로완은 야영지에 있어요. 먼저 가 계세요.", if: { flag: "rowan_camp" }, to: "tocamp" }, { text: "조금 이따 봐요." }] },
    given: { lines: [n("구름은 신을 신고 있다. 끈을 두 번 묶는다."), gu("용병들과 향냄새 하나가 문을 나가는 것을 보았습니다. 당신들이 비켜 준 것도."), gu("탓하지 않겠습니다. 탓하는 동안 멀어지니까요.", "calm"), n("구름은 뛰지 않는다. 그런데도 눈 깜짝할 사이에 멀어진다.")], do: [{ flag: "gureum_met" }, { flag: "gureum_chase" }, { off: "gureum" }, { leave: true }] },
    mourn: { lines: [n("탑의 창은 어둡다. 구름은 찻잔 두 개에 물을 따르고, 하나는 맞은편에 놓는다."), gu("…압니다. 불이 가르쳐 주었습니다. 한꺼번에 꺼졌으니까요.", "sad"), gu("사흘은 여기 있겠습니다. 날짜를 세어 줄 사람이 필요하니까요.")], do: [{ flag: "gureum_met" }] },
    // ---- 일행이 된 뒤
    camp: {
      lines: [gu("예. 듣고 있습니다.")],
      opts: [
        { text: "연이도는 어떤 곳이에요?", once: true, to: "home" },
        { text: "태운 경전은 아직 가지고 있어요?", if: { flag: "gureum_book" }, once: true, to: "book" },
        { text: "말하지 않기로 한 약속 말인데요.", if: { flag: "gureum_secret" }, once: true, to: "vow" },
        { text: "수리나와는 잘 지내요?", if: { with: "surina" }, once: true, to: "ofSurina" },
        ...PART,
      ],
    },
    home: { lines: [gu("사당이 삼백 개쯤 있고, 다리는 그보다 많습니다. 다리마다 신이 있다고들 하지요."), gu("일곱 살에 떠났습니다. 기억하는 다리는 둘뿐인데, 하나는 아마 꿈입니다.", "smile")], to: "camp" },
    book: { lines: [n("구름이 품에서 작은 책을 꺼낸다. 어린아이의 글씨다."), gu("'물은 낮은 데로 흐른다'가 '불은 낮은 데로 흐른다'로 되어 있습니다. 고치지 않았습니다.", "smile")], to: "camp" },
    vow: { lines: [gu("때가 오면 로완에게 먼저 말하겠습니다. 당신이 아니라."), gu("서운해하지 마십시오. 순서의 문제입니다.", "calm")], do: [{ flag: "gureum_vow" }], to: "camp" },
    ofSurina: { lines: [gu("새벽마다 나란히 몸을 풉니다. 서로 아무 말도 하지 않습니다. 아주 좋은 대화입니다.", "smile"), s("동감입니다.", "calm")], to: "camp" },
    ...partings("gureum", "구름이", {
      ask: [gu("불을 지키고 있으라는 말씀이군요.")],
      stay: [gu("그러지요. 신은 벗지 않았습니다.", "smile")],
      waits: [gu("차가 세 번 식었습니다. 네 번째 물을 올리지요.", "smile")],
      back: [gu("걷는 편이 낫습니다. 앉아 있으면 생각이 많아집니다.")],
    }),
  },
};
