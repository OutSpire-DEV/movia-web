import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, beforeEach, describe, expect, it, vi } from "vitest";

import App from "../App";
import type { VideoDraft } from "../features/capture";
import { CaptureFlow } from "../features/capture";
import { useChallenges } from "../hooks/useCatalogQueries";
import { api } from "../services/api";
import { configureMock } from "../services/mock";
import { CatalogProvider } from "../state/CatalogProvider";
import * as draftStorage from "../storage/drafts";
import { clearDrafts, getDraft, listDrafts, saveDraft } from "../storage/drafts";
import type { Submission } from "../types/api";
import { deferred } from "./media";

function makeDraft(): VideoDraft {
  const now = new Date().toISOString();
  return {
    id: "draft-test",
    challengeId: "magnetic",
    frameId: "magnetic",
    mode: "duo",
    title: "보관한 영상",
    privacy: "private",
    duration: 8,
    video: new NodeBlob(["encoded video"], { type: "video/webm" }) as unknown as Blob,
    createdAt: now,
    updatedAt: now,
  };
}

function CaptureHarness({ draft }: { draft: VideoDraft }) {
  const { items: challenges } = useChallenges();
  return challenges[0] ? (
    <CaptureFlow
      challenge={challenges[0]}
      draft={draft}
      onClose={() => {}}
      onCompleteAction={() => {}}
    />
  ) : null;
}

beforeEach(async () => {
  await clearDrafts();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response("frame video", { headers: { "Content-Type": "video/webm" } })),
  );
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn(() => "blob:draft-preview");
      static revokeObjectURL = vi.fn();
    },
  );
  vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
});

