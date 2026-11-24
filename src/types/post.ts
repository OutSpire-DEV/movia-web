import type { CreatorSummary } from "./creator";

export type PostVisibility = "PUBLIC" | "FOLLOWERS" | "PRIVATE";
export type Post = {
  id: string;
  title: string;
  caption: string | null;
  videoUrl: string;
  thumbnailUrl: string | null;
  durationMs: number | null;
  visibility: PostVisibility;
  likeCount: number;
  commentCount: number;
  saveCount: number;
  viewCount: number;
  version: number;
  createdAt: string;
  user: { id: string; nickname: string; avatarUrl: string | null };
  frame: { id: string; title: string; creator: CreatorSummary };
  likedByMe: boolean;
  savedByMe: boolean;
};
export type CreatePostInput = {
  frameId: string;
  title: string;
  videoKey: string;
  caption?: string;
  thumbnailKey?: string;
  durationMs?: number;
  visibility?: PostVisibility;
};
