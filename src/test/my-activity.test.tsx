import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import App from "../App";
import { api } from "../services/api";
import * as draftsStore from "../storage/drafts";

async function openMy() {
  const user = userEvent.setup();
  render(<App />);
  for (const name of ["건너뛰기", /Google로 계속하기/, "MY"]) {
    await user.click(screen.getByRole("button", { name }));
  }
  return user;
}

beforeEach(async () => {
  await draftsStore.clearDrafts();
  vi.stubGlobal(
    "URL",
    class extends URL {
      static createObjectURL = vi.fn((blob: Blob) => `blob:video-${blob.size}`);
      static revokeObjectURL = vi.fn();
    },
  );
});

it("완료 영상은 제출 ID로 합성본을 찾아 재생하고 미제출 초안은 편집으로 연다", async () => {
  const video = new NodeBlob(["raw"], { type: "video/webm" }) as unknown as Blob;
  const outputVideo = new NodeBlob(["composed"], { type: "video/webm" }) as unknown as Blob;
  const input = {
    challengeId: "magnetic",
    frameId: "magnetic",
    mode: "overlay",
    privacy: "private",
    duration: 5,
    video,
  } as const;
  const submission = await api.submitVideo({
    ...input,
    title: "내 무대",
    idempotencyKey: "test-one",
  });
  await draftsStore.saveDraft({
    ...input,
    id: "sent",
    title: "내 무대",
    submissionId: submission.id,
    outputVideo,
  });
  await draftsStore.saveDraft({ ...input, id: "draft", title: "편집 중인 무대" });
  const user = await openMy();
  const finished = within(await screen.findByRole("region", { name: "완료한 영상" }));
  const card = within(await finished.findByRole("article", { name: "내 무대" }));
  expect(card.getByText((_, node) => node?.textContent === "조회수 0")).toBeVisible();
  expect(card.getByText((_, node) => node?.textContent === "좋아요 0")).toBeVisible();
  await user.click(card.getByRole("button", { name: "시청" }));
  expect(card.getByLabelText("내 무대 재생")).toHaveAttribute("src", "blob:video-8");
  const drafts = within(screen.getByRole("region", { name: "임시저장" }));
  expect(drafts.queryByText("내 무대")).not.toBeInTheDocument();
  await user.click(
    within(drafts.getByRole("article", { name: "편집 중인 무대" })).getByRole("button", {
      name: "이어서 편집",
    }),
  );
  expect(await screen.findByRole("textbox", { name: "영상 제목" })).toHaveValue("편집 중인 무대");
});

it("저장한 챌린지만 다시 보고 저장을 해제할 수 있으며 프리미엄은 출시 안내만 보여준다", async () => {
  await api.updateViewer({
    ...(await api.getViewer()),
    likedChallengeIds: ["magnetic"],
    savedChallengeIds: ["tokyo"],
    followedCreatorNames: ["REN"],
  });
  const user = await openMy();
  expect(screen.getByText("Coming Soon")).toBeVisible();
  expect(screen.getByText("팔로잉 1명", { exact: true })).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "저장" }));
  const saved = within(screen.getByRole("region", { name: "저장한 챌린지" }));
  const item = within(await saved.findByRole("article", { name: "Tokyo Drift Step" }));
  expect(saved.queryByText("Magnetic Move")).not.toBeInTheDocument();
  await user.click(item.getByRole("button", { name: "다시 보기" }));
  expect(item.getByLabelText("Tokyo Drift Step 스텝 데모")).toHaveAttribute("controls");
  await user.click(item.getByRole("button", { name: "저장 해제" }));
  expect(await saved.findByText("아직 저장한 챌린지가 없어요")).toBeVisible();
});

it("인도 기본 설정과 중립 프로필을 표시하고 닉네임·소개·국가를 함께 저장한다", async () => {
  const user = await openMy();
  expect(screen.getByRole("heading", { name: "MOVIA 댄서" })).toBeVisible();
  expect(screen.getByText("인도", { exact: true })).toBeVisible();
  expect(screen.queryByText(/Hana Kim|Seoul, Korea|hana.moves/)).not.toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "프로필 수정" }));
  await user.type(screen.getByRole("textbox", { name: "닉네임" }), "Ananya Rao");
  await user.type(screen.getByRole("textbox", { name: "소개" }), "Let's dance together");
  await user.selectOptions(screen.getByRole("combobox", { name: "국가" }), "인도");
  await user.click(screen.getByRole("button", { name: "설정 저장" }));
  expect(await screen.findByRole("status")).toHaveTextContent("설정을 저장했어요.");
  expect(screen.getByRole("heading", { name: "Ananya Rao" })).toBeVisible();
  expect(await api.getViewer()).toMatchObject({
    profile: { nickname: "Ananya Rao", bio: "Let's dance together" },
    preferences: { country: "인도" },
  });
  expect(localStorage.getItem("movia.language.v1")).toBe("한국어");
});

