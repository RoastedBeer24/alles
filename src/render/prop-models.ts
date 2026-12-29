// 덩어리진 소품과 건물은 블록형 3D 모델로 세운다.
// 모델은 src/art/model/props.ts와 places.ts에 적고 `npm run model`로 뽑는다. 나머지 소품은 납작한 그림이다 (sprites.ts).
// 부딪히는 모양은 같은 모델의 블록에서 나온다 (src/maps/solids.ts).

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MODELS } from "../maps/solids";
import { heightAt, type GameMap } from "../sim/map";
import type { ThingState } from "../sim/types";
import type { Frame } from "./near";
import { bodyStencil, evenLight, lineStencil, loadModel, nextId, OUTLINE_COLOR } from "./models";

const FILES = import.meta.glob<string>("../art/model/*.gltf", { query: "?raw", import: "default", eager: true });
/** 나무, 덤불, 바위는 nature-models.ts가 한꺼번에 그린다. */
const NATURE = ["rock", "bush", "pine", "broadleaf", "autumn", "wheat"];
/** 종류와 변형마다의 모델. 목록과 놓는 자리, 각도는 src/maps/solids.ts가 정한다. */
const GLTF: Record<string, string[]> = Object.fromEntries([...Object.entries(MODELS).filter(([k]) => !NATURE.includes(k) || k === "rock").map(([k, m]) => [k, m.models]), ["flask", ["flask"]]].map(([k, list]) => [k, (list as string[]).map((n) => FILES[`../art/model/${n}.gltf`])]));

/** 면의 방향에 따른 명암을 얼마나 고르게 펼 것인가. 소품은 덩어리가 읽혀야 하므로 캐릭터보다 덜 편다. */
const EVEN_LIGHT = 0.35;

interface Baked {
  body: THREE.BufferGeometry;
  hull: THREE.BufferGeometry;
  map: THREE.Texture;
  depth: THREE.MeshDepthMaterial;
}

/** 블록들을 한 덩어리의 도형으로 굳힌다. 소품은 움직이지 않으므로 한 번에 그린다. */
export async function bake(gltf: string): Promise<Baked> {
  const m = await loadModel(gltf), body: THREE.BufferGeometry[] = [], hull: THREE.BufferGeometry[] = [];
  m.scene.updateMatrixWorld(true);
  const fix = (g: THREE.BufferGeometry, at: THREE.Matrix4) => {
    const out = new THREE.BufferGeometry();
    for (const k of ["position", "normal", "uv"]) out.setAttribute(k, g.getAttribute(k).clone());
    out.setIndex(g.getIndex()!.clone());
    return out.applyMatrix4(at);
  };
  m.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    body.push(fix(mesh.geometry, mesh.matrixWorld));
    hull.push(fix(m.hulls.get(mesh.geometry)!, mesh.matrixWorld));
  });
  return { body: mergeGeometries(body), hull: mergeGeometries(hull), map: m.map, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.5 }) };
}

/** 이어 붙여 한 벽을 이루는 토막들. 번호를 함께 써서, 토막 사이에는 외곽선이 서지 않는다. */
const JOINED = ["cwall", "rwall", "deck", "toppled"], joined: Record<string, number> = {};

const baked = new Map<string, Promise<Baked>>();
/** 소품 하나를 세운다. 눕히는 것은 안쪽에서 눕혀 두므로, 바깥은 자리와 각도만 움직이면 된다. */
async function make(kind: string, variant: number): Promise<{ holder: THREE.Group; body: THREE.MeshLambertMaterial }> {
  const list = GLTF[kind], gltf = list[variant % list.length], lie = MODELS[kind]?.lie;
  if (!baked.has(gltf)) baked.set(gltf, bake(gltf));
  const b = await baked.get(gltf)!, id = JOINED.includes(kind) ? (joined[kind] ??= nextId()) : nextId();
  const body = new THREE.MeshLambertMaterial({ map: b.map, alphaTest: 0.5, ...bodyStencil(id) });
  body.onBeforeCompile = (sh) => (sh.vertexShader = evenLight(sh.vertexShader, EVEN_LIGHT));
  // 외곽선도 텍스처의 뚫린 자리(타서 구멍 난 포장)는 비운다. 색은 텍스처를 따르지 않는다.
  const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, map: b.map, alphaTest: 0.5, ...lineStencil(id) });
  line.onBeforeCompile = (sh) => (sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(map, vMapUv).a;"));
  const mesh = new THREE.Mesh(b.body, body), hull = new THREE.Mesh(b.hull, line);
  mesh.customDepthMaterial = b.depth;
  mesh.castShadow = mesh.receiveShadow = true;
  hull.renderOrder = 0.5;
  mesh.add(hull);
  const holder = new THREE.Group();
  if (lie) {
    mesh.rotation.z = Math.PI / 2;
    mesh.position.set(lie[1], lie[0], 0);
  }
  holder.add(mesh);
  return { holder, body };
}

