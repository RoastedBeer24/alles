// 바람. 나무, 덤불, 풀이 같은 바람을 맞는다: 돌풍이 동쪽으로 숲을 훑고 지나가므로 서 있는 자리에 따라 차례로 흔들린다.
// 셰이더에서 계산하고, 움직임은 게임의 한 픽셀 단위로 끊는다.

import * as THREE from "three";

/** 모든 바람 셰이더가 함께 쓰는 시계. */
export const windTime = { value: 0 };

/** 자리 p의 돌풍 세기 (0..1). 가끔 세게 불고 대체로 잔잔하다. */
export const GUST = /* glsl */ `
uniform float uTime;
float gustAt(vec2 p) {
  float w = dot(p, vec2(0.92, 0.38));
  float a = 0.5 + 0.5 * sin(uTime * 0.9 - w * 0.32), b = 0.5 + 0.5 * sin(uTime * 0.37 - w * 0.13 + 1.7);
  return a * a * (0.35 + 0.65 * b);
}
`;

// clump: 딸린 블록의 한가운데(xyz)와 번호(w). 번호가 음수면 줄기라서 통째로 휘기만 한다.
// shake: 건드려진 때, 세기, 밀린 방향.
// 잎 덩어리는 제 한가운데의 높이로 한꺼번에 움직여서 네모난 모양이 찌그러지지 않는다.
// 마지막에 세계의 방향을 모델의 방향으로 되돌린다 (모델은 저마다 돌아가 있고 크기도 다르다).
const HEAD = /* glsl */ `
${GUST}
attribute vec4 clump;
attribute vec4 shake;
uniform vec2 uSway;
vec3 windOffset(vec3 pos) {
  vec2 base = instanceMatrix[3].xz;
  float phase = base.x * 1.7 + base.y * 2.3, gust = gustAt(base);
  float h = clamp((clump.w < 0.0 ? pos.y : clump.y) / uSway.y, 0.0, 1.2), lean = h * h;
  float push = uSway.x * lean * (gust * 1.5 + 0.35 * sin(uTime * 1.5 + phase) + (0.15 + 0.3 * gust) * sin(uTime * 3.1 + phase * 1.9));
  vec3 off = vec3(0.92 * push, 0.0, 0.38 * push);
  float age = uTime - shake.x;
  if (age >= 0.0 && age < 2.0) off.xz += shake.zw * (shake.y * lean * exp(-age * 2.6) * sin(age * 18.0));
  if (clump.w >= 0.0) {
    float s = clump.w * 6.283 + phase, k = 0.018 + 0.045 * gust + (age >= 0.0 ? shake.y * 0.35 * exp(-age * 2.6) : 0.0);
    off += k * vec3(sin(uTime * 2.3 + s), 0.8 * sin(uTime * 2.9 + s * 1.7), sin(uTime * 1.9 + s * 2.3));
  }
  off = floor(off * 32.0 + 0.5) / 32.0;
  mat3 m = mat3(instanceMatrix);
  return (off * m) / dot(m[0], m[0]);
}
`;

/** 몰아 그리는 자연물의 재질에 바람을 넣는다. sway는 [꼭대기가 밀리는 거리, 꼭대기의 높이] (칸). */
export function blow(mat: THREE.Material, sway: [number, number], then?: (sh: THREE.WebGLProgramParametersWithUniforms) => void): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime;
    sh.uniforms.uSway = { value: new THREE.Vector2(...sway) };
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${HEAD}`).replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += windOffset(position);");
    then?.(sh);
  };
}
