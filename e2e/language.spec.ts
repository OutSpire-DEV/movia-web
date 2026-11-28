import { expect, test } from "@playwright/test";

const scenarios = [
  {
    language: "English",
    locale: "en",
    languageLabel: "Preferred language",
    countryLabel: "Country",
    google: /Continue with Google/,
    setup: "Preferences",
    unitedStates: /United States/,
    start: "Start MOVIA",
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
    setup: "기본 설정",
    unitedStates: /미국/,
    start: "MOVIA 시작하기",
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
    setup: "基本設定",
    unitedStates: /アメリカ/,
    start: "MOVIAを始める",
    settings: "設定",
    save: "設定を保存",
    saved: "設定を保存しました。",
  },
];

for (const scenario of scenarios) {
  test(`keeps the login language through setup, country settings and reload: ${scenario.language}`, async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "en");
    await page.getByRole("button", { name: "Skip" }).click();
    await page
      .getByRole("combobox", { name: "Preferred language" })
      .selectOption(scenario.language);
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await page.reload();
    await expect(page.getByRole("combobox", { name: scenario.languageLabel })).toHaveValue(
      scenario.language,
    );
    await page.getByRole("button", { name: scenario.google }).click();
    await expect(page.getByRole("heading", { name: scenario.setup })).toBeVisible();
    await expect(page.getByRole("combobox")).toHaveCount(0);
    const country = page.getByRole("button", { name: scenario.unitedStates });
    await country.click();
    await expect(country).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await page.getByRole("button", { name: scenario.start }).click();
    await page.getByRole("button", { name: "MY", exact: true }).click();
    await page.getByRole("button", { name: scenario.settings, exact: true }).click();
    await expect(page.getByRole("heading", { name: scenario.settings, exact: true })).toBeVisible();
    const settings = page.getByRole("region", { name: scenario.settings, exact: true });
    await expect(settings.getByRole("combobox")).toHaveCount(1);
    const countrySelect = settings.getByRole("combobox", {
      name: scenario.countryLabel,
      exact: true,
    });
    await expect(countrySelect).toHaveValue("미국");
    await countrySelect.selectOption("일본");
    await page.getByRole("button", { name: scenario.save, exact: true }).click();
    await expect(settings.getByRole("status")).toHaveText(scenario.saved);
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
    await page.reload();
    await expect(page.getByRole("combobox", { name: scenario.languageLabel })).toHaveValue(
      scenario.language,
    );
    await expect(
      page.getByRole("combobox", { name: scenario.countryLabel, exact: true }),
    ).toHaveValue("일본");
    await expect(page.locator("html")).toHaveAttribute("lang", scenario.locale);
  });
}
