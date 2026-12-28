// 전투 동작. 주인공과 고블린이 같은 뼈 이름을 쓰므로 함께 쓴다.
// 공격 동작의 길이와 닿는 순간은 src/sim/rules.ts에서 읽는다. 그림과 판정이 어긋나지 않게 하기 위해서다.
//
// 팔은 먼저 앞으로 들리고(x) 그다음 세로축으로 돈다(y): y가 양수면 모델의 왼쪽으로 휘두른다.
// 무기는 쉴 때 앞을 가리킨다. 무기의 x를 -90으로 하면 팔과 한 줄이 되어 팔이 가는 쪽으로 뻗는다.

import { STATS } from "../../sim/rules";
import { TICK_HZ } from "../../sim/types";
import type { AnimDef, Key } from "./types";

/** 동작의 한 마디: 어느 뼈가 그 순간 어떤 각도인가. */
type Pose = [number, Record<string, [number, number, number]>];

/** 자세를 차례로 적으면 뼈마다의 키프레임으로 바꾼다. */
export function poses(name: string, length: number, loop: AnimDef["loop"], list: Pose[], pos: Record<string, Key[]> = {}): AnimDef {
  const tracks: AnimDef["tracks"] = {};
  for (const [t, p] of list) for (const [bone, r] of Object.entries(p)) ((tracks[bone] ??= {}).rot ??= []).push([t, ...r]);
  for (const [bone, k] of Object.entries(pos)) (tracks[bone] ??= {}).pos = k;
  return { name, length, loop, tracks };
}