it("기존 사용자가 고른 국가를 인도 기본값으로 덮어쓰지 않는다", async () => {
  await api.updateViewer({
    ...(await api.getViewer()),
    preferences: { country: "일본" },
  });
  const user = await openMy();
  await user.click(screen.getByRole("button", { name: "설정" }));
  expect(screen.getByRole("combobox", { name: "국가" })).toHaveValue("일본");
  expect(screen.getByRole("option", { name: "인도" })).toBeInTheDocument();
});

it("프로필 사진을 선택하면 미리보고 원본 파일을 저장 옵션으로 전달한다", async () => {
  const user = await openMy();
  const save = vi.spyOn(api, "updateViewer");
  await user.click(screen.getByRole("button", { name: "프로필 수정" }));
  const file = new File([new Uint8Array([137, 80, 78, 71])], "avatar.png", { type: "image/png" });
  await user.upload(screen.getByLabelText("프로필 사진", { exact: true }), file);
  const preview = await screen.findByAltText("프로필 사진 미리보기");
  expect(preview.getAttribute("src")).toMatch(/^data:image\/png;base64,/);
  await user.click(screen.getByRole("button", { name: "설정 저장" }));
  expect(await screen.findByRole("status")).toHaveTextContent("설정을 저장했어요.");
  expect(save.mock.calls[0][1]?.avatar).toBe(file);
  expect(screen.getByAltText("내 프로필")).toHaveAttribute("src", preview.getAttribute("src"));
  expect(save.mock.calls[0][0].preferences).toEqual({ country: "인도" });
  expect(localStorage.getItem("movia.language.v1")).toBe("한국어");
  await user.type(screen.getByRole("textbox", { name: "소개" }), "A new bio");
  await user.click(screen.getByRole("button", { name: "설정 저장" }));
  expect(await screen.findByRole("status")).toHaveTextContent("설정을 저장했어요.");
  expect(save.mock.calls[1][1]?.avatar).toBeUndefined();
});

it("서버가 허용하지 않는 사진 형식은 기존 프로필을 바꾸지 않는다", async () => {
  const user = await openMy();
  await user.click(screen.getByRole("button", { name: "프로필 수정" }));
  fireEvent.change(screen.getByLabelText("프로필 사진", { exact: true }), {
    target: { files: [new File(["svg"], "avatar.svg", { type: "image/svg+xml" })] },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("5MB 이하의 JPEG·PNG·WebP");
  expect(screen.queryByAltText("프로필 사진 미리보기")).not.toBeInTheDocument();
  expect((await api.getViewer()).profile?.avatarUrl).toBeUndefined();
});

it("보관함은 열린 탭의 데이터만 구독하고 영상 탭을 다시 열면 새 초안을 표시한다", async () => {
  await api.updateViewer({ ...(await api.getViewer()), savedChallengeIds: ["tokyo"] });
  const user = await openMy();
  const details = vi.spyOn(api, "getChallenge");
  const drafts = vi.spyOn(draftsStore, "listDrafts");
  await user.click(screen.getByRole("button", { name: /영상·프레임 보관함/ }));
  expect(await screen.findByText("아직 보관한 영상이 없어요")).toBeVisible();
  expect(details).not.toHaveBeenCalled();
  drafts.mockClear();
  await user.click(screen.getByRole("button", { name: "프레임" }));
  await draftsStore.saveDraft({
    id: "new",
    title: "새 초안",
    video: new NodeBlob(["raw"], { type: "video/webm" }) as unknown as Blob,
    challengeId: "magnetic",
    frameId: "magnetic",
    mode: "solo",
    privacy: "private",
    duration: 5,
  });
  await user.click(screen.getByRole("button", { name: "즐겨찾기" }));
  expect(await screen.findByRole("heading", { name: "Tokyo Drift Step" })).toBeVisible();
  expect(drafts).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "영상" }));
  expect(await screen.findByRole("heading", { name: "새 초안" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "원본 재생" }));
  expect(await screen.findByRole("region", { name: "초안 미리보기" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "프레임" }));
  expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:video-3");
  await user.click(screen.getByRole("button", { name: "영상" }));
  expect(await screen.findByRole("region", { name: "초안 미리보기" })).toBeVisible();
});
