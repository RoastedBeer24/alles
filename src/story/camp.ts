// 야영지의 밤 (docs/design.md 6장). 밤마다 조건이 맞는 첫 일이 하나씩 벌어진다.

import { PALS } from "./deeds";
import { LOVES, READY } from "./hearts";
import type { SceneId } from "./index";
import { n, voice } from "./say";
import type { Cond, Npc, Scene } from "./types";

const vo = voice("vola"), s = voice("surina"), v = voice("vistra"), c = voice("cora"), a = voice("naivara"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), we = voice("westra"), ta = voice("tallis"), re = voice("reshana");

/** 첫날 밤의 꿈: 따뜻하던 상자. */
export const dream: Scene = {
  title: "꿈",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("당신은 잠들어 있다. 그런데도 바퀴 소리가 들린다."),
        n("마차 안이다. 포장 틈으로 들어온 달빛 한 줄이 큰 상자 위에 걸린다. '채굴 장비'라고 적힌 그 상자다."),
        n("상자가 숨을 쉰다. 들이쉬고, 내쉰다."),
      ],
      opts: [
        { text: "뚜껑에 손을 댄다.", to: "warm" },
        { text: "귀를 대고 듣는다.", check: { skill: "통찰", dc: 12, ok: "words", no: "wheels" } },
        { text: "'거기 누구예요?'", to: "ask" },
        { text: "물러선다.", to: "back" },
      ],
    },
    warm: { lines: [n("사람 이마만큼 따뜻하다."), n("안쪽에서 누군가 같은 자리에 손을 댄다. 널빤지 한 장을 사이에 두고 두 손바닥이 겹친다.")], do: [{ flag: "dream_touch" }], to: "end" },
    words: { lines: [n("숨소리 사이로 말소리가 섞여 든다. 수를 세고 있다. 바퀴가 한 바퀴 돌 때마다 하나씩, 틀리지도 않고."), n("겁에 질려 세는 소리가 아니다. 지나온 길을 외우는 소리다.")], do: [{ flag: "dream_count" }, { xp: 25 }], to: "end" },
    wheels: { lines: [n("바퀴 소리가 숨소리를 덮어 버린다. 무슨 말이 들린 것도 같은데, 귀에 남은 건 삐걱거리는 소리뿐이다.")], to: "end" },
    ask: { lines: [n("숨소리가 멎는다."), n("한참 뒤에 안에서 똑똑, 두 번 두드리는 소리가 난다. 대답인지, 똑같이 되묻는 건지는 알 수 없다.")], do: [{ flag: "dream_knock" }], to: "end" },
    back: { lines: [n("당신이 한 걸음 물러서자 상자도 그만큼 멀어진다. 마차가 끝없이 길어진다.")], to: "end" },
    end: { lines: [n("포장 타는 냄새가 코를 찌른다. 눈을 뜬다. 불은 거의 꺼졌고, 하늘 끝이 희붐하다.")] },
  },
};

/** 수리나가 잃은 사람을 센다. */
export const tally: Scene = {
  title: "열네 개의 금",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("불이 사그라든 뒤에도 자지 않는 사람이 있다. 수리나가 칼끝으로 흙에 금을 긋고 있다."),
        n("금은 모두 열네 줄이다. 그중 몇 줄만 지워져 있다."),
        s("…제가 깨웠습니까. 죄송합니다. 소리를 죽인다고 죽였는데."),
      ],
      opts: [
        { text: "상단 사람들이군요.", to: "names" },
        { text: "당신 탓이 아니에요.", to: "blame" },
        { text: "말없이 곁에 앉는다.", to: "sit" },
        { text: "돌아가 눕는다.", to: "leave" },
      ],
    },
    names: {
      lines: [
        s("마부 둘은 형제였습니다. 요리사는 소금을 아꼈고, 길잡이는 휘파람을 못 불면서 늘 불었지요.", "sad"),
        s("이름을 부르면서 세면 틀리지 않습니다. 그래서 외워 둡니다."),
        n("수리나는 서두르지 않고 끝까지 센다."),
      ],
      do: [{ flag: "surina_names" }, { xp: 25 }],
      to: "end",
    },
    blame: {
      lines: [s("압니다. 전에도 그렇게 말해 준 사람이 있었습니다.", "blink"), s("탓을 가리려는 게 아닙니다. 다음에는 하나라도 덜 긋고 싶어서 세는 겁니다.")],
      to: "end",
    },
    sit: {
      lines: [n("나란히 불 앞에 앉는다. 둘 다 아무 말도 하지 않는다."), n("장작이 한 번 무너져 내릴 만큼 시간이 흐른다."), s("…고맙습니다.", "shy")],
      do: [{ flag: "surina_sat" }, { xp: 25 }],
      to: "end",
    },
    leave: { lines: [n("등 뒤에서 흙 긋는 소리가 이어진다.")] },
    end: { lines: [s("이제 주무십시오. 불침번은 제가 섭니다.", "smile")] },
  },
};

