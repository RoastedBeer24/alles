// 덩어리진 소품의 블록형 3D 모델: 상자, 통, 통나무, 그루터기, 이정표, 마차, 천막, 잠자리, 솥걸이.
// 나무, 덤불, 바위는 nature.ts에 있다. 풀포기나 자루처럼 작은 것은 납작한 그림(src/art/props.ts)이다.
// 생김새는 여기서 고치고 `npm run model`로 다시 뽑는다.
//
// 약속: 원점은 바닥에 닿는 자리의 한가운데다. 부딪히는 모양은 여기 적은 블록에서 저절로 나온다 (src/maps/solids.ts).
// 카메라는 +Z 쪽에서 보므로 +Z를 보는 면이 화면의 앞면이다. 비탈에서 밑이 뜨지 않게 블록은 바닥 아래로 조금 더 내려간다.
// 명암은 게임의 빛이 만들므로 색에는 면의 방향을 넣지 않는다 (통을 눕혀도 같은 모델을 쓴다).

import { at, clamp, noise2, rand, smooth } from "pixelfx";
import { C } from "../palette";
import { paint as draw } from "../pix";
import type { BoneDef, BoxDef, ModelDef, RGBA, Texel, V3 } from "./types";

export const NONE: RGBA = [0, 0, 0, 0];
/** 팔레트의 색 띠에서 밝기 t(0..1)의 색. */
export const tone = (ramp: number[], t: number): RGBA => {
  const n = at(ramp, clamp(t));
  return [n & 255, (n >> 8) & 255, (n >> 16) & 255, 255];
};
const ROOT: BoneDef[] = [{ name: "root", pivot: [0, 0, 0] }];
export const model = (name: string, boxes: BoxDef[], bones: BoneDef[] = ROOT): ModelDef => ({ name, bones, boxes, anims: [] });
/** 바닥 아래로 묻히는 깊이. */
export const SINK = 3;
const TAN = Math.tan(Math.PI / 8);

type Paint = (t: Texel) => RGBA;

/**
 * 팔각기둥. 가로로 긴 블록 넷을 45도씩 돌려 겹친 것이다.
 * axis는 기둥의 축(0: x, 1: y, 2: z), c는 한가운데, r은 반지름(면까지), len은 길이.
 * 양 끝의 면이 겹쳐 깜빡이지 않게, 돌린 블록은 끝을 조금씩 들여 넣는다.
 */
export function prism(name: string, bone: string, axis: 0 | 1 | 2, c: V3, r: number, len: number, paint: Paint): BoxDef[] {
  const u = (axis + 1) % 3, v = (axis + 2) % 3, b = r * TAN;
  const mk = (tag: string, hu: number, hv: number, inset: number, deg = 0): BoxDef => {
    const from: V3 = [0, 0, 0], to: V3 = [0, 0, 0], rot: V3 = [0, 0, 0];
    from[axis] = c[axis] - len / 2 + inset;
    to[axis] = c[axis] + len / 2 - inset;
    from[u] = c[u] - hu;
    to[u] = c[u] + hu;
    from[v] = c[v] - hv;
    to[v] = c[v] + hv;
    rot[axis] = deg;
    return { name: `${name}_${tag}`, bone, from, to, paint, ...(deg ? { rot, pivot: [c[0], c[1], c[2]] as V3 } : {}) };
  };
  return [mk("a", r, b, 0), mk("b", b, r, 0.03), mk("c", r, b, 0.06, 45), mk("d", r, b, 0.09, -45)];
}
/** 기둥의 축에서 본 자리: 축까지의 거리, 둘레의 각, 끝면인지. */
export function around(t: Texel, axis: 0 | 1 | 2, c: V3) {
  const p = [t.x - c[0], t.y - c[1], t.z - c[2]], n = [t.nx, t.ny, t.nz];
  const pu = p[(axis + 1) % 3], pv = p[(axis + 2) % 3];
  return { rad: Math.hypot(pu, pv), ang: Math.atan2(pv, pu), along: p[axis], cap: Math.abs(n[axis]) > 0.5, pu, pv };
}
/** 옆면에서 가로 방향의 자리. */
const across = (t: Texel) => (Math.abs(t.nx) > 0.5 ? t.z : t.x);

// ---- 나무 상자

