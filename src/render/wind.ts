// 바람. 나무, 덤불, 풀이 같은 바람을 맞는다: 돌풍이 동쪽으로 숲을 훑고 지나가므로 서 있는 자리에 따라 차례로 흔들린다.
// 나무는 통째로 천천히 휘기만 한다. 블록마다 따로 움직이거나 한 픽셀씩 끊으면 덩어리들이 제각각 움직여 꿈틀거려 보인다.

import * as THREE from "three";

/** 모든 바람 셰이더가 함께 쓰는 시계. */
export const windTime = { value: 0 };

/** 건드려진 나무가 떨리는 빠르기 (라디안/초). */
export const SHAKE_RATE = 11;

/** 자리 p의 돌풍 세기 (0..1). 가끔 세게 불고 대체로 잔잔하다. */
export const GUST = /* glsl */ `
uniform float uTime;
float gustAt(vec2 p) {
  float w = dot(p, vec2(0.92, 0.38));
  float a = 0.5 + 0.5 * sin(uTime * 0.6 - w * 0.32), b = 0.5 + 0.5 * sin(uTime * 0.25 - w * 0.13 + 1.7);
  return a * a * (0.35 + 0.65 * b);
}
`;

// shake: 건드려진 때, 세기, 밀린 방향.
// 휘는 정도는 높이만 따르므로, 블록들은 서로 떨어지지 않고 한 몸으로 기운다.
// 마지막에 세계의 방향을 모델의 방향으로 되돌린다 (모델은 저마다 돌아가 있고 크기도 다르다).
const HEAD = /* glsl */ `
${GUST}
attribute vec4 shake;
uniform vec2 uSway;
vec3 windOffset(vec3 pos) {
  vec2 base = instanceMatrix[3].xz;
  float phase = base.x * 1.7 + base.y * 2.3, h = clamp(pos.y / uSway.y, 0.0, 1.2), lean = h * h;
  float push = uSway.x * lean * (gustAt(base) + 0.25 * sin(uTime * 0.8 + phase));
  vec3 off = vec3(0.92 * push, 0.0, 0.38 * push);
  float age = uTime - shake.x;
  if (age >= 0.0 && age < 2.0) off.xz += shake.zw * (shake.y * lean * exp(-age * 3.0) * sin(age * ${SHAKE_RATE.toFixed(1)}));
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
