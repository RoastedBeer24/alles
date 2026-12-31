// 전투 그림: 베기의 궤적, 적이 노리는 범위, 날아가는 화살. 픽셀 크기는 바닥과 같게(한 칸에 32) 맞춘다.

import * as THREE from "three";
import { deckAt, type Flags, footing } from "../sim/deck";
import type { GameMap } from "../sim/map";
import type { ShotLook } from "../sim/classes";
import { lob, lobAt } from "../sim/things";
import type { ShotState } from "../sim/types";
import { PITCH } from "./view";

const VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

// vP는 휘두르는 사람을 원점으로, 앞을 +y로 본 자리(칸)다
const SLASH = /* glsl */ `
varying vec2 vP;
uniform float uT, uDir, uR, uArc;
uniform vec3 uHot, uMid, uCold;
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float r = length(p) / uR, a = atan(p.x, p.y) * uDir;
  // 앞머리는 빠르게 지나가고 꼬리가 뒤따라 걷힌다
  float head = mix(-uArc, uArc, 1.0 - pow(1.0 - clamp(uT / 0.4, 0.0, 1.0), 2.0)), tail = mix(-uArc, uArc, pow(clamp((uT - 0.15) / 0.85, 0.0, 1.0), 1.5));
  float k = (a - tail) / max(0.001, head - tail);
  if (a > head || a < tail) discard;
  // 초승달: 가운데가 두껍고 양 끝이 가늘다
  float thick = 0.42 * sin(3.14159 * clamp(k * 0.92 + 0.04, 0.0, 1.0)) * (1.0 - 0.5 * uT);
  if (r > 1.0 || r < 1.0 - thick) discard;
  float edge = (1.0 - r) / thick, heat = k * (1.0 - uT) * 1.5 - edge * 0.35;
  // 날이 지나간 바깥 테두리는 희게 타올라 빛이 번진다
  gl_FragColor = vec4(heat > 0.5 ? uHot * 1.05 : heat > 0.12 ? uMid : uCold, heat > 0.12 ? 0.95 : 0.95 - 0.6 * edge);
  #include <colorspace_fragment>
}`;

// 맞은 자리를 가르는 섬광. vP.x는 가르는 방향, vP.y는 두께 쪽 (-1..1)
const CUT = /* glsl */ `
varying vec2 vP;
uniform float uT, uStar;
uniform vec3 uHot, uMid;
void main() {
  float x = abs(vP.x), y = abs(vP.y), w = (1.0 - x) * (1.0 - uT);
  float k = uStar > 0.5 ? max(w - y * 7.0, (1.0 - y) * (1.0 - uT) - x * 7.0) : w * (0.5 + 0.5 * step(-0.6 + 2.2 * uT, vP.x + 1.0)) - y;
  if (k <= 0.0) discard;
  gl_FragColor = vec4(k > 0.22 ? uHot * 1.15 : uMid, 0.95);
  #include <colorspace_fragment>
}`;

const DANGER = /* glsl */ `
varying vec2 vP;
uniform float uT, uR, uArc, uLine, uP;
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float r, side;
  if (uLine > 0.5) {
    if (abs(p.x) > 0.05 || p.y < 0.45 || p.y > uR) discard;
    r = p.y / uR;
    side = 1.0;
  } else {
    float a = abs(atan(p.x, p.y));
    r = length(p) / uR;
    if (r > 1.0 || a > uArc || r < 0.2) discard;
    side = min((1.0 - r) * uR, (uArc - a) * r * uR);
  }
  // 바닥에 옅은 그늘처럼 깔린다. 닿을 때가 다가올수록 안쪽부터 조금씩 짙어지고, 겨냥선은 멀리 갈수록 흐려진다.
  float fill = step(r, uT), rim = step(side, 0.035), a = mix(0.1, 0.26, fill) + 0.16 * rim;
  if (uLine > 0.5) a = mix(0.16, 0.4, uT) * (1.0 - 0.7 * r);
  gl_FragColor = vec4(0.72, 0.2, 0.12, min(0.9, a * uP));
  #include <colorspace_fragment>
}`;

