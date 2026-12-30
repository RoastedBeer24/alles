// 다른 집의 PC끼리 잇는 통로. 서로를 찾는 일만 서버(실시간 데이터베이스)를 거치고, 이어지면 바로 주고받는다 (WebRTC).
// 공유기가 막아 바로 이어지지 않으면 같은 글을 서버를 거쳐 나른다. 느리지만 함께할 수는 있다.
//
//   rooms/번호/host, at           방을 연 사람
//   rooms/번호/calls/부름          from(누가), offer와 answer(WebRTC의 인사), up과 down(서버를 거칠 때 마지막으로 보낸 글)

import { type Database, get, onChildAdded, onChildRemoved, onDisconnect, onValue, push, ref, remove, serverTimestamp, set } from "firebase/database";
import type { Opener, Wire } from "../net/wire";

const ICE: RTCConfiguration = { iceServers: [{ urls: ["stun:stun.l.google.com:19302", "stun:stun.cloudflare.com:3478"] }] };
/** 바로 잇기를 이만큼 기다린 뒤에는 서버를 거친다 (밀리초). */
const TRY = 6000;
const DIRECT = 30, RELAY = 12;

/** 모을 길을 다 모은 뒤 한 번에 건넨다. 오가는 횟수가 줄어 코드가 단순하다. */
const gathered = (pc: RTCPeerConnection): Promise<string> =>
  new Promise((ok) => {
    const done = () => ok(JSON.stringify(pc.localDescription));
    if (pc.iceGatheringState === "complete") return done();
    pc.addEventListener("icegatheringstatechange", () => pc.iceGatheringState === "complete" && done());
    setTimeout(done, 1500);
  });

/** 서버를 거쳐 보내기. 앞의 것이 아직 가는 중이면 쌓지 않고 건너뛴다 (글이 빠져도 다음 글이 메운다). */
const relay = (db: Database, path: string) => {
  let flying = 0, at = 0;
  return (text: string) => {
    const now = performance.now();
    if (flying > 3 || now - at < 1000 / RELAY / 1.5) return;
    at = now;
    flying++;
    void set(ref(db, path), text).catch(() => {}).then(() => flying--);
  };
};

export const peerWire = (db: Database, uid: () => string): Opener => async (code, side, hear) => {
  const me = uid();
  if (!me) return null;
  try {
    return side === "host" ? await receive(db, code, me, hear) : await call(db, code, me, hear);
  } catch (e) {
    console.warn("통로를 열지 못했다", e);
    return null;
  }
};

/** 글을 보낸 사람 (guest.ts가 붙이는 이름). */
const by = (text: string): string => /"from":"([^"]{1,40})"/.exec(text)?.[1] ?? "";

