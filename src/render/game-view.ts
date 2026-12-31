// 화면: 스냅샷을 받아 장면을 그린다. 게임 로직은 모른다.

import * as THREE from "three";
import { buildCatalog } from "../art/catalog";
import { footing } from "../sim/deck";
import { heightAt, houseAt, solidTop, waterDepth, type GameMap, type Solid } from "../sim/map";
import { PROP_RADIUS } from "../sim/world";
import { formOf, SKILLS } from "../sim/classes";
import { ITEMS, sheetOf } from "../sim/items";
import { HAND } from "../sim/things";
import { eyeOf, isBig, lockOf, STATS, THROW, SPLASH } from "../sim/rules";
import type { DmgType } from "../sim/classes";
import type { EntityState, Kind, ShotState, SimEvent, Snapshot, ThingState, DropState } from "../sim/types";
import { FxLayer, hasFx } from "./fx";
import { Busts } from "./busts";
import { Debris } from "./debris";
import { Post } from "./post";
import { GHOST_LAYER, Ghosts } from "./ghosts";
import { ActorModel, PERSONAL } from "./hero-model";
import { Portraits } from "./portrait";
import type { Mood } from "../story/types";
import type { AimPlan } from "../sim/aim";
import { Shade } from "./shade";
import { GroundLayer } from "./ground";
import { LooseModels, PEEK } from "./prop-models";
import { ABOVE, SUN } from "./nature-models";
import { Site } from "./site";
import { Marks } from "./marks";
import { SHAKE_RATE, windTime } from "./wind";
import { WATER, waterLight } from "./water";
import { FOV, PITCH } from "./view";

interface Actor {
  sprite: ActorModel;
  prev: EntityState;
  curr: EntityState;
  /** 물속을 걸을 때 다음 물둘레가 퍼질 때까지 남은 시간. */
  wade: number;
  /** 덤불을 헤칠 때 다음 부스럭거림까지 남은 시간. */
  rustle: number;
  /** 화면에 그려진 자리. */
  x: number;
  y: number;
  z: number;
  /** 조종하는 캐릭터의 눈에 보이는가. */
  seen: boolean;
  /** 보는 사람이 들어가지 않은 집 안에 있다. 벽 너머로 이름표만 떠 보이므로 감춘다. */
  tucked: boolean;
  /** 바라보는 사람. */
  regards: number | null;
  /** 마지막으로 무기가 반짝인 순간의 상태. */
  glint: EntityState | null;
  /** 시야를 보여 주는 선 (C 키). */
  cone: THREE.LineLoop;
}

/** 맞았을 때 튀는 조각의 색. */
const CHIPS: Record<Kind, string[]> = { player: ["#8e1f22", "#c23a34", "#3f6ea0"], goblin: ["#7a1c1c", "#b0302a", "#b9a234"], archer: ["#7a1c1c", "#b0302a", "#5c4478"], wolf: ["#7a1c1c", "#b0302a", "#85838a"], boss: ["#7a1c1c", "#b0302a", "#aeb1bd"], king: ["#7a1c1c", "#b0302a", "#8a5a34"], shaman: ["#7a1c1c", "#b0302a", "#6a8a5a"], owlbear: ["#7a1c1c", "#b0302a", "#8a7a64"], skeleton: ["#e0d2b0", "#b8a88c", "#84756a"], nothic: ["#5c2a5c", "#8a4a7a", "#847c96"], horse: ["#7a1c1c", "#b0302a", "#7c4630"], ashen: ["#dcd4ce", "#8c858a", "#f0a050"], blight: ["#8a34a0", "#5e4440", "#a39c80"], drake: ["#4c1c3c", "#8a2a4a", "#349058"], stag: ["#7a1c1c", "#b0302a", "#8a5c3a"],
  orc: ["#5c1a1c", "#96282a", "#7c8468"], hurler: ["#5c1a1c", "#96282a", "#8a6c48"], chief: ["#5c1a1c", "#96282a", "#a88a58"], ogre: ["#7a1c1c", "#b0302a", "#a08a66"], wyvern: ["#6a1c24", "#a42c34", "#6a5a48"], rothe: ["#7a1c1c", "#b0302a", "#4a3a30"], sheep: ["#7a1c1c", "#b0302a", "#e6dcc8"], delver: ["#e0d2b0", "#b8a88c", "#c08a34"], raider: ["#e0d2b0", "#b8a88c", "#783224"], rust: ["#c26c2c", "#8e4622", "#a07860"] };
const STONE = ["#8d8f96", "#6a6c74", "#b0b2b8"];
/** 날이 없는 무기의 모델. */
const BLUNT = new Set<string>(["mace", "staff", "fist", "hammer"]);
const SPARKS = ["#fff0c0", "#ffc860", "#d8dde2"], DIRT = ["#6b4a30", "#8a6642", "#4a3524"], WOOD = ["#9a6a3c", "#c79a62", "#5e3c22"];

/** 피해의 종류마다 튀는 조각의 색. */
const TINT: Record<DmgType, string[]> = {
  물리: ["#ffffff", "#d8dde2"], 불: ["#fff3a6", "#ff8a2a", "#c9281f"], 냉기: ["#ffffff", "#8cd4f8"], 번개: ["#ffffff", "#9ed8ff"], 천둥: ["#e4f6ff", "#5a62f0"], 독: ["#cce040", "#96aa30"],
  산성: ["#dcff6a", "#6aae1c"], 광휘: ["#ffffff", "#ffd25e"], 사령: ["#cfa6ff", "#461a84"], 역장: ["#ecc8ff", "#9a48ec"], 정신: ["#ffd0ff", "#d890e0"],
};

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** 미리 만들어 두는 불빛의 수. 늘 켜진 불과 잠깐 터지는 빛이 나눠 쓴다. */
const LIGHTS = 4;
/** 이보다 먼 인물은 세우지 않는다 (칸). 화면 밖이고 안개 너머다. */
const FAR = 46;

/** 하늘마다의 빛: 먼 곳의 색, 위아래에서 드는 빛, 해나 달. */
const SKY = {
  dusk: { far: "#141a2c", air: "#8a94d6", earth: "#3a2c3e", fill: 2.1, sun: "#ffb07a", key: 3.3 },
  night: { far: "#080d1c", air: "#5f74cc", earth: "#1c1a34", fill: 1.55, sun: "#93acff", key: 1.15 },
  dawn: { far: "#39405a", air: "#aab4e6", earth: "#54424a", fill: 2.3, sun: "#ffcf9c", key: 2.9 },
  /** 굴속: 빛은 불에서만 온다. 위에서 드는 희미한 빛은 발밑의 그림자와 벽의 굴곡을 알아볼 만큼만 준다. */
  /** 땅거미: 해는 산 너머로 넘어가고, 불을 켠 자리가 또렷하다. */
  eve: { far: "#121830", air: "#7f8cd8", earth: "#30263c", fill: 1.85, sun: "#ff9f78", key: 2 },
  /** 늦은 오후: 볕은 낮고 노랗고, 창마다 불이 들어오기 시작한다. */
  late: { far: "#3a3a52", air: "#a3a6da", earth: "#54424a", fill: 2.15, sun: "#ffbe86", key: 3.1 },
  /** 흐린 낮의 산 숲과, 재가 내리는 잿빛 숲. 서 있는 자리에 따라 천천히 넘어간다. */
  wood: { far: "#3c4a4e", air: "#bccbd6", earth: "#4c4c3c", fill: 2.35, sun: "#ffe6bc", key: 2.7 },
  /** 바람 부는 황야의 늦은 오후. */
  moor: { far: "#5c6480", air: "#b4bde2", earth: "#5a4a3c", fill: 2.2, sun: "#ffd29a", key: 3.2 },
  ashen: { far: "#5b5a62", air: "#c2c0ce", earth: "#5a5358", fill: 2.35, sun: "#eadfda", key: 1.7 },
  cave: { far: "#05060b", air: "#6a78b8", earth: "#2a2030", fill: 1.3, sun: "#8a98d0", key: 0.7 },
};
/** 굴속에서 빛이 드는 쪽. 거의 바로 위다. */

