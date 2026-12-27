// 이펙트 레이어: pixelfx 이펙트를 세워진 판에 실시간으로 그린다.
// 이펙트마다 색 버퍼와 빛 버퍼를 텍스처로 올리고, 빛은 더해서 그린다. 빛의 밝기는 주변을 비추는 조명으로도 이어진다.

import * as THREE from "three";
import { clearFrame, createFrame, createFx, type Frame, type FxInstance, type FxModule } from "pixelfx";
import * as campfire from "pixelfx/fx/fire/campfire";
import * as flamePillar from "pixelfx/fx/fire/flame-pillar";
import * as smallExplosion from "pixelfx/fx/explosions/small-explosion";
import * as smite from "pixelfx/fx/holy/smite";
import * as frostNova from "pixelfx/fx/ice/frost-nova";
import * as lightningStrike from "pixelfx/fx/lightning/lightning-strike";
import * as healingBloom from "pixelfx/fx/nature/healing-bloom";
import * as dustPuff from "../art/fx/dust-puff";
import { ripple, splash } from "../art/fx/splash";
import * as wreckFire from "../art/fx/wreck-fire";
import { PITCH, PX, STAND } from "./view";

const REGISTRY: Record<string, FxModule> = {
  "fire/campfire": campfire,
  "alles/wreck-fire": wreckFire as unknown as FxModule,
  // 마차 짐칸에 나눠 놓는 불: 큰 불 하나와 그 앞뒤의 작은 불들
  "alles/wreck-fire-main": wreckFire.sized(17, 34) as unknown as FxModule,
  "alles/wreck-fire-mid": wreckFire.sized(12, 22, 0.5, 0.4) as unknown as FxModule,
  "alles/wreck-fire-small": wreckFire.sized(7, 14, 0.4, 0.3) as unknown as FxModule,
  "alles/dust": dustPuff as unknown as FxModule,
  "alles/dust-big": { ...dustPuff, meta: { ...dustPuff.meta, options: { seed: 1, power: 2 } } } as unknown as FxModule,
  "alles/splash": splash as unknown as FxModule,
  "alles/ripple": ripple as unknown as FxModule,
  "fire/flame-pillar": flamePillar,
  "explosions/small-explosion": smallExplosion,
  "holy/smite": smite,
  "ice/frost-nova": frostNova,
  "lightning/lightning-strike": lightningStrike,
  "nature/healing-bloom": healingBloom,
};
export const hasFx = (name: string) => name in REGISTRY;

