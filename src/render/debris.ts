// 맞은 자리에서 튀는 네모 조각들. 캐릭터와 같은 블록 느낌이고, 맞은 방향으로 날아가 바닥에 튕긴다.

import * as THREE from "three";
import { heightAt, type GameMap } from "../sim/map";

const MAX = 260;
const GRAVITY = 15;

interface Bit {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  spin: number;
  size: number;
  t: number;
  life: number;
}

export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private bits: (Bit | null)[] = Array(MAX).fill(null);
  private next = 0;
  private o = new THREE.Object3D();
  private color = new THREE.Color();

  constructor(private map: GameMap) {
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ emissive: 0x181010 }), MAX);
    this.mesh.frustumCulled = false;
    this.o.scale.setScalar(0);
    this.o.updateMatrix();
    for (let i = 0; i < MAX; i++) {
      this.mesh.setMatrixAt(i, this.o.matrix);
      this.mesh.setColorAt(i, this.color);
    }
  }

  /** (dx, dz) 쪽으로 n개를 흩뿌린다. force는 날아가는 세기. */
  burst(x: number, y: number, z: number, dx: number, dz: number, n: number, force: number, colors: string[]): void {
    for (let i = 0; i < n; i++) {
      const a = (Math.random() - 0.5) * 1.7, c = Math.cos(a), s = Math.sin(a), v = force * (0.35 + Math.random() * 0.9), k = this.next;
      this.next = (k + 1) % MAX;
      this.bits[k] = {
        x: x + (Math.random() - 0.5) * 0.2, y: y + (Math.random() - 0.5) * 0.25, z: z + (Math.random() - 0.5) * 0.2,
        vx: (dx * c - dz * s) * v, vy: 1.2 + Math.random() * force * 0.8, vz: (dx * s + dz * c) * v,
        spin: Math.random() * 9, size: (1.4 + Math.floor(Math.random() * 3)) / 32, t: 0, life: 0.55 + Math.random() * 0.6,
      };
      this.mesh.setColorAt(k, this.color.set(colors[i % colors.length]));
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }

  update(dt: number): void {
    let any = false;
    for (let i = 0; i < MAX; i++) {
      const b = this.bits[i];
      if (!b) continue;
      any = true;
      b.t += dt;
      b.vy -= GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      const floor = heightAt(this.map, b.x, b.z) + b.size / 2;
      if (b.y < floor) (b.y = floor), (b.vy = Math.abs(b.vy) * 0.35), (b.vx *= 0.5), (b.vz *= 0.5), (b.spin *= 0.5);
      const left = 1 - b.t / b.life;
      this.o.position.set(b.x, b.y, b.z);
      this.o.rotation.set(b.t * b.spin, b.t * b.spin * 0.7, 0);
      this.o.scale.setScalar(left <= 0 ? 0 : b.size * Math.min(1, left * 3));
      this.o.updateMatrix();
      this.mesh.setMatrixAt(i, this.o.matrix);
      if (left <= 0) this.bits[i] = null;
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }
}
