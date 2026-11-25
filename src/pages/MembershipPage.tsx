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
