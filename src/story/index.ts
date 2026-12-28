// 모든 장면. 이름은 지난 대화와 저장에 적히므로 바꾸지 않는다.

import { nib, surina, vistra, wake } from "./ambush";
import { dream, firewatch, stakes, tally } from "./camp";
import type { Scene } from "./types";

export const SCENES = { wake, surina, vistra, nib, dream, tally, stakes, firewatch } as const satisfies Record<string, Scene>;
export type SceneId = keyof typeof SCENES;
