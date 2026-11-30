import type { FrameLayout } from "../../../types/catalog";
import { compositionSize } from "./compositionLayout";

// The worker stores RGB in the upper half and a grayscale opacity mask in the lower half.
export function createAlphaDecoder(output: HTMLCanvasElement) {
  const scratch = document.createElement("canvas");
  const reader = scratch.getContext("2d", { willReadFrequently: true });
  const writer = output.getContext("2d");
  return (video: HTMLVideoElement) => {
    if (!reader || !writer || video.readyState < 2 || !video.videoWidth || video.videoHeight < 2)
      return;
    const width = Math.min(video.videoWidth, 360);
    const height = Math.max(1, Math.round((video.videoHeight * width) / video.videoWidth / 2));
    if (
      output.width !== width ||
      output.height !== height ||
      scratch.width !== width ||
      scratch.height !== height * 2
    ) {
      output.width = scratch.width = width;
      output.height = height;
      scratch.height = height * 2;
    }
    reader.drawImage(video, 0, 0, width, height * 2);
    const pixels = reader.getImageData(0, 0, width, height * 2);
    const half = width * height * 4;
    for (let i = 0; i < half; i += 4) pixels.data[i + 3] = pixels.data[half + i];
    writer.putImageData(pixels, 0, 0, 0, 0, width, height);
  };
}

export function alphaRegion(layout?: FrameLayout | null) {
  const scale = layout?.scale ?? 0.9;
  const { width, height } = compositionSize;
  return {
    x: ((layout?.x ?? 0.7) - scale / 2) * width,
    y: ((layout?.y ?? 0.55) - scale / 2) * height,
    width: scale * width,
    height: scale * height,
  };
}
