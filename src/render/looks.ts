// 고른 외형과 장비를 모델에 입힌다: 입힐 부품과 체형, 갈아 칠할 색, 얼굴 그림의 재료를 정한다.
// 부품은 src/art/model/hero.ts에 있고, 실제로 입히는 일은 src/render/wardrobe.ts가 한다.

import * as THREE from "three";
import { DYED, FIRST_TAG, shades, type Slot, SLOTS } from "../art/model/dyes";
import { type FaceColors, markDots } from "../art/model/faces";
import type { RGBA } from "../art/model/types";
import { DYES, EYE_COLORS, HAIR_COLORS, HORN_COLORS, SCALE_COLORS } from "../sim/appearance";
import { CLASSES } from "../sim/classes";
import { DEFAULT_HERO, type Garb, type Hero, RACES, type RaceId } from "../sim/hero";
import { type Gear, ITEMS } from "../sim/items";

/** 몸의 비율. 사람 모델에 견준 배수다. */
export interface Frame {
  /** 온몸의 크기. */
  size: number;
  head: number;
  /** 다리의 길이와 굵기. */
  leg: number;
  legW: number;
  /** 몸통의 길이, 어깨너비, 허리. */
  torso: number;
  chest: number;
  waist: number;
  arm: number;
  armW: number;
}
const BODY: Frame = { size: 1, head: 1, leg: 1, legW: 1, torso: 1, chest: 1, waist: 1, arm: 1, armW: 1 };
/** 종족마다의 몸. 키는 다리와 몸통으로 벌리고, 머리의 크기는 비슷하게 둔다. */
const FRAMES: Record<RaceId, Partial<Frame>> = {
  human: {},
  elf: { size: 1.02, leg: 1.12, legW: 0.92, torso: 1.03, chest: 0.95, waist: 0.92, arm: 1.05, armW: 0.9, head: 0.96 },
  drow: { size: 0.98, leg: 1.1, legW: 0.92, chest: 0.95, waist: 0.92, armW: 0.9 },
  halfelf: { size: 1.01, leg: 1.05, legW: 0.96, waist: 0.96, armW: 0.95 },
  dwarf: { size: 0.94, leg: 0.68, legW: 1.2, torso: 0.9, chest: 1.2, waist: 1.22, arm: 0.9, armW: 1.26, head: 1.06 },
  halfling: { size: 0.86, leg: 0.76, legW: 1, torso: 0.88, chest: 0.98, waist: 1.04, arm: 0.88, head: 1.08 },
  gnome: { size: 0.8, leg: 0.7, legW: 0.96, torso: 0.84, chest: 0.92, waist: 0.98, arm: 0.86, armW: 0.92, head: 1.16 },
  halforc: { size: 1.08, leg: 1.04, legW: 1.18, torso: 1.06, chest: 1.24, waist: 1.14, arm: 1.08, armW: 1.28, head: 0.97 },
  tiefling: { size: 1.02, leg: 1.07, legW: 0.95, torso: 1.01, waist: 0.95, armW: 0.95, head: 0.98 },
  dragonborn: { size: 1.08, leg: 1.09, legW: 1.06, torso: 1.03, chest: 1.1, waist: 1.02, arm: 1.05, armW: 1.1, head: 0.98 },
};
const MALE: Partial<Frame> = { size: 1.02, leg: 1.03, torso: 1.03, chest: 1.12, waist: 1.12, armW: 1.12, legW: 1.06, head: 0.98 };
const BUILD: Record<Hero["looks"]["build"], Partial<Frame>> = {
  slim: { chest: 0.94, waist: 0.92, armW: 0.88, legW: 0.92 },
  even: {},
  strong: { chest: 1.08, waist: 1.02, armW: 1.16, legW: 1.08 },
  heavy: { chest: 1.12, waist: 1.24, armW: 1.2, legW: 1.18 },
};
/** 아이는 짧고 가늘고 머리가 크다. */
const KID: Partial<Frame> = { size: 0.78, leg: 0.8, legW: 0.84, torso: 0.86, chest: 0.8, waist: 0.88, arm: 0.86, armW: 0.76, head: 1.2 };
export function frameOf(h: Hero): Frame {
  const by = [FRAMES[h.race], h.sex === "m" ? MALE : {}, BUILD[h.looks.build], { size: 1 + (h.looks.height - 2) * 0.03, leg: 1 + (h.looks.height - 2) * 0.03 }, h.kid ? KID : {}], f = { ...BODY };
  for (const k of Object.keys(f) as (keyof Frame)[]) for (const b of by as Partial<Frame>[]) f[k] *= b[k] ?? 1;
  return f;
}

