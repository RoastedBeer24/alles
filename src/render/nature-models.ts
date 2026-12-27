// 자연물(바위, 덤불, 나무)의 블록형 3D 모델. 수가 많으므로 모델마다 한 번에 몰아 그린다 (인스턴싱).
// 납작한 그림과 견주어 보는 중이라, 종류마다 켜고 끌 수 있다. 모델은 src/art/model/nature.ts에 적는다.

import * as THREE from "three";
import autumn0 from "../art/model/autumn-0.gltf?raw";
import autumn1 from "../art/model/autumn-1.gltf?raw";
import bush0 from "../art/model/bush-0.gltf?raw";
import bush1 from "../art/model/bush-1.gltf?raw";
import bush2 from "../art/model/bush-2.gltf?raw";
import leaf0 from "../art/model/leaf-0.gltf?raw";
import leaf1 from "../art/model/leaf-1.gltf?raw";
import pine0 from "../art/model/pine-0.gltf?raw";
import pine1 from "../art/model/pine-1.gltf?raw";
import rock0 from "../art/model/rock-0.gltf?raw";
import rock1 from "../art/model/rock-1.gltf?raw";
import rock2 from "../art/model/rock-2.gltf?raw";
import rock3 from "../art/model/rock-3.gltf?raw";
import rock4 from "../art/model/rock-4.gltf?raw";
import { heightAt, type GameMap, type PropInst } from "../sim/map";
import { evenLight, bodyStencil, lineStencil, nextId, OUTLINE_COLOR } from "./models";
import { bake } from "./prop-models";

/** 종류마다의 모델과, 놓일 때마다 다르게 돌리는 폭(라디안). 바위는 막는 범위가 옆으로 길쭉하므로 조금만 돌린다. */
const MODELS: Record<string, { gltf: string[]; turn: number }> = {
  rock: { gltf: [rock0, rock1, rock2, rock3, rock4], turn: 0.3 },
  bush: { gltf: [bush0, bush1, bush2], turn: 0.5 },
  pine: { gltf: [pine0, pine1], turn: Math.PI },
  broadleaf: { gltf: [leaf0, leaf1], turn: Math.PI },
  autumn: { gltf: [autumn0, autumn1], turn: Math.PI },
};
export const NATURE = Object.keys(MODELS);

const hash = (a: number, b: number) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

export class NatureModels {
  readonly group = new THREE.Group();
  readonly ready: Promise<unknown>;
  private kinds = new Map<string, THREE.Group>();

  constructor(map: GameMap) {
    const jobs: Promise<void>[] = [];
    for (const [kind, { gltf, turn }] of Object.entries(MODELS)) {
      const g = new THREE.Group();
      this.kinds.set(kind, g);
      this.group.add(g);
      gltf.forEach((src, v) => {
        const list = map.props.filter((p) => p.kind === kind && p.variant % gltf.length === v);
        if (list.length) jobs.push(this.place(map, g, src, list, turn));
      });
    }
    this.ready = Promise.all(jobs);
  }

  private async place(map: GameMap, group: THREE.Group, src: string, list: PropInst[], turn: number): Promise<void> {
    const b = await bake(src);
    // 같은 모델끼리는 번호를 함께 쓰므로, 서로 겹친 자리의 외곽선은 생략된다
    const id = nextId();
    const body = new THREE.MeshLambertMaterial({ map: b.map, alphaTest: 0.5, ...bodyStencil(id) });
    body.onBeforeCompile = (sh) => (sh.vertexShader = evenLight(sh.vertexShader, 0.35));
    const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, map: b.map, alphaTest: 0.5, ...lineStencil(id) });
    line.onBeforeCompile = (sh) => (sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", "diffuseColor.a *= texture2D(map, vMapUv).a;"));
    const mesh = new THREE.InstancedMesh(b.body, body, list.length), hull = new THREE.InstancedMesh(b.hull, line, list.length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), size = new THREE.Vector3();
    list.forEach((p, i) => {
      const x = p.solid?.x ?? p.x, z = p.solid?.z ?? p.z, k = turn > 1 ? 0.92 + hash(p.z, p.x) * 0.2 : 1;
      m.compose(at.set(x, heightAt(map, x, z), z), q.setFromAxisAngle(up, (p.flip ? Math.PI : 0) + (hash(p.x, p.z) - 0.5) * 2 * turn), size.set(k, k, k));
      mesh.setMatrixAt(i, m);
      hull.setMatrixAt(i, m);
    });
    mesh.customDepthMaterial = b.depth;
    mesh.castShadow = mesh.receiveShadow = true;
    hull.renderOrder = 0.5;
    group.add(mesh, hull);
  }

  show(kind: string, on: boolean): void {
    this.kinds.get(kind)!.visible = on;
  }
}
