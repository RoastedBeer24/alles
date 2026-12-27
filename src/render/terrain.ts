// 지형 메시. 반 칸 간격의 격자로 땅을 덮되, 절벽선이 지나는 칸은 그 선을 따라 잘라 윗단과 아랫단으로 나누고
// 잘린 자리에 벽을 세운다. 그래서 절벽이 격자가 아니라 곡선을 따라 선다. 개울에는 물결치는 수면을 덮는다.

import * as THREE from "three";
import { CLIFF, FRINGE, paintCliff, paintFringe, paintGround, paintSkirt, SKIRT } from "../art/ground";
import { STEP } from "../sim/field";
import { heightAt, wallHeight, type GameMap } from "../sim/map";
import { BATTER } from "../sim/world";
import { PITCH, pixTexture, PX, STAND } from "./view";

export interface Terrain {
  group: THREE.Group;
  /** 마우스로 바닥을 짚을 때 쓰는 윗면. */
  top: THREE.Mesh;
  /** 매 프레임 시간을 넣어 준다. */
  waterTime: { value: number };
}

/** 물의 색. 캐릭터의 물에 잠긴 부분도 같은 색으로 물든다. */
export const WATER = { deep: "#0d2a36", shallow: "#2b6e68", light: "#7cc0ae", foam: "#d9efe0", glint: "#ffcf9a" };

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

const SLOPE_LIGHT = 0.5;
/** 벽면 그림의 픽셀 밀도를 바닥과 맞춘다: 가로는 길이 1당 32픽셀, 세로는 비스듬히 보는 만큼 눌러서. */
const WALL_U = 32 / CLIFF.w, WALL_V = (32 * Math.cos(PITCH)) / CLIFF.h;

