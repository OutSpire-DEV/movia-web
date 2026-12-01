import { Crown } from "lucide-react";

import { useLanguage } from "../../i18n/language";
import { backendApiBaseUrl } from "../../services/session";

/** The waitlist and pricing survey is served by the API host at /join. */
const waitlistUrl = `${backendApiBaseUrl.replace(/\/api\/v1\/?$/, "")}/join?src=app`;

export function PremiumTeaser() {
  const { t } = useLanguage();
  return (
    <section className="premium-strip premium-card" aria-label={t("프리미엄")}>
      <span className="premium-icon">
        <Crown size={21} aria-hidden="true" />
      </span>
      <b>{t("MOVIA 프리미엄")}</b>
      <span className="premium-soon">{t("가격 테스트 중")}</span>
      <div className="premium-details">
        <p className="premium-price">{t("월 ₹99 예정 · 지금은 모든 기능 무료")}</p>
        <ul>
          <li>{t("크리에이터 독점 프레임 컬렉션")}</li>
          <li>{t("워터마크 없는 HD 저장")}</li>
          <li>{t("새 챌린지 먼저 참여")}</li>
        </ul>
        <a className="premium-cta" href={waitlistUrl} target="_blank" rel="noopener noreferrer">
          {t("가격 설문에 참여하고 먼저 받기")}
        </a>
      </div>
    </section>
  );
}
