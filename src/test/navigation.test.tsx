import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import App from "../App";

describe("소개 화면", () => {
  it("로그인 직후 홈을 열고 MY에서 선택한 국가를 재로그인 후에도 복원한다", async () => {
    const user = userEvent.setup();
    const view = render(<App />);
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
    expect(screen.getByRole("heading", { level: 1, name: "추천 챌린지" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "MY" }));
    await user.click(screen.getByRole("button", { name: "설정" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "국가" }), "프랑스");
    await user.click(screen.getByRole("button", { name: "설정 저장" }));
    expect(await screen.findByText("설정을 저장했어요.")).toBeInTheDocument();
    view.unmount();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
    expect(screen.getByRole("heading", { level: 1, name: "추천 챌린지" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "MY" }));
    await user.click(screen.getByRole("button", { name: "설정" }));
    expect(screen.getByRole("combobox", { name: "국가" })).toHaveValue("프랑스");
  });

  it.each(["건너뛰기", "MOVIA 시작하기"])(
    "%s를 누르면 다시 열 때 로그인부터 시작한다",
    async (action) => {
      const user = userEvent.setup();
      const { unmount } = render(<App />);
      expect(screen.getByRole("button", { name: "건너뛰기" })).toBeInTheDocument();

      if (action === "MOVIA 시작하기") {
        await user.click(screen.getByRole("button", { name: "다음" }));
        await user.click(screen.getByRole("button", { name: "다음" }));
      }
      await user.click(screen.getByRole("button", { name: action }));
      expect(screen.getByRole("button", { name: /Google로 계속하기/ })).toBeInTheDocument();

      unmount();
      render(<App />);

      expect(screen.getByRole("button", { name: /Google로 계속하기/ })).toBeInTheDocument();
      expect(screen.queryByRole("button", { name: "건너뛰기" })).not.toBeInTheDocument();
    },
  );
});

describe("화면 이동", () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(async () => {
    user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
    expect(screen.getByRole("heading", { level: 1, name: "추천 챌린지" })).toBeInTheDocument();
  });

  it("탐색에서 상세를 열고 한 번 뒤로 가면 탐색으로 돌아온다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Magnetic Move" }));
    expect(screen.getByRole("heading", { level: 1, name: "Magnetic Move" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "뒤로" }));

    expect(screen.getByRole("heading", { level: 1, name: "탐색" })).toBeInTheDocument();
  });

  // Known regression: cards do not pass the selected challenge to the detail screen.
  it("[회귀] 선택한 챌린지의 제목을 상세 화면에 표시한다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Tokyo Drift Step" }));
    expect(screen.getByRole("button", { name: "공식 프레임으로 촬영" })).toBeInTheDocument();

    expect(screen.getByRole("heading", { level: 1, name: "Tokyo Drift Step" })).toBeInTheDocument();
  });

  // Known regression: every creator entry opens MISO's hard-coded profile.
  it("[회귀] 선택한 크리에이터의 프로필을 연다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Tokyo Drift Step" }));
    await user.click(screen.getByRole("button", { name: /REN.*@ren\.jp/ }));
    expect(screen.getByRole("button", { name: "팔로우" })).toBeInTheDocument();

    expect(screen.getByRole("heading", { level: 1, name: /REN/ })).toBeInTheDocument();
    expect(screen.getByText(/@ren\.jp/)).toBeInTheDocument();
  });

  // Known regression: a single `previous` value loses the original Explore entry.
  it("[회귀] 탐색 → 상세 → 프로필을 거친 뒤 두 번 뒤로 가면 탐색으로 돌아온다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Magnetic Move" }));
    await user.click(screen.getByRole("button", { name: /MISO.*@miso\.moves/ }));
    expect(screen.getByRole("heading", { level: 1, name: /MISO/ })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("heading", { level: 1, name: "Magnetic Move" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));

    expect(screen.getByRole("heading", { level: 1, name: "탐색" })).toBeInTheDocument();
  });

  it("크리에이터의 챌린지를 다시 열어도 각 단계의 선택 정보와 뒤로가기 경로를 유지한다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Tokyo Drift Step" }));
    await user.click(screen.getByRole("button", { name: /REN.*@ren\.jp/ }));
    await user.click(screen.getByRole("button", { name: "챌린지" }));
    await user.click(screen.getByRole("button", { name: /Tokyo Drift Step/ }));
    expect(screen.getByRole("heading", { level: 1, name: "Tokyo Drift Step" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("heading", { level: 1, name: /REN/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("heading", { level: 1, name: "Tokyo Drift Step" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(screen.getByRole("heading", { level: 1, name: "탐색" })).toBeInTheDocument();
  });

  it("상세에서 연 촬영 화면에도 선택한 챌린지와 크리에이터를 전달한다", async () => {
    await user.click(screen.getByRole("button", { name: "탐색" }));
    await user.click(screen.getByRole("button", { name: "Tokyo Drift Step" }));
    await user.click(screen.getByRole("button", { name: "공식 프레임으로 촬영" }));

    expect(screen.getByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();
    expect(screen.getByText("TOKYO DRIFT STEP · OFFICIAL")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Tokyo Drift Step Magnetic Overlay 프레임" }),
    ).toBeInTheDocument();
  });

  it("마일리지는 미지원으로 표시하고 진입을 막는다", async () => {
    await user.click(screen.getByRole("button", { name: "MY" }));
    expect(screen.getByRole("button", { name: /마일리지/ })).toBeDisabled();
    expect(screen.getByText("미지원")).toBeInTheDocument();
  });
});
