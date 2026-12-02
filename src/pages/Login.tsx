import { Languages } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";

import { Logo } from "../components/Logo";
import { photos } from "../data/assets";
import { isLanguage, type Language, languages, useLanguage } from "../i18n/language";
import { backendApi } from "../services/api";
import { toApiError } from "../services/error";
import { setSession } from "../services/session";
import { GoogleButton } from "./GoogleButton";

export function Login({ setLanguage }: { setLanguage: (language: Language) => void }) {
  const { language, t } = useLanguage();
  const active = useRef<AbortController | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => () => active.current?.abort(), []);
  const login = useCallback(async (credential?: string) => {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError("");
    try {
      const options = { signal: controller.signal };
      const session = credential
        ? await backendApi.loginGoogle(credential, options)
        : await backendApi.loginGuest(undefined, options);
      if (!controller.signal.aborted) setSession(session);
    } catch (cause) {
      if (!controller.signal.aborted) setError(toApiError(cause).message);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }, []);
  const googleId = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim();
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
          {googleId ? (
            <GoogleButton clientId={googleId} matchLoginButton onCredential={login} />
          ) : (
            <>
              <button
                type="button"
                className="social google opacity-60"
                aria-describedby="google-login-unavailable"
                disabled
              >
                {t("Google로 계속하기")}
              </button>
              <p id="google-login-unavailable" className="text-xs text-[var(--text-secondary)]">
                {t("이 앱의 Google 로그인 설정이 아직 완료되지 않았어요.")}
              </p>
            </>
          )}
          <button
            type="button"
            className="social google"
            onClick={() => void login()}
            disabled={busy}
          >
            {t("게스트로 시작")}
          </button>
        </div>
        <p className="mt-3 text-xs text-[var(--text-secondary)]">
          {t("게스트 계정은 이 탭에서 사용합니다.")}
        </p>
        {error && (
          <p className="request-state" role="alert">
            {t(error)}
          </p>
        )}
      </section>
    </main>
  );
}
