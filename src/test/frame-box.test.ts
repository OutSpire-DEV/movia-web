import { describe, expect, it } from "vitest";

import {
  canvasSize,
  clampFrameBox,
  defaultFrameBox,
  FRAME_ASPECT,
  frameBoxRegion,
  placementFromFrameBox,
} from "../features/capture/media/frameBox";

describe("frame box", () => {
  it("starts from the frame layout, converting its center to a bottom edge", () => {
    expect(defaultFrameBox({ x: 0.7, y: 0.55, scale: 0.9 })).toEqual({
      cx: 0.7,
      bottom: 0.98,
      height: 0.9,
    });
  });

  it("keeps the creator frame's 9:16 shape on portrait and landscape canvases", () => {
    const box = { cx: 0.5, bottom: 1, height: 0.8 };
    for (const orientation of ["portrait", "landscape"] as const) {
      const size = canvasSize(orientation);
      const region = frameBoxRegion(box, size);
      expect(region.width / region.height).toBeCloseTo(FRAME_ASPECT);
      expect(region.height).toBeCloseTo(0.8 * size.height);
      expect(region.y + region.height).toBeCloseTo(size.height);
      expect(region.x + region.width / 2).toBeCloseTo(size.width / 2);
    }
    expect(canvasSize("landscape")).toEqual({ width: 1280, height: 720 });
  });

  it("stays large enough to grab and centered on the picture", () => {
    expect(clampFrameBox({ cx: -1, bottom: 3, height: 0.01 })).toEqual({
      cx: 0,
      bottom: 1 + 0.25 * 0.3,
      height: 0.25,
    });
  });

  it("sends the box itself to the server so the result matches the preview", () => {
    expect(placementFromFrameBox({ cx: 0.31234567, bottom: 0.9, height: 0.6 }, true)).toEqual({
      x: 0.3123,
      y: 0.9,
      scale: 0.6,
      box: true,
      mirror: true,
    });
    expect(placementFromFrameBox({ cx: 0.5, bottom: 1, height: 0.8 })).not.toHaveProperty("mirror");
  });
});
