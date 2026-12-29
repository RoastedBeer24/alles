// 황야의 풀불: 타는 자리의 불꽃, 바람을 타고 깔리는 연기, 검게 탄 땅과 주저앉은 풀.
// 어디가 타는지는 규칙(src/sim/heath.ts)이 글로 적어 보내고, 여기서는 그 글을 그림으로 옮긴다.

import * as THREE from "three";
import { BLAZE, cellsOf, readBurn, windAt } from "../sim/heath";
import { heightAt, type GameMap } from "../sim/map";
import { burnt, wind, windTime } from "./wind";

const FLAMES = 1500, PUFFS = 700, EACH = 11, HAZE = 5;
/** 다 탄 뒤에도 연기가 나는 시간 (초). */
const REEK = (BLAZE.smoke - BLAZE.burn) / 30;
const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** 조각들이 서 있는 자리(땅의 높이까지)와 저마다의 씨. */
function swarm(most: number, g: THREE.BufferGeometry, mat: THREE.MeshBasicMaterial, body: string, more: string): { mesh: THREE.InstancedMesh; seat: THREE.InstancedBufferAttribute } {
  const mesh = new THREE.InstancedMesh(g, mat, most), I = new THREE.Matrix4(), seat = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  for (let i = 0; i < most; i++) mesh.setMatrixAt(i, I);
  g.setAttribute("aSeat", seat);
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime: windTime, uWind: wind });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec4 aSeat;\nuniform float uTime;\nuniform vec2 uWind;\nvarying vec3 vHue;\nvarying vec4 vPuff;\nfloat h1(float k) { return fract(sin(aSeat.w * 91.7 + k * 47.3) * 4375.85); }")
      .replace("#include <begin_vertex>", `vec3 transformed;\n{\n${body}\n}`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vHue;\nvarying vec4 vPuff;").replace("#include <color_fragment>", `diffuseColor.rgb = vHue;\n${more}`);
  };
  mesh.frustumCulled = false;
  mesh.count = 0;
  return { mesh, seat };
}