function crate(name: string, w: number, h: number, d: number, seed: number): ModelDef {
  /** 널 한 장: 넉 줄마다 이음매가 있고, 장마다 밝기가 조금 다르다. */
  const board = (p: number, q: number, l: number, k: number) => {
    const i = Math.floor(p / 4), seam = ((p % 4) + 4) % 4 >= 3;
    return tone(C.wood, l + (rand(seed, i, k) - 0.5) * 0.1 - (seam ? 0.2 : 0) + noise2(q * 0.16, i * 3.3, seed) * 0.05);
  };
  const paint: Paint = (t) => {
    if (Math.abs(t.ny) > 0.5) {
      // 윗면: 테두리 틀 안에 널
      const edge = Math.min(w / 2 - Math.abs(t.x), d / 2 - Math.abs(t.z));
      return edge < 2 ? tone(C.wood, edge < 1 ? 0.74 : 0.66) : board(t.x + w / 2, t.z, 0.5, 0);
    }
    const a = across(t), half = (Math.abs(t.nx) > 0.5 ? d : w) / 2, y = Math.max(0, t.y);
    // 테두리 틀: 널보다 밝고, 위쪽이 가장 밝다
    if (h - y < 2) return tone(C.wood, h - y < 1 ? 0.72 : 0.62);
    if (y < 2) return tone(C.wood, 0.44);
    if (half - Math.abs(a) < 2) return tone(C.wood, half - Math.abs(a) < 1 ? 0.6 : 0.54);
    // 대각 보강재: 윗줄은 밝고 아랫줄은 그늘
    const dx = 2 * half - 4, dy = h - 4, off = ((a + half - 2) * dy - (y - 2) * dx) / Math.hypot(dx, dy);
    if (Math.abs(off) < 1.3) return tone(C.wood, off < 0 ? 0.64 : 0.5);
    if (off > 0 && off < 2.3) return tone(C.wood, 0.26);
    return board(a + half, y, 0.4, Math.round(t.nx + 2 * t.nz));
  };
  return model(name, [{ name: "box", bone: "root", from: [-w / 2, -SINK, -d / 2], to: [w / 2, h, d / 2], paint }]);
}

// ---- 통

/** 기름통은 검게 그을리고 뚜껑에 불꽃 표시가 있다. 물통은 뚜껑이 열려 물이 보이고 푸른 띠를 둘렀다. */
function barrel(kind: "barrel" | "oil" | "water" = "barrel"): ModelDef {
  const wood = kind === "oil" ? C.bark : C.wood, dim = kind === "oil" ? -0.14 : 0;
  const R = 6, H = 20, c: V3 = [0, (H - SINK) / 2, 0];
  const body: Paint = (t) => {
    const q = around(t, 1, [0, 0, 0]);
    if (q.cap) {
      // 뚜껑: 쇠테 안쪽으로 한 단 들어간 널
      if (q.rad > R - 1.2) return tone(wood, 0.42);
      if (kind === "water" && t.ny > 0) return noise2(t.x * 0.5, t.z * 0.7, 3) > 0.25 ? [150, 200, 220, 255] : q.rad > R - 2.2 ? [38, 74, 104, 255] : [66, 122, 156, 255];
      if (kind === "oil" && t.ny > 0) {
        // 불꽃 표시
        const fx = Math.abs(t.x + 0.5), fz = t.z;
        if (fz > -3.6 && fz < 3.4 && fx < (fz > 0.6 ? 2.6 - Math.max(0, fz - 1.6) * 0.7 : 0.5 + (fz + 3.6) * 0.5)) return fz > 0.4 && fx < 1.2 ? [255, 214, 110, 255] : [214, 84, 38, 255];
      }
      const board = Math.floor((t.x + 9) / 3);
      return tone(wood, 0.68 + (rand(7, board) - 0.5) * 0.1 - ((((t.x + 9) % 3) + 3) % 3 >= 2 ? 0.14 : 0));
    }
    // 옆: 면마다 널 두 쪽. 가운데가 이음매다.
    const k = Math.round(q.ang / (Math.PI / 4)), th = k * (Math.PI / 4), s = -t.x * Math.sin(th) + t.z * Math.cos(th);
    const stave = k * 2 + (s > 0 ? 1 : 0);
    if (kind === "oil" && t.y > 6.5 && t.y < 13.5 && Math.abs(Math.abs(s) - (t.y - 6.5) * 0.36) < 0.75) return [206, 92, 40, 255];
    if (kind === "water" && t.y > 8.5 && t.y < 11.5) return tone(C.wood, 0.3).map((v, i) => (i === 3 ? 255 : Math.round(v * 0.3 + [70, 130, 170][i] * 0.7))) as unknown as RGBA;
    return tone(wood, 0.52 + dim + (rand(3, stave) - 0.5) * 0.14 - (Math.abs(s) < 0.55 ? 0.2 : 0) + noise2(stave * 2.1, t.y * 0.2, 5) * 0.06);
  };
  const hoop: Paint = (t) => tone(C.iron, Math.abs(t.ny) > 0.5 ? 0.62 : 0.46 + (rand(Math.floor(t.x), Math.floor(t.z), 9) - 0.5) * 0.08);
  return model(kind === "barrel" ? "barrel" : `barrel-${kind}`, [...prism("body", "root", 1, c, R, H + SINK, body), ...prism("hoop_lo", "root", 1, [0, 4.5, 0], R + 0.6, 2, hoop), ...prism("hoop_hi", "root", 1, [0, 15.5, 0], R + 0.6, 2, hoop)]);
}

