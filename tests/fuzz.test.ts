import { expect, it } from "vitest";
import { MAP_IDS } from "../src/maps";
import { play } from "../tools/fuzz";

// 오래 돌리는 것은 npm run fuzz. 여기서는 맵마다 짧게 한 판만 돌려 멎는 데가 없는지 본다
it.each([...MAP_IDS])("아무렇게나 눌러도 멎지 않는다: %s", (id) => {
  expect(play(id, 7, 1500).found).toEqual([]);
}, 60000);
