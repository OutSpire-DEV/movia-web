import { useEffect, useState } from "react";

import type { FrameLayout } from "../../../types/catalog";
import type { CompositePlacement } from "../../../types/media";

/** Portrait recordings export at 720×1280, landscape recordings at 1280×720. */
export type Orientation = "portrait" | "landscape";

/**
 * Where the creator frame sits on the camera picture, in canvas-relative units:
 * horizontal center, bottom edge and height (0–1). The box keeps the frame video's 9:16 shape,
 * so the same box works on a portrait or a landscape canvas.
 */
export type FrameBox = { cx: number; bottom: number; height: number };

/** Creator frames are vertical 720×1280 cut-outs. */
export const FRAME_ASPECT = 9 / 16;
const MIN_HEIGHT = 0.25;
const MAX_HEIGHT = 1.1;

export function canvasSize(orientation: Orientation) {
  return orientation === "landscape" ? { width: 1280, height: 720 } : { width: 720, height: 1280 };
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** FrameLayout stores the creator's center and scale; the box stores its bottom edge instead. */
export function defaultFrameBox(layout?: FrameLayout | null): FrameBox {
  const height = clamp(layout?.scale ?? 0.9, MIN_HEIGHT, 1);
  return clampFrameBox({
    cx: layout?.x ?? 0.7,
    bottom: Math.min((layout?.y ?? 0.55) + height / 2, 0.98),
    height,
  });
}

/** Keep the box large enough to grab and its center on the picture. */
export function clampFrameBox(box: FrameBox): FrameBox {
  const height = clamp(box.height, MIN_HEIGHT, MAX_HEIGHT);
  return {
    height,
    cx: clamp(box.cx, 0, 1),
    bottom: clamp(box.bottom, height * 0.5, 1 + height * 0.3),
  };
}

/** Pixel region of the box on a canvas of the given size. */
export function frameBoxRegion(box: FrameBox, size: { width: number; height: number }) {
  const height = box.height * size.height;
  const width = height * FRAME_ASPECT;
  return {
    x: box.cx * size.width - width / 2,
    y: box.bottom * size.height - height,
    width,
    height,
  };
}

/** The server places the creator from the same box, so the result matches the preview. */
export function placementFromFrameBox(box: FrameBox, mirror?: boolean): CompositePlacement {
  const round = (value: number) => Math.round(value * 10000) / 10000;
  return {
    x: round(box.cx),
    y: round(box.bottom),
    scale: round(box.height),
    box: true,
    ...(mirror ? { mirror } : {}),
  };
}

// Phones and tablets follow how they are held. Desktop webcams keep the portrait capture.
const landscapeQuery = "(orientation: landscape) and (pointer: coarse)";

export function currentOrientation(): Orientation {
  return typeof window !== "undefined" && window.matchMedia?.(landscapeQuery).matches
    ? "landscape"
    : "portrait";
}

/** Follows the device: holding a phone or tablet sideways switches the capture to landscape. */
export function useOrientation(): Orientation {
  const [orientation, setOrientation] = useState<Orientation>(currentOrientation);
  useEffect(() => {
    const query = window.matchMedia?.(landscapeQuery);
    if (!query) return;
    const update = () => setOrientation(query.matches ? "landscape" : "portrait");
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return orientation;
}
