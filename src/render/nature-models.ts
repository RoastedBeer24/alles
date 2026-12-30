// 자연물(바위, 덤불, 나무)의 블록형 3D 모델. 수가 많으므로 카메라 둘레의 것만 모델마다 한 번에 몰아 그린다 (인스턴싱).
// 모델은 src/art/model/nature.ts에 적는다.

import * as THREE from "three";
import autumn0 from "../art/model/autumn-0.gltf?raw";
import autumn1 from "../art/model/autumn-1.gltf?raw";
import bush0 from "../art/model/bush-0.gltf?raw";
import bush1 from "../art/model/bush-1.gltf?raw";
import bush2 from "../art/model/bush-2.gltf?raw";
import bush3 from "../art/model/bush-3.gltf?raw";
import bush4 from "../art/model/bush-4.gltf?raw";
import fade0 from "../art/model/fade-0.gltf?raw";
import fade1 from "../art/model/fade-1.gltf?raw";
import leaf0 from "../art/model/leaf-0.gltf?raw";
import leaf1 from "../art/model/leaf-1.gltf?raw";
import pine0 from "../art/model/pine-0.gltf?raw";
import pine1 from "../art/model/pine-1.gltf?raw";
import rock0 from "../art/model/rock-0.gltf?raw";
import rock1 from "../art/model/rock-1.gltf?raw";
import rock2 from "../art/model/rock-2.gltf?raw";
import rock3 from "../art/model/rock-3.gltf?raw";
import rock4 from "../art/model/rock-4.gltf?raw";
import snag0 from "../art/model/snag-0.gltf?raw";
import snag1 from "../art/model/snag-1.gltf?raw";
import ashbank0 from "../art/model/ashbank-0.gltf?raw";
import ashbank1 from "../art/model/ashbank-1.gltf?raw";
import crag0 from "../art/model/crag-0.gltf?raw";
import crag1 from "../art/model/crag-1.gltf?raw";
import thicket0 from "../art/model/thicket-0.gltf?raw";
import thicket1 from "../art/model/thicket-1.gltf?raw";
import thicket2 from "../art/model/thicket-2.gltf?raw";
import windfall0 from "../art/model/windfall-0.gltf?raw";
import windfall1 from "../art/model/windfall-1.gltf?raw";
import tallgrass0 from "../art/model/tallgrass-0.gltf?raw";
import tallgrass1 from "../art/model/tallgrass-1.gltf?raw";
import wheat0 from "../art/model/wheat-0.gltf?raw";
import wheat1 from "../art/model/wheat-1.gltf?raw";
import { heightAt, type GameMap } from "../sim/map";
import { evenLight, bodyStencil, lineStencil, nextId, OUTLINE_COLOR } from "./models";
import { MODELS } from "../maps/solids";
import { Bins, type Frame } from "./near";
import { bake } from "./prop-models";
import { blow, windTime } from "./wind";

/** 종류와 변형마다의 모델. 놓는 자리와 각도, 크기는 src/maps/solids.ts가 정한다. */
const GLTF: Record<string, string[]> = {
  rock: [rock0, rock1, rock2, rock3, rock4],
  bush: [bush0, bush1, bush2, bush3, bush4],
  wheat: [wheat0, wheat1],
  tallgrass: [tallgrass0, tallgrass1],
  pine: [pine0, pine1],
  broadleaf: [leaf0, leaf1],
  autumn: [autumn0, autumn1],
  snag: [snag0, snag1],
  fade: [fade0, fade1],
  thicket: [thicket0, thicket1, thicket2],
  windfall: [windfall0, windfall1],
  ashbank: [ashbank0, ashbank1],
  crag: [crag0, crag1],
};

/** 바람에 꼭대기가 밀리는 거리와 꼭대기의 높이 (칸). 바위는 움직이지 않는다. */
const SWAY: Record<string, [number, number]> = { bush: [0.014, 0.4], wheat: [0.06, 0.8], tallgrass: [0.09, 0.8], pine: [0.07, 3.6], broadleaf: [0.055, 2.6], autumn: [0.055, 2.6], snag: [0.02, 2.8], thicket: [0.012, 1.4], fade: [0.045, 2.6] };

