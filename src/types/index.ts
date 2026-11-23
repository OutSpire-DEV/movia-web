export type ExploreMode = "creators" | "trends";

export type MyCollection = "mine" | "saved";

export type Screen =
  | "onboarding"
  | "login"
  | "setup"
  | "home"
  | "explore"
  | "capture"
  | "challenges"
  | "profile"
  | "detail"
  | "my"
  | "ranking"
  | "library"
  | "mileage"
  | "membership"
  | "creator";

export type Challenge = {
  id: string;
  title: string;
  artist: string;
  country: string;
  views: string;
  likeCount: number;
  image: string;
  demoVideoUrl?: string;
  level: string;
  tag: string;
  genre: string;
  music: string;
  publishedAt: string;
  reward?: number;
};

export type Creator = { name: string; handle: string; followers: string; image: string };

export type Route =
  | { screen: "detail"; challenge: Challenge }
  | { screen: "profile"; creator: Creator }
  | { screen: Exclude<Screen, "detail" | "profile"> };

export type CreatorTab = "대시보드" | "챌린지" | "프레임" | "리워드";

export type StudioMode = "duo" | "overlay" | "solo";

export type StudioFrame = {
  id: string;
  name: string;
  creator: string;
  mode: "DUO" | "OVERLAY" | "SOLO";
  premium: boolean;
  image: string;
  videoUrl?: string;
  note: string;
};
