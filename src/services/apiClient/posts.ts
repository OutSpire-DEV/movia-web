import type { RequestOptions } from "../../types/api";
import type { CursorQuery } from "../../types/http";
import type { CreatePostInput, Post } from "../../types/post";
import { ApiError } from "../error";
import { cursorQuery, type HttpClient } from "../http";

export function createPostsApi(http: HttpClient) {
  return {
    getPost: async (id: string, options?: RequestOptions) =>
      http.request<Post>(`posts/${encodeURIComponent(id)}`, options),
    listMyPosts: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("me/posts", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    listSavedPosts: async (query: CursorQuery = {}, options?: RequestOptions) =>
      http.page<Post>("me/saves", {
        ...options,
        query: cursorQuery(query),
        authenticated: true,
      }),
    createPost: async (
      input: CreatePostInput,
      idempotencyKey: string,
      options?: RequestOptions,
    ) => {
      if (!/^[A-Za-z0-9_\-:.]{8,128}$/.test(idempotencyKey))
        throw new ApiError("VALIDATION", "게시 요청 식별자를 확인해 주세요.");
      return http.request<Post>("posts", {
        ...options,
        method: "POST",
        authenticated: true,
        body: input,
        idempotencyKey,
      });
    },
  };
}
