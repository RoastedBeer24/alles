// 세워진 그림들. 소품은 한 장의 아틀라스와 한 덩어리의 메시로 묶어 한 번에 그린다.

import * as THREE from "three";
import { ACTOR, actorSheet } from "../art/actor";
import type { PropDef } from "../art/catalog";
import { blit, makePix, type Sprite } from "../art/pix";
import { heightAt, type GameMap } from "../sim/map";
import type { Facing } from "../sim/types";
import { pixTexture, PX, STAND } from "./view";

/** 세워진 그림이 받는 빛의 방향. 살짝 위를 보게 해서 햇빛과 불빛을 고르게 받는다. */
const NORMAL = new THREE.Vector3(0, 0.5, 0.866);

function spriteMaterial(map: THREE.Texture): THREE.MeshLambertMaterial {
  return new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, shadowSide: THREE.DoubleSide });
}
function shadowMaterial(map: THREE.Texture): THREE.MeshDepthMaterial {
  return new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.5 });
}

export class PropLayer {
  readonly mesh: THREE.Mesh;
  readonly time = { value: 0 };
  readonly count: number;

  constructor(map: GameMap, catalog: Record<string, PropDef>) {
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

    // 2) 메시: 소품마다 네모 하나
    const pos: number[] = [], uv: number[] = [], nor: number[] = [], sway: number[] = [], idx: number[] = [];
    let n = 0;
    for (const p of map.props) {
      const def = catalog[p.kind];
      if (!def) continue;
      const it = where.get(`${p.kind}:${p.variant % def.variants.length}`)!, s = it.s, w = s.pix.w, h = s.pix.h;
      const ax = p.flip ? w - s.ax : s.ax, gy = heightAt(map, p.x, p.z);
      // 그림의 픽셀이 바닥 텍스처의 픽셀과 어긋나지 않게 격자에 맞춘다
      const x0 = Math.round((p.x - ax * PX) / PX) * PX, x1 = x0 + w * PX;
      const yTop = gy + s.ay * PX * STAND, yBot = gy - (h - s.ay) * PX * STAND;
      let u0 = it.x / AW, u1 = (it.x + w) / AW;
      if (p.flip) [u0, u1] = [u1, u0];
      const v0 = it.y / AH, v1 = (it.y + h) / AH;
      pos.push(x0, yBot, p.z, x1, yBot, p.z, x1, yTop, p.z, x0, yTop, p.z);
      uv.push(u0, v1, u1, v1, u1, v0, u0, v0);
      for (let k = 0; k < 4; k++) nor.push(NORMAL.x, NORMAL.y, NORMAL.z);
      const amp = def.sway * PX, phase = p.x * 1.3 + p.z * 2.1;
      sway.push(0, phase, 0, phase, amp, phase, amp, phase);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      n += 4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("sway", new THREE.Float32BufferAttribute(sway, 2));
    g.setIndex(idx);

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
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.customDepthMaterial = shadowMaterial(tex);
    this.mesh.castShadow = true;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    this.count = n / 4;
  }
}

let sheetTex: THREE.DataTexture | null = null;

/** 캐릭터 한 명. 방향과 걸음에 따라 시트의 칸을 바꿔 보여 준다. */
export class ActorSprite {
  readonly mesh: THREE.Mesh;
  private uv: THREE.BufferAttribute;
  private phase = 0;
  private cell = -1;

  constructor() {
    sheetTex ??= pixTexture(actorSheet());
    const w = ACTOR.w * PX, x0 = -ACTOR.ax * PX, yTop = ACTOR.ay * PX * STAND, yBot = -(ACTOR.h - ACTOR.ay) * PX * STAND;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([x0, yBot, 0, x0 + w, yBot, 0, x0 + w, yTop, 0, x0, yTop, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [NORMAL.x, NORMAL.y, NORMAL.z]), 3));
    this.uv = new THREE.Float32BufferAttribute(8, 2);
    g.setAttribute("uv", this.uv);
    g.setIndex([0, 1, 2, 0, 2, 3]);
    this.mesh = new THREE.Mesh(g, spriteMaterial(sheetTex));
    this.mesh.customDepthMaterial = shadowMaterial(sheetTex);
    this.mesh.castShadow = true;
    this.frame(0, 0);
  }

  private frame(col: number, row: number): void {
    const cell = row * ACTOR.cols + col;
    if (cell === this.cell) return;
    this.cell = cell;
    const u0 = col / ACTOR.cols, u1 = (col + 1) / ACTOR.cols, v0 = row / ACTOR.rows, v1 = (row + 1) / ACTOR.rows;
    this.uv.set([u0, v1, u1, v1, u1, v0, u0, v0]);
    this.uv.needsUpdate = true;
  }

  update(dt: number, x: number, y: number, z: number, facing: Facing, speed: number): void {
    // 바닥 픽셀 격자에 맞춰 세운다
    this.mesh.position.set(Math.round(x / PX) * PX, y, z);
    if (speed > 0.2) {
      // 보폭: 걷기 한 바퀴에 1.6칸쯤
      this.phase = (this.phase + (speed * dt) / (speed > 4.5 ? 2.3 : 1.6)) % 1;
      this.frame(1 + Math.floor(this.phase * ACTOR.walkFrames), facing);
    } else {
      this.phase = 0;
      this.frame(0, facing);
    }
  }
}
