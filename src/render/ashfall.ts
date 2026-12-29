// 잿빛 숲에 내리는 재. 카메라 둘레의 상자 안에서 같은 조각들이 돌고 돌며 내려온다. 재바람이 불면 옆으로 눕고 촘촘해진다.

import * as THREE from "three";
import type { GameMap } from "../sim/map";
import { windTime } from "./wind";
import { PX } from "./view";

const MOST = 1500;
/** 조각들이 도는 상자의 크기 (칸). */
const BOX = [44, 11, 34];
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export class Ashfall {
  readonly mesh: THREE.InstancedMesh;
  /** 재바람의 세기 (0..1). */
  gale = 0;
  /** 바람에 실려 간 거리. 세기가 바뀌어도 조각이 튀지 않게 쌓아 둔다. */
  private drift = { value: new THREE.Vector3() };
  private focus = { value: new THREE.Vector3() };
  private show = { value: 0 };
  private lean = { value: 0 };

  constructor(private map: GameMap) {
    const g = new THREE.PlaneGeometry(PX * 2, PX * 2), mesh = (this.mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }), MOST)), I = new THREE.Matrix4(), c = new THREE.Color();
    const seat = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    for (let i = 0; i < MOST; i++) {
      mesh.setMatrixAt(i, I);
      mesh.setColorAt(i, c.set(["#d8d2d0", "#b4aeb0", "#eee8e2", "#8e888e"][i % 4]));
      seat.setXYZW(i, hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4));
    }
    g.setAttribute("aSeat", seat);
    (mesh.material as THREE.Material).onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: windTime, uDrift: this.drift, uFocus: this.focus, uShow: this.show, uLean: this.lean });
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec4 aSeat;\nuniform vec3 uDrift, uFocus;\nuniform float uTime, uShow, uLean;")
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `
          vec3 box = vec3(${BOX.map((v) => v.toFixed(1)).join(", ")});
          vec3 at = aSeat.xyz * box + uDrift * (0.7 + 0.6 * aSeat.w);
          at.x += sin(uTime * 0.9 + aSeat.w * 40.0) * 0.3;
          at = uFocus + mod(at - uFocus + box * vec3(0.5, 0.04, 0.6), box) - box * vec3(0.5, 0.04, 0.6);
          at = floor(at * 32.0 + 0.5) / 32.0;
          float size = aSeat.w < uShow ? 0.7 + 0.8 * aSeat.x : 0.0;
          vec3 transformed = at + vec3(position.x * (1.0 + uLean * 2.5), position.y, 0.0) * size;`,
        );
    };
    mesh.frustumCulled = false;
    mesh.visible = false;
  }

  /** (x, y, z)를 보고 있다. indoor면 지붕 밑이라 재가 들지 않는다. */
  update(dt: number, x: number, y: number, z: number, indoor: boolean): void {
    const ash = this.map.paint.ash?.at(x, z) ?? 0, k = 1 - Math.exp(-dt * 1.5), g = this.gale;
    this.show.value += ((indoor ? 0 : Math.max(0, Math.min(1, (ash - 0.15) * 1.6)) * (0.28 + 0.72 * g)) - this.show.value) * k;
    this.lean.value += (g - this.lean.value) * k;
    const l = this.lean.value;
    this.drift.value.add(new THREE.Vector3(0.35 + l * 9, -0.5 - l * 1.6, 0.12 + l * 2.6).multiplyScalar(dt));
    this.focus.value.set(x, y, z);
    this.mesh.visible = this.show.value > 0.004;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
    this.mesh.dispose();
  }
}
