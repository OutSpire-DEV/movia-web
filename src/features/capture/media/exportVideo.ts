import type { StudioMode } from "../../../types";
import type { FrameLayout } from "../../../types/catalog";
import { compositionLayout, videoFit } from "./compositionLayout";
import {
  canvasSize,
  defaultFrameBox,
  type FrameBox,
  frameBoxRegion,
  type Orientation,
} from "./frameBox";
import { createRecorder, MAX_RECORDING_BYTES, MAX_RECORDING_SECONDS } from "./recording";
import { createAlphaDecoder } from "./stackedAlpha";

export type VideoExportInput = {
  video: Blob;
  stackedAlpha?: boolean;
  layout?: FrameLayout | null;
  duration: number;
  referenceVideo?: Blob | null;
  referenceAudio?: Blob | null;
  referenceMuted: boolean;
  referenceVolume: number;
  mode: StudioMode;
  artist: string;
  title: string;
  frameName: string;
  /** Landscape recordings export landscape; the creator sits in the frame box from the capture screen. */
  orientation?: Orientation;
  frameBox?: FrameBox;
};

export async function exportVideo(
  input: VideoExportInput,
  signal: AbortSignal,
  onProgress: (progress: number) => void,
): Promise<Blob> {
  if (
    typeof MediaRecorder === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream ||
    typeof AudioContext === "undefined"
  ) {
    throw new Error(
      "이 브라우저는 영상 합성을 지원하지 않아요. 원본을 저장하거나 다른 브라우저를 이용해 주세요.",
    );
  }
  if (input.mode !== "solo" && !input.referenceVideo)
    throw new Error("OVERLAY 미리보기에는 가이드 영상이 필요해요.");
  signal.throwIfAborted();
  const audioContext = new AudioContext();
  const resume = audioContext.resume();
  const urls: string[] = [];
  const elements: HTMLMediaElement[] = [];
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let animation = 0;
  let watchdog = 0;
  let detach = () => {};
  const createElement = (blob: Blob, kind: "video" | "audio") => {
    const element = document.createElement(kind);
    const url = URL.createObjectURL(blob);
    urls.push(url);
    elements.push(element);
    element.preload = "auto";
    if (element instanceof HTMLVideoElement) element.playsInline = true;
    element.src = url;
    return element;
  };
  const ready = (element: HTMLMediaElement) =>
    new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(
        () => finish(new Error("영상 파일을 읽는 데 시간이 너무 오래 걸려요.")),
        15_000,
      );
      const finish = (error?: Error) => {
        clearTimeout(timeout);
        element.removeEventListener("loadeddata", loaded);
        element.removeEventListener("error", failed);
        signal.removeEventListener("abort", aborted);
        if (error) reject(error);
        else resolve();
      };
      const loaded = () => finish();
      const failed = () =>
        finish(new Error("재생할 수 없는 미디어 파일이에요. 다른 파일을 선택해 주세요."));
      const aborted = () => finish(new DOMException("Aborted", "AbortError"));
      element.addEventListener("loadeddata", loaded, { once: true });
      element.addEventListener("error", failed, { once: true });
      signal.addEventListener("abort", aborted, { once: true });
      if (signal.aborted) aborted();
      else if (element.readyState >= 2) loaded();
    });
  try {
    const original = createElement(input.video, "video") as HTMLVideoElement;
    const reference = input.referenceVideo
      ? (createElement(input.referenceVideo, "video") as HTMLVideoElement)
      : null;
    if (reference) reference.loop = true;
    const music = input.referenceAudio ? createElement(input.referenceAudio, "audio") : null;
    await Promise.all([resume, ...elements.map(ready)]);
    signal.throwIfAborted();
    const canvas = document.createElement("canvas");
    const size = canvasSize(input.orientation ?? "portrait");
    canvas.width = size.width;
    canvas.height = size.height;
    const layout = compositionLayout[input.mode];
    const camera = { x: 0, y: 0, ...size };
    const box = frameBoxRegion(input.frameBox ?? defaultFrameBox(input.layout), size);
    const context = canvas.getContext("2d", { alpha: false });
    if (!context) throw new Error("영상 합성을 시작하지 못했어요.");
    const destination = audioContext.createMediaStreamDestination();
    for (const element of elements) {
      const source = audioContext.createMediaElementSource(element);
      const gain = audioContext.createGain();
      gain.gain.value =
        element === original
          ? 1
          : input.referenceMuted || (element === reference && music !== null)
            ? 0
            : input.referenceVolume;
      source.connect(gain).connect(destination);
    }
    const alpha =
      input.stackedAlpha && reference && layout.dancer ? document.createElement("canvas") : null;
    const decode = alpha ? createAlphaDecoder(alpha) : null;
    const region = box;
    let lastFrame = -Infinity;
    let lastProgress = -Infinity;
    const draw = (now = performance.now()) => {
      animation = requestAnimationFrame(draw);
      if (now - lastFrame < 1000 / 30) return;
      lastFrame = now;
      context.fillStyle = "#0b0b12";
      context.fillRect(0, 0, canvas.width, canvas.height);
      videoFit.draw(context, original, camera);
      if (reference && alpha && decode) {
        decode(reference);
        context.save();
        context.translate(region.x + (input.layout?.mirror ? region.width : 0), region.y);
        if (input.layout?.mirror) context.scale(-1, 1);
        context.drawImage(alpha, 0, 0, region.width, region.height);
        context.restore();
      } else if (reference && layout.dancer) videoFit.draw(context, reference, box);
      const { width: w, height: h } = size;
      const gradient = context.createLinearGradient(0, h - 200, 0, h);
      gradient.addColorStop(0, "transparent");
      gradient.addColorStop(1, "rgba(11,11,18,0.85)");
      context.fillStyle = gradient;
      context.fillRect(0, h - 200, w, 200);
      context.strokeStyle = "#b99cff";
      context.lineWidth = 5;
      context.strokeRect(16, 16, w - 32, h - 32);
      context.fillStyle = "#fff";
      context.font = '800 27px "Noto Sans KR", sans-serif';
      context.fillText(`MOVIA × ${input.artist}`, 38, h - 105, w - 80);
      context.font = '500 19px "Noto Sans KR", sans-serif';
      context.fillText(`${input.title} · ${input.frameName}`, 38, h - 70, w - 80);
      const duration = Number.isFinite(original.duration) ? original.duration : input.duration;
      if (now - lastProgress >= 100) {
        onProgress(Math.min(0.99, original.currentTime / Math.max(0.1, duration)));
        lastProgress = now;
      }
    };
    draw();
    stream = canvas.captureStream(30);
    for (const track of destination.stream.getAudioTracks()) {
      stream.addTrack(track);
    }
    recorder = createRecorder(stream);
    const output = recorder;
    const completed = new Promise<Blob>((resolve, reject) => {
      const chunks: Blob[] = [];
      let bytes = 0;
      let failure: Error | null = null;
      const stop = () => {
        if (output.state !== "inactive") output.stop();
      };
      const abort = () => {
        failure = new DOMException("Aborted", "AbortError");
        stop();
      };
      const hidden = () => {
        if (document.visibilityState === "hidden") abort();
      };
      const failed = () => {
        failure = new Error("합성 중 미디어 재생이 중단됐어요. 원본은 보관되어 있어요.");
        stop();
      };
      const ended = () => stop();
      output.ondataavailable = (event) => {
        if (event.data.size) {
          chunks.push(event.data);
          bytes += event.data.size;
        }
        if (bytes > MAX_RECORDING_BYTES) {
          failure = new Error("합성 영상이 용량 제한을 초과했어요. 원본을 저장해 주세요.");
          stop();
        }
      };
      output.onerror = failed;
      output.onstop = () => {
        const blob = new Blob(chunks, { type: output.mimeType || chunks[0]?.type || "video/webm" });
        if (failure) reject(failure);
        else if (!blob.size) reject(new Error("합성 결과가 비어 있어요. 원본은 보관되어 있어요."));
        else {
          onProgress(1);
          resolve(blob);
        }
      };
      original.addEventListener("ended", ended);
      elements.forEach((element) => {
        element.addEventListener("error", failed);
      });
      signal.addEventListener("abort", abort, { once: true });
      document.addEventListener("visibilitychange", hidden);
      detach = () => {
        original.removeEventListener("ended", ended);
        elements.forEach((element) => {
          element.removeEventListener("error", failed);
        });
        signal.removeEventListener("abort", abort);
        document.removeEventListener("visibilitychange", hidden);
      };
      output.start(250);
      watchdog = window.setTimeout(
        () => {
          failure = new Error("합성 시간이 초과됐어요. 원본을 유지했으니 다시 시도해 주세요.");
          stop();
        },
        (MAX_RECORDING_SECONDS + 15) * 1000,
      );
    });
    try {
      await Promise.all(elements.map((element) => element.play()));
    } catch {
      if (recorder.state !== "inactive") recorder.stop();
      await completed.catch(() => {});
      signal.throwIfAborted();
      throw new Error("미디어 재생을 시작하지 못했어요. 다시 합성을 눌러 주세요.");
    }
    return await completed;
  } finally {
    detach();
    cancelAnimationFrame(animation);
    clearTimeout(watchdog);
    if (recorder && recorder.state !== "inactive") recorder.stop();
    elements.forEach((element) => {
      element.pause();
      element.removeAttribute("src");
      element.load();
    });
    stream?.getTracks().forEach((track) => {
      track.stop();
    });
    if (audioContext.state !== "closed") await audioContext.close().catch(() => {});
    urls.forEach((url) => {
      URL.revokeObjectURL(url);
    });
  }
}
