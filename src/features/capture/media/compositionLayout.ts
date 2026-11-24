import type { StudioMode } from "../../../types";

// Regions use the exported video's coordinate system. The studio scales the whole frame to fit.
export const compositionSize = { width: 720, height: 1280 };

type VideoRegion = { x: number; y: number; width: number; height: number };

const fullFrame = { x: 0, y: 0, ...compositionSize };
const halfWidth = compositionSize.width / 2;

export const compositionLayout: Record<
  StudioMode,
  { camera: VideoRegion; dancer: VideoRegion | null }
> = {
  solo: { camera: fullFrame, dancer: null },
  duo: {
    camera: { ...fullFrame, width: halfWidth },
    dancer: { ...fullFrame, x: halfWidth, width: halfWidth },
  },
  overlay: { camera: fullFrame, dancer: { x: 360, y: 160, width: 330, height: 920 } },
};

export function previewRegion({ x, y, width, height }: VideoRegion) {
  return {
    left: `${(x / compositionSize.width) * 100}%`,
    top: `${(y / compositionSize.height) * 100}%`,
    width: `${(width / compositionSize.width) * 100}%`,
    height: `${(height / compositionSize.height) * 100}%`,
  };
}

export const videoFit = {
  style: { objectFit: "cover" } as const,
  draw(
    context: CanvasRenderingContext2D,
    video: HTMLVideoElement,
    { x, y, width, height }: VideoRegion,
  ) {
    const scale = Math.max(width / video.videoWidth, height / video.videoHeight);
    const sourceWidth = width / scale;
    const sourceHeight = height / scale;
    context.drawImage(
      video,
      (video.videoWidth - sourceWidth) / 2,
      (video.videoHeight - sourceHeight) / 2,
      sourceWidth,
      sourceHeight,
      x,
      y,
      width,
      height,
    );
  },
};
