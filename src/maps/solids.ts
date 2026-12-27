// 소품이 부딪히는 모양. 그림(src/art/props.ts)의 밑동이나 3D 모델(src/art/model/props.ts)의 크기에 맞춘 값이다.
// 맵에 적는 자리는 밑동의 맨 앞(카메라 쪽)이므로, 부딪히는 모양의 가운데는 그보다 조금 뒤(북쪽)에 둔다.
// 고치면 `npm run shot -- solid`로 겹쳐 그려서 확인한다.

import type { Solid } from "../sim/map";

/** [가운데 선분의 절반 길이, 반지름, 윗면 높이(0이면 넘을 수 없다), 뒤로 물리는 거리, 옆으로 치우친 거리] */
type Row = [hw: number, r: number, top: number, back: number, dx?: number];

/** 바위는 변형마다 크기가 다르다 (그림의 너비 30, 38, 26, 18, 12픽셀). 맨 끝의 조약돌은 밟고 지나간다. */
const ROCKS: (Row | null)[] = [
  [0.19, 0.28, 0.4, 0.25],
  [0.24, 0.35, 0.5, 0.31],
  [0.16, 0.25, 0.34, 0.22],
  [0.11, 0.17, 0.24, 0.15],
  null,
];

/** 변형마다 크기가 다르면 줄을 여러 개 적는다. */
const TABLE: Record<string, Row | Row[]> = {
  broadleaf: [0, 0.2, 0, 0.14],
  autumn: [0, 0.2, 0, 0.14],
  pine: [0, 0.17, 0, 0.12],
  sack: [0, 0.2, 0.35, 0.15],
  // 아래는 3D 모델이다. 모델의 가운데가 곧 부딪히는 모양의 가운데다.
  stump: [0, 0.21, 0.31, 0.17],
  log: [0.4, 0.15, 0.28, 0.13],
  crate: [
    [0.03, 0.23, 0.5, 0.16],
    [0.1, 0.21, 0.375, 0.16],
  ],
  barrel: [0, 0.2, 0.625, 0.17],
  barrelDown: [0.12, 0.2, 0.4, 0.15],
  signpost: [0, 0.1, 0, 0.05],
  wagon: [0.75, 0.55, 0, 0.64, 0.4],
};

export function solidFor(kind: string, variant: number, x: number, z: number, flip: boolean): Solid | undefined {
  const rows = kind === "rock" ? ROCKS : TABLE[kind];
  const row = rows && Array.isArray(rows[0]) ? (rows as (Row | null)[])[variant % rows.length] : (rows as Row | undefined);
  if (!row) return undefined;
  const [hw, r, top, back, dx = 0] = row;
  return { x: x + (flip ? -dx : dx), z: z - back, hw, r, top };
}
