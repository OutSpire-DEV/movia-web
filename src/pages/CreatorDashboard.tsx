import {
  Award,
  BarChart3,
  CalendarDays,
  Check,
  ChevronDown,
  Crown,
  Edit3,
  Eye,
  Gift,
  Play,
  RefreshCw,
  Upload,
  UserCheck,
  UserRound,
  Users,
  Video,
  Wallet,
  X,
  Zap,
} from "lucide-react";

import { ChallengeWizard } from "../components/creator/ChallengeWizard";
import { ParticipantsView } from "../components/creator/ParticipantsView";
import { DemoBadge } from "../components/DemoBadge";
import { PlusIcon } from "../components/PlusIcon";
import { RequestState } from "../components/RequestState";
import { useChallengeFeed, useFrames } from "../hooks/useCatalogQueries";
import { useCreatorDashboard } from "../hooks/useCreatorDashboard";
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
            CREATOR STUDIO <DemoBadge />
          </p>
          <h1>
            MISO <i className="verified">✓</i>
          </h1>
        </div>
        <button type="button" onClick={onExit}>
          <UserRound size={17} /> 팬 모드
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
            {item}
          </button>
        ))}
      </nav>
      {tab === "대시보드" && (
        <>
          <section className="creator-welcome">
            <div>
              <p className="eyebrow">WEEKLY GROWTH</p>
              <h2>
                이번 주 팬 참여가
                <br />
                <b>24.8%</b> 늘었어요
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
                총 참여자 <em>+12%</em>
              </small>
            </div>
            <div>
              <span>
                <Play size={17} />
              </span>
              <b>8.2M</b>
              <small>
                총 재생 <em>+18%</em>
              </small>
            </div>
            <div>
              <span>
                <UserCheck size={17} />
              </span>
              <b>67.4%</b>
              <small>
                완주율 <em>+4%</em>
              </small>
            </div>
            <div>
              <span>
                <Wallet size={17} />
              </span>
              <b>1.8M</b>
              <small>보상 지급</small>
            </div>
          </div>
          <section className="analytics-card">
            <div className="section-row">
              <div>
                <p className="eyebrow">FAN PARTICIPATION</p>
                <h2>참여 추이</h2>
              </div>
              <button type="button" onClick={() => notify("챌린지 기간을 설정했어요.")}>
                7일 <ChevronDown size={14} />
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
                <span key={day}>{day}</span>
              ))}
            </div>
          </section>
          <section className="frame-analytics">
            <div className="section-row">
              <h2>인기 프레임</h2>
              <button type="button" onClick={() => setTab("프레임")}>
                전체보기
              </button>
            </div>
            {studioFrames.slice(0, 2).map((frame, index) => (
              <div key={frame.id}>
                <b>0{index + 1}</b>
                <img src={frame.image} alt="" />
                <span>
                  <strong>{frame.name}</strong>
                  <small>{index === 0 ? "148K" : "92K"}회 사용</small>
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
              <p className="eyebrow">MY CHALLENGES</p>
              <h2>챌린지 관리</h2>
            </div>
            <button type="button" onClick={() => startWizard()}>
              <PlusIcon /> 새 챌린지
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
                {item}{" "}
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
              <b>예약된 챌린지가 없어요.</b>
              <button type="button" onClick={() => setManageFilter("진행 중")}>
                진행 중 보기
              </button>
            </div>
          ) : (
            <>
              {!challenges.loading && !challenges.error && !managed.length && (
                <p className="request-state">표시할 챌린지가 없어요.</p>
              )}
              {managed.map((challenge) => (
                <article
                  key={challenge.id}
                  className={endedIds.includes(challenge.id) ? "ended" : ""}
                >
                  <div className="manage-thumb">
                    <img src={challenge.image} alt="" />
                    <span>{endedIds.includes(challenge.id) ? "종료" : "LIVE"}</span>
                  </div>
                  <div className="manage-info">
                    <small>
                      {new Date(challenge.publishedAt).toLocaleDateString("ko-KR", {
                        timeZone: "Asia/Seoul",
                      })}
                    </small>
                    <h3>{challenge.title}</h3>
                    <p>
                      <Eye size={13} /> {challenge.views} 재생
                    </p>
                    <div>
                      <button type="button" onClick={() => setParticipants(true)}>
                        <Video size={14} /> 영상
                      </button>
                      <button type="button" onClick={() => editChallenge(challenge)}>
                        <Edit3 size={14} /> 수정
                      </button>
                      <button type="button" onClick={() => toggleEnded(challenge.id)}>
                        {endedIds.includes(challenge.id) ? (
                          <RefreshCw size={14} />
                        ) : (
                          <X size={14} />
                        )}
                        {endedIds.includes(challenge.id) ? "재개" : "종료"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
              {challenges.hasMore && (
                <button type="button" disabled={challenges.loading} onClick={challenges.loadMore}>
                  챌린지 더 보기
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
              <p className="eyebrow">OFFICIAL FRAMES</p>
              <h2>프레임 관리</h2>
            </div>
            <button type="button" onClick={() => notify("공식 프레임 업로드를 시작했어요.")}>
              <Upload size={15} /> 업로드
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
                  <span>{frame.premium ? "PREMIUM" : "FREE"}</span>
                </div>
                <h3>{frame.name}</h3>
                <p>
                  {148 - index * 39}K회 사용 · 전환율 {52 - index * 9}%
                </p>
                <button type="button" onClick={() => notify(`${frame.name} 관리 화면을 열었어요.`)}>
                  <Edit3 size={14} /> 관리
                </button>
              </article>
            ))}
          </div>
        </section>
      )}
      {tab === "리워드" && (
        <section className="creator-manage">
          <div className="manage-title">
            <div>
              <p className="eyebrow">FAN REWARDS</p>
              <h2>팬 보상 관리</h2>
            </div>
            <button type="button" onClick={() => notify("새 팬 보상 규칙을 추가했어요.")}>
              <PlusIcon /> 보상 추가
            </button>
          </div>
          <div className="reward-budget">
            <span>
              <Gift size={26} />
            </span>
            <div>
              <small>이번 달 보상 예산</small>
              <h2>
                1,800,000 <b>MOVE</b>
              </h2>
              <i>
                <em />
              </i>
              <p>72% 사용 · 700,000 MOVE 남음</p>
            </div>
          </div>
          {["Magnetic Star 배지", "완주 마일리지", "TOP 100 스페셜 프레임"].map((item, index) => (
            <div className="reward-rule" key={item}>
              <span>
                {index === 0 ? (
                  <Award size={19} />
                ) : index === 1 ? (
                  <Zap size={19} />
                ) : (
                  <Crown size={19} />
                )}
              </span>
              <div>
                <b>{item}</b>
                <small>
                  {index === 0
                    ? "284K명 지급"
                    : index === 1
                      ? "500 MOVE · 자동 지급"
                      : "매주 월요일 지급"}
                </small>
              </div>
              <button type="button" onClick={() => notify(`${item} 설정을 저장했어요.`)}>
                <Edit3 size={14} />
              </button>
            </div>
          ))}
        </section>
      )}
      <button
        type="button"
        className="creator-fab"
        onClick={() => startWizard()}
        aria-label="챌린지 생성"
      >
        <PlusIcon />
      </button>
      {notice && (
        <div className="studio-toast">
          <Check size={15} />
          {notice}
        </div>
      )}
    </main>
  );
}
