// 블록형 3D 캐릭터. Blockbench에서 뽑은 모델(src/art/model/hero.gltf)을 읽어 세우고, 상태에 맞는 동작을 섞어 튼다.
// 2D 그림과 달리 가는 방향으로 몸을 돌린다.

import * as THREE from "three";
import heroGltf from "../art/model/hero.gltf?raw";
import type { EntityState } from "../sim/types";
import { bodyStencil, evenLight, lineStencil, loadModel, type Model, nextId, OUTLINE_COLOR, SEEN } from "./models";
import { ORDER } from "./sprites";
import { PITCH, PX } from "./view";

const GHOST_OPACITY = 0.5;
/** 면의 방향에 따른 명암을 얼마나 고르게 펼 것인가 (0: 그대로, 1: 세워 둔 그림과 똑같이). */
const EVEN_LIGHT = 0.6;
const TAN_PITCH = Math.tan(PITCH);
/** 한 걸음 한 바퀴가 제 속도로 도는 이동 속도. 이보다 빠르면 동작도 그만큼 빨라진다. */
const PACE = { walk: 2.2, run: 4.2 };

let template: Promise<Model> | null = null;
const load = (): Promise<Model> => (template ??= loadModel(heroGltf));

/** 모델을 다 읽으면 끝난다. */
export const heroReady = (): Promise<unknown> => load();

/** 수면 아래를 물빛에 잠기게 하는 셰이더 조각을 재질에 끼운다. */
function sink(mat: THREE.Material, water: { value: number }, waterColor: THREE.Color, foamColor: THREE.Color): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uWater = water;
    sh.uniforms.uWaterCol = { value: waterColor };
    sh.uniforms.uFoamCol = { value: foamColor };
    sh.vertexShader = evenLight(sh.vertexShader, EVEN_LIGHT)
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;\nuniform float uWater;\nuniform vec3 uWaterCol, uFoamCol;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        float under = uWater - vWorldY;
        if (under > ${(PX * 1.2).toFixed(5)}) diffuseColor.rgb = mix(diffuseColor.rgb, uWaterCol, 0.62);
        else if (under > 0.0) diffuseColor.rgb = uFoamCol;`,
      );
  };
}

type Clip = "idle" | "walk" | "run" | "jump" | "fall" | "roll";

export class ActorModel {
  /** 장면에 올리는 것. 모델은 다 읽힌 뒤에 이 안에 들어온다. */
  readonly mesh = new THREE.Group();
  private pivot = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private weight = new Map<Clip, number>();
  private now: Clip = "idle";
  /** 몸이 보는 방향. 처음에는 카메라 쪽을 본다. */
  private yaw = Math.PI;
  private water = { value: -1e6 };

  constructor(waterColor: THREE.Color, foamColor: THREE.Color) {
    this.pivot.rotation.y = this.yaw;
    this.mesh.add(this.pivot);
    void load().then((t) => {
      const id = nextId();
      const body = new THREE.MeshLambertMaterial({ map: t.map, ...bodyStencil(id) });
      const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) });
      // 가려진 부분: 무언가의 뒤에 있는 픽셀만 반투명하게 그린다. 몸보다 먼저 그리므로 제 몸에 가린 부분은 비치지 않고,
      // 스텐실로 한 픽셀에 한 번만 섞어서 팔다리가 겹친 자리가 진해지지 않게 한다.
      const ghost = new THREE.MeshLambertMaterial({
        map: t.map,
        opacity: GHOST_OPACITY,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        emissive: 0xffffff,
        emissiveMap: t.map,
        emissiveIntensity: 0.3,
        stencilWrite: true,
        stencilRef: SEEN,
        stencilFuncMask: SEEN,
        stencilWriteMask: SEEN,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp,
      });
      sink(body, this.water, waterColor, foamColor);
      sink(line, this.water, waterColor, foamColor);
      const root = t.scene.clone(true), blocks: THREE.Mesh[] = [];
      root.traverse((o) => (o as THREE.Mesh).isMesh && blocks.push(o as THREE.Mesh));
      for (const m of blocks) {
        m.material = body;
        m.castShadow = true;
        m.receiveShadow = true;
        m.renderOrder = ORDER.actor;
        const hull = new THREE.Mesh(t.hulls.get(m.geometry), line);
        hull.renderOrder = ORDER.actor + 0.5;
        const g = new THREE.Mesh(m.geometry, ghost);
        g.renderOrder = ORDER.ghost;
        m.add(hull, g);
      }
      this.pivot.add(root);
      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of t.clips) {
        const name = clip.name as Clip, a = this.mixer.clipAction(clip);
        if (name === "jump" || name === "fall" || name === "roll") {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = true;
        }
        a.play();
        a.setEffectiveWeight(name === "idle" ? 1 : 0);
        this.actions.set(name, a);
        this.weight.set(name, name === "idle" ? 1 : 0);
      }
    });
  }

  /** waterY는 그 자리의 수면 높이(물이 없으면 null), (vx, vz)는 가는 방향. */
  update(dt: number, x: number, y: number, z: number, e: EntityState, waterY: number | null, vx: number, vz: number): void {
    // 물건 위에 올라섰으면 그 물건의 그림보다 앞에 오도록 카메라 쪽으로 당긴다 (보는 방향을 따라 당기므로 화면에서의 자리는 그대로다)
    this.mesh.position.set(x, y + e.front * TAN_PITCH, z + e.front);
    this.water.value = waterY !== null && e.act !== "jump" ? waterY : -1e6;

    // 가는 쪽으로 몸을 돌린다. 모델의 앞은 -Z다.
    if (e.speed > 0.2 && Math.hypot(vx, vz) > 1e-5) {
      const want = Math.atan2(-vx, -vz);
      let d = want - this.yaw;
      d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
      this.yaw += d * Math.min(1, dt * (e.act === "roll" ? 40 : 14));
      this.pivot.rotation.y = this.yaw;
    }
    if (!this.mixer) return;

    const next: Clip = e.act === "roll" ? "roll" : e.act === "jump" ? (e.actT < 0.5 ? "jump" : "fall") : e.speed > 4.5 ? "run" : e.speed > 0.2 ? "walk" : "idle";
    if (next !== this.now) {
      // 한 번만 트는 동작은 처음부터 다시 튼다
      if (next === "jump" || next === "fall" || next === "roll") this.actions.get(next)?.reset().play();
      this.now = next;
    }
    this.actions.get("walk")!.timeScale = Math.max(0.6, e.speed / PACE.walk);
    this.actions.get("run")!.timeScale = Math.max(0.6, e.speed / PACE.run);
    // 동작 사이는 짧게 섞어 넘어간다. 구르기는 곧바로 들어간다.
    const k = Math.min(1, dt / (next === "roll" || this.weight.get("roll")! > 0.5 ? 0.04 : 0.11));
    for (const [name, a] of this.actions) {
      const w = this.weight.get(name)! + ((name === next ? 1 : 0) - this.weight.get(name)!) * k;
      this.weight.set(name, w);
      a.setEffectiveWeight(w);
    }
    this.mixer.update(dt);
  }
}
