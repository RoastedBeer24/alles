// 주인공의 부품을 골라 입힌다. 관절마다 입은 부품을 체형에 맞게 늘이고 줄여 한 덩어리로 굽는다.
// 마디에 크기를 걸지 않고 도형을 직접 바꾸므로, 팔다리가 돌아도 비틀리지 않고 그리는 횟수도 적다.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { FACE, type FaceColors, paintedFaces, shadowUnder } from "../art/model/faces";
import type { Frame } from "./looks";
import type { Model } from "./models";
import { PX } from "./view";

interface Part { joint: string; body: THREE.BufferGeometry; hull: THREE.BufferGeometry }
export interface Wardrobe {
  /** 부품을 떼어 낸 뼈대. */
  bones: THREE.Object3D;
  parts: Map<string, Part>;
  clips: THREE.AnimationClip[];
  map: THREE.Texture;
}
/** 뽑힌 마디의 이름에는 번호가 붙는다. */
export const plain = (o: THREE.Object3D): string => o.name.replace(/_\d+$/, "");

/** 뼈마다 한 덩어리로 합친 모델에서 부품을 떼어 모은다. */
export function openWardrobe(m: Model): Wardrobe {
  const bones = m.scene.clone(true), parts: Wardrobe["parts"] = new Map(), gone: THREE.Object3D[] = [];
  bones.traverse((o) => {
    const mesh = o.children.find((c) => (c as THREE.Mesh).isMesh) as THREE.Mesh | undefined;
    if (!mesh) return;
    // 머리처럼 관절에 바로 붙은 것과, 관절에 딸린 부품이 있다
    const own = o.children.length > 1;
    parts.set(plain(o), { joint: plain(own ? o : o.parent!), body: mesh.geometry, hull: m.hulls.get(mesh.geometry)! });
    gone.push(own ? mesh : o);
  });
  for (const o of gone) o.removeFromParent();
  return { bones, parts, clips: m.clips, map: m.map };
}

/** 모자 아래의 머리카락은 챙 높이에서 눌러 모자 밖으로 삐져나오지 않게 한다. 목에서 잰 높이다. */
const BRIM = 10 * PX;
const press = (g: THREE.BufferGeometry): THREE.BufferGeometry => {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > BRIM) p.setY(i, BRIM);
  return g;
};

const LOWER = new Set(["hips", "coat", "kilt", "robe", "tabard", "tasset", "skirt"]), WAIST = new Set(["waist", "belt", "sash", "sheath"]);
/** 관절에 딸린 것들이 늘어나는 비율. */
function scaleOf(joint: string, part: string, f: Frame): [number, number, number] {
  if (["head", "hairA", "hairB", "locksA", "locksB", "braidR", "braidL"].includes(joint)) return [f.head, f.head, f.head];
  if (/^(arm|fore)[RL]$/.test(joint)) return [f.armW, f.arm, f.armW];
  if (/^(leg|shin)[RL]$/.test(joint)) return [f.legW, f.leg, f.legW];
  if (joint === "body" || joint === "stow") {
    if (LOWER.has(part)) return [f.waist, f.leg, f.waist];
    return WAIST.has(part) ? [f.waist, f.torso, f.waist] : [f.chest, f.torso, (1 + f.chest) / 2];
  }
  if (["scarfTail", "cape", "mantleA", "mantleB"].includes(joint)) return [f.chest, f.torso, 1];
  return [1, 1, 1];
}

/** 관절의 자리를 체형에 맞춘다. rest는 본래 자리를 기억해 두는 곳이다. 다리가 길어진 만큼 온몸이 올라간다. */
export function pose(joints: Map<string, THREE.Object3D>, rest: Map<string, THREE.Vector3>, f: Frame): void {
  for (const [name, o] of joints) {
    if (name === "root" || name === "tumble") continue;
    const at = rest.get(name) ?? rest.set(name, o.position.clone()).get(name)!, up = o.parent ? plain(o.parent) : "";
    const s = up === "tumble" ? [f.waist, 1, 1] : scaleOf(up, /^tail/.test(name) ? "hips" : "", f);
    o.position.set(at.x * s[0], at.y * s[1], at.z * s[2]);
  }
}

/** 입은 부품을 관절마다 한 덩어리로 굽는다. 돌려주는 도형은 받은 쪽이 버린다. */
export function bake(w: Wardrobe, worn: Iterable<string>, f: Frame, blade: [number, number]): Map<string, { body: THREE.BufferGeometry; hull: THREE.BufferGeometry }> {
  const by = new Map<string, { body: THREE.BufferGeometry[]; hull: THREE.BufferGeometry[] }>();
  const both = [...worn].flatMap((n) => (w.parts.has(n.replace(/R$/, "L")) && n.endsWith("R") ? [n, n.replace(/R$/, "L")] : [n]));
  const hat = HATS.some((n) => both.includes(n));
  for (const n of new Set(both)) {
    const p = w.parts.get(n);
    if (!p) throw new Error(`모델에 없는 부품: ${n}`);
    const s = n === "edge" ? ([1, ...blade] as [number, number, number]) : scaleOf(p.joint, n, f), m = new THREE.Matrix4().makeScale(...s), g = by.get(p.joint) ?? { body: [], hull: [] }, cut = hat && p.joint === "head" && /^(bang|hair)_/.test(n) ? press : (q: THREE.BufferGeometry) => q;
    g.body.push(cut(p.body.clone()).applyMatrix4(m));
    g.hull.push(cut(p.hull.clone()).applyMatrix4(m));
    by.set(p.joint, g);
  }
  return new Map([...by].map(([j, g]) => [j, { body: mergeGeometries(g.body), hull: mergeGeometries(g.hull) }]));
}

