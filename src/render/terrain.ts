// 지형 메시. 반 칸 간격의 격자로 땅을 덮되, 절벽선이 지나는 칸은 그 선을 따라 잘라 윗단과 아랫단으로 나누고
// 잘린 자리에 벽을 세운다. 그래서 절벽이 격자가 아니라 곡선을 따라 선다. 개울에는 물결치는 수면을 덮는다.

import * as THREE from "three";
import { paintCliff, paintGround } from "../art/ground";
import { STEP } from "../sim/field";
import { heightAt, wallHeight, type GameMap } from "../sim/map";
import { PITCH, pixTexture } from "./view";

export interface Terrain {
  group: THREE.Group;
  /** 마우스로 바닥을 짚을 때 쓰는 윗면. */
  top: THREE.Mesh;
  /** 매 프레임 시간을 넣어 준다. */
  waterTime: { value: number };
}

class Tris {
  pos: number[] = [];
  uv: number[] = [];
  nor: number[] = [];
  /** 꼭짓점 하나: [x, y, z, u, v, nx, ny, nz]. */
  tri(a: number[], b: number[], c: number[]) {
    for (const v of [a, b, c]) {
      this.pos.push(v[0], v[1], v[2]);
      this.uv.push(v[3], v[4]);
      this.nor.push(v[5], v[6], v[7]);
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

interface P2 {
  x: number;
  z: number;
}
interface Poly {
  pts: P2[];
  /** 절벽마다 이 조각이 어느 쪽 땅인가 (1: 윗단, -1: 아랫단, 0: 벽이 없는 자리). */
  side: Int8Array;
}
/** 벽을 세울 선분. 절벽선을 칸마다 자른 토막이다. */
interface Seg {
  a: P2;
  b: P2;
}

/** 절벽 벽이 아래로 갈수록 바깥으로 벌어지는 정도. 깎아지른 벽보다 자연스럽고, 위에서도 벽면이 보인다. */
const BATTER = 0.16;

export function buildTerrain(map: GameMap, maxAniso: number): Terrain {
  const { w: W, h: H } = map, K = map.cliffs.length;
  const cols = Math.round(W / STEP), rows = Math.round(H / STEP);
  const top = new Tris(), cliff = new Tris(), water = new Tris();
  const segs: Seg[][] = map.cliffs.map(() => []);

  /** 윗면의 꼭짓점: 높이와, 주변 기울기에서 구한 면의 방향. */
  const E = 0.3;
  const vert = (p: P2, side: ArrayLike<number>): number[] => {
    const y = heightAt(map, p.x, p.z, side);
    const gx = (heightAt(map, p.x + E, p.z, side) - heightAt(map, p.x - E, p.z, side)) / (2 * E);
    const gz = (heightAt(map, p.x, p.z + E, side) - heightAt(map, p.x, p.z - E, side)) / (2 * E);
    const l = Math.hypot(gx, 1, gz);
    return [p.x, y, p.z, p.x / W, p.z / H, -gx / l, 1 / l, -gz / l];
  };

  const WL = map.waterLevel;
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const x0 = i * STEP, z0 = j * STEP, x1 = x0 + STEP, z1 = z0 + STEP;
      // 위에서 볼 때 반시계: 북서, 남서, 남동, 북동
      let polys: Poly[] = [{ pts: [{ x: x0, z: z0 }, { x: x0, z: z1 }, { x: x1, z: z1 }, { x: x1, z: z0 }], side: new Int8Array(K) }];
      for (let k = 0; k < K; k++) {
        const c = map.cliffs[k];
        if (Math.max(wallHeight(c, x0, z0), wallHeight(c, x1, z0), wallHeight(c, x0, z1), wallHeight(c, x1, z1)) < 0.02) continue;
        const next: Poly[] = [];
        for (const poly of polys) {
          const hi: P2[] = [], lo: P2[] = [], cut: P2[] = [], n = poly.pts.length;
          for (let e = 0; e < n; e++) {
            const a = poly.pts[e], b = poly.pts[(e + 1) % n], fa = c.f.at(a.x, a.z), fb = c.f.at(b.x, b.z);
            (fa > 0 ? hi : lo).push(a);
            if (fa > 0 !== fb > 0) {
              const t = fa / (fa - fb), q = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
              hi.push(q);
              lo.push(q);
              cut.push(q);
            }
          }
          const mk = (pts: P2[], s: number) => {
            const side = poly.side.slice();
            side[k] = s;
            next.push({ pts, side });
          };
          if (hi.length >= 3) mk(hi, 1);
          if (lo.length >= 3) mk(lo, -1);
          if (cut.length === 2 && hi.length >= 3 && lo.length >= 3) segs[k].push({ a: cut[0], b: cut[1] });
        }
        polys = next;
      }
      for (const poly of polys) {
        const v = poly.pts.map((p) => vert(p, poly.side));
        for (let e = 1; e + 1 < v.length; e++) top.tri(v[0], v[e], v[e + 1]);
      }
      if (WL !== null && Math.min(map.base.at(x0, z0), map.base.at(x1, z0), map.base.at(x0, z1), map.base.at(x1, z1)) < WL + 0.03) {
        const n = [0, 1, 0], q = (x: number, z: number) => [x, WL, z, 0, 0, ...n];
        water.tri(q(x0, z0), q(x0, z1), q(x1, z1));
        water.tri(q(x0, z0), q(x1, z1), q(x1, z0));
      }
    }

  // ---- 벽: 토막들을 이어 긴 선으로 만들고, 선을 따라 무늬가 끊기지 않게 세운다
  const side = new Int8Array(K);
  for (let k = 0; k < K; k++) {
    const c = map.cliffs[k];
    for (const line of chain(segs[k])) {
      // 높은 쪽이 왼쪽에 오도록 방향을 맞춘다
      const mid = Math.floor(line.length / 2) - (line.length > 1 ? 1 : 0), dx = line[mid + 1].x - line[mid].x, dz = line[mid + 1].z - line[mid].z;
      const l0 = Math.hypot(dx, dz) || 1;
      if (c.f.at((line[mid].x + line[mid + 1].x) / 2 + (dz / l0) * 0.2, (line[mid].z + line[mid + 1].z) / 2 - (dx / l0) * 0.2) < 0) line.reverse();
      const n = line.length, closed = Math.hypot(line[0].x - line[n - 1].x, line[0].z - line[n - 1].z) < 1e-4;
      let total = 0;
      const along = line.map((p, i) => (i === 0 ? 0 : (total += Math.hypot(p.x - line[i - 1].x, p.z - line[i - 1].z))));
      // 닫힌 선은 무늬가 한 바퀴 돌아 딱 맞게 이어지도록 늘이거나 줄인다
      const uScale = closed ? Math.max(1, Math.round(total / 4)) / (total / 4) : 1;
      const ring = line.map((p, i) => {
        // 그 자리에서 높은 쪽을 가리키는 방향: 앞뒤 토막의 평균
        const a = line[i > 0 ? i - 1 : closed ? n - 2 : 0], b = line[i < n - 1 ? i + 1 : closed ? 1 : n - 1];
        const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1, nx = tz / tl, nz = -tx / tl;
        side.fill(0);
        side[k] = 1;
        const yTop = heightAt(map, p.x, p.z, side);
        side[k] = -1;
        const tall = yTop - heightAt(map, p.x, p.z, side), fx = p.x - nx * tall * BATTER, fz = p.z - nz * tall * BATTER;
        const yFoot = heightAt(map, fx, fz, side) - 0.08, u = (along[i] * uScale) / 4;
        // 벽면은 위로 갈수록 안쪽으로 기울었으므로 살짝 하늘을 본다
        const nl = Math.hypot(1, BATTER);
        const vK = 0.5 * Math.cos(PITCH);
        return {
          tall,
          t: [p.x, yTop, p.z, u, 0, -nx / nl, BATTER / nl, -nz / nl],
          f: [fx, yFoot, fz, u, (yTop - yFoot) * vK, -nx / nl, BATTER / nl, -nz / nl],
        };
      });
      for (let i = 0; i + 1 < n; i++) {
        const a = ring[i], b = ring[i + 1];
        if (Math.max(a.tall, b.tall) < 0.015) continue;
        cliff.tri(a.f, b.f, b.t);
        cliff.tri(a.f, b.t, a.t);
      }
    }
  }

  const texGround = pixTexture(paintGround(map), { mip: true });
  texGround.anisotropy = Math.min(8, maxAniso);
  const texCliff = pixTexture(paintCliff(), { repeat: true });

  const group = new THREE.Group();
  const mk = (q: Tris, tex: THREE.Texture) => {
    const m = new THREE.Mesh(q.geometry(), new THREE.MeshLambertMaterial({ map: tex, shadowSide: THREE.DoubleSide }));
    m.receiveShadow = true;
    m.castShadow = true;
    m.matrixAutoUpdate = false;
    group.add(m);
    return m;
  };
  const topMesh = mk(top, texGround);
  mk(cliff, texCliff);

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
        // 바닥 그림의 알파에 물의 깊이가 적혀 있다 (255는 땅, 250은 물가, 50은 깊은 곳)
        float mark = textureLod(tGround, (p + 0.5 / 32.0) / uMap, 0.0).a * 255.0;
        if (mark > 252.0) discard;
        float depth = (250.0 - mark) / 200.0;
        float t = floor(uTime * 8.0) / 8.0;
        vec2 flow = vec2(-0.55, 0.3) * t;
        float n = noise((p + flow) * vec2(2.2, 5.0)) * 0.6 + noise((p + flow * 1.7) * vec2(5.0, 11.0)) * 0.4;
        float band = floor(n * 5.0) / 5.0;
        vec3 col = mix(uDeep, uMid, band);
        // 얕은 곳은 바닥의 자갈이 비친다
        float a = mix(0.34, 0.72, smoothstep(0.0, 0.55, depth));
        float spark = noise((p + flow * 2.3) * vec2(7.0, 19.0));
        if (depth > 0.12 && spark > 0.84) { col = mix(uMid, uFoam, 0.6); a = 0.85; }
        if (depth > 0.2 && spark > 0.93) { col = uGlint * 1.25; a = 1.0; }
        // 물가에서 들고 나는 잔물결
        float lap = 0.05 + 0.035 * sin(t * 1.7 + p.x * 1.9 + p.y * 2.7) + (noise(p * 6.0) - 0.5) * 0.05;
        if (depth < lap) { col = mix(uMid, uFoam, 0.75); a = 0.6; }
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

/** 끝이 맞닿는 토막들을 이어 긴 선들로 만든다. */
function chain(segs: Seg[]): P2[][] {
  const key = (p: P2) => `${Math.round(p.x * 2e4)},${Math.round(p.z * 2e4)}`;
  const ends = new Map<string, number[]>();
  segs.forEach((s, i) => {
    for (const p of [s.a, s.b]) {
      const k = key(p), l = ends.get(k);
      if (l) l.push(i);
      else ends.set(k, [i]);
    }
  });
  const used = new Uint8Array(segs.length), out: P2[][] = [];
  const grow = (start: number): P2[] => {
    used[start] = 1;
    const line = [segs[start].a, segs[start].b];
    // 뒤로, 그다음 앞으로 이어 나간다
    for (const front of [false, true]) {
      for (;;) {
        const tip = front ? line[0] : line[line.length - 1], cand = (ends.get(key(tip)) ?? []).find((i) => !used[i]);
        if (cand === undefined) break;
        used[cand] = 1;
        const s = segs[cand], other = key(s.a) === key(tip) ? s.b : s.a;
        if (front) line.unshift(other);
        else line.push(other);
      }
    }
    return line;
  };
  // 끝이 열린 선부터 잡아야 한 줄로 이어진다
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    const open = (ends.get(key(segs[i].a)) ?? []).length === 1 || (ends.get(key(segs[i].b)) ?? []).length === 1;
    if (open) out.push(grow(i));
  }
  for (let i = 0; i < segs.length; i++) if (!used[i]) out.push(grow(i));
  return out;
}
