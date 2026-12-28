import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { isMail, mailKey, settle } from "../src/cloud/cloud";
import { josa } from "../src/ui/dom";

describe("서버와 맞추기", () => {
  it("어느 쪽이 새것인지에 따라 올리거나 받는다", () => {
    const h = (has: boolean, rev: number, dirty: boolean) => ({ has, rev, dirty });
    expect(settle(h(false, 0, false), 0)).toBe("none");
    expect(settle(h(true, 0, false), 0)).toBe("push");
    expect(settle(h(false, 3, false), 3)).toBe("pull");
    expect(settle(h(true, 3, false), 3)).toBe("none");
    expect(settle(h(true, 3, true), 3)).toBe("push");
    expect(settle(h(true, 3, false), 5)).toBe("pull");
    // 양쪽에서 따로 더 했거나, 맞춘 적 없는 것이 서로 다를 때
    expect(settle(h(true, 3, true), 5)).toBe("clash");
    expect(settle(h(true, 0, false), 5)).toBe("clash");
  });

  it("메일을 명단의 열쇠로 바꾼다", () => {
    expect(mailKey(" B.Friend@Gmail.com ")).toBe("b,friend@gmail,com");
    expect(["a@b.co", "a.b+c@d.com"].every(isMail)).toBe(true);
    expect(["", "a", "a@b", "a b@c.com", "a/b@c.com", "a,b@c.com"].some(isMail)).toBe(false);
  });

  it("올리는 규칙은 tools/rules.mjs가 뽑은 것과 같다", () => {
    const file = "database.rules.json", was = readFileSync(file, "utf8");
    execFileSync(process.execPath, ["tools/rules.mjs"]);
    expect(readFileSync(file, "utf8")).toBe(was);
  });
});

it("이름의 받침에 맞는 조사를 붙인다", () => {
  expect([josa("아렌", "과", "와"), josa("미라", "과", "와"), josa("카엘", "으로", "로"), josa("아렌", "으로", "로"), josa("Bob", "과", "와")]).toEqual(["아렌과", "미라와", "카엘로", "아렌으로", "Bob와"]);
});
