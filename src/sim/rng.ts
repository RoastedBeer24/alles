// 주사위. 씨앗이 같으면 언제나 같은 눈이 나온다 (mulberry32).

export class Dice {
  constructor(private s: number) {}
  /** 지금의 씨앗. 적어 두었다가 되돌리면 같은 눈이 이어진다. */
  get state(): number {
    return this.s;
  }
  set state(s: number) {
    this.s = s | 0;
  }
  /** 0..1 (1은 나오지 않는다). */
  next(): number {
    this.s = (this.s + 0x6d2b79f5) | 0;
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number {
    return a + (b - a) * this.next();
  }
  /** n면체 하나. */
  d(n: number): number {
    return 1 + Math.floor(this.next() * n);
  }
  roll(count: number, sides: number): number {
    let v = 0;
    for (let i = 0; i < count; i++) v += this.d(sides);
    return v;
  }
}
