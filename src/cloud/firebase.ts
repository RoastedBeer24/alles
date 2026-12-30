// 파이어베이스와 이야기하는 유일한 곳. 규칙은 tools/rules.mjs가 뽑은 database.rules.json에 있다.
//
//   owner              주인의 uid
//   members/메일       초대받은 사람
//   heroes/uid/캐릭터  만든 캐릭터 (JSON 글). 지운 것은 { gone }으로 남겨, 다른 기기에 있던 것이 되살아나지 않게 한다
//   games/판           who(낀 사람 → 그 사람의 캐릭터), save(진행), busy(지금 하고 있는 사람). 판의 이름은 처음 연 캐릭터의 id
//   shelf/uid/판       남의 판에 낀 것
//   rooms/번호         방 (peers.ts)

import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, onAuthStateChanged, signInWithCredential, signInWithPopup, signOut, type User } from "firebase/auth";
import { connectDatabaseEmulator, type Database, get, getDatabase, onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, update } from "firebase/database";
import { type Cloud, isMail, type Live, mailKey, settle, type Shared, type Where } from "./cloud";
import { peerWire } from "./peers";

/** 이 기기에 담긴 것. 화면 쪽(roster.ts, saves.ts)이 내어 준다. */
export interface Home {
  /** 이 계정의 캐릭터 목록으로 바꾼다. null이면 계정 없이 하던 목록. */
  enter(uid: string | null): void;
  heroes(): { id: string; at: number; raw: string }[];
  /** 서버에서 온 것을 받아들인다. */
  merge(list: { id: string; raw: string }[]): void;
  /** 캐릭터가 바뀌거나 지워지면 불릴 것. */
  onHero(f: (id: string, raw: string) => void): void;
  save(id: string): string | null;
  putSave(id: string, raw: string): void;
  dropSave(id: string): void;
  /** 진행한 시간. 어긋났을 때 더 멀리 간 쪽을 고른다. */
  far(raw: string): number;
  /** 버려지는 쪽을 따로 남겨 둔다. */
  spare(id: string, raw: string): void;
}

/** 진행을 올리는 사이 (밀리초). */
const EVERY = 15000;
/** 서버가 대답하지 않으면 이 기기의 것으로 한다. */
const PATIENCE = 6000;
const soon = <T>(p: Promise<T>, ms = PATIENCE): Promise<T> => Promise.race([p, new Promise<never>((_, no) => setTimeout(() => no(new Error("늦음")), ms))]);
type Marks = Record<string, { rev: number; dirty: boolean }>;
interface Saved {
  rev: number;
  by: string;
  raw: string;
}

export async function start(emu: boolean, home: Home): Promise<Cloud> {
  // 호스팅이 제 설정을 이 주소로 내어 준다. 그래서 저장소에는 아무 설정도 적지 않는다
  const conf = emu ? { apiKey: "demo", projectId: "demo-alles", databaseURL: "http://127.0.0.1:9000?ns=demo-alles-default-rtdb" } : ((await (await fetch("/__/firebase/init.json")).json()) as { projectId: string; databaseURL?: string });
  const app = initializeApp({ ...conf, databaseURL: conf.databaseURL || `https://${conf.projectId}-default-rtdb.asia-southeast1.firebasedatabase.app` });
  const auth = getAuth(app), db = getDatabase(app);
  auth.languageCode = "ko";
  if (emu) connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true }), connectDatabaseEmulator(db, "127.0.0.1", 9000);
  const sky = new Sky(db, home, {
    in: () => signInWithPopup(auth, new GoogleAuthProvider().setCustomParameters({ prompt: "select_account" })).then(() => {}),
    out: () => signOut(auth),
  });
  if (emu) (window as unknown as { __login: unknown }).__login = (mail: string) => signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: mail, email: mail, email_verified: true })));
  onAuthStateChanged(auth, (u) => void sky.enter(u));
  return sky;
}

class Sky implements Cloud {
  where: Where = "wait";
  uid = "";
  mail = "";
  owner = false;
  shared: Shared[] = [];
  onChange = () => {};
  onTrouble: (text: string) => void = () => {};
  readonly openers;
  private marks: Marks = {};
  private busy = new Map<string, { uid: string; name: string; code?: string }>();
  private offs = new Map<string, () => void>();
  /** 지금 잡고 있는 판. */
  private held: { id: string; name: string; code: string } | null = null;
  private last = 0;
  private timer = 0;
  private line: Promise<unknown> = Promise.resolve();
  private told = false;

