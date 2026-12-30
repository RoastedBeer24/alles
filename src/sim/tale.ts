// 임무 기록의 진행: 있었던 일(깃발)을 보고 src/story/quests.ts의 줄을 차례로 적는다.
// 한 번 적힌 줄은 남는다. 끝난 임무에는 더 적지 않는다.

import { known } from "../maps/realm";
import { goalOf, type Has, QUESTS, stateOf } from "../story/quests";
import type { World } from "./world";

const EVERY = 10;
export interface BookState {
  /** 적힌 줄의 이름 ("임무.줄"), 적힌 차례대로. */
  tale: string[];
  /** 지금 할 일의 이름 ("임무.할일"). */
  goals: string[];
  /** 세계 지도에서 아는 곳과 길 (src/maps/realm.ts). */
  realm: string[];
  /** 지도에서 골라 바로 갈 수 있는 곳 (trail.ts). */
  trek: string[];
}

export class Tale {
  /** 화면에 보내는 것. 바뀔 때만 새 객체가 된다. */
  state: BookState = { tale: [], goals: [], realm: [], trek: [] };

  constructor(private world: World) {}

  private get has(): Has {
    const { flags, done } = this.world.party;
    return (...names) => names.every((n) => (n[0] === "~" ? done.has(n) : flags.has(n)));
  }

  step(): void {
    if (this.world.tick % EVERY === 0) this.write();
  }

  /** 새로 있었던 일을 적는다. quiet면 알리지 않는다. */
  write(quiet = false): void {
    const h = this.has, w = this.world, tale = [...this.state.tale], goals: string[] = [];
    for (const [id, q] of Object.entries(QUESTS)) {
      const was = stateOf(id, tale);
      let now = was, n = 0;
      if (was === "open" || !was)
        for (const e of q.entries) {
          const key = `${id}.${e.id}`;
          if (tale.includes(key) || (e.end === "fail" && !now) || !e.if(h)) continue;
          tale.push(key);
          n++;
          now = e.end ?? "open";
          if (e.end) break;
        }
      if (n && !quiet) w.events.push({ kind: "quest", tick: w.tick, quest: id, state: now === "open" ? (was ? "add" : "new") : now! });
      if (now === "open") for (const g of q.goals) if (g.if(h)) goals.push(`${id}.${g.id}`);
    }
    const realm = known((f) => h(f), goals.flatMap((g) => goalOf(g)?.at?.map((a) => a.split(":")[0]) ?? [])), trek = w.trail.open;
    if (tale.length !== this.state.tale.length || goals.join() !== this.state.goals.join() || realm.join() !== this.state.realm.join() || trek !== this.state.trek) this.state = { tale, goals, realm, trek };
  }

  /** 저장된 기록을 읽는다. 기록이 없던 때의 저장이면 있었던 일에서 되짚어 적는다. */
  load(tale: string[] | undefined): void {
    this.state = { tale: tale ?? [], goals: [], realm: [], trek: [] };
    this.write(!tale);
  }

  /** 싸우기 전으로 돌아가면, 이제는 있었던 일이 아닌 끝맺음을 지운다. */
  reset(): void {
    const h = this.has;
    this.state = {
      tale: this.state.tale.filter((k) => {
        const [q, id] = k.split("."), e = QUESTS[q].entries.find((o) => o.id === id)!;
        return !e.end || e.if(h);
      }),
      goals: [],
      realm: [],
      trek: [],
    };
    this.write(true);
  }
}
