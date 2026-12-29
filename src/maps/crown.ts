// 굴의 바위 윗면. 북쪽에 바닥이 있으면 거기서 멀어질수록 높아진다.
// 카메라가 북쪽만 보므로, 방의 남쪽을 막는 바위는 낮게 깎아 안이 들여다보이게 한다.

import { Field } from "../sim/field";

/** 벽이 바닥에서 솟은 높이와, 남쪽을 막는 바위의 가장자리 높이, 거기서 남쪽으로 갈수록 높아지는 정도. */
export const WALL = 3.1, RIM = 0.55, RAMP = 0.52;

/** rock이 양수인 곳의 윗면 높이. ground는 그 자리의 바닥, rough는 윗면의 굴곡이고, 옆으로 blur칸만큼 고른다. */
export function crownOf(rock: Field, ground: (x: number, z: number) => number, rough: (x: number, z: number, n: number) => number, blur: number): Field {
  const { w: W, h: H } = rock, crown = new Field(W, H), C = crown.cols;
  for (let i = 0; i < C; i++) {
    let run = 1e3, y = 0;
    for (let j = 0; j < crown.rows; j++) {
      const n = j * C + i, x = i * 0.5, z = j * 0.5, g = ground(x, z);
      if (rock.data[n] <= 0) (run = 0), (y = g), (crown.data[n] = NaN);
      else (run += 0.5), (crown.data[n] = Math.max(g + RIM, Math.min(g + WALL + rough(x, z, n), y + RIM + RAMP * run)));
    }
  }
  // 바닥 쪽에는 곁에 있는 바위의 높이를 두어 칸 번져 둔다. 벽선에서 읽는 값이 바위 쪽과 같아야 벽이 제 높이로 선다
  for (let pass = 0; pass < 4; pass++) {
    const was = crown.data.slice();
    for (let n = 0; n < was.length; n++) {
      if (!Number.isNaN(was[n])) continue;
      let t = 0, k = 0;
      for (const d of [-1, 1, -C, C, -C - 1, -C + 1, C - 1, C + 1]) if (was[n + d] > -99) (t += was[n + d]), k++;
      if (k) crown.data[n] = t / k;
    }
  }
  for (let n = 0; n < crown.data.length; n++) if (Number.isNaN(crown.data[n])) crown.data[n] = ground((n % C) * 0.5, Math.floor(n / C) * 0.5) + RIM;
  // 줄마다 따로 구했으므로 옆으로 고른다
  return Field.from(W, H, (x, z) => {
    let t = 0, k = 0;
    for (let d = -blur; d <= blur; d++) {
      const i = Math.round(x / 0.5) + d, j = Math.round(z / 0.5);
      if (i < 0 || i >= C) continue;
      const w = blur + 1 - Math.abs(d);
      (t += crown.data[j * C + i] * w), (k += w);
    }
    return t / k;
  });
}
