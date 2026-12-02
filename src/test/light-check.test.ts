import { describe, expect, it } from "vitest";

import { analyzeLight } from "../features/capture/media/lightCheck";

function image(width: number, height: number, luma: (x: number, y: number) => number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      data.fill(luma(x, y), i, i + 3);
      data[i + 3] = 255;
    }
  return data;
}

describe("analyzeLight", () => {
  it("flags a dark picture", () => {
    expect(
      analyzeLight(
        image(32, 24, () => 30),
        32,
        24,
      ),
    ).toBe("dark");
  });

  it("flags a backlit subject (dark centre, bright border)", () => {
    const centre = (x: number, y: number) => x >= 10 && x < 22 && y >= 8 && y < 16;
    expect(
      analyzeLight(
        image(32, 24, (x, y) => (centre(x, y) ? 60 : 200)),
        32,
        24,
      ),
    ).toBe("backlit");
  });

  it("accepts an evenly lit picture", () => {
    expect(
      analyzeLight(
        image(32, 24, () => 140),
        32,
        24,
      ),
    ).toBeNull();
  });

  it("does not call a dim border with a darker centre backlit", () => {
    const centre = (x: number, y: number) => x >= 10 && x < 22 && y >= 8 && y < 16;
    expect(
      analyzeLight(
        image(32, 24, (x, y) => (centre(x, y) ? 50 : 100)),
        32,
        24,
      ),
    ).toBeNull();
  });

  it("uses colour weights for luma", () => {
    const data = new Uint8ClampedArray(4 * 4 * 4);
    for (let i = 0; i < data.length; i += 4) data.set([0, 0, 255, 255], i);
    // Pure blue has luma ≈ 29: too dark.
    expect(analyzeLight(data, 4, 4)).toBe("dark");
  });

  it("ignores empty or short input", () => {
    expect(analyzeLight(new Uint8ClampedArray(0), 0, 0)).toBeNull();
    expect(analyzeLight(new Uint8ClampedArray(8), 32, 24)).toBeNull();
  });
});
