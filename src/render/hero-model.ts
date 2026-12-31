// 블록형 3D 캐릭터(주인공과 적). Blockbench에서 뽑은 모델을 읽어 세우고, 상태에 맞는 동작을 섞어 튼다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import archerGltf from "../art/model/archer.gltf?raw";
import bossGltf from "../art/model/boss.gltf?raw";
import archerVetGltf from "../art/model/archer-vet.gltf?raw";
import goblinGltf from "../art/model/goblin.gltf?raw";
import goblinVetGltf from "../art/model/goblin-vet.gltf?raw";
import heroGltf from "../art/model/hero.gltf?raw";
import wolfGltf from "../art/model/wolf.gltf?raw";
import surinaGltf from "../art/model/surina.gltf?raw";
import vistraGltf from "../art/model/vistra.gltf?raw";
import coraGltf from "../art/model/cora.gltf?raw";
import naivaraGltf from "../art/model/naivara.gltf?raw";
import callistaGltf from "../art/model/callista.gltf?raw";
import rowanGltf from "../art/model/rowan.gltf?raw";
import gureumGltf from "../art/model/gureum.gltf?raw";
import roywynGltf from "../art/model/roywyn.gltf?raw";
import westraGltf from "../art/model/westra.gltf?raw";
import kingGltf from "../art/model/king.gltf?raw";
import shamanGltf from "../art/model/shaman.gltf?raw";
import orcGltf from "../art/model/orc.gltf?raw";
import orcVetGltf from "../art/model/orc-vet.gltf?raw";
import hurlerGltf from "../art/model/hurler.gltf?raw";
import chiefGltf from "../art/model/chief.gltf?raw";
import ogreGltf from "../art/model/ogre.gltf?raw";
import wyvernGltf from "../art/model/wyvern.gltf?raw";
import rotheGltf from "../art/model/rothe.gltf?raw";
import sheepGltf from "../art/model/sheep.gltf?raw";
import delverGltf from "../art/model/delver.gltf?raw";
import raiderGltf from "../art/model/raider.gltf?raw";
import rustGltf from "../art/model/rust.gltf?raw";
import volaGltf from "../art/model/vola.gltf?raw";
import owlbearGltf from "../art/model/owlbear.gltf?raw";
import skeletonGltf from "../art/model/skeleton.gltf?raw";
import nothicGltf from "../art/model/nothic.gltf?raw";
import horseGltf from "../art/model/horse.gltf?raw";
import ashenGltf from "../art/model/ashen.gltf?raw";
import blightGltf from "../art/model/blight.gltf?raw";
import drakeGltf from "../art/model/drake.gltf?raw";
import stagGltf from "../art/model/stag.gltf?raw";
import reshanaGltf from "../art/model/reshana.gltf?raw";
import tallisGltf from "../art/model/tallis.gltf?raw";
import { clothed } from "../sim/guise";
import { type Look, lookKey, lookOf, repaint } from "./looks";
import { CLASSES } from "../sim/classes";
import { DEFAULT_HERO } from "../sim/hero";
import { ITEMS } from "../sim/items";
import type { EntityState, Kind } from "../sim/types";
import type { Npc } from "../story/types";
import { GHOST_LAYER } from "./ghosts";
import { Feet } from "./feet";
import { bodyStencil, evenLight, lineStencil, loadModel, type Model, nextId, OUTLINE_COLOR } from "./models";
import { ORDER } from "./sprites";
import { PITCH, PX } from "./view";
import { bake, fringe, openWardrobe, PaintedFace, plain, pose, type Wardrobe } from "./wardrobe";

/** 면의 방향에 따른 명암을 얼마나 고르게 펼 것인가 (0: 그대로, 1: 세워 둔 그림과 똑같이). */
const EVEN_LIGHT = 0.6;
const TAN_PITCH = Math.tan(PITCH);
/** 한 걸음 한 바퀴가 제 속도로 도는 이동 속도. 이보다 빠르면 동작도 그만큼 빨라진다. */
const PACE = { walk: 2.2, run: 4.2 };
const STILL = new THREE.Quaternion(), TURN_Q = new THREE.Quaternion(), TURN_E = new THREE.Euler();

