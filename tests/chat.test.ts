import { afterEach, describe, expect, it, vi } from "vitest";
import { Field } from "../src/sim/field";
import type { GameMap } from "../src/sim/map";
import type { Hero } from "../src/sim/hero";
import { firstLooks } from "../src/sim/appearance";
import { CHAT } from "../src/sim/rules";
import { World } from "../src/sim/world";
import { PEOPLE } from "../src/story/cast";
import { ASIDES, CHATS } from "../src/story/chatter";
import type { Pal } from "../src/story/types";
import { VOICES } from "../src/story/voices";
import { asking, brief, Muse, tidyLine } from "../src/ui/muse";

const HERO: Hero = { name: "비밀이름", race: "human", cls: "fighter", sex: "f", back: "folk", role: "guard", abil: { str: 15, dex: 14, con: 14, int: 10, wis: 10, cha: 10 }, looks: firstLooks("human", "f") };
const PALS = Object.keys(ASIDES) as Pal[];

const zero = Field.constant(30, 30, 0);
/** 판달린이라고 이름 붙인 빈 들. 동료들과 걷는다. */
function walk(pals: Pal[]) {
  const map = {
    id: "phandalin", name: "판달린", w: 30, h: 30, base: zero, bounds: Field.from(30, 30, (x, z) => Math.min(x - 1, 29 - x, z - 1, 29 - z)), waterLevel: null, cliffs: [], props: [], spawn: { x: 12, z: 12 }, ambient: [], foes: [],
    folk: pals.map((who, i) => ({ who, x: 13 + i, z: 13, yaw: 0 })), paint: { path: zero, road: zero, forest: zero, rock: zero, scorch: [] }, view: { x0: 0, x1: 30, z0: 0, z1: 30 },
  } as GameMap;
  const w = new World(map), id = w.addPlayer(HERO), p = w.ents.get(id)!;
  for (const who of pals) w.talks.join(p, [...w.ents.values()].find((e) => e.who === who)!);
  w.snapshot();
  return { w, p, id };
}
const heard = (w: World) => w.snapshot().events.filter((e) => e.kind === "bark").map((e) => (e as { text: string }).text);
/** 제자리를 오가며 n틱을 걷고, 들은 말을 돌려준다. */
function stroll(w: World, id: number, n: number, sneak = false): string[] {
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    w.setInput(id, { mx: i % 60 < 30 ? 1 : -1, mz: 0, run: false });
    const p = w.ents.get(id)!;
    p.sneak = sneak;
    if (p.talk) w.talks.close(p);
    w.step();
    out.push(...heard(w));
  }
  return out;
}

describe("길에서의 말", () => {
  it("이름이 겹치지 않고, 말풍선에 들어갈 길이이며, 열두 사람이 모두 할 말이 있다", () => {
    expect(new Set(CHATS.map((c) => c.id)).size).toBe(CHATS.length);
    for (const c of CHATS) for (const [who, text] of c.lines) expect(PEOPLE[who], c.id).toBeTruthy(), expect(text.length, text).toBeLessThanOrEqual(CHAT.long);
    expect(PALS.length).toBe(12);
    for (const p of PALS) {
      expect(VOICES[p].length).toBeGreaterThan(20);
      expect(CHATS.some((c) => c.lines.some(([who]) => who === p)), p).toBe(true);
      for (const list of Object.values(ASIDES[p])) for (const t of list) expect(t.length, t).toBeLessThanOrEqual(CHAT.long);
    }
  });

  it("걸으면 이 땅의 말부터 하고, 같은 말을 두 번 하지 않는다. 서 있거나 숨어 걸으면 조용하다", () => {
    const { w, id } = walk(["surina", "vistra"]);
    for (let i = 0; i < 600; i++) w.step(), expect(heard(w)).toEqual([]);
    expect(stroll(w, id, 900, true)).toEqual([]);
    const first = stroll(w, id, CHAT.first + 200);
    expect(first.length).toBeGreaterThan(0);
    expect(CHATS.filter((c) => c.at === "phandalin").flatMap((c) => c.lines.map((l) => l[1]))).toContain(first[0]);
    const all = [...first, ...stroll(w, id, CHAT.pause * 4)], known = new Set(CHATS.flatMap((c) => c.lines.map((l) => l[1]))), once = all.filter((t) => known.has(t));
    expect(once.length).toBeGreaterThan(2);
    expect(new Set(once).size).toBe(once.length);
  });

  it("곁에 없는 사람의 말은 나오지 않고, 말하다가 적이 다가오면 그친다", () => {
    const { w, p, id } = walk(["surina", "cora"]);
    for (const c of CHATS) if (c.id !== "pockets") w.party.done.add(`chat:${c.id}`);
    let out: string[] = [];
    for (let i = 0; i < 200 && !out.length; i++) out = stroll(w, id, 60);
    expect(out[0]).toBe(CHATS.find((c) => c.id === "pockets")!.lines[0][1]);
    p.sneak = true;
    expect(stroll(w, id, 400, true)).toEqual([]);
    expect(stroll(w, id, 300).filter((t) => t.includes("매듭"))).toEqual([]);
  });

  it("한마디는 조금 뒤에 하고, 그사이에 바꿔 넣을 수 있다. 늦으면 바뀌지 않는다", () => {
    const { w, p } = walk(["vola"]);
    w.chat.aside(p, "rest");
    const c = w.chat.cue!;
    expect(ASIDES.vola.rest).toContain(c.text);
    expect(w.chat.put(c.no + 1, "아니다.")).toBe(false);
    expect(w.chat.put(c.no, "가".repeat(CHAT.long + 1))).toBe(false);
    expect(w.chat.put(c.no, "물 마셨다. 가자.")).toBe(true);
    const out: string[] = [];
    for (let i = 0; i <= CHAT.wait; i++) w.step(), out.push(...heard(w));
    expect(out).toEqual(["물 마셨다. 가자."]);
    expect(w.chat.put(c.no, "늦었다.")).toBe(false);
  });
});

