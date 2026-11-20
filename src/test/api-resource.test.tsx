import { act, renderHook, waitFor } from "@testing-library/react";
import { useCallback } from "react";
import { describe, expect, it, vi } from "vitest";

import { useApiResource, useResource } from "../hooks/useApiResource";
import { ApiError } from "../services/error";
import { createApiResource } from "../services/resource";
import { deferred } from "./media";

describe("독립 API 조회 상태", () => {
  it("오류 코드를 유지하고 같은 자원의 재시도만 실행한다", async () => {
    const error = new ApiError("UNAUTHORIZED", "다시 로그인해 주세요.");
    const failed = vi.fn().mockRejectedValueOnce(error).mockResolvedValue("restored");
    const independent = vi.fn().mockResolvedValue("frames");
    const a = createApiResource<string>(failed);
    const b = createApiResource<string>(independent);
    const view = renderHook(() => ({ a: useResource(a), b: useResource(b) }));
    await waitFor(() => expect(view.result.current.a.error?.code).toBe("UNAUTHORIZED"));
    expect(view.result.current.b.data).toBe("frames");
    await act(async () => {
      await view.result.current.a.reload();
    });
    expect(view.result.current.a.data).toBe("restored");
    expect(independent).toHaveBeenCalledTimes(1);
  });

  it("같은 조회의 구독자는 요청을 공유하고 마지막 구독이 끝날 때 취소한다", async () => {
    const pending = deferred<string>();
    const loader = vi.fn().mockReturnValue(pending.promise);
    const resource = createApiResource<string>(loader);
    const first = renderHook(() => useResource(resource));
    const second = renderHook(() => useResource(resource));
    expect(loader).toHaveBeenCalledTimes(1);
    const signal = loader.mock.calls[0][0] as AbortSignal;
    first.unmount();
    expect(signal.aborted).toBe(false);
    second.unmount();
    expect(signal.aborted).toBe(true);
    pending.resolve("late");
    await pending.promise;
    expect(resource.getSnapshot().data).toBeNull();
  });

  it("새로고침 후 늦게 도착한 이전 응답이 최신 데이터를 덮어쓰지 않는다", async () => {
    const old = deferred<string>();
    const loader = vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce("latest");
    const resource = createApiResource<string>(loader);
    const { result } = renderHook(() => useResource(resource));
    await act(async () => {
      await result.current.reload();
    });
    await act(async () => {
      old.resolve("old");
      await old.promise;
    });
    expect(result.current.data).toBe("latest");
  });

  it("성공한 데이터는 다시 구독해도 재사용하고 무효화되면 갱신한다", async () => {
    const loader = vi.fn().mockResolvedValueOnce("cached").mockResolvedValueOnce("changed");
    const resource = createApiResource<string>(loader);
    const first = renderHook(() => useResource(resource));
    await waitFor(() => expect(first.result.current.data).toBe("cached"));
    first.unmount();
    const second = renderHook(() => useResource(resource));
    expect(second.result.current.data).toBe("cached");
    expect(loader).toHaveBeenCalledTimes(1);
    act(() => resource.invalidate());
    await waitFor(() => expect(second.result.current.data).toBe("changed"));
  });

  it("조회 조건이 바뀌면 이전 조건의 결과를 표시하지 않는다", async () => {
    const next = deferred<string>();
    const { result, rerender } = renderHook(
      ({ key }) => {
        const load = useCallback(
          () => (key === "first" ? Promise.resolve("first") : next.promise),
          [key],
        );
        return useApiResource(load);
      },
      { initialProps: { key: "first" } },
    );
    await waitFor(() => expect(result.current.data).toBe("first"));
    rerender({ key: "second" });
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(true);
    await act(async () => {
      next.resolve("second");
      await next.promise;
    });
    expect(result.current.data).toBe("second");
  });

  it("동기적으로 발생한 조회 오류도 공통 오류로 처리한다", async () => {
    const load = (): Promise<string> => {
      throw new Error("failed before request");
    };
    const { result } = renderHook(() => useApiResource(load));
    await waitFor(() => expect(result.current.error?.message).toBe("failed before request"));
    expect(result.current.loading).toBe(false);
  });
});
