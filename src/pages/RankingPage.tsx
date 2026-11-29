import { Crown, UserRound } from "lucide-react";
import { useState } from "react";

import { DemoBadge } from "../components/DemoBadge";
import { Header } from "../components/Header";
import { flags, photos } from "../data/assets";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";

export function RankingPage({ onBack }: { onBack: () => void }) {
  const { t, locale } = useLanguage();
  const viewer = useViewer();
  const [scope, setScope] = useState<"global" | "local">("global");
  const [period, setPeriod] = useState<"주간" | "월간">("주간");
  const rankers = [
    { name: "Lia Nova", country: "US", points: "98,420", image: photos.dance1 },
    { name: "MISO", country: "KR", points: "92,810", image: photos.hero },
    { name: "REN", country: "JP", points: "87,330", image: photos.dance3 },
    { name: "Sora Lee", country: "KR", points: "74,920", image: photos.dance2 },
    { name: "KAIRO", country: "GB", points: "69,180", image: photos.dance4 },
  ];
  return (
    <main className="sub-page">
      <Header title={t("랭킹")} back={onBack} right={<DemoBadge />} />
      <div className="dual-filter">
        <div>
          {(["global", "local"] as const).map((item) => (
            <button
              type="button"
              key={item}
              className={scope === item ? "active" : ""}
              onClick={() => setScope(item)}
            >
              {t(item === "global" ? "글로벌" : viewer.preferences.country)}
            </button>
          ))}
        </div>
        <div>
          {(["주간", "월간"] as const).map((item) => (
            <button
              type="button"
              key={item}
              className={period === item ? "active" : ""}
              onClick={() => setPeriod(item)}
            >
              {t(item)}
            </button>
          ))}
        </div>
      </div>
      <section className="rank-hero">
        <p className="eyebrow">
          {t(scope.toUpperCase())} · {t(period)} {t("LEAGUE")}
        </p>
        <h1>
          {t("이번 시즌의")}
          <br />
          {t("가장 뜨거운 MOVEr")}
        </h1>
        <div className="rank-podium">
          {[rankers[1], rankers[0], rankers[2]].map((person, index) => {
            const rank = [2, 1, 3][index];
            return (
              <div key={person.name} className={`podium rank-${rank}`}>
                <span>
                  {rank === 1 && <Crown size={18} fill="currentColor" />}
                  <img src={person.image} alt="" />
                  <i>{rank}</i>
                </span>
                <b>{person.name}</b>
                <small>{person.points} P</small>
              </div>
            );
          })}
        </div>
      </section>
      <div className="my-rank">
        <span>
          <b>128</b>
          <small>{t("MY RANK")}</small>
        </span>
        <UserRound size={24} aria-hidden="true" />
        <div>
          <b>{viewer.profile?.nickname || t("MOVIA 댄서")}</b>
          <small>↑ 24 · {(12450).toLocaleString(locale)} P</small>
        </div>
        <span className="rank-up">{t("TOP 8%")}</span>
      </div>
      <section className="ranking-list">
        <div className="section-row">
          <h2>{t("전체 순위")}</h2>
          <small>{t("매주 월요일 업데이트")}</small>
        </div>
        {rankers.slice(3).map((person, index) => (
          <div className="rank-row" key={person.name}>
            <b>{index + 4}</b>
            <img src={person.image} alt="" />
            <span>
              <strong>{person.name}</strong>
              <small>
                {flags[person.country]} {person.country}
              </small>
            </span>
            <em>{person.points} P</em>
          </div>
        ))}
      </section>
    </main>
  );
}
