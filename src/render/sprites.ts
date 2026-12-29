// 세워진 그림들(풀, 꽃, 부들, 자루 따위). 그림은 한 장의 아틀라스로 모으고, 소품은 12칸짜리 땅마다 한 덩어리로 묶어 그린다.

import * as THREE from "three";
import type { PropDef } from "../art/catalog";
import { blit, makePix, type Sprite } from "../art/pix";
import { heightAt, type GameMap, type PropInst } from "../sim/map";
import type { Frame } from "./near";
import { pixTexture, PX, STAND } from "./view";
import { burning, BURNT, GUST, windTime } from "./wind";

/** 세워진 그림이 받는 빛의 방향. 살짝 위를 보게 해서 햇빛과 불빛을 고르게 받는다. */
const NORMAL = new THREE.Vector3(0, 0.5, 0.866);

function spriteMaterial(map: THREE.Texture): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, shadowSide: THREE.DoubleSide });
}
function shadowMaterial(map: THREE.Texture): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
}

/**
 * 그리는 순서. 캐릭터가 가려진 부분을 비쳐 보이게 하려면 순서가 중요하다:
 * 땅과 키 큰 소품 → 가려진 캐릭터의 비침 → 캐릭터 → 낮은 소품(풀포기 따위).
 * 비침을 캐릭터보다 먼저 그리므로, 캐릭터가 제 몸에 가린 부분까지 비쳐 보이지는 않는다.
 * 낮은 소품을 맨 뒤에 그리므로, 발목을 덮는 풀 때문에 캐릭터가 비쳐 보이지는 않는다.
 */
export const ORDER = { ghost: 1, actor: 2, lowProps: 3 };

/** 모든 납작한 소품의 그림을 한 장에 모은 것. 맵이 바뀌어도 그대로 쓴다. */
interface Atlas {
  w: number;
  h: number;
  where: Map<string, { s: Sprite; x: number; y: number }>;
  mat: THREE.MeshLambertMaterial;
  depth: THREE.MeshDepthMaterial;
}
let atlasOf: Atlas | null = null;

