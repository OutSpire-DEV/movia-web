import { Crown } from "lucide-react";

export function PremiumTeaser() {
  return (
    <section className="premium-strip" aria-label="프리미엄">
      <span className="premium-icon">
        <Crown size={21} aria-hidden="true" />
      </span>
      <b>MOVIA 프리미엄</b>
      <span className="premium-soon" lang="en">
        Coming Soon
      </span>
    </section>
  );
}
