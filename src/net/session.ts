// 세션: 화면 쪽이 월드와 이야기하는 유일한 창구.
// 월드를 직접 돌리는 HostSession(여기)과, 남의 판에 들어가 스냅샷을 받아 보는 GuestSession(guest.ts)이 있다.

import type { Hero } from "../sim/hero";
import type { GameMap } from "../sim/map";
import { DT, type Action, type InputCmd, type Snapshot } from "../sim/types";
import { restful, restore, type Save, saveOf } from "../sim/save";
import { World } from "../sim/world";

export interface Session {
  readonly map: GameMap;
  /** 이 브라우저가 조종하는 캐릭터. 일행 사이에서 옮겨 다닐 수 있다. */
  readonly playerId: number;
  sendInput(cmd: InputCmd): void;
  sendAction(a: Action): void;
  /** 실제 시간을 흘려보낸다. 틱이 돌 때마다 onSnapshot이 불린다. */
  advance(seconds: number): void;
  /** 설정을 여는 동안 멈춘다. 혼자 할 때만 쓴다. */
  paused: boolean;
  /** 마지막 스냅샷에서 다음 틱까지 얼마나 왔는지 (0..1). 화면 보간에 쓴다. */
  readonly alpha: number;
  onSnapshot: (s: Snapshot) => void;
}

/** 호스트: 이 브라우저가 월드를 돌린다. */
export class HostSession implements Session {
  readonly world: World;
  playerId: number;
  onSnapshot: (s: Snapshot) => void = () => {};
  private acc = 0;
  paused = false;

  /** save가 있으면 거기서 잇는다. hero의 이름과 외형은 그 뒤에 고친 것일 수 있어 hero를 따른다. own은 이 사람의 열쇠. */
  constructor(readonly map: GameMap, hero?: Hero, save?: Save | null, readonly own = "") {
    this.world = new World(map);
    this.playerId = save ? restore(this.world, save, hero && { name: hero.name, looks: hero.looks }) : this.world.addPlayer(hero);
  }

  /** 지금까지의 진행. 싸우거나 이야기하는 중이라 적을 수 없으면 null. */
  save(): Save | null {
    return restful(this.world) ? saveOf(this.world, this.playerId, this.own) : null;
  }

  sendInput(cmd: InputCmd): void {
    this.world.setInput(this.playerId, cmd);
  }

  sendAction(a: Action): void {
    this.world.act(this.playerId, a);
  }

  advance(seconds: number): void {
    if (this.paused) return;
    // 탭이 멈췄다 돌아와도 한꺼번에 몰아서 돌리지 않는다
    this.acc = Math.min(this.acc + seconds, DT * 5);
    while (this.acc >= DT) {
      this.acc -= DT;
      this.world.step();
      const s = this.world.snapshot();
      for (const ev of s.events) if (ev.kind === "control" && ev.by === this.playerId) this.playerId = ev.to;
      this.onSnapshot(s);
    }
  }

  get alpha(): number {
    return this.acc / DT;
  }
}
