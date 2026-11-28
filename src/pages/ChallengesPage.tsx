import { Eye, Heart, Play } from "lucide-react";
import { useEffect, useState } from "react";

import { ChallengeDemoPlayer } from "../components/challenges/ChallengeDemoPlayer";
import { CreatorRow } from "../components/CreatorRow";
import { Header } from "../components/Header";
import { RequestState } from "../components/RequestState";
import { useChallenges, useCreators } from "../hooks/useCatalogQueries";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge, Creator } from "../types";

const boardLimit = 3;

function useBoardRefresh({ loading, reload }: { loading: boolean; reload: () => Promise<void> }) {
  useEffect(() => {
    if (loading) return;
    const refresh = () => {
      if (document.visibilityState === "visible") void reload();
    };
    const timer = window.setInterval(refresh, 60_000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loading, reload]);
}

export function ChallengesPage({
  onOpenProfile,
  onJoin,
}: {
  onOpenProfile: (creator: Creator) => void;
  onJoin: (challenge: Challenge) => void;
}) {
  const { t } = useLanguage();
  const board = useChallenges({ sort: "popular", limit: boardLimit });
  const creators = useCreators();
  const [watchingId, setWatchingId] = useState<string | null>(null);
  useBoardRefresh(board);
  useBoardRefresh(creators);
  return (
    <main className="app-page challenge-board-page">
      <Header title={t("챌린지")} />
      <section aria-labelledby="trending-challenges">
        <div className="board-heading">
          <h2 id="trending-challenges">{t("트렌딩 챌린지")}</h2>
          <span>{t("조회수 기준")}</span>
        </div>
        <RequestState
          loading={board.loading && !board.data}
          error={board.error}
          onRetry={board.reload}
        />
        <div className="board-cards">
          {board.items.map((challenge) => (
            <ChallengeBoardCard
              key={challenge.id}
              challenge={challenge}
              watching={watchingId === challenge.id}
              onToggleWatch={() => setWatchingId(watchingId === challenge.id ? null : challenge.id)}
              onJoin={() => onJoin(challenge)}
            />
          ))}
        </div>
        {!board.loading && !board.error && !board.items.length && (
          <p className="request-state">{t("아직 등록된 챌린지가 없어요.")}</p>
        )}
      </section>
      <section aria-labelledby="featured-creators">
        <div className="board-heading">
          <h2 id="featured-creators">{t("주목받는 크리에이터")}</h2>
          <span>{t("팔로워 수 기준")}</span>
        </div>
        <RequestState
          loading={creators.loading && !creators.data}
          error={creators.error}
          onRetry={creators.reload}
        />
        <div className="creator-list">
          {creators.creators.slice(0, boardLimit).map((creator) => (
            <CreatorRow key={creator.handle} creator={creator} onOpenProfile={onOpenProfile} />
          ))}
        </div>
        {!creators.loading && !creators.error && !creators.creators.length && (
          <p className="request-state">{t("아직 등록된 크리에이터가 없어요.")}</p>
        )}
      </section>
    </main>
  );
}

function ChallengeBoardCard({
  challenge,
  watching,
  onToggleWatch,
  onJoin,
}: {
  challenge: Challenge;
  watching: boolean;
  onToggleWatch: () => void;
  onJoin: () => void;
}) {
  const { locale, t } = useLanguage();
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(challenge.id);
  const likes = (challenge.likeCount + Number(liked)).toLocaleString(locale);
  return (
    <article className="board-card" aria-label={challenge.title}>
      <div className="board-card-summary">
        <img src={challenge.image} alt={t("{0} 썸네일", challenge.title)} />
        <div>
          <p>{challenge.artist}</p>
          <h3>{challenge.title}</h3>
          <div className="board-stats">
            <span>
              <Eye size={14} aria-hidden="true" />
              <span className="sr-only">{t("조회수")} </span>
              {challenge.views}
            </span>
            <button
              type="button"
              aria-label={t("좋아요 {0}개", likes)}
              aria-pressed={liked}
              onClick={() => void toggleLike(challenge.id)}
            >
              <Heart size={14} fill={liked ? "currentColor" : "none"} /> {likes}
            </button>
          </div>
        </div>
      </div>
      <div className="board-actions">
        <button
          type="button"
          aria-expanded={watching}
          disabled={!challenge.demoVideoUrl}
          onClick={onToggleWatch}
        >
          <Play size={14} aria-hidden="true" />
          {watching ? t("시청 닫기") : challenge.demoVideoUrl ? t("시청") : t("영상 준비 중")}
        </button>
        <button type="button" className="board-join" onClick={onJoin}>
          {t("챌린지 하기")}
        </button>
      </div>
      {watching && challenge.demoVideoUrl && (
        <ChallengeDemoPlayer title={challenge.title} src={challenge.demoVideoUrl} />
      )}
    </article>
  );
}
