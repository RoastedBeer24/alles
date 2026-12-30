import { afterEach, describe, expect, it, vi } from "vitest";
import { Settings } from "../src/ui/settings";
import { fit, pull } from "../src/ui/window";

const saved = (binds: Record<string, string> | null) => {
  vi.stubGlobal("localStorage", { getItem: () => (binds ? JSON.stringify({ binds }) : null), setItem: () => {} });
  return new Settings().binds;
};
afterEach(() => vi.unstubAllGlobals());

describe("키 배정", () => {
  /** 가방이 I, 조종 바꾸기가 Tab이던 때에 저장된 것. */
  const old = () => {
    const { swapBack: _, leap: _a, knack: _b, vial: _c, hurl: _d, ...rest } = { ...saved(null), bag: "KeyI", swap: "Tab" };
    return rest as Record<string, string>;
  };
  it("처음에는 가방이 Tab, 조종 바꾸기가 PgUp과 PgDn이다", () => {
    const b = saved(null);
    expect([b.bag, b.swapBack, b.swap]).toEqual(["Tab", "PageUp", "PageDown"]);
  });
  it("예전에 저장한 배정은 바꾸지 않은 것만 새 키로 옮긴다", () => {
    const a = saved(old());
    expect([a.bag, a.swapBack, a.swap]).toEqual(["Tab", "PageUp", "PageDown"]);
    const b = saved({ ...old(), bag: "KeyO" });
    expect([b.bag, b.swap]).toEqual(["KeyO", "PageDown"]);
    // Tab을 다른 데 쓰고 있으면 가방은 I에 남는다
    const c = saved({ ...old(), swap: "KeyY", potion: "Tab" });
    expect([c.bag, c.swap, c.potion]).toEqual(["KeyI", "KeyY", "Tab"]);
    // 새 배정으로 저장한 뒤에 스스로 I로 돌린 것은 건드리지 않는다
    expect(saved({ ...old(), swapBack: "PageUp", swap: "PageDown" }).bag).toBe("KeyI");
    for (const q of [a, b, c]) {
      const used = Object.values(q).filter(Boolean);
      expect(new Set(used).size).toBe(used.length);
    }
  });
});

describe("옮기고 늘리는 창", () => {
  const min = { w: 600, h: 400 }, at = { x: 100, y: 100, w: 900, h: 600 };
  it("화면 밖으로 나가지 않고, 가장 작은 크기보다 줄지 않는다", () => {
    expect(pull(at, "", 9999, -9999, min, 1280, 800)).toEqual({ x: 1280 - 8 - 900, y: 8, w: 900, h: 600 });
    expect(pull(at, "se", -9999, -9999, min, 1280, 800)).toEqual({ x: 100, y: 100, w: 600, h: 400 });
    expect(pull(at, "se", 9999, 9999, min, 1280, 800)).toEqual({ x: 100, y: 100, w: 1172, h: 692 });
  });
  it("왼쪽과 위를 끌면 반대쪽 변은 그대로다", () => {
    for (const d of [-9999, -40, 40, 9999]) {
      const r = pull(at, "nw", d, d, min, 1280, 800);
      expect([r.x + r.w, r.y + r.h]).toEqual([1000, 700]);
    }
  });
  it("작은 화면에서는 화면에 맞춘다", () => {
    expect(fit(at, min, 500, 300)).toEqual({ x: 8, y: 8, w: 484, h: 284 });
  });
});
