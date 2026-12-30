// 대본을 짧게 적는 도구.

import type { Cond, Line, Mood, Npc } from "./types";

type More = (Mood | Cond | undefined)[];
/** 말 뒤에는 표정과 조건을 순서 없이 붙인다. */
export const voice = (by: Npc) => (text: string, ...more: More): Line => ({ by, text, mood: more.find((m) => typeof m === "string") as Mood | undefined, if: more.find((m) => typeof m === "object") as Cond | undefined });
/** 지문. */
export const n = (text: string, ...more: More): Line => ({ ...voice("n" as Npc)(text, ...more), by: "n" });
/** 이름 뒤의 조사: josa("아렌", "과", "와") → "아렌과". 받침이 있으면 앞의 것을 쓴다. "으로"는 ㄹ 받침 뒤에서도 "로"다. */
export const josa = (name: string, shut: string, open: string): string => {
  const n = name.charCodeAt(name.length - 1) - 0xac00, end = n >= 0 && n < 11172 ? n % 28 : 0;
  return name + (end && !(shut === "으로" && end === 8) ? shut : open);
};
