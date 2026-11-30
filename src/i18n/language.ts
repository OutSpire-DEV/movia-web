import { createContext, useContext } from "react";

import messages from "./messages.json";

export const languages = { English: "en", 한국어: "ko", 日本語: "ja" } as const;
export type Language = keyof typeof languages;
export const languageKey = "movia.language.v1";
export const LanguageContext = createContext<Language | null>(null);
export const LocaleContext = createContext<string | null>(null);
export const isLanguage = (value: unknown): value is Language =>
  typeof value === "string" && Object.prototype.hasOwnProperty.call(languages, value);

export function storedLanguage() {
  try {
    const value = localStorage.getItem(languageKey);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

export function initialLanguage(): Language {
  const saved = storedLanguage();
  if (saved) return saved;
  try {
    const cached = JSON.parse(localStorage.getItem("movia.viewer.cache.v1") ?? "null");
    const legacy = cached?.viewer ?? JSON.parse(localStorage.getItem("movia.viewer.v1") ?? "null");
    const language = legacy?.preferences?.language;
    if (isLanguage(language)) return language;
  } catch {
    // Ignore an unreadable legacy preference.
  }
  return "English";
}

const catalog: Record<string, { en: string; ja: string }> = messages;
function makeTranslator(language: Language) {
  return (key: string, ...values: (string | number)[]) => {
    const translations = catalog[key.replace(/\s+/g, " ").trim()];
    const message: string =
      language === "한국어" || typeof translations?.en !== "string"
        ? key
        : translations[language === "English" ? "en" : "ja"];
    return values.length
      ? message.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))
      : message;
  };
}

const translators = {
  English: makeTranslator("English"),
  한국어: makeTranslator("한국어"),
  日本語: makeTranslator("日本語"),
};
export const translator = (language: Language) => translators[language];

export function useLanguage() {
  const language = useContext(LanguageContext) ?? storedLanguage() ?? "English";
  const locale = useContext(LocaleContext) ?? languages[language];
  return { language, t: translator(language), locale };
}
