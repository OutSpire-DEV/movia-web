import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { PwaSettings } from "../components/PwaSettings";
import { PwaStatus } from "../components/PwaStatus";
import { PwaProvider } from "../state/PwaProvider";

function renderPwa() {
  render(
    <PwaProvider>
      <PwaSettings />
      <PwaStatus />
    </PwaProvider>,
  );
  return userEvent.setup();
}

describe("PWA 설치 및 연결 안내", () => {
  it("사용자가 설치 버튼을 누를 때만 브라우저 설치 창을 열고 설치 완료를 표시한다", async () => {
    const user = renderPwa();
    const prompt = vi.fn().mockResolvedValue(undefined);
    const event = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted" }),
    });
    fireEvent(window, event);
    expect(event.defaultPrevented).toBe(true);
    expect(prompt).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "MOVIA 앱 설치" }));
    expect(prompt).toHaveBeenCalledTimes(1);
    fireEvent(window, new Event("appinstalled"));
    expect(screen.getByText("설치된 MOVIA 앱을 사용 중이에요.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "MOVIA 앱 설치" })).not.toBeInTheDocument();
  });

  it("설치 창 호출에 실패해도 다시 설치 안내를 열 수 있다", async () => {
    const user = renderPwa();
    fireEvent(
      window,
      Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
        prompt: vi.fn().mockRejectedValue(new Error("Not allowed")),
        userChoice: Promise.resolve({ outcome: "dismissed" }),
      }),
    );
    await user.click(screen.getByRole("button", { name: "MOVIA 앱 설치" }));
    expect(screen.getByRole("status")).toHaveTextContent("설치 창을 열지 못했어요.");
    await user.click(screen.getByRole("button", { name: "MOVIA 앱 설치" }));
    expect(screen.getByText(/브라우저 메뉴에서 ‘앱 설치’/)).toBeInTheDocument();
  });

  it("iPhone에서 직접 설치할 수 없으면 Safari 홈 화면 추가 방법을 안내한다", async () => {
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (iPhone) Safari/605.1");
    const user = renderPwa();
    await user.click(screen.getByRole("button", { name: "MOVIA 앱 설치" }));
    expect(
      screen.getByText("Safari에서 공유 → 홈 화면에 추가를 선택해 주세요."),
    ).toBeInTheDocument();
  });

  it("연결이 복구되면 오프라인 안내를 제거한다", () => {
    const online = vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    renderPwa();
    expect(screen.getByRole("status")).toHaveTextContent("오프라인이에요.");
    online.mockReturnValue(true);
    fireEvent(window, new Event("online"));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