/** 한 모델로 한꺼번에 그릴 수 있는 수. 화면 둘레의 숲이 아무리 빽빽해도 이만큼은 넘지 않는다. */
const MOST = 1600;

interface Plant {
  x: number;
  y: number;
  z: number;
  size: number;
  kind: string;
  stock: Stock;
  /** 맵의 몇 번째 소품인가. */
  n: number;
  at: THREE.Matrix4;
  /** 지금 놓인 순번. -1이면 화면에 들지 않아 그리지 않는다. */
  i: number;
  /** 마지막으로 흔들린 때와 세기, 방향. */
  shook: [number, number, number, number] | null;
}
/** 모델 하나와, 그것으로 그리는 것들. */
interface Stock {
  mesh: THREE.InstancedMesh | null;
  hull: THREE.InstancedMesh | null;
  shake: THREE.InstancedBufferAttribute | null;
  /** 둘레에 있는 것들과, 그 가운데 화면에 드는 것들. */
  near: Plant[];
  shown: Plant[];
  tall: number;
  wide: number;
}
interface Built {
  /** 크기 1일 때의 키와 반지름 (칸). */
  tall: number;
  wide: number;
  mesh: THREE.InstancedMesh;
  hull: THREE.InstancedMesh;
  shake: THREE.InstancedBufferAttribute | null;
}
/** 해가 지는 쪽(그림자는 화면 오른쪽 위로 길게 눕는다)과, 동굴에서 위로부터 드는 빛 (game-view.ts가 같은 값을 쓴다). 그림자는 그 반대로, 키의 이만큼씩 뻗는다. */
export const SUN = new THREE.Vector3(-12, 11, 8), ABOVE = new THREE.Vector3(-3, 16, 6);
const CAST = { x: -SUN.x / SUN.y, z: -SUN.z / SUN.y };
/** 카메라가 이만큼 움직이면 화면에 드는 것을 다시 고른다. 고를 때는 그보다 넉넉히 잡는다. 벼랑 위의 것은 그림자가 이만큼 더 아래로 뻗을 수 있다. */
const STIR = 1, ROOM = 2, DROP = 3;

/**
 * 몸을 그릴 때와 그림자를 그릴 때 저마다 결코 보이지 않는 면을 뺀다. 카메라와 해의 방향이 정해져 있어서 그럴 수 있다.
 * 색인을 [몸의 면들][그림자의 면들]로 이어 붙이고, 그릴 때 범위만 바꾼다 (onBeforeShadow).
 */
function thin(g: THREE.BufferGeometry, turn: number, back: boolean): [body: number, shadow: number] {
  const p = g.attributes.position, old = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3();
  const views: THREE.Vector3[] = [], suns: THREE.Vector3[] = [], steps = 12, days = [SUN, ABOVE].map((v) => v.clone().normalize());
  for (let i = 0; i <= steps; i++) {
    const yaw = ((i / steps) * 2 - 1) * turn + (back ? Math.PI : 0);
    // 원근이 있어 화면 끝에서는 옆과 위아래로 비껴 본다
    for (const az of [-0.65, 0, 0.65]) for (const el of [0.25, 0.58, 0.9]) views.push(new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).applyAxisAngle(up, -yaw));
    suns.push(...days.map((v) => v.clone().applyAxisAngle(up, -yaw)));
  }
  const seen: number[] = [], shade: number[] = [];
  for (let i = 0; i < old.count; i += 3) {
    const t = [old.getX(i), old.getX(i + 1), old.getX(i + 2)];
    a.fromBufferAttribute(p, t[0]), b.fromBufferAttribute(p, t[1]), c.fromBufferAttribute(p, t[2]);
    n.crossVectors(b.sub(a), c.sub(a)).normalize();
    // 바람에 눕는 만큼 넉넉히 남긴다. 그림자는 해를 등진 면으로 그린다
    if (views.some((v) => n.dot(v) > -0.12)) seen.push(...t);
    if (suns.some((v) => n.dot(v) < 0.12)) shade.push(...t);
  }
  g.setIndex([...seen, ...shade]);
  g.setDrawRange(0, seen.length);
  return [seen.length, shade.length];
}
/** 모델은 한 번만 읽고, 맵이 바뀌어도 그대로 쓴다. */
const built = new Map<string, Promise<Built>>();