// 적이 보는 범위. 숨어 다닐 때만 옅게 깔리고, 낌새를 챌수록 붉어진다.
const SIGHT = /* glsl */ `
varying vec2 vP;
uniform float uR, uArc, uW;
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float a = abs(atan(p.x, p.y)), l = length(p), r = l / uR;
  if (r > 1.0 || a > uArc || l < 0.25) discard;
  float side = min((1.0 - r) * uR, (uArc - a) * l);
  gl_FragColor = vec4(mix(vec3(0.75, 0.7, 0.42), vec3(0.85, 0.22, 0.1), uW), 0.05 + 0.1 * uW + 0.16 * step(side, 0.04));
  #include <colorspace_fragment>
}`;

/** (x, z)에서 yaw 쪽을 앞으로 하는 네모 판. height가 자리마다의 높이를 정한다. */
export function sheet(half: number, front: number, back: number, n: number, yaw: number, height: (dx: number, dz: number) => number): THREE.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], off: boolean[] = [], fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      // 오른쪽은 앞을 시계 방향으로 90도 돌린 쪽
      const s = -half + (2 * half * i) / n, f = -back + ((front + back) * j) / n, dx = fx * f - fz * s, dz = fz * f + fx * s;
      const y = height(dx, dz);
      off.push(Number.isNaN(y));
      pos.push(dx, off[off.length - 1] ? 0 : y, dz);
      uv.push(s, f);
      if (i < n && j < n) {
        const a = j * (n + 1) + i;
        idx.push(a, a + 1, a + n + 1, a + 1, a + n + 2, a + n + 1);
      }
    }
  // 허공으로 비어져 나간 자리(NaN)에는 면을 두지 않는다
  for (let i = idx.length - 3; i >= 0; i -= 3) if (off[idx[i]] || off[idx[i + 1]] || off[idx[i + 2]]) idx.splice(i, 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

/** (x, z)를 가운데로 바닥에 까는 것의 높이. 다리 위에서는 널을 따라가고, 다리 밖의 허공은 비운다. y는 그것을 까는 몸의 높이. */
export function drape(m: GameMap, flags: Flags, x: number, z: number, y: number | undefined, lift: number): { y: number; deck: boolean; at: (dx: number, dz: number) => number } {
  const top = footing(m, x, z, y, flags), deck = deckAt(m, x, z, flags) === top;
  return { y: top, deck, at: (dx, dz) => { const h = footing(m, x + dx, z + dz, top, flags); return deck && h < top - 0.6 ? NaN : h - top + lift; } };
}

const flat = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>) =>
  new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader, uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide });

interface Mark {
  mesh: THREE.Mesh;
  t: { value: number };
  /** 궤적이 남은 시간. 범위 표시는 임자의 동작을 따른다. */
  life: number;
  by: number;
}

// 던질 물건이 떨어질 자리
const LANDING = /* glsl */ `
varying vec2 vP;
uniform float uT, uR;
uniform vec3 uCol;
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float l = length(p), a = atan(p.x, p.y);
  if (l > uR) discard;
  float ring = step(uR - 0.06, l) * step(0.0, sin(a * 10.0 + uT * 3.0));
  if (ring + step(l, 0.07) < 0.5 && l < uR - 0.06) { gl_FragColor = vec4(uCol, 0.1); return; }
  gl_FragColor = vec4(uCol, max(ring, step(l, 0.07)) * 0.85);
  #include <colorspace_fragment>
}`;