async function receive(db: Database, code: string, me: string, hear: (t: string) => void): Promise<Wire> {
  const room = `rooms/${code}`, peers = new Map<string, { pc: RTCPeerConnection | null; ch: RTCDataChannel | null; heard: number; who: string; down: (t: string) => void; off: () => void }>();
  const stand = async () => {
    await onDisconnect(ref(db, room)).remove();
    await set(ref(db, room), { host: me, at: serverTimestamp() });
  };
  await stand();
  let first = true;
  const offs = [
    // 끊기면 서버가 방을 지운다. 다시 이어지면 같은 번호로 도로 세운다
    onValue(ref(db, ".info/connected"), (s) => {
      if (s.val() && !first) void stand().catch(() => {});
      if (s.val()) first = false;
    }),
    onChildAdded(ref(db, `${room}/calls`), (s) => {
      const id = s.key!, path = `${room}/calls/${id}`, p = { pc: null as RTCPeerConnection | null, ch: null as RTCDataChannel | null, heard: -1e9, who: "", down: relay(db, `${path}/down`), off: () => {} };
      peers.set(id, p);
      p.off = onValue(ref(db, `${path}/up`), (u) => {
        if (typeof u.val() !== "string") return;
        p.heard = performance.now();
        p.who = by(u.val() as string) || p.who;
        hear(u.val() as string);
      });
      const offer = s.child("offer").val() as string | null;
      if (offer) void (async () => {
        const pc = (p.pc = new RTCPeerConnection(ICE));
        pc.ondatachannel = (e) => {
          p.ch = e.channel;
          p.ch.onmessage = (m) => {
            if (typeof m.data !== "string") return;
            p.who = by(m.data) || p.who;
            hear(m.data);
          };
        };
        await pc.setRemoteDescription(JSON.parse(offer) as RTCSessionDescriptionInit);
        await pc.setLocalDescription(await pc.createAnswer());
        await set(ref(db, `${path}/answer`), await gathered(pc));
      })().catch(() => {});
    }),
    onChildRemoved(ref(db, `${room}/calls`), (s) => {
      const p = peers.get(s.key!);
      p?.off();
      // 바로 이어진 사람은 서버와 끊겨도 계속 함께한다
      if (p && p.ch?.readyState !== "open") p.pc?.close(), peers.delete(s.key!);
    }),
  ];
  return {
    name: "인터넷", rate: DIRECT,
    send: (text, to) => {
      for (const p of peers.values()) {
        // 셋이 들어와 있으면 남의 글까지 세 곱절로 나간다. 누구인지 아는 사람에게는 제 것만 보낸다
        if (to && p.who && p.who !== to) continue;
        if (p.ch?.readyState === "open") p.ch.bufferedAmount < 262144 && p.ch.send(text);
        else if (performance.now() - p.heard < 5000) p.down(text);
      }
    },
    close: () => {
      for (const off of offs) off();
      for (const p of peers.values()) p.off(), p.pc?.close();
      peers.clear();
      void remove(ref(db, room)).catch(() => {});
    },
  };
}

async function call(db: Database, code: string, me: string, hear: (t: string) => void): Promise<Wire | null> {
  if (!(await get(ref(db, `rooms/${code}/host`))).exists()) return null;
  const spot = push(ref(db, `rooms/${code}/calls`)), path = `rooms/${code}/calls/${spot.key}`, up = relay(db, `${path}/up`), offs: (() => void)[] = [];
  let pc: RTCPeerConnection | null = null, ch: RTCDataChannel | null = null, live = true;
  // 순서를 맞추거나 다시 보내지 않는다. 늦은 글을 기다리느니 다음 글을 받는 편이 빠르다
  const direct = async (): Promise<void> => {
    pc = new RTCPeerConnection(ICE);
    ch = pc.createDataChannel("alles", { ordered: false, maxRetransmits: 0 });
    ch.onmessage = (m) => live && typeof m.data === "string" && hear(m.data);
    await pc.setLocalDescription(await pc.createOffer());
    const offer = await gathered(pc);
    // 규칙은 이미 있는 것만 지우게 하므로, 적은 뒤에 "끊기면 지운다"를 건다
    await set(spot, { from: me, offer });
    await onDisconnect(spot).remove();
    offs.push(onValue(ref(db, `${path}/answer`), (s) => {
      if (typeof s.val() === "string" && pc?.signalingState === "have-local-offer") void pc.setRemoteDescription(JSON.parse(s.val() as string) as RTCSessionDescriptionInit).catch(() => {});
    }));
    await new Promise<void>((ok) => {
      ch!.addEventListener("open", () => ok());
      setTimeout(ok, TRY);
    });
  };
  await direct().catch(async (e) => {
    console.warn("바로 잇지 못했다", e);
    // WebRTC를 쓸 수 없는 브라우저
    await set(spot, { from: me });
    await onDisconnect(spot).remove();
  });
  const open = () => ch?.readyState === "open";
  offs.push(onValue(ref(db, `${path}/down`), (s) => live && !open() && typeof s.val() === "string" && hear(s.val() as string)));
  return {
    get name() {
      return open() ? "인터넷" : "서버를 거쳐";
    },
    get rate() {
      return open() ? DIRECT : RELAY;
    },
    send: (text) => (open() ? ch!.send(text) : up(text)),
    close: () => {
      live = false;
      for (const off of offs) off();
      pc?.close();
      void remove(spot).catch(() => {});
    },
  };
}
