// 크래그모 소굴에 놓인 것들. 방의 모양은 lair.ts, 방마다의 내용은 docs/act1/lair.md에 있다.

import { rand } from "pixelfx";
import { heightAt, waterDepth, type GameMap } from "../sim/map";
import type { Planter } from "./plant";
import type { Pt } from "./shape";
import { solidFor } from "./solids";

/** 흔들다리의 윗면. */
export const BRIDGE_TOP = 0.2;

export function furnish(map: GameMap, plant: Planter, at: { bridge: { x: number; z: number; half: number }; ledge: Pt[] }): void {
  const put = (kind: string, x: number, z: number, turn = 0, variant = 0, y?: number) => plant.put(kind, x, z, variant, false, true, turn, y);
  const rock = (x: number, z: number) => map.cave!.rock.at(x, z);
  /** 선을 따라 두 칸짜리 토막을 이어 놓는다. */
  const line = (kind: string, pts: Pt[]) => pts.slice(1).forEach(([x1, z1], i) => {
    const [x0, z0] = pts[i], n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / 2));
    for (let j = 0; j < n; j++) put(kind, x0 + ((x1 - x0) * (j + 0.5)) / n, z0 + ((z1 - z0) * (j + 0.5)) / n, Math.atan2(z0 - z1, x1 - x0));
  });
  /** 부서지거나 열리면 깃발이 서는 붙박이. */
  const device = (kind: string, x: number, z: number, flag: string, turn = 0) => {
    const p = put(kind, x, z, turn)!;
    p.flag = flag;
    if (kind === "cell") p.ajar = solidFor(kind, 1, x, z, p.place)!.shape;
  };
  const fire = (x: number, z: number, glow = 1.3) => map.ambient.push({ fx: "fire/campfire", x, z, glow });

  // ---- 횃불: 불빛(cave.lamps)이 있는 자리마다 선다
  for (const l of map.cave!.lamps) {
    if (l.still || l.r > 12) continue; // 더 넓은 불빛은 모닥불이다
    put("torch", l.x, l.z);
    map.ambient.push({ fx: "alles/flame", x: l.x, z: l.z, lift: 1.2, glow: 0 });
  }

  // ---- 흔들다리와 턱의 밧줄
  const { x: bx, z: bz, half } = at.bridge, n = 9, step = (half * 2) / n;
  for (let i = 0; i < n; i++) put("hangbridge", bx, bz - half + step * (i + 0.5), Math.PI / 2, 0, BRIDGE_TOP);
  put("bridgepost", bx, bz - half - 0.1, Math.PI / 2);
  put("bridgepost", bx, bz + half + 0.1, Math.PI / 2);
  // 턱의 끝을 찾아 밧줄을 건다
  let edge = 44;
  while (heightAt(map, 68.4, edge + 0.1) > 2.6) edge += 0.1;
  put("rope", 68.4, edge + 0.35, 0, 0, heightAt(map, 68.4, edge - 0.6));

  // ---- 초병 굴
  device("drum", 84.4, 76, "drum_out", -0.35);
  line("palisade", [[69.4, 83.2], [73, 84.6]]);
  put("barrel", 68.4, 80.4);
  put("crate", 69.8, 79.4, 0.4, 1);
  put("table", 79, 76.6, 0.1);
  put("bedroll", 72.6, 76, 0.4, 1);
  put("totem", 72.2, 81.6, 0.3);
  put("bones", 82, 81.4, 0.6);

  // ---- 늑대 우리
  put("cage", 97, 69.6, 0.2);
  put("cage", 104.6, 69, -0.25);
  line("fence", [[94, 77.4], [97.4, 78.8]]);
  for (const [x, z] of [[98.6, 75.4], [104, 75.8], [101.4, 71.6], [106.6, 72]]) put("bones", x, z, x * 1.7);
  put("hay", 107.4, 74.6, 0.5);
  put("hay", 94.4, 71.6, -0.3);

  // ---- 잔치 굴
  fire(107, 44, 1.6);
  plant.put("cookpot", 107, 44, 0, false, true, 0);
  put("casks", 114.6, 38.6, -0.5);
  put("casks", 101.4, 36.4, 0.35);
  put("barrelDown", 112.4, 47.6);
  put("barrel", 115.8, 44.6);
  put("oil", 102.2, 38.6);
  put("oil", 104, 37.4);
  put("table", 110.4, 40, 0.3);
  put("log", 104, 46.2, 0.5);
  put("log", 110.6, 46.8, -0.6);
  put("crate", 116.4, 42.4, 0.2);
  for (const [x, z] of [[105.6, 48.8], [111, 43.4], [103.4, 42.4]]) put("bones", x, z, x);

  // ---- 갇힌 이들
  device("cell", 10.4, 59, "maren_out", 0.15);
  device("cell", 16.4, 57.6, "tam_out");
  put("cage", 22.4, 59.4, -0.2);
  put("water", 13.4, 58.6);
  put("sack", 19.4, 58.6);
  put("crate", 8.2, 66.4, 0.3);
  put("bones", 20.6, 66.6, 0.4);
  put("boat", 26, 77, 1.5);

  // ---- 못가
  put("boat-over", 41.4, 67.8, 0.7);
  put("barrel", 82.4, 61.4);
  put("crate", 80.6, 54.8, 0.2);
  put("rubble", 55, 71.6, 0.3);
  put("rubble", 74.4, 52, 1.4);
  for (const [x, z, v] of [[46.4, 68, 0], [45, 66.4, 1], [60.2, 52.4, 0], [62.2, 52.9, 1], [78.6, 63.8, 0], [79.8, 61.6, 1], [42.4, 57, 0], [70.6, 70.8, 1], [33.6, 60, 1], [18, 71.8, 0]]) put("glowcap", x, z, undefined, v);

  // ---- 턱 위의 단
  device("dam", 55.2, 31.6, "dam_broken");
  line("barrier", [[37, 43.4], [41, 44.4]]);
  line("barrier", [[74, 44.6], [78, 44.8]]);
  put("crate", 72.4, 43, 0.3);
  put("barrel", 46.4, 32);
  put("oil", 50, 32.4);
  put("bedroll", 86.4, 34, 0.5, 1);
  put("bedroll", 88.6, 35.4, 0.9);
  put("totem", 67.4, 29.8, 0.4);

  // ---- 부두목의 굴
  fire(20, 28, 1.2);
  put("tent", 11.4, 24, 0.5, 1);
  put("table", 24.4, 23.2, -0.1);
  put("coffer", 27, 24.6, -0.4);
  put("crate", 15.4, 20.8, 0.1, 1);
  put("crate", 17.2, 20.6, 0.3);
  put("sack", 16.4, 22.2);
  put("log", 17.2, 29.6, 0.8);
  put("bedroll", 9.6, 29, 1.2, 1);

  // ---- 우두머리의 방
  fire(82, 14, 1.5);
  put("throne", 75, 8.4);
  put("totem", 71.4, 8.8, 0.3);
  put("totem", 78.6, 8.8, -0.3);
  line("palisade", [[63, 15.4], [66.4, 16.6]]);
  put("table", 86.4, 10.4, -0.2);
  put("barrel", 91.4, 11.4);
  put("barrel", 92.4, 12.6);
  put("oil", 70.8, 18.6);
  put("tent", 66.6, 11, 0.4);
  put("log", 84.4, 16.8, -0.3);
  put("rubble", 88.4, 9.4, 0.4);
  for (const [x, z] of [[79, 11.6], [73.4, 12.4], [90, 17]]) put("bones", x, z, x);

  // ---- 빼앗은 짐
  put("coffer", 109, 16, 0.1);
  put("crate", 106, 16.4, 0.2);
  put("crate", 104.6, 17, -0.1, 1);
  put("crate", 112, 17, 0.5);
  put("crate", 113.2, 18.6, 0.2, 1);
  put("barrel", 111, 21.4);
  put("sack", 107.6, 17.2);
  put("sack", 110.4, 17.8);
  put("boat-over", 104.4, 21.6, 0.4);

  // ---- 새로 판 굴
  put("dwarfwall", 41.6, 5.6);
  put("rubble", 37.6, 9.4, 0.2);
  put("rubble", 46.6, 7.4, 1.8);
  put("barrel", 48.6, 8.4);
  put("bedroll", 36, 11, 0.6);

  // ---- 돌기둥: 벽 가까이에 군데군데 자란다
  const busy: Pt[] = [...map.props.map((p): Pt => [p.x, p.z]), ...map.ambient.map((a): Pt => [a.x, a.z])];
  for (let j = 0; j < map.h / 2.6; j++) for (let i = 0; i < map.w / 2.6; i++) {
    const x = (i + rand(i, j, 201)) * 2.6, z = (j + rand(i, j, 202)) * 2.6, s = rock(x, z);
    // 벽에서 한 칸 남짓 떨어진 곳에만. 굴의 한가운데나 남쪽 벽 앞은 비워 둔다
    if (s > -0.5 || s < -1.5 || rand(i, j, 203) > 0.34 || rock(x, z + 2.4) > 0 || waterDepth(map, x, z) > -0.05 || map.bounds.at(x, z) < 0.4 || busy.some(([a, b]) => Math.hypot(a - x, b - z) < 2.6)) continue;
    if (at.ledge.some(([a, b]) => Math.hypot(a - x, b - z) < 2) || Math.abs(x - 55.4) < 3) continue;
    plant.put("stalagmite", x, z, Math.floor(rand(i, j, 204) * 2.6), false, true);
  }
}