// 겨누는 기술이 닿을 자리. 부채꼴과 원은 옅게 채우고 테두리를 두른다. 선은 앞으로 흐르는 토막으로 그린다.
const AIM = /* glsl */ `
varying vec2 vP;
uniform float uT, uR, uArc, uLine, uFaint;
uniform vec3 uCol;
void main() {
  vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
  float a;
  if (uLine > 0.5) {
    if (p.y < 0.45 || p.y > uR || abs(p.x) > 0.05) discard;
    a = step(0.45, fract(p.y * 1.6 - uT * 1.4)) * 0.75 * (1.0 - 0.55 * p.y / uR);
  } else {
    float l = length(p), t = abs(atan(p.x, p.y));
    if (l > uR || t > uArc) discard;
    float side = min(uR - l, uArc > 3.2 ? 1e3 : (uArc - t) * l), rim = step(side, 0.055);
    a = uFaint > 0.5 ? rim * 0.34 * step(0.0, sin(atan(p.x, p.y) * floor(uR * 7.0))) : max(rim * 0.85, 0.16);
  }
  if (a < 0.01) discard;
  gl_FragColor = vec4(uCol, a);
  #include <colorspace_fragment>
}`;

/** 날아가는 마법의 색: 속, 겉, 꼬리. */
const SHOT: Partial<Record<ShotLook, [string, string, string]>> = {
  fire: ["#fff3a6", "#ff8a2a", "#c9281f"], frost: ["#ffffff", "#8cd4f8", "#3a8bd8"], force: ["#ffd0ff", "#c040e0", "#5a1a80"],
  holy: ["#ffffff", "#ffd25e", "#c4862e"], dart: ["#ffffff", "#c684ff", "#6b2cc0"], chaos: ["#ffffff", "#f070c0", "#4ac0e0"],
};
const HERO_TINT = ["#ffffff", "#a8dcf4", "#4a7fc0"], HEAVY_TINT = ["#ffffff", "#ffe08a", "#e08a34"], FOE_TINT = ["#fff2d8", "#f0a060", "#a83a2c"];

/** 던지는 곡선을 이루는 점의 최대 개수. */
const DOTS = 40;

export class Marks {
  readonly group = new THREE.Group();
  private slashes: Mark[] = [];
  private dangers = new Map<number, Mark>();
  private sights = new Map<number, { mesh: THREE.Mesh; key: string; w: { value: number } }>();
  /** 예고선의 진하기. */
  dangerPower = 1;
  private arrows = new Map<number, THREE.Object3D>();
  private arrowGeo: THREE.BufferGeometry[];
  private arrowMat: THREE.Material[];
  private knifeMat = ["#4a3020", "#dfe7ee", "#c8d0d8"].map((color) => new THREE.MeshLambertMaterial({ color }));
  private thornMat = ["#6a7a34", "#c8e070", "#5c8a30"].map((color) => new THREE.MeshLambertMaterial({ color, emissive: "#28340c" }));
  private dot = new THREE.Object3D();
  private dots = new THREE.InstancedMesh(new THREE.BoxGeometry(2 / 32, 2 / 32, 2 / 32), new THREE.MeshBasicMaterial({ color: "#fff0c0", transparent: true, opacity: 0.85, depthTest: false }), DOTS);
  private land = new THREE.Mesh(new THREE.BufferGeometry(), flat(LANDING, { uT: { value: 0 }, uR: { value: 1 }, uCol: { value: new THREE.Color() } }));
  private landKey = "";
  private trailGeo = new THREE.BoxGeometry(1 / 32, 1 / 32, 1.1).translate(0, 0, 0.8);
  private trailMat = new THREE.MeshBasicMaterial({ color: "#ffe6c0", transparent: true, opacity: 0.4, depthWrite: false });

  /** 세워진 이야기 표시. */
  flags: Flags = new Set<string>();

