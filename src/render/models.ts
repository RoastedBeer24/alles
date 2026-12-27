// 블록형 3D 모델(Blockbench에서 뽑은 .gltf)을 읽고 그리는 데 함께 쓰는 것들: 읽기, 외곽선, 빛.

import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PX } from "./view";

/** 외곽선의 굵기 (칸). 텍스처의 한 픽셀. */
export const OUTLINE = PX;
export const OUTLINE_COLOR = "#120d18";

export interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  map: THREE.Texture;
  /** 블록의 도형 → 사방으로 조금 부풀린 도형 (외곽선용). */
  hulls: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
}

export function loadModel(gltf: string): Promise<Model> {
  return new GLTFLoader().parseAsync(gltf, "").then((g) => {
    let map: THREE.Texture | null = null;
    const hulls = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      map ??= (m.material as THREE.MeshStandardMaterial).map;
      // 블록의 모서리마다 바깥 대각선으로 밀어내면 고르게 부푼 상자가 된다
      const hull = m.geometry.clone(), p = hull.attributes.position as THREE.BufferAttribute;
      m.geometry.computeBoundingBox();
      const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3());
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i) - c.x) * OUTLINE, p.getY(i) + Math.sign(p.getY(i) - c.y) * OUTLINE, p.getZ(i) + Math.sign(p.getZ(i) - c.z) * OUTLINE);
      hulls.set(m.geometry, hull);
    });
    if (!map) throw new Error("모델에 텍스처가 없다");
    const tex = map as THREE.Texture;
    tex.magFilter = tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;
    return { scene: g.scene, clips: g.animations, map: tex, hulls };
  });
}

// ---- 스텐실. 맨 아랫비트는 "가려진 캐릭터의 비침이 이미 섞인 픽셀", 나머지 일곱 비트는 그 픽셀에 그려진 물체의 번호다.

export const SEEN = 1;
const ID_MASK = 0xfe;
let lastId = 0;
/** 물체마다 다른 번호(1..127)를 돌려 가며 준다. 겹쳐 보이는 두 물체의 번호가 다르기만 하면 된다. */
export const nextId = (): number => (lastId = (lastId % 127) + 1);

/** 몸: 그린 픽셀에 제 번호를 적는다. */
export const bodyStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id << 1, stencilWriteMask: ID_MASK, stencilZPass: THREE.ReplaceStencilOp });
/**
 * 외곽선: 조금 부풀린 블록을 몸 다음에 그리되, 제 몸이 그려지지 않은 픽셀에만 그린다.
 * 그래서 몸 안쪽을 지나는 선은 없고 윤곽만 남는다. 다른 물체의 몸 위에는 그려지므로 겹친 물체 사이에도 선이 선다.
 */
export const lineStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id << 1, stencilFuncMask: ID_MASK, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc });

/** 셰이더 조각: 빛이 면의 방향보다 세워 둔 그림들과 같은 방향을 k만큼 더 따르게 한다. 어느 쪽을 보는 면이든 어둠에 묻히지 않는다. */
export const evenLight = (vertexShader: string, k: number): string =>
  vertexShader.replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>\ntransformedNormal = normalize(mix(normalize(transformedNormal), normalize((viewMatrix * vec4(0.0, 0.5, 0.866, 0.0)).xyz), ${k.toFixed(2)}));`);
