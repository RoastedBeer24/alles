// 굴속과 저녁의 성에만 있는 것: 자리마다 켜 둔 불빛과, 바위틈에서 나와 턱 아래로 떨어지는 냇물.
// 불빛은 스무 개가 넘지만 카메라 가까운 몇 개만 켠다. 멀어지면 스러지고, 다음 것이 천천히 켜진다.

import * as THREE from "three";
import { heightAt, houseAt, type GameMap, type Lamp } from "../sim/map";
import { GHOST_LAYER } from "./ghosts";
import { FLOOD } from "../sim/works";
import { WATER, waterLight } from "./water";

/** 불을 끄고 자는 집 안에 남은 빛. 들어선 사람이 가구를 알아볼 만큼만 둔다. */
const EMBER = 0.3;
/** 한꺼번에 켜는 불빛의 수. */
const LIT = 7;

// 불빛은 다가갈수록 끝없이 밝아져서, 등롱이나 불가에 앉은 사람이 하얗게 타 버린다. 한 칸 남짓부터는 더 밝아지지 않게 한다.
const FALLOFF = "max( pow( lightDistance, decayExponent ), 0.01 )";
if (!THREE.ShaderChunk.lights_pars_begin.includes(FALLOFF)) console.warn("불빛의 셈이 바뀌었다: src/render/cave.ts");
THREE.ShaderChunk.lights_pars_begin = THREE.ShaderChunk.lights_pars_begin.replace(FALLOFF, "max( pow( lightDistance, decayExponent ), 1.6 )");

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }`;

export class CaveLayer {
  readonly group = new THREE.Group();
  private pool: { light: THREE.PointLight; lamp: Lamp | null; k: number }[] = [];
  private time = { value: 0 };
  /** 폭포가 불어난 정도 (0..1). */
  private swell = { value: 0 };

  /** 집 안의 불빛은 그 집에 들어가 있을 때만 켠다. */
  home = -1;
  private homes = new Map<Lamp, number>();

  constructor(private map: GameMap) {
    for (const l of map.lamps ?? []) this.homes.set(l, houseAt(map, l.x, l.z));
    for (let i = 0; i < LIT; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 10, 1.7);
      light.layers.enable(GHOST_LAYER);
      this.pool.push({ light, lamp: null, k: 0 });
      this.group.add(light);
    }
    if (map.cave?.stream) this.water(map.cave.stream);
    if (map.works?.flood?.flag) this.sheet(map.works.flood);
  }

  private water({ line, w, fall, run: far }: NonNullable<NonNullable<GameMap["cave"]>["stream"]>): void {
    const m = this.map, pos: number[] = [], uv: number[] = [], ledge = m.cliffs[0];
    const quad = (a: number[], b: number[], c: number[], d: number[]) => {
      for (const p of [a, b, c, a, c, d]) pos.push(p[0], p[1], p[2]), uv.push(p[3], p[4], p[5]);
    };
    // 위층의 냇물: 선을 따라 난 띠. 가운데 높이에 수평으로 놓아 물이 고르게 찬다
    let along = 0;
    const ring = line.map(([x, z], i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l;
      if (i) along += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
      return { x, z, nx, nz, along, y: heightAt(m, x, z) + 0.09, up: ledge.f.at(x, z) > -0.05 && m.cave!.rock.at(x, z) < 0.25 };
    }).filter((r) => r.up);
    for (let i = 0; i + 1 < ring.length; i++) {
      const a = ring[i], b = ring[i + 1], q = (r: typeof a, s: number) => [r.x - r.nx * w * s, r.y, r.z - r.nz * w * s, r.along, s, 0];
      quad(q(a, -1), q(b, -1), q(b, 1), q(a, 1));
    }
    // 폭포: 턱 끝에서 아래 바닥까지. 앞으로 조금 나오며 떨어진다
    const end = ring[ring.length - 1], foot = heightAt(m, fall.x, fall.z + 1.6), n = 7;
    const at = (k: number, s: number) => {
      const t = k / n;
      return [end.x + s * w * (1 - 0.12 * t), end.y + (foot + 0.05 - end.y) * t * (0.35 + 0.65 * t), end.z + 1.05 * Math.sqrt(t), end.along + t * 5, s, Math.min(1, k * 0.6)];
    };
    for (let k = 0; k < n; k++) quad(at(k, -1), at(k + 1, -1), at(k + 1, 1), at(k, 1));
    // 아래층: 떨어진 물이 못까지 흐른다
    let z = end.z + 0.9, run = 0;
    // 떨어진 자리는 거품이 인다
    const churn = (r: number) => Math.max(0, 1 - r / 2.2);
    while (far ? run < far : m.waterLevel !== null && heightAt(m, end.x + 0.1, z) > m.waterLevel - 0.02 && run < 14) {
      const y0 = heightAt(m, end.x, z) + 0.05, y1 = Math.max(far ? -99 : m.waterLevel! + 0.01, heightAt(m, end.x, z + 0.5) + 0.05), wide = (r: number) => w * (0.95 + 0.12 * Math.sin(r * 0.8) + r * 0.03);
      quad([end.x - wide(run), y0, z, run, -1, churn(run)], [end.x - wide(run + 0.5), y1, z + 0.5, run + 0.5, -1, churn(run + 0.5)], [end.x + wide(run + 0.5), y1, z + 0.5, run + 0.5, 1, churn(run + 0.5)], [end.x + wide(run), y0, z, run, 1, churn(run)]);
      (z += 0.5), (run += 0.5);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("aFlow", new THREE.Float32BufferAttribute(uv, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uTime: this.time, uLight: waterLight.uLight, uSky: waterLight.uSky, uSwell: this.swell, uDeep: { value: new THREE.Color(WATER.deep) }, uShallow: { value: new THREE.Color(WATER.shallow) }, uFoam: { value: new THREE.Color(WATER.foam) } },
      vertexShader: `uniform float uSwell; attribute vec3 aFlow; varying vec3 vF; void main() { vF = aFlow; vec3 p = position; p.x += aFlow.y * uSwell * 1.3; p.y += uSwell * 0.16; p.z += aFlow.z * uSwell * 0.7; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uSwell; uniform vec3 uDeep, uShallow, uFoam, uLight, uSky; varying vec3 vF;
        ${NOISE}
        void main() {
          // 게임 픽셀에 맞춰 뚝뚝 끊는다
          float s = (floor(vF.x * 28.0) + 0.5) / 28.0, d = (floor(vF.y * 40.0) + 0.5) / 40.0, t = floor(uTime * 12.0) / 12.0, drop = vF.z;
          float edge = 1.0 - abs(d) + (noise(vec2(s * 1.6 - t * 0.6, 3.0 + sign(d))) - 0.5) * 0.34 + uSwell * 0.1;
          if (edge < 0.1) discard;
          // 떨어지는 물은 가닥으로 갈라져 길게 늘어지고, 내려갈수록 빨라지며 희게 부서진다
          float speed = mix(1.5, 4.6, drop), run = s - t * speed;
          float strand = noise(vec2(run * 0.24, d * 9.0)) * 0.55 + noise(vec2(run * 0.5 + 9.0, d * 19.0)) * 0.45;
          float brook = noise(vec2(run * 1.1, d * 6.0)) * 0.6 + noise(vec2(run * 2.6 + 5.0, d * 13.0)) * 0.4;
          float n = mix(brook, strand, drop), mist = noise(vec2(run * 1.9, d * 14.0 + 4.0));
          vec3 col = mix(mix(uShallow * 0.7, uDeep * 0.8, 0.5), uShallow, drop * 0.5) * uLight + uSky * 0.12;
          col *= 0.7 + n * 0.7;
          float a = mix(0.62, 0.5, drop) + (n - 0.5) * 0.3;
          vec3 white = uFoam * (uLight * 0.7 + 0.03);
          float w = mix(step(0.7, n) * 0.35 + step(0.8, n) * 0.35, step(0.5, n) * 0.35 + step(0.62, n) * 0.35, drop);
          w = max(w, step(0.62, mist) * drop * 0.22);
          w = max(w, (1.0 - smoothstep(0.1, 0.26, edge)) * 0.3 * step(0.4, mist));
          gl_FragColor = vec4(mix(col, white, w), clamp(max(a, w + 0.15), 0.0, 0.94));
          #include <colorspace_fragment>
        }`,
    });
    const mesh = new THREE.Mesh(g, mat);
    mesh.renderOrder = 2;
    this.group.add(mesh);
  }

  private pond: THREE.Mesh | null = null;
  /** 수문이 열리면 마른 바닥으로 한 겹 번졌다가 빠지는 물. 규칙이 쓸어 가는 빠르기와 같다. */
  private sheet({ line, pool }: NonNullable<NonNullable<GameMap["works"]>["flood"]>): void {
    const [x, z] = line[line.length - 1], g = new THREE.PlaneGeometry(pool.rx * 2, pool.rz * 2).rotateX(-Math.PI / 2).translate(pool.x, heightAt(this.map, pool.x, pool.z) + 0.07, pool.z);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uTime: this.time, uLight: waterLight.uLight, uAge: this.spread, uFrom: { value: new THREE.Vector2(x, z) }, uPool: { value: new THREE.Vector4(pool.x, pool.z, pool.rx, pool.rz) }, uDeep: { value: new THREE.Color(WATER.deep) }, uShallow: { value: new THREE.Color(WATER.shallow) }, uFoam: { value: new THREE.Color(WATER.foam) } },
      vertexShader: `varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uAge; uniform vec2 uFrom; uniform vec4 uPool; uniform vec3 uDeep, uShallow, uFoam, uLight; varying vec2 vP;
        ${NOISE}
        void main() {
          vec2 p = (floor(vP * 32.0) + 0.5) / 32.0;
          float t = floor(uTime * 10.0) / 10.0, r = distance(p, uFrom), front = (uAge - ${(FLOOD.fall / 30).toFixed(2)}) * ${(FLOOD.pace * 30).toFixed(1)} - r + (noise(p * 0.9) - 0.5) * 2.4;
          vec2 e = (p - uPool.xy) / uPool.zw;
          float left = 1.0 - smoothstep(3.2, 7.4, uAge), rim = 1.0 - length(e), n = noise(p * vec2(1.8, 4.2) - normalize(p - uFrom) * t * 1.8);
          // 빠질 때는 고르게 마르지 않고 웅덩이로 남는다
          if (front < 0.0 || rim < 0.02 || left < noise(p * 0.5 + 9.0) * 0.98) discard;
          vec3 col = mix(uDeep, uShallow, n);
          float a = 0.62;
          if (front < 0.9 && uAge < 4.4) { col = mix(uShallow, uFoam, n > 0.4 ? 0.8 : 0.3); a = 0.9; }
          else if (n > 0.76) { col = mix(uShallow, uFoam, 0.3); a = 0.74; }
          gl_FragColor = vec4(col * uLight, a);
          #include <colorspace_fragment>
        }`,
    });
    this.pond = new THREE.Mesh(g, mat);
    this.pond.renderOrder = 2;
    this.pond.visible = false;
    this.group.add(this.pond);
  }

  /** 둑이 터졌다: 냇물이 한꺼번에 불었다가 가라앉는다. */
  surge(): void {
    this.gush = 7;
    this.spread.value = 0;
  }
  private gush = 0;
  /** 지금 서 있는 깃발. 꺼진 불빛을 가른다. */
  raised: string[] = [];
  /** 누가 끈 불빛. */
  out: ReadonlySet<Lamp> = new Set();
  /** 마른 바닥으로 번지는 물의 나이 (초). */
  private spread = { value: 99 };
  /** 둑이 없는 동안에는 물이 넉넉히 흐른다. */
  full = false;

  update(dt: number, x: number, z: number): void {
    this.time.value += dt;
    this.spread.value += dt;
    if (this.pond) this.pond.visible = this.spread.value < 8;
    this.gush = Math.max(0, this.gush - dt);
    this.swell.value += (Math.max(this.full ? 0.4 : this.map.cave?.stream?.flag ? -0.42 : 0, Math.min(1, this.gush / 2)) - this.swell.value) * Math.min(1, dt * 3);
    // 화면은 북쪽으로 더 멀리 보인다
    const far = (l: Lamp) => Math.hypot(l.x - x, (l.z - z + 3) * (l.z < z ? 0.85 : 1.2)) - l.r * 0.3;
    const want = [...(this.map.cave?.lamps ?? this.map.lamps ?? [])].filter((l) => !this.out.has(l) && ((this.homes.get(l) ?? -1) < 0 ? !(l.not && this.raised.includes(l.not)) : this.homes.get(l) === this.home)).sort((a, b) => far(a) - far(b)).slice(0, LIT);
    for (const p of this.pool) {
      const keep = p.lamp && want.includes(p.lamp);
      p.k = Math.max(0, Math.min(1, p.k + (keep ? dt : -dt) * 2.5));
      if (!keep && p.k === 0) {
        p.lamp = want.find((l) => !this.pool.some((q) => q.lamp === l)) ?? null;
        if (p.lamp) p.light.position.set(p.lamp.x, heightAt(this.map, p.lamp.x, p.lamp.z) + p.lamp.y, p.lamp.z), p.light.color.set(p.lamp.color), (p.light.distance = p.lamp.r);
      }
      const l = p.lamp, t = this.time.value, waver = l && !l.still ? 1 + 0.07 * Math.sin(t * 9.1 + l.x) + 0.06 * Math.sin(t * 14.3 + l.z) + 0.04 * Math.sin(t * 23.7 + l.x * 2) : 1;
      p.light.intensity = l ? l.power * p.k * waver * (l.not && this.raised.includes(l.not) ? EMBER : 1) : 0;
    }
  }

  dispose(): void {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose();
      (m.material as THREE.Material | undefined)?.dispose();
    });
    this.group.removeFromParent();
  }
}
