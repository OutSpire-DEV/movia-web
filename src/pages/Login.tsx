import { ChevronDown, ChevronRight, Globe2, Languages, Sparkles } from "lucide-react";

import { Logo } from "../components/Logo";
import { photos } from "../data/assets";
import { countries } from "../data/countries";
import { languages, useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";

export function Login({ onDone, onCreator }: { onDone: () => void; onCreator: () => void }) {
  const { t } = useLanguage();
  const { preferences, updatePreferences } = useViewer();
  const { country, language } = preferences;
  return (
    <main className="login-screen">
      <div className="login-visual">
        <div className="login-glow" />
        <div
          className="mini-frame frame-one"
          style={{ backgroundImage: `url(${photos.dance2})` }}
        />
        <div className="mini-frame frame-two" style={{ backgroundImage: `url(${photos.hero})` }} />
        <div
          className="mini-frame frame-three"
          style={{ backgroundImage: `url(${photos.dance1})` }}
        />
        <Logo />
      </div>
      <section className="login-panel">
        <p className="eyebrow">{t("WELCOME TO MOVIA")}</p>
        <h1>
          {t("춤으로 연결되는")}
          <br />
          {t("새로운 세계")}
        </h1>
        <p className="muted">{t("간편하게 시작하고 나만의 무대를 만들어보세요.")}</p>
        <div className="social-stack">
          <button type="button" className="social apple" onClick={onDone}>
            <b>●</b> {t("Apple로 계속하기")}
          </button>
          <button type="button" className="social google" onClick={onDone}>
            <span>G</span> {t("Google로 계속하기")}
          </button>
        </div>
        <div className="or">
          <span />
          {t("또는")}
          <span />
        </div>
        <div className="settings-row">
          <label>
            <Globe2 size={17} />
            <select
              aria-label={t("국가")}
              value={country}
              onChange={(e) => void updatePreferences({ ...preferences, country: e.target.value })}
            >
              {countries.map(({ name }) => (
                <option key={name} value={name}>
                  {t(name)}
                </option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <label>
            <Languages size={17} />
            <select
              aria-label={t("선호 언어")}
              value={language}
              onChange={(e) => void updatePreferences({ ...preferences, language: e.target.value })}
            >
              {Object.keys(languages).map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">{t("선택한 언어는 이 기기에 저장돼요.")}</p>
        <button type="button" className="creator-login" onClick={onCreator}>
          <Sparkles size={16} /> {t("크리에이터 계정으로 데모 시작")} <ChevronRight size={15} />
        </button>
        <p className="legal">
          {t("계속하면 MOVIA의")} <u>{t("이용약관")}</u> {t("및")} <u>{t("개인정보처리방침")}</u>
          {t("에 동의하게 됩니다.")}
        </p>
      </section>
    </main>
  );
}
