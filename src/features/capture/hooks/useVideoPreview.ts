import { useRef, useState } from "react";

import { useObjectUrl } from "../../../hooks/useObjectUrl";

export function useVideoPreview(video: Blob | null, onError: (message: string) => void) {
  const url = useObjectUrl(video);
  const [playback, setPlayback] = useState({ url: "", playing: true });
  const [failedUrl, setFailedUrl] = useState("");
  const playing = playback.url === url ? playback.playing : true;
  const videoRef = useRef<HTMLVideoElement>(null);

  const toggle = async () => {
    const element = videoRef.current;
    if (!element) return;
    if (element.paused) {
      try {
        await element.play();
        if (videoRef.current === element) setPlayback({ url, playing: true });
      } catch {
        if (videoRef.current === element)
          onError("영상 재생을 시작하지 못했어요. 다시 시도해 주세요.");
      }
    } else {
      element.pause();
      setPlayback({ url, playing: false });
    }
  };
  return {
    url,
    playing,
    videoRef,
    toggle,
    onPlayback: (value: boolean) => setPlayback({ url, playing: value }),
    failed: Boolean(url) && failedUrl === url,
    reportError: () => {
      setFailedUrl(url);
      onError(
        "영상을 재생하지 못했어요. 원본은 유지됩니다. 파일로 저장해 재생 상태를 확인해 주세요.",
      );
    },
  };
}
