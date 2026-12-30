// 데이터베이스 규칙을 흉내 서버에서 시험한다: tools/emu.sh node tools/rules-test.mjs
// 주인, 초대받은 친구 둘, 모르는 사람이 각자 할 수 있는 것과 없는 것을 해 본다.
import { initializeApp } from "firebase/app";
import { connectAuthEmulator, getAuth, GoogleAuthProvider, signInWithCredential } from "firebase/auth";
import { connectDatabaseEmulator, get, getDatabase, goOffline, ref, remove, runTransaction, serverTimestamp, set, update } from "firebase/database";

const DBURL = "http://127.0.0.1:9000?ns=demo-alles-default-rtdb";
await fetch("http://127.0.0.1:9000/.json?ns=demo-alles-default-rtdb", { method: "DELETE", headers: { Authorization: "Bearer owner" } });
const dbs = [];
const join = async (mail, ok = true) => {
  const app = initializeApp({ apiKey: "demo", projectId: "demo-alles", databaseURL: DBURL }, mail), auth = getAuth(app), db = getDatabase(app);
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectDatabaseEmulator(db, "127.0.0.1", 9000);
  dbs.push(db);
  const { user } = await signInWithCredential(auth, GoogleAuthProvider.credential(JSON.stringify({ sub: mail, email: mail, email_verified: ok })));
  return { uid: user.uid, put: (p, v) => set(ref(db, p), v), get: async (p) => (await get(ref(db, p))).val(), del: (p) => remove(ref(db, p)), many: (o) => update(ref(db), o), grab: (p, f) => runTransaction(ref(db, p), f, { applyLocally: false }) };
};
let bad = 0, n = 0;
const can = async (what, p) => (n++, p().then(() => {}, (e) => (bad++, console.log("막히면 안 되는데 막혔다:", what, e.message))));
const cannot = async (what, p) => (n++, p().then(() => (bad++, console.log("막혀야 하는데 된다:", what)), () => {}));

const [a, b, c, x] = [await join("host.one@gmail.com"), await join("B.friend@gmail.com"), await join("c@gmail.com"), await join("evil@gmail.com")];
await cannot("남을 주인으로", () => a.put("owner", b.uid));
await can("처음 온 사람이 주인", () => a.put("owner", a.uid));
await cannot("주인 바꾸기", () => x.put("owner", x.uid));
await cannot("주인 지우기", () => a.del("owner"));
await cannot("모르는 사람이 저를 초대", () => x.put("members/evil@gmail,com", true));
await can("주인이 초대", () => a.put("members/b,friend@gmail,com", true));
await can("주인이 초대", () => a.put("members/c@gmail,com", true));
await can("제가 초대됐는지 보기", () => b.get("members/b,friend@gmail,com"));
await cannot("친구가 명단 보기", () => b.get("members"));
await cannot("친구가 남을 초대", () => b.put("members/evil@gmail,com", true));

await can("제 캐릭터", () => b.put(`heroes/${b.uid}/mira1`, "{}"));
await cannot("남의 캐릭터 보기", () => a.get(`heroes/${b.uid}`));
await cannot("모르는 사람의 캐릭터", () => x.put(`heroes/${x.uid}/evil1`, "{}"));