/** 화염병: 헝겊 심지를 꽂은 유리병. 손에 들거나 날아갈 때만 보인다. */
function flask(): ModelDef {
  const glass: Paint = (t) => (t.y < 5 ? [196, 104, 40, 255] : [128, 150, 120, 255]).map((v, i) => (i === 3 ? 255 : Math.min(255, v + (t.x < -0.5 ? 34 : 0)))) as unknown as RGBA;
  return model("flask", [
    { name: "jar", bone: "root", from: [-3, 0, -3], to: [3, 6, 3], paint: glass },
    { name: "neck", bone: "root", from: [-1.5, 6, -1.5], to: [1.5, 9, 1.5], paint: glass },
    { name: "rag", bone: "root", from: [-1, 9, -1], to: [1, 12, 1], paint: (t) => (t.y > 10.5 ? [255, 190, 80, 255] : [214, 200, 170, 255]) },
  ]);
}

/** 회복 물약. 화염병보다 작고 붉다. */
function vial(): ModelDef {
  const glass = (y0: number): Paint => (t) => (t.y < y0 ? [208, 60, 60, 255] : [206, 226, 232, 255]).map((v, i) => (i === 3 ? 255 : Math.min(255, v + (t.x < -0.4 ? 32 : 0)))) as unknown as RGBA;
  return model("vial", [
    { name: "jar", bone: "root", from: [-2.6, 0, -2.6], to: [2.6, 4.6, 2.6], paint: glass(3.6) },
    { name: "neck", bone: "root", from: [-1.2, 4.6, -1.2], to: [1.2, 7.4, 1.2], paint: glass(0) },
    { name: "cork", bone: "root", from: [-1.5, 7.4, -1.5], to: [1.5, 9, 1.5], paint: () => tone(C.wood, 0.7) },
  ]);
}

/** 던지려고 고쳐 쥔 무기. 앞(-z)이 날이다. 차례는 items.ts의 ARMS와 같다. */
function arms(): ModelDef[] {
  const wood: Paint = (t) => tone(C.wood, 0.5 + noise2(t.z * 0.4, t.x, 31) * 0.2), iron: Paint = (t) => tone(C.iron, t.y > 4.6 ? 0.85 : 0.6), gold: Paint = () => [206, 160, 66, 255], gem: Paint = () => [150, 96, 214, 255];
  const b = (name: string, from: V3, to: V3, paint: Paint) => ({ name, bone: "root", from, to, paint });
  return [
    model("arm-sword", [b("blade", [-1.6, 3.6, -22], [1.6, 4.8, 2], iron), b("tip", [-0.9, 3.7, -24.5], [0.9, 4.7, -22], iron), b("guard", [-4.2, 3.2, 2], [4.2, 5.2, 3.8], gold), b("grip", [-0.9, 3.4, 3.8], [0.9, 5, 9.4], wood), b("knob", [-1.4, 3, 9.4], [1.4, 5.4, 11.6], gold)]),
    model("arm-axe", [b("haft", [-0.9, 3.3, -14], [0.9, 5, 14], wood), b("head", [0.9, 3, -14.5], [6.4, 5.3, -5.5], iron), b("edge", [6.4, 3.4, -16], [8, 4.9, -4], iron), b("butt", [-3.4, 3.2, -12], [-0.9, 5.1, -8], iron)]),
    model("arm-mace", [b("haft", [-0.9, 3.3, -8], [0.9, 5, 12], wood), b("head", [-2.8, 1.4, -14.4], [2.8, 7, -8], iron), b("ribx", [-4, 3.2, -13.4], [4, 5.2, -9], iron), b("riby", [-1, 0.2, -13.3], [1, 8.2, -9.1], iron)]),
    model("arm-staff", [b("pole", [-1, 3.2, -22], [1, 5.2, 22], wood), b("capa", [-1.5, 2.7, -25], [1.5, 5.7, -22], iron), b("capb", [-1.5, 2.7, 22], [1.5, 5.7, 25], iron)]),
    model("arm-bow", [b("grip", [-1, 3.4, -4], [1, 5.2, 4], wood), b("upa", [0.4, 3.6, -13], [2, 5, -4], wood), b("upb", [2, 3.7, -20], [3.4, 4.9, -13], wood), b("dna", [0.4, 3.6, 4], [2, 5, 13], wood), b("dnb", [2, 3.7, 13], [3.4, 4.9, 20], wood), b("cord", [3.4, 4, -19.6], [3.9, 4.5, 19.6], () => [226, 220, 198, 255])]),
    model("arm-wand", [b("rod", [-0.9, 3.4, -8], [0.9, 5, 9], wood), b("ring", [-1.7, 2.6, -10], [1.7, 5.8, -8], gold), b("gem", [-1.3, 2.9, -13], [1.3, 5.5, -10], gem)]),
  ];
}