export interface Look {
  /** 자리마다의 색. */
  colors: Record<Slot, string>;
  frame: Frame;
  /** 늘 입는 부품. 좌우 한 쌍은 이름 끝의 R로 적는다. */
  on: Set<string>;
  /** 손에 쥔 것과 메고 있는 것. */
  hand: string[];
  back: string[];
  /** 칼의 크기 (너비, 길이). */
  blade: [number, number];
  face: FaceColors;
}

const IN_HAND: Record<string, string[]> = { sword: ["sword", "edge"], axe: ["axe"], mace: ["mace"], staff: ["staff"], bow: ["long_bow"], wand: ["rod"], fist: [] };
const ON_BACK: Record<string, string[]> = { sword: ["hilt"], axe: ["back_axe"], mace: ["back_mace"], staff: ["back_staff"], bow: ["back_bow"], wand: [], fist: [] };
const EARS: Record<RaceId, string> = { human: "round", elf: "long", drow: "long", halfelf: "half", dwarf: "round", halfling: "half", gnome: "big", halforc: "half", tiefling: "long", dragonborn: "fin" };
/** 머리 모양마다 함께 켜는 부품. */
const HAIR: Record<string, string[]> = {
  short: ["side_short"], bob: ["side_long"], long: ["side_long", "long_a", "long_b"], tail: ["side_long", "tail_a", "tail_b"], twin: ["side_long", "twinR", "twinL"], braid: ["side_long", "braid_a", "braid_b"], bun: ["side_long", "bun"], mane: ["side_short", "mane_a"],
};
const CAPE = ["cape_a", "cape_b"], SCARF = ["scarf", "scarf_tail", "scarf_end"];
/** 클래스마다 갑옷 위에 걸치는 것. */
const STYLE: Record<Hero["cls"], string[]> = {
  fighter: ["coat", ...SCARF], barbarian: ["kilt", "fur"], rogue: ["coat", "hood"], ranger: ["kilt", "hood"], paladin: ["tabard", "coat", "collar", ...CAPE], cleric: ["tabard", "stole", "kilt"],
  druid: ["tabard", "fur"], bard: ["coat", "beret", ...SCARF], monk: ["sash", "kilt", ...SCARF], wizard: ["hat", "collar"], sorcerer: ["collar", "sash", ...CAPE], warlock: ["coat", "hood", ...CAPE],
};
/** 맵에 사는 사람들의 차림. 갑옷과 클래스의 것을 대신한다. */
const GARB: Record<Garb, string[]> = {
  farmer: ["cuffR", "handR", "shoeR", "apron", "straw"], wife: ["cuffR", "handR", "shoeR", "skirt", "apron", "kerchief"], keeper: ["cuffR", "handR", "shoeR", "vest", "apron"],
  peddler: ["cuffR", "gloveR", "shoeR", "coat", "beret", "pack", "scarf"],
  zhent: ["braceR", "gloveR", "shoeR", "vest", "padR", "hood", "strapR", "coat", "serpent"], captain: ["gauntR", "gloveR", "greaveR", "breast", "tasset", "pauldR", "coat", "collar", "serpent", ...CAPE],
  bandit: ["braceR", "gloveR", "shoeR", "vest", "strapR", "mask", "kilt"], chief: ["braceR", "gloveR", "shoeR", "scales", "padR", "fur", "strapR", "coat"], wounded: ["braceR", "handR", "shoeR", "scales", "strapR", "bandage"],
  envoy: ["cuffR", "gloveR", "shoeR", "vest", "coat", "collar", "stole", ...CAPE], sellsword: ["braceR", "gloveR", "greaveR", "scales", "padR", "strapR", "kilt", ...SCARF],
  digger: ["cuffR", "gloveR", "shoeR", "coat", "strapR", "mask", "kerchief"],
  hide: ["braceR", "handR", "shoeR", "vest", "kilt", "fur", "strapR"],
  smith: ["braceR", "gloveR", "shoeR", "vest", "apron", "strapR"], royal: ["gloveR", "shoeR", "robe", "robe_top", "wideR", "sash", "collar", ...CAPE], scribe: ["handR", "shoeR", "robe", "robe_top", "wideR", "stole"],
};