/** 비스트라가 보급품을 걸고 내기를 했다. */
export const stakes: Scene = {
  title: "고기 두 조각",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("비스트라가 불가에 마른 고기 두 조각을 늘어놓고, 그 사이에 동전을 세워 두었다."),
        v("안 잤구나! 잘됐다. 증인이 필요했거든.", "laugh"),
        v("앞면 나오면 이건 내일 아침 거, 뒷면이면 지금 먹는 거야. 여신님이 정하시는 거지, 내가 배고파서 그러는 거 아니라고.", "wink"),
      ],
      opts: [
        { text: "저는 뒷면에 걸게요.", to: "tails" },
        { text: "제 몫을 나눠 줄게요.", to: "share" },
        { text: "동전이 한 번이라도 틀린 적은 없어요?", to: "wrong" },
        { text: "'내일 먹죠.' 고기를 주워 주머니에 넣는다.", to: "keep" },
      ],
    },
    tails: { lines: [n("동전이 넘어진다. 뒷면이다."), v("봐! 여신님도 출출하셨던 거야.", "laugh"), n("고기는 질기고 짠데, 이상하게 맛있다.")], do: [{ flag: "vistra_feast" }], to: "end" },
    share: { lines: [v("…어, 진짜로?", "surprise"), v("성전에 있을 때는 다들 자기 접시만 봤는데. 좋아. 그럼 이건 내기가 아니라 잔치다.", "smile")], do: [{ flag: "vistra_feast" }, { xp: 25 }], to: "end" },
    wrong: {
      lines: [
        v("한 번.", "blink"),
        v("언니가 아플 때 던졌어. 앞면이 나왔는데, 언니는 안 나았어.", "sad"),
        v("그때 알았어. 동전이 앞일을 알려 주는 건 아니더라. 그냥… 던지는 동안은 좀 덜 무서운 거야."),
      ],
      do: [{ flag: "vistra_coin" }, { xp: 50 }],
      to: "end",
    },
    keep: { lines: [v("야! 그건 여신 모독… 까진 아니어도 거의 그거야!", "shout"), v("알았어, 알았어. 아침에 두 배로 줘.", "smile")], to: "end" },
    end: { lines: [v("자자, 이제 자. 꿈에서 따도 딴 걸로 쳐 준대.", "wink")] },
  },
};

/** 수리나와 비스트라가 불침번을 두고 다툰다. */
export const firewatch: Scene = {
  title: "불침번",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("소곤거리는 소리에 잠이 깬다. 소곤거린다고 생각하는 건 두 사람뿐이다."),
        s("불침번을 동전으로 정하는 사람은 처음 봅니다."),
        v("그러니까 공평하지! 너 어제도 서고 그제도 섰잖아. 그건 책임감이 아니라 욕심이야.", "shout"),
        s("졸다가 목이 달아나는 것보다는 욕심이 낫습니다."),
        n("두 사람이 동시에 당신을 본다."),
      ],
      opts: [
        { text: "수리나 말이 맞아요. 순번은 미리 정해야죠.", to: "order" },
        { text: "비스트라 말이 맞아요. 수리나, 오늘은 자요.", to: "rest" },
        { text: "제가 설게요. 둘 다 자요.", to: "mine" },
        { text: "둘은 왜 서로 걱정한다고 말을 못 해요?", check: { skill: "통찰", dc: 13, ok: "truth", no: "deny" } },
      ],
    },
    order: { lines: [s("들으셨지요.", "smile"), v("흥. 그럼 순번표 맨 위에 내 이름 적어. 크게.", "blink")], do: [{ flag: "watch_surina" }], to: "end" },
    rest: { lines: [v("들었지? 누워!", "laugh"), s("…두 시간입니다. 두 시간만 눈을 붙이겠습니다.", "shy"), n("수리나는 해가 뜰 때까지 깨지 않는다. 비스트라는 끝내 깨우지 않는다.")], do: [{ flag: "watch_vistra" }], to: "end" },
    mine: { lines: [s("안 될 말씀입니다."), v("절대 안 돼."), n("같은 대답이 동시에 나온 걸 깨닫고, 두 사람은 잠깐 입을 다문다."), v("…그럼 셋이 나눠서 하자.", "shy")], do: [{ flag: "watch_all" }, { xp: 25 }], to: "end" },
    truth: { lines: [n("장작이 탁 하고 튄다."), v("누, 누가 걱정을 해! 쟤가 쓰러지면 내가 업어야 하잖아. 무겁다고!", "shy"), s("갑옷까지 치면 저는 꽤 무겁습니다.", "blink"), v("거봐!", "laugh")], do: [{ flag: "watch_all" }, { xp: 50 }], to: "end" },
    deny: { lines: [s("걱정이 아니라 운용의 문제입니다."), v("걱정이 아니라 확률의 문제야.")], to: "end" },
    end: { lines: [n("불침번은 결국 돌아가며 선다. 밤은 조용히 지나간다.")] },
  },
};

