// 지형을 화면에 올린다. 넓은 맵의 바닥을 한꺼번에 그릴 수는 없으므로, 땅을 조각으로 나눠 카메라 둘레만 그려 두고 멀어지면 지운다.
// 조각의 모양과 그림은 일꾼(Worker)이 만든다 (land.ts). 일꾼을 못 쓰는 곳에서는 이 자리에서 만든다. 개울에는 물결치는 수면을 덮는다.

import * as THREE from "three";
import { DEEP, type Dusty, paintCliff, paintFringe, paintSkirt } from "../art/ground";
import { paintMasonry } from "../art/masonry";
import { STEP, type Box } from "../sim/field";
import type { GameMap } from "../sim/map";
import { APRON, CHUNK, pieceOf, soilOf, wallsOf, type Mesh, type Piece, type Walls } from "./land";
import { burning, BURNT, windTime } from "./wind";
import { pixTexture } from "./view";

/** 물의 색. 캐릭터의 물에 잠긴 부분도 같은 색으로 물든다. */
export const WATER = { deep: "#0d2a36", shallow: "#2b6e68", light: "#7cc0ae", foam: "#d9efe0", glint: "#ffcf9a" };

/** 카메라가 보는 곳을 가운데로, 이만큼의 둘레를 갖춰 둔다. 위(북쪽)로는 멀리까지 보인다. */
export const SIGHT = { west: 30, east: 30, north: 40, south: 18 };
/** 갖춰 둔 땅을 지우기까지 더 멀어져야 하는 거리. 경계를 오갈 때마다 다시 그리지 않게 한다. */
const KEEP = 14;

const geometry = (m: Mesh) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(m.pos, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
  g.setAttribute("normal", new THREE.BufferAttribute(m.nor, 3));
  return g;
};

/** 벽 그림들. 맵이 바뀌어도 그대로 쓴다. */
const wallMats = new Map<string, THREE.Material[]>();
const wallMaterials = (bare: boolean, dusty: Dusty): THREE.Material[] => {
  const key = `${bare}${dusty}`;
  let list = wallMats.get(key);
  if (!list) wallMats.set(key, (list = [
    new THREE.MeshLambertMaterial({ map: pixTexture(paintCliff(bare, dusty), { repeat: true }), shadowSide: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ map: pixTexture(paintFringe(dusty), { repeat: true }), alphaTest: 0.5, side: THREE.DoubleSide }),
    new THREE.MeshLambertMaterial({ map: pixTexture(paintSkirt(bare, dusty), { repeat: true }), alphaTest: 0.5, side: THREE.DoubleSide }),
  ])), dusty === "straw" && list.slice(1).forEach(soot);
  return list;
};

/** 쌓은 벽의 그림 (Cave.built의 1, 2, 3). 그런 벽이 있는 맵에 처음 들어설 때 그린다. */
const built: (THREE.Material | undefined)[] = [];
const masonry = (kind: number): THREE.Material => (built[kind] ??= new THREE.MeshLambertMaterial({ map: pixTexture(paintMasonry(kind as 1 | 2 | 3), { repeat: true }), shadowSide: THREE.DoubleSide }));

interface Chunk {
  key: string;
  box: Box;
  /** null이면 아직 만드는 중이거나 차례를 기다린다. */
  group: THREE.Group | null;
  asked: boolean;
  free: () => void;
}

