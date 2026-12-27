// 화면: 스냅샷을 받아 장면을 그린다. 게임 로직은 모른다.

import * as THREE from "three";
import { buildCatalog } from "../art/catalog";
import type { GameMap } from "../sim/map";
import type { EntityState, Snapshot } from "../sim/types";
import { FxLayer, hasFx } from "./fx";
import { Post } from "./post";
import { ActorSprite, PropLayer } from "./sprites";
import { buildTerrain, type Terrain } from "./terrain";
import { FOV, PITCH } from "./view";

interface Actor {
  sprite: ActorSprite;
  prev: EntityState;
  curr: EntityState;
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
  private fx: FxLayer;
  private post: Post;
  private sun: THREE.DirectionalLight;
  private actors = new Map<number, Actor>();
  private target = new THREE.Vector3();
  private hasTarget = false;
  private time = 0;
  private focus = 20;
  private ray = new THREE.Raycaster();
  /** 후처리(흐림, 빛 번짐)를 쓸지. */
  postOn = true;
  /** 렌더 해상도 배율. 1이면 모니터 해상도 그대로. */
  scale = 1;
  /** 한 게임 픽셀이 화면에서 차지하는 픽셀 수(초점 거리 기준). */
  zoom = 3;

  constructor(private canvas: HTMLCanvasElement, private map: GameMap) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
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
    this.scene.add(this.props.mesh);

    const glowing = map.ambient.filter((a) => (a.glow ?? 0) > 0).length;
    this.fx = new FxLayer(glowing + 2);
    this.scene.add(this.fx.group);
    map.ambient.forEach((a, i) => {
      // 불탄 마차의 불길은 마차 그림 바로 뒤에서 올라온다
      const y = this.heightOf(a.x, a.z);
      this.fx.spawn(a.fx, a.x, y, a.z, { lift: a.lift, glow: a.glow, seed: i + 1 });
    });

    this.post = new Post(this.renderer, 4, 4);
    this.resize();
  }

  private heightOf(x: number, z: number): number {
    const tx = clamp(Math.floor(x), 0, this.map.w - 1), tz = clamp(Math.floor(z), 0, this.map.h - 1);
    return this.map.level[tz * this.map.w + tx];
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
        const sprite = new ActorSprite();
        this.scene.add(sprite.mesh);
        this.actors.set(e.id, { sprite, prev: e, curr: e });
      }
    }
    for (const [id, a] of this.actors)
      if (!seen.has(id)) {
        this.scene.remove(a.sprite.mesh);
        this.actors.delete(id);
      }
    for (const ev of s.events) if (ev.kind === "cast" && hasFx(ev.fx)) this.fx.spawn(ev.fx, ev.x, ev.y, ev.z, { glow: 1 });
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
    this.props.time.value = this.time;
    this.terrain.waterTime.value = this.time;

    let fx = 0, fy = 0, fz = 0, found = false;
    for (const [id, a] of this.actors) {
      const x = a.prev.x + (a.curr.x - a.prev.x) * alpha, y = a.prev.y + (a.curr.y - a.prev.y) * alpha, z = a.prev.z + (a.curr.z - a.prev.z) * alpha;
      a.sprite.update(dt, x, y, z, a.curr.facing, a.curr.speed);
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
    return { calls: r.calls, triangles: r.triangles, fx: this.fx.count, props: this.props.count };
  }
}
