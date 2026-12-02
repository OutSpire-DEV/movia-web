import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

import type { Orientation } from "../media/frameBox";

type FacingMode = "user" | "environment";

export function useCameraStream(
  onError: (message: string) => void,
  orientation: Orientation = "portrait",
) {
  const videoRef = useRef<HTMLVideoElement>(null);
  // Request a landscape stream when the device is held sideways, a portrait one otherwise.
  const orientationRef = useRef(orientation);
  useLayoutEffect(() => {
    orientationRef.current = orientation;
  }, [orientation]);
  const streamRef = useRef<MediaStream | null>(null);
  const mounted = useRef(false);
  const requestId = useRef(0);
  const [connecting, setConnecting] = useState(false);
  const [facingMode, setFacingMode] = useState<FacingMode>("user");

  const stop = useCallback(() => {
    requestId.current += 1;
    const stream = streamRef.current;
    streamRef.current = null;
    stream?.getTracks().forEach((track) => {
      track.stop();
    });
    if (videoRef.current) videoRef.current.srcObject = null;
    if (mounted.current) setConnecting(false);
  }, []);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      stop();
    };
  }, [stop]);

  const start = useCallback(
    async (facing: FacingMode = facingMode) => {
      stop();
      const request = requestId.current;
      let acquired: MediaStream | null = null;
      setConnecting(true);
      try {
        if (!navigator.mediaDevices?.getUserMedia)
          throw new Error("이 브라우저에서는 카메라를 지원하지 않아요.");
        acquired = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: facing,
            width: { ideal: orientationRef.current === "landscape" ? 1280 : 720 },
            height: { ideal: orientationRef.current === "landscape" ? 720 : 1280 },
            frameRate: { ideal: 30, max: 30 },
          },
          audio: { echoCancellation: true, noiseSuppression: true },
        });
        if (!mounted.current || request !== requestId.current) {
          acquired.getTracks().forEach((track) => {
            track.stop();
          });
          return false;
        }
        streamRef.current = acquired;
        if (videoRef.current) {
          videoRef.current.srcObject = acquired;
          await videoRef.current.play();
        }
        if (!mounted.current || request !== requestId.current) {
          acquired.getTracks().forEach((track) => {
            track.stop();
          });
          return false;
        }
        return true;
      } catch (error) {
        acquired?.getTracks().forEach((track) => {
          track.stop();
        });
        if (!mounted.current || request !== requestId.current) return false;
        stop();
        const denied =
          error instanceof DOMException &&
          (error.name === "NotAllowedError" || error.name === "PermissionDeniedError");
        onError(
          denied
            ? "카메라와 마이크 권한이 차단되어 있어요."
            : error instanceof Error
              ? error.message
              : "카메라를 시작하지 못했어요.",
        );
        return false;
      } finally {
        if (mounted.current && request === requestId.current) setConnecting(false);
      }
    },
    [facingMode, onError, stop],
  );

  // Entering the studio attaches the stream already acquired on the permission screen.
  const attachPreview = useCallback(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (!video || !stream) return;
    const request = requestId.current;
    video.srcObject = stream;
    setConnecting(true);
    void video
      .play()
      .then(() => {
        if (mounted.current && request === requestId.current) setConnecting(false);
      })
      .catch(() => {
        if (!mounted.current || request !== requestId.current) return;
        stop();
        onError("카메라 미리보기를 시작하지 못했어요. 다시 연결해 주세요.");
      });
  }, [onError, stop]);

  const switchCamera = async () => {
    if (connecting) return;
    const facing = facingMode === "user" ? "environment" : "user";
    setFacingMode(facing);
    await start(facing);
  };

  return { videoRef, streamRef, connecting, start, stop, attachPreview, switchCamera };
}
