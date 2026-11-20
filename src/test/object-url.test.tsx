import { render, renderHook } from "@testing-library/react";
import { StrictMode, Suspense } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useObjectUrl } from "../hooks/useObjectUrl";

let liveUrls: Set<string>;
beforeEach(() => {
  liveUrls = new Set();
  let sequence = 0;
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => {
        const url = `blob:preview-${++sequence}`;
        liveUrls.add(url);
        return url;
      });
      static revokeObjectURL = vi.fn((url: string) => {
        expect(liveUrls.delete(url)).toBe(true);
      });
    },
  );
});

describe("미리보기 URL 수명", () => {
  it("영상이 없으면 URL을 만들지 않는다", () => {
    const { result, unmount } = renderHook(() => useObjectUrl(null));
    expect(result.current).toBe("");
    unmount();
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
  });

  it("영상을 바꾸거나 닫으면 이전 URL을 해제하고 새 URL만 사용한다", () => {
    const first = new Blob(["one"]);
    const second = new Blob(["two"]);
    const { result, rerender, unmount } = renderHook(
      ({ video }: { video: Blob | null }) => useObjectUrl(video),
      { initialProps: { video: first as Blob | null } },
    );
    const original = result.current;
    expect(liveUrls.has(original)).toBe(true);
    rerender({ video: second });
    expect(result.current).not.toBe(original);
    expect(liveUrls.has(original)).toBe(false);
    expect(liveUrls.has(result.current)).toBe(true);
    rerender({ video: null });
    expect(result.current).toBe("");
    unmount();
    expect(liveUrls.size).toBe(0);
  });

  it("StrictMode에서 반복 구독해도 모든 URL을 중복 없이 해제한다", () => {
    const video = new Blob(["video"]);
    const { result, unmount } = renderHook(() => useObjectUrl(video), { wrapper: StrictMode });
    expect(liveUrls.has(result.current)).toBe(true);
    expect(liveUrls.size).toBe(1);
    unmount();
    expect(liveUrls.size).toBe(0);
    expect(URL.createObjectURL).toHaveBeenCalledTimes(
      vi.mocked(URL.revokeObjectURL).mock.calls.length,
    );
  });

  it("완료되지 않은 렌더에서는 URL을 할당하지 않는다", () => {
    const video = new Blob(["video"]);
    const pending = new Promise<never>(() => {});
    function WaitingPreview(): never {
      useObjectUrl(video);
      throw pending;
    }
    const view = render(
      <Suspense fallback="불러오는 중">
        <WaitingPreview />
      </Suspense>,
    );
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    view.unmount();
    expect(liveUrls.size).toBe(0);
  });
});
