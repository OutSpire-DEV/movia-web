import { expect, test } from "@playwright/test";

const scenarios = [
  {
    language: "English",
    locale: "en",
    languageLabel: "Preferred language",
    countryLabel: "Country",
    google: /Continue with Google/,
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
    google: /Google로 계속하기/,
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
    google: /Googleで続ける/,
    home: "おすすめチャレンジ",
    settings: "設定",
    save: "設定を保存",
    saved: "設定を保存しました。",
  },
];

for (const scenario of scenarios) {
  test(`opens home directly and keeps the login language through settings and reload: ${scenario.language}`, async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Skip" }).click();
    const languageOptions = page.getByRole("group", { name: "Preferred language" });
    const language = languageOptions.getByRole("button", { name: scenario.language, exact: true });
    await expect(language).toBeVisible();
    const languageBox = await language.boundingBox();
    const loginBox = await page.getByRole("button", { name: /Continue with Google/ }).boundingBox();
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
    await expect(page.getByRole("button", { name: scenario.google })).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("group", { name: scenario.languageLabel }).getByRole("button", {
        name: scenario.language,
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: scenario.google }).click();
    await expect(page.getByRole("heading", { level: 1, name: scenario.home })).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(0);
    await expect(page.getByRole("group", { name: scenario.languageLabel })).toHaveCount(0);
    await page.getByRole("button", { name: "MY", exact: true }).click();
    await page.getByRole("button", { name: scenario.settings, exact: true }).click();
    await expect(page.getByRole("heading", { name: scenario.settings, exact: true })).toBeVisible();
    const settings = page.getByRole("region", { name: scenario.settings, exact: true });
    await expect(settings.getByRole("combobox")).toHaveCount(1);
    await expect(settings.getByRole("group", { name: scenario.languageLabel })).toHaveCount(0);
    const countrySelect = settings.getByRole("combobox", {
      name: scenario.countryLabel,
      exact: true,
    });
    await expect(countrySelect).toHaveValue("대한민국");
    await countrySelect.selectOption("일본");
    await page.getByRole("button", { name: scenario.save, exact: true }).click();
    await expect(settings.getByRole("status")).toHaveText(scenario.saved);
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await page.reload();
    await expect(
      page.getByRole("group", { name: scenario.languageLabel }).getByRole("button", {
        name: scenario.language,
        exact: true,
      }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
  });
}
