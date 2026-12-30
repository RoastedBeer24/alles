// 밤의 글: 자다 깬 사람의 첫마디, 잠긴 문 앞, 남의 집에서 마주쳤을 때, 밤에만 들리는 이야기. 규칙은 src/sim/night.ts에 있다.
//
// doorstep, nightcall, intruder는 누구에게나 같은 장면을 쓴다. 그래서 지문에는 이름을 적지 않는다. 첫마디만 저마다 다르다.
// 지난 대화가 줄의 차례를 기억하므로, 배포한 뒤에는 뒤에만 덧붙인다.

import type { Line, Npc, Opt, Scene } from "./types";

/** 판달린 밖에서 밤이면 제자리에 앉아 조는 사람들 (판달린은 maps/phandalin-folk.ts의 밤 자리를 따른다). */
export const NAPS: Record<string, Npc[]> = {
  wilds: ["tomben", "eilda", "doran", "brum", "fibs", "dorrin", "morgan", "pike", "wren", "rask", "sela"],
  tor: ["karga", "bo", "mung", "iso", "clover", "cotton", "pebble", "heda", "minka", "jaro", "ilse", "felik", "talon"],
  forest: ["pirn", "doret", "willa", "juno", "tolm"],
};

/** 놀라면 목소리부터 작아지는 사람들. */
export const SHY: Npc[] = ["barsen", "harlan", "mila", "yeva", "maren", "tam", "jory", "otto", "pella", "pol", "tomben", "doran", "wren", "minka", "jaro", "willa", "bo", "felik", "eilda", "mirna", "cedric"];
/** 자다 놀라 깼을 때(soft, blunt), 문 두드리는 소리에 나올 때(come, gruff), 나와 보니 아무도 없을 때(none). */
export const STIR = {
  soft: ["누, 누구 있어요…?", "방금 무슨 소리…?", "(숨을 멈추고 어둠 쪽을 본다)"],
  blunt: ["거기 누구야.", "…쥐냐, 사람이냐.", "(벌떡 일어나 손에 잡히는 것을 쥔다)"],
  come: ["나가요, 나가요…", "잠깐만요. 신발이… 어디 갔지."],
  gruff: ["간다, 가. 문 부서지겠다.", "이 시간에 누구야…"],
  none: ["…아무도 없잖아.", "바람이었나."],
};