const ids = new Map<string, number>();
/** back이면 뒤로 돌아선 것들이다. 조금만 돌려 놓는 것들은 앞뒤를 나누면 안 보이는 면을 더 많이 뺄 수 있다. */
async function stockOf(kind: string, src: string, back: boolean): Promise<Built> {
  const b = await bake(src), sway = SWAY[kind];
  // 같은 모델끼리는 번호를 함께 쓰므로, 서로 겹친 자리의 외곽선은 생략된다
  if (!ids.has(src)) ids.set(src, nextId());
  const id = ids.get(src)!;
  const body = new THREE.MeshLambertMaterial({ map: b.map, alphaTest: 0.5, ...bodyStencil(id) });
  const light = (sh: THREE.WebGLProgramParametersWithUniforms) => void (sh.vertexShader = evenLight(sh.vertexShader, 0.35));
  const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, map: b.map, alphaTest: 0.5, ...lineStencil(id) });
  const cut = (sh: THREE.WebGLProgramParametersWithUniforms) => void (sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(map, vMapUv).a;"));
  b.body.computeBoundingBox();
  const box = b.body.boundingBox!, tall = box.max.y, wide = Math.max(box.max.x, -box.min.x, box.max.z, -box.min.z), turn = MODELS[kind]?.turn ?? Math.PI;
  const [own, cast] = thin(b.body, turn, back);
  thin(b.hull, turn, back);
  const mesh = new THREE.InstancedMesh(b.body, body, MOST), hull = new THREE.InstancedMesh(b.hull, line, MOST);
  // 외곽선은 몸과 같은 자리에 선다
  hull.instanceMatrix = mesh.instanceMatrix;
  mesh.customDepthMaterial = b.depth;
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.onBeforeShadow = () => b.body.setDrawRange(own, cast);
  mesh.onAfterShadow = () => b.body.setDrawRange(0, own);
  mesh.frustumCulled = hull.frustumCulled = false;
  mesh.count = hull.count = 0;
  hull.renderOrder = 0.5;
  let shake: THREE.InstancedBufferAttribute | null = null;
  if (sway) {
    shake = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4).fill(-99), 4);
    b.body.setAttribute("shake", shake);
    b.hull.setAttribute("shake", shake);
    const low = kind === "tallgrass" || kind === "wheat";
    blow(body, sway, low, light);
    blow(line, sway, low, cut);
    blow(b.depth, sway, low);
  } else {
    body.onBeforeCompile = light;
    line.onBeforeCompile = cut;
  }
  return { mesh, hull, shake, tall, wide };
}

export class NatureModels {
  readonly group = new THREE.Group();
  readonly ready: Promise<unknown>;
  readonly count: number;
  private bins: Bins<Plant>;
  private stocks: Stock[] = [];
  private frame: Frame | null = null;
  private gone: ReadonlySet<number> = new Set();

  private cave: boolean;

