import { FACE, paintedFaces, shadowUnder } from "../src/art/model/faces";
import type { RGBA } from "../src/art/model/types";
import { describe, expect, it } from "vitest";
import { hero as heroDef } from "../src/art/model/hero";
import { BANGS, BEARDS, CHARMS, firstLooks, HAIRS, HORNS, tidyLooks } from "../src/sim/appearance";
import { CLASSES, type ClassId } from "../src/sim/classes";
import { DEFAULT_HERO, type Hero, RACES, type RaceId } from "../src/sim/hero";
import { ITEMS } from "../src/sim/items";
import { frameOf, lookKey, lookOf } from "../src/render/looks";

const SEXES = ["f", "m"] as const, races = Object.keys(RACES) as RaceId[], classes = Object.keys(CLASSES) as ClassId[];
const who = (race: RaceId, sex: "f" | "m", cls: ClassId = "fighter", looks: Partial<Hero["looks"]> = {}): Hero => ({ ...DEFAULT_HERO, race, sex, cls, looks: { ...firstLooks(race, sex), ...looks } });
const tall = (h: Hero) => (({ size, leg, torso, head }) => size * (12.4 * leg + 10.6 * torso + 12 * head))(frameOf(h));

describe("외형", () => {
  it("종족의 첫 모습은 손대지 않아도 쓸 수 있는 값이다", () => {
    for (const r of races) for (const s of SEXES) expect(tidyLooks(firstLooks(r, s), r, s, RACES[r].skins.length)).toEqual(firstLooks(r, s));
  });
  it("틀린 값은 종족의 첫 모습으로 채우고, 맞는 값은 지킨다", () => {
    const l = tidyLooks({ skin: 99, hair: "mohawk", eyes: "sleepy", tips: -1, eyeColor: 1.5, height: 4, main: -2 }, "elf", "f", 8), base = firstLooks("elf", "f");
    expect(l).toEqual({ ...base, eyes: "sleepy", height: 4 });
    for (const junk of [null, 3, "x", []]) expect(tidyLooks(junk, "dwarf", "m", 8)).toEqual(firstLooks("dwarf", "m"));
  });
  it("종족마다 키가 뚜렷이 다르다", () => {
    const h = (r: RaceId) => tall(who(r, "f"));
    expect(h("gnome")).toBeLessThan(h("halfling"));
    expect(h("halfling")).toBeLessThan(h("dwarf"));
    expect(h("dwarf")).toBeLessThan(h("human") * 0.88);
    expect(h("human")).toBeLessThan(h("elf"));
    expect(h("elf")).toBeLessThan(h("dragonborn"));
  });
  it("무엇을 고르고 입어도 모델에 있는 부품만 쓴다", () => {
    const bones = new Set(heroDef.bones.map((b) => b.name)), missing = new Set<string>();
    const see = (h: Hero, gear?: Parameters<typeof lookOf>[1]) => {
      const l = lookOf(h, gear);
      for (const n of [...l.on, ...l.hand, ...l.back]) if (!bones.has(n)) missing.add(n);
    };
    for (const r of races) for (const s of SEXES) for (const c of classes) see(who(r, s, c));
    for (const [hair] of HAIRS) for (const [bangs] of BANGS) see(who("human", "f", "fighter", { hair, bangs }));
    for (const [beard] of BEARDS) for (const [charm] of CHARMS) for (const [horn] of HORNS) see(who("tiefling", "m", "bard", { beard, charm, horn }));
    const weapons = Object.keys(ITEMS).filter((i) => ITEMS[i as keyof typeof ITEMS].weapon), armors = [null, ...Object.keys(ITEMS).filter((i) => ITEMS[i as keyof typeof ITEMS].weight !== undefined)];
    for (const weapon of weapons) for (const armor of armors) for (const c of classes) see(who("human", "f", c), { weapon, armor, charm: null } as Parameters<typeof lookOf>[1]);
    expect([...missing]).toEqual([]);
  });
  it("외형이 바뀌면 다시 입는다", () => {
    expect(lookKey(who("elf", "f"), null)).not.toBe(lookKey(who("elf", "f", "fighter", { eyes: "droop" }), null));
  });
});

describe("이마", () => {
  const skin: RGBA = [240, 190, 170, 255], shade: RGBA = [220, 150, 130, 255], ink: RGBA = [0, 0, 0, 255];
  const face = (shadow?: (x: number, y: number) => boolean) => paintedFaces({ skin, shade, lash: ink, brow: ink, iris: [ink, ink, ink, ink], shadow }).find((f) => f.name === "calm")!.face;
  const at = (px: RGBA[], y: number) => new Set(px.slice(y * FACE + 1, y * FACE + FACE - 1).map(String));

  it("아무것도 덮지 않으면 눈 위까지 한 살색이다", () => {
    const px = face();
    for (let y = 0; y < 14; y++) expect([...at(px, y)]).toEqual([String(skin)]);
  });
  it("앞머리 바로 밑의 두 줄에만 그늘이 진다", () => {
    const px = face(shadowUnder((_, y) => y < 5));
    expect([...at(px, 5)]).toEqual([String(shade)]);
    expect([...at(px, 6)]).toEqual([String(shade)]);
    for (let y = 7; y < 14; y++) expect([...at(px, y)]).toEqual([String(skin)]);
  });
});