export function fightMoves(o: { weapon: "sword" | "scimitar" | "bow" | "cleaver"; lie: number }): AnimDef[] {
  const guard: AnimDef =
    o.weapon === "bow"
      ? poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { armL: [48 + (i % 2) * 4, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0], legR: [-12, 0, 0], legL: [12, 0, 0] }]))
      : poses("guard", 1.2, "loop", [0, 0.6, 1.2].map((t, i) => [t, { armR: [38 + (i % 2) * 5, -8, 8], armL: [22 + (i % 2) * 4, 0, -14], blade: [8, 18, 0], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }]), {
          tumble: [[0, 0, -0.7, 0], [0.6, 0, -1.2, 0], [1.2, 0, -0.7, 0]],
        });
  const hurt = poses("hurt", 0.33, "hold", [
    [0, { body: [0, 0, 0], head: [0, 0, 0], armR: [20, 0, 8], armL: [20, 0, -8] }],
    [0.07, { body: [22, 10, 0], head: [16, 0, 0], armR: [35, 0, 40], armL: [35, 0, -40] }],
    [0.33, { body: [0, 0, 0], head: [0, 0, 0], armR: [20, 0, 8], armL: [20, 0, -8] }],
  ]);
  const down = poses("down", 0.47, "hold", [
    [0, { tumble: [0, 0, 0], armR: [20, 0, 10], armL: [20, 0, -10], legR: [0, 0, 0], legL: [0, 0, 0], head: [0, 0, 0], blade: [0, 0, 0] }],
    [0.3, { tumble: [78, 0, 0], armR: [60, 0, 60], armL: [60, 0, -60], legR: [30, 0, 0], legL: [14, 0, 0], head: [-14, 0, 0], blade: [-60, 0, 0] }],
    [0.47, { tumble: [88, 0, 0], armR: [6, 0, 74], armL: [6, 0, -58], legR: [4, 0, 6], legL: [0, 0, -5], head: [0, 18, 0], blade: [-92, 0, 0] }],
  ], { tumble: [[0, 0, 0, 0], [0.3, 0, -o.lie * 0.8, 3], [0.47, 0, -o.lie, 4]] });

  if (o.weapon === "sword") {
    const [b1, , b3] = STATS.player.blows, L = b1.len / TICK_HZ, H = b1.hit / TICK_HZ, L3 = b3.len / TICK_HZ, H3 = b3.hit / TICK_HZ;
    /** 옆으로 베기. s가 1이면 오른쪽에서 왼쪽으로. 닿는 순간 칼이 정면을 지난다. */
    const slash = (name: string, s: 1 | -1) =>
      poses(name, L, "hold", [
        [0, { armR: [78, -45 * s, 0], blade: [-70, 0, 0], body: [-4, -18 * s, 0], head: [2, 14 * s, 0], armL: [30, 0, -20], legR: [10, 0, 0], legL: [-8, 0, 0] }],
        [H * 0.55, { armR: [84, -88 * s, 0], blade: [-78, 0, 0], body: [-6, -34 * s, 0], head: [4, 28 * s, 0], armL: [44, 0, -30], legR: [18, 0, 0], legL: [-16, 0, 0] }],
        [H, { armR: [84, -4 * s, 0], blade: [-84, 0, 0], body: [-11, 6 * s, 0], head: [6, -4 * s, 0], armL: [-10, 0, -34], legR: [30, 0, 0], legL: [-26, 0, 0] }],
        [H * 1.5, { armR: [80, 74 * s, 0], blade: [-78, 0, 0], body: [-10, 34 * s, 0], head: [6, -26 * s, 0], armL: [-26, 0, -30], legR: [30, 0, 0], legL: [-26, 0, 0] }],
        [L, { armR: [70, 52 * s, 0], blade: [-56, 0, 0], body: [-6, 18 * s, 0], head: [4, -14 * s, 0], armL: [0, 0, -18], legR: [12, 0, 0], legL: [-10, 0, 0] }],
      ], { tumble: [[0, 0, -0.5, 0], [H, 0, -1.8, -1], [L, 0, -0.8, 0]] });
    /** 내려치기. */
    const chop = poses("attack3", L3, "hold", [
      [0, { armR: [90, 20, 0], blade: [-50, 0, 0], armL: [80, -20, 0], body: [0, 0, 0], head: [2, 0, 0], legR: [0, 0, 0], legL: [0, 0, 0] }],
      [H3 * 0.65, { armR: [190, 8, 0], blade: [-10, 0, 0], armL: [176, -14, 0], body: [14, 0, 0], head: [-8, 0, 0], legR: [22, 0, 0], legL: [-12, 0, 0] }],
      [H3, { armR: [66, 8, 0], blade: [-66, 0, 0], armL: [58, -16, 0], body: [-24, 0, 0], head: [16, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [H3 * 1.7, { armR: [52, 8, 0], blade: [-62, 0, 0], armL: [46, -16, 0], body: [-26, 0, 0], head: [18, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [L3, { armR: [44, 0, 6], blade: [-20, 0, 0], armL: [24, 0, -12], body: [-8, 0, 0], head: [6, 0, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [H3 * 0.65, 0, 1, 0], [H3, 0, -3, -2], [L3, 0, -0.8, 0]] });
    /** 등 뒤로 손을 뻗어 칼을 뽑는다. 넣을 때도 같은 동작을 쓴다. */
    const draw = poses("draw", 0.4, "once", [
      [0, { armR: [10, 0, 6], blade: [0, 0, 0], body: [0, 0, 0] }],
      [0.16, { armR: [205, 0, -14], blade: [-30, 0, 0], body: [-4, -16, 0] }],
      [0.4, { armR: [38, -8, 8], blade: [8, 18, 0], body: [-6, 12, 0] }],
    ]);
    return [guard, slash("attack1", 1), slash("attack2", -1), chop, draw, hurt, down];
  }

  if (o.weapon === "cleaver") {
    // 우두머리: 옆으로 크게 휘두르고, 이어서 머리 위로 치켜들어 내려찍는다
    const [c1, c2] = STATS.boss.blows, L1 = c1.len / TICK_HZ, H1 = c1.hit / TICK_HZ, L2 = c2.len / TICK_HZ, H2 = c2.hit / TICK_HZ;
    const sweep = poses("attack1", L1, "hold", [
      [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
      [H1 * 0.5, { armR: [84, -86, 0], blade: [-60, 0, 0], armL: [50, 0, -30], body: [-2, -40, 0], head: [2, 36, 0], legR: [-18, 0, 0], legL: [20, 0, 0] }],
      [H1 * 0.82, { armR: [86, -98, 0], blade: [-66, 0, 0], armL: [56, 0, -34], body: [0, -48, 0], head: [0, 42, 0], legR: [-20, 0, 0], legL: [24, 0, 0] }],
      [H1, { armR: [82, 0, 0], blade: [-84, 0, 0], armL: [-10, 0, -36], body: [-14, 10, 0], head: [8, -8, 0], legR: [32, 0, 0], legL: [-26, 0, 0] }],
      [H1 * 1.22, { armR: [80, 78, 0], blade: [-76, 0, 0], armL: [-30, 0, -34], body: [-12, 42, 0], head: [6, -32, 0], legR: [32, 0, 0], legL: [-26, 0, 0] }],
      [L1, { armR: [70, 50, 0], blade: [-50, 0, 0], armL: [0, 0, -20], body: [-6, 22, 0], head: [4, -18, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
    ]);
    const smash = poses("attack2", L2, "hold", [
      [0, { armR: [90, 50, 0], blade: [-50, 0, 0], armL: [30, 0, -20], body: [-6, 20, 0], head: [4, -16, 0], legR: [10, 0, 0], legL: [-8, 0, 0] }],
      [H2 * 0.55, { armR: [186, 4, 0], blade: [16, 0, 0], armL: [172, -12, 0], body: [18, 0, 0], head: [-10, 0, 0], legR: [-16, 0, 0], legL: [22, 0, 0] }],
      [H2 * 0.85, { armR: [194, 4, 0], blade: [24, 0, 0], armL: [180, -12, 0], body: [22, 0, 0], head: [-12, 0, 0], legR: [-18, 0, 0], legL: [26, 0, 0] }],
      [H2, { armR: [62, 6, 0], blade: [-64, 0, 0], armL: [56, -14, 0], body: [-28, 0, 0], head: [18, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [H2 * 1.5, { armR: [50, 6, 0], blade: [-62, 0, 0], armL: [44, -14, 0], body: [-30, 0, 0], head: [20, 0, 0], legR: [38, 0, 0], legL: [-30, 0, 0] }],
      [L2, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
    ], { tumble: [[0, 0, 0, 0], [H2 * 0.85, 0, 1.2, 1], [H2, 0, -2.6, -2], [L2, 0, -0.7, 0]] });
    return [guard, sweep, smash, hurt, down];
  }

  const b = STATS[o.weapon === "bow" ? "archer" : "goblin"].blows[0], L = b.len / TICK_HZ, H = b.hit / TICK_HZ;
  const attack =
    o.weapon === "bow"
      ? poses("attack1", L, "hold", [
          [0, { armL: [48, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0] }],
          [H * 0.35, { armL: [90, 40, 0], armR: [88, 40, 0], body: [-2, -44, 0], head: [2, 44, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H * 0.75, { armL: [90, 44, 0], armR: [88, -34, 0], body: [2, -48, 0], head: [2, 48, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H, { armL: [90, 44, 0], armR: [88, -38, 0], body: [3, -48, 0], head: [2, 48, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [H + 0.05, { armL: [94, 44, 0], armR: [80, -74, 0], body: [4, -50, 0], head: [0, 50, 0], legR: [-14, 0, 0], legL: [14, 0, 0] }],
          [L, { armL: [50, 0, -8], armR: [30, 0, 8], body: [-4, -14, 0], head: [2, 14, 0], legR: [-12, 0, 0], legL: [12, 0, 0] }],
        ])
      : poses("attack1", L, "hold", [
          [0, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
          // 크게 치켜들고 잠깐 멈춘다. 피할 때를 알려 주는 자세다.
          [H * 0.5, { armR: [178, -20, 0], blade: [20, 0, 0], armL: [70, 0, -24], body: [14, -18, 0], head: [-6, 14, 0], legR: [-18, 0, 0], legL: [22, 0, 0] }],
          [H * 0.85, { armR: [190, -24, 0], blade: [28, 0, 0], armL: [80, 0, -26], body: [18, -22, 0], head: [-10, 18, 0], legR: [-20, 0, 0], legL: [26, 0, 0] }],
          [H, { armR: [70, 14, 0], blade: [-60, 0, 0], armL: [-20, 0, -30], body: [-22, 12, 0], head: [14, -8, 0], legR: [34, 0, 0], legL: [-28, 0, 0] }],
          [H * 1.4, { armR: [44, 24, 0], blade: [-60, 0, 0], armL: [-26, 0, -30], body: [-26, 18, 0], head: [18, -12, 0], legR: [34, 0, 0], legL: [-28, 0, 0] }],
          [L, { armR: [38, -8, 8], blade: [8, 18, 0], armL: [22, 0, -14], body: [-6, 12, 0], head: [4, -12, 0], legR: [-14, 0, 0], legL: [16, 0, 0] }],
        ]);
  return [guard, attack, hurt, down];
}
