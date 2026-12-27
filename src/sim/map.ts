// 맵 데이터와 지형 질의. 한 칸은 D&D의 5피트이고 좌표는 x가 동쪽, z가 남쪽(화면 아래), y가 높이다.

export const enum Ground {
  Grass = 0,
  Dirt = 1,
  Mud = 2,
  Rock = 3,
  Water = 4,
  /** 나무 밑의 어두운 풀. */
  Forest = 5,
}

/** 경사로가 올라가는 방향. */
export const enum Ramp {
  None = 0,
  North = 1,
  East = 2,
  West = 3,
}

export interface PropInst {
  kind: string;
  variant: number;
  x: number;
  z: number;
  /** 충돌 반지름(칸). 0이면 지나갈 수 있다. */
  r: number;
  flip?: boolean;
}

export interface FxSpot {
  fx: string;
  x: number;
  z: number;
  /** 바닥에서 띄우는 높이(칸). */
  lift?: number;
  /** 빛을 내는 정도. 0이면 조명을 달지 않는다. */
  glow?: number;
}

export interface GameMap {
  name: string;
  w: number;
  h: number;
  /** 칸마다의 높이(칸 단위). 경사로 칸은 낮은 쪽 높이를 적는다. */
  level: Float32Array;
  ramp: Uint8Array;
  /** 걸어 들어갈 수 없는 칸. */
  solid: Uint8Array;
  props: PropInst[];
  spawn: { x: number; z: number };
  /** 항상 켜져 있는 이펙트. */
  ambient: FxSpot[];
  /** 그림용: 임의 지점의 바닥 종류. 로직은 쓰지 않는다. */
  groundAt(x: number, z: number): Ground;
  /** 그림용: 길 중심선에서 옆으로 떨어진 거리(칸). 길이 없으면 큰 값. */
  roadOffset(x: number, z: number): number;
  /** 그림용: 그을린 자리. */
  scorch: { x: number; z: number; r: number }[];
  /** 카메라가 따라갈 수 있는 범위. */
  view: { x0: number; x1: number; z0: number; z1: number };
}

const idx = (m: GameMap, tx: number, tz: number) => tz * m.w + tx;
export const inMap = (m: GameMap, tx: number, tz: number) => tx >= 0 && tz >= 0 && tx < m.w && tz < m.h;

/** 칸의 네 모서리 높이: [북서, 북동, 남서, 남동]. */
export function corners(m: GameMap, tx: number, tz: number, out: number[] = [0, 0, 0, 0]): number[] {
  if (!inMap(m, tx, tz)) {
    out[0] = out[1] = out[2] = out[3] = 0;
    return out;
  }
  const i = idx(m, tx, tz), l = m.level[i], r = m.ramp[i];
  out[0] = l + (r === Ramp.North || r === Ramp.West ? 1 : 0);
  out[1] = l + (r === Ramp.North || r === Ramp.East ? 1 : 0);
  out[2] = l + (r === Ramp.West ? 1 : 0);
  out[3] = l + (r === Ramp.East ? 1 : 0);
  return out;
}

const C4 = [0, 0, 0, 0];
/** 임의 지점의 바닥 높이. */
export function heightAt(m: GameMap, x: number, z: number): number {
  const tx = Math.floor(x), tz = Math.floor(z);
  if (!inMap(m, tx, tz)) return 0;
  const i = idx(m, tx, tz);
  if (!m.ramp[i]) return m.level[i];
  corners(m, tx, tz, C4);
  const u = x - tx, v = z - tz, n = C4[0] + (C4[1] - C4[0]) * u, s = C4[2] + (C4[3] - C4[2]) * u;
  return n + (s - n) * v;
}

export function isSolid(m: GameMap, x: number, z: number): boolean {
  const tx = Math.floor(x), tz = Math.floor(z);
  return !inMap(m, tx, tz) || m.solid[idx(m, tx, tz)] === 1;
}