const hex = (s: string): RGBA => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16), 255];
const mix = (a: RGBA, b: RGBA, k: number): RGBA => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * k)).concat(255) as RGBA;
const iris = (c: string): FaceColors["iris"] => {
  const q = hex(c);
  return [[q[0] * 0.5, q[1] * 0.42, q[2] * 0.56, 255], q, mix(q, hex("#fff6d8"), 0.36), mix(q, hex("#ffffff"), 0.74)];
};
const CHEEK = ["..a..", ".aba.", "..b.a", "a..ab", "ba..b", ".b..."];
function faceOf(h: Hero, colors: Record<Slot, string>): FaceColors {
  const l = h.looks, skin = shades("skin", colors.skin), hair = shades("hair", colors.hair), tint = shades("accent", colors.accent), sc = shades("scale", colors.scale), drake = h.race === "dragonborn";
  const cheeks = !drake ? [] : CHEEK.flatMap((row, j) => [...row].flatMap((ch, i) => (ch === "." ? [] : [2 + i, 37 - i].map((x) => [x, 24 + j, sc[ch === "a" ? 3 : 2]]))));
  return {
    skin: skin[3], shade: skin[2], lash: mix(hair[0], hex("#1c1226"), 0.55), brow: mix(hair[1], skin[1], 0.12), marks: [...cheeks, ...markDots(l.mark, skin, tint)] as FaceColors["marks"],
    eyes: l.eyes, slit: drake, browAs: l.brow, fang: drake || h.race === "tiefling" || h.race === "halforc", iris: iris(EYE_COLORS[l.eyeColor]), ...(l.eyeOther >= 0 ? { iris2: iris(EYE_COLORS[l.eyeOther]) } : {}),
  };
}

