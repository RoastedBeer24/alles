// 지형을 화면에 올린다. 넓은 맵의 바닥을 한꺼번에 그릴 수는 없으므로, 땅을 조각으로 나눠 카메라 둘레만 그려 두고 멀어지면 지운다.
// 조각의 모양과 그림은 일꾼(Worker)이 만든다 (land.ts). 일꾼을 못 쓰는 곳에서는 이 자리에서 만든다. 개울에는 물결치는 수면을 덮는다.

import * as THREE from "three";
import { DEEP, type Dusty, paintCliff, paintFringe, paintSkirt } from "../art/ground";
import { paintMasonry } from "../art/masonry";
import type { Box } from "../sim/field";
import type { GameMap } from "../sim/map";
import { APRON, CHUNK, pieceOf, soilOf, wallsOf, type Mesh, type Piece, type Walls } from "./land";
import { burning, BURNT, windTime } from "./wind";
import { pixTexture } from "./view";
import { still, streamTexture, waterMaterial } from "./water";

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
  private chunks = new Map<string, Chunk>();
  private walls: Map<string, Walls>;
  private crew: { w: Worker | null; busy: Chunk | null }[] = [];
  private soil;
  private stream: THREE.DataTexture | null = null;
  /** 파도: 가장 높이 찼을 때에 견주어 지금 낮은 만큼 (칸). */
  private ebb = { value: 0 };
  private span: number;
  private sheets = new Set<THREE.Mesh>();
  private rise = { value: 0 };
  private at = { x: 0, z: 0 };
  private waits: (() => void)[] = [];
  private gone = false;

  constructor(private map: GameMap, private aniso: number) {
    this.walls = wallsOf(map);
    this.soil = soilOf(map);
    this.span = DEEP + (map.surge ?? 0);
    this.tide(0);
    if (map.waterLevel !== null) this.stream = streamTexture(map);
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
      const wm = waterMaterial({ ground: tex, area: new THREE.Vector4(c.box.x0 - APRON, c.box.z0 - APRON, p.w / 32, p.h / 32), stream: this.stream!, level: this.map.waterLevel!, ebb: this.ebb, rise: this.rise, span: this.span }), mesh = add(geometry(p.water), wm, false);
      mesh.receiveShadow = false;
      mesh.renderOrder = 1;
      mesh.onBeforeRender = () => still.take?.();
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
    this.ebb.value = s - swell;
    if (swell === this.rise.value) return;
    this.rise.value = swell;
    for (const m of this.sheets) this.lift(m);
  }
  private lift(m: THREE.Mesh): void {
    m.position.y = this.rise.value;
    m.updateMatrix();
    m.updateMatrixWorld(true);
  }

  dispose(): void {
    this.gone = true;
    for (const c of this.crew) c.w?.terminate();
    for (const c of this.chunks.values()) c.free();
    this.chunks.clear();
    this.stream?.dispose();
    for (const r of this.waits.splice(0)) r();
  }
}