/** 자다 깬 사람의 첫마디. */
export const WAKES: Partial<Record<Npc, string>> = {
  hilde: "으응… 방? 방은 위… 아, 우리 집엔 위층이 없지. 왜, 무슨 일이니.",
  barsen: "불났어요? 불났죠? …아니에요? 그럼 왜요?",
  dagna: "화로 껐어. 껐다고. …뭐야, 너냐.",
  mirna: "거래 시간은… 해 뜨고 나서예요. 장부에도 그렇게 적혀 있어요.",
  bekk: "안 잤어. 눈만 감고 있었어. 급료는 뜬눈으로만 나오거든.",
  harlan: "판, 판달린은 평화롭… 아. 그, 밤중에 웬일이시오?",
  cedric: "깨우는 분 손에 칼이 없으면 대개 좋은 소식이지요. …좋은 소식입니까?",
  yeva: "괜찮아요. 신전 문은 밤에도 안 잠가요. 어디 다치셨어요?",
  idris: "내 잠을 깨우는 값은 좀 비싼데.",
  mila: "쉿, 애들 깨요! …무슨 일이에요? 또 망토예요?",
  edran: "늙은이는 한번 깨면 끝이야. 이제 아침까지 자네가 책임져.",
  nan: "아이고, 깜짝이야. 저승에서 온 줄 알았네. 거긴 아직 볼일이 없는데.",
  maren: "마차? 마차 왔어요? …꿈이었네.",
  tam: "저 안 잤어요. 듣고 있었어요. 진짜예요.",
  jory: "으악! 호지예요? 아니죠? 아니라고 해 줘요!",
  petra: "문은 왼쪽으로… 아. 여기 문 없지. 천막이지.",
  obb: "등 돌리고 있으마. …뭐냐, 이제 그럴 필요 없잖냐.",
  asha: "숲지기는 귀부터 깨. 눈은 아직 자고. 말해.",
  grun: "광맥이냐, 오크냐. 둘 다 아니면 내일 해라.",
  pella: "국 식었니? 데워 줄까? …어머, 밖이 아직 깜깜하네.",
  otto: "안 고장 냈어요! 저 진짜 안 고장 냈… 아, 꿈.",
  adan: "정의로운 사람들은 잠도 없나 봐.",
  roywyn: "일곱에 셋 더하면… 어? 밤? 지금 몇 시야? 나 얼마나 잤어? 적어야 돼!",
  westra: "교대 시간인가. …아니군. 아직 내 차례였어.",
  pol: "보, 보호비… 아니, 안 잤습니다. 젬마 누나한테는 말하지 말아 주세요.",
  gemma: "실을 세다 잠들었네. 왜.",
  rik: "외상은 아침에 갚아…",
  torv: "누구냐. 때리기 전에 말해.",
  nils: "나 아직 패 안 던졌어. …아, 자고 있었나.",
  tomben: "다 냈소! 이번 주 몫은 다… 아니, 고블린이 아니군.",
  eilda: "빨래 걷을 시간은 아닌데. 말해요. 짧게.",
  doran: "대장님? 저 안 잤어요. 이번엔 진짜… 아. 아니구나.",
  brum: "울타리 밖에서 싸워라. …안 싸운다고? 그럼 왜 깨워.",
  fibs: "문 닫았… 우리 가게는 문이 없지, 참. 뭘 보여 드릴까요. 하암.",
  dorrin: "뱀은… 잔다아. 드워프도 잔다…",
  morgan: "보초가 누구였지. 파이크, 너 내일 보자.",
  pike: "안 잤어. 진짜야. 대장한테는 말하지 마.",
  wren: "…노래 부르고 있었어요, 제가? 아니죠?",
  rask: "이름. 어디서. …왜 이 시간에.",
  sela: "장부는 베고 잤어. 그러니까 꿈도 꾸지 마.",
  karga: "발소리로 알았다. 적이면 벌써 죽었다. 앉아라.",
  bo: "양 백이십 마리까지 셌는데! 처음부터 다시 세야 돼!",
  iso: "양이 울었나? …자네군. 처마 밑으로 들어오시게.",
  heda: "귀가 둘이면 손님이고, 넷이면 꿈이고.",
  minka: "여섯에서 하나를 빼면… 죄송해요, 자면서도 틀렸어요.",
  jaro: "비 와요? 밭에 물꼬를… 아, 나 이제 밭 없지.",
  ilse: "흔들지 마. 활 쥐고 자.",
  felik: "칠백십… 아. 세던 거 잊어버렸다.",
  pirn: "아직 안 죽었어. 자고 있던 거야.",
  doret: "유령이면 지나가고 사람이면… 야, 신참. 해나 뜨면 와.",
  willa: "콜록. 언니가 불렀나 했어요.",
  juno: "접시! 접시 밟았어요? 아, 휴. 제 꿈이요.",
  tolm: "술이 덜 깬 건지, 잠이 덜 깬 건지. 말해 봐라.",
};

/** 밤중에 제 집에서 남을 본 사람의 첫마디. */
export const FINDS: Partial<Record<Npc, string>> = {
  hilde: "거기 서. 문은 내가 잠갔는데, 넌 어디로 들어왔니?",
  barsen: "가, 가게는 닫았어요! 아니, 어떻게 들어오셨어요?",
  dagna: "세 셀 동안 말해. 둘까지는 셌다.",
  mirna: "해가 진 뒤의 손님은 장부에 칸이 없어요. 어떻게 적어 드릴까요?",
  bekk: "나 지금 못 본 척하고 싶거든. 근데 네가 너무 잘 보여.",
  harlan: "바, 밤에는 회관이 닫혀 있소. 닫혀 있는데… 왜 안에 계시오?",
  cedric: "이 시간에 남의 숙소라. 저도 해 본 일이라 압니다. 보통 변명이 두 개쯤 준비돼 있지요.",
  mila: "애들 방엔 들어가지 마세요. 제발요. 가져갈 거 있으면 다 가져가요.",
  edran: "도둑이면 잘못 왔고, 말동무면 문을 두드렸어야지.",
  roywyn: "어? 문 잠겨 있었는데? 어떻게 열었어? 나 그거 배우고 싶은데… 아니지, 도둑이야?",
};

const n = (text: string): Line => ({ by: "n", text });