export class Blaze {
  readonly group = new THREE.Group();
  /** 가장 가까운 불들: 둘레를 비추는 빛이 여기에 선다. */
  near: { x: number; y: number; z: number; r: number }[] = [];
  private text = "";
  private cells: Uint8Array;
  /** 지금 보이는 탄 정도와 타는 정도 (0..255). */
  private pix: Uint8Array<ArrayBuffer>;
  private tex: THREE.DataTexture;
  private reek = new Map<number, number>();
  private cols: number;
  private at = { x: 1e9, z: 1e9 };
  private stale = false;
  private moving = false;
  // 불꽃: 네모 조각이 솟으며 작아지고, 바람 쪽으로 눕는다
  private flames = swarm(FLAMES, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ fog: false }), /* glsl */ `
    float life = 0.5 + 0.5 * h1(1.0), t = fract(uTime / life + h1(2.0)), tall = 0.6 + 1.2 * h1(3.0) * h1(3.0);
    vec3 at = aSeat.xyz + vec3(uWind.x, 0.0, uWind.y) * t * t * tall * 0.9 + vec3(sin(uTime * 6.0 + aSeat.w * 30.0) * 0.05, t * tall, 0.0);
    float size = (0.1 + 0.2 * h1(4.0)) * (1.0 - t * 0.8);
    transformed = at + position * vec3(size, size * 1.7, size);
    float q = t * 4.0 + h1(5.0) * 1.2;
    vHue = q < 1.0 ? vec3(1.0, 0.95, 0.65) : q < 2.0 ? vec3(1.0, 0.7, 0.16) : q < 3.0 ? vec3(1.0, 0.42, 0.08) : q < 4.0 ? vec3(0.82, 0.18, 0.05) : vec3(0.32, 0.06, 0.05);`, "");
  // 연기: 카메라를 보는 픽셀 뭉치가 바람을 타고 흐르며 부풀었다가 옅어진다
  private puffs = swarm(PUFFS, new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }), /* glsl */ `
    float life = 4.5 + 2.5 * h1(1.0), t = fract(uTime / life + h1(2.0)), s = sin(aSeat.w * 40.0);
    vec3 at = aSeat.xyz + vec3(uWind.x, 0.0, uWind.y) * t * 9.0 + vec3(-uWind.y, 0.0, uWind.x) * s * t * 1.8 + vec3(0.0, 0.35 + t * (1.0 + 1.5 * h1(3.0)), 0.0);
    float size = (0.7 + 1.1 * h1(4.0)) * (0.45 + 0.9 * t);
    transformed = at + vec3(position.x * 1.35, position.y * 0.82, -position.y * 0.57) * size;
    vPuff = vec4(position.xy, size, aSeat.w * 50.0 + floor(t * 9.0));
    vHue = vec3(t, smoothstep(0.0, 0.15, t) * smoothstep(1.0, 0.5, t), h1(5.0));`, /* glsl */ `
    float grid = vPuff.z * 16.0;
    vec2 q = (floor(vPuff.xy * grid) + 0.5) / grid, i = q * 4.0;
    vec2 c = floor(i), f = fract(i);
    f = f * f * (3.0 - 2.0 * f);
    #define H(o) fract(sin(dot(c + o, vec2(127.1, 311.7)) + floor(vPuff.w)) * 43758.5453)
    float n = mix(mix(H(vec2(0.0)), H(vec2(1.0, 0.0)), f.x), mix(H(vec2(0.0, 1.0)), H(vec2(1.0)), f.x), f.y);
    float body = 1.0 - length(q) * 2.3 + (n - 0.5) * 0.7;
    if (body < 0.0) discard;
    float lit = step(0.5, n + q.y * 0.9);
    diffuseColor = vec4(mix(mix(vec3(0.055, 0.045, 0.05), vec3(0.2, 0.18, 0.185), vHue.x), mix(vec3(0.13, 0.1, 0.1), vec3(0.36, 0.33, 0.33), vHue.x), lit), vHue.y * (body > 0.22 ? 0.34 : 0.18));`);

  constructor(private map: GameMap) {
    const { cols, rows } = cellsOf(map);
    this.cols = cols;
    this.cells = new Uint8Array(cols * rows);
    this.pix = new Uint8Array(cols * rows * 4);
    this.tex = new THREE.DataTexture(this.pix, cols, rows);
    this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter;
    this.tex.needsUpdate = true;
    burnt.map.value = this.tex;
    burnt.size.value.set(cols * BLAZE.cell, rows * BLAZE.cell);
    this.puffs.mesh.renderOrder = 3;
    this.group.add(this.flames.mesh, this.puffs.mesh);
  }

  /** 규칙이 적어 보낸 글이 바뀌었으면 읽는다. */
  push(text: string, tick: number): void {
    const w = windAt(tick);
    wind.value.set(w.x, w.z);
    if (!text || text === this.text) return;
    const got = readBurn(this.map, text), first = !this.text;
    if (!got) return;
    this.text = text;
    for (let k = 0; k < got.length; k++) {
      if (this.cells[k] === 1 && got[k] === 2) this.reek.set(k, REEK);
      // 이미 다 탄 채로 들어섰으면 서서히 검어지지 않는다
      if (first && got[k] === 2) this.pix[k * 4] = 255;
    }
    this.cells = got;
    this.stale = this.moving = true;
  }

  update(dt: number, x: number, z: number): void {
    if (this.moving) this.char(dt);
    for (const [k, left] of this.reek) left <= dt ? (this.reek.delete(k), (this.stale = true)) : this.reek.set(k, left - dt);
    if (!this.stale && Math.hypot(x - this.at.x, z - this.at.z) < 3) return;
    this.at = { x, z };
    this.stale = false;
    this.gather(x, z);
  }

  /** 땅이 서서히 검어지고, 불씨가 사그라든다. */
  private char(dt: number): void {
    const up = Math.ceil(dt * 150), down = Math.ceil(dt * 90);
    let more = false;
    for (let k = 0; k < this.cells.length; k++) {
      const i = k * 4, c = this.cells[k], was = this.pix[i], hot = this.pix[i + 1];
      if (c && was < 255) (this.pix[i] = Math.min(255, was + up)), (more = true);
      const want = c === 1 ? 255 : 0;
      if (hot !== want) (this.pix[i + 1] = hot < want ? Math.min(want, hot + up * 2) : Math.max(want, hot - down)), (more = true);
    }
    this.moving = more;
    this.tex.needsUpdate = true;
  }

  /** 보이는 둘레의 타는 칸에 불꽃과 연기를 세운다. */
  private gather(x: number, z: number): void {
    const on: { k: number; x: number; z: number; d: number }[] = [], smoke: typeof on = [], c = BLAZE.cell;
    const seen = (k: number, list: typeof on, far: number) => {
      const px = (k % this.cols + 0.5) * c, pz = (Math.floor(k / this.cols) + 0.5) * c;
      if (Math.abs(px - x) < 24 + far && pz > z - 24 - far && pz < z + 15 + far) list.push({ k, x: px, z: pz, d: Math.hypot(px - x, pz - z) });
    };
    for (let k = 0; k < this.cells.length; k++) if (this.cells[k] === 1) seen(k, on, 0), seen(k, smoke, 8);
    for (const k of this.reek.keys()) seen(k, smoke, 8);
    on.sort((a, b) => a.d - b.d);
    smoke.sort((a, b) => a.d - b.d);
    const fill = (s: Blaze["flames"], list: typeof on, each: number, most: number, wide: number) => {
      let n = 0;
      // 칸이 많으면 가까운 것부터 채우되, 먼 불도 듬성듬성 남긴다
      const step = Math.max(1, (list.length * each) / most);
      for (let q = 0; q < list.length * each && n < most; q += step) {
        const i = Math.floor(q), p = list[Math.floor(i / each)], a = p.x + (hash(p.k, i % each) - 0.5) * c * wide, b = p.z + (hash(i % each, p.k + 7) - 0.5) * c * wide;
        s.seat.setXYZW(n++, a, heightAt(this.map, a, b), b, hash(p.k + 3, (i % each) + 11));
      }
      s.mesh.count = n;
      s.seat.needsUpdate = true;
    };
    fill(this.flames, on, EACH, FLAMES, 1.15);
    fill(this.puffs, smoke, HAZE, PUFFS, 1.4);
    this.near = on.slice(0, 2).map((p) => ({ x: p.x, y: heightAt(this.map, p.x, p.z), z: p.z, r: 1.5 }));
  }

  dispose(): void {
    for (const s of [this.flames, this.puffs]) s.mesh.geometry.dispose(), (s.mesh.material as THREE.Material).dispose(), s.mesh.dispose();
    this.tex.dispose();
    burnt.map.value = burnt.none;
    wind.value.set(0.92, 0.38);
  }
}
