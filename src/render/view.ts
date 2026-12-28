// 카메라와 화면 비율의 약속. 옥토패스 방식: 각도는 고정이고 회전하지 않는다.

import * as THREE from "three";
import type { Pix } from "../art/pix";

export { FOV, PITCH, PX, STAND } from "./angle";

export function pixTexture(pix: Pix, o: { repeat?: boolean; mip?: boolean } = {}): THREE.DataTexture {
  const t = new THREE.DataTexture(new Uint8Array(pix.data.buffer as ArrayBuffer, pix.data.byteOffset, pix.data.byteLength), pix.w, pix.h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  t.minFilter = o.mip ? THREE.LinearMipmapLinearFilter : THREE.NearestFilter;
  t.generateMipmaps = !!o.mip;
  if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}