export const doorstep: Scene = {
  title: "잠긴 문",
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("안에서 빗장을 질렀다. 덧문 틈으로 새는 빛은 없고, 누군가의 고른 숨소리가 새어 나온다.")],
      opts: [
        { text: "(문을 두드린다)", to: "knock" },
        { text: "(칼끝으로 빗장을 살살 들어 올린다)", check: { skill: "손재주", dc: 13, ok: "slip", no: "click" } },
        { text: "(어깨로 밀어 부순다)", check: { skill: "운동", dc: 15, ok: "bash", no: "thud" } },
        { text: "(돌아선다)" },
      ],
    },
    knock: { lines: [n("세 번 두드린다. 밤에는 그 소리가 길 건너까지 간다.")], do: [{ night: "knock" }] },
    slip: { lines: [n("빗장이 홈을 벗어난다. 소리는 나지 않았다. 문은 이제 손가락 하나로도 열린다.")], do: [{ night: "slip" }] },
    click: { lines: [n("다 들어 올렸다 싶은 데서 빗장이 미끄러진다. 딸깍. 낮이라면 아무도 듣지 못했을 소리다.")], do: [{ night: "click" }] },
    bash: { lines: [n("빗장이 두 동강 난다. 문이 벽을 때리고, 그 소리를 못 들은 사람은 이 거리에 없다.")], do: [{ night: "bash" }] },
    thud: { lines: [n("문은 버틴다. 어깨가 대신 울린다. 안에서 숨소리가 멎었다.")], do: [{ night: "thud" }] },
  },
};

const sleep: Opt = { text: "아니에요. 도로 주무세요.", to: "bed" };
export const nightcall: Scene = {
  title: "자다 깬 사람",
  start: [{ if: { cross: true }, to: "again" }, { if: { dear: true }, to: "dear" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("머리카락이 한쪽만 납작하다. 눈은 뜨고 있지만, 아직 이쪽으로 다 건너오지는 못했다.")],
      opts: [{ text: "급한 일이에요. 잠깐이면 돼요.", check: { skill: "설득", dc: 12, ok: "up", no: "no" } }, sleep],
    },
    dear: {
      lines: [n("당신인 것을 알아보고는 찌푸렸던 미간이 풀린다. 하품을 하면서도 옆자리를 비워 준다.")],
      opts: [{ text: "잠깐 이야기할 수 있을까요?", to: "up" }, { text: "지나가다 들렀어요. 더 주무세요.", to: "bed" }],
    },
    up: { lines: [n("손바닥으로 얼굴을 한 번 쓸어내린다. 이제 깼다.")], do: [{ night: "up" }] },
    no: { lines: [n("급한 일은 해가 뜬 뒤에도 급할 것이라고 한다. 틀린 말은 아니다.")], do: [{ night: "bed" }] },
    bed: { lines: [n("대답 대신 하품이 돌아온다. 이불이 다시 어깨까지 올라간다.")], do: [{ night: "bed" }] },
    again: { lines: [n("두 번째다. 말없이 창밖의 어둠을 가리킨다. 그것으로 할 말은 다 한 모양이다.")], opts: [{ text: "…미안해요. 아침에 올게요.", to: "bed" }] },
  },
};

const sorry: Opt = { text: "죄송해요. 바로 나갈게요.", to: "out" };
const rough: Opt[] = [
  { text: "(대답하지 않고 달아난다)", do: [{ night: "run" }] },
  { text: "(무기를 뽑는다)", do: [{ night: "fight" }] },
];
export const intruder: Scene = {
  title: "남의 집",
  start: [{ if: { dear: true }, to: "friend" }, { if: { faced: true }, to: "twice" }, { to: "open" }],
  beats: {
    open: {
      lines: [n("등불이 켜지고, 당신의 그림자가 벽에 크게 선다. 물건에 손을 대지 않았더라도 이 시간에 여기 서 있는 까닭은 따로 필요하다.")],
      opts: [
        sorry,
        { text: "문이 열려 있던데요. 무슨 일이라도 있나 해서 들어와 봤어요.", check: { skill: "기만", dc: 16, ok: "fooled", no: "doubted" } },
        { text: "쫓기고 있어요. 잠깐만 숨게 해 주세요.", check: { skill: "설득", dc: 14, ok: "spared", no: "refused" } },
        { text: "소리 내지 말고 도로 누워요.", check: { skill: "위협", dc: 15, ok: "cowed", no: "row" } },
        ...rough,
      ],
    },
    twice: { lines: [n("이번에는 놀라지도 않는다. 등불을 당신의 코앞까지 들이댈 뿐이다.")], opts: [sorry, ...rough] },
    friend: { lines: [n("등불을 들어 당신의 얼굴을 비춘다. 들렸던 어깨가 내려온다. 다음부터는 두드리라는 말과 함께, 의자 하나가 당신 쪽으로 밀려온다.")], do: [{ night: "stay" }] },
    out: { lines: [n("상대는 문까지 따라 나올 기세다. 등불이 당신의 등을 민다.")], do: [{ night: "out" }] },
    fooled: { lines: [n("문고리를 만져 보더니 고개를 갸웃한다. 어제도 잠그는 걸 잊었다며, 도리어 고맙다고 한다.")], do: [{ night: "clean" }] },
    doubted: { lines: [n("빗장을 가리킨다. 빗장은 안에서만 열린다고, 아주 천천히 말해 준다.")], opts: [sorry, ...rough] },
    spared: { lines: [n("창밖을 한 번 내다보고 등불을 낮춘다. 쫓아오는 발소리가 없는 것은 둘 다 안다."), n("그래도 묻지 않는다. 숨을 고르면 나가 달라고만 한다.")], do: [{ night: "clean" }] },
    refused: { lines: [n("숨을 데는 신전에도 있다고 한다. 문은 신전만 안 잠근다고.")], opts: [sorry, ...rough] },
    cowed: { lines: [n("이불 끝을 두 손으로 쥐고 벽을 보고 눕는다. 자는 척하는 숨이 너무 고르다.")], do: [{ night: "cow" }] },
    row: { lines: [n("숨을 크게 들이쉰다. 도둑이라는 말이 지붕을 넘고, 옆집 개가 먼저 대답한다.")], do: [{ night: "row" }] },
  },
};

