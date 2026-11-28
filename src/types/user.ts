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

export type GoogleLoginInput = { idToken: string; guestToken?: string };

export type AuthSession = {
  accessToken: string;
  tokenType: "Bearer";
  user: Pick<MyProfile, "id" | "nickname" | "avatarUrl" | "role">;
  linkedGuest?: boolean;
};

export type NotificationType = "LIKE" | "COMMENT" | "FOLLOW" | "FRAME_READY" | "COMPOSITE_DONE";
export type Notification = {
  id: string;
  recipientId: string;
  actorId: string | null;
  type: NotificationType;
  postId: string | null;
  commentId: string | null;
  frameId: string | null;
  readAt: string | null;
  createdAt: string;
  actor: { id: string; nickname: string; avatarUrl: string | null } | null;
};