// ---- 쓰러진 통나무 (x 방향으로 누웠다)

function log(): ModelDef {
  const R = 5, L = 36, c: V3 = [0, R - 1, 0];
  const bark: Paint = (t) => {
    const q = around(t, 0, c);
    if (q.cap) {
      // 잘린 단면: 나이테
      if (q.rad > R - 1) return tone(C.bark, 0.5);
      return tone(C.wood, Math.abs(q.rad - 2.4) < 0.5 ? 0.5 : 0.78 - q.rad * 0.05);
    }
    // 등에는 이끼가 드문드문
    if (t.y - c[1] > R - 1.5 && noise2(t.x * 0.22, t.z * 0.5, 4) > 0.35) return tone(C.moss, 0.42 + rand(Math.floor(t.x), Math.floor(t.z), 4) * 0.2);
    return tone(C.bark, 0.5 + noise2(t.x * 0.18, q.ang * 2.4, 1) * 0.22 + (rand(Math.floor(t.x / 3), Math.round(q.ang * 3), 2) - 0.5) * 0.08);
  };
  const stub: Paint = (t) => (t.y > 11.2 ? tone(C.wood, 0.7) : tone(C.bark, 0.44));
  return model("log", [...prism("trunk", "root", 0, c, R, L, bark), { name: "stub", bone: "root", from: [-11, 7, -1.5], to: [-8, 12.5, 1.5], rot: [0, 0, 24], pivot: [-9.5, 7, 0], paint: stub }]);
}

// ---- 그루터기

function stump(): ModelDef {
  const R = 6.5, H = 10, c: V3 = [0, (H - SINK) / 2, 0];
  const trunk: Paint = (t) => {
    const q = around(t, 1, [0, 0, 0]);
    if (q.cap) {
      if (q.rad > R - 1.2) return tone(C.bark, 0.62);
      return tone(C.wood, Math.abs(q.rad - 3.2) < 0.5 || q.rad < 0.7 ? 0.62 : 0.92 - q.rad * 0.03 + (t.x < 0 ? 0.04 : -0.04));
    }
    return tone(C.bark, 0.52 + noise2(q.ang * 3.2, t.y * 0.16, 1) * 0.22 - (t.y < 2 ? 0.12 : 0));
  };
  const root: Paint = (t) => tone(C.bark, 0.42 + (t.ny > 0.5 ? 0.14 : 0) + noise2(t.x * 0.6, t.z * 0.6, 3) * 0.1);
  const roots = [35, 150, 255, 300].map((deg, i): BoxDef => ({ name: `root_${i}`, bone: "root", from: [-1.6, -SINK, 5], to: [1.6, 3.2 - (i % 2), 9.5], rot: [0, deg, 0], pivot: [0, 0, 0], paint: root }));
  return model("stump", [...prism("trunk", "root", 1, c, R, H + SINK, trunk), ...roots]);
}

// ---- 이정표

