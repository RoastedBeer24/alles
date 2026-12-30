// 크래그모 소굴의 대본: 초병 스캅, 부두목 모크, 우두머리 구르즈, 갇힌 마부와 짐꾼, 그리고 손대면 일이 벌어지는 것들.
// 방마다의 내용은 docs/act1/lair.md에 있다. 청부한 사람의 이름은 어디에도 적지 않는다.

import { n, voice } from "./say";
import type { Scene } from "./types";

const s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan");
const sk = voice("skab"), mo = voice("mok"), gu = voice("gurz"), ma = voice("maren"), ta = voice("tam");

// ---- 정문

export const skab: Scene = {
  start: [{ if: { flag: "pact_guard" }, to: "passed" }, { if: { flag: "skab_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("굴 안쪽에서 고블린 하나가 붉은 모자를 눈썹까지 눌러쓰고 걸어 나온다. 창보다 하품이 먼저 나온다."),
        sk("거기 서. 누구냐. 고기냐, 손님이냐. 고기면 저쪽, 손님이면… 손님은 온 적 없다.", "blink"),
        n("그의 눈이 자꾸 굴 안쪽의 큰 북으로 간다. 세 번만 울리면 온 굴이 깬다는 것을, 그도 당신도 안다."),
      ],
      do: [{ flag: "skab_met" }],
      to: "ask",
    },
    again: { lines: [sk("또 너냐. 고기냐, 손님이냐. 아직 못 정했냐?", "blink")], to: "ask" },
    passed: { lines: [sk("손님이다. 스캅이 정했다. 북 만지지 마라. 늑대도 만지지 마라. 늑대는 손 문다. 북은 스캅이 문다.", "smile")] },
    ask: {
      lines: [n("뒤쪽의 둘이 탁자에서 고개를 들었다가, 아직은 도로 뼈다귀 굴리기로 돌아간다.")],
      opts: [
        { text: "'이빨은 하나, 배는 여럿.'", if: { flag: "post_word" }, do: [{ flag: "pact_guard" }, { flag: "pact_rounds" }], to: "word" },
        { text: "네버윈터에서 왔다. 새 금화를 보낸 쪽에서.", if: { flag: "hired_blades" }, check: { skill: "기만", dc: 11, ok: "envoy", no: "smell", react: { callista: [["어깨가 좋았어. 심부름꾼은 다 어깨로 말하거든.", "smile"], ["사신이 신발에 진흙을 묻히고 다니진 않지.", "blink"]], surina: [["…그 이름을 빌리다니, 속이 좋지 않습니다.", "sad"], ["제 뒤로.", "fight"]], cora: [["와. 나보다 낫다.", "surprise"], ["손을 너무 많이 썼어!", "surprise"]] } } },
        { text: "고기다. 배달 왔어. (자루를 두드린다)", if: { meat: 2 }, do: [{ meat: -2 }, { flag: "pact_guard" }], to: "meat" },
        { text: "셋을 세겠다. 셋까지 셀 줄은 알겠지.", check: { skill: "위협", dc: 13, adv: { flag: "beat_post" }, ok: "cower", no: "drum", react: { surina: [["셋까지 가지 않아 다행입니다.", "smile"], ["북을 막으십시오! 북!", "shout"]], vistra: [["쟤, 둘 다음을 고민하는 얼굴이었어.", "laugh"], ["좋아, 시끄럽게 가자고!", "fight"]], naivara: [["다리가 풀렸군.", "calm"], ["북까지 열다섯 걸음. 먼저 닿아라.", "fight"]] } } },
        { text: "기습한다. (무기를 든다)", do: [{ turn: true }] },
        { text: "물러난다." },
      ],
    },
    word: { lines: [sk("어. 암호 안다. 그럼 우리 편이다. 우리 편치고 크다.", "surprise"), n("그가 모자를 고쳐 쓰며 옆으로 비킨다. 의심보다 하품이 먼저 찾아온 모양이다."), sk("못가 도는 놈한테도 말한다. 턱 위 놈들은 모른다. 걔들은 귀가 멀다. 위에 있어서.")], do: [{ xp: 75 }] },
    envoy: { lines: [sk("반짝이는 거 또 줄 거냐? 새 거? 안 깨문 거?", "laugh"), n("그가 모자를 벗어 가슴에 댔다가, 추운지 얼른 도로 쓴다. 예절이라고 배운 모양이다."), sk("대장 저 위에 있다. 다리 건너면 빠르다. 비탈로 가면 안 젖는다. 대장, 심부름꾼은 안 먹는다. 거의.")], do: [{ flag: "pact_guard" }, { flag: "pact_rounds" }, { xp: 75 }] },
    smell: { lines: [n("고블린이 까치발을 하고 당신의 소매를 킁킁거린다."), sk("네버윈터 놈은 비누 냄새 난다. 너는 풀 냄새 난다. 길 냄새 난다.", "blink"), sk("…상단 냄새다.", "surprise")], to: "ask" },
    meat: { lines: [sk("배달! 스캅은 아무것도 안 시켰다. 그런데 받는다.", "laugh"), n("그는 고기를 모자 속에 넣고 그대로 눌러쓴다. 기름이 이마로 흐른다."), sk("여기까지는 간다. 못가 놈은 스캅 말 안 듣는다. 알아서 해라.")], do: [{ xp: 50 }] },
    cower: { lines: [sk("하나 다음에… 하나 다음에 뭐냐. 벌써 셋이냐?", "sad"), n("그가 창을 벽에 세워 두고 두 손을 모자 위에 얹는다. 뒤의 둘도 뼈다귀만 들여다본다."), sk("스캅 오늘 아무도 못 봤다. 북도 못 봤다.")], do: [{ flag: "pact_guard" }, { xp: 75 }] },
    drum: { lines: [sk("셋은 안다! 북 세 번! 북이 셋이다!", "shout")], do: [{ turn: true }] },
  },
};

