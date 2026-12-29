// 하늘을 나는 것의 그림자. 해가 비낀 그림자는 몸에서 한참 떨어진 데 지므로, 나는 동안에는 몸 바로 밑에 따로 깐다.
// 어디로 내려올지를 이 그림자로 안다: 낮을수록 작고 또렷하다.

import * as THREE from "three";
import { heightAt, type GameMap } from "../sim/map";

const N = 14, HALF = 3.4;

export class Shade {
  readonly mesh: THREE.Mesh;
  private u = { uFlap: { value: 0 }, uHigh: { value: 0 }, uShow: { value: 0 } };

  constructor() {
    const g = new THREE.PlaneGeometry(HALF * 2, HALF * 2, N, N).rotateX(-Math.PI / 2);
    g.setAttribute("aSpot", new THREE.Float32BufferAttribute(new Float32Array((N + 1) ** 2 * 2), 2));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: "attribute vec2 aSpot;\nvarying vec2 vP;\nvoid main() { vP = aSpot; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: /* glsl */ `
      varying vec2 vP;
      uniform float uFlap, uHigh, uShow;
      void main() {
        // x는 날개 쪽, y는 머리 쪽
        vec2 p = (floor(vP * 16.0) + 0.5) / 16.0;
        p /= 1.0 + uHigh * 0.05;
        float x = abs(p.x), span = 2.5 - 0.7 * uFlap;
        float lead = 0.62 - 0.12 * x + 0.3 * sin(min(x, 2.0) * 1.6), trail = -0.75 + 0.22 * x + 0.16 * abs(sin(x * 3.4));
        float wing = x < span ? min(min(lead - p.y, p.y - trail), (span - x) * 0.8) : -1.0;
        float body = 0.36 - length(p * vec2(1.0, 0.42)), tail = min(0.16 - x + 0.04 * p.y, min(p.y + 2.9, -p.y)), neck = min(0.17 - x, min(p.y, 1.7 - p.y));
        float d = max(max(wing, body), max(tail, neck)), soft = 0.05 + uHigh * 0.05;
        if (d < -soft * 0.4) discard;
        gl_FragColor = vec4(0.03, 0.02, 0.06, (d > soft ? 1.0 : 0.6) * uShow);
      }`,
    }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 0.3;
  }

  update(map: GameMap, x: number, y: number, z: number, yaw: number, time: number): void {
    const at = this.mesh.geometry.getAttribute("position"), spot = this.mesh.geometry.getAttribute("aSpot"), floor = heightAt(map, x, z), high = Math.max(0, y - floor), c = Math.cos(yaw), s = Math.sin(yaw);
    for (let j = 0, k = 0; j <= N; j++)
      for (let i = 0; i <= N; i++, k++) {
        const dx = (i / N * 2 - 1) * HALF, dz = (j / N * 2 - 1) * HALF;
        at.setY(k, heightAt(map, x + dx, z + dz) - floor + 0.06);
        // 모델의 앞(-Z)이 y가 되게 돌린다
        spot.setXY(k, dx * c - dz * s, -(dx * s + dz * c));
      }
    at.needsUpdate = spot.needsUpdate = true;
    this.mesh.position.set(x, floor, z);
    this.u.uHigh.value = high;
    this.u.uFlap.value = 0.5 + 0.5 * Math.sin(time * 4.8);
    this.u.uShow.value = Math.min(1, high * 1.2) * Math.max(0.34, 0.8 - high * 0.05);
  }

  dispose(): void {
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}