/** 크게 터지는 주문이 둘레를 비추는 세기. */
const BIG: Record<string, number> = { "explosions/big-explosion": 1.8, "holy/holy-pillar": 1.6, "lightning/lightning-strike": 1.4, "shadow/dark-explosion": 0.5 };
const BEAM_BOLT = ["#16265e", "#2a4ab8", "#4a86f0", "#7cc0ff", "#b4e4ff", "#e0f8ff", "#ffffff"], BEAM_SUN = ["#5e3410", "#a86418", "#e89a28", "#ffc848", "#ffe488", "#fff6cc", "#ffffff"];

export class GameView {
  readonly renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(FOV, 1, 1, 140);
  /** 지금 서 있는 곳. */
  private site!: Site;
  private loose = new LooseModels();
  private ground: GroundLayer;
  private marks: Marks;
  private shots: ShotState[] = [];
  /** 전투 상태로 넘어간 정도 (0..1). 카메라가 그만큼 당겨진다. */
  private tense = 0;
  private jolt = 0;
  private portraits: Portraits;
  /** 겨누는 기술의 범위와 맞을 상대. */
  plan: (AimPlan & { tint: string }) | null = null;
  /** 이야기하는 상대. 0이면 혼자만의 장면, null이면 대화하지 않는다. */
  talkTo: number | null = null;
  /** 대화 창이 시작하는 높이 (화면에서의 비율). */
  talkTop = 1;
  /** 말하고 있는 사람과 그 표정. */
  speaking: { id: number; mood: Mood } | null = null;
  /** 대화할 때 양옆에 서는 두 사람. */
  readonly busts = new Busts();
  /** 화면 위 UI의 배율 (ui/scale.ts). 대화할 때 서는 반신은 창과 함께 커진다. */
  uiScale = 1;
  private fx: FxLayer;
  private post: Post;
  private ghosts: Ghosts;
  private sun: THREE.DirectionalLight;
  private air: THREE.HemisphereLight;
  /** 하늘: 해 질 녘, 밤, 동틀 녘. 천천히 바뀐다. */
  sky: keyof typeof SKY = "dusk";
  private lit = "";
  private actors = new Map<number, Actor>();
  private debris: Debris;
  /** 나는 것의 그림자. */
  private shades = new Map<number, Shade>();
  /** 때린 쪽으로 쏠린 카메라 (x, z)와 당겨진 정도. */
  private kick = new THREE.Vector2();
  private punch = 0;
  /** 카메라가 앞서 가는 만큼. */
  private ahead = new THREE.Vector2();
  private last = new THREE.Vector2(1e9, 0);
  /** 카메라가 따르는 발밑의 높이. */
  private footing = 0;
  /** 가는 빠르기에 맞춰 카메라가 앞설 거리. 갑자기 옮겨진 자리로는 끌려가지 않는다. */
  private lead(x: number, z: number, dt: number): THREE.Vector2 {
    let vx = (x - this.last.x) / dt, vz = (z - this.last.y) / dt;
    const v = Math.hypot(vx, vz), far = 0.2 + 0.13 * (1 - this.tense);
    if (Math.hypot(x - this.last.x, z - this.last.y) > 1.5) vx = vz = 0;
    else if (v > 6) (vx *= 6 / v), (vz *= 6 / v);
    this.last.set(x, z);
    const k = 1 - Math.exp(-dt * 3.6);
    this.ahead.x += (vx * far - this.ahead.x) * k;
    this.ahead.y += (vz * far - this.ahead.y) * k;
    return this.ahead;
  }
  private target = new THREE.Vector3();
  private hasTarget = false;
  private time = 0;
  private focus = 20;
  private ray = new THREE.Raycaster();
  private waterCol = new THREE.Color(WATER.shallow);
  private foamCol = new THREE.Color(WATER.foam);
  private lines = false;
  /** 재바람의 세기와, 지금 화면에 드리운 만큼. */
  private blown = 0;
  /** 파도가 치는 곳에서 수면이 평소보다 높은 만큼: 그리는 값과 규칙의 값. */
  private tide = 0;
  private tideTo = 0;
  private get level(): number | null {
    return this.map.waterLevel === null ? null : this.map.waterLevel + this.tide;
  }
  private gale = 0;
  /** 와이번의 창끝을 뽑아 주었는가. */
  private pulled = false;
  private foeLine = new THREE.LineBasicMaterial({ color: 0xff7050, depthTest: false, transparent: true, fog: false });
  private myLine = new THREE.LineBasicMaterial({ color: 0x60e0ff, depthTest: false, transparent: true, fog: false });
  private bodyRing: THREE.LineLoop;
  /** 부딪히는 범위를 선으로 보여 준다 (C 키). */
  get showSolids(): boolean {
    return this.lines;
  }
  set showSolids(on: boolean) {
    this.lines = this.site.showSolids = this.bodyRing.visible = this.loose.lines = on;
  }
  /** 화면 흔들림의 세기 (0..1). */
  shake = 1;
  set dangerPower(v: number) {
    this.marks.dangerPower = v;
  }
  /** 후처리(흐림, 빛 번짐)를 쓸지. */
  postOn = true;
  /** 그림자 그림의 크기. 처음 그리기 전에 정한다. */
  set shadowSize(n: number) {
    this.sun.shadow.mapSize.set(n, n);
  }
  /** 렌더 해상도 배율. 1이면 모니터 해상도 그대로. */
  scale = 1;
  /** 한 게임 픽셀이 화면에서 차지하는 픽셀 수(초점 거리 기준). */
  zoom = 3;
  /** 화면 1픽셀에 드는 캔버스의 픽셀. 틱마다 다시 물으면 브라우저가 화면을 다시 재느라 느려진다. */
  private dense = 1;
  private rect = { left: 0, top: 0, width: 1, height: 1 };

  constructor(private canvas: HTMLCanvasElement, public map: GameMap) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, stencil: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(1);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;

    this.portraits = new Portraits(this.renderer);

    this.scene.background = new THREE.Color();
    this.scene.fog = new THREE.Fog(0, 30, 66);

    this.scene.add((this.air = new THREE.HemisphereLight()));
    this.sun = new THREE.DirectionalLight();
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

    this.ground = new GroundLayer(map);
    this.fx = new FxLayer(LIGHTS);
    this.marks = new Marks(map);
    this.debris = new Debris(map);
    this.scene.add(this.loose.group, this.ground.group, this.fx.group, this.marks.group, this.debris.mesh);
    this.load(map);

    const ring = new THREE.BufferGeometry();
    ring.setAttribute("position", new THREE.Float32BufferAttribute(Array.from({ length: 20 }, (_, i) => [Math.cos((i / 20) * Math.PI * 2) * PROP_RADIUS, 0.04, Math.sin((i / 20) * Math.PI * 2) * PROP_RADIUS]).flat(), 3));
    this.bodyRing = new THREE.LineLoop(ring, new THREE.LineBasicMaterial({ color: 0x60e0ff, depthTest: false, transparent: true, fog: false }));
    this.bodyRing.renderOrder = 10;
    this.scene.add(this.bodyRing);
    this.bodyRing.visible = false;