/** 벼랑 가장자리의 마른풀도 함께 그을린다. */
function soot(mat: THREE.Material): void {
  mat.onBeforeCompile = (sh) => {
    burning(sh);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>\n${BURNT}\nvarying float vChar;`).replace("#include <begin_vertex>", "#include <begin_vertex>\nvChar = burntAt(position.xz).r;\n");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vChar;").replace("#include <map_fragment>", "#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04, 0.034, 0.038), smoothstep(0.2, 0.8, vChar) * 0.88);");
  };
}

/** 불이 지나간 땅: 검게 그을리고, 타는 동안에는 붉은 불씨가 일렁인다. 가장자리는 픽셀 단위로 들쭉날쭉하다. */
function char(mat: THREE.MeshLambertMaterial): void {
  mat.onBeforeCompile = (sh) => {
    burning(sh);
    sh.uniforms.uTime = windTime;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vSpot;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSpot = position.xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${BURNT}\nvarying vec2 vSpot;\nuniform float uTime;
float speck(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float mottle(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(speck(i), speck(i + vec2(1, 0)), f.x), mix(speck(i + vec2(0, 1)), speck(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
vec2 spot = (floor(vSpot * 32.0) + 0.5) / 32.0, burn = burntAt(spot);
if (burn.r > 0.02) {
  float m = mottle(spot * 1.6) * 0.6 + mottle(spot * 5.0) * 0.3 + speck(spot) * 0.1, on = step(0.0, burn.r * 1.5 - 0.35 - m);
  vec3 soot = mix(vec3(0.02, 0.016, 0.02), vec3(0.085, 0.07, 0.07), step(0.5, m) * 0.6 + speck(spot + 3.0) * 0.4);
  if (mottle(spot * 7.0 + 4.0) > 0.8) soot = vec3(0.2, 0.18, 0.18);
  diffuseColor.rgb = mix(diffuseColor.rgb, soot, on * 0.93);
  float coal = mottle(spot * 6.0 + vec2(0.0, uTime * 0.9)) + 0.3 * mottle(spot * 13.0 - uTime);
  if (on > 0.5 && burn.g > 0.05 && coal > 1.12 - burn.g * 0.42) diffuseColor.rgb = coal > 1.0 ? vec3(3.2, 1.9, 0.5) : vec3(2.2, 0.55, 0.1);
}`);
  };
}

export class Terrain {
  readonly group = new THREE.Group();
  /** 매 프레임 시간을 넣어 준다. */
  readonly waterTime = { value: 0 };
  private chunks = new Map<string, Chunk>();
  private walls: Map<string, Walls>;
  private crew: { w: Worker | null; busy: Chunk | null }[] = [];
  private soil;
  private texFlow: THREE.DataTexture;
  /** 파도: 가장 높이 찼을 때에 견준 지금의 깊이 (DEEP을 1로 친다). */
  private ebb = { value: 0 };
  private span: number;
  private sheets = new Set<THREE.Mesh>();
  private rise = 0;
  private at = { x: 0, z: 0 };
  private waits: (() => void)[] = [];
  private gone = false;

  constructor(private map: GameMap, private aniso: number) {
    this.walls = wallsOf(map);
    this.soil = soilOf(map);
    this.span = (DEEP + (map.surge ?? 0)) / DEEP;
    this.tide(0);
    // 물길을 따라 잰 좌표(흐르는 방향으로 along, 가로질러 across)를 텍스처로 올린다. 물결이 물길의 굽이를 따라 흐른다.
    const flow = map.paint.flow, fc = flow ? flow.along.cols : 1, fr = flow ? flow.along.rows : 1, data = new Float32Array(fc * fr * 2);
    if (flow)
      for (let i = 0; i < fc * fr; i++) {
        data[i * 2] = flow.along.data[i];
        data[i * 2 + 1] = flow.across.data[i];
      }
    this.texFlow = new THREE.DataTexture(data, fc, fr, THREE.RGFormat, THREE.FloatType);
    this.texFlow.needsUpdate = true;
    const n = Math.max(1, Math.min(3, (navigator.hardwareConcurrency || 2) - 1));
    for (let i = 0; i < n; i++) this.hire();
  }

