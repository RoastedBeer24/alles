// 파도 메아리 동굴의 용병 열둘 (docs/act1/mine.md): 새 금화의 앞줄만 받은 사람들. 나머지 반은 납이고, 품삯 장부의 마지막 장에는 저희도 들어 있다.
// 사실을 알면 스스로 떠난다. 모른 채로도 갱도로 도는 길은 막지 않는다. 지키라고 받은 것은 단상과 증인이다.

import { n, voice } from "./say";
import type { Effect, Line, Npc, Opt, Scene } from "./types";

const g = voice("gaspa"), d = voice("dill"), b = voice("bruno"), rk = voice("renka"), be = voice("bella"), to = voice("tod");
const s = voice("surina"), v = voice("vistra"), c = voice("cora"), k = voice("callista"), ro = voice("rowan"), gu = voice("gureum"), rw = voice("roywyn"), w = voice("westra"), vo = voice("vola");

const MERCS: Npc[] = ["gaspa", "dill", "odil", "marcel", "finch", "bruno", "renka", "ross", "yuta", "kamil", "bella", "tod"];
/** 용병대가 통째로 짐을 싼다. */
const pack: Effect[] = [{ flag: "mercs_gone" }, ...MERCS.map((off) => ({ off })), { xp: 700 }];

export const gaspa: Scene = {
  start: [{ if: { flag: "rite_over" }, to: "after" }, { if: { flag: "gaspa_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: {
      lines: [
        g("거기까지. 이 길은 통나무로 막아 뒀을 텐데.", "calm"), n("불가에 앉은 남자는 일어나지 않는다. 일어나지 않아도 되는 사람의 앉음새다."),
        g("뒷길이 셋이나 더 있다고 말했는데 아무도 안 듣더군. 앉아라. 서 있는 놈이 제일 먼저 맞는다.", "smile"),
        s("진형이 좋습니다. 불을 등지지 않았습니다. 오래 해 본 사람들입니다.", "calm", { with: "surina" }),
      ],
      do: [{ flag: "gaspa_met" }, { xp: 25 }], to: "ask",
    },
    ask: {
      lines: [g("그래서. 증인이냐, 일꾼이냐, 손님이냐. 손님이면 우리 일이고.")],
      opts: [
        { text: "문을 보러 왔어요. 내 조상이 만든 문이에요.", tag: "드워프", if: { race: ["dwarf"], not: "mine_guise" }, to: "guise" },
        { text: "늦게 온 증인이에요. 자루에서 떨어졌어요.", if: { not: "mine_guise" }, check: { skill: "기만", dc: 13, adv: { back: ["entertainer", "noble"] }, ok: "guise", no: "caught", react: { callista: [["'자루에서 떨어졌다'니. 적어 둬야겠어.", "laugh"], ["너무 자세했어, 자기. 거짓말은 짧게.", "wink"]], cora: [["나보다 낫네.", "smile"], ["나는 뛸 준비됐어.", "blink"]] } } },
        { text: "품삯은 다 받았어요?", once: true, to: "pay" },
        { text: "당신들의 품삯 장부를 읽었어요. 마지막 장까지.", if: { flag: "payroll", not: "mercs_doubt" }, to: "ledger" },
        { text: "오크들도 새 금화를 받았어요. 윗줄만 금이고, 밑은 납이었어요.", if: { flag: "lead_known", not: "mercs_doubt" }, to: "lead" },
        { text: "함을 열어 봤어요. 당신들 몫도 밑은 납이에요.", if: { flag: "pay_lead" }, to: "proof" },
        { text: "남은 자들까지 치우는 일이에요. 오늘 떠나세요.", if: { flag: "mercs_doubt", not: "pay_lead" }, check: { skill: "설득", dc: 15, adv: { flag: ["payroll", "lead_known"] }, ok: "proof2", no: "need", react: { surina: [["부하를 살리는 명령이었습니다. 좋은 대장입니다.", "smile"], ["저라도 증거를 보자고 했을 겁니다.", "calm"]], vistra: [["열둘이나 살렸어! 아무도 안 죽고!", "laugh"], ["함을 열어 보면 되잖아. 저기 있는데.", "blink"]] } } },
        { text: "누구를 위해 일해요?", once: true, to: "who" },
        { text: "비켜 주지 않으면 뚫고 가겠어요.", do: [{ turn: true }] },
        { text: "지나가는 길이에요.", to: "pass" },
        { text: "교대 왔어. 단상 쪽이야.", tag: "용병의 겉옷", if: { guise: "sellsword", not: "mine_guise" }, once: true, to: "shift", up: true },
        { text: "용병이 아니라 병사였네요. 앉은 자리가 그래요.", tag: "파이터", if: { cls: ["fighter"] }, once: true, to: "soldier", up: true },
      ],
    },
    guise: { lines: [n("가스파가 위아래로 훑어보고, 한 번 더 훑어본다."), g("단상은 저 위다. 계단으로 가라. 물 빠질 때 가. 물 들어올 때 말고."), g("그리고 나리가 사과를 권하면, 먹어라. 거절하면 서운해하더라.", "smile")], do: [{ flag: "mine_guise" }, { xp: 75 }], to: "ask" },
    caught: { lines: [g("자루는 셋이었고, 셋 다 내가 맸다."), n("화를 내지는 않는다. 다만 불가의 세 사람이 숟가락을 내려놓는다."), g("다음 거짓말은 숫자부터 세고 해라.")], to: "ask" },
    pay: { lines: [g("반은 받았다. 반은 저 마차 함에 있고. 열쇠는 일 끝나면 준다더군."), n("눈길이 마차 쪽으로 갔다 온다. 하루에도 몇 번씩 그랬을 눈길이다.")], do: [{ flag: "chest_word" }], to: "ask" },
    who: { lines: [g("돈 주는 사람. 나리 위에 누가 있다는 건 안다. 이름은 안 물었다. 이 장사에서 이름은 덤이 아니라 빚이거든."), k("현명한데, 조금 슬프네.", "calm", { with: "callista" })], to: "ask" },
    pass: { lines: [g("갱도로 도는 건 안 막는다. 거긴 죽은 놈들이 지키니까. 단상하고 천막은 안 된다. 그게 내 품삯이다."), g("물이 못으로 빠지면 뛰어라. 그 말은 공짜다.")], do: [{ flag: "tide_known" }] },
    ledger: {
      lines: [
        n("외운 대로 들려준다. '일이 끝나면 남은 자들의 품삯은 치르지 않아도 됨. 치를 사람도, 받을 사람도 없을 것이므로.'"),
        n("불이 탁, 하고 튄다. 아무도 움직이지 않는다."), g("…판달린의 붉은 놈들 이야기겠지."), g("우리 계약서도 같은 놈 글씨였고.", "sad"),
      ],
      do: [{ flag: "mercs_doubt" }, { xp: 100 }], to: "ask",
    },
    lead: { lines: [g("납?"), n("가스파가 허리춤에서 금화 하나를 꺼내 깨물어 본다. 진짜다. 그런데도 못마땅한 얼굴이다."), g("앞줄은 늘 진짜지. 그래야 뒷줄을 안 세니까.", "sad")], do: [{ flag: "mercs_doubt" }, { xp: 100 }], to: "ask" },
    need: { lines: [g("말은 누구나 한다. 나는 말 한마디에 열두 목숨을 움직이지 않아."), g("함을 열어 보여라. 납이면, 그때는 말이 필요 없지.")], do: [{ flag: "chest_word" }], to: "ask" },
    proof: { lines: [n("납덩이 하나를 불가에 던진다. 금칠이 벗겨진 자리가 잿빛이다."), g("…저걸 하나하나 칠하느라 고생했겠군.")], to: "leave" },
    proof2: { lines: [n("가스파는 불을 오래 본다. 그러다 솥을 들어 통째로 불에 붓는다."), v("내 저녁, 아니, 저 사람들 저녁…", "sad", { with: "vistra" })], to: "leave" },
    leave: {
      lines: [
        g("일어나. 짐 싸라. 마차는 두고 말만 끌고 간다. 단상 애들도 불러.", "calm"),
        g("나리한테는 안부 전해 주고. 나쁜 애는 아니었어. 나쁜 데서 자란 애지."),
        n("노래 한 곡이 끝나기도 전에 열두 사람이 짐을 다 싼다. 맨 마지막에 떠나는 요리사가 솥을 멘 채 뒤를 돌아본다."),
      ],
      do: pack,
    },
    after: {
      lines: [g("끝났군. 품삯 받으러 갈 참이다."), g("그 얼굴은 뭐냐. 왜 문상 온 얼굴이야.", "blink", { flag: "payroll" })],
      opts: [
        { text: "함을 열어 봤어요. 밑은 납이에요.", if: { flag: "pay_lead" }, to: "proof" },
        { text: "장부의 마지막 장을 들려준다.", if: { flag: "payroll" }, to: "last" },
        { text: "함부터 열어 보세요." },
      ],
    },
    last: { lines: [n("다 듣고 나서, 가스파가 웃는다. 소리는 나지 않는다."), g("그래서 오늘 밤 불침번을 우리만 서라고 했군.")], to: "leave" },
    shift: { lines: [g("교대는 물 빠질 때 한다. 우리 놈이면 그건 알 텐데."), n("눈길이 목도리 매듭에서, 비늘을 덧댄 자리로 옮겨 간다. 제 손으로 기운 자리다."), g("…매듭은 우리 매듭이군. 가 봐라. 대신 돌아올 때는 얼굴을 똑바로 들고 와.")], do: [{ flag: "mine_guise" }, { xp: 75 }] },
    soldier: { lines: [g("열아홉 해. 깃발이 세 번 바뀌었다. 급료 밀리는 건 셋 다 똑같더군."), g("그래서 이제 깃발은 안 든다. 그 손으로 숟가락을 들지.", "smile")], do: [{ xp: 40 }], to: "ask" },
  },
};

export const dill: Scene = {
  start: [{ if: { flag: "dill_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [n("솥을 젓던 하플링이 국자로 당신을 가리킨다. 위협이 아니라 먹고 가라는 뜻이다."), d("배고프지? 배고픈 얼굴이야. 여기 오면 다들 배고픈 얼굴이 돼. 해가 안 뜨니까 배도 때를 모르거든.", "smile")], do: [{ flag: "dill_met" }], to: "ask" },
    ask: {
      lines: [d("이름은 딜. 요리사. 칼은 양파한테만 써.")],
      opts: [
        { text: "한 그릇 얻어먹는다.", once: true, to: "eat" },
        { text: "이 동굴에서 조심할 게 있어요?", once: true, to: "warn" },
        { text: "마차에 든 함의 열쇠는 누가 갖고 있어요?", if: { flag: "chest_word", not: "dill_key" }, to: "key" },
        { text: "솥을 잘 지키세요." },
      ],
    },
    eat: { lines: [n("양파, 마른 고기, 버섯. 무슨 버섯인지는 묻지 않기로 한다. 억울할 만큼 맛있다."), d("비결은 소금이야. 그리고 아무도 안 울 때 끓이는 거.", "smile"), ro("…한 그릇 더 줘.", "shy", { with: "rowan" })], do: [{ heal: true }, { food: 2, what: "stew" }], to: "ask" },
    warn: {
      lines: [
        d("물. 못으로 쏙 빠지면 이제 들어온다는 거야. 두 번 쿵쿵하고. 낮은 데 서 있던 마르셀이 못까지 갔다 왔어. 신발만 안 왔고."),
        d("그리고 물이 들면 그 양반들이 일어나. 서쪽은 광부, 동쪽은 오크. 우리한텐 관심 없는데, 길을 막고 서 있으면 얘기가 달라."),
        d("남쪽 굴은 등불이 파래지면 불 끄고 나와. 파란 불은 예쁜데, 예쁜 게 다가 아니더라고.", "sad"),
      ],
      do: [{ flag: "tide_known" }, { flag: "gas_known" }, { xp: 50 }], to: "ask",
    },
    key: { lines: [n("국자가 솥 안에서 멈춘다."), d("대장이 나보고 숨기래서. 아무도 안 보는 데. 그래서 솥 밑에 붙여 놨지. 아무도 설거지는 안 도와주거든."), d("…나도 궁금하긴 해. 반이 얼만지. 고향에 화덕을 하나 짓고 싶어서.", "shy"), n("딜이 솥을 들어 올린다. 그을린 열쇠 하나가 떨어진다. 그러고는 못 본 척 양파를 썬다.")], do: [{ flag: "dill_key" }, { xp: 50 }], to: "ask" },
  },
};

/** 이름은 있지만 긴 이야기는 없는 용병. 한 사람에 한 가지씩은 저마다의 것이 있다. */
const grunt = (id: Npc, first: Line[], opts: { ask: string; say: Line[]; do?: Effect[] }[], doubt: Line, bye: string): Scene => ({
  start: [{ to: "open" }],
  beats: {
    open: { lines: [...first, { ...doubt, if: { ...doubt.if, flag: "mercs_doubt" } }], do: [{ flag: `${id}_met` }], opts: [...opts.map((o, j): Opt => ({ text: o.ask, once: true, to: `q${j}` })), { text: bye }] },
    ...Object.fromEntries(opts.map((o, j) => [`q${j}`, { lines: o.say, do: o.do, to: "open" }])),
  },
});

const od = voice("odil"), ma = voice("marcel"), fi = voice("finch"), rs = voice("ross"), yu = voice("yuta"), ka = voice("kamil");
export const odil = grunt("odil", [n("활에 시위를 건 여자가 당신의 발부터 본다. 발이 먼저 거짓말을 한다고 믿는 눈치다."), od("여기서부터는 천천히 걸어. 빠르면 짐승으로 친다.")],
  [
    { ask: "뭘 기다리고 있어요?", say: [od("물이 빠지기를. 그다음엔 들어오기를. 하루에 스무 번 넘게 기다리지."), od("파도가 울릴 땐 바로 뒤에서 소리쳐도 못 들어. 나라면 그때 움직인다. 나라면 말이야.", "wink")], do: [{ flag: "tide_known" }] },
    { ask: "숲에서 온 사람 같네요.", say: [od("네버윈터 숲. 재가 내리기 전까지. 돌아가기엔 아직 하늘이 회색이라더군.", "sad"), od("종이 울렸다던데. 사실이야?", "surprise", { flag: "bell_tolled" })] },
  ], od("대장이 화살을 세라더군. 떠날 때 하는 짓이야.", "calm"), "천천히 걸을게요.");
export const marcel = grunt("marcel", [n("하프오크 거한이 한쪽 발만 맨발인 채 서 있다."), ma("신발. 못. 봤으면 줘.")],
  [
    { ask: "신발은 어쩌다 잃었어요?", say: [ma("파도. 신발만 갔다. 신발이 나보다 가벼워서."), n("이 일을 꽤 오래 생각해 본 듯하다."), ma("그 뒤로 상자 떠오르는 거 봤다. 상자는 안 가라앉아. 상자 위에 서면 되나.", "blink")] },
    { ask: "저쪽에 누운 오크들과 이야기해 봤어요?", say: [ma("말 걸었다. '형제, 끝났어.' 안 듣더라. 이백 년 동안 귀가 막혔다.", "sad"), vo("…내가 해도 안 들을까.", "sad", { with: "vola" })] },
  ], ma("납은 먹으면 안 된다. 어머니가 그랬다."), "신발을 보면 말해 줄게요.");
export const finch = grunt("finch", [n("하플링 하나가 마차 그늘에서 혼자 주사위를 굴리고 있다. 혼자 하는데도 지고 있는 모양이다."), fi("어, 나 놀고 있는 거 아냐. 이쪽 어귀를 지키는 거야. 지금 막.", "blink")],
  [
    { ask: "빚이 있어요?", say: [fi("다들 있지. 난 좀 많고. 이거 끝나면 끝이야. 진짜로. 이번엔 진짜."), c("그 말 하는 사람, 부두에서 많이 봤어. 다 거기 있어. 아직도.", "sad", { with: "cora" })] },
    { ask: "나리는 어떤 사람이에요?", say: [fi("안 때려. 소리도 안 질러. 근데 밤에 가끔 저 문 앞에 가서 한 손을 들고 서 있어. 안 대고. 그냥 들고만."), fi("한 번은 새벽까지 그러고 있더라고.", "sad")], do: [{ flag: "emil_night" }] },
  ], fi("납이면 난 죽어. 빚쟁이가 납은 안 받거든.", "sad"), "계속 지키세요.");
export const ross = grunt("ross", [n("단 가장자리의 용병이 하품을 하다 당신을 보고 삼킨다."), rs("구경은 저 선까지. 선은 내가 그었어. 심심해서.")],
  [{ ask: "저 문은 정말 열려요?", say: [rs("열리는 걸 세 번 봤어. 연습할 때. 끈 당기면 확 하고."), rs("…이거 말해도 되나?", "blink")], do: [{ flag: "rite_trick" }, { xp: 50 }] }],
  rs("대장이 애들을 부르는 눈치던데. 나 짐 별로 없어. 금방 싸."), "선은 지킬게요.");
export const yuta = grunt("yuta", [n("뿔이 난 여자가 탁자에 기대어 푸른 돌 하나를 굴리고 있다. 돌은 굴러도 소리가 나지 않는다."), yu("가까이 오지 마. 네가 싫은 게 아니라, 이 산이 싫은 거야. 화풀이할까 봐.")],
  [{ ask: "산이 왜 싫어요?", say: [yu("저 문 뒤에 있는 거. 불인데 숨을 쉬어. 나하고 계약한 분이 그 얘기만 나오면 입을 다물어. 원래 말 많은 분인데."), voice("tallis")("제 쪽 분도요. 그 얘기만 나오면 차가워지세요.", "surprise", { with: "tallis" }), yu("…너도? 앉아. 이런 얘기 할 사람이 없었어.", "surprise", { with: "tallis" })], do: [{ xp: 50 }] }],
  yu("납은 저주가 안 붙어. 순수하게 치사한 금속이지.", "smile"), "멀찍이 돌아갈게요.");
export const kamil = grunt("kamil", [n("계단 밑의 궁수가 못 건너편을 보고 있다. 눈 밑이 검다."), ka("조용히. 지금 누워 있어. 깨우지 마.")],
  [
    { ask: "누가 누워 있어요?", say: [ka("오크 다섯. 광부 다섯. 물 들어오면 일어나서 똑같이 싸워. 매번 똑같은 데서 똑같이 넘어져. 나 이제 순서도 외웠어."), ka("키 큰 광부가 늘 마지막에 뭐라고 해. '교대는?' 그러고 쓰러져. 매번.", "sad")], do: [{ flag: "dead_word" }, { xp: 50 }] },
    { ask: "투구를 쓴 광부들은 서로를 어떻게 알아봐요?", say: [ka("투구. 이마에 등이 달린 거. 하나를 주워 써 봤거든. 심심해서. 그랬더니 광부가 나한테 고개를 끄덕이더라."), ka("바로 벗었어. 오크가 봤거든.", "blink")], do: [{ flag: "helm_word" }, { xp: 50 }] },
  ], ka("떠나면 저 사람들 누가 봐 주지. …아니, 떠나야지.", "sad"), "깨우지 않을게요.");

export const bruno: Scene = {
  start: [{ if: { flag: "rite_over" }, to: "after" }, { if: { flag: "bruno_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [n("수염을 땋은 드워프가 천막 앞에 서 있다. 자세는 문지기인데, 손에는 담요를 들고 있다."), b("증인들이다. 말은 걸어도 된다. 데려가는 건 안 된다. 겁주는 것도 안 된다. 이미 충분히 겁먹었어.")], do: [{ flag: "bruno_met" }], to: "ask" },
    ask: {
      lines: [b("늙은 양반은 추위를 탄다. 불을 못 피우게 해서 담요만 셋째다.")],
      opts: [
        { text: "이 일이 마음에 안 드는 모양이네요.", once: true, to: "why" },
        { text: "드워프의 문 앞에서 사람을 속이는 일이에요.", if: { race: ["dwarf"] }, once: true, to: "kin" },
        { text: "벽 너머로 두드리는 소리를 들은 적 있어요?", once: true, to: "knock" },
        { text: "이야기만 하고 갈게요." },
      ],
    },
    why: { lines: [b("좋아서 하는 일이 어디 있나. 다만 자루 씌워 온 사람한테 '안녕히 주무시라'고 하는 건 처음이다.", "sad"), b("저 작은 여자는 파도가 칠 때마다 나한테 영수증을 써 준다. '무사히 감시하였음.' 스무 장이 넘어.")], to: "ask" },
    kin: { lines: [b("…안다."), n("브루노가 담요를 반으로 접고, 다시 반으로 접는다."), b("할머니가 이 산 노래를 불러 주셨다. 끝 절이 없는 노래였어. 왜 끝이 없냐고 물으면, 아직 안 끝나서 그렇다고.", "sad")], do: [{ flag: "knock_known" }, { xp: 50 }], to: "ask" },
    knock: { lines: [b("들었다. 다들 쥐라더군. 쥐가 셋, 하나, 셋으로 두드리나."), b("우리 쪽 광부 박자다. '나 여기 있다.' 답은 하나, 셋, 하나. '간다.'"), b("답은 안 했다. 품삯을 받았으니까. …그날부터 잠을 못 잔다.", "sad"), v("오빠. 그건 답을 했어야지.", "sad", { with: "vistra" })], do: [{ flag: "knock_known" }, { xp: 100 }], to: "ask" },
    after: { lines: [b("마을까지 데려다줄 거다. 이번에는 눈 안 가리고."), b("그리고 돌아와서 답을 할 거다. 하나, 셋, 하나. 늦었지만.", "calm", { not: "brina_out" })] },
  },
};

export const renka: Scene = {
  start: [{ if: { flag: "crowned" }, to: "won" }, { if: { flag: "rite_over" }, to: "after" }, { if: { flag: "mercs_doubt", not: "renka_doubt" }, to: "doubt" }, { if: { flag: "renka_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: { lines: [n("부관인 듯한 여자가 막아서지 않고 옆에 선다. 달아날 쪽을 막은 것이다."), rk("나리가 부르셨으면 오른쪽, 안 부르셨으면 뒤쪽이다."), w("그 서는 자리는 기사단식이군. 어디서 배웠나.", "surprise", { with: "westra" }), rk("…기사단에서. 오래전 얘기다.", "sad", { with: "westra" })], do: [{ flag: "renka_met" }], to: "ask" },
    ask: {
      lines: [rk("짧게 해.")],
      opts: [
        { text: "거울 뒤에는 뭐가 있어요?", once: true, to: "mirror" },
        { text: "맹세를 했던 사람이 왜 여기 있어요?", once: true, to: "oath" },
        { text: "비켜설게요." },
      ],
    },
    mirror: { lines: [rk("벽."), n("너무 빠른 대답이다. 본인도 아는 눈치다.")], do: [{ flag: "mirror_word" }], to: "ask" },
    oath: { lines: [rk("돈은 약속을 지키라고 하지 않아. 오라면 오고 가라면 가면 돼. 그게 편했다."), rk("요즘은 안 편해. 저 배우가 자꾸 나보고 언니라고 하거든.", "sad")], do: [{ flag: "renka_oath" }, { xp: 50 }], to: "ask" },
    doubt: { lines: [rk("대장 얼굴이 이상하던데. 네가 뭐라고 했지."), n("대답하기도 전에, 렌카가 먼저 배우 쪽을 본다. 왕관을 고쳐 쓰고 있는 사람을."), rk("…저 애도 '남은 자들'이냐.", "sad")], do: [{ flag: "renka_doubt" }, { xp: 50 }], opts: [{ text: "저 사람도, 증인들도, 당신도.", to: "sworn" }, { text: "직접 물어보세요." }] },
    sworn: { lines: [n("렌카가 검 자루를 쥐었다가, 검을 거꾸로 돌려 땅을 짚는다."), rk("대장이 가자고 하면 저 애부터 데리고 나간다. 그건 내가 정한 거야. 오랜만에.", "calm")], do: [{ flag: "renka_sworn" }, { xp: 75 }] },
    after: { lines: [rk("끝났으면 치우자. 거울이 제일 무거워.", "calm"), gu("돕겠습니다. 무거운 것도 나눠 들면 들 만합니다.", "smile", { with: "gureum" })] },
    won: { lines: [rk("왕이 생겼다더군. 무릎은 안 꿇었다. 거울을 붙들고 있었거든.", "sad")] },
  },
};

export const bella: Scene = {
  start: [{ if: { flag: "fan_stopped" }, to: "after" }, { if: { flag: "bella_met" }, to: "ask" }, { to: "open" }],
  beats: {
    open: {
      lines: [be("뭐라고?! 크게 말해!", "shout"), n("물레방아 소리가 방을 채우고 있다. 붉은 갈기 같은 머리의 드워프가 귀에서 밀랍을 뺀다."), be("아. 사람이네. 쥐인 줄. 여기 쥐가 좀 커.", "blink"), be("난 벨라. 저기 책 읽는 애는 토드. 우리는 '다른 길'을 찾고 있지. 문이 안 열릴 때를 대비해서.")],
      do: [{ flag: "bella_met" }], to: "ask",
    },
    ask: {
      lines: [be("저 서쪽 굴이 대장간까지 똑바로 나 있어. 문제는, 저 안에서 칼날 여덟 개가 돌고 있다는 거고.")],
      opts: [
        { text: "바퀴를 멈추는 법은 알아냈어요?", once: true, to: "stop" },
        { text: "당신들 몫의 함을 열어 봤어요? 밑은 납이에요.", if: { flag: "pay_lead", not: "wheel_ours" }, to: "ours" },
        { text: "이 일이 끝나면 용병도 치워진다고 들었어요.", if: { flag: "payroll", not: "wheel_ours" }, to: "ours" },
        { text: "귀를 막으세요." },
      ],
    },
    stop: { lines: [be("톱니 사이에 쇠를 하나 물리면 돼. 그건 알아. 근데 물리다가 손가락 두 개를 물릴 뻔했거든."), to("그리고 톱니를 거꾸로 걸면 바람이 남쪽 갱으로 간다고 제가 세 번 말했는데요.", "calm", { here: "tod" }), be("뭐라고?!", "shout", { here: "tod" })], do: [{ flag: "gear_known" }, { xp: 75 }], to: "ask" },
    ours: { lines: [n("벨라는 밀랍을 마저 뺀다. 두 번째 것까지."), be("다시 말해 봐. 이번엔 내가 똑바로 들을게.", "calm"), n("다시 말해 준다. 벨라가 토드를 보고, 토드는 책을 덮는다."), be("좋아. 그럼 이 굴은 우리 거야. 너희가 바퀴 세우면, 우린 못 본 거고. 대장한텐 내가 말할게.", "fight")], do: [{ flag: "wheel_ours" }, { flag: "mercs_doubt" }, { flag: "pact_wheel" }, { xp: 100 }], to: "ask" },
    after: { lines: [n("바퀴가 멈춘 방은 이상할 만큼 조용하다. 벨라가 제 목소리에 놀란다."), be("와. 토드, 너 숨소리 엄청 크다.", "surprise")] },
  },
};

export const tod: Scene = {
  start: [{ to: "open" }],
  beats: {
    open: {
      lines: [n("안경을 쓴 노움이 책장에 물이 튀지 않게 몸으로 가리고 있다."), to("환풍용 수차. 이백 년째 무정지. 관리 기록 없음. 정말이지 경이롭고, 정말이지 시끄럽습니다.")],
      opts: [
        { text: "바람을 갱으로 돌린다는 건 무슨 말이에요?", once: true, to: "wind" },
        { text: "마법사들의 방에는 가 봤어요?", once: true, to: "books" },
        { text: "계속 읽으세요." },
      ],
    },
    wind: { lines: [to("왼쪽 톱니의 멈춤쇠를 뽑고 거꾸로 걸면, 바람이 대장간 대신 동남쪽 갱으로 갑니다. 거기 고인 가스가 전부 어귀로 빠지고요."), to("벨라한테 세 번 말했습니다. 세 번 다 '뭐라고'였습니다.", "sad"), rw("가스가 빠지면 폭발도 없고 재미도… 아니, 안전하네! 안전이 최고지!", "laugh", { with: "roywyn" })], do: [{ flag: "gear_known" }, { flag: "gas_known" }, { xp: 75 }], to: "open" },
    books: { lines: [to("한 번요. 홀 건너 서쪽 끝입니다. 초안을 찾았는데, 피 이야기는 한 줄도 없더군요."), to("보고했더니 '못 본 걸로 하세요'라고 하셨습니다. 그래서 못 봤습니다. 독서대 위에 있는 걸요.", "blink")], do: [{ flag: "book_word" }, { xp: 50 }], to: "open" },
  },
};
