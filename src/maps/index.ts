// 오갈 수 있는 맵들. 처음 찾을 때 만들고, 한 번 만든 것은 그대로 쓴다 (월드는 맵을 고치지 않는다).

import type { GameMap } from "../sim/map";
import { createAmbushSite } from "./ambush-site";
import { createCamp } from "./camp";
import { createWilds } from "./wilds";

const MAPS = {
  ambush: { name: "습격 현장", make: createAmbushSite },
  camp: { name: "야영지", make: createCamp },
  wilds: { name: "트라이보어 길 외곽", make: createWilds },
};
export type MapId = keyof typeof MAPS;

/** 새로 떠나는 사람이 시작하는 곳. */
export const FIRST: MapId = "ambush";

export const MAP_IDS = Object.keys(MAPS) as MapId[];
export const isMap = (id: unknown): id is MapId => typeof id === "string" && Object.hasOwn(MAPS, id);
export const mapName = (id: string): string => (isMap(id) ? MAPS[id].name : "알 수 없는 곳");

const made = new Map<MapId, GameMap>();
export function mapOf(id: MapId): GameMap {
  let m = made.get(id);
  if (!m) made.set(id, (m = MAPS[id].make()));
  return m;
}
