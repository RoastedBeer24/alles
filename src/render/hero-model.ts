// 블록형 3D 캐릭터(주인공과 적). Blockbench에서 뽑은 모델을 읽어 세우고, 상태에 맞는 동작을 섞어 튼다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import archerGltf from "../art/model/archer.gltf?raw";
import bossGltf from "../art/model/boss.gltf?raw";
import goblinGltf from "../art/model/goblin.gltf?raw";
import heroGltf from "../art/model/hero.gltf?raw";
import wolfGltf from "../art/model/wolf.gltf?raw";
import { type Look, lookKey, lookOf, PARTS, repaint } from "./looks";
import type { EntityState, Kind } from "../sim/types";
import { bodyStencil, evenLight, lineStencil, loadModel, type Model, nextId, OUTLINE_COLOR, SEEN } from "./models";
import { ORDER } from "./sprites";
import { PITCH, PX } from "./view";

const GHOST_OPACITY = 0.5;
/** 면의 방향에 따른 명암을 얼마나 고르게 펼 것인가 (0: 그대로, 1: 세워 둔 그림과 똑같이). */
const EVEN_LIGHT = 0.6;
const TAN_PITCH = Math.tan(PITCH);
/** 한 걸음 한 바퀴가 제 속도로 도는 이동 속도. 이보다 빠르면 동작도 그만큼 빨라진다. */
const PACE = { walk: 2.2, run: 4.2 };

const SOURCE: Record<Kind, string> = { player: heroGltf, goblin: goblinGltf, archer: archerGltf, wolf: wolfGltf, boss: bossGltf };
const templates = new Map<Kind, Promise<Model>>();
function load(kind: Kind): Promise<Model> {
  let t = templates.get(kind);
  if (!t) templates.set(kind, (t = loadModel(SOURCE[kind]).then(merge)));
  return t;
}

/** 같은 뼈에 딸린 블록들을 하나로 합친다. 여럿이 한 화면에서 싸우면 블록마다 따로 그리는 값이 크다. */
function merge(m: Model): Model {
  const hulls: Model["hulls"] = new Map(), byBone = new Map<THREE.Object3D, THREE.Mesh[]>();
  m.scene.traverse((o) => {
    const mesh = o as THREE.Mesh, bone = o.parent;
    if (mesh.isMesh && bone && !mesh.children.length) byBone.set(bone, [...(byBone.get(bone) ?? []), mesh]);
  });
  for (const [bone, list] of byBone) {
    const join = (pick: (q: THREE.Mesh) => THREE.BufferGeometry) =>
      mergeGeometries(list.map((q) => (q.updateMatrix(), pick(q).clone().applyMatrix4(q.matrix))));
    const body = join((q) => q.geometry);
    hulls.set(body, join((q) => m.hulls.get(q.geometry)!));
    bone.remove(...list);
    bone.add(new THREE.Mesh(body, list[0].material));
  }
  return { ...m, hulls };
}

/** 캐릭터 모델을 다 읽으면 끝난다. */
export const heroReady = (): Promise<unknown> => Promise.all((Object.keys(SOURCE) as Kind[]).map(load));

