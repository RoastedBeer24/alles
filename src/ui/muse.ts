// 동료의 한마디를 AI가 그때의 형편에 맞게 바꿔 말한다 (docs/design.md 4장 "반응 대화와 AI").
//
// - 되풀이되는 한마디(src/story/chatter.ts의 ASIDES)에만 쓴다. 대화, 판정, 싸움, 이야기의 갈래에는 닿지 않는다.
// - 꺼져 있거나, 답이 늦거나, 이상한 답이 오면 적힌 말이 나온다. 그래서 여기서는 무슨 일이 있어도 던지지 않는다.
// - 열쇠는 이 브라우저의 저장소에만 있다. 진행의 저장, 손님에게 보내는 글, 기록 어디에도 넣지 않는다.
// - 사람이 지은 캐릭터 이름은 보내지 않는다. "주인공"이라고만 한다.

import type Anthropic from "@anthropic-ai/sdk";
import type { Cue } from "../sim/chat";
import { CHAT } from "../sim/rules";
import { PEOPLE } from "../story/cast";
import { ASIDES } from "../story/chatter";
import { VOICES } from "../story/voices";

const STORE = "alles.muse.1";
/** 고를 수 있는 모델과 백만 토큰마다의 값 (달러: 보낸 것, 받은 것). */
export const MODELS = [
  { id: "claude-opus-5-6", name: "Opus 5.6", say: "말맛이 가장 좋다", cost: [4, 20] },
  { id: "claude-sonnet-5-6", name: "Sonnet 5.6", say: "값이 절반", cost: [2, 10] },
  { id: "claude-haiku-5-5", name: "Haiku 5.5", say: "가장 싸다", cost: [0.1, 0.5] },
] as const;
type ModelId = (typeof MODELS)[number]["id"];
/** 한 번 켤 때 이만큼까지만 묻는다. 답은 이 안에 와야 한다 (밀리초). 막히면 이만큼 쉰다. */
const MOST = 80, HASTE = Math.round(CHAT.wait * (1000 / 30)) - 200, REST = 120_000;

/** 한마디의 값 (달러). 보내는 글 900토큰, 받는 글과 생각 200토큰쯤으로 어림한다. */
export const guess = (id: ModelId): number => {
  const [a, b] = MODELS.find((m) => m.id === id)!.cost;
  return (900 * a + 200 * b) / 1e6;
};

export interface Scene {
  place: string;
  /** 크게 다친 사람들. 주인공은 "주인공". */
  hurt: string[];
}

const WHY = { rough: "간신히 이긴 싸움이 막 끝났다", rest: "앉아서 짧게 숨을 돌리고 막 일어섰다", road: "별일 없이 길을 걷고 있다", guise: "이 사람을 이끄는 이가 방금 남의 편 옷으로 갈아입었다", dead: "일행의 성직자가 죽은 이에게 말을 물었고, 시신이 대답했다", night: "자지 않고 밤길에 막 나섰다" };

export function brief(who: Cue["who"]): string {
  const p = PEOPLE[who];
  return [
    "너는 포가튼 렐름을 무대로 한 게임의 대사를 쓴다. 함께 걷는 동료 한 사람이 머리 위 말풍선으로 툭 던지는 한마디다.",
    `말하는 사람: ${p.name} (${p.title}). ${VOICES[who]}`,
    `이 사람이 실제로 한 말:\n${Object.values(ASIDES[who]).flat().map((t) => `- ${t}`).join("\n")}`,
    "바탕이 되는 말을 받으면, 그 뜻과 말투를 지키면서 지금의 형편에 맞게 새로 말한다.",
    "규칙:\n- 한국어로, 한두 문장, 45자 안쪽.\n- 대사만 쓴다. 이름표, 따옴표, 지문, 설명을 붙이지 않는다.\n- 받은 것에 없는 사건, 장소, 인물, 비밀을 지어내지 않는다. 앞으로의 일을 약속하거나 길을 알려 주지 않는다.\n- 주인공을 이름이나 '주인공'으로 부르지 않는다.",
  ].join("\n\n");
}
export function asking(c: Cue, s: Scene, before: string[]): string {
  return [
    `곳: ${s.place}`, `형편: ${WHY[c.why]}.`,
    `곁에 있는 동료: ${c.band.map((q) => PEOPLE[q].name).join(", ") || "없다"}`,
    ...(s.hurt.length ? [`크게 다친 사람: ${s.hurt.join(", ")}`] : []),
    ...(before.length ? [`조금 전에 나온 말 (되풀이하지 않는다):\n${before.map((t) => `- ${t}`).join("\n")}`] : []),
    `바탕이 되는 말: ${c.text}`,
  ].join("\n");
}

