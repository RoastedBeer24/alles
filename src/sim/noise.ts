// pixelfx의 rand, noise2, fbm을 맵을 짓고 땅을 그리는 데 쓰기 좋게 빠르게 한 것. 나오는 값은 끝자리까지 같다 (tests/quick.test.ts).
// 맵 하나를 짓고 그리며 수백만 번 부르므로, 격자의 네 귀퉁이 값을 적어 두고 다시 쓴다.

const SLOTS = 4096;
const keys = new Int32Array(SLOTS * 3).fill(-0x80000000), corners = new Float64Array(SLOTS * 4);

const mix = (h: number, n: number): number => {
  h = Math.imul(h ^ n, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  return h ^ (h >>> 16);
};
const rand3 = (x: number, y: number, seed: number): number => (mix(mix(mix(0x9e3779b9, x), y), seed) >>> 0) / 4294967296;
/** 정수에서 정해지는 [0, 1)의 난수. */
export function rand(x: number, y?: number, seed?: number): number {
  if (seed !== undefined) return rand3(x, y!, seed);
  return ((y === undefined ? mix(0x9e3779b9, x) : mix(mix(0x9e3779b9, x), y)) >>> 0) / 4294967296;
}

/** [-1, 1]의 매끄러운 잡음. */
export function noise2(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, i = ix | 0, j = iy | 0, s = seed | 0;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const slot = (Math.imul(i, 73) ^ Math.imul(j, 1291) ^ Math.imul(s, 7919)) & (SLOTS - 1), k = slot * 3, c = slot * 4;
  if (keys[k] !== i || keys[k + 1] !== j || keys[k + 2] !== s) {
    (keys[k] = i), (keys[k + 1] = j), (keys[k + 2] = s);
    (corners[c] = rand3(i, j, s)), (corners[c + 1] = rand3(i + 1, j, s)), (corners[c + 2] = rand3(i, j + 1, s)), (corners[c + 3] = rand3(i + 1, j + 1, s));
  }
  const a = corners[c], b = corners[c + 1], d = corners[c + 2], e = corners[c + 3], p = a + (b - a) * ux, q = d + (e - d) * ux;
  return (p + (q - p) * uy) * 2 - 1;
}

/** 겹쳐 놓은 잡음. */
export function fbm(x: number, y: number, seed = 0, octaves = 3): number {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < octaves; o++) {
    s += noise2(x, y, seed + o * 101) * a;
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
}