/** 코라가 훔친 것을 되돌려 놓는다. */
export const pockets: Scene = {
  title: "되돌려 놓기",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("부스럭거리는 소리에 눈을 뜬다. 코라가 당신 짐 옆에 쪼그려 앉아 있다. 손에는 낯익은 돈주머니가 들려 있다."), c("…이거, 보이는 거랑 다르거든?", "surprise")],
      opts: [
        { text: "훔치는 걸로 보이는데요.", to: "back" },
        { text: "자는 척한다.", to: "sleep" },
        { text: "얼마나 필요해요?", to: "need" },
      ],
    },
    back: { lines: [c("돌려놓는 중이야! 어제 꺼냈고, 오늘 넣는 거라고.", "shy"), c("손이 버릇대로 꺼내긴 했는데, 잠이 안 오더라. 이런 적 한 번도 없었거든? 기분 나빠.", "blink"), n("세어 보니 세 닢이 더 들어 있다.")], do: [{ gold: 3 }, { flag: "cora_honest" }, { xp: 25 }], to: "end" },
    sleep: { lines: [n("동전이 하나씩 소리 없이 주머니 속으로 들어간다. 나오는 게 아니라 들어간다."), c("…자는 척 진짜 못한다, 너.", "smile")], do: [{ gold: 3 }, { flag: "cora_honest" }, { xp: 25 }], to: "end" },
    need: { lines: [n("코라는 한참 대답이 없다."), c("아무도 그렇게 안 물어봐. 보통은 손목부터 잡지.", "sad"), c("됐어. 이젠 필요 없어졌어.", "shy")], do: [{ flag: "cora_honest" }, { xp: 50 }], to: "end" },
    end: { lines: [c("아무한테도 말하지 마. 나 이 바닥에서 평판이 있거든?", "wink")] },
  },
};

/** 나이바라의 휘파람. */
export const whistle: Scene = {
  title: "휘파람",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("불에서 조금 떨어진 어둠 속에서 휘파람 소리가 난다. 음이 하나도 맞지 않는다."), n("당신이 다가가자 소리가 멎는다."), a("…깨웠군. 미안하다.")],
      opts: [
        { text: "더 불어 줘요.", to: "more" },
        { text: "못 부네요.", to: "bad" },
        { text: "길을 떠날 때마다 분다면서요.", to: "habit" },
        { text: "돌아가 눕는다.", to: "leave" },
      ],
    },
    more: { lines: [n("나이바라는 망설이다가 다시 분다. 여전히 엉망이다. 그런데 숲 어디선가 새 한 마리가 대답한다."), a("…저 새는 귀가 나쁘다.", "smile")], do: [{ xp: 25 }], to: "end" },
    bad: { lines: [a("안다. 언니가 가르쳤는데, 언니도 못 불렀다.", "smile")], to: "end" },
    habit: { lines: [a("뒤에 사람이 있다는 걸 잊지 않으려고 분다. 앞만 보면 잊는다."), a("그날은 불지 않았다. 뒤에 누가 있는지 떠올리기 싫었다.", "sad")], do: [{ flag: "naivara_whistle" }, { xp: 50 }], to: "end" },
    leave: { lines: [n("누워서 들으니 휘파람이 조금 낫다. 아주 조금.")] },
    end: { lines: [a("자라. 새벽까지는 내가 듣고 있겠다.")] },
  },
};

