import type { Frame } from "./frame";
import type { CursorQuery } from "./http";
import type { Post } from "./post";

export type TrendPeriod = "24h" | "7d" | "30d";
export type TrendQuery = CursorQuery & { period?: TrendPeriod };
export type HotPost = Post & { hotScore: number };
export type TrendingFrame = Frame & { recentPosts: number };
export type HomeFeed = {
  unreadNotifications: number;
  recommended: Post[];
  recommendedNextCursor: string | null;
  following: Post[];
};
