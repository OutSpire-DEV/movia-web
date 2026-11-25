import { Crown } from "lucide-react";

import { useLanguage } from "../../i18n/language";

export function PremiumTeaser() {
  const { t } = useLanguage();
  return (
    <section className="premium-strip" aria-label={t("프리미엄")}>
      <span className="premium-icon">
        <Crown size={21} aria-hidden="true" />
      </span>
      <b>{t("MOVIA 프리미엄")}</b>
      <span className="premium-soon">{t("Coming Soon")}</span>
    </section>
  );
}
