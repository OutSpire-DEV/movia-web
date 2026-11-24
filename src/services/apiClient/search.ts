import type { RequestOptions } from "../../types/api";
import type { SearchResult, SearchType } from "../../types/search";
import type { HttpClient } from "../http";

export function createSearchApi(http: HttpClient) {
  return {
    search: async (q: string, type: SearchType = "all", options?: RequestOptions) =>
      http.request<SearchResult>("search", { ...options, query: { q, type } }),
  };
}
