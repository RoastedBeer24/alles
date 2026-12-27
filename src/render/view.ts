// 카메라와 화면 비율의 약속. 옥토패스 방식: 각도는 고정이고 회전하지 않는다.

import * as THREE from "three";
import type { Pix } from "../art/pix";

/** 내려다보는 각도. */
export const PITCH = (33 * Math.PI) / 180;
export const FOV = 28;
/**
 * 세워 둔 그림은 비스듬히 보면 세로로 눌려 보인다. 그만큼 미리 늘려서 화면에서 픽셀이 정사각형이 되게 한다.
 */
export const STAND = 1 / Math.cos(PITCH);
/** 한 칸은 32픽셀. */
export const PX = 1 / 32;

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
