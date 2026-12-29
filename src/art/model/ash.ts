// 네버윈터 숲과 선더트리의 소품: 천둥나무, 재에 파묻힌 지붕, 재 둔덕, 마지막 종, 무너진 망루, 용이 모아 둔 목소리, 길을 가린 덩굴.
// 들어갈 수 있는 집은 town.ts의 HOMES에 있다. 약속은 props.ts와 같다.

import { noise2, rand } from "pixelfx";
import { C } from "../palette";
import { clumps, leafy } from "./nature";
import { boards, box, plain, side, stones, wrap, type Paint } from "./places";
import { model, prism, SINK, tone } from "./props";
import type { BoxDef, ModelDef, V3 } from "./types";

const fl = Math.floor;
/** 재: 바람결이 비스듬히 눕는다. */
export const ashen = (seed: number, l = 0.66): Paint => (t) => tone(C.ash, l + noise2(t.x * 0.09 + seed, t.z * 0.09 + t.y * 0.05, seed) * 0.14 + (Math.sin((t.x * 0.3 + t.z) * 0.3 + noise2(t.x * 0.05, t.z * 0.05, seed) * 6) > 0.86 ? 0.08 : 0) - (t.ny < 0.5 ? 0.12 : 0) + (rand(fl(t.x), fl(t.z + t.y * 3), seed) - 0.5) * 0.05);
/** 윗면에만 재가 앉은 것. */
export const dusted = (paint: Paint, seed: number, much = 0): Paint => (t) => (t.ny > 0.4 && noise2(t.x * 0.13 + seed, t.z * 0.13, seed) > -0.25 - much ? ashen(seed, 0.72)(t) : paint(t));