const SOURCE: Record<Kind, string> = { player: heroGltf, goblin: goblinGltf, archer: archerGltf, wolf: wolfGltf, boss: bossGltf, king: kingGltf, shaman: shamanGltf, owlbear: owlbearGltf, skeleton: skeletonGltf, nothic: nothicGltf, horse: horseGltf, ashen: ashenGltf, blight: blightGltf, drake: drakeGltf, stag: stagGltf, orc: orcGltf, hurler: hurlerGltf, chief: chiefGltf, ogre: ogreGltf, wyvern: wyvernGltf, rothe: rotheGltf, sheep: sheepGltf, delver: delverGltf, raider: raiderGltf, rust: rustGltf };
/** 레벨이 이만큼 되는 고블린은 투구와 쇠판을 갖춘 모습이다. 멀리서도 어느 쪽인지 보여야 한다. */
const VETERAN: Partial<Record<Kind, [level: number, source: string]>> = { goblin: [4, goblinVetGltf], archer: [4, archerVetGltf], orc: [6, orcVetGltf] };
/** 제 모델이 따로 있는 인물. 외형은 갈아입지 않고, 무기만 바꿔 든다. */
export const PERSONAL: Partial<Record<Npc, string>> = { surina: surinaGltf, vistra: vistraGltf, cora: coraGltf, naivara: naivaraGltf, callista: callistaGltf, rowan: rowanGltf, gureum: gureumGltf, roywyn: roywynGltf, westra: westraGltf, tallis: tallisGltf, reshana: reshanaGltf, vola: volaGltf };
const templates = new Map<string, Promise<Model>>();
function load(source: string): Promise<Model> {
  let t = templates.get(source);
  if (!t) templates.set(source, (t = loadModel(source).then(merge)));
  return t;
}
let wardrobe: Promise<Wardrobe> | null = null;
/** 주인공의 부품. 전용 모델이 다른 무기를 들 때도 여기서 꺼낸다. */
const openHero = (): Promise<Wardrobe> => (wardrobe ??= load(heroGltf).then(openWardrobe));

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
export const heroReady = (): Promise<unknown> => Promise.all([openHero(), ...[...Object.values(SOURCE), ...Object.values(VETERAN).map((v) => v[1]), ...Object.values(PERSONAL)].map(load)]);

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
        if (under > ${(PX * 1.2).toFixed(5)}) diffuseColor.rgb = mix(diffuseColor.rgb, uWaterCol, 0.16);
        else if (under > 0.0) diffuseColor.rgb = uFoamCol;`,
      );
  };
}

type Clip = "soar" | "kneel" | "idle" | "walk" | "run" | "jump" | "fall" | "roll" | "guard" | "draw" | "hurt" | "down" | "attack1" | "attack2" | "attack3" | "attack4" | "attack5" | "stalk" | "cower" | "sneak" | "crouch" | "parry" | "rest" | "sleep" | "cast" | "shove" | "throw" | "carry";
/** 시뮬레이션의 진행(actT)에 맞춰 트는 동작. 그림과 판정이 어긋나지 않는다. */
const DRIVEN = new Set<Clip>(["attack1", "attack2", "attack3", "attack4", "attack5", "hurt", "down", "parry", "cast", "shove", "throw"]);
const ONCE = new Set<Clip>(["jump", "fall", "roll", "draw", ...DRIVEN]);
/** 발로 땅을 딛고 있지 않은 동작. */
const AFLOAT = new Set<Clip>(["soar", "kneel", "jump", "fall", "roll", "down", "rest", "sleep"]);
/** 무기를 뽑거나 넣는 데 걸리는 시간. 그 절반에서 칼이 등과 손을 오간다. */
const DRAW_TIME = 0.4;
/** 모델의 골반 높이와 몸을 굴리는 축의 높이 (src/art/model/hero.ts). */
const HIPS = 12.4, TUMBLE = 15;

interface Mats { body: THREE.MeshLambertMaterial; ghost: THREE.MeshLambertMaterial }

export class ActorModel {
  /** 장면에 올리는 것. 모델은 다 읽힌 뒤에 이 안에 들어온다. */
  readonly mesh = new THREE.Group();
  private pivot = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private fresh = true;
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
  /** 주인공과 동료: 관절, 관절의 본래 자리, 옷장. */
  private joints = new Map<string, THREE.Object3D>();
  private rest = new Map<string, THREE.Vector3>();
  private feet: Feet | null = null;
  private top = 0;
  private closet: Wardrobe | null = null;
  /** 입고 있는 것 (다시 입을 때 벗는다). */
  private worn: THREE.Mesh[] = [];
  /** 손에 쥔 것과 메고 있는 것. 한쪽만 보인다. */
  private inHand: THREE.Object3D[] = [];
  private onBack: THREE.Object3D[] = [];
  private face: PaintedFace | null = null;
  private clothes: Mats | null = null;
  private visage: Mats | null = null;
  /** 다리가 사람보다 얼마나 긴가. 앉거나 눕는 동작의 높이를 여기에 맞춘다. */
  private legs = 1;
  private id = nextId();
  private line: THREE.MeshBasicMaterial | null = null;
  /** 표정마다의 얼굴판 (전용 모델만). 한 번에 하나만 보인다. */
  private faces = new Map<string, THREE.Object3D>();
  /** 대화처럼 표정을 정해 줄 때 쓴다. null이면 하는 일을 따라 저절로 바뀐다. */
  mood: string | null = null;
  private blink = 0;
  /** 바라보는 자리 (화면이 정해 준다). 고개만 돌리고, 등 뒤로는 돌리지 않는다. */
  gaze: { x: number; y: number; z: number } | null = null;
  private turnY = 0;
  private turnX = 0;
  private heed = 0;
  /** 제자리에서 돌아서느라 발을 옮기는 중. */
  private pacing = 0;
  private look: Look | null = null;
  private lookAs = "";
  private gone = false;
  /** 물건을 머리 위로 든 정도. 다리의 동작에 덧댄다. */
  private lift = 0;
  /** 외곽선을 함께 그린다. 바짝 당겨 그릴 때는 너무 굵어서 끄고 따로 두른다. */
  lined = true;
  private armed = false;
  private drawing = 0;
  /** 번쩍임과 달아오름의 빛. */
  private heat = new THREE.Color(0);
  private glow = 0;
  private lean = 0;
  /** 무게가 쏠린 정도와, 그것을 재는 데 쓰는 지난 자리와 고른 빠르기. */
  private swayX = 0;
  private swayZ = 0;
  private atX = 1e9;
  private atY = 0;
  private atZ = 0;
  private goX = 0;
  private goZ = 0;
  /** 떨어지던 빠르기와, 내려앉아 접힌 정도. */
  private sink = 0;
  private sag = 0;
  private wasAir = false;
  private leanX = 0;
  private leanZ = 0;
  private shiver = 0;

  /** own은 그 인물만의 모델(gltf). 주면 외형 갈아입히기를 하지 않는다. */
  constructor(readonly kind: Kind, private waterColor: THREE.Color, private foamColor: THREE.Color, private own: string | null = null, level = 1) {
    this.pivot.rotation.y = this.yaw;
    this.mesh.add(this.pivot);
    void Promise.all([load(own ?? (VETERAN[kind] && level >= VETERAN[kind]![0] ? VETERAN[kind]![1] : SOURCE[kind])), kind === "player" ? openHero() : null]).then(([t, closet]) => {
      if (this.gone) return;
      this.closet = closet;
      this.line = new THREE.MeshBasicMaterial({ color: OUTLINE_COLOR, ...lineStencil(this.id) });
      sink(this.line, this.show, this.water, waterColor, foamColor);
      const root = (closet && !own ? closet.bones : t.scene).clone(true), blocks: THREE.Mesh[] = [];
      root.traverse((o) => (o as THREE.Mesh).isMesh && blocks.push(o as THREE.Mesh));
      if (blocks.length) {
        const mats = this.materials(t.map);
        for (const m of blocks) this.fit(m, t.hulls.get(m.geometry)!, mats);
      }
      root.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) return;
        const n = plain(o);
        this.joints.set(n, o);
        if (n.startsWith("face_")) this.faces.set(n.slice(5), o);
      });
      if (!closet) for (const o of this.faces.values()) o.visible = false;
      const bones = new Map<string, THREE.Object3D>();
      root.traverse((o) => { if (!(o as THREE.Mesh).isMesh) bones.set(plain(o), o); });
      this.feet = new Feet(bones.get("root") ?? root, (n) => bones.get(n));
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
      // 사람마다 숨과 눈 깜박임의 때가 다르다. 모두 한꺼번에 움직이면 인형처럼 보인다
      const own_ = (this.id * 0.618034) % 1;
      for (const [name, a] of this.actions) if (!ONCE.has(name) && !DRIVEN.has(name)) a.time = own_ * a.getClip().duration;
      this.actions.get("idle")?.setEffectiveTimeScale(0.88 + own_ * 0.24);
      this.blink = own_ * 3.7;
    });
  }

  /** 몸과 가려진 몸의 재질 한 벌. 번쩍임은 모든 벌이 함께 쓴다. */
  private materials(map: THREE.Texture, cut = false): Mats {
    const alphaTest = cut ? 0.5 : 0, body = new THREE.MeshLambertMaterial({ map, alphaTest, ...bodyStencil(this.id) });
    // 가려진 부분을 비출 때 쓴다 (ghosts.ts)
    const ghost = new THREE.MeshLambertMaterial({ map, alphaTest: cut ? 0.25 : 0, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.3 });
    body.emissive = this.heat;
    sink(body, this.show, this.water, this.waterColor, this.foamColor);
    return { body, ghost };
  }

  /** 있던 재질의 그림만 바꾼다. 새로 만들면 셰이더를 다시 엮느라 화면이 끊긴다. */
  private recolor(old: Mats | null, map: THREE.Texture, cut = false): Mats {
    if (!old) return this.materials(map, cut);
    old.body.map = old.ghost.map = old.ghost.emissiveMap = map;
    return old;
  }

  /** 덩어리 하나를 몸으로 삼는다: 재질을 입히고 외곽선과 비침을 딸린다. */
  private fit(m: THREE.Mesh, hull: THREE.BufferGeometry | null, mats: Mats): void {
    m.material = mats.body;
    m.castShadow = this.show.value > 0.5;
    m.receiveShadow = true;
    m.renderOrder = ORDER.actor;
    const g = new THREE.Mesh(m.geometry, mats.ghost);
    g.layers.set(GHOST_LAYER);
    m.add(g);
    if (hull) {
      const h = new THREE.Mesh(hull, this.line!);
      h.renderOrder = ORDER.actor + 0.5;
      h.visible = this.lined;
      m.add(h);
    }
    this.blocks.push(m);
    this.ghosts.push(g);
  }

  /** 발에서 머리 가운데까지의 높이. 얼굴을 가까이 볼 때 카메라가 쓴다. */
  get headAt(): number {
    const h = this.joints.get("head");
    return h ? h.getWorldPosition(new THREE.Vector3()).y - this.mesh.getWorldPosition(new THREE.Vector3()).y + 0.17 : 0.8;
  }

  /** 발에서 정수리(뿔과 모자까지)의 높이. 머리 위에 띄우는 이름표가 쓴다. 한 번 재면 옷을 갈아입을 때까지 그대로 쓴다. */
  get crown(): number {
    if (this.top) return this.top;
    const h = this.joints.get("head");
    if (!h || !this.mesh.visible) return 1.2;
    h.updateWorldMatrix(true, true);
    const box = new THREE.Box3(), part = new THREE.Box3();
    h.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || !m.visible || !m.parent?.visible) return;
      m.geometry.boundingBox ?? m.geometry.computeBoundingBox();
      box.union(part.copy(m.geometry.boundingBox!).applyMatrix4(m.matrixWorld));
    });
    return box.isEmpty() ? 1.2 : (this.top = box.max.y - this.mesh.getWorldPosition(new THREE.Vector3()).y);
  }

  private casts = false;

  /** 몸에 붙은 것 하나를 보이거나 감춘다 (와이번의 날개에 박힌 창끝). */
  part(name: string, on: boolean): void {
    const o = this.joints.get(name);
    if (o) o.visible = on;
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

  /** 몸의 무게: 뛰어나갈 때는 앞으로, 멈춰 설 때는 뒤로, 돌아설 때는 안쪽으로 기울고, 뛰어내리면 무릎이 접힌다. */
  private sway(dt: number, x: number, y: number, z: number, e: EntityState): void {
    const still = dt <= 0 || e.lifted || e.still || e.hp <= 0 || e.act === "climb" || e.act === "roll" || e.act === "prone" || e.act === "down", air = e.act === "jump" || e.act === "soar";
    const dx = x - this.atX, dy = y - this.atY, dz = z - this.atZ, jump = Math.hypot(dx, dz) > 1.5;
    (this.atX = x), (this.atY = y), (this.atZ = z);
    if (dt <= 0) return;
    const vx = jump ? 0 : dx / dt, vz = jump ? 0 : dz / dt, k = 1 - Math.exp(-dt * 7);
    this.goX += (vx - this.goX) * k;
    this.goZ += (vz - this.goZ) * k;
    let ax = still || jump ? 0 : (vx - this.goX) * 0.045, az = still || jump ? 0 : (vz - this.goZ) * 0.045;
    const l = Math.hypot(ax, az), top = 0.15;
    if (l > top) (ax *= top / l), (az *= top / l);
    const s = 1 - Math.exp(-dt * 16);
    this.swayX += (ax - this.swayX) * s;
    this.swayZ += (az - this.swayZ) * s;
    if (air) this.sink = Math.max(0, -dy / dt);
    else if (this.wasAir && !still) this.sag = Math.min(1, this.sink / 7);
    this.wasAir = air;
    this.sag *= Math.exp(-dt * 11);
    if (this.sag < 0.01) this.sag = 0;
  }

  /** 얻어맞아 하얗게 번쩍인다. */
  flash(power = 1): void {
    this.glow = power;
  }

  /** 가려지면 비쳐 보이는가. */
  get shining(): boolean {
    return this.mesh.visible && !!this.ghosts[0]?.visible;
  }

  /** waterY는 그 자리의 수면 높이(물이 없으면 null). ghost면 가려진 몸이 비쳐 보인다. seen이 아니면 흩어져 사라진다. */
  update(dt: number, x: number, y: number, z: number, e: EntityState, waterY: number | null, ghost: boolean, seen = true): void {
    const was = this.show.value, show = Math.max(0, Math.min(1, was + (seen ? dt : -dt) / 0.25));
    this.show.value = show;
    this.mesh.visible = show > 0;
    // 보이지 않으면 동작도 계산하지 않는다
    if (show === 0) return void (this.yaw = e.yaw);
    // 나는 동안의 그림자는 몸 바로 밑에 따로 깐다 (shade.ts)
    const casts = show > 0.5 && e.act !== "soar";
    if (casts !== this.casts) for (const b of this.blocks) b.castShadow = casts;
    this.casts = casts;
    // 물건 위에 올라섰으면 그 물건의 그림보다 앞에 오도록 카메라 쪽으로 당긴다 (보는 방향을 따라 당기므로 화면에서의 자리는 그대로다)
    this.mesh.position.set(x, y + e.front * TAN_PITCH, z + e.front);
    this.sway(dt, x, y, z, e);
    // 충격: 굳어 있는 동안은 꺾인 채로 떨고, 풀리면 한 번 출렁이며 돌아온다
    if (this.lean > 0.01) {
      if (e.still) this.mesh.position.x += (Math.floor((this.shiver += dt) * 40) % 2 ? 1 : -1) * PX * Math.min(2, 0.6 + this.lean * 1.6);
      else this.lean *= Math.exp(-dt * 11);
    } else this.lean = 0;
    const sag = this.lean + this.sag * 0.75;
    this.mesh.rotation.set(this.leanZ * this.lean * 0.42 + this.swayZ, 0, -this.leanX * this.lean * 0.42 - this.swayX);
    this.mesh.scale.set(1 + sag * 0.1, 1 - sag * 0.14, 1 + sag * 0.1);
    this.water.value = waterY !== null && e.act !== "jump" && e.act !== "soar" ? waterY : -1e6;

    // 모델의 앞은 -Z다
    let d = e.yaw - this.yaw;
    d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI;
    if (e.lifted || this.fresh) this.yaw = e.yaw;
    else if (e.act !== "down" && e.act !== "prone") this.yaw += d * Math.min(1, dt * (e.act === "roll" || e.act === "attack" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? 40 : e.npc && e.speed < 0.2 && e.mode !== "combat" ? 5 : 14));
    // 선 채로 크게 돌아설 때는 발을 옮겨 딛는다
    const about = e.act === "none" && e.speed <= 0.2 && !this.fresh && !e.sneak && !e.lifted;
    this.pacing = about && Math.abs(d) > 0.45 ? 0.16 : Math.max(0, this.pacing - dt);
    this.pivot.rotation.y = this.yaw;
    for (const g of this.ghosts) g.visible = ghost && show === 1;
    this.glow = Math.max(0, this.glow - dt * 5);
    // 행동 연쇄 동안은 몸이 달아오른 듯 빛난다
    const heat = e.surge > 0 ? 0.13 + 0.05 * Math.sin(e.surge * 14) : 0;
    this.heat.setRGB(this.glow + heat * 1.6, this.glow + heat * 0.7, this.glow);
    if (!this.mixer) return;
    if (this.kind === "player") this.dress(e);
    if (this.faces.size || this.face) this.emote(dt, e);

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
      const free = e.hold !== null || e.act === "shove" || e.act === "throw" || e.act === "climb", hand = (held || (e.act === "down" && e.lot !== "tied")) && !free && e.act !== "kneel";
      for (const o of this.inHand) o.visible = hand;
      for (const o of this.onBack) o.visible = !hand && e.act !== "sleep" && !e.lot;
    }

    const still: Clip = this.drawing > 0 && this.actions.has("draw") ? "draw" : (e.stunned || e.act === "kneel") && this.actions.has("cower") ? "cower" : armed && this.actions.has("guard") ? "guard" : "idle";
    const wish: Clip =
      e.act === "attack" ? (`attack${e.blow + 1}` as Clip)
      : e.act === "prone" ? "down"
      : e.act === "aid" || e.act === "work" ? "rest"
      : e.act === "sleep" ? (this.actions.has("sleep") ? "sleep" : "down")
      : e.act === "hurt" || e.act === "down" || e.act === "roll" || e.act === "rest" || e.act === "parry" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? e.act
      : e.act === "kneel" ? (this.actions.has("kneel") ? "kneel" : this.actions.has("cower") ? "cower" : "rest")
      : e.act === "soar" ? (this.actions.has("soar") ? "soar" : "jump")
      : e.act === "jump" ? (e.actT < 0.5 ? "jump" : "fall")
      : e.sneak ? (e.speed > 0.2 ? "sneak" : "crouch")
      : e.speed > 4.5 ? "run" : e.speed > 0.2 ? (armed && this.actions.has("stalk") ? "stalk" : "walk") : this.pacing > 0 && about ? (armed && this.actions.has("stalk") ? "stalk" : "walk") : still;
    // 짐승에게는 없는 동작이 있다 (주문, 밀기). 비슷한 것으로 갈음한다
    const next: Clip = this.actions.has(wish) ? wish : e.act === "attack" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? "attack1" : still;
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
    // 처음 나타날 때는 섞지 않는다. 이어서 할 때 쓰러져 있던 적이 서 있다가 눕지 않게 한다.
    const k = this.fresh ? 1 : Math.min(1, dt / (next === "roll" || (this.weight.get("roll") ?? 0) > 0.5 || e.act === "attack" || e.act === "hurt" || e.act === "parry" || e.act === "cast" || e.act === "shove" || e.act === "throw" ? 0.04 : 0.11));
    this.fresh = false;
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
    this.feet?.release();
    for (const [o, q] of this.gripped) o.quaternion.copy(q);
    this.gripped.clear();
    this.mixer.update(dt);
    this.hang(dt, e);
    this.regard(dt, e, x, y, z);
    // 앉고 눕고 숙이는 높이는 다리 길이를 따른다
    const root = this.joints.get("root"), hips = this.joints.get("tumble");
    if (root && hips && this.closet && !this.own) root.position.y = (HIPS * PX + hips.position.y - TUMBLE * PX) * (this.legs - 1);
    if (e.act !== "jump" && this.grip < 0.05 && !e.lifted && !AFLOAT.has(next)) this.feet?.plant();
  }

  /** 줄이나 벽에 매달린 정도와, 매달리느라 고친 관절의 본래 각도. */
  private grip = 0;
  private gripped = new Map<THREE.Object3D, THREE.Quaternion>();

  /** 밧줄과 바위턱을 오르내린다: 두 손을 번갈아 위로 뻗고, 반대쪽 무릎을 끌어 올린다. 모든 모델이 같은 관절 이름을 쓴다. */
  private hang(dt: number, e: EntityState): void {
    // 적의 무기는 손에 붙어 있으므로 매달린 동안만 감춘다
    const blade = this.kind === "player" ? undefined : this.joints.get("blade");
    if (blade && (e.act === "climb" || this.grip > 0.02)) blade.visible = e.act !== "climb";
    this.grip += ((e.act === "climb" ? 1 : 0) - this.grip) * Math.min(1, dt / 0.07);
    if (this.grip < 0.02) return;
    const a = Math.sin(e.actT * Math.PI * 2), pose: Record<string, [number, number, number]> = {
      armR: [138 + 30 * a, 0, -4], armL: [138 - 30 * a, 0, 4], foreR: [26 - 22 * a, 0, 0], foreL: [26 + 22 * a, 0, 0],
      legR: [40 - 26 * a, 0, 4], legL: [40 + 26 * a, 0, -4], shinR: [-58 + 34 * a, 0, 0], shinL: [-58 - 34 * a, 0, 0],
      body: [-7, 0, 4 * a], head: [20, 0, -3 * a],
    };
    for (const n in pose) {
      const o = this.joints.get(n), [x, y, z] = pose[n];
      if (!o) continue;
      this.gripped.set(o, o.quaternion.clone());
      o.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler((x * Math.PI) / 180, (y * Math.PI) / 180, (z * Math.PI) / 180, "ZYX")), this.grip);
    }
  }

  /** 보는 자리로 고개를 돌린다. 동작이 하던 고갯짓은 그만큼 잦아든다. */
  private regard(dt: number, e: EntityState, x: number, y: number, z: number): void {
    const h = this.joints.get("head"), g = this.gaze;
    if (!h) return;
    let to = 0, ty = 0, tx = 0;
    if (g && (e.act === "none" || e.act === "rest" || e.act === "kneel")) {
      const dx = g.x - x, dz = g.z - z, far = Math.hypot(dx, dz);
      let a = Math.atan2(-dx, -dz) - this.yaw;
      a -= Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
      if (far > 0.3 && Math.abs(a) < 1.95) {
        to = 1;
        ty = Math.max(-1.05, Math.min(1.05, a));
        tx = Math.max(-0.4, Math.min(0.45, Math.atan2(g.y - (y + this.headRest), far)));
      }
    }
    const k = 1 - Math.exp(-dt * 7);
    this.heed += (to - this.heed) * k;
    this.turnY += (ty - this.turnY) * k;
    this.turnX += (tx - this.turnX) * k;
    if (this.heed < 0.01) return;
    if (!this.gripped.has(h)) this.gripped.set(h, h.quaternion.clone());
    h.quaternion.slerp(STILL, this.heed * 0.7).premultiply(TURN_Q.setFromEuler(TURN_E.set(this.turnX, this.turnY, 0, "YXZ")));
  }

  private headAt_ = 0;
  /** 서 있을 때의 눈높이. 한 번만 잰다. */
  private get headRest(): number {
    return this.headAt_ || (this.headAt_ = this.headAt);
  }

  /** 하는 일에 맞는 얼굴을 켠다. 평소와 싸움 중에는 몇 초에 한 번 눈을 깜박인다. */
  private emote(dt: number, e: EntityState): void {
    this.blink = (this.blink + dt) % 3.7;
    if (this.kind !== "player") return this.scowl(e);
    let mood = this.mood;
    if (!mood) {
      if (e.act === "down" || e.act === "sleep" || e.act === "prone" || (e.act === "rest" && e.actT > 0.015)) mood = "blink";
      else if (e.act === "hurt" || e.stunned) mood = "hurt";
      else if (e.act === "attack" || e.act === "shove" || e.act === "throw") mood = "shout";
      else if (e.act === "parry" || e.act === "cast" || e.mode === "combat") mood = "fight";
      else mood = this.blink > 3.55 ? "blink" : "calm";
    }
    this.face?.show(mood);
    for (const [n, o] of this.faces) o.visible = n === mood;
  }

  /** 적과 짐승: 그려 둔 얼굴 위에 눈꺼풀과 벌린 입만 덧댄다 (src/art/model/scowl.ts). 아무것도 켜지 않으면 평소의 얼굴이다. */
  private scowl(e: EntityState): void {
    const say = this.mood, shut = this.blink > 3.55;
    const now =
      say ? ({ blink: "shut", hurt: "hurt", sad: "weak", shout: "roar", laugh: "roar", surprise: "roar" } as Record<string, string>)[say] ?? (shut ? "shut" : "")
      : e.act === "down" || e.act === "sleep" ? "shut"
      : e.act === "hurt" || e.act === "prone" || e.stunned ? "hurt"
      : e.act === "attack" || e.act === "shove" || e.act === "throw" ? "roar"
      : shut && e.act !== "cast" ? "shut"
      : e.hp < e.maxHp * 0.3 ? "weak"
      : "";
    for (const [n, o] of this.faces) o.visible = n === now;
  }

  /** 입었던 것을 벗는다. 옷은 이 사람만의 것이라 그 자리에서 버린다. */
  private strip(): void {
    for (const m of this.worn) {
      m.removeFromParent();
      this.blocks = this.blocks.filter((b) => b !== m);
      this.ghosts = this.ghosts.filter((g) => !m.children.includes(g));
      if (m.name !== "face") m.geometry.dispose();
      for (const c of m.children) if ((c as THREE.Mesh).geometry !== m.geometry) (c as THREE.Mesh).geometry.dispose();
    }
    this.worn = [];
  }

  /** 다시 쓰지 않는다. 함께 쓰는 모델과 옷장은 두고, 이 사람만의 것을 버린다. 재질은 버리지 않는다: 마지막 하나를 버리면 셰이더까지 지워져 다음 맵에서 다시 엮는다. */
  dispose(): void {
    this.mesh.removeFromParent();
    this.mixer?.stopAllAction();
    this.strip();
    this.face?.dispose();
    this.face = null;
    this.gone = true;
  }

  /** 외형이나 장비가 바뀌었으면 옷을 갈아입힌다. */
  private dress(e: EntityState): void {
    const hero = e.hero && e.guise ? clothed(e.hero, e.guise) : e.hero, key = lookKey(hero, e.gear);
    if (key === this.lookAs && this.look) return;
    this.lookAs = key;
    this.top = 0;
    const l = (this.look = lookOf(hero ?? undefined, e.gear ?? undefined)), closet = this.closet!;
    this.strip();
    const mats = (this.clothes = this.recolor(this.clothes, repaint(closet.map, l.colors)));
    const wear = (names: Iterable<string>, at: (joint: string) => THREE.Object3D): THREE.Mesh[] =>
      [...bake(closet, names, l.frame, l.blade)].map(([joint, g]) => {
        const m = new THREE.Mesh(g.body);
        this.fit(m, g.hull, mats);
        this.worn.push(m);
        at(joint).add(m);
        return m;
      });
    if (this.own) {
      // 제 무기는 제 모델에 달린 것을 쓰고, 다른 무기는 옷장에서 꺼내 같은 손에 쥐여 준다
      const joint = (n: string) => this.joints.get(n), own = CLASSES[(e.hero ?? DEFAULT_HERO).cls].gear.weapon, model = ITEMS[own].weapon!.model;
      // 활은 제 모델에 없으므로 늘 옷장에서 꺼낸다
      const mine = !e.hero || (model !== "bow" && ITEMS[e.gear?.weapon ?? "fists"].weapon?.model === model);
      const set = (n: string, on: boolean) => joint(n)?.children.forEach((c) => (c as THREE.Mesh).isMesh && (c.visible = on));
      for (const n of ["blade", "hilt", "sheath"]) set(n, mine);
      this.inHand = [joint("blade")!];
      this.onBack = [joint("hilt")!];
      l.frame = { ...l.frame, chest: 1, torso: 1, armW: 1, arm: 1 };
      if (!mine) {
        const grip = new THREE.Vector3(-5.2, 13.1, 0).sub(new THREE.Vector3(-5.2, 17.3, 0.3)).multiplyScalar(PX);
        const got = wear(l.hand, (n) => (n === "bow" ? joint("foreL")! : joint("blade")!));
        if (l.hand[0] === "long_bow") got[0].position.copy(grip), this.inHand.push(got[0]);
        if (joint("body")) this.onBack.push(...wear(l.back, () => joint("body")!));
      }
      this.pivot.scale.setScalar(l.frame.size);
      return;
    }
    pose(this.joints, this.rest, l.frame);
    this.legs = l.frame.leg;
    wear([...l.on], (n) => this.joints.get(n)!);
    this.inHand = wear(l.hand, (n) => this.joints.get(n)!);
    this.onBack = wear(l.back, (n) => this.joints.get(n)!);
    this.face?.dispose();
    this.face = new PaintedFace({ ...l.face, shadow: fringe(closet, l.on) }, l.frame.head);
    const face = new THREE.Mesh(this.face.shape);
    face.name = "face";
    this.fit(face, null, (this.visage = this.recolor(this.visage, this.face.map, true)));
    face.castShadow = false;
    this.worn.push(face);
    this.joints.get("head")!.add(face);
    this.pivot.scale.setScalar(l.frame.size);
    this.feet?.measure();
  }
}