/** 경보의 북. */
export const drum: Scene = {
  title: "경보의 북",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("고블린 키보다 큰 북이다. 소가죽은 아니다. 무슨 가죽인지는 군데군데 남은 털 빛깔로 짐작할 뿐이다."), n("가죽을 죄는 끈이 북통을 한 바퀴 돌아 매듭 하나로 모인다. 그 매듭만 풀면 전부 풀린다.")],
      opts: [
        { text: "매듭을 소리 없이 푼다.", check: { skill: "손재주", dc: 12, adv: { with: "cora" }, ok: "slack", no: "boom", react: { cora: [["완벽해. 쟤는 이제 그냥 통이야.", "smile"], ["어, 어, 어. 잡아!", "surprise"]], vistra: [["북이 하품하는 것 같네.", "smile"], ["…나 아니야. 나 안 건드렸어.", "blink"]], naivara: [["조용하군. 좋다.", "calm"], ["들었다. 못가의 놈이.", "surprise"]] } } },
        { text: "젖은 이끼를 가죽에 문질러 소리를 죽인다.", check: { skill: "자연", dc: 11, ok: "slack", no: "boom", react: { naivara: [["숲에서 쓰는 수다. 잘했다.", "smile"], ["마른 이끼였다.", "blink"]], callista: [["악기한테는 못 할 짓이네. 잘했어.", "wink"], ["소리가 더 좋아졌잖아!", "surprise"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    slack: { lines: [n("가죽이 한숨 쉬듯 푹 꺼진다. 이제 이 북으로는 꼬르륵 소리도 못 낸다.")], do: [{ flag: "drum_out" }, { xp: 50 }] },
    boom: { lines: [n("끈이 튕기며 가죽을 한 번 친다. 낮은 소리가 굴의 벽을 타고 안쪽으로, 더 안쪽으로 걸어 들어간다."), n("한 번뿐이다. 경보는 세 번이다. 그래도 어딘가에서 웃음소리 하나가 뚝 그친다. 북통은 옆으로 쓰러져 갈라졌다.")], do: [{ flag: "drum_out" }] },
  },
};

// ---- 늑대 우리

export const wolfpen: Scene = {
  title: "묶인 늑대들",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("말뚝 셋, 사슬 셋, 늑대 셋. 갈비뼈를 셀 수 있을 만큼 말랐다. 빈 그릇은 하도 핥아서 바닥이 반들거린다."),
        n("가장 큰 놈이 당신의 냄새를 맡다가 귀를 세운다. 회색턱의 냄새가 아직 당신의 손에 남아 있다.", { flag: "wolf_friend" }),
        a("골짜기 무리의 새끼들이다. 덫에 걸려 끌려왔다.", "sad", { with: "naivara" }),
      ],
      opts: [
        { text: "고기를 나누어 던져 준다.", if: { meat: 2 }, do: [{ meat: -2 }], to: "fed" },
        { text: "눈을 낮추고 천천히 손을 내민다.", check: { skill: "조련", dc: 14, adv: { flag: "wolf_friend" }, ok: "fed", no: "snarl", react: { naivara: [["서두르지 않았군. 그래서 된 거다.", "smile"], ["물러서라. 지금은 배고픔이 말하고 있다.", "calm"]], vistra: [["나도, 나도 만져 볼래.", "smile"], ["손가락 다 있어? 세어 봐!", "surprise"]], surina: [["짐승이 사람을 알아보는군요.", "smile"], ["사슬이 짧아 다행입니다.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    snarl: { lines: [n("사슬이 한꺼번에 팽팽해진다. 이빨 셋이 당신의 얼굴 앞 한 뼘에서 멈춘다. 말뚝 하나가 조금 기울었다."), n("더 다가가려면 빈손으로는 안 된다.")] },
    fed: {
      lines: [n("세 마리가 소리 없이 먹는다. 다 먹은 뒤에도 으르렁거리지 않는다. 가장 큰 놈이 제 목의 쇠고리를 당신 무릎에 가만히 댄다.")],
      do: [{ xp: 50 }],
      opts: [
        { text: "사슬을 풀고, 불빛이 있는 위쪽을 가리킨다.", if: { not: ["beat_feast", "feast_asleep"] }, to: "hunt" },
        { text: "사슬을 풀고 정문 쪽을 가리킨다. 집에 가라.", to: "home" },
        { text: "먹이기만 하고 물러난다.", to: "stay" },
      ],
    },
    hunt: {
      lines: [
        n("쇠고리가 바닥에 떨어진다. 늑대들은 당신을 한 번 보고, 고기 굽는 냄새가 내려오는 비탈을 본다."),
        n("잠시 뒤 위쪽에서 노랫소리가 비명으로 바뀐다. 냄비가 구르고, 누군가 늑대의 이름을 부르며 사과한다. 늑대들은 받아 주지 않는다."),
        n("회색 그림자 셋이 피 묻은 입으로 달려 내려와, 뒤돌아보지 않고 정문을 빠져나간다."),
      ],
      do: [{ rout: "cooks", n: 2 }, { rout: "feast", n: 1 }, { gone: "pen" }, { flag: "wolves_loose" }, { xp: 75 }],
    },
    home: { lines: [n("늑대들은 달리지 않는다. 걷는다. 묶여 있던 만큼 걷고, 거기서 한 걸음 더 내딛고 나서야 뛴다."), a("길을 기억하고 있다. 다행이다.", "smile", { with: "naivara" }), n("먼 곳에서 긴 울음 하나가 대답한다.", { flag: "greyjaw_free" })], do: [{ gone: "pen" }, { flag: "wolves_loose" }, { xp: 100 }] },
    stay: { lines: [n("늑대들이 앞발에 턱을 얹는다. 당신이 다시 지나가도 짖지 않을 것이다. 먹여 준 쪽을 잊지 않는 놈들이다.")] },
  },
};

// ---- 갇힌 이들

const FREE = [
  { text: "자물쇠를 딴다.", skill: "손재주" as const, dc: 12 },
  { text: "창살을 벌린다.", skill: "운동" as const, dc: 13 },
];
/** 우리의 문. */
const cellDoor = (title: string, flag: string, look: string, open: string): Scene => ({
  title,
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n(look)],
      opts: [
        { text: "열쇠로 연다.", if: { flag: "cell_key" }, do: [{ flag }], to: "done" },
        ...FREE.map(({ text, skill, dc }) => ({
          text, check: { skill, dc, adv: { with: skill === "운동" ? ("surina" as const) : ("cora" as const) }, ok: "done", no: "stuck", react: {
            cora: [["싸구려 자물쇠. 만든 놈도 싸구려.", "smile"], ["비켜 봐. 아니, 조금만 더 비켜 봐.", "blink"]],
            surina: [["문이 열렸습니다. 천천히 나오십시오.", "smile"], ["소리가 큽니다. 지키는 자가 듣겠습니다.", "calm"]],
            vistra: [["됐다! 자, 손 줘.", "smile"], ["아이고. 여신님, 한 번만 더요.", "sad"]],
          } } } as const)),
        { text: "조금만 기다려요. 다시 올게요." },
      ],
    },
    stuck: { lines: [n("쇠가 삐걱거리기만 한다. 안쪽의 사람이 숨을 멈추고 굴 입구를 본다. 같은 방법으로는 안 되겠다. 부수는 거야 언제든 할 수 있다.")] },
    done: { lines: [n(open)], do: [{ flag }, { xp: 50 }] },
  },
} as Scene);

export const cellmaren = cellDoor("마부의 우리", "maren_out", "쇠를 덧댄 우리 안에 머리가 센 여자가 등을 곧게 펴고 앉아 있다. 두 손은 채찍을 쥐던 모양 그대로 굳어 있다.", "문이 열린다. 여자는 바로 나오지 않는다. 먼저 옆 우리를 가리킨다. '저 애부터.' 그러다 당신 얼굴을 보고, 이미 그랬거나 그러려던 참이라는 것을 알아챈다.");
export const celltam = cellDoor("짐꾼의 우리", "tam_out", "우리 안쪽 구석에 하플링 소년이 짐짝처럼 몸을 말고 있다. 당신이 다가가자 눈만 움직인다.", "문이 열리자 소년이 네 발로 기어 나온다. 일어서는 법을 잊어서가 아니다. 천장 낮은 데 너무 오래 있었다.");

export const maren: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { not: "maren_out" }, to: "caged" }, { if: { flag: "maren_met" }, to: "again" }, { to: "meet" }],
  beats: {
    // ---- 판달린의 광장에서
    home: {
      lines: [
        ma("걸어서 왔어요. 사흘. 마부가 걸어서 도착하는 게 얼마나 창피한 일인지 알아요?", "smile"),
        ma("바르센한테 상단 소식을 전하려고 왔는데, 문 앞에서 돌아선 게 벌써 네 번이에요.", "sad", { not: "barsen_told" }),
        ma("바르센이 그러더군요. 이미 들었다고. 숨기지 않고 말해 준 사람이 있었다고요. 당신이죠.", "sad", { flag: "barsen_told" }),
      ],
      opts: [
        { text: "마을은 지낼 만해요?", once: true, to: "town" },
        { text: "또 봐요." },
      ],
    },
    town: { lines: [ma("말이 없어요. 붉은 망토가 다 저택으로 끌고 갔대요. 말 없는 마구간은 그냥 창고죠.", { not: "horses_home" }), ma("언덕 동쪽 개울 위에 굴이 하나 있어요. 밤에 거기서 말 울음소리가 나요. 저택 밑으로 이어진 게 틀림없어요.", "calm", { not: "horses_home" }), ma("말이 돌아왔어요. 갈기가 다 엉켰더라고요. 빗기는 데 사흘은 걸리겠어요. …좋은 사흘이죠.", "smile", { flag: "horses_home" })], do: [{ flag: "culvert" }], to: "home" },
    caged: { lines: [ma("쉿. 목소리 낮춰요. 귀 밝은 놈이 하나 있어요."), ma("문부터. 이야기는 그다음에 하죠. 마차도 바퀴부터 고치는 법이에요.")] },
    meet: {
      lines: [
        ma("마렌이에요. 세 번째 마차를 몰았죠. 당신은 걸어서 옆을 지나갔고요. 얼굴은 기억해요."),
        ma("두 번째 마차에 숨어 있었던 것도 알았어요. 그날따라 앞 마차가 한쪽으로 기울더라고요.", "blink", { role: ["stowaway"] }),
        s("마렌. …몇이나 남았습니까.", "sad", { with: "surina" }),
        ma("둘이요, 대장. 저하고 탐. 셋이었는데, 하나는 데려갔어요.", "sad", { with: "surina", not: "rowan_met" }),
        ma("둘 남았어요. 저하고 탐. 셋이었는데, 하나는 데려갔어요.", "sad", { none: "surina", not: "rowan_met" }),
        ma("날은 세다가 그만뒀어요. 그건 셋째 우리에 있던 사람이 잘하던 일이라서.", { flag: "late", not: "rowan_met" }),
        n("그녀의 눈이 당신의 어깨 너머에서 멎는다. 거기 선 사람을 한참 본다.", { with: "rowan" }),
        ma("…끝 우리. 살아 있었네요.", "surprise", { with: "rowan" }),
        ro("응. 마렌은 말한테 하듯이 말해 줬지. '워, 괜찮아' 하고. 그거 진짜로 괜찮아졌어.", "smile", { with: "rowan" }),
      ],
      do: [{ flag: "maren_met" }, { xp: 25 }],
      to: "ask",
    },
    again: { lines: [ma("걸을 수는 있어요. 고삐만 있으면 더 좋겠지만.")], to: "ask" },
    ask: {
      lines: [n("그녀가 손목을 문지른다. 밧줄 자국 밑에 고삐 자국이 있다. 고삐 자국이 더 오래되었다.")],
      opts: [
        { text: "데려간 사람은 누구였죠?", if: { not: "rowan_met" }, once: true, to: "third" },
        { text: "어디로 데려갔는지 들었어요?", if: { not: "rowan_met" }, once: true, to: "where" },
        { text: "끝 우리에 있던 사람, 찾았어요. 이름은 로완이에요.", if: { flag: "rowan_met", not: "rowan_dead" }, once: true, to: "found" },
        { text: "끝 우리에 있던 사람을 찾았어요. 하지만 늦었어요.", if: { flag: "rowan_dead" }, once: true, to: "foundDead" },
        { text: "마부 형제는…", if: { flag: "surina_names" }, once: true, to: "brothers" },
        { text: "정문이 조용해요. 지금 나가요.", if: { flag: ["pact_guard"] }, to: "walk" },
        { text: "정문의 놈들은 쓰러졌어요. 지금 나가요.", if: { flag: ["beat_guard"] }, to: "walk" },
        { text: "제가 길을 틀 때까지 여기 있어요.", to: "wait" },
      ],
    },
    third: {
      lines: [
        ma("저 끝 우리에 있던 사람이요. 스물 남짓한 여자였어요. 상자에서 꺼내 놓으니 햇빛을 못 보고 한참 눈을 가리고 있더군요."),
        ma("고블린들이 하나같이 그 사람한테만 말을 높였어요. 값나가는 물건한테 하듯이요."),
        ma("이름을 물었더니, 있긴 한데 자기 것인지 모르겠다고 하더라고요.", "sad"),
      ],
      do: [{ flag: "surina_truth" }, { xp: 25 }],
      to: "ask",
    },
    where: {
      lines: [
        ma("밤에 데려갔어요. 바퀴에 천을 감고. 덩치 큰 놈이 '성까지 사흘'이라고 했어요. 그러고는 '왕께서 기다리신다'고요."),
        ma("고블린이 왕이라고 부르는 놈이 이 근방에 하나 있죠. 크래그모 성이에요. 마부들은 그 길로는 안 다녀요."),
      ],
      do: [{ flag: "moved_on" }, { flag: "castle_name" }, { xp: 75 }],
      to: "ask",
    },
    found: { lines: [ma("로완.", "surprise"), n("그녀는 그 이름을 고삐를 쥐듯 천천히 쥐어 본다."), ma("이름을 물었더니, 있긴 한데 자기 것인지 모르겠다고 했어요. 제 것 맞네요. 부르면 돌아보는 게 제 이름이에요. 말도 그래요.", "smile")], do: [{ flag: "castle_name" }, { flag: "moved_on" }, { xp: 75 }], to: "ask" },
    foundDead: { lines: [n("그녀는 손목을 문지르던 손을 멈춘다."), ma("바퀴에 천을 감고 데려갔어요. 소리가 안 나게. …소리를 냈어야 했는데, 제가.", "sad")], do: [{ flag: "castle_name" }, { flag: "moved_on" }, { xp: 25 }], to: "ask" },
    brothers: { lines: [ma("알아요. 제 바로 앞 마차였어요.", "sad"), n("그녀는 그 말만 하고 한참 동안 손목을 문지른다."), ma("동생이 고삐를 잡고 형이 노래를 했어요. 음이 하나도 안 맞았죠. 그걸 이제 저만 아네요.", "sad")], to: "ask" },
    walk: { lines: [ma("탐, 내 뒤에 붙어. 뛰지 말고. 뛰면 도망이고, 걸으면 퇴근이야.", "smile"), n("그녀가 당신의 어깨를 한 번 짚고 지나간다. 말의 목을 두드리는 손길이다."), ma("방앗간으로 갈게요. 톰벤네는 마차를 몇 번 고쳐 줬어요. 빚은 거기서 갚죠.")], do: [{ flag: "maren_free" }, { flag: "tam_out" }, { flag: "tam_free" }, { xp: 100 }, { leave: true }, { off: "tam" }] },
    wait: { lines: [ma("그러죠. 이틀 기다렸는데 한 시간쯤이야.", { not: "late" }), ma("그러죠. 며칠을 기다렸는지도 잊었는데 한 시간쯤이야.", { flag: "late" })] },
  },
};

export const tam: Scene = {
  start: [{ if: { at: "phandalin" }, to: "home" }, { if: { not: "tam_out" }, to: "caged" }, { if: { flag: "tam_met" }, to: "again" }, { to: "meet" }],
  beats: {
    // ---- 판달린의 광장에서
    home: { lines: [ta("쉿. 저 지금 듣는 중이에요. 저 아저씨들 새 돈으로 술 사 먹는데, 자기들끼리도 어디서 오는 돈인지 모른대요.", "blink", { not: "town_free" }), ta("붉은 망토 아저씨들요, 새 돈을 쓰면서 어디서 오는 돈인지는 저희끼리도 모른댔어요. 끝까지요.", "blink", { flag: "town_free" }), ta("그리고 회관의 안경 쓴 아저씨요, 밤마다 혼자 말해요. '아직 아닙니다, 아직 아닙니다' 하고. 방에는 아무도 없는데.", "surprise", { here: "cedric" })], do: [{ flag: "town_coin" }, { flag: "cedric_hint" }] },
    caged: { lines: [n("소년이 입술에 손가락을 댄다. 그러고는 옆 우리를 가리키고, 고개를 끄덕인다. 저분도 우리 편이라는 뜻이다.")] },
    meet: {
      lines: [
        ta("진짜예요? 꿈 아니고요? 꿈에서도 두 번 나갔거든요. 두 번 다 잡혔지만요.", "surprise"),
        c("야, 짐꼬마! 너 내 빵 훔쳐 먹은 거 맞지?", "surprise", { with: "cora" }),
        ta("누나는 그 빵을 어디서 났는데요!", "shout", { with: "cora" }),
        ta("탐이에요. 짐꾼이요. 정식으로는 다음 달부터지만."),
        ta("어, 끝 우리 누나! 안 잡아먹혔네요! 고블린들이 왕한테 바친댔는데!", "surprise", { with: "rowan" }),
        ro("맛없게 생겼대. 너는 콧물 다 말랐네.", "laugh", { with: "rowan" }),
      ],
      do: [{ flag: "tam_met" }, { xp: 25 }],
      to: "ask",
    },
    again: { lines: [ta("다리에 쥐 났어요. 근데 뛸 수 있어요. 진짜로요.")], to: "ask" },
    ask: {
      lines: [ta("뭐든 물어보세요. 저 귀는 밝아요. 몸이 작으면 다들 안 듣는 줄 알거든요.")],
      opts: [
        { text: "들은 걸 말해 줘.", once: true, to: "heard" },
        { text: "여기서 밖으로 나가는 다른 길이 있어?", once: true, to: "ways" },
        { text: "이 천은 네 것이야?", if: { flag: "saw_name", not: "rowan_named" }, once: true, to: "cloth" },
        { text: "마렌 곁에 붙어 있어.", to: "bye" },
      ],
    },
    heard: {
      lines: [
        ta("여기 고블린들 둘로 갈렸어요. 대장이 몫을 나누면 맨날 모자라는데, 모크라는 놈만 왜 모자란지 알아요."),
        ta("모크가 밤에 혼자 세는 걸 들었어요. 서른하나 나누기 다섯. 대장은 다섯씩 주고 나머지는 자기가 먹었대요. 여섯씩 주면 하나만 남는데!", "surprise"),
        ta("그리고 셈판 뒤쪽에 진짜 장부를 숨겨요. 위쪽 서편 굴에요."),
      ],
      do: [{ flag: "mok_hint" }, { xp: 50 }],
      to: "ask",
    },
    ways: { lines: [ta("물길이요. 저 아래로 쭉 가면 바깥 냄새가 나요. 물이 차 있을 때는 못 가는데, 요즘은 모르겠어요."), ta("그리고 저 위에 둑이 있어요. 고블린들이 겁내요. 터지면 다리고 뭐고 다 쓸려 간대요. 그래서 그 밑에서는 아무도 안 자요.")], do: [{ flag: "dam_hint" }, { xp: 25 }], to: "ask" },
    cloth: { lines: [ta("아뇨. 그 누나 거예요. 끝 우리에 있던."), ta("저 울 때 창살 사이로 줬어요. 코 풀라고. 근데 거기 이름이 있잖아요. 이름으로 어떻게 코를 풀어요.", "sad"), ta("그래서 도로 넣어 줬는데, 데려갈 때 떨어뜨렸나 봐요. 만나면 돌려주세요. 안 풀었다고도 말해 주시고요.", { not: "rowan_met" }), ta("그래서 도로 넣어 줬는데, 데려갈 때 떨어뜨렸나 봐요. 그 누나 만났어요? 그럼 돌려주세요. 안 풀었다고도요.", "surprise", { flag: "rowan_met", not: "rowan_dead" }), ta("만났어요? …왜 그런 얼굴이에요. 아.", "sad", { flag: "rowan_dead" })], do: [{ flag: "rowan_cloth" }, { xp: 50 }], to: "ask" },
    bye: { lines: [ta("네! 저 짐 하나는 잘 들어요. 마렌 아줌마도 들 수 있어요. 아마도요.", "smile")] },
  },
};

/** 빈 우리. */
export const emptycage: Scene = {
  title: "빈 우리",
  start: [{ if: { flag: "saw_name" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("셋째 우리는 문이 열려 있다. 부순 게 아니라 열쇠로 열었다."),
        ro("여기야. 이틀 있었어. 상자보다는 넓었지.", "calm", { with: "rowan" }),
        n("짚은 새것이고, 물그릇은 이 하나 나가지 않았고, 담요는 개켜져 있다. 가둔 자들이 이 사람만은 상하지 않게 애를 썼다."),
      ],
      opts: [
        { text: "개켜 둔 담요를 펼친다.", to: "cloth" },
        { text: "짚을 헤쳐 본다.", check: { skill: "조사", dc: 11, ok: "days", no: "straw", react: { surina: [["침착한 사람입니다. 이런 곳에서도 날을 셌습니다.", "sad"], ["서두르지 마십시오.", "calm"]], vistra: [["하루에 하나씩… 나라면 이틀에 하나씩 잊었을 거야.", "sad"], ["짚이 코에 들어갔어.", "blink"]] } } },
      ],
    },
    straw: { lines: [n("짚뿐이다. 다만 짚이 사람 하나 누운 모양으로, 벽에 바짝 붙어 눌려 있다.")], to: "cloth" },
    days: { lines: [n("바닥의 돌에 금 두 개가 그어져 있다. 상자 속의 금은 열하나였다. 이 사람은 여기서도 이어서 세었다. 열셋에서 멈췄다.")], do: [{ xp: 25 }], to: "cloth" },
    cloth: {
      lines: [
        n("담요 귀퉁이에서 손바닥만 한 천이 떨어진다. 푸른 실로 이름이 수놓여 있다. 어린아이 물건에 새기듯 크고 둥근 글씨다."),
        n("'로완.'"),
        n("한 번 뜯었다가 다시 수놓은 자국이 있다. 누군가 이 이름을 지우려고 했고, 누군가 되살렸다."),
        s("…호송장에는 '채굴 장비'라고만 적혀 있었습니다. 이름을 이제야 압니다.", "sad", { with: "surina", not: "rowan_met" }),
        c("로완이었구나. 나한테는 안 가르쳐 줬어. 말하면 내가 위험해진다고.", "sad", { with: "cora", not: "rowan_met" }),
        k("이름 하나를 찾으러 여기까지 왔어. 그런데 하필 그 이름이네.", "sad", { with: "callista", not: "rowan_met" }),
        n("이제 당신은 그 이름의 얼굴을 안다. 뜯긴 자리의 실은 다른 데보다 조금 굵다. 되살린 사람의 바느질이다.", { flag: "rowan_met" }),
      ],
      opts: [
        { text: "로완에게 건넨다.", if: { with: "rowan" }, to: "back" },
        { text: "접어서 챙긴다.", if: { flag: "rowan_met", not: "rowan_dead" }, do: [{ flag: "rowan_cloth" }] },
        { text: "로완. 그 이름을 외워 둔다.", if: { not: "rowan_met" } },
        { text: "담요 위에 도로 놓는다." },
      ],
      do: [{ flag: "saw_name" }, { flag: "surina_truth" }, { flag: "moved_on" }, { xp: 75 }],
    },
    back: { lines: [n("그녀는 천을 펴서 푸른 실을 손끝으로 따라간다. 뜯긴 자리에서 손가락이 한 번 멈춘다."), ro("코 풀라고 옆 우리에 줬거든. 안 풀었구나, 그 애.", "laugh"), ro("…이름을 두고 갔었네. 나 여기 다시 올 줄 몰랐는데. 고마워.", "shy")], do: [{ flag: "rowan_trust" }, { flag: "rowan_named" }, { xp: 75 }] },
    again: { lines: [n("빈 우리. 개켜 둔 담요. 열셋에서 멈춘 금.")] },
  },
};

// ---- 잔치 굴

export const casks: Scene = {
  title: "술통",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("세 갈래 여관의 도장이 찍힌 술통이다. 길에서 빼앗았을 것이다. 고블린들은 바가지로 퍼 가고, 퍼 간 만큼 노래한다.")],
      opts: [
        { text: "불가의 독초를 한 줌 띄운다. 잠이 오는 것으로.", check: { skill: "자연", dc: 12, adv: { with: "naivara" }, ok: "sleepy", no: "sour", react: { naivara: [["밤그늘 두 잎. 셋이면 못 깨어난다. 잘 셌다.", "calm"], ["그건 그냥 쑥이다.", "blink"]], vistra: [["좋은 술에 무슨 짓을… 좋은 일이긴 한데.", "sad"], ["맛만 좋아졌겠다.", "blink"]] } } },
        { text: "물 섞는 마개를 잠가 독한 술만 나오게 한다.", check: { skill: "손재주", dc: 12, adv: { with: "cora" }, ok: "sleepy", no: "sour", react: { cora: [["여관 뒷방에서 배운 거지? 아냐? 나만?", "wink"], ["그쪽으로 돌리면 물이라니까.", "blink"]], callista: [["다음 곡은 자장가야.", "wink"], ["앙코르가 나오겠는데.", "blink"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    sleepy: { lines: [n("고블린 하나가 비틀거리며 와서 한 바가지를 퍼 간다. 노래가 한 절마다 느려진다."), n("후렴에서 하나가 엎어지고, 둘이 따라 웃다가 웃던 얼굴 그대로 엎어진다. 코 고는 소리만 화음이 맞는다.")], do: [{ flag: "feast_asleep" }, { flag: "casks_done" }, { xp: 75 }] },
    sour: { lines: [n("고블린 하나가 와서 한 바가지를 퍼 마시고 입맛을 다신다. '맛있다!' 그가 소리친다. 노래가 더 커진다.")], do: [{ flag: "casks_done" }] },
  },
};

// ---- 물막이 둑

export const dam: Scene = {
  title: "물막이 둑",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("통나무와 진흙과 마차 바퀴로 쌓은 둑이다. 틈마다 물이 바늘처럼 샌다. 둑 뒤의 물은 가만히 있다. 가만히 있으려고 온 힘을 쓰고 있다."),
        n("이 모든 걸 쐐기 하나가 붙들고 있다. 그 아래로 폭포와 다리와 못가가 있다."),
      ],
      opts: [
        { text: "쐐기를 뽑고 뛴다.", check: { skill: "운동", dc: 12, adv: { with: "surina" }, ok: "burst", no: "stuck", react: { surina: [["물러나십시오! 전부!", "shout"], ["손만 상합니다.", "calm"]], vistra: [["우와아, 여신님, 저거 좀 보세요!", "laugh"], ["꿈쩍도 안 하네. 나무도 고집이 있어.", "blink"]] } } },
        { text: "물이 새는 틈을 넓혀 스스로 무너지게 한다.", check: { skill: "조사", dc: 12, adv: { flag: "dam_hint" }, ok: "burst", no: "stuck", react: { cora: [["건물 무너뜨리는 거랑 비슷하네. 해 본 건 아니고.", "blink"], ["바지만 젖었어.", "sad"]], naivara: [["물은 늘 약한 곳을 안다.", "calm"], ["아직이다.", "calm"]] } } },
        { text: "그대로 둔다." },
      ],
    },
    stuck: { lines: [n("둑은 신음만 하고 버틴다. 소매만 젖었다. 더 세게 치면 무너지기는 할 것이다. 그 곁에 서 있지만 않으면.")] },
    burst: { lines: [n("쐐기가 튀어 나가는 소리는 작다. 그다음 소리는 작지 않다.")], do: [{ flag: "dam_broken" }, { xp: 75 }] },
  },
};

// ---- 부두목

export const mok: Scene = {
  start: [{ if: { flag: ["mok_deal", "gurz_dead"] }, to: "paid" }, { if: { flag: ["mok_deal", "gurz_gone"] }, to: "paid" }, { if: { flag: "mok_deal" }, to: "waiting" }, { if: { flag: "gurz_dead" }, to: "vacant" }, { if: { flag: "mok_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("고블린 하나가 탁자에 붙어 조약돌을 옮기고 있다. 당신을 보고도 손을 멈추지 않는다. 스물아홉, 서른, 서른하나."),
        mo("잠깐. 여기까지 세고."),
        mo("됐다. 넌 산 채로 여기까지 왔다. 그러면 밑에 있는 애들이 게으르거나, 네가 셈을 할 줄 안다. 어느 쪽이냐.", "calm"),
        v("고블린이 셈을 해. 나 지금 꿈꾸는 거야?", "surprise", { with: "vistra" }),
        mo("부두목 모크다. 부두목은 두목보다 하나 적다는 뜻이다. 그 하나가 문제다.", "blink"),
      ],
      do: [{ flag: "mok_met" }],
      to: "ask",
    },
    again: { lines: [mo("다시 왔군. 셈이 바뀌었나?")], to: "ask" },
    ask: {
      lines: [n("조약돌이 가지런하다. 서른하나 가운데 하나만 따로 떨어져 있다.")],
      opts: [
        { text: "그 하나는 누가 가져갔지?", once: true, to: "one" },
        { text: "상단의 짐은 어떻게 됐어?", once: true, to: "cargo" },
        { text: "길잡이도 너희가 샀나?", once: true, to: "guide" },
        { text: "구르즈가 없으면 셈이 맞겠네.", to: "deal" },
        { text: "셈은 필요 없어. (무기를 든다)", do: [{ turn: true }] },
        { text: "계속 세. 난 못 본 걸로 하지.", to: "bye" },
      ],
    },
    one: { lines: [mo("대장이다. 구르즈는 서른하나를 다섯으로 나누면 다섯이라고 한다. 남는 여섯은 어디 갔냐고 물었다. 대답 대신 내 이를 하나 뽑았다.", "sad"), n("그가 입을 벌려 빈자리를 보여 준다. 그러고는 조약돌 하나를 도로 옮긴다."), mo("그래서 지금은 스물일곱이다. 이빨도 센다.")], do: [{ flag: "mok_hint" }], to: "ask" },
    cargo: { lines: [mo("짐은 사람이었다. 새 금화 삼백에 하룻밤. 청부다. 편지로 왔고, 붉은 봉랍이었다. 편지는 대장이 깔고 앉아 있다. 글을 못 읽으니까 귀한 줄만 안다."), mo("보낸 놈 이름은 없었다. 나는 물었다. 심부름꾼이 웃기만 했다. 이름값은 따로라는 뜻이다."), n("그의 눈이 로완에게 갔다가, 조약돌 하나로 갔다가, 다시 로완에게 간다.", { with: "rowan" }), mo("…삼백짜리가 걸어 들어왔다. 이런 셈은 배운 적이 없다.", "surprise", { with: "rowan" })], do: [{ flag: "hired_blades" }, { flag: "surina_truth" }, { flag: "moved_on" }, { xp: 50 }], to: "ask" },
    guide: { lines: [mo("엘프. 쪽지 한 장에 삯 서른. 셈에 넣어 두었다. 싸게 먹혔다. 매복 자리로 끌어들이는 데 활 넷이 덜 들었다."), a("…서른. 그렇게 적혀 있나.", "sad", { with: "naivara", flag: "naivara_truth" }), mo("적혀 있다. 받으러 온 적은 없더군. 이자는 없다.", "blink", { with: "naivara", flag: "naivara_truth" })], do: [{ flag: "guide_hint" }, { xp: 25 }], to: "ask" },
    deal: {
      lines: [
        mo("소리 내어 말한 건 네가 처음이다.", "surprise"),
        mo("셈을 하자. 네가 구르즈를 치운다. 나는 턱 위의 활 셋을 재우고, 호위 둘을 술 심부름 보낸다. 짐이 간 곳도 말한다.", { not: "rowan_met" }),
        mo("셈을 하자. 네가 구르즈를 치운다. 나는 턱 위의 활 셋을 재우고, 호위 둘을 술 심부름 보낸다. 짐이 간 곳도 팔려고 했는데, 네 얼굴을 보니 이미 안다. 그건 뺀다.", { flag: "rowan_met" }),
        mo("너는 산 채로 나가고, 나는 두목이 된다. 모두 하나씩 는다. 이런 셈은 드물다.", "smile"),
      ],
      opts: [
        { text: "좋아. 거래하지.", to: "shake" },
        { text: "갇힌 사람들도 내보내.", if: { not: ["maren_out", "tam_out"] }, check: { skill: "설득", dc: 12, ok: "both", no: "noextra", react: { surina: [["잘하셨습니다. 그 둘이 먼저입니다.", "smile"], ["…그럼 우리가 직접 엽니다.", "calm"]], vistra: [["고블린이랑 흥정해서 이겼어!", "laugh"], ["쪼잔하긴!", "shout"]], cora: [["덤을 받아 냈네. 배웠어?", "smile"], ["처음부터 세게 불렀어야지.", "blink"]] } } },
        { text: "이 자리의 속셈부터 말해 보시지.", check: { skill: "통찰", dc: 13, ok: "catch", no: "shake0", react: { callista: [["저 웃음은 앞니만 웃는 웃음이야.", "calm"], ["어머, 표정이 없네. 좋은 배우야.", "blink"]], naivara: [["거짓이 하나 섞여 있었다.", "calm"], ["모르겠다. 고블린의 숨은 늘 빠르다.", "calm"]] } } },
        { text: "생각해 보지.", to: "bye" },
      ],
    },
    shake0: { lines: [mo("속셈? 셈은 겉으로 한다. 봐라, 다 탁자 위에 있다."), n("조약돌은 정말로 전부 탁자 위에 있다. 하나를 쥔 그의 왼손만 빼고.")], to: "deal2" },
    catch: { lines: [n("왼손이다. 그는 아까부터 조약돌 하나를 쥐고 놓지 않는다. 일이 끝난 뒤의 당신들 몫이다. 셈에서 빠져 있다."), mo("…눈이 좋군. 좋다. 일이 끝나면 너희를 뺄 셈이었다. 이제 도로 넣었다.", "blink")], do: [{ flag: "mok_caught" }, { xp: 50 }], to: "deal2" },
    noextra: { lines: [mo("그 둘은 대장 몫이다. 내 것이 아닌 걸 셈에 넣으면 셈이 틀린다.")], to: "deal2" },
    both: { lines: [mo("둘은 먹이만 축낸다. 빼면 오히려 남는다.", "calm"), n("그가 허리춤에서 열쇠를 떼어 조약돌 옆에 놓는다."), mo("가져가라. 지키는 둘한테도 말해 두지.")], do: [{ flag: "cell_key" }, { flag: "pact_jail" }], to: "deal2" },
    deal2: {
      lines: [mo("그래서. 하나, 뺄 거냐?")],
      opts: [
        { text: "거래하지.", to: "shake" },
        { text: "그만두겠어.", to: "bye" },
      ],
    },
    shake: {
      lines: [
        n("그가 손을 내민다. 작고 차갑고, 먹이 묻어 있다."),
        mo("짐은 크래그모 성으로 갔다. 구르즈 위에 왕이 있다. 고블린은 그렇게 부른다. 거기서 심부름꾼을 기다린다더군. 사흘 걸리는 길이다.", { not: "rowan_met" }),
        mo("활 셋은 지금부터 졸리다. 호위 둘은 술통에 구멍이 났다는 소식을 듣는다. 구르즈는 혼자다. 내려찍은 다음에 쳐라. 늘 그때 숨을 고른다."),
      ],
      do: [{ flag: "mok_deal" }, { flag: "pact_ledge" }, { flag: "castle_name" }, { flag: "moved_on" }, { gone: "throne" }, { xp: 100 }],
    },
    waiting: { lines: [mo("아직 하나 많다. 세고 있다.", "calm")] },
    vacant: { lines: [n("조약돌 하나가 탁자 밖으로 치워져 있다. 그가 고개를 든다."), mo("거래도 없이 뺄셈을 해 줬군. 공짜는 셈하기 어렵다.", "surprise")], do: [{ flag: "mok_deal" }], to: "paid" },
    paid: {
      lines: [
        n("부두목은 이제 탁자의 반대편, 조금 높은 자리에 앉아 있다. 조약돌이 다시 서른이다."),
        mo("맞는다. 처음으로 맞는다.", "smile"),
        mo("그런데 두목이 되어 보니 새 셈이 생겼다. 구르즈를 뺀 놈이 산 채로 돌아다닌다. 그건 나도 뺄 수 있다는 뜻이다.", "calm", { not: "mok_caught" }),
        mo("너희 몫은 셈에 넣어 두었다. 약속대로다. 싫지만 맞는 셈이다.", "blink", { flag: "mok_caught" }),
      ],
      opts: [
        { text: "약속한 몫을 받겠어.", if: { flag: "mok_caught", not: "mok_paid" }, to: "share" },
        { text: "나를 빼려면 몇이 필요한지 세어 봐.", if: { not: ["mok_caught", "mok_paid"] }, check: { skill: "위협", dc: 13, ok: "share", no: "betray", react: { surina: [["셈이 빠른 자라 다행입니다.", "smile"], ["예상했습니다. 대열을 맞추십시오!", "shout"]], cora: [["조약돌 다섯 개쯤 치웠다. 봤어?", "laugh"], ["그러게 고블린은 믿는 게 아니라니까!", "shout"]], callista: [["마지막 절은 이렇게 끝나야지.", "smile"], ["배신은 늘 삼 막이지.", "fight"]] } } },
        { text: "먼저 뺀다. (무기를 든다)", do: [{ turn: true }] },
        { text: "계속 세라. 우린 간다." },
      ],
    },
    share: { lines: [n("그의 손가락이 조약돌 위를 빠르게 지나간다. 서른, 스물둘, 열셋. 거기서 멈춘다."), mo("…안 맞는다. 너희를 빼면 내가 빠진다.", "surprise"), mo("가져가라. 새 금화다. 안 깨문 거다. 이 굴은 이제 상단을 안 친다. 수지가 안 맞는다.")], do: [{ gold: 40 }, { flag: "mok_paid" }, { flag: "mok_caught" }, { flag: "pact_guard" }, { flag: "pact_rounds" }, { flag: "pact_jail" }, { xp: 75 }] },
    betray: { lines: [mo("셌다. 여섯이면 된다. 지금 여덟이 있다.", "smile")], do: [{ turn: true }] },
    bye: { lines: [mo("생각하는 데는 값을 안 받는다. 오래 걸리면 받는다.")] },
  },
};

/** 셈판 밑의 진짜 장부. */
export const abacus: Scene = {
  title: "부두목의 셈판",
  start: [{ if: { flag: "saw_count" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("조약돌 셈판이다. 줄마다 고블린의 이름이 그림으로 새겨져 있다. 가장 큰 그림에는 송곳니 대신 동그라미가 그려져 있다. 영이라는 뜻이다.")],
      opts: [
        { text: "셈판의 뒷면을 더듬는다.", check: { skill: "조사", dc: 13, adv: { flag: "mok_hint" }, ok: "proof", no: "pebble", react: { cora: [["이중 바닥. 고블린 주제에 기본이 됐네.", "surprise"], ["돌 굴러간다! 주워, 주워!", "surprise"]], surina: [["횡령의 증거입니다. 군대였다면 교수형입니다.", "blink"], ["너무 오래 머물렀습니다.", "calm"]] } } },
        { text: "돌 하나를 슬쩍 옮겨 둔다.", to: "nudge" },
        { text: "손대지 않는다." },
      ],
    },
    proof: { lines: [n("뒷면에 얇은 나무판이 끼워져 있다. 두목이 부른 몫과 실제 몫이 나란히 적혔다. 차이가 나는 줄마다 붉은 점이 찍혀 있다. 부두목의 주머니로 들어간 몫이다."), n("두목은 셈을 못한다. 부두목은 셈을 너무 잘한다. 이것을 두목에게 보여 주면, 셈을 몰라도 붉은 점은 알아볼 것이다.")], do: [{ flag: "saw_count" }, { flag: "mok_proof" }, { xp: 50 }] },
    pebble: { lines: [n("조약돌 하나가 굴러 떨어진다. 탁, 탁, 탁. 굴 안의 모든 귀가 그 소리를 세는 것 같다.")], do: [{ flag: "saw_count" }] },
    nudge: { lines: [n("서른하나가 서른둘이 되었다. 누군가는 오늘 밤 잠을 못 잘 것이다.")], do: [{ flag: "saw_count" }, { xp: 25 }] },
    again: { lines: [n("조약돌은 말이 없다. 틀린 셈도 가지런하면 맞아 보인다.")] },
  },
};

// ---- 우두머리

export const gurz: Scene = {
  start: [{ if: { flag: "pact_throne" }, to: "settled" }, { if: { flag: "gurz_met" }, to: "again" }, { to: "meet" }],
  beats: {
    meet: {
      lines: [
        n("뼈와 마차 바퀴로 만든 의자 앞에서 커다란 것이 돌아선다. 돌아서는 데 시간이 걸린다. 그만큼 크다."),
        gu("누가 들여보냈나. 북은? 북은 왜 조용한가?", "surprise"),
        s("…저 갑옷. 우리 두 번째 마차에 실려 있던 겁니다.", "fight", { with: "surina" }),
        gu("상단이다. 상단 놈이 제 발로 왔다. 구르즈는 상단을 다 죽였다. 열둘 죽였다. 아니면 스물.", "smile"),
        n("열하나다. 당신은 안다.", { flag: "surina_names" }),
        gu("…그 여자. 왕께 보낸 여자다. 왜 도로 왔나. 왕이 안 먹었나?", "surprise", { with: "rowan" }),
        ro("날짜 물어봤던 사람이야. 이제는 안 물어봐도 돼. 알거든.", "fight", { with: "rowan" }),
      ],
      do: [{ flag: "gurz_met" }],
      to: "ask",
    },
    again: { lines: [gu("말이 남았나. 구르즈는 말이 싫다. 말은 셀 수가 없다.")], to: "ask" },
    settled: { lines: [gu("가라고 했다. 구르즈가 봐줬다. 두 번은 안 봐준다. 세 번도.", "fight")] },
    ask: {
      lines: [n("의자 방석 밑으로 접힌 종이 귀퉁이가 삐져나와 있다. 붉은 밀랍이 묻어 있다.")],
      opts: [
        { text: "상자 속의 사람은 어디 있지?", if: { not: "rowan_met" }, once: true, check: { skill: "위협", dc: 13, adv: { flag: "beat_post" }, ok: "boast", no: "laugh", react: { surina: [["대답을 들었습니다. 충분합니다.", "fight"], ["칼로 묻는 편이 빠르겠습니다.", "fight"]], vistra: [["자랑하고 싶어서 입이 근질근질했네.", "smile"], ["침 튀었어, 침!", "shout"]] } } },
        { text: "네 부두목의 장부다. 붉은 점을 봐.", if: { flag: "mok_proof", not: ["mok_dead", "mok_foe", "mok_gone"] }, check: { skill: "설득", dc: 11, ok: "wrath", no: "both", react: { callista: [["한 줄도 안 거들었는데 비극이 완성됐네.", "smile"], ["관객이 대본을 못 읽네.", "blink"]], cora: [["둘이 싸우게 두고 우린 짐을 보자. 완벽해.", "wink"], ["글을 못 읽는 걸 깜빡했잖아!", "surprise"]], surina: [["손을 대지 않고 이겼군요.", "surprise"], ["물러서십시오. 지금.", "fight"]] } } },
        { text: "네버윈터의 심부름꾼이다. 편지를 돌려받으러 왔다.", if: { flag: "hired_blades" }, check: { skill: "기만", dc: 14, adv: { flag: "noble_hint" }, ok: "letterback", no: "notyou", react: { callista: [["박수. 속으로만.", "wink"], ["배역에 옷이 안 맞았어.", "blink"]], cora: [["나 방금 진짜 믿을 뻔했어.", "surprise"], ["튀자. 지금 튀자.", "surprise"]], naivara: [["그 봉랍을 안다는 게 도움이 될 줄은 몰랐다.", "sad"], ["활은 준비됐다.", "fight"]] } } },
        { text: "살아 있는 두 사람을 내놔. 그럼 넌 두목으로 남는다.", if: { not: ["maren_out", "tam_out"] }, check: { skill: "설득", dc: 14, adv: { flag: "beat_guard" }, ok: "terms", no: "laugh", react: { surina: [["그 둘이면 됩니다. 오늘은.", "calm"], ["말이 통할 상대가 아닙니다.", "fight"]], vistra: [["우와. 진짜 됐어.", "surprise"], ["웃는 거 봐. 기분 나빠!", "shout"]] } } },
        { text: "열한 명의 이름으로. (무기를 든다)", do: [{ turn: true }] },
        { text: "천천히 뒤로 물러난다." },
        { text: "(의자에서 바퀴살 하나를 뜯어낸다) 흔들리는데.", tag: "바바리안", if: { cls: ["barbarian"] }, once: true, to: "spoke", up: true },
      ],
    },
    boast: { lines: [gu("보냈다! 왕께 보냈다. 크래그모 성에. 왕이 구르즈를 칭찬했다. 칼을 줬다. 이 칼이다!", "laugh"), gu("그 여자, 안 울었다. 이상하다. 구르즈를 보고 날짜를 물었다. 구르즈는 날짜를 모른다. 그래서 화났다.", "blink")], do: [{ flag: "castle_name" }, { flag: "moved_on" }, { xp: 50 }], to: "ask" },
    laugh: { lines: [n("웃음이 굴을 흔든다. 천장에서 먼지가 내린다."), gu("작은 게 큰 소리를 낸다. 구르즈는 그런 걸 좋아한다. 먹을 때.", "laugh")], to: "ask" },
    wrath: {
      lines: [
        n("두목은 글자를 보지 않는다. 붉은 점을 본다. 하나, 둘, 많이."),
        gu("이 점이 뭐냐. 구르즈 몫에 왜 구멍이 있나.", "surprise"),
        gu("…모크.", "fight"),
        n("그가 칼을 끌며 당신을 지나쳐 간다. 호위 둘이 허둥지둥 따라붙는다. 잠시 뒤 서쪽 굴에서 조약돌 쏟아지는 소리, 비명, 그리고 더 큰 비명이 들린다."),
        n("한참이 지나도 아무도 돌아오지 않는다. 셈이 끝난 모양이다. 방석 밑의 편지는 그대로 있다."),
      ],
      do: [{ rout: "abacus", n: 2 }, { gone: "throne" }, { off: "mok" }, { leave: true }, { off: "gurz" }, { xp: 150 }],
    },
    both: { lines: [gu("구르즈가 글을 모른다고 놀리나! 모크도 그랬다! 너도 그랬다!", "shout")], do: [{ turn: true }] },
    letterback: {
      lines: [
        gu("또 심부름꾼이냐. 지난번 놈은 향냄새가 났다. 너는 안 난다. 더 좋다.", "blink"),
        n("그가 엉덩이를 들고 편지를 꺼낸다. 따뜻하고 구겨져 있다."),
        gu("가져가라. 돈은 다 받았다. 다음 일도 구르즈에게 시켜라. 크래그모는 깔끔하다.", "smile"),
      ],
      do: [{ flag: "gurz_letter" }, { flag: "pact_throne" }, { xp: 75 }],
      to: "read",
    },
    read: {
      lines: [
        n("'열째 날, 옛길. 큰 상자 하나는 상하지 않게. 나머지는 상관하지 않음.'"),
        n("'하룻밤 맡았다가 크래그모 성으로. 새 금화 삼백, 절반은 뒤에.' 이름이 있을 자리에는 붉은 봉랍뿐이다. 반지로 눌러 찍은 문양."),
        s("'나머지는 상관하지 않음.'", "fight", { with: "surina" }),
      ],
      do: [{ flag: "hired_blades" }, { flag: "noble_hint" }, { flag: "castle_name" }, { flag: "moved_on" }, { flag: "saw_letter" }, { xp: 75 }],
    },
    notyou: { lines: [gu("심부름꾼은 반지를 보여 준다. 반지.", "blink"), n("침묵."), gu("없다. 없지. 구르즈는 셈은 못해도 반지는 안다!", "shout")], do: [{ turn: true }] },
    terms: {
      lines: [
        n("두목의 눈이 당신을, 당신의 무기에 묻은 것을, 그리고 조용한 북 쪽을 차례로 본다. 이번만은 셈이 되는 모양이다."),
        gu("둘은 말랐다. 먹을 것도 없다. 가져가라. 그리고 나가라. 구르즈가 봐준 거다. 그렇게 말해라.", "fight"),
        n("열쇠가 발치에 떨어진다."),
      ],
      do: [{ flag: "cell_key" }, { flag: "pact_jail" }, { flag: "pact_throne" }, { flag: "pact_guard" }, { xp: 125 }],
    },
    spoke: { lines: [gu("그, 그건 등받이다! 구르즈의 등받이!", "surprise"), n("커다란 것이 기울어진 의자와 당신의 손을 번갈아 본다. 셈을 하는 얼굴이다. 셈이 잘되는 얼굴은 아니다.")], do: [{ xp: 40 }], to: "ask" },
  },
};

/** 방석 밑의 편지. 두목이 자리에 없을 때만 볼 수 있다. */
export const letter: Scene = {
  title: "붉은 봉랍의 편지",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("방석이라고 부르기 어려운 것 밑에 편지가 접혀 있다. 여러 번 폈다가 여러 번 깔고 앉은 종이다."),
        n("'열째 날, 옛길. 큰 상자 하나는 상하지 않게. 나머지는 상관하지 않음.'"),
        n("'하룻밤 맡았다가 크래그모 성으로. 새 금화 삼백, 절반은 뒤에.'"),
        n("이름이 있을 자리에는 붉은 봉랍뿐이다. 반지로 눌러 찍은 문양이 반쯤 뭉개졌다."),
        n("'나머지.' 당신도 그 한 단어 안에 들어 있었다."),
        a("같은 봉랍이다. 내게 온 쪽지와.", "sad", { with: "naivara", flag: "naivara_truth" }),
        k("네버윈터의 반지야. 어느 집인지까지는… 아직. 하지만 알 만한 사람을 알아.", "calm", { with: "callista", not: "emil_met" }),
        k("그 반지야. 이제는 어떤 손가락에 끼워져 있었는지도 알지. 사과 껍질처럼 얇은 사람.", "calm", { with: "callista", flag: "emil_met" }),
        s("열한 사람을 한 단어로 적었습니다.", "fight", { with: "surina" }),
      ],
      do: [{ flag: "hired_blades" }, { flag: "noble_hint" }, { flag: "castle_name" }, { flag: "moved_on" }, { flag: "saw_letter" }, { xp: 100 }],
    },
  },
};

