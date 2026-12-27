// 세워진 그림들(나무, 덤불, 풀, 바위 따위). 한 장의 아틀라스와 한 덩어리의 메시로 묶어 한 번에 그린다.

import * as THREE from "three";
import type { PropDef } from "../art/catalog";
import { blit, makePix, type Sprite } from "../art/pix";
import { heightAt, type GameMap } from "../sim/map";
import { pixTexture, PX, STAND } from "./view";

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

export class PropLayer {
  /** [키 큰 소품, 낮은 소품, 따로 켜고 끄는 종류들…]. 같은 아틀라스와 재질을 쓴다. */
  readonly meshes: THREE.Mesh[];
  readonly time = { value: 0 };
  readonly count: number;

  constructor(map: GameMap, catalog: Record<string, PropDef>, private apart: string[] = []) {
    // 1) 아틀라스: 키 큰 것부터 선반에 줄지어 놓는다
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
    const AH = y + shelf + 1, atlas = makePix(AW, AH), where = new Map<string, (typeof all)[number]>();
    for (const it of all) {
      blit(atlas, it.s.pix, it.x, it.y);
      where.set(it.key, it);
    }
    const tex = pixTexture(atlas);

    // 2) 메시: 소품마다 네모 하나. 키 큰 것과 낮은 것을 따로 묶는다.
    const mkBuf = () => ({ pos: [] as number[], uv: [] as number[], nor: [] as number[], sway: [] as number[], idx: [] as number[], n: 0 });
    const bufs = [mkBuf(), mkBuf(), ...apart.map(mkBuf)];
    for (const p of map.props) {
      const def = catalog[p.kind];
      if (!def) continue;
      const own = apart.indexOf(p.kind), B = bufs[own >= 0 ? own + 2 : def.low ? 1 : 0];
      const it = where.get(`${p.kind}:${p.variant % def.variants.length}`)!, s = it.s, w = s.pix.w, h = s.pix.h;
      const ax = p.flip ? w - s.ax : s.ax, gy = heightAt(map, p.x, p.z);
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

    const mat = spriteMaterial(tex);
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = this.time;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec2 sway;\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          // 바람: 꼭대기만 좌우로, 한 픽셀 단위로 움직인다
          "#include <begin_vertex>\ntransformed.x += floor(sway.x * (sin(uTime * 1.3 + sway.y) + 0.6 * sin(uTime * 2.9 + sway.y * 1.7)) * 32.0 + 0.5) / 32.0;",
        );
    };
    const depthMat = shadowMaterial(tex);
    this.meshes = bufs.map((B, n) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(B.uv, 2));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute("sway", new THREE.Float32BufferAttribute(B.sway, 2));
      g.setIndex(B.idx);
      const mesh = new THREE.Mesh(g, mat);
      mesh.customDepthMaterial = depthMat;
      mesh.castShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      if (n === 1) mesh.renderOrder = ORDER.lowProps;
      return mesh;
    });
    this.count = bufs.reduce((n, b) => n + b.n, 0) / 4;
  }

  show(kind: string, on: boolean): void {
    this.meshes[this.apart.indexOf(kind) + 2].visible = on;
  }
}
