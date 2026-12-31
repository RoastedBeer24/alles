// 맵의 가장자리를 두른다. 보이지 않는 벽을 두지 않는다: 걸어갈 수 있어 보이는 끝마다 지나지 못하는 까닭이 눈에 보여야 한다.
// 깊은 물, 암벽, 굴의 바위처럼 이미 까닭이 있는 자리와 문(gates)의 앞은 비워 둔다. 소품의 번호가 밀리지 않게 맨 마지막에 부른다.

import { rand } from "pixelfx";
import { noise2 } from "../sim/noise";
import { heightAt, type GameMap, solidTop, wallHeight, waterDepth } from "../sim/map";
import type { Planter } from "./plant";

/** 살아 있는 숲, 재에 묻힌 땅, 바위가 많은 땅. */
const KINDS = { wood: ["thicket", 3], ash: ["ashbank", 2], stone: ["crag", 2], fallen: ["windfall", 2] } as const;
/** 가장자리를 막는 것들 (이름). 시험과 내레이션도 이 목록을 본다. */
export const HEM: string[] = Object.values(KINDS).map(([k]) => k);
/** 이웃한 둘 사이의 간격과, 이만큼 비면 하나를 더 끼우는 거리 (칸). */
const STEP = 2.5, GAP = 1.5;

/** (x, z)에서 바깥(ox, oz)으로 나가지 못하는 까닭이 이미 보이는가. */
export function plain(m: GameMap, x: number, z: number, ox: number, oz: number): boolean {
  if (m.gates?.some((g) => g.r > 0 && Math.hypot(g.x - x, g.z - z) < g.r + 1.4)) return true;
  for (let d = 0.5; d <= 2.6; d += 0.5) {
    const px = x + ox * d, pz = z + oz * d;
    if (px < 1 || pz < 1 || px > m.w - 1 || pz > m.h - 1) return false;
    if (waterDepth(m, px, pz) > 0.3 || (m.cave && m.cave.rock.at(px, pz) > -0.1)) return true;
    // 암벽의 위든 밑이든, 벽이 보이면 된다
    if (m.cliffs.some((c) => wallHeight(c, px, pz) > 0.9 && c.f.at(px, pz) > 0 !== c.f.at(x, z) > 0)) return true;
  }
  return false;
}

/** 걸을 수 있는 땅의 끝을 따라 고르게 뽑은 점과 바깥 방향. */
export function brim(m: GameMap, cell = 0.5): { x: number; z: number; ox: number; oz: number }[] {
  const out: { x: number; z: number; ox: number; oz: number }[] = [], b = m.bounds;
  for (let j = 1; j * cell < m.h; j++)
    for (let i = 1; i * cell < m.w; i++) {
      const x = i * cell, z = j * cell, v = b.at(x, z);
      if (v <= 0 || v > cell * 2.5) continue;
      if (b.at(x + cell, z) > 0 && b.at(x - cell, z) > 0 && b.at(x, z + cell) > 0 && b.at(x, z - cell) > 0) continue;
      const gx = b.at(x - 0.6, z) - b.at(x + 0.6, z), gz = b.at(x, z - 0.6) - b.at(x, z + 0.6), l = Math.hypot(gx, gz);
      if (l > 1e-4) out.push({ x, z, ox: gx / l, oz: gz / l });
    }
  return out;
}

/** 바깥에 심어 둔 것들과 겹쳐도 좋다: 우거진 숲이 그렇다. */
export function hem(m: GameMap, plant: Planter, rocky: (x: number, z: number) => number = () => 0): void {
  const bare = brim(m).filter((p) => !plain(m, p.x, p.z, p.ox, p.oz)), walls = m.props.filter((p) => p.solid?.shape.tall && !p.loose && !p.if && !p.not && p.solid.shape.reach > 0.9), set: { x: number; z: number }[] = [];
  const near = (x: number, z: number, r: number) => set.some((s) => (s.x - x) ** 2 + (s.z - z) ** 2 < r * r);
  const place = (p: { x: number; z: number; ox: number; oz: number }) => {
    // 담이나 벼랑 끝에 이미 막혀 있다
    if (walls.some((w) => Math.hypot(w.x - p.x, w.z - p.z) < 5 && [0.2, 0.7].some((d) => solidTop(w.solid!, p.x + p.ox * d, p.z + p.oz * d) > 0.9))) return;
    set.push(p);
    const x = p.x + p.ox * 0.75, z = p.z + p.oz * 0.75, k = Math.round(p.x * 2), n = Math.round(p.z * 2), r = rand(k, n, 401);
    const what = (m.paint.ash?.at(p.x, p.z) ?? 0) > 0.45 ? KINDS.ash : rocky(p.x, p.z) + 0.3 * noise2(x * 0.09, z * 0.09, 402) > 0.4 + r * 0.3 ? KINDS.stone : r < 0.07 ? KINDS.fallen : KINDS.wood;
    // 긴 쪽을 가장자리에 나란히 둔다. 고르게 늘어서지 않게 조금씩 비튼다
    const turn = Math.atan2(p.ox, p.oz) + (rand(k, n, 403) - 0.5) * 0.5 + (rand(k, n, 404) < 0.5 ? Math.PI : 0);
    plant.put(what[0], x, z, Math.floor(rand(k, n, 405) * what[1]), false, true, turn, heightAt(m, x, z) - 0.06 - r * 0.1);
  };
  for (const p of bare) if (!near(p.x, p.z, STEP)) place(p);
  for (const p of bare) if (!near(p.x, p.z, GAP)) place(p);
}
