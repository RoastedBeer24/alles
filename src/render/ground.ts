// 바닥에 깔린 것들: 기름, 불, 물, 얼음, 전기, 독, 그리고 부서진 물건에서 나온 전리품.
// 무늬는 셰이더가 칸마다 32픽셀로 그리고, 불꽃은 캐릭터와 같은 네모 조각이 솟는다.

import * as THREE from "three";
import { type Flags, footing } from "../sim/deck";
import type { GameMap } from "../sim/map";
import type { DropState, PatchKind, PatchState } from "../sim/types";
import { drape, sheet } from "./marks";
import { make } from "./prop-models";

const LOOK: Record<PatchKind, number> = { oil: 0, fire: 1, water: 2, ice: 3, shock: 4, poison: 5, ember: 6, spirit: 7, moon: 8, swarm: 9, hunger: 10, guardian: 11 };
const VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const FRAG = /* glsl */ `
varying vec2 vP;
uniform float uT, uR, uShow, uSeed;
uniform int uKind;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSeed) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float l = length(p), edge = uR * uShow * (0.8 + 0.28 * noise(p / max(l, 0.01) * 1.7 + 9.0)) - l;
  if (edge < 0.0) discard;
  float n = noise(p * 3.0), m = noise(p * 7.0 + 3.0), rim = step(edge, 0.05);
  vec3 c;
  float a;
  if (uKind == 0) {
    // 기름: 어둡고 번들거리며, 무지갯빛 얼룩이 천천히 흐른다
    float s = noise(p * 2.2 + vec2(uT * 0.1, 0.0));
    c = mix(vec3(0.09, 0.06, 0.05), vec3(0.22, 0.15, 0.08), step(0.55, n));
    if (s > 0.62 && s < 0.68) c = vec3(0.36, 0.26, 0.42);
    if (s > 0.7 && m > 0.5) c = vec3(0.62, 0.5, 0.3);
    a = 0.86;
  } else if (uKind == 1) {
    // 불: 그을린 바닥 위로 붉은 불씨가 일렁인다
    float h = noise(p * 5.0 + vec2(0.0, uT * 2.2)) + 0.35 * m;
    c = h > 0.95 ? vec3(1.0, 0.86, 0.4) : h > 0.72 ? vec3(1.0, 0.5, 0.12) : h > 0.5 ? vec3(0.72, 0.18, 0.06) : vec3(0.13, 0.06, 0.05);
    a = h > 0.5 ? 0.92 : 0.7;
  } else if (uKind == 2 || uKind == 4) {
    // 물웅덩이: 가장자리는 밝고 안에는 물결의 빛이 스친다
    float s = noise(p * 4.0 + vec2(uT * 0.5, uT * 0.3));
    c = rim > 0.5 ? vec3(0.62, 0.84, 0.9) : s > 0.72 ? vec3(0.55, 0.8, 0.9) : mix(vec3(0.16, 0.36, 0.5), vec3(0.22, 0.46, 0.6), step(0.5, n));
    a = 0.72;
    if (uKind == 4) {
      // 전기: 가는 줄기가 튀어 다닌다
      float f = floor(uT * 14.0), z = abs(noise(p * 4.5 + f * 7.3) - 0.5), y = abs(noise(p * 3.0 - f * 3.1) - 0.5);
      if (min(z, y) < 0.022) c = vec3(1.0, 1.0, 1.0), a = 1.0;
      else if (min(z, y) < 0.06) c = vec3(0.45, 0.72, 1.0), a = 0.95;
    }
  } else if (uKind == 3) {
    // 얼음: 희고 푸른 판에 금이 가 있다
    float k = abs(noise(p * 3.4) - 0.5);
    c = rim > 0.5 || k < 0.02 ? vec3(0.95, 0.99, 1.0) : mix(vec3(0.58, 0.78, 0.9), vec3(0.74, 0.89, 0.96), step(0.5, m));
    a = 0.85;
  } else if (uKind == 5) {
    float s = noise(p * 4.0 + vec2(0.0, uT * 0.7));
    c = s > 0.7 ? vec3(0.76, 0.9, 0.3) : mix(vec3(0.2, 0.32, 0.12), vec3(0.36, 0.5, 0.16), step(0.5, n));
    a = 0.7;
  } else if (uKind >= 7) {
    // 주문의 자리: 바닥이 비치는 빛의 무늬. 돌고, 일렁이고, 기어 다닌다
    float ang = atan(p.y, p.x), R = uR * uShow, ring = smoothstep(0.16, 0.0, abs(l - R * 0.86));
    if (uKind == 7) {
      float rune = step(0.5, fract((ang + uT * 0.6) * 1.91)) * smoothstep(0.1, 0.0, abs(l - R * 0.66));
      c = mix(vec3(0.42, 0.6, 1.0), vec3(0.94, 0.98, 1.0), max(ring, rune));
      a = max(0.16, 0.85 * max(ring, rune));
    } else if (uKind == 8) {
      float s = noise(p * 2.6 + vec2(uT * 0.2, -uT * 0.14));
      c = mix(vec3(0.5, 0.62, 0.94), vec3(0.96, 0.98, 1.0), step(0.62, s) + ring);
      a = 0.34 + 0.3 * step(0.62, s) + 0.3 * ring;
    } else if (uKind == 9) {
      // 벌레: 작은 점들이 저마다 다른 쪽으로 긴다
      vec2 q = p * 5.0, id = floor(q + vec2(sin(uT * 2.0 + p.y * 3.0), cos(uT * 1.7 + p.x * 3.0)) * 0.7);
      float on = step(0.52, hash(id + floor(uT * 3.0)));
      c = on > 0.5 ? mix(vec3(0.1, 0.09, 0.04), vec3(0.46, 0.46, 0.16), hash(id + 5.0)) : vec3(0.26, 0.24, 0.1);
      a = on > 0.5 ? 0.92 : 0.3;
    } else if (uKind == 10) {
      float s = noise(p * 2.4 + vec2(cos(ang + uT * 0.5), sin(ang - uT * 0.4)) * 1.4), star = step(0.985, hash(floor(p * 9.0) + floor(uT * 0.7)));
      c = star > 0.5 ? vec3(0.86, 0.78, 1.0) : mix(vec3(0.02, 0.01, 0.05), vec3(0.24, 0.12, 0.42), step(0.6, s));
      a = 0.9;
    } else {
      float arm = smoothstep(0.7, 1.0, sin(ang * 5.0 - uT * 3.0)) * step(0.45, l / R);
      c = mix(vec3(1.0, 0.8, 0.36), vec3(1.0, 0.98, 0.84), max(arm, ring));
      a = 0.03 + 0.68 * max(arm, ring);
    }
  } else discard;
  gl_FragColor = vec4(pow(c, vec3(2.2)) * (uKind == 1 ? 1.5 : uKind == 7 || uKind == 8 || uKind == 11 ? 1.35 : 1.0), a);
  #include <colorspace_fragment>
}`;

