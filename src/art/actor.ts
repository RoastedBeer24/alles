// 임시 캐릭터. Gemini 에셋이 오기 전까지 pixelfx의 기본 인형(약 24x38픽셀)을 세워 둔다.
// 방향 넷(아래, 위, 오른쪽, 왼쪽) x 동작(서기, 걷기)을 한 장의 시트로 굽는다.

import { at, luma, posed, ramp, STAND, type Pose } from "pixelfx";
import { INK, makePix, outline, type Pix } from "./pix";

export const ACTOR = {
  /** 한 칸의 크기와 발밑 기준점. */
  w: 40,
  h: 48,
  ax: 20,
  ay: 45,
  walkFrames: 8,
  /** 열: 0 서기, 1..8 걷기. 행: 방향. */
  cols: 9,
  rows: 4,
};

export type Facing = 0 | 1 | 2 | 3; // 아래(카메라 쪽), 위, 오른쪽, 왼쪽
// 회색 인형에 여행자 옷 색을 입힌다. 높이에 따라 두건, 겉옷, 바지, 장화로 나눈다.
const HOOD = ramp(["#2a1820", "#4a2a2a", "#7a4a36", "#a8704a", "#d09a6a"]);
const TUNIC = ramp(["#101c2c", "#1a3044", "#27485c", "#3a6474", "#5a8a90"]);
const LEGS = ramp(["#1c1418", "#30221e", "#4a3628", "#665038", "#84704e"]);
const BOOT = ramp(["#120e12", "#241a1a", "#3a2a24", "#54402e"]);
const dress = (c: number, y: number): number => {
  const l = Math.min(1, luma(c) * 1.3);
  return at(y < -31 ? HOOD : y < -16 ? TUNIC : y < -4 ? LEGS : BOOT, l);
};

const YAW = [Math.PI / 2, -Math.PI / 2, 0, Math.PI];

function walkPose(phase: number, yaw: number): Pose {
  const a = phase * Math.PI * 2, s = Math.sin(a), c = Math.cos(a);
  const lift = (v: number) => Math.max(0, v) * 3.2;
  return {
    ...STAND,
    yaw,
    lean: 2,
    crouch: 0.6 + Math.abs(c) * 0.9,
    // 발: 앞뒤로 흔들고, 앞으로 나가는 발을 든다
    ffx: -2 + s * 5.5, ffy: -4 - lift(c),
    fbx: 3 - s * 5.5, fby: -4 - lift(-c),
    // 손은 발과 반대로
    fx: -3 - s * 4.5, fy: -15 + Math.abs(s) * 1.2,
    bx: 5 + s * 4.5, by: -15 + Math.abs(s) * 1.2,
  };
}

function stamp(dst: Pix, pose: Pose, ox: number, oy: number): void {
  const r = posed(pose);
  const cell = makePix(ACTOR.w, ACTOR.h);
  for (let i = 0; i < r.n; i++) {
    const x = Math.round(r.xs[i]) + ACTOR.ax, y = Math.round(r.ys[i]) + ACTOR.ay;
    if (x < 1 || y < 1 || x >= ACTOR.w - 1 || y >= ACTOR.h - 1) continue;
    const c = r.ink[i] ? INK : dress(r.color[i] >>> 0, r.ys[i]), k = (y * ACTOR.w + x) * 4;
    cell.data[k] = c & 255; cell.data[k + 1] = (c >>> 8) & 255; cell.data[k + 2] = (c >>> 16) & 255; cell.data[k + 3] = 255;
  }
  const o = outline(cell, INK);
  for (let y = 0; y < ACTOR.h; y++) dst.data.set(o.data.subarray(y * ACTOR.w * 4, (y + 1) * ACTOR.w * 4), ((oy + y) * dst.w + ox) * 4);
}

export function actorSheet(): Pix {
  const sheet = makePix(ACTOR.w * ACTOR.cols, ACTOR.h * ACTOR.rows);
  for (let d = 0; d < 4; d++) {
    stamp(sheet, { ...STAND, yaw: YAW[d] }, 0, d * ACTOR.h);
    for (let f = 0; f < ACTOR.walkFrames; f++) stamp(sheet, walkPose(f / ACTOR.walkFrames, YAW[d]), (f + 1) * ACTOR.w, d * ACTOR.h);
  }
  return sheet;
}
