// 맵 데이터와 지형 질의. 길이 1은 D&D의 5피트이고 좌표는 x가 동쪽, z가 남쪽(화면 아래), y가 높이다.
// 지형은 칸이 아니라 연속인 높이로 나타낸다: 완만한 바탕 높이에, 곡선을 따라 솟는 절벽을 더한다.

import { Field } from "./field";

export const enum Ground {
  Grass = 0,
  Dirt = 1,
  Mud = 2,
  Rock = 3,
  Water = 4,
  /** 나무 밑의 어두운 풀. */
  Forest = 5,
}

/**
 * 절벽 하나. 곡선 f = 0 을 따라 땅이 rise만큼 솟는다 (f > 0 인 쪽이 높다).
 * soft가 1에 가까운 곳에서는 벽이 사라지고 그만큼이 완만한 비탈로 펴진다. 길이 절벽을 넘는 자리다.
 */
export interface Cliff {
  /** 절벽선까지의 거리. 높은 쪽이 양수. */
  f: Field;
  /** 솟는 높이. 0이면 그 자리에는 절벽이 없다. */
  rise: Field;
  /** 비탈로 펴지는 정도 (0..1). */
  soft: Field;
}

/** 비탈이 절벽선 앞뒤로 펴지는 거리. */
export const SLOPE_REACH = 2.4;

export interface PropInst {
  kind: string;
  variant: number;
  x: number;
  z: number;
  /** 충돌 반지름. 0이면 지나갈 수 있다. */
  r: number;
  flip?: boolean;
}

export interface FxSpot {
  fx: string;
  x: number;
  z: number;
  /** 바닥에서 띄우는 높이. */
  lift?: number;
  /** 빛을 내는 정도. 0이면 조명을 달지 않는다. */
  glow?: number;
}

export interface GameMap {
  name: string;
  w: number;
  h: number;
  /** 절벽을 뺀 바탕 높이: 언덕의 굴곡과 물길의 패인 자리. */
  base: Field;
  cliffs: Cliff[];
  /** 걸어 다닐 수 있는 범위. 양수인 곳만 들어갈 수 있다. */
  bounds: Field;
  /** 수면의 높이. 바닥이 이보다 낮은 곳에 물이 찬다. 물이 없는 맵은 null. */
  waterLevel: number | null;
  props: PropInst[];
  spawn: { x: number; z: number };
  /** 항상 켜져 있는 이펙트. */
  ambient: FxSpot[];
  /** 바닥 그림을 정하는 값들. */
  paint: {
    /** 길과 다져진 땅: 양수면 흙, 0 근처가 가장자리. */
    path: Field;
    /** 큰길 중심선까지의 거리. 바퀴 자국을 그릴 때 쓴다. */
    road: Field;
    /** 숲의 짙기 (0..1). */
    forest: Field;
    /** 바위가 드러난 정도 (0..1). */
    rock: Field;
    /** 그을린 자리. */
    scorch: { x: number; z: number; r: number }[];
  };
  /** 카메라가 따라갈 수 있는 범위. */
  view: { x0: number; x1: number; z0: number; z1: number };
}

const smooth = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * 임의 지점의 바닥 높이.
 * side를 주면 절벽마다 어느 쪽 땅으로 볼지 정한다 (1: 높은 쪽, -1: 낮은 쪽, 0: 그 자리의 실제 쪽).
 * 절벽선 바로 위에서 윗단과 아랫단의 높이를 따로 구할 때 쓴다.
 */
export function heightAt(m: GameMap, x: number, z: number, side?: ArrayLike<number>): number {
  let y = m.base.at(x, z);
  for (let k = 0; k < m.cliffs.length; k++) {
    const c = m.cliffs[k], rise = c.rise.at(x, z);
    if (rise <= 0) continue;
    const f = c.f.at(x, z), r = c.soft.at(x, z), s = side ? side[k] : 0;
    const up = s > 0 || (s === 0 && f > 0) ? 1 : 0;
    y += rise * ((1 - r) * up + r * smooth((f + SLOPE_REACH) / (2 * SLOPE_REACH)));
  }
  return y;
}

/** 그 자리에서 절벽 k가 이루는 벽의 높이. 비탈로 펴진 곳은 0에 가깝다. */
export function wallHeight(c: Cliff, x: number, z: number): number {
  const rise = c.rise.at(x, z);
  return rise <= 0 ? 0 : rise * (1 - c.soft.at(x, z));
}

/** 물의 깊이. 물 밖이면 음수. */
export function waterDepth(m: GameMap, x: number, z: number): number {
  return m.waterLevel === null ? -1 : m.waterLevel - m.base.at(x, z);
}

export const inBounds = (m: GameMap, x: number, z: number) => x >= 0 && z >= 0 && x <= m.w && z <= m.h && m.bounds.at(x, z) > 0;

/** 그 자리의 바닥 종류. */
export function groundAt(m: GameMap, x: number, z: number): Ground {
  const d = waterDepth(m, x, z);
  if (d > 0.03) return Ground.Water;
  if (d > -0.1) return Ground.Mud;
  if (m.paint.path.at(x, z) > 0.1) return Ground.Dirt;
  if (m.paint.rock.at(x, z) > 0.6) return Ground.Rock;
  return m.paint.forest.at(x, z) > 0.4 ? Ground.Forest : Ground.Grass;
}