/** 칼리스타가 노래의 끝을 묻는다. */
export const verse: Scene = {
  title: "끝나지 않은 노래",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("류트의 가장 낮은 줄이 아주 작게 울린다. 칼리스타가 악보에 한 줄을 적었다가 지운다."), k("잠 안 오지? 나도. 한 줄이 모자라서.", "smile"), k("왕을 기다리는 도시가 있어. 어느 날 성문 앞에 누가 와 서 있어. 왕일 수도 있고, 그냥 길 잃은 나그네일 수도 있고. 도시는 그 사람한테 뭐라고 해야 할까?")],
      opts: [
        { text: "'어서 오십시오, 폐하.'", to: "king" },
        { text: "'춥죠? 들어와요.'", to: "door" },
        { text: "'증거를 보여라.'", to: "proof" },
        { text: "도시가 왜 꼭 왕을 기다려야 하죠?", to: "why" },
      ],
    },
    king: { lines: [k("다들 그렇게 끝내지. 박수도 제일 크고.", "calm"), k("그런데 문 앞에 선 사람 얼굴은 아무도 안 봐.", "sad")], do: [{ flag: "verse_king" }], to: "end" },
    door: { lines: [n("펜이 멈춘다. 칼리스타가 이쪽을 한참 바라본다."), k("…그거야. 그 한마디를 이십 년 동안 못 찾았어.", "surprise")], do: [{ flag: "verse_door" }, { xp: 50 }], to: "end" },
    proof: { lines: [k("현실적이네. 근데 그 증거는 꼭 칼 든 쪽이 쥐고 있더라.", "blink")], do: [{ flag: "verse_proof" }], to: "end" },
    why: { lines: [k("그 질문을 한 악사는 네버윈터에서 쫓겨났어.", "laugh"), k("나 말이야.", "wink")], do: [{ flag: "verse_why" }, { xp: 25 }], to: "end" },
    end: { lines: [k("이제 자. 나머지 절은 내가 채울게.", "smile")] },
  },
};

export const candle: Scene = {
  title: "켜지지 않은 초",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("로완이 불에서 가장 먼 자리에 앉아 있다. 무릎 앞에 초 하나와 물 한 통을 나란히 놓았다."),
        ro("잠드는 연습 중이야. 웃기지? 눕는 데까지는 되는데."),
        ro("꿈에서 누가 자꾸 불러. 내 이름은 아닌데, 나를 부르는 건 알겠어. 대답하면 불이 켜져.", "sad"),
      ],
      opts: [
        { text: "제가 깨어 있을게요. 켜지면 끌게요.", to: "watch" },
        { text: "대답하지 말고, 되물어 보면요?", to: "ask" },
        { text: "켜지면 켜지는 거죠. 다들 추웠는데.", to: "warm" },
      ],
    },
    watch: { lines: [ro("…안 졸 수 있어? 진짜로?", "surprise"), n("로완이 눕는다. 초는 한 번도 켜지지 않는다. 새벽녘에 먼저 졸아 버린 건 당신이다. 눈을 뜨니 몸 위에 담요가 덮여 있다.")], do: [{ flag: "rowan_night" }, { flag: "rowan_trust" }] },
    ask: { lines: [n("그런 생각은 한 번도 못 해 봤다는 얼굴이다."), ro("'누구세요'라고? …예의 바르네. 해 볼게.", "smile"), n("한밤중에 초가 한 번 켜진다. 잠깐 머뭇거리더니, 저절로 꺼진다.")], do: [{ flag: "rowan_night" }, { flag: "rowan_asked" }] },
    warm: { lines: [ro("하!", "laugh"), n("로완이 이렇게 웃는 건 처음 듣는다. 모닥불이 한 뼘 높아지지만, 아무도 다치지 않는다."), ro("방금 그거, 나 안 무서웠어. 적어 둬야지.", "smile")], do: [{ flag: "rowan_night" }] },
  },
};

