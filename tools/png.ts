// 검수용 PNG 쓰기. 패키지 없이 node:zlib만 쓴다.
import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import type { Pix } from "../src/art/pix";

const CRC = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC[n] = c;
}
const crc32 = (buf: Buffer) => {
  let c = -1;
  for (let i = 0; i < buf.length; i++) c = CRC[(c ^ buf[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
const chunk = (type: string, data: Buffer) => {
  const len = Buffer.alloc(4), body = Buffer.concat([Buffer.from(type, "ascii"), data]), crc = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
};

export function writePNG(path: string, pix: Pix): void {
  const stride = pix.w * 4, raw = Buffer.alloc((stride + 1) * pix.h);
  for (let y = 0; y < pix.h; y++) Buffer.from(pix.data.buffer, y * stride, stride).copy(raw, y * (stride + 1) + 1);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(pix.w, 0);
  ihdr.writeUInt32BE(pix.h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 6 })), chunk("IEND", Buffer.alloc(0))]));
}

/** 배경색 위에 그림들을 줄지어 놓고 zoom배로 키운 검수용 시트. */
export function sheet(items: { pix: Pix; label?: string }[], opts: { zoom?: number; bg?: [number, number, number]; cols?: number; pad?: number } = {}): Pix {
  const zoom = opts.zoom ?? 3, pad = opts.pad ?? 6, bg = opts.bg ?? [58, 84, 52];
  const cols = opts.cols ?? Math.ceil(Math.sqrt(items.length * 1.6));
  const rows: { pix: Pix }[][] = [];
  for (let i = 0; i < items.length; i += cols) rows.push(items.slice(i, i + cols));
  const colW = Array.from({ length: cols }, (_, c) => Math.max(0, ...rows.map((r) => r[c]?.pix.w ?? 0)));
  const rowH = rows.map((r) => Math.max(...r.map((it) => it.pix.h)));
  const W = colW.reduce((a, b) => a + b + pad, pad), H = rowH.reduce((a, b) => a + b + pad, pad);
  const out: Pix = { w: W * zoom, h: H * zoom, data: new Uint8ClampedArray(W * zoom * H * zoom * 4) };
  for (let i = 0; i < out.w * out.h; i++) { out.data[i * 4] = bg[0]; out.data[i * 4 + 1] = bg[1]; out.data[i * 4 + 2] = bg[2]; out.data[i * 4 + 3] = 255; }
  let y = pad;
  rows.forEach((r, ri) => {
    let x = pad;
    r.forEach((it, ci) => {
      const px = it.pix, oy = y + rowH[ri] - px.h;
      for (let sy = 0; sy < px.h; sy++)
        for (let sx = 0; sx < px.w; sx++) {
          const si = (sy * px.w + sx) * 4, a = px.data[si + 3] / 255;
          if (!a) continue;
          for (let zy = 0; zy < zoom; zy++)
            for (let zx = 0; zx < zoom; zx++) {
              const di = (((oy + sy) * zoom + zy) * out.w + (x + sx) * zoom + zx) * 4;
              out.data[di] = px.data[si] * a + out.data[di] * (1 - a);
              out.data[di + 1] = px.data[si + 1] * a + out.data[di + 1] * (1 - a);
              out.data[di + 2] = px.data[si + 2] * a + out.data[di + 2] * (1 - a);
            }
        }
      x += colW[ci] + pad;
    });
    y += rowH[ri] + pad;
  });
  return out;
}
