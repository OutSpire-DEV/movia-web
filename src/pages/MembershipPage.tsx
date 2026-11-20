import { Header } from "../components/Header";
import { PremiumTeaser } from "../components/my/PremiumTeaser";

export function MembershipPage({ onBack }: { onBack: () => void }) {
  return (
    <main className="sub-page membership-page">
      <Header title="멤버십" back={onBack} />
      <PremiumTeaser />
    </main>
  );
}