function signpost(text = "PHANDALIN"): ModelDef {
  // 글자는 화가의 3x5 글꼴로 한 번 그려 두고 판자 앞면에 옮긴다
  const TW = 40, TH = 7, ink = draw(TW, TH, TW / 2, 1, (p) => p.text(text, 0, 0, 0xffffffff | 0, { align: "center" }));
  const lit = (x: number, y: number) => x >= 0 && y >= 0 && x < TW && y < TH && ink.data[(Math.floor(y) * TW + Math.floor(x)) * 4 + 3] > 128;
  const post: Paint = (t) => tone(C.wood, (t.y < 3 ? 0.3 : 0.48) + (rand(Math.floor(t.y / 5), Math.round(t.nx + 2 * t.nz)) - 0.5) * 0.08);
  const board: Paint = (t) => {
    const grain = noise2(t.x * 0.2, t.y * 0.9, 3) * 0.08;
    if (t.nz > 0.5) {
      if (lit(t.x + 2 + TW / 2, 29.5 - t.y)) return tone(C.char, 0.2);
      if ((Math.abs(t.x + 18.5) < 0.5 || Math.abs(t.x - 14.5) < 0.5) && Math.abs(t.y - 26.5) < 0.5) return tone(C.iron, 0.7);
      return tone(C.wood, (t.y > 30 ? 0.86 : t.y < 23 ? 0.5 : 0.68) + grain);
    }
    return tone(C.wood, 0.52 + grain);
  };
  const Z0 = 1.5, Z1 = 3.5;
  return model("signpost", [
    { name: "post", bone: "root", from: [-1.5, -SINK, -1.5], to: [1.5, 33, 1.5], paint: post },
    { name: "foot", bone: "root", from: [-2.5, -SINK, -2.5], to: [2.5, 2.5, 2.5], paint: (t) => tone(C.wood, t.ny > 0.5 ? 0.4 : 0.28) },
    // 오른쪽을 가리키는 화살 모양 판자: 끝을 두 단으로 좁힌다
    { name: "board", bone: "root", from: [-21, 22, Z0], to: [17, 31, Z1], paint: board },
    { name: "tip_1", bone: "root", from: [17, 23.5, Z0], to: [19.5, 29.5, Z1], paint: board },
    { name: "tip_2", bone: "root", from: [19.5, 25, Z0], to: [22, 28, Z1], paint: board },
  ]);
}

// ---- 불에 탄 포장마차. 앞바퀴가 빠져 앞(+X)으로 기울었다.

