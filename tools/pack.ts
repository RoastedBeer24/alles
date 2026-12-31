// 빌드할 때 모델(.gltf)을 한 묶음의 이진 파일로 싼다. 화소와 숫자는 하나도 바뀌지 않는다.
// 글자로 싣던 때에는 코드 한 줄만 고쳐도 모델까지 50MB를 다시 받아야 했다. 따로 떼면 모델이 그대로인 동안 다시 받지 않는다.
//
// 묶음의 모양: [머리의 길이 u32][숫자들의 길이 u32][압축한 머리와 숫자들][PNG들]. 읽는 쪽은 src/render/pack.ts.
// 개발 서버에서는 싸지 않고 .gltf를 글자 그대로 읽는다.

import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { crc32, deflateRawSync, deflateSync, inflateSync } from "node:zlib";
import type { Plugin } from "vite";
import type { PackedModel } from "../src/render/pack";

const COUNT: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** PNG를 화소(RGBA)로 푼다. Blockbench가 뽑는 8비트 RGBA만 읽는다. */
export function unpng(png: Buffer): { w: number; h: number; px: Buffer } {
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), parts: Buffer[] = [];
  if (png[24] !== 8 || png[25] !== 6 || png[28]) throw new Error("모델의 텍스처가 8비트 RGBA가 아니다");
  for (let i = 8; i < png.length; ) {
    const n = png.readUInt32BE(i);
    if (png.toString("latin1", i + 4, i + 8) === "IDAT") parts.push(png.subarray(i + 8, i + 8 + n));
    i += n + 12;
  }
  const raw = inflateSync(Buffer.concat(parts)), line = w * 4, px = Buffer.alloc(line * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (line + 1)], from = y * (line + 1) + 1, to = y * line;
    for (let x = 0; x < line; x++) {
      const a = x >= 4 ? px[to + x - 4] : 0, b = y ? px[to + x - line] : 0, c = x >= 4 && y ? px[to + x - line - 4] : 0;
      let add = 0;
      if (f === 1) add = a;
      else if (f === 2) add = b;
      else if (f === 3) add = (a + b) >> 1;
      else if (f === 4) {
        const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      px[to + x] = raw[from + x] + add;
    }
  }
  return { w, h, px };
}

/** 같은 화소를 작게 싼 PNG. 색이 256가지를 넘지 않으면 색표를 쓴다. */
export function repng(w: number, h: number, px: Buffer): Buffer {
  const seen = new Map<number, number>(), at = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const c = px.readUInt32BE(i * 4);
    let k = seen.get(c);
    if (k === undefined) seen.set(c, (k = seen.size));
    at[i] = k;
  }
  // 색표에는 비치는 색을 앞에 두지 않아도 된다. 비치는 정도를 색마다 모두 적는다
  const table = seen.size <= 256, size = table ? 1 : 4, raw = Buffer.alloc((w * size + 1) * h);
  for (let y = 0; y < h; y++) (table ? Buffer.from(at.buffer, y * w, w) : px.subarray(y * w * 4, (y + 1) * w * 4)).copy(raw, y * (w * size + 1) + 1);
  const part = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, sum]);
  };
  const head = Buffer.alloc(13), colors = [...seen.keys()];
  head.writeUInt32BE(w, 0);
  head.writeUInt32BE(h, 4);
  head.set([8, table ? 3 : 6, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head),
    ...(table ? [part("PLTE", Buffer.from(colors.flatMap((c) => [c >>> 24, (c >>> 16) & 255, (c >>> 8) & 255]))), part("tRNS", Buffer.from(colors.map((c) => c & 255)))] : []),
    part("IDAT", deflateSync(raw, { level: 9, memLevel: 9 })), part("IEND", Buffer.alloc(0)),
  ]);
}