/** 말풍선에 넣어도 되는 말이면 다듬어 돌려준다. 아니면 null. */
export function tidyLine(raw: string, name: string): string | null {
  let t = raw.trim().split("\n")[0].trim();
  if (t.startsWith(`${name}:`)) t = t.slice(name.length + 1).trim();
  t = t.replace(/^["'“‘「]+|["'”’」]+$/g, "").trim();
  return t.length < 2 || t.length > CHAT.long || !/[가-힣]/.test(t) || /[A-Za-z]{2}|[*_#<>{}[\]()`]|https?:|주인공/.test(t) ? null : t;
}

export class Muse {
  on = false;
  model: ModelId = MODELS[0].id;
  private key = "";
  /** 이번에 쓴 것. */
  asked = 0;
  spent = 0;
  /** 설정 창에 보일 까닭. 비어 있으면 탈이 없다. */
  trouble = "";
  private still = 0;
  private client: Anthropic | null = null;
  private before: string[] = [];
  private known: { from: object; no: number } | null = null;

  constructor() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE) ?? "{}") as Record<string, unknown>;
      if (typeof raw.key === "string") this.key = raw.key;
      this.on = raw.on === true && !!this.key;
      this.model = MODELS.find((m) => m.id === raw.model)?.id ?? this.model;
    } catch { /* 저장이 막힌 곳이면 창을 닫을 때까지만 쓴다 */ }
  }
  private keep(): void {
    this.client = null;
    this.trouble = "";
    this.still = 0;
    try {
      this.key ? localStorage.setItem(STORE, JSON.stringify({ on: this.on, key: this.key, model: this.model })) : localStorage.removeItem(STORE);
    } catch { /* 위와 같다 */ }
  }
  /** 열쇠는 돌려주지 않는다. 있는지와 끝의 네 글자만 알린다. */
  get mark(): string {
    return this.key && `…${this.key.slice(-4)}`;
  }
  setKey(k: string): void {
    this.key = k.trim();
    this.on = !!this.key;
    this.keep();
  }
  setModel(id: string): void {
    this.model = MODELS.find((m) => m.id === id)?.id ?? this.model;
    this.keep();
  }
  setOn(on: boolean): void {
    this.on = on && !!this.key;
    this.keep();
  }

  /** 틱마다 부른다. 새 한마디가 정해졌으면 한 번 묻고, 제때 오면 바꿔 넣는다. */
  watch(chat: { readonly cue: Cue | null; put(no: number, text: string): boolean }, scene: () => Scene): void {
    const c = this.on && chat.cue;
    if (!c || (this.known?.from === chat && this.known.no === c.no)) return;
    this.known = { from: chat, no: c.no };
    if (this.asked >= MOST || Date.now() < this.still) return;
    void this.say(c, scene()).then((t) => {
      if (t && chat.put(c.no, t)) this.before = [...this.before, t].slice(-6);
    });
  }

  /** 한마디를 묻는다. 쓸 수 없으면 null. */
  async say(c: Cue, s: Scene, haste = HASTE): Promise<string | null> {
    if (!this.key) return null;
    // 새로 배포된 뒤의 옛 창이거나 인터넷이 끊겼으면 이 조각부터 받지 못한다
    const Api = await import("@anthropic-ai/sdk").then((m) => m.default, () => null);
    if (!Api) return (this.trouble = "AI 기능을 내려받지 못했다. 인터넷을 확인하고 페이지를 새로 고친다."), (this.still = Date.now() + REST), null;
    try {
      // 이 브라우저의 주인이 제 열쇠를 제 브라우저에서 쓴다. 다른 사람에게 가지 않는다
      this.client ??= new Api({ apiKey: this.key, dangerouslyAllowBrowser: true });
      this.asked++;
      // 거절되면 적힌 말이 나오므로 다른 모델로 다시 묻지 않는다. 다시 물을 시간도 없다
      const r = await this.client.messages.create(
        { model: this.model, max_tokens: 2000, output_config: { effort: "low" }, system: brief(c.who), messages: [{ role: "user", content: asking(c, s, this.before) }] },
        { timeout: haste, maxRetries: 0 },
      );
      const [a, b] = MODELS.find((m) => m.id === this.model)!.cost;
      this.spent += (r.usage.input_tokens * a + r.usage.output_tokens * b) / 1e6;
      this.trouble = "";
      return r.stop_reason === "end_turn" ? tidyLine(r.content.map((q) => (q.type === "text" ? q.text : "")).join(""), PEOPLE[c.who].name) : null;
    } catch (e) {
      if (e instanceof Api.AuthenticationError || e instanceof Api.PermissionDeniedError) (this.trouble = "키가 맞지 않거나 쓸 수 없는 키다. 키를 다시 넣는다."), (this.still = Infinity);
      else if (e instanceof Api.RateLimitError) (this.trouble = "한도에 닿아 잠시 쉰다."), (this.still = Date.now() + REST);
      else if (e instanceof Api.APIConnectionTimeoutError) this.trouble = "답이 늦어 써 둔 말로 대신했다.";
      else if (e instanceof Api.APIConnectionError) (this.trouble = "인터넷에 닿지 못했다."), (this.still = Date.now() + REST);
      else if (e instanceof Api.APIError) (this.trouble = `요청이 거절되었다 (${e.status ?? "?"}). 남은 금액과 모델을 살펴본다.`), (this.still = Date.now() + REST);
      else this.trouble = "알 수 없는 까닭으로 묻지 못했다.";
      return null;
    }
  }

  /** 설정 창의 "한마디 들어 보기". */
  async sample(): Promise<string | null> {
    this.still = 0;
    return this.say({ no: 0, who: "vistra", why: "rough", text: ASIDES.vistra.rough[0], band: ["surina"] }, { place: "트라이보어 길 외곽", hurt: ["수리나"] }, 15_000);
  }
}
