import { Header } from "../components/Header";
import { PremiumTeaser } from "../components/my/PremiumTeaser";
import { useLanguage } from "../i18n/language";

export function MembershipPage({ onBack }: { onBack: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="sub-page membership-page">
      <Header title={t("멤버십")} back={onBack} />
      <PremiumTeaser />
    </main>
  );
}

export function MileagePage({ onBack }: { onBack: () => void; onMembership: () => void }) {
  const { t } = useLanguage();
  return (
    <main className="sub-page">
      <Header title={t("마일리지")} back={onBack} />
      <section className="empty-state">
        <h1>{t("마일리지는 현재 지원하지 않아요")}</h1>
        <p>{t("제공 여부와 적립 기준이 정해지면 안내할게요.")}</p>
      </section>
    </main>
  );
}