  private hire(): void {
    const c: Terrain["crew"][number] = { w: null, busy: null };
    this.crew.push(c);
    try {
      const w = new Worker(new URL("./land-worker.ts", import.meta.url), { type: "module" });
      c.w = w;
      w.onmessage = (e: MessageEvent<Piece>) => {
        const job = c.busy;
        c.busy = null;
        if (job && this.chunks.get(job.key) === job) this.build(job, e.data);
        this.hand();
      };
      // 일꾼이 없으면 맡았던 것부터 이 자리에서 만든다
      w.onerror = () => {
        c.w = null;
        if (c.busy) c.busy.asked = false;
        c.busy = null;
        this.hand();
      };
      w.postMessage({ soil: this.soil });
    } catch {
      c.w = null;
    }
  }

  /** 카메라가 (x, z)를 본다. 둘레의 조각을 갖추고 먼 조각을 지운다. */
  focus(x: number, z: number): void {
    this.at = { x, z };
    const { w: W, h: H } = this.map, C = CHUNK;
    const i0 = Math.max(0, Math.floor((x - SIGHT.west) / C)), i1 = Math.min(Math.ceil(W / C) - 1, Math.floor((x + SIGHT.east) / C));
    const j0 = Math.max(0, Math.floor((z - SIGHT.north) / C)), j1 = Math.min(Math.ceil(H / C) - 1, Math.floor((z + SIGHT.south) / C));
    let more = false;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const key = `${i},${j}`;
        if (this.chunks.has(key)) continue;
        this.chunks.set(key, { key, box: { x0: i * C, z0: j * C, x1: Math.min(W, (i + 1) * C), z1: Math.min(H, (j + 1) * C) }, group: null, asked: false, free: () => {} });
        more = true;
      }
    for (const c of this.chunks.values()) {
      const b = c.box;
      if (b.x1 > x - SIGHT.west - KEEP && b.x0 < x + SIGHT.east + KEEP && b.z1 > z - SIGHT.north - KEEP && b.z0 < z + SIGHT.south + KEEP) continue;
      this.chunks.delete(c.key);
      c.free();
    }
    if (more) this.hand();
  }

  /** 둘레의 땅이 다 갖춰졌는가. */
  get full(): boolean {
    for (const c of this.chunks.values()) if (!c.group) return false;
    return true;
  }
  /** 둘레의 땅이 다 갖춰지면 끝난다. */
  whole(): Promise<void> {
    return this.full ? Promise.resolve() : new Promise((r) => this.waits.push(r));
  }

  /** 쉬는 일꾼에게 가까운 조각부터 맡긴다. */
  private hand(): void {
    if (this.gone) return;
    const far = (c: Chunk) => Math.hypot((c.box.x0 + c.box.x1) / 2 - this.at.x, (c.box.z0 + c.box.z1) / 2 - this.at.z + 6);
    const todo = [...this.chunks.values()].filter((c) => !c.asked).sort((a, b) => far(a) - far(b));
    for (const c of this.crew) {
      if (!c.w || c.busy) continue;
      const job = todo.shift();
      if (!job) break;
      job.asked = true;
      c.busy = job;
      c.w.postMessage({ box: job.box });
    }
    if (todo.length && !this.crew.some((c) => c.w)) {
      // 한 번에 하나씩 만들어 화면이 오래 멎지 않게 한다
      const job = todo[0];
      job.asked = true;
      setTimeout(() => {
        if (this.gone || this.chunks.get(job.key) !== job) return;
        this.build(job, pieceOf(this.soil, job.box));
        this.hand();
      });
    }
    if (this.full) for (const r of this.waits.splice(0)) r();
  }

  private build(c: Chunk, p: Piece): void {
    const g = (c.group = new THREE.Group()), own: { dispose(): void }[] = [];
    const tex = pixTexture({ w: p.w, h: p.h, data: p.pix } as never, { mip: true });
    tex.anisotropy = Math.min(8, this.aniso);
    const mat = new THREE.MeshLambertMaterial({ map: tex, shadowSide: THREE.DoubleSide });
    if (this.map.paint.moor) char(mat);
    own.push(tex, mat);
    const add = (geo: THREE.BufferGeometry, m: THREE.Material, casts: boolean) => {
      const mesh = new THREE.Mesh(geo, m);
      mesh.receiveShadow = true;
      mesh.castShadow = casts;
      mesh.matrixAutoUpdate = false;
      own.push(geo);
      g.add(mesh);
      return mesh;
    };
    add(geometry(p.top), mat, true);
    const w = this.walls.get(c.key), [cliff, fringe, skirt] = wallMaterials(!!this.map.cave, this.map.paint.dusty ?? false);
    if (w) {
      w.cliff.forEach((t, k) => t.pos.length && add(geometry(t.mesh()), k ? masonry(k) : cliff, true));
      if (w.fringe.pos.length) add(geometry(w.fringe.mesh()), fringe, false);
      if (w.skirt.pos.length) add(geometry(w.skirt.mesh()), skirt, false);
    }
    if (p.water.pos.length) {
      const wm = this.waterMaterial(tex, c.box, p.w, p.h), mesh = add(geometry(p.water), wm, false);
      mesh.receiveShadow = false;
      mesh.renderOrder = 1;
      own.push(wm);
      if (this.map.surge) {
        this.sheets.add(mesh);
        own.push({ dispose: () => void this.sheets.delete(mesh) });
        this.lift(mesh);
      }
    }
    this.group.add(g);
    c.free = () => {
      this.group.remove(g);
      for (const o of own) o.dispose();
    };
  }

  /** 수면을 평소보다 swell만큼 올린다. */
  tide(swell: number): void {
    const s = this.map.surge ?? 0;
    this.ebb.value = (s - swell) / DEEP;
    if (swell === this.rise) return;
    this.rise = swell;
    for (const m of this.sheets) this.lift(m);
  }
  private lift(m: THREE.Mesh): void {
    m.position.y = this.rise;
    m.updateMatrix();
    m.updateMatrixWorld(true);
  }

  private waterMaterial(ground: THREE.Texture, box: Box, w: number, h: number): THREE.ShaderMaterial {
    const { along } = this.map.paint.flow ?? { along: null };
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: this.waterTime,
        uEbb: this.ebb,
        uSpan: { value: this.span },
        tGround: { value: ground },
        tFlow: { value: this.texFlow },
        // 바닥 그림의 왼쪽 위 모서리와 크기 (칸)
        uArea: { value: new THREE.Vector4(box.x0 - APRON, box.z0 - APRON, w / 32, h / 32) },
        uGrid: { value: new THREE.Vector3(STEP, along?.cols ?? 1, along?.rows ?? 1) },
        uDeep: { value: new THREE.Color(WATER.deep) },
        uShallow: { value: new THREE.Color(WATER.shallow) },
        uLight: { value: new THREE.Color(WATER.light) },
        uFoam: { value: new THREE.Color(WATER.foam) },
        uGlint: { value: new THREE.Color(WATER.glint) },
        // 물은 빛을 따로 받지 않는다. 굴속에서는 혼자 밝아 보이지 않게 가라앉힌다
        uDim: { value: this.map.cave ? 0.4 : 1 },
      },
      vertexShader: /* glsl */ `
        varying vec2 vW;
        void main() {
          vW = position.xz;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform float uTime, uDim, uEbb, uSpan;
        uniform sampler2D tGround, tFlow;
        uniform vec4 uArea;
        uniform vec3 uGrid, uDeep, uShallow, uLight, uFoam, uGlint;
        varying vec2 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float noise(vec2 p) {
          vec2 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
        }
        // 격자에 적힌 값 넷을 읽어 그 사이를 잇는다
        vec2 flowAt(vec2 g) {
          ivec2 top = ivec2(uGrid.yz) - 1, a = clamp(ivec2(floor(g)), ivec2(0), top), b = min(a + 1, top);
          vec2 f = clamp(g - vec2(a), 0.0, 1.0);
          return mix(mix(texelFetch(tFlow, a, 0).rg, texelFetch(tFlow, ivec2(b.x, a.y), 0).rg, f.x), mix(texelFetch(tFlow, ivec2(a.x, b.y), 0).rg, texelFetch(tFlow, b, 0).rg, f.x), f.y);
        }
        void main() {
          // 게임 픽셀 격자에 맞춰 계단지게 한다. 시간도 뚝뚝 끊어 프레임 애니메이션처럼 보이게 한다.
          vec2 p = (floor(vW * 32.0) + 0.5) / 32.0;
          // 바닥 그림의 알파에 물의 깊이가 적혀 있다 (255는 땅, 250은 물가, 50은 깊은 곳)
          float mark = textureLod(tGround, (p - uArea.xy) / uArea.zw, 0.0).a * 255.0;
          if (mark > 252.0) discard;
          // 가장 깊은 값은 그보다 더 깊은 곳까지 뭉뚱그린 것이라, 물이 빠져도 깊은 채로 둔다
          float depth = mark < 50.5 ? 1.0 : min(1.0, (250.0 - mark) / 200.0 * uSpan - uEbb);
          if (depth <= 0.0) discard;
          float t = floor(uTime * 8.0) / 8.0;
          // 물길 좌표: s는 흐르는 방향, d는 가로지르는 방향
          vec2 sd = flowAt(p / uGrid.x);
          float s = sd.x, d = sd.y;

          // 얕은 곳은 맑아서 바닥의 자갈이 비치고, 깊은 곳은 검푸르게 가라앉는다
          vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.75, depth));
          float a = mix(0.2, 0.84, smoothstep(0.0, 0.7, depth));

          // 물살: 흐르는 방향으로 길게 늘어진 밝고 어두운 결. 가운데가 가장자리보다 빨리 흐른다.
          float speed = 0.9 + 0.9 * smoothstep(0.0, 0.5, depth);
          float n1 = noise(vec2((s - t * speed) * 1.05, d * 6.5));
          float n2 = noise(vec2((s - t * speed * 1.6) * 2.4 + 7.3, d * 12.0 + 3.1));
          float streak = n1 * 0.62 + n2 * 0.38;
          if (streak > 0.72) { col = mix(col, uLight, 0.36); a = min(1.0, a + 0.1); }
          else if (streak < 0.3) { col *= 0.84; }
          // 저녁 햇빛이 깊은 물 위에서 드문드문 반짝인다
          if (uDim > 0.9 && depth > 0.35 && n2 > 0.84 && n1 > 0.62) { col = uGlint; a = 0.95; }

          // 얕은 여울과 돌 둘레에서는 물이 부서져 희게 인다
          float rough = noise(vec2((s - t * 1.8) * 3.2, d * 9.0 + 1.7));
          float riffle = (1.0 - smoothstep(0.03, 0.22, depth)) * smoothstep(0.012, 0.05, depth);
          if (riffle * rough > 0.56) { col = mix(uLight, uFoam, 0.45); a = 0.7; }
          // 물가: 테를 두르지 않고, 들고 나는 잔물결이 군데군데 닿는다
          float lap = 0.028 + 0.022 * sin(t * 1.9 + s * 2.3) + (noise(p * 5.0) - 0.5) * 0.03;
          if (depth < lap && noise(vec2(s * 1.7 + t * 0.4, d * 2.0)) > 0.42) { col = mix(uShallow, uFoam, 0.6); a = 0.55; }
          gl_FragColor = vec4(col * uDim, a);
          #include <colorspace_fragment>
        }`,
    });
  }

  dispose(): void {
    this.gone = true;
    for (const c of this.crew) c.w?.terminate();
    for (const c of this.chunks.values()) c.free();
    this.chunks.clear();
    this.texFlow.dispose();
    for (const r of this.waits.splice(0)) r();
  }
}
