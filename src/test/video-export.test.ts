import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useVideoExport } from "../features/capture/hooks/useVideoExport";
import { exportVideo, type VideoExportInput } from "../features/capture/media/exportVideo";
import { deferred } from "./media";

vi.mock("../features/capture/media/exportVideo", () => ({ exportVideo: vi.fn() }));

it("복원한 합성본은 자동 로딩으로 입력이 바뀌어도 유지하고 명시적으로 무효화할 수 있다", () => {
  const original = new Blob(["original"], { type: "video/webm" });
  const restored = new Blob(["saved composition"], { type: "video/webm" });
  const input: VideoExportInput = {
    video: original,
    duration: 8,
    mode: "overlay",
    artist: "MISO",
    title: "Magnetic Move",
    frameName: "Magnetic Overlay",
    referenceMuted: false,
    referenceVolume: 0.7,
  };
  const { result, rerender } = renderHook(
    ({ input, saved }: { input: VideoExportInput; saved?: Blob }) => useVideoExport(input, saved),
    { initialProps: { input, saved: restored as Blob | undefined } },
  );
  expect(result.current.output).toBe(restored);
  const loaded = { ...input, referenceVideo: new Blob(["automatic frame"]) };
  rerender({ input: loaded, saved: restored });
  expect(result.current.output).toBe(restored);
  rerender({ input: loaded, saved: undefined });
  expect(result.current.output).toBeUndefined();
  rerender({ input, saved: undefined });
  expect(result.current.output).toBeUndefined();
});

it("재합성을 취소한 뒤에도 복원본을 유지하되 이후 사용자 변경으로 무효화할 수 있다", async () => {
  const input: VideoExportInput = {
    video: new Blob(["original"]),
    duration: 8,
    mode: "solo",
    artist: "MISO",
    title: "Magnetic Move",
    frameName: "Clean Stage",
    referenceMuted: false,
    referenceVolume: 0.7,
  };
  const restored = new Blob(["saved composition"]);
  const pending = deferred<Blob>();
  vi.mocked(exportVideo).mockReturnValueOnce(pending.promise);
  const { result, rerender } = renderHook(
    ({ saved }: { saved?: Blob }) => useVideoExport(input, saved),
    { initialProps: { saved: restored as Blob | undefined } },
  );
  act(() => {
    void result.current.generate();
  });
  expect(result.current.output).toBe(restored);
  await act(async () => {
    result.current.cancel();
    pending.reject(new DOMException("Aborted", "AbortError"));
  });
  expect(result.current.output).toBe(restored);
  rerender({ saved: undefined });
  expect(result.current.output).toBeUndefined();
});

it("입력 변경 시 이전 합성을 취소하고 늦은 응답이 새 합성을 변경하지 않는다", async () => {
  const initialInput: VideoExportInput = {
    video: new Blob(["recording"], { type: "video/webm" }),
    duration: 8,
    referenceMuted: false,
    referenceVolume: 1,
    mode: "solo",
    artist: "MISO",
    title: "처음 제목",
    frameName: "Magnetic Move",
  };
  const nextInput = { ...initialInput, title: "변경된 제목" };
  const old = deferred<Blob>();
  const next = deferred<Blob>();
  const exportMock = vi.mocked(exportVideo);
  exportMock.mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);

  const { result, rerender } = renderHook((input) => useVideoExport(input), {
    initialProps: initialInput,
  });
  act(() => {
    void result.current.generate();
  });
  expect(result.current.busy).toBe(true);
  expect(exportMock).toHaveBeenCalledTimes(1);
  const [, oldSignal, oldProgress] = exportMock.mock.calls[0];

  rerender(nextInput);
  expect(oldSignal.aborted).toBe(true);
  expect(result.current.busy).toBe(false);

  act(() => {
    void result.current.generate();
  });
  expect(exportMock).toHaveBeenCalledTimes(2);
  const [exportedInput, nextSignal, nextProgress] = exportMock.mock.calls[1];
  expect(exportedInput).toBe(nextInput);
  expect(nextSignal.aborted).toBe(false);
  act(() => {
    nextProgress(0.25);
    oldProgress(0.8);
  });
  expect(result.current.progress).toBe(0.25);

  await act(async () => {
    old.resolve(new Blob(["old output"]));
    await old.promise;
  });
  expect(result.current.busy).toBe(true);
  expect(result.current.output).toBeUndefined();

  const nextOutput = new Blob(["new output"]);
  await act(async () => {
    next.resolve(nextOutput);
    await next.promise;
  });
  expect(result.current.busy).toBe(false);
  expect(result.current.output).toBe(nextOutput);

  act(() => {
    oldProgress(1);
  });
  expect(result.current.output).toBe(nextOutput);
});
