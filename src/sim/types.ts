// 시뮬레이션이 주고받는 데이터. 나중에 네트워크로 그대로 보낼 수 있게 평범한 객체만 쓴다.

export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;

/** 아래(카메라 쪽), 위, 오른쪽, 왼쪽. */
export type Facing = 0 | 1 | 2 | 3;

/** 캐릭터마다 따로 갖는 상태. 전투 전환은 2단계에서 붙인다. */
export type Mode = "adventure" | "combat";

/** 플레이어가 매 틱 보내는 조작. 점프와 구르기는 누르는 순간의 행동(Action)으로 따로 보낸다.
 *  mx, mz는 -1..1이고 z는 화면 아래쪽이 양수다. */
export interface InputCmd {
  mx: number;
  mz: number;
  run: boolean;
}

/** 한 번 일어나는 행동. */
export type Action = { kind: "cast"; fx: string; x: number; z: number } | { kind: "jump" } | { kind: "roll" };

export interface EntityState {
  id: number;
  kind: "player";
  x: number;
  y: number;
  z: number;
  facing: Facing;
  /** 초당 이동한 칸 수. 0이면 서 있다. */
  speed: number;
  mode: Mode;
  /** 지금 하고 있는 동작. jump는 발이 땅에서 떨어져 있는 동안(뛰었든 떨어지든)이다. */
  act: "none" | "jump" | "roll";
  /** 동작의 진행. roll은 0..1, jump는 오르는 중 0, 내려오는 중 1. */
  actT: number;
  /** 구르는 동안 공격을 피하는 순간. 전투 단계에서 쓴다. */
  safe: boolean;
  /** 물건 위에 올라서 있을 때, 그 물건의 그림보다 앞에 그려지려면 카메라 쪽으로 당겨야 하는 거리. */
  front: number;
}

export type SimEvent =
  | { kind: "cast"; tick: number; by: number; fx: string; x: number; y: number; z: number }
  | { kind: "jump" | "roll"; tick: number; by: number; x: number; y: number; z: number }
  /** drop은 떨어진 높이. hard면 다칠 만큼 높았다. wet이면 물에 떨어졌다. */
  | { kind: "land"; tick: number; by: number; x: number; y: number; z: number; drop: number; hard: boolean; wet: boolean };

export interface Snapshot {
  tick: number;
  entities: EntityState[];
  /** 이 틱에 일어난 일. */
  events: SimEvent[];
}
