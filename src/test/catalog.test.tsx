import { render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { useChallenges, useCreators, useFrames } from "../hooks/useCatalogQueries";
import { ChallengeDetail } from "../pages/ChallengeDetail";
import { CreatorProfile } from "../pages/CreatorProfile";
import { api } from "../services/api";
import { CatalogProvider } from "../state/CatalogProvider";
import { ViewerProvider } from "../state/ViewerProvider";

function CatalogReady({ children }: { children: ReactNode }) {
  const challenges = useChallenges();
  const frames = useFrames();
  const creators = useCreators();
  return challenges.loading || frames.loading || creators.loading ? null : children;
}

function renderWithCatalog(children: ReactNode) {
  return render(
    <ViewerProvider>
      <CatalogProvider>
        <CatalogReady>{children}</CatalogReady>
      </CatalogProvider>
    </ViewerProvider>,
  );
}

describe("비어 있는 API 응답", () => {
  it("챌린지가 없는 크리에이터도 프로필과 빈 안내를 표시한다", async () => {
    const [creator] = await api.listCreators();
    vi.spyOn(api, "listChallenges").mockResolvedValue({ items: [], nextCursor: null, total: 0 });
    renderWithCatalog(
      <CreatorProfile creator={creator} onBack={() => {}} onOpenDetail={() => {}} />,
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: new RegExp(creator.name) }),
    ).toBeInTheDocument();
    expect(await screen.findByText("아직 등록한 챌린지가 없어요.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "프레임 사용" })).not.toBeInTheDocument();
  });

  it("작성자 정보나 촬영 프레임이 없어도 상세를 표시하고 촬영은 비활성화한다", async () => {
    const challenge = await api.getChallenge("magnetic");
    vi.spyOn(api, "listCreators").mockResolvedValue([]);
    vi.spyOn(api, "listFrames").mockResolvedValue([]);
    renderWithCatalog(
      <ChallengeDetail
        challenge={challenge}
        onBack={() => {}}
        onProfile={() => {}}
        onCapture={() => {}}
      />,
    );
    expect(
      await screen.findByRole("heading", { level: 1, name: challenge.title }),
    ).toBeInTheDocument();
    expect(screen.getByText(challenge.artist, { exact: true })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "촬영 프레임 준비 중" })).toBeDisabled();
  });
});
