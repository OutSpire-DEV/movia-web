import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { assert, describe, expect, it, vi } from "vitest";

import App from "../App";
import { api } from "../services/api";
import { ApiError } from "../services/error";

type User = ReturnType<typeof userEvent.setup>;

async function startCreatorWizard(user: User) {
  render(<App />);
  await user.click(screen.getByRole("button", { name: "건너뛰기" }));
  await user.click(screen.getByRole("button", { name: /크리에이터 계정으로 데모 시작/ }));
  await user.click(screen.getByRole("button", { name: "챌린지" }));
  await user.click(screen.getByRole("button", { name: /새 챌린지/ }));
  expect(screen.getByRole("heading", { name: "챌린지 만들기" })).toBeInTheDocument();
  expect(screen.getByText("1 / 3")).toBeInTheDocument();
}

async function advanceToPreview(user: User) {
  await user.click(screen.getByRole("button", { name: "다음 단계" }));
  expect(screen.getByText("2 / 3")).toBeInTheDocument();
  await user.click(screen.getByRole("button", { name: "다음 단계" }));
  expect(screen.getByText("3 / 3")).toBeInTheDocument();
}

async function publishChallenge() {
  // Keep fake timers scoped to the simulated upload; user-event uses real timers.
  vi.useFakeTimers();
  fireEvent.click(screen.getByRole("button", { name: "챌린지 공개" }));
  expect(screen.getByRole("button", { name: "게시 중" })).toBeDisabled();
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1200);
  });
  vi.useRealTimers();
  expect(screen.getByRole("heading", { name: "챌린지가 공개됐어요" })).toBeInTheDocument();
}

