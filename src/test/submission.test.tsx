import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { assert, beforeEach, describe, expect, it, vi } from "vitest";

import type { VideoDraft } from "../features/capture";
import { CaptureFlow } from "../features/capture";
import { useCaptureFlow } from "../features/capture/hooks/useCaptureFlow";
import * as videoExport from "../features/capture/media/exportVideo";
import { useChallenges } from "../hooks/useCatalogQueries";
import { ApiError } from "../services/error";
import { CatalogProvider } from "../state/CatalogProvider";
import * as draftStorage from "../storage/drafts";
import { clearDrafts, getDraft, listDrafts, saveDraft } from "../storage/drafts";
import type { Submission } from "../types/api";
import { captureClient, challenge, frame as studioFrame } from "./captureFixture";
import { deferred } from "./media";

type CaptureSession = ReturnType<typeof useCaptureFlow>;

function makeDraft(): VideoDraft {
  const now = new Date().toISOString();
  return {
    id: "draft-test",
    challengeId: studioFrame.id,
    frameId: studioFrame.id,
    mode: "overlay",
    title: "보관한 영상",
    privacy: "private",
    duration: 8,
    video: new NodeBlob(["encoded video"], { type: "video/webm" }) as unknown as Blob,
    createdAt: now,
    updatedAt: now,
  };
}

function CaptureHarness({ draft }: { draft: VideoDraft }) {
  const { items } = useChallenges();
  return items[0] ? (
    <CaptureFlow
      challenge={items[0]}
      draft={draft}
      onClose={() => {}}
      onCompleteAction={() => {}}
    />
  ) : null;
}

