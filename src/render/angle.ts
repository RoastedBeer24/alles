// 비스듬히 내려다보는 각도와 픽셀의 크기. 화면(Three.js)을 모르는 쪽에서도 읽는다.

/** 내려다보는 각도. */
export const PITCH = (33 * Math.PI) / 180;
export const FOV = 28;
/**
 * 세워 둔 그림은 비스듬히 보면 세로로 눌려 보인다. 그만큼 미리 늘려서 화면에서 픽셀이 정사각형이 되게 한다.
 */
export const STAND = 1 / Math.cos(PITCH);
/** 한 칸은 32픽셀. */
export const PX = 1 / 32;
