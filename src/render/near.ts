// 넓은 맵에서 가까운 것만 골라 보는 데 쓰는 칸 나눔.

/** 자리가 있는 것들을 8칸 간격의 통에 나눠 담는다. */
export class Bins<T> {
  private bins = new Map<string, T[]>();
  constructor(list: Iterable<T>, private at: (t: T) => { x: number; z: number }, private size = 8) {
    for (const t of list) {
      const p = at(t), k = `${Math.floor(p.x / size)},${Math.floor(p.z / size)}`, l = this.bins.get(k);
      if (l) l.push(t);
      else this.bins.set(k, [t]);
    }
  }
  /** (x0, z0)에서 (x1, z1)까지의 네모에 든 것들. */
  *within(x0: number, z0: number, x1: number, z1: number): Iterable<T> {
    const s = this.size;
    for (let j = Math.floor(z0 / s); j <= Math.floor(z1 / s); j++)
      for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i++)
        for (const t of this.bins.get(`${i},${j}`) ?? []) {
          const p = this.at(t);
          if (p.x >= x0 && p.x <= x1 && p.z >= z0 && p.z <= z1) yield t;
        }
  }
}

/** 카메라 둘레의 네모. */
export interface Frame {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}
