import { Search, SlidersHorizontal, TrendingUp, Users, X } from "lucide-react";
import { useState } from "react";

import { CreatorList } from "../components/explore/CreatorList";
import { TrendList } from "../components/explore/TrendList";
import { Header } from "../components/Header";
import { IconButton } from "../components/IconButton";
import { flags } from "../data/assets";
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
  const {
    query,
    setQuery,
    country,
    setCountry,
    showFilter,
    setShowFilter,
    sort,
    setSort,
    genre,
    setGenre,
    difficulty,
    setDifficulty,
    trendQuery,
  } = useExplore();
  const search = showCreators ? creatorQuery : query;
  const setSearch = showCreators ? setCreatorQuery : setQuery;
  const searchLabel = showCreators ? "크리에이터 검색" : "챌린지, 크리에이터, 음악 검색";
  return (
    <main className="app-page explore-page">
      <Header
        title="탐색"
        right={
          !showCreators && (
            <IconButton
              label="필터"
              expanded={showFilter}
              onClick={() => setShowFilter(!showFilter)}
              className={showFilter ? "selected" : ""}
            >
              <SlidersHorizontal size={21} />
            </IconButton>
          )
        }
      />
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
      {!showCreators && showFilter && (
        <div className="filter-panel">
          <label className="explore-country">
            <span>국가</span>
            <select value={country} onChange={(event) => setCountry(event.target.value)}>
              <option value="전체">전체</option>
              {Object.entries(flags).map(([code, flag]) => (
                <option key={code} value={code}>
                  {flag} {code}
                </option>
              ))}
            </select>
          </label>
          <fieldset className="min-w-0" aria-labelledby="explore-genre">
            <div className="flex-wrap">
              <span id="explore-genre">장르</span>
              {["전체", "K-POP", "힙합", "하우스", "어반", "팝"].map((item) => (
                <button
                  type="button"
                  key={item}
                  className={genre === item ? "active" : ""}
                  aria-pressed={genre === item}
                  onClick={() => setGenre(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="min-w-0" aria-labelledby="explore-difficulty">
            <div className="flex-wrap">
              <span id="explore-difficulty">난이도</span>
              {["전체", "Easy", "Medium", "Hard"].map((item) => (
                <button
                  type="button"
                  key={item}
                  className={difficulty === item ? "active" : ""}
                  aria-pressed={difficulty === item}
                  onClick={() => setDifficulty(item)}
                >
                  {item}
                </button>
              ))}
            </div>
          </fieldset>
        </div>
      )}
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
