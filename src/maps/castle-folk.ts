// 크래그모 성에 사는 이들, 살필 자리, 드나드는 길. 말은 src/story/castle.ts, 소품은 castle-places.ts에 있다.

import type { GameMap } from "../sim/map";

export function garrison(map: GameMap): void {
  map.foes = [];
  map.folk = [];
  map.gates = [];
}