export function lookOf(h: Hero = DEFAULT_HERO, gear: Gear | null = CLASSES[h.cls].gear as Gear): Look {
  const r = RACES[h.race], c = CLASSES[h.cls], l = h.looks, w = gear?.weapon ? ITEMS[gear.weapon].weapon! : null, weight = gear?.armor ? ITEMS[gear.armor].weight! : -1, model = w?.model ?? "fist";
  const on = new Set(["head", "neck", "waist", "chest", "belt", "hips", "thighR", "calfR", "soleR", `ear_${EARS[h.race]}`]), put = (...n: string[]) => n.forEach((q) => on.add(q)), drake = h.race === "dragonborn";
  // ---- 머리
  if (l.hair === "bald") put("scalp");
  else if (l.hair === "crop") put("hair_crop");
  else put("hair_cap", `bang_${l.bangs}`, `hair_${l.hair}`, l.bangs === "wild" ? "tuft_wild" : "tuft", ...HAIR[l.hair]);
  if (l.beard !== "none") put(`beard_${l.beard}`);
  if (l.charm !== "none") put(`charm_${l.charm}`);
  if (drake || h.race === "tiefling") put(`horn_${l.horn}`);
  if (h.race === "tiefling") put("imp_1", "imp_2", "imp_3");
  if (drake) put("neck_scale", "drake_1", "drake_2", "drake_3");
  if (h.race === "halforc") put("tusks");
  // ---- 차림
  /** 갑옷이 먼저고, 그 위에 걸치는 것은 클래스를 따른다. */
  const dress = () => {
    put(...STYLE[h.cls]);
    const bare = weight < 0 && (h.cls === "barbarian" || h.cls === "monk");
    put(bare ? "bareR" : "sleeveR", drake ? "clawR" : weight >= 3 || h.cls === "rogue" || h.cls === "ranger" ? "gloveR" : "handR");
    put(weight >= 3 ? "greaveR" : "shoeR");
    if (weight >= 3) put("breast", "tasset", "pauldR", "gauntR");
    else if (weight === 2) put("scales", "padR", "braceR");
    else if (weight === 1) put("vest", "braceR", ...(h.cls === "rogue" || h.cls === "ranger" || h.cls === "druid" ? ["padR"] : []));
    else if (weight === 0) put("robe", "robe_top", "wideR");
    else put(h.cls === "monk" ? "wrapR" : h.cls === "barbarian" ? "braceR" : "cuffR");
    // 로브가 덮는 것은 입지 않는다
    if (weight === 0) for (const n of ["coat", "kilt", "tabard", "sash"]) on.delete(n);
    if (h.cls === "rogue" || h.cls === "ranger" || h.cls === "fighter" || h.cls === "barbarian") put("strapR");
    // 어깨판을 두르면 털은 등과 목에만 남기지 않고 벗는다
    if (weight >= 3) on.delete("fur");
  };
  if (h.garb) put("sleeveR", ...GARB[h.garb]);
  else dress();
  // 모자 아래에는 올림머리와 리본이 들어가지 않는다. 뿔이 있으면 모자를 쓰지 않는다
  if (on.has("horn_" + l.horn) || on.has("bun")) on.delete("hat"), on.delete("beret");
  if (["hat", "beret", "straw", "kerchief", "bandage"].some((n) => on.has(n))) for (const n of ["charm_ribbon", "charm_band", "tuft", "tuft_wild"]) on.delete(n);
  if (model === "bow") put("quiver");
  if (model === "sword") put("sheath");
  const dye = (i: number, own: string) => (i >= 0 ? DYES[i] : own), hair = HAIR_COLORS[l.hairColor];
  const colors: Record<Slot, string> = { skin: r.skins[l.skin] ?? r.skins[0], hair, tips: l.tips >= 0 ? HAIR_COLORS[l.tips] : hair, main: dye(l.main, c.colors[0]), accent: dye(l.accent, c.colors[1]), scale: SCALE_COLORS[l.scale], horn: HORN_COLORS[l.hornColor] };
  return { colors, frame: frameOf(h), on, hand: IN_HAND[model], back: ON_BACK[model], blade: model === "sword" ? w!.look : [1, 1], face: faceOf(h, colors) };
}
export const lookKey = (h: Hero | null, g: Gear | null): string => [h ? [h.race, h.cls, h.sex, h.garb, h.kid, ...Object.values(h.looks)] : [], g?.weapon ?? "", g?.armor ?? ""].join();

const painted = new Map<string, THREE.Texture>();
/** 고른 색으로 갈아 칠한 텍스처. 같은 색이면 한 장을 함께 쓰고, 오래 안 쓴 것은 버린다. */
export function repaint(map: THREE.Texture, colors: Record<Slot, string>): THREE.Texture {
  const key = SLOTS.map((s) => colors[s]).join(), old = painted.get(key);
  if (old) return painted.delete(key), painted.set(key, old), old;
  const img = map.image as HTMLImageElement, cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true })!;
  cv.width = img.width;
  cv.height = img.height;
  g.drawImage(img, 0, 0);
  const p = g.getImageData(0, 0, cv.width, cv.height).data, want = SLOTS.map((s) => shades(s, colors[s]));
  for (let i = 0; i < p.length; i += 4) {
    const k = p[i + 3] - FIRST_TAG, base = DYED[SLOTS[k]];
    if (p[i + 3] < 255 && base) {
      // 바탕 색띠에서 몇 번째 단계인지 찾아 새 색띠의 같은 단계로 바꾼다
      let best = 0, near = 1e9;
      for (let j = 0; j < base.length; j++) {
        const d = Math.abs(base[j][0] - p[i]) + Math.abs(base[j][1] - p[i + 1]) + Math.abs(base[j][2] - p[i + 2]);
        if (d < near) (near = d), (best = j);
      }
      p.set(want[k][best], i);
    }
    if (p[i + 3] > 128) p[i + 3] = 255;
  }
  const t = new THREE.DataTexture(p, cv.width, cv.height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  painted.set(key, t);
  // 만들기 화면에서 색을 이리저리 바꾸면 쌓이므로 오래된 것부터 치운다. 지금 입고 있는 것을 치우면 다시 올리느라 새므로 넉넉히 둔다
  if (painted.size > 96) for (const [k, q] of painted) { q.dispose(); painted.delete(k); break; }
  return t;
}
