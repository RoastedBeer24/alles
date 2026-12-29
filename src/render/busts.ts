// 대화할 때 양옆에 서는 반신. 게임 안의 3D 모델을 가까이서 살아 움직이는 채로 그려, 다 그린 장면 위에 얹는다.
// 왼쪽 사람은 오른쪽을, 오른쪽 사람은 왼쪽을 본다. 그림을 뒤집지 않고 모델을 돌린다.

import * as THREE from "three";
import type { EntityState } from "../sim/types";
import type { Mood } from "../story/types";
import { ActorModel, PERSONAL } from "./hero-model";

export type Side = "left" | "right";
export interface Bust {
  e: EntityState;
  /** null이면 평온한 얼굴로 가끔 눈을 깜박인다. */
  mood: Mood | null;
  /** 지금 말하는 사람이면 밝고, 아니면 어둡게 물러난다. */
  lit: boolean;
}
/** 화면에서 반신이 서는 자리 (CSS 픽셀). 아래 끝은 화면의 아래 끝이다. */
export interface Stand {
  x: number;
  w: number;
  h: number;
}
/** 대화 창의 글이 놓이는 가운데 기둥의 폭. */
export const column = (w: number): number => Math.min(860, w >= 900 ? w * 0.56 : w - 32);
/** 좁은 화면에서는 상대만 작게 선다. */
export function standOf(side: Side, w: number, h: number): Stand | null {
  if (w < 900 && side === "left") return null;
  const tall = Math.min(h * 0.87, w * 0.46), wide = tall * 1.4;
  // 몸의 한가운데가 글 기둥의 바깥에 오게 한다. 넓은 귀나 꼬리는 글 뒤로 걸쳐도 된다
  const mid = Math.min(w - tall * 0.3, (w + column(w)) / 2 + (w < 900 ? -200 : -70) + tall * 0.42);
  return { x: (side === "left" ? w - mid : mid) - wide / 2, w: wide, h: tall };
}

/** 사람 키의 모델에서 화면에 담는 높이와, 키 차이를 남기는 정도. */
const SPAN = 1.22, HEAD = 0.95, KEEP = 0.62;