/** 밤에만 만나는 두 사람의 이야기. at은 맵, flag는 끝까지 들으면 서는 표시다. */
export const EAVES: Record<string, { at: string; who: [Npc, Npc]; not?: string | string[]; flag: string; also?: string[]; xp: number; lead: string; lines: [Npc, string][]; hush: string; end: string }> = {
  deal: {
    at: "phandalin", who: ["cedric", "mirna"], not: ["cedric_quit", "rowan_sold_town", "mine_map", "vault_open"], flag: "deal_heard", also: ["mine_map_hint"], xp: 75,
    lead: "거래소 옆, 불 꺼진 벽에 붙어 서서 두 사람이 목소리를 낮추어 흥정하고 있다.",
    lines: [
      ["cedric", "밤에 부르신 걸 보면 값이 내려갔나 보군요."],
      ["mirna", "올랐어요. 지도를 보자는 분이 한 분 더 생겼거든요. 그분도 네버윈터 새 금화로 내신대요."],
      ["cedric", "…같은 주머니에서 나온 돈입니다. 저를 못 믿으시는 거지요."],
      ["mirna", "그런 건 적을 칸이 없어서요. 파도 메아리 동굴 지도, 사본으로 삼백 닢. 원본은 금고에 두고요."],
      ["cedric", "사본에 물때도 적혀 있습니까?"],
      ["mirna", "적혀 있죠. 그 줄은 따로 백 닢이에요."],
      ["cedric", "내일까지 마련해 보겠습니다. 그 돈을 못 구하면, 강에서 찾게 될 사람은 저니까요."],
      ["mirna", "그것도 적을 칸이 없네요. 살펴 가세요."],
    ],
    hush: "…날이 차군요. 이만 들어가시지요.",
    end: "거래소의 금고에 파도 메아리 동굴의 지도가 있다. 그리고 그 지도를 사려는 사람은 빈손으로 돌아가면 죽는다고 믿고 있다.",
  },
  cart: {
    at: "phandalin", who: ["oda", "sten"], not: ["town_free", "logs_open"], flag: "cart_heard", also: ["cart_hint", "mine_watch"], xp: 75,
    lead: "붉은 망토 둘이 등불도 없이 짐을 지고 걷는다. 한 사람은 투덜대고, 한 사람은 센다.",
    lines: [
      ["oda", "뭐가 이렇게 무거워. 돌이야?"],
      ["sten", "등잔 기름이랑 곡괭이 날. 밑에는 빵. 표에 적혀 있어."],
      ["oda", "또 읽었냐."],
      ["sten", "글자가 보이는데 어떻게 안 읽어."],
      ["oda", "통나무 앞에 두고 오면 끝이야. 누가 가져가는지는 안 본다. 그게 규칙이잖아."],
      ["sten", "아침이면 없어져 있고. 이 빵이면 서른 명이 사흘은 먹어. 산에 서른 명이 있다는 거잖아."],
      ["oda", "세지 마."],
      ["sten", "…곡괭이는 왜 필요할까. 거긴 폐광이라며."],
      ["oda", "세지 말랬지. 세는 놈부터 없어지더라."],
    ],
    hush: "쉿. 누가 있어. …짐 고쳐 메고, 딴 데 봐.",
    end: "붉은 망토가 밤마다 동쪽 통나무 앞에 짐을 놓고 간다. 산속의 폐광에서 서른 명쯤이 먹고 일하고 있다는 뜻이다.",
  },
};
