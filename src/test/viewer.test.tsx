import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { initialLanguage, languageKey } from "../i18n/language";
import { useViewer, ViewerProvider } from "../state/ViewerProvider";
import { captureClient } from "./captureFixture";
function ViewerControls() {
  const viewer = useViewer();
  return <output>{viewer.profile?.nickname}</output>;
}
describe("서버 프로필과 기기 언어", () => {
  it("기존 설정에서 언어만 가져오고 이미 선택한 기기 언어를 우선한다", () => {
    localStorage.removeItem(languageKey);
    localStorage.setItem(
      "movia.viewer.cache.v1",
      JSON.stringify({ viewer: { preferences: { language: "日本語" } } }),
    );
    expect(initialLanguage()).toBe("日本語");
    localStorage.setItem(languageKey, "English");
    expect(initialLanguage()).toBe("English");
  });
  it("조회가 동기적으로 실패해도 오류를 안내하고 재시도할 수 있다", async () => {
    const user = userEvent.setup();
    const client = captureClient();
    const original = client.getViewer;
    client.getViewer = () => {
      throw new Error("조회 시작 실패");
    };
    render(
      <ViewerProvider api={client}>
        <ViewerControls />
      </ViewerProvider>,
    );
    expect(await screen.findByRole("alert")).toHaveTextContent("조회 시작 실패");
    client.getViewer = original;
    await user.click(screen.getByRole("button", { name: "내 활동 다시 동기화" }));
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  });
});