  constructor(map: GameMap) {
    this.cave = !!map.cave;
    const jobs: Promise<void>[] = [], all: Plant[] = [];
    for (const [kind, gltf] of Object.entries(GLTF)) {
      const list = map.props.map((p, n) => ({ ...p, n })).filter((p) => p.kind === kind);
      const split = (MODELS[kind]?.turn ?? Math.PI) < 1;
      for (const [v, src] of gltf.entries()) for (const back of split ? [false, true] : [false]) {
        const mine = list.filter((p) => p.variant % gltf.length === v && (!split || Math.cos(p.place!.yaw) < 0 === back));
        if (!mine.length) continue;
        const stock: Stock = { mesh: null, hull: null, shake: null, near: [], shown: [], tall: 0, wide: 0 };
        this.stocks.push(stock);
        for (const p of mine) {
          const { x, z, yaw, scale } = p.place!;
          const y = p.place!.y ?? heightAt(map, x, z);
          all.push({ x, y, z, at: new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z), size: scale, kind, stock, n: p.n, i: -1, shook: null });
        }
        const key = `${kind}:${v}:${back}`;
        if (!built.has(key)) built.set(key, stockOf(kind, src, back));
        jobs.push(built.get(key)!.then((b) => {
          Object.assign(stock, b);
          this.group.add(b.mesh, b.hull);
          this.fill(stock);
        }));
      }
    }
    this.count = all.length;
    this.bins = new Bins(all, (p) => p);
    this.ready = Promise.all(jobs);
  }

  /** 옮겨진 돌은 본래 자리에 그리지 않는다. */
  hide(gone: ReadonlySet<number>): void {
    this.gone = gone;
    if (this.frame) this.show(this.frame);
  }

  /** 카메라 둘레의 것을 추려 둔다. */
  show(f: Frame): void {
    this.frame = f;
    for (const s of this.stocks) s.near = [];
    for (const p of this.bins.within(f.x0, f.z0, f.x1, f.z1)) if (!this.gone.has(p.n)) p.stock.near.push(p);
    for (const s of this.stocks) this.fill(s);
  }

  private eye = new THREE.Vector3(1e9, 0, 0);
  private lens = 0;
  private view: THREE.Frustum | null = null;
  /** 화면에 드는 것(그림자만 드는 것까지)만 놓는다. 틱마다 불러도 카메라가 움직였을 때만 고른다. */
  trim(camera: THREE.PerspectiveCamera): void {
    if (this.eye.distanceTo(camera.position) < STIR && this.lens === camera.aspect) return;
    this.eye.copy(camera.position);
    this.lens = camera.aspect;
    this.view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const s of this.stocks) this.fill(s);
  }

  private fill(s: Stock): void {
    if (!s.mesh || !s.hull || !this.frame) return;
    for (const p of s.shown) p.i = -1;
    s.shown = [];
    const ball = new THREE.Sphere(), sun = !this.cave;
    for (const p of s.near) {
      if (s.shown.length >= MOST) break;
      const h = s.tall * p.size;
      let on = !this.view;
      // 밑동에서 그림자의 끝까지 몇 군데를 짚어 본다
      for (let k = 0; k <= 3 && !on; k++) {
        const far = sun ? ((h + DROP) * k) / 3 : 0;
        ball.center.set(p.x + CAST.x * far, p.y + h / 2, p.z + CAST.z * far);
        ball.radius = Math.max(h / 2, s.wide * p.size) + ROOM;
        on = this.view!.intersectsSphere(ball);
      }
      if (on) p.i = s.shown.push(p) - 1;
    }
    for (const p of s.shown) {
      s.mesh.setMatrixAt(p.i, p.at);
      const k = p.shook ?? [-99, 0, 0, 0];
      s.shake?.setXYZW(p.i, k[0], k[1], k[2], k[3]);
    }
    s.mesh.count = s.hull.count = s.shown.length;
    s.mesh.instanceMatrix.needsUpdate = true;
    if (s.shake) s.shake.needsUpdate = true;
  }

  /** (x, z) 둘레 r 안의 나무와 덤불을 흔든다. 가까울수록 세게, 바깥쪽으로 밀린다. */
  shake(x: number, z: number, r: number, power: number, only?: string): void {
    for (const p of this.bins.within(x - r, z - r, x + r, z + r)) {
      const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz);
      if (d > r || !SWAY[p.kind] || (only && p.kind !== only)) continue;
      const l = d || 1;
      p.shook = [windTime.value, power * (1 - (d / r) * 0.7), d ? dx / l : 1, dz / l];
      if (p.i < 0 || !p.stock.shake) continue;
      p.stock.shake.setXYZW(p.i, ...p.shook);
      p.stock.shake.needsUpdate = true;
    }
  }
}
