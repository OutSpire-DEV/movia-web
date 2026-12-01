import type { CursorQuery } from "./http";
import type { JobStatus } from "./media";

export type CreatorSummary = {
  id: string;
  userId: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};
export type Creator = CreatorSummary & {
  bio: string | null;
  followerCount?: number;
  frameCount?: number;
};
export type CreatorDetail = Creator & { isFollowing: boolean; frames: Frame[] };

export type Song = {
  id: string;
  title: string;
  artist: string;
  licenseType: "OWNED" | "CC0" | "CC_BY" | "LICENSED" | "PREVIEW_ONLY" | "BYO";
  attribution: string | null;
  allowInVideo: boolean;
  sourceUrl: string | null;
  audioKey: string | null;
  bpm: number | null;
  createdAt: string;
};

export type FrameStatus = "DRAFT" | "PROCESSING" | "READY" | "PUBLISHED" | "FAILED";
export type FrameDifficulty = 1 | 2 | 3;
export type FrameQuery = CursorQuery & {
  creator?: string;
  tag?: string;
  maxDifficulty?: FrameDifficulty;
  maxDurationMs?: number;
};
export type FrameLayout = {
  x: number;
  y: number;
  scale: number;
  mirror?: boolean;
  depth?: "front" | "back";
  decoration?: Record<string, unknown>;
  audioStartMs?: number;
};
export type Frame = {
  id: string;
  title: string;
  description: string | null;
  status: FrameStatus;
  /** Stacked-alpha MP4: top half RGB, bottom half mask. Requires a compositor. */
  alphaVideoUrl: string | null;
  thumbnailUrl: string | null;
  durationMs: number | null;
  difficulty: FrameDifficulty | null;
  bpm: number | null;
  layout: FrameLayout | null;
  tags: string[];
  useCount: number;
  version: number;
  publishedAt: string | null;
  createdAt: string;
  creator: CreatorSummary;
  song: Song | null;
  savedByMe?: boolean;
};

export type SavedFrame = Frame & { savedByMe: true };
export type FrameSave = { frameId: string; savedByMe: boolean };
export type StudioFrame = Frame & {
  postCount: number;
  job: { status: JobStatus; progress: number; lastError: string | null } | null;
};
export type CreateFrameInput = {
  title: string;
  description?: string;
  sourceKey?: string;
  songId?: string;
  layout?: FrameLayout;
  tags?: string[];
  difficulty?: FrameDifficulty;
  bpm?: number;
};
export type UpdateFrameInput = Partial<Omit<CreateFrameInput, "sourceKey">> & { version?: number };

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
  /** Creator's Pick: when the frame's creator picked this video (null when not picked). */
  pickedAt?: string | null;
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

export type PostDownload = { url: string; expiresIn: number };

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

export type SearchType = "all" | "creators" | "frames" | "posts";
export type SearchResult = {
  /** Search summaries omit userId; resolve the creator channel before following. */
  creators: Omit<CreatorSummary, "userId">[];
  frames: Frame[];
  posts: Post[];
};
