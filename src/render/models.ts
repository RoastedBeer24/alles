// 블록형 3D 모델(Blockbench에서 뽑은 .gltf)을 읽고 그리는 데 함께 쓰는 것들: 읽기, 외곽선, 빛.
// 빌드한 판에서는 모델을 묶음 하나(pack.ts)로 받고, 개발 서버에서는 .gltf의 글을 그대로 읽는다.
// data:, blob: 주소는 fetch로 읽지 않는다 (막는 곳이 있다). 그림은 괜찮다.

import * as THREE from "three";
import { openPack } from "./pack";
import { PX } from "./view";

/** 외곽선의 굵기 (칸). 텍스처의 한 픽셀. */
export const OUTLINE = PX;
export const OUTLINE_COLOR = "#120d18";

export interface Model {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  map: THREE.Texture;
  /** 블록의 도형 → 사방으로 조금 부풀린 도형 (외곽선용). */
  hulls: Map<THREE.BufferGeometry, THREE.BufferGeometry>;
}

// ---- glTF 읽기
// three.js의 GLTFLoader는 파일 안에 든 데이터(data: 주소)를 fetch로 꺼내는데, 아티팩트 페이지는 그것을 막는다.
// 그래서 Blockbench가 뽑는 단순한 glTF(블록마다 메시 하나, 텍스처 한 장, 뼈대 없는 동작)만 직접 읽는다.

interface Gltf {
  scenes: { nodes: number[] }[];
  scene?: number;
  nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { primitives: { attributes: Record<string, number>; indices: number }[] }[];
  accessors: { bufferView: number; byteOffset?: number; componentType: number; count: number; type: string }[];
  bufferViews: { buffer: number; byteOffset?: number; byteLength: number; byteStride?: number }[];
  buffers: { uri: string }[];
  images: { uri: string }[];
  animations?: { name: string; channels: { sampler: number; target: { node: number; path: string } }[]; samplers: { input: number; output: number; interpolation?: string }[] }[];
}
const SIZE: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

