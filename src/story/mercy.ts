// 죽이지 않고 이기기의 글: 무릎 꿇은 적과의 이야기(captive), 싸우다 말고 무기를 내렸을 때의 이야기(parley).
// 상대가 누구든 같은 장면을 쓰므로 모두 지문으로 전한다. 규칙은 src/sim/mercy.ts에 있다.

import type { Beat, Cond, Line, Opt, Scene } from "./types";

const n = (text: string, cond?: Cond): Line => ({ by: "n", text, ...(cond ? { if: cond } : {}) });

/** 붙잡은 적을 어떻게 할지. */
const fate: Opt[] = [
  { text: "가. 다시는 이런 데서 만나지 말자.", to: "free" },
  { text: "(손목을 묶어 둔다)", if: { bound: false }, to: "tied" },
  { text: "(벤다)", to: "slain" },
  { text: "(그대로 두고 돌아선다)" },
];
const ask: Opt = { text: "묻는 말에 대답해.", if: { quizzed: false }, to: "ask" };

export const captive: Scene = {
  title: "무릎 꿇은 자",
  start: [{ if: { bound: true }, to: "bound" }, { if: { brute: true }, to: "brute" }, { to: "folk" }],
  beats: {
    brute: { lines: [n("무기가 먼저 떨어지고, 무릎이 그다음이다. 두 손을 귀 옆까지 든다. 손톱 밑이 새까맣다."), n("눈을 꼭 감고 있다. 한쪽만 조금 떠서 당신을 보고, 얼른 도로 감는다.")], opts: [ask, ...fate] },
    folk: { lines: [n("무기가 바닥에 닿는 소리가 난다. 상대는 무릎을 꿇고 손바닥을 보인다. 숨이 거칠다."), n("살려 달라는 말은 하지 않는다. 당신이 먼저 말하기를 기다린다.")], opts: [ask, ...fate] },
    bound: { lines: [n("매듭은 그대로다. 밧줄 가까이에 이로 물어뜯은 자국이 있다. 당신이 다가가자 딴청을 부린다.")], opts: [ask, ...fate] },
    ask: {
      lines: [n("고개가 빠르게 끄덕여진다. 아직 아무것도 묻지 않았다.")],
      opts: [
        { text: "거짓말하면 여기 두고 가. 늑대가 밤에 온다던데.", check: { skill: "위협", dc: 12, ok: "truth", no: "smooth" } },
        { text: "말해 주면 보내 줄게. 다친 데도 봐 주고.", check: { skill: "설득", dc: 13, ok: "truth", no: "smooth" } },
        { text: "네 친구는 벌써 다 말했어. 맞는지만 보려고.", check: { skill: "기만", dc: 13, ok: "truth", no: "smooth" } },
        { text: "됐어. 안 물을게.", to: "after" },
      ],
    },
    truth: {
      lines: [
        n("손가락이 바닥에 그림을 그린다. 여기, 그리고 여기. 돌멩이를 하나씩 놓는다. 제 편이 서 있는 자리다.", { news: "foe" }),
        n("한참 망설이다가 목소리를 낮춘다. 대장도 모르게 묻어 둔 것이 있다고 한다. 어느 돌 밑인지까지 말한다.", { news: "stash" }),
        n("아는 것을 전부 말한다. 저녁에 무엇을 먹는지, 누가 코를 고는지. 쓸 만한 것은 없다. 거짓말도 아니다.", { news: "none" }),
        n("들은 자리를 지도에 적어 두었다.", { news: "some" }),
      ],
      do: [{ mercy: "tell" }], opts: [...fate],
    },
    smooth: {
      lines: [n("대답이 막힘없이 나온다. 묻지 않은 것까지 말한다. 값진 것이 어디 있는지, 거기가 얼마나 조용한지.")],
      opts: [
        { text: "잘했어. 그리로 가 보지.", to: "lied" },
        { text: "…처음부터 다시 말해 봐. 천천히.", check: { skill: "통찰", dc: 12, ok: "slip", no: "lied" } },
      ],
    },
    slip: { lines: [n("두 번째 이야기는 첫 번째와 다르다. 저도 그것을 알아차린다. 귀 끝까지 빨개진다.")], to: "truth" },
    lied: { lines: [n("지도에 적는 동안 상대가 당신의 손끝을 열심히 본다. 다 적고 나자 어깨에서 힘이 빠진다.")], do: [{ mercy: "lie" }], opts: [...fate] },
    after: { lines: [n("상대는 무엇을 기다려야 하는지 몰라 당신의 손을 본다.")], opts: [...fate] },
    free: {
      lines: [
        n("일어서다가 한 번 넘어진다. 몇 걸음 가서 뒤를 돌아본다. 정말로 가도 되는지 보는 것이다."),
        n("그러고는 뛴다. 무기는 두고 갔다."),
      ],
      do: [{ mercy: "free" }],
    },
    tied: { lines: [n("매듭을 두 번 짓는다. 아프지는 않게, 풀리지도 않게. 제 편이 지나가다 보면 풀어 줄 것이다. 그게 언제일지는 모른다.")], do: [{ mercy: "tie" }] },
    slain: { lines: [n("상대는 당신의 손이 움직이는 것을 본다. 무기를 버린 두 손이 그대로 들려 있다.")], do: [{ mercy: "slay" }] },
  },
};

const back: Opt = { text: "(무기를 고쳐 쥔다)", do: [{ parley: "fight" }] };
const pay: Opt = { text: "지나가는 값이라고 치자. 얼마면 돼?", if: { toll: true }, to: "paid" };
const cry = (text: string, brute: string): Beat["lines"] => [n(text, { brute: false }), n(brute, { brute: true })];

