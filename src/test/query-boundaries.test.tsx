import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import App from "../App";
import { api } from "../services/api";
import { ApiError } from "../services/error";

async function enterApp() {
  const user = userEvent.setup();
  render(<App />);
  await user.click(screen.getByRole("button", { name: "건너뛰기" }));
  await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
  await user.click(screen.getByRole("button", { name: "MOVIA 시작하기" }));
  return user;
}

describe("조회 실패의 화면 경계", () => {
  it("크리에이터 프레임 관리에서도 실패한 프레임만 다시 조회한다", async () => {
    const frames = vi
      .spyOn(api, "listFrames")
      .mockRejectedValueOnce(new ApiError("NETWORK", "프레임 조회 실패"));
    const user = await enterApp();
    await user.click(screen.getByRole("button", { name: "MY" }));
    await user.click(screen.getByRole("button", { name: /크리에이터 스튜디오로 전환/ }));
    await user.click(screen.getByRole("button", { name: "프레임" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("프레임 조회 실패");
    await user.click(within(alert).getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("heading", { name: "Magnetic Duo" })).toBeInTheDocument();
    expect(frames).toHaveBeenCalledTimes(2);
  });

  it("프레임 조회가 실패해도 홈·탐색·마일리지를 사용할 수 있다", async () => {
    vi.spyOn(api, "listFrames").mockRejectedValue(new ApiError("NETWORK", "프레임 조회 실패"));
    const user = await enterApp();
    expect(
      await screen.findByRole("heading", { level: 1, name: "추천 챌린지" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "탐색" }));
    expect(await screen.findByRole("heading", { name: "Tokyo Drift Step" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "MY" }));
    await user.click(screen.getByRole("button", { name: /마일리지/ }));
    expect(await screen.findByRole("heading", { name: "마일리지" })).toBeInTheDocument();
    expect(await screen.findByText("12,450")).toBeInTheDocument();
  });

  it("상세에서 크리에이터 조회만 다시 시도하고 이미 받은 챌린지 목록은 유지한다", async () => {
    const list = vi.spyOn(api, "listChallenges");
    const creators = vi
      .spyOn(api, "listCreators")
      .mockRejectedValueOnce(new ApiError("NETWORK", "크리에이터 조회 실패"));
    const user = await enterApp();
    await user.click(await screen.findByRole("button", { name: "Magnetic Move 챌린지 보기" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("크리에이터 조회 실패");
    const requests = list.mock.calls.length;
    await user.click(within(alert).getByRole("button", { name: "다시 시도" }));
    expect(await screen.findByRole("button", { name: /MISO.*@miso\.moves/ })).toBeInTheDocument();
    expect(creators).toHaveBeenCalledTimes(2);
    expect(list).toHaveBeenCalledTimes(requests);
  });

  it("홈 추천 카드의 표시와 이동 대상이 API 항목과 일치한다", async () => {
    const challenge = await api.getChallenge("tokyo");
    vi.spyOn(api, "listChallenges").mockResolvedValue({
      items: [challenge],
      nextCursor: null,
      total: 1,
    });
    const user = await enterApp();
    const hero = await screen.findByRole("region", { name: "추천 챌린지" });
    expect(within(hero).getByRole("heading", { name: challenge.title })).toBeInTheDocument();
    expect(within(hero).getByRole("img", { name: `${challenge.title} 챌린지` })).toHaveAttribute(
      "src",
      challenge.image,
    );
    await user.click(within(hero).getByRole("button", { name: `${challenge.title} 챌린지 보기` }));
    expect(
      await screen.findByRole("heading", { level: 1, name: challenge.title }),
    ).toBeInTheDocument();
  });
});
