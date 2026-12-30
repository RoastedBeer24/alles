// 훔치기의 글과 표: 주인마다 감춰 둔 것, 주머니에 든 것, 들켰을 때의 말. 규칙은 src/sim/theft.ts에 있다.
//
// caught 장면은 누가 보았든 같은 것을 쓴다. 그래서 지문에는 이름을 적지 않는다. 본 사람의 첫마디만 저마다 다르다.

import type { ItemId } from "../sim/items";
import type { Line, Npc, Opt, Scene } from "./types";

/** 뒤질 수 있는 살림의 이름. */
export const NOUN: Record<string, string> = { chest: "궤짝", coffer: "금궤", desk: "책상", shelf: "선반", counter: "진열대", winerack: "술 시렁", cloakrack: "외투걸이", drafting: "제도대" };

/** 주인이 제 궤짝에 넣어 둔 것. 첫 번째로 놓인 궤짝에만 있다. */
export const HOARD: Partial<Record<Npc, { gold?: number; potions?: number; flasks?: number; items?: ItemId[] }>> = {
  hilde: { gold: 26 }, barsen: { gold: 18, potions: 1, items: ["softboots"] }, dagna: { gold: 14, items: ["warhammer"] }, idris: { gold: 44, flasks: 2 },
  edran: { gold: 6, items: ["yewbow"] },
};
/** 주머니에 든 금화. 적지 않은 사람은 몇 닢뿐이다. */
export const POCKET: Partial<Record<Npc, number>> = { mirna: 24, cedric: 20, idris: 22, nils: 17, harlan: 12, barsen: 9, bekk: 8, torv: 7, hilde: 8, yeva: 3, mila: 2, nan: 6, edran: 4 };

/** 본 사람의 첫마디. 주인이면 제 말로 한다. */
export const CRIES: Partial<Record<Npc, string>> = {
  hilde: "그 손 뭐야. 응? 배고프면 배고프다고 하지, 왜 남의 걸 뒤져.",
  barsen: "어, 어… 그거 파는 거 아닌데요. 제 건데요. 지금 뭐 하시는 거예요?",
  dagna: "손 떼. 망치 든 사람 앞에서 할 짓이 아닐 텐데.",
  mirna: "손대신 물건은 사신 걸로 적어도 될까요? 저희는 보통 그렇게 해요.",
  bekk: "아… 하지 말라니까. 나 이제 일해야 되잖아.",
  harlan: "거, 거기는 공문서가… 아니, 지금 무얼 하시는 거요?",
  cedric: "제 물건에 관심이 있으신 줄은 몰랐군요. 보고서가 한 줄 길어지겠습니다.",
  yeva: "…그건 가난한 분들 몫이에요. 손을 넣기 전에 한 번만 더 생각해 보시겠어요?",
  idris: "어머, 귀여워라. 붉은 망토 걸 훔치겠다고? 그 손, 붙어 있는 편이 낫지 않아?",
  torv: "야. 그거 내 거다. 내 거 만지는 놈은 한 대씩 맞는다.",
  nils: "형씨, 내 주머니는 내가 제일 잘 알아. 손버릇은 내가 더 나쁘거든.",
  mila: "애들 먹을 거예요! 그것만은 안 돼요!",
  edran: "늙은이한테서 뭘 찾나. 찾는 게 있으면 물어보면 될 것을.",
  nan: "아이고, 손이 참 곱네. 그 고운 손으로 할미 걸 뒤져?",
  roywyn: "어? 어어? 그거 내 건데! 순서 섞이면 안 되는데!",
};

const n = (text: string): Line => ({ by: "n", text });
const again: Opt[] = [
  { text: "…죄송해요. 돌려놓을게요.", to: "back" },
  { text: "값을 치를게요. 얼마면 될까요?", if: { fee: true }, to: "paid" },
];
const rough: Opt[] = [
  { text: "(쥔 것을 놓지 않고 달아난다)", do: [{ theft: "run" }] },
  { text: "(무기를 뽑는다)", do: [{ theft: "fight" }] },
];
const all: Opt[] = [
  ...again,
  { text: "떨어지려고 하길래 제자리에 두던 거예요.", check: { skill: "기만", dc: 14, ok: "fooled", no: "doubted" } },
  { text: "사정이 있어요. 오늘 한 번만 눈감아 주세요.", check: { skill: "설득", dc: 12, ok: "spared", no: "refused" } },
  { text: "못 본 걸로 하세요. 그쪽도 그게 편할 거예요.", check: { skill: "위협", dc: 14, ok: "cowed", no: "row" } },
  ...rough,
];

export const caught: Scene = {
  title: "들킨 손",
  start: [{ if: { theirs: true }, to: "mine" }, { to: "seen" }],
  beats: {
    mine: { lines: [n("주인이다. 눈길이 당신의 얼굴에서 손으로, 손에서 다시 얼굴로 옮겨 온다.")], opts: all },
    seen: { lines: [n("누군가 숨을 들이켜는 소리. 돌아보니 눈이 마주친다. 주인은 아니지만, 누구 것인지는 아는 눈이다.")], opts: all },
    back: { lines: [n("손을 뗀다. 상대는 당신이 물러설 때까지 눈을 떼지 않는다."), n("없어진 것은 없다. 그래도 오늘 본 것을 잊지는 않을 것이다.")], do: [{ theft: "back" }] },
    paid: { lines: [n("금화를 센다. 상대도 따라 센다. 한 번 더 센다."), n("셈은 맞는다. 다음에는 먼저 물어보라는 말이 따라온다.")], do: [{ theft: "pay" }] },
    fooled: { lines: [n("당신과 물건을 번갈아 본다. 이내 어깨가 내려간다. 괜한 의심을 했다며 멋쩍어하기까지 한다.")], do: [{ theft: "clean" }] },
    doubted: { lines: [n("고개가 천천히 옆으로 돌아간다. 손은 왜 떨리느냐고, 상대가 묻는다.")], opts: [...again, ...rough] },
    spared: { lines: [n("한참 말이 없다. 그러다 창밖을 본다. 아주 오래, 일부러."), n("당신이 물건을 내려놓는 소리를 듣고서야 다시 돌아본다.")], do: [{ theft: "clean" }] },
    refused: { lines: [n("사정이야 누구에게나 있다는 얼굴이다. 비켜설 생각은 없어 보인다.")], opts: [...again, ...rough] },
    cowed: { lines: [n("입을 열었다가 닫는다. 한 걸음, 두 걸음 물러난다."), n("당신은 가져가려던 것을 가져간다. 아무도 막지 않는다. 등 뒤가 오래 조용하다.")], do: [{ theft: "cow" }] },
    row: { lines: [n("겁을 먹은 것은 맞다. 다만 그 겁이 목으로 올라와 고함이 된다. 도둑이라는 말이 벽을 넘어간다.")], do: [{ theft: "row" }] },
  },
};
