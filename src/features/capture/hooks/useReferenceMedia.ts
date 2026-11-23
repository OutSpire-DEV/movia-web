import { useCallback, useEffect, useRef, useState } from "react";

import { useObjectUrl } from "../../../hooks/useObjectUrl";
import type { VideoDraft } from "../model/types";
import { useFrameVideo } from "./useFrameVideo";

type FrameMedia = {
  frameId: string;
  videoUrl?: string;
  demo: boolean;
  enabled: boolean;
  required: boolean;
};

type SelectedVideo = {
  frameId: string;
  video: Blob;
  source: "frame" | "local";
  demo: boolean;
};

export function useReferenceMedia(
  draft: VideoDraft | undefined,
  onError: (message: string) => void,
  frameMedia: FrameMedia,
  onCompositionChange?: () => void,
) {
  const [selectedVideo, setSelectedVideo] = useState<SelectedVideo | null>(
    draft?.referenceVideo
      ? {
          frameId: draft.frameId,
          video: draft.referenceVideo,
          source: draft.referenceSource ?? "local",
          demo: draft.referenceIsDemo ?? false,
        }
      : null,
  );
  const override = selectedVideo?.frameId === frameMedia.frameId ? selectedVideo : null;
  const frame = useFrameVideo(frameMedia.enabled && !override ? frameMedia.videoUrl : undefined);
  const video = override?.video ?? frame.data;
  const [failedVideo, setFailedVideo] = useState<Blob | null>(null);
  const videoError =
    video && failedVideo === video
      ? "프레임 영상을 재생할 수 없어요. 다른 파일을 선택하거나 다시 불러와 주세요."
      : !override && frameMedia.enabled
        ? (frame.error?.message ??
          (!frameMedia.videoUrl && frameMedia.required
            ? "이 프레임의 영상이 아직 준비되지 않았어요."
            : ""))
        : "";
  const videoLoading = Boolean(
    frameMedia.enabled && !override && frameMedia.videoUrl && frame.loading,
  );
  const videoSource = override?.source ?? (video ? "frame" : null);
  const videoIsDemo = override?.demo ?? frameMedia.demo;
  const [audio, setAudio] = useState<Blob | null>(draft?.referenceAudio ?? null);
  const [muted, setMuted] = useState(draft?.referenceMuted ?? false);
  const [volume, setVolume] = useState(draft?.referenceVolume ?? 0.7);
  const [playing, setPlaying] = useState(false);
  const [priming, setPriming] = useState(false);
  const playbackRequest = useRef(0);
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
    playbackRequest.current += 1;
    videoElement.current?.pause();
    audioElement.current?.pause();
    setPlaying(false);
    setPriming(false);
  }, []);
  useEffect(() => pause, [pause]);
  const play = useCallback(
    async (restart = false, includeVideo = true) => {
      const elements = [includeVideo ? videoElement.current : null, audioElement.current].filter(
        (element): element is HTMLMediaElement => element !== null,
      );
      if (!elements.length) return;
      const request = ++playbackRequest.current;
      try {
        for (const element of elements) {
          if (restart) element.currentTime = 0;
        }
        await Promise.all(elements.map((element) => element.play()));
        if (playbackRequest.current !== request) return;
        setPlaying(true);
      } catch {
        if (playbackRequest.current !== request) return;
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
  const prime = useCallback(
    async (includeVideo = true) => {
      const elements = [includeVideo ? videoElement.current : null, audioElement.current].filter(
        (element): element is HTMLMediaElement => element !== null,
      );
      const request = ++playbackRequest.current;
      setPriming(true);
      try {
        // Unlock playback in the record-button gesture, then restart after the countdown.
        await Promise.all(elements.map((element) => element.play()));
        if (playbackRequest.current !== request) return false;
        elements.forEach((element) => {
          element.pause();
          element.currentTime = 0;
        });
        setPlaying(false);
        return true;
      } catch {
        if (playbackRequest.current !== request) return false;
        elements.forEach((element) => {
          element.pause();
        });
        setPlaying(false);
        onError("가이드나 음악을 재생하지 못했어요. 파일을 확인하고 다시 시도해 주세요.");
        return false;
      } finally {
        if (playbackRequest.current === request) setPriming(false);
      }
    },
    [onError],
  );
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
    onCompositionChange?.();
    if (kind === "video")
      setSelectedVideo({ frameId: frameMedia.frameId, video: file, source: "local", demo: false });
    else setAudio(file);
  };
  return {
    video,
    audio,
    videoUrl,
    audioUrl,
    videoLoading,
    videoError,
    videoSource,
    videoIsDemo,
    priming,
    reportVideoError: () => {
      pause();
      setFailedVideo(video);
    },
    retryVideo: () => {
      pause();
      onCompositionChange?.();
      setSelectedVideo(null);
      setFailedVideo(null);
      void frame.reload();
    },
    videoRef,
    audioRef,
    muted,
    playing,
    volume,
    setVolume: (value: number) => {
      const nextVolume = Math.max(0, Math.min(1, value));
      if (nextVolume !== volume) onCompositionChange?.();
      setVolume(nextVolume);
    },
    pause,
    play,
    prime,
    toggle: () => {
      if (playing) pause();
      else void play();
    },
    toggleMuted: () => {
      onCompositionChange?.();
      setMuted((value) => !value);
    },
    selectVideo: (file: File) => select("video", file),
    selectAudio: (file: File) => select("audio", file),
    clearVideo: () => {
      pause();
      onCompositionChange?.();
      setSelectedVideo(null);
      setFailedVideo(null);
    },
    clearAudio: () => {
      pause();
      if (audio) onCompositionChange?.();
      setAudio(null);
    },
  };
}
