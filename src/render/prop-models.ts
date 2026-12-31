// 덩어리진 소품과 건물은 블록형 3D 모델로 세운다.
// 모델은 src/art/model/props.ts와 places.ts에 적고 `npm run model`로 뽑는다. 나머지 소품은 납작한 그림이다 (sprites.ts).
// 부딪히는 모양은 같은 모델의 블록에서 나온다 (src/maps/solids.ts).

import * as THREE from "three";
import { ARMS } from "../sim/items";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MODELS } from "../maps/solids";
import { heightAt, houseAt, type GameMap } from "../sim/map";
import { fixed } from "../sim/rules";
import type { ThingState } from "../sim/types";
import type { Frame } from "./near";
import { bodyStencil, evenLight, lineStencil, loadModel, nextId, OUTLINE_COLOR } from "./models";

const FILES = import.meta.glob<string>("../art/model/*.gltf", { query: "?raw", import: "default", eager: true });
/** 나무, 덤불, 바위는 nature-models.ts가 한꺼번에 그린다. */
const NATURE = ["rock", "bush", "pine", "broadleaf", "autumn", "wheat", "snag", "fade", "thicket", "windfall", "ashbank", "crag", "tallgrass"];
/** 종류와 변형마다의 모델. 목록과 놓는 자리, 각도는 src/maps/solids.ts가 정한다. */
const GLTF: Record<string, string[]> = Object.fromEntries([...Object.entries(MODELS).filter(([k]) => !NATURE.includes(k) || k === "rock").map(([k, m]) => [k, m.models]), ["flask", ["flask"]], ["vial", ["vial"]], ["arm", ARMS.map((a) => `arm-${a}`)], ["cold", ["coldfire", "lamp-out", "torch-out"]], ["fanparts", ["fan-frame", "fan-blades"]]].map(([k, list]) => [k, (list as string[]).map((n) => FILES[`../art/model/${n}.gltf`])]));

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
export async function make(kind: string, variant: number, id = 0): Promise<{ holder: THREE.Group; body: THREE.MeshLambertMaterial }> {
  const list = GLTF[kind], gltf = list[variant % list.length], lie = MODELS[kind]?.lie;
  if (!baked.has(gltf)) baked.set(gltf, bake(gltf));
  const b = await baked.get(gltf)!;
  id ||= JOINED.includes(kind) ? (joined[kind] ??= nextId()) : nextId();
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

/** 걷히는 지붕. 사라져도 그림자는 남아 집 안은 어둑하다. */
class Lid {
  /** 보이는 정도 (0..1). */
  private k = { value: 1 };
  /** 창의 불이 꺼진 정도 (0..1). */
  private dim = { value: 0 };
  private shade: THREE.Mesh;
  private mesh: THREE.Mesh;

  constructor(readonly house: number, holder: THREE.Group) {
    const mesh = (this.mesh = holder.children[0] as THREE.Mesh);
    this.shade = new THREE.Mesh(mesh.geometry, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }));
    this.shade.customDepthMaterial = mesh.customDepthMaterial;
    this.shade.castShadow = true;
    this.shade.visible = false;
    holder.add(this.shade);
    for (const m of [mesh, mesh.children[0] as THREE.Mesh]) {
      const mat = m.material as THREE.Material, old = mat.onBeforeCompile;
      mat.onBeforeCompile = (sh, r) => {
        old(sh, r);
        sh.uniforms.uShow = this.k;
        sh.uniforms.uDim = this.dim;
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uShow, uDim;").replace("#include <map_fragment>", "#include <map_fragment>\nif (diffuseColor.r > 0.9 && diffuseColor.g > 0.35 && diffuseColor.g < 0.8 && diffuseColor.b > 0.12 && diffuseColor.b < 0.24) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.06, 0.1), uDim);").replace("#include <clipping_planes_fragment>", "#include <clipping_planes_fragment>\nif (uShow < 1.0 && fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.9898, 78.233))) * 43758.5453) >= uShow) discard;");
      };
      mat.customProgramCacheKey = () => (m === mesh ? "lid" : "lid-line");
    }
  }

  update(dt: number, open: boolean, dim: boolean): void {
    this.dim.value = dim ? 1 : 0;
    this.k.value = Math.max(0, Math.min(1, this.k.value + (open ? -dt : dt) * 4));
    this.mesh.visible = this.k.value > 0;
    this.shade.visible = !this.mesh.visible;
  }
}
/** 문으로 들여다보이는 깊이 (칸). 이보다 안쪽은 지붕이 덮인 동안 그리지 않는다. */
export const PEEK = 2.6;

