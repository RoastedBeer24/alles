import { describe, expect, it } from "vitest";
import { scaleFor } from "../src/ui/scale";

describe("화면 위 UI의 배율", () => {
  it("1080 높이까지는 그대로, 큰 모니터에서는 커진다", () => {
    expect(scaleFor(1366, 768, 1)).toBe(1);
    expect(scaleFor(1920, 1080, 1)).toBe(1);
    expect(scaleFor(2560, 1440, 1)).toBeCloseTo(1.44);
    expect(scaleFor(3840, 2160, 1)).toBeCloseTo(2.16);
  });
  it("크게 골라도 창이 잘릴 만큼은 커지지 않고, 작게는 언제나 된다", () => {
    for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080], [2560, 1080], [2560, 1440]]) {
      const k = scaleFor(w, h, 1.3);
      expect(k === 1 || (h / k >= 712 && w / k >= 1190)).toBe(true);
    }
    expect(scaleFor(1366, 768, 0.85)).toBeCloseTo(0.85);
  });
  it("세로로 길거나 좁은 창에서는 키우지 않는다", () => {
    expect(scaleFor(1200, 1600, 1)).toBe(1);
  });
});
