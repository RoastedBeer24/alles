// 얼굴 그림: 게임 안의 3D 모델을 가까이서 한 번 그려 작은 그림으로 옮긴다. 대화 창과 일행 칸이 쓴다.

import * as THREE from "three";
import type { EntityState } from "../sim/types";
import { ActorModel, PERSONAL } from "./hero-model";
import { lookKey } from "./looks";

const SIZE = 144;

export class Portraits {
  private scene = new THREE.Scene();
  private camera = new THREE.OrthographicCamera(-0.3, 0.3, 0.3, -0.3, 0.1, 20);
  private rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: true });
  private made = new Map<string, HTMLCanvasElement>();
  private waiting = new Map<string, ActorModel>();

  constructor(private renderer: THREE.WebGLRenderer) {
    const sun = new THREE.DirectionalLight("#ffd0a0", 2.6);
    sun.position.set(-2, 3, 4);
    this.scene.add(new THREE.HemisphereLight("#a8b0e8", "#4a3a48", 2.6), sun);
  }

  /** e의 얼굴. mood는 표정. 모델을 아직 읽는 중이면 null. */
  get(e: EntityState, mood = "calm"): HTMLCanvasElement | null {
    const key = `${mood}/${e.who}/${e.kind}/${e.level > 3 && e.kind !== "player"}${e.kind === "player" ? `${e.guise ?? ""}${lookKey(e.hero, e.gear)}` : ""}`, old = this.made.get(key);
    if (old) return old;
    let m = this.waiting.get(key);
    if (!m) this.waiting.set(key, (m = new ActorModel(e.kind, new THREE.Color(), new THREE.Color(), (e.who && PERSONAL[e.who]) ?? null, e.level)));
    m.mood = mood;
    if (!m.ready) return null;
    const pose: EntityState = { ...e, x: 0, y: 0, z: 0, yaw: Math.PI + 0.42, hp: 1, act: "none", mode: "adventure", hold: null, sneak: false, speed: 0, front: 0, stunned: false, still: false, surge: 0 };
    for (let i = 0; i < 8; i++) m.update(0.1, 0, 0, 0, pose, null, false);
    this.scene.add(m.mesh);
    // 머리의 자리는 뼈대에서 읽는다. 종족마다 키가 다르다
    m.mesh.updateMatrixWorld(true);
    const at = new THREE.Vector3();
    // 뽑힌 마디의 이름에는 번호가 붙는다
    let head: THREE.Object3D | null = null;
    m.mesh.traverse((o) => void (!head && /^head(_\d+)?$/.test(o.name) && (head = o)));
    const bone = head as THREE.Object3D | null;
    bone ? bone.getWorldPosition(at) : at.set(0, 0.7, 0);
    // 뿔과 큰 귀, 모자까지 들어오게 넉넉히 잡는다
    let half = 0.41 * m.mesh.children[0].scale.x;
    at.y += 0.24 * m.mesh.children[0].scale.x;
    // 사람이 아니면 머리의 크기와 자리가 제각각이라, 머리를 이루는 블록의 한가운데를 본다
    if (bone && e.kind !== "player") {
      // 가만히 서서 두리번거리는 중에도 얼굴은 앞을 보게 몸째 돌린다
      const dir = new THREE.Vector3(0, 0, -1).applyQuaternion(bone.getWorldQuaternion(new THREE.Quaternion()));
      m.mesh.rotation.y = 0.35 - Math.atan2(dir.x, dir.z);
      m.mesh.updateMatrixWorld(true);
      const box = new THREE.Box3(), size = new THREE.Vector3();
      bone.traverseVisible((o) => o instanceof THREE.Mesh && box.union(new THREE.Box3().setFromObject(o)));
      if (!box.isEmpty()) box.getCenter(at), box.getSize(size), (half = Math.min(0.44, Math.max(size.x, size.y) * 0.56));
    }
    Object.assign(this.camera, { left: -half, right: half, top: half, bottom: -half });
    this.camera.updateProjectionMatrix();
    this.camera.position.set(at.x, at.y + 1.1, 5);
    this.camera.lookAt(at.x, at.y, 0);
    const was = this.renderer.getRenderTarget(), clear = this.renderer.getClearAlpha();
    this.renderer.setRenderTarget(this.rt);
    this.renderer.setClearAlpha(0);
    this.renderer.clear();
    this.renderer.render(this.scene, this.camera);
    const px = new Float32Array(SIZE * SIZE * 4);
    this.renderer.readRenderTargetPixels(this.rt, 0, 0, SIZE, SIZE, px);
    this.renderer.setRenderTarget(was);
    this.renderer.setClearAlpha(clear);
    m.dispose();
    this.waiting.delete(key);
    const c = document.createElement("canvas"), g = c.getContext("2d")!, img = g.createImageData(SIZE, SIZE);
    c.width = c.height = SIZE;
    for (let y = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++) {
        const s = ((SIZE - 1 - y) * SIZE + x) * 4, d = (y * SIZE + x) * 4;
        for (let k = 0; k < 3; k++) img.data[d + k] = 255 * Math.pow(Math.min(1, Math.max(0, px[s + k])), 1 / 2.2);
        img.data[d + 3] = px[s + 3] > 0.5 ? 255 : 0;
      }
    g.putImageData(img, 0, 0);
    this.made.set(key, c);
    return c;
  }
}

/** 얼굴을 칸에 옮겨 그린다. 아직 없으면 false. */
export function paintFace(to: HTMLCanvasElement, face: HTMLCanvasElement | null): boolean {
  if (!face) return false;
  to.width = to.height = face.width;
  to.getContext("2d")!.drawImage(face, 0, 0);
  return true;
}