const inFrame = (f: Frame, p: { x: number; z: number }, pad: number) => p.x > f.x0 - pad && p.x < f.x1 + pad && p.z > f.z0 - pad && p.z < f.z1 + pad;

/** 바퀴가 축(바닥에서 y칸)을 중심으로 돌게 마디를 하나 끼운다. */
function axle(holder: THREE.Object3D, y: number): THREE.Object3D {
  const hub = new THREE.Group();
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
  private lids: Lid[] = [];
  /** 지붕이 걷힌 집. 없으면 -1. */
  private open = -1;

  constructor(private map: GameMap) {
    // 한 집의 벽과 지붕은 번호를 함께 써서 사이에 외곽선이 서지 않는다
    const ids = map.houses?.map(() => nextId()) ?? [];
    const jobs: Promise<unknown>[] = [];
    map.props.forEach((p, i) => {
      const at = p.place;
      if (!GLTF[p.kind] || NATURE.includes(p.kind) || !at) return;
      this.count++;
      // 움직이는 것은 스냅샷을 보고 그린다. 모델만 미리 읽어 둔다.
      if (p.loose) {
        jobs.push(make(p.kind, p.variant));
        // 여닫는 문은 두 모습을 다 읽어 둔다. 처음 닫을 때 문짝이 잠깐 사라지지 않게
        if (p.hinge) jobs.push(make(p.kind, p.variant + 1));
        return;
      }
      jobs.push(
        make(p.kind, p.variant, p.kind === "shell" || p.kind === "lid" ? ids[houseAt(map, at.x, at.z)] : 0).then(({ holder }) => {
          const home = houseAt(map, at.x, at.z), part = p.kind === "shell" || p.kind === "lid";
          if (p.kind === "lid") this.lids.push(new Lid(home, holder));
          else if (home >= 0 && !part && at.z < map.houses![home].z1 - PEEK) holder.userData.home = home;
          holder.position.set(at.x, at.y ?? heightAt(map, at.x, at.z), at.z);
          holder.userData.pad = part ? 12 : (p.solid?.shape.reach ?? 0);
          holder.rotation.y = at.yaw;
          holder.updateMatrixWorld(true);
          holder.traverse((o) => (o.matrixAutoUpdate = false));
          holder.userData.n = i;
          holder.visible = !this.frame || this.seen(holder, this.frame);
          if (p.kind === "millwheel" && !map.dry) this.wheels.push(axle(holder, 38 / 32));
          if (p.kind === "waterwheel" && !p.variant) this.wheels.push(axle(holder, 44 / 32));
          this.group.add(holder);
        }),
      );
    });
    jobs.push(make("flask", 0), make("vial", 0));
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

  private colds = new Map<string, THREE.Object3D | null>();
  /** 꺼진 불의 모습을 세운다 (장작, 등불, 횃불). prop이 있으면 그 소품 자리에 갈아 끼운다. */
  cool(list: { x: number; z: number; prop: number }[]): void {
    const now = new Set(list.map((q) => `${q.x},${q.z}`));
    for (const [key, o] of this.colds) if (!now.has(key)) o && this.group.remove(o), this.colds.delete(key);
    for (const q of list) {
      const key = `${q.x},${q.z}`, at = this.map.props[q.prop]?.place;
      if (this.colds.has(key)) continue;
      this.colds.set(key, null);
      void make("cold", q.prop < 0 ? 0 : this.map.props[q.prop].kind === "lamp" ? 1 : 2).then(({ holder }) => {
        if (this.colds.get(key) !== null) return;
        this.colds.set(key, holder);
        holder.position.set(at?.x ?? q.x, at?.y ?? heightAt(this.map, q.x, q.z), at?.z ?? q.z);
        holder.rotation.y = at?.yaw ?? (q.x * 7 + q.z * 3) % 6;
        holder.updateMatrixWorld(true);
        holder.traverse((o) => (o.matrixAutoUpdate = false));
        holder.userData.pad = 0.5;
        this.group.add(holder);
        if (this.frame) this.show(this.frame);
      });
    }
  }

  /** 카메라 둘레의 것만 그린다. */
  show(f: Frame): void {
    this.frame = f;
    for (const h of this.group.children) h.visible = this.seen(h, f);
  }
  private seen(h: THREE.Object3D, f: Frame): boolean {
    const home = h.userData.home as number | undefined;
    return !this.gone.has(h.userData.n) && (home === undefined || home === this.open) && inFrame(f, h.position, h.userData.pad);
  }

  /** 보는 사람이 있는 집의 지붕을 걷는다. */
  enter(house: number, dt: number, dark = false): void {
    for (const l of this.lids) l.update(dt, l.house === house, dark && !!this.map.houses?.[l.house]?.dim);
    if (house === this.open) return;
    this.open = house;
    if (this.frame) this.show(this.frame);
  }
}

interface Shown {
  /** 넘어가는 축. 구르기 시작할 때 정해진다. */
  ax: number;
  az: number;
  /** 놓인 땅의 기울기를 서서히 따라가는 위쪽. */
  up: THREE.Vector3;
  /** 충돌 범위의 선. */
  line: THREE.LineLoop | null;
  prev: ThingState;
  curr: ThingState;
  holder: THREE.Group | null;
  /** 돌고 있는 날개. */
  wheel?: THREE.Object3D;
  body: THREE.MeshLambertMaterial | null;
}

/** 밀고 들고 던지는 물건. 스냅샷을 따라 움직인다. */
const UP = new THREE.Vector3(0, 1, 0), AXIS = new THREE.Vector3(), LIFT = new THREE.Vector3(), UPRIGHT = new THREE.Quaternion(), SLOPE = new THREE.Vector3(), NORMAL = new THREE.Vector3(), TILT = new THREE.Quaternion();
/** 가까운 쪽으로 도는 각도. */
const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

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

  /** 물건이 놓인 땅. 비탈에 놓인 것은 땅을 따라 기운다. */
  map: GameMap | null = null;
  private leanOf(x: number, y: number, z: number, out: THREE.Vector3): boolean {
    const m = this.map, h = 0.2;
    if (!m || Math.abs(heightAt(m, x, z) - y) > 0.05) return false;
    const gx = (heightAt(m, x + h, z) - heightAt(m, x - h, z)) / (2 * h), gz = (heightAt(m, x, z + h) - heightAt(m, x, z - h)) / (2 * h), s = Math.hypot(gx, gz);
    // 가파르게 꺾인 데는 절벽의 턱이다
    if (s < 0.03 || s > 0.8) return false;
    out.set(-gx, 1, -gz).normalize();
    return true;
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
      const n: Shown = { prev: t, curr: t, ax: 1, az: 0, up: new THREE.Vector3(0, 1, 0), holder: null, body: null, line: null };
      this.all.set(t.id, n);
      const fan = t.kind === "door" && t.variant === 8;
      if (fan) void make("fanparts", 1).then(({ holder }) => ((n.wheel = axle(holder, 54 / 32)), (n.wheel.userData.of = holder), n.holder?.add(holder)));
      const chip = t.kind === "pebble";
      void make(fan ? "fanparts" : chip ? "rock" : t.kind, fan ? 0 : chip ? 4 : t.variant).then(({ holder, body }) => {
        if (this.all.get(t.id) !== n) return;
        if (chip) holder.scale.setScalar(0.55);
        // 날아가며 앞으로 구른다. 물건의 가운데를 축으로 돌린다.
        holder.rotation.order = "YXZ";
        n.holder = holder;
        n.body = body;
        if (n.wheel) holder.add(n.wheel.userData.of as THREE.Object3D);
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
    for (const o of this.all.values()) {
      const { prev: p, curr: c, holder: h, body, line, wheel } = o;
      if (!h) continue;
      if (wheel) (wheel.rotation.x = time * 3.4), wheel.updateMatrixWorld(true);
      if (line) line.visible = this.lines && !c.by;
      const by = c.by ? at(c.by) : null, mid = c.kind === "pebble" ? 0.04 : c.kind === "flask" ? 0.12 : c.kind === "vial" ? 0.1 : c.kind === "arm" ? 0.13 : c.kind === "barrelDown" ? 0.2 : c.kind === "rock" ? 0.15 : 0.28;
      if (by) {
        // 던지기 직전에는 뒤로 젖힌다
        const back = by.act === "throw" ? Math.min(1, by.actT / 0.3) * 0.22 : 0;
        h.position.set(by.x + Math.sin(by.yaw) * back, by.y + (c.kind === "flask" || c.kind === "vial" ? 1.12 : c.kind === "pebble" ? 1.16 : c.kind === "arm" ? 0.98 : 1.08), by.z + Math.cos(by.yaw) * back);
        h.rotation.set(0, by.yaw, 0);
      } else {
        // 광차는 바퀴로 구르지 몸통째 뒹굴지 않는다
        const spin = c.kind === "minecart" ? 0 : p.by ? c.spin : p.spin + near(c.spin - p.spin) * alpha, yaw = p.by ? c.yaw : p.yaw + near(c.yaw - p.yaw) * alpha, x = p.x + (c.x - p.x) * alpha, y = p.y + (c.y - p.y) * alpha, z = p.z + (c.z - p.z) * alpha;
        const rolls = c.kind === "barrelDown", mx = c.x - p.x, mz = c.z - p.z, far = Math.hypot(mx, mz);
        if (rolls || Math.abs(near(spin)) < 0.01) h.rotation.set(-spin, yaw, 0);
        else {
          // 날아가는 쪽으로 넘어간다. 어느 쪽을 보고 놓여 있었든 같다
          if (far > 0.004 && !p.by && Math.abs(near(p.spin)) < 0.3) (o.ax = mz / far), (o.az = -mx / far);
          else if (p.by) (o.ax = -Math.cos(yaw)), (o.az = Math.sin(yaw));
          h.quaternion.setFromAxisAngle(AXIS.set(o.ax, 0, o.az), spin).multiply(UPRIGHT.setFromAxisAngle(UP, yaw));
        }
        // 돌리는 축이 밑동이 아니라 가운데에 오도록 되민다. 모서리로 설 때는 그만큼 들린다
        const off = LIFT.set(0, -mid, 0).applyQuaternion(h.quaternion), lift = rolls || mid < 0.28 ? 0 : mid * (Math.abs(Math.cos(spin)) + Math.abs(Math.sin(spin)) - 1);
        h.position.set(x + off.x, y + mid + off.y + lift, z + off.z);
        // 땅의 기울기는 멎은 물건에만, 서서히 입힌다
        const flat = !rolls && !c.by && c.kind !== "minecart" && !fixed(c.kind) && far < 0.05 && Math.abs(near(spin)) < 0.01 && this.leanOf(x, y, z, SLOPE);
        o.up.lerp(flat ? SLOPE : UP, 0.25);
        if (o.up.y < 0.9995) h.quaternion.premultiply(TILT.setFromUnitVectors(UP, NORMAL.copy(o.up).normalize()));
      }
      // 곧 터질 통은 붉게 깜박인다
      const k = c.lit ? 0.5 + 0.5 * Math.sin(time * 40) : 0;
      body!.emissive.setRGB(k * 0.9, k * 0.25, 0);
      // 탈수록 검게 그을린다
      if (c.char || p.char) body!.color.setRGB(1 - 0.8 * c.char, 1 - 0.86 * c.char, 1 - 0.88 * c.char);
    }
  }
}
