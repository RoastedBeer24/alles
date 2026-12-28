// 고른 외형과 장비를 모델에 입힌다: 켤 마디를 고르고, 색을 갈아 칠한다.

import * as THREE from "three";
import { CLASSES } from "../sim/classes";
import { DEFAULT_HERO, HAIR_COLORS, type Hero, RACES } from "../sim/hero";
import { type Gear, ITEMS } from "../sim/items";

/** 모델에 칠해 둔 바탕색 (src/art/model/hero.ts의 살, 머리카락, 윗옷, 목도리). 알파의 표시가 이 순서다. */
const BASE = ["#f2c9a4", "#7a4a2c", "#3d6f92", "#bb3f2e"].map((c) => new THREE.Color(c).getRGB({ r: 0, g: 0, b: 0 } as THREE.RGB, THREE.SRGBColorSpace));
const FIRST_TAG = 251;

const painted = new Map<string, THREE.Texture>();
/** 고른 색으로 갈아 칠한 텍스처. 같은 색이면 한 장을 함께 쓴다. */
export function repaint(map: THREE.Texture, colors: string[]): THREE.Texture {
  const key = colors.join(), old = painted.get(key);
  if (old) return old;
  const img = map.image as HTMLImageElement, cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true })!;
  cv.width = img.width;
  cv.height = img.height;
  g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, cv.width, cv.height), p = d.data;
  const want = colors.map((c) => new THREE.Color(c).getRGB({ r: 0, g: 0, b: 0 } as THREE.RGB, THREE.SRGBColorSpace));
  for (let i = 0; i < p.length; i += 4) {
    const k = p[i + 3] - FIRST_TAG;
    if (k >= 0 && k < 4) {
      const b = BASE[k], w = want[k];
      // 바탕색에 견준 밝기만 남기고 새 색을 곱한다
      p[i] = Math.min(255, (p[i] * w.r) / b.r);
      p[i + 1] = Math.min(255, (p[i + 1] * w.g) / b.g);
      p[i + 2] = Math.min(255, (p[i + 2] * w.b) / b.b);
    }
    if (p[i + 3] > 128) p[i + 3] = 255;
  }
  const t = new THREE.DataTexture(p, cv.width, cv.height);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.flipY = false;
  t.needsUpdate = true;
  painted.set(key, t);
  return t;
}

export interface Look {
  colors: string[];
  /** 늘 보이는 마디. */
  on: Set<string>;
  /** 손에 쥔 것과 메고 있는 것. */
  hand: string[];
  back: string[];
  /** 칼의 크기 (너비, 길이). */
  blade: [number, number];
  size: number;
  slim: boolean;
}

const IN_HAND = { sword: "blade", axe: "axe", mace: "mace", staff: "staff", bow: "bow", wand: "wand", fist: "" };
const ON_BACK = { sword: ["hilt", "sheath"], axe: ["back_axe"], mace: [], staff: ["back_staff"], bow: ["back_bow"], wand: [], fist: [] };
/** 켜고 끌 수 있는 마디 모두. */
export const PARTS = new Set(["hair_base", "hair_short", "hair_bob", "hair_long", "hair_tail", "hair_bun", "hair_crop", "lashes", "ears", "horns", "tusks", "beard", "snout", "hat", "robe", "skirt", "hood", "fur", "plate", "plateR", "plateL", "quiver", "back_axe", "back_staff", "back_bow", "sheath", "hilt", "impTail", "drakeTail", "blade", "axe", "mace", "staff", "wand", "bow"]);

export function lookOf(h: Hero = DEFAULT_HERO, gear: Gear | null = CLASSES[h.cls].gear as Gear): Look {
  const r = RACES[h.race], c = CLASSES[h.cls], on = new Set<string>(), w = gear?.weapon ? ITEMS[gear.weapon].weapon! : null, weight = gear?.armor ? ITEMS[gear.armor].weight! : -1;
  const model = w?.model ?? "fist";
  if (h.race === "dragonborn") on.add("snout").add("drakeTail");
  else if (h.hair === "crop") on.add("hair_crop");
  else if (h.hair !== "bald") on.add("hair_base").add(`hair_${h.hair}`);
  if (h.sex === "f") on.add("lashes");
  if (h.race === "elf" || h.race === "drow" || h.race === "halfelf" || h.race === "tiefling" || h.race === "halforc" || h.race === "gnome") on.add("ears");
  if (h.race === "tiefling") on.add("horns").add("impTail");
  if (h.race === "halforc") on.add("tusks");
  if (h.race === "dwarf" && h.sex === "m") on.add("beard");
  // 차림: 갑옷이 먼저고, 가벼운 차림은 클래스를 따른다
  if (weight >= 2) on.add("plateR").add("plateL");
  if (weight >= 3 && h.cls !== "fighter") on.add("plate");
  if (gear?.armor === "splint") on.add("plate");
  if (weight === 0) on.add("robe");
  if (h.cls === "wizard" && h.race !== "tiefling") {
    // 모자 아래로는 짧은 옆머리만 보인다
    on.add("hat");
    on.delete("hair_bun");
  }
  if (h.cls === "barbarian" || h.cls === "druid") on.add("fur");
  if (h.cls === "rogue" || h.cls === "ranger" || h.cls === "warlock") on.add("hood");
  if (h.cls === "cleric" || h.cls === "paladin" || h.cls === "monk" || h.cls === "bard" || h.cls === "druid") on.add("skirt");
  if (model === "bow") on.add("quiver");
  return { colors: [r.skins[h.skin] ?? r.skins[0], HAIR_COLORS[h.hairColor] ?? HAIR_COLORS[0], ...c.colors], on, hand: IN_HAND[model] ? [IN_HAND[model]] : [], back: ON_BACK[model], blade: model === "sword" ? w!.look : [1, 1], size: r.size, slim: h.sex === "f" };
}
export const lookKey = (h: Hero | null, g: Gear | null): string => (h ? [h.race, h.cls, h.sex, h.skin, h.hair, h.hairColor] : []).concat([g?.weapon ?? "", g?.armor ?? ""] as never[]).join();
