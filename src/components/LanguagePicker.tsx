import { Languages } from "lucide-react";
import { useId } from "react";

import { isLanguage, languages, useLanguage } from "../i18n/language";

export function LanguagePicker() {
  const { language, setLanguage, t } = useLanguage();
  const descriptionId = useId();
  return (
    <fieldset className="language-picker" aria-describedby={descriptionId} disabled={!setLanguage}>
      <legend>
        <Languages size={16} aria-hidden="true" />
        {t("선호 언어")}
      </legend>
      <div className="language-options">
        {Object.keys(languages)
          .filter(isLanguage)
          .map((name) => (
            <button
              type="button"
              key={name}
              lang={languages[name]}
              aria-pressed={language === name}
              onClick={() => setLanguage?.(name)}
            >
              {name}
            </button>
          ))}
      </div>
      <p id={descriptionId}>{t("선택한 언어는 이 기기에 저장돼요.")}</p>
    </fieldset>
  );
}
