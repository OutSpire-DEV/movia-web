import type { CreatorSummary } from "./creator";
import type { Frame } from "./frame";
import type { Post } from "./post";

export type SearchType = "all" | "creators" | "frames" | "posts";
export type SearchResult = {
  creators: CreatorSummary[];
  frames: Frame[];
  posts: Post[];
};
