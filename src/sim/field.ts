// 맵 위에 펼친 수치 격자. 반 칸 간격으로 값을 적어 두고 그 사이는 부드럽게 이어서 읽는다.
// 높이, 절벽선까지의 거리, 길의 범위처럼 "어디서나 값이 있는 것"을 모두 이걸로 나타낸다.
// 격자는 저장 방식일 뿐이다. 읽을 때는 연속이라서 지형이 칸 모양으로 끊기지 않는다.

/** 격자 간격(칸). 지형 메시도 같은 간격으로 짜서, 보이는 모양과 로직의 모양이 일치한다. */
export const STEP = 0.5;

/** 땅 위의 네모난 범위 (칸). */
export interface Box {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

export class Field {
  readonly cols: number;
  readonly rows: number;
  readonly data: Float32Array;
  /** z를 가로지르는 금. 금마다 그 남쪽에서 읽는 값을 따로 적어, 값이 턱에서 비스듬히 이어지지 않고 딱 끊긴다. */
  cuts?: { z: number; data: Float32Array }[];

  /** 왼쪽 위 모서리가 (x0, z0)인 w × h칸. 넓은 맵에서는 암벽처럼 한구석에만 있는 값을 그 둘레에만 적어 둔다. */
  constructor(readonly w: number, readonly h: number, readonly x0 = 0, readonly z0 = 0) {
    this.cols = Math.round(w / STEP) + 1;
    this.rows = Math.round(h / STEP) + 1;
    this.data = new Float32Array(this.cols * this.rows);
  }

  static from(w: number, h: number, fn: (x: number, z: number) => number): Field {
    const f = new Field(w, h);
    for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) f.data[j * f.cols + i] = fn(i * STEP, j * STEP);
    return f;
  }

  /** box를 덮는 만큼만 적는다. 모서리를 격자에 맞춰, 온 맵에 적은 것과 같은 자리에서 같은 값을 읽는다. */
  static over(box: Box, fn: (x: number, z: number) => number): Field {
    const x0 = Math.floor(box.x0 / STEP) * STEP, z0 = Math.floor(box.z0 / STEP) * STEP;
    const f = new Field(Math.ceil(box.x1 / STEP) * STEP - x0, Math.ceil(box.z1 / STEP) * STEP - z0, x0, z0);
    for (let j = 0; j < f.rows; j++) for (let i = 0; i < f.cols; i++) f.data[j * f.cols + i] = fn(x0 + i * STEP, z0 + j * STEP);
    return f;
  }

  static constant(w: number, h: number, v: number): Field {
    const f = new Field(w, h);
    f.data.fill(v);
    return f;
  }

  /** z의 금마다 끊긴 값. fn의 셋째 값은 북쪽에서 센 토막의 번호다. */
  static cut(w: number, h: number, at: number[], fn: (x: number, z: number, part: number) => number): Field {
    const f = Field.from(w, h, (x, z) => fn(x, z, 0));
    f.cuts = at.map((z, i) => ({ z, data: Field.from(w, h, (x, zz) => fn(x, zz, i + 1)).data }));
    return f;
  }

  /** 임의 지점의 값. 범위 밖은 가장자리 값을 그대로 쓴다. */
  at(x: number, z: number): number {
    let gx = (x - this.x0) / STEP, gz = (z - this.z0) / STEP;
    const mx = this.cols - 1, mz = this.rows - 1;
    gx = gx < 0 ? 0 : gx > mx ? mx : gx;
    gz = gz < 0 ? 0 : gz > mz ? mz : gz;
    let i = Math.floor(gx), j = Math.floor(gz);
    if (i >= mx) i = mx - 1;
    if (j >= mz) j = mz - 1;
    const u = gx - i, v = gz - j, k = j * this.cols + i;
    let d = this.data;
    if (this.cuts) for (const c of this.cuts) if (z > c.z) d = c.data;
    const a = d[k] + (d[k + 1] - d[k]) * u, b = d[k + this.cols] + (d[k + this.cols + 1] - d[k + this.cols]) * u;
    return a + (b - a) * v;
  }
}