function wagon(seed = 1): ModelDef {
  /** 부딪히는 모양의 가운데가 원점에 오도록 전체를 옮기는 거리. */
  const OX = -5;
  const AXLE: V3 = [-23 + OX, 12, 0];
  const at3 = (x: number, y: number, z: number): V3 => [x + OX, y, z];
  /** 탄 정도: 앞쪽일수록, 위쪽일수록 많이 탔다. */
  const charK = (x: number, y: number) => smooth(4, 30, x + noise2(x * 0.12, y * 0.12, seed) * 16 + (y - 17) * 0.25);
  const wood = (l: number, x: number, y: number): RGBA => {
    const k = charK(x, y);
    return k > 0.5 ? tone(C.char, (1 - k) * 2 + l * 0.6) : tone(C.wood, l);
  };
  /** 널빤지: along 방향으로 긴 널이 across 방향으로 쌓인다. */
  const planks = (along: number, acr: number, x: number, y: number, tone0 = 0.54, s = seed): RGBA => {
    const board = Math.floor(acr / 5), seam = ((acr % 5) + 5) % 5 >= 4;
    return wood(tone0 + (rand(s, board) - 0.5) * 0.16 + noise2(along * 0.16, board * 3.3, s) * 0.12 - (seam ? 0.26 : 0), x, y);
  };
  const bed: Paint = (t) => {
    const x = t.x - OX;
    if (t.ny > 0.5) {
      // 짐칸 안: 벽의 윗마구리만 밝고 속은 어둡다
      const edge = Math.min(36 - Math.abs(x), 15 - Math.abs(t.z));
      return edge < 2 ? wood(0.72, x, 33) : tone(C.char, 0.55 + noise2(x * 0.3, t.z * 0.3, seed) * 0.25);
    }
    if (t.ny < -0.5) return tone(C.wood, 0.12);
    if (Math.abs(t.nx) > 0.5) return planks(t.y, t.z + 15, x, t.y, 0.5, seed + 3);
    // 옆널 세 줄과 쇠띠
    for (const sx of [-33, -1, 32]) if (Math.abs(x - sx) < 1) return tone(C.iron, 0.5 - (25 - t.y) * 0.02);
    return planks(x, 33 - t.y, x, t.y);
  };
  const seat: Paint = (t) => (Math.abs(t.ny) > 0.5 ? planks(t.z, t.x - OX, t.x - OX, 30, 0.6, seed + 1) : planks(t.y, across(t) + 15, t.x - OX, t.y + 6, 0.48, seed + 1));
  const beam = (l: number): Paint => (t) => wood(l + (rand(Math.floor(t.x / 4), Math.floor(t.z / 4), 6) - 0.5) * 0.06, t.x - OX, t.y);
  /** 바퀴. 살 사이는 그늘로 메운다. */
  const wheel = (axis: 0 | 1 | 2, c: V3, r: number, dark = 0): Paint => (t) => {
    const q = around(t, axis, c);
    if (!q.cap || q.rad > r - 1.2) return tone(C.iron, 0.48 - dark);
    if (q.rad > r - 3.2) return tone(C.wood, 0.4 - dark);
    if (q.rad < 2.4) return tone(C.iron, q.rad < 1 ? 0.82 - dark : 0.55 - dark);
    const k = (((q.ang / (Math.PI / 4)) % 1) + 1) % 1, off = Math.min(k, 1 - k) * (Math.PI / 4) * q.rad;
    return off < 0.85 ? tone(C.wood, 0.52 - dark) : tone(C.char, 0.5);
  };
  /** 포장: 천은 타서 뚫렸다. 구멍은 안팎이 같은 자리에 나도록 둘레의 각으로 정한다. */
  const cloth: Paint = (t) => {
    const x = t.x - OX, phi = Math.atan2(t.y - 38, t.z), v = clamp(1 - (t.y - 33) / 29), u = (x + 36) / 72;
    const hole = noise2(x * 0.085, phi * 2.6, seed + 9) * 0.5 + noise2(x * 0.24, phi * 7, seed + 2) * 0.22 + smooth(-10, 34, x) * 0.5 - v * 0.12;
    if (hole > 0.3) return NONE;
    if (hole > 0.18) return tone(C.char, (0.3 - hole) * 6);
    return tone(C.cloth, 0.76 - v * 0.2 - u * 0.16 + Math.sin((x + 36) * 0.285) * 0.1 + noise2(x * 0.4, phi * 9, seed) * 0.06);
  };
  const rib: Paint = (t) => tone(C.wood, 0.42 + (t.ny > 0.5 ? 0.1 : 0));
  const RW: V3 = at3(-23, 12, 0);
  const lying: V3 = [50 + OX, 1.2, 27];
  const boxes: BoxDef[] = [
    { name: "bed", bone: "body", from: at3(-36, 17, -15), to: at3(36, 33, 15), paint: bed },
    { name: "seat", bone: "body", from: at3(36, 19, -13), to: at3(44, 27, 13), paint: seat },
    { name: "seat_front", bone: "body", from: at3(44, 17, -13), to: at3(46, 31, 13), paint: seat },
    { name: "shaft", bone: "body", from: at3(46, 13.5, -1.5), to: at3(72, 16.5, 1.5), rot: [0, 0, 8], pivot: at3(46, 15, 0), paint: beam(0.4) },
    { name: "axle_rear", bone: "body", from: at3(-24.5, 10.5, -17), to: at3(-21.5, 13.5, 17), paint: beam(0.22) },
    { name: "axle_front", bone: "body", from: at3(25, 9, -17), to: at3(29, 14, 17), paint: beam(0.22) },
    { name: "under", bone: "body", from: at3(-30, 13.5, -3), to: at3(32, 17, 3), paint: beam(0.18) },
    ...prism("wheel_near", "body", 2, [RW[0], 12, 17.5], 12, 3, wheel(2, [RW[0], 12, 17.5], 12)),
    ...prism("wheel_far", "body", 2, [RW[0], 12, -17.5], 12, 3, wheel(2, [RW[0], 12, -17.5], 12, 0.12)),
    // 포장: 옆 두 장, 지붕, 모서리의 비스듬한 두 장
    { name: "cloth_s", bone: "body", from: at3(-36, 33, 14), to: at3(36, 54.5, 15), paint: cloth },
    { name: "cloth_n", bone: "body", from: at3(-36, 33, -15), to: at3(36, 54.5, -14), paint: cloth },
    { name: "cloth_top", bone: "body", from: at3(-36, 61, -8), to: at3(36, 62, 8), paint: cloth },
    { name: "cloth_se", bone: "body", from: at3(-36, 53.1, 11), to: at3(36, 63.1, 12), rot: [-45, 0, 0], pivot: at3(0, 58.1, 11.5), paint: cloth },
    { name: "cloth_ne", bone: "body", from: at3(-36, 53.1, -12), to: at3(36, 63.1, -11), rot: [45, 0, 0], pivot: at3(0, 58.1, -11.5), paint: cloth },
    // 포장의 살
    ...[-33, -11, 11, 33].flatMap((x, i): BoxDef[] => [
      { name: `rib_s${i}`, bone: "body", from: at3(x - 0.75, 33, 12.4), to: at3(x + 0.75, 55, 13.9), paint: rib },
      { name: `rib_n${i}`, bone: "body", from: at3(x - 0.75, 33, -13.9), to: at3(x + 0.75, 55, -12.4), paint: rib },
      { name: `rib_t${i}`, bone: "body", from: at3(x - 0.75, 59.4, -8.5), to: at3(x + 0.75, 60.9, 8.5), paint: rib },
    ]),
    { name: "rail_s", bone: "body", from: at3(-34, 54, 12.4), to: at3(34, 55.5, 13.9), paint: rib },
    { name: "rail_n", bone: "body", from: at3(-34, 54, -13.9), to: at3(34, 55.5, -12.4), paint: rib },
    // 빠져서 바닥에 누운 앞바퀴와 떨어진 널
    ...prism("wheel_lying", "root", 1, lying, 11, 3, wheel(1, lying, 11, 0.05)),
    { name: "plank_a", bone: "root", from: at3(18, -0.5, 19), to: at3(33, 1.2, 22), rot: [0, 14, 0], paint: (t) => tone(C.wood, t.ny > 0.5 ? 0.46 : 0.3) },
    { name: "plank_b", bone: "root", from: at3(-52, -0.5, 9), to: at3(-40, 1.2, 12), rot: [0, -18, 0], paint: (t) => tone(C.char, t.ny > 0.5 ? 0.85 : 0.5) },
  ];
  return model("wagon", boxes, [...ROOT, { name: "body", parent: "root", pivot: AXLE, rot: [0, 0, -10] }]);
}

