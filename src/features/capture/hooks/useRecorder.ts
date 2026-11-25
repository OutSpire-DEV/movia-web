import { type RefObject, useCallback, useEffect, useRef, useState } from "react";

import { useLanguage } from "../../../i18n/language";
import { createRecorder, MAX_RECORDING_BYTES, MAX_RECORDING_SECONDS } from "../media/recording";
import type { RecordedVideo } from "../model/types";

type RecorderState =
  | { status: "idle" }
  | { status: "countdown"; remaining: number }
  | { status: "recording" | "stopping"; elapsed: number };

type Options = { maxSeconds?: number; maxBytes?: number; onStarted?: () => void };

export function useRecorder(
  streamRef: RefObject<MediaStream | null>,
  onRecorded: (recording: RecordedVideo, notice?: string) => void,
  onError: (message: string) => void,
  { maxSeconds = MAX_RECORDING_SECONDS, maxBytes = MAX_RECORDING_BYTES, onStarted }: Options = {},
) {
  const { t } = useLanguage();
  const [state, setState] = useState<RecorderState>({ status: "idle" });
  const stateRef = useRef(state);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const startedAt = useRef(0);
  const notice = useRef("");
  const mounted = useRef(false);
  const finalizeRef = useRef<(() => void) | null>(null);
  const detachTracks = useRef<(() => void) | null>(null);
  const transition = useCallback((next: RecorderState) => {
    stateRef.current = next;
    if (mounted.current) setState(next);
  }, []);

  const discard = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    detachTracks.current?.();
    detachTracks.current = null;
    finalizeRef.current = null;
    if (recorder) {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.onerror = null;
      if (recorder.state !== "inactive") {
        try {
          recorder.stop();
        } catch {
          /* The device may already have ended. */
        }
      }
    }
    chunks.current = [];
    transition({ status: "idle" });
  }, [transition]);

  const stop = useCallback(
    (message = "") => {
      const recorder = recorderRef.current;
      if (!recorder || stateRef.current.status === "stopping") return;
      notice.current = message;
      transition({
        status: "stopping",
        elapsed: Math.floor((performance.now() - startedAt.current) / 1000),
      });
      try {
        if (recorder.state !== "inactive") recorder.stop();
      } catch {
        finalizeRef.current?.();
      }
    },
    [transition],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      discard();
    };
  }, [discard]);

  const begin = useCallback(() => {
    if (recorderRef.current) return;
    const stream = streamRef.current;
    if (!stream?.active || typeof MediaRecorder === "undefined") {
      transition({ status: "idle" });
      onError("이 기기에서는 영상 녹화를 시작할 수 없어요.");
      return;
    }
    try {
      chunks.current = [];
      notice.current = "";
      startedAt.current = performance.now();
      let bytes = 0;
      const recorder = createRecorder(stream);
      recorderRef.current = recorder;
      const finalize = () => {
        if (!mounted.current || recorderRef.current !== recorder) return;
        recorderRef.current = null;
        detachTracks.current?.();
        detachTracks.current = null;
        finalizeRef.current = null;
        const video = new Blob(chunks.current, {
          type: recorder.mimeType || chunks.current[0]?.type || "video/webm",
        });
        const duration = Math.max(0, (performance.now() - startedAt.current) / 1000);
        chunks.current = [];
        transition({ status: "idle" });
        if (video.size) onRecorded({ video, duration }, notice.current);
        else onError("녹화된 영상이 없어요. 카메라를 다시 연결해 주세요.");
      };
      finalizeRef.current = finalize;
      recorder.ondataavailable = (event) => {
        if (recorderRef.current !== recorder || !event.data.size) return;
        chunks.current.push(event.data);
        bytes += event.data.size;
        if (bytes >= maxBytes) stop("녹화 용량 제한에 도달해 촬영을 마쳤어요. 원본을 보관합니다.");
      };
      recorder.onstop = finalize;
      recorder.onerror = () => {
        if (recorderRef.current === recorder)
          stop("녹화가 중단되어 지금까지의 영상을 보관합니다. 재생 상태를 확인해 주세요.");
      };
      const onEnded = () => {
        notice.current = "카메라 연결이 종료되어 지금까지의 영상을 보관합니다.";
        stop(notice.current);
      };
      stream.getTracks().forEach((track) => {
        track.addEventListener?.("ended", onEnded);
      });
      detachTracks.current = () => {
        stream.getTracks().forEach((track) => {
          track.removeEventListener?.("ended", onEnded);
        });
      };
      recorder.start(250);
      transition({ status: "recording", elapsed: 0 });
      onStarted?.();
    } catch {
      discard();
      onError("녹화 시작에 실패했어요. 카메라를 다시 연결해 주세요.");
    }
  }, [discard, maxBytes, onError, onRecorded, onStarted, stop, streamRef, transition]);

  const remaining = state.status === "countdown" ? state.remaining : null;
  useEffect(() => {
    if (remaining === null) return;
    if (remaining === 0) {
      begin();
      return;
    }
    const timer = window.setTimeout(() => {
      if (stateRef.current.status === "countdown" && stateRef.current.remaining === remaining)
        transition({ status: "countdown", remaining: remaining - 1 });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [remaining, begin, transition]);

  useEffect(() => {
    if (state.status !== "recording") return;
    const timer = window.setInterval(() => {
      if (stateRef.current.status !== "recording") return;
      const elapsed = (performance.now() - startedAt.current) / 1000;
      if (elapsed >= maxSeconds) stop(t("{0}초 촬영을 마쳤어요. 원본을 보관합니다.", maxSeconds));
      else transition({ status: "recording", elapsed: Math.floor(elapsed) });
    }, 250);
    return () => window.clearInterval(timer);
  }, [maxSeconds, state.status, stop, transition, t]);

  useEffect(() => {
    const interrupt = () => {
      if (stateRef.current.status === "recording")
        stop("화면 전환으로 촬영을 마쳤어요. 원본을 자동 보관합니다.");
      else if (stateRef.current.status === "countdown") transition({ status: "idle" });
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") interrupt();
    };
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (!recorderRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", interrupt);
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", interrupt);
      window.removeEventListener("beforeunload", beforeUnload);
    };
  }, [stop, transition]);

  return {
    countdown: remaining,
    recording: state.status === "recording" || state.status === "stopping",
    elapsed: "elapsed" in state ? state.elapsed : 0,
    startCountdown: () => {
      if (stateRef.current.status === "idle") transition({ status: "countdown", remaining: 3 });
    },
    stop,
    discard,
  };
}
