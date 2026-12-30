import { describe, expect, it } from "vitest";
import { type Press, stops } from "../src/ui/shield";

const press = (combo: string): Press => {
  const p = combo.split("+"), code = p.pop()!, has = (k: string) => p.includes(k);
  return { code, key: /^Key/.test(code) ? code.slice(3).toLowerCase() : /^Alt/.test(code) ? "Alt" : code, ctrlKey: has("Ctrl"), altKey: has("Alt"), metaKey: has("Meta"), shiftKey: has("Shift") };
};
const playing = (c: string) => stops(press(c), false, false, true), typing = (c: string) => stops(press(c), true, false, false), title = (c: string) => stops(press(c), false, false, false);

describe("브라우저가 끼어들지 못하게 막기", () => {
  it("노는 동안에는 브라우저의 단축키를 막는다", () => {
    for (const c of ["Ctrl+KeyW", "Ctrl+KeyS", "Ctrl+KeyD", "Ctrl+KeyF", "Ctrl+KeyP", "Ctrl+KeyR", "Ctrl+KeyT", "Ctrl+KeyN", "Ctrl+Shift+KeyN", "Ctrl+Tab", "Ctrl+PageUp", "Ctrl+Digit1", "Ctrl+Equal", "Meta+KeyS", "Alt+KeyD", "Alt+ArrowLeft", "AltLeft", "F1", "F3", "F6", "F7", "F10", "F11", "BrowserBack"])
      expect(playing(c), c).toBe(true);
  });
  it("새로 고침, 개발자 도구, 확대 되돌리기, 창 닫기와 게임의 키는 그대로 둔다", () => {
    for (const c of ["F5", "F12", "Ctrl+Shift+KeyI", "Ctrl+Digit0", "Alt+F4", "KeyW", "Tab", "Space", "Escape", "ControlLeft"]) expect(playing(c), c).toBe(false);
  });
  it("글을 쓰는 칸에서는 고치는 조합과 한/영 키가 살아 있다", () => {
    for (const c of ["Ctrl+KeyC", "Ctrl+KeyV", "Ctrl+KeyA", "Ctrl+KeyZ", "Ctrl+ArrowLeft", "Ctrl+Backspace", "AltRight"]) expect(typing(c), c).toBe(false);
    expect(typing("Ctrl+KeyS")).toBe(true);
    expect(stops({ ...press("AltRight"), key: "HangulMode" }, false, false, true)).toBe(false);
  });
  it("메인 화면에서는 탭을 닫을 수 있고, 골라 둔 글은 복사된다", () => {
    expect(title("Ctrl+KeyW")).toBe(false);
    expect(title("Ctrl+KeyS")).toBe(true);
    expect(stops(press("Ctrl+KeyC"), false, true, true)).toBe(false);
  });
});
