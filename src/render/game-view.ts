// 화면: 스냅샷을 받아 장면을 그린다. 게임 로직은 모른다.

import * as THREE from "three";
import { buildCatalog } from "../art/catalog";
import { heightAt, solidTop, waterDepth, type GameMap, type Solid } from "../sim/map";
import { PROP_RADIUS } from "../sim/world";
import type { EntityState, Snapshot } from "../sim/types";
import { FxLayer, hasFx } from "./fx";
import { Post } from "./post";
import { ActorModel } from "./hero-model";
import { PropModels } from "./prop-models";
import { NatureModels } from "./nature-models";
import { PropLayer } from "./sprites";
import { fallingLeaves } from "./leaves";
import { windTime } from "./wind";
import { buildTerrain, WATER, type Terrain } from "./terrain";
import { FOV, PITCH } from "./view";

interface Actor {
  sprite: ActorModel;
  prev: EntityState;
  curr: EntityState;
  /** 물속을 걸을 때 다음 물둘레가 퍼질 때까지 남은 시간. */
  wade: number;
  /** 덤불을 헤칠 때 다음 부스럭거림까지 남은 시간. */
  rustle: number;
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
/** 해가 지는 쪽. 그림자는 화면 오른쪽 위로 길게 눕는다. */
const SUN = new THREE.Vector3(-12, 11, 8);

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 140);
  private terrain: Terrain;
  private props: PropLayer;
  readonly propModels: PropModels;
  readonly nature: NatureModels;
  private bushes: Solid[] = [];
  private fx: FxLayer;
  private post: Post;
  private sun: THREE.DirectionalLight;
  private actors = new Map<number, Actor>();
  private target = new THREE.Vector3();
  private hasTarget = false;
  private time = 0;
  private focus = 20;
  private ray = new THREE.Raycaster();
  private waterCol = new THREE.Color(WATER.shallow);
  private foamCol = new THREE.Color(WATER.foam);
  private solids: THREE.LineSegments;
  private bodyRing: THREE.LineLoop;
  /** 부딪히는 범위를 선으로 보여 준다 (C 키). */
  get showSolids(): boolean {
    return this.solids.visible;
  }
  set showSolids(on: boolean) {
    this.solids.visible = this.bodyRing.visible = on;
  }
  /** 후처리(흐림, 빛 번짐)를 쓸지. */
  postOn = true;
  /** 렌더 해상도 배율. 1이면 모니터 해상도 그대로. */
  scale = 1;
  /** 한 게임 픽셀이 화면에서 차지하는 픽셀 수(초점 거리 기준). */
  zoom = 3;

  constructor(private canvas: HTMLCanvasElement, private map: GameMap) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    const dusk = new THREE.Color("#141a2c");
    this.scene.background = dusk;
    this.scene.fog = new THREE.Fog(dusk, 30, 66);

    this.scene.add(new THREE.HemisphereLight("#8a94d6", "#3a2c3e", 2.1));
    this.sun = new THREE.DirectionalLight("#ffb07a", 3.3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    const sc = this.sun.shadow.camera;
    sc.left = -27;
    sc.right = 27;
    sc.top = 24;
    sc.bottom = -24;
    sc.near = 1;
    sc.far = 70;
    this.sun.shadow.bias = -0.0012;
    this.sun.shadow.normalBias = 0.03;
    this.scene.add(this.sun, this.sun.target);

    this.terrain = buildTerrain(map, this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.terrain.group);
    this.props = new PropLayer(map, buildCatalog());
    this.scene.add(...this.props.meshes);
    this.propModels = new PropModels(map);
    this.scene.add(this.propModels.group);
    this.nature = new NatureModels(map);
    this.scene.add(this.nature.group, fallingLeaves(map));
    this.bushes = map.props.flatMap((p) => (p.solid?.shape.soft ? [p.solid] : []));

    const glowing = map.ambient.filter((a) => (a.glow ?? 0) > 0).length;
    this.fx = new FxLayer(glowing + 2);
    this.scene.add(this.fx.group);
    map.ambient.forEach((a, i) => {
      const y = heightAt(map, a.x, a.z);
      this.fx.spawn(a.fx, a.x, y, a.z, { lift: a.lift, glow: a.glow, seed: i + 1 });
    });

    // 충돌 범위: 물건의 높이를 촘촘히 재어, 걸어서 못 넘는 자리의 테두리를 그 높이에 그린다.
    // 올라설 수 있는 낮은 것은 노랑, 못 넘는 것은 빨강, 헤치고 가는 덤불은 초록.
    const pts: number[] = [], cols: number[] = [];
    for (const { solid: s } of map.props) {
      if (!s) continue;
      const y = heightAt(map, s.x, s.z), c = s.shape.soft ? [0.4, 1, 0.4] : s.shape.tall ? [1, 0.25, 0.2] : [1, 0.85, 0.2], R = s.shape.reach * s.scale, N = 72;
      const ring = Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
        let d = R;
        while (d > 0 && solidTop(s, s.x + dx * d, s.z + dz * d) < 0.12) d -= 0.01;
        const x = s.x + dx * d, z = s.z + dz * d;
        return [x, y + Math.min(1, Math.max(0, solidTop(s, x, z))), z];
      });
      ring.forEach((p, i) => (pts.push(...p, ...ring[(i + 1) % N]), cols.push(...c, ...c)));
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    lg.setAttribute("color", new THREE.Float32BufferAttribute(cols, 3));
    const lineMat = new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, fog: false });
    this.solids = new THREE.LineSegments(lg, lineMat);
    this.solids.renderOrder = 10;
    this.solids.frustumCulled = false;
    const ring = new THREE.BufferGeometry();
    ring.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * PROP_RADIUS, 0.04, Math.sin((i / 20) * Math.PI * 2) * PROP_RADIUS]).flat(), 3));
    this.bodyRing = new THREE.LineLoop(ring, new THREE.LineBasicMaterial({ color: 0x60e0ff, depthTest: false, transparent: true, fog: false }));
    this.bodyRing.renderOrder = 10;
    this.scene.add(this.solids, this.bodyRing);
    this.showSolids = false;

    this.post = new Post(this.renderer, 4, 4);
    this.resize();
  }

  resize(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr * this.scale));
    const h = Math.max(2, Math.round(this.canvas.clientHeight * dpr * this.scale));
    this.renderer.setSize(w, h, false);
    this.post.resize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // 세로 360 게임 픽셀이 보이도록 정수 배율을 고른다
    this.zoom = Math.max(1, Math.round(h / 360));
  }

  get size(): { w: number; h: number } {
    return { w: this.canvas.width, h: this.canvas.height };
  }

  pushSnapshot(s: Snapshot): void {
    const seen = new Set<number>();
    for (const e of s.entities) {
      seen.add(e.id);
      const a = this.actors.get(e.id);
      if (a) {
        a.prev = a.curr;
        a.curr = e;
      } else {
        const sprite = new ActorModel(this.waterCol, this.foamCol);
        this.scene.add(sprite.mesh);
        this.actors.set(e.id, { sprite, prev: e, curr: e, wade: 0, rustle: 0 });
      }
    }
    for (const [id, a] of this.actors)
      if (!seen.has(id)) {
        this.scene.remove(a.sprite.mesh);
        this.actors.delete(id);
      }
    for (const ev of s.events) {
      if (ev.kind === "cast") {
        if (hasFx(ev.fx)) this.fx.spawn(ev.fx, ev.x, ev.y, ev.z, { glow: 1 });
        // 마법이 터진 둘레의 나무와 덤불이 흔들린다
        this.nature.shake(ev.x, ev.z, 4.5, 0.12);
        continue;
      }
      // 발밑의 먼지와 물보라. 물에서는 수면 높이에 띄운다.
      const wl = this.map.waterLevel, wet = wl !== null && waterDepth(this.map, ev.x, ev.z) > 0.04, seed = ev.tick + ev.by * 7;
      if (wet) this.fx.spawn(ev.kind === "land" ? "alles/splash" : "alles/ripple", ev.x, wl + 0.02, ev.z, { seed });
      else if (ev.kind === "land") {
        if (ev.drop > 0.25) this.fx.spawn(ev.hard ? "alles/dust-big" : "alles/dust", ev.x, ev.y, ev.z, { seed });
      } else this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed });
    }
  }

  /** 화면의 한 점이 가리키는 바닥. */
  pick(clientX: number, clientY: number): { x: number; z: number } | null {
    const r = this.canvas.getBoundingClientRect();
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hit = this.ray.intersectObject(this.terrain.top, false)[0];
    return hit ? { x: hit.point.x, z: hit.point.z } : null;
  }

  /** 시간을 흘린다: 보간, 카메라, 이펙트. */
  update(dt: number, alpha: number, focusId: number): void {
    this.time += dt;
    windTime.value = this.time;
    this.terrain.waterTime.value = this.time;

    let fx = 0, fy = 0, fz = 0, found = false;
    for (const [id, a] of this.actors) {
      const x = a.prev.x + (a.curr.x - a.prev.x) * alpha, y = a.prev.y + (a.curr.y - a.prev.y) * alpha, z = a.prev.z + (a.curr.z - a.prev.z) * alpha;
      const wl = this.map.waterLevel, inWater = wl !== null && waterDepth(this.map, x, z) > 0.02;
      a.sprite.update(dt, x, y, z, a.curr, inWater ? wl : null, a.curr.x - a.prev.x, a.curr.z - a.prev.z);
      // 물속을 걸으면 발목 둘레로 물둘레가 퍼진다
      if (inWater && a.curr.act === "none" && a.curr.speed > 0.5) {
        a.wade -= dt;
        if (a.wade <= 0) {
          a.wade = 0.32;
          this.fx.spawn("alles/ripple", x, wl! + 0.02, z, { seed: Math.floor(this.time * 10) });
        }
      } else a.wade = 0;
      // 덤불을 헤치면 부스럭거리며 흔들리고 잎이 튄다. 간격은 흔들림의 한 주기라서 이어 흔들어도 튀지 않는다.
      a.rustle -= dt;
      if (a.rustle <= 0 && a.curr.speed > 0.5) {
        const b = this.bushes.find((s) => Math.hypot(s.x - x, s.z - z) < s.shape.reach * s.scale * 0.85);
        if (b && y < heightAt(this.map, b.x, b.z) + 0.3) {
          a.rustle = (Math.PI * 2) / 18;
          this.nature.shake(b.x - (a.curr.x - a.prev.x) * 0.1, b.z - (a.curr.z - a.prev.z) * 0.1, 0.2, 0.1, "bush");
          this.fx.spawn("alles/leaves", x, y + 0.1, z + 0.25, { seed: Math.floor(this.time * 10) });
        }
      }
      if (id === focusId) this.bodyRing.position.set(x, y, z);
      if (id === focusId) {
        fx = x;
        fy = y;
        fz = z;
        found = true;
      }
    }

    if (found) {
      const v = this.map.view, goal = new THREE.Vector3(clamp(fx, v.x0, v.x1), fy * 0.6 + 0.9, clamp(fz, v.z0, v.z1));
      if (this.hasTarget) this.target.lerp(goal, 1 - Math.exp(-dt * 5));
      else this.target.copy(goal);
      this.hasTarget = true;
    }
    const extent = this.canvas.height / (32 * this.zoom);
    const dist = extent / 2 / Math.tan((FOV * Math.PI) / 360);
    this.camera.position.set(this.target.x, this.target.y + dist * Math.sin(PITCH), this.target.z + dist * Math.cos(PITCH));
    this.camera.lookAt(this.target);
    // 초점은 조종하는 캐릭터에 맞춘다
    this.focus = found ? (fz - this.camera.position.z) * -Math.cos(PITCH) + (this.camera.position.y - fy - 0.6) * Math.sin(PITCH) : dist;

    // 그림자 범위는 카메라를 따라가되, 한 칸 단위로만 옮겨 그림자가 떨리지 않게 한다
    const sx = Math.round(this.target.x), sz = Math.round(this.target.z) - 5;
    this.sun.target.position.set(sx, 0, sz);
    this.sun.position.set(sx + SUN.x * 2.4, SUN.y * 2.4, sz + SUN.z * 2.4);

    this.fx.update(dt);
  }

  draw(): void {
    this.renderer.info.reset();
    if (this.postOn) this.post.render(this.scene, this.camera, this.focus);
    else this.renderer.render(this.scene, this.camera);
  }

  stats(): { calls: number; triangles: number; fx: number; props: number } {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles, fx: this.fx.count, props: this.props.count + this.propModels.count + this.nature.count };
  }
}
