import { Bell, Check, Eye, Heart, Play } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { RequestState } from "../components/RequestState";
import { useChallengeFeed, useChallenges } from "../hooks/useCatalogQueries";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge } from "../types";

export function Home({
  onFindCreators,
  onOpenDetail,
}: {
  onFindCreators: () => void;
  onOpenDetail: (challenge: Challenge) => void;
}) {
  const { t } = useLanguage();
  const recommendations = useChallenges({ sort: "popular", limit: 1 });
  const [featuredChallenge] = recommendations.items;
  const { followedCreatorNames, initialized, error: viewerError } = useViewer();
  const [notice, setNotice] = useState("");
  const noticeTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(noticeTimer.current), []);
  const notify = () => {
    window.clearTimeout(noticeTimer.current);
    setNotice("새 알림 3개를 모두 확인했어요.");
    noticeTimer.current = window.setTimeout(() => setNotice(""), 1500);
  };
  return (
    <main className="app-page home-page">
      <Header
        right={
          <IconButton label={t("알림")} onClick={notify}>
            <Bell size={21} />
            <i className="notif-dot" />
          </IconButton>
        }
      />
      <section className="home-section" aria-label={t("추천 챌린지")}>
        <div className="home-section-heading">
          <p className="eyebrow">{t("FOR YOU")}</p>
          <h1>{t("추천 챌린지")}</h1>
        </div>
        <RequestState
          loading={recommendations.loading}
          error={recommendations.error}
          onRetry={recommendations.reload}
        />
        {featuredChallenge && (
          <HomeChallengeCard challenge={featuredChallenge} onOpenDetail={onOpenDetail} featured />
        )}
        {!recommendations.loading && !recommendations.error && !featuredChallenge && (
          <div className="home-empty">
            <h2>{t("등록된 챌린지가 없어요")}</h2>
            <p>{t("새로운 챌린지가 등록되면 여기에서 볼 수 있어요.")}</p>
            <button type="button" onClick={recommendations.reload}>
              {t("새로고침")}
            </button>
          </div>
        )}
      </section>
      <section
        className="home-section home-subscriptions"
        aria-label={t("구독한 크리에이터의 최신 영상")}
      >
        <div className="home-section-heading">
          <p className="eyebrow">{t("FOLLOWING")}</p>
          <h2>{t("구독한 크리에이터의 최신 영상")}</h2>
        </div>
        {followedCreatorNames.length ? (
          <SubscribedVideos artistNames={followedCreatorNames} onOpenDetail={onOpenDetail} />
        ) : !initialized ? (
          <RequestState loading />
        ) : viewerError ? (
          <p className="home-empty">
            {t("구독 정보를 불러오지 못했어요. 내 활동 동기화 후 다시 확인해 주세요.")}
          </p>
        ) : (
          <div className="home-empty">
            <h3>{t("아직 구독한 크리에이터가 없어요")}</h3>
            <p>{t("좋아하는 크리에이터를 팔로우하면 최신 영상을 여기에서 볼 수 있어요.")}</p>
            <button type="button" onClick={onFindCreators}>
              {t("크리에이터 찾아보기")}
            </button>
          </div>
        )}
      </section>
      {notice && (
        <output className="studio-toast">
          <Check size={15} aria-hidden="true" />
          {t(notice)}
        </output>
      )}
    </main>
  );
}

function HomeChallengeCard({
  challenge,
  onOpenDetail,
  featured = false,
  showPublishedAt = false,
}: {
  challenge: Challenge;
  onOpenDetail: (challenge: Challenge) => void;
  featured?: boolean;
  showPublishedAt?: boolean;
}) {
  const { locale, t } = useLanguage();
  const { likedChallengeIds, toggleLike } = useViewer();
  const liked = likedChallengeIds.includes(challenge.id);
  const likes = (challenge.likeCount + Number(liked)).toLocaleString(locale);
  return (
    <article
      className={featured ? "home-challenge-card hero-card" : "home-challenge-card"}
      aria-label={t("{0} 챌린지", challenge.title)}
    >
      <button
        type="button"
        className="home-card-link"
        aria-label={t("{0} 챌린지 보기", challenge.title)}
        onClick={() => onOpenDetail(challenge)}
      >
        <span className="home-card-thumbnail">
          <img
            src={challenge.image}
            alt={t("{0} 챌린지", challenge.title)}
            loading={featured ? "eager" : "lazy"}
          />
          <span className="home-card-play">
            <Play size={18} fill="currentColor" aria-hidden="true" />
          </span>
        </span>
        <span className="home-card-creator">{challenge.artist}</span>
        <h3>{challenge.title}</h3>
      </button>
      <div className="home-card-stats">
        <span>
          <Eye size={13} aria-hidden="true" />
          <span className="sr-only">{t("조회수")} </span>
          {challenge.views}
        </span>
        <button
          type="button"
          aria-label={t("{0} 좋아요 {1}개", challenge.title, likes)}
          aria-pressed={liked}
          onClick={() => void toggleLike(challenge.id)}
        >
          <Heart size={13} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
          {likes}
        </button>
      </div>
      {showPublishedAt && (
        <time dateTime={challenge.publishedAt}>
          {new Date(challenge.publishedAt).toLocaleDateString(locale, { timeZone: "Asia/Seoul" })}
        </time>
      )}
    </article>
  );
}

function SubscribedVideos({
  artistNames,
  onOpenDetail,
}: {
  artistNames: string[];
  onOpenDetail: (challenge: Challenge) => void;
}) {
  const { t } = useLanguage();
  const feed = useChallengeFeed({ artists: artistNames, sort: "latest", limit: 4 });
  return (
    <>
      <RequestState loading={feed.loading} error={feed.error} onRetry={feed.reload} />
      <div className="home-card-grid">
        {feed.items.map((challenge) => (
          <HomeChallengeCard
            key={challenge.id}
            challenge={challenge}
            onOpenDetail={onOpenDetail}
            showPublishedAt
          />
        ))}
      </div>
      {!feed.loading && !feed.error && !feed.items.length && (
        <div className="home-empty">
          <h3>{t("아직 올라온 영상이 없어요")}</h3>
          <p>{t("구독한 크리에이터의 새로운 영상을 기다려 주세요.")}</p>
        </div>
      )}
      {feed.hasMore && (
        <button
          type="button"
          className="home-load-more"
          onClick={feed.loadMore}
          disabled={feed.loading}
        >
          {t("구독 영상 더 보기")}
        </button>
      )}
    </>
  );
}
