// 전용 인물이 함께 쓰는 바탕: 얼굴, 머리통, 귀, 손, 칼, 뼈대. 머리 모양과 옷은 인물마다의 파일에 적는다.
// 텍스처는 1단위에 3픽셀, 얼굴만 4픽셀이다. 모델은 -Z를 본다.

import { type FaceColors, placeFaces } from "./faces";
import { flex, on, type Paint, pick, R, type Ramp, sculpt, strands } from "./kit";
import { heroAnims } from "./strides";
import type { BoneDef, ModelDef, V3 } from "./types";

export function figure(o: { hip: number; neck: number; skin: Ramp; hair: Ramp; face: Omit<FaceColors, "skin" | "shade"> }) {
  const H = o.hip, N = o.neck, S = sculpt(), { boxes, add, pair, bars } = S;
  const skin = (lift = 0): Paint => (t) => pick(o.skin, 0.74 + 0.1 * t.ny - 0.04 * t.nz + lift);
  const lock = strands(o.hair, N);
  /** 땋은 마디: 마디 하나가 한 블록이고, 가운데에서 갈라진다. */
  const plait: Paint = (t) => {
    const p = on(t), c = Math.abs(p.u - p.w / 2);
    return pick(o.hair, 0.52 + 0.14 * t.ny + (p.n === 1 ? 0 : p.v - c * 0.8 < 0.2 ? -0.26 : p.v - c * 0.8 > p.h - 1 ? 0.18 : 0.03));
  };
  // ---- 얼굴과 목
  for (const [w, lo, hi, back] of [[5, 3, 10, 3.8], [4.75, 2, 3, 3], [4, 1, 2, 2.2], [2.75, 0.25, 1, 1.2]]) add("head", [-w, N + lo, -4.3], [w, N + hi, back], skin(-0.06));
  const before = boxes.length, faces = placeFaces(add, N, -4.3, { ...o.face, skin: o.skin[3], shade: o.skin[2] }, boxes);
  for (const b of boxes.slice(before)) b.density = 4;
  add("body", [-1.35, N - 1.6, -1.3], [1.35, N + 0.6, 1.4], skin(-0.12));

  return {
    ...S, H, N, skin, lock, plait,
    /** 정수리와 옆, 뒤통수를 덮는 머리카락. low는 뒤통수가 내려오는 높이. */
    cap(low = 1.4, top = true) {
      add("head", [-5.1, N + 8.6, -4], [5.1, N + 10.6, 4.4], lock());
      if (top) add("head", [-4.3, N + 10.6, -3.3], [4.3, N + 11.6, 3.8], lock(0.04)), add("head", [-3, N + 11.6, -2.2], [3, N + 12.2, 2.8], lock(0.08));
      pair("head", [4.6, N + 6, -3.2], [5.7, N + 9.4, 4.2], lock());
      add("head", [-5, N + low, 3], [5, N + 9.4, 4.8], lock(-0.02));
    },
    /** 앞머리 가닥: [자리, 끝의 높이, 기운 각도]. 끝으로 갈수록 뾰족하다. */
    bangs(list: readonly (readonly [number, number, number])[]) {
      list.forEach(([x, low, a], i) => {
        const z = -5.05 + (i % 2) * 0.12, piv: V3 = [x, N + 10, -4.5];
        add("head", [x - 0.95, N + 7.9, z], [x + 0.95, N + 10.4, z + 1.1], lock(0.05), [0, 0, a], piv);
        add("head", [x - 0.65, N + low + 0.7, z + 0.04], [x + 0.65, N + Math.max(8, low + 0.9), z + 0.9], lock(0.1), [0, 0, a], piv);
        add("head", [x - 0.32, N + low - 0.1, z + 0.08], [x + 0.32, N + low + 0.8, z + 0.8], lock(0.17), [0, 0, a], piv);
      });
    },
    ears(long: boolean | "round") {
      if (long === "round") {
        // 사람의 귀
        pair("head", [4.9, N + 3.5, -1], [6, N + 6.1, 0.9], skin());
        pair("head", [5.2, N + 4, -1.12], [5.9, N + 5.5, -0.9], skin(-0.2));
      } else if (long) {
        bars("head", [4.6, N + 4.1, -0.6], [7.8, N + 5.2, 1], 0.75, 2.1, skin());
        bars("head", [7.2, N + 5, 0.7], [9.8, N + 6.1, 2.1], 0.6, 1.4, skin(0.03));
        bars("head", [9.4, N + 5.9, 1.8], [11.2, N + 6.8, 2.8], 0.45, 0.7, skin(0.08));
      } else {
        bars("head", [4.6, N + 4.1, -0.5], [7, N + 5.2, 0.8], 0.7, 1.9, skin());
        bars("head", [6.4, N + 5, 0.4], [8, N + 5.9, 1.3], 0.5, 1, skin(0.05));
      }
    },
    /** 손: 손바닥과 손가락 셋, 엄지. */
    hands(paint: (lift?: number) => Paint = skin) {
      pair("foreR", [4.5, H, -0.75], [5.8, H + 1.6, 0.75], paint());
      for (const z of [-0.5, 0, 0.5]) pair("foreR", [5.2, H - 0.8, z - 0.24], [5.8, H + 0.1, z + 0.24], paint(0.04));
      pair("foreR", [4.25, H - 0.2, -0.95], [4.75, H + 0.9, -0.4], paint(0.04));
    },
    /** 칼날. 손에 쥔 자리에서 앞으로 뻗는다. */
    blade(len: number, half: number) {
      const X = 5.2, G = H + 0.7, edge: Paint = (t) => R.steel[t.fy > 0.8 || t.fy < 0.2 ? 5 : (t.z * 2 + t.y * 2) % 7 > -1.5 ? 4 : 3];
      add("blade", [X - 0.32, G - half, -len], [X + 0.32, G + half, -2.4], edge);
      add("blade", [X - 0.27, G - half * 0.64, -len - 1.4], [X + 0.27, G + half * 0.64, -len], edge);
      add("blade", [X - 0.22, G - half * 0.32, -len - 2.4], [X + 0.22, G + half * 0.32, -len - 1.4], () => R.steel[5]);
      return { X, G };
    },
    /** 모델을 마무리한다. extra는 그 인물만의 흔들리는 마디(머리카락, 망토, 꼬리). */
    done(name: string, extra: BoneDef[]): ModelDef {
      const knee = H * 0.53, bones: BoneDef[] = [
        { name: "root", pivot: [0, 0, 0] },
        { name: "tumble", parent: "root", pivot: [0, 15, 0] },
        { name: "body", parent: "tumble", pivot: [0, H, 0] },
        { name: "head", parent: "body", pivot: [0, N, 0] },
        ...faces.map((f): BoneDef => ({ name: f, parent: "head", pivot: [0, N, 0] })),
        { name: "armR", parent: "body", pivot: [5.2, N - 1.4, 0] },
        { name: "armL", parent: "body", pivot: [-5.2, N - 1.4, 0] },
        { name: "foreR", parent: "armR", pivot: [5.2, N - 5.7, 0.3] },
        { name: "foreL", parent: "armL", pivot: [-5.2, N - 5.7, 0.3] },
        { name: "blade", parent: "foreR", pivot: [5.2, H + 0.7, 0] },
        { name: "hilt", parent: "body", pivot: [0, H, 0] },
        { name: "legR", parent: "tumble", pivot: [1.8, H, 0] },
        { name: "legL", parent: "tumble", pivot: [-1.8, H, 0] },
        { name: "shinR", parent: "legR", pivot: [1.8, knee, 0] },
        { name: "shinL", parent: "legL", pivot: [-1.8, knee, 0] },
        ...extra,
      ];
      return { name, bones, boxes, anims: heroAnims.map(flex(bones)), density: 3 };
    },
  };
}