  constructor(private db: Database, private home: Home, private door: { in(): Promise<void>; out(): Promise<void> }) {
    this.openers = [peerWire(db, () => (this.where === "in" ? this.uid : ""))];
    home.onHero((id, raw) => {
      if (this.where !== "in") return;
      void this.put(`heroes/${this.uid}/${id}`, raw);
      if (raw.startsWith('{"gone"')) void this.quit(id).catch(() => {});
    });
    // 끊겼다 다시 이어지면 서버가 지운 표시를 도로 세운다
    onValue(ref(db, ".info/connected"), (s) => s.val() && this.held && this.where === "in" && void this.hold().catch(() => {}));
  }

  private at(path: string) {
    return ref(this.db, path);
  }
  private put(path: string, v: unknown): Promise<void> {
    return set(this.at(path), v).catch(() => {});
  }

  // ---- 들고 나기

  async enter(u: User | null): Promise<void> {
    for (const off of this.offs.values()) off();
    this.offs.clear();
    this.busy.clear();
    this.shared = [];
    this.uid = u?.uid ?? "";
    this.mail = u?.email ?? "";
    this.owner = false;
    if (!u) {
      this.home.enter(null);
      return this.go("out");
    }
    this.go("wait");
    const known = `alles.in.${u.uid}`;
    try {
      const mine = this.at("owner");
      let owner = (await soon(get(mine))).val() as string | null;
      // 아무도 없는 집에 처음 온 사람이 주인이다
      if (!owner) (await set(mine, u.uid)), (owner = u.uid);
      if (this.uid !== u.uid) return;
      this.owner = owner === u.uid;
      const ok = this.owner || (await soon(get(this.at(`members/${mailKey(this.mail)}`)))).val() === true;
      if (this.uid !== u.uid) return;
      if (!ok) return remember(known, null), this.go("stranger");
      remember(known, "1");
    } catch {
      if (this.uid !== u.uid) return;
      // 인터넷이 없을 때: 전에 들어온 적이 있는 기기면 이 기기의 것으로 한다
      if (!recall(known)) return this.go("stranger");
    }
    this.marks = JSON.parse(recall(`alles.marks.${u.uid}`) ?? "{}") as Marks;
    this.home.enter(u.uid);
    this.go("in");
    await this.sync();
  }
  private go(w: Where): void {
    this.where = w;
    this.onChange();
  }
  async signIn(): Promise<string> {
    try {
      await this.door.in();
      return "";
    } catch (e) {
      const code = (e as { code?: string }).code ?? "";
      if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return "";
      if (code === "auth/popup-blocked") return "브라우저가 로그인 창을 막았다. 주소창 옆에서 팝업을 허용하고 다시 누른다.";
      if (code === "auth/unauthorized-domain") return "이 주소는 로그인이 허용되지 않았다. 파이어베이스의 승인된 도메인에 더한다.";
      if (code === "auth/operation-not-allowed" || code === "auth/configuration-not-found") return "파이어베이스에서 구글 로그인이 아직 켜져 있지 않다.";
      return `로그인하지 못했다. 잠시 뒤에 다시 해 본다. (${code || "알 수 없음"})`;
    }
  }
  async signOut(): Promise<void> {
    this.release();
    await this.line.catch(() => {});
    await this.door.out();
  }

  // ---- 저장 맞추기

  private mark(id: string, m: { rev: number; dirty: boolean }): void {
    this.marks[id] = m;
    remember(`alles.marks.${this.uid}`, JSON.stringify(this.marks));
  }

  async sync(): Promise<void> {
    if (this.where !== "in") return;
    const uid = this.uid;
    await this.line.catch(() => {});
    try {
      const [heroes, shelf] = await soon(Promise.all([get(this.at(`heroes/${uid}`)), get(this.at(`shelf/${uid}`))]));
      if (this.uid !== uid) return;
      const there = (heroes.val() ?? {}) as Record<string, string>, at = (raw: string) => Number((JSON.parse(raw) as { at?: number }).at ?? 0);
      this.home.merge(Object.entries(there).map(([id, raw]) => ({ id, raw })));
      for (const h of this.home.heroes()) if (!there[h.id] || at(there[h.id]) < h.at) void this.put(`heroes/${uid}/${h.id}`, h.raw);
      this.shared = Object.entries((shelf.val() ?? {}) as Record<string, string>).map(([id, key]) => ({ id, key }));
      const own = this.home.heroes().map((h) => ({ id: h.id, key: h.id }));
      await soon(Promise.all([...own, ...this.shared].map((g) => this.meet(g.id, g.key).catch(() => {
        // 처음부터 다시 하거나 지운 판이면 더는 볼 수 없다
        this.shared = this.shared.filter((s) => s.id !== g.id);
      }))), 12000);
      if (this.uid !== uid) return;
      this.watch([...own, ...this.shared].map((g) => g.id));
    } catch {
      // 닿지 않으면 이 기기의 것으로 한다. 다음에 다시 맞춘다
    }
    this.onChange();
  }

