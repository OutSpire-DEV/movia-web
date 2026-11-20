import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, describe, expect, it } from "vitest";

import { configureMock, createMockApi, readViewerState } from "../services/mock";
import { useViewer, VIEWER_CACHE_KEY, ViewerProvider } from "../state/ViewerProvider";
import type { ViewerState } from "../types/api";
import { deferred } from "./media";

function ViewerControls() {
  const viewer = useViewer();
  return (
    <>
      <output aria-label="좋아요 목록">{viewer.likedChallengeIds.join(",")}</output>
      <output aria-label="저장 목록">{viewer.savedChallengeIds.join(",")}</output>
      <output aria-label="팔로우 목록">{viewer.followedCreatorNames.join(",")}</output>
      <output aria-label="설정">
        {viewer.preferences.country}/{viewer.preferences.language}
      </output>
      <button type="button" onClick={() => void viewer.toggleLike("magnetic")}>
        좋아요 변경
      </button>
      <button type="button" onClick={() => void viewer.toggleSaved("tokyo")}>
        저장 변경
      </button>
      <button type="button" onClick={() => void viewer.toggleFollow("REN")}>
        팔로우 변경
      </button>
      <button
        type="button"
        onClick={() => void viewer.updatePreferences({ country: "일본", language: "日本語" })}
      >
        설정 변경
      </button>
    </>
  );
}

describe("공통 사용자 상태", () => {
  it("조회가 동기적으로 실패해도 오류를 안내하고 재시도할 수 있다", async () => {
    const user = userEvent.setup();
    const client = createMockApi();
    const original = client.getViewer;
    client.getViewer = () => {
      throw new Error("조회 시작 실패");
    };
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("조회 시작 실패");
    client.getViewer = original;
    await user.click(screen.getByRole("button", { name: "내 활동 다시 동기화" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });

  it("여러 변경을 연속으로 저장하고 새 Provider에서도 모든 값을 복원한다", async () => {
    const user = userEvent.setup();
    const client = createMockApi();
    const view = render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await user.click(screen.getByRole("button", { name: "좋아요 변경" }));
    await user.click(screen.getByRole("button", { name: "저장 변경" }));
    await user.click(screen.getByRole("button", { name: "팔로우 변경" }));
    await user.click(screen.getByRole("button", { name: "설정 변경" }));
    await waitFor(() =>
      expect(readViewerState()).toMatchObject({
        likedChallengeIds: ["magnetic"],
        savedChallengeIds: ["tokyo"],
        followedCreatorNames: ["REN"],
        preferences: { country: "일본", language: "日本語" },
      }),
    );
    view.unmount();
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    expect(screen.getByLabelText("저장 목록")).toHaveTextContent("tokyo");
    expect(screen.getByLabelText("팔로우 목록")).toHaveTextContent("REN");
    expect(screen.getByLabelText("설정")).toHaveTextContent("일본/日本語");
  });

  it("실패한 변경을 서버 성공으로 취급하지 않고 재마운트 후 재시도한다", async () => {
    const user = userEvent.setup();
    const client = createMockApi();
    const view = render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    configureMock({ scenario: "error" });
    await user.click(screen.getByRole("button", { name: "저장 변경" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("동기화");
    expect(readViewerState().savedChallengeIds).toEqual([]);
    const failedCache = localStorage.getItem(VIEWER_CACHE_KEY);
    assert(failedCache !== null, "Expected the failed change to remain cached");
    expect(JSON.parse(failedCache).dirty).toBe(true);
    view.unmount();
    configureMock({ scenario: "normal" });
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    expect(screen.getByLabelText("저장 목록")).toHaveTextContent("tokyo");
    await user.click(screen.getByRole("button", { name: "내 활동 다시 동기화" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(readViewerState().savedChallengeIds).toEqual(["tokyo"]);
    const syncedCache = localStorage.getItem(VIEWER_CACHE_KEY);
    assert(syncedCache !== null, "Expected the synced state to remain cached");
    expect(JSON.parse(syncedCache).dirty).toBe(false);
  });

  it("늦게 도착한 초기 조회가 이미 변경한 선택을 덮어쓰지 않는다", async () => {
    const user = userEvent.setup();
    const pending = deferred<ViewerState>();
    const client = createMockApi();
    const initial = readViewerState();
    client.getViewer = () => pending.promise;
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await user.click(screen.getByRole("button", { name: "저장 변경" }));
    await act(async () => {
      pending.resolve(initial);
      await pending.promise;
    });
    expect(screen.getByLabelText("저장 목록")).toHaveTextContent("tokyo");
    expect(readViewerState().savedChallengeIds).toEqual(["tokyo"]);
  });
});