function makeAtlas(catalog: Record<string, PropDef>): Atlas {
  // 키 큰 것부터 선반에 줄지어 놓는다
  const all: { key: string; s: Sprite; x: number; y: number }[] = [];
  for (const [kind, def] of Object.entries(catalog)) def.variants.forEach((s, i) => all.push({ key: `${kind}:${i}`, s, x: 0, y: 0 }));
  all.sort((a, b) => b.s.pix.h - a.s.pix.h);
  const AW = 1024;
  let x = 1, y = 1, shelf = 0;
  for (const it of all) {
    if (x + it.s.pix.w + 1 > AW) {
      x = 1;
      y += shelf + 2;
      shelf = 0;
    }
    it.x = x;
    it.y = y;
    x += it.s.pix.w + 2;
    shelf = Math.max(shelf, it.s.pix.h);
  }
  const AH = y + shelf + 1, atlas = makePix(AW, AH), where: Atlas["where"] = new Map();
  for (const it of all) {
    blit(atlas, it.s.pix, it.x, it.y);
    where.set(it.key, it);
  }
  const tex = pixTexture(atlas), mat = spriteMaterial(tex);
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = windTime;
    burning(sh);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\n${GUST}${BURNT}\nattribute vec2 sway;`)
      .replace(
        "#include <begin_vertex>",
        // 바람: 꼭대기만 좌우로, 한 픽셀 단위로 움직인다
        "#include <begin_vertex>\ntransformed.x += floor(sway.x * (sin(uTime * 1.3 + sway.y) + 0.6 * sin(uTime * 2.9 + sway.y * 1.7) + 1.6 * gustAt(transformed.xz)) * 32.0 + 0.5) / 32.0;" +
          // 불이 지나간 자리의 풀은 사라진다
          "\nif (sway.x > 0.0) transformed.y -= 2.0 * step(0.4, burntAt(transformed.xz).r);",
      );
  };
  return { w: AW, h: AH, where, mat, depth: shadowMaterial(tex) };
}

/** 한 덩어리로 묶는 땅의 크기 (칸). */
const PATCH = 12;

export class PropLayer {
  readonly group = new THREE.Group();
  readonly count: number;
  private atlas: Atlas;
  private patches = new Map<string, { i: number; j: number; props: PropInst[]; meshes: THREE.Mesh[] | null }>();

  constructor(private map: GameMap, private catalog: Record<string, PropDef>) {
    this.atlas = atlasOf ??= makeAtlas(catalog);
    let n = 0;
    for (const p of map.props) {
      if (!catalog[p.kind]) continue;
      n++;
      const i = Math.floor(p.x / PATCH), j = Math.floor(p.z / PATCH), k = `${i},${j}`, at = this.patches.get(k);
      if (at) at.props.push(p);
      else this.patches.set(k, { i, j, props: [p], meshes: null });
    }
    this.count = n;
  }

  /** 카메라 둘레의 소품만 세워 둔다. */
  show(f: Frame): void {
    for (const p of this.patches.values()) {
      const x0 = p.i * PATCH, z0 = p.j * PATCH, out = (pad: number) => x0 > f.x1 + pad || x0 + PATCH < f.x0 - pad || z0 > f.z1 + pad || z0 + PATCH < f.z0 - pad;
      if (!p.meshes && !out(0)) this.group.add(...(p.meshes = this.build(p.props)));
      else if (p.meshes && out(10)) {
        this.group.remove(...p.meshes);
        for (const m of p.meshes) m.geometry.dispose();
        p.meshes = null;
      }
    }
  }

  /** [키 큰 소품, 낮은 소품]의 메시. 소품마다 네모 하나이고, 같은 그림과 재질을 쓴다. */
  private build(props: PropInst[]): THREE.Mesh[] {
    const { w: AW, h: AH, where, mat, depth } = this.atlas;
    const mkBuf = () => ({ pos: [] as number[], uv: [] as number[], nor: [] as number[], sway: [] as number[], idx: [] as number[], n: 0 });
    const bufs = [mkBuf(), mkBuf()];
    for (const p of props) {
      const def = this.catalog[p.kind], B = bufs[def.low ? 1 : 0];
      const it = where.get(`${p.kind}:${p.variant % def.variants.length}`)!, s = it.s, w = s.pix.w, h = s.pix.h;
      const ax = p.flip ? w - s.ax : s.ax, gy = heightAt(this.map, p.x, p.z);
      // 그림의 픽셀이 바닥 텍스처의 픽셀과 어긋나지 않게 격자에 맞춘다
      const x0 = Math.round((p.x - ax * PX) / PX) * PX, x1 = x0 + w * PX;
      const yTop = gy + s.ay * PX * STAND, yBot = gy - (h - s.ay) * PX * STAND;
      let u0 = it.x / AW, u1 = (it.x + w) / AW;
      if (p.flip) [u0, u1] = [u1, u0];
      const v0 = it.y / AH, v1 = (it.y + h) / AH;
      B.pos.push(x0, yBot, p.z, x1, yBot, p.z, x1, yTop, p.z, x0, yTop, p.z);
      B.uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      for (let k = 0; k < 4; k++) B.nor.push(NORMAL.x, NORMAL.y, NORMAL.z);
      const amp = def.sway * PX, phase = p.x * 1.3 + p.z * 2.1;
      B.sway.push(0, phase, 0, phase, amp, phase, amp, phase);
      B.idx.push(B.n, B.n + 1, B.n + 2, B.n, B.n + 2, B.n + 3);
      B.n += 4;
    }
    return bufs.flatMap((B, n) => {
      if (!B.n) return [];
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(B.uv, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute("sway", new THREE.Float32BufferAttribute(B.sway, 2));
      g.setIndex(B.idx);
      const mesh = new THREE.Mesh(g, mat);
      mesh.customDepthMaterial = depth;
      mesh.castShadow = true;
      mesh.matrixAutoUpdate = false;
      if (n === 1) mesh.renderOrder = ORDER.lowProps;
      return [mesh];
    });
  }

  dispose(): void {
    for (const p of this.patches.values()) for (const m of p.meshes ?? []) m.geometry.dispose();
  }
}
