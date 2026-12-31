// 빌드할 때 싼 모델 묶음(tools/pack.ts)을 받아 푼다. 개발 서버에는 묶음이 없고 .gltf를 그대로 읽는다.
// 받는 것은 이 게임의 제 파일 하나뿐이다. data:, blob: 주소는 fetch로 읽지 않는다.

import URL_OF from "virtual:models";

/** 모델 하나의 머리. 숫자들은 묶음 하나에 이어 적혀 있고, 여기에는 자리(4바이트 단위)만 있다. */
export interface PackedModel {
  png: [at: number, size: number];
  roots: number[];
  nodes: { n?: string; m?: number; c?: number[]; t?: number[]; r?: number[]; s?: number[] }[];
  meshes: [verts: number, position: number, normal: number, uv: number, count: number, index: number][];
  clips: { n: string; k: [node: number, path: string, count: number, times: number, values: number, step: number][] }[];
}
export interface Pack {
  models: Record<string, PackedModel>;
  /** 숫자들. */
  nums: ArrayBuffer;
  png(m: PackedModel): Blob;
}

let trouble: (() => void) | null = null, failed = false;
/** 거듭 받지 못했거나 풀지 못했을 때 한 번 알린다. */
export function onPackTrouble(tell: () => void): void {
  if (failed) tell();
  else trouble = tell;
}

/** 끊기면 쉬었다가 될 때까지 다시 받는다. 받지 못한 채로 두면 모델이 끝내 보이지 않는다. */
async function get(url: string): Promise<ArrayBuffer> {
  for (let i = 0; ; i++)
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`모델을 받지 못했다 (${r.status})`);
      return await r.arrayBuffer();
    } catch {
      if (i === 3) (failed = true), trouble?.();
      await new Promise((ok) => setTimeout(ok, Math.min(8000, 500 * 2 ** i)));
    }
}

async function open(): Promise<Pack> {
  const all = await get(URL_OF);
  try {
    return await unwrap(all);
  } catch (e) {
    (failed = true), trouble?.();
    throw e;
  }
}
async function unwrap(all: ArrayBuffer): Promise<Pack> {
  const [head, size] = new Uint32Array(all, 0, 2);
  const body = await new Response(new Blob([new Uint8Array(all, 8, size)]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer();
  const models = JSON.parse(new TextDecoder().decode(new Uint8Array(body, 0, head))) as Pack["models"];
  // 그림은 압축된 채로 두었다가 쓸 때 꺼낸다
  const pngs = all.slice(8 + size);
  return { models, nums: body.slice(head), png: (m) => new Blob([new Uint8Array(pngs, m.png[0], m.png[1])], { type: "image/png" }) };
}

let pack: Promise<Pack> | null = null;
export const openPack = (): Promise<Pack> => (pack ??= open());
// 첫 모델을 찾기 전에 미리 받기 시작한다
if (URL_OF) void openPack();