export function buildTerrain(map: GameMap, maxAniso: number): Terrain {
  const { w: W, h: H } = map, K = map.cliffs.length;
  const cols = Math.round(W / STEP), rows = Math.round(H / STEP);
  const top = new Tris(), cliff = new Tris(), water = new Tris(), fringe = new Tris(), skirt = new Tris();
  const segs: Seg[][] = map.cliffs.map(() => []);

  /** 윗면의 꼭짓점: 높이와, 주변 기울기에서 구한 면의 방향. */
  const E = 0.3;
  const vert = (p: P2, side: ArrayLike<number>): number[] => {
    const y = heightAt(map, p.x, p.z, side);
    const gx = (heightAt(map, p.x + E, p.z, side) - heightAt(map, p.x - E, p.z, side)) / (2 * E);
    const gz = (heightAt(map, p.x, p.z + E, side) - heightAt(map, p.x, p.z - E, side)) / (2 * E);
    // 비탈이 빛을 받는 차이를 절반쯤만 준다. 그대로 두면 해를 등진 비탈이 시커먼 덩어리가 된다.
    const sx = gx * SLOPE_LIGHT, sz = gz * SLOPE_LIGHT, l = Math.hypot(sx, 1, sz);
    return [p.x, y, p.z, p.x / W, p.z / H, -sx / l, 1 / l, -sz / l];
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
      const lap = 1 / WALL_U, uScale = closed ? Math.max(1, Math.round(total / lap)) / (total / lap) : 1;
      const nl = Math.hypot(1, BATTER), FH = FRINGE.h * PX * STAND, SH = SKIRT.h * PX * STAND;
      const ring = line.map((p, i) => {
        // 그 자리에서 높은 쪽을 가리키는 방향: 앞뒤 토막의 평균
        const a = line[i > 0 ? i - 1 : closed ? n - 2 : 0], b = line[i < n - 1 ? i + 1 : closed ? 1 : n - 1];
        const tx = b.x - a.x, tz = b.z - a.z, tl = Math.hypot(tx, tz) || 1, nx = tz / tl, nz = -tx / tl;
        side.fill(0);
        side[k] = 1;
        const yTop = heightAt(map, p.x, p.z, side);
        side[k] = -1;
        const tall = yTop - heightAt(map, p.x, p.z, side), fx = p.x - nx * tall * BATTER, fz = p.z - nz * tall * BATTER;
        // 밑동은 땅에 조금 묻는다. 비탈진 땅에서도 틈이 보이지 않는다.
        const yFoot = Math.min(heightAt(map, fx, fz, side), yTop - tall) - 0.12, u = along[i] * uScale * WALL_U;
        // 벽면은 위로 갈수록 안쪽으로 기울었으므로 살짝 하늘을 본다
        const N = [-nx / nl, BATTER / nl, -nz / nl];
        // 풀은 벼랑 끝에서 조금 안쪽에 선다. 바위가 드러난 곳에는 세우지 않는다.
        const gx = p.x + nx * 0.03, gz = p.z + nz * 0.03, gu = (along[i] * 32) / FRINGE.w;
        // 벽면의 굴곡: 허리께가 군데군데 불룩 나오거나 들어가서, 벽이 판자처럼 반듯하지 않다
        const bulge = 0.5 * BATTER * tall + Math.min(tall * 0.3, 0.13) * Math.sin(along[i] * 2.1 + k * 1.7) * Math.sin(along[i] * 0.83 + k), yMid = yTop - tall * 0.5;
        // 밑동의 돌무더기와 풀은 벽 앞의 땅 위에 선다
        const sx = fx - nx * 0.07, sz = fz - nz * 0.07, sy = heightAt(map, sx, sz, side) - 0.03, su = (along[i] * 32) / SKIRT.w;
        return {
          m: [p.x - nx * bulge, yMid, p.z - nz * bulge, u, (yTop - yMid) * WALL_V, ...N],
          s0: [sx, sy, sz, su, 1, 0, 0.8, 0.6],
          s1: [sx, sy + SH, sz, su, 0, 0, 0.8, 0.6],
          tall,
          grassy: map.paint.rock.at(p.x + nx * 0.3, p.z + nz * 0.3) < 0.5,
          t: [p.x, yTop, p.z, u, 0, ...N],
          f: [fx, yFoot, fz, u, (yTop - yFoot) * WALL_V, ...N],
          g0: [gx, yTop - 0.02, gz, gu, 1, 0, 0.8, 0.6],
          g1: [gx, yTop - 0.02 + FH, gz, gu, 0, 0, 0.8, 0.6],
        };
      });
      for (let i = 0; i + 1 < n; i++) {
        const a = ring[i], b = ring[i + 1];
        if (Math.max(a.tall, b.tall) < 0.015) continue;
        cliff.tri(a.f, b.f, b.m);
        cliff.tri(a.f, b.m, a.m);
        cliff.tri(a.m, b.m, b.t);
        cliff.tri(a.m, b.t, a.t);
        if (Math.min(a.tall, b.tall) > 0.3) {
          skirt.tri(a.s0, b.s0, b.s1);
          skirt.tri(a.s0, b.s1, a.s1);
        }
        if (a.grassy && b.grassy && Math.min(a.tall, b.tall) > 0.12) {
          fringe.tri(a.g0, b.g0, b.g1);
          fringe.tri(a.g0, b.g1, a.g1);
        }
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
  const fringeMesh = new THREE.Mesh(fringe.geometry(), new THREE.MeshLambertMaterial({ map: pixTexture(paintFringe(), { repeat: true }), alphaTest: 0.5, side: THREE.DoubleSide }));
  fringeMesh.receiveShadow = true;
  fringeMesh.matrixAutoUpdate = false;
  group.add(fringeMesh);
  const skirtMesh = new THREE.Mesh(skirt.geometry(), new THREE.MeshLambertMaterial({ map: pixTexture(paintSkirt(), { repeat: true }), alphaTest: 0.5, side: THREE.DoubleSide }));
  skirtMesh.receiveShadow = true;
  skirtMesh.matrixAutoUpdate = false;
  group.add(skirtMesh);

  // 물길을 따라 잰 좌표(흐르는 방향으로 along, 가로질러 across)를 텍스처로 올린다. 물결이 물길의 굽이를 따라 흐른다.
  const flow = map.paint.flow, fc = flow ? flow.along.cols : 1, fr = flow ? flow.along.rows : 1, flowData = new Uint16Array(fc * fr * 2);
  if (flow)
    for (let i = 0; i < fc * fr; i++) {
      flowData[i * 2] = THREE.DataUtils.toHalfFloat(flow.along.data[i]);
      flowData[i * 2 + 1] = THREE.DataUtils.toHalfFloat(flow.across.data[i]);
    }
  const texFlow = new THREE.DataTexture(flowData, fc, fr, THREE.RGFormat, THREE.HalfFloatType);
  texFlow.magFilter = texFlow.minFilter = THREE.LinearFilter;
  texFlow.needsUpdate = true;

  const waterTime = { value: 0 };
  const waterMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uTime: waterTime,
      tGround: { value: texGround },
      tFlow: { value: texFlow },
      uMap: { value: new THREE.Vector2(W, H) },
      uGrid: { value: new THREE.Vector3(STEP, fc, fr) },
      uDeep: { value: new THREE.Color(WATER.deep) },
      uShallow: { value: new THREE.Color(WATER.shallow) },
      uLight: { value: new THREE.Color(WATER.light) },
      uFoam: { value: new THREE.Color(WATER.foam) },
      uGlint: { value: new THREE.Color(WATER.glint) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vW;
      void main() {
        vW = position.xz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform sampler2D tGround, tFlow;
      uniform vec2 uMap;
      uniform vec3 uGrid, uDeep, uShallow, uLight, uFoam, uGlint;
      varying vec2 vW;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
      }
      void main() {
        // 게임 픽셀 격자에 맞춰 계단지게 한다. 시간도 뚝뚝 끊어 프레임 애니메이션처럼 보이게 한다.
        vec2 p = (floor(vW * 32.0) + 0.5) / 32.0;
        // 바닥 그림의 알파에 물의 깊이가 적혀 있다 (255는 땅, 250은 물가, 50은 깊은 곳)
        float mark = textureLod(tGround, p / uMap, 0.0).a * 255.0;
        if (mark > 252.0) discard;
        float depth = (250.0 - mark) / 200.0;
        float t = floor(uTime * 8.0) / 8.0;
        // 물길 좌표: s는 흐르는 방향, d는 가로지르는 방향
        vec2 sd = texture2D(tFlow, (p / uGrid.x + 0.5) / uGrid.yz).rg;
        float s = sd.x, d = sd.y;

        // 얕은 곳은 맑아서 바닥의 자갈이 비치고, 깊은 곳은 검푸르게 가라앉는다
        vec3 col = mix(uShallow, uDeep, smoothstep(0.05, 0.75, depth));
        float a = mix(0.2, 0.84, smoothstep(0.0, 0.7, depth));

        // 물살: 흐르는 방향으로 길게 늘어진 밝고 어두운 결. 가운데가 가장자리보다 빨리 흐른다.
        float speed = 0.9 + 0.9 * smoothstep(0.0, 0.5, depth);
        float n1 = noise(vec2((s - t * speed) * 1.05, d * 6.5));
        float n2 = noise(vec2((s - t * speed * 1.6) * 2.4 + 7.3, d * 12.0 + 3.1));
        float streak = n1 * 0.62 + n2 * 0.38;
        if (streak > 0.72) { col = mix(col, uLight, 0.36); a = min(1.0, a + 0.1); }
        else if (streak < 0.3) { col *= 0.84; }
        // 저녁 햇빛이 깊은 물 위에서 드문드문 반짝인다
        if (depth > 0.35 && n2 > 0.84 && n1 > 0.62) { col = uGlint; a = 0.95; }

        // 얕은 여울과 돌 둘레에서는 물이 부서져 희게 인다
        float rough = noise(vec2((s - t * 1.8) * 3.2, d * 9.0 + 1.7));
        float riffle = (1.0 - smoothstep(0.03, 0.22, depth)) * smoothstep(0.012, 0.05, depth);
        if (riffle * rough > 0.56) { col = mix(uLight, uFoam, 0.45); a = 0.7; }
        // 물가: 테를 두르지 않고, 들고 나는 잔물결이 군데군데 닿는다
        float lap = 0.028 + 0.022 * sin(t * 1.9 + s * 2.3) + (noise(p * 5.0) - 0.5) * 0.03;
        if (depth < lap && noise(vec2(s * 1.7 + t * 0.4, d * 2.0)) > 0.42) { col = mix(uShallow, uFoam, 0.6); a = 0.55; }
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
