import { vi } from "vitest";

/** Minimal lifecycle doubles; they do not access a camera or encode video. */
export class TestMediaStream {
  private readonly inactiveListeners = new Set<() => void>();
  readonly tracks = ["video", "audio"].map((kind) => {
    const track = {
      kind,
      readyState: "live" as MediaStreamTrackState,
      stop: vi.fn(() => {
        track.readyState = "ended";
        if (!this.active) {
          this.inactiveListeners.forEach((listener) => {
            listener();
          });
        }
      }),
    };
    return track;
  });

  get active() {
    return this.tracks.some((track) => track.readyState === "live");
  }

  getTracks() {
    return this.tracks;
  }

  asMediaStream() {
    return this as unknown as MediaStream;
  }

  onInactive(listener: () => void) {
    this.inactiveListeners.add(listener);
    return () => this.inactiveListeners.delete(listener);
  }
}

export class TestMediaRecorder {
  state: RecordingState = "inactive";
  readonly mimeType: string = "video/webm";
  ondataavailable: ((event: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  private unsubscribe?: () => void;
  private readonly stream: TestMediaStream;

  constructor(stream: MediaStream) {
    this.stream = stream as unknown as TestMediaStream;
  }

  start() {
    this.state = "recording";
    // Ending every track also ends recording, independently of calling stop().
    // https://www.w3.org/TR/mediastream-recording/#dom-mediarecorder-start
    this.unsubscribe = this.stream.onInactive(() => this.stop());
  }

  stop() {
    if (this.state !== "recording") return;
    this.state = "inactive";
    this.unsubscribe?.();
    queueMicrotask(() => {
      this.ondataavailable?.({ data: new Blob(["recording"], { type: this.mimeType }) });
      this.onstop?.();
    });
  }
}

export function deferred<T>() {
  let resolve: ((value: T) => void) | undefined;
  let reject: ((reason: unknown) => void) | undefined;
  const promise = new Promise<T>((done, fail) => {
    resolve = done;
    reject = fail;
  });
  if (!resolve || !reject) throw new Error("Deferred promise callbacks were not initialized");
  return { promise, resolve, reject };
}
