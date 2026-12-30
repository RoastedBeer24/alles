// 데이터베이스의 규칙을 뽑는다: node tools/rules.mjs → database.rules.json
// 같은 조건이 여러 곳에 되풀이되므로 여기서 이름을 붙여 한 번만 적는다. 무엇이 어디에 담기는지는 src/cloud/firebase.ts에 있다.
import { writeFileSync } from "node:fs";

const OWNER = "auth != null && root.child('owner').val() === auth.uid";
/** 초대받은 사람: 주인이거나, 확인된 메일이 명단에 있다. 메일의 점은 열쇠에 쓸 수 없어 쉼표로 바꾼다. */
const IN = "auth != null && (root.child('owner').val() === auth.uid || (auth.token.email_verified === true && root.child('members/' + auth.token.email.toLowerCase().replace('.', ',')).val() === true))";
const both = (...c) => c.map((q) => `(${q})`).join(" && ");
const text = (most, least = 1) => `newData.isString() && newData.val().length >= ${least} && newData.val().length <= ${most}`;
const none = { ".validate": false };

/** 이 판에 낀 사람인가 (쓰기 전의 상태로 본다). */
const PLAYS = "root.child('games/' + $game + '/who/' + auth.uid).exists()";
const HOST = "root.child('rooms/' + $code + '/host').val() === auth.uid";
const CALLER = "data.child('from').val() === auth.uid || (!data.exists() && newData.child('from').val() === auth.uid)";

const rules = {
  // 맨 처음 로그인한 사람이 주인이 된다. 한 번 정해지면 바뀌지 않는다
  owner: { ".read": "auth != null", ".write": "auth != null && auth.token.email_verified === true && !data.exists() && newData.val() === auth.uid" },
  members: {
    ".read": OWNER,
    $mail: { ".read": "auth != null && auth.token.email_verified === true && auth.token.email.toLowerCase().replace('.', ',') === $mail", ".write": OWNER, ".validate": "newData.val() === true" },
  },
  heroes: { $uid: { ".read": both("auth.uid === $uid", IN), $id: { ".write": both("auth.uid === $uid", IN), ".validate": text(4000) } } },
  // 남의 판에 낀 적이 있으면 여기에 그 판과 내 캐릭터가 적힌다
  shelf: { $uid: { ".read": both("auth.uid === $uid", IN), $game: { ".write": both(IN, `auth.uid === $uid || ${PLAYS}`), ".validate": text(20, 4) } } },
  games: {
    $game: {
      ".read": both(IN, `!data.exists() || ${PLAYS}`),
      who: { $uid: { ".write": both(IN, `${PLAYS} || (auth.uid === $uid && !root.child('games/' + $game).exists())`), ".validate": text(20, 4) } },
      save: {
        ".write": both(IN, PLAYS),
        // 남이 그사이에 이어서 한 진행을 덮어쓰지 않게, 바로 앞의 것을 보고 적은 것만 받는다
        ".validate": "newData.hasChildren(['rev', 'by', 'raw', 'at']) && newData.child('rev').val() === (data.exists() ? data.child('rev').val() + 1 : 1)",
        rev: { ".validate": "newData.isNumber()" }, by: { ".validate": "newData.val() === auth.uid" }, raw: { ".validate": text(400000) }, at: { ".validate": "newData.val() === now" }, $x: none,
      },
      // 지금 이 판을 하고 있는 사람. 접속이 끊기면 서버가 지운다
      busy: {
        ".write": both(IN, PLAYS, "!data.exists() || data.child('uid').val() === auth.uid"),
        ".validate": "newData.hasChildren(['uid', 'name'])",
        uid: { ".validate": "newData.val() === auth.uid" }, name: { ".validate": text(12) }, code: { ".validate": "newData.isString() && newData.val().matches(/^[0-9]{6}$/)" }, $x: none,
      },
      $x: none,
    },
  },
  rooms: {
    $code: {
      ".validate": "$code.matches(/^[0-9]{6}$/)",
      // 열두 시간 넘게 남은 방은 주인 없는 방으로 본다
      ".write": both(IN, "!data.exists() || data.child('host').val() === auth.uid || data.child('at').val() < now - 43200000", "!newData.exists() || newData.child('host').val() === auth.uid"),
      host: { ".read": IN, ".validate": "newData.val() === auth.uid || newData.val() === data.val()" },
      at: { ".validate": "newData.isNumber() && newData.val() <= now" },
      calls: {
        ".read": both(IN, HOST),
        $call: {
          ".read": both(IN, "data.child('from').val() === auth.uid"),
          ".write": both(IN, "root.child('rooms/' + $code + '/host').exists()", CALLER),
          from: { ".validate": "newData.isString()" }, offer: { ".validate": text(20000) }, up: { ".validate": text(20000) },
          answer: { ".write": both(IN, HOST, "data.parent().exists()"), ".validate": both(text(20000), `newData.val() === data.val() || ${HOST}`) }, down: { ".write": both(IN, HOST, "data.parent().exists()"), ".validate": both(text(200000), `newData.val() === data.val() || ${HOST}`) },
          $x: none,
        },
      },
      $x: none,
    },
  },
};
writeFileSync(new URL("../database.rules.json", import.meta.url), JSON.stringify({ rules: { ".read": false, ".write": false, ...rules } }, null, 2) + "\n");
