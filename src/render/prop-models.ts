// 덩어리진 소품(상자, 통, 통나무, 그루터기, 이정표, 마차)은 블록형 3D 모델로 세운다.
// 모델은 src/art/model/props.ts에 적고 `npm run model`로 뽑는다. 나머지 소품은 납작한 그림이다 (sprites.ts).
// 부딪히는 모양은 같은 모델의 블록에서 나온다 (src/maps/solids.ts).

import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import barrel from "../art/model/barrel.gltf?raw";
import crateWide from "../art/model/crate-wide.gltf?raw";
import crate from "../art/model/crate.gltf?raw";
import log from "../art/model/log.gltf?raw";
import signpost from "../art/model/signpost.gltf?raw";
import stump from "../art/model/stump.gltf?raw";
import wagon from "../art/model/wagon.gltf?raw";
import { MODELS } from "../maps/solids";
import { heightAt, type GameMap } from "../sim/map";
import { bodyStencil, evenLight, lineStencil, loadModel, nextId, OUTLINE_COLOR } from "./models";

/** 종류와 변형마다의 모델. 놓는 자리와 각도는 src/maps/solids.ts가 정한다. */
const GLTF: Record<string, string[]> = { crate: [crate, crateWide], barrel: [barrel], barrelDown: [barrel], log: [log], stump: [stump], signpost: [signpost], wagon: [wagon] };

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
  let n = 0;
  const fix = (g: THREE.BufferGeometry, at: THREE.Matrix4, clump: number[]) => {
    const out = new THREE.BufferGeometry();
    for (const k of ["position", "normal", "uv"]) out.setAttribute(k, g.getAttribute(k).clone());
    out.setIndex(g.getIndex()!.clone());
    // 어느 블록에 딸린 꼭짓점인지 적어 둔다. 바람이 블록 단위로 흔든다 (wind.ts).
    out.setAttribute("clump", new THREE.Float32BufferAttribute(Array.from({ length: g.getAttribute("position").count }, () => clump).flat(), 4));
    return out.applyMatrix4(at);
  };
  m.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry.computeBoundingBox();
    const c = mesh.geometry.boundingBox!.getCenter(new THREE.Vector3()).applyMatrix4(mesh.matrixWorld), clump = [c.x, c.y, c.z, /^(trunk|root)/.test(mesh.name) ? -1 : (n++ * 0.618) % 1];
    body.push(fix(mesh.geometry, mesh.matrixWorld, clump));
    hull.push(fix(m.hulls.get(mesh.geometry)!, mesh.matrixWorld, clump));
  });
  return { body: mergeGeometries(body), hull: mergeGeometries(hull), map: m.map, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.5 }) };
}

export class PropModels {
  readonly group = new THREE.Group();
  /** 모델을 다 읽어 세우면 끝난다. */
  readonly ready: Promise<unknown>;
  count = 0;

  constructor(map: GameMap) {
    const baked = new Map<string, Promise<Baked>>();
    const jobs: Promise<void>[] = [];
    for (const p of map.props) {
      const list = GLTF[p.kind], at = p.place;
      if (!list || !at) continue;
      this.count++;
      const gltf = list[p.variant % list.length], lie = MODELS[p.kind].lie;
      if (!baked.has(gltf)) baked.set(gltf, bake(gltf));
      jobs.push(
        baked.get(gltf)!.then((b) => {
          const id = nextId();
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
          holder.position.set(at.x, heightAt(map, at.x, at.z), at.z);
          holder.rotation.y = at.yaw;
          if (lie) {
            mesh.rotation.z = Math.PI / 2;
            mesh.position.set(lie[1], lie[0], 0);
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
