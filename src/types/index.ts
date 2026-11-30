import type { FrameLayout } from "./catalog";
export type MyCollection = "mine" | "saved";

export type Challenge = {
  captureFrame: StudioFrame;
  id: string;
  title: string;
  artist: string;
  image: string;
};

export type StudioMode = "overlay" | "solo";

export type StudioFrame = {
  id: string;
  name: string;
  creator: string;
  mode: "OVERLAY" | "SOLO";
  premium: boolean;
  image: string;
  videoUrl?: string;
  stackedAlpha?: boolean;
  layout?: FrameLayout | null;
  note: string;
};
