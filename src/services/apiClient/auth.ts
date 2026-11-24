import type { RequestOptions } from "../../types/api";
import type { AuthSession } from "../../types/auth";
import type { HttpClient } from "../http";

export function createAuthApi(http: HttpClient) {
  return {
    loginGoogle: async (idToken: string, options?: RequestOptions) =>
      http.request<AuthSession>("auth/google", {
        ...options,
        method: "POST",
        body: { idToken },
        credentialsInBody: true,
      }),
    loginGuest: async (nickname?: string, options?: RequestOptions) =>
      http.request<AuthSession>("auth/guest", {
        ...options,
        method: "POST",
        body: nickname === undefined ? {} : { nickname },
      }),
  };
}
