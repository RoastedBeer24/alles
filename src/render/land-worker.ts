// 땅 조각을 만드는 일꾼. 처음에 맵의 값을 한 번 받아 두고, 그 뒤로는 달라는 조각만 만들어 돌려준다.

import type { Soil } from "../art/ground";
import type { Box } from "../sim/field";
import { pieceOf, revive } from "./land";

let soil: Soil | null = null;
self.onmessage = (e: MessageEvent<{ soil?: Soil; box?: Box }>) => {
  if (e.data.soil) soil = revive(e.data.soil);
  if (!e.data.box || !soil) return;
  const p = pieceOf(soil, e.data.box);
  (self as unknown as Worker).postMessage(p, [p.pix.buffer, p.top.pos.buffer, p.top.uv.buffer, p.top.nor.buffer, p.water.pos.buffer, p.water.uv.buffer, p.water.nor.buffer]);
};
