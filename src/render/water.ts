// 물. 바닥이 비치고, 깊을수록 빛을 삼켜 가라앉고, 하늘과 물가의 나무와 사람이 비친다.
// 흐르는 물은 물살(sim/flow.ts)을 따라 결이 늘어지며 떠내려가고, 고인 물은 바람에 잔물결만 인다.
// 비치는 것은 물을 그리기 직전의 화면(still)에서 찾는다. 후처리를 끄면 그 화면이 없으므로 하늘빛만 비친다.

import { rand } from "pixelfx";
import * as THREE from "three";
import { STEP } from "../sim/field";
import { streamOf } from "../sim/flow";
import type { GameMap } from "../sim/map";

/** 물의 색. 캐릭터의 물에 잠긴 부분도 같은 색으로 물든다. */
export const WATER = { deep: "#0c3a48", shallow: "#2c7a74", light: "#8ecbbb", foam: "#e2f1e8" };

/** 물을 그리기 직전에 부른다. 후처리가 그때까지 그린 화면을 옮겨 담는다 (post.ts). */
export const still = { take: null as (() => void) | null };

/** 모든 물이 함께 읽는 값. 매 프레임 game-view가 넣는다. */
export const waterLight = {
  uTime: { value: 0 },
  /** 물에 드는 빛 (하늘과 해를 합친 것), 하늘빛, 해의 빛. */
  uLight: { value: new THREE.Color(1, 1, 1) },
  uSky: { value: new THREE.Color(0.2, 0.25, 0.4) },
  uSun: { value: new THREE.Color(1, 0.7, 0.5) },
  uFog: { value: new THREE.Vector2(30, 66) },
  uFar: { value: new THREE.Color(0, 0, 0) },
  tStill: { value: null as THREE.Texture | null },
  tDeep: { value: null as THREE.Texture | null },
  /** 화면의 크기와 카메라의 가까운 끝, 먼 끝. */
  uView: { value: new THREE.Vector4(1, 1, 1, 100) },
  uProj: { value: new THREE.Matrix4() },
  /** 비치는 것을 찾을 수 있는가. */
  uMirror: { value: 0 },
};

/** 이어 붙는 잔물결 그림: r은 굵은 결, g는 잔 결, b와 a는 굵은 결의 기울기. */
let ripples: THREE.DataTexture | null = null;
function ripple(): THREE.DataTexture {
  if (ripples) return ripples;
  const N = 128, h = new Float32Array(N * N), fine = new Float32Array(N * N);
  const octave = (out: Float32Array, cells: number, amp: number, seed: number) => {
    const s = cells / N;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const gx = x * s, gy = y * s, i = Math.floor(gx), j = Math.floor(gy), fx = gx - i, fy = gy - j, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
        const r = (a: number, b: number) => rand(a % cells, b % cells, seed);
        out[y * N + x] += amp * ((r(i, j) * (1 - u) + r(i + 1, j) * u) * (1 - v) + (r(i, j + 1) * (1 - u) + r(i + 1, j + 1) * u) * v);
      }
  };
  octave(h, 16, 0.62, 301), octave(h, 32, 0.38, 302);
  octave(fine, 32, 0.45, 303), octave(fine, 64, 0.55, 304);
  const data = new Uint8Array(N * N * 4), at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const k = (y * N + x) * 4, b = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
      data[k] = b(h[y * N + x]);
      data[k + 1] = b(fine[y * N + x]);
      data[k + 2] = b(0.5 + (at(x + 1, y) - at(x - 1, y)) * 2.2);
      data[k + 3] = b(0.5 + (at(x, y + 1) - at(x, y - 1)) * 2.2);
    }
  ripples = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  ripples.wrapS = ripples.wrapT = THREE.RepeatWrapping;
  ripples.magFilter = ripples.minFilter = THREE.LinearFilter;
  ripples.needsUpdate = true;
  return ripples;
}

