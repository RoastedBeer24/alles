// 대본을 짧게 적는 도구.

import type { Cond, Line, Mood, Npc } from "./types";

type More = (Mood | Cond | undefined)[];
/** 말 뒤에는 표정과 조건을 순서 없이 붙인다. */
export const voice = (by: Npc) => (text: string, ...more: More): Line => ({ by, text, mood: more.find((m) => typeof m === "string") as Mood | undefined, if: more.find((m) => typeof m === "object") as Cond | undefined });
/** 지문. */
export const n = (text: string, ...more: More): Line => ({ ...voice("n" as Npc)(text, ...more), by: "n" });
