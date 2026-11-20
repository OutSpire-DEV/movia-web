import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Home } from "../pages/Home";
import { ApiError } from "../services/error";
import { createMockApi } from "../services/mock";
import { CatalogProvider } from "../state/CatalogProvider";
import { ViewerProvider } from "../state/ViewerProvider";

async function renderHome(followedCreatorNames: string[] = []) {
  const client = createMockApi();
  await client.updateViewer({ ...(await client.getViewer()), followedCreatorNames });
  const onOpenDetail = vi.fn();
  const onFindCreators = vi.fn();
  const requests = vi.spyOn(client, "listChallenges");
  const user = userEvent.setup();
  render(
    <ViewerProvider api={client}>
      <CatalogProvider client={client}>
        <Home onFindCreators={onFindCreators} onOpenDetail={onOpenDetail} />
      </CatalogProvider>
    </ViewerProvider>,
  );
  return { client, user, onOpenDetail, onFindCreators, requests };
}

describe("홈 콘텐츠", () => {
  it("인기순 첫 챌린지 하나에 제목·크리에이터·조회수·좋아요 수를 표시하고 상세를 연다", async () => {
    const { client, user, onOpenDetail } = await renderHome();
    const challenge = await client.getChallenge("magnetic");
    const region = screen.getByRole("region", { name: "추천 챌린지" });
    const card = await within(region).findByRole("article", { name: "Magnetic Move 챌린지" });
    expect(within(region).getAllByRole("article")).toHaveLength(1);
    expect(within(region).queryByRole("button", { name: /더 보기/ })).not.toBeInTheDocument();
    expect(within(card).getByText("MISO")).toBeInTheDocument();
    const views = within(card).getByText(challenge.views, { exact: true });
    expect(views).toBeVisible();
    expect(views).toHaveTextContent(`조회수 ${challenge.views}`);
    const like = within(card).getByRole("button", {
      name: `Magnetic Move 좋아요 ${challenge.likeCount.toLocaleString("ko-KR")}개`,
    });
    await user.click(like);
    expect(like).toHaveAttribute("aria-pressed", "true");
    expect(like).toHaveAccessibleName(
      `Magnetic Move 좋아요 ${(challenge.likeCount + 1).toLocaleString("ko-KR")}개`,
    );
    expect(onOpenDetail).not.toHaveBeenCalled();
    await user.click(within(card).getByRole("button", { name: "Magnetic Move 챌린지 보기" }));
    expect(onOpenDetail).toHaveBeenCalledWith(challenge);
    expect(screen.queryByText("국가별 트렌드")).not.toBeInTheDocument();
    expect(screen.queryByText("인기 인플루언서")).not.toBeInTheDocument();
  });

  it("구독한 크리에이터의 콘텐츠만 최신순으로 표시한다", async () => {
    await renderHome(["MISO", "REN"]);
    const region = screen.getByRole("region", { name: "구독한 크리에이터의 최신 영상" });
    const cards = await within(region).findAllByRole("article");
    expect(cards.map((card) => within(card).getByRole("heading").textContent)).toEqual([
      "Tokyo Drift Step",
      "Magnetic Move",
    ]);
    expect(within(region).queryByText("Neon Bounce")).not.toBeInTheDocument();
  });

  it("구독이 없으면 탐색을 안내하고 최신 목록을 요청하지 않는다", async () => {
    const { user, onFindCreators, requests } = await renderHome();
    const region = screen.getByRole("region", { name: "구독한 크리에이터의 최신 영상" });
    expect(await within(region).findByText("아직 구독한 크리에이터가 없어요")).toBeInTheDocument();
    await user.click(within(region).getByRole("button", { name: "크리에이터 찾아보기" }));
    expect(onFindCreators).toHaveBeenCalledOnce();
    expect(requests.mock.calls.some(([query]) => query?.artists !== undefined)).toBe(false);
  });

  it("구독한 크리에이터의 등록 콘텐츠가 없으면 빈 상태를 표시한다", async () => {
    await renderHome(["등록 전 크리에이터"]);
    const region = screen.getByRole("region", { name: "구독한 크리에이터의 최신 영상" });
    expect(await within(region).findByText("아직 올라온 영상이 없어요")).toBeInTheDocument();
    expect(within(region).queryByRole("article")).not.toBeInTheDocument();
  });

  it("추천 목록이 비어도 알림과 구독 영상을 표시한다", async () => {
    const client = createMockApi();
    await client.updateViewer({ ...(await client.getViewer()), followedCreatorNames: ["REN"] });
    const list = client.listChallenges.bind(client);
    vi.spyOn(client, "listChallenges").mockImplementation((query, options) =>
      query?.artists
        ? list(query, options)
        : Promise.resolve({ items: [], total: 0, nextCursor: null }),
    );
    render(
      <ViewerProvider api={client}>
        <CatalogProvider client={client}>
          <Home onFindCreators={() => {}} onOpenDetail={() => {}} />
        </CatalogProvider>
      </ViewerProvider>,
    );
    expect(
      await screen.findByRole("heading", { name: "등록된 챌린지가 없어요" }),
    ).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Tokyo Drift Step" })).toBeInTheDocument();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "알림" }));
    expect(screen.getByRole("status")).toHaveTextContent("새 알림 3개를 모두 확인했어요.");
  });

  it("구독 목록 실패는 추천을 유지하고 해당 목록만 재시도한다", async () => {
    const client = createMockApi();
    await client.updateViewer({ ...(await client.getViewer()), followedCreatorNames: ["REN"] });
    const list = client.listChallenges.bind(client);
    let failed = false;
    const request = vi.spyOn(client, "listChallenges").mockImplementation((query, options) => {
      if (query?.artists && !failed) {
        failed = true;
        return Promise.reject(new ApiError("NETWORK", "구독 영상 조회 실패"));
      }
      return list(query, options);
    });
    render(
      <ViewerProvider api={client}>
        <CatalogProvider client={client}>
          <Home onFindCreators={() => {}} onOpenDetail={() => {}} />
        </CatalogProvider>
      </ViewerProvider>,
    );
    const region = screen.getByRole("region", { name: "구독한 크리에이터의 최신 영상" });
    expect(await within(region).findByRole("alert")).toHaveTextContent("구독 영상 조회 실패");
    const recommendations = screen.getByRole("region", { name: "추천 챌린지" });
    expect(
      within(recommendations).getByRole("heading", { name: "Magnetic Move" }),
    ).toBeInTheDocument();
    const requests = request.mock.calls.filter(([query]) => !query?.artists).length;
    await userEvent.setup().click(within(region).getByRole("button", { name: "다시 시도" }));
    expect(
      await within(region).findByRole("heading", { name: "Tokyo Drift Step" }),
    ).toBeInTheDocument();
    expect(request.mock.calls.filter(([query]) => !query?.artists)).toHaveLength(requests);
  });
});
