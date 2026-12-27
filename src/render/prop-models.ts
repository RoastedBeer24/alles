// 덩어리진 소품(상자, 통, 통나무, 그루터기, 이정표, 마차)은 블록형 3D 모델로 세운다.
// 모델은 src/art/model/props.ts에 적고 `npm run model`로 뽑는다. 나머지 소품은 납작한 그림이다 (sprites.ts).
// 모델의 원점은 부딪히는 모양(src/maps/solids.ts)의 가운데에 놓인다.

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import barrel from "../art/model/barrel.gltf?raw";
import crateWide from "../art/model/crate-wide.gltf?raw";
import crate from "../art/model/crate.gltf?raw";
import log from "../art/model/log.gltf?raw";
import signpost from "../art/model/signpost.gltf?raw";
import stump from "../art/model/stump.gltf?raw";
import wagon from "../art/model/wagon.gltf?raw";
import { heightAt, type GameMap } from "../sim/map";
import { bodyStencil, evenLight, lineStencil, loadModel, nextId, OUTLINE_COLOR } from "./models";
import { PX } from "./view";

interface Kind {
  /** 변형마다의 모델. */
  gltf: string[];
  /** 돌려 놓는 각 (라디안)과, 놓일 때마다 조금씩 다르게 돌리는 폭. */
  yaw?: number;
  turn?: number;
  /** 옆으로 눕힌다: [축에서 바닥까지의 높이, 눕힌 뒤 가운데로 되돌리는 거리] (칸). */
  lie?: [number, number];
}

export const PROP_MODELS: Record<string, Kind> = {
  crate: { gltf: [crate, crateWide], turn: 0.2 },
  barrel: { gltf: [barrel], turn: Math.PI },
  barrelDown: { gltf: [barrel], yaw: -0.55, turn: 0.15, lie: [6.3 * PX, 8.5 * PX] },
  log: { gltf: [log], turn: 0.1 },
  stump: { gltf: [stump], turn: Math.PI },
  signpost: { gltf: [signpost] },
  wagon: { gltf: [wagon] },
};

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

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export class PropModels {
  readonly group = new THREE.Group();
  /** 모델을 다 읽어 세우면 끝난다. */
  readonly ready: Promise<unknown>;
  count = 0;

  constructor(map: GameMap) {
    const baked = new Map<string, Promise<Baked>>();
    const jobs: Promise<void>[] = [];
    for (const p of map.props) {
      const kind = PROP_MODELS[p.kind];
      if (!kind) continue;
      this.count++;
      const gltf = kind.gltf[p.variant % kind.gltf.length];
      if (!baked.has(gltf)) baked.set(gltf, bake(gltf));
      jobs.push(
        baked.get(gltf)!.then((b) => {
          const id = nextId(), x = p.solid?.x ?? p.x, z = p.solid?.z ?? p.z;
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
          holder.position.set(x, heightAt(map, x, z), z);
          holder.rotation.y = (kind.yaw ?? 0) + (p.flip ? Math.PI : 0) + (hash(p.x, p.z) - 0.5) * 2 * (kind.turn ?? 0);
          if (kind.lie) {
            mesh.rotation.z = Math.PI / 2;
            mesh.position.set(kind.lie[1], kind.lie[0], 0);
          }
          holder.add(mesh);
          holder.updateMatrixWorld(true);
          holder.traverse((o) => (o.matrixAutoUpdate = false));
          this.group.add(holder);
        }),
      );
    }
    this.ready = Promise.all(jobs);
  }
}
