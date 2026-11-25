import { expect, test } from "@playwright/test";

test("starts in English and restores the selected interface language after reload", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.getByRole("button", { name: "Skip" }).click();
  await page.getByRole("combobox", { name: "Preferred language" }).selectOption("日本語");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page.reload();
  await page.getByRole("button", { name: /Googleで続ける/ }).click();
  await expect(page.getByRole("heading", { name: "基本設定" })).toBeVisible();
  await page.getByRole("combobox", { name: "アプリの言語" }).selectOption("한국어");
  await page.getByRole("button", { name: "MOVIA 시작하기" }).click();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await page.getByRole("button", { name: "설정", exact: true }).click();
  await page.getByRole("combobox", { name: "선호 언어" }).selectOption("English");
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("combobox", { name: "Preferred language" })).toHaveValue("English");
});
