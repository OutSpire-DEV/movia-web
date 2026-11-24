import { useState } from "react";

import type { ChallengeQuery } from "../types/api";

export function useExplore() {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("인기순");
  const trendQuery: ChallengeQuery = {
    query,
    sort: sort === "최신순" ? "latest" : "popular",
  };
  return {
    query,
    setQuery,
    sort,
    setSort,
    trendQuery,
  };
}