let api = captureClient();
function TestCatalog({ children }: { children: ReactNode }) {
  return <CatalogProvider client={api}>{children}</CatalogProvider>;
}
beforeEach(async () => {
  api = captureClient();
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
  it("새 촬영만 나만 보기로 시작하고 기존 초안의 공개 선택은 보존한다", () => {
    const fresh = renderHook(() => useCaptureFlow(challenge, studioFrame), {
      wrapper: TestCatalog,
    });
    expect(fresh.result.current.privacy).toBe("private");
    fresh.unmount();
    const restored = renderHook(
      () =>
        useCaptureFlow(challenge, studioFrame, {
          ...makeDraft(),
          privacy: "public",
        }),
      { wrapper: TestCatalog },
    );
    expect(restored.result.current.privacy).toBe("public");
  });

  it("서버 전송 동의가 없으면 제출 액션을 직접 호출해도 원본을 전송하지 않는다", async () => {
    const client = captureClient();
    const submit = vi.spyOn(client, "submitVideo");
    const { result } = renderHook(() => useCaptureFlow(challenge, studioFrame, makeDraft()), {
      wrapper: ({ children }) => <CatalogProvider client={client}>{children}</CatalogProvider>,
    });
    await act(async () => {
      await result.current.actions.submit();
    });
    expect(submit).not.toHaveBeenCalled();
    expect(result.current.state).toMatchObject({
      step: "edit",
      error: "원본 영상의 서버 전송에 동의해 주세요.",
    });
  });

  it("서버 전송에 동의하면 선택한 공개 범위로 원본을 제출한다", async () => {
    const user = userEvent.setup();
    const client = captureClient();
    const submit = vi.spyOn(client, "submitVideo");
    const draft = makeDraft();
    render(
      <CatalogProvider client={client}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    const button = await screen.findByRole("button", { name: "챌린지 제출" });
    expect(button).toBeDisabled();
    const consent = screen.getByRole("checkbox", {
      name: /카메라 원본이 합성 및 게시 처리를 위해/,
    });
    expect(consent).not.toBeChecked();
    await user.click(consent);
    await waitFor(() => expect(button).toBeEnabled());
    await user.click(button);
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0][0]).toMatchObject({ privacy: "private", video: draft.video });
  });

  it.each([
    { mode: "solo", failed: true },
    { mode: "solo", failed: false },
    { mode: "overlay", failed: false },
  ] as const)(
    "$mode 합성 입력에서 실패한 SOLO 참조만 제외한다 (실패: $failed)",
    async ({ mode, failed }) => {
      const referenceVideo = new NodeBlob(["guide"], { type: "video/webm" }) as unknown as Blob;
      const referenceAudio = new NodeBlob(["music"], { type: "audio/wav" }) as unknown as Blob;
      const outputVideo = new NodeBlob(["composed"], { type: "video/webm" }) as unknown as Blob;
      const compose = vi.spyOn(videoExport, "exportVideo").mockResolvedValue(outputVideo);
      const draft = { ...makeDraft(), mode, referenceVideo, referenceAudio };
      const { result } = renderHook(() => useCaptureFlow(challenge, studioFrame, draft), {
        wrapper: TestCatalog,
      });
      if (failed) act(() => result.current.reference.reportVideoError());
      expect(result.current.reference.video).toBe(referenceVideo);
      await act(async () => {
        await result.current.rendered.generate();
      });
      const [input] = compose.mock.calls[0];
      expect(input.mode).toBe(mode);
      expect(input.referenceVideo).toBe(failed ? null : referenceVideo);
      expect(input.referenceAudio).toBe(referenceAudio);
      expect(result.current.rendered.output).toBe(outputVideo);
    },
  );

  it.each([
    {
      change: "프레임 변경",
      edit: (flow: CaptureSession) => flow.actions.selectFrame({ ...studioFrame, id: "second" }),
    },
    { change: "모드 변경", edit: (flow: CaptureSession) => flow.actions.changeMode("solo") },
    {
      change: "가이드 교체",
      edit: (flow: CaptureSession) =>
        flow.reference.selectVideo(new File(["new guide"], "guide.webm", { type: "video/webm" })),
    },
    {
      change: "음원 교체",
      edit: (flow: CaptureSession) =>
        flow.reference.selectAudio(new File(["new music"], "music.wav", { type: "audio/wav" })),
    },
    { change: "음량 변경", edit: (flow: CaptureSession) => flow.reference.setVolume(0.2) },
    { change: "음원 제거", edit: (flow: CaptureSession) => flow.reference.clearAudio() },
    { change: "음소거 변경", edit: (flow: CaptureSession) => flow.reference.toggleMuted() },
    { change: "프레임 다시 불러오기", edit: (flow: CaptureSession) => flow.reference.retryVideo() },
    { change: "기본 프레임 복귀", edit: (flow: CaptureSession) => flow.reference.clearVideo() },
    { change: "재촬영", edit: (flow: CaptureSession) => flow.actions.retake() },
  ])("사용자의 $change 후에는 복원한 합성본을 무효화한다", async ({ edit }) => {
    const outputVideo = new NodeBlob(["saved composition"], {
      type: "video/webm",
    }) as unknown as Blob;
    const draft = {
      ...makeDraft(),
      outputVideo,
      referenceAudio: new NodeBlob(["saved music"], { type: "audio/wav" }) as unknown as Blob,
    };
    const { result } = renderHook(() => useCaptureFlow(challenge, studioFrame, draft), {
      wrapper: TestCatalog,
    });
    await waitFor(() => expect(result.current.reference.videoLoading).toBe(false));
    expect(result.current.rendered.output).toBe(outputVideo);
    await act(async () => {
      await edit(result.current);
    });
    expect(result.current.rendered.output).toBeUndefined();
  });

  it("[회귀] 기기 합성본을 미리보기·보관에 유지해도 제출에는 카메라 원본을 사용한다", async () => {
    const user = userEvent.setup();
    const frame = deferred<Response>();
    vi.mocked(fetch).mockReturnValueOnce(frame.promise);
    const outputVideo = new NodeBlob(["saved composition"], {
      type: "video/webm",
    }) as unknown as Blob;
    const draft = await saveDraft({ ...makeDraft(), outputVideo });
    const client = captureClient();
    const submitSpy = vi.spyOn(client, "submitVideo");
    vi.mocked(URL.createObjectURL).mockImplementation((blob) =>
      blob === outputVideo ? "blob:saved-composition" : "blob:other-video",
    );
    const view = render(
      <CatalogProvider client={client}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await screen.findByText(/편집 미리보기입니다/);
    await act(async () => {
      frame.resolve(new Response("frame video", { headers: { "Content-Type": "video/webm" } }));
    });
    await screen.findByText("선택한 프레임 영상이 자동으로 적용됐어요.");
    expect(view.container.querySelector(".result-preview video")).toHaveAttribute(
      "src",
      "blob:saved-composition",
    );
    await waitFor(async () => {
      const saved = await getDraft(draft.id);
      expect(saved?.referenceVideo).toBeDefined();
      expect(await saved?.outputVideo?.text()).toBe("saved composition");
    });
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.type(screen.getByRole("textbox", { name: "영상 제목" }), " 수정");
    expect(view.container.querySelector(".result-preview video")).toHaveAttribute(
      "src",
      "blob:saved-composition",
    );
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submitSpy.mock.calls[0][0].video).toBe(draft.video);
    expect(submitSpy.mock.calls[0][0]).toMatchObject({ frameId: draft.frameId, mode: draft.mode });
  });

  it("제출을 취소한 뒤 늦은 응답이 도착해도 초안을 유지하고 같은 키로 재시도한다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const pending = deferred<Submission>();
    const submitSpy = vi.spyOn(api, "submitVideo").mockReturnValueOnce(pending.promise);
    render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    await waitFor(() => expect(submitSpy).toHaveBeenCalledTimes(1));
    await user.click(await screen.findByRole("button", { name: /취소.*편집/ }));
    pending.resolve({
      id: "cancelled",
      challengeId: draft.challengeId,
      title: draft.title,
      privacy: draft.privacy,
      createdAt: draft.createdAt,
      status: "published",
    });
    await pending.promise;
    expect(screen.getByRole("textbox", { name: "영상 제목" })).toHaveValue(draft.title);
    expect(
      screen.queryByRole("heading", { name: "게시 기록을 저장했어요" }),
    ).not.toBeInTheDocument();
    expect(await getDraft(draft.id)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submitSpy.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "draft:draft-test",
      "draft:draft-test",
    ]);
  });

  it("제출 전 원본 저장 중에는 편집을 잠그고 취소하면 업로드 없이 편집을 재개한다", async () => {
    const user = userEvent.setup();
    const draft = makeDraft();
    const pending = deferred<void>();
    const originalSave = draftStorage.saveDraft;
    vi.spyOn(draftStorage, "saveDraft").mockImplementationOnce(async (input) => {
      await pending.promise;
      return originalSave(input);
    });
    const submitSpy = vi.spyOn(api, "submitVideo");
    render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    expect(screen.getByRole("heading", { name: "촬영 원본을 보관하고 있어요" })).toBeVisible();
    expect(screen.queryByRole("textbox", { name: "영상 제목" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /나만 보기/ })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /취소.*편집/ }));
    await user.click(screen.getByRole("button", { name: /전체 공개/ }));
    pending.resolve();
    await waitFor(() => expect(screen.getByRole("button", { name: "챌린지 제출" })).toBeEnabled());
    expect(submitSpy).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(submitSpy.mock.calls[0][0].privacy).toBe("public");
    await waitFor(async () => expect((await getDraft(draft.id))?.privacy).toBe("public"));
  });

  it("제출 정보 연결 저장이 실패해도 원본을 삭제하지 않는다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const originalSave = draftStorage.saveDraft;
    vi.spyOn(draftStorage, "saveDraft").mockImplementation((input) =>
      input.submissionId ? Promise.reject(new Error("storage unavailable")) : originalSave(input),
    );
    render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.click(await screen.findByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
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
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.click(await screen.findByRole("button", { name: "초안 저장" }));
    expect(screen.getByRole("button", { name: "챌린지 제출" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    expect(submitSpy).not.toHaveBeenCalled();
    pending.resolve();
    await screen.findByText("이 브라우저의 보관함에 초안을 저장했어요.");
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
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
      mode: "overlay",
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
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    expect(await screen.findByRole("textbox", { name: "영상 제목" })).toHaveValue("보관한 영상");
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    submitSpy.mockRejectedValueOnce(
      new ApiError(scenario === "expired" ? "UNAUTHORIZED" : "NETWORK", message),
    );
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("textbox", { name: "영상 제목" })).toHaveValue("보관한 영상");
    expect(await getDraft(draft.id)).toBeDefined();
    await user.click(screen.getByRole("button", { name: "다시 제출" }));
    expect(
      await screen.findByRole("heading", { name: "게시 기록을 저장했어요" }),
    ).toBeInTheDocument();
    expect(screen.getByText("게시 완료")).toBeInTheDocument();
    await waitFor(async () => expect((await getDraft(draft.id))?.submissionId).toBeTruthy());
    expect(submitSpy.mock.calls.map(([input]) => input.idempotencyKey)).toEqual([
      "draft:draft-test",
      "draft:draft-test",
    ]);
    expect(await api.listSubmissions()).toHaveLength(1);
  });

  it("원본을 보관하지 못하면 API를 호출하지 않고 편집 내용을 유지한다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft(makeDraft());
    const submitSpy = vi.spyOn(api, "submitVideo");
    vi.spyOn(draftStorage, "saveDraft").mockRejectedValue(new Error("원본 저장 공간이 부족해요."));
    render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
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
      <CatalogProvider client={api}>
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

  it("편집 미리보기만 재생에 실패해도 촬영 원본을 제출한다", async () => {
    const user = userEvent.setup();
    const draft = await saveDraft({
      ...makeDraft(),
      outputVideo: new NodeBlob(["preview"], { type: "video/webm" }) as unknown as Blob,
    });
    const submitSpy = vi.spyOn(api, "submitVideo");
    const view = render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await screen.findByRole("textbox", { name: "영상 제목" });
    const video = view.container.querySelector(".result-preview video");
    assert(video, "Expected a device preview");
    fireEvent.error(video);
    expect(screen.getByRole("alert")).toHaveTextContent("촬영 원본은 그대로 제출");
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.click(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submitSpy.mock.calls[0][0].video).toBe(draft.video);
  });

  it("제출 중 중복 클릭해도 API 요청은 한 번만 보낸다", async () => {
    const user = userEvent.setup();
    const draft = makeDraft();
    const submitSpy = vi.spyOn(api, "submitVideo");
    render(
      <CatalogProvider client={api}>
        <CaptureHarness draft={draft} />
      </CatalogProvider>,
    );
    await screen.findByRole("textbox", { name: "영상 제목" });
    await user.click(await screen.findByRole("checkbox", { name: /카메라 원본이/ }));
    await user.dblClick(screen.getByRole("button", { name: "챌린지 제출" }));
    await screen.findByRole("heading", { name: "게시 기록을 저장했어요" });
    expect(submitSpy).toHaveBeenCalledTimes(1);
    expect(await api.listSubmissions()).toHaveLength(1);
  });
});