const inFrame = (f: Frame, p: { x: number; z: number }, pad: number) => p.x > f.x0 - pad && p.x < f.x1 + pad && p.z > f.z0 - pad && p.z < f.z1 + pad;

/** 물레방아의 바퀴가 축(바닥에서 38/32칸)을 중심으로 돌게 마디를 하나 끼운다. */
function axle(holder: THREE.Object3D): THREE.Object3D {
  const hub = new THREE.Group(), y = 38 / 32;
  for (const c of [...holder.children]) hub.add(c), (c.position.y -= y), c.updateMatrix();
  hub.position.y = y;
  holder.add(hub);
  hub.traverse((o) => o !== hub && (o.matrixAutoUpdate = false));
  return hub;
}

/** 맵에 박혀 움직이지 않는 소품. */
export class PropModels {
  readonly group = new THREE.Group();
  /** 모델을 다 읽어 세우면 끝난다. */
  readonly ready: Promise<unknown>;
  count = 0;
  private frame: Frame | null = null;
  private wheels: THREE.Object3D[] = [];
  private gone: ReadonlySet<number> = new Set();

  constructor(map: GameMap) {
    const jobs: Promise<unknown>[] = [];
    map.props.forEach((p, i) => {
      const at = p.place;
      if (!GLTF[p.kind] || NATURE.includes(p.kind) || !at) return;
      this.count++;
      // 움직이는 것은 스냅샷을 보고 그린다. 모델만 미리 읽어 둔다.
      if (p.loose) {
        jobs.push(make(p.kind, p.variant));
        return;
      }
      jobs.push(
        make(p.kind, p.variant).then(({ holder }) => {
          holder.position.set(at.x, at.y ?? heightAt(map, at.x, at.z), at.z);
          holder.userData.pad = p.solid?.shape.reach ?? 0;
          holder.rotation.y = at.yaw;
          holder.updateMatrixWorld(true);
          holder.traverse((o) => (o.matrixAutoUpdate = false));
          holder.userData.n = i;
          holder.visible = !this.gone.has(i) && (!this.frame || inFrame(this.frame, at, holder.userData.pad));
          if (p.kind === "millwheel" && !map.dry) this.wheels.push(axle(holder));
          this.group.add(holder);
        }),
      );
    });
    jobs.push(make("flask", 0));
    this.ready = Promise.all(jobs);
  }

  /** 물레방아를 돌린다. */
  turn(dt: number): void {
    for (const w of this.wheels) if (w.parent?.visible) (w.rotation.x += dt * 0.55), w.updateMatrixWorld(true);
  }

  /** 옮겨진 통나무는 본래 자리에 그리지 않는다. */
  hide(gone: ReadonlySet<number>): void {
    this.gone = gone;
    if (this.frame) this.show(this.frame);
  }

  /** 카메라 둘레의 것만 그린다. */
  show(f: Frame): void {
    this.frame = f;
    for (const h of this.group.children) h.visible = !this.gone.has(h.userData.n) && inFrame(f, h.position, h.userData.pad);
  }
}

interface Shown {
  /** 충돌 범위의 선. */
  line: THREE.LineLoop | null;
  prev: ThingState;
  curr: ThingState;
  holder: THREE.Group | null;
  body: THREE.MeshLambertMaterial | null;
}

