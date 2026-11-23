import type { StudioMode } from "../../../types";

export type VideoPrivacy = "public" | "followers" | "private";
export type RecordedVideo = { video: Blob; duration: number };

export type VideoDraft = RecordedVideo & {
  id: string;
  challengeId: string;
  frameId: string;
  mode: StudioMode;
  title: string;
  privacy: VideoPrivacy;
  createdAt: string;
  updatedAt: string;
  submissionId?: string;
  referenceVideo?: Blob;
  referenceSource?: "frame" | "local";
  referenceIsDemo?: boolean;
  referenceAudio?: Blob;
  referenceMuted?: boolean;
  referenceVolume?: number;
  outputVideo?: Blob;
};

export type DraftInput = Omit<VideoDraft, "createdAt" | "updatedAt"> & { createdAt?: string };
export type DraftContent = Omit<DraftInput, "id" | "createdAt">;
