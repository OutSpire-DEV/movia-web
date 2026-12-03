import { createContext, useContext } from "react";

import messages from "./messages.json";

export const languages = { English: "en", 한국어: "ko", 日本語: "ja", हिन्दी: "hi" } as const;
export type Language = keyof typeof languages;
const formatLocales: Partial<Record<Language, string>> = { हिन्दी: "hi-IN" };
/** Locale used for number and date formatting (may be more specific than the `lang` code). */
export const formatLocale = (language: Language) => formatLocales[language] ?? languages[language];
export const languageKey = "movia.language.v1";
export const LanguageContext = createContext<{
  language: Language;
  setLanguage: (value: Language) => void;
} | null>(null);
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

type TranslatedCode = Exclude<(typeof languages)[Language], "ko">;
const catalog: Record<string, Partial<Record<TranslatedCode, string>>> = messages;
function makeTranslator(language: Language) {
  const code = languages[language];
  return (key: string, ...values: (string | number)[]) => {
    const translations = catalog[key.replace(/\s+/g, " ").trim()];
    const english = translations?.en;
    const message: string =
      code === "ko" || typeof english !== "string" ? key : translations?.[code] || english;
    return values.length
      ? message.replace(/\{(\d+)\}/g, (_, index) => String(values[Number(index)]))
      : message;
  };
}

const translators: Record<Language, ReturnType<typeof makeTranslator>> = {
  English: makeTranslator("English"),
  한국어: makeTranslator("한국어"),
  日本語: makeTranslator("日本語"),
  हिन्दी: makeTranslator("हिन्दी"),
};
export const translator = (language: Language) => translators[language];

export function useLanguage() {
  const preference = useContext(LanguageContext);
  const language = preference?.language ?? storedLanguage() ?? "English";
  const locale = useContext(LocaleContext) ?? formatLocale(language);
  return { language, setLanguage: preference?.setLanguage, t: translator(language), locale };
}