describe("크리에이터 챌린지 생성", () => {
  it("수정은 기존 ID와 보상을 복원하고 새 챌린지를 만들지 않는다", async () => {
    const original = await api.getChallenge("magnetic");
    const create = vi.spyOn(api, "createChallenge");
    const update = vi.spyOn(api, "updateChallenge");
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    const card = (await screen.findByRole("heading", { name: original.title })).closest("article");
    assert(card, `Expected a challenge card for ${original.title}`);
    await user.click(within(card).getByRole("button", { name: "수정" }));
    expect(screen.getByRole("heading", { name: "챌린지 수정" })).toBeInTheDocument();
    const title = screen.getByRole("textbox", { name: "챌린지 제목" });
    await user.clear(title);
    await user.type(title, "Magnetic Revised");
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    expect(screen.getByRole("textbox", { name: "완료 보상" })).toHaveValue(String(original.reward));
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    await user.click(screen.getByRole("button", { name: "변경 사항 저장" }));
    expect(await screen.findByRole("heading", { name: "챌린지를 수정했어요" })).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
    expect(update).toHaveBeenCalledWith(
      original.id,
      { title: "Magnetic Revised", reward: original.reward },
      expect.anything(),
    );
    expect((await api.listChallenges()).total).toBe(5);
    await user.click(screen.getByRole("button", { name: "챌린지 관리하기" }));
    expect(await screen.findByRole("heading", { name: "Magnetic Revised" })).toBeInTheDocument();
  });

  it("수정 실패 시 입력과 모드를 유지하고 같은 ID로 다시 저장한다", async () => {
    const update = vi
      .spyOn(api, "updateChallenge")
      .mockRejectedValueOnce(new ApiError("NETWORK", "변경 저장 실패"));
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    const card = (await screen.findByRole("heading", { name: "Magnetic Move" })).closest("article");
    assert(card, "Expected a challenge card for Magnetic Move");
    await user.click(within(card).getByRole("button", { name: "수정" }));
    await advanceToPreview(user);
    await user.click(screen.getByRole("button", { name: "변경 사항 저장" }));
    expect(await screen.findByText("변경 저장 실패")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "변경 사항 저장" }));
    expect(await screen.findByRole("heading", { name: "챌린지를 수정했어요" })).toBeInTheDocument();
    expect(update.mock.calls.map(([id]) => id)).toEqual(["magnetic", "magnetic"]);
  });

  it("입력한 제목을 최종 미리보기와 이전 단계에서도 유지한다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);

    const titleInput = screen.getByRole("textbox", { name: "챌린지 제목" });
    await user.clear(titleInput);
    await user.type(titleInput, "Seoul Night Challenge");
    await advanceToPreview(user);

    expect(screen.getByRole("heading", { name: "Seoul Night Challenge" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("textbox", { name: "챌린지 제목" })).toHaveValue(
      "Seoul Night Challenge",
    );
  });

  it("게시 중에는 재제출을 막고 관리하기로 종료하면 새 생성 폼을 연다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await advanceToPreview(user);
    await publishChallenge();

    await user.click(screen.getByRole("button", { name: "챌린지 관리하기" }));
    await user.click(screen.getByRole("button", { name: /새 챌린지/ }));

    expect(screen.getByRole("textbox", { name: "챌린지 제목" })).toBeInTheDocument();
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "챌린지가 공개됐어요" })).not.toBeInTheDocument();
  });

  // Regression coverage for the previously lost wizard state.
  it("[회귀] 입력한 완료 보상을 최종 미리보기에 반영한다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await user.click(screen.getByRole("button", { name: "다음 단계" }));

    const rewardInput = screen.getByRole("textbox", { name: /완료 보상/ });
    await user.clear(rewardInput);
    await user.type(rewardInput, "1000");
    expect(rewardInput).toHaveDisplayValue("1000");
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    expect(screen.getByText("3 / 3")).toBeInTheDocument();

    expect(screen.getByText("1000 MOVE + Badge")).toBeInTheDocument();
  });

  it("[회귀] 미리보기에서 돌아와도 입력한 완료 보상을 유지한다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await user.click(screen.getByRole("button", { name: "다음 단계" }));

    const rewardInput = screen.getByRole("textbox", { name: /완료 보상/ });
    await user.clear(rewardInput);
    await user.type(rewardInput, "1000");
    expect(rewardInput).toHaveDisplayValue("1000");
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    expect(screen.getByText("3 / 3")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));

    expect(screen.getByRole("textbox", { name: /완료 보상/ })).toHaveDisplayValue("1000");
  });

  it("[회귀] 공개 완료 후 상단 뒤로가기로 나가도 새 챌린지를 생성할 수 있다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await advanceToPreview(user);
    await publishChallenge();

    await user.click(screen.getByRole("button", { name: "뒤로" }));
    await user.click(screen.getByRole("button", { name: /새 챌린지/ }));

    expect(screen.getByRole("textbox", { name: "챌린지 제목" })).toBeInTheDocument();
    expect(screen.getByText("1 / 3")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "챌린지가 공개됐어요" })).not.toBeInTheDocument();
  });

  it("잘못된 보상에는 안내하고 숫자를 고치면 다음 단계로 진행한다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    const rewardInput = screen.getByRole("textbox", { name: "완료 보상" });

    for (const invalidReward of ["-1", "MOVE"]) {
      await user.clear(rewardInput);
      await user.type(rewardInput, invalidReward);
      expect(screen.getByRole("alert")).toHaveTextContent("보상은 0 이상의 정수로 입력해 주세요.");
      expect(rewardInput).toHaveAttribute("aria-invalid", "true");
      expect(screen.getByRole("button", { name: "다음 단계" })).toBeDisabled();
    }

    await user.clear(rewardInput);
    await user.type(rewardInput, "0");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    expect(screen.getByText("0 MOVE + Badge")).toBeInTheDocument();
  });

  it("게시 중 이전 단계로 돌아가면 취소한 게시 완료 응답을 무시한다", async () => {
    const user = userEvent.setup();
    await startCreatorWizard(user);
    await advanceToPreview(user);

    vi.useFakeTimers();
    fireEvent.click(screen.getByRole("button", { name: "챌린지 공개" }));
    expect(screen.getByRole("button", { name: "게시 중" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByText("2 / 3")).toBeInTheDocument();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1200);
    });
    vi.useRealTimers();

    expect(screen.queryByRole("heading", { name: "챌린지가 공개됐어요" })).not.toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "완료 보상" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "다음 단계" }));
    expect(screen.getByRole("button", { name: "챌린지 공개" })).toBeEnabled();
  });
});