export const tea: Scene = {
  title: "찻물이 끓는 동안",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("구름이 찻잔을 셋 꺼내 놓는다. 하나는 제 앞에, 하나는 당신 앞에, 하나는 빈자리 앞에."),
        gu("스승님 자리입니다. 가신 지 네 해가 되었습니다. 차는 결국 제가 마십니다. 아까우니까요.", "smile"),
      ],
      opts: [
        { text: "어떤 분이셨어요?", to: "master" },
        { text: "말없이 차를 마신다.", to: "sip" },
        { text: "로완도 부를까요?", if: { here: "rowan" }, to: "call" },
      ],
    },
    master: { lines: [gu("도둑을 붙잡으면 저녁을 먹이셨습니다. 다음 날 그 도둑이 다시 오면, 이번에는 설거지를 시키셨지요."), gu("마지막으로 하신 말씀이 '네가 문을 열어라'였습니다. 무슨 문인지는 끝내 말씀해 주지 않으셨지요.", "sad")], do: [{ flag: "gureum_night" }] },
    sip: { lines: [n("차는 처음엔 쓰고 끝맛이 달다. 물이 다 식을 때까지 둘 다 아무 말도 하지 않는다. 구름의 얼굴을 보니, 꽤 좋은 대화였던 모양이다.")], do: [{ flag: "gureum_night" }] },
    call: { lines: [ro("나 안 자는 거 어떻게 알았어?", "surprise"), gu("숨소리는 거짓말을 못 하거든."), n("구름이 반말을 한다. 로완 앞에서만 나오는 말투다.")], do: [{ flag: "gureum_night" }] },
  },
};

/** 로이윈이 땅에 귀를 대고 잠을 자지 않는다. */
export const tapping: Scene = {
  title: "땅에서 나는 소리",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("로이윈이 땅에 엎드려 있다. 귀 밑에 찻잔을 받치고, 숟가락으로 바위를 두드리고, 적고, 또 두드린다."),
        rw("깨우려던 건 아니야! 근데 깼으니까 마침 잘됐다. 귀 좀 빌려줘."),
      ],
      opts: [
        { text: "찻잔에 귀를 댄다.", to: "hear" },
        { text: "언제부터 이렇게 두드렸어요?", to: "since" },
        { text: "편지 때문에 못 자는 거죠.", if: { flag: "roywyn_truth" }, to: "letter" },
      ],
    },
    hear: { lines: [n("처음에는 아무것도 들리지 않는다. 그러다 아주 멀리서, 파도 소리가 난다. 여기서 바다까지는 나흘 길이다."), rw("들었지? 들었지! 삼 년 동안 나만 듣는 줄 알았어!", "surprise"), n("그날 밤 로이윈은 처음으로 찻잔을 씻어 엎어 두고 잠든다.")], do: [{ flag: "heard_wave" }, { xp: 75 }] },
    since: { lines: [rw("아홉 살. 엄마가 돌은 말을 안 한다고 했거든. 그럴 리가 없잖아. 말을 안 하는 게 아니라 천천히 하는 거지.", "smile"), rw("지금 얘가 하는 말은… 음, 한 사백 년쯤 있다가 끝나.", "wink")], do: [{ xp: 50 }] },
    letter: { lines: [n("숟가락이 멎는다."), rw("궁금한 걸 적은 것뿐이야. 궁금해하는 게 나쁜 건 아니잖아.", "sad"), rw("…근데 다음부터는, 사람 일이면, 그 사람한테 먼저 물어볼래.", "calm"), ro("물어봐도 돼. 나 안 자.", "smile", { here: "rowan" })], do: [{ flag: "roywyn_careful" }, { xp: 75 }] },
  },
};

