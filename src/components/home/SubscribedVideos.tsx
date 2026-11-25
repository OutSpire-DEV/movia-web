import { useChallengeFeed } from "../../hooks/useCatalogQueries";
import { useLanguage } from "../../i18n/language";
import type { Challenge } from "../../types";
import { RequestState } from "../RequestState";
import { HomeChallengeCard } from "./HomeChallengeCard";

export function SubscribedVideos({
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
