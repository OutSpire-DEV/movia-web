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
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(15, 20, 25)");

  await page.getByRole("radio", { name: "다크 모드" }).check();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(231, 233, 234)");
  await page.getByRole("button", { name: "닫기", exact: true }).click();
  await page.getByRole("button", { name: "탐색", exact: true }).click();
  await expect(page.getByRole("textbox")).toHaveCSS("color", "rgb(231, 233, 234)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await expect(page.getByRole("radio", { name: "다크 모드" })).toBeChecked();
  await page.getByRole("radio", { name: "다크 모드" }).focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByRole("radio", { name: "라이트 모드" })).toBeChecked();
  await expect(page.locator(".my-profile-card")).toHaveCSS("color", "rgb(15, 20, 25)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("설정 창 외부를 흐리게 하고 설정을 스크롤해도 저장 버튼 위치를 유지한다", async ({ page }) => {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error("A bounded viewport is required");
  await page.setViewportSize({ ...viewport, height: 600 });
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  const trigger = page.getByRole("button", { name: "설정", exact: true });
  await trigger.press("Enter");

  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  const save = settings.getByRole("button", { name: "설정 저장", exact: true });
  await expect(settings).toBeVisible();
  const backgroundControl = page.getByRole("button", { name: "탐색", exact: true });
  expect(
    await backgroundControl.evaluate((button) => {
      (button as HTMLButtonElement).focus();
      return document.activeElement === button;
    }),
  ).toBe(false);
  expect(
    await settings.evaluate((dialog) => getComputedStyle(dialog, "::backdrop").backdropFilter),
  ).toMatch(/blur\([1-9]/);
  const position = await save.boundingBox();
  if (!position) throw new Error("The save button must be visible");
  expect(position.x + position.width / 2).toBeCloseTo(viewport.width / 2, 0);
  expect(600 - position.y - position.height).toBeLessThan(40);

  await settings.getByRole("combobox", { name: "국가", exact: true }).scrollIntoViewIfNeeded();
  expect(
    await settings.locator(".my-settings-content").evaluate((content) => content.scrollTop),
  ).toBeGreaterThan(0);
  expect(await save.boundingBox()).toEqual(position);

  await page.keyboard.press("Escape");
  await expect(settings).toHaveCount(0);
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(settings).toBeVisible();
  await page.mouse.click(8, 592);
  await expect(settings).toHaveCount(0);
});

test("설정 저장에 실패하면 다시 시도할 수 있고 성공하면 설정 창을 닫는다", async ({ page }) => {
  let rejectSave = true;
  await page.route("**/api/v1/me", (route) =>
    rejectSave && route.request().method() === "PATCH"
      ? route.fulfill({
          status: 503,
          json: { error: { code: "NETWORK", message: "프로필을 저장하지 못했어요." } },
        })
      : route.fallback(),
  );
  await page.goto("/");
  await enterApp(page);
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "설정", exact: true });
  const save = settings.getByRole("button", { name: "설정 저장", exact: true });
  await settings.getByRole("textbox", { name: "닉네임", exact: true }).fill("MOVIA Fan");
  await save.click();
  await expect(settings.getByRole("alert")).toHaveText("프로필을 저장하지 못했어요.");
  rejectSave = false;
  await save.click();
  await expect(settings).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("설정을 저장했어요.");
  await expect(page.getByRole("heading", { name: "MOVIA Fan", exact: true })).toBeVisible();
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
