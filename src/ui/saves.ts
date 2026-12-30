// 이어하기의 저장: 캐릭터마다 진행 하나를 이 브라우저에 담고, 쉬는 틈마다 저절로 적는다.
// 무엇을 적는지는 src/sim/save.ts가 정한다. 여기서는 언제, 어디에 담는지만 맡는다.

import type { HostSession } from "../net/session";
import { type Save, tidySave } from "../sim/save";
import type { SimEvent } from "../sim/types";

const STORE = "alles.save.1.";
/** 저절로 적는 사이 (초). */
const EVERY = 4;
/** 적어 둘 만한 일. 다음 틈에 바로 적는다. */
const NEWS: SimEvent["kind"][] = ["end", "loot", "equip", "join", "rested", "level", "control", "talk", "reset"];

/** 저장이 막힌 곳에서는 창을 닫을 때까지만 남는다. */
const spare = new Map<string, string>();

export function readSave(id: string): Save | null {
  try {
    const raw = spare.get(id) ?? localStorage.getItem(STORE + id);
    return raw ? tidySave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export function dropSave(id: string): void {
  spare.delete(id);
  try {
    localStorage.removeItem(STORE + id);
  } catch {
    // 막힌 곳에는 지울 것도 없다
  }
}
/** 담긴 글 그대로. 서버와 맞출 때 쓴다. */
export function rawSave(id: string): string | null {
  try {
    return spare.get(id) ?? localStorage.getItem(STORE + id);
  } catch {
    return null;
  }
}
export function putRaw(id: string, raw: string): void {
  try {
    localStorage.setItem(STORE + id, raw);
    spare.delete(id);
  } catch {
    spare.set(id, raw);
  }
}
const ASIDE = "alles.spare.1.";
/** 다른 기기의 진행에 밀린 것을 하나 남겨 둔다. */
export function keepSpare(id: string, raw: string): void {
  try {
    localStorage.setItem(ASIDE + id, raw);
  } catch {
    // 남길 곳이 없다
  }
}
/** 밀려나 남아 있는 진행. */
export function readSpare(id: string): Save | null {
  try {
    const raw = localStorage.getItem(ASIDE + id);
    return raw ? tidySave(JSON.parse(raw)) : null;
  } catch {
    return null;
  }
}
export function dropSpare(id: string): void {
  try {
    localStorage.removeItem(ASIDE + id);
  } catch {
    // 막힌 곳에는 지울 것도 없다
  }
}
/** 밀려난 진행을 되살린다. 지금의 진행이 대신 그 자리에 남으므로, 마음이 바뀌면 도로 바꿀 수 있다. */
export function swapSpare(id: string): boolean {
  if (!readSpare(id)) return false;
  const now = rawSave(id), was = localStorage.getItem(ASIDE + id)!;
  putRaw(id, was);
  now ? keepSpare(id, now) : dropSpare(id);
  return true;
}

/** 브라우저에 담았으면 true. */
function writeSave(id: string, s: Save): boolean {
  const raw = JSON.stringify(s);
  try {
    localStorage.setItem(STORE + id, raw);
    spare.delete(id);
    return true;
  } catch {
    spare.set(id, raw);
    return false;
  }
}

export class Keeper {
  /** 지금 하고 있는 캐릭터. 메인 화면에서는 없다. */
  private id: string | null = null;
  private wait = 0;
  private age = 0;
  private tick = -1;
  private wrote = false;
  /** 새로 적었다. */
  onWrote: () => void = () => {};
  /** 브라우저에 담지 못하고 있으면 false. */
  kept = true;

  /** 이 캐릭터의 진행을 맡는다. null이면 그만둔다. */
  follow(id: string | null): void {
    this.id = id;
    this.wait = this.age = 0;
    this.tick = -1;
    this.wrote = !!id && !!readSave(id);
  }

  event(e: SimEvent): void {
    if (NEWS.includes(e.kind)) this.wait = 0;
  }

  update(dt: number, s: HostSession): void {
    if (!this.id) return;
    this.age += dt;
    if ((this.wait -= dt) <= 0) this.flush(s);
  }

  /** 적을 수 있으면 지금 적는다. */
  flush(s: HostSession): void {
    if (!this.id || s.world.tick === this.tick) return;
    const save = s.save();
    // 싸우는 중이면 곧 다시 본다
    if (!save) return void (this.wait = 0.25);
    this.tick = save.tick;
    this.wait = EVERY;
    this.age = 0;
    this.kept = writeSave(this.id, save);
    this.wrote = true;
    this.onWrote();
  }

  /** 마지막으로 적은 진행. */
  last(): Save | null {
    return this.id ? readSave(this.id) : null;
  }

  /** 설정 창에 적는 한 줄. */
  says(): string {
    if (!this.wrote) return "아직 저장된 것이 없다. 첫 장면이 끝나면 저장된다.";
    const n = Math.floor(this.age), when = n < 6 ? "방금" : n < 60 ? `${n}초 전에` : `${Math.floor(n / 60)}분 전에`;
    return `${when} 저장했다. 싸우거나 이야기하는 동안에는 저장하지 않는다.${this.kept ? "" : " 이 페이지에서는 저장이 막혀 있어, 창을 닫으면 사라진다."}`;
  }
}
