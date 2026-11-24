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