function bytes(uri: string): Uint8Array {
  const raw = atob(uri.slice(uri.indexOf(",") + 1)), out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

/** 읽은 모델의 알맹이. 글자로 된 .gltf에서도, 빌드할 때 싼 묶음에서도 같은 것이 나온다. */
interface Raw {
  roots: number[];
  nodes: { name?: string; mesh?: number; children?: number[]; translation?: number[]; rotation?: number[]; scale?: number[] }[];
  meshes: { position: Float32Array; normal: Float32Array; uv: Float32Array; index: Uint16Array | Uint32Array }[];
  clips: { name: string; tracks: { node: number; path: string; times: Float32Array; values: Float32Array; step: boolean }[] }[];
  image: HTMLImageElement;
}

async function picture(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  await new Promise<void>((ok, fail) => {
    img.onload = () => ok();
    img.onerror = () => fail(new Error("모델의 텍스처를 읽지 못했다"));
    img.src = src;
  });
  return img;
}

/** 묶음(tools/pack.ts)에서 꺼낸다. */
async function unpack(name: string): Promise<Raw> {
  const p = await openPack(), m = p.models[name];
  if (!m) throw new Error(`모델: 묶음에 ${name}이 없다`);
  // 모델마다 제 숫자를 따로 갖는다. 똑같은 숫자를 함께 적어 둔 자리가 있어서, 그대로 쓰면 한쪽을 고칠 때 다른 쪽도 바뀐다
  const f = (at: number, n: number) => new Float32Array(p.nums, at * 4, n).slice(), url = URL.createObjectURL(p.png(m));
  try {
    return {
      roots: m.roots,
      nodes: m.nodes.map((n) => ({ name: n.n, mesh: n.m, children: n.c, translation: n.t, rotation: n.r, scale: n.s })),
      meshes: m.meshes.map(([n, a, b, c, k, i]) => ({ position: f(a, n * 3), normal: f(b, n * 3), uv: f(c, n * 2), index: new Uint16Array(p.nums, i * 4, k).slice() })),
      clips: m.clips.map((c) => ({ name: c.n, tracks: c.k.map(([node, path, n, t, v, step]) => ({ node, path, times: f(t, n), values: f(v, n * (path === "rotation" ? 4 : 3)), step: !!step })) })),
      image: await picture(url),
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** 글자로 된 .gltf를 읽는다 (개발 서버). */
async function parse(gltf: string): Promise<Raw> {
  const g = JSON.parse(gltf) as Gltf, bufs = g.buffers.map((b) => bytes(b.uri));
  const read = (i: number): Float32Array | Uint16Array | Uint32Array => {
    const a = g.accessors[i], v = g.bufferViews[a.bufferView];
    const n = a.count * SIZE[a.type], T = a.componentType === 5126 ? Float32Array : a.componentType === 5123 ? Uint16Array : a.componentType === 5125 ? Uint32Array : null;
    if (!T) throw new Error(`모델: 모르는 숫자 형식 ${a.componentType}`);
    if (v.byteStride && v.byteStride !== SIZE[a.type] * T.BYTES_PER_ELEMENT) throw new Error("모델: 섞어 담은 버퍼는 읽지 못한다");
    const from = bufs[v.buffer].byteOffset + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    // 자리가 숫자 크기의 배수가 아닐 수 있으므로 베껴서 읽는다
    return new T((bufs[v.buffer].buffer as ArrayBuffer).slice(from, from + n * T.BYTES_PER_ELEMENT));
  };
  const f = (i: number) => read(i) as Float32Array;
  return {
    roots: g.scenes[g.scene ?? 0].nodes,
    nodes: g.nodes,
    meshes: g.meshes.map(({ primitives: [p] }) => ({ position: f(p.attributes.POSITION), normal: f(p.attributes.NORMAL), uv: f(p.attributes.TEXCOORD_0), index: read(p.indices) as Uint16Array })),
    clips: (g.animations ?? []).map((a) => ({
      name: a.name,
      tracks: a.channels.map((c) => {
        const s = a.samplers[c.sampler];
        return { node: c.target.node, path: c.target.path, times: f(s.input), values: f(s.output), step: s.interpolation === "STEP" };
      }),
    })),
    // 텍스처: 그림은 data: 주소로 읽을 수 있다
    image: await picture(g.images[0].uri),
  };
}

/** 모델을 읽는다. source는 .gltf의 글이거나, 빌드한 판에서는 묶음 속의 이름("@goblin")이다. */
export async function loadModel(source: string): Promise<Model> {
  const g = await (source[0] === "@" ? unpack(source.slice(1)) : parse(source));
  const map = new THREE.Texture(g.image);
  map.flipY = false;
  map.colorSpace = THREE.SRGBColorSpace;
  map.magFilter = map.minFilter = THREE.NearestFilter;
  map.generateMipmaps = false;
  map.needsUpdate = true;

  const geos = g.meshes.map((m) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(m.position, 3));
    geo.setAttribute("normal", new THREE.BufferAttribute(m.normal, 3));
    geo.setAttribute("uv", new THREE.BufferAttribute(m.uv, 2));
    geo.setIndex(new THREE.BufferAttribute(m.index, 1));
    return geo;
  });
  const mat = new THREE.MeshBasicMaterial({ map });
  const nodes = g.nodes.map((n, i) => {
    const o: THREE.Object3D = n.mesh === undefined ? new THREE.Group() : new THREE.Mesh(geos[n.mesh], mat);
    // 동작이 이름으로 마디를 찾으므로 이름은 서로 달라야 한다
    o.name = THREE.PropertyBinding.sanitizeNodeName(n.name ?? "") + "_" + i;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale) o.scale.fromArray(n.scale);
    return o;
  });
  g.nodes.forEach((n, i) => n.children?.forEach((c) => nodes[i].add(nodes[c])));
  const scene = new THREE.Group();
  for (const i of g.roots) scene.add(nodes[i]);

  const clips = g.clips.map((a) => {
    const tracks = a.tracks.flatMap((t) => {
      const name = nodes[t.node].name, mode = t.step ? THREE.InterpolateDiscrete : THREE.InterpolateLinear;
      if (t.path === "rotation") return [new THREE.QuaternionKeyframeTrack(`${name}.quaternion`, t.times, t.values, mode)];
      if (t.path === "translation") return [new THREE.VectorKeyframeTrack(`${name}.position`, t.times, t.values, mode)];
      if (t.path === "scale") return [new THREE.VectorKeyframeTrack(`${name}.scale`, t.times, t.values, mode)];
      return [];
    });
    return new THREE.AnimationClip(a.name, -1, tracks);
  });

  const hulls = new Map<THREE.BufferGeometry, THREE.BufferGeometry>();
  for (const geo of geos) {
    // 블록의 모서리마다 바깥 대각선으로 밀어내면 고르게 부푼 상자가 된다
    const hull = geo.clone(), p = hull.attributes.position as THREE.BufferAttribute;
    geo.computeBoundingBox();
    const c = geo.boundingBox!.getCenter(new THREE.Vector3());
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + Math.sign(p.getX(i) - c.x) * OUTLINE, p.getY(i) + Math.sign(p.getY(i) - c.y) * OUTLINE, p.getZ(i) + Math.sign(p.getZ(i) - c.z) * OUTLINE);
    hulls.set(geo, hull);
  }
  return { scene, clips, map, hulls };
}

// ---- 스텐실. 그 픽셀에 그려진 물체의 번호를 적는다.

const ID_MASK = 0xfe;
let lastId = 0;
/** 물체마다 다른 번호(1..127)를 돌려 가며 준다. 겹쳐 보이는 두 물체의 번호가 다르기만 하면 된다. */
export const nextId = (): number => (lastId = (lastId % 127) + 1);

/** 몸: 그린 픽셀에 제 번호를 적는다. */
export const bodyStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id << 1, stencilWriteMask: ID_MASK, stencilZPass: THREE.ReplaceStencilOp });
/**
 * 외곽선: 조금 부풀린 블록을 몸 다음에 그리되, 제 몸이 그려지지 않은 픽셀에만 그린다.
 * 그래서 몸 안쪽을 지나는 선은 없고 윤곽만 남는다. 다른 물체의 몸 위에는 그려지므로 겹친 물체 사이에도 선이 선다.
 */
export const lineStencil = (id: number): THREE.MaterialParameters => ({ stencilWrite: true, stencilRef: id << 1, stencilFuncMask: ID_MASK, stencilWriteMask: 0, stencilFunc: THREE.NotEqualStencilFunc });

/** 셰이더 조각: 빛이 면의 방향보다 세워 둔 그림들과 같은 방향을 k만큼 더 따르게 한다. 어느 쪽을 보는 면이든 어둠에 묻히지 않는다. */
export const evenLight = (vertexShader: string, k: number): string =>
  vertexShader.replace("#include <defaultnormal_vertex>", `#include <defaultnormal_vertex>\ntransformedNormal = normalize(mix(normalize(transformedNormal), normalize((viewMatrix * vec4(0.0, 0.5, 0.866, 0.0)).xyz), ${k.toFixed(2)}));`);