  constructor(public map: GameMap) {
    const box = (r: number, l: number, at: number) => new THREE.BoxGeometry(r / 32, r / 32, l / 32).translate(0, 0, at / 32);
    this.arrowGeo = [box(1.2, 14, 0), box(2.4, 3, -7.5), box(2.8, 3.5, 6.5)];
    this.arrowMat = ["#9a6a3c", "#e6ecee", "#c9563c"].map((color) => new THREE.MeshLambertMaterial({ color }));
    this.setupArc();
  }

  private setupArc(): void {
    this.dots.frustumCulled = this.land.frustumCulled = false;
    this.dots.renderOrder = 6;
    this.land.renderOrder = 1;
    this.dots.visible = this.land.visible = false;
    this.group.add(this.dots, this.land);
  }

  slash(x: number, y: number, z: number, yaw: number, blow: number, reach: number, foe: boolean, chop: boolean): void {
    const [hot, mid, cold] = (foe ? FOE_TINT : blow === 2 ? HEAVY_TINT : HERO_TINT).map((c) => ({ value: new THREE.Color(c) }));
    const t = { value: 0 }, R = reach + 0.12;
    // 옆으로 벤 자국은 살짝 기울고, 내려친 자국은 세로로 선다
    const tilt = chop ? 1.05 : blow === 0 ? 0.16 : -0.16, rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const mesh = new THREE.Mesh(sheet(R, R, R, 1, yaw, (dx, dz) => (dx * rx + dz * rz) * tilt), flat(SLASH, { uT: t, uDir: { value: blow === 1 ? 1 : -1 }, uR: { value: R }, uArc: { value: chop ? 1.15 : 1.5 }, uHot: hot, uMid: mid, uCold: cold }));
    mesh.position.set(x, y + (foe ? 0.42 : 0.55), z);
    mesh.renderOrder = 3;
    this.group.add(mesh);
    this.slashes.push({ mesh, t, life: 0.28, by: 0 });
  }