/** 웨스트라의 불침번. */
export const vigil: Scene = {
  title: "교대",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("웨스트라가 야영지 가장자리에 서 있다. 앉지도, 기대지도 않는다. 초저녁에 본 그 자세 그대로다."),
        we("자라. 내가 선다."),
        s("반은 제가 서겠다고 했습니다만, 거절당했습니다.", "blink", { here: "surina" }),
      ],
      opts: [
        { text: "교대하러 왔어요.", to: "relief" },
        { text: "왕이 없는데, 무엇을 지키는 거예요?", to: "what" },
        { text: "그냥 옆에 선다.", to: "stand" },
      ],
    },
    relief: { lines: [n("웨스트라가 이쪽을 본다. 오래 잊고 있던 낱말을 다시 떠올리는 얼굴이다."), we("…교대. 그래. 그런 것이 있었지.", "surprise"), n("자리에 앉더니, 셋을 세기도 전에 그대로 잠든다. 갑옷이 아주 작게 코를 곤다.")], do: [{ flag: "westra_relief" }, { xp: 100 }] },
    what: { lines: [we("어릴 때는 왕관이라고 배웠다. 자라서는 약속이라고 생각했고."), n("모닥불 쪽에서 누군가 잠꼬대를 한다. 웨스트라의 고개가 그쪽으로 돌아갔다가 돌아온다."), we("요즘은… 저런 것이 아닌가 싶다.", "shy")], do: [{ flag: "westra_doubt" }, { xp: 75 }] },
    stand: { lines: [n("둘이 나란히 선다. 밤이 두 사람 몫으로 나뉘어 조금 가벼워진다."), we("자네, 자세가 나쁘군.", "smile"), n("그러면서도 고쳐 주지는 않는다. 대신 반걸음 가까이 선다.")], do: [{ xp: 75 }] },
  },
};

/** 탈리스가 처음으로 하늘을 센다. */
export const skylight: Scene = {
  title: "가지런하지 않은 별",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("모닥불에서 한참 떨어진 풀밭에 탈리스가 누워 있다. 두 손으로 풀을 꽉 움켜쥐고 있다. 놓으면 하늘로 떨어질까 봐 겁나는 모양이다."),
        ta("천장이 없어요. 정말로요. 끝까지 봤는데 없어요.", "surprise"),
        ta("그리고 별이 하나도 가지런하지 않아요. 누가 쏟아 놓은 것 같아요."),
      ],
      opts: [
        { text: "옆에 눕는다.", to: "lie" },
        { text: "저건 이름이 있어요. 밤길을 걷는 사람이 쓰는 별이죠.", check: { skill: "자연", dc: 10, ok: "name", no: "wrong" } },
        { text: "무서우면 불가로 와요.", to: "fire" },
        { text: "방해하지 않는다.", to: "leave" },
      ],
    },
    lie: { lines: [n("풀은 차갑고, 하늘은 생각보다 가깝다. 한참 동안 두 사람은 아무 말도 하지 않는다."), ta("저기 혼자 있는 별이요. 외로워 보이지 않네요. 자리가 넓어서 좋은가 봐요.", "smile")], do: [{ flag: "tallis_sky" }, { xp: 50 }], to: "thread" },
    name: { lines: [ta("움직이지 않는 별이요? 다른 별이 다 돌아도?", "surprise"), ta("그럼 그 별은, 다들 자기를 보고 집에 간다는 걸 알까요.")], do: [{ flag: "tallis_sky" }, { xp: 50 }], to: "thread" },
    wrong: { lines: [n("당신이 가리킨 별이 천천히 움직이더니 날개를 퍼덕이며 나무로 내려앉는다."), ta("그 별은 울기도 하네요.", "laugh")], do: [{ flag: "tallis_sky" }], to: "thread" },
    fire: { lines: [ta("불은 따뜻한데 별을 지워요. 조금만 더 있을게요."), n("탈리스가 풀을 쥔 손 하나를 놓는다. 떨어지지 않는다. 다른 손도 놓는다.")], do: [{ flag: "tallis_sky" }], to: "thread" },
    leave: { lines: [n("등 뒤에서 작게 수를 세는 소리가 난다. 백까지 가더니, 하나로 돌아가지 않고 백하나로 넘어간다.")] },
    thread: { lines: [n("탈리스는 겉옷을 뒤집어, 안감에 수놓인 별 하나를 이로 끊어 낸다. 가지런하던 줄에 빈칸이 하나 생긴다."), ta("이건 여기 있을 별이 아니었어요.", "smile")] },
  },
};

