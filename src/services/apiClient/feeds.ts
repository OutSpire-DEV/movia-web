import type { RequestOptions } from "../../types/api";
import type { HomeFeed, HotPost, TrendingFrame, TrendQuery } from "../../types/feed";
import type { CursorQuery } from "../../types/http";
import type { Post } from "../../types/post";
import { cursorQuery, type HttpClient } from "../http";

export function createFeedsApi(http: HttpClient) {
  return {
    getHome: async (options?: RequestOptions) => http.request<HomeFeed>("feeds/home", options),
    listRecommended: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("feeds/recommended", { ...options, query: cursorQuery(query) }),
    listFollowing: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("feeds/following", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    listHot: async (query: TrendQuery = {}, options?: RequestOptions) =>
      http.page<HotPost>("feeds/hot", {
        ...options,
        query: { ...cursorQuery(query), period: query.period },
      }),
    listTrendingFrames: async (query: TrendQuery = {}, options?: RequestOptions) =>
      http.page<TrendingFrame>("feeds/trending-frames", {
        ...options,
        query: { ...cursorQuery(query), period: query.period },
      }),
  };
}
