import { ChevronRight, CreditCard, RefreshCw, Zap } from "lucide-react";
import { useState } from "react";

import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { useWallet } from "../hooks/useCatalogQueries";

export function MileagePage({
  onBack,
  onMembership,
}: {
  onBack: () => void;
  onMembership: () => void;
}) {
  const [filter, setFilter] = useState<"전체" | "적립" | "사용">("전체");
  const resource = useWallet();
  const transactions = resource.data?.transactions ?? [];
  const visible = transactions.filter(
    (item) => filter === "전체" || (filter === "적립" ? item.amount >= 0 : item.amount < 0),
  );
  const earned = transactions
    .filter((item) => item.amount > 0)
    .reduce((sum, item) => sum + item.amount, 0);
  const spent = transactions
    .filter((item) => item.amount < 0)
    .reduce((sum, item) => sum - item.amount, 0);
  return (
    <main className="sub-page">
      <Header
        title="마일리지"
        back={onBack}
        right={
          <IconButton label="새로고침" onClick={resource.reload}>
            <RefreshCw size={19} className={resource.loading ? "spin" : ""} />
          </IconButton>
        }
      />
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
      <section className="balance-card">
        <div>
          <p className="eyebrow">AVAILABLE MOVE · DEMO</p>
          <h1>
            {resource.data ? resource.data.balance.toLocaleString("ko-KR") : "—"} <small>M</small>
          </h1>
          <span>심사 승인 후 적립됩니다.</span>
        </div>
        <div className="balance-mark">
          <Zap size={27} />
        </div>
        <button type="button" onClick={onMembership}>
          더 빠르게 모으는 방법 <ChevronRight size={15} />
        </button>
      </section>
      <div className="mileage-info">
        <span>
          <b>{earned.toLocaleString("ko-KR")} M</b>
          <small>적립 내역 합계</small>
        </span>
        <span>
          <b>{spent.toLocaleString("ko-KR")} M</b>
          <small>사용 내역 합계</small>
        </span>
        <span>
          <b>데모 지갑</b>
          <small>실제 금전 가치 없음</small>
        </span>
      </div>
      <div className="transaction-head">
        <h2>이용 내역</h2>
        <div>
          {(["전체", "적립", "사용"] as const).map((item) => (
            <button
              type="button"
              key={item}
              className={filter === item ? "active" : ""}
              onClick={() => setFilter(item)}
            >
              {item}
            </button>
          ))}
        </div>
      </div>
      {!resource.loading && !resource.error && !visible.length && (
        <p className="px-5 py-10 text-center text-sm text-[var(--text-secondary)]">
          표시할 이용 내역이 없어요.
        </p>
      )}
      <div className="transaction-list">
        {visible.map((item) => (
          <div key={item.id}>
            <span className={item.amount >= 0 ? "earned" : "spent"}>
              {item.amount >= 0 ? <Zap size={17} /> : <CreditCard size={17} />}
            </span>
            <div>
              <b>{item.title}</b>
              <small>
                {new Date(item.createdAt).toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })}
              </small>
            </div>
            <strong className={item.amount >= 0 ? "plus" : ""}>
              {item.amount > 0 ? "+" : ""}
              {item.amount.toLocaleString("ko-KR")} M
            </strong>
          </div>
        ))}
      </div>
    </main>
  );
}