  /** 판 하나를 서버와 맞춘다. */
  private async meet(id: string, key: string): Promise<void> {
    // 하고 있는 판은 건드리지 않는다
    if (this.held?.id === id) return;
    const there = (await get(this.at(`games/${id}/save`))).val() as Saved | null, raw = this.home.save(id), m = this.marks[id] ?? { rev: 0, dirty: false };
    const how = settle({ has: !!raw, rev: m.rev, dirty: m.dirty }, there?.rev ?? 0);
    if (how === "pull") this.pull(id, there!);
    else if (how === "clash") {
      const ours = this.home.far(raw!) > this.home.far(there!.raw);
      if (raw !== there!.raw) this.home.spare(id, ours ? there!.raw : raw!);
      if (ours) this.mark(id, { rev: there!.rev, dirty: true }), await this.push(id, key);
      else this.pull(id, there!);
    } else if (how === "push") this.mark(id, { rev: there?.rev ?? 0, dirty: true }), await this.push(id, key);
  }
  private pull(id: string, there: Saved): void {
    this.home.putSave(id, there.raw);
    this.mark(id, { rev: there.rev, dirty: false });
  }
  private async push(id: string, key: string): Promise<void> {
    const raw = this.home.save(id);
    if (!raw) return;
    const rev = (this.marks[id]?.rev ?? 0) + 1, me = this.at(`games/${id}/who/${this.uid}`);
    if (rev === 1 && !(await get(this.at(`games/${id}/who`))).exists()) await set(me, key);
    this.mark(id, { rev: rev - 1, dirty: false });
    try {
      await set(this.at(`games/${id}/save`), { rev, by: this.uid, raw, at: serverTimestamp() });
      this.mark(id, { rev, dirty: this.marks[id].dirty });
    } catch (e) {
      this.mark(id, { rev: rev - 1, dirty: true });
      throw e;
    }
  }

  private watch(ids: string[]): void {
    for (const id of ids) {
      if (this.offs.has(id)) continue;
      const off = onValue(this.at(`games/${id}/busy`), (s) => {
        const b = s.val() as { uid: string; name: string; code?: string } | null;
        b ? this.busy.set(id, b) : this.busy.delete(id);
        this.onChange();
      }, () => this.offs.delete(id));
      this.offs.set(id, off);
    }
  }
  live(id: string): Live | null {
    const b = this.busy.get(id);
    return b && b.uid !== this.uid ? { name: b.name, code: b.code ?? "" } : null;
  }

  // ---- 하고 있는 판

