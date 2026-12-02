import { describe, expect, it, vi } from "vitest";

import { formatLocale, isLanguage, languages, translator } from "../i18n/language";
import messages from "../i18n/messages.json";

const placeholders = (text: string) =>
  [...text.matchAll(/\{\d+\}/g)].map(([token]) => token).sort();

describe("i18n", () => {
  it("offers Hindi alongside the existing languages", () => {
    expect(Object.keys(languages)).toEqual(["English", "한국어", "日本語", "हिन्दी"]);
    expect(isLanguage("हिन्दी")).toBe(true);
    expect(formatLocale("हिन्दी")).toBe("hi-IN");
    expect(formatLocale("English")).toBe("en");
  });

  it("translates every message into each language with matching placeholders", () => {
    for (const [key, entry] of Object.entries(messages)) {
      for (const code of ["en", "ja", "hi"] as const) {
        expect(entry[code], `${code}: ${key}`).toBeTruthy();
        expect(placeholders(entry[code]), `${code}: ${key}`).toEqual(placeholders(entry.en));
      }
    }
  });

  it("returns Hindi for a known key and fills {0} placeholders", () => {
    const t = translator("हिन्दी");
    expect(t("홈")).toBe("होम");
    expect(t("팔로워 {0}명")).toBe("{0} फ़ॉलोअर्स");
    expect(t("팔로워 {0}명", 12)).toBe("12 फ़ॉलोअर्स");
    expect(t("{0} 댄스 챌린지", "Naatu")).toBe("Naatu डांस चैलेंज");
  });

  it("falls back to the Korean key for unknown messages in every language", () => {
    for (const language of Object.keys(languages).filter(isLanguage)) {
      expect(translator(language)("없는 문구 {0}", 1)).toBe("없는 문구 1");
    }
  });

  it("falls back to English when a Hindi message is missing", async () => {
    vi.resetModules();
    vi.doMock("../i18n/messages.json", () => ({
      default: { "새 문구 {0}": { en: "New text {0}", ja: "新しい文 {0}" } },
    }));
    try {
      const i18n = await import("../i18n/language");
      expect(i18n.translator("हिन्दी")("새 문구 {0}", 3)).toBe("New text 3");
      expect(i18n.translator("日本語")("새 문구 {0}", 3)).toBe("新しい文 3");
    } finally {
      vi.doUnmock("../i18n/messages.json");
      vi.resetModules();
    }
  });
});
