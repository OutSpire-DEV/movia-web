import { Blob as NodeBlob } from "node:buffer";

import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useRecorder } from "../features/capture/hooks/useRecorder";
import { TestMediaRecorder, TestMediaStream } from "./media";

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("Blob", NodeBlob);
  vi.stubGlobal("MediaRecorder", TestMediaRecorder);
});

function setup(options: { maxSeconds?: number; maxBytes?: number } = {}) {
  const onRecorded = vi.fn();
  const onError = vi.fn();
  const stream = new TestMediaStream();
  const hook = renderHook(() =>
    useRecorder({ current: stream.asMediaStream() }, onRecorded, onError, options),
  );
  return { ...hook, onRecorded, onError };
}

async function start(result: ReturnType<typeof setup>["result"]) {
  act(() => result.current.startCountdown());
  for (let i = 0; i < 3; i += 1) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
  }
  expect(result.current.recording).toBe(true);
}

describe("녹화 제한과 중단 복구", () => {
  it("제한 시간이 되면 자동 종료하고 녹화 데이터를 반환한다", async () => {
    const { result, onRecorded, onError } = setup({ maxSeconds: 1 });
    await start(result);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(onRecorded).toHaveBeenCalledWith(
      expect.objectContaining({ duration: 1 }),
      expect.stringContaining("1초"),
    );
    expect(onRecorded.mock.calls[0][0].video.size).toBeGreaterThan(0);
    expect(onError).not.toHaveBeenCalled();
    expect(result.current.recording).toBe(false);
  });

  it("페이지 전환으로 중단해도 수집한 데이터를 버리지 않는다", async () => {
    const { result, onRecorded } = setup();
    await start(result);
    await act(async () => {
      window.dispatchEvent(new Event("pagehide"));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onRecorded).toHaveBeenCalledWith(
      expect.objectContaining({ video: expect.any(NodeBlob) }),
      expect.stringContaining("자동 보관"),
    );
  });

  it("비어 있는 녹화는 편집 성공으로 전달하지 않는다", async () => {
    vi.stubGlobal(
      "MediaRecorder",
      class extends TestMediaRecorder {
        override stop() {
          this.state = "inactive";
          queueMicrotask(() => this.onstop?.());
        }
      },
    );
    const { result, onRecorded, onError } = setup();
    await start(result);
    await act(async () => {
      result.current.stop();
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(onRecorded).not.toHaveBeenCalled();
    expect(onError).toHaveBeenCalledWith(expect.stringContaining("녹화된 영상이 없어요"));
  });

  it("수집 용량이 제한에 도달하면 자동으로 종료한다", async () => {
    vi.stubGlobal(
      "MediaRecorder",
      class extends TestMediaRecorder {
        override start() {
          super.start();
          queueMicrotask(() =>
            this.ondataavailable?.({ data: new Blob(["data"], { type: "video/webm" }) }),
          );
        }
      },
    );
    const { result, onRecorded } = setup({ maxBytes: 1 });
    act(() => result.current.startCountdown());
    for (let i = 0; i < 3; i += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1000);
      });
    }
    expect(onRecorded).toHaveBeenCalledWith(
      expect.objectContaining({ video: expect.any(NodeBlob) }),
      expect.stringContaining("용량 제한"),
    );
    expect(result.current.recording).toBe(false);
  });
});
