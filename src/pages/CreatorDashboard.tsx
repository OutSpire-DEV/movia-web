import {
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Edit3,
  Eye,
  Play,
  RefreshCw,
  SlidersHorizontal,
  Upload,
  UserCheck,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
} from "lucide-react";

import { ChallengeWizard } from "../components/creator/ChallengeWizard";
import { DemoBadge } from "../components/DemoBadge";
import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { useChallengeFeed, useChallenges, useFrames } from "../hooks/useCatalogQueries";
import { useCreatorDashboard } from "../hooks/useCreatorDashboard";
import { useLanguage } from "../i18n/language";
import type { CreatorTab } from "../types";

const weeklyParticipation = [
  { day: "월", height: 38 },
  { day: "화", height: 52 },
  { day: "수", height: 44 },
  { day: "목", height: 68 },
  { day: "금", height: 61 },
  { day: "토", height: 82 },
  { day: "일", height: 95, label: "12.8K" },
];

export function CreatorDashboard({ onExit }: { onExit: () => void }) {
  const { t, locale } = useLanguage();
  const frameResource = useFrames();
  const { frames: studioFrames } = frameResource;
  const challenges = useChallengeFeed({ artist: "MISO", sort: "latest" });
  const controller = useCreatorDashboard();
  const {
    tab,
    setTab,
    wizard,
    endedIds,
    toggleEnded,
    manageFilter,
    setManageFilter,
    participants,
    setParticipants,
    notice,
    startWizard,
    editChallenge,
    notify,
  } = controller;

  const managed = challenges.items.filter((item) =>
    manageFilter === "종료" ? endedIds.includes(item.id) : !endedIds.includes(item.id),
  );

  if (participants) {
    return (
      <ParticipantsView onBack={() => setParticipants(false)} notice={notice} onNotify={notify} />
    );
  }
  if (wizard) return <ChallengeWizard controller={controller} />;

  return (
    <main className="creator-page">
      <header className="creator-header">
        <div>
          <p>
            {t("CREATOR STUDIO")} <DemoBadge />
          </p>
          <h1>
            MISO <i className="verified">✓</i>
          </h1>
        </div>
        <button type="button" onClick={onExit}>
          <UserRound size={17} /> {t("팬 모드")}
        </button>
      </header>
      <nav className="creator-tabs">
        {(["대시보드", "챌린지", "프레임", "리워드"] as CreatorTab[]).map((item) => (
          <button
            type="button"
            key={item}
            className={tab === item ? "active" : ""}
            onClick={() => setTab(item)}
          >
            {t(item)}
          </button>
        ))}
      </nav>
      {tab === "대시보드" && (
        <>
          <section className="creator-welcome">
            <div>
              <p className="eyebrow">{t("WEEKLY GROWTH")}</p>
              <h2>
                {t("이번 주 팬 참여가")}
                <br />
                <b>24.8%</b> {t("늘었어요")}
              </h2>
            </div>
            <BarChart3 size={47} />
          </section>
          <div className="creator-kpis">
            <div>
              <span>
                <Users size={17} />
              </span>
              <b>284K</b>
              <small>
                {t("총 참여자")} <em>+12%</em>
              </small>
            </div>
            <div>
              <span>
                <Play size={17} />
              </span>
              <b>8.2M</b>
              <small>
                {t("총 재생")} <em>+18%</em>
              </small>
            </div>
            <div>
              <span>
                <UserCheck size={17} />
              </span>
              <b>67.4%</b>
              <small>
                {t("완주율")} <em>+4%</em>
              </small>
            </div>
            <div>
              <span>
                <Wallet size={17} />
              </span>
              <b>{t("미지원")}</b>
              <small>{t("리워드")}</small>
            </div>
          </div>
          <section className="analytics-card">
            <div className="section-row">
              <div>
                <p className="eyebrow">{t("FAN PARTICIPATION")}</p>
                <h2>{t("참여 추이")}</h2>
              </div>
              <button type="button" onClick={() => notify("챌린지 기간을 설정했어요.")}>
                {t("7일")} <ChevronDown size={14} />
              </button>
            </div>
            <div className="simple-chart">
              {weeklyParticipation.map(({ day, height, label }) => (
                <i key={day} style={{ height: `${height}%` }}>
                  <span>{label}</span>
                </i>
              ))}
            </div>
            <div className="chart-labels">
              {weeklyParticipation.map(({ day }) => (
                <span key={day}>{t(day)}</span>
              ))}
            </div>
          </section>
          <section className="frame-analytics">
            <div className="section-row">
              <h2>{t("인기 프레임")}</h2>
              <button type="button" onClick={() => setTab("프레임")}>
                {t("전체보기")}
              </button>
            </div>
            {studioFrames.slice(0, 2).map((frame, index) => (
              <div key={frame.id}>
                <b>0{index + 1}</b>
                <img src={frame.image} alt="" />
                <span>
                  <strong>{frame.name}</strong>
                  <small>
                    {index === 0 ? "148K" : "92K"}
                    {t("회 사용")}
                  </small>
                </span>
                <em>{index === 0 ? "52%" : "31%"}</em>
              </div>
            ))}
          </section>
        </>
      )}
      {tab === "챌린지" && (
        <section className="creator-manage">
          <div className="manage-title">
            <div>
              <p className="eyebrow">{t("MY CHALLENGES")}</p>
              <h2>{t("챌린지 관리")}</h2>
            </div>
            <button type="button" onClick={() => startWizard()}>
              <span className="plus-icon">+</span> {t("새 챌린지")}
            </button>
          </div>
          <div className="manage-filters">
            {["진행 중", "예약", "종료"].map((item, index) => (
              <button
                type="button"
                key={item}
                className={manageFilter === item ? "active" : ""}
                onClick={() => setManageFilter(item)}
              >
                {t(item)}{" "}
                {[Math.max(0, challenges.total - endedIds.length), 0, endedIds.length][index]}
              </button>
            ))}
          </div>
          <RequestState
            loading={challenges.loading}
            error={challenges.error}
            onRetry={challenges.reload}
          />
          {manageFilter === "예약" ? (
            <div className="creator-filter-state">
              <CalendarDays size={22} />
              <b>{t("예약된 챌린지가 없어요.")}</b>
              <button type="button" onClick={() => setManageFilter("진행 중")}>
                {t("진행 중 보기")}
              </button>
            </div>
          ) : (
            <>
              {!challenges.loading && !challenges.error && !managed.length && (
                <p className="request-state">{t("표시할 챌린지가 없어요.")}</p>
              )}
              {managed.map((challenge) => (
                <article
                  key={challenge.id}
                  className={endedIds.includes(challenge.id) ? "ended" : ""}
                >
                  <div className="manage-thumb">
                    <img src={challenge.image} alt="" />
                    <span>{endedIds.includes(challenge.id) ? t("종료") : "LIVE"}</span>
                  </div>
                  <div className="manage-info">
                    <small>
                      {new Date(challenge.publishedAt).toLocaleDateString(locale, {
                        timeZone: "Asia/Seoul",
                      })}
                    </small>
                    <h3>{challenge.title}</h3>
                    <p>
                      <Eye size={13} /> {challenge.views} {t("재생")}
                    </p>
                    <div>
                      <button type="button" onClick={() => setParticipants(true)}>
                        <Video size={14} /> {t("영상")}
                      </button>
                      <button type="button" onClick={() => editChallenge(challenge)}>
                        <Edit3 size={14} /> {t("수정")}
                      </button>
                      <button type="button" onClick={() => toggleEnded(challenge.id)}>
                        {endedIds.includes(challenge.id) ? (
                          <RefreshCw size={14} />
                        ) : (
                          <X size={14} />
                        )}
                        {endedIds.includes(challenge.id) ? t("재개") : t("종료")}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              {challenges.hasMore && (
                <button type="button" disabled={challenges.loading} onClick={challenges.loadMore}>
                  {t("챌린지 더 보기")}
                </button>
              )}
            </>
          )}
        </section>
      )}
      {tab === "프레임" && (
        <section className="creator-manage">
          <div className="manage-title">
            <div>
              <p className="eyebrow">{t("OFFICIAL FRAMES")}</p>
              <h2>{t("프레임 관리")}</h2>
            </div>
            <button type="button" onClick={() => notify("공식 프레임 업로드를 시작했어요.")}>
              <Upload size={15} /> {t("업로드")}
            </button>
          </div>
          <RequestState
            loading={frameResource.loading}
            error={frameResource.error}
            onRetry={frameResource.reload}
          />
          <div className="creator-frame-grid">
            {studioFrames.map((frame, index) => (
              <article key={frame.id}>
                <div>
                  <img src={frame.image} alt="" />
                  <span>{frame.premium ? t("PREMIUM") : t("FREE")}</span>
                </div>
                <h3>{frame.name}</h3>
                <p>
                  {148 - index * 39}
                  {t("K회 사용 · 전환율")} {52 - index * 9}%
                </p>
                <button
                  type="button"
                  onClick={() => notify(t("{0} 관리 화면을 열었어요.", frame.name))}
                >
                  <Edit3 size={14} /> {t("관리")}
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      {tab === "리워드" && (
        <section className="empty-state">
          <h2>{t("리워드는 현재 지원하지 않아요")}</h2>
          <p>{t("제공 여부와 지급 기준이 정해지면 안내할게요.")}</p>
        </section>
      )}
      <button
        type="button"
        className="creator-fab"
        onClick={() => startWizard()}
        aria-label={t("챌린지 생성")}
      >
        <span className="plus-icon">+</span>
      </button>
      {notice && (
        <div className="studio-toast">
          <Check size={15} />
          {t(notice)}
        </div>
      )}
    </main>
  );
}

type ParticipantsViewProps = {
  onBack: () => void;
  notice: string;
  onNotify: (message: string) => void;
};

function ParticipantsView({ onBack, notice, onNotify }: ParticipantsViewProps) {
  const { t } = useLanguage();
  const resource = useChallenges();
  const challenges = resource.items;
  return (
    <main className="sub-page">
      <Header
        title={t("참여자 영상")}
        back={onBack}
        right={
          <IconButton label={t("필터")}>
            <SlidersHorizontal size={19} />
          </IconButton>
        }
      />
      <div className="participant-summary">
        <div>
          <p className="eyebrow">MAGNETIC MOVE</p>
          <h1>{t("284K 참여 영상")}</h1>
        </div>
        <span>{t("완주율 67.4%")}</span>
      </div>
      <RequestState loading={resource.loading} error={resource.error} onRetry={resource.reload} />
      <div className="participant-grid">
        {challenges.slice(0, 4).map((item, index) => (
          <button type="button" key={item.id} onClick={() => onNotify("참여 영상을 불러왔어요.")}>
            <img src={item.image} alt="" />
            <div>
              <Play size={16} fill="white" />
            </div>
            <span>
              <b>@mover_{index + 18}</b>
              <small>
                {18 + index * 7}
                {t("K plays")}
              </small>
            </span>
          </button>
        ))}
      </div>
      {notice && (
        <div className="studio-toast">
          <Check size={15} />
          {t(notice)}
        </div>
      )}
    </main>
  );
}
