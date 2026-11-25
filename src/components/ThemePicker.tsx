import { Check, Moon, Sun } from "lucide-react";

import { useLanguage } from "../i18n/language";
import { useTheme } from "../state/ThemeProvider";

export function ThemePicker() {
  const { t } = useLanguage();
  const { theme, setTheme } = useTheme();

  return (
    <fieldset className="theme-picker" aria-describedby="theme-description">
      <legend>{t("화면 테마")}</legend>
      <p id="theme-description" className="settings-description">
        {t("선택한 테마는 바로 적용되고 이 기기에 저장돼요.")}
      </p>
      <div className="theme-options">
        {(["light", "dark"] as const).map((value) => (
          <label className="theme-choice" key={value}>
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
            />
            <span className="theme-option">
              <span className={`theme-preview theme-preview--${value}`} aria-hidden="true">
                <span className="theme-preview-bar" />
                <span className="theme-preview-content">
                  <span />
                  <span />
                </span>
              </span>
              <span className="theme-option-label">
                {value === "light" ? <Sun size={16} /> : <Moon size={16} />}
                <span>{value === "light" ? t("라이트 모드") : t("다크 모드")}</span>
                <Check size={15} className="theme-check" aria-hidden="true" />
              </span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
