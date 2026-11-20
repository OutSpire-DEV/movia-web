import { useState } from "react";

import type { ChallengeQuery } from "../types/api";

export function useExplore() {
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("전체");
  const [showFilter, setShowFilter] = useState(false);
  const [sort, setSort] = useState("인기순");
  const [genre, setGenre] = useState("전체");
  const [difficulty, setDifficulty] = useState("전체");
  const trendQuery: ChallengeQuery = {
    query,
    country,
    genre,
    difficulty,
    sort: sort === "최신순" ? "latest" : "popular",
  };
  return {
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
  };
}
