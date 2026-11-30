import { expect, type Page, test } from "@playwright/test";

import { serveAccount } from "./accountFixture";

test.beforeEach(async ({ page }) => {
  await serveAccount(page);
  await page.addInitScript(() => {
    if (!localStorage.getItem("movia.language.v1"))
      localStorage.setItem("movia.language.v1", "한국어");
  });
});

async function enterAppFromLogin(page: Page) {
  await page.getByRole("button", { name: "게스트로 시작" }).click();
}

async function enterApp(page: Page) {
  await page.getByRole("button", { name: "건너뛰기" }).click();
  await enterAppFromLogin(page);
}

test.beforeEach(async ({ page }) => {
  await page.route("https://images.unsplash.com/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="500"><rect width="300" height="500" fill="#292137"/></svg>',
    }),
  );
  await page.route("https://fonts.googleapis.com/**", (route) =>
    route.fulfill({ status: 200, contentType: "text/css", body: "" }),
  );
});

test("설정에서 화면 테마를 즉시 바꾸고 화면 이동 및 새로고침 후 복원한다", async ({ page }) => {
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await expect(page.getByRole("radio", { name: "라이트 모드" })).toBeChecked();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(33, 27, 48)");

  await page.getByRole("radio", { name: "다크 모드" }).check();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(247, 246, 251)");
  await page.getByRole("button", { name: "탐색", exact: true }).click();
  await expect(page.getByRole("textbox")).toHaveCSS("color", "rgb(247, 246, 251)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await expect(page.getByRole("radio", { name: "다크 모드" })).toBeChecked();
  await page.getByRole("radio", { name: "다크 모드" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "라이트 모드" })).toBeChecked();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(33, 27, 48)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("서버 피드가 실패하면 오류를 표시하고 재시도 후 빈 목록을 보여준다", async ({ page }) => {
  let unavailable = true;
  await page.route("**/api/v1/feeds/home*", (route) =>
    unavailable
      ? route.fulfill({
          status: 503,
          json: { error: { code: "NETWORK", message: "Feed unavailable" } },
        })
      : route.fallback(),
  );
  await page.goto("/");
  await enterApp(page);
  await expect(page.getByRole("alert")).toBeVisible();
  unavailable = false;
  await page.getByRole("button", { name: /다시 시도/ }).click();
  await expect(page.getByText("아직 항목이 없어요.")).toBeVisible();
});