const save = (u, rev, raw = "{}") => ({ rev, by: u.uid, raw, at: serverTimestamp() });
await can("없는 판 살피기", () => a.get("games/aren1"));
await cannot("끼지 않고 저장", () => a.put("games/aren1/save", save(a, 1)));
await can("새 판에 끼기", () => a.put(`games/aren1/who/${a.uid}`, "aren1"));
await can("첫 저장", () => a.put("games/aren1/save", save(a, 1)));
await cannot("번호를 건너뛴 저장", () => a.put("games/aren1/save", save(a, 3)));
await cannot("같은 번호로 다시", () => a.put("games/aren1/save", save(a, 1)));
await can("다음 저장", () => a.put("games/aren1/save", save(a, 2)));
await cannot("남의 이름으로 저장", () => a.put("games/aren1/save", { ...save(a, 3), by: b.uid }));
await cannot("너무 큰 저장", () => a.put("games/aren1/save", save(a, 3, "x".repeat(400001))));
await cannot("친구가 끼지 않은 판 보기", () => b.get("games/aren1"));
await cannot("친구가 스스로 끼기", () => b.put(`games/aren1/who/${b.uid}`, "mira1"));
await cannot("모르는 사람이 새 판", () => x.put(`games/evil1/who/${x.uid}`, "evil1"));
await can("판의 사람이 친구를 끼우기", () => a.many({ [`games/aren1/who/${b.uid}`]: "mira1", [`shelf/${b.uid}/aren1`]: "mira1" }));
await cannot("끼지 않은 사람이 남의 선반에", () => c.put(`shelf/${b.uid}/aren1`, "zzzz"));
await can("친구가 이어서 저장", () => b.put("games/aren1/save", save(b, 3)));
await cannot("앞서 보던 것으로 덮어쓰기", () => a.put("games/aren1/save", save(a, 3)));
await can("하고 있다고 표시", () => b.grab("games/aren1/busy", (v) => (v ? undefined : { uid: b.uid, name: "미라" })));
await cannot("남이 하는 판 뺏기", () => a.put("games/aren1/busy", { uid: a.uid, name: "아렌" }));
await cannot("남의 표시 지우기", () => a.del("games/aren1/busy"));
await can("방 번호 적기", () => b.put("games/aren1/busy", { uid: b.uid, name: "미라", code: "123456" }));
await can("표시 지우기", () => b.del("games/aren1/busy"));
await cannot("판에 엉뚱한 것", () => a.put("games/aren1/etc", 1));

await can("친구가 스스로 빠지기", () => b.del(`games/aren1/who/${b.uid}`));
await can("제 선반에서 지우기", () => b.del(`shelf/${b.uid}/aren1`));
await cannot("빠진 사람이 판 보기", () => b.get("games/aren1/save"));

await can("방 열기", () => a.put("rooms/123456", { host: a.uid, at: serverTimestamp() }));
await cannot("남의 방 뺏기", () => b.put("rooms/123456", { host: b.uid, at: serverTimestamp() }));
await cannot("남의 방 닫기", () => b.del("rooms/123456"));
await cannot("모르는 사람이 방 보기", () => x.get("rooms/123456/host"));
await cannot("엉뚱한 번호의 방", () => a.put("rooms/abc", { host: a.uid, at: serverTimestamp() }));
await can("방이 있는지", () => b.get("rooms/123456/host"));
await can("부르기", () => b.put("rooms/123456/calls/k1", { from: b.uid, offer: "{}" }));
await cannot("남의 이름으로 부르기", () => c.put("rooms/123456/calls/k2", { from: b.uid, offer: "{}" }));
await cannot("없는 방 부르기", () => b.put("rooms/999999/calls/k1", { from: b.uid }));
await cannot("남의 부름 엿듣기", () => c.get("rooms/123456/calls/k1"));
await cannot("남의 부름에 말 넣기", () => c.put("rooms/123456/calls/k1/up", "x"));
await cannot("손님이 제게 답하기", () => b.put("rooms/123456/calls/k1/answer", "x"));
await can("주인이 듣기", () => a.get("rooms/123456/calls"));
await can("주인이 답하기", () => a.put("rooms/123456/calls/k1/answer", "{}"));
await can("올려 보내기", () => b.put("rooms/123456/calls/k1/up", "글"));
await can("내려 보내기", () => a.put("rooms/123456/calls/k1/down", "글"));
await can("부름 거두기", () => b.del("rooms/123456/calls/k1"));
await can("방 닫기", () => a.del("rooms/123456"));
await can("명단에서 빼기", () => a.del("members/c@gmail,com"));
await cannot("빠진 사람", () => c.get("rooms/123456/host"));
await cannot("뿌리 보기", () => a.get("/"));

console.log(`규칙 ${n}가지 가운데 ${n - bad}가지가 뜻대로다`);
for (const d of dbs) goOffline(d);
process.exit(bad ? 1 : 0);