/** 레샤나가 나무 밑에 무언가를 심는다. */
export const seedling: Scene = {
  title: "나무 밑의 흙",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("불빛이 닿지 않는 나무 밑에서 흙 파는 소리가 난다. 레샤나가 맨손으로 작은 구멍을 파고 있다."),
        re("천둥나무 씨앗이야. 하나 들고 나왔어. 원래 그러면 안 되는데.", "shy"),
        re("그 나무는 벼락을 맞아야 싹이 터. 백 년에 한 번쯤. 그러니까 이건 그냥… 바보짓이야.", "smile"),
      ],
      opts: [
        { text: "같이 흙을 덮는다.", to: "cover" },
        { text: "벼락이 필요하면, 어떻게든 구해 볼게요.", tag: "마법사", if: { cls: ["wizard", "sorcerer", "warlock"] }, to: "spark" },
        { text: "팔은 정말 괜찮아요?", to: "arm" },
        { text: "혼자 있게 둔다.", to: "leave" },
      ],
    },
    cover: { lines: [n("둘이 함께 흙을 다진다. 레샤나의 왼손은 당신 손보다 조금 차갑다."), re("백 년 뒤에 누가 이 밑에서 비를 피하겠지. 우리가 심은 줄은 모르고."), re("그게 좋아.", "smile")], do: [{ flag: "reshana_seed" }, { xp: 50 }] },
    spark: { lines: [n("손끝에서 튄 작은 불꽃 하나가 흙 속으로 스며든다. 벼락이라기에는 너무 작다."), re("…방금 움직였어. 아니, 봤어? 움직였어!", "surprise"), n("아무것도 움직이지 않았는지도 모른다. 레샤나는 새벽까지 그 자리를 지킨다.")], do: [{ flag: "reshana_seed" }, { flag: "reshana_spark" }, { xp: 50 }] },
    arm: { lines: [n("레샤나는 소매를 걷어 보인다. 이번에는 망설이지 않는다."), re("여기까지는 느껴져. 여기부터는 잘 모르겠고. 근데 흙은 알겠어. 이상하지."), re("물어봐 줘서 고마워. 짐승들은 핥기만 하거든.", "smile")], do: [{ flag: "reshana_seed" }] },
    leave: { lines: [n("등 뒤에서 나직한 말소리가 들린다. 흙에게 하는 말이다. '춥지. 조금만 참아.'")] },
  },
};

/** 볼라가 자지 않고 장작을 팬다. */
export const bigtent: Scene = {
  title: "한밤의 장작",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [
        n("한밤중에 장작 패는 소리가 난다. 심장 뛰는 소리만큼 고르다. 볼라가 웃옷도 걸치지 않은 채 도끼를 내리치고 있다."),
        n("장작은 열한 더미로 나뉘어 있다. 셋은 크고, 여덟은 아직 작다.", { not: ["vola_eight", "vola_leads"] }),
        n("장작은 열한 더미로 나뉘어 있다. 모두 똑같은 높이다.", { flag: "vola_eight" }),
        n("장작은 열한 더미로 나뉘어 있다. 작던 여덟 더미가 조금씩 높아지는 중이다.", { flag: "vola_leads", not: "vola_eight" }),
        vo("시끄러워? 미안. 이거 다 하면 자."),
      ],
      opts: [
        { text: "옆에 앉아 장작을 세워 준다.", to: "hold" },
        { text: "여덟 더미는 왜 작아요?", if: { not: "vola_eight" }, to: "eight" },
        { text: "이제 다 같은 높이네요.", if: { flag: "vola_eight" }, to: "even" },
        { text: "먼저 말하지 않아도 돼요. 그냥 앉아 있을게요.", to: "sit" },
        { text: "귀를 막고 다시 눕는다.", to: "sleep" },
      ],
    },
    hold: { lines: [n("세우면 내리치고, 세우면 내리친다. 말 한마디 없이 한 더미가 다 찬다."), vo("손가락 조심해. 열 개 다 있어야 좋아.", "smile"), n("볼라가 하품을 한다. 저도 놀란 얼굴이다.")], do: [{ flag: "vola_wood" }, { flag: "vola_trust" }, { xp: 50 }] },
    eight: { lines: [vo("아직 안 데려왔으니까."), n("볼라는 작은 더미 하나에 장작을 하나 얹는다. 이름을 부르듯이."), vo("다르크는 추위 많이 탔어. 쟤 건 좀 더 해야 돼.", "sad")], do: [{ flag: "vola_wood" }, { xp: 50 }] },
    even: { lines: [n("볼라가 더미들을 끝에서 끝까지 훑어본다. 세는 눈길이 아니라 인사하는 눈길이다."), vo("응. 다르크 것도. 이제 안 추울 거야.", "smile"), vo("그러니까 이건 우리 거. 산 사람 거. 이런 거 처음 해 봐.", "shy")], do: [{ flag: "vola_wood" }, { flag: "vola_trust" }, { xp: 50 }] },
    sit: { lines: [n("도끼질이 멎는다. 볼라가 당신 옆에 앉는다. 통나무가 삐걱거린다."), vo("…무리에 있을 땐 코 고는 소리 때문에 못 잤어. 여긴 너무 조용해."), vo("비스트라라도 좀 골아 주면 좋겠는데.", "smile", { with: "vistra" }), n("새벽녘에 눈을 떠 보니, 코를 곤 건 당신이었던 모양이다. 볼라는 통나무에 기댄 채 아주 깊이 잠들어 있다.")], do: [{ flag: "vola_wood" }, { flag: "vola_trust" }, { xp: 50 }] },
    sleep: { lines: [n("도끼 소리는 한참 뒤에 그친다. 아침에 보니 야영지의 모든 사람 머리맡에 장작이 한 묶음씩 놓여 있다.")] },
  },
};

