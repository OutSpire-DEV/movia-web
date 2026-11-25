import { Check, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Logo } from "../components/Logo";
import { photos } from "../data/assets";
import { useLanguage } from "../i18n/language";

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { t } = useLanguage();
  const [step, setStep] = useState(0);
  const slides = [
    {
      eyebrow: "MOVE THE WORLD",
      title: (
        <>
          {t("세상의 모든")}
          <br />
          {t("움직임을 한눈에")}
        </>
      ),
      body: "서울부터 뉴욕까지, 지금 가장 뜨거운\n댄스 챌린지를 발견하세요.",
      image: photos.hero,
      accent: "01",
    },
    {
      eyebrow: "DANCE TOGETHER",
      title: (
        <>
          {t("최애와 같은")}
          <br />
          {t("프레임 속에서")}
        </>
      ),
      body: "크리에이터의 공식 프레임을 선택하고\n함께 춤추는 순간을 완성하세요.",
      image: photos.group,
      accent: "02",
    },
    {
      eyebrow: "YOUR STAGE",
      title: (
        <>
          {t("당신의 무대는")}
          <br />
          {t("바로 지금")}
        </>
      ),
      body: "한 번의 촬영으로 참여하고 공유하며\n전 세계 댄서들과 연결되세요.",
      image: photos.dance1,
      accent: "03",
    },
  ];
  const current = slides[step];
  return (
    <main className="onboarding">
      <div className="onboarding-media" style={{ backgroundImage: `url(${current.image})` }}>
        <div className="onboarding-top">
          <Logo />
          <button type="button" onClick={onDone}>
            {t("건너뛰기")}
          </button>
        </div>
        <div className="frame-corners" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <div className="floating-label">
          <span>●</span> {t("GLOBAL TREND")} {current.accent}
        </div>
      </div>
      <div className="onboarding-copy">
        <p className="eyebrow">{t(current.eyebrow)}</p>
        <h1>{current.title}</h1>
        <p>{t(current.body)}</p>
        <div className="onboarding-actions">
          <div className="dots">
            {slides.map((slide, index) => (
              <span key={slide.eyebrow} className={index === step ? "active" : ""} />
            ))}
          </div>
          <button
            type="button"
            className="round-next"
            onClick={() => (step < 2 ? setStep(step + 1) : onDone())}
            aria-label={step === 2 ? t("시작하기") : t("다음")}
          >
            {step === 2 ? <Check size={24} /> : <ChevronRight size={25} />}
          </button>
        </div>
        {step === 2 && (
          <button type="button" className="text-start" onClick={onDone}>
            {t("MOVIA 시작하기")}
          </button>
        )}
      </div>
    </main>
  );
}
