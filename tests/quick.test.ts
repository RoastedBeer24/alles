import { readdirSync, readFileSync } from "node:fs";
import { inflateRawSync, inflateSync } from "node:zlib";
import * as px from "pixelfx";
import { describe, expect, it } from "vitest";
import { curve, inside, nearest, type Pt } from "../src/maps/shape";
import { fbm, noise2, rand } from "../src/sim/noise";
import { pack, unpng } from "../tools/pack";

// 빠르게 고친 것들이 고치기 전과 같은 값을 내는지 본다.

describe("빠른 잡음", () => {
  it("pixelfx의 것과 끝자리까지 같다", () => {
    for (let i = 0; i < 4000; i++) {
      const x = (px.rand(i, 1) - 0.5) * 900, y = (px.rand(i, 2) - 0.5) * 900, s = Math.floor(px.rand(i, 3) * 300);
      expect(noise2(x, y, s)).toBe(px.noise2(x, y, s));
      expect(fbm(x, y, s)).toBe(px.fbm(x, y, s));
      expect(rand(Math.floor(x), Math.floor(y), s)).toBe(px.rand(Math.floor(x), Math.floor(y), s));
      expect(rand(Math.floor(x), s)).toBe(px.rand(Math.floor(x), s));
      expect(rand(s)).toBe(px.rand(s));
    }
  });
});

describe("선까지의 거리", () => {
  const pts: Pt[] = Array.from({ length: 14 }, (_, i) => [i * 9 + px.rand(i, 7) * 8, 40 + px.rand(i, 8) * 50]);
  const open = curve(pts), loop = curve(pts.map(([x, z], i): Pt => [60 + Math.cos(i * 0.45) * (30 + (x % 7)), 60 + Math.sin(i * 0.45) * (30 + (z % 9))]), true);
  /** 온 선을 훑어 잰 것. */
  const slow = (line: Pt[], x: number, z: number) => {
    let d = Infinity;
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, l = dx * dx + dz * dz;
      if (!l) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l));
      d = Math.min(d, Math.sqrt((x - ax - dx * t) ** 2 + (z - az - dz * t) ** 2));
    }
    return d;
  };
  it("가까운 토막만 보아도 온 선을 훑은 것과 같다", () => {
    for (const line of [open, loop])
      for (let i = 0; i < 3000; i++) {
        const x = px.rand(i, 11) * 180 - 30, z = px.rand(i, 12) * 160 - 20, d = slow(line, x, z);
        expect(nearest(line, x, z).d).toBeCloseTo(d, 9);
        for (const far of [3, 14, 24.5]) expect(nearest(line, x, z, undefined, far).d).toBeCloseTo(Math.min(d, far), 9);
      }
  });
  it("줄을 적어 두고 다시 써도 안팎이 그대로다", () => {
    const plain = (x: number, z: number) => loop.reduce((c, [xi, zi], i) => {
      const [xj, zj] = loop[(i || loop.length) - 1];
      return zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi ? !c : c;
    }, false);
    for (let i = 0; i < 3000; i++) {
      const x = px.rand(i, 21) * 160, z = Math.floor(px.rand(i >> 3, 22) * 160);
      expect(inside(loop, x, z)).toBe(plain(x, z));
    }
  });
});

describe("모델 묶음", () => {
  it("화소와 숫자가 하나도 바뀌지 않는다", () => {
    const dir = "src/art/model/", names = readdirSync(dir).filter((f) => f.endsWith(".gltf")).filter((_, i) => i % 40 === 0);
    const files = names.map((f): [string, string] => [f, readFileSync(dir + f, "utf8")]), all = pack(files);
    const head = all.readUInt32LE(0), size = all.readUInt32LE(4), body = inflateRawSync(all.subarray(8, 8 + size));
    const heads = JSON.parse(body.toString("utf8", 0, head)), nums = body.subarray(head), pngs = all.subarray(8 + size);
    for (const [name, text] of files) {
      const g = JSON.parse(text), m = heads[name], buf = Buffer.from(g.buffers[0].uri.split(",")[1], "base64");
      const raw = (i: number, n: number) => buf.subarray(g.bufferViews[g.accessors[i].bufferView].byteOffset ?? 0, (g.bufferViews[g.accessors[i].bufferView].byteOffset ?? 0) + n);
      const same = (i: number, at: number, n: number) => expect(raw(i, n).equals(nums.subarray(at * 4, at * 4 + n)), name).toBe(true);
      expect(m.meshes.length).toBe(g.meshes.length);
      g.meshes.forEach((q: any, k: number) => {
        const p = q.primitives[0], [verts, pos, nor, uv, count, index] = m.meshes[k];
        same(p.attributes.POSITION, pos, verts * 12);
        same(p.attributes.NORMAL, nor, verts * 12);
        same(p.attributes.TEXCOORD_0, uv, verts * 8);
        same(p.indices, index, count * 2);
      });
      expect(m.clips.map((c: any) => c.n)).toEqual((g.animations ?? []).map((a: any) => a.name));
      // 색표로 바꾼 그림을 도로 풀어 견준다
      const was = unpng(Buffer.from(g.images[0].uri.split(",")[1], "base64")), png = pngs.subarray(m.png[0], m.png[0] + m.png[1]);
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([was.w, was.h]);
      expect(flat(png).equals(was.px), name).toBe(true);
    }
  });
});

/** 줄을 고르지 않고 싼 PNG(색표나 RGBA)를 화소로 푼다. */
function flat(png: Buffer): Buffer {
  if (png[25] === 6) return unpng(png).px;
  const part: Record<string, Buffer> = {};
  for (let i = 8; i < png.length; i += png.readUInt32BE(i) + 12) part[png.toString("latin1", i + 4, i + 8)] = png.subarray(i + 8, i + 8 + png.readUInt32BE(i));
  const w = png.readUInt32BE(16), h = png.readUInt32BE(20), raw = inflateSync(part.IDAT), out = Buffer.alloc(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = raw[y * (w + 1) + 1 + x], o = (y * w + x) * 4;
    out.set([part.PLTE[c * 3], part.PLTE[c * 3 + 1], part.PLTE[c * 3 + 2], part.tRNS[c]], o);
  }
  return out;
}
