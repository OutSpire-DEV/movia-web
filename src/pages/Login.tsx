import { Languages } from "lucide-react";

import { Logo } from "../components/Logo";
import { photos } from "../data/assets";
import { isLanguage, languages, useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";

export function Login({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const { preferences, setLanguage } = useViewer();
  const { language } = preferences;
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
        <fieldset className="login-language" aria-describedby="login-language-description">
          <legend>
            <Languages size={16} aria-hidden="true" />
            {t("선호 언어")}
          </legend>
          <div className="login-language-options">
            {Object.keys(languages)
              .filter(isLanguage)
              .map((name) => (
                <button
                  type="button"
                  key={name}
                  lang={languages[name]}
                  aria-pressed={language === name}
                  onClick={() => setLanguage(name)}
                >
                  {name}
                </button>
              ))}
          </div>
          <p id="login-language-description">{t("선택한 언어는 이 기기에 저장돼요.")}</p>
        </fieldset>
        <div className="social-stack">
          <button type="button" className="social google" onClick={onDone}>
            <span>G</span> {t("Google로 계속하기")}
          </button>
        </div>
        <p className="mt-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          {t("현재는 미리보기로 이동합니다. 계정은 생성되지 않으며 영상도 서버로 전송되지 않아요.")}
        </p>
      </section>
    </main>
  );
}
