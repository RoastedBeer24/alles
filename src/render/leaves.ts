// 단풍나무에서 이따금 떨어지는 잎. 나무마다 몇 장씩, 바람을 타고 흔들리며 내려와 잠깐 땅에 머물다 사라진다.

import * as THREE from "three";
import { heightAt, type GameMap } from "../sim/map";
import { Bins, type Frame } from "./near";
import { GUST, windTime } from "./wind";
import { PX } from "./view";

const PER_TREE = 5;
const COLORS = ["#c8602a", "#e08a3c", "#a8431f", "#d9742e"];

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 269.5 + b * 183.3) * 43758.5453;
  return s - Math.floor(s);
};

/** 화면 둘레에 있을 수 있는 단풍나무의 수. */
const MOST = 400;

export class FallingLeaves {
  readonly mesh: THREE.InstancedMesh;
  private bins: Bins<{ x: number; z: number; t: number; scale: number }>;
  private from = new THREE.InstancedBufferAttribute(new Float32Array(MOST * PER_TREE * 4), 4);
  private to = new THREE.InstancedBufferAttribute(new Float32Array(MOST * PER_TREE * 4), 4);

  constructor(private map: GameMap) {
    const trees = map.props.filter((p) => p.kind === "autumn" && p.place).map((p, t) => ({ x: p.place!.x, z: p.place!.z, scale: p.place!.scale, t }));
    this.bins = new Bins(trees, (p) => p);
    const g = new THREE.PlaneGeometry(PX * 2.4, PX * 2.4), mesh = (this.mesh = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial(), MOST * PER_TREE)), I = new THREE.Matrix4();
    for (let i = 0; i < MOST * PER_TREE; i++) mesh.setMatrixAt(i, I);
    mesh.setColorAt(0, new THREE.Color());
    mesh.count = 0;
    g.setAttribute("aFrom", this.from);
    g.setAttribute("aTo", this.to);
    // aTo.w초마다 한 번씩 떨어진다. 4초 동안 내려오고, 3초 동안 누워 있다가 사라진다.
    (mesh.material as THREE.Material).onBeforeCompile = (sh) => {
      sh.uniforms.uTime = windTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", `#include <common>\n${GUST}\nattribute vec4 aFrom;\nattribute vec4 aTo;`)
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `
          float t = mod(uTime + aFrom.w * aTo.w, aTo.w), k = min(1.0, t / 4.0), s = aFrom.w * 40.0;
          vec3 at = mix(aFrom.xyz, aTo.xyz, vec3(k * k * 0.4 + k * 0.6, k, k));
          at.x += sin(t * 2.6 + s) * 0.16 * (1.0 - k) * min(1.0, t);
          at = floor(at * 32.0 + 0.5) / 32.0;
          float turn = abs(sin(t * 5.0 + s)), size = t < 7.0 ? 1.0 : 0.0;
          vec3 transformed = at + vec3(position.x, position.y * (k < 1.0 ? 0.4 + 0.6 * turn : 0.5), 0.0) * size;`,
        )
        .replace("#include <beginnormal_vertex>", "vec3 objectNormal = vec3(0.0, 0.5, 0.866);");
    };
    mesh.frustumCulled = false;
  }

  /** 카메라 둘레의 나무에서만 떨어진다. */
  show(f: Frame): void {
    const { map, mesh, from, to } = this, c = new THREE.Color();
    let n = 0;
    for (const { x, z, scale, t } of this.bins.within(f.x0, f.z0, f.x1, f.z1)) {
      if (n >= MOST) break;
      const y = heightAt(map, x, z);
      for (let k = 0; k < PER_TREE; k++) {
        const i = n * PER_TREE + k, a = hash(t, k) * Math.PI * 2, r = 0.45 + hash(k, t + 9) * 0.4, sx = x + Math.cos(a) * r, sz = z + Math.sin(a) * r;
        // 바람이 부는 동쪽으로 밀려가며 떨어진다
        const ex = Math.min(map.w - 0.1, sx + 0.7 + hash(t + 3, k) * 1.5), ez = Math.min(map.h - 0.1, sz + 0.2 + hash(t, k + 5) * 0.8);
        from.setXYZW(i, sx, y + (1.75 + hash(t, k + 20) * 0.5) * scale, sz, hash(t + 31, k));
        to.setXYZW(i, ex, heightAt(map, ex, ez) + 0.04, ez, 11 + hash(t, k + 40) * 9);
        mesh.setColorAt(i, c.set(COLORS[Math.floor(hash(t + 7, k) * COLORS.length)]));
      }
      n++;
    }
    mesh.count = n * PER_TREE;
    from.needsUpdate = to.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    this.mesh.dispose();
  }
}