/** 물살을 텍스처로 올린다. */
export function streamTexture(map: GameMap): THREE.DataTexture {
  const s = streamOf(map), c = s?.cols ?? 1, r = s?.rows ?? 1, data = new Float32Array(c * r * 2);
  if (s) for (let i = 0; i < c * r; i++) (data[i * 2] = s.u[i]), (data[i * 2 + 1] = s.v[i]);
  const t = new THREE.DataTexture(data, c, r, THREE.RGFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}

/** 물의 셰이더들이 함께 쓰는 것: 비치는 것 찾기, 안개, 빛. */
export const WATER_LIB = /* glsl */ `
  uniform float uTime, uMirror;
  uniform mat4 uProj;
  uniform vec3 uLight, uSky, uSun, uFar;
  uniform vec2 uFog;
  uniform vec4 uView;
  uniform sampler2D tStill, tDeep;
  float span(vec2 uv) {
    float d = textureLod(tDeep, uv, 0.0).x * 2.0 - 1.0;
    return 2.0 * uView.z * uView.w / (uView.w + uView.z - d * (uView.w - uView.z));
  }
  // 수면에서 비껴 오른 눈길이 처음 닿는 것. 화면에 없으면 하늘이다.
  vec4 mirror(vec3 from, vec3 dir) {
    float step = 0.12, far = 0.0, before = 0.0;
    for (int i = 0; i < 18; i++) {
      before = far;
      far += step;
      step *= 1.24;
      vec4 q = uProj * viewMatrix * vec4(from + dir * far, 1.0);
      vec2 uv = q.xy / q.w * 0.5 + 0.5;
      if (uv.x < 0.0 || uv.x > 1.0 || uv.y > 1.0 || uv.y < 0.0) return vec4(0.0);
      float gap = q.w - span(uv);
      if (gap > 0.02) {
        if (gap > step * 1.3 + 0.7) continue;
        // 넘어선 자리와 못 미친 자리 사이를 좁힌다
        for (int k = 0; k < 4; k++) {
          float mid = (before + far) * 0.5;
          vec4 m = uProj * viewMatrix * vec4(from + dir * mid, 1.0);
          vec2 mu = m.xy / m.w * 0.5 + 0.5;
          if (m.w - span(mu) > 0.02) far = mid, uv = mu; else before = mid;
        }
        vec2 rim = smoothstep(vec2(0.0), vec2(0.06), uv) * smoothstep(vec2(0.0), vec2(0.06), 1.0 - uv);
        return vec4(min(textureLod(tStill, uv, 0.0).rgb, vec3(4.0)), rim.x * rim.y);
      }
    }
    return vec4(0.0);
  }
`;

/**
 * 못과 강의 수면. ground는 바닥 그림(알파에 깊이가 적혀 있다)이고 area는 그 그림의 왼쪽 위 모서리와 크기(칸)다.
 * ebb는 파도: 가장 높이 찼을 때에 견주어 지금 낮은 만큼(칸). span은 알파에 적힌 깊이의 폭(칸).
 */
export function waterMaterial(o: { ground: THREE.Texture; area: THREE.Vector4; stream: THREE.DataTexture; level: number; ebb: { value: number }; rise: { value: number }; span: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      ...waterLight,
      uEbb: o.ebb,
      uSpan: { value: o.span },
      tGround: { value: o.ground },
      tStream: { value: o.stream },
      tRipple: { value: ripple() },
      uArea: { value: o.area },
      uGrid: { value: new THREE.Vector3(STEP, o.stream.image.width, o.stream.image.height) },
      uDeepCol: { value: new THREE.Color(WATER.deep) },
      uShallow: { value: new THREE.Color(WATER.shallow) },
      uFoam: { value: new THREE.Color(WATER.foam) },
      uLevel: { value: o.level },
      uRise: o.rise,
    },
    vertexShader: /* glsl */ `
      varying vec2 vW;
      void main() {
        vW = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${WATER_LIB}
      uniform float uEbb, uSpan, uLevel, uRise;
      uniform sampler2D tGround, tStream, tRipple;
      uniform vec4 uArea;
      uniform vec3 uGrid, uDeepCol, uShallow, uFoam;
      varying vec2 vW;
      vec2 streamAt(vec2 g) {
        ivec2 top = ivec2(uGrid.yz) - 1, a = clamp(ivec2(floor(g)), ivec2(0), top), b = min(a + 1, top);
        vec2 f = clamp(g - vec2(a), 0.0, 1.0);
        return mix(mix(texelFetch(tStream, a, 0).rg, texelFetch(tStream, ivec2(b.x, a.y), 0).rg, f.x), mix(texelFetch(tStream, ivec2(a.x, b.y), 0).rg, texelFetch(tStream, b, 0).rg, f.x), f.y);
      }
      float depthAt(vec2 p) {
        float mark = textureLod(tGround, (p - uArea.xy) / uArea.zw, 0.0).a * 255.0;
        return mark > 252.0 ? -1.0 : (250.0 - mark) / 200.0 * uSpan - uEbb;
      }
      // 결을 흐르는 쪽으로 길게 눕힌다: 물살을 따라 몇 자리를 읽어 고르게 섞는다
      vec4 grain(vec2 p, vec2 along, float scale) {
        vec4 s = vec4(0.0);
        for (int i = -2; i <= 2; i++) s += texture(tRipple, (p + along * float(i)) * scale);
        return s * 0.2;
      }
      void main() {
        // 게임 픽셀에 맞춰 끊는다. 시간도 뚝뚝 끊어 프레임 애니메이션처럼 보이게 한다
        vec2 p = (floor(vW * 32.0) + 0.5) / 32.0;
        float depth = depthAt(p);
        if (depth <= 0.0) discard;
        float t = floor(uTime * 12.0) / 12.0;
        vec2 run = streamAt(p / uGrid.x);
        float speed = length(run), still = 1.0 - smoothstep(0.08, 0.45, speed);
        vec2 dir = speed > 0.02 ? run / speed : vec2(1.0, 0.0);
        // 고인 물의 결은 바람에 가로로 눕는다
        dir = normalize(mix(dir, vec2(1.0, 0.12), still));

        // 물살에 실려 떠내려가는 결. 두 벌을 번갈아 흘려 끊김 없이 이어진다
        float beat = 2.4, a = fract(t / beat), b = fract(t / beat + 0.5), k = abs(1.0 - 2.0 * a);
        vec2 carry = run * beat + vec2(0.10, 0.03) * still * beat, along = dir * mix(0.07, 0.13, smoothstep(0.1, 1.4, speed));
        vec4 w0 = grain(p - carry * (a - 0.5), along, 0.22), w1 = grain(p - carry * (b - 0.5) + 3.7, along, 0.22), w = mix(w0, w1, k);
        // 결은 섞일수록 흐려지므로 다시 또렷하게 한다
        float wave = clamp((w.r - 0.5) * 3.0 + 0.5, 0.0, 1.0), fine = clamp((w.g - 0.5) * 3.4 + 0.5, 0.0, 1.0);
        vec2 slope = (w.ba - 0.5) * mix(0.55, 1.15, smoothstep(0.2, 1.6, speed));
        // 바람: 호수에는 잔잔한 데와 쓸린 데가 얼룩진다
        float gust = texture(tRipple, p * 0.018 + vec2(t * 0.006, 0.0)).r;
        slope *= mix(1.0, smoothstep(0.35, 0.62, gust) * 0.85 + 0.25, still);

        vec3 at = vec3(p.x, uLevel + uRise, p.y), eye = normalize(at - cameraPosition);
        vec3 up = normalize(vec3(-slope.x * 0.22, 1.0, -slope.y * 0.34));

        // 바닥: 물결에 일렁이고, 깊을수록 붉은 빛부터 사라진다
        vec2 here = gl_FragCoord.xy / uView.xy;
        vec3 bed = vec3(0.0);
        // touch: 물에 선 것(돌, 다리, 사람)의 둘레
        float thick = depth, touch = 0.0;
        if (uMirror > 0.5) {
          float mine = 1.0 / gl_FragCoord.w;
          vec2 bent = here + slope * vec2(0.010, 0.014) * smoothstep(0.02, 0.4, depth);
          if (span(bent) < mine) bent = here;
          bed = min(textureLod(tStill, bent, 0.0).rgb, vec3(4.0));
          // 물에 선 다리처럼 바닥보다 가까운 것은 그만큼 덜 가라앉는다
          thick = min(depth, max(0.0, span(bent) - mine) * -eye.y);
          touch = depth > 0.09 ? 1.0 - smoothstep(0.0, 0.045, max(0.0, span(here) - mine) * -eye.y) : 0.0;
        }
        vec3 clear = exp(-thick * vec3(6.4, 3.0, 2.7));
        // 볕의 그물: 얕은 바닥에 어른거리는 밝은 줄
        float net = 1.0 - abs(texture(tRipple, p * 0.31 + vec2(t * 0.022, -t * 0.013)).r - texture(tRipple, p * 0.27 - vec2(t * 0.017, t * 0.02) + 0.4).r) * 9.0;
        bed *= 1.0 + smoothstep(0.45, 1.0, net) * 0.5 * smoothstep(0.04, 0.16, depth) * (1.0 - smoothstep(0.25, 0.5, depth));
        vec3 murk = mix(uShallow * 0.62, uDeepCol * 0.72, smoothstep(0.1, 0.55, depth)) * uLight;
        murk *= 0.86 + wave * 0.28;

        // 비치는 것
        float graze = pow(1.0 - max(0.0, dot(-eye, up)), 3.0), gloss = clamp(0.06 + graze * 1.15, 0.0, 0.6) * smoothstep(0.0, 0.10, depth);
        vec3 bounce = reflect(eye, up);
        vec3 sky = mix(uSky, uFar, 0.4) * vec3(0.62, 0.95, 0.86) * (0.7 + 0.6 * wave);
        if (uMirror > 0.5) {
          vec4 seen = mirror(at + vec3(0.0, 0.02, 0.0), bounce);
          sky = mix(sky, seen.rgb * 0.9, seen.a);
          gloss = mix(gloss, min(0.8, gloss * 2.0 + 0.10), seen.a);
        }

        // 거품: 물살이 빠르고 얕은 여울과, 물가에 닿는 데
        float rough = smoothstep(0.75, 1.9, speed) * (1.0 - smoothstep(0.16, 0.5, depth)) + smoothstep(1.7, 2.6, speed) * 0.5;
        // 잔 결로 잘게 찢어, 흰 덩어리가 아니라 부서지는 물살로 보이게 한다
        vec4 f0 = grain(p - carry * 1.12 * (a - 0.5), along * 0.55, 0.47), f1 = grain(p - carry * 1.12 * (b - 0.5) + 1.9, along * 0.55, 0.47), f = mix(f0, f1, k);
        float lace = clamp((f.g - 0.5) * 3.6 + 0.5, 0.0, 1.0) * 0.55 + clamp((f.r - 0.5) * 3.0 + 0.5, 0.0, 1.0) * 0.25 + wave * 0.2, need = 1.06 - rough * 0.5;
        float froth = step(need, lace) * 0.42 + step(need + 0.09, lace) * 0.4;
        // 물가의 잔물결은 들고 난다
        float lap = sin(t * 1.3 + p.x * 0.7 + p.y * 0.5) * 0.5 + 0.5, line = 0.008 + lap * 0.018 + (lace - 0.5) * 0.05;
        float shore = step(depth, line) * step(0.46, lace);
        // 볕을 받는 물결의 등
        vec3 half3 = normalize(normalize(vec3(-0.62, 0.62, 0.48)) - eye);
        float spark = pow(max(0.0, dot(normalize(vec3(-slope.x * 0.9, 1.0, -slope.y * 0.9)), half3)), 90.0) * smoothstep(0.08, 0.2, depth);

        vec3 col;
        float alpha;
        if (uMirror > 0.5) col = mix(bed * clear + murk * (1.0 - clear), sky, gloss), alpha = 1.0;
        else {
          float veil = 1.0 - clear.g;
          col = mix(murk, sky, gloss), alpha = clamp(veil + gloss * 0.8, 0.0, 0.94);
        }
        // 결의 앞면은 하늘을, 뒷면은 물속을 비춘다
        col *= 1.0 + (wave - 0.5) * mix(0.22, 0.5, smoothstep(0.2, 1.4, speed)) * smoothstep(0.03, 0.2, depth);
        float glint = step(0.3, spark) * 0.6 + step(1.0, fine * 0.62 + wave * 0.5) * smoothstep(0.42, 0.6, gust) * still * 0.5;
        col += uSun * min(glint, 0.8) * smoothstep(0.08, 0.2, depth);
        vec3 white = uFoam * (uLight * 0.75 + 0.1);
        float over = max(max(froth, shore * 0.42), touch * step(0.52, lace) * 0.32);
        col = mix(col, white, over);
        alpha = max(alpha, over);
        // 물가에서는 스며들듯 사라진다
        alpha *= smoothstep(0.0, 0.012, depth);
        float far = smoothstep(uFog.x, uFog.y, 1.0 / gl_FragCoord.w);
        gl_FragColor = vec4(mix(col, uFar, far), alpha);
        #include <colorspace_fragment>
      }`,
  });
}
