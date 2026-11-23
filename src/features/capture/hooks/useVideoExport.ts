import { useCallback, useEffect, useRef, useState } from "react";

import { exportVideo, type VideoExportInput } from "../media/exportVideo";

export function useVideoExport(input: VideoExportInput | null, restoredOutput?: Blob) {
  const [result, setResult] = useState<{
    input: VideoExportInput | null;
    video?: Blob;
    progress: number;
    error: string;
  }>({ input, progress: 0, error: "" });
  const active = useRef<{ input: VideoExportInput; controller: AbortController } | null>(null);
  const mounted = useRef(false);
  const [busy, setBusy] = useState(false);
  const discardActive = useCallback(() => {
    const job = active.current;
    active.current = null;
    job?.controller.abort();
    if (mounted.current) setBusy(false);
  }, []);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      discardActive();
    };
  }, [discardActive]);
  useEffect(() => {
    const job = active.current;
    if (job && job.input !== input) discardActive();
  }, [input, discardActive]);
  const generate = async () => {
    if (!input || active.current) return;
    const job = { input, controller: new AbortController() };
    const previous = result.input === input ? result.video : undefined;
    active.current = job;
    setBusy(true);
    setResult({ input, video: previous, progress: 0, error: "" });
    try {
      const video = await exportVideo(input, job.controller.signal, (progress) => {
        if (mounted.current && active.current === job)
          setResult({ input, video: previous, progress, error: "" });
      });
      if (mounted.current && active.current === job)
        setResult({ input, video, progress: 1, error: "" });
    } catch (cause) {
      if (mounted.current && active.current === job)
        setResult({
          input,
          video: previous,
          progress: 0,
          error:
            cause instanceof DOMException && cause.name === "AbortError"
              ? "합성을 취소했어요. 원본은 그대로 보관됩니다."
              : cause instanceof Error
                ? cause.message
                : "합성하지 못했어요. 원본은 보관되어 있어요.",
        });
    } finally {
      if (active.current === job) {
        active.current = null;
        if (mounted.current) setBusy(false);
      }
    }
  };
  return {
    // The caller clears the restored output when the user edits the composition.
    output: (result.input === input ? result.video : undefined) ?? restoredOutput,
    error: result.input === input ? result.error : "",
    progress: result.input === input ? result.progress : 0,
    busy,
    generate,
    cancel: () => {
      active.current?.controller.abort();
    },
  };
}
