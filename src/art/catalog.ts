// 맵이 이름으로 부르는 소품 목록. 종류마다 생김새가 다른 변형을 여러 개 둔다.

import type { Sprite } from "./pix";
import * as P from "./props";

export interface PropDef {
  variants: Sprite[];
  /** 바람에 흔들리는 폭(픽셀). 꼭대기가 이만큼 좌우로 움직인다. */
  sway: number;
  /** 발목 높이의 낮은 것. 캐릭터를 가려도 가린 것으로 치지 않는다 (비쳐 보이게 하지 않는다). */
  low?: boolean;
}

export function buildCatalog(): Record<string, PropDef> {
  return {
    broadleaf: { variants: [1, 2, 3, 4].map((s) => P.broadleaf(s)), sway: 2 },
    autumn: { variants: [5, 6, 7, 8].map((s) => P.broadleaf(s, true)), sway: 2 },
    pine: { variants: [1, 2, 3, 4].map((s) => P.pine(s)), sway: 1.5 },
    bush: { variants: [P.bush(1), P.bush(2, true), P.bush(3)], sway: 1 },
    tuft: { variants: [P.tuft(1, 0), P.tuft(2, 0), P.tuft(3, 0), P.tuft(4, 0), P.tuft(5, 1), P.tuft(6, 1), P.tuft(7, 2), P.tuft(8, 2)], sway: 1, low: true },
    reed: { variants: [P.reed(1), P.reed(2), P.reed(3)], sway: 1.5, low: true },
    rock: { variants: [P.rock(1, 30, true), P.rock(2, 38), P.rock(3, 26, true), P.rock(4, 18), P.rock(5, 12)], sway: 0 },
    stump: { variants: [P.stump(1)], sway: 0 },
    log: { variants: [P.log(1)], sway: 0 },
    crate: { variants: [P.crate(1), P.crate(2)], sway: 0 },
    barrel: { variants: [P.barrel(1)], sway: 0 },
    barrelDown: { variants: [P.barrel(2, true)], sway: 0 },
    sack: { variants: [P.sack(1), P.sack(2)], sway: 0 },
    arrow: { variants: [1, 2, 3, 4].map((s) => P.arrow(s)), sway: 0, low: true },
    debris: { variants: [P.debris(1)], sway: 0, low: true },
    signpost: { variants: [P.signpost()], sway: 0 },
    wagon: { variants: [P.wagon(1)], sway: 0 },
  };
}
