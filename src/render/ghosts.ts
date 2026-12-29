// 무언가의 뒤에 가려진 캐릭터를 반투명하게 비춘다.
// 비치는 몸들만 따로 한 장에 먼저 그린다. 깊이까지 제대로 재므로 머리카락 속의 맨머리처럼 제 몸에 가린 것은 나오지 않는다.
// 그 그림을 땅과 키 큰 소품 다음, 진짜 캐릭터보다 먼저 겹친다. 이미 그려진 것보다 뒤에 있는 픽셀만 남는다.

import * as THREE from "three";
import { OUTLINE_COLOR } from "./models";
import { ORDER } from "./sprites";

/** 비치는 몸이 놓이는 층. 본래의 카메라는 이 층을 보지 않는다. */
export const GHOST_LAYER = 1;
/** 우거진 나무 뒤에서 싸워도 누가 어디 있는지 보여야 한다. */
const OPACITY = 0.74;

export class Ghosts {
  private rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
  private eye = new THREE.PerspectiveCamera();
  private mat = new THREE.ShaderMaterial({
    blending: THREE.CustomBlending,
    blendSrc: THREE.SrcAlphaFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    depthFunc: THREE.GreaterDepth,
    depthWrite: false,
    uniforms: { tBody: { value: this.rt.texture }, tDepth: { value: this.rt.depthTexture }, uLine: { value: new THREE.Color(OUTLINE_COLOR) }, uWide: { value: 3 }, uOpacity: { value: OPACITY } },
    vertexShader: /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tBody, tDepth;
      uniform vec3 uLine;
      uniform int uWide;
      uniform float uOpacity;
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy), top = textureSize(tDepth, 0) - 1;
        float d = texelFetch(tDepth, p, 0).r;
        vec3 col = texelFetch(tBody, p, 0).rgb;
        if (d >= 1.0) {
          // 몸의 바로 바깥이면 윤곽이다. 깊이는 맞닿은 몸의 것을 쓴다
          for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) d = min(d, texelFetch(tDepth, clamp(p + ivec2(i, j) * uWide, ivec2(0), top), 0).r);
          if (d >= 1.0) discard;
          col = uLine;
        }
        gl_FragDepth = d;
        gl_FragColor = vec4(col, uOpacity);
        #include <colorspace_fragment>
      }`,
  });
  private quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat);

  constructor(private scene: THREE.Scene) {
    this.quad.frustumCulled = false;
    this.quad.renderOrder = ORDER.ghost;
    scene.add(this.quad);
  }

  resize(w: number, h: number): void {
    this.rt.setSize(w, h);
  }

  /** 장면을 그리기 바로 전에 부른다. on이면 비칠 몸이 있다. pixel은 게임 픽셀 하나의 크기. */
  draw(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, on: boolean, pixel: number): void {
    if (!(this.quad.visible = on)) return;
    this.mat.uniforms.uWide.value = Math.max(1, Math.round(pixel));
    this.eye.copy(camera, false);
    this.eye.layers.set(GHOST_LAYER);
    // 그림자는 뒤이어 본래의 장면을 그릴 때 만든다
    const shadows = renderer.shadowMap.autoUpdate;
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(this.rt);
    renderer.render(this.scene, this.eye);
    renderer.setRenderTarget(null);
    renderer.shadowMap.autoUpdate = shadows;
  }
}