interface Laid {
  s: PatchState;
  mesh: THREE.Mesh | null;
  show: { value: number };
  kind: { value: number };
  r: { value: number };
  gone: boolean;
}
const FLAMES = 240;
const FIRE = ["#fff3a6", "#ffc23d", "#ff8a2a", "#e8501d", "#8a1f17"].map((c) => new THREE.Color(c));
const GHOST = ["#eaf4ff", "#8cb8ff", "#5a86e0", "#fff4c8", "#ffd060"].map((c) => new THREE.Color(c));

export class GroundLayer {
  readonly group = new THREE.Group();
  private laid = new Map<number, Laid>();
  private time = { value: 0 };
  private flames: THREE.InstancedMesh;
  /** 자리를 지키는 빛나는 무기와 도는 수호령. */
  private spirits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.86 }), 64);
  private lights = [0, 1].map(() => new THREE.PointLight("#ff9a4a", 0, 9, 1.6));
  private o = new THREE.Object3D();
  private drops = new Map<number, THREE.Object3D>();
  /** 막 떨어진 꾸러미가 튀는 동안. opened는 처음 받은 때. */
  private hops = new Map<number, { y: number; t: number }>();
  private opened = 0;
  private pouch = [
    new THREE.Mesh(new THREE.BoxGeometry(7 / 32, 6 / 32, 7 / 32).translate(0, 3 / 32, 0), new THREE.MeshLambertMaterial({ color: "#9a6a3c" })),
    new THREE.Mesh(new THREE.BoxGeometry(4 / 32, 3 / 32, 4 / 32).translate(0, 7.5 / 32, 0), new THREE.MeshLambertMaterial({ color: "#6b4424" })),
    new THREE.Mesh(new THREE.BoxGeometry(5 / 32, 1 / 32, 5 / 32).translate(0, 6 / 32, 0), new THREE.MeshLambertMaterial({ color: "#e0b84c" })),
  ];

  /** 세워진 이야기 표시. */
  flags: Flags = new Set<string>();

  constructor(public map: GameMap) {
    this.flames = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial(), FLAMES);
    this.flames.frustumCulled = false;
    this.flames.count = 0;
    for (let i = 0; i < FLAMES; i++) this.flames.setColorAt(i, FIRE[0]);
    this.spirits.frustumCulled = false;
    this.spirits.count = 0;
    this.spirits.setColorAt(0, FIRE[0]);
    this.group.add(this.flames, this.spirits, ...this.lights);
  }

  /** 파도가 치는 곳에서 수면이 평소보다 높은 만큼. */
  tide = 0;

  private lay(s: PatchState): Laid {
    const show = { value: 0 }, kind = { value: LOOK[s.kind] }, r = { value: s.r }, it: Laid = { s, mesh: null, show, kind, r, gone: false };
    // 모닥불의 불씨는 모닥불 그림이 대신한다
    if (s.kind === "ember") return it;
    const wl = this.map.waterLevel, river = wl !== null && Math.abs(s.y - wl - this.tide) < (this.map.surge ? 0.05 : 1e-6), R = s.r * 1.3;
    const walks = s.kind === "guardian";
    const on = drape(this.map, this.flags, s.x, s.z, s.y, 0.035), under = on.y - s.y;
    const g = sheet(R, R, R, river || walks ? 1 : Math.ceil(R * 5), 0, (dx, dz) => (walks ? 0.12 : river ? 0.03 : on.at(dx, dz) + under));
    const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: this.time, uR: r, uShow: show, uSeed: { value: (s.id % 17) * 1.7 }, uKind: kind }, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    it.mesh = new THREE.Mesh(g, mat);
    it.mesh.position.set(s.x, s.y, s.z);
    it.mesh.renderOrder = s.kind === "fire" ? 0.6 : 0.4;
    this.group.add(it.mesh);
    return it;
  }

  /** 맵이 바뀌었다. 이미 놓여 있던 꾸러미는 튀어 오르지 않는다. */
  settle(): void {
    this.opened = this.time.value;
    this.hops.clear();
  }

  push(list: PatchState[], drops: DropState[]): void {
    const seen = new Set<number>();
    for (const s of list) {
      seen.add(s.id);
      const old = this.laid.get(s.id);
      if (!old) this.laid.set(s.id, this.lay(s));
      else {
        old.s = s;
        old.kind.value = LOOK[s.kind];
        old.r.value = s.r;
        // 수호령은 시전자를 따라다닌다
        if (old.mesh && s.kind === "guardian") old.mesh.position.set(s.x, s.y, s.z);
        old.gone = false;
      }
    }
    for (const [id, p] of this.laid) if (!seen.has(id)) p.gone = true;
    const have = new Set<number>();
    for (const d of drops) {
      have.add(d.id);
      const old = this.drops.get(d.id);
      if (old) {
        old.userData.y = d.y;
        const h = this.hops.get(d.id);
        if (h) h.y = d.y;
        continue;
      }
      const g = new THREE.Group();
      if (d.arm) void make("arm", d.arm - 1).then(({ holder }) => (holder.position.y = 0.05, g.add(holder)));
      else g.add(...this.pouch.map((m) => m.clone()));
      g.children.forEach((c) => (c.castShadow = true));
      g.position.set(d.x, d.y, d.z);
      g.userData.y = d.y;
      g.rotation.y = d.id * 1.3;
      this.group.add(g);
      this.drops.set(d.id, g);
      // 놀던 중에 새로 생긴 것은 톡 튀어나와 떨어진다
      if (this.time.value - this.opened > 0.5) this.hops.set(d.id, { y: d.y, t: 0 });
    }
    for (const [id, g] of this.drops)
      if (!have.has(id)) {
        this.group.remove(g);
        this.drops.delete(id);
        this.hops.delete(id);
      }
  }

  update(dt: number, near: { x: number; z: number }, wild: { x: number; y: number; z: number; r: number }[] = [], charred: { x: number; y: number; z: number; char: number }[] = []): void {
    this.time.value += dt;
    // 딛고 있던 상자가 치워져 떨어지는 꾸러미
    for (const g of this.drops.values()) if (g.position.y !== g.userData.y) g.position.y += Math.sign(g.userData.y - g.position.y) * Math.min(Math.abs(g.userData.y - g.position.y), dt * 6);
    for (const [id, h] of this.hops) {
      const g = this.drops.get(id)!, k = (h.t += dt), up = k < 0.42 ? 0.3 + 1.6 * k - 5.5 * k * k : k < 0.62 ? 0.9 * (k - 0.42) - 4.5 * (k - 0.42) ** 2 : 0;
      g.position.y = h.y + Math.max(0, up);
      g.rotation.x = k < 0.42 ? (0.42 - k) * 1.8 : 0;
      if (k >= 0.62) (g.position.y = h.y), this.hops.delete(id);
    }
    let n = 0, m = 0;
    const block = (x: number, y: number, z: number, w: number, h: number, d: number, yaw: number, tilt: number, tint: THREE.Color) => {
      if (m >= 64) return;
      this.o.position.set(x, y, z);
      this.o.scale.set(w, h, d);
      this.o.rotation.set(0, yaw, tilt);
      this.o.updateMatrix();
      this.spirits.setMatrixAt(m, this.o.matrix);
      this.spirits.setColorAt(m++, tint);
    };
    const T = this.time.value, fires: { x: number; y: number; z: number; r: number }[] = [...wild];
    for (const [id, p] of this.laid) {
      const fade = p.gone ? 0 : p.s.left >= 0 && p.s.left < 1 ? p.s.left : 1;
      p.show.value += Math.sign(fade - p.show.value) * Math.min(Math.abs(fade - p.show.value), dt * 4);
      if (p.gone && p.show.value <= 0) {
        if (p.mesh) {
          this.group.remove(p.mesh);
          p.mesh.geometry.dispose();
          (p.mesh.material as THREE.Material).dispose();
        }
        this.laid.delete(id);
        continue;
      }
      if (p.s.kind === "spirit" && !p.gone) {
        // 45틱마다 한 번 내리치는 박자에 맞춘다: 들었다가 떨어진다
        const t = (T / 1.5 + id * 0.37) % 1, y = p.s.y + 0.75 + (t < 0.7 ? t * 0.7 : (1 - t) * 1.6), yaw = T * 0.9 + id;
        block(p.s.x, y + 0.42, p.s.z, 0.13, 0.9, 0.05, yaw, 0, GHOST[0]);
        block(p.s.x, y - 0.06, p.s.z, 0.44, 0.09, 0.09, yaw, 0, GHOST[1]);
        block(p.s.x, y - 0.24, p.s.z, 0.08, 0.28, 0.08, yaw, 0, GHOST[2]);
      } else if (p.s.kind === "guardian" && !p.gone)
        for (let i = 0; i < 5; i++) {
          const a = T * 1.5 + (i * Math.PI * 2) / 5, r = p.s.r * 0.72, x = p.s.x + Math.cos(a) * r, z = p.s.z + Math.sin(a) * r, y = p.s.y + 0.7 + Math.sin(T * 3 + i * 2) * 0.12;
          block(x, y, z, 0.2, 0.26, 0.2, -a, 0, GHOST[3]);
          block(x - Math.cos(a - 1.57) * -0.02, y - 0.26, z, 0.13, 0.26, 0.13, -a, 0.2, GHOST[4]);
          for (const k of [-1, 1]) block(x + Math.sin(a) * 0.17 * k, y + 0.02, z - Math.cos(a) * 0.17 * k, 0.05, 0.18, 0.24, -a, k * 0.5, GHOST[4]);
        }
      if (p.s.kind !== "fire") continue;
      fires.push(p.s);
      // 불꽃 조각: 저마다 제 주기로 솟았다가 작아지며 사라진다
      const R = p.s.r * p.show.value, many = Math.min(40, Math.ceil(p.s.r * p.s.r * 16));
      for (let i = 0; i < many && n < FLAMES; i++) {
        const h = (k: number) => { const v = Math.sin((id * 31 + i * 7 + k) * 127.1) * 43758.5453; return v - Math.floor(v); };
        const life = 0.45 + h(1) * 0.4, t = (T / life + h(2)) % 1, a = h(3) * 6.283 + Math.floor(T / life + h(2)) * 2.4, r = Math.sqrt(h(4)) * R * 0.9, x = p.s.x + Math.cos(a) * r, z = p.s.z + Math.sin(a) * r;
        const y = Math.max(p.s.y, footing(this.map, x, z, p.s.y, this.flags)), size = (0.05 + 0.1 * h(5)) * (1 - t * 0.85) * (0.4 + 0.6 * p.show.value);
        this.o.position.set(x + Math.sin(T * 5 + i) * 0.03, y + 0.04 + t * (0.35 + 0.45 * h(6)), z);
        this.o.scale.set(size, size * 1.7, size);
        this.o.rotation.set(0, i, 0);
        this.o.updateMatrix();
        this.flames.setMatrixAt(n, this.o.matrix);
        this.flames.setColorAt(n++, FIRE[Math.min(4, Math.floor(t * 4 + h(7) * 1.2))]);
      }
    }
    // 타는 상자와 통은 옆구리를 타고 불이 오른다. 꺼진 것에는 그을음만 남는다
    for (const c of charred) {
      if (!fires.some((f) => Math.hypot(f.x - c.x, f.z - c.z) < 0.3 && Math.abs(f.y - c.y) < 0.6)) continue;
      const many = 8 + Math.round(c.char * 16);
      for (let i = 0; i < many && n < FLAMES; i++) {
        const life = 0.5 + ((i * 0.37) % 1) * 0.4, t = (T / life + i * 0.618) % 1, a = i * 2.4 + Math.floor(T / life + i * 0.618) * 1.7, low = ((i * 0.29) % 1) * (0.1 + 0.35 * c.char), size = (0.06 + 0.07 * ((i * 0.53) % 1)) * (1 - t * 0.85);
        this.o.position.set(c.x + Math.cos(a) * 0.29, c.y + low + t * 0.45, c.z + Math.sin(a) * 0.29);
        this.o.scale.set(size, size * 1.8, size);
        this.o.rotation.set(0, i, 0);
        this.o.updateMatrix();
        this.flames.setMatrixAt(n, this.o.matrix);
        this.flames.setColorAt(n++, FIRE[Math.min(4, Math.floor(t * 4 + ((i * 0.7) % 1) * 1.2))]);
      }
    }
    this.spirits.count = m;
    this.spirits.instanceMatrix.needsUpdate = true;
    this.spirits.instanceColor!.needsUpdate = true;
    this.flames.count = n;
    this.flames.instanceMatrix.needsUpdate = true;
    this.flames.instanceColor!.needsUpdate = true;
    // 가까운 불 둘이 둘레를 비춘다
    fires.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z));
    this.lights.forEach((l, i) => {
      const f = fires[i], want = f ? 9 * Math.min(1.5, f.r) * (0.85 + 0.15 * Math.sin(T * 17 + i)) : 0;
      if (f) l.position.set(f.x, f.y + 0.9, f.z + 0.5);
      l.intensity += (want - l.intensity) * Math.min(1, dt * 8);
    });
  }
}