const QUAD = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tMap;
    uniform float uShow, uLight, uShade;
    uniform vec2 uLine;
    varying vec2 vUv;
    void main() {
      if (uShade > 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, uShade); return; }
      vec4 c = texture2D(tMap, vUv);
      // 외곽선: 몸의 둘레를 일정한 굵기로 두른다
      float near = c.a;
      for (int i = 0; i < 12; i++) {
        float t = float(i) * 0.5236;
        near = max(near, texture2D(tMap, vUv + vec2(cos(t), sin(t)) * uLine).a);
        near = max(near, texture2D(tMap, vUv + vec2(cos(t), sin(t)) * uLine * 0.5).a);
      }
      if (near <= 0.0) discard;
      vec3 rgb = c.a > 0.0 ? clamp(c.rgb / c.a, 0.0, 1.0) : vec3(0.0);
      rgb = mix(rgb * 12.92, 1.055 * pow(rgb, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, rgb));
      rgb = mix(vec3(0.055, 0.04, 0.075), rgb * uLight, c.a);
      gl_FragColor = vec4(rgb * near * uShow, near * uShow);
    }`,
};

class Slot {
  private model: ActorModel | null = null;
  private key = "";
  private want: Bust | null = null;
  /** 머리 뼈의 높이와 머리 꼭대기(뿔과 모자까지)의 높이. */
  private head = 0;
  private crown = 0;
  show = 0;
  light = 1;
  readonly rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, stencilBuffer: true, samples: 4 });
  readonly camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20);

  constructor(readonly side: Side) {}

  update(dt: number, b: Bust | null): void {
    const key = b ? `${b.e.id}/${b.e.kind}/${b.e.who}` : "";
    // 다른 사람으로 바뀔 때는 앞사람이 물러난 뒤에 들어온다
    if (key !== this.key && (this.show <= 0 || !this.model?.ready)) {
      this.key = key;
      this.model?.dispose();
      this.model = b && new ActorModel(b.e.kind, new THREE.Color(), new THREE.Color(), (b.e.who && PERSONAL[b.e.who]) ?? null, b.e.level);
      if (this.model) this.model.lined = false;
      this.head = this.show = 0;
      this.light = b?.lit ? 1 : 0.5;
    }
    if (b && key === this.key) this.want = b;
    const w = this.want, m = this.model;
    if (!w || !m) return;
    this.show = Math.max(0, Math.min(1, this.show + (key === this.key && b && m.ready ? dt / 0.22 : -dt / 0.13)));
    this.light += ((w.lit ? 1 : 0.5) - this.light) * (1 - Math.exp(-dt * 9));
    m.mood = w.mood;
    const turn = this.side === "left" ? 0.62 : -0.62;
    const pose: EntityState = { ...w.e, x: 0, y: 0, z: 0, yaw: Math.PI + turn, hp: Math.max(1, w.e.hp), act: "none", mode: "adventure", hold: null, sneak: false, speed: 0, front: 0, stunned: false, still: false, surge: 0, lifted: false };
    m.update(dt, 0, 0, 0, pose, null, false);
    if (!m.ready || this.head) return;
    // 처음 선 자세에서 머리의 높이를 한 번 재어, 숨 쉬는 동작을 카메라가 따라다니지 않게 한다
    for (let i = 0; i < 4; i++) m.update(0.1, 0, 0, 0, pose, null, false);
    m.mesh.updateMatrixWorld(true);
    this.head = headOf(m.mesh);
    this.crown = crownOf(m.mesh);
  }

  /** 화면에 담는 세로 길이를 키에 맞춘다. 작은 사람은 조금 작고 낮게 선다. */
  render(renderer: THREE.WebGLRenderer, scene: THREE.Scene, w: number, h: number): boolean {
    const m = this.model;
    if (!m || !this.head || this.show <= 0 || w < 2 || h < 2) return false;
    const span = SPAN * (this.head / HEAD) ** KEEP, top = this.crown + 0.04, wide = (span * w) / h, over = (1 - (this.head / HEAD) ** (1 - KEEP)) * span * 0.25;
    Object.assign(this.camera, { left: -wide / 2, right: wide / 2, top: span / 2, bottom: -span / 2 });
    this.camera.updateProjectionMatrix();
    const y = top + Math.max(-0.05, over) - span / 2;
    this.camera.position.set(0, y + 0.9, 5);
    this.camera.lookAt(0, y, 0);
    if (this.rt.width !== w || this.rt.height !== h) this.rt.setSize(w, h);
    scene.add(m.mesh);
    renderer.setRenderTarget(this.rt);
    renderer.setClearAlpha(0);
    renderer.clear();
    renderer.render(scene, this.camera);
    scene.remove(m.mesh);
    return true;
  }
}

function headOf(o: THREE.Object3D): number {
  let y = 0;
  const at = new THREE.Vector3();
  // 뽑힌 마디의 이름에는 번호가 붙는다
  o.traverse((q) => void (!y && /^head(_\d+)?$/.test(q.name) && (y = q.getWorldPosition(at).y)));
  return y || 0.7;
}

/** 머리와 거기 딸린 것들의 꼭대기. */
function crownOf(o: THREE.Object3D): number {
  const box = new THREE.Box3();
  o.traverse((q) => {
    if (!/^head(_\d+)?$/.test(q.name) || !box.isEmpty()) return;
    // 입지 않은 부품은 숨어 있을 뿐이라 빼고 잰다
    q.traverseVisible((m) => {
      const g = (m as THREE.Mesh).geometry;
      if (!(m as THREE.Mesh).isMesh || !g.attributes.position?.count) return;
      g.computeBoundingBox();
      box.union(g.boundingBox!.clone().applyMatrix4(m.matrixWorld));
    });
  });
  return box.isEmpty() ? 1.2 : box.max.y;
}

export class Busts {
  /** 세울 사람. null이면 비운다. */
  left: Bust | null = null;
  right: Bust | null = null;
  /** 뒤의 장면을 어둡게 하는 정도. */
  dim = 0;
  private slots = { left: new Slot("left"), right: new Slot("right") };
  private shade = 0;
  private scene = new THREE.Scene();
  private flat = new THREE.Scene();
  private eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private u = { tMap: { value: null as THREE.Texture | null }, uShow: { value: 1 }, uLight: { value: 1 }, uShade: { value: 0 }, uLine: { value: new THREE.Vector2() } };
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor() {
    const sun = new THREE.DirectionalLight("#ffd0a0", 2.6);
    sun.position.set(-2, 3, 4);
    this.scene.add(new THREE.HemisphereLight("#a8b0e8", "#4a3a48", 2.6), sun);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ ...QUAD, uniforms: this.u, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
    this.quad.frustumCulled = false;
    this.flat.add(this.quad);
  }

  update(dt: number): void {
    this.shade += (this.dim - this.shade) * (1 - Math.exp(-dt * 6));
    this.slots.left.update(dt, this.left);
    this.slots.right.update(dt, this.right);
  }

  /** 다 그린 화면(w×h) 위에 얹는다. k는 CSS 픽셀 하나가 화면의 몇 점인가. */
  draw(renderer: THREE.WebGLRenderer, w: number, h: number, k: number): void {
    if (this.shade < 0.01 && this.slots.left.show <= 0 && this.slots.right.show <= 0) return;
    const auto = renderer.autoClear, alpha = renderer.getClearAlpha();
    const put = (x0: number, y0: number, x1: number, y1: number) => {
      const p = this.quad.geometry.attributes.position as THREE.BufferAttribute;
      [[x0, y1], [x1, y1], [x0, y0], [x1, y0]].forEach(([x, y], i) => p.setXY(i, x * 2 - 1, y * 2 - 1));
      p.needsUpdate = true;
      renderer.autoClear = false;
      renderer.setRenderTarget(null);
      renderer.render(this.flat, this.eye);
      renderer.autoClear = auto;
    };
    if (this.shade >= 0.01) (this.u.uShade.value = this.shade), put(0, 0, 1, 1), (this.u.uShade.value = 0);
    for (const s of Object.values(this.slots)) {
      const at = standOf(s.side, w / k, h / k);
      if (!at || !s.render(renderer, this.scene, Math.round(at.w * k), Math.round(at.h * k))) continue;
      const ease = 1 - (1 - s.show) ** 2, slide = (1 - ease) * 36 * k * (s.side === "left" ? -1 : 1), x = Math.round(at.x * k + slide) / w;
      this.u.tMap.value = s.rt.texture;
      const line = Math.max(1.5, h / 270);
      this.u.uLine.value.set(line / s.rt.width, line / s.rt.height);
      this.u.uShow.value = ease;
      this.u.uLight.value = s.light;
      put(x, 0, x + Math.round(at.w * k) / w, Math.round(at.h * k) / h);
    }
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(alpha);
  }
}