/** 이름과 .gltf의 글을 받아 한 묶음으로 싼다. */
export function pack(files: [name: string, gltf: string][]): Buffer {
  const nums: Buffer[] = [], pngs: Buffer[] = [], heads: Record<string, PackedModel> = {}, same = new Map<string, number>();
  let at = 0, pngAt = 0;
  for (const [name, text] of files) {
    const g = JSON.parse(text), buf = Buffer.from(g.buffers[0].uri.split(",")[1], "base64");
    if (g.buffers.length > 1 || g.images.length > 1) throw new Error(`${name}: 버퍼와 텍스처는 하나씩이어야 한다`);
    /** 숫자들을 이어 적고 자리(4바이트 단위)를 돌려준다. 똑같은 것은 한 번만 적는다. */
    const put = (i: number, short = false): number => {
      const a = g.accessors[i], v = g.bufferViews[a.bufferView], n = a.count * COUNT[a.type], wide = a.componentType === 5123 ? 2 : 4;
      if (a.componentType !== (short ? 5123 : 5126)) throw new Error(`${name}: 모르는 숫자 형식 ${a.componentType}`);
      if (v.byteStride && v.byteStride !== COUNT[a.type] * wide) throw new Error(`${name}: 섞어 담은 버퍼는 싸지 못한다`);
      const from = (v.byteOffset ?? 0) + (a.byteOffset ?? 0), raw = buf.subarray(from, from + n * wide), key = raw.toString("latin1");
      const old = same.get(key);
      if (old !== undefined) return old;
      const pad = -raw.length & 3, here = at / 4;
      nums.push(raw, Buffer.alloc(pad));
      at += raw.length + pad;
      same.set(key, here);
      return here;
    };
    const size = (i: number): number => g.accessors[i].count;
    const px = unpng(Buffer.from(g.images[0].uri.split(",")[1], "base64")), png = repng(px.w, px.h, px.px);
    heads[name] = {
      png: [pngAt, png.length],
      roots: g.scenes[g.scene ?? 0].nodes,
      nodes: g.nodes.map((n: any) => ({ n: n.name, m: n.mesh, c: n.children, t: n.translation, r: n.rotation, s: n.scale })),
      meshes: g.meshes.map((m: any) => {
        const p = m.primitives[0], a = p.attributes;
        if (m.primitives.length > 1) throw new Error(`${name}: 한 메시에 덩이가 여럿이다`);
        return [size(a.POSITION), put(a.POSITION), put(a.NORMAL), put(a.TEXCOORD_0), size(p.indices), put(p.indices, true)];
      }),
      clips: (g.animations ?? []).map((a: any) => ({
        n: a.name,
        k: a.channels.map((c: any) => {
          const s = a.samplers[c.sampler];
          return [c.target.node, c.target.path, size(s.input), put(s.input), put(s.output), s.interpolation === "STEP" ? 1 : 0];
        }),
      })),
    };
    pngs.push(png);
    pngAt += png.length;
  }
  const head = Buffer.from(JSON.stringify(heads)), gap = Buffer.alloc(-head.length & 3, 32), body = deflateRawSync(Buffer.concat([head, gap, ...nums]), { level: 9, memLevel: 9 }), lens = Buffer.alloc(8);
  lens.writeUInt32LE(head.length + gap.length, 0);
  lens.writeUInt32LE(body.length, 4);
  return Buffer.concat([lens, body, ...pngs]);
}

const ID = "virtual:models";
/** `*.gltf?raw`를 묶음 속의 이름으로 바꾸고, 묶음의 주소를 "virtual:models"로 알려 준다. */
export const models = (): Plugin => {
  const used = new Map<string, string>();
  let build = false, ref = "";
  return {
    name: "alles-models",
    enforce: "pre",
    configResolved: (c) => void (build = c.command === "build"),
    buildStart() {
      used.clear();
      if (build) ref = this.emitFile({ type: "asset", name: "models.bin" });
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : null),
    load(id) {
      if (id === `\0${ID}`) return build ? `export default import.meta.ROLLUP_FILE_URL_${ref};` : `export default "";`;
      const file = build && /^(.*\.gltf)\?raw$/.exec(id)?.[1];
      if (!file) return null;
      const name = basename(file, ".gltf");
      used.set(name, file);
      this.addWatchFile(file);
      return `export default ${JSON.stringify(`@${name}`)};`;
    },
    buildEnd(err) {
      if (build && !err) this.setAssetSource(ref, pack([...used].sort(([a], [b]) => (a < b ? -1 : 1)).map(([n, f]) => [n, readFileSync(f, "utf8")])));
    },
    transformIndexHtml: {
      order: "post",
      // 코드를 다 읽기 전부터 모델을 함께 받는다
      handler: (_html, ctx) => Object.keys(ctx.bundle ?? {}).filter((f) => f.endsWith(".bin")).map((f) => ({ tag: "link", attrs: { rel: "preload", as: "fetch", crossorigin: true, href: `./${f}` }, injectTo: "head" as const })),
    },
  };
};
