import "fake-indexeddb/auto";
import { Blob as NodeBlob } from "node:buffer";

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import App from "../App";
import { api } from "../services/api";
import { clearDrafts, saveDraft } from "../storage/drafts";

async function openMy() {
  const user = userEvent.setup();
  render(<App />);
  for (const name of ["건너뛰기", /Google로 계속하기/, "MOVIA 시작하기", "MY"]) {
    await user.click(screen.getByRole("button", { name }));
  }
  return user;
}

beforeEach(async () => {
  await clearDrafts();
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
  await saveDraft({
    ...input,
    id: "sent",
    title: "내 무대",
    submissionId: submission.id,
    outputVideo,
  });
  await saveDraft({ ...input, id: "draft", title: "편집 중인 무대" });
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
