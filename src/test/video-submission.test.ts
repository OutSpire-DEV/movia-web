import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { useVideoSubmission } from "../features/capture/hooks/useVideoSubmission";
import type { Submission, SubmitVideoInput } from "../types/api";
import { deferred } from "./media";

const input: SubmitVideoInput = {
  challengeId: "magnetic",
  frameId: "magnetic",
  mode: "overlay",
  title: "초안",
  privacy: "private",
  video: new Blob(["video"], { type: "video/webm" }),
  idempotencyKey: "draft:one",
};
const submission: Submission = {
  id: "one",
  challengeId: input.challengeId,
  title: input.title,
  privacy: input.privacy,
  status: "published",
  createdAt: "2026-11-17T00:00:00Z",
};

describe("제출 요청 수명", () => {
  it("취소된 요청의 늦은 응답을 무시하고 새 재시도를 유지한다", async () => {
    const old = deferred<Submission>();
    const next = deferred<Submission>();
    const submitVideo = vi.fn().mockReturnValueOnce(old.promise).mockReturnValueOnce(next.promise);
    const { result } = renderHook(() => useVideoSubmission({ submitVideo }));
    const first = result.current.submit(input);
    const firstSignal = submitVideo.mock.calls[0][1].signal as AbortSignal;
    act(() => result.current.cancel());
    expect(firstSignal.aborted).toBe(true);
    const second = result.current.submit(input);
    old.resolve(submission);
    expect(await first).toEqual({ status: "cancelled" });
    next.resolve({ ...submission, id: "two" });
    expect(await second).toEqual({ status: "success", submission: { ...submission, id: "two" } });
    expect(submitVideo.mock.calls.map(([value]) => value.idempotencyKey)).toEqual([
      input.idempotencyKey,
      input.idempotencyKey,
    ]);
  });

  it("언마운트 시 요청을 취소하고 뒤늦은 성공을 반환하지 않는다", async () => {
    const pending = deferred<Submission>();
    const submitVideo = vi.fn().mockReturnValue(pending.promise);
    const { result, unmount } = renderHook(() => useVideoSubmission({ submitVideo }));
    const request = result.current.submit(input);
    const signal = submitVideo.mock.calls[0][1].signal as AbortSignal;
    unmount();
    expect(signal.aborted).toBe(true);
    pending.resolve(submission);
    expect(await request).toEqual({ status: "cancelled" });
  });
});