    this.ghosts = new Ghosts(this.scene);
    // 비치는 몸도 같은 빛을 받는다
    this.scene.traverse((o) => (o as THREE.Light).isLight && o.layers.enable(GHOST_LAYER));
    this.post = new Post(this.renderer, 4, 4);
    this.resize();
  }

  /** 다른 맵으로 옮긴다. 있던 곳의 것은 모두 치운다. */
  load(map: GameMap, at = map.spawn): void {
    if (this.site) {
      this.clear();
      this.site.dispose();
    }
    this.ground.settle();
    this.map = this.ground.map = this.marks.map = this.debris.map = map;
    this.loose.map = map;
    this.site = new Site(map, this.renderer.capabilities.getMaxAnisotropy(), this.fx, this.loose);
    this.site.showSolids = this.lines;
    this.scene.add(this.site.group);
    this.site.focus(at.x, at.z);
  }

  /** 화면에 보일 둘레가 다 갖춰지면 끝난다. */
  whole(): Promise<unknown> {
    return this.site.whole();
  }

  private sightCone(e: EntityState): THREE.LineLoop {
    const { range, half } = eyeOf(e.kind, e.foe || !!e.npc), pts = [0, 0, 0];
    for (let i = 0; i <= 24; i++) {
      const a = -half + (2 * half * i) / 24;
      pts.push(Math.sin(a) * range, 0, -Math.cos(a) * range);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const l = new THREE.LineLoop(g, e.foe || e.npc ? this.foeLine : this.myLine);
    l.renderOrder = 10;
    this.scene.add(l);
    return l;
  }

  resize(): void {
    const own = window.devicePixelRatio || 1, low = this.canvas.clientHeight < 500 || this.canvas.clientWidth < 500;
    // 폰은 화면의 점이 아주 촘촘하다. 점의 정수 배로 그려야 도트가 고르게 커진다
    const dpr = low ? own / (this.scale === 1 ? 1 : Math.max(1, Math.round(own / (2 * this.scale)))) : Math.min(own, 2) * this.scale;
    const w = Math.max(2, Math.round(this.canvas.clientWidth * dpr));
    const h = Math.max(2, Math.round(this.canvas.clientHeight * dpr));
    this.rect = this.canvas.getBoundingClientRect();
    this.dense = w / Math.max(1, this.canvas.clientWidth);
    this.renderer.setSize(w, h, false);
    this.post.resize(w, h);
    this.ghosts.resize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // 세로 360 게임 픽셀이 보이도록 정수 배율을 고른다
    // 폰: 화면이 작으므로 덜 보이는 대신 캐릭터가 손톱만큼은 되게 한다
    this.zoom = low ? Math.max(0.5, Math.min(h / Math.min(270, Math.max(200, this.canvas.clientHeight * 0.75)), w / 260)) : Math.max(1, Math.round(h / 360));
  }

  /** 그 인물의 이름표를 띄울 높이. */
  crown(id: number): number {
    const s = this.actors.get(id)?.sprite;
    return s instanceof ActorModel ? s.crown : 1.2;
  }

  /** 얼굴 그림. 모델을 읽는 중이면 null. */
  face(e: EntityState, mood?: Mood): HTMLCanvasElement | null {
    return this.portraits.get(e, mood);
  }

  get size(): { w: number; h: number } {
    return { w: this.canvas.width, h: this.canvas.height };
  }

  pushSnapshot(s: Snapshot): void {
    const seen = new Set<number>();
    // 먼 인물은 세워 두지 않는다. 일행은 떨어져 있어도 늘 세운다.
    const eye = this.hasTarget ? this.target : s.entities.find((e) => !e.foe && !e.npc);
    for (const e of s.entities) {
      const a = this.actors.get(e.id);
      if (eye && (e.foe || e.npc) && Math.hypot(e.x - eye.x, e.z - eye.z) > (a ? FAR + 10 : FAR)) continue;
      seen.add(e.id);
      if (a) {
        a.prev = a.curr;
        a.curr = e;
      } else {
        const sprite = new ActorModel(e.kind, this.waterCol, this.foamCol, (e.who && PERSONAL[e.who]) ?? null, e.level);
        this.scene.add(sprite.mesh);
        this.actors.set(e.id, { sprite, prev: e, curr: e, wade: 0, rustle: 0, x: e.x, y: e.y, z: e.z, seen: false, tucked: false, regards: null, glint: null, cone: this.sightCone(e) });
      }
    }
    for (const [id, a] of this.actors)
      if (!seen.has(id)) {
        a.sprite.dispose();
        this.marks.endDanger(id);
        this.marks.endSight(id);
        this.shades.get(id)?.dispose();
        this.shades.delete(id);
        this.scene.remove(a.cone);
        a.cone.geometry.dispose();
        this.actors.delete(id);
      }
    this.shots = s.shots;
    this.things = s.things;
    this.loose.push(s.things);
    this.site.moved(s.things, s.party.set, s.party.out);
    if (s.party.set.join() !== this.setKey) (this.setKey = s.party.set.join()), (this.flags = this.marks.flags = this.ground.flags = new Set(s.party.set));
    this.blown = s.party.gale;
    this.tideTo = s.party.tide;
    this.pulled = s.party.set.includes("spear_out");
    this.site.blaze?.push(s.heath, s.tick);
    this.ground.push(s.patches, s.drops);
    this.pouches = s.drops;
    for (const ev of s.events) {
      if (ev.kind === "cast") {
        if (hasFx(ev.fx)) this.fx.spawn(ev.fx, ev.x, ev.y, ev.z, { glow: 1 });
        // 마법이 터진 둘레의 나무와 덤불이 흔들린다
        this.site.nature.shake(ev.x, ev.z, 4.5, 0.08);
        continue;
      }
      if (ev.kind === "swing") {
        const a = this.actors.get(ev.by), st = a && STATS[a.curr.kind];
        const b = st?.blows[ev.blow];
        if (!a || !st || !b || (a.curr.foe && !a.seen)) continue;
        const fx = -Math.sin(ev.yaw), fz = -Math.cos(ev.yaw), reach = b.reach ?? sheetOf(a.curr.kind, a.curr.level, a.curr.gear, a.curr.hero).reach;
        const at = (d: number): [number, number, number] => [ev.x + fx * d, ev.y + 0.55, ev.z + fz * d + 0.3];
        if (b.trail === "bite") {
          // 위아래 이빨이 맞물린다
          const [x, y, z] = at(0.6);
          for (const s of [1, -1]) this.marks.cut(x, y + s * 0.09, z, s * 0.5, 0.8, 0.1, ["#ffffff", "#ffb8a0"]);
        } else if (b.trail === "claw") {
          // 발톱 자국 셋이 나란히 지나간다
          const [x, y, z] = at(0.55);
          for (const s of [-1, 0, 1]) this.marks.cut(x + s * 0.11, y + s * 0.05, z, -1, 0.62, 0.06, ["#ffffff", "#ffb8a0"]);
        } else if (b.trail === "thrust") {
          const [x, y, z] = at(0.7), slant = Math.atan2(-fz * Math.sin(PITCH), fx);
          this.marks.cut(x, y, z, slant, 1.5, 0.11, ["#ffffff", "#ffc890"]);
        } else if (b.trail === "slam") {
          for (let i = 0; i < 6; i++) this.fx.spawn("alles/dust-big", ev.x + Math.cos((i / 6) * 6.283) * 0.75, ev.y, ev.z + Math.sin((i / 6) * 6.283) * 0.75, { seed: ev.tick + i });
          this.debris.burst(ev.x, ev.y + 0.1, ev.z, 0, 0, 22, 3.4, DIRT);
          this.jolt = Math.max(this.jolt, 0.16);
          this.punch = Math.max(this.punch, 0.5);
        } else if (!b.shot && !b.spray) this.marks.slash(ev.x, ev.y, ev.z, ev.yaw, b.trail === "left" ? 1 : b.trail === "right" ? 0 : ev.blow, reach, a.curr.foe, b.trail ? b.trail === "chop" : ev.blow === 2);
        // 내려치기는 빗나가도 땅을 울린다
        if ((!st.foe && ev.blow === 2) || (isBig(a.curr.kind) && b.trail === "chop")) {
          this.fx.spawn("alles/dust-big", ev.x + fx * 0.9, ev.y, ev.z + fz * 0.9, { seed: ev.tick });
          this.jolt = Math.max(this.jolt, 0.04);
        }
        continue;
      }
      if (this.spell(ev)) continue;
      if (ev.kind === "hit") {
        const a = this.actors.get(ev.to), mine = !!a && !a.curr.foe, graze = ev.quality === "graze", crit = ev.quality === "crit";
        if (!a || !(mine || a.seen)) continue;
        // 무게: 스침은 가볍게, 온전히 맞으면 묵직하게, 치명타와 마지막 일격은 크게
        // 같은 칼질이라도 깊이 들어간 것은 더 무겁다: 몸의 얼마를 덜어 냈는지를 함께 본다
        const deep = Math.min(1, ev.dmg / Math.max(1, a.curr.maxHp)), w = (graze ? 0.25 : Math.min(1, (crit ? 0.85 : ev.blow === 2 ? 0.65 : 0.45) + deep * 0.7)) + (ev.kill ? 0.25 : 0);
        a.sprite.flash(graze ? 0.12 : 0.32);
        a.sprite.knock(ev.dx, ev.dz, w);
        this.kick.set(ev.dx, ev.dz).multiplyScalar(0.16 * w);
        this.jolt = Math.max(this.jolt, graze ? 0.012 : mine || crit ? 0.1 : 0.045 * (1 + w));
        if (crit || (ev.kill && !mine)) this.punch = crit ? 1 : 0.6;
        // 베인 방향으로 섬광이 지나가고, 조각이 튄다
        const slant = ev.arrow ? Math.atan2(-ev.dz, ev.dx) : ev.blow === 2 || mine ? 1.25 : ev.blow === 0 ? 0.35 : -0.35;
        const tint = TINT[ev.type], edge: [string, string] = ev.type !== "물리" ? ["#ffffff", tint[1]] : graze ? ["#ffffff", "#ffd890"] : mine ? ["#fff0e0", "#ff7a50"] : ["#ffffff", crit ? "#ffd23e" : "#ffc890"];
        if (!ev.arrow && this.blunt(ev.by)) {
          // 둔기와 주먹과 몽둥이는 베지 않는다. 맞은 자리에서 별처럼 터지고 먼지가 인다
          this.marks.cut(ev.x, ev.y, ev.z + 0.35, 0.4, graze ? 0.55 : 0.9 + w * 0.9, graze ? 0.55 : 0.9 + w * 0.9, edge, true);
          if (!graze) this.fx.spawn(w > 0.8 ? "alles/dust-big" : "alles/dust", ev.x, ev.y - 0.5, ev.z + 0.1, { seed: ev.tick });
        } else {
          this.marks.cut(ev.x, ev.y, ev.z + 0.35, slant, graze ? 0.7 : 1.1 + w * 0.9, graze ? 0.08 : 0.08 + w * 0.1, edge);
          // 깊이 베이면 엇갈린 자국이 하나 더 남는다
          if (w > 0.95 && !ev.arrow) this.marks.cut(ev.x, ev.y, ev.z + 0.36, slant + 0.9, 0.9, 0.07, edge);
        }
        this.debris.burst(ev.x, ev.y, ev.z, ev.dx, ev.dz, graze ? 6 : Math.round(9 + 16 * w), 2.2 + 2.6 * w, ev.type !== "물리" ? [...tint, CHIPS[a.curr.kind][0]] : graze ? SPARKS : CHIPS[a.curr.kind]);
        if (crit) this.fx.spawn("impacts/crit-hit", ev.x, ev.y, ev.z, { lift: 0.02, zBias: 0.3, seed: ev.tick });
        continue;
      }
      if (ev.kind === "parry") {
        // 무기가 맞부딪힌 자리에서 불꽃이 튄다
        const t = this.actors.get(ev.to), dx = t ? t.curr.x - ev.x : 0, dz = t ? t.curr.z - ev.z : 1, l = Math.hypot(dx, dz) || 1, x = ev.x + (dx / l) * 0.35, z = ev.z + (dz / l) * 0.35;
        this.marks.cut(x, ev.y + 0.1, z + 0.4, 0.5, 1.7, 1.7, ["#ffffff", "#ffe08a"], true);
        this.debris.burst(x, ev.y + 0.1, z, dx / l, dz / l, 16, 4, SPARKS);
        this.jolt = Math.max(this.jolt, 0.06);
        this.punch = Math.max(this.punch, 0.7);
        this.actors.get(ev.by)?.sprite.flash(0.2);
        continue;
      }
      if (ev.kind === "spot") {
        this.fx.spawn("alles/leaves", ev.x, ev.y + 0.2, ev.z + 0.25, { seed: ev.tick });
        continue;
      }
      if (ev.kind === "rested") {
        this.fx.spawn("nature/healing-bloom", ev.x, ev.y, ev.z, { glow: 0.5 });
        continue;
      }
      if (ev.kind === "thunk") {
        this.debris.burst(ev.x, ev.y, ev.z, 0, 0.5, 5, 1.6, WOOD);
        continue;
      }
      if (ev.kind === "trip") {
        this.fx.spawn("alles/dust-big", ev.x, ev.y - 0.55, ev.z, { seed: ev.tick });
        this.jolt = Math.max(this.jolt, 0.08);
        continue;
      }
      if (ev.kind === "level") {
        this.fx.spawn("nature/healing-bloom", ev.x, ev.y, ev.z, { glow: 0.9 });
        continue;
      }
      if (ev.kind === "surge") {
        this.fx.spawn("alles/dust-big", ev.x, ev.y, ev.z, { seed: ev.tick });
        this.actors.get(ev.by)?.sprite.flash(0.5);
        this.punch = Math.max(this.punch, 0.5);
        continue;
      }
      if (ev.kind === "heal") {
        this.fx.spawn("nature/healing-bloom", ev.x, ev.y, ev.z, { glow: 0.5 });
        continue;
      }
      if (ev.kind !== "land" && ev.kind !== "jump" && ev.kind !== "roll" && ev.kind !== "trundle") continue;
      // 발밑의 먼지와 물보라. 물에서는 수면 높이에 띄운다.
      const wl = this.level, wet = wl !== null && ev.y < wl && waterDepth(this.map, ev.x, ev.z, this.tide) > 0.04, seed = ev.tick + ev.by * 7;
      if (wet) this.fx.spawn(ev.kind === "land" ? "alles/splash" : "alles/ripple", ev.x, wl + 0.02, ev.z, { seed });
      else if (ev.kind === "land") {
        if (ev.drop > 0.25 || (this.actors.get(ev.by)?.curr.hp ?? 1) <= 0) this.fx.spawn(ev.hard ? "alles/dust-big" : "alles/dust", ev.x, ev.y, ev.z, { seed });
      } else this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed });
    }
  }

  /** 손에서 그쪽 땅 위로 뻗는 방향. 가는 길에 솟은 땅이 있으면 그만큼 들어 준다. */
  private toward(from: { x: number; y: number; z: number }, ux: number, uz: number, r: number): { x: number; y: number; z: number } {
    let up = -9;
    for (let i = 1; i <= r; i++) up = Math.max(up, (heightAt(this.map, from.x + ux * i, from.z + uz * i) - from.y - 0.35 * (1 - i / r)) / i);
    return { x: ux, y: Math.max(-0.35, Math.min(0.35, up)), z: uz };
  }

  /** 날이 없는 것으로 때리는가. */
  private blunt(id: number): boolean {
    const e = this.actors.get(id)?.curr;
    if (!e) return false;
    if (e.kind === "player") return BLUNT.has(ITEMS[e.gear?.weapon ?? "fists"].weapon?.model ?? "fist");
    return e.kind === "ogre" || e.kind === "king" || e.kind === "horse" || e.kind === "stag" || e.kind === "rothe" || e.kind === "sheep";
  }

  /** 기술, 밀기, 던지기, 바닥 효과가 남기는 그림. 그린 것이 있으면 true. */
  private spell(ev: SimEvent): boolean {
    const seed = ev.tick;
    switch (ev.kind) {
      case "art": {
        const d = SKILLS[ev.id], f = formOf(ev.id, this.actors.get(ev.by)?.curr.level ?? 1), l = Math.hypot(ev.ax - ev.x, ev.az - ev.z) || 1;
        this.marks.cut(ev.x, ev.y + 0.8, ev.z + 0.35, 0, 0.9, 0.9, ["#ffffff", d.tint], true);
        if (f.kind === "burst") {
          if (f.fx === "nature/vine-whip") this.fx.spawn(f.fx, ev.ax, ev.ay, ev.az, { seed });
          else if (ev.id === "volley")
            for (let i = 0; i < 9; i++) {
              const a = i * 2.4, r = f.r * Math.sqrt(i / 9), x = ev.ax + Math.cos(a) * r, z = ev.az + Math.sin(a) * r;
              this.marks.cut(x, ev.ay + 0.7, z, 1.75, 1.2, 0.5, ["#ffffff", d.tint], true);
              this.fx.spawn("alles/dust", x, ev.ay, z, { seed: seed + i });
            }
          else if (f.fx) this.fx.spawn(f.fx, ev.ax, ev.ay, ev.az, { glow: BIG[f.fx] ?? 1, seed, lift: f.fx === "impacts/hit-flash" || f.fx === "impacts/crit-hit" ? 0.5 : 0, ...(f.fx === "lightning/thunderclap" ? { with: { reach: f.r * 32 } } : {}) });
          if (ev.id === "disintegrate") {
            for (let i = 1; i < 14; i++) this.debris.burst(ev.x + ((ev.ax - ev.x) * i) / 14, ev.y + 0.8, ev.z + ((ev.az - ev.z) * i) / 14, 0, 0, 3, 0.5, ["#d8ffd0", "#80f090", "#38a050"]);
            this.debris.burst(ev.ax, ev.ay + 0.6, ev.az, 0, 0, 34, 2.2, ["#d8ffd0", "#80f090", "#6a746a"]);
          }
          if (f.dice && f.r > 1.8) (this.jolt = Math.max(this.jolt, 0.16)), (this.punch = Math.max(this.punch, 0.7));
          this.site.nature.shake(ev.ax, ev.az, f.r + 1.5, 0.05);
        } else if (f.kind === "cone") {
          this.fx.spawn(f.fx, ev.x + ((ev.ax - ev.x) / l) * 0.35, ev.y, ev.z + ((ev.az - ev.z) / l) * 0.35, { lift: 0.55, dir: this.toward(ev, (ev.ax - ev.x) / l, (ev.az - ev.z) / l, f.r), life: 0.85, glow: 1, with: f.fx === "ice/frost-breath" ? { spread: f.arc * 0.55, power: 1.5 } : { speed: 70 * f.r, spread: f.arc * 0.55 } });
          this.jolt = Math.max(this.jolt, 0.05);
        } else if (f.kind === "line") {
          // 앞으로 곧게 뻗는 빛
          const sun = f.type === "광휘", ux = (ev.ax - ev.x) / l, uz = (ev.az - ev.z) / l;
          const reach = (f.r - 0.4) * 32;
          this.fx.spawn(f.fx, ev.x + ux * 0.4, ev.y, ev.z + uz * 0.4, { lift: 0.7, dir: this.toward(ev, ux, uz, f.r), glow: 1.4, seed, with: { palette: sun ? BEAM_SUN : BEAM_BOLT, bolt: !sun, reach, seed: seed % 97 } });
          for (let i = 1; i < f.r; i++) {
            this.debris.burst(ev.x + ux * i, ev.y + 0.7, ev.z + uz * i, 0, 0, 4, 1.8, sun ? ["#ffffff", "#ffe890", "#ffc040"] : ["#ffffff", "#a0e0ff", "#5a90ff"]);
          }
          this.jolt = Math.max(this.jolt, 0.16);
          this.punch = Math.max(this.punch, 0.6);
        } else if (f.kind === "zone") {
          this.fx.spawn(f.look === "guardian" || f.look === "spirit" ? "holy/blessing" : f.look === "hunger" ? "shadow/shadow-tendrils" : f.look === "swarm" ? "nature/spore-burst" : "holy/smite", ev.ax, ev.ay, ev.az, { glow: 0.8, seed, life: 1.4 });
        } else if (f.kind === "ring") {
          this.fx.spawn(f.fx, ev.x, ev.y, ev.z, { glow: 0.8, seed, ...(f.fx === "holy/sunburst" ? { lift: 0.8, life: 0.9 } : {}), ...(f.fx === "impacts/ground-slam" ? { with: { reach: f.r * 30 } } : {}), ...(f.fx === "lightning/thunderclap" ? { with: { reach: f.r * 32 } } : {}) });
          this.site.nature.shake(ev.x, ev.z, f.r + 2, 0.09);
          if (f.push) (this.jolt = Math.max(this.jolt, 0.14)), (this.punch = Math.max(this.punch, 0.6));
        } else if (f.kind === "dash") {
          if (f.blink) this.fx.spawn("arcane/blink-out", ev.x, ev.y, ev.z, { glow: 0.6, seed }), this.fx.spawn("arcane/blink-in", ev.ax, ev.ay, ev.az, { glow: 0.6, seed });
          else this.fx.spawn("alles/dust-big", ev.x, ev.y, ev.z, { seed });
        }
        return true;
      }
      case "buff": {
        const fx = { rage: "status/rage", reckless: "status/rage", bless: "holy/blessing", inspire: "holy/blessing", faith: "holy/blessing", smite: "holy/blessing", shield: "impacts/shield-block", mark: "shadow/hex-sigil", held: "nature/root-snare", haste: "holy/blessing", crusade: "holy/blessing", weapon: "holy/blessing", ward: "holy/divine-shield", fear: "status/cursed", vow: "shadow/hex-sigil" }[ev.id as string];
        if (fx) this.fx.spawn(fx, ev.x, ev.y, ev.z, { glow: 0.4, seed, life: fx === "shadow/hex-sigil" ? 1.6 : 1.4 });
        return true;
      }
      case "burst": {
        const cold = ev.look === "frost";
        this.fx.spawn(cold ? "ice/ice-shatter" : "impacts/blunt-hit", ev.x, footing(this.map, ev.x, ev.z, ev.y, this.flags), ev.z, { glow: cold ? 0.7 : 0, seed });
        this.debris.burst(ev.x, ev.y, ev.z, 0, 0, 18, 3.6, cold ? ["#ffffff", "#8cd4f8", "#62c8f4"] : ["#c8e070", "#6a7a34", "#a8c860"]);
        return true;
      }
      case "harm": {
        const a = this.actors.get(ev.to), mine = !!a && !a.curr.foe;
        if (!a || !(mine || a.seen) || ev.dmg <= 0) return true;
        const w = Math.min(1, 0.25 + ev.dmg / 14) + (ev.kill ? 0.25 : 0), tint = TINT[ev.type];
        a.sprite.flash(0.25);
        a.sprite.knock(ev.dx, ev.dz, w * 0.8);
        this.jolt = Math.max(this.jolt, mine ? 0.07 : 0.05 * w);
        this.debris.burst(ev.x, ev.y, ev.z, ev.dx, ev.dz, Math.round(6 + 10 * w), 2 + 2 * w, [...tint, CHIPS[a.curr.kind][0]]);
        return true;
      }
      case "shove": {
        this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed });
        if (ev.ok) (this.jolt = Math.max(this.jolt, 0.07)), (this.punch = Math.max(this.punch, 0.35)), this.marks.cut(ev.x, ev.y + 0.6, ev.z + 0.35, 0, 1, 1, ["#ffffff", "#ffe0a0"], true);
        return true;
      }
      case "knock":
        this.debris.burst(ev.x, ev.y + 0.3, ev.z, ev.dx, ev.dz, 6, 2, ev.what === "rock" ? STONE : WOOD);
        return true;
      case "drum":
        this.fx.spawn("alles/dust", ev.x, ev.y, ev.z + 0.4, { seed });
        this.jolt = Math.max(this.jolt, 0.05);
        return true;
      case "boulder":
        for (const [dx, dz] of [[0, 0], [1, 0.4], [-0.9, 0.6], [0.2, -0.9]]) this.fx.spawn("alles/dust-big", ev.x + dx * ev.r * 0.6, ev.y, ev.z + dz * ev.r * 0.6, { seed: seed + dx * 7 });
        this.debris.burst(ev.x, ev.y + 0.4, ev.z, 0, 0, 34, 4.6, STONE);
        this.jolt = Math.max(this.jolt, 0.24);
        this.punch = 1;
        return true;
      case "breath": {
        // 목을 휘두르며 뿜은 독이 부채꼴로 번진다
        const fx = -Math.sin(ev.yaw), fz = -Math.cos(ev.yaw);
        for (let i = 0; i < 9; i++) {
          const d = 0.9 + (i / 9) * (ev.r - 1), a = ((i * 0.618) % 1 - 0.5) * 2 * ev.arc * 0.9, x = ev.x + (fx * Math.cos(a) - fz * Math.sin(a)) * d, z = ev.z + (fz * Math.cos(a) + fx * Math.sin(a)) * d;
          this.debris.burst(x, ev.y + 0.5, z, fx * 2.4, fz * 2.4, 9, 2.2, ["#c8e86a", "#8ad048", "#4c7a2c", "#e8f4a0"]);
        }
        this.jolt = Math.max(this.jolt, 0.12);
        this.punch = Math.max(this.punch, 0.5);
        return true;
      }
      case "flood":
        this.site.cave?.surge();
        this.jolt = Math.max(this.jolt, 0.22);
        this.punch = 1;
        return true;
      case "splash":
        this.fx.spawn("alles/splash", ev.x, ev.y + 0.02, ev.z, { seed });
        return true;
      case "smack":
        this.fx.spawn("alles/dust-big", ev.x, ev.y, ev.z, { seed });
        this.jolt = Math.max(this.jolt, 0.06);
        return true;
      case "grab":
      case "putDown":
        this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed });
        return true;
      case "shatter":
        if (ev.what === "pebble") return this.debris.burst(ev.x, ev.y + 0.1, ev.z, 0, 0, 5, 1.6, STONE), this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed }), true;
        if (ev.what === "vial") return this.debris.burst(ev.x, ev.y + 0.2, ev.z, 0, 0, 9, 3, ["#d03c3c", "#cee2e8", "#ff9a7c"]), this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed }), true;
        this.debris.burst(ev.x, ev.y + 0.3, ev.z, 0, 0, ev.what === "flask" ? 9 : 26, 3.6, ev.what === "flask" ? ["#7a9a7a", "#e8a040", "#c8e0c8"] : ev.what === "oil" ? ["#4a3222", "#6b4a30", "#ce5c28"] : ev.what === "water" ? [...WOOD, "#62a8d0"] : WOOD);
        if (ev.what !== "flask") this.fx.spawn("alles/dust-big", ev.x, ev.y, ev.z, { seed });
        this.jolt = Math.max(this.jolt, 0.05);
        return true;
      case "explode":
        this.fx.spawn("explosions/barrel-explosion", ev.x, ev.y, ev.z, { glow: 1.6, seed });
        this.debris.burst(ev.x, ev.y + 0.3, ev.z, 0, 0, 40, 6, ["#ffc23d", "#ff8a2a", "#4a3222", "#6b4a30"]);
        this.site.nature.shake(ev.x, ev.z, 6, 0.12);
        this.jolt = Math.max(this.jolt, 0.26);
        this.punch = 1;
        return true;
      case "react":
        if (ev.what === "spill") this.fx.spawn("alles/splash", ev.x, ev.y + 0.03, ev.z, { seed });
        else if (ev.what === "freeze") this.debris.burst(ev.x, ev.y + 0.1, ev.z, 0, 0, 12, 2, ["#ffffff", "#a6ecff"]);
        else if (ev.what === "electrify") this.fx.spawn("lightning/zap-hit", ev.x, ev.y, ev.z, { lift: 0.3, glow: 0.8, seed });
        else if (ev.what === "douse" || ev.what === "melt") this.debris.burst(ev.x, ev.y + 0.1, ev.z, 0, 0, 10, 1.6, ["#dfe7ee", "#a8b0b8", "#c8d0d8"]);
        return true;
      case "slip":
        this.fx.spawn("alles/dust", ev.x, ev.y, ev.z, { seed });
        return true;
      case "puff":
        this.fx.spawn("nature/spore-burst", ev.x, ev.y, ev.z, { seed, life: 1.2 });
        return true;
      case "grown": {
        const a = this.actors.get(ev.by);
        if (a) this.fx.spawn("holy/blessing", a.x, a.y, a.z, { seed, glow: 0.8, life: 1.6 }), a.sprite.flash(0.4);
        return true;
      }
      case "endure":
        this.fx.spawn("status/rage", ev.x, ev.y, ev.z, { seed, glow: 0.6 });
        this.punch = 1;
        return true;
    }
    return false;
  }

  things: ThingState[] = [];

  /** 메인 화면과 캐릭터 만들기의 카메라. 조종하는 캐릭터를 이렇게 세워 보여 준다. */
  stage: { yaw: number; armed: boolean; zoom: number; shift: number; lift: number; near?: boolean; mood?: Mood | null } | null = null;
  private zoomed = 1;
  /** 사람이 고른 카메라의 거리. 이야기하거나 메인 화면에 있을 때는 따르지 않는다. */
  range = 1;

  /** 새 게임을 시작할 때 앞 판의 캐릭터를 치운다. */
  clear(): void {
    for (const [id, a] of this.actors) {
      a.sprite.dispose();
      this.scene.remove(a.cone);
      a.cone.geometry.dispose();
      this.marks.endDanger(id);
      this.marks.endSight(id);
    }
    this.actors.clear();
    for (const h of this.shades.values()) h.dispose();
    this.shades.clear();
    this.fx.clear();
    this.loose.clear();
    this.hasTarget = false;
    this.ahead.set(0, 0);
    this.last.set(1e9, 0);
  }

  /** 던지려고 겨눈 자리. 손에 든 것이 있을 때만 곡선이 보인다. */
  /** 세워진 이야기 표시. */
  flags = new Set<string>();
  private setKey = "";
  aimAt: { x: number; z: number } | null = null;

  /** 화면의 한 점이 가리키는, 높이 y의 자리. 겨눌 때 쓴다. */
  aim(clientX: number, clientY: number, y: number): { x: number; z: number } | null {
    const r = this.rect;
    this.ray.setFromCamera(new THREE.Vector2(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1), this.camera);
    const { origin: o, direction: d } = this.ray.ray, k = (y - o.y) / d.y;
    return k > 0 ? { x: o.x + d.x * k, z: o.z + d.z * k } : null;
  }

  /** 장면의 한 점이 화면에서 놓이는 자리 (CSS 픽셀). */
  project(x: number, y: number, z: number): { x: number; y: number } | null {
    const v = new THREE.Vector3(x, y, z).project(this.camera);
    return v.z > 1 || Math.abs(v.x) > 1.1 || Math.abs(v.y) > 1.1 ? null : { x: ((v.x + 1) / 2) * this.rect.width, y: ((1 - v.y) / 2) * this.rect.height };
  }

  /** 지금 화면에 그려진 캐릭터들. */
  /** 바닥에 떨어진 주머니들. */
  pouches: DropState[] = [];

  *shown(): Iterable<{ e: EntityState; x: number; y: number; z: number; seen: boolean; tucked: boolean }> {
    for (const a of this.actors.values()) yield { e: a.curr, x: a.x, y: a.y, z: a.z, seen: a.seen, tucked: a.tucked };
  }

  private beat = 0;

  /** 누구를 바라보는가. 이야기하는 사이와 말하는 사람을 먼저 보고, 곁에 온 사람에게는 눈길을 준다. 내내 노려보지는 않는다. */
  private heeds(id: number, a: Actor, focusId: number): number | null {
    const e = a.curr, person = e.kind === "player" && (!e.foe || e.npc);
    if (!person || e.hp <= 0 || e.mode === "combat" || e.act === "sleep" || e.stunned) return null;
    if (e.talk?.to) return e.talk.to;
    const near = (q: Actor) => Math.hypot(q.curr.x - e.x, q.curr.z - e.z);
    let best: number | null = null, d = e.speed > 0.5 ? 2.2 : 3.6;
    for (const [n, q] of this.actors) {
      if (q.curr.talk?.to === id) return n;
      // 곁에서 오가는 이야기: 말하는 사람을 본다
      if (n !== id && this.speaking?.id === n && near(q) < 6) return n;
      if (n === id || q.curr.kind !== "player" || q.curr.hp <= 0 || q.tucked || !q.seen) continue;
      // 숨어서 다가온 사람은 알아채지 못한다
      if (e.npc && q.curr.sneak) continue;
      // 주민은 찾아온 사람을, 우리는 서로와 주민을 본다
      if (e.npc && q.curr.npc) continue;
      const l = near(q) - (n === focusId ? 0.6 : 0);
      if (l < d) (d = l), (best = n);
    }
    // 바로 앞이면 보고 있고, 조금 떨어졌으면 이따금 본다
    return best !== null && (d < 1.5 && e.npc || (this.time * 0.17 + id * 0.618) % 1 < 0.45) ? best : null;
  }

  /** 시간을 흘린다: 보간, 카메라, 이펙트. */
  update(dt: number, alpha: number, focusId: number): void {
    this.time += dt;
    windTime.value = this.time;
    waterLight.uTime.value = this.time;
    this.tide += (this.tideTo - this.tide) * (1 - Math.exp(-dt * 8));
    if (Math.abs(this.tideTo - this.tide) < 0.002) this.tide = this.tideTo;
    this.site.terrain.tide(this.tide);
    this.ground.tide = this.tide;

    this.beat++;
    let fx = 0, fy = 0, fz = 0, found = false;
    const sneaking = this.actors.get(focusId)?.curr.sneak;
    const fighting = this.actors.get(focusId)?.curr.mode === "combat";
    // 보는 사람이 집 안에 있으면 그 집의 지붕을 걷는다
    const eyes = this.actors.get(focusId)?.curr, home = eyes ? houseAt(this.map, eyes.x, eyes.z) : -1;
    this.site.models.enter(home, dt, this.sky === "night");
    if (this.site.cave) this.site.cave.home = home;
    for (const [id, a] of this.actors) {
      const x = a.prev.x + (a.curr.x - a.prev.x) * alpha, y = a.prev.y + (a.curr.y - a.prev.y) * alpha, z = a.prev.z + (a.curr.z - a.prev.z) * alpha;
      const wl = this.level, inWater = wl !== null && y < wl + 0.1 && waterDepth(this.map, x, z, this.tide) > 0.02;
      let seen = (a.seen = !a.curr.foe || a.curr.npc || a.curr.hp <= 0 || a.curr.seenBy.includes(focusId));
      // 지붕이 덮인 집 안의 사람은 보이지도 비치지도 않는다
      const roof = a.curr.foe || a.curr.npc ? houseAt(this.map, a.curr.x, a.curr.z) : -1, under = roof >= 0 && roof !== home;
      if (under && a.curr.z < this.map.houses![roof].z1 - PEEK && !(fighting && a.curr.foe)) a.seen = seen = false;
      a.tucked = under;
      a.cone.visible = this.showSolids && a.curr.hp > 0;
      a.cone.position.set(x, y + 0.3, z);
      a.cone.rotation.y = a.curr.yaw;
      const st0 = this.stage, pose = st0 && id === focusId ? { ...a.curr, yaw: st0.yaw, speed: 0, act: "none" as const, mode: st0.armed ? ("combat" as const) : ("adventure" as const) } : a.curr;
      if (a.sprite instanceof ActorModel) a.sprite.mood = st0 && id === focusId ? (st0.mood ?? null) : this.speaking?.id === id ? this.speaking.mood : null;
      if ((this.beat + id) % 9 === 0) a.regards = this.heeds(id, a, focusId);
      const at = a.regards !== null && !st0 ? this.actors.get(a.regards) : undefined;
      a.sprite.gaze = at && at.seen ? { x: at.x, y: at.y + (at.curr.act === "rest" || at.curr.act === "down" ? 0.4 : at.sprite.crown * 0.8), z: at.z } : null;
      a.sprite.update(dt, x, y, z, pose, inWater ? wl : null,
        // 가려진 적은 전투 상태에서만 비쳐 보인다. 모험 상태에서는 매복이 드러나지 않는다.
        (!a.curr.foe && !under) || (fighting && a.curr.hp > 0), seen);
      (a.x = x), (a.y = y), (a.z = z);
      let shade = this.shades.get(id);
      if (a.curr.act === "soar") {
        if (!shade) this.shades.set(id, (shade = new Shade())), this.scene.add(shade.mesh);
        shade.update(this.map, x, y, z, a.sprite.facing, this.time);
      } else if (shade) shade.dispose(), this.shades.delete(id);
      // 뽑아 준 창끝은 날개에 남지 않는다
      if (a.curr.kind === "wyvern") a.sprite.part("spear", !this.pulled);
      const st = STATS[a.curr.kind];
      // 숨어 다닐 때는 보이는 적과 사람마다 시야가 바닥에 깔린다
      const eye = eyeOf(a.curr.kind, a.curr.foe || !!a.curr.npc);
      if (sneaking && a.curr.sightK > 0 && (a.curr.foe || (a.curr.npc && !a.curr.stunned)) && seen && a.curr.hp > 0 && a.curr.mode !== "combat") this.marks.sight(id, x, y, z, a.curr.yaw, eye.range * a.curr.sightK, eye.half, a.curr.wary);
      else this.marks.endSight(id);
      if (!seen) this.marks.endDanger(id);
      else if (a.curr.foe) {
        const b = st.blows[a.curr.blow] ?? st.blows[0], hit = b.hit / b.len, wind = a.curr.act === "attack" && a.curr.actT < hit;
        // 뛰어오른 뒤에는 몸이 움직여도 범위는 그 자리에 남는다
        if (wind && !b.cry) {
          const p = a.prev, c = a.curr, moved = b.leap ? p.aim?.x !== c.aim?.x || p.aim?.z !== c.aim?.z : Math.hypot(p.x - c.x, p.z - c.z) > 0.35;
          if (p.act !== "attack" || !this.marks.hasDanger(id) || p.blow !== c.blow || moved || p.yaw !== c.yaw) {
            if (b.ring && c.aim) this.marks.danger(id, c.aim.x, c.y, c.aim.z, 0, b.ring, 4, false);
            // 뛰어드는 길은 좁고 길게 깔린다
            else if (b.leap) this.marks.danger(id, c.x, c.y, c.z, c.yaw, (c.aim ? Math.hypot(c.aim.x - c.x, c.aim.z - c.z) : b.leap.dist) + (b.reach ?? st.reach) * 0.85, 0.28, false);
            else this.marks.danger(id, c.x, c.y, c.z, c.yaw, b.reach ?? st.reach, b.arc ?? st.arc, !!b.shot);
          }
          this.marks.setDanger(id, c.actT / hit);
          // 방향이 굳는 순간 무기 끝이 반짝인다. 지금 비키라는 신호다.
          const lock = lockOf(b) / b.len;
          if (p.actT < lock && c.actT >= lock && a.glint !== c) {
            a.glint = c;
            this.marks.cut(x - Math.sin(c.yaw) * (b.shot ? 0.4 : -0.1), y + (b.shot ? 0.6 : isBig(c.kind) ? 1.4 : c.kind === "wolf" ? 0.75 : 1.05), z - Math.cos(c.yaw) * (b.shot ? 0.4 : -0.1) + 0.2, 0, 0.75, 0.75, ["#ffffff", "#ffb070"], true);
          }
        } else this.marks.endDanger(id);
      }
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
        const b = this.site.bush(x, z);
        if (b && y < heightAt(this.map, b.x, b.z) + 0.3) {
          a.rustle = (Math.PI * 2) / SHAKE_RATE;
          this.site.nature.shake(b.x - (a.curr.x - a.prev.x) * 0.1, b.z - (a.curr.z - a.prev.z) * 0.1, 0.2, 0.05, b.kind);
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

    const stage = this.stage, wide = (this.canvas.height / (32 * this.zoom)) * this.camera.aspect;
    this.zoomed += ((stage?.zoom ?? (this.talkTo !== null ? 0.38 : this.range)) - this.zoomed) * (this.hasTarget ? 1 - Math.exp(-dt * 4) : 1);
    if (found) {
      const me = this.actors.get(focusId)!, air = me.curr.act === "jump" || me.curr.act === "soar";
      // 뛰는 동안에는 땅의 높이를 따라간다. 내려앉거나 올라선 뒤에 그 높이로 옮긴다
      if (!air || !this.hasTarget || fy < this.footing - 1) this.footing = fy;
      const v = this.map.view, goal = stage ? new THREE.Vector3(fx - wide * stage.zoom * stage.shift, fy + (stage.near ? this.actors.get(focusId)!.sprite.headAt : stage.lift), fz) : new THREE.Vector3(clamp(fx + this.ahead.x, v.x0, v.x1), this.footing * 0.6 + 0.9, clamp(fz + this.ahead.y, v.z0, v.z1));
      // 카메라가 뒤처지는 만큼을 메우고, 가는 쪽이 조금 더 보이게 한다
      const go = dt > 0 && this.hasTarget && !stage ? this.lead(fx, fz, dt) : this.ahead.set(0, 0);
      if (this.talkTo !== null) go.set(0, 0);
      const with_ = this.talkTo ? this.actors.get(this.talkTo) : null;
      // 이야기할 때는 두 사람 사이로 다가가, 위의 띠와 대화 창 사이의 빈 곳 한가운데에 둔다
      if (!stage && this.talkTo !== null) {
        const up = (0.5 - (0.07 + this.talkTop) / 2) * (this.canvas.height / (32 * this.zoom)) * this.zoomed;
        goal.set(with_ ? (fx + with_.x) / 2 : fx, fy + 0.55, (with_ ? (fz + with_.z) / 2 : fz) + up / Math.sin(PITCH));
      }
      if (this.hasTarget) this.target.lerp(goal, 1 - Math.exp(-dt * 5));
      else this.target.copy(goal);
      this.hasTarget = true;
    }
    if (this.hasTarget) this.site.focus(this.target.x, this.target.z);
    this.site.ash?.update(dt, this.target.x, this.target.y, this.target.z, home >= 0);
    this.site.models.turn(dt);
    const extent = this.canvas.height / (32 * this.zoom);
    // 전투 상태에 들면 0.5초쯤에 걸쳐 카메라가 살짝 당겨진다
    this.tense += ((fighting ? 1 : 0) - this.tense) * (1 - Math.exp(-dt * 6));
    const dist = (extent / 2 / Math.tan((FOV * Math.PI) / 360)) * (1 - 0.1 * this.tense) * (1 - 0.05 * this.punch * this.shake) * this.zoomed;
    this.punch *= Math.exp(-dt * 7);
    this.camera.position.set(this.target.x, this.target.y + dist * Math.sin(PITCH), this.target.z + dist * Math.cos(PITCH));
    this.camera.lookAt(this.target);
    // 때린 방향으로 화면이 밀렸다가 돌아온다
    this.camera.position.x += this.kick.x * this.shake;
    this.camera.position.z += this.kick.y * this.shake;
    this.kick.multiplyScalar(Math.exp(-dt * 13));
    if (this.jolt > 0.002) {
      this.camera.position.x += Math.sin(this.time * 91) * this.jolt * this.shake;
      this.camera.position.y += Math.sin(this.time * 113) * this.jolt * this.shake;
      this.jolt *= Math.exp(-dt * 12);
    }
    this.camera.updateMatrixWorld();
    this.site.nature.trim(this.camera);
    // 초점은 조종하는 캐릭터에 맞춘다
    this.focus = found ? (fz - this.camera.position.z) * -Math.cos(PITCH) + (this.camera.position.y - fy - 0.6) * Math.sin(PITCH) : dist;

    // 그림자 범위는 카메라를 따라가되, 한 칸 단위로만 옮겨 그림자가 떨리지 않게 한다
    const sx = Math.round(this.target.x), sz = Math.round(this.target.z) - 5;
    this.sun.target.position.set(sx, 0, sz);
    const from = this.map.cave ? ABOVE : SUN;
    this.sun.position.set(sx + from.x * 2.4, from.y * 2.4, sz + from.z * 2.4);

    // 재바람: 앞이 허옇게 지워진다. 집 안까지는 들지 않는다
    const blown = (this.map.paint.ash?.at(this.target.x, this.target.z) ?? 0) > 0.4 && houseAt(this.map, this.target.x, this.target.z) < 0 ? this.blown : 0, haze = this.scene.fog as THREE.Fog;
    this.gale += (blown - this.gale) * (1 - Math.exp(-dt * 1.4));
    if (this.site.ash) this.site.ash.gale = this.gale;
    haze.near = 30 + (dist * 0.72 - 30) * this.gale;
    haze.far = 66 + (dist * 1.3 - 66) * this.gale;

    // 하늘빛
    const sky = this.sky === "wood" && (this.map.paint.ash?.at(this.target.x, this.target.z) ?? 0) > 0.5 ? "ashen" : this.sky;
    if (this.lit !== sky) {
      const s = SKY[sky], k = this.lit ? 1 - Math.exp(-dt * 1.6) : 1, bg = this.scene.background as THREE.Color;
      bg.lerp(new THREE.Color(s.far), k);
      (this.scene.fog as THREE.Fog).color.copy(bg);
      this.air.color.lerp(new THREE.Color(s.air), k);
      this.air.groundColor.lerp(new THREE.Color(s.earth), k);
      this.air.intensity += (s.fill - this.air.intensity) * k;
      this.sun.color.lerp(new THREE.Color(s.sun), k);
      this.sun.intensity += (s.key - this.sun.intensity) * k;
      if (k === 1 || Math.abs(s.key - this.sun.intensity) < 0.004) this.lit = sky;
      else this.lit ||= "~";
    }
    this.shine(haze);
    this.busts.dim = this.talkTo !== null ? 0.34 : 0;
    this.busts.update(dt);
    this.fx.update(dt, this.camera);
    this.site.cave?.update(dt, this.target.x, this.target.z);
    this.marks.update(dt);
    this.debris.update(dt);
    this.marks.shots(this.shots, alpha);
    this.loose.update(alpha, this.time, (id) => {
      const a = this.actors.get(id);
      return a ? { x: a.x, y: a.y, z: a.z, yaw: a.sprite.facing, act: a.curr.act, actT: a.curr.actT } : null;
    });
    this.site.blaze?.update(dt, this.target.x, this.target.z);
    this.ground.update(dt, { x: fx, z: fz }, this.site.blaze?.near, this.things.filter((t) => t.char > 0));
    this.aiming();
    // 든 것을 던질 곡선
    const me = this.actors.get(focusId), aim = this.aimAt;
    if (me?.curr.hold && aim && me.curr.act !== "throw" && me.curr.hp > 0) {
      const flask = me.curr.hold === "flask", far = me.curr.toss, l = Math.hypot(aim.x - me.x, aim.z - me.z) || 1, k = Math.min(1, far / l);
      this.marks.arc({ x: me.x, y: me.y + HAND, z: me.z }, { x: me.x + (aim.x - me.x) * k, z: me.z + (aim.z - me.z) * k }, me.curr.hold === "body" ? 0.55 : me.curr.hold === "pebble" || me.curr.hold === "arm" ? 0.3 : me.curr.hold === "vial" ? SPLASH : THROW.splash, flask || me.curr.hold === "oil", this.time);
    } else this.marks.arc(null, { x: 0, z: 0 }, 0, false, 0);
  }

  /** 물에 드는 빛을 지금의 하늘에 맞춘다. */
  private shine(fog: THREE.Fog): void {
    const w = waterLight, sky = w.uSky.value.copy(this.air.color).multiplyScalar(this.air.intensity / Math.PI), sun = w.uSun.value.copy(this.sun.color).multiplyScalar(this.sun.intensity / Math.PI);
    if (this.map.cave) sun.multiplyScalar(0.4); // 굴속에는 해가 들지 않는다
    w.uLight.value.copy(sun).multiplyScalar(0.62).add(sky);
    w.uFar.value.copy(fog.color);
    w.uFog.value.set(fog.near, fog.far);
    w.uProj.value.copy(this.camera.projectionMatrix);
    w.uView.value.set(this.canvas.width, this.canvas.height, this.camera.near, this.camera.far);
  }

  /** 겨눈 범위와, 맞을 상대의 발밑에 두르는 고리. */
  private aiming(): void {
    const p = this.plan;
    if (!p) return this.marks.aim([], 0);
    const rings = p.on.flatMap(({ id, friend, good }) => {
      const a = this.actors.get(id);
      return a ? [{ kind: "circle" as const, x: a.x, z: a.z, r: 0.42, yaw: 0, arc: 4, tint: good ? "#a8e07a" : friend ? "#ff5a3a" : "#ffe08a" }] : [];
    });
    this.marks.aim([...p.shapes.map((s) => ({ ...s, tint: s.tint ?? p.tint })), ...rings], this.time);
  }

  draw(): void {
    this.renderer.info.reset();
    this.ghosts.draw(this.renderer, this.camera, [...this.actors.values()].some((a) => a.sprite instanceof ActorModel && a.sprite.shining), this.canvas.height / 360);
    if (this.postOn) this.post.render(this.scene, this.camera, this.focus);
    else this.renderer.render(this.scene, this.camera);
    this.busts.draw(this.renderer, this.canvas.width, this.canvas.height, this.dense * this.uiScale);
  }

  stats(): { calls: number; triangles: number; fx: number; props: number } {
    const r = this.renderer.info.render;
    return { calls: r.calls, triangles: r.triangles, fx: this.fx.count, props: this.site.count };
  }
}