/** 이펙트는 초당 30장으로 그려져 있다. 그보다 자주 다시 그릴 필요가 없다. */
const FRAME_TIME = 1 / 30;

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = vec2(uv.x, 1.0 - uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;
const FRAG = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tLight;
  uniform float uBoost;
  uniform float uLight;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(tColor, vUv);
    vec3 l = texture2D(tLight, vUv).rgb;
    if (c.a + l.r + l.g + l.b < 0.004) discard;
    // 색은 덮어 그리고 빛은 더한다 (미리 곱한 알파)
    gl_FragColor = vec4(c.rgb * c.a * uBoost + l * uLight, c.a);
    #include <colorspace_fragment>
  }`;

/**
 * 이펙트를 올리는 판. 기준점(발밑) 위쪽은 세워 두고, 아래쪽은 바닥에 눕혀 카메라 쪽으로 편다.
 * 이펙트는 바닥에 깔리는 고리나 연기를 발밑보다 아래에 그리는데, 세운 채로 두면 그 부분이 땅에 묻힌다.
 * 눕힌 길이는 화면에서 세로 픽셀 크기가 그대로 이어지도록 맞춘다.
 */
function foldedPlane(w: number, h: number, ox: number, oy: number, fold: boolean): THREE.BufferGeometry {
  const x0 = -ox * PX, x1 = (w - ox) * PX, top = oy * PX * STAND, below = h - oy;
  const lowY = fold ? 0.03 : -below * PX * STAND, lowZ = fold ? (below * PX) / Math.sin(PITCH) : 0;
  const vMid = 1 - oy / h;
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([x0, top, 0, x1, top, 0, x0, fold ? 0.03 : 0, 0, x1, fold ? 0.03 : 0, 0, x0, lowY, lowZ, x1, lowY, lowZ], 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute([0, 1, 1, 1, 0, vMid, 1, vMid, 0, 0, 1, 0], 2));
  g.setIndex([0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5]);
  return g;
}

const asTexture = (buf: Uint32Array, w: number, h: number) => {
  const t = new THREE.DataTexture(new Uint8Array(buf.buffer as ArrayBuffer), w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
};

interface Live {
  fx: FxInstance;
  frame: Frame;
  mesh: THREE.Mesh;
  texC: THREE.DataTexture;
  texL: THREE.DataTexture;
  acc: number;
  light: THREE.PointLight | null;
  glow: number;
  loop: boolean;
}

export interface SpawnOpts {
  /** 바닥에서 띄우는 높이(칸). */
  lift?: number;
  /** 주변을 비추는 세기. 0이면 조명을 쓰지 않는다. */
  glow?: number;
  /** 깊이 순서를 미세하게 조정한다. 음수면 같은 자리의 소품 뒤로 간다. */
  zBias?: number;
  seed?: number;
}

export class FxLayer {
  readonly group = new THREE.Group();
  private live: Live[] = [];
  private freeLights: THREE.PointLight[] = [];

  constructor(lightCount: number) {
    // 조명은 미리 만들어 둔다. 개수가 바뀌면 셰이더를 다시 짜야 해서 끊긴다.
    for (let i = 0; i < lightCount; i++) {
      const l = new THREE.PointLight(0xffffff, 0, 16, 1.6);
      this.group.add(l);
      this.freeLights.push(l);
    }
  }

  get count(): number {
    return this.live.length;
  }

  spawn(name: string, x: number, y: number, z: number, o: SpawnOpts = {}): void {
    const mod = REGISTRY[name];
    if (!mod) return;
    const [w, h] = mod.meta.size, [ox, oy] = mod.meta.origin;
    const fx = createFx(mod, o.seed === undefined ? {} : { seed: o.seed });
    // 이펙트는 자기 기준점(발밑)을 (0, 0)으로 두고 그린다. 프레임의 왼쪽 위를 그만큼 당겨 둔다.
    const frame = createFrame(w, h, -ox, -oy);
    const texC = asTexture(frame.color, w, h), texL = asTexture(frame.light, w, h);
    const mat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: texC }, tLight: { value: texL }, uBoost: { value: 1.1 }, uLight: { value: 1.25 } },
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      premultipliedAlpha: true,
      depthWrite: false,
    });
    const g = foldedPlane(w, h, ox, oy, !o.lift);
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(Math.round(x / PX) * PX, y + (o.lift ?? 0), z + (o.zBias ?? 0.02));
    mesh.renderOrder = 2;
    this.group.add(mesh);

    let light: THREE.PointLight | null = null;
    const glow = o.glow ?? 0;
    if (glow > 0 && this.freeLights.length) {
      light = this.freeLights.pop()!;
      // 불빛은 불보다 조금 앞, 조금 위에 둔다. 너무 가까우면 바로 옆의 그림이 하얗게 날아간다.
      light.position.set(x, y + (o.lift ?? 0) + 1.5, z + 1.4);
    }
    const it: Live = { fx, frame, mesh, texC, texL, acc: FRAME_TIME, light, glow, loop: mod.meta.loop };
    this.live.push(it);
    this.redraw(it);
  }

  private redraw(it: Live): void {
    clearFrame(it.frame);
    it.fx.draw(it.frame);
    it.texC.needsUpdate = true;
    it.texL.needsUpdate = true;
    if (!it.light) return;
    // 빛 버퍼의 평균 밝기와 색을 조명으로 옮긴다
    const L = it.frame.light, n = L.length;
    let r = 0, g = 0, b = 0, m = 0;
    for (let i = 0; i < n; i += 7) {
      const v = L[i];
      r += v & 255;
      g += (v >>> 8) & 255;
      b += (v >>> 16) & 255;
      m++;
    }
    const peak = Math.max(r, g, b, 1), level = Math.min(1.6, (peak / m / 255) * 14);
    it.light.color.setRGB(r / peak, g / peak, b / peak, THREE.SRGBColorSpace);
    // 급하게 튀지 않게 조금씩 따라간다
    it.light.intensity += (it.glow * 15 * level - it.light.intensity) * 0.5;
  }

  update(dt: number): void {
    for (let i = this.live.length - 1; i >= 0; i--) {
      const it = this.live[i];
      it.fx.update(dt);
      it.acc += dt;
      if (it.fx.done()) {
        this.group.remove(it.mesh);
        it.mesh.geometry.dispose();
        (it.mesh.material as THREE.Material).dispose();
        it.texC.dispose();
        it.texL.dispose();
        if (it.light) {
          it.light.intensity = 0;
          this.freeLights.push(it.light);
        }
        this.live.splice(i, 1);
        continue;
      }
      if (it.acc >= FRAME_TIME) {
        it.acc %= FRAME_TIME;
        this.redraw(it);
      }
    }
  }
}
