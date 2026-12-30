// 지난 대화. 글 대신 대본의 자리만 적으므로 저장이 가볍고, 대본의 글을 고치면 지난 대화도 함께 바뀐다.
//
// 한 줄은 "장면/마디"에 표를 붙인 것이다: ".2" 세 번째 줄, ">1" 고른 것, "=1+17" 판정의 합과 성패, "!1-vistra" 지켜본 동료의 말.
// 걸어 다니다 들은 내레이션은 "~자리.0", 조용히 알아챈 것은 "~자리+0"이다 (src/story/tells.ts).

import { SCENES, type SceneId } from "../story";
import { TELLS } from "../story/tells";
import { PEOPLE } from "../story/cast";
import { bearing, hearsay } from "../story/deeds";
import type { Beat, Mood, Npc, Scene } from "../story/types";
import type { SkillName } from "./hero";
import type { LogRow } from "./types";

const FORM = /^([a-z][a-z0-9]{0,23})\/([A-Za-z][A-Za-z0-9]{0,23})([.>=!])(\d{1,2})(?:([+-])(\d{1,2}|[a-z]{1,20}))?$/;
/** 소문이나 기색으로 꺼낸 첫마디: ^사람/일/부풀었는가·처음인가, 일이 없으면 ^사람//단계. */
const HAIL = /^\^([a-z]{2,20})\/([\w.:]{0,50})\/(\d{1,2})$/;
const HEARD = /^~([a-zA-Z][a-zA-Z0-9]{0,23})([.+])(\d{1,2})$/;
export const stamp = (scene: SceneId, beat: string, mark: string): string => `${scene}/${beat}${mark}`;

/** 화면에 보일 지난 대화의 한 줄. */
export type Said =
  /** own은 그 사람만 알아챈 것이다. 함께하는 친구의 지난 대화에는 보이지 않는다. */
  | { kind: "line"; by: Npc | "n"; text: string; mood: Mood; own?: true }
  | { kind: "pick"; text: string; own?: true }
  | { kind: "roll"; skill: SkillName; sum: number; ok: boolean; own?: true };

/** 적어 둔 것을 대본에서 찾아 읽는다. 대본이 바뀌어 없어진 줄은 null. */
export function recall(say: string): (Said & { scene: SceneId | null }) | null {
  const r = read(say);
  return r?.scene && (SCENES[r.scene] as Scene).own ? { ...r, own: true } : r;
}
function read(say: string): (Said & { scene: SceneId | null }) | null {
  const h = HEARD.exec(say);
  if (h) {
    const t = Object.hasOwn(TELLS, h[1]) ? TELLS[h[1]] : null, l = (h[2] === "+" ? t?.found : t?.lines)?.[Number(h[3])];
    return l ? { scene: null, kind: "line", by: "n", text: l.text, mood: "calm", ...(h[2] === "+" || l.if ? { own: true as const } : {}) } : null;
  }
  const g = HAIL.exec(say);
  if (g) {
    if (!Object.hasOwn(PEOPLE, g[1]) || !Object.hasOwn(SCENES, g[1])) return null;
    const who = g[1] as Npc, l = g[2] ? hearsay(who, g[2], g[3][0] === "1" ? 3 : 1, g[3][1] === "1") : { by: "n" as const, text: bearing(who, Number(g[3])) };
    return l?.text ? { scene: g[1] as SceneId, kind: "line", by: l.by, text: l.text, mood: "calm" } : null;
  }
  const m = FORM.exec(say);
  if (!m || !Object.hasOwn(SCENES, m[1])) return null;
  const scene = m[1] as SceneId, beats = SCENES[scene].beats as Record<string, Beat>, b = Object.hasOwn(beats, m[2]) ? beats[m[2]] : null, i = Number(m[4]);
  if (m[3] === ".") return b?.lines[i] ? { scene, kind: "line", by: b.lines[i].by, text: b.lines[i].text, mood: b.lines[i].mood ?? "calm" } : null;
  const o = b?.opts?.[i];
  if (!o) return null;
  if (m[3] === ">") return { scene, kind: "pick", text: o.text };
  if (!o.check || !m[5]) return null;
  const ok = m[5] === "+";
  if (m[3] === "=") return /^\d+$/.test(m[6]) ? { scene, kind: "roll", skill: o.check.skill, sum: Number(m[6]), ok } : null;
  const all = o.check.react ?? {}, quip = Object.hasOwn(all, m[6]) ? all[m[6] as Npc]![ok ? 0 : 1] : null;
  return quip && { scene, kind: "line", by: m[6] as Npc, text: quip[0], mood: quip[1] };
}

/** 저장하는 꼴: 이야기한 사람의 이름들과, "이름의 번호 자리"들. */
export interface SavedLog {
  names: string[];
  rows: string[];
}
export function packLog(log: LogRow[]): SavedLog {
  const names = [...new Set(log.map((r) => r.by))];
  return { names, rows: log.map((r) => `${names.indexOf(r.by)} ${r.say}`) };
}
/** 저장된 것에서 읽을 수 있는 줄만 [자리, 이름]으로 돌려준다. */
export function unpackLog(v: unknown): [string, string][] {
  const o = (v && typeof v === "object" ? v : {}) as { names?: unknown; rows?: unknown };
  const names = (Array.isArray(o.names) ? o.names : []).slice(0, 40), rows = Array.isArray(o.rows) ? o.rows : [];
  return rows.flatMap((r): [string, string][] => {
    const m = typeof r === "string" ? /^(\d{1,2}) (\S{3,60})$/.exec(r) : null, by = m && names[Number(m[1])];
    return m && typeof by === "string" && by && by.length <= 12 && recall(m[2]) ? [[m[2], by]] : [];
  });
}
