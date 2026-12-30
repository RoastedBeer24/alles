// 후처리: 원근 흐림(초점은 캐릭터), 빛 번짐, 가장자리 어둡게.
// 장면을 깊이와 함께 한 번 그린 뒤, 그 결과에 차례로 입힌다.

import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { still, waterLight } from "./water";

const QUAD_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`;

const DofShader = {
  uniforms: {
    tColor: { value: null as THREE.Texture | null },
    tDepth: { value: null as THREE.Texture | null },
    uNear: { value: 1 },
    uFar: { value: 100 },
    uFocus: { value: 20 },
    /** 초점에서 이만큼까지는 또렷하다. */
    uRange: { value: 3 },
    /** 이 거리에 걸쳐 흐려진다. */
    uFalloff: { value: 9 },
    /** 가장 흐릴 때의 반지름(픽셀). */
    uMaxBlur: { value: 6 },
    uTexel: { value: new THREE.Vector2() },
  },
  vertexShader: QUAD_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tColor;
    uniform sampler2D tDepth;
    uniform float uNear, uFar, uFocus, uRange, uFalloff, uMaxBlur;
    uniform vec2 uTexel;
    varying vec2 vUv;
    float coc(vec2 uv) {
      float d = texture2D(tDepth, uv).x * 2.0 - 1.0;
      float z = 2.0 * uNear * uFar / (uFar + uNear - d * (uFar - uNear));
      return clamp((abs(z - uFocus) - uRange) / uFalloff, 0.0, 1.0);
    }
    void main() {
      float c0 = coc(vUv);
      vec4 base = texture2D(tColor, vUv);
      if (c0 < 0.02) { gl_FragColor = base; return; }
      // 황금각 나선으로 둘레를 훑는다
      vec3 sum = base.rgb;
      float wsum = 1.0;
      float r = c0 * uMaxBlur;
      for (int i = 1; i <= 14; i++) {
        float fi = float(i);
        float a = fi * 2.39996;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * sqrt(fi / 14.0) * r * uTexel;
        // 또렷한 것이 흐린 배경으로 번지지 않게, 표본 자신의 흐림 정도로 무게를 준다
        float w = max(coc(uv), 0.12);
        sum += texture2D(tColor, uv).rgb * w;
        wsum += w;
      }
      gl_FragColor = vec4(sum / wsum, 1.0);
    }`,
};

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uVignette: { value: 0.42 },
  },
  vertexShader: QUAD_VERT,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      vec2 q = vUv - 0.5;
      c *= 1.0 - uVignette * smoothstep(0.25, 0.95, dot(q, q) * 2.2);
      // 아주 밝은 곳만 부드럽게 눌러 색이 뭉개지지 않게 한다
      c = mix(c, 1.0 - exp(-c), smoothstep(0.75, 1.6, max(c.r, max(c.g, c.b))));
      c = clamp(c, 0.0, 1.0);
      // 선형 → sRGB
      c = mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export class Post {
  private rt: THREE.WebGLRenderTarget;
  /** 물을 그리기 직전의 화면. 물이 여기서 바닥과 비치는 것을 읽는다. */
  private back: THREE.WebGLRenderTarget;
  private composer: EffectComposer;
  private dof: ShaderPass;
  private bloom: UnrealBloomPass;

  constructor(private renderer: THREE.WebGLRenderer, w: number, h: number) {
    // 깊이와 함께 스텐실도 둔다 (외곽선이 쓴다)
    const target = () => {
      const depth = new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type);
      depth.format = THREE.DepthStencilFormat;
      return new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthTexture: depth, stencilBuffer: true });
    };
    this.rt = target();
    this.back = target();
    this.composer = new EffectComposer(renderer);
    // 첫 패스는 앞 패스의 결과 대신 우리가 그린 장면을 읽는다
    this.dof = new ShaderPass(DofShader, "none");
    this.dof.uniforms.tColor.value = this.rt.texture;
    this.dof.uniforms.tDepth.value = this.rt.depthTexture;
    this.bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.4, 0.5, 0.85);
    this.composer.addPass(this.dof);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new ShaderPass(GradeShader));
    this.resize(w, h);
  }

  resize(w: number, h: number): void {
    this.rt.setSize(w, h);
    this.back.setSize(w, h);
    this.composer.setPixelRatio(1);
    this.composer.setSize(w, h);
    this.dof.uniforms.uTexel.value.set(1 / w, 1 / h);
    // 흐림의 크기는 화면 높이에 비례한다
    this.dof.uniforms.uMaxBlur.value = (h / 1080) * 7;
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, focus: number): void {
    const u = this.dof.uniforms;
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uFocus.value = focus;
    let taken = false;
    this.renderer.initRenderTarget(this.back);
    still.take = () => {
      if (taken) return;
      taken = true;
      this.copy();
    };
    waterLight.uMirror.value = 1;
    waterLight.tStill.value = this.back.texture;
    waterLight.tDeep.value = this.back.depthTexture;
    this.renderer.setRenderTarget(this.rt);
    this.renderer.render(scene, camera);
    this.renderer.setRenderTarget(null);
    still.take = null;
    waterLight.uMirror.value = 0;
    this.composer.render();
  }
  /** 그리던 화면을 색과 깊이째 옮겨 담는다. 그리던 곳은 그대로 이어서 그린다. */
  private copy(): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext, of = (t: THREE.WebGLRenderTarget) => (this.renderer.properties.get(t) as { __webglFramebuffer: WebGLFramebuffer }).__webglFramebuffer, w = this.rt.width, h = this.rt.height;
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, of(this.rt));
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, of(this.back));
    gl.blitFramebuffer(0, 0, w, h, 0, 0, w, h, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, of(this.rt));
  }
}
