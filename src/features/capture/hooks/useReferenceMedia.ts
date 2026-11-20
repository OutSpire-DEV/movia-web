import { useCallback, useRef, useState } from "react";

import { useObjectUrl } from "../../../hooks/useObjectUrl";
import type { VideoDraft } from "../model/types";

export function useReferenceMedia(
  draft: VideoDraft | undefined,
  onError: (message: string) => void,
) {
  const [video, setVideo] = useState<Blob | null>(draft?.referenceVideo ?? null);
  const [audio, setAudio] = useState<Blob | null>(draft?.referenceAudio ?? null);
  const [muted, setMuted] = useState(draft?.referenceMuted ?? false);
  const [volume, setVolume] = useState(draft?.referenceVolume ?? 0.7);
  const [playing, setPlaying] = useState(false);
  const videoUrl = useObjectUrl(video);
  const audioUrl = useObjectUrl(audio);
  const videoElement = useRef<HTMLVideoElement>(null);
  const audioElement = useRef<HTMLAudioElement>(null);
  const videoRef = useCallback(
    (element: HTMLVideoElement | null) => {
      videoElement.current = element;
      if (element) element.volume = volume;
    },
    [volume],
  );
  const audioRef = useCallback(
    (element: HTMLAudioElement | null) => {
      audioElement.current = element;
      if (element) element.volume = volume;
    },
    [volume],
  );
  const pause = useCallback(() => {
    videoElement.current?.pause();
    audioElement.current?.pause();
    setPlaying(false);
  }, []);
  const play = useCallback(
    async (restart = false) => {
      const elements = [videoElement.current, audioElement.current].filter(
        (element): element is HTMLMediaElement => element !== null,
      );
      if (!elements.length) return;
      try {
        for (const element of elements) {
          if (restart) element.currentTime = 0;
        }
        await Promise.all(elements.map((element) => element.play()));
        setPlaying(true);
      } catch {
        elements.forEach((element) => {
          element.pause();
        });
        setPlaying(false);
        onError(
          "가이드나 음악을 재생하지 못했어요. 파일 형식을 확인하고 재생 버튼을 다시 눌러 주세요.",
        );
      }
    },
    [onError],
  );
  const prime = useCallback(() => {
    const elements = [videoElement.current, audioElement.current].filter(
      (element): element is HTMLMediaElement => element !== null,
    );
    // Called by the record-button gesture, before the countdown, to unlock media playback.
    void Promise.all(elements.map((element) => element.play()))
      .then(() => {
        elements.forEach((element) => {
          element.pause();
          element.currentTime = 0;
        });
        setPlaying(false);
      })
      .catch(() => onError("가이드 재생을 먼저 눌러 음악 재생을 허용해 주세요."));
  }, [onError]);
  const select = (kind: "video" | "audio", file: File) => {
    const limit = (kind === "video" ? 100 : 20) * 1024 * 1024;
    if (!file.type.startsWith(`${kind}/`) || !file.size || file.size > limit) {
      onError(
        kind === "video"
          ? "100MB 이하의 영상 파일을 선택해 주세요."
          : "20MB 이하의 오디오 파일을 선택해 주세요.",
      );
      return;
    }
    pause();
    if (kind === "video") setVideo(file);
    else setAudio(file);
  };
  return {
    video,
    audio,
    videoUrl,
    audioUrl,
    videoRef,
    audioRef,
    muted,
    playing,
    volume,
    setVolume: (value: number) => setVolume(Math.max(0, Math.min(1, value))),
    pause,
    play,
    prime,
    toggle: () => {
      if (playing) pause();
      else void play();
    },
    toggleMuted: () => setMuted((value) => !value),
    selectVideo: (file: File) => select("video", file),
    selectAudio: (file: File) => select("audio", file),
    clearVideo: () => {
      pause();
      setVideo(null);
    },
    clearAudio: () => {
      pause();
      setAudio(null);
    },
  };
}
