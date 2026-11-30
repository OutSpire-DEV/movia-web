import { type RefCallback, useEffect, useRef } from "react";

import { createAlphaDecoder } from "../media/stackedAlpha";

export function AlphaVideo({
  src,
  videoRef,
  muted,
  mirror,
  onError,
}: {
  src: string;
  videoRef: RefCallback<HTMLVideoElement>;
  muted: boolean;
  mirror?: boolean;
  onError: () => void;
}) {
  const source = useRef<HTMLVideoElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const video = source.current;
    const output = canvas.current;
    if (!video || !output) return;
    const decode = createAlphaDecoder(output);
    let frame = 0;
    let last = -1;
    const paint = () => {
      if (video.readyState >= 2 && last !== video.currentTime) {
        decode(video);
        last = video.currentTime;
      }
      frame = requestAnimationFrame(paint);
    };
    paint();
    return () => cancelAnimationFrame(frame);
  }, [src]);
  return (
    <>
      <video
        className="sr-only"
        src={src}
        ref={(el) => {
          source.current = el;
          videoRef(el);
        }}
        playsInline
        preload="auto"
        loop
        muted={muted}
        onError={onError}
      />
      <canvas
        ref={canvas}
        aria-hidden="true"
        className="h-full w-full object-contain"
        style={{ transform: mirror ? "scaleX(-1)" : undefined }}
      />
    </>
  );
}
