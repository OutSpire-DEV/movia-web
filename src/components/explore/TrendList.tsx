import { ChevronDown, Heart, Search } from "lucide-react";

import { flags } from "../../data/assets";
import { useChallengeFeed } from "../../hooks/useCatalogQueries";
import { useViewer } from "../../state/ViewerProvider";
import type { Challenge } from "../../types";
import type { ChallengeQuery } from "../../types/api";
import { RequestState } from "../RequestState";

export function TrendList({
  query,
  onToggleSort,
  onOpenDetail,
  onJoin,
}: {
  query: ChallengeQuery;
  onToggleSort: () => void;
  onOpenDetail: (challenge: Challenge) => void;
  onJoin: (challenge: Challenge) => void;
}) {
  const feed = useChallengeFeed(query);
  const { likedChallengeIds, toggleLike } = useViewer();
  return (
    <section aria-label="인기 챌린지 목록">
      <div className="result-heading">
        <h2>
          인기 챌린지 <span>{feed.total}</span>
        </h2>
        <button type="button" onClick={onToggleSort}>
          {query.sort === "latest" ? "최신순" : "인기순"} <ChevronDown size={15} />
        </button>
      </div>
      <RequestState loading={feed.loading} error={feed.error} onRetry={feed.reload} />
      <div className="trend-list">
        {feed.items.map((item) => {
          const liked = likedChallengeIds.includes(item.id);
          return (
            <article key={item.id} className="trend-row" aria-label={item.title}>
              <div className="trend-summary">
                <img src={item.image} alt="" loading="lazy" />
                <div>
                  <h3>
                    <button type="button" onClick={() => onOpenDetail(item)}>
                      {item.title}
                    </button>
                  </h3>
                  <p>
                    {item.artist} · {item.level}
                  </p>
                  <small>
                    {flags[item.country]} {item.country} · 조회 {item.views}
                  </small>
                </div>
              </div>
              <div className="trend-actions">
                <button type="button" className="trend-join" onClick={() => onJoin(item)}>
                  챌린지 하기
                </button>
                <button
                  type="button"
                  className="trend-like"
                  aria-label="좋아요"
                  aria-pressed={liked}
                  onClick={() => void toggleLike(item.id)}
                >
                  <Heart size={14} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
                  {(item.likeCount + Number(liked)).toLocaleString("ko-KR")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
      {feed.hasMore && (
        <button
          type="button"
          className="primary-cta mx-5"
          disabled={feed.loading}
          onClick={feed.loadMore}
        >
          챌린지 더 보기
        </button>
      )}
      {!feed.loading && !feed.error && !feed.items.length && (
        <div className="empty-state">
          <Search size={30} />
          <h3>검색 결과가 없어요</h3>
          <p>다른 키워드로 다시 찾아보세요.</p>
        </div>
      )}
    </section>
  );
}
