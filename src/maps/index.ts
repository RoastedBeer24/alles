// 오갈 수 있는 맵들. 처음 찾을 때 만들고, 한 번 만든 것은 그대로 쓴다 (월드는 맵을 고치지 않는다).

import type { GameMap } from "../sim/map";
import { createAmbushSite } from "./ambush-site";
import { createCamp } from "./camp";
import { createCastle } from "./castle";
import { createForest } from "./forest";
import { createLair } from "./lair";
import { createManor } from "./manor";
import { createMine } from "./mine";
import { createPhandalin } from "./phandalin";
import { seat } from "./seat";
import { createTor } from "./tor";
import { createWilds } from "./wilds";

const MAPS = {
  ambush: { name: "습격 현장", make: createAmbushSite },
  camp: { name: "야영지", make: createCamp },
  wilds: { name: "트라이보어 길 외곽", make: () => createWilds(), later: [["sluice_open", "low"]] },
  lair: { name: "크래그모 소굴", make: createLair },
  phandalin: { name: "판달린", make: createPhandalin },
  castle: { name: "크래그모 성", make: createCastle },
  manor: { name: "트레센다 저택 지하", make: createManor },
  forest: { name: "네버윈터 숲", make: () => createForest(), later: [["bell_tolled", "meadow"], ["village_rooted", "grove"], ["ash_loosed", "drift"]] },
  mine: { name: "파도 메아리 동굴", make: createMine },
  tor: { name: "와이번 토르 황야", make: () => createTor(), later: [["heath_burnt", "cinder"]] },
  /** 수문을 연 뒤의 같은 땅. 저장에서는 wilds와 한자리를 쓴다. */
  low: { name: "트라이보어 길 외곽", make: () => createWilds(true) },
  /** 종을 어떻게 했는지에 따라 달라진 숲. 저장에서는 forest와 한자리를 쓴다. */
  meadow: { name: "네버윈터 숲", make: () => createForest("meadow") },
  grove: { name: "네버윈터 숲", make: () => createForest("grove") },
  /** 크게 타 버린 뒤의 황야. 저장에서는 tor와 한자리를 쓴다. */
  cinder: { name: "와이번 토르 황야", make: () => createTor(true) },
  drift: { name: "네버윈터 숲", make: () => createForest("drift") },
};
export type MapId = keyof typeof MAPS;

/** 새로 떠나는 사람이 시작하는 곳. */
export const FIRST: MapId = "wilds";

export const MAP_IDS = Object.keys(MAPS) as MapId[];
export const isMap = (id: unknown): id is MapId => typeof id === "string" && Object.hasOwn(MAPS, id);
export const mapName = (id: string): string => (isMap(id) ? MAPS[id].name : "알 수 없는 곳");

/** 그사이 모습이 바뀐 땅이면 바뀐 쪽을 돌려준다. */
export function mapNow(id: MapId, flags: string[]): MapId {
  const m = MAPS[id];
  return "later" in m ? ((m.later.find(([flag]) => flags.includes(flag))?.[1] as MapId) ?? id) : id;
}

const made = new Map<MapId, GameMap>();
export function mapOf(id: MapId): GameMap {
  let m = made.get(id);
  if (!m) made.set(id, (m = seat(MAPS[id].make())));
  return m;
}
