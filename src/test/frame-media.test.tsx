import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";

import { useReferenceMedia } from "../features/capture/hooks/useReferenceMedia";
import type { VideoDraft } from "../features/capture/model/types";
import { deferred } from "./media";

const initialFrame = {
  frameId: "first",
  videoUrl: "/frames/first.webm",
  demo: false,
  enabled: true,
  required: true,
};

function videoResponse(content = "frame video") {
  return new Response(content, { headers: { "Content-Type": "video/webm" } });
}

beforeEach(() => {
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:frame-video");
      static revokeObjectURL = vi.fn();
    },
  );
});

it("프레임 영상을 자동으로 불러오고 교체 시 이전 요청의 늦은 결과를 무시한다", async () => {
  const old = deferred<Response>();
  const next = deferred<Response>();
  const fetchVideo = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
  vi.stubGlobal("fetch", fetchVideo);
  const { result, rerender, unmount } = renderHook(
    (frame) => useReferenceMedia(undefined, vi.fn(), frame),
    { initialProps: initialFrame },
  );
  expect(result.current.videoLoading).toBe(true);
  const oldSignal = fetchVideo.mock.calls[0][1].signal as AbortSignal;
  rerender({ ...initialFrame, frameId: "second", videoUrl: "/frames/second.webm" });
  expect(oldSignal.aborted).toBe(true);
  await act(async () => {
    next.resolve(videoResponse("second"));
  });
  await waitFor(() => expect(result.current.videoSource).toBe("frame"));
  const selected = result.current.video;
  expect(await selected?.text()).toBe("second");
  await act(async () => {
    old.resolve(videoResponse("first"));
  });
  expect(result.current.video).toBe(selected);
  expect(result.current.videoLoading).toBe(false);
  unmount();
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:frame-video");
});

it("불러오기 실패와 재생 오류를 표시하고 재시도로 프레임을 복구한다", async () => {
  const fetchVideo = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => videoResponse());
  vi.stubGlobal("fetch", fetchVideo);
  const { result } = renderHook(() => useReferenceMedia(undefined, vi.fn(), initialFrame));
  await waitFor(() => expect(result.current.videoError).toContain("불러오지 못했어요"));
  act(() => result.current.retryVideo());
  await waitFor(() => expect(result.current.videoSource).toBe("frame"));
  act(() => result.current.reportVideoError());
  expect(result.current.videoError).toContain("재생할 수 없어요");
  act(() => result.current.retryVideo());
  await waitFor(() => expect(result.current.videoError).toBe(""));
  await waitFor(() => expect(result.current.videoLoading).toBe(false));
  expect(result.current.video).not.toBeNull();
  expect(fetchVideo).toHaveBeenCalledTimes(3);
});

it("로컬 영상으로 바꿨다가 기본 프레임으로 되돌릴 수 있다", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => videoResponse()),
  );
  const { result } = renderHook(() => useReferenceMedia(undefined, vi.fn(), initialFrame));
  await waitFor(() => expect(result.current.videoSource).toBe("frame"));
  const local = new File(["local"], "local.webm", { type: "video/webm" });
  act(() => result.current.selectVideo(local));
  expect(result.current.video).toBe(local);
  expect(result.current.videoSource).toBe("local");
  act(() => result.current.clearVideo());
  await waitFor(() => expect(result.current.videoSource).toBe("frame"));
});

it("복원한 초안의 프레임 Blob을 재다운로드 없이 사용한다", async () => {
  const fetchVideo = vi.fn();
  vi.stubGlobal("fetch", fetchVideo);
  const draft: VideoDraft = {
    id: "restored",
    challengeId: "magnetic",
    frameId: initialFrame.frameId,
    mode: "overlay",
    title: "보관한 영상",
    privacy: "private",
    createdAt: "2026-11-23T00:00:00Z",
    updatedAt: "2026-11-23T00:00:00Z",
    video: new Blob(["original"]),
    duration: 4,
    referenceVideo: new Blob(["saved frame"]),
    referenceSource: "frame",
    referenceIsDemo: true,
  };
  const { result } = renderHook(() => useReferenceMedia(draft, vi.fn(), initialFrame));
  expect(result.current.video).toBe(draft.referenceVideo);
  expect(result.current.videoSource).toBe("frame");
  expect(result.current.videoIsDemo).toBe(true);
  expect(fetchVideo).not.toHaveBeenCalled();
});

it("영상이 없는 프레임과 SOLO를 구분하고 HTML 응답을 영상으로 사용하지 않는다", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("<html />", { headers: { "Content-Type": "text/html" } })),
  );
  const { result, rerender } = renderHook((frame) => useReferenceMedia(undefined, vi.fn(), frame), {
    initialProps: { ...initialFrame, videoUrl: undefined as string | undefined },
  });
  expect(result.current.videoError).toContain("아직 준비되지 않았어요");
  rerender({ ...initialFrame, videoUrl: undefined, required: false });
  expect(result.current.videoError).toBe("");
  expect(fetch).not.toHaveBeenCalled();
  rerender(initialFrame);
  await waitFor(() => expect(result.current.videoError).toContain("파일을 확인"));
  expect(result.current.video).toBeNull();
});
