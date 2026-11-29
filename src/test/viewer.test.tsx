import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, describe, expect, it, vi } from "vitest";

import { useLanguage } from "../i18n/language";
import { configureMock, createMockApi, readViewerState } from "../services/mock";
import { useViewer, VIEWER_CACHE_KEY, ViewerProvider } from "../state/ViewerProvider";
import type { ViewerData } from "../types/api";
import { deferred } from "./media";

function ViewerControls() {
  const viewer = useViewer();
  const { locale } = useLanguage();
  return (
    <>
      <output aria-label="좋아요 목록">{viewer.likedChallengeIds.join(",")}</output>
      <output aria-label="저장 목록">{viewer.savedChallengeIds.join(",")}</output>
      <output aria-label="팔로우 목록">{viewer.followedCreatorNames.join(",")}</output>
      <output aria-label="설정">
        {viewer.preferences.country}/{viewer.preferences.language}
      </output>
      <output aria-label="숫자 형식">{(1234567).toLocaleString(locale)}</output>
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
        onClick={() => {
          viewer.setLanguage("日本語");
          void viewer.updateProfile(viewer.profile ?? { nickname: "", bio: "" }, "일본");
        }}
      >
        설정 변경
      </button>
      <button type="button" onClick={() => viewer.setLanguage("日本語")}>
        언어 변경
      </button>
    </>
  );
}

describe("공통 사용자 상태", () => {
  it("언어 변경 뒤 활동을 저장해도 요청과 활동 캐시에 언어를 포함하지 않는다", async () => {
    const user = userEvent.setup();
    const client = createMockApi();
    const save = vi.spyOn(client, "updateViewer");
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    await user.click(screen.getByRole("button", { name: "언어 변경" }));
    await user.click(screen.getByRole("button", { name: "팔로우 변경" }));
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
    expect(save.mock.calls[0][0].preferences).toEqual({ country: "인도" });
    expect(JSON.stringify(save.mock.calls[0][0])).not.toContain('"language"');
    expect(localStorage.getItem("movia.language.v1")).toBe("日本語");
    const cache = JSON.parse(localStorage.getItem(VIEWER_CACHE_KEY) ?? "null");
    expect(cache.viewer.preferences).toEqual({ country: "인도" });
    expect(readViewerState().preferences).toEqual({ country: "인도" });
  });

  it("이전 활동 캐시의 언어를 전용 로컬스토리지 키로 이관한다", async () => {
    localStorage.removeItem("movia.language.v1");
    localStorage.setItem(
      VIEWER_CACHE_KEY,
      JSON.stringify({
        viewer: { ...readViewerState(), preferences: { country: "인도", language: "日本語" } },
        dirty: false,
      }),
    );
    render(
      <ViewerProvider>
        <ViewerControls />
      </ViewerProvider>,
    );
    await waitFor(() => expect(document.documentElement.lang).toBe("ja"));
    expect(localStorage.getItem("movia.language.v1")).toBe("日本語");
    await waitFor(() =>
      expect(
        JSON.parse(localStorage.getItem(VIEWER_CACHE_KEY) ?? "null").viewer.preferences,
      ).toEqual({ country: "인도" }),
    );
  });

  it("영어·인도 설정에서는 인도 숫자 형식을 쓰고 기존 국가 설정으로 돌아갈 수 있다", async () => {
    localStorage.setItem("movia.language.v1", "English");
    const user = userEvent.setup();
    render(
      <ViewerProvider>
        <ViewerControls />
      </ViewerProvider>,
    );
    await waitFor(() => expect(screen.getByLabelText("설정")).toHaveTextContent("인도/English"));
    expect(screen.getByLabelText("숫자 형식")).toHaveTextContent("12,34,567");
    await user.click(screen.getByRole("button", { name: "설정 변경" }));
    expect(screen.getByLabelText("설정")).toHaveTextContent("일본/日本語");
    expect(screen.getByLabelText("숫자 형식")).toHaveTextContent("1,234,567");
  });
  it("로그인 전 언어 선택은 서버 저장 없이 즉시 적용하고 새 Provider에서도 복원한다", async () => {
    const user = userEvent.setup();
    const client = createMockApi();
    const updateViewer = vi.spyOn(client, "updateViewer");
    const view = render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    configureMock({ scenario: "error" });
    await user.click(screen.getByRole("button", { name: "언어 변경" }));
    expect(screen.getByLabelText("설정")).toHaveTextContent("日本語");
    expect(document.documentElement.lang).toBe("ja");
    expect(localStorage.getItem("movia.language.v1")).toBe("日本語");
    expect(updateViewer).not.toHaveBeenCalled();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    const cache = localStorage.getItem(VIEWER_CACHE_KEY);
    assert(cache !== null, "Expected the selected language to be cached");
    expect(JSON.parse(cache).dirty).toBe(false);
    view.unmount();
    configureMock({ scenario: "normal" });
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.getByLabelText("설정")).toHaveTextContent("日本語");
    expect(updateViewer).not.toHaveBeenCalled();
  });

  it("활동 저장 중 고른 언어를 늦은 서버 응답이 덮어쓰지 않는다", async () => {
    const user = userEvent.setup();
    const pending = deferred<ViewerData>();
    const client = createMockApi();
    const saved = { ...readViewerState(), savedChallengeIds: ["tokyo"] };
    client.updateViewer = () => pending.promise;
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    await act(async () => {
      await Promise.resolve();
    });
    await user.click(screen.getByRole("button", { name: "저장 변경" }));
    await user.click(screen.getByRole("button", { name: "언어 변경" }));
    const cache = localStorage.getItem(VIEWER_CACHE_KEY);
    assert(cache !== null, "Expected the pending activity to remain cached");
    expect(JSON.parse(cache).dirty).toBe(true);
    await act(async () => {
      pending.resolve(saved);
      await pending.promise;
    });
    expect(screen.getByLabelText("저장 목록")).toHaveTextContent("tokyo");
    expect(screen.getByLabelText("설정")).toHaveTextContent("日本語");
    expect(document.documentElement.lang).toBe("ja");
  });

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
        preferences: { country: "일본" },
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
    const pending = deferred<ViewerData>();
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
