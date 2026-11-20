import { act, renderHook } from "@testing-library/react";
import { expect, it, vi } from "vitest";

import { useVideoExport } from "../features/capture/hooks/useVideoExport";
import { exportVideo, type VideoExportInput } from "../features/capture/media/exportVideo";
import { deferred } from "./media";

vi.mock("../features/capture/media/exportVideo", () => ({ exportVideo: vi.fn() }));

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
