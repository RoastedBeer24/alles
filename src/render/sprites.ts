// 세워진 그림들. 소품은 한 장의 아틀라스와 한 덩어리의 메시로 묶어 한 번에 그린다.

import * as THREE from "three";
import { HERO, heroSheet } from "../art/hero";
import type { PropDef } from "../art/catalog";
import { blit, makePix, type Sprite } from "../art/pix";
import { heightAt, type GameMap } from "../sim/map";
import type { EntityState } from "../sim/types";
import { PITCH, pixTexture, PX, STAND } from "./view";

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
 * 비침을 캐릭터보다 먼저 그리므로, 입체 캐릭터가 제 몸에 가린 부분까지 비쳐 보이지는 않는다.
 * 낮은 소품을 맨 뒤에 그리므로, 발목을 덮는 풀 때문에 캐릭터가 비쳐 보이지는 않는다.
 */
export const ORDER = { ghost: 1, actor: 2, lowProps: 3 };

export class PropLayer {
  /** [키 큰 소품, 낮은 소품]. 같은 아틀라스와 재질을 쓴다. */
  readonly meshes: THREE.Mesh[];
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

    // 2) 메시: 소품마다 네모 하나. 키 큰 것과 낮은 것을 따로 묶는다.
    const mkBuf = () => ({ pos: [] as number[], uv: [] as number[], nor: [] as number[], sway: [] as number[], idx: [] as number[], n: 0 });
    const bufs = [mkBuf(), mkBuf()];
    for (const p of map.props) {
      const def = catalog[p.kind];
      if (!def) continue;
      const B = bufs[def.low ? 1 : 0];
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
    this.meshes = bufs.map((B, low) => {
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
      if (low) mesh.renderOrder = ORDER.lowProps;
      return mesh;
    });
    this.count = (bufs[0].n + bufs[1].n) / 4;
  }
}

let sheetTex: THREE.DataTexture | null = null;
/** 가려진 캐릭터가 비쳐 보이는 정도. */
const GHOST_OPACITY = 0.5;
const TAN_PITCH = Math.tan(PITCH);

/** 캐릭터 한 명. 동작에 따라 시트의 칸을 바꿔 보여 준다. 그림은 정면 한 방향뿐이다. */
export class ActorSprite {
  readonly mesh: THREE.Mesh;
  private uv: THREE.BufferAttribute;
  private phase = 0;
  private idle = 0;
  private cell = -1;
  /** 물에 잠긴 높이(세계 좌표의 수면 높이). 물 밖이면 아주 낮은 값. */
  private water = { value: -1e6 };

  constructor(waterColor: THREE.Color, foamColor: THREE.Color) {
    sheetTex ??= pixTexture(heroSheet());
    const w = HERO.w * PX, x0 = -HERO.ax * PX, yTop = HERO.ay * PX * STAND, yBot = -(HERO.h - HERO.ay) * PX * STAND;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([x0, yBot, 0, x0 + w, yBot, 0, x0 + w, yTop, 0, x0, yTop, 0], 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [NORMAL.x, NORMAL.y, NORMAL.z]), 3));
    this.uv = new THREE.Float32BufferAttribute(8, 2);
    g.setAttribute("uv", this.uv);
    g.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = spriteMaterial(sheetTex);
    // 물에 들어가면 수면 아래는 물빛에 잠기고, 수면에는 흰 물금이 한 줄 걸린다
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWater = this.water;
      sh.uniforms.uWaterCol = { value: waterColor };
      sh.uniforms.uFoamCol = { value: foamColor };
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vWorldY;").replace("#include <project_vertex>", "#include <project_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vWorldY;\nuniform float uWater;\nuniform vec3 uWaterCol, uFoamCol;")
        .replace(
          "#include <map_fragment>",
          `#include <map_fragment>
          float under = uWater - vWorldY;
          if (under > ${(PX * STAND).toFixed(5)}) diffuseColor.rgb = mix(diffuseColor.rgb, uWaterCol, 0.62);
          else if (under > 0.0) diffuseColor.rgb = uFoamCol;`,
        );
    };
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.customDepthMaterial = shadowMaterial(sheetTex);
    this.mesh.castShadow = true;
    this.mesh.renderOrder = ORDER.actor;
    // 가려진 부분: 같은 그림을 한 번 더, 이번에는 무언가의 뒤에 있는 픽셀만 반투명하게 그린다.
    // 투명 재질로 두면 낮은 소품보다 늦게 그려지므로, 불투명 차례에 두고 섞기만 켠다.
    const ghost = new THREE.Mesh(
      g,
      new THREE.MeshLambertMaterial({
        map: sheetTex,
        alphaTest: 0.2,
        opacity: GHOST_OPACITY,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        // 그늘 속에서도 알아볼 수 있게 스스로 조금 빛난다
        emissive: 0xffffff,
        emissiveMap: sheetTex,
        emissiveIntensity: 0.3,
      }),
    );
    ghost.renderOrder = ORDER.ghost;
    this.mesh.add(ghost);
    this.frame(0);
  }

  private frame(col: number): void {
    if (col === this.cell) return;
    this.cell = col;
    const u0 = col / HERO.cols, u1 = (col + 1) / HERO.cols;
    this.uv.set([u0, 1, u1, 1, u1, 0, u0, 0]);
    this.uv.needsUpdate = true;
  }

  /** waterY는 그 자리의 수면 높이. 물이 없으면 null. */
  update(dt: number, x: number, y: number, z: number, e: EntityState, waterY: number | null, _vx = 0, _vz = 0): void {
    // 바닥 픽셀 격자에 맞춰 세운다. 물건 위에 올라섰으면 그 물건의 그림보다 앞에 오도록 카메라 쪽으로 당긴다
    // (보는 방향을 따라 당기므로 화면에서의 자리는 그대로다).
    this.mesh.position.set(Math.round(x / PX) * PX, y + e.front * TAN_PITCH, z + e.front);
    this.water.value = waterY !== null && e.act !== "jump" ? waterY : -1e6;
    if (e.act === "roll") {
      this.frame(HERO.roll + (Math.floor(e.actT * 6) % HERO.rollFrames));
      this.phase = 0;
    } else if (e.act === "jump") {
      this.frame(e.actT < 0.5 ? HERO.jump : HERO.fall);
      this.phase = 0;
    } else if (e.speed > 0.2) {
      // 보폭: 걸음 한 바퀴에 1.3칸쯤, 뛸 때는 더 넓다
      this.phase = (this.phase + (e.speed * dt) / (e.speed > 4.5 ? 2.0 : 1.3)) % 1;
      this.frame(HERO.walk + Math.floor(this.phase * HERO.walkFrames));
      this.idle = 0;
    } else {
      this.phase = 0;
      this.idle = (this.idle + dt / 1.3) % 1;
      this.frame(HERO.idle + (this.idle < 0.5 ? 0 : 1));
    }
  }
}
