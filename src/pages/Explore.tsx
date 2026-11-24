import { Search, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";

import { CreatorList } from "../components/explore/CreatorList";
import { TrendList } from "../components/explore/TrendList";
import { Header } from "../components/Header";
import { useExplore } from "../hooks/useExplore";
import type { Challenge, Creator, ExploreMode } from "../types";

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
  const showCreators = mode === "creators";
  const [creatorQuery, setCreatorQuery] = useState("");
  const { query, setQuery, sort, setSort, trendQuery } = useExplore();
  const search = showCreators ? creatorQuery : query;
  const setSearch = showCreators ? setCreatorQuery : setQuery;
  const searchLabel = showCreators ? "크리에이터 검색" : "챌린지, 크리에이터, 음악 검색";
  return (
    <main className="app-page explore-page">
      <Header title="탐색" />
      <div className="search-box">
        <Search size={20} />
        <input
          aria-label={searchLabel}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={searchLabel}
        />
        {search && (
          <button type="button" aria-label="검색어 지우기" onClick={() => setSearch("")}>
            <X size={16} />
          </button>
        )}
      </div>
      <fieldset className="explore-modes min-w-0" aria-label="탐색 방식">
        <button type="button" aria-pressed={showCreators} onClick={() => onModeChange("creators")}>
          <Users size={17} aria-hidden="true" /> 크리에이터
        </button>
        <button type="button" aria-pressed={!showCreators} onClick={() => onModeChange("trends")}>
          <TrendingUp size={17} aria-hidden="true" /> 실시간 트렌드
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
