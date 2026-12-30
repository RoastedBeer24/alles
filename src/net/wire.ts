// 통로: 방 번호가 같은 사람들 사이에 글을 나른다. 글은 빠지거나 뒤바뀌거나 두 번 올 수 있다 (host.ts와 guest.ts가 견딘다).
//
//  - 같은 브라우저의 다른 창: BroadcastChannel
//  - 아티팩트 페이지: 그 페이지를 함께 열어 둔 사람끼리 잇는 room 기능. 로그인한 사람만 된다
// 나중에 로그인과 주소를 붙이면 PC끼리 바로 잇는 WebRTC가 같은 꼴로 들어온다.

export interface Wire {
  name: string;
  /** 1초에 보내도 되는 횟수. */
  rate: number;
  /** to가 있으면 그 사람(보낸 글의 from)에게만 가면 된다. 가려 보낼 수 없는 통로는 모두에게 보낸다. 받는 쪽이 제 것만 읽는다. */
  send(text: string, to?: string): void;
  close(): void;
}
export type Side = "host" | "guest";
/** 통로를 연다. 글이 오면 hear를 부른다. 여기서 쓸 수 없는 통로면 null. */
export type Opener = (code: string, side: Side, hear: (text: string) => void) => Promise<Wire | null>;

export const newCode = (): string => String(Math.floor(Math.random() * 1e6)).padStart(6, "0");
/** 사람이 적은 방 번호에서 숫자만 남긴다. */
export const tidyCode = (s: string): string => s.replace(/\D/g, "").slice(0, 6);

export const tabWire: Opener = async (code, side, hear) => {
  try {
    const c = new BroadcastChannel(`alles.room.${code}`);
    c.onmessage = (e) => {
      const m = e.data as { by?: Side; text?: unknown } | null;
      if (m && m.by !== side && typeof m.text === "string") hear(m.text);
    };
    return { name: "같은 브라우저", rate: 30, send: (text) => c.postMessage({ by: side, text }), close: () => c.close() };
  } catch {
    return null;
  }
};

// ---- 아티팩트의 room

interface Peer {
  peer: string;
  sameTab: boolean;
  presence: Record<string, unknown>;
}
interface NamedRoom {
  emit(topic: string, data: unknown): Promise<void>;
  on(topic: string, f: (m: { peer: string; sameTab: boolean; data?: unknown }) => void): () => void;
  presence(patch: Record<string, unknown>): Promise<void>;
  onPeers(f: (c: { peers: readonly Peer[] }) => void): () => void;
  leave(): Promise<void>;
}
interface Claude {
  use(name: "room"): Promise<{ join(name: string): Promise<NamedRoom> } | null>;
}
/** 한 번에 보낼 수 있는 것은 JSON으로 4KB까지다. */
const PIECE = 3600;
/** 1초에 40번을 넘기면 버려진다. 여유를 둔다. */
const PIECES = 32;

const deflate = async (text: string): Promise<string> => {
  const raw = new Uint8Array(await new Response(new Blob([text]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
  let s = "";
  for (let i = 0; i < raw.length; i += 8192) s += String.fromCharCode(...raw.subarray(i, i + 8192));
  return btoa(s);
};
const inflate = (b64: string): Promise<string> => new Response(new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();

export const roomWire: Opener = async (code, side, hear) => {
  try {
    const room = await (window as unknown as { claude?: Claude }).claude?.use("room");
    if (!room) return null;
    const r = await room.join(`alles-${code}`);
    let live = true;
    if (side === "guest") {
      // 보내기는 누구나 할 수 있는 presence로. 늘 마지막 것만 남으므로 밀리지 않는다
      const heap = new Map<string, { n: number; got: string[]; left: number }>();
      r.on("s", (m) => {
        const d = m.data as { n?: unknown; i?: unknown; k?: unknown; d?: unknown } | null;
        if (m.sameTab || !d || typeof d.n !== "number" || typeof d.i !== "number" || typeof d.k !== "number" || typeof d.d !== "string" || d.k > 64) return;
        let h = heap.get(m.peer);
        if (!h || h.n < d.n || d.n < h.n - 500) heap.set(m.peer, (h = { n: d.n, got: [], left: d.k }));
        if (h.n !== d.n || h.got[d.i] !== undefined) return;
        h.got[d.i] = d.d;
        if (--h.left === 0) void inflate(h.got.join("")).then((t) => live && hear(t), () => {});
      });
      return { name: "아티팩트", rate: 20, send: (text) => void r.presence({ up: text }).catch(() => {}), close: () => ((live = false), void r.leave().catch(() => {})) };
    }
    const heard = new Map<string, unknown>();
    r.onPeers(({ peers }) => {
      for (const p of peers) {
        const up = p.presence.up;
        if (p.sameTab || typeof up !== "string" || heard.get(p.peer) === up) continue;
        heard.set(p.peer, up);
        hear(up);
      }
    });
    let n = 0, room4 = PIECES, at = performance.now();
    return {
      name: "아티팩트", rate: 12,
      send: (text) => {
        void deflate(text).then((b) => {
          const now = performance.now(), k = Math.max(1, Math.ceil(b.length / PIECE));
          room4 = Math.min(PIECES * 2, room4 + ((now - at) / 1000) * PIECES);
          at = now;
          // 모자라면 이번 것은 건너뛴다. 다음 것이 빠진 것까지 담는다
          if (!live || k > room4) return;
          room4 -= k;
          n++;
          for (let i = 0; i < k; i++) void r.emit("s", { n, i, k, d: b.slice(i * PIECE, (i + 1) * PIECE) }).catch(() => {});
        }, () => {});
      },
      close: () => ((live = false), void r.leave().catch(() => {})),
    };
  } catch {
    return null;
  }
};

export const OPENERS: Opener[] = [tabWire, roomWire];
