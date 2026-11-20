import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";

import App from "../App";
import { ChallengesPage } from "../pages/ChallengesPage";
import { ApiError } from "../services/error";
import { createMockApi } from "../services/mock";
import { CatalogProvider } from "../state/CatalogProvider";
import { ViewerProvider } from "../state/ViewerProvider";

it("챌린지 보드에서 영상을 시청하고 참여하거나 크리에이터를 방문한다", async () => {
  const user = userEvent.setup();
  render(<App />);
  for (const name of ["건너뛰기", /Google로 계속하기/, "MOVIA 시작하기", "챌린지"]) {
    await user.click(screen.getByRole("button", { name }));
  }
  const board = await screen.findByRole("region", { name: "트렌딩 챌린지" });
  const cards = await within(board).findAllByRole("article");
  expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
    "Magnetic Move",
    "Neon Bounce",
    "Tokyo Drift Step",
  ]);
  const card = within(cards[2]);
  expect(card.getByRole("img", { name: /Tokyo Drift Step/ })).toBeVisible();
  const views = card.getByText("4.1M", { exact: true });
  expect(views).toBeVisible();
  expect(views).toHaveTextContent("조회수 4.1M");
  const like = card.getByRole("button", { name: /좋아요/ });
  await user.click(like);
  expect(like).toHaveAttribute("aria-pressed", "true");
  expect(like).toHaveTextContent("146,801");
  await user.click(card.getByRole("button", { name: "시청" }));
  expect(card.getByLabelText("Tokyo Drift Step 스텝 데모")).toHaveAttribute("controls");
  await user.click(card.getByRole("button", { name: "챌린지 하기" }));
  expect(await screen.findByText("TOKYO DRIFT STEP · OFFICIAL")).toBeVisible();
  await user.click(screen.getByRole("button", { name: "뒤로" }));
  const creators = screen.getByRole("region", { name: "주목받는 크리에이터" });
  await user.click(within(creators).getByRole("button", { name: /REN/ }));
  expect(await screen.findByRole("heading", { level: 1, name: /REN/ })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "뒤로" }));
  expect(await screen.findByRole("region", { name: "트렌딩 챌린지" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "MY" }));
  await user.click(screen.getByRole("button", { name: /내 챌린지/ }));
  expect(await screen.findByRole("region", { name: "완료한 영상" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "MY" })).toBeVisible();
});

it("보드를 보는 동안 두 목록을 갱신하고 화면을 떠나면 조회를 멈춘다", async () => {
  vi.useFakeTimers();
  const client = createMockApi();
  const list = vi
    .spyOn(client, "listChallenges")
    .mockResolvedValueOnce({ items: [], total: 0, nextCursor: null });
  const creators = vi
    .spyOn(client, "listCreators")
    .mockRejectedValueOnce(new ApiError("NETWORK", "크리에이터 조회 실패"));
  const visibility = vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  const view = render(
    <ViewerProvider api={client}>
      <CatalogProvider client={client}>
        <ChallengesPage onOpenProfile={() => {}} onJoin={() => {}} />
      </CatalogProvider>
    </ViewerProvider>,
  );
  await act(async () => {});
  expect(screen.getByText("아직 등록된 챌린지가 없어요.")).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent("크리에이터 조회 실패");
  visibility.mockReturnValue("hidden");
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(list).toHaveBeenCalledTimes(1);
  visibility.mockReturnValue("visible");
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
  });
  expect(screen.getByRole("article", { name: "Tokyo Drift Step" })).toBeVisible();
  expect(screen.getByRole("button", { name: /REN.*@ren/ })).toBeVisible();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(list).toHaveBeenCalledTimes(3);
  expect(creators).toHaveBeenCalledTimes(3);
  view.unmount();
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(list).toHaveBeenCalledTimes(3);
  expect(creators).toHaveBeenCalledTimes(3);
});
