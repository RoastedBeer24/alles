// 지형 메시: 칸마다 윗면 하나, 높이가 다른 이웃과의 사이에는 벽을 세운다. 개울에는 물결치는 수면을 덮는다.

import * as THREE from "three";
import { paintBank, paintCliff, paintGround } from "../art/ground";
import { corners, type GameMap } from "../sim/map";
import { pixTexture } from "./view";

export interface Terrain {
  group: THREE.Group;
  /** 마우스로 바닥을 짚을 때 쓰는 윗면. */
  top: THREE.Mesh;
  /** 매 프레임 시간을 넣어 준다. */
  waterTime: { value: number };
}

class Quads {
  pos: number[] = [];
  uv: number[] = [];
  nor: number[] = [];
  tri(a: number[], b: number[], c: number[], n: number[]) {
    for (const v of [a, b, c]) {
      this.pos.push(v[0], v[1], v[2]);
      this.uv.push(v[3], v[4]);
      this.nor.push(n[0], n[1], n[2]);
    }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(this.uv, 2));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(this.nor, 3));
    return g;
  }
}

export function buildTerrain(map: GameMap, maxAniso: number): Terrain {
  const { w: W, h: H } = map;
  const top = new Quads(), cliff = new Quads(), bank = new Quads(), water = new Quads();
  const A = [0, 0, 0, 0], B = [0, 0, 0, 0];

  /** 높이가 다른 두 칸 사이의 벽. (x0,z0)-(x1,z1)은 모서리, a는 이쪽 칸의 높이 둘, b는 저쪽 칸의 높이 둘. */
  const wall = (x0: number, z0: number, x1: number, z1: number, a0: number, a1: number, b0: number, b1: number, nx: number, nz: number) => {
    if (a0 === b0 && a1 === b1) return;
    const t0 = Math.max(a0, b0), t1 = Math.max(a1, b1), l0 = Math.min(a0, b0), l1 = Math.min(a1, b1);
    // 이쪽이 낮으면 벽은 이쪽을 바라본다
    const flip = a0 + a1 < b0 + b1, n = flip ? [-nx, 0, -nz] : [nx, 0, nz];
    const low = Math.max(t0 - l0, t1 - l1) <= 0.3, q = low ? bank : cliff;
    const u0 = (nz !== 0 ? x0 : z0) / 4, u1 = (nz !== 0 ? x1 : z1) / 4, vk = low ? 4 : 0.5;
    const p0t = [x0, t0, z0, u0, 0], p1t = [x1, t1, z1, u1, 0], p0b = [x0, l0, z0, u0, (t0 - l0) * vk], p1b = [x1, l1, z1, u1, (t1 - l1) * vk];
    if (flip) {
      q.tri(p1b, p0b, p0t, n);
      q.tri(p1b, p0t, p1t, n);
    } else {
      q.tri(p0b, p1b, p1t, n);
      q.tri(p0b, p1t, p0t, n);
    }
  };

  for (let tz = 0; tz < H; tz++)
    for (let tx = 0; tx < W; tx++) {
      corners(map, tx, tz, A);
      const [nw, ne, sw, se] = A;
      const u0 = tx / W, u1 = (tx + 1) / W, v0 = tz / H, v1 = (tz + 1) / H;
      const slope = nw - sw, len = Math.hypot(slope, 1), n = [0, 1 / len, slope / len];
      const pnw = [tx, nw, tz, u0, v0], pne = [tx + 1, ne, tz, u1, v0], psw = [tx, sw, tz + 1, u0, v1], pse = [tx + 1, se, tz + 1, u1, v1];
      top.tri(pnw, psw, pse, n);
      top.tri(pnw, pse, pne, n);
      if (map.level[tz * W + tx] < 0) {
        const y = -0.07, k = 1;
        water.tri([tx, y, tz, 0, 0], [tx, y, tz + k, 0, 0], [tx + k, y, tz + k, 0, 0], [0, 1, 0]);
        water.tri([tx, y, tz, 0, 0], [tx + k, y, tz + k, 0, 0], [tx + k, y, tz, 0, 0], [0, 1, 0]);
      }
      // 남쪽 이웃과의 벽 (남쪽을 보는 면이 기본)
      if (tz + 1 < H) {
        corners(map, tx, tz + 1, B);
        wall(tx, tz + 1, tx + 1, tz + 1, sw, se, B[0], B[1], 0, 1);
      }
      // 동쪽 이웃과의 벽 (동쪽을 보는 면이 기본). 보는 쪽에서 반시계가 되도록 남쪽 끝에서 시작한다.
      if (tx + 1 < W) {
        corners(map, tx + 1, tz, B);
        wall(tx + 1, tz + 1, tx + 1, tz, se, ne, B[2], B[0], 1, 0);
      }
    }

  const texGround = pixTexture(paintGround(map), { mip: true });
  texGround.anisotropy = Math.min(8, maxAniso);
  const texCliff = pixTexture(paintCliff(), { repeat: true });
  const texBank = pixTexture(paintBank(), { repeat: true });

  const group = new THREE.Group();
  const mk = (q: Quads, map: THREE.Texture) => {
    const m = new THREE.Mesh(q.geometry(), new THREE.MeshLambertMaterial({ map, shadowSide: THREE.DoubleSide }));
    m.receiveShadow = true;
    m.castShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
    return m;
  };
  const topMesh = mk(top, texGround);
  mk(cliff, texCliff);
  mk(bank, texBank);

  const waterTime = { value: 0 };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: waterTime,
      tGround: { value: texGround },
      uMap: { value: new THREE.Vector2(W, H) },
      uDeep: { value: new THREE.Color("#143a58") },
      uMid: { value: new THREE.Color("#2a7090") },
      uFoam: { value: new THREE.Color("#bfe6e2") },
      uGlint: { value: new THREE.Color("#ffb060") },
    },
    vertexShader: /* glsl */ `
      varying vec2 vW;
      void main() {
        vW = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D tGround;
      uniform vec2 uMap;
      uniform vec3 uDeep, uMid, uFoam, uGlint;
      varying vec2 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        // 게임 픽셀 격자에 맞춰 계단지게 한다. 시간도 뚝뚝 끊어 프레임 애니메이션처럼 보이게 한다.
        vec2 p = floor(vW * 32.0) / 32.0;
        // 바닥 그림에 물로 표시된 픽셀만 덮는다 (알파 255가 물, 254가 땅)
        if (texture2D(tGround, (p + 0.5 / 32.0) / uMap).a < 0.9985) discard;
        float t = floor(uTime * 8.0) / 8.0;
        vec2 flow = vec2(-0.55, 0.3) * t;
        float n = noise((p + flow) * vec2(2.2, 5.0)) * 0.6 + noise((p + flow * 1.7) * vec2(5.0, 11.0)) * 0.4;
        float band = floor(n * 5.0) / 5.0;
        vec3 col = mix(uDeep, uMid, band);
        float a = 0.62;
        float spark = noise((p + flow * 2.3) * vec2(7.0, 19.0));
        if (spark > 0.84) { col = mix(uMid, uFoam, 0.6); a = 0.85; }
        if (spark > 0.93) { col = uGlint * 1.25; a = 1.0; }
        gl_FragColor = vec4(col, a);
        #include <colorspace_fragment>
      }`,
  });
  const waterMesh = new THREE.Mesh(water.geometry(), waterMat);
  waterMesh.matrixAutoUpdate = false;
  waterMesh.renderOrder = 1;
  group.add(waterMesh);

  return { group, top: topMesh, waterTime };
}
