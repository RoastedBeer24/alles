// 스탠딩 일러스트를 찾는다. src/art/stand/에 파일을 넣으면 저절로 쓰인다 (그 폴더의 README 참고).

import type { Side } from "../render/busts";
import type { Mood, Npc } from "../story/types";

const found = new Map(Object.entries(import.meta.glob<string>("../art/stand/*.{png,webp}", { eager: true, query: "?url", import: "default" })).map(([path, url]) => [path.replace(/^.*\/|\.\w+$/g, ""), url]));

/** 그 인물의 그림 주소. 없으면 null이고, 그때는 3D 모델이 선다. */
export function standArt(who: Npc | null, mood: Mood | null, side: Side): string | null {
  if (!who) return null;
  const tail = side === "left" ? "-left" : "";
  return found.get(`${who}-${mood}${tail}`) ?? found.get(`${who}${tail}`) ?? null;
}
