import type { RequestOptions } from "../../types/api";
import type { MyProfile } from "../../types/user";
import type { HttpClient } from "../http";

export function createUsersApi(http: HttpClient) {
  return {
    getMe: async (options?: RequestOptions) =>
      http.request<MyProfile>("me", { ...options, authenticated: true }),
  };
}