describe("영상 초안과 제출", () => {
  it.each([
    { button: "닫기", role: "heading", destination: "보관함" },
    { button: "홈으로 돌아가기", role: "heading", destination: "추천 챌린지" },
    { button: "MY에서 제출 확인", role: "article", destination: "보관한 영상" },
    {
      button: /Tokyo Drift Step/,
      role: "img",
      destination: "Tokyo Drift Step Magnetic Duo 프레임",
    },
  ])(
    "보관함에서 제출 후 $button 선택 시 $destination 표시",
    async ({ button, role, destination }) => {
      const user = userEvent.setup();
      await saveDraft(makeDraft());
      render(<App />);
      for (const name of [
        "건너뛰기",
        /Google로 계속하기/,
        "MOVIA 시작하기",
        "MY",
        "저장",
        "영상·프레임 보관함",
        "이어서 편집",
        "챌린지 제출",
      ]) {
        await user.click(await screen.findByRole("button", { name }));
      }
      const receipt = await screen.findByRole("heading", { name: "제출이 접수됐어요" });
      await user.click(await screen.findByRole("button", { name: button }));
      expect(receipt).not.toBeInTheDocument();
      expect(await screen.findByRole(role, { name: destination })).toBeVisible();
    },
  );

  it("제출을 취소한 뒤 늦은 응답이 도착해도 초안을 유지하고 같은 키로 재시도한다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const pending = deferred<Submission>();
    const submitSpy = vi.spyOn(api, "submitVideo").mockReturnValueOnce(pending.promise);
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    await user.click(await screen.findByRole("button", { name: /취소.*편집/ }));
    pending.resolve({
      id: "cancelled",
      challengeId: draft.challengeId,
      title: draft.title,
      privacy: draft.privacy,
      createdAt: draft.createdAt,
      status: "pending_review",
      reward: 500,
    });
    await pending.promise;
    expect(screen.getByRole("textbox", { name: "영상 제목" })).toHaveValue(draft.title);
    expect(screen.queryByRole("heading", { name: "제출이 접수됐어요" })).not.toBeInTheDocument();
    expect(await getDraft(draft.id)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "제출이 접수됐어요" });
    expect(submitSpy.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "draft:draft-test",
      "draft:draft-test",
    ]);
  });

  it("제출 정보 연결 저장이 실패해도 원본을 삭제하지 않는다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const originalSave = draftStorage.saveDraft;
    vi.spyOn(draftStorage, "saveDraft").mockImplementation((input) =>
      input.submissionId ? Promise.reject(new Error("storage unavailable")) : originalSave(input),
    );
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "제출이 접수됐어요" });
    expect(await screen.findByRole("status")).toHaveTextContent("원본은 초안으로 보관되어 있어요");
    expect(await getDraft(draft.id)).toBeDefined();
    expect(await api.listSubmissions()).toHaveLength(1);
  });

  it("초안 저장이 완료되기 전에 제출이 겹치지 않고 제출 후 원본을 유지한다", async () => {
    const user = userEvent.setup();
    const pending = deferred<void>();
    const originalSave = draftStorage.saveDraft;
    vi.spyOn(draftStorage, "saveDraft").mockImplementation(async (input) => {
      await pending.promise;
      return originalSave(input);
    });
    const draft = makeDraft();
    const submitSpy = vi.spyOn(api, "submitVideo");
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "초안 저장" }));
    expect(screen.getByRole("button", { name: "챌린지 제출" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    expect(submitSpy).not.toHaveBeenCalled();
    pending.resolve();
    await screen.findByText("이 브라우저의 보관함에 초안을 저장했어요.");
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "제출이 접수됐어요" });
    await waitFor(async () => expect((await getDraft(draft.id))?.submissionId).toBeTruthy());
  });

  it("초안의 Blob과 편집 정보를 보관하고 같은 ID를 갱신한다", async () => {
    const original = makeDraft();
    await saveDraft(original);
    const restored = await getDraft(original.id);
    assert(restored, "Expected the saved video draft to be restored");
    expect(restored).toMatchObject({
      title: original.title,
      privacy: "private",
      mode: "duo",
      duration: 8,
    });
    expect(await restored.video.text()).toBe("encoded video");
    await saveDraft({ ...restored, title: "변경된 제목" });
    expect(await listDrafts()).toHaveLength(1);
    expect((await getDraft(original.id))?.title).toBe("변경된 제목");
  });

  it("저장소를 사용할 수 없으면 저장 성공으로 표시하지 않는다", async () => {
    vi.stubGlobal("indexedDB", undefined);
    await expect(saveDraft(makeDraft())).rejects.toThrow("초안을 보관할 수 없어요");
  });

  it.each([
    { scenario: "upload-error" as const, message: "제출에 실패" },
    { scenario: "expired" as const, message: "로그인이 만료" },
  ])("$scenario 이후 초안의 입력과 영상을 유지하고 재시도한다", async ({ scenario, message }) => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const submitSpy = vi.spyOn(api, "submitVideo");
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    expect(await screen.findByRole("textbox", { name: "영상 제목" })).toHaveValue("보관한 영상");
    configureMock({ scenario });
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("textbox", { name: "영상 제목" })).toHaveValue("보관한 영상");
    expect(await getDraft(draft.id)).toBeDefined();
    configureMock({ scenario: "normal" });
    await user.click(screen.getByRole("button", { name: "다시 제출" }));
    expect(await screen.findByRole("heading", { name: "제출이 접수됐어요" })).toBeInTheDocument();
    expect(screen.getByText("심사 중")).toBeInTheDocument();
    await waitFor(async () => expect((await getDraft(draft.id))?.submissionId).toBeTruthy());
    expect(submitSpy.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "draft:draft-test",
      "draft:draft-test",
    ]);
    expect((await api.getWallet()).balance).toBe(12450);
    expect(await api.listSubmissions()).toHaveLength(1);
  });

  it("원본을 보관하지 못하면 API를 호출하지 않고 편집 내용을 유지한다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const submitSpy = vi.spyOn(api, "submitVideo");
    vi.spyOn(draftStorage, "saveDraft").mockRejectedValue(new Error("원본 저장 공간이 부족해요."));
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("원본 저장 공간이 부족해요");
    expect(submitSpy).not.toHaveBeenCalled();
    expect(screen.getByRole("textbox", { name: "영상 제목" })).toHaveValue(draft.title);
    expect((await getDraft(draft.id))?.video.size).toBe(draft.video.size);
  });

  it("재생 오류가 확인된 영상은 원본을 유지하고 제출을 막는다", async () => {
    const draft = await saveDraft(makeDraft());
    const submitSpy = vi.spyOn(api, "submitVideo");
    const view = render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await screen.findByRole("textbox", { name: "영상 제목" });
    const video = view.container.querySelector(".result-preview video");
    assert(video, "Expected a video in the result preview");
    fireEvent.error(video);
    expect(screen.getByRole("alert")).toHaveTextContent("재생할 수 없는 영상");
    expect(screen.getByRole("button", { name: "챌린지 제출" })).toBeDisabled();
    expect(submitSpy).not.toHaveBeenCalled();
    expect((await getDraft(draft.id))?.video.size).toBe(draft.video.size);
  });

  it("제출 중 중복 클릭해도 API 요청은 한 번만 보낸다", async () => {
    const user = userEvent.setup();
    const draft = makeDraft();
    const submitSpy = vi.spyOn(api, "submitVideo");
    render(
      <CatalogProvider>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await screen.findByRole("textbox", { name: "영상 제목" });
    configureMock({ latencyMs: 50 });
    await user.dblClick(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "제출이 접수됐어요" });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(await api.listSubmissions()).toHaveLength(1);
  });
});