// ---- 야영지: 천막, 잠자리, 솥걸이

/** 앞(+Z)이 트인 천막. 지붕은 비스듬한 천 두 장이고, 뒤와 앞자락은 층층이 좁아진다. */
function tent(name: string, cloth: number[], seed: number): ModelDef {
  const W = 25, H = 43, D = 24, slope = Math.hypot(W, H), deg = (Math.atan2(H, W) * 180) / Math.PI;
  const weave = (u: number, v: number, l: number): RGBA => {
    // 꿰맨 이음매와 기운 자리
    const seam = Math.abs(((u + 100) % 16) - 8) > 7.2, patch = Math.abs(u - 8) < 5 && Math.abs(v - 16) < 4.5, hem = patch && (Math.abs(u - 8) > 4 || Math.abs(v - 16) > 3.5);
    return tone(patch && !hem ? C.wood : cloth, l + (patch ? 0.02 : 0) - (seam || hem ? 0.13 : 0) + noise2(u * 0.12, v * 0.16, seed) * 0.12);
  };
  const roof: Paint = (t) => weave(t.z, (t.y / H) * slope, 0.52 + 0.3 * clamp(t.y / H));
  const side = (x: number, turn: number): BoxDef => ({ name: `roof_${x < 0 ? "w" : "e"}`, bone: "root", from: [x / 2 - slope / 2 - 1.5, H / 2 - 0.75, -D], to: [x / 2 + slope / 2 + 1.5, H / 2 + 0.75, D], rot: [0, 0, turn], paint: roof });
  const rows = 14, wall = (z: number, tag: string, gap: (y: number) => number, l: number): BoxDef[] =>
    Array.from({ length: rows }, (_, i) => {
      const y0 = (H * i) / rows, y1 = (H * (i + 1)) / rows, w = W * (1 - (y0 + y1) / 2 / H), g = gap(y0), dy = i === 0 ? SINK : 0;
      const paint: Paint = (t) => weave(t.x, t.y, (Math.sign(z) * t.nz < -0.5 ? 0.12 : l) + 0.2 * (t.y / H));
      if (g <= 0) return [{ name: `${tag}${i}`, bone: "root", from: [-w, y0 - dy, z] as V3, to: [w, y1, z + 1] as V3, paint }];
      return g >= w - 0.5 ? [] : [-1, 1].map((q): BoxDef => ({ name: `${tag}${i}${q}`, bone: "root", from: [q < 0 ? -w : g, y0 - dy, z], to: [q < 0 ? -g : w, y1, z + 1], paint }));
    }).flat();
  const pole = (z: number): BoxDef => ({ name: `pole${z}`, bone: "root", from: [-1, -SINK, z - 1], to: [1, H + 4, z + 1], paint: (t) => tone(C.wood, 0.5 + (t.y > H ? 0.15 : 0)) });
  return model(name, [
    side(-W, deg), side(W, -deg), ...wall(-D + 2, "back", () => 0, 0.42), ...wall(D - 3, "flap", (y) => 11 * (1 - y / H) + 1, 0.42), pole(-D + 1), pole(D - 1),
    { name: "ridge", bone: "root", from: [-1.2, H - 0.6, -D - 1], to: [1.2, H + 1.4, D + 1], paint: (t) => tone(cloth, 0.86 + noise2(t.z * 0.3, 0, seed) * 0.08) },
    { name: "floor", bone: "root", from: [-W + 4, -SINK, -D + 2], to: [W - 4, 0.6, D - 4], paint: (t) => tone(C.cloth, 0.16 + noise2(t.x * 0.2, t.z * 0.2, seed) * 0.06) },
  ]);
}