/** 밀고 들고 던지는 물건. 스냅샷을 따라 움직인다. */
export class LooseModels {
  readonly group = new THREE.Group();
  private all = new Map<number, Shown>();
  /** 충돌 범위의 선을 보일지. */
  lines = false;
  private rings = new Map<string, THREE.BufferGeometry>();
  private lineMat = new THREE.LineBasicMaterial({ color: 0xffd933, depthTest: false, transparent: true, fog: false });

  outline(kind: string, variant: number, ring: number[][]): void {
    const key = `${kind}:${variant}`;
    if (!this.rings.has(key)) this.rings.set(key, new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(ring.flat(), 3)));
  }

  /** 맵이 바뀌면 모두 치운다. */
  clear(): void {
    this.push([]);
  }

  push(list: ThingState[]): void {
    const seen = new Set<number>();
    for (const t of list) {
      seen.add(t.id);
      const o = this.all.get(t.id);
      // 열린 우리는 모델을 갈아 끼운다
      if (o && o.curr.variant !== t.variant) {
        if (o.holder) this.group.remove(o.holder);
        o.body?.dispose();
        this.all.delete(t.id);
      } else if (o) {
        o.prev = o.curr;
        o.curr = t;
        continue;
      }
      const n: Shown = { prev: t, curr: t, holder: null, body: null, line: null };
      this.all.set(t.id, n);
      void make(t.kind, t.variant).then(({ holder, body }) => {
        if (this.all.get(t.id) !== n) return;
        // 날아가며 앞으로 구른다. 물건의 가운데를 축으로 돌린다.
        holder.rotation.order = "YXZ";
        n.holder = holder;
        n.body = body;
        const ring = this.rings.get(`${t.kind}:${t.variant}`);
        if (ring) {
          n.line = new THREE.LineLoop(ring, this.lineMat);
          n.line.renderOrder = 10;
          holder.add(n.line);
        }
        this.group.add(holder);
      });
    }
    for (const [id, o] of this.all)
      if (!seen.has(id)) {
        if (o.holder) this.group.remove(o.holder);
        o.body?.dispose();
        this.all.delete(id);
      }
  }

  /** at은 들고 있는 사람이 화면에 그려진 자리. 물건이 손과 따로 떨리지 않게 한다. */
  update(alpha: number, time: number, at: (id: number) => { x: number; y: number; z: number; yaw: number; act: string; actT: number } | null): void {
    for (const { prev: p, curr: c, holder: h, body, line } of this.all.values()) {
      if (!h) continue;
      if (line) line.visible = this.lines && !c.by;
      const by = c.by ? at(c.by) : null, mid = c.kind === "flask" ? 0.12 : c.kind === "barrelDown" ? 0.2 : c.kind === "rock" ? 0.15 : 0.28;
      if (by) {
        // 던지기 직전에는 뒤로 젖힌다
        const back = by.act === "throw" ? Math.min(1, by.actT / 0.3) * 0.22 : 0;
        h.position.set(by.x + Math.sin(by.yaw) * back, by.y + (c.kind === "flask" ? 1.12 : 1.08), by.z + Math.cos(by.yaw) * back);
        h.rotation.set(0, by.yaw, 0);
      } else {
        const spin = p.by ? c.spin : p.spin + (c.spin - p.spin) * alpha, x = p.x + (c.x - p.x) * alpha, y = p.y + (c.y - p.y) * alpha, z = p.z + (c.z - p.z) * alpha;
        h.rotation.set(-spin, c.yaw, 0);
        // 돌리는 축이 밑동이 아니라 가운데에 오도록 되민다
        const off = new THREE.Vector3(0, -mid, 0).applyEuler(h.rotation);
        h.position.set(x + off.x, y + mid + off.y, z + off.z);
      }
      // 곧 터질 통은 붉게 깜박인다
      const k = c.lit ? 0.5 + 0.5 * Math.sin(time * 40) : 0;
      body!.emissive.setRGB(k * 0.9, k * 0.25, 0);
    }
  }
}
