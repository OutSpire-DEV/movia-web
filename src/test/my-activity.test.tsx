import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import App from "../App";
import { api } from "../services/api";
import * as draftsStore from "../storage/drafts";

async function openMy() {
  const user = userEvent.setup();
  render(<App />);
  for (const name of ["건너뛰기", /Google로 계속하기/, "MOVIA 시작하기", "MY"]) {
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
    mode: "duo",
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
