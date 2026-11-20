import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import App from "../App";

describe("탐색 검색과 필터", () => {
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(async () => {
    user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    await user.click(screen.getByRole("button", { name: /Google로 계속하기/ }));
    await user.click(screen.getByRole("button", { name: "MOVIA 시작하기" }));
    await user.click(screen.getByRole("button", { name: "탐색" }));
    expect(screen.getByRole("heading", { level: 1, name: "탐색" })).toBeInTheDocument();
  });

  it("대소문자와 관계없이 챌린지 제목으로 검색한다", async () => {
    await user.type(screen.getByPlaceholderText("챌린지, 크리에이터, 음악 검색"), "tOkYo");

    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Tokyo Drift Step" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Magnetic Move" })).not.toBeInTheDocument();
  });

  it("국가 필터와 제목 검색을 함께 적용한다", async () => {
    await user.click(screen.getByRole("button", { name: "필터" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "국가" }), "JP");
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Tokyo Drift Step" })).toBeInTheDocument();

    await user.type(screen.getByPlaceholderText("챌린지, 크리에이터, 음악 검색"), "Neon");

    expect(screen.queryAllByRole("article")).toHaveLength(0);
    expect(screen.getByRole("heading", { name: "검색 결과가 없어요" })).toBeInTheDocument();
  });

  it("크리에이터 목록에서 프로필을 열고 트렌드 목록의 오른쪽 버튼으로 해당 챌린지에 참여한다", async () => {
    const modes = () => within(screen.getByRole("group", { name: "탐색 방식" }));
    expect(
      modes()
        .getAllByRole("button")
        .map((button) => button.textContent?.trim()),
    ).toEqual(["크리에이터", "실시간 트렌드"]);
    await user.click(modes().getByRole("button", { name: "크리에이터" }));
    expect(screen.queryByRole("button", { name: "챌린지 하기" })).not.toBeInTheDocument();
    await user.type(screen.getByRole("textbox", { name: "크리에이터 검색" }), "@REN.JP");
    await user.click(await screen.findByRole("button", { name: /REN.*@ren\.jp/ }));
    expect(await screen.findByRole("heading", { level: 1, name: /REN/ })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(modes().getByRole("button", { name: "크리에이터" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(modes().getByRole("button", { name: "실시간 트렌드" }));
    const rows = await screen.findAllByRole("article");
    for (const row of rows) {
      expect(within(row).getByRole("button", { name: "챌린지 하기" })).toBeInTheDocument();
    }
    const tokyo = screen.getByRole("article", { name: "Tokyo Drift Step" });
    await user.click(within(tokyo).getByRole("button", { name: "챌린지 하기" }));
    expect(await screen.findByRole("heading", { name: "프레임 선택" })).toBeInTheDocument();
    expect(screen.getByText("TOKYO DRIFT STEP · OFFICIAL")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "뒤로" }));
    expect(modes().getByRole("button", { name: "실시간 트렌드" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  it("검색 결과가 없으면 빈 상태를 표시하고 검색어를 지우면 목록을 복원한다", async () => {
    const search = screen.getByPlaceholderText("챌린지, 크리에이터, 음악 검색");
    await user.type(search, "없는 챌린지");
    expect(screen.getByRole("heading", { name: "검색 결과가 없어요" })).toBeInTheDocument();
    expect(screen.queryAllByRole("article")).toHaveLength(0);

    await user.clear(search);

    expect(screen.queryByRole("heading", { name: "검색 결과가 없어요" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(5);
  });

  it("[회귀] 크리에이터 이름으로 해당 크리에이터의 챌린지를 검색한다", async () => {
    await user.type(screen.getByPlaceholderText("챌린지, 크리에이터, 음악 검색"), "MISO");

    expect(screen.getByRole("heading", { name: "Magnetic Move" })).toBeInTheDocument();
    expect(screen.getAllByRole("article")).toHaveLength(1);
  });

  it("[회귀] 하우스 장르와 Hard 난이도를 함께 적용한다", async () => {
    await user.click(screen.getByRole("button", { name: "필터" }));
    expect(screen.getByRole("button", { name: "Hard" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "하우스" }));
    await user.click(screen.getByRole("button", { name: "Hard" }));

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["After Dark"]);
  });

  it("[회귀] 힙합 장르를 선택하면 다른 장르의 챌린지를 제외한다", async () => {
    await user.click(screen.getByRole("button", { name: "필터" }));
    expect(screen.getByRole("button", { name: "힙합" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "힙합" }));

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["Neon Bounce"]);
  });

  it("음악 이름 검색에서 공백과 대소문자를 정리하고 초기화 버튼으로 목록을 복원한다", async () => {
    await user.type(
      screen.getByRole("textbox", { name: "챌린지, 크리에이터, 음악 검색" }),
      "  mIdNiGhT pUlSe  ",
    );

    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["After Dark"]);
    await user.click(screen.getByRole("button", { name: "검색어 지우기" }));
    expect(screen.getAllByRole("article")).toHaveLength(5);
  });

  it("최신순과 인기순을 선택하면 목업의 생성일과 재생 수에 맞춰 순서를 변경한다", async () => {
    const titles = () =>
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
    const popular = [
      "Magnetic Move",
      "Neon Bounce",
      "Tokyo Drift Step",
      "Velvet Rush",
      "After Dark",
    ];
    expect(titles()).toEqual(popular);

    await user.click(screen.getByRole("button", { name: "인기순" }));
    expect(titles()).toEqual([...popular].reverse());

    await user.click(screen.getByRole("button", { name: "최신순" }));
    expect(titles()).toEqual(popular);
  });

  it("장르와 난이도를 전체로 되돌리고 영국 챌린지도 필터링할 수 있다", async () => {
    await user.click(screen.getByRole("button", { name: "필터" }));
    await user.click(screen.getByRole("button", { name: "하우스" }));
    await user.click(screen.getByRole("button", { name: "Hard" }));
    expect(screen.getAllByRole("article")).toHaveLength(1);

    await user.click(
      within(screen.getByRole("group", { name: "장르" })).getByRole("button", { name: "전체" }),
    );
    expect(screen.getAllByRole("article")).toHaveLength(2);
    await user.click(
      within(screen.getByRole("group", { name: "난이도" })).getByRole("button", { name: "전체" }),
    );
    expect(screen.getAllByRole("article")).toHaveLength(5);

    await user.selectOptions(screen.getByRole("combobox", { name: "국가" }), "GB");
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent),
    ).toEqual(["After Dark"]);
  });
});
