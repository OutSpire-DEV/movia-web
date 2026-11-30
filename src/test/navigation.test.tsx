import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import App from "../App";

describe("소개 화면", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("Google 클라이언트 ID가 없어도 로그인 버튼과 비활성화 이유를 보여준다", async () => {
    vi.stubEnv("VITE_GOOGLE_CLIENT_ID", "");
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    const google = screen.getByRole("button", { name: "Google로 계속하기" });
    expect(google).toBeVisible();
    expect(google).toBeDisabled();
    expect(google).toHaveAccessibleDescription(
      "이 앱의 Google 로그인 설정이 아직 완료되지 않았어요.",
    );
    expect(screen.getByRole("button", { name: "게스트로 시작" })).toBeEnabled();
  });

  it("로그인 실패 시 기존 로컬 카탈로그로 진입하지 않는다", async () => {
    const fetch = vi.fn().mockRejectedValue(new Error("offline"));
    vi.stubGlobal("fetch", fetch);
    localStorage.setItem("movia.mock.challenges.v1", JSON.stringify([{ title: "Old sample" }]));
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: "건너뛰기" }));
    expect(fetch).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: "기기 미리보기" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "게스트로 시작" }));
    expect(await screen.findByRole("alert")).toBeVisible();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "게스트로 시작" })).toBeEnabled();
    expect(screen.queryByText("Old sample")).toBeNull();
  });
});
