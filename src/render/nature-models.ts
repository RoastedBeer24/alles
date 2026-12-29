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
  yaw: number;
  size: number;
  kind: string;
  stock: Stock;
  /** 맵의 몇 번째 소품인가. */
  n: number;
  /** 지금 놓인 순번. -1이면 멀어서 그리지 않는다. */
  i: number;
  /** 마지막으로 흔들린 때와 세기, 방향. */
  shook: [number, number, number, number] | null;
}
/** 모델 하나와, 그것으로 그리는 것들. */
interface Stock {
  mesh: THREE.InstancedMesh | null;
  hull: THREE.InstancedMesh | null;
  shake: THREE.InstancedBufferAttribute | null;
  shown: Plant[];
}
interface Built {
  mesh: THREE.InstancedMesh;
  hull: THREE.InstancedMesh;
  shake: THREE.InstancedBufferAttribute | null;
}
/** 모델은 한 번만 읽고, 맵이 바뀌어도 그대로 쓴다. */
const built = new Map<string, Promise<Built>>();

async function stockOf(kind: string, src: string): Promise<Built> {
  const b = await bake(src), sway = SWAY[kind];
  // 같은 모델끼리는 번호를 함께 쓰므로, 서로 겹친 자리의 외곽선은 생략된다
  const id = nextId();
  const body = new THREE.MeshLambertMaterial({ map: b.map, alphaTest: 0.5, ...bodyStencil(id) });
  const light = (sh: THREE.WebGLProgramParametersWithUniforms) => void (sh.vertexShader = evenLight(sh.vertexShader, 0.35));
  const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, map: b.map, alphaTest: 0.5, ...lineStencil(id) });
  const cut = (sh: THREE.WebGLProgramParametersWithUniforms) => void (sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(map, vMapUv).a;"));
  const mesh = new THREE.InstancedMesh(b.body, body, MOST), hull = new THREE.InstancedMesh(b.hull, line, MOST);
  // 외곽선은 몸과 같은 자리에 선다
  hull.instanceMatrix = mesh.instanceMatrix;
  mesh.customDepthMaterial = b.depth;
  mesh.castShadow = mesh.receiveShadow = true;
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
  return { mesh, hull, shake };
}

export class NatureModels {
  readonly group = new THREE.Group();
  readonly ready: Promise<unknown>;
  readonly count: number;
  private bins: Bins<Plant>;
  private stocks: Stock[] = [];
  private frame: Frame | null = null;
  private gone: ReadonlySet<number> = new Set();

  constructor(map: GameMap) {
    const jobs: Promise<void>[] = [], all: Plant[] = [];
    for (const [kind, gltf] of Object.entries(GLTF)) {
      const list = map.props.map((p, n) => ({ ...p, n })).filter((p) => p.kind === kind);
      gltf.forEach((src, v) => {
        const mine = list.filter((p) => p.variant % gltf.length === v);
        if (!mine.length) return;
        const stock: Stock = { mesh: null, hull: null, shake: null, shown: [] };
        this.stocks.push(stock);
        for (const p of mine) {
          const { x, z, yaw, scale } = p.place!;
          all.push({ x, y: p.place!.y ?? heightAt(map, x, z), z, yaw, size: scale, kind, stock, n: p.n, i: -1, shook: null });
        }
        const key = `${kind}:${v}`;
        if (!built.has(key)) built.set(key, stockOf(kind, src));
        jobs.push(built.get(key)!.then((b) => {
          Object.assign(stock, b);
          this.group.add(b.mesh, b.hull);
          this.fill(stock);
        }));
      });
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

  /** 카메라 둘레의 것만 놓는다. */
  show(f: Frame): void {
    this.frame = f;
    for (const s of this.stocks) {
      for (const p of s.shown) p.i = -1;
      s.shown = [];
    }
    for (const p of this.bins.within(f.x0, f.z0, f.x1, f.z1)) if (p.stock.shown.length < MOST && !this.gone.has(p.n)) p.i = p.stock.shown.push(p) - 1;
    for (const s of this.stocks) this.fill(s);
  }

  private fill(s: Stock): void {
    if (!s.mesh || !s.hull || !this.frame) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
    s.shown.forEach((p, i) => {
      s.mesh!.setMatrixAt(i, m.compose(at.set(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), size.set(p.size, p.size, p.size)));
      const k = p.shook ?? [-99, 0, 0, 0];
      s.shake?.setXYZW(i, k[0], k[1], k[2], k[3]);
    });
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
