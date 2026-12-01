import type { RequestOptions } from "../../types/api";
import type { Creator, Post, Song } from "../../types/catalog";
import type { CursorQuery } from "../../types/http";
import type { MyProfile } from "../../types/user";
import { cursorQuery, type HttpClient } from "../http";

type Person = Pick<MyProfile, "id" | "nickname" | "avatarUrl">;
export type PostComment = {
  id: string;
  body: string;
  createdAt: string;
  user: Person;
  mine: boolean;
};
type Counts = Pick<Post, "likeCount" | "saveCount" | "commentCount">;
type PublicProfile = Pick<
  MyProfile,
  | "id"
  | "nickname"
  | "avatarUrl"
  | "bio"
  | "country"
  | "role"
  | "creator"
  | "followerCount"
  | "followingCount"
  | "postCount"
  | "isFollowing"
>;

export function createCommunityApi(http: HttpClient) {
  const post = (id: string) => `posts/${encodeURIComponent(id)}`;
  const user = (id: string) => `users/${encodeURIComponent(id)}`;
  return {
    listHotCreators: (options?: RequestOptions) => http.request<Creator[]>("creators/hot", options),
    applyCreator: (
      body: { handle: string; displayName: string; bio?: string },
      options?: RequestOptions,
    ) =>
      http.request<{ id: string; handle: string; status: "APPROVED" | "PENDING"; note: string }>(
        "creators/apply",
        { ...options, method: "POST", authenticated: true, body },
      ),
    getUser: (id: string, options?: RequestOptions) =>
      http.request<PublicProfile>(user(id), options),
    listUserPosts: (id: string, query: CursorQuery, options?: RequestOptions) =>
      http.page<Post>(`${user(id)}/posts`, { ...options, query: cursorQuery(query) }),
    listConnections: (
      id: string,
      direction: "following" | "followers",
      query: CursorQuery,
      options?: RequestOptions,
    ) => http.page<Person>(`${user(id)}/${direction}`, { ...options, query: cursorQuery(query) }),
    viewPost: (id: string, options?: RequestOptions) =>
      http.request<{ viewCount: number }>(`${post(id)}/view`, { ...options, method: "POST" }),
    setPostLike: (id: string, liked: boolean, options?: RequestOptions) =>
      http.request<Counts & { likedByMe: boolean }>(`${post(id)}/like`, {
        ...options,
        method: liked ? "POST" : "DELETE",
        authenticated: true,
      }),
    setPostSave: (id: string, saved: boolean, options?: RequestOptions) =>
      http.request<Counts & { savedByMe: boolean }>(`${post(id)}/save`, {
        ...options,
        method: saved ? "POST" : "DELETE",
        authenticated: true,
      }),
    setPostPick: (id: string, picked: boolean, options?: RequestOptions) =>
      http.request<Post>(`${post(id)}/pick`, {
        ...options,
        method: picked ? "POST" : "DELETE",
        authenticated: true,
      }),
    listFramePicks: (frameId: string, query: CursorQuery, options?: RequestOptions) =>
      http.page<Post>(`frames/${encodeURIComponent(frameId)}/picks`, {
        ...options,
        query: cursorQuery(query),
      }),
    listComments: (id: string, query: CursorQuery, options?: RequestOptions) =>
      http.page<PostComment>(`${post(id)}/comments`, { ...options, query: cursorQuery(query) }),
    addComment: (id: string, body: string, idempotencyKey: string, options?: RequestOptions) =>
      http.request<PostComment>(`${post(id)}/comments`, {
        ...options,
        method: "POST",
        authenticated: true,
        body: { body },
        idempotencyKey,
      }),
    deleteComment: (id: string, options?: RequestOptions) =>
      http.request<{ deleted: true }>(`comments/${encodeURIComponent(id)}`, {
        ...options,
        method: "DELETE",
        authenticated: true,
      }),
    report: (
      targetType: "POST" | "COMMENT" | "USER" | "FRAME",
      targetId: string,
      reason: string,
      options?: RequestOptions,
    ) =>
      http.request<{ id: string; received: true }>("reports", {
        ...options,
        method: "POST",
        authenticated: true,
        body: { targetType, targetId, reason },
      }),
    listSongs: (q?: string, options?: RequestOptions) =>
      http.request<Song[]>("songs", { ...options, query: { q } }),
    createSong: (
      body: Pick<Song, "title" | "artist" | "licenseType"> &
        Partial<Pick<Song, "allowInVideo">> & { attribution?: string; sourceUrl?: string },
      options?: RequestOptions,
    ) => http.request<Song>("songs", { ...options, method: "POST", authenticated: true, body }),
  };
}
