// 발이 땅에 박히지 않게 한다. 동작은 발목 없는 다리로 적으므로, 웅크리거나 다리를 뒤로 뻗으면 발끝이 바닥을 뚫는다.
// 동작을 튼 다음 박힌 만큼 무릎을 굽히고, 그래도 남으면 온몸을 들어 올린다.

import * as THREE from "three";
import { PX } from "./view";

/** 이만큼은 박혀도 둔다: 풀과 흙에 묻힌 발. */
const SINK = 0.35 * PX;
/** 무릎을 굽히는 한도 (라디안)와, 허벅지를 1만큼 들 때 정강이를 접는 만큼. */
const BEND = 0.95, FOLD = 1.75;
/** 온몸을 들어 올리는 한도. */
const LIFT = 4 * PX;

interface Leg { thigh: THREE.Object3D; shin: THREE.Object3D | null; sole: THREE.Vector3[] }

const M = new THREE.Matrix4(), P = new THREE.Matrix4(), V = new THREE.Vector3(), Q = new THREE.Quaternion(), X = new THREE.Vector3(1, 0, 0);
const local = (o: THREE.Object3D, out: THREE.Matrix4) => out.compose(o.position, o.quaternion, o.scale);

export class Feet {
  private legs: Leg[] = [];
  private kept = new Map<THREE.Object3D, THREE.Quaternion>();
  private lifted = 0;

  constructor(private root: THREE.Object3D, joint: (name: string) => THREE.Object3D | undefined) {
    for (const s of ["R", "L"]) {
      const thigh = joint("leg" + s), shin = joint("shin" + s);
      if (thigh && shin) this.legs.push({ thigh, shin, sole: [] });
      else if (!thigh) for (const n of ["hind", "fore"]) if (joint(n + s)) this.legs.push({ thigh: joint(n + s)!, shin: null, sole: [] });
    }
    this.measure();
  }

  /** 발바닥의 네 귀퉁이를 잰다. 신을 갈아 신으면 다시 부른다. */
  measure(): void {
    for (const l of this.legs) {
      const box = new THREE.Box3(), foot = l.shin ?? l.thigh;
      // 신발 높이의 점만 본다. 정강이에 두른 것이 발보다 넓을 수 있다
      const pts: THREE.Vector3[] = [];
      for (const c of foot.children) {
        const g = (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry.attributes.position : null;
        if (g) for (let i = 0; i < g.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(g, i));
      }
      const low = Math.min(...pts.map((p) => p.y));
      for (const p of pts) if (p.y < low + PX) box.expandByPoint(p);
      l.sole = box.isEmpty() ? [] : [box.min.x, box.max.x].flatMap((x) => [box.min.z, box.max.z].map((z) => new THREE.Vector3(x, low, z)));
    }
  }

  /** 지난번에 고친 것을 되돌린다. 동작은 값이 그대로인 마디를 다시 적지 않으므로, 틀기 전에 부른다. */
  release(): void {
    for (const [o, q] of this.kept) o.quaternion.copy(q);
    this.kept.clear();
    this.root.position.y -= this.lifted;
    this.lifted = 0;
  }

  private lowest(l: Leg, up: THREE.Matrix4, bend: number): number {
    M.copy(up);
    const step = (o: THREE.Object3D, a: number) => M.multiply(P.compose(o.position, a ? Q.setFromAxisAngle(X, a).premultiply(o.quaternion) : o.quaternion, o.scale));
    step(l.thigh, bend);
    if (l.shin) step(l.shin, -bend * FOLD);
    let y = Infinity;
    for (const p of l.sole) y = Math.min(y, V.copy(p).applyMatrix4(M).y);
    return y;
  }

  /** 땅을 디딘 자세에서 부른다. */
  plant(): void {
    let rest = 0;
    for (const l of this.legs) {
      if (!l.sole.length) continue;
      const up = new THREE.Matrix4();
      for (let o = l.thigh.parent; o; o = o === this.root ? null : o.parent) up.premultiply(local(o, P));
      let y = this.lowest(l, up, 0);
      if (y >= -SINK) continue;
      if (l.shin) {
        let best = 0;
        for (let b = 0.08; b <= BEND; b += 0.08) {
          const q = this.lowest(l, up, b);
          if (q > y) (y = q), (best = b);
          if (q >= -SINK) break;
        }
        if (best) {
          for (const [o, a] of [[l.thigh, best], [l.shin, -best * FOLD]] as const) {
            this.kept.set(o, o.quaternion.clone());
            o.quaternion.multiply(Q.setFromAxisAngle(X, a));
          }
        }
      }
      rest = Math.max(rest, -SINK - y);
    }
    this.lifted = Math.min(LIFT, rest);
    this.root.position.y += this.lifted;
  }
}