  /** 카메라를 보고 서는 섬광. angle은 화면에서 가르는 각도. star면 네 갈래로 반짝인다. */
  cut(x: number, y: number, z: number, angle: number, length: number, thick: number, colors: [string, string], star = false): void {
    const t = { value: 0 }, g = new THREE.PlaneGeometry(length, thick), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 - 1, uv.getY(i) * 2 - 1);
    const mat = flat(CUT, { uT: t, uStar: { value: star ? 1 : 0 }, uHot: { value: new THREE.Color(colors[0]) }, uMid: { value: new THREE.Color(colors[1]) } });
    mat.depthTest = star;
    const mesh = new THREE.Mesh(g, mat);
    mesh.rotation.set(-PITCH, 0, angle);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 4;
    this.group.add(mesh);
    this.slashes.push({ mesh, t, life: star ? 0.2 : 0.16, by: 0 });
  }

  /** 적이 노리는 범위를 바닥에 깐다. 땅의 굴곡을 따라간다. arc가 원의 절반을 넘으면 둥글게 깔린다. */
  danger(by: number, x: number, y: number, z: number, yaw: number, reach: number, arc: number, ranged: boolean): void {
    this.endDanger(by);
    const t = { value: 0 }, on = drape(this.map, this.flags, x, z, y, 0.05), len = reach + 0.1;
    const mesh = new THREE.Mesh(
      sheet(ranged ? 0.2 : len, len, arc > 3.15 ? len : 0, ranged ? 24 : on.deck ? 16 : 8, yaw, on.at),
      flat(DANGER, { uT: t, uR: { value: len }, uArc: { value: arc }, uLine: { value: ranged ? 1 : 0 }, uP: { value: this.dangerPower } }),
    );
    mesh.position.set(x, on.y, z);
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.dangers.set(by, { mesh, t, life: 0, by });
  }

  /** 적의 시야를 바닥에 깐다. half가 화면 뒤까지 넓을 수 있으므로 네모 판은 몸의 뒤쪽까지 덮는다. */
  sight(by: number, x: number, y: number, z: number, yaw: number, range: number, half: number, wary: number): void {
    const key = [x.toFixed(1), z.toFixed(1), yaw.toFixed(2), range.toFixed(1)].join(), old = this.sights.get(by);
    if (old?.key === key) return void (old.w.value = wary);
    this.endSight(by);
    const on = drape(this.map, this.flags, x, z, y, 0.06), w = { value: wary };
    const mesh = new THREE.Mesh(sheet(range, range, 0.3, Math.ceil(range * 2), yaw, on.at), flat(SIGHT, { uR: { value: range }, uArc: { value: half }, uW: w }));
    mesh.position.set(x, on.y, z);
    mesh.renderOrder = 1;
    this.group.add(mesh);
    this.sights.set(by, { mesh, key, w });
  }

  endSight(by: number): void {
    const s = this.sights.get(by);
    if (!s) return;
    this.drop(s.mesh);
    this.sights.delete(by);
  }

  private aims: { mesh: THREE.Mesh; key: string }[] = [];
  /** 겨누는 기술의 범위를 깐다. 빈 목록이면 지운다. */
  aim(list: { kind: "circle" | "cone" | "line"; x: number; z: number; r: number; yaw: number; arc: number; faint?: boolean; tint: string }[], time: number): void {
    while (this.aims.length > list.length) this.drop(this.aims.pop()!.mesh);
    list.forEach((s, i) => {
      const key = [s.kind, s.x.toFixed(2), s.z.toFixed(2), s.r.toFixed(2), s.yaw.toFixed(2), s.arc, s.faint, s.tint].join();
      if (this.aims[i]?.key !== key) {
        if (this.aims[i]) this.drop(this.aims[i].mesh);
        const on = drape(this.map, this.flags, s.x, s.z, undefined, 0.07), line = s.kind === "line";
        const mesh = new THREE.Mesh(
          sheet(line ? 0.1 : s.r, s.r, s.kind === "circle" ? s.r : line ? 0 : s.r * Math.max(0, -Math.cos(s.arc)), Math.min(26, Math.max(6, Math.ceil(s.r * 2.5))), s.yaw, on.at),
          flat(AIM, { uT: { value: 0 }, uR: { value: s.r }, uArc: { value: s.arc }, uLine: { value: line ? 1 : 0 }, uFaint: { value: s.faint ? 1 : 0 }, uCol: { value: new THREE.Color(s.tint) } }),
        );
        mesh.position.set(s.x, on.y, s.z);
        mesh.renderOrder = 1;
        this.group.add(mesh);
        this.aims[i] = { mesh, key };
      }
      (this.aims[i].mesh.material as THREE.ShaderMaterial).uniforms.uT.value = time;
    });
  }

  hasDanger(by: number): boolean {
    return this.dangers.has(by);
  }

  setDanger(by: number, t: number): void {
    const m = this.dangers.get(by);
    if (m) m.t.value = t;
  }

  endDanger(by: number): void {
    const m = this.dangers.get(by);
    if (!m) return;
    this.drop(m.mesh);
    this.dangers.delete(by);
  }

  private drop(m: THREE.Mesh): void {
    this.group.remove(m);
    m.geometry.dispose();
    (m.material as THREE.Material).dispose();
  }

  /** 던질 곡선과 떨어질 자리를 보여 준다. from이 없으면 지운다. */
  arc(from: { x: number; y: number; z: number } | null, to: { x: number; z: number }, r: number, hot: boolean, time: number): void {
    this.dots.visible = this.land.visible = !!from;
    if (!from) return;
    const on = drape(this.map, this.flags, to.x, to.z, undefined, 0.06), y = on.y, v = lob(to.x - from.x, to.z - from.z, y - from.y), n = Math.min(DOTS, Math.ceil(v.time * 22));
    for (let i = 0; i < n; i++) {
      const [x, h, z] = lobAt(v, ((i + ((time * 6) % 1)) / n) * v.time);
      this.dot.position.set(from.x + x, from.y + h, from.z + z);
      this.dot.updateMatrix();
      this.dots.setMatrixAt(i, this.dot.matrix);
    }
    this.dots.count = n;
    this.dots.instanceMatrix.needsUpdate = true;
    const mat = this.land.material as THREE.ShaderMaterial, key = `${to.x.toFixed(2)},${to.z.toFixed(2)},${r}`;
    mat.uniforms.uT.value = time;
    mat.uniforms.uR.value = r;
    mat.uniforms.uCol.value.set(hot ? "#ff8a3a" : "#fff0c0");
    (this.dots.material as THREE.MeshBasicMaterial).color.set(hot ? "#ffb060" : "#fff0c0");
    if (key === this.landKey) return;
    this.landKey = key;
    this.land.geometry.dispose();
    this.land.geometry = sheet(r, r, r, 8, 0, on.at);
    this.land.position.set(to.x, y, to.z);
  }

  /** 날아가는 것의 모양. 마지막 자식이 꼬리다. */
  private missile(look: ShotLook): THREE.Object3D {
    const o = new THREE.Group(), tint = SHOT[look];
    const cube = (size: number, color: string, z: number) => new THREE.Mesh(new THREE.BoxGeometry(size / 32, size / 32, size / 32).translate(0, 0, 0), new THREE.MeshBasicMaterial({ color })).translateZ(z / 32);
    if (tint) {
      const small = look === "dart" ? 0.65 : 1, core = cube(4 * small, tint[0], 0), shell = new THREE.Mesh(new THREE.BoxGeometry((7 * small) / 32, (7 * small) / 32, (7 * small) / 32), new THREE.MeshBasicMaterial({ color: tint[1], transparent: true, opacity: 0.6, depthWrite: false }));
      core.name = "core";
      core.add(shell);
      const tail = new THREE.Group();
      for (let i = 0; i < 4; i++) tail.add(cube((4.6 - i) * small, i < 2 ? tint[1] : tint[2], (6 + i * 5) * small));
      o.add(core, tail);
      return o;
    }
    const mats = look === "knife" ? this.knifeMat : look === "thorn" ? this.thornMat : this.arrowMat;
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(this.arrowGeo[i], mats[i]);
      if (look === "knife") m.scale.z = 0.62;
      m.castShadow = true;
      o.add(m);
    }
    o.add(new THREE.Mesh(this.trailGeo, this.trailMat));
    return o;
  }

  /** 화살을 스냅샷에 맞춘다. alpha만큼 다음 자리로 나아가 그린다. */
  shots(list: ShotState[], alpha: number): void {
    const seen = new Set<number>();
    for (const s of list) {
      seen.add(s.id);
      let o = this.arrows.get(s.id);
      if (!o) {
        o = this.missile(s.look);
        o.rotation.order = "YXZ";
        this.group.add(o);
        this.arrows.set(s.id, o);
      }
      // 따라가는 화살은 날아가며 방향이 바뀐다
      if (!s.stuck) o.rotation.set(Math.atan2(s.dy, Math.hypot(s.dx, s.dz)), Math.atan2(-s.dx, -s.dz), 0);
      const core = o.getObjectByName("core");
      if (core) core.rotation.set(performance.now() / 90, performance.now() / 70, 0);
      // 날아가는 동안만 꼬리를 끈다
      o.children[o.children.length - 1].visible = !s.stuck;
      const k = s.stuck ? 0 : alpha - 1;
      o.position.set(s.x + s.dx * k, s.y + s.dy * k, s.z + s.dz * k);
    }
    for (const [id, o] of this.arrows)
      if (!seen.has(id)) {
        this.group.remove(o);
        this.arrows.delete(id);
      }
  }

  update(dt: number): void {
    this.slashes = this.slashes.filter((m) => {
      m.t.value += dt / m.life;
      if (m.t.value < 1) return true;
      this.drop(m.mesh);
      return false;
    });
  }
}
