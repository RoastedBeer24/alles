// 시뮬레이션이 주고받는 데이터. 나중에 네트워크로 그대로 보낼 수 있게 평범한 객체만 쓴다.

export const TICK_HZ = 30;
export const DT = 1 / TICK_HZ;

/** 아래(카메라 쪽), 위, 오른쪽, 왼쪽. */
export type Facing = 0 | 1 | 2 | 3;

/** 캐릭터마다 따로 갖는 상태. 전투 전환은 2단계에서 붙인다. */
export type Mode = "adventure" | "combat";

/** 플레이어가 매 틱 보내는 조작. mx, mz는 -1..1이고 z는 화면 아래쪽이 양수다. */
export interface InputCmd {
  mx: number;
  mz: number;
  run: boolean;
}

/** 한 번 일어나는 행동. */
export type Action = { kind: "cast"; fx: string; x: number; z: number };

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
}

export interface SimEvent {
  kind: "cast";
  tick: number;
  by: number;
  fx: string;
  x: number;
  y: number;
  z: number;
}

export interface Snapshot {
  tick: number;
  entities: EntityState[];
  /** 이 틱에 일어난 일. */
  events: SimEvent[];
}
