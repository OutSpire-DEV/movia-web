import { ChevronDown, Heart, Search, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";

import { CreatorRow } from "../components/CreatorRow";
import { Header } from "../components/Header";
import { RequestState } from "../components/RequestState";
import { useChallengeFeed, useCreators } from "../hooks/useCatalogQueries";
import { useLanguage } from "../i18n/language";
import { useViewer } from "../state/ViewerProvider";
import type { Challenge, Creator, ExploreMode } from "../types";
import type { ChallengeQuery } from "../types/api";

export function Explore({
  mode,
  onModeChange,
  onOpenProfile,
  onOpenDetail,
  onJoin,
}: {
  mode: ExploreMode;
  onModeChange: (mode: ExploreMode) => void;
  onOpenProfile: (creator: Creator) => void;
  onOpenDetail: (challenge: Challenge) => void;
  onJoin: (challenge: Challenge) => void;
}) {
  const { t } = useLanguage();
  const showCreators = mode === "creators";
  const [creatorQuery, setCreatorQuery] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("인기순");
  const trendQuery: ChallengeQuery = {
    query,
    sort: sort === "최신순" ? "latest" : "popular",
  };
  const search = showCreators ? creatorQuery : query;
  const setSearch = showCreators ? setCreatorQuery : setQuery;
  const searchLabel = showCreators ? "크리에이터 검색" : "챌린지, 크리에이터, 음악 검색";
  return (
    <main className="app-page explore-page">
      <Header title={t("탐색")} />
      <div className="search-box">
        <Search size={20} />
        <input
          aria-label={t(searchLabel)}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t(searchLabel)}
        />
        {search && (
          <button type="button" aria-label={t("검색어 지우기")} onClick={() => setSearch("")}>
            <X size={16} />
          </button>
        )}
      </div>
      <fieldset className="explore-modes min-w-0" aria-label={t("탐색 방식")}>
        <button type="button" aria-pressed={showCreators} onClick={() => onModeChange("creators")}>
          <Users size={17} aria-hidden="true" /> {t("크리에이터")}
        </button>
        <button type="button" aria-pressed={!showCreators} onClick={() => onModeChange("trends")}>
          <TrendingUp size={17} aria-hidden="true" /> {t("실시간 트렌드")}
        </button>
      </fieldset>
      {showCreators ? (
        <CreatorList query={creatorQuery} onOpenProfile={onOpenProfile} />
      ) : (
        <TrendList
          query={trendQuery}
          onToggleSort={() => setSort(sort === "인기순" ? "최신순" : "인기순")}
          onOpenDetail={onOpenDetail}
          onJoin={onJoin}
        />
      )}
    </main>
  );
}

function CreatorList({
  query,
  onOpenProfile,
}: {
  query: string;
  onOpenProfile: (creator: Creator) => void;
}) {
  const { t } = useLanguage();
  const { creators, loading, error, reload } = useCreators();
  const search = query.trim().toLowerCase();
  const matches = creators.filter(({ name, handle }) =>
    [name, handle].some((field) => field.toLowerCase().includes(search)),
  );
  return (
    <section aria-label={t("크리에이터 목록")}>
      <div className="result-heading">
        <h2>
          {t("크리에이터")} <span>{matches.length}</span>
        </h2>
      </div>
      <RequestState loading={loading} error={error} onRetry={reload} />
      <div className="creator-list">
        {matches.map((creator) => (
          <CreatorRow key={creator.handle} creator={creator} onOpenProfile={onOpenProfile} />
        ))}
      </div>
      {!loading && !error && !matches.length && (
        <p className="empty-state">
          {search ? t("검색 결과가 없어요") : t("등록된 크리에이터가 없어요")}
        </p>
      )}
    </section>
  );
}

function TrendList({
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
  const { t, locale } = useLanguage();
  const feed = useChallengeFeed(query);
  const { likedChallengeIds, toggleLike } = useViewer();
  return (
    <section aria-label={t("인기 챌린지 목록")}>
      <div className="result-heading">
        <h2>
          {t("인기 챌린지")} <span>{feed.total}</span>
        </h2>
        <button type="button" onClick={onToggleSort}>
          {query.sort === "latest" ? t("최신순") : t("인기순")} <ChevronDown size={15} />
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
                  <p>{item.artist}</p>
                  <small>
                    {t("조회")} {item.views}
                  </small>
                </div>
              </div>
              <div className="trend-actions">
                <button type="button" className="trend-join" onClick={() => onJoin(item)}>
                  {t("챌린지 하기")}
                </button>
                <button
                  type="button"
                  className="trend-like"
                  aria-label={t("좋아요")}
                  aria-pressed={liked}
                  onClick={() => void toggleLike(item.id)}
                >
                  <Heart size={14} fill={liked ? "currentColor" : "none"} aria-hidden="true" />
                  {(item.likeCount + Number(liked)).toLocaleString(locale)}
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
          {t("챌린지 더 보기")}
        </button>
      )}
      {!feed.loading && !feed.error && !feed.items.length && (
        <div className="empty-state">
          <Search size={30} />
          <h3>{t("검색 결과가 없어요")}</h3>
          <p>{t("다른 키워드로 다시 찾아보세요.")}</p>
        </div>
      )}
    </section>
  );
}
