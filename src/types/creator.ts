import type { Frame } from "./frame";

export type CreatorSummary = {
  id: string;
  handle: string;
  displayName: string;
  avatarUrl: string | null;
};
export type Creator = CreatorSummary & {
  userId: string;
  bio: string | null;
  followerCount?: number;
  frameCount?: number;
};
export type CreatorDetail = Creator & { isFollowing: boolean; frames: Frame[] };
