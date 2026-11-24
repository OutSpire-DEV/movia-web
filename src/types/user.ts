export type UserRole = "FAN" | "CREATOR" | "ADMIN";

export type MyProfile = {
  id: string;
  nickname: string;
  avatarUrl: string | null;
  bio: string | null;
  country: string | null;
  role: UserRole;
  email: string | null;
  provider: "GOOGLE" | "GUEST";
  followerCount: number;
  followingCount: number;
  postCount: number;
  isFollowing: boolean;
  creator: { id: string; handle: string; displayName: string } | null;
  creatorApplication: { handle: string; status: "PENDING" | "APPROVED" | "REJECTED" } | null;
  premium: { active: boolean; available: boolean; comingSoon: boolean };
  mileage: { enabled: boolean };
};