/** 수면 아래를 물빛에 잠기게 하는 셰이더 조각을 재질에 끼운다. */
function sink(mat: THREE.Material, show: { value: number }, water: { value: number }, waterColor: THREE.Color, foamColor: THREE.Color): void {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uShow = show;
    sh.uniforms.uWater = water;
    sh.uniforms.uWaterCol = { value: waterColor };
    sh.uniforms.uFoamCol = { value: foamColor };
    sh.vertexShader = evenLight(sh.vertexShader, EVEN_LIGHT)
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWorldY = (modelMatrix * vec4(transformed, 1.0)).y;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vWorldY;\nuniform float uWater, uShow;\nuniform vec3 uWaterCol, uFoamCol;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        // 시야에 들고 날 때 픽셀이 흩어지며 나타나고 사라진다
        if (uShow < 1.0 && fract(sin(dot(floor(gl_FragCoord.xy / 3.0), vec2(12.9898, 78.233))) * 43758.5453) >= uShow) discard;
        float under = uWater - vWorldY;
        if (under > ${(PX * 1.2).toFixed(5)}) diffuseColor.rgb = mix(diffuseColor.rgb, uWaterCol, 0.62);
        else if (under > 0.0) diffuseColor.rgb = uFoamCol;`,
      );
  };
}

type Clip = "idle" | "walk" | "run" | "jump" | "fall" | "roll" | "guard" | "draw" | "hurt" | "down" | "attack1" | "attack2" | "attack3" | "attack4" | "attack5" | "stalk" | "cower" | "sneak" | "crouch" | "parry" | "rest" | "cast" | "shove" | "throw" | "carry";
/** 시뮬레이션의 진행(actT)에 맞춰 트는 동작. 그림과 판정이 어긋나지 않는다. */
const DRIVEN = new Set<Clip>(["attack1", "attack2", "attack3", "attack4", "attack5", "hurt", "down", "parry", "cast", "shove", "throw"]);
const ONCE = new Set<Clip>(["jump", "fall", "roll", "draw", ...DRIVEN]);
/** 무기를 뽑거나 넣는 데 걸리는 시간. 그 절반에서 칼이 등과 손을 오간다. */
const DRAW_TIME = 0.4;

export class ActorModel {
  /** 장면에 올리는 것. 모델은 다 읽힌 뒤에 이 안에 들어온다. */
  readonly mesh = new THREE.Group();
  private pivot = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<Clip, THREE.AnimationAction>();
  private weight = new Map<Clip, number>();
  private now: Clip = "idle";
  /** 몸이 보는 방향. 처음에는 카메라 쪽을 본다. */
  private yaw = Math.PI;
  private water = { value: -1e6 };
  /** 보이는 정도 (0..1). */
  private show = { value: 0 };
  private blocks: THREE.Mesh[] = [];
  private ghosts: THREE.Mesh[] = [];
  /** 켜고 끄는 마디 (주인공만). */
  private parts = new Map<string, THREE.Object3D>();
  private arms: THREE.Object3D[] = [];
  /** 표정마다의 얼굴판 (전용 모델만). 한 번에 하나만 보인다. */
  private faces = new Map<string, THREE.Object3D>();
  /** 대화처럼 표정을 정해 줄 때 쓴다. null이면 하는 일을 따라 저절로 바뀐다. */
  mood: string | null = null;
  private blink = 0;
  private look: Look | null = null;
  private lookAs = "";
  private ghost: THREE.MeshLambertMaterial | null = null;
  private base: THREE.Texture | null = null;
  /** 물건을 머리 위로 든 정도. 다리의 동작에 덧댄다. */
  private lift = 0;
  private armed = false;
  private drawing = 0;
  private body: THREE.MeshLambertMaterial | null = null;
  private glow = 0;
  private lean = 0;
  private leanX = 0;
  private leanZ = 0;
  private shiver = 0;

  /** own은 그 인물만의 모델(gltf). 주면 외형 갈아입히기를 하지 않는다. */
  constructor(readonly kind: Kind, waterColor: THREE.Color, foamColor: THREE.Color, private own: string | null = null) {
    this.pivot.rotation.y = this.yaw;
    this.mesh.add(this.pivot);
    void (own ? loadModel(own).then(merge) : load(kind)).then((t) => {
      const id = nextId();
      const body = new THREE.MeshLambertMaterial({ map: t.map, ...bodyStencil(id) });
      const line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(id) });
      // 가려진 부분: 무언가의 뒤에 있는 픽셀만 반투명하게 그린다. 몸보다 먼저 그리므로 제 몸에 가린 부분은 비치지 않고,
      // 스텐실로 한 픽셀에 한 번만 섞어서 팔다리가 겹친 자리가 진해지지 않게 한다.
      const ghost = new THREE.MeshLambertMaterial({
        map: t.map,
        opacity: GHOST_OPACITY,
        blending: THREE.CustomBlending,
        blendSrc: THREE.SrcAlphaFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
        depthFunc: THREE.GreaterDepth,
        depthWrite: false,
        emissive: 0xffffff,
        emissiveMap: t.map,
        emissiveIntensity: 0.3,
        stencilWrite: true,
        stencilRef: SEEN,
        stencilFuncMask: SEEN,
        stencilWriteMask: SEEN,
        stencilFunc: THREE.NotEqualStencilFunc,
        stencilZPass: THREE.ReplaceStencilOp,
      });
      this.body = body;
      sink(body, this.show, this.water, waterColor, foamColor);
      sink(line, this.show, this.water, waterColor, foamColor);
      const root = t.scene.clone(true), blocks: THREE.Mesh[] = [];
      root.traverse((o) => (o as THREE.Mesh).isMesh && blocks.push(o as THREE.Mesh));
      for (const m of blocks) {
        m.material = body;
        m.castShadow = this.show.value > 0.5;
        m.receiveShadow = true;
        m.renderOrder = ORDER.actor;
        const hull = new THREE.Mesh(t.hulls.get(m.geometry), line);
        hull.renderOrder = ORDER.actor + 0.5;
        const g = new THREE.Mesh(m.geometry, ghost);
        g.renderOrder = ORDER.ghost;
        m.add(hull, g);
        this.blocks.push(m);
        this.ghosts.push(g);
      }
      // 주인공은 고른 외형과 장비대로 마디를 켜고 끈다. 무기는 메고 다니다가 전투 상태에서 손에 쥔다.
      if (kind === "player") {
        root.traverse((o) => {
          const n = o.name.replace(/_\d+$/, "");
          if ((o as THREE.Mesh).isMesh) return;
          if (PARTS.has(n)) this.parts.set(n, o);
          if (n.startsWith("face_")) this.faces.set(n.slice(5), o);
          if (n === "armR" || n === "armL") this.arms.push(o);
        });
        this.base = t.map;
        this.ghost = ghost;
      }
      this.pivot.add(root);
      this.mixer = new THREE.AnimationMixer(root);
      for (const clip of t.clips) {
        const name = clip.name as Clip, a = this.mixer.clipAction(clip);
        if (ONCE.has(name)) {
          a.setLoop(THREE.LoopOnce, 1);
          a.clampWhenFinished = true;
        }
        a.play();
        a.setEffectiveWeight(name === "idle" ? 1 : 0);
        this.actions.set(name, a);
        this.weight.set(name, name === "idle" ? 1 : 0);
        if (name === "carry") this.weight.delete(name);
      }
    });
  }

  /** 모델을 다 읽었는가. */
  get ready(): boolean {
    return !!this.mixer;
  }

  /** 화면에 그려진 몸의 방향. */
  get facing(): number {
    return this.yaw;
  }

  /** 맞은 쪽으로 몸이 확 꺾였다가 돌아온다. */
  knock(dx: number, dz: number, power: number): void {
    this.lean = power;
    this.leanX = dx;
    this.leanZ = dz;
  }

  /** 얻어맞아 하얗게 번쩍인다. */
  flash(power = 1): void {
    this.glow = power;
  }

  /** waterY는 그 자리의 수면 높이(물이 없으면 null). ghost면 가려진 몸이 비쳐 보인다. seen이 아니면 흩어져 사라진다. */
  update(dt: number, x: number, y: number, z: number, e: EntityState, waterY: number | null, ghost: boolean, seen = true): void {
    const was = this.show.value, show = Math.max(0, Math.min(1, was + (seen ? dt : -dt) / 0.25));
    this.show.value = show;
    this.mesh.visible = show > 0;
    // 보이지 않으면 동작도 계산하지 않는다
    if (show === 0) return void (this.yaw = e.yaw);
    if (show > 0.5 !== was > 0.5) for (const b of this.blocks) b.castShadow = show > 0.5;
    // 물건 위에 올라섰으면 그 물건의 그림보다 앞에 오도록 카메라 쪽으로 당긴다 (보는 방향을 따라 당기므로 화면에서의 자리는 그대로다)
    this.mesh.position.set(x, y + e.front * TAN_PITCH, z + e.front);
    // 충격: 굳어 있는 동안은 꺾인 채로 떨고, 풀리면 한 번 출렁이며 돌아온다
    if (this.lean > 0.01) {
      if (e.still) this.mesh.position.x += (Math.floor((this.shiver += dt) * 40) % 2 ? 1 : -1) * PX * Math.min(2, 0.6 + this.lean * 1.6);
      else this.lean *= Math.exp(-dt * 11);
      this.mesh.rotation.set(this.leanZ * this.lean * 0.42, 0, -this.leanX * this.lean * 0.42);
      this.mesh.scale.set(1 + this.lean * 0.1, 1 - this.lean * 0.14, 1 + this.lean * 0.1);
    } else if (this.lean) {
      this.lean = 0;
      this.mesh.rotation.set(0, 0, 0);
      this.mesh.scale.setScalar(1);
    }
    this.water.value = waterY !== null && e.act !== "jump" ? waterY : -1e6;

    // 모델의 앞은 -Z다
    let d = e.yaw - this.yaw;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    if (e.lifted) this.yaw = e.yaw;
    else if (e.act !== "down" && e.act !== "prone") this.yaw += d * Math.min(1, dt * (e.act === "roll" || e.act === "attack" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? 40 : 14));
    this.pivot.rotation.y = this.yaw;
    for (const g of this.ghosts) g.visible = ghost && show === 1;
    if (this.body) {
      this.glow = Math.max(0, this.glow - dt * 5);
      // 행동 연쇄 동안은 몸이 달아오른 듯 빛난다
      const heat = e.surge > 0 ? 0.13 + 0.05 * Math.sin(e.surge * 14) : 0;
      this.body.emissive.setRGB(this.glow + heat * 1.6, this.glow + heat * 0.7, this.glow);
    }
    if (!this.mixer) return;
    if (this.kind === "player") this.dress(e);
    if (this.faces.size) this.emote(dt, e);

    const armed = e.mode === "combat" || e.act === "attack" || e.act === "parry";
    if (armed !== this.armed) {
      this.armed = armed;
      this.drawing = e.act !== "none" ? 0 : DRAW_TIME;
      if (this.kind === "player") this.actions.get("draw")?.reset().play();
    }
    if (this.drawing > 0) this.drawing -= dt;
    const held = this.drawing > DRAW_TIME / 2 ? !armed : armed;
    if (this.look) {
      // 두 손이 비어야 할 때(들기, 밀기, 시전)는 무기를 메어 둔다. 지팡이와 막대는 시전에 쓴다.
      const free = e.hold !== null || e.act === "shove" || e.act === "throw", hand = (held || e.act === "down") && !free;
      for (const n of this.look.hand) this.parts.get(n)!.visible = hand;
      for (const n of this.look.back) this.parts.get(n)!.visible = !hand || n === "sheath";
    }

    const still: Clip = this.drawing > 0 && this.actions.has("draw") ? "draw" : e.stunned && this.actions.has("cower") ? "cower" : armed && this.actions.has("guard") ? "guard" : "idle";
    const next: Clip =
      e.act === "attack" ? (`attack${e.blow + 1}` as Clip)
      : e.act === "prone" ? "down"
      : e.act === "aid" ? "rest"
      : e.act === "hurt" || e.act === "down" || e.act === "roll" || e.act === "rest" || e.act === "parry" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? e.act
      : e.act === "jump" ? (e.actT < 0.5 ? "jump" : "fall")
      : e.sneak ? (e.speed > 0.2 ? "sneak" : "crouch")
      : e.speed > 4.5 ? "run" : e.speed > 0.2 ? (armed && this.actions.has("stalk") ? "stalk" : "walk") : still;
    if (next !== this.now) {
      // 한 번만 트는 동작은 처음부터 다시 튼다
      if (this.actions.has(next) && ONCE.has(next) && next !== "draw") this.actions.get(next)?.reset().play();
      this.now = next;
    }
    this.actions.get("walk")!.timeScale = Math.max(0.6, e.speed / PACE.walk);
    if (this.actions.has("stalk")) this.actions.get("stalk")!.timeScale = Math.max(0.6, e.speed / PACE.walk);
    if (this.actions.has("sneak")) this.actions.get("sneak")!.timeScale = Math.max(0.6, e.speed / (PACE.walk * 0.55));
    this.actions.get("run")!.timeScale = Math.max(0.6, e.speed / PACE.run);
    // 동작 사이는 짧게 섞어 넘어간다. 구르기는 곧바로 들어간다.
    const k = Math.min(1, dt / (next === "roll" || (this.weight.get("roll") ?? 0) > 0.5 || e.act === "attack" || e.act === "hurt" || e.act === "parry" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? 0.04 : 0.11));
    if (DRIVEN.has(next)) {
      const a = this.actions.get(next)!;
      a.paused = true;
      a.time = Math.min(1, e.actT) * a.getClip().duration;
    }
    for (const [name, a] of this.actions) {
      if (name === "carry") continue;
      const w = this.weight.get(name)! + ((name === next ? 1 : 0) - this.weight.get(name)!) * k;
      this.weight.set(name, w);
      a.setEffectiveWeight(w);
    }
    // 들기는 팔에만 걸리는 동작이다. 섞는 무게를 크게 주어 걷는 팔짓을 덮는다.
    const carry = this.actions.get("carry");
    if (carry) {
      this.lift += ((e.hold ? 1 : 0) - this.lift) * Math.min(1, dt / 0.08);
      carry.setEffectiveWeight(this.lift * 30);
    }
    this.mixer.update(dt);
  }

  /** 하는 일에 맞는 얼굴을 켠다. 평소와 싸움 중에는 몇 초에 한 번 눈을 깜박인다. */
  private emote(dt: number, e: EntityState): void {
    this.blink = (this.blink + dt) % 3.7;
    let mood = this.mood;
    if (!mood) {
      if (e.act === "down" || e.act === "prone" || e.act === "rest") mood = "blink";
      else if (e.act === "hurt" || e.stunned) mood = "hurt";
      else if (e.act === "attack" || e.act === "shove" || e.act === "throw") mood = "shout";
      else if (e.act === "parry" || e.act === "cast" || e.mode === "combat") mood = "fight";
      else mood = this.blink > 3.55 ? "blink" : "calm";
    }
    for (const [n, o] of this.faces) o.visible = n === mood;
  }

  /** 외형이나 장비가 바뀌었으면 옷을 갈아입힌다. */
  private dress(e: EntityState): void {
    const key = lookKey(e.hero, e.gear);
    if (key === this.lookAs && this.look) return;
    this.lookAs = key;
    const l = (this.look = lookOf(e.hero ?? undefined, e.gear ?? undefined));
    for (const [n, o] of this.parts) o.visible = l.on.has(n);
    if (this.own) {
      for (const o of this.parts.values()) o.visible = true;
      l.hand = ["blade"];
      l.back = ["hilt"];
      this.pivot.scale.setScalar(l.size);
      return;
    }
    const map = repaint(this.base!, l.colors);
    this.body!.map = map;
    this.ghost!.map = this.ghost!.emissiveMap = map;
    this.parts.get("blade")!.scale.set(1, ...l.blade);
    for (const a of this.arms) a.scale.set(l.slim ? 0.86 : 1, 1, l.slim ? 0.86 : 1);
    this.pivot.scale.setScalar(l.size);
  }
}
