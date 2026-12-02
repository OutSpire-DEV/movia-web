import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { FanSurvey, fanSurveyKey } from "../features/capture/ui/FanSurvey";
import { CatalogProvider } from "../state/CatalogProvider";
import type { ApiClient } from "../types/api";
import { captureClient } from "./captureFixture";

function renderSurvey(client: ApiClient) {
  return render(
    <CatalogProvider client={client}>
      <FanSurvey />
    </CatalogProvider>,
  );
}

describe("FanSurvey", () => {
  it("sends both answers once and remembers it", async () => {
    const user = userEvent.setup();
    const sendFeedback = vi.fn(async () => ({ saved: true }));
    const view = renderSurvey({ ...captureClient(), sendFeedback });
    await user.click(screen.getByRole("button", { name: "매주" }));
    expect(sendFeedback).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: "월 ₹99" }));
    expect(sendFeedback).toHaveBeenCalledExactlyOnceWith({
      wouldUse: "weekly",
      priceAnswer: "inr_99",
    });
    expect(screen.getByText("고마워요!")).toBeInTheDocument();
    expect(localStorage.getItem(fanSurveyKey)).toBe("done");
    view.unmount();
    renderSurvey({ ...captureClient(), sendFeedback });
    expect(screen.queryByRole("button", { name: "매주" })).not.toBeInTheDocument();
  });

  it("ignores a failed request", async () => {
    const user = userEvent.setup();
    const sendFeedback = vi.fn(async () => {
      throw new Error("offline");
    });
    renderSurvey({ ...captureClient(), sendFeedback });
    await user.click(screen.getByRole("button", { name: "무료만" }));
    await user.click(screen.getByRole("button", { name: "잘 모르겠어요" }));
    expect(sendFeedback).toHaveBeenCalledOnce();
    expect(await screen.findByText("고마워요!")).toBeInTheDocument();
  });

  it("stays hidden for clients without a server", () => {
    const { container } = renderSurvey(captureClient());
    expect(container).toBeEmptyDOMElement();
  });
});
