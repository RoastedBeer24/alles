// 맵이 이름으로 부르는 소품 가운데 납작한 그림으로 세우는 것들. 종류마다 생김새가 다른 변형을 여러 개 둔다.
// 상자, 통, 통나무, 그루터기, 이정표, 마차와 나무, 덤불, 바위는 블록형 3D 모델이다
// (src/render/prop-models.ts, nature-models.ts).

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
    tuft: { variants: [P.tuft(1, 0), P.tuft(2, 0), P.tuft(3, 0), P.tuft(4, 0), P.tuft(5, 1), P.tuft(6, 1), P.tuft(7, 2), P.tuft(8, 2), P.tuft(9, 0, true), P.tuft(10, 0, true), P.tuft(11, 1, true)], sway: 1, low: true },
    straw: { variants: [P.straw(1), P.straw(2), P.straw(3), P.straw(4), P.heather(1), P.heather(2), P.heather(3), P.stubble(1), P.stubble(2)], sway: 1.5, low: true },
    reed: { variants: [P.reed(1), P.reed(2), P.reed(3)], sway: 1.5, low: true },
    sack: { variants: [P.sack(1), P.sack(2)], sway: 0 },
    arrow: { variants: [1, 2, 3, 4].map((s) => P.arrow(s)), sway: 0, low: true },
    debris: { variants: [P.debris(1)], sway: 0, low: true },
  };
}