// ---- 빼앗은 짐

export const coracrate: Scene = {
  title: "젠타림의 도장이 찍힌 상자",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("뜯지 않은 작은 상자다. 뚜껑에 검은 뱀이 찍혀 있다. 고블린도 이 도장은 건드리지 않았다."),
        c("…그거 내 거야. 아니, 내 건 아닌데. 나에 관한 거야.", "surprise", { with: "cora" }),
      ],
      opts: [
        { text: "뚜껑을 연다.", to: "open2" },
        { text: "코라에게 맡긴다.", if: { with: "cora" }, to: "hers" },
        { text: "건드리지 않는다." },
      ],
    },
    open2: {
      lines: [
        n("차용증 묶음이다. 이름마다 붉은 줄이 그어져 있다. 갚은 사람의 줄이 아니라는 것은 날짜를 보면 안다."),
        n("맨 위 한 장. '코라, 하플링. 서른 닢.' 그 아래에 다른 먹으로 '이백'이라고 고쳐 썼다. 줄은 아직 없다."),
        c("서른이었어. 봐, 서른이었다고.", "sad", { with: "cora" }),
      ],
      do: [{ flag: "saw_debt" }, { xp: 50 }],
      opts: [
        { text: "차용증을 전부 불빛에 태운다.", to: "burn" },
        { text: "코라의 것만 챙긴다.", to: "keep" },
      ],
    },
    hers: { lines: [n("그녀는 상자를 열지 않고 한참 들고 있다. 그러다 자물쇠를 딴다. 이번만은 손이 느리다."), c("서른 닢. 봐. 처음에는 서른이라고 적혀 있잖아. 나 거짓말 안 했지?", "sad"), c("…고마워. 먼저 열어 보지 않아 줘서.", "shy")], do: [{ flag: "saw_debt" }, { flag: "cora_paper" }, { xp: 75 }] },
    burn: { lines: [n("종이는 잘 마른 것이었다. 이름들이 차례로 오그라들어 재가 된다. 몇 사람은 오늘 밤 이유도 모르고 푹 잘 것이다."), c("내 것까지? …내 것까지. 와.", "surprise", { with: "cora" })], do: [{ flag: "cora_paper" }, { flag: "paper_burnt" }, { xp: 50 }] },
    keep: { lines: [n("접어 품에 넣는다. 서른을 이백으로 바꾸는 데는 붓질 두 번이면 되었다.")], do: [{ flag: "cora_paper" }, { flag: "paper_kept" }] },
  },
};

export const doranchest: Scene = {
  title: "호위병들의 궤짝",
  start: [{ if: { flag: "doran_whistle" }, to: "again" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        n("호위대의 개인 물건이 든 궤짝이다. 짝이 맞지 않는 장갑, 반쯤 쓴 편지, 마른 꽃. 고블린에게는 값이 없고, 그래서 남았다."),
        n("뿔로 깎은 작은 호루라기가 하나 있다. '도란. 졸지 말 것.' 칼끝으로 새긴 글씨가 단정하다."),
        s("…제가 새겨 준 겁니다. 첫 불침번을 서던 날에.", "sad", { with: "surina" }),
      ],
      do: [{ flag: "doran_whistle" }, { gold: 14 }, { potion: 1 }, { xp: 50 }],
    },
    again: { lines: [n("나머지는 그대로 두었다. 돌려줄 사람이 없는 물건들이다.")] },
  },
};