export const parley: Scene = {
  title: "싸우다 말고",
  start: [{ to: "hush" }],
  beats: {
    hush: {
      lines: [
        ...cry("당신이 무기를 내린다. 맞은편의 무기는 내려가지 않는다. 다만 멈춘다.", "당신이 무기를 내린다. 맞은편이 서로를 돌아본다. 이럴 때 어떻게 하는지는 배운 적이 없는 모양이다."),
        n("오래 기다려 줄 것 같지는 않다."),
      ],
      opts: [
        { text: "길만 비켜 줘. 우리도 여기서 피 흘릴 까닭이 없어.", check: { skill: "설득", dc: 14, ok: "pass", no: "scoff" } },
        pay,
        { text: "남은 건 너희뿐이야. 세어 봐.", if: { losing: true }, check: { skill: "위협", dc: 12, ok: "rout", no: "scoff" } },
        { text: "여기서 다 같이 죽을 필요는 없잖아. 먼저 갈 사람은 가.", if: { losing: false }, check: { skill: "위협", dc: 17, ok: "rout", no: "scoff" } },
        { text: "(무기를 발밑에 내려놓고 두 손을 든다)", check: { skill: "기만", dc: 13, ok: "feign", no: "smelled" } },
        back,
      ],
    },
    pass: { lines: cry("누군가 침을 뱉고 턱으로 길을 가리킨다. 지금 가라는 뜻이다. 마음이 바뀌기 전에.", "저희끼리 한참 속닥거린다. 이긴 걸로 치기로 한 모양이다. 어서 가라고 손을 휘젓는다."), do: [{ parley: "pass" }] },
    paid: { lines: cry("금화를 받은 손이 무게를 가늠한다. 나쁘지 않은 모양이다. 길이 열린다.", "금화를 받자마자 저희끼리 다툰다. 당신은 벌써 잊었다. 지나갈 만큼은 잊었다."), do: [{ parley: "pay" }] },
    rout: { lines: cry("아무도 먼저 움직이지 않는다. 그러다 하나가 뒷걸음질하고, 나머지는 기다렸다는 듯이 따른다.", "하나가 센다. 손가락이 남는다. 다시 세어도 남는다. 그다음은 등만 보인다."), do: [{ parley: "rout" }] },
    feign: {
      lines: [...cry("무기 끝이 내려간다. 밧줄을 찾느라 저희끼리 두리번거린다. 당신에게서 눈이 떨어진다.", "이겼다고 소리를 지른다. 밧줄은 누가 들고 있는지를 두고 저희끼리 떠든다. 당신은 보지 않는다."), n("발밑의 무기까지는 반걸음이다.")],
      do: [{ parley: "feign" }],
    },
    scoff: { lines: cry("웃음이 짧게 번진다. 무기는 그대로다.", "못 알아들은 척한다. 알아들은 얼굴이다."), opts: [pay, back] },
    smelled: { lines: cry("내려놓는 손을 본 것이 아니라 당신의 발을 보고 있었다. 물러설 발이 아니라 뛰쳐나갈 발이다.", "코를 킁킁거린다. 진 사람 냄새가 아니라고 한다."), do: [{ parley: "fight" }] },
  },
};

/** 무릎을 꿇으며 하는 말, 놓여나며 하는 말, 밧줄을 풀어 준 제 편에게 하는 말, 깨어나 돌아온 이의 말, 손을 들고도 맞아 도로 일어서는 말(turn), 묶인 채 맞는 말(bear). */
export const PLEAS: Record<"yield" | "free" | "saved" | "limp" | "turn" | "bear", { brute: string[]; folk: string[] }> = {
  yield: {
    brute: ["졌다! 졌다고! 때리지 마라!", "안 싸운다! 이거 봐라, 버렸다!", "나 맛없다! 진짜다!"],
    folk: ["그만! 졌어. 졌다고.", "품삯에 목숨값은 없었어. 항복한다.", "버렸어! 봐, 버렸잖아!"],
  },
  free: { brute: ["진짜 간다? 간다!", "너, 이상한 놈이다. 고맙다!"], folk: ["…이 일, 오늘로 그만둔다.", "빚졌어. 갚을 일은 없었으면 좋겠지만."] },
  turn: {
    brute: ["손 들었는데! 손 들었는데!", "거짓말쟁이! 졌다고 했다!", "그럼 문다! 문다!"],
    folk: ["손 든 사람을 치겠다고? 그래, 나도 혼자는 안 가.", "이럴 줄 알았지. 주워, 주우라고…!", "버린 게 바보였네."],
  },
  bear: {
    brute: ["아야! 묶어 놓고 때리냐!", "풀어라! 풀고 때려라!", "아프다! 진짜 아프다!"],
    folk: ["묶인 놈 패니까 좋아?", "…끝낼 거면 빨리 끝내.", "이 밧줄만 아니었으면."],
  },
  saved: { brute: ["저놈들이 묶었다! 아직 이 근처다!", "늦었다! 왜 이제 오냐!"], folk: ["몇 명이 들어왔어. 아직 안에 있어.", "나 좀 풀어. 그놈들 멀리 못 갔어."] },
  limp: { brute: ["야, 일어나라! 누가 때렸냐!", "자는 거 아니다. 혹이 났다! 누가 왔다!"], folk: ["정신 차려! 누가 이랬어?", "맞고 쓰러졌다. 아직 숨은 쉰다. 흩어져!"] },
};