  async take(id: string, key: string, name: string): Promise<Live | null> {
    this.release();
    if (this.where !== "in") return null;
    try {
      return await soon((async () => {
        const who = this.at(`games/${id}/who/${this.uid}`);
        if (!(await get(who)).exists()) await set(who, key);
        const spot = this.at(`games/${id}/busy`), r = await runTransaction(spot, (b: { uid: string } | null) => (b && b.uid !== this.uid ? undefined : { uid: this.uid, name }), { applyLocally: false });
        if (!r.committed) {
          const b = r.snapshot.val() as { name: string; code?: string } | null;
          return { name: b?.name ?? "다른 사람", code: b?.code ?? "" };
        }
        await onDisconnect(spot).remove();
        await this.meet(id, key);
        this.held = { id, name, code: "" };
        this.told = false;
        this.watch([id]);
        return null;
      })());
    } catch {
      this.held = { id, name, code: "" };
      return null;
    }
  }
  /** 내가 하고 있다는 표시. */
  private async hold(): Promise<void> {
    const h = this.held;
    if (!h) return;
    const spot = this.at(`games/${h.id}/busy`);
    await onDisconnect(spot).remove();
    // 그사이에 판을 놓았으면 표시를 도로 세우지 않는다
    if (this.held !== h) return;
    await set(spot, { uid: this.uid, name: h.name, ...(h.code ? { code: h.code } : {}) });
  }
  release(): void {
    const h = this.held;
    if (!h) return;
    clearTimeout(this.timer);
    this.timer = 0;
    this.lift(h.id);
    this.held = null;
    const spot = this.at(`games/${h.id}/busy`);
    this.line = this.line.catch(() => {}).then(async () => {
      if (this.held?.id === h.id) return;
      await remove(spot);
      // 다음 사람이 세운 표시를 내가 끊길 때 지우지 않게 한다
      if ((this.held as { id: string } | null)?.id !== h.id) await onDisconnect(spot).cancel();
    }).catch(() => {});
  }
  opened(code: string): void {
    if (!this.held) return;
    this.held.code = code;
    void this.hold().catch(() => {});
  }
  wrote(now = false): void {
    const h = this.held;
    if (!h || this.where !== "in") return;
    this.mark(h.id, { rev: this.marks[h.id]?.rev ?? 0, dirty: true });
    const left = this.last + EVERY - Date.now();
    if (now || left <= 0) return clearTimeout(this.timer), (this.timer = 0), this.lift(h.id);
    this.timer ||= window.setTimeout(() => ((this.timer = 0), this.lift(h.id)), left);
  }
  /** 바뀐 것이 있으면 올린다. 앞의 것이 끝난 뒤에 차례로. */
  private lift(id: string): void {
    if (this.where !== "in" || !this.marks[id]?.dirty) return;
    this.last = Date.now();
    this.line = this.line.catch(() => {}).then(async () => {
      if (!this.marks[id]?.dirty) return;
      try {
        await this.push(id, id);
      } catch {
        const there = (await get(this.at(`games/${id}/save`)).catch(() => null))?.val() as Saved | null | undefined;
        if (!there) return;
        // 같은 사람의 다른 창이면 이어서 적고, 다른 사람이 이어서 했으면 그쪽을 지킨다
        if (there.by === this.uid) {
          // 서버에 닿지 못한 채 옛 진행으로 시작했을 수 있다. 더 나아간 쪽을 지우지 않고 남겨 둔다
          const raw = this.home.save(id);
          if (raw && raw !== there.raw && this.home.far(there.raw) > this.home.far(raw)) this.home.spare(id, there.raw);
          return this.mark(id, { rev: there.rev, dirty: true }), this.push(id, id).catch(() => {});
        }
        if (!this.told) (this.told = true), this.onTrouble("그사이 다른 사람이 이 판을 이어서 했다. 지금의 진행은 서버에 올라가지 않는다.");
      }
    });
  }
  share(uid: string, key: string): void {
    const h = this.held;
    if (!h || !uid || uid === this.uid || this.where !== "in" || !/^[A-Za-z0-9]{1,128}$/.test(uid)) return;
    void this.line.then(() => update(ref(this.db), { [`games/${h.id}/who/${uid}`]: key, [`shelf/${uid}/${h.id}`]: key })).catch(() => {});
  }

  async leave(id: string): Promise<string> {
    if (!this.shared.some((g) => g.id === id) || this.held?.id === id) return "";
    try {
      await soon(this.quit(id));
      await soon(remove(this.at(`shelf/${this.uid}/${id}`)));
    } catch {
      return "빠지지 못했다. 인터넷이 이어졌는지 보고 다시 해 본다.";
    }
    this.offs.get(id)?.();
    this.offs.delete(id);
    this.busy.delete(id);
    this.shared = this.shared.filter((g) => g.id !== id);
    delete this.marks[id];
    remember(`alles.marks.${this.uid}`, JSON.stringify(this.marks));
    this.home.dropSave(id);
    this.onChange();
    return "";
  }
  changed(id: string): void {
    this.mark(id, { rev: this.marks[id]?.rev ?? 0, dirty: true });
  }

  /** 지운 캐릭터의 판에서 빠진다. 함께하던 사람이 없으면 진행도 지운다. */
  private async quit(id: string): Promise<void> {
    const who = this.at(`games/${id}/who`), all = Object.keys(((await get(who)).val() ?? {}) as object);
    if (all.every((u) => u === this.uid)) await remove(this.at(`games/${id}/save`));
    await remove(this.at(`games/${id}/who/${this.uid}`));
  }

  // ---- 초대

  async members(): Promise<string[]> {
    try {
      return Object.keys(((await soon(get(this.at("members")))).val() ?? {}) as object).map((k) => k.replaceAll(",", "."));
    } catch {
      return [];
    }
  }
  async invite(mail: string): Promise<string> {
    if (!isMail(mail)) return "메일 주소를 다시 확인한다.";
    try {
      await soon(set(this.at(`members/${mailKey(mail)}`), true));
      return "";
    } catch {
      return "초대하지 못했다. 잠시 뒤에 다시 해 본다.";
    }
  }
  expel(mail: string): Promise<void> {
    return remove(this.at(`members/${mailKey(mail)}`)).catch(() => {});
  }
}

const recall = (k: string): string | null => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
const remember = (k: string, v: string | null): void => {
  try {
    v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v);
  } catch {
    // 막힌 곳에서는 다음에 다시 묻는다
  }
};
