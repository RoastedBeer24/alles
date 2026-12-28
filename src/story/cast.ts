// 등장인물. 이름은 모두 가칭이다 (docs/design.md 4장).

import { firstLooks } from "../sim/appearance";
import type { Hero } from "../sim/hero";
import type { Npc } from "./types";

export interface Person {
  name: string;
  /** 이름 아래에 적는 한 줄. */
  title: string;
  /** 일행이 될 수 있는 인물의 능력. */
  hero: Hero | null;
}
export const PEOPLE: Record<Npc, Person> = {
  surina: {
    name: "수리나", title: "상단의 호위대장",
    hero: { name: "수리나", race: "dragonborn", cls: "fighter", sex: "f", back: "soldier", role: "guard", abil: { str: 17, dex: 12, con: 15, int: 10, wis: 12, cha: 10 }, looks: firstLooks("dragonborn", "f") },
  },
  vistra: {
    name: "비스트라", title: "티모라의 사제",
    hero: { name: "비스트라", race: "dwarf", cls: "cleric", sex: "f", back: "acolyte", role: "passenger", abil: { str: 14, dex: 10, con: 15, int: 8, wis: 16, cha: 13 }, looks: firstLooks("dwarf", "f") },
  },
  nib: { name: "니브", title: "다친 고블린", hero: null },
};

/** 싸움터와 길에서 불쑥 하는 말. */
export const BARKS: Record<"surina" | "vistra", Record<"fight" | "hurt" | "down" | "win" | "rise" | "focus" | "boss", string[]>> = {
  surina: {
    fight: ["대열을 맞추십시오!", "제 뒤로 물러서지 마십시오.", "이번에는 지킵니다."],
    hurt: ["아직 서 있습니다.", "이 정도로는 안 쓰러집니다."],
    down: ["버티십시오! 지금 갑니다!", "또 잃을 수는 없습니다."],
    win: ["정리됐습니다. 다친 곳부터 보십시오.", "칼을 닦아 두십시오. 아직 길이 남았습니다."],
    rise: ["빚을 졌습니다.", "다시 설 수 있습니다."],
    focus: ["저놈부터 잡습니다.", "알겠습니다."],
    boss: ["저 쇠 갑옷… 우리 마차에 실려 있던 겁니다."],
  },
  vistra: {
    fight: ["티모라시여, 이번 판도 부탁드립니다!", "좋아, 판돈을 올려 보자고!", "주사위는 던져졌어!"],
    hurt: ["아야. 이건 외상으로 달아 둘게.", "나 드워프야. 이 정도는 간지러워."],
    down: ["누워 있지 마! 아직 네 차례야!", "여신님, 잠깐만 눈감아 주세요!"],
    win: ["봤지? 여신께서는 겁 없는 쪽을 좋아하셔.", "오늘은 운이 좋네. 내일 몫까지 쓴 건 아니겠지."],
    rise: ["휴, 여신님 얼굴을 볼 뻔했네.", "고마워. 동전 하나 빚졌어."],
    focus: ["저 녀석 말이지? 좋아!", "거기에 걸게!"],
    boss: ["큰 놈이다. 큰 판이고."],
  },
};
