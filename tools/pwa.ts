// 크롬에서 앱처럼 설치할 수 있게 하는 파일(manifest와 아이콘)을 빌드할 때 만든다. 아이콘도 코드로 그린다: 정이십면체 주사위.

import { crc32, deflateSync } from "node:zlib";
import type { Plugin } from "vite";

/** 24칸짜리 그림. 숫자는 COLORS의 순서. */
const ART = [
  "000000000000000000000000", "000000000000000000000000", "000000000001100000000000", "000000000113311000000000", "000000011233332110000000", "000001122233332221100000",
  "000112222333333222211000", "000122223333333322221000", "000122223333333322221000", "000122233311113332221000", "000122333333313333221000", "000122333333133333221000",
  "000123333331333333321000", "000123333311113333321000", "000133333333333333331000", "000114444444444444411000", "000124444444444444421000", "000112444444444444211000",
  "000001124444444421100000", "000000011244442110000000", "000000000112211000000000", "000000000001100000000000", "000000000000000000000000", "000000000000000000000000",
];
const COLORS = [[23, 17, 31], [74, 42, 18], [176, 108, 34], [240, 180, 52], [140, 76, 30]];

function png(size: number): Buffer {
  const k = Math.floor(size / 24), pad = (size - k * 24) >> 1, raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const c = COLORS[Number(ART[Math.floor((y - pad) / k)]?.[Math.floor((x - pad) / k)] ?? 0)];
      for (let i = 0; i < 3; i++) raw[y * (size * 3 + 1) + 1 + x * 3 + i] = c[i];
    }
  const part = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]), len = Buffer.alloc(4), sum = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    sum.writeUInt32BE(crc32(body));
    return Buffer.concat([len, body, sum]);
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(size, 0);
  head.writeUInt32BE(size, 4);
  head.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), part("IHDR", head), part("IDAT", deflateSync(raw)), part("IEND", Buffer.alloc(0))]);
}

export const pwa = (): Plugin => ({
  name: "alles-pwa",
  generateBundle() {
    for (const n of [192, 512]) this.emitFile({ type: "asset", fileName: `icon-${n}.png`, source: png(n) });
    this.emitFile({
      type: "asset", fileName: "manifest.webmanifest",
      source: JSON.stringify({ name: "alles", short_name: "alles", lang: "ko", start_url: "./", scope: "./", display: "standalone", background_color: "#17111f", theme_color: "#17111f", icons: [192, 512].map((n) => ({ src: `icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png" })) }),
    });
  },
  transformIndexHtml: () => [
    { tag: "link", attrs: { rel: "manifest", href: "./manifest.webmanifest" }, injectTo: "head" },
    { tag: "link", attrs: { rel: "icon", type: "image/png", href: "./icon-192.png" }, injectTo: "head" },
    { tag: "meta", attrs: { name: "theme-color", content: "#17111f" }, injectTo: "head" },
  ],
});
