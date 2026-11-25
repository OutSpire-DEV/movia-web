import { Check, ChevronDown, ChevronRight, Languages } from "lucide-react";

import { Header } from "../components/Header";
import { countries } from "../data/countries";
import { languages, useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";

export function CountrySetup({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const { preferences, updatePreferences } = useViewer();
  const { country, language } = preferences;
  return (
    <main className="country-setup">
      <div className="setup-progress">
        <i />
      </div>
      <Header title={t("기본 설정")} right={<span className="flow-step">1 / 1</span>} />
      <section className="setup-copy">
        <p className="eyebrow">{t("YOUR MOVIA")}</p>
        <h1>
          {t("어디에서")}
          <br />
          {t("춤추고 있나요?")}
        </h1>
        <p>{t("내 지역의 인기 챌린지와 크리에이터를 먼저 보여드릴게요.")}</p>
      </section>
      <div className="country-options">
        {countries.map((item) => (
          <button
            type="button"
            key={item.name}
            className={country === item.name ? "active" : ""}
            aria-pressed={country === item.name}
            onClick={() => void updatePreferences({ ...preferences, country: item.name })}
          >
            <span>{item.flag}</span>
            <div>
              <b>{t(item.name)}</b>
              <small>{item.trend}</small>
            </div>
            {country === item.name ? <Check size={17} /> : <ChevronRight size={17} />}
          </button>
        ))}
      </div>
      <label className="setup-language">
        <Languages size={18} />
        <span>
          <small>{t("선호 언어")}</small>
          <b>{language}</b>
        </span>
        <select
          aria-label={t("앱 언어")}
          value={language}
          onChange={(event) =>
            void updatePreferences({ ...preferences, language: event.target.value })
          }
        >
          {Object.keys(languages).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <ChevronDown size={16} />
      </label>
      <div className="setup-action">
        <button type="button" className="primary-cta" onClick={onDone}>
          {t("MOVIA 시작하기")} <ChevronRight size={18} />
        </button>
        <p>{t("국가와 선호 언어는 MY에서 변경할 수 있어요.")}</p>
      </div>
    </main>
  );
}