describe("AI의 한마디", () => {
  const mem = new Map<string, string>();
  const cue = { no: 1, who: "vistra" as Pal, why: "rough" as const, text: ASIDES.vistra.rough[0], band: ["surina" as Pal] };
  const answer = (text: string, stop = "end_turn") => new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [{ type: "text", text }], stop_reason: stop, stop_sequence: null, usage: { input_tokens: 800, output_tokens: 60 } }), { status: 200, headers: { "content-type": "application/json" } });
  const setup = (reply: (url: string, init: RequestInit) => Response | Promise<Response>) => {
    mem.clear();
    vi.stubGlobal("localStorage", { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) });
    const calls: { url: string; init: RequestInit }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => (calls.push({ url: String(url), init }), reply(String(url), init)));
    return calls;
  };
  afterEach(() => vi.unstubAllGlobals());

  it("쓸 수 없는 답은 버린다", () => {
    expect(tidyLine('"아직 손이 떨려."', "비스트라")).toBe("아직 손이 떨려.");
    expect(tidyLine("비스트라: 여신님도 눈 감으셨겠다.\n(웃는다)", "비스트라")).toBe("여신님도 눈 감으셨겠다.");
    for (const bad of ["", "Sorry, I can't", "*웃으며* 좋아.", "주인공, 괜찮아?", "(한숨) 그래.", "가".repeat(CHAT.long + 1), "https://a.b 봐"]) expect(tidyLine(bad, "비스트라"), bad).toBeNull();
  });

  it("보내는 글에 지은 이름과 비밀이 없고, 규칙과 바탕이 되는 말이 있다", () => {
    const sent = brief("vistra") + asking(cue, { place: "판달린", hurt: ["주인공"] }, ["앞에 한 말"]);
    expect(sent).toContain(cue.text);
    expect(sent).toContain("판달린");
    expect(sent).not.toContain(HERO.name);
    for (const p of PALS) expect(brief(p)).not.toMatch(/하퍼즈|젠타림|왕가의 아이|쪽지|삯/);
  });

  it("키가 없으면 묻지 않고, 있으면 한 번만 물어 바꿔 넣는다", async () => {
    const calls = setup(() => answer("판돈 다 잃을 뻔했네, 진짜로.")), { w, p } = walk(["vistra"]), m = new Muse(), scene = () => ({ place: "판달린", hurt: [] });
    w.chat.aside(p, "rough");
    m.watch(w.chat, scene);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.length).toBe(0);
    m.setKey("sk-ant-test-1234");
    for (let i = 0; i < 5; i++) m.watch(w.chat, scene);
    await vi.waitFor(() => expect(m.spent).toBeGreaterThan(0), 5000);
    await new Promise((r) => setTimeout(r, 20));
    expect(calls.length).toBe(1);
    const body = JSON.parse(String(calls[0].init.body)) as Record<string, unknown>;
    expect(calls[0].url).toBe("https://api.anthropic.com/v1/messages");
    expect(body.model).toBe("claude-opus-5-6");
    expect(JSON.stringify(body)).not.toContain("sk-ant");
    const out: string[] = [];
    for (let i = 0; i <= CHAT.wait; i++) w.step(), out.push(...heard(w));
    expect(out).toEqual(["판돈 다 잃을 뻔했네, 진짜로."]);
    expect(JSON.stringify([w.snapshot(), [...w.party.done], w.party.log])).not.toContain("sk-ant");
    expect(m.mark).toBe("…1234");
  });

  it("거절, 잘못된 키, 한도, 끊김에도 던지지 않고 써 둔 말로 돌아간다", async () => {
    const err = (status: number) => new Response(JSON.stringify({ type: "error", error: { type: "x", message: "no" } }), { status, headers: { "content-type": "application/json" } });
    for (const [reply, want] of [[() => answer("", "refusal"), ""], [() => err(401), "키가"], [() => err(429), "한도"], [() => err(400), "400"], [() => Promise.reject(new TypeError("offline")), "인터넷"]] as [() => Response | Promise<Response>, string][]) {
      const calls = setup(reply), m = new Muse(), { w, p } = walk(["vistra"]);
      m.setKey("sk-ant-test-1234");
      expect(await m.say(cue, { place: "판달린", hurt: [] })).toBeNull();
      expect(m.trouble).toContain(want);
      expect(calls.length).toBe(1);
      if (!want) continue;
      // 막혔으면 다음 한마디에서는 묻지 않는다
      w.chat.aside(p, "rest");
      m.watch(w.chat, () => ({ place: "", hurt: [] }));
      await new Promise((r) => setTimeout(r, 10));
      expect(calls.length).toBe(1);
      expect(ASIDES.vistra.rest).toContain(w.chat.cue!.text);
    }
  });
});