/**
 * who는 말을 거는 사람 (야영지에 있어야 한다). dark면 화면이 어두운 채로 흐른다.
 * 앞에서부터 고르되, 첫 지역을 떠난 뒤로는 하루 걸러 뒤에서부터 고른다 (sim/camp.ts). 늦게 만난 사람의 밤이 끝내 오지 않는 일이 없다.
 */
export const NIGHTS: { scene: SceneId; who?: Npc; dark?: boolean; if?: Cond; /** 조건이 맞는 밤마다 다시 온다. */ again?: true; /** 이야기가 나아갈 때까지 하룻밤씩 걸러 다시 온다. */ back?: true }[] = [
  // 떠나겠다는 말은 무엇보다 먼저다
  ...PALS.map((who) => ({ scene: `rift${who}` as SceneId, who, if: { bond: [who, 0, 1] } as Cond, again: true as const })),
  { scene: "dream", dark: true },
  { scene: "tally", who: "surina" },
  { scene: "stakes", who: "vistra" },
  { scene: "firewatch", who: "surina", if: { here: "vistra" } },
  { scene: "pockets", who: "cora" },
  { scene: "whistle", who: "naivara" },
  { scene: "verse", who: "callista" },
  { scene: "candle", who: "rowan" },
  { scene: "tea", who: "gureum" },
  { scene: "tapping", who: "roywyn" },
  { scene: "vigil", who: "westra" },
  { scene: "skylight", who: "tallis" },
  { scene: "seedling", who: "reshana" },
  { scene: "bigtent", who: "vola" },
  { scene: "tiewater", who: "surina", if: { here: "naivara", flag: "naivara_truth" } },
  { scene: "tiebuckle", who: "cora", if: { here: "surina" } },
  { scene: "tiecards", who: "callista", if: { here: "cora", flag: ["callista_harper", "cora_debt"] } },
  { scene: "tieknee", who: "westra", if: { here: "rowan", flag: "westra_rowan" } },
  { scene: "tiebranch", who: "roywyn", if: { here: "reshana" } },
  { scene: "tiedoor", who: "gureum", if: { here: "rowan", flag: "gureum_secret", not: ["emil_truth", "two_children"] } },
  // 마음의 밤은 그 사람에게만 온다. 이미 다른 사람과 마음을 나누었으면 저쪽에서 먼저 다가오지 않는다.
  // 뒤에서부터 고르는 밤에도 하던 이야기가 먼저 이어지도록, 첫째 밤들을 앞에 둔다
  ...LOVES.map((who) => ({ scene: `heart${who}` as SceneId, who, if: { bond: [who, 3], love: [who, 0, 0], single: who, free: who, ...READY[who] } as Cond })),
  ...LOVES.map((who) => ({ scene: `vow${who}` as SceneId, who, if: { bond: [who, 3], love: [who, 1, 1] } as Cond, back: true as const })),
  ...LOVES.map((who) => ({ scene: `night${who}` as SceneId, who, if: { bond: [who, 4], love: [who, 2, 2] } as Cond, back: true as const })),
];

/** 아무 일도 없는 밤. */
export const QUIET = ["밤새 부엉이가 울었다", "아무 일도 없는 밤이었다", "멀리서 늑대가 울었지만, 가까이 오지는 않았다", "새벽에 비가 조금 뿌리다 그쳤다", "불씨가 아침까지 살아 있었다"];
