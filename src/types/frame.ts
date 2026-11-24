import type { CreatorSummary } from "./creator";
import type { CursorQuery } from "./http";
import type { Song } from "./song";

export type FrameStatus = "DRAFT" | "PROCESSING" | "READY" | "PUBLISHED" | "FAILED";
export type FrameQuery = CursorQuery & { creator?: string; tag?: string };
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
  layout: FrameLayout | null;
  tags: string[];
  useCount: number;
  version: number;
  publishedAt: string | null;
  createdAt: string;
  creator: CreatorSummary;
  song: Song | null;
};