const HATS = ["hat", "beret", "straw", "kerchief"];
/** 이마 위에 얹혀 그늘을 드리우는 부품. */
const FRINGE = /^(bang_|hair_|tuft|hat$|beret$|straw$|kerchief$|bandage$|hood$)/;
const ABOVE = 4;
/** 부품이 얼굴 앞을 덮은 칸. 얼굴 그림과 같은 칸이고, 이마 위로 네 줄을 더 본다. 부품마다 한 번만 잰다. */
const covers = new WeakMap<THREE.BufferGeometry, Map<boolean, Uint8Array>>();
function coverOf(src: THREE.BufferGeometry, hat: boolean): Uint8Array {
  const had = covers.get(src) ?? new Map<boolean, Uint8Array>();
  covers.set(src, had);
  if (had.has(hat)) return had.get(hat)!;
  const out = new Uint8Array(FACE * (FACE + ABOVE)), g = hat ? press(src.clone()) : src, p = g.attributes.position, n = g.index?.count ?? p.count;
  for (let i = 0; i < n; i += 3) {
    const v = [0, 1, 2].map((k) => { const q = g.index ? g.index.getX(i + k) : i + k; return [(5 - p.getX(q) / PX) * 4, (10 - p.getY(q) / PX) * 4 + ABOVE, p.getZ(q) / PX]; });
    if (Math.min(v[0][2], v[1][2], v[2][2]) > -4.44) continue;
    const [a, b, c] = v, area = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    if (Math.abs(area) < 1e-6) continue;
    const lo = (k: number) => Math.max(0, Math.floor(Math.min(a[k], b[k], c[k]))), hi = (k: number, m: number) => Math.min(m, Math.ceil(Math.max(a[k], b[k], c[k])));
    for (let y = lo(1); y < hi(1, FACE + ABOVE); y++)
      for (let x = lo(0); x < hi(0, FACE); x++) {
        const px = x + 0.5, py = y + 0.5, s = ((px - a[0]) * (c[1] - a[1]) - (py - a[1]) * (c[0] - a[0])) / area, t = ((b[0] - a[0]) * (py - a[1]) - (b[1] - a[1]) * (px - a[0])) / area;
        if (s >= 0 && t >= 0 && s + t <= 1 && a[2] + s * (b[2] - a[2]) + t * (c[2] - a[2]) < -4.44) out[y * FACE + x] = 1;
      }
  }
  had.set(hat, out);
  if (g !== src) g.dispose();
  return out;
}
/** 입은 머리카락과 모자에 맞춰, 그 바로 밑의 이마에만 그늘을 드리운다. */
export function fringe(w: Wardrobe, worn: Set<string>): FaceColors["shadow"] {
  const hat = HATS.some((n) => worn.has(n)), over = [...worn].filter((n) => FRINGE.test(n) && w.parts.get(n)?.joint === "head").map((n) => coverOf(w.parts.get(n)!.body, hat && /^(bang|hair)_/.test(n)));
  return shadowUnder((x, y) => y >= -ABOVE && y < FACE && over.some((c) => c[(y + ABOVE) * FACE + x] === 1));
}

/** 얼굴: 표정 모두를 한 장에 나란히 그려 두고, 텍스처를 옮겨 하나만 보인다. */
export class PaintedFace {
  readonly map: THREE.DataTexture;
  readonly shape: THREE.BufferGeometry;
  private at = new Map<string, number>();

  constructor(c: FaceColors, head: number) {
    const all = paintedFaces(c), w = FACE * all.length, px = new Uint8Array(w * FACE * 2 * 4);
    all.forEach(({ name, face, brows }, k) => {
      this.at.set(name, k / all.length);
      // 텍스처는 아랫줄부터 센다. 위쪽 절반이 얼굴, 아래쪽 절반이 눈썹이다
      for (let y = 0; y < FACE; y++)
        for (let x = 0; x < FACE; x++) {
          px.set(brows[y * FACE + x], ((FACE - 1 - y) * w + k * FACE + x) * 4);
          px.set(face[y * FACE + x], ((2 * FACE - 1 - y) * w + k * FACE + x) * 4);
        }
    });
    this.map = new THREE.DataTexture(px, w, FACE * 2);
    this.map.colorSpace = THREE.SRGBColorSpace;
    this.map.magFilter = this.map.minFilter = THREE.NearestFilter;
    this.map.repeat.set(1 / all.length, 1);
    this.map.needsUpdate = true;
    // 얼굴판은 머리 바로 앞에, 눈썹은 앞머리보다도 앞에 띄워 비쳐 보이게 한다
    const plane = (z: number, v: number) => {
      const g = new THREE.PlaneGeometry(10 * PX, 10 * PX).rotateY(Math.PI).translate(0, 5 * PX, z * PX), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * 0.5 + v);
      return g;
    };
    this.shape = mergeGeometries([plane(-4.42, 0.5), plane(-5.34, 0)]).scale(head, head, head);
  }

  show(mood: string): void {
    this.map.offset.x = this.at.get(mood) ?? 0;
  }

  dispose(): void {
    this.map.dispose();
    this.shape.dispose();
  }
}
