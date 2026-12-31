import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SCENES } from "../src/story";
import { ASIDES, CHATS } from "../src/story/chatter";
import { captive, parley } from "../src/story/mercy";
import { word } from "../src/story/gossip";
import { QUESTS } from "../src/story/quests";
import { TELLS } from "../src/story/tells";
import { caught } from "../src/story/theft";
import type { Beat, Scene } from "../src/story/types";
import { typed } from "../src/ui/pace";

const all = { ...SCENES, captive, parley, word, caught } as Record<string, Scene>;
const beats = Object.entries(all).flatMap(([id, s]) => Object.entries(s.beats as Record<string, Beat>).map(([b, beat]) => ({ at: `${id}.${b}`, beat })));
const lines = beats.flatMap(({ at, beat }) => (beat.lines ?? []).map((l) => [at, l.text] as const));
const opts = beats.flatMap(({ at, beat }) => (beat.opts ?? []).map((o) => [at, o.text] as const));
const tells = Object.entries(TELLS).flatMap(([id, t]) => [...(t.lines ?? []), ...(t.found ?? [])].map((l) => [id, l.text] as const));
const talk = [...CHATS.flatMap((c) => c.lines.map((l) => [c.id, l[1]] as const)), ...Object.entries(ASIDES).flatMap(([q, a]) => Object.values(a).flat().map((t) => [q, t] as const))];

describe("글", () => {
  it("대화 창에 들어갈 길이다", () => {
    expect(lines.filter(([, t]) => t.length > 112)).toEqual([]);
    expect(opts.filter(([, t]) => t.length > 42)).toEqual([]);
    expect(tells.filter(([, t]) => t.length > 130)).toEqual([]);
  });
  it("빈 글, 겹친 빈칸, 점 세 개, 고르지 못한 조사가 없다", () => {
    const odd = [...lines, ...opts, ...tells, ...talk].filter(([, t]) => !t || t !== t.trim() || /  |\.\.|,,| [.,?!]|을\(를\)|이\(가\)|은\(는\)|와\(과\)|undefined|\$\{/.test(t));
    expect(odd).toEqual([]);
  });
  it("영어를 옮긴 듯한 '그녀'를 쓰지 않는다. 이름이나 하는 일로 부르거나, 아예 뺀다", () => {
    for (const dir of ["src/story", "src/sim", "src/ui"])
      for (const f of readdirSync(dir).filter((q) => q.endsWith(".ts")))
        expect(readFileSync(`${dir}/${f}`, "utf8").split("\n").filter((l) => l.includes("그녀")), `${dir}/${f}`).toEqual([]);
  });
  it("한 마디 안에서 같은 말로 두 번 시작하지 않는다 (지문이 셋 넘게 이어질 때)", () => {
    for (const { at, beat } of beats) {
      const said = (beat.lines ?? []).filter((l) => l.by === "n" && !l.if).map((l) => l.text.split(" ")[0]);
      for (let i = 2; i < said.length; i++) expect(said[i] === said[i - 1] && said[i] === said[i - 2], `${at}: ${said[i]}`).toBe(false);
    }
  });
  it("주인공은 맵이 바뀌어도 같은 말투다: '~소, ~시오, ~합시다'를 쓰지 않는다", () => {
    const old = opts.filter(([, t]) => /(소|오|시다|거요|누구요|뭐요)([.?!…]|$)/.test(t.replace(/'[^']*'/g, "")) && !/십시오/.test(t));
    expect(old).toEqual([]);
  });
  it("임무의 글도 문장으로 끝난다", () => {
    for (const [id, q] of Object.entries(QUESTS)) for (const g of [...q.goals]) expect(g.text, id).toMatch(/[.…?!]$/);
  });
});

describe("대사가 나타나는 빠르기", () => {
  const time = (t: string) => { let n = 0; for (let at = 0; at < t.length; n++) at = typed(t, at, 1); return n; };
  it("마침표 뒤에서는 쉼표 뒤보다 오래 쉰다", () => {
    expect(time("가나 다라")).toBe(5);
    expect(time("가나, 다라")).toBeGreaterThan(time("가나 다라") + 2);
    expect(time("가나. 다라")).toBeGreaterThan(time("가나, 다라"));
  });
  it("화면이 느려도 같은 때에 같은 자리다", () => {
    const t = "왔네. 여기까지, 정말로 왔어? …앉아.";
    let a = 0, b = 0;
    for (let i = 0; i < 60; i++) a = typed(t, a, 0.4);
    for (let i = 0; i < 8; i++) b = typed(t, b, 3);
    expect(a).toBeCloseTo(b, 3);
    expect(typed(t, 0, 1000)).toBe(t.length);
  });
});
