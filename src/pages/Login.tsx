import { ChevronDown, ChevronRight, Globe2, Languages, Sparkles } from "lucide-react";

import { Logo } from "../components/Logo";
import { photos } from "../data/assets";
import { countries } from "../data/countries";
import { useViewer } from "../state/ViewerProvider";

export function Login({ onDone, onCreator }: { onDone: () => void; onCreator: () => void }) {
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
        <p className="eyebrow">WELCOME TO MOVIA</p>
        <h1>
          춤으로 연결되는
          <br />
          새로운 세계
        </h1>
        <p className="muted">간편하게 시작하고 나만의 무대를 만들어보세요.</p>
        <div className="social-stack">
          <button type="button" className="social apple" onClick={onDone}>
            <b>●</b> Apple로 계속하기
          </button>
          <button type="button" className="social google" onClick={onDone}>
            <span>G</span> Google로 계속하기
          </button>
        </div>
        <div className="or">
          <span />
          또는
          <span />
        </div>
        <div className="settings-row">
          <label>
            <Globe2 size={17} />
            <select
              aria-label="국가"
              value={country}
              onChange={(e) => void updatePreferences({ ...preferences, country: e.target.value })}
            >
              {countries.map(({ name }) => (
                <option key={name}>{name}</option>
              ))}
            </select>
            <ChevronDown size={15} />
          </label>
          <label>
            <Languages size={17} />
            <select
              aria-label="선호 언어"
              value={language}
              onChange={(e) => void updatePreferences({ ...preferences, language: e.target.value })}
            >
              <option>한국어</option>
              <option>English</option>
              <option>日本語</option>
            </select>
            <ChevronDown size={15} />
          </label>
        </div>
        <p className="mt-2 text-xs text-[var(--muted)]">
          선호 언어를 저장합니다. 현재 화면은 한국어로 제공해요.
        </p>
        <button type="button" className="creator-login" onClick={onCreator}>
          <Sparkles size={16} /> 크리에이터 계정으로 데모 시작 <ChevronRight size={15} />
        </button>
        <p className="legal">
          계속하면 MOVIA의 <u>이용약관</u> 및 <u>개인정보처리방침</u>에 동의하게 됩니다.
        </p>
      </section>
    </main>
  );
}
