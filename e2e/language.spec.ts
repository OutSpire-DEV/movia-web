import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { serveAccount } from "./accountFixture";
test.beforeEach(async ({ page }) => serveAccount(page));

const scenarios = [
  {
    language: "English",
    locale: "en",
    languageLabel: "Preferred language",
    countryLabel: "Country",
    countryUnset: "Country not set",
    savedCountry: "Japan",
    guest: "Continue as guest",
    home: "Recommended challenges",
    settings: "Settings",
    save: "Save settings",
    saved: "Settings saved.",
  },
  {
    language: "한국어",
    locale: "ko",
    languageLabel: "선호 언어",
    countryLabel: "국가",
    countryUnset: "국가 미설정",
    savedCountry: "일본",
    guest: "게스트로 시작",
    home: "추천 챌린지",
    settings: "설정",
    save: "설정 저장",
    saved: "설정을 저장했어요.",
  },
  {
    language: "日本語",
    locale: "ja",
    languageLabel: "言語",
    countryLabel: "国",
    countryUnset: "国は未設定",
    savedCountry: "日本",
    guest: "ゲストとして始める",
    home: "おすすめチャレンジ",
    settings: "設定",
    save: "設定を保存",
    saved: "設定を保存しました。",
  },
  {
    language: "हिन्दी",
    locale: "hi",
    languageLabel: "पसंदीदा भाषा",
    countryLabel: "देश",
    countryUnset: "देश सेट नहीं है",
    savedCountry: "जापान",
    guest: "गेस्ट के रूप में जारी रखें",
    home: "आपके लिए चैलेंज",
    settings: "सेटिंग्स",
    save: "सेटिंग्स सेव करें",
    saved: "सेटिंग्स सेव हो गईं।",
  },
];

for (const [index, scenario] of scenarios.entries()) {
  const next = scenarios[(index + 1) % scenarios.length];
  test(`changes the login language from ${scenario.language} to ${next.language} in settings`, async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Skip" }).click();
    const languageOptions = page.getByRole("group", { name: "Preferred language" });
    const language = languageOptions.getByRole("button", { name: scenario.language, exact: true });
    await expect(language).toBeVisible();
    const languageBox = await language.boundingBox();
    const loginBox = await page.getByRole("button", { name: "Continue as guest" }).boundingBox();
    if (!languageBox || !loginBox) throw new Error("Language and login controls must be visible");
    expect(languageBox.y + languageBox.height).toBeLessThan(loginBox.y);
    await language.click();
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await expect(
      page.getByRole("group", { name: scenario.languageLabel }).getByRole("button", {
        name: scenario.language,
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("button", { name: scenario.guest })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("group", { name: scenario.languageLabel }).getByRole("button", {
        name: scenario.language,
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: scenario.guest }).click();
    await expect(page.getByRole("heading", { level: 1, name: scenario.home })).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.getByRole("group", { name: scenario.languageLabel })).toHaveCount(0);
    await page.getByRole("button", { name: "MY", exact: true }).click();
    await expect(page.getByText(scenario.countryUnset, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: scenario.settings, exact: true }).click();
    await expect(page.getByRole("heading", { name: scenario.settings, exact: true })).toBeVisible();
    const settings = page.getByRole("dialog");
    await expect(settings.getByRole("combobox")).toHaveCount(1);
    const picker = settings.getByRole("group", { name: scenario.languageLabel });
    await expect(
      picker.getByRole("button", { name: scenario.language, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    const countrySelect = settings.getByRole("combobox", {
      name: scenario.countryLabel,
      exact: true,
    });
    await expect(countrySelect).toHaveValue("");
    await countrySelect.selectOption("일본");
    await picker.getByRole("button", { name: next.language, exact: true }).click();
    await expect(settings).toHaveAccessibleName(next.settings);
    await expect(
      settings.getByRole("button", { name: next.language, exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      settings.getByRole("combobox", { name: next.countryLabel, exact: true }),
    ).toHaveValue("일본");
    await expect(page.locator("html")).toHaveAttribute("lang", next.locale);
    expect(await page.evaluate(() => localStorage.getItem("movia.language.v1"))).toBe(
      next.language,
    );
    const [profileUpdate] = await Promise.all([
      page.waitForRequest(
        (request) => request.url().endsWith("/me") && request.method() === "PATCH",
      ),
      settings.getByRole("button", { name: next.save, exact: true }).click(),
    ]);
    expect(profileUpdate.postDataJSON()).not.toHaveProperty("language");
    await expect(settings).toHaveCount(0);
    await expect(page.getByRole("status")).toHaveText(next.saved);
    await page.reload();
    await expect(page.getByRole("heading", { name: next.home })).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("lang", next.locale);
    await page.getByRole("button", { name: "MY", exact: true }).click();
    await expect(page.getByText(next.savedCountry, { exact: true })).toBeVisible();
  });
}

test("a guest can save a profile before choosing India", async ({ page }, testInfo) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Skip" }).click();
  await expect(page.getByRole("button", { name: "Device preview" })).toHaveCount(0);
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fan" })).toBeVisible();
  await expect(page.getByText("Country not set", { exact: true })).toBeVisible();
  await expect(page.getByText(/Seoul, Korea|Hana Kim|hana.moves/)).toHaveCount(0);
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page.getByRole("textbox", { name: "Nickname", exact: true }).fill("Ananya Rao");
  await page.getByRole("textbox", { name: "Bio", exact: true }).fill("Dance from Mumbai");
  await page.getByLabel("Profile photo", { exact: true }).setInputFiles({
    name: "avatar.png",
    mimeType: "image/png",
    buffer: await readFile(new URL("../public/icons/icon-192.png", import.meta.url)),
  });
  await expect(
    page.getByRole("img", { name: "Profile photo preview", exact: true }),
  ).toHaveJSProperty("naturalWidth", 192);
  const countrySelect = page.getByRole("combobox", { name: "Country", exact: true });
  const save = page.getByRole("button", { name: "Save settings", exact: true });
  await expect(countrySelect).toHaveValue("");
  const [profileUpdate] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith("/me") && request.method() === "PATCH"),
    save.click(),
  ]);
  expect(profileUpdate.postDataJSON()).not.toHaveProperty("country");
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Settings saved.");
  await page.reload();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await expect(page.getByText("Country not set", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await countrySelect.selectOption("인도");
  const [countryUpdate] = await Promise.all([
    page.waitForRequest((request) => request.url().endsWith("/me") && request.method() === "PATCH"),
    save.click(),
  ]);
  expect(countryUpdate.postDataJSON()).toHaveProperty("country", "IN");
  await expect(page.getByRole("dialog", { name: "Settings", exact: true })).toHaveCount(0);
  await expect(page.getByRole("status")).toHaveText("Settings saved.");
  await page.reload();
  await page.getByRole("button", { name: "MY", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Ananya Rao" })).toBeVisible();
  await expect(page.getByText("Dance from Mumbai", { exact: true })).toBeVisible();
  await expect(page.getByText("India", { exact: true })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("img", { name: "My profile", exact: true })).toHaveJSProperty(
    "naturalWidth",
    192,
  );
  expect(await page.evaluate(() => localStorage.getItem("movia.language.v1"))).toBe("English");
  await page.screenshot({
    path: testInfo.outputPath("india-profile.png"),
    fullPage: true,
    animations: "disabled",
  });
});
