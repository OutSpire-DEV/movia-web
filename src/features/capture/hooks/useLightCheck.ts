import { type RefObject, useEffect, useState } from "react";

import { analyzeLight, type LightHint } from "../media/lightCheck";

const SAMPLE_WIDTH = 32;
const SAMPLE_HEIGHT = 24;
const INTERVAL_MS = 1000;

/** Samples the camera preview about once a second and reports a lighting hint. */
export function useLightCheck(
  videoRef: RefObject<HTMLVideoElement | null>,
  enabled: boolean,
): LightHint {
  const [hint, setHint] = useState<LightHint>(null);
  useEffect(() => {
    if (!enabled) return;
    let context: CanvasRenderingContext2D | null | undefined;
    const sample = () => {
      const video = videoRef.current;
      if (!video || video.readyState < 2 || !video.videoWidth) return;
      if (context === undefined) {
        // Created lazily, once the camera shows a picture.
        try {
          const canvas = document.createElement("canvas");
          canvas.width = SAMPLE_WIDTH;
          canvas.height = SAMPLE_HEIGHT;
          context = canvas.getContext("2d", { willReadFrequently: true });
        } catch {
          context = null;
        }
      }
      if (!context) return;
      try {
        context.drawImage(video, 0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
        const { data } = context.getImageData(0, 0, SAMPLE_WIDTH, SAMPLE_HEIGHT);
        const next = analyzeLight(data, SAMPLE_WIDTH, SAMPLE_HEIGHT);
        setHint((current) => (current === next ? current : next));
      } catch {
        // A tainted or unavailable frame just skips this sample.
      }
    };
    const timer = setInterval(sample, INTERVAL_MS);
    return () => {
      clearInterval(timer);
      setHint(null);
    };
  }, [videoRef, enabled]);
  return enabled ? hint : null;
}