/** 잠자리. 머리는 -Z 쪽이다. */
function bedroll(name: string, blanket: number[], seed: number): ModelDef {
  const wool: Paint = (t) => {
    const band = t.z > 13 && t.z < 16, edge = t.z < -4.5;
    return tone(edge || band ? C.cloth : blanket, (edge ? 0.74 : band ? 0.62 : 0.5) + noise2(t.x * 0.35, t.z * 0.22, seed) * 0.14 - (Math.abs(t.nx) > 0.5 ? 0.12 : 0));
  };
  return model(name, [
    { name: "mat", bone: "root", from: [-9, -SINK, -20], to: [9, 2, 21], paint: (t) => tone(C.cloth, 0.42 + noise2(t.x * 0.3, t.z * 0.3, seed) * 0.1) },
    { name: "blanket", bone: "root", from: [-10, -1, -7], to: [10, 3.2, 22], paint: wool },
    { name: "pillow", bone: "root", from: [-6.5, 1.5, -18.5], to: [6.5, 5, -10.5], paint: (t) => tone(C.cloth, 0.78 + noise2(t.x * 0.5, t.z * 0.5, seed) * 0.1 - (Math.abs(t.ny) > 0.5 ? 0 : 0.14)) },
  ]);
}

/** 모닥불 위에 걸린 솥. */
function cookpot(): ModelDef {
  const c: V3 = [0, 17, 0], top = 43;
  const kettle: Paint = (t) => {
    const q = around(t, 1, c);
    if (q.cap) return t.ny > 0 ? (q.rad > 6.6 ? tone(C.iron, 0.62) : tone(C.mud, 0.75 + noise2(t.x * 0.5, t.z * 0.5, 4) * 0.3)) : tone(C.char, 0.4);
    return t.y > 21 ? tone(C.iron, 0.55) : tone(C.iron, 0.26 + (t.y - 12) * 0.02 + noise2(q.ang * 2, t.y * 0.4, 4) * 0.06);
  };
  const leg = (i: number): BoxDef[] => {
    // 다리 셋을 층층이 기울인다
    const a = (i * 2 * Math.PI) / 3 + 0.5, n = 8;
    return Array.from({ length: n }, (_, k) => {
      const r = 17 * (1 - (k + 0.5) / n) + 0.6, x = Math.cos(a) * r, z = Math.sin(a) * r, y = (top * k) / n;
      return { name: `leg${i}_${k}`, bone: "root", from: [x - 1.3, k ? y - 0.8 : -SINK, z - 1.3] as V3, to: [x + 1.3, y + top / n + 0.8, z + 1.3] as V3, paint: (t: Texel) => tone(C.wood, 0.44 + rand(i, Math.floor(t.y / 3)) * 0.12) };
    });
  };
  return model("cookpot", [
    ...prism("kettle", "root", 1, c, 8, 10, kettle),
    { name: "chain", bone: "root", from: [-0.7, 27, -0.7], to: [0.7, top, 0.7], paint: (t) => tone(C.iron, Math.floor(t.y) % 3 ? 0.6 : 0.3) },
    { name: "handle", bone: "root", from: [-7.6, 26, -0.7], to: [7.6, 27.4, 0.7], paint: () => tone(C.iron, 0.6) },
    { name: "handle_w", bone: "root", from: [-8, 21, -0.7], to: [-6.6, 27, 0.7], paint: () => tone(C.iron, 0.5) },
    { name: "handle_e", bone: "root", from: [6.6, 21, -0.7], to: [8, 27, 0.7], paint: () => tone(C.iron, 0.5) },
    ...[0, 1, 2].flatMap(leg),
  ]);
}

export const props: ModelDef[] = [crate("crate", 16, 16, 16, 1), crate("crate-wide", 20, 12, 14, 2), barrel(), barrel("oil"), barrel("water"), flask(), vial(), ...arms(), log(), stump(), signpost(), wagon(), tent("tent", C.cloth, 3), tent("tent-red", C.autumn, 7), bedroll("bedroll", C.leaf, 1), bedroll("bedroll-red", C.autumn, 2), cookpot()];
