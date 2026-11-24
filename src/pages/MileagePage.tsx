import { Header } from "../components/Header";

export function MileagePage({ onBack }: { onBack: () => void; onMembership: () => void }) {
  return (
    <main className="sub-page">
      <Header title="마일리지" back={onBack} />
      <section className="empty-state">
        <h1>마일리지는 현재 지원하지 않아요</h1>
        <p>제공 여부와 적립 기준이 정해지면 안내할게요.</p>
      </section>
    </main>
  );
}