/** 천둥나무. k 0: 서쪽 반은 살고 동쪽 반은 재다, 1: 온통 살아났다, 2: 다 탔다. */
function thunder(k: number): ModelDef {
  const live = (x: number) => k === 1 || (k === 0 && x < 0);
  // 벼락이 지나간 자리: 줄기 한가운데를 위에서 아래로 가른다
  const bark: Paint = (t) => {
    const scar = Math.abs(t.x - 1 - Math.sin(t.y * 0.07) * 3 - noise2(t.y * 0.1, 3, 701) * 4), deep = 3.4 + t.y * 0.03;
    if (t.nz > 0.2 && t.y > 6 && t.y < 150 && scar < deep) return scar < deep - 2.4 ? tone(C.char, 0.1) : tone(k === 1 ? C.moss : C.cloth, 0.62);
    const rib = noise2(side(t) * 0.22, t.y * 0.03, 702) * 0.24;
    if (!live(t.x)) return t.ny > 0.4 ? ashen(703, 0.7)(t) : tone(C.char, 0.5 + rib);
    return noise2(side(t) * 0.12, t.y * 0.06, 704) > 0.42 ? tone(C.moss, 0.4 + rand(fl(side(t)), fl(t.y), 705) * 0.24) : tone(C.bark, 0.52 + rib - (t.y < 6 ? 0.1 : 0));
  };
  const limb = (name: string, at: V3, len: number, w: number, deg: number, yaw = 0): BoxDef => box(name, [at[0] - w, at[1], at[2] - w * 0.9], [at[0] + w, at[1] + len, at[2] + w * 0.9], bark, [0, yaw, deg], at);
  const out: BoxDef[] = [
    ...prism("trunk", "root", 1, [0, 34, 0], 25, 86, bark), ...prism("waist", "root", 1, [0, 90, -1], 20, 60, bark),
    limb("fork_l", [-7, 104, -2], 92, 13, 24), limb("fork_r", [8, 104, -2], 80, 12, -27),
    limb("arm_l", [-20, 128, 2], 70, 7, 62), limb("arm_r", [22, 126, 2], 62, 7, -64), limb("back_l", [-26, 158, -6], 58, 8, -8, 30), limb("back_r", [30, 152, -6], 50, 7, 6, -20), limb("tip_l", [-40, 182, 0], 40, 6, 46), limb("tip_r", [42, 172, 0], 46, 5, -40),
  ];
  // 땅을 움켜쥔 뿌리
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 360 + rand(i, 706) * 18, len = 34 + rand(i, 707) * 26, w = 6 + rand(i, 708) * 3, x = Math.sin((a * Math.PI) / 180);
    out.push(box(`root${i}`, [-w, -SINK * 3, 12], [w, 15 - (i % 3) * 3, 12 + len * 0.6], (t) => bark({ ...t, x: x * 20 }), [0, a, 0], [0, 0, 0]), box(`toe${i}`, [-w * 0.7, -SINK * 3, 12 + len * 0.5], [w * 0.7, 7 - (i % 3), 14 + len], (t) => bark({ ...t, x: x * 20 }), [0, a + 5, 0], [0, 0, 0]));
  }
  const crown = (name: string, c: V3, r: V3, n: number, s: number, seed: number) => {
    if (live(c[0])) return out.push(...clumps(`crown_${name}`, c, r, n, s, seed, leafy(C.leaf, seed, 120, 262)));
    // 타 죽은 쪽: 잎 대신 재가 얹힌 가지가 뻗는다
    for (let i = 0; i < 5; i++) out.push(box(`dead_${name}${i}`, [c[0] - 2.4, c[1] - r[1] - 6, c[2] - 2], [c[0] + 2.4, c[1] + r[1] * (0.5 + rand(i, seed) * 0.8), c[2] + 2], bark, [(rand(i, seed, 1) - 0.5) * 60, 0, -14 - i * 15 + rand(i, seed, 2) * 10], [c[0], c[1] - r[1] - 4, c[2]]));
  };
  crown("a", [-54, 212, 0], [46, 28, 38], 15, 17, 711); crown("b", [-88, 172, 8], [30, 22, 28], 10, 13, 712); crown("c", [-30, 236, -10], [32, 22, 30], 10, 14, 713); crown("g", [-22, 186, 14], [26, 18, 18], 8, 11, 717);
  crown("d", [50, 206, 0], [42, 26, 36], 14, 17, 714); crown("e", [84, 166, 8], [28, 20, 26], 10, 13, 715); crown("f", [24, 232, -8], [32, 22, 28], 10, 14, 716);
  return model(`thunder-${k}`, out);
}
/** 처마까지 재에 묻힌 집. 지붕만 드러나 있다. */
function buried(k: number): ModelDef {
  const w = k ? 72 : 84, rise = k ? 40 : 46, half = 56, roof = dusted(boards(C.bark, 0.42, 721 + k, 9), 722 + k, 0.1), len = Math.hypot(half, rise), deg = (Math.atan2(rise, half) * 180) / Math.PI;
  return model(`buried-${k}`, [
    ...[-1, 1].map((q) => box(`roof${q}`, [-w, 4 + rise / 2 - 3, (q * half) / 2 - len / 2 - 6], [w, 4 + rise / 2 + 3, (q * half) / 2 + len / 2 + 6], roof, [q * deg, 0, 0])),
    ...Array.from({ length: 6 }, (_, i) => box(`gable${i}`, [-w + 4, -SINK * 3 + (i ? (i * rise) / 6 + SINK * 3 : 0), -half * (1 - (i + 0.4) / 6)], [w - 4, ((i + 1) * rise) / 6 + 2, half * (1 - (i + 0.4) / 6)], boards(C.wood, 0.3, 723 + k, 8))),
    box("ridge", [-w - 2, rise + 5, -4], [w + 2, rise + 11, 4], dusted(plain(C.wood, 0.3), 724, 0.4)),
    box("stack", [k ? 26 : -44, 0, -20], [k ? 48 : -22, rise + 34, 0], stones(0.4, 725, 7, 11)), box("stack_ash", [k ? 24 : -46, rise + 34, -22], [k ? 50 : -20, rise + 39, 2], ashen(726, 0.72)),
    // 처마 밑으로 밀려든 재
    box("bank_s", [-w - 10, -SINK * 4, 34], [w + 8, 9, 78], ashen(727 + k), [7, 0, 1.4]), box("bank_n", [-w - 6, -SINK * 4, -80], [w + 10, 13, -36], ashen(728 + k), [-8, 0, -1]), box("bank_w", [-w - 26, -SINK * 4, -58], [-w + 10, 12, 56], ashen(729 + k), [0, 0, 8]), box("bank_e", [w - 10, -SINK * 4, -54], [w + 24, 11, 58], ashen(730 + k), [0, 0, -7]),
  ]);
}
/** 바람이 쌓은 재 둔덕. */
function dune(k: number): ModelDef {
  const w = [30, 44, 22][k], h = [9, 12, 7][k];
  return model(`dune-${k}`, [
    box("a", [-w, -SINK * 3, -w * 0.42], [w * 0.8, h * 0.62, w * 0.42], ashen(741 + k), [0, 8, 3]), box("b", [-w * 0.6, -SINK * 3, -w * 0.3], [w * 0.62, h, w * 0.26], ashen(742 + k, 0.7), [5, -9, -4]), box("c", [-w * 0.2, -SINK * 3, -w * 0.5], [w * 0.95, h * 0.5, w * 0.36], ashen(743 + k, 0.62), [0, 22, -3]),
  ]);
}
/** 마지막 종. 네 돌기둥이 받친 종각이고, 종 속까지 재가 굳어 있다. k 1: 재를 파냈다. */
function toll(k: number): ModelDef {
  const st = stones(0.5, 751, 8, 14), bronze = (l: number): Paint => (t) => (noise2(t.x * 0.2, t.y * 0.2, 752) > 0.35 ? tone(C.moss, 0.5) : plain(C.gold, l)(t));
  return model(`toll-${k}`, [
    box("step", [-46, -SINK * 2, -34], [46, 6, 34], dusted(stones(0.5, 753, 7, 18), 754, k ? -0.5 : 0.1)), box("step2", [-38, 6, -27], [38, 11, 27], dusted(stones(0.56, 755, 6, 16), 756, k ? -0.6 : 0)),
    ...[[-31, -20], [31, -20], [-31, 20], [31, 20]].map(([x, z], i) => box(`post${i}`, [x - 6, 11, z - 6], [x + 6, 98, z + 6], st)),
    ...[-20, 20].map((z) => box(`beam${z}`, [-41, 98, z - 5], [41, 106, z + 5], plain(C.wood, 0.36))), box("bar", [-5, 99, -26], [5, 105, 26], plain(C.wood, 0.3)),
    ...[-1, 1].map((q) => box(`roof${q}`, [-50, 121, q * 17 - 24], [50, 126, q * 17 + 24], dusted(boards(C.bark, 0.36, 757, 9), 758 + q, 0.05), [q * 34, 0, 0])), box("ridge", [-52, 136, -4], [52, 142, 4], plain(C.wood, 0.3)),
    box("yoke", [-10, 92, -4], [10, 99, 4], plain(C.iron, 0.36)), box("crown", [-11, 80, -11], [11, 92, 11], bronze(0.46)), box("waist", [-15, 62, -15], [15, 80, 15], bronze(0.54)), box("lip", [-19, 55, -19], [19, 62, 19], bronze(0.68)),
    ...(k
      ? [box("tongue", [-3, 45, -3], [3, 55, 3], plain(C.iron, 0.44)), box("rope", [-1, 20, -1], [1, 45, 1], plain(C.cloth, 0.6)), box("knot", [-2.2, 17, -2.2], [2.2, 21, 2.2], plain(C.cloth, 0.7))]
      : [box("plug", [-14, 49, -14], [14, 55, 14], ashen(759, 0.6)), box("drip", [-9, 37, -8], [8, 49, 9], ashen(760, 0.56), [0, 14, 0]), box("cone", [-15, 11, -13], [14, 22, 14], ashen(761, 0.68), [0, 20, 0]), box("cone2", [-7, 20, -7], [7, 37, 7], ashen(762, 0.7), [0, 38, 0])]),
  ]);
}
/** 무너진 망루. 남쪽이 터져 안이 들여다보인다. k 1: 마저 무너졌다. */
function spire(k: number): ModelDef {
  const out: BoxDef[] = [], N = 14, R = 104;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, x = Math.cos(a) * R, z = Math.sin(a) * R, front = Math.sin(a);
    if (front > 0.72) continue;
    const h = k ? 12 + rand(i, 771) * 26 : front > 0.3 ? 26 + rand(i, 772) * 22 : 96 + (0.3 - front) * 74 + (rand(i, 773) - 0.5) * 50;
    const wall = stones(0.44 + (i % 2) * 0.03, 774 + i, 10, 18, C.rock);
    out.push(box(`wall${i}`, [x - 13, -SINK * 3, z - 26], [x + 13, h, z + 26], dusted(wall, 775 + i, 0.2), [0, (-a * 180) / Math.PI, 0]));
    if (!k && h > 90) out.push(box(`tooth${i}`, [x - 12, h, z - 14 + (i % 3) * 5], [x + 12, h + 10 + rand(i, 776) * 14, z + 4 + (i % 3) * 5], dusted(wall, 777 + i, 0.2), [0, (-a * 180) / Math.PI, 0]));
  }
  // 떨어진 돌
  for (let i = 0; i < (k ? 22 : 9); i++) {
    const a = k ? rand(i, 781) * 6.28 : 0.6 + rand(i, 781) * 1.9, r = k ? 20 + rand(i, 782) * 96 : 74 + rand(i, 782) * 62, s = 8 + rand(i, 783) * (k ? 14 : 9);
    out.push(box(`fall${i}`, [Math.cos(a) * r - s, -SINK * 2, Math.sin(a) * r - s * 0.7], [Math.cos(a) * r + s, s * (0.8 + rand(i, 784) * (k ? 1.1 : 0.5)), Math.sin(a) * r + s * 0.7], dusted(stones(0.5, 785 + i, 9, 15), 786 + i), [(rand(i, 787) - 0.5) * 18, rand(i, 788) * 90, (rand(i, 789) - 0.5) * 18]));
  }
  return model(`spire-${k}`, out);
}
/** 용이 모아 둔 목소리: 방울, 뿔피리, 깨진 류트, 조개, 손종. 하나씩 줄에 꿰어 돌에 걸어 두었다. */
const voices = (): ModelDef => model("voices", [
  box("rock", [-26, -SINK * 2, -9], [26, 13, 9], dusted(plain(C.rock, 0.46), 791), [0, 6, 0]), ...[-22, 22].map((x) => box(`pole${x}`, [x - 1.6, 0, -1.6], [x + 1.6, 52, 1.6], plain(C.wood, 0.34), [0, 0, x * 0.2])), box("line", [-26, 47, -0.7], [26, 48.6, 0.7], plain(C.cloth, 0.5)),
  ...[[-17, 8, 0], [-8, 13, 1], [1, 7, 2], [9, 15, 0], [17, 9, 1]].flatMap(([x, d, c], i) => [box(`cord${i}`, [x - 0.4, 47 - d, -0.4], [x + 0.4, 47, 0.4], plain(C.cloth, 0.44)), box(`bell${i}`, [x - 3, 40 - d, -3], [x + 3, 47 - d, 3], plain([C.gold, C.iron, C.cloth][c], 0.62)), box(`lip${i}`, [x - 4, 38 - d, -4], [x + 4, 40 - d, 4], plain([C.gold, C.iron, C.cloth][c], 0.78))]),
  box("lute", [-20, 12, 3], [-8, 16, 17], boards(C.wood, 0.6, 792, 4), [0, 24, 0]), box("neck", [-15, 13, -9], [-12.6, 15, 4], plain(C.wood, 0.3), [0, 24, 0]), box("horn", [5, 12, 5], [18, 16, 9], plain(C.cloth, 0.76), [0, -18, 0]), box("horn_lip", [17, 11, 3.6], [20, 17.4, 10.4], plain(C.gold, 0.6), [0, -18, 0], [11, 14, 7]),
]);
/** 길을 가린 가시덩굴. */
function bramble(k: number): ModelDef {
  const vine: Paint = (t) => (rand(fl(t.x / 2 + t.z), fl(t.y / 2), 801 + k) > 0.86 ? tone(C.leaf, 0.62) : tone(C.moss, 0.3 + noise2(t.x * 0.2, t.y * 0.2 + t.z * 0.1, 802 + k) * 0.2 + (t.ny > 0.4 ? 0.12 : 0)));
  const out: BoxDef[] = [];
  for (let i = 0; i < 13; i++) {
    const x = -44 + i * 7.4, h = 34 + rand(i, 803 + k) * 22, r = 3.4 + rand(i, 804 + k) * 2;
    out.push(box(`v${i}`, [x - r, -SINK, -r + (i % 3) * 4 - 4], [x + r, h, r + (i % 3) * 4 - 4], vine, [(rand(i, 805) - 0.5) * 34, 0, (rand(i, 806 + k) - 0.5) * 80]));
  }
  for (let i = 0; i < 4; i++) out.push(box(`w${i}`, [-46, 8 + i * 9, -3 + (i % 2) * 5], [46, 13 + i * 9, 2 + (i % 2) * 5], vine, [0, 0, (rand(i, 807 + k) - 0.5) * 18]));
  return model(`bramble-${k}`, [...out, ...clumps(`bramble${k}`, [0, 24, 0], [46, 20, 10], 14, 6, 808 + k, leafy(C.leaf, 809 + k, 0, 50, true))]);
}
/** 재가 되어 굳은 사람. 물에 젖어 멎은 뒤에도, 처음부터 이렇게 앉아 있던 사람도 있다. k 0: 무릎을 안고 앉은 사람, 1: 아이를 안은 사람, 2: 하늘을 보는 사람. */
function stillfolk(k: number): ModelDef {
  const out: BoxDef[] = [];
  /** 살갗: 재가 갈라져 틈이 검다. */
  const body = (l = 0): Paint => (t) => (noise2(side(t) * 0.35 + 5, t.y * 0.16, 811 + k) > 0.56 ? tone(C.char, 0.42) : ashen(811 + k, 0.62 + l)(t));
  /** 옷자락: 세로 주름. */
  const robe = (l = 0): Paint => (t) => tone(C.ash, 0.44 + l + Math.sin(side(t) * 0.9 + 1) * 0.1 + (t.ny > 0.5 ? 0.16 : 0) + noise2(t.x * 0.2, t.y * 0.2, 815 + k) * 0.07);
  const face = (hx: number, top: number): Paint => (t) => {
    const u = Math.abs(t.x - hx), v = top - t.y;
    return t.nz > 0.5 && ((v > 5.4 && v < 7.4 && u > 1.2 && u < 3.4) || (v > 9.2 && v < 10.2 && u < 1.5)) ? tone(C.char, 0.2) : body(0.08)(t);
  };
  const head = (tag: string, x: number, y: number, z: number, s: number, rot: V3) => {
    const p: V3 = [x, y, z];
    out.push(box(`${tag}neck`, [x - 1.9 * s, y - 3 * s, z - 1.9 * s], [x + 1.9 * s, y + 2 * s, z + 1.9 * s], robe()), box(`${tag}head`, [x - 4.4 * s, y, z - 4.4 * s], [x + 4.4 * s, y + 11 * s, z + 4.6 * s], face(x, y + 11 * s), rot, p), box(`${tag}hair`, [x - 5 * s, y + 5 * s, z - 5.4 * s], [x + 5 * s, y + 12.4 * s, z + 1.6 * s], robe(0.06), rot, p));
  };
  const arm = (tag: string, at: V3, len: number, rot: V3, w = 2.4) => out.push(box(tag, [at[0] - w, at[1] - len, at[2] - w], [at[0] + w, at[1], at[2] + w], robe(0.04), rot, at));
  if (k === 0) {
    // 벽에 기댄 듯 무릎을 끌어안고 고개를 묻었다
    out.push(box("seat", [-8.6, -SINK, -7], [8.6, 6, 6], robe()), box("back", [-6.8, 5, -6], [6.8, 23, 2], robe(0.02), [14, 0, 0], [0, 5, -2]), box("shoulders", [-8.6, 20, -3], [8.6, 25, 4.4], robe(0.06)));
    for (const q of [-1, 1]) out.push(box(`thigh${q}`, [q * 4 - 2.8, 4, 2], [q * 4 + 2.8, 9.6, 17], robe(0.03), [-34, 0, 0], [q * 4, 6, 2]), box(`shin${q}`, [q * 4 - 2.4, -SINK, 12.6], [q * 4 + 2.4, 16, 17.4], robe()), box(`foot${q}`, [q * 4 - 2.5, -SINK, 14], [q * 4 + 2.5, 3, 22], body()));
    for (const q of [-1, 1]) out.push(box(`arm${q}`, [q * 8 - 2.2, 12, 0], [q * 8 + 2.2, 16.6, 17], robe(0.06), [-6, -q * 14, 0], [q * 8, 15, 0]));
    out.push(box("hands", [-5, 11, 17], [5, 15, 20.6], body(0.06)));
    head("", 0, 24, 5, 1, [34, 0, 0]);
  } else if (k === 1) {
    // 서서 품 안의 아이를 감쌌다
    out.push(box("skirt", [-8, -SINK, -5.4], [8, 13, 6], robe(-0.03)), box("hips", [-6.4, 12, -4.4], [6.4, 27, 4.6], robe()), box("chest", [-7, 26, -4.4], [7, 41, 4.2], robe(0.04)), box("shoulders", [-9, 37.6, -3.6], [9, 42.6, 3.8], robe(0.08)));
    head("", 0, 44, 1, 1, [26, 8, 0]);
    out.push(box("kid", [-4.4, -SINK, 6], [4.4, 21, 12.6], robe(0.1)), box("kidarms", [-6.4, 15.6, 3], [6.4, 19.6, 9], robe(0.08)));
    head("kid", 0, 22.6, 9, 0.82, [-14, 0, 0]);
    arm("armr", [8.6, 41, 1], 24, [-34, 0, -12]); arm("arml", [-8.6, 41, 1], 24, [-34, 0, 12]);
  } else {
    // 걸음을 멈추고 하늘을 올려다본다. 한 손으로 이마를 가렸다
    for (const q of [-1, 1]) out.push(box(`leg${q}`, [q * 3.6 - 2.9, -SINK, -2.6 + q * 2], [q * 3.6 + 2.9, 23, 3 + q * 2], robe(-0.03)), box(`foot${q}`, [q * 3.6 - 2.9, -SINK, -2 + q * 2], [q * 3.6 + 2.9, 3, 7 + q * 2], body()));
    out.push(box("coat", [-7, 17, -4.6], [7, 27, 4.8], robe()), box("chest", [-6.8, 26, -4.4], [6.8, 42, 4.2], robe(0.04)), box("shoulders", [-8.8, 38.4, -3.6], [8.8, 43.4, 3.6], robe(0.08)));
    head("", 0, 45, 0, 1, [-28, 0, 0]);
    arm("arml", [-8.4, 42, 0], 22, [4, 0, -8]);
    out.push(box("upper", [6.8, 38, -2], [11.4, 42, 11], robe(0.06), [-38, 0, 0], [9, 40, 0]), box("fore", [4, 47, 7], [10.6, 51, 11.4], body(0.06), [0, 0, 12]), box("hand", [-1, 54, 6.6], [5.4, 56.4, 11.4], body(0.1)), box("wrist", [3.4, 50, 7.4], [7, 55.4, 11], body(0.04), [0, 0, 24]));
  }
  return model(`stillfolk-${k}`, out);
}

export const ash: ModelDef[] = [thunder(0), thunder(1), thunder(2), buried(0), buried(1), dune(0), dune(1), dune(2), toll(0), toll(1), spire(0), spire(1), voices(), bramble(0), bramble(1), stillfolk(0), stillfolk(1), stillfolk(2)];
