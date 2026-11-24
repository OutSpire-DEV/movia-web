import type { MyProfile } from "./user";

export type AuthSession = {
  accessToken: string;
  tokenType: "Bearer";
  user: Pick<MyProfile, "id" | "nickname" | "avatarUrl" | "role">;
};
